import { cookie } from '../lib/auth.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Gunakan metode POST.' });
  res.setHeader('Set-Cookie', cookie('', 0));
  return res.status(200).json({ ok: true });
}
