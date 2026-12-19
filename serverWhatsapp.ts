import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  type WASocket,
} from '@whiskeysockets/baileys';
import type { Express, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import pino from 'pino';
import QRCode from 'qrcode';

export type ServerWhatsAppFrequency = 'once' | 'daily' | 'weekly' | 'monthly' | 'interval';

export interface ServerWhatsAppSchedule {
  id: string;
  titulo: string;
  telefone: string;
  mensagem: string;
  frequencia: ServerWhatsAppFrequency;
  intervaloDias?: number;
  horario: string;
  timezoneOffsetMinutes: number;
  ativo: boolean;
  ultimoEnvioEm?: string;
  proximoEnvioEm?: string;
}

export interface ServerWhatsAppLogEntry {
  id: string;
  enviadoEm: string;
  telefone: string;
  titulo?: string;
  mensagemPreview: string;
  status: 'success' | 'error';
  detalhe?: string;
}

type ConnectionState = 'disconnected' | 'connecting' | 'qr' | 'connected' | 'error';

const MAX_LOGS = 50;
const MAX_SCHEDULES = 50;
const MAX_RECONNECT_ATTEMPTS = 5;

function sanitizePhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }
  if (digits.length < 10 || digits.length > 15) return '';
  return digits;
}

function sanitizeText(raw: unknown, maxLen = 1500): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function sanitizeTime(raw: unknown): string {
  if (typeof raw !== 'string') return '09:00';
  const trimmed = raw.trim();
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed) ? trimmed : '09:00';
}

function sanitizeFrequency(raw: unknown): ServerWhatsAppFrequency {
  if (
    raw === 'once' ||
    raw === 'daily' ||
    raw === 'weekly' ||
    raw === 'monthly' ||
    raw === 'interval'
  ) {
    return raw;
  }
  return 'daily';
}

function computeNextRunIso(
  fromMs: number,
  frequencia: ServerWhatsAppFrequency,
  horario: string,
  timezoneOffsetMinutes: number,
  intervaloDias = 1,
  afterDispatch = false
): string | undefined {
  if (afterDispatch && frequencia === 'once') {
    return undefined;
  }

  const [hhStr, mmStr] = sanitizeTime(horario).split(':');
  const hh = Number(hhStr);
  const mm = Number(mmStr);
  const offsetMs = timezoneOffsetMinutes * 60 * 1000;
  const wall = new Date(fromMs - offsetMs);

  if (!afterDispatch) {
    wall.setUTCHours(hh, mm, 0, 0);
    const candidateMs = wall.getTime() + offsetMs;
    if (candidateMs > fromMs + 5_000) {
      return new Date(candidateMs).toISOString();
    }
  }

  switch (frequencia) {
    case 'once':
      wall.setUTCDate(wall.getUTCDate() + 1);
      break;
    case 'daily':
      wall.setUTCDate(wall.getUTCDate() + 1);
      break;
    case 'weekly':
      wall.setUTCDate(wall.getUTCDate() + 7);
      break;
    case 'monthly':
      wall.setUTCMonth(wall.getUTCMonth() + 1);
      break;
    case 'interval': {
      const days = Math.max(1, Math.min(90, Math.round(intervaloDias || 1)));
      wall.setUTCDate(wall.getUTCDate() + days);
      break;
    }
  }
  wall.setUTCHours(hh, mm, 0, 0);
  return new Date(wall.getTime() + offsetMs).toISOString();
}

function formatMessageText(template: string, titulo: string): string {
  const nowStr = new Date().toLocaleDateString('pt-BR');
  return template
    .replace(/\{titulo\}/gi, titulo || '')
    .replace(/\{data\}/gi, nowStr);
}

