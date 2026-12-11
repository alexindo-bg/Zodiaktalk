// Panel admin: semua aksi lewat satu fungsi. Hanya admin (akun dari APP_USERS/APP_ADMINS).
import { randomBytes } from 'node:crypto';
import { sessionUser, validName, hashPassword, forget } from '../lib/auth.js';
import { cmd, pipe, dbReady } from '../lib/db.js';
import { getMode, MODES, normCode, validCode, getCode } from '../lib/reg.js';

class Bad extends Error { constructor(status, message) { super(message); this.status = status; } }
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = () => Array.from(randomBytes(8), b => ALPHABET[b % ALPHABET.length]).join('');
const parse = raw => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } };

function fields(b, base = {}) {
  const out = { ...base };
  if ('label' in b) out.label = String(b.label ?? '').trim().slice(0, 60);
  if ('max' in b) {
    const n = Number(b.max);
    if (!Number.isInteger(n) || n < 0 || n > 100000) throw new Bad(400, 'Batas pakai harus bilangan bulat 0-100000 (0 = tanpa batas).');
    out.max = n;
  }
  if ('expires' in b) {
    const v = String(b.expires ?? '').trim();
    if (v && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v + 'T00:00:00Z')) || new Date(v + 'T00:00:00Z').toISOString().slice(0, 10) !== v))
      throw new Bad(400, 'Tanggal kedaluwarsa tidak valid.');
    out.expires = v || null;
  }
  if ('active' in b) out.active = !!b.active;
  return out;
}
const needName = b => { const n = String(b.name || '').toLowerCase(); if (!validName(n)) throw new Bad(400, 'Nama pengguna tidak valid.'); return n; };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Gunakan metode POST.' });
  if (!String(req.headers['content-type'] || '').startsWith('application/json'))
    return res.status(415).json({ error: 'Format permintaan salah.' });
  const me = await sessionUser(req.headers.cookie);
  if (!me) return res.status(401).json({ error: 'Sesi berakhir. Silakan login lagi.' });
  if (!me.admin) return res.status(403).json({ error: 'Hanya admin yang boleh membuka halaman ini.' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};

  try {
    if (!dbReady()) {
      if (b.action === 'overview') return res.status(200).json({ dbReady: false, mode: 'closed', codes: [], users: [] });
      throw new Bad(503, 'Database belum terhubung.');
    }
    switch (b.action) {
      case 'overview': {
        const [mode, codeNames, userNames] = await Promise.all([getMode(), cmd('SMEMBERS', 'zt:refs'), cmd('SMEMBERS', 'zt:users')]);
        const cn = codeNames.slice(0, 1000), un = userNames.slice(0, 1000);
        const r = await pipe([...cn.flatMap(c => [['GET', 'zt:ref:' + c], ['GET', 'zt:refuse:' + c]]), ...un.map(n => ['GET', 'zt:user:' + n])]);
        const codes = cn.map((c, i) => { const rec = parse(r[i * 2]); return rec && { ...rec, uses: Number(r[i * 2 + 1] || 0) }; }).filter(Boolean).sort((a, z) => z.created - a.created);
        const off = cn.length * 2;
        const users = un.map((n, i) => { const rec = parse(r[off + i]); return rec && { name: n, created: rec.created, ref: rec.ref, disabled: !!rec.disabled }; }).filter(Boolean).sort((a, z) => z.created - a.created);
        return res.status(200).json({ dbReady: true, mode, codes, users });
      }
      case 'setMode': {
        if (!MODES.includes(b.mode)) throw new Bad(400, 'Mode tidak dikenal.');
        await cmd('SET', 'zt:settings', JSON.stringify({ mode: b.mode }));
        return res.status(200).json({ ok: true });
      }
      case 'createCode': {
        let code = normCode(b.code);
        const custom = !!code;
        if (custom && !validCode(code)) throw new Bad(400, 'Kode 3-32 karakter: huruf, angka, strip, atau garis bawah.');
        const f = fields({ label: '', max: 0, expires: '', ...b, active: true });
        for (let i = 0; i < 6; i++) {
          if (!custom) code = randomCode();
          const rec = { code, label: f.label, max: f.max, expires: f.expires, active: true, created: Date.now() };
          if (await cmd('SET', 'zt:ref:' + code, JSON.stringify(rec), 'NX') === 'OK') {
            await cmd('SADD', 'zt:refs', code);
            return res.status(200).json({ code });
          }
          if (custom) throw new Bad(409, 'Kode itu sudah ada.');
        }
        throw new Bad(503, 'Gagal membuat kode acak. Coba lagi.');
      }
      case 'updateCode': {
        const code = normCode(b.code), rec = validCode(code) ? await getCode(code) : null;
        if (!rec) throw new Bad(404, 'Kode tidak ditemukan.');
        const { label, max, expires, active } = fields(b, rec);
        const ok = await cmd('SET', 'zt:ref:' + code, JSON.stringify({ ...rec, label, max, expires, active }), 'XX');
        if (ok !== 'OK') throw new Bad(404, 'Kode tidak ditemukan.');
        return res.status(200).json({ ok: true });
      }
      case 'deleteCode': {
        const code = normCode(b.code);
        if (!validCode(code)) throw new Bad(400, 'Kode tidak valid.');
        await pipe([['DEL', 'zt:ref:' + code], ['DEL', 'zt:refuse:' + code], ['SREM', 'zt:refs', code]]);
        return res.status(200).json({ ok: true });
      }
      case 'setUserDisabled': case 'resetPassword': {
        const name = needName(b), rec = parse(await cmd('GET', 'zt:user:' + name));
        if (!rec) throw new Bad(404, 'Pengguna tidak ditemukan.');
        if (b.action === 'setUserDisabled') rec.disabled = !!b.disabled;
        else {
          const pass = String(b.password || '');
          if (pass.length < 8 || pass.length > 200) throw new Bad(400, 'Kata sandi minimal 8 karakter.');
          rec.pw = await hashPassword(pass); // sesi lama otomatis tidak berlaku
        }
        if (await cmd('SET', 'zt:user:' + name, JSON.stringify(rec), 'XX') !== 'OK') throw new Bad(404, 'Pengguna tidak ditemukan.');
        forget(name);
        return res.status(200).json({ ok: true });
      }
      case 'deleteUser': {
        const name = needName(b);
        await pipe([['DEL', 'zt:user:' + name], ['SREM', 'zt:users', name]]);
        forget(name);
        return res.status(200).json({ ok: true });
      }
      default: throw new Bad(400, 'Aksi tidak dikenal.');
    }
  } catch (e) {
    if (e instanceof Bad) return res.status(e.status).json({ error: e.message });
    return res.status(503).json({ error: 'Database tidak tersedia. Coba lagi nanti.' });
  }
}
