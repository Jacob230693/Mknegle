import crypto from 'node:crypto';
export const TZ = 'Europe/Copenhagen';
export function todayCph(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 864e5);
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}
export const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export function fmtDay(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}
export const isYmd = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
export const json = (code, body, headers = {}) => new Response(JSON.stringify(body), { status: code, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } });
export const readBody = async req => { try { return await req.json(); } catch { return {}; } };
export const query = req => Object.fromEntries(new URL(req.url).searchParams);
export const siteUrl = () => (process.env.SITE_URL || process.env.URL || 'https://mknegle.dk').replace(/\/$/, '');

// Login til Mettes kalender: signeret cookie, gyldig i 30 dage
const SECRET = () => process.env.SESSION_SECRET || '';
export function makeToken() {
  const exp = Date.now() + 30 * 864e5;
  const sig = crypto.createHmac('sha256', SECRET()).update(String(exp)).digest('hex');
  return exp + '.' + sig;
}
export function isAdmin(req) {
  if (!SECRET()) return false;
  const m = /(?:^|;\s*)mk_admin=([^;]+)/.exec(req.headers.get('cookie') || '');
  if (!m) return false;
  const [exp, sig] = decodeURIComponent(m[1]).split('.');
  if (!exp || !sig || +exp < Date.now()) return false;
  const good = crypto.createHmac('sha256', SECRET()).update(exp).digest('hex');
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}
export function safeEqual(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}
