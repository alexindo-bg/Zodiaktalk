// Penjaga: berjalan di server Vercel sebelum file apa pun dikirim ke pengunjung
import { next } from '@vercel/functions';
import { sessionUser } from './lib/auth.js';

export const config = { runtime: 'nodejs' };
const PUBLIC = new Set(['/login.html', '/api/login', '/api/logout']);

export default function middleware(request) {
  const { pathname } = new URL(request.url);
  if (PUBLIC.has(pathname)) return next();
  if (sessionUser(request.headers.get('cookie'))) return next({ headers: { 'Cache-Control': 'private, no-store' } });
  if (pathname.startsWith('/api/'))
    return Response.json({ error: 'Sesi berakhir. Silakan login lagi.' }, { status: 401 });
  return new Response(null, { status: 302, headers: { Location: '/login.html', 'Cache-Control': 'no-store' } });
}
