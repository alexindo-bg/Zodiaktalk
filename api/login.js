import { configured, checkLogin, createToken, cookie, MAX_AGE } from '../lib/auth.js';

// Pembatas percobaan sederhana (per instance server, bukan perlindungan mutlak)
const fails = new Map(), LIMIT = 5, WINDOW = 5 * 60 * 1000;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Gunakan metode POST.' });
  if (!String(req.headers['content-type'] || '').startsWith('application/json'))
    return res.status(415).json({ error: 'Format permintaan salah.' });
  if (!configured())
    return res.status(500).json({ error: 'Login belum diatur. Isi APP_USERS dan SESSION_SECRET (minimal 32 karakter) di Vercel, lalu Redeploy.' });

  const ip = String(req.headers['x-forwarded-for'] || 'lokal').split(',')[0].trim();
  const now = Date.now();
  let f = fails.get(ip);
  if (!f || now - f.start > WINDOW) f = { n: 0, start: now };
  if (f.n >= LIMIT) return res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' });

  const name = String(req.body?.username || '').trim().toLowerCase().slice(0, 100);
  const pass = String(req.body?.password || '').slice(0, 200);
  f.n++; fails.set(ip, f); // dihitung sebelum jeda agar permintaan serentak ikut terbatasi
  if (fails.size > 2000) fails.clear();
  let r;
  try { r = await checkLogin(name, pass); }
  catch { return res.status(503).json({ error: 'Database tidak tersedia. Coba lagi nanti.' }); }
  if (r.disabled) return res.status(403).json({ error: 'Akun ini dinonaktifkan. Hubungi admin.' });
  if (!r.ok) {
    await new Promise(x => setTimeout(x, 800));
    return res.status(401).json({ error: 'Nama pengguna atau kata sandi salah.' });
  }
  fails.delete(ip);
  res.setHeader('Set-Cookie', cookie(createToken(r.user), MAX_AGE));
  return res.status(200).json({ user: r.user.name });
}
