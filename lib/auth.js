// Pemeriksaan akun dan sesi (dipakai di server saja)
// APP_USERS="nama:sandi,nama2:sandi2"   SESSION_SECRET="teks acak minimal 32 karakter"
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE = 'zt_session';
export const MAX_AGE = 7 * 24 * 60 * 60; // detik

export function users() {
  const map = new Map();
  for (const item of String(process.env.APP_USERS || '').split(/[,\n]/)) {
    const i = item.indexOf(':');
    const name = item.slice(0, i).trim().toLowerCase(), pass = item.slice(i + 1).trim();
    if (i > 0 && name && pass) map.set(name, pass);
  }
  return map;
}
export const configured = () => users().size > 0 && String(process.env.SESSION_SECRET || '').length >= 32;

const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

export function checkPassword(name, pass) {
  const stored = users().get(name);
  const ok = same(pass, stored ?? '\0');
  return stored !== undefined && ok;
}
// Sandi ikut menjadi kunci: ganti sandi atau hapus akun = sesi lama langsung tidak berlaku
const sign = (payload, pass) => createHmac('sha256', process.env.SESSION_SECRET + '\0' + pass).update(payload).digest('base64url');

export function createToken(name) {
  const payload = Buffer.from(JSON.stringify({ u: name, exp: Math.floor(Date.now() / 1000) + MAX_AGE })).toString('base64url');
  return `${payload}.${sign(payload, users().get(name))}`;
}
// Mengembalikan nama pengguna jika cookie sah, selain itu null
export function sessionUser(cookieHeader) {
  if (!configured()) return null;
  const token = String(cookieHeader || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  if (!token) return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;
  try {
    const { u, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    const pass = users().get(u);
    if (pass === undefined || !same(signature, sign(payload, pass))) return null;
    return exp > Date.now() / 1000 ? u : null;
  } catch { return null; }
}
export const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
