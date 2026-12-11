// Pengaturan pendaftaran dan kode referral
import { cmd, dbReady } from './db.js';

export const MODES = ['open', 'referral', 'closed'];
export const RESERVED = new Set(['admin', 'administrator', 'root', 'system', 'support', 'zodiaktalk']);
export const GENERIC = 'Kode referral tidak valid atau sudah tidak berlaku.';

export async function getMode() {
  if (!dbReady()) return 'closed';
  const raw = await cmd('GET', 'zt:settings');
  let m = null; try { m = raw ? JSON.parse(raw).mode : null; } catch {}
  if (MODES.includes(m)) return m;
  return MODES.includes(process.env.REGISTRATION_MODE) ? process.env.REGISTRATION_MODE : 'referral';
}
// Tanggal hari ini di Asia/Bangkok (YYYY-MM-DD); kode berlaku sampai akhir tanggal kedaluwarsa
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const normCode = s => String(s || '').trim().toUpperCase();
export const validCode = c => /^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(c);
export async function getCode(code) {
  const raw = await cmd('GET', 'zt:ref:' + code);
  try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}
export const codeProblem = rec => !rec || !rec.active || (rec.expires && today() > rec.expires) ? GENERIC : null;
