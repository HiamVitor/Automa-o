export const API_BASE_STORAGE_KEY = 'hiam_apiBaseUrl';

export function normalizeApiBaseUrl(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    const isLocalHost =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocalHost)) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

export function getApiBaseUrlOverride(): string {
  try {
    return normalizeApiBaseUrl(localStorage.getItem(API_BASE_STORAGE_KEY));
  } catch {
    return '';
  }
}

export function getEnvApiBaseUrl(): string {
  return normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL as string | undefined);
}

export function getApiBaseUrl(): string {
  return getApiBaseUrlOverride() || getEnvApiBaseUrl();
}

export function setApiBaseUrlOverride(raw: string): { ok: boolean; value: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    try {
      localStorage.removeItem(API_BASE_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
    return { ok: true, value: '' };
  }

  const normalized = normalizeApiBaseUrl(trimmed);
  if (!normalized) {
    return { ok: false, value: '' };
  }

  try {
    localStorage.setItem(API_BASE_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage failures
  }
  return { ok: true, value: normalized };
}

export function buildApiUrl(path: string): string {
  const safePath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${safePath}` : safePath;
}

export async function testApiConnection(rawBase?: string): Promise<{
  ok: boolean;
  target: string;
  message: string;
}> {
  let base = '';
  if (typeof rawBase === 'string' && rawBase.trim()) {
    base = normalizeApiBaseUrl(rawBase);
    if (!base) {
      return {
        ok: false,
        target: rawBase.trim(),
        message: 'Informe uma URL válida começando com https:// (sem caminho extra).',
      };
    }
  } else {
    base = getApiBaseUrl();
  }

  const endpoint = base ? `${base}/api/health` : '/api/health';
  try {
    const resp = await fetch(endpoint, {
      method: 'GET',
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) {
      return {
        ok: false,
        target: base || 'mesmo servidor',
        message: `Servidor respondeu com HTTP ${resp.status}.`,
      };
    }
    const data = (await resp.json().catch(() => null)) as { ok?: boolean; service?: string } | null;
    if (!data?.ok) {
      return {
        ok: false,
        target: base || 'mesmo servidor',
        message: 'Resposta inesperada do servidor (verifique se a URL aponta para o Automação Casa).',
      };
    }
    return {
      ok: true,
      target: base || 'mesmo servidor',
      message: base
        ? `Conectado com sucesso ao servidor ${base}!`
        : 'Conectado ao servidor local com sucesso!',
    };
  } catch {
    return {
      ok: false,
      target: base || 'mesmo servidor',
      message:
        'Não foi possível conectar. Confira se a URL está correta e se este endereço está liberado em ALLOWED_ORIGINS no servidor.',
    };
  }
}
