// Encrypted httpOnly cookie session (AES-256-GCM). No database needed for MVP.
// SESSION_SECRET must be set in production; tokens never reach browser JS.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const COOKIE = 'repmirror_session';
const STATE_COOKIE = 'repmirror_oauth_state';

function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET missing or too short');
  return createHash('sha256').update(secret).digest();
}

export function seal(obj) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(obj), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString('base64url');
}

export function unseal(value) {
  try {
    const buf = Buffer.from(value, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key(), buf.subarray(0, 12));
    decipher.setAuthTag(buf.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8'));
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const base = (req) =>
  `Path=/; HttpOnly; SameSite=Lax${(req.headers['x-forwarded-proto'] ?? '').includes('https') || process.env.NODE_ENV === 'production' ? '; Secure' : ''}`;

export function setSessionCookie(req, res, session) {
  res.setHeader('Set-Cookie', `${COOKIE}=${seal(session)}; Max-Age=${30 * 24 * 3600}; ${base(req)}`);
}
export function clearSessionCookie(req, res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Max-Age=0; ${base(req)}`);
}
export function getSession(req) {
  const raw = parseCookies(req)[COOKIE];
  return raw ? unseal(raw) : null;
}
export function setStateCookie(req, res, state) {
  res.setHeader('Set-Cookie', `${STATE_COOKIE}=${state}; Max-Age=600; ${base(req)}`);
}
export function takeState(req, res) {
  const state = parseCookies(req)[STATE_COOKIE] ?? null;
  res.setHeader('Set-Cookie', `${STATE_COOKIE}=; Max-Age=0; ${base(req)}`);
  return state;
}
