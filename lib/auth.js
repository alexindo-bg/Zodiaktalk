// Akun dan sesi (server saja).
// Akun dari env: APP_USERS="nama:sandi,nama2:sandi2" (otomatis admin; batasi dengan APP_ADMINS="nama")
// Akun hasil pendaftaran disimpan di Redis dengan sandi di-hash (scrypt).
import { createHash, createHmac, timingSafeEqual, scrypt, randomBytes } from 'node:crypto';
import { promisify } from 'node:util';
import { dbReady, cmd } from './db.js';

const scryptAsync = promisify(scrypt);
export const COOKIE = 'zt_session';
export const MAX_AGE = 7 * 24 * 60 * 60; // detik
export const validName = n => typeof n === 'string' && /^[a-z0-9][a-z0-9_.-]{2,29}$/.test(n);

export function envUsers() {
  const map = new Map();
  for (const item of String(process.env.APP_USERS || '').split(/[,\n]/)) {
    const i = item.indexOf(':');
    const name = item.slice(0, i).trim().toLowerCase(), pass = item.slice(i + 1).trim();
    if (i > 0 && name && pass) map.set(name, pass);
  }
  return map;
}
function admins() {
  const list = String(process.env.APP_ADMINS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  return list.length ? new Set(list) : new Set(envUsers().keys());
}
export const configured = () =>
  String(process.env.SESSION_SECRET || '').length >= 32 && (envUsers().size > 0 || dbReady());

const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

// ---- hash sandi ----
export async function hashPassword(pass) {
  const salt = randomBytes(16), key = await scryptAsync(pass, salt, 32);
  return `s1$${salt.toString('base64url')}$${key.toString('base64url')}`;
}
async function verifyHash(pass, stored) {
  const [v, s, k] = String(stored).split('$');
  if (v !== 's1' || !s || !k) return false;
  const want = Buffer.from(k, 'base64url'), got = await scryptAsync(pass, Buffer.from(s, 'base64url'), want.length);
  return want.length === got.length && timingSafeEqual(want, got);
}
let dummy;
const dummyVerify = async pass => { dummy ??= await hashPassword('dummy'); await verifyHash(pass, dummy); };

// ---- pencarian akun (akun Redis di-cache singkat agar tidak query tiap berkas) ----
const cache = new Map(), TTL = 20_000;
export const forget = name => cache.delete(name);
async function dbUser(name, fresh) {
  const c = cache.get(name);
  if (!fresh && c && Date.now() - c.t < TTL) return c.rec;
  const raw = await cmd('GET', 'zt:user:' + name);
  let rec = null; try { rec = raw ? JSON.parse(raw) : null; } catch {}
  if (cache.size > 500) cache.clear();
  cache.set(name, { rec, t: Date.now() });
  return rec;
}
export async function lookup(name, fresh = false) {
  const pass = envUsers().get(name);
  if (pass !== undefined) return { name, kind: 'env', key: pass, admin: admins().has(name), disabled: false };
  if (!dbReady() || !validName(name)) return null;
  const rec = await dbUser(name, fresh);
  if (!rec || typeof rec.pw !== 'string') return null;
  return { name, kind: 'db', key: rec.pw, admin: false, disabled: !!rec.disabled };
}

export async function checkLogin(name, pass) {
  const u = await lookup(name, true);
  if (!u) { await dummyVerify(pass); return { ok: false }; }
  const ok = u.kind === 'env' ? same(pass, u.key) : await verifyHash(pass, u.key);
  if (!ok) return { ok: false };
  return u.disabled ? { ok: false, disabled: true } : { ok: true, user: u };
}

// ---- sesi: kunci tanda tangan ikut berubah saat sandi berubah ----
const sign = (payload, key) => createHmac('sha256', process.env.SESSION_SECRET + '\0' + key).update(payload).digest('base64url');
export function createToken(user) {
  const payload = Buffer.from(JSON.stringify({ u: user.name, exp: Math.floor(Date.now() / 1000) + MAX_AGE })).toString('base64url');
  return `${payload}.${sign(payload, user.key)}`;
}
// Mengembalikan { name, admin } jika cookie sah, selain itu null (gagal tertutup)
export async function sessionUser(cookieHeader) {
  if (!configured()) return null;
  const token = String(cookieHeader || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  if (!token) return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;
  try {
    const { u, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof u !== 'string' || !(exp > Date.now() / 1000)) return null;
    const user = await lookup(u);
    if (!user || user.disabled || !same(signature, sign(payload, user.key))) return null;
    return { name: user.name, admin: user.admin };
  } catch { return null; }
}
export const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
