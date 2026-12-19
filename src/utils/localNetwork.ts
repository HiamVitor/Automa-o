import type { DeviceIpProfile, SmartDevice } from '../types';

export function validateLocalIpInput(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .trim();
  if (!cleaned) return null;

  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?::(\d{1,5}))?$/.exec(
    cleaned
  );
  if (!match) return null;

  const octets = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
  if (octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) return null;

  // Reject wildcard / metadata link-local addresses
  if (octets.every((o) => o === 0)) return null;
  if (octets[0] === 169 && octets[1] === 254) return null;

  if (match[5]) {
    const port = Number(match[5]);
    if (Number.isNaN(port) || port < 1 || port > 65535) return null;
    return `${octets.join('.')}:${port}`;
  }
  return octets.join('.');
}

export function sanitizeDevicePath(raw: string): string {
  const trimmed = raw.trim().replace(/[\r\n\s]+/g, (s) => (s.includes(' ') ? '%20' : ''));
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function getPresetCommands(profile: DeviceIpProfile): {
  ligar: string;
  desligar: string;
  method: 'GET' | 'POST';
} {
  switch (profile) {
    case 'tasmota':
      return {
        ligar: '/cm?cmnd=Power%20On',
        desligar: '/cm?cmnd=Power%20Off',
        method: 'GET',
      };
    case 'shelly':
      return {
        ligar: '/relay/0?turn=on',
        desligar: '/relay/0?turn=off',
        method: 'GET',
      };
    case 'esphome':
      return {
        ligar: '/switch/relay/turn_on',
        desligar: '/switch/relay/turn_off',
        method: 'POST',
      };
    case 'custom':
      return {
        ligar: '/on',
        desligar: '/off',
        method: 'GET',
      };
    case 'info_only':
    default:
      return {
        ligar: '',
        desligar: '',
        method: 'GET',
      };
  }
}

export function buildLocalIpPanelHref(ipLocal?: string): string | null {
  if (!ipLocal) return null;
  const valid = validateLocalIpInput(ipLocal);
  if (!valid) return null;
  return `http://${valid}`;
}

export async function triggerLocalDeviceByIp(
  device: SmartDevice,
  nextAtivo: boolean
): Promise<{
  attempted: boolean;
  ok: boolean;
  blockedMixedContent?: boolean;
  message: string;
}> {
  if (!device.ipLocal) {
    return { attempted: false, ok: true, message: '' };
  }
  const validIp = validateLocalIpInput(device.ipLocal);
  if (!validIp) {
    return {
      attempted: false,
      ok: false,
      message: 'IP local configurado é inválido.',
    };
  }

  const profile: DeviceIpProfile = device.ipProfile || 'tasmota';
  if (profile === 'info_only') {
    return { attempted: false, ok: true, message: '' };
  }

  const preset = getPresetCommands(profile);
  const rawPath = nextAtivo
    ? device.comandoLigar || preset.ligar
    : device.comandoDesligar || preset.desligar;
  const safePath = sanitizeDevicePath(rawPath);

  if (!safePath) {
    return { attempted: false, ok: true, message: '' };
  }

  const targetUrl = `http://${validIp}${safePath}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    await fetch(targetUrl, {
      method: preset.method,
      mode: 'no-cors',
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return {
      attempted: true,
      ok: true,
      message: `Comando enviado para ${validIp} (${nextAtivo ? 'Ligar' : 'Desligar'}).`,
    };
  } catch {
    clearTimeout(timeout);
    const isHttpsOrigin =
      typeof window !== 'undefined' && window.location.protocol === 'https:';
    return {
      attempted: true,
      ok: false,
      blockedMixedContent: isHttpsOrigin,
      message: isHttpsOrigin
        ? `Navegador bloqueou HTTP local (${validIp}) a partir de HTTPS. Permita "Conteúdo inseguro" nas configurações do site ou use Webhook HTTPS (Home Assistant / Túnel).`
        : `Não foi possível alcançar o IP ${validIp} na rede local.`,
    };
  }
}
