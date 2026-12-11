import { sessionUser } from '../lib/auth.js';

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const user = sessionUser(req.headers.cookie);
  return user ? res.status(200).json({ user }) : res.status(401).json({ error: 'Belum login.' });
}
