import { configured, validName, envUsers, hashPassword, createToken, cookie, MAX_AGE } from '../lib/auth.js';
import { cmd } from '../lib/db.js';
import { getMode, normCode, validCode, getCode, codeProblem, RESERVED, GENERIC } from '../lib/reg.js';

const tries = new Map(), LIMIT = 8, WINDOW = 10 * 60 * 1000;
class Reject extends Error { constructor(status, message) { super(message); this.status = status; } }

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') { // info publik untuk halaman login
    try { return res.status(200).json({ mode: await getMode() }); }
    catch { return res.status(200).json({ mode: 'closed' }); }
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metode tidak didukung.' });
  if (!String(req.headers['content-type'] || '').startsWith('application/json'))
    return res.status(415).json({ error: 'Format permintaan salah.' });
  if (!configured()) return res.status(500).json({ error: 'Login belum diatur di server.' });

  const ip = String(req.headers['x-forwarded-for'] || 'lokal').split(',')[0].trim(), now = Date.now();
  let t = tries.get(ip);
  if (!t || now - t.start > WINDOW) t = { n: 0, start: now };
  if (t.n >= LIMIT) return res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' });
  t.n++; tries.set(ip, t);
  if (tries.size > 2000) tries.clear();

  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const name = String(b.username || '').trim().toLowerCase(), pass = String(b.password || '');
  let claimed = null;
  try {
    const mode = await getMode();
    if (mode === 'closed') throw new Reject(403, 'Pendaftaran sedang ditutup.');
    if (!validName(name)) throw new Reject(400, 'Nama pengguna 3-30 karakter: huruf kecil, angka, titik, garis bawah, atau strip, dan diawali huruf atau angka.');
    if (RESERVED.has(name) || envUsers().has(name)) throw new Reject(409, 'Nama pengguna sudah dipakai.');
    if (pass.length < 8 || pass.length > 200) throw new Reject(400, 'Kata sandi minimal 8 karakter.');

    let code = null, rec = null;
    if (mode === 'referral') {
      code = normCode(b.code);
      rec = validCode(code) ? await getCode(code) : null;
      if (codeProblem(rec)) throw new Reject(400, GENERIC);
    }
    const pw = await hashPassword(pass); // proses berat dilakukan sebelum kuota kode dipakai
    if (code) {
      const n = await cmd('INCR', 'zt:refuse:' + code); // atomik: kuota tidak bisa terlampaui
      claimed = code;
      if (rec.max > 0 && n > rec.max) throw new Reject(400, GENERIC);
    }
    await cmd('SADD', 'zt:users', name);
    const ok = await cmd('SET', 'zt:user:' + name, JSON.stringify({ pw, created: Date.now(), ref: code, disabled: false }), 'NX');
    if (ok !== 'OK') throw new Reject(409, 'Nama pengguna sudah dipakai.');
    claimed = null; // akun jadi: kuota terpakai
    res.setHeader('Set-Cookie', cookie(createToken({ name, key: pw }), MAX_AGE));
    return res.status(200).json({ user: name });
  } catch (e) {
    if (claimed) { try { await cmd('DECR', 'zt:refuse:' + claimed); } catch {} }
    if (e instanceof Reject) return res.status(e.status).json({ error: e.message });
    return res.status(503).json({ error: 'Database tidak tersedia. Coba lagi nanti.' });
  }
}
