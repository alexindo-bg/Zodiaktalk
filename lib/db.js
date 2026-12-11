// Klien Redis lewat REST (Upstash dari Marketplace Vercel). Tanpa paket tambahan.
const base = () => (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
const token = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
export const dbReady = () => !!(base() && token());

async function call(path, body) {
  const r = await fetch(base() + path, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000)
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || data === null) throw new Error('Database tidak merespons (' + r.status + ')');
  return data;
}
export async function cmd(...args) {
  const d = await call('', args.map(String));
  if (d.error) throw new Error('Database: ' + d.error);
  return d.result;
}
export async function pipe(cmds) {
  if (!cmds.length) return [];
  const d = await call('/pipeline', cmds.map(c => c.map(String)));
  return d.map(x => { if (x.error) throw new Error('Database: ' + x.error); return x.result; });
}
