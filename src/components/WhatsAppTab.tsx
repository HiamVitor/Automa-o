import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  History,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  Trash2,
  Unplug,
  X,
} from 'lucide-react';
import { buildApiUrl } from '../utils/api';
import type {
  WhatsAppFrequency,
  WhatsAppLogEntry,
  WhatsAppSchedule,
  WhatsAppStatusResponse,
} from '../types';

interface WhatsAppTabProps {
  schedules: WhatsAppSchedule[];
  onSaveSchedules: (next: WhatsAppSchedule[]) => void;
  onRequestConfirm: (message: string, onConfirm: () => void) => void;
  onNotify: (msg: string, variant?: 'success' | 'error' | 'info') => void;
}

const FREQUENCY_LABELS: Record<WhatsAppFrequency, string> = {
  once: 'Uma vez',
  daily: 'Diário',
  weekly: 'Semanal',
  monthly: 'Mensal',
  interval: 'A cada X dias',
};

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function normalizePhoneDisplay(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) {
    digits = `55${digits}`;
  }
  return digits;
}

export const WhatsAppTab: React.FC<WhatsAppTabProps> = ({
  schedules,
  onSaveSchedules,
  onRequestConfirm,
  onNotify,
}) => {
  const [status, setStatus] = useState<WhatsAppStatusResponse>({
    state: 'disconnected',
    qrDataUrl: null,
    connectedPhone: null,
    connectedName: null,
    lastError: null,
    hasSavedSession: false,
    logs: [],
    schedules: [],
  });
  const [loadingAction, setLoadingAction] = useState<'connect' | 'disconnect' | 'send' | null>(null);
  const [quickPhone, setQuickPhone] = useState('');
  const [quickMessage, setQuickMessage] = useState('');

  // Modal de agendamento
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titulo, setTitulo] = useState('');
  const [telefone, setTelefone] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [frequencia, setFrequencia] = useState<WhatsAppFrequency>('daily');
  const [intervaloDias, setIntervaloDias] = useState(7);
  const [horario, setHorario] = useState('09:00');
  const [ativo, setAtivo] = useState(true);

  const syncedOnceRef = useRef(false);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  const fetchStatus = useCallback(async () => {
    try {
      const resp = await fetch(buildApiUrl('/api/whatsapp/status'));
      if (!resp.ok) return;
      const data = (await resp.json()) as WhatsAppStatusResponse;
      setStatus(data);
    } catch {
      // Keep last known UI status silently while polling
    }
  }, []);

  const syncSchedulesToServer = useCallback(async (list: WhatsAppSchedule[]) => {
    try {
      const resp = await fetch(buildApiUrl('/api/whatsapp/schedules'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schedules: list }),
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { schedules?: WhatsAppSchedule[] };
      if (Array.isArray(data.schedules)) {
        setStatus((prev) => ({ ...prev, schedules: data.schedules! }));
      }
    } catch {
      // Will re-sync next time the server is reachable
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (!syncedOnceRef.current) {
      syncedOnceRef.current = true;
      void syncSchedulesToServer(schedules);
      return;
    }
    void syncSchedulesToServer(schedules);
  }, [schedules, syncSchedulesToServer]);

  useEffect(() => {
    const intervalMs =
      status.state === 'connecting' || status.state === 'qr' ? 2500 : 10_000;
    const id = setInterval(() => {
      void fetchStatus();
    }, intervalMs);
    return () => clearInterval(id);
  }, [status.state, fetchStatus]);

  const handleConnect = async (reset = false) => {
    setLoadingAction('connect');
    try {
      const resp = await fetch(buildApiUrl('/api/whatsapp/connect'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reset }),
      });
      const data = (await resp.json().catch(() => null)) as WhatsAppStatusResponse | null;
      if (data) setStatus(data);
      onNotify(
        reset
          ? 'Gerando um novo QR Code...'
          : 'Iniciando conexão com o WhatsApp...',
        'info'
      );
      setTimeout(() => void fetchStatus(), 1500);
    } catch {
      onNotify('Não foi possível falar com o servidor WhatsApp.', 'error');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleDisconnect = () => {
    onRequestConfirm(
      'Deseja desconectar seu WhatsApp deste servidor? Será necessário escanear o QR Code novamente.',
      async () => {
        setLoadingAction('disconnect');
        try {
          const resp = await fetch(buildApiUrl('/api/whatsapp/disconnect'), {
            method: 'POST',
          });
          const data = (await resp.json().catch(() => null)) as WhatsAppStatusResponse | null;
          if (data) setStatus(data);
          onNotify('WhatsApp desconectado.', 'info');
        } catch {
          onNotify('Erro ao desconectar o WhatsApp.', 'error');
        } finally {
          setLoadingAction(null);
        }
      }
    );
  };

  const handleQuickSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = normalizePhoneDisplay(quickPhone);
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      onNotify('Informe um número válido com DDI e DDD (ex.: 5548999999999).', 'error');
      return;
    }
    if (!quickMessage.trim()) {
      onNotify('Escreva uma mensagem antes de enviar.', 'error');
      return;
    }

    setLoadingAction('send');
    try {
      const resp = await fetch(buildApiUrl('/api/whatsapp/send'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telefone: cleanPhone,
          mensagem: quickMessage.trim(),
          titulo: 'Envio manual',
        }),
      });
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        logs?: WhatsAppLogEntry[];
      } | null;

      if (data?.logs) {
        setStatus((prev) => ({ ...prev, logs: data.logs! }));
      }
      if (!resp.ok || !data?.ok) {
        onNotify(data?.error || 'Não foi possível enviar a mensagem.', 'error');
        return;
      }
      setQuickMessage('');
      onNotify('Mensagem enviada pelo seu WhatsApp!', 'success');
    } catch {
      onNotify('Erro de conexão ao enviar mensagem.', 'error');
    } finally {
      setLoadingAction(null);
    }
  };

  const handleSendScheduleNow = async (item: WhatsAppSchedule) => {
    if (status.state !== 'connected') {
      onNotify('Conecte o WhatsApp via QR Code primeiro.', 'error');
      return;
    }
    setLoadingAction('send');
    try {
      const resp = await fetch(buildApiUrl('/api/whatsapp/send'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telefone: item.telefone,
          mensagem: item.mensagem,
          titulo: item.titulo,
        }),
      });
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        logs?: WhatsAppLogEntry[];
      } | null;
      if (data?.logs) {
        setStatus((prev) => ({ ...prev, logs: data.logs! }));
      }
      if (!resp.ok || !data?.ok) {
        onNotify(data?.error || 'Falha ao enviar teste.', 'error');
        return;
      }
      onNotify(`Mensagem "${item.titulo}" enviada!`, 'success');
    } catch {
      onNotify('Erro ao enviar teste.', 'error');
    } finally {
      setLoadingAction(null);
    }
  };

  const openAddSchedule = () => {
    setEditingId(null);
    setTitulo('');
    setTelefone(status.connectedPhone || '');
    setMensagem('Olá! Lembrete automático ({data}): {titulo}');
    setFrequencia('daily');
    setIntervaloDias(7);
    setHorario('09:00');
    setAtivo(true);
    setModalOpen(true);
  };

  const openEditSchedule = (item: WhatsAppSchedule) => {
    setEditingId(item.id);
    setTitulo(item.titulo);
    setTelefone(item.telefone);
    setMensagem(item.mensagem);
    setFrequencia(item.frequencia);
    setIntervaloDias(item.intervaloDias || 7);
    setHorario(item.horario || '09:00');
    setAtivo(item.ativo);
    setModalOpen(true);
  };

  const handleSaveScheduleForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = normalizePhoneDisplay(telefone);
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      onNotify('Informe um número válido com DDI e DDD (ex.: 5548999999999).', 'error');
      return;
    }
    if (!mensagem.trim()) {
      onNotify('Escreva a mensagem do agendamento.', 'error');
      return;
    }

    const entry: WhatsAppSchedule = {
      id: editingId || `sched-${Date.now()}`,
      titulo: titulo.trim() || 'Mensagem agendada',
      telefone: cleanPhone,
      mensagem: mensagem.trim(),
      frequencia,
      intervaloDias:
        frequencia === 'interval' ? Math.max(1, Math.min(90, intervaloDias || 1)) : undefined,
      horario: /^([01]\d|2[0-3]):[0-5]\d$/.test(horario.trim()) ? horario.trim() : '09:00',
      timezoneOffsetMinutes: new Date().getTimezoneOffset(),
      ativo,
      ultimoEnvioEm: editingId
        ? schedules.find((s) => s.id === editingId)?.ultimoEnvioEm
        : undefined,
    };

    const next = editingId
      ? schedules.map((s) => (s.id === editingId ? entry : s))
      : [entry, ...schedules];

    onSaveSchedules(next);
    setModalOpen(false);
    onNotify(
      editingId ? 'Agendamento atualizado!' : 'Agendamento criado!',
      'success'
    );
  };

  const handleToggleSchedule = (id: string) => {
    const next = schedules.map((s) =>
      s.id === id
        ? {
            ...s,
            ativo: !s.ativo,
            proximoEnvioEm: undefined,
            timezoneOffsetMinutes: new Date().getTimezoneOffset(),
          }
        : s
    );
    onSaveSchedules(next);
  };

  const handleDeleteSchedule = (id: string) => {
    onRequestConfirm('Deseja realmente remover este agendamento?', () => {
      onSaveSchedules(schedules.filter((s) => s.id !== id));
      onNotify('Agendamento removido.', 'info');
    });
  };

  const serverScheduleById = new Map(status.schedules.map((s) => [s.id, s]));

  const statusBadge = (() => {
    switch (status.state) {
      case 'connected':
        return {
          label: 'Conectado',
          className: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
        };
      case 'qr':
        return {
          label: 'Aguardando leitura do QR Code',
          className: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
        };
      case 'connecting':
        return {
          label: 'Conectando...',
          className: 'bg-sky-500/15 text-sky-400 border-sky-500/30',
        };
      case 'error':
        return {
          label: 'Erro de conexão',
          className: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
        };
      default:
        return {
          label: 'Desconectado',
          className: 'bg-slate-800 text-slate-400 border-slate-700',
        };
    }
  })();

  return (
    <section className="space-y-6 sm:space-y-8">
      <header className="bg-slate-900/60 border border-slate-800/60 p-4 sm:p-6 rounded-2xl backdrop-blur-md shadow-xl flex flex-wrap justify-between items-center gap-4">
        <div className="min-w-0">
          <span className="text-[11px] sm:text-xs uppercase tracking-widest text-emerald-400 font-bold">
            Conexão Direta via QR Code
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1 flex items-center gap-2.5">
            <MessageCircle className="w-7 h-7 text-emerald-400 shrink-0" />
            <span>WhatsApp Automático</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`text-xs font-semibold px-3 py-1.5 rounded-lg border ${statusBadge.className}`}
          >
            {statusBadge.label}
          </span>
          <button
            type="button"
            onClick={() => void fetchStatus()}
            className="bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold px-3 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            title="Atualizar status"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Atualizar</span>
          </button>
          {status.state === 'connected' ? (
            <button
              type="button"
              disabled={loadingAction !== null}
              onClick={handleDisconnect}
              className="bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            >
              <Unplug className="w-4 h-4" />
              <span>Desconectar</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={loadingAction !== null}
              onClick={() => void handleConnect(status.state === 'error')}
              className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-xl transition shadow-lg shadow-emerald-600/20 flex items-center gap-2 cursor-pointer"
            >
              {loadingAction === 'connect' || status.state === 'connecting' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <QrCode className="w-4 h-4" />
              )}
              <span>
                {status.state === 'qr'
                  ? 'Atualizar QR Code'
                  : 'Conectar / Gerar QR Code'}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* PAINEL DE CONEXÃO / QR CODE */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl">
        {status.state === 'connected' ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">
                  WhatsApp conectado e pronto para enviar!
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {status.connectedName ? (
                    <>
                      Conta: <strong className="text-slate-200">{status.connectedName}</strong> ·{' '}
                    </>
                  ) : null}
                  Número:{' '}
                  <span className="font-mono text-emerald-400">
                    {status.connectedPhone || 'Identificado'}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openAddSchedule}
              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition flex items-center gap-2 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Agendamento</span>
            </button>
          </div>
        ) : status.state === 'qr' && status.qrDataUrl ? (
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="bg-white p-3 rounded-2xl shadow-lg shrink-0">
              <img
                src={status.qrDataUrl}
                alt="QR Code para conectar WhatsApp"
                className="w-56 h-56 sm:w-64 sm:h-64 block"
              />
            </div>
            <div className="space-y-3 text-sm text-slate-300 max-w-lg">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <QrCode className="w-5 h-5 text-emerald-400" />
                <span>Escaneie com o seu WhatsApp</span>
              </h3>
              <ol className="list-decimal list-inside space-y-1.5 text-xs sm:text-sm text-slate-300">
                <li>Abra o <strong>WhatsApp</strong> no seu celular.</li>
                <li>
                  Toque em <strong>Dispositivos conectados</strong> (menu ou configurações).
                </li>
                <li>
                  Toque em <strong>Conectar dispositivo</strong> e aponte a câmera para o QR Code ao lado.
                </li>
              </ol>
              <p className="text-xs text-slate-500">
                O QR Code atualiza automaticamente. Assim que ler, esta tela mudará para{' '}
                <strong className="text-emerald-400">Conectado</strong>.
              </p>
              <button
                type="button"
                onClick={() => void handleConnect(true)}
                className="text-xs font-semibold text-amber-400 hover:text-amber-300 cursor-pointer underline underline-offset-4"
              >
                Gerar novo QR Code
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-white">
                {status.state === 'connecting'
                  ? 'Preparando conexão com o WhatsApp...'
                  : 'Nenhum WhatsApp conectado ainda'}
              </h3>
              <p className="text-xs text-slate-400 max-w-xl">
                {status.lastError ? (
                  <span className="text-rose-400 font-medium">{status.lastError}</span>
                ) : (
                  'Clique em "Conectar / Gerar QR Code" para vincular seu número e enviar mensagens manuais ou agendadas diretamente pelo servidor.'
                )}
              </p>
            </div>
            {status.state === 'connecting' && (
              <div className="flex items-center gap-2 text-xs text-sky-400 shrink-0">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Aguardando QR Code...</span>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 pt-4 border-t border-slate-800/80 flex items-start gap-2.5 text-[11px] sm:text-xs text-amber-300/90">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <p>
            No plano gratuito do Render, o servidor hiberna após ~15 min sem uso e reinícios podem apagar a sessão local (exigindo ler o QR Code novamente). Enquanto o servidor estiver ativo, os agendamentos disparam automaticamente.
          </p>
        </div>
      </div>

      {/* ENVIO RÁPIDO + AGENDAMENTOS */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <form
          onSubmit={(e) => void handleQuickSend(e)}
          className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4 h-fit"
        >
          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-emerald-400" />
            <span>Enviar Mensagem Agora</span>
          </h3>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Número (DDI + DDD + Número)
            </label>
            <input
              type="tel"
              value={quickPhone}
              onChange={(e) => setQuickPhone(e.target.value)}
              placeholder="Ex.: 5548999999999"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
              Mensagem
            </label>
            <textarea
              rows={4}
              value={quickMessage}
              onChange={(e) => setQuickMessage(e.target.value)}
              placeholder="Digite a mensagem para testar o envio..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="submit"
            disabled={loadingAction === 'send' || status.state !== 'connected'}
            className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold py-2.5 px-4 rounded-xl transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {loadingAction === 'send' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            <span>Enviar pelo meu WhatsApp</span>
          </button>
        </form>

        <div className="xl:col-span-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-cyan-400" />
              <span>Mensagens Automáticas Agendadas ({schedules.length})</span>
            </h3>
            <button
              type="button"
              onClick={openAddSchedule}
              className="bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Adicionar</span>
            </button>
          </div>

          {schedules.length === 0 ? (
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-400">
              Nenhum agendamento cadastrado. Crie um para enviar lembretes automáticos (diário, semanal, mensal ou a cada X dias).
            </div>
          ) : (
            <div className="space-y-3">
              {schedules.map((item) => {
                const live = serverScheduleById.get(item.id);
                const nextIso = live?.proximoEnvioEm ?? item.proximoEnvioEm;
                const lastIso = live?.ultimoEnvioEm ?? item.ultimoEnvioEm;
                return (
                  <div
                    key={item.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-bold text-white">{item.titulo}</h4>
                          <span
                            className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${
                              item.ativo
                                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                : 'bg-slate-800 text-slate-400 border-slate-700'
                            }`}
                          >
                            {item.ativo ? 'Ativo' : 'Pausado'}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {item.frequencia === 'interval'
                              ? `A cada ${item.intervaloDias || 1} dia(s)`
                              : FREQUENCY_LABELS[item.frequencia]}{' '}
                            · {item.horario}
                          </span>
                        </div>
                        <p className="text-xs font-mono text-emerald-400 mt-0.5">
                          {item.telefone}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleSendScheduleNow(item)}
                          disabled={loadingAction === 'send' || status.state !== 'connected'}
                          className="bg-emerald-600/20 hover:bg-emerald-600/30 disabled:opacity-40 text-emerald-400 border border-emerald-500/30 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                          title="Enviar teste agora"
                        >
                          Enviar agora
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSchedule(item.id)}
                          className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                        >
                          {item.ativo ? 'Pausar' : 'Ativar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditSchedule(item)}
                          className="text-amber-400 hover:text-amber-300 p-1.5 cursor-pointer"
                          title="Editar"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSchedule(item.id)}
                          className="text-rose-400 hover:text-rose-300 p-1.5 cursor-pointer"
                          title="Excluir"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 whitespace-pre-wrap break-words bg-slate-900/70 border border-slate-800/70 rounded-lg px-3 py-2">
                      {item.mensagem}
                    </p>

                    <div className="flex flex-wrap gap-4 text-[11px] text-slate-500 font-mono">
                      <span>Próximo: {item.ativo ? formatDateTime(nextIso) : 'Pausado'}</span>
                      <span>Último: {formatDateTime(lastIso)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* HISTÓRICO DE ENVIOS */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-3">
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <History className="w-4 h-4 text-slate-400" />
          <span>Histórico Recente de Envios ({status.logs.length})</span>
        </h3>
        {status.logs.length === 0 ? (
          <p className="text-xs text-slate-500">
            Nenhum envio registrado nesta execução do servidor ainda.
          </p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {status.logs.map((log) => (
              <div
                key={log.id}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold ${
                        log.status === 'success' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {log.status === 'success' ? 'Enviada' : 'Erro'}
                    </span>
                    <span className="font-mono text-slate-300">{log.telefone}</span>
                    {log.titulo && (
                      <span className="text-slate-500">· {log.titulo}</span>
                    )}
                  </div>
                  <p className="text-slate-400 truncate max-w-xl">
                    {log.status === 'error' && log.detalhe ? log.detalhe : log.mensagemPreview}
                  </p>
                </div>
                <span className="text-[11px] text-slate-500 font-mono shrink-0">
                  {formatDateTime(log.enviadoEm)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL AGENDAMENTO */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 my-auto">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-cyan-400" />
                <span>{editingId ? 'Editar Agendamento' : 'Novo Agendamento'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveScheduleForm} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Título / Identificação
                </label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ex.: Atualizar Financeiro / Conta de Luz"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  WhatsApp Destino (DDI + DDD + Número)
                </label>
                <input
                  type="tel"
                  required
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="Ex.: 5548999999999"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className={frequencia === 'interval' ? 'sm:col-span-1' : 'sm:col-span-2'}>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Frequência
                  </label>
                  <select
                    value={frequencia}
                    onChange={(e) => setFrequencia(e.target.value as WhatsAppFrequency)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                  >
                    <option value="once">Uma vez</option>
                    <option value="daily">Diário</option>
                    <option value="weekly">Semanal</option>
                    <option value="monthly">Mensal</option>
                    <option value="interval">A cada X dias</option>
                  </select>
                </div>

                {frequencia === 'interval' && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                      Dias
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={intervaloDias}
                      onChange={(e) =>
                        setIntervaloDias(Math.max(1, Math.min(90, Number(e.target.value) || 1)))
                      }
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Horário
                  </label>
                  <input
                    type="time"
                    value={horario}
                    onChange={(e) => setHorario(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Mensagem
                </label>
                <textarea
                  rows={4}
                  required
                  value={mensagem}
                  onChange={(e) => setMensagem(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-cyan-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Variáveis disponíveis: <code className="text-slate-300">{'{titulo}'}</code> e{' '}
                  <code className="text-slate-300">{'{data}'}</code>.
                </p>
              </div>

              <label className="flex items-center space-x-3 bg-slate-950 border border-slate-800 p-3 rounded-xl cursor-pointer">
                <input
                  type="checkbox"
                  checked={ativo}
                  onChange={(e) => setAtivo(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500"
                />
                <span className="text-xs font-semibold text-white">
                  Manter agendamento ativo
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold px-4 py-2.5 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold px-5 py-2.5 rounded-xl cursor-pointer"
                >
                  Salvar Agendamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
