const HASH_PREFIX = 'sha256$';
const ENC_PREFIX = 'enc:v1:';
const VAULT_NS = 'automacao-casa-sync-v1';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function isHashedPassword(stored: string): boolean {
  return typeof stored === 'string' && stored.startsWith(HASH_PREFIX);
}

export async function hashAdminPassword(plain: string): Promise<string> {
  if (!plain) return '';
  if (isHashedPassword(plain)) return plain;
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined;
  if (!subtle) return plain;

  const salt = new Uint8Array(12);
  crypto.getRandomValues(salt);
  const saltHex = toHex(salt);
  const data = new TextEncoder().encode(`${saltHex}:${plain}`);
  const digest = await subtle.digest('SHA-256', toArrayBuffer(data));
  return `${HASH_PREFIX}${saltHex}$${toHex(new Uint8Array(digest))}`;
}

export async function verifyAdminPassword(
  plain: string,
  stored: string
): Promise<boolean> {
  if (!stored) return false;
  if (!isHashedPassword(stored)) {
    return plain === stored;
  }
  const rest = stored.slice(HASH_PREFIX.length);
  const sepIdx = rest.indexOf('$');
  if (sepIdx <= 0) return false;
  const saltHex = rest.slice(0, sepIdx);
  const expectedHash = rest.slice(sepIdx + 1);
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined;
  if (!subtle) return false;

  const data = new TextEncoder().encode(`${saltHex}:${plain}`);
  const digest = await subtle.digest('SHA-256', toArrayBuffer(data));
  return toHex(new Uint8Array(digest)) === expectedHash;
}

async function deriveVaultKey(ownerScope: string): Promise<CryptoKey | null> {
  const subtle = typeof crypto !== 'undefined' ? crypto.subtle : undefined;
  if (!subtle) return null;

  const normalized = `${VAULT_NS}:${ownerScope.trim().toLowerCase() || 'default'}`;
  const keyMaterial = await subtle.importKey(
    'raw',
    toArrayBuffer(new TextEncoder().encode(normalized)),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(new TextEncoder().encode('hiam-vault-salt-2026')),
      iterations: 60_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVaultSecret(
  plain: string,
  ownerScope: string
): Promise<string> {
  if (!plain) return '';
  if (plain.startsWith(ENC_PREFIX)) return plain;
  try {
    const key = await deriveVaultKey(ownerScope);
    if (!key) return plain;
    const iv = new Uint8Array(12);
    crypto.getRandomValues(iv);
    const cipherBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(new TextEncoder().encode(plain))
    );
    return `${ENC_PREFIX}${toHex(iv)}:${toHex(new Uint8Array(cipherBuf))}`;
  } catch {
    return plain;
  }
}

export async function decryptVaultSecret(
  stored: string,
  ownerScope: string
): Promise<string> {
  if (!stored || !stored.startsWith(ENC_PREFIX)) return stored || '';
  try {
    const key = await deriveVaultKey(ownerScope);
    if (!key) return stored;
    const payload = stored.slice(ENC_PREFIX.length);
    const parts = payload.split(':');
    if (parts.length !== 2) return stored;
    const iv = fromHex(parts[0]);
    const cipherBytes = fromHex(parts[1]);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(cipherBytes)
    );
    return new TextDecoder().decode(plainBuf);
  } catch {
    return stored;
  }
}
