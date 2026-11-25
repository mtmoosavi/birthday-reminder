import { generateKeyPairSync, sign } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const privatePath = resolve('keystore/access-code-private.pem');
const publicPath = resolve('src/lib/access-public-key.json');
const command = process.argv[2];
if (command === 'init') {
  if (existsSync(privatePath) || existsSync(publicPath)) throw new Error('Access key already exists; refusing to replace it.');
  const pair = generateKeyPairSync('rsa', { modulusLength: 2048, publicKeyEncoding: { type: 'spki', format: 'pem' }, privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
  mkdirSync(resolve('keystore'), { recursive: true });
  writeFileSync(privatePath, pair.privateKey, { flag: 'wx', mode: 0o600 });
  writeFileSync(publicPath, JSON.stringify({ pem: pair.publicKey }, null, 2) + '\n', { flag: 'wx' });
  console.log('Created access-code keys. Back up keystore/access-code-private.pem securely.');
} else if (command === 'issue') {
  const scope = process.argv[3];
  if (!['notes', 'tasks', 'habits', 'lists', 'full_version'].includes(scope)) throw new Error('Usage: node scripts/access-codes.mjs issue notes|tasks|habits|lists|full_version [YYYY-MM-DD]');
  const date = process.argv[4];
  const expires = date ? Date.parse(`${date}T23:59:59Z`) : null;
  if (date && !Number.isFinite(expires)) throw new Error('Invalid expiry date.');
  const payload = Buffer.from(JSON.stringify({ app: 'com.mtmoosavi.birthdayreminder', scope, expires })).toString('base64url');
  const signature = sign('sha256', Buffer.from(payload), readFileSync(privatePath)).toString('base64url');
  console.log(`${payload}.${signature}`);
} else {
  console.log('Usage: node scripts/access-codes.mjs init | issue notes|tasks|habits|lists|full_version [YYYY-MM-DD]');
}
