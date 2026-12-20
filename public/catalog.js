// Behandlinger, priser og åbningstider. Ret her, så ændres både siden og serveren.
export const BASE = [
  { id: 'helfarve', n: 'Forstærkning med helfarve', d: 'Forstærkning af egne negle', p: 520, m: 150 },
  { id: 'lille', n: 'Forstærkning med lille design', d: 'Fx en lille blomst eller prik', p: 550, m: 150 },
  { id: 'stort', n: 'Forstærkning med stort design', d: 'Herunder også fransk', p: 595, m: 150 },
  { id: 'aftag', n: 'Kun aftagning', d: 'Aftagning uden ny behandling', p: 200, m: 30, solo: true },
];
export const ADDONS = [
  { k: 'full', n: 'Fuld forlængelse', d: 'Oveni prisen for design', p: 180, m: 0 },
  { k: 'off', n: 'Aftagning først', d: 'Hvis du har gammelt på', p: 200, m: 30 },
];
export const ONE = { n: 'Forlængelse af enkelte negle', p: 49, max: 10 };
export const DEPOSIT = 50; // kr.
// Ugedag (0 = søndag, 1 = mandag ...) -> [åbner, lukker] i minutter efter midnat
export const OPEN = { 1: [6 * 60, 18 * 60], 3: [16 * 60, 21 * 60] };
export const MONDAYS_FROM = '2027-01-04';
export const MIN_DAYS_AHEAD = 1; // kan tidligst booke i morgen
export const MAX_WEEKS_AHEAD = 12;
export const DAY_START = 6 * 60, DAY_END = 21 * 60;

// Beregn pris, varighed og navn ud fra kundens valg. Bruges både i browser og på server.
export function quote(sel) {
  const b = BASE.find(x => x.id === sel?.s);
  if (!b) return null;
  let p = b.p, m = b.m; const parts = [b.n];
  if (!b.solo) {
    for (const a of ADDONS) if (sel.a?.[a.k]) { p += a.p; m += a.m; parts.push(a.n); }
    const x = Math.max(0, Math.min(ONE.max, parseInt(sel.x) || 0));
    if (x && !sel.a?.full) { p += x * ONE.p; parts.push(x + ' enkelte forlængede'); }
  }
  return { p, m, n: parts.join(' + ') };
}
export function openOn(ymd) {
  const [y, mo, d] = ymd.split('-').map(Number);
  const wd = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
  const o = OPEN[wd];
  if (!o) return null;
  if (wd === 1 && ymd < MONDAYS_FROM) return null;
  return o;
}

// Alle åbne tidsrum en dag: faste åbningstider + tider Mette har frigivet. extras = [{d, s, e}]
export function rangesOn(ymd, extras = []) {
  const r = [];
  const o = openOn(ymd); if (o) r.push([o[0], o[1]]);
  for (const x of extras) if (x.d === ymd) r.push([x.s, x.e]);
  r.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [a, b] of r) { const l = out[out.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else out.push([a, b]); }
  return out;
}
export const within = (ranges, t, len) => ranges.some(([a, b]) => t >= a && t + len <= b);
