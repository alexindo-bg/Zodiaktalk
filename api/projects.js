// Penyimpanan proyek per akun di server (Upstash Redis), supaya data tidak hilang dan ikut ke perangkat lain.
// Body POST: {op:"list"} | {op:"save", projects:[...]} | {op:"delete", ids:[...]}
import { sessionUser } from '../lib/auth.js';
import { dbReady, pipe } from '../lib/db.js';

const ID = /^[a-z0-9]{4,32}$/, MAX_BYTES = 300000, MAX_PROJECTS = 300;
const pairs = flat => { const o = {}; for (let i = 0; i + 1 < (flat || []).length; i += 2) o[flat[i]] = flat[i + 1]; return o; };

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Gunakan metode POST.' });
  const u = await sessionUser(req.headers.cookie);
  if (!u) return res.status(401).json({ error: 'Sesi berakhir. Silakan login lagi.' });
  if (!dbReady()) return res.status(200).json({ enabled: false });
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const who = String(u.name).toLowerCase(), K = `zt:proj:${who}`, G = `zt:projgone:${who}`;
  try {
    if (body.op === 'list') {
      const [h, g] = await pipe([['HGETALL', K], ['HGETALL', G]]);
      const projects = [];
      for (const v of Object.values(pairs(h))) { try { const p = JSON.parse(v); if (p && ID.test(p.id) && p.data) projects.push(p); } catch {} }
      const gone = Object.fromEntries(Object.entries(pairs(g)).map(([k, v]) => [k, Number(v) || 0]));
      return res.status(200).json({ enabled: true, projects, gone });
    }
    if (body.op === 'save') {
      const list = (Array.isArray(body.projects) ? body.projects : []).slice(0, 10);
      const ok = list.filter(p => p && ID.test(String(p.id)) && typeof p.name === 'string' && p.data && typeof p.data === 'object' && Number.isFinite(p.rev ?? p.updated) && JSON.stringify(p).length <= MAX_BYTES);
      if (!ok.length) return res.status(200).json({ saved: [], skipped: [] });
      const [count, ...cur] = await pipe([['HLEN', K], ...ok.map(p => ['HGET', K, p.id])]);
      const saved = [], skipped = [], cmds = []; let room = MAX_PROJECTS - Number(count || 0);
      ok.forEach((p, i) => {
        let old = null; try { old = cur[i] ? JSON.parse(cur[i]) : null; } catch {}
        if (old && Number(old.rev ?? old.updated) > Number(p.rev ?? p.updated)) return skipped.push(p.id); // versi di server lebih baru
        if (!old && room-- <= 0) return skipped.push(p.id);
        cmds.push(['HSET', K, p.id, JSON.stringify(p)], ['HDEL', G, p.id]); saved.push(p.id);
      });
      await pipe(cmds);
      return res.status(200).json({ saved, skipped });
    }
    if (body.op === 'delete') {
      const ids = (Array.isArray(body.ids) ? body.ids : []).map(String).filter(i => ID.test(i)).slice(0, 50);
      await pipe(ids.flatMap(id => [['HDEL', K, id], ['HSET', G, id, Date.now()]]));
      return res.status(200).json({ deleted: ids });
    }
    return res.status(400).json({ error: 'Perintah tidak dikenal.' });
  } catch {
    return res.status(502).json({ error: 'Penyimpanan server tidak bisa dihubungi.' });
  }
}
