// Fungsi serverless Vercel: membuat teks zodiak memakai Google Gemini.
// Environment variable: GEMINI_API_KEY (wajib), GEMINI_MODEL (opsional). Hanya untuk pengguna yang sudah login.
// format: "instagram" (paragraf), "tiktok" (1 kalimat menohok, divalidasi), "summary" (ringkasan untuk Threads)
import { sessionUser } from '../lib/auth.js';
import { problems, clean, tiktokPrompt, summaryPrompt, captionPrompt, captionProblems, captionFooter, hookOnly, styleProblems, paragraphPrompt, wordCount, titlesPrompt, isUsedTitle } from '../lib/tiktok.js';

const SIGNS = ['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];

// Ubah galat Gemini menjadi pesan ramah berbahasa Indonesia (tanpa membocorkan detail mentah).
function geminiError(r, data) {
  const msg = String(data?.error?.message || ''), status = data?.error?.status || '';
  const e = new Error(); e.upstream = true;
  if (r.status === 429 || status === 'RESOURCE_EXHAUSTED') {
    const m = /retry in ([\d.]+)s/i.exec(msg) || /"retryDelay":\s*"(\d+)s"/.exec(JSON.stringify(data || {}));
    e.quota = true; e.retryAfter = Math.min(3600, Math.max(5, Math.ceil(Number(m?.[1]) || Number(r.headers.get('retry-after')) || 60)));
    e.daily = /per ?day|daily/i.test(msg);
    e.message = e.daily ? 'Kuota harian AI (Gemini) sudah habis. Coba lagi besok, atau pakai API key dengan kuota lebih besar.'
      : `Batas permintaan AI per menit tercapai. Coba lagi dalam ${e.retryAfter} detik.`;
  } else if (r.status === 503 || r.status === 500) e.message = 'Server Gemini sedang sibuk. Coba lagi beberapa saat lagi.';
  else if (r.status === 401 || r.status === 403 || /api key/i.test(msg)) e.message = 'API key Gemini ditolak atau tidak valid. Periksa GEMINI_API_KEY di Vercel.';
  else if (r.status === 404) e.message = 'Model Gemini tidak ditemukan. Periksa GEMINI_MODEL di Vercel.';
  else e.message = `Gemini menolak permintaan (kode ${r.status}). Coba lagi.`;
  return e;
}
// Percobaan ulang (tulis ulang yang melanggar aturan) bersifat opsional: jika gagal, hasil pertama tetap dipakai.
async function retryCall(...a) { try { return await gemini(...a); } catch { return null; } }

async function gemini(prompt, signs, key, model) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: { type: 'OBJECT', properties: Object.fromEntries(signs.map(s => [s, { type: 'STRING' }])), required: signs }
      }
    }),
    signal: AbortSignal.timeout(28000)
  });
  const data = await r.json();
  if (!r.ok) throw geminiError(r, data);
  const text = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  return JSON.parse(text);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Gunakan metode POST.' });
  if (!(await sessionUser(req.headers.cookie))) return res.status(401).json({ error: 'Sesi berakhir. Silakan login lagi.' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Vercel.' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const format = ['tiktok', 'summary', 'caption', 'titles'].includes(body.format) ? body.format : 'instagram';
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const t0 = Date.now();

  try {
    if (format === 'titles') {
      const count = Math.min(10, Math.max(1, Number(body.count) || 5));
      const direction = String(body.direction || '').slice(0, 150).trim();
      const used = (Array.isArray(body.used) ? body.used : []).map(x => String(x).slice(0, 120).trim()).filter(Boolean).slice(0, 300);
      const keys = Array.from({ length: count }, (_, i) => 'j' + (i + 1));
      const tidy = s => String(s ?? '').replace(/["“”\n]/g, ' ').replace(/\s+/g, ' ').replace(/[.!]+$/, '').trim().slice(0, 80);
      const problem = (s, taken) => !s ? 'kosong' : isUsedTitle(s, used) ? 'topik sudah pernah dibahas' : isUsedTitle(s, taken) ? 'mirip judul lain' : styleProblems(s)[0] || '';
      let titles = [];
      let fb = '';
      for (let attempt = 0; attempt < 3 && titles.length < count; attempt++) {
        if (attempt && Date.now() - t0 > 40000) break;
        const need = count - titles.length, ks = keys.slice(0, need);
        const items = attempt ? await retryCall(titlesPrompt(need, direction, [...used, ...titles], fb), ks, key, model) : await gemini(titlesPrompt(need, direction, [...used, ...titles], fb), ks, key, model);
        if (!items) break;
        const rejected = [];
        for (const k of ks) { const s = tidy(items[k]), p = problem(s, titles); if (!p) titles.push(s); else rejected.push(`"${s}": ${p}`); }
        fb = rejected.join('\n');
      }
      return res.status(200).json({ titles, short: titles.length < count });
    }
    if (format === 'caption') {
      const platform = body.platform === 'tiktok' ? 'tiktok' : 'instagram', scope = body.scope === 'sign' ? 'sign' : 'global';
      const topic = String(body.topic || '').slice(0, 200).trim();
      if (!topic) return res.status(400).json({ error: 'Judul/tema belum ada.' });
      const src = body.sources && typeof body.sources === 'object' ? body.sources : {};
      const sources = Object.fromEntries(SIGNS.filter(s => typeof src[s] === 'string' && src[s].trim()).map(s => [s, src[s].slice(0, 600)]));
      const keys = scope === 'sign' ? Object.keys(sources) : ['caption'];
      if (!keys.length) return res.status(400).json({ error: 'Belum ada teks zodiak sebagai bahan caption.' });
      const bad = o => keys.filter(k => captionProblems(o[k]).length);
      let items = await gemini(captionPrompt(platform, scope, topic, sources), keys, key, model);
      const again = bad(items);
      if (again.length && Date.now() - t0 < 30000) {
        const fb = again.map(k => `${k}: "${hookOnly(items[k])}" -> ${captionProblems(items[k]).join('; ')}`).join('\n');
        const redo = await retryCall(captionPrompt(platform, scope, topic, sources, fb), again, key, model);
        if (redo) for (const k of again) if (captionProblems(redo[k]).length <= captionProblems(items[k]).length) items[k] = redo[k];
      }
      const warn = bad(items);
      items = Object.fromEntries(keys.map(k => [k, hookOnly(items[k]).slice(0, 200) + captionFooter(scope === 'sign' ? k : '')]));
      return res.status(200).json({ items, warnings: warn.map(id => ({ id, problems: ['memakai kata yang dihindari'] })) });
    }
    if (format === 'summary') {
      const src = body.sources && typeof body.sources === 'object' ? body.sources : {};
      const sources = Object.fromEntries(SIGNS.filter(s => typeof src[s] === 'string' && src[s].trim()).map(s => [s, src[s].slice(0, 1200)]));
      const signs = Object.keys(sources);
      const maxChars = Math.min(200, Math.max(60, Number(body.maxChars) || 120));
      if (!signs.length) return res.status(400).json({ error: 'Tidak ada teks untuk diringkas.' });
      const bad = o => signs.filter(s => !clean(o[s]) || clean(o[s]).length > maxChars + 15);
      let items = await gemini(summaryPrompt(sources, maxChars), signs, key, model);
      const again = bad(items);
      if (again.length && Date.now() - t0 < 30000) {
        const fb = again.map(s => `${s}: "${items[s]}" (maks ${maxChars} karakter)`).join('\n');
        const redo = await retryCall(summaryPrompt(Object.fromEntries(again.map(s => [s, sources[s]])), maxChars, fb), again, key, model);
        if (redo) for (const s of again) if (clean(redo[s])) items[s] = redo[s];
      }
      items = Object.fromEntries(signs.map(s => [s, clean(items[s])]));
      return res.status(200).json({ items, warnings: bad(items).map(id => ({ id, problems: [`lebih dari ${maxChars} karakter`] })) });
    }

    const signs = Array.isArray(body.signs) ? [...new Set(body.signs.filter(s => SIGNS.includes(s)))] : [];
    const topic = String(body.topic || '').slice(0, 200).trim();
    if (!signs.length || !topic) return res.status(400).json({ error: 'Tema dan zodiak wajib diisi.' });

    if (format === 'tiktok') {
      let items = await gemini(tiktokPrompt(topic, signs), signs, key, model);
      for (let attempt = 0; attempt < 2; attempt++) { // ulangi hanya kalimat yang melanggar aturan
        const bad = signs.filter(s => problems(items[s]).length);
        if (!bad.length || Date.now() - t0 > 30000) break;
        const fb = bad.map(s => `${s}: "${clean(items[s])}" -> ${problems(items[s]).join('; ')}`).join('\n');
        const redo = await retryCall(tiktokPrompt(topic, bad, fb), bad, key, model);
        if (redo) for (const s of bad) if (problems(redo[s]).length <= problems(items[s]).length) items[s] = redo[s];
      }
      items = Object.fromEntries(signs.map(s => [s, clean(items[s])]));
      const warnings = signs.map(id => ({ id, problems: problems(items[id]) })).filter(w => w.problems.length);
      return res.status(200).json({ items, warnings });
    }

    const tone = String(body.tone || 'santai').slice(0, 2500);
    const words = Math.min(300, Math.max(30, Number(body.words) || 75));
    const bad = o => signs.filter(s => typeof o[s] !== 'string' || !o[s].trim() || styleProblems(o[s]).length || wordCount(o[s]) > 350 || wordCount(o[s]) < Math.round(words * 0.8));
    const items = await gemini(paragraphPrompt(topic, signs, tone, words), signs, key, model);
    for (let attempt = 0; attempt < 2; attempt++) { // tulis ulang hanya paragraf yang melanggar aturan
      const again = bad(items);
      if (!again.length || Date.now() - t0 > 30000) break;
      const fb = again.map(s => `${s}: ${styleProblems(items[s]).join('; ') || `${wordCount(items[s])} kata, terlalu pendek: tulis minimal ${Math.round(words * 0.9)} kata`}`).join('\n');
      const redo = await retryCall(paragraphPrompt(topic, again, tone, words, fb), again, key, model);
      if (redo) for (const s of again) if (typeof redo[s] === 'string' && styleProblems(redo[s]).length <= styleProblems(items[s]).length && (styleProblems(redo[s]).length < styleProblems(items[s]).length || wordCount(redo[s]) > wordCount(items[s]))) items[s] = redo[s];
    }
    const warnings = bad(items).map(id => ({ id, problems: [...styleProblems(items[id]), ...(wordCount(items[id]) < Math.round(words * 0.8) ? [`hanya ${wordCount(items[id])} kata`] : [])] }));
    return res.status(200).json({ items, warnings });
  } catch (e) {
    if (e.quota) { res.setHeader('Retry-After', String(e.retryAfter)); return res.status(429).json({ error: e.message, quota: true, retryAfter: e.retryAfter, daily: !!e.daily }); }
    return res.status(502).json({ error: e.upstream ? e.message : 'AI gagal menjawab dengan benar. Coba lagi.' });
  }
}
