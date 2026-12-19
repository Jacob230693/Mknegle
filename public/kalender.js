import { OPEN, MONDAYS_FROM, DAY_START as S, DAY_END as E } from './catalog.js';
const PX = 48 / 60, dn = ['Søn', 'Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = s => pd(s).toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' });
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const monday = off => { const n = new Date(), t = new Date(n.getFullYear(), n.getMonth(), n.getDate()); return addDays(t, -((t.getDay() + 6) % 7) + 7 * off); };
const weekNo = d => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const n = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - n); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y) / 864e5 + 1) / 7); };
const $ = id => document.getElementById(id);
let wk = 0, selB = null, rows = [];

async function call(path, method = 'GET', body) {
  const r = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { show(false); throw new Error('Log ind'); }
  if (!r.ok) throw new Error(j.error || 'Fejl');
  return j;
}
function show(inn) { $('login').hidden = inn; $('app').hidden = !inn; $('out').hidden = !inn; }
async function load() { const m = monday(wk); rows = await call(`/api/admin/bookings?from=${ymd(m)}&to=${ymd(addDays(m, 6))}`); show(true); draw(); }
function draw() {
  const ws = monday(wk), H = (E - S) * PX, days = [...Array(7)].map((_, i) => addDays(ws, i)), today = ymd(new Date());
  const hours = [...Array((E - S) / 60 + 1)].map((_, i) => `<div class="hr" style="top:${i * 60 * PX}px">${hm(S + i * 60)}</div>`).join('');
  const cols = days.map(d => { const k = ymd(d), o = OPEN[d.getDay()] && !(d.getDay() === 1 && k < MONDAYS_FROM) ? OPEN[d.getDay()] : null;
    return `<div class="col${k === today ? ' now' : ''}"><div class="ch">${dn[d.getDay()]}<br><b>${d.getDate()}/${d.getMonth() + 1}</b></div><div class="cb" style="height:${H}px">
    ${o ? `<div class="free" style="top:${(o[0] - S) * PX}px;height:${(o[1] - o[0]) * PX}px"></div>` : ''}
    ${rows.filter(x => x.day === k).map(x => `<button class="ev${selB === x.id ? ' sel' : ''}${x.manual ? ' man' : ''}${x.status === 'pending' ? ' pend' : ''}" data-ev="${esc(x.id)}" style="top:${(Math.max(x.start_min, S) - S) * PX}px;height:${x.dur_min * PX}px"><b>${hm(x.start_min)}</b> ${esc(x.name)}<br><small>${x.status === 'pending' ? 'Venter på betaling' : esc(x.treatment)}</small></button>`).join('')}</div></div>`; }).join('');
  const sel = rows.find(x => x.id === selB), conf = rows.filter(x => x.status === 'confirmed' && !(x.manual && !x.price));
  $('list').innerHTML = `<div class="row" style="margin-top:0;margin-bottom:12px"><button class="btn ghost" data-wk="-1" aria-label="Forrige uge">‹</button><b>Uge ${weekNo(ws)} · ${conf.length} ${conf.length === 1 ? 'booking' : 'bookinger'} · ${conf.reduce((a, x) => a + (x.price || 0), 0)} kr.</b><button class="btn ghost" data-wk="1" aria-label="Næste uge">›</button>${wk ? '<button class="btn ghost" data-wk="0">I dag</button>' : ''}</div>
  <div class="scroll"><div class="cal" style="grid-template-columns:44px repeat(7,minmax(84px,1fr))"><div class="hrs" style="height:${H}px">${hours}</div>${cols}</div></div>
  ${sel ? `<div class="sum" style="margin-top:16px"><h3 style="font-size:26px">${esc(sel.name)}</h3>${fmt(sel.day)} kl. ${hm(sel.start_min)} til ${hm(sel.start_min + sel.dur_min)}<br>${esc(sel.treatment)} · ${sel.price} kr.<br>Depositum betalt: ${sel.deposit_paid} kr.${sel.pay_method ? ' (' + esc(sel.pay_method) + ')' : ''} · Mangler: ${sel.price - sel.deposit_paid} kr.<br>Telefon: <a href="tel:${esc(sel.phone.replace(/\s/g, ''))}">${esc(sel.phone)}</a>${sel.email ? ' · ' + esc(sel.email) : ''}${sel.note ? `<br>Ønsker: ${esc(sel.note)}` : ''}${sel.status === 'pending' ? '<br><b>Venter stadig på betaling.</b>' : ''}<div class="row"><button class="btn ghost" data-del="${esc(sel.id)}">Aflys</button></div><p class="note">Hvis kunden har betalt depositum, kan du lave en refundering i Stripe.</p></div>` : '<p class="note">Tryk på en booking for at se detaljer. De lyse felter er åbningstiden.</p>'}`;
}
document.addEventListener('click', async e => {
  const g = e.target.closest('button'); if (!g) return; const ds = g.dataset;
  if (ds.ev) { selB = selB === ds.ev ? null : ds.ev; draw(); }
  else if (ds.wk !== undefined) { wk = ds.wk === '0' ? 0 : wk + +ds.wk; selB = null; load(); }
  else if (ds.del) { if (g.dataset.sure) { await call('/api/admin/bookings?id=' + encodeURIComponent(ds.del), 'DELETE'); selB = null; load(); } else { g.dataset.sure = 1; g.textContent = 'Tryk igen for at aflyse'; } }
  else if (g.id === 'out') { await fetch('/api/admin/login', { method: 'DELETE' }); show(false); }
});
$('login').addEventListener('submit', async e => {
  e.preventDefault(); $('lerr').hidden = true;
  const r = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: $('pw').value }) });
  if (r.ok) { $('pw').value = ''; load(); } else { $('lerr').textContent = 'Forkert kode'; $('lerr').hidden = false; }
});
$('add').addEventListener('submit', async e => {
  e.preventDefault(); $('aerr').hidden = true;
  const [h, m] = $('at').value.split(':').map(Number), n = $('an').value.trim();
  try {
    await call('/api/admin/bookings', 'POST', { d: $('ad').value, t: h * 60 + m, m: +$('am').value, name: n || 'Blokeret', phone: $('ap').value || '-', treatment: $('ab').value || (n ? 'Aftale' : 'Blokeret tid'), price: +$('apr').value || 0 });
    e.target.reset(); $('am').value = 150; load();
  } catch (err) { $('aerr').textContent = err.message; $('aerr').hidden = false; }
});
load().catch(() => show(false));
