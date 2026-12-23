export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  let r: Response; const bid = localStorage.getItem('jb_biz');
  try { r = await fetch('/api' + path, { method: opts.method ?? 'GET', headers: { 'Content-Type': 'application/json', ...(bid ? { 'X-Business-Id': bid } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined }); }
  catch { throw new Error('Cannot reach the server. Check your internet connection and try again.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || (r.status === 413 ? 'That upload is too large. Use a smaller image.' : [502, 503, 504].includes(r.status) ? 'The server is waking up. Wait a minute and try again.' : `Request failed (${r.status})`));
  return j;
}
export const CATS = ['Fashion', 'Food', 'Beauty', 'Crafts', 'Tech', 'Services', 'Other'];