export function registerWhatsAppRoutes(app: Express, baseDir: string): void {
  const authDir = path.resolve(baseDir, '.whatsapp-auth');
  const schedulesFile = path.resolve(authDir, 'schedules.json');
  const logger = pino({ level: 'silent' });

  let sock: WASocket | null = null;
  let state: ConnectionState = 'disconnected';
  let qrDataUrl: string | null = null;
  let connectedPhone: string | null = null;
  let connectedName: string | null = null;
  let lastError: string | null = null;
  let reconnectAttempts = 0;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let isStarting = false;
  let manualDisconnect = false;

  let logs: ServerWhatsAppLogEntry[] = [];
  let schedules: ServerWhatsAppSchedule[] = [];

  const ensureAuthDir = () => {
    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir, { recursive: true, mode: 0o700 });
    }
  };

  const hasSavedCreds = (): boolean =>
    fs.existsSync(path.resolve(authDir, 'creds.json'));

  const clearAuthCreds = () => {
    try {
      if (!fs.existsSync(authDir)) return;
      for (const entry of fs.readdirSync(authDir)) {
        if (entry === 'schedules.json') continue;
        const target = path.resolve(authDir, entry);
        if (target.startsWith(authDir + path.sep)) {
          fs.rmSync(target, { recursive: true, force: true });
        }
      }
    } catch {
      // Ignore cleanup failures
    }
  };

  const loadSchedulesFromDisk = () => {
    try {
      if (!fs.existsSync(schedulesFile)) return;
      const raw = JSON.parse(fs.readFileSync(schedulesFile, 'utf8'));
      if (Array.isArray(raw)) {
        schedules = normalizeSchedules(raw);
      }
    } catch {
      // Ignore malformed schedule cache
    }
  };

  const saveSchedulesToDisk = () => {
    try {
      ensureAuthDir();
      fs.writeFileSync(schedulesFile, JSON.stringify(schedules, null, 2), 'utf8');
    } catch {
      // Ignore ephemeral disk errors
    }
  };

  const appendLog = (entry: Omit<ServerWhatsAppLogEntry, 'id' | 'enviadoEm'>) => {
    const item: ServerWhatsAppLogEntry = {
      id: `wa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      enviadoEm: new Date().toISOString(),
      ...entry,
    };
    logs = [item, ...logs].slice(0, MAX_LOGS);
  };

  const normalizeSchedules = (rawList: unknown[]): ServerWhatsAppSchedule[] => {
    const out: ServerWhatsAppSchedule[] = [];
    const nowMs = Date.now();
    for (const raw of rawList.slice(0, MAX_SCHEDULES)) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const id = sanitizeText(item.id, 80);
      const telefone = sanitizePhone(item.telefone);
      const mensagem = sanitizeText(item.mensagem, 2000);
      if (!id || !telefone || !mensagem) continue;

      const frequencia = sanitizeFrequency(item.frequencia);
      const horario = sanitizeTime(item.horario);
      const rawTz = Number(item.timezoneOffsetMinutes);
      const timezoneOffsetMinutes = Number.isFinite(rawTz)
        ? Math.max(-840, Math.min(840, Math.round(rawTz)))
        : 180;
      const rawInterval = Number(item.intervaloDias);
      const intervaloDias = Number.isFinite(rawInterval)
        ? Math.max(1, Math.min(90, Math.round(rawInterval)))
        : 1;
      const ativo = Boolean(item.ativo);

      let proximoEnvioEm =
        typeof item.proximoEnvioEm === 'string' && !Number.isNaN(Date.parse(item.proximoEnvioEm))
          ? item.proximoEnvioEm
          : undefined;

      if (ativo && !proximoEnvioEm) {
        proximoEnvioEm = computeNextRunIso(
          nowMs,
          frequencia,
          horario,
          timezoneOffsetMinutes,
          intervaloDias,
          false
        );
      }

      out.push({
        id,
        titulo: sanitizeText(item.titulo, 100) || 'Mensagem agendada',
        telefone,
        mensagem,
        frequencia,
        intervaloDias: frequencia === 'interval' ? intervaloDias : undefined,
        horario,
        timezoneOffsetMinutes,
        ativo,
        ultimoEnvioEm: typeof item.ultimoEnvioEm === 'string' ? item.ultimoEnvioEm : undefined,
        proximoEnvioEm: ativo ? proximoEnvioEm : undefined,
      });
    }
    return out;
  };

  const resolveRecipientJid = async (client: WASocket, digits: string): Promise<string> => {
    const defaultJid = `${digits}@s.whatsapp.net`;
    try {
      const checks = await client.onWhatsApp(defaultJid);
      if (Array.isArray(checks) && checks[0]?.exists && checks[0]?.jid) {
        return checks[0].jid;
      }
      // Fallback para números brasileiros com/sem o 9º dígito
      if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
        const altDigits =
          digits.length === 13
            ? `${digits.slice(0, 4)}${digits.slice(5)}`
            : `${digits.slice(0, 4)}9${digits.slice(4)}`;
        const altChecks = await client.onWhatsApp(`${altDigits}@s.whatsapp.net`);
        if (Array.isArray(altChecks) && altChecks[0]?.exists && altChecks[0]?.jid) {
          return altChecks[0].jid;
        }
      }
    } catch {
      // Fall back to standard JID format
    }
    return defaultJid;
  };

  const sendDirectMessage = async (
    rawPhone: unknown,
    rawMessage: unknown,
    titulo?: string
  ): Promise<{ ok: boolean; error?: string; telefone?: string }> => {
    const telefone = sanitizePhone(rawPhone);
    const mensagem = sanitizeText(rawMessage, 2000);
    if (!telefone) {
      return {
        ok: false,
        error: 'Informe um número válido com DDI e DDD (ex.: 5548999999999).',
      };
    }
    if (!mensagem) {
      return { ok: false, error: 'Digite uma mensagem antes de enviar.' };
    }
    if (!sock || state !== 'connected') {
      return {
        ok: false,
        error: 'WhatsApp não está conectado. Escaneie o QR Code primeiro.',
      };
    }

    try {
      const finalText = formatMessageText(mensagem, titulo || '');
      const jid = await resolveRecipientJid(sock, telefone);
      await sock.sendMessage(jid, { text: finalText });
      appendLog({
        telefone,
        titulo,
        mensagemPreview: finalText.slice(0, 120),
        status: 'success',
      });
      return { ok: true, telefone };
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'Falha ao enviar mensagem';
      appendLog({
        telefone,
        titulo,
        mensagemPreview: mensagem.slice(0, 120),
        status: 'error',
        detalhe: detail,
      });
      return { ok: false, error: detail, telefone };
    }
  };

  const clearReconnectTimer = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const stopSocket = async (logout: boolean) => {
    clearReconnectTimer();
    const current = sock;
    sock = null;
    if (current) {
      try {
        current.ev.removeAllListeners('connection.update');
        current.ev.removeAllListeners('creds.update');
        if (logout && state === 'connected') {
          await current.logout();
        } else {
          current.end(undefined);
        }
      } catch {
        // Ignore socket teardown errors
      }
    }
  };

  const startSocket = async () => {
    if (isStarting || state === 'connected') return;
    isStarting = true;
    manualDisconnect = false;
    lastError = null;
    clearReconnectTimer();

    try {
      await stopSocket(false);
      ensureAuthDir();
      state = 'connecting';

      const { state: authState, saveCreds } = await useMultiFileAuthState(authDir);
      let version: [number, number, number] | undefined;
      try {
        const latest = await fetchLatestBaileysVersion();
        version = latest.version;
      } catch {
        // Use Baileys built-in fallback version
      }

      const client = makeWASocket({
        version,
        auth: authState,
        logger,
        browser: Browsers.ubuntu('AutomacaoCasa'),
        printQRInTerminal: false,
        markOnlineOnConnect: false,
        syncFullHistory: false,
      });

      sock = client;

      client.ev.on('creds.update', () => {
        void saveCreds().catch(() => null);
      });

      client.ev.on('connection.update', (update) => {
        if (sock !== client) return;

        if (update.qr) {
          QRCode.toDataURL(update.qr, { width: 280, margin: 2 })
            .then((url) => {
              if (sock !== client) return;
              qrDataUrl = url;
              state = 'qr';
              lastError = null;
            })
            .catch(() => {
              lastError = 'Não foi possível gerar a imagem do QR Code.';
            });
        }

        if (update.connection === 'open') {
          state = 'connected';
          qrDataUrl = null;
          lastError = null;
          reconnectAttempts = 0;
          const rawId = client.user?.id || '';
          connectedPhone = rawId.split(':')[0].split('@')[0] || null;
          connectedName = client.user?.name || null;
          return;
        }

        if (update.connection === 'close') {
          const statusCode = (
            update.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined
          )?.output?.statusCode;

          sock = null;
          qrDataUrl = null;
          connectedPhone = null;
          connectedName = null;

          if (manualDisconnect) {
            state = 'disconnected';
            return;
          }

          if (statusCode === DisconnectReason.loggedOut) {
            clearAuthCreds();
            state = 'disconnected';
            lastError = 'Sessão encerrada no celular. Gere um novo QR Code para reconectar.';
            reconnectAttempts = 0;
            return;
          }

          if (reconnectAttempts < MAX_RECONNECT_ATTEMPTS) {
            reconnectAttempts += 1;
            state = 'connecting';
            const delayMs =
              statusCode === DisconnectReason.restartRequired ? 1000 : 3000 * reconnectAttempts;
            reconnectTimer = setTimeout(() => {
              void startSocket();
            }, delayMs);
          } else {
            state = 'error';
            lastError =
              'Não foi possível manter a conexão com o WhatsApp. Clique em Reconectar / Gerar QR Code.';
          }
        }
      });
    } catch (err) {
      state = 'error';
      lastError =
        err instanceof Error ? err.message : 'Erro ao iniciar conexão com o WhatsApp.';
      sock = null;
    } finally {
      isStarting = false;
    }
  };

  let isProcessingSchedules = false;
  const processDueSchedules = async () => {
    if (isProcessingSchedules || state !== 'connected' || !sock) return;
    isProcessingSchedules = true;
    try {
      const nowMs = Date.now();
      let changed = false;

      for (let i = 0; i < schedules.length; i++) {
        const item = schedules[i];
        if (!item.ativo || !item.proximoEnvioEm) continue;
        const dueMs = Date.parse(item.proximoEnvioEm);
        if (Number.isNaN(dueMs) || dueMs > nowMs) continue;

        const res = await sendDirectMessage(item.telefone, item.mensagem, item.titulo);
        const nowIso = new Date(nowMs).toISOString();
        const nextIso = computeNextRunIso(
          nowMs,
          item.frequencia,
          item.horario,
          item.timezoneOffsetMinutes,
          item.intervaloDias,
          true
        );

        if (res.ok) {
          schedules[i] = {
            ...item,
            ultimoEnvioEm: nowIso,
            proximoEnvioEm: nextIso,
            ativo: item.frequencia === 'once' ? false : item.ativo,
          };
          changed = true;
        } else {
          // Adia próxima tentativa em 5 minutos para evitar loop de erro
          schedules[i] = {
            ...item,
            proximoEnvioEm: new Date(nowMs + 5 * 60 * 1000).toISOString(),
          };
          changed = true;
        }
      }

      if (changed) {
        saveSchedulesToDisk();
      }
    } finally {
      isProcessingSchedules = false;
    }
  };

  loadSchedulesFromDisk();

  // Só reconecta automaticamente na subida se já houver sessão pareada salva no servidor
  if (hasSavedCreds()) {
    void startSocket();
  }

  setInterval(() => {
    void processDueSchedules();
  }, 15_000);

  const buildStatusPayload = () => ({
    state,
    qrDataUrl,
    connectedPhone,
    connectedName,
    lastError,
    hasSavedSession: hasSavedCreds(),
    logs,
    schedules,
  });

  app.get('/api/whatsapp/status', (_req: Request, res: Response) => {
    res.json(buildStatusPayload());
  });

  app.post('/api/whatsapp/connect', async (req: Request, res: Response) => {
    const forceNew = Boolean(req.body?.reset);
    if (forceNew) {
      manualDisconnect = true;
      await stopSocket(false);
      clearAuthCreds();
      reconnectAttempts = 0;
    }
    if (state !== 'connected' && !isStarting) {
      void startSocket();
    }
    res.json({ ok: true, ...buildStatusPayload() });
  });

  app.post('/api/whatsapp/disconnect', async (_req: Request, res: Response) => {
    manualDisconnect = true;
    reconnectAttempts = 0;
    await stopSocket(true);
    clearAuthCreds();
    qrDataUrl = null;
    connectedPhone = null;
    connectedName = null;
    lastError = null;
    state = 'disconnected';
    res.json({ ok: true, ...buildStatusPayload() });
  });

  app.post('/api/whatsapp/send', async (req: Request, res: Response) => {
    const result = await sendDirectMessage(
      req.body?.telefone,
      req.body?.mensagem,
      sanitizeText(req.body?.titulo, 100) || 'Envio manual'
    );
    if (!result.ok) {
      res.status(state === 'connected' ? 400 : 409).json({
        ok: false,
        error: result.error,
        logs,
      });
      return;
    }
    res.json({ ok: true, telefone: result.telefone, logs });
  });

  app.post('/api/whatsapp/schedules', (req: Request, res: Response) => {
    const rawList = Array.isArray(req.body?.schedules) ? req.body.schedules : null;
    if (!rawList) {
      res.status(400).json({ ok: false, error: 'Lista de agendamentos inválida.' });
      return;
    }
    schedules = normalizeSchedules(rawList);
    saveSchedulesToDisk();
    void processDueSchedules();
    res.json({ ok: true, schedules });
  });
}
