import { sessionUser } from '../lib/auth.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const u = await sessionUser(req.headers.cookie);
  return u ? res.status(200).json({ user: u.name, admin: u.admin }) : res.status(401).json({ error: 'Belum login.' });
}
