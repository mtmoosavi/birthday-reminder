import publicKey from './access-public-key.json';
import type { Product } from './billing';

const keyName = 'extra-page-access-codes';
const decode = (value: string) => Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=')), char => char.charCodeAt(0));
export async function verifyCode(code: string): Promise<Product> {
  const parts = code.trim().split('.');
  if (parts.length !== 2) throw new Error('invalid');
  const keyBytes = decode(publicKey.pem.replace(/-----[^-]+-----|\s/g, ''));
  const key = await crypto.subtle.importKey('spki', keyBytes, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(parts[1]), new TextEncoder().encode(parts[0]))) throw new Error('invalid');
  const payload = JSON.parse(new TextDecoder().decode(decode(parts[0])));
  if (payload.app !== 'com.mtmoosavi.birthdayreminder' || !['notes', 'tasks', 'habits', 'lists', 'full_version'].includes(payload.scope) || (payload.expires !== null && (typeof payload.expires !== 'number' || payload.expires < Date.now()))) throw new Error('invalid');
  return payload.scope as Product;
}
export async function loadAccess(): Promise<Product[]> {
  try { const codes: unknown = JSON.parse(localStorage.getItem(keyName) || '[]'); if (!Array.isArray(codes)) return []; const results = await Promise.all(codes.filter((code): code is string => typeof code === 'string').map(code => verifyCode(code).catch(() => null))); return results.filter((scope): scope is Product => scope !== null); } catch { return []; }
}
export async function redeemCode(code: string) {
  await verifyCode(code);
  let codes: string[] = [];
  try { const stored: unknown = JSON.parse(localStorage.getItem(keyName) || '[]'); if (Array.isArray(stored)) codes = stored.filter((item): item is string => typeof item === 'string'); } catch { /* Start a fresh list if stored data is invalid. */ }
  localStorage.setItem(keyName, JSON.stringify([...new Set([...codes, code.trim()])]));
  return loadAccess();
}
