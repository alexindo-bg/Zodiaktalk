// Fungsi serverless Vercel: membuat teks zodiak memakai Google Gemini.
// Environment variable: GEMINI_API_KEY (wajib), GEMINI_MODEL (opsional). Hanya untuk pengguna yang sudah login.
import { sessionUser } from '../lib/auth.js';
const SIGNS = ['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Gunakan metode POST.' });
  if (!(await sessionUser(req.headers.cookie))) return res.status(401).json({ error: 'Sesi berakhir. Silakan login lagi.' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY belum diatur di Vercel.' });

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const signs = Array.isArray(body.signs) ? [...new Set(body.signs.filter(s => SIGNS.includes(s)))] : [];
  const topic = String(body.topic || '').slice(0, 200).trim();
  const tone = String(body.tone || 'santai').slice(0, 200);
  const words = Math.min(110, Math.max(30, Number(body.words) || 75));
  if (!signs.length || !topic) return res.status(400).json({ error: 'Tema dan zodiak wajib diisi.' });

  const prompt = `Tulis konten karusel Instagram berbahasa Indonesia dengan tema: "${topic}".
Buat satu paragraf untuk tiap zodiak berikut: ${signs.join(', ')}.
Gaya bahasa: ${tone}.
Panjang tiap paragraf sekitar ${words} kata.
Awali dengan nama zodiaknya. Isi tiap zodiak harus berbeda dan sesuai karakter yang umum dikaitkan dengannya.
Teks polos saja: tanpa judul, tanpa emoji, tanpa markdown.`;

  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: Object.fromEntries(signs.map(s => [s, { type: 'STRING' }])),
            required: signs
          }
        }
      }),
      signal: AbortSignal.timeout(55000)
    });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: `Gemini menolak permintaan: ${data?.error?.message || r.status}` });
    const text = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
    return res.status(200).json({ items: JSON.parse(text) });
  } catch (e) {
    return res.status(502).json({ error: 'AI gagal menjawab dengan benar. Coba lagi.' });
  }
}
