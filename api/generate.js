// Fungsi serverless Vercel: membuat teks zodiak memakai Google Gemini.
// Environment variable: GEMINI_API_KEY (wajib), GEMINI_MODEL (opsional). Hanya untuk pengguna yang sudah login.
// format: "instagram" (paragraf), "tiktok" (1 kalimat menohok, divalidasi), "summary" (ringkasan untuk Threads)
import { sessionUser } from '../lib/auth.js';
import { problems, clean, tiktokPrompt, summaryPrompt } from '../lib/tiktok.js';

const SIGNS = ['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];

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
  if (!r.ok) { const e = new Error(`Gemini menolak permintaan: ${data?.error?.message || r.status}`); e.upstream = true; throw e; }
  const text = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  return JSON.parse(text);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Gunakan metode POST.' });
  if (!(await sessionUser(req.headers.cookie))) return res.status(401).json({ error: 'Sesi berakhir. Silakan login lagi.' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Vercel.' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const format = ['tiktok', 'summary'].includes(body.format) ? body.format : 'instagram';
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const t0 = Date.now();

  try {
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
        const redo = await gemini(summaryPrompt(Object.fromEntries(again.map(s => [s, sources[s]])), maxChars, fb), again, key, model);
        for (const s of again) if (clean(redo[s])) items[s] = redo[s];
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
        const redo = await gemini(tiktokPrompt(topic, bad, fb), bad, key, model);
        for (const s of bad) if (problems(redo[s]).length <= problems(items[s]).length) items[s] = redo[s];
      }
      items = Object.fromEntries(signs.map(s => [s, clean(items[s])]));
      const warnings = signs.map(id => ({ id, problems: problems(items[id]) })).filter(w => w.problems.length);
      return res.status(200).json({ items, warnings });
    }

    const tone = String(body.tone || 'santai').slice(0, 200);
    const words = Math.min(110, Math.max(30, Number(body.words) || 75));
    const prompt = `Tulis konten karusel Instagram berbahasa Indonesia dengan tema: "${topic}".
Buat satu paragraf untuk tiap zodiak berikut: ${signs.join(', ')}.
Gaya bahasa: ${tone}.
Panjang tiap paragraf sekitar ${words} kata.
Awali dengan nama zodiaknya. Isi tiap zodiak harus berbeda dan sesuai karakter yang umum dikaitkan dengannya.
Teks polos saja: tanpa judul, tanpa emoji, tanpa markdown.`;
    return res.status(200).json({ items: await gemini(prompt, signs, key, model) });
  } catch (e) {
    return res.status(502).json({ error: e.upstream ? e.message : 'AI gagal menjawab dengan benar. Coba lagi.' });
  }
}
