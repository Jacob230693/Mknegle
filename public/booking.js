import { BASE, ADDONS, ONE, DEPOSIT, MIN_DAYS_AHEAD, MAX_WEEKS_AHEAD, DAY_START as S, DAY_END as E, quote, rangesOn, within } from './catalog.js';

const PX = 48 / 60; // 48px pr. time
const dn = ['Søn', 'Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør'];
const st = { s: null, a: {}, x: 0, step: 0, who: null, fr: null, mo: null, day: null, err: '', busy: false };
let busy = [], extra = [], loaded = null;
const mnames = ['januar', 'februar', 'marts', 'april', 'maj', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'december'];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const pd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = s => pd(s).toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long' });
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const sel = () => ({ s: st.s, a: st.a, x: st.x });
const calc = () => quote(sel()) || { p: 0, m: 0, n: '' };
const solo = () => BASE.find(b => b.id === st.s)?.solo;
const dur = m => m >= 60 ? (m / 60).toString().replace('.', ',') + ' time' + (m > 60 ? 'r' : '') : m + ' min';
const rangesOf = d => d < addDays(today(), MIN_DAYS_AHEAD) || d > addDays(today(), MAX_WEEKS_AHEAD * 7) ? [] : rangesOn(ymd(d), extra);
const monthStart = off => { const t = today(); return new Date(t.getFullYear(), t.getMonth() + off, 1); };
const gridStart = m => addDays(m, -((m.getDay() + 6) % 7));
const MAX_MO = Math.ceil(MAX_WEEKS_AHEAD * 7 / 30);
const fits = (date, t, len) => { if (!within(rangesOf(pd(date)), t, len)) return false; return !busy.some(b => b.d === date && t < b.t + b.m && t + len > b.t); };

async function api(path, opt) {
  const r = await fetch(path, opt && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(opt) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'Noget gik galt. Prøv igen.'), { status: r.status, detail: j.detail || r.status });
  return j;
}
// Hent bookede og frigivne tider for hele månedsoversigten (6 uger)
async function loadMonth(mo, force) {
  const g = gridStart(monthStart(mo)), from = ymd(g), to = ymd(addDays(g, 41));
  if (!force && loaded && loaded[0] === from) return;
  const r = await api(`/api/busy?from=${from}&to=${to}`); busy = r.busy || []; extra = r.extra || []; loaded = [from, to];
}
const freeTimes = (k, len) => { const out = []; for (const o of rangesOf(pd(k))) for (let t = o[0]; t + len <= o[1]; t += 30) if (fits(k, t, len)) out.push(t); return out; };
async function firstFreeMonth(len) {
  for (let mo = 0; mo <= MAX_MO; mo++) {
    await loadMonth(mo); const m0 = monthStart(mo);
    for (let d = new Date(m0); d.getMonth() === m0.getMonth(); d = addDays(d, 1)) if (freeTimes(ymd(d), len).length) return mo;
  }
  return 0;
}

// krans og prisliste
const lf = (x, y, a, c) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(1.3)" d="M0 0C6-10 18-12 26-10C20-2 10 4 0 0Z" fill="${c}" opacity=".85"/>`;
let w = ''; for (let i = 0; i < 9; i++) { const t = (200 + i * 11) * Math.PI / 180; w += lf(200 + 165 * Math.cos(t), 200 + 165 * Math.sin(t), i * 11 + 120 + (i % 2 ? 40 : -30), i % 3 ? '#b9b99c' : '#dba189'); }
for (let i = 0; i < 9; i++) { const t = (20 + i * 11) * Math.PI / 180; w += lf(200 + 165 * Math.cos(t), 200 + 165 * Math.sin(t), i * 11 - 60 + (i % 2 ? 40 : -30), i % 3 ? '#dba189' : '#b9b99c'); }
for (let i = 0; i < 14; i++) { const t = (205 + i * 7) * Math.PI / 180; w += `<circle cx="${200 + 150 * Math.cos(t)}" cy="${200 + 150 * Math.sin(t)}" r="2.4" fill="#d58d6b"/>`; }
document.getElementById('wreath').innerHTML = w;
document.getElementById('plist').innerHTML = [...BASE.filter(b => !b.solo).map(b => [b.n, b.p + ' kr.']), [ONE.n, ONE.p + ' kr. pr. negl'],
  [ADDONS[0].n + ' (oveni design)', ADDONS[0].p + ' kr.'], ['Aftagning', BASE.find(b => b.solo).p + ' kr.']].map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');

function monthView(len) {
  const m0 = monthStart(st.mo), g = gridStart(m0), t0 = ymd(today());
  const n = Math.ceil((((m0.getDay() + 6) % 7) + new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate()) / 7) * 7;
  const cells = [...Array(n)].map((_, i) => { const d = addDays(g, i), k = ymd(d), out = d.getMonth() !== m0.getMonth();
    const open = rangesOf(d).length > 0, free = open && freeTimes(k, len).length;
    return `<button class="mc${out ? ' out' : ''}${free ? ' open' : ''}${k === t0 ? ' now' : ''}" data-pick="${k}" ${free ? '' : 'disabled'} aria-label="${fmt(k)}${free ? ', ledige tider' : open ? ', fuldt booket' : ', lukket'}"><b>${d.getDate()}</b>${free ? '<span>Ledig</span>' : open ? '<small>Booket</small>' : ''}</button>`; }).join('');
  const mn = mnames[m0.getMonth()];
  return `<div class="nav"><button class="btn ghost" data-mo="-1" aria-label="Forrige måned" ${st.mo <= 0 ? 'disabled' : ''}>‹</button><b>${mn[0].toUpperCase() + mn.slice(1)} ${m0.getFullYear()}</b><button class="btn ghost" data-mo="1" aria-label="Næste måned" ${st.mo >= MAX_MO ? 'disabled' : ''}>›</button></div>
  <div class="month" style="margin-top:12px"><div class="wd">${['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'].map(x => `<span>${x}</span>`).join('')}</div><div class="mg">${cells}</div></div>`;
}
function custCal(len, mine) {
  const k = mine ? mine.d : st.day, H = (E - S) * PX, rs = rangesOf(pd(k));
  const hrs = [...Array((E - S) / 60 + 1)].map((_, i) => `<div class="hr" style="top:${i * 60 * PX}px">${hm(S + i * 60)}</div>`).join('');
  const ok = st.fr && st.fr.d === k && fits(k, st.fr.t, len);
  const col = `<div class="col"><div class="cb" data-day="${k}" style="height:${H}px">
    ${rs.map(o => `<div class="free" style="top:${(o[0] - S) * PX}px;height:${(o[1] - o[0]) * PX}px"></div>`).join('')}
    ${busy.filter(x => x.d === k).map(x => mine && mine.t === x.t ? `<div class="mine" style="top:${(x.t - S) * PX}px;height:${x.m * PX}px">Din tid ${hm(x.t)}</div>` : `<div class="busy" style="top:${(x.t - S) * PX}px;height:${x.m * PX}px">Booket</div>`).join('')}
    ${!mine && st.fr && st.fr.d === k ? `<div class="frame${ok ? '' : ' bad'}" id="frame" style="top:${(st.fr.t - S) * PX}px;height:${len * PX}px">${hm(st.fr.t)} til ${hm(st.fr.t + len)}${ok ? '' : '<br>Ikke ledig'}</div>` : ''}
    </div></div>`;
  return `${mine ? `<h3 style="font-size:24px;margin:8px 0">${fmt(k)}</h3>` : `<button class="btn ghost" id="tomd" style="margin-bottom:10px">‹ Vælg en anden dag</button><div class="nav"><button class="btn ghost" data-dn="-1" aria-label="Forrige dag med ledige tider">‹</button><b>${fmt(k)}</b><button class="btn ghost" data-dn="1" aria-label="Næste dag med ledige tider">›</button></div>`}
  <div class="legend"><span><i style="background:var(--card)"></i>Ledig</span><span><i style="background:var(--busy)"></i>Booket</span><span><i style="background:var(--closed)"></i>Lukket</span><span><i style="background:var(--sage)"></i>Din tid</span></div>
  <div class="cal" id="ccal" style="grid-template-columns:44px minmax(0,1fr)"><div class="hrs" style="height:${H}px;margin-top:0">${hrs}</div>${col}</div>`;
}
function steps() { const L = ['Behandling', 'Dine oplysninger', 'Vælg tid', 'Depositum', 'Bekræftet']; document.getElementById('steps').innerHTML = L.map((s, i) => `<span class="${i === st.step ? 'on' : i < st.step ? 'done' : ''}">${s}</span>`).join(''); }
const HELP = `Har du spørgsmål eller driller siden, så skriv til Mette på <a href="https://www.instagram.com/mk_negle_">Instagram</a>, send en sms eller ring på <a href="tel:+4527814835">27 81 48 35</a>.`;
const errBox = () => st.err ? `<p class="err" role="alert">${esc(st.err)}<br>${HELP}</p>` : '';

async function render() {
  steps(); const el = document.getElementById('stage'), c = calc();
  if (st.step === 0) {
    el.innerHTML = `${errBox()}<div class="grid">${BASE.map(s => `<button class="svc ${st.s === s.id ? 'sel' : ''}" data-s="${s.id}"><span><h3>${s.n}</h3><small>${s.d} · ${dur(s.m)}</small></span><span class="pr">${s.p} kr.</span></button>`).join('')}</div>
    ${st.s !== null && !solo() ? `<h4>Tilvalg</h4><div class="grid">${ADDONS.map(a => `<button class="svc ${st.a[a.k] ? 'sel' : ''}" data-a="${a.k}"><span><h3>${a.n}</h3><small>${a.d}${a.m ? ' · +' + a.m + ' min' : ''}</small></span><span class="pr">+${a.p} kr.</span></button>`).join('')}
    <div class="svc" style="cursor:default;${st.a.full ? 'opacity:.4' : ''}"><span><h3>${ONE.n}</h3><small>Antal negle</small><span class="cnt"><button data-x="-1" ${st.a.full ? 'disabled' : ''} aria-label="Færre">−</button><b>${st.x}</b><button data-x="1" ${st.a.full ? 'disabled' : ''} aria-label="Flere">+</button></span></span><span class="pr">${ONE.p} kr. pr. negl</span></div></div>` : ''}
    ${st.s !== null ? `<p class="tot">I alt <b>${c.p} kr.</b> · ${dur(c.m)}</p>` : ''}
    <div class="row"><button class="btn" id="nx" ${st.s === null ? 'disabled' : ''}>Videre</button></div>`;
  } else if (st.step === 1) {
    const v = st.who || {};
    el.innerHTML = `<div class="sum"><b>${esc(c.n)}</b> · ${c.p} kr.</div>
    <form id="f"><label>Navn<input id="nm" required maxlength="80" autocomplete="name" value="${esc(v.name)}"></label><label>Telefon<input id="tl" type="tel" required minlength="8" maxlength="30" autocomplete="tel" value="${esc(v.phone)}"></label><label>E-mail (til bekræftelse)<input id="em" type="email" required maxlength="120" autocomplete="email" value="${esc(v.email)}"></label><label>Ønsker eller inspiration<textarea id="ms" rows="3" maxlength="600" placeholder="Farve, form, længde...">${esc(v.note)}</textarea></label>
    <div class="row"><button type="button" class="btn ghost" id="bk">Tilbage</button><button class="btn">Vælg tid</button></div></form>`;
  } else if (st.step === 2) {
    el.innerHTML = `<p><span class="spin"></span> Henter ledige tider...</p>`;
    try { if (st.mo === null) st.mo = await firstFreeMonth(c.m); await loadMonth(st.mo); }
    catch (e) { console.error('Ledige tider:', e.detail || e.message); el.innerHTML = `<p class="err" role="alert">Vi kunne ikke hente de ledige tider lige nu. Prøv igen om lidt.<br>${HELP}</p><button class="btn ghost" id="bk">Tilbage</button>`; return; }
    if (st.step !== 2) return;
    if (!st.day) {
      el.innerHTML = `${errBox()}<p style="margin-top:0">Vælg en dag. Dage med <b>Ledig</b> har tid til din behandling (${dur(c.m)}).</p>${monthView(c.m)}<div class="row"><button class="btn ghost" id="bk">Tilbage</button></div>`;
      return;
    }
    if (!st.fr || st.fr.d !== st.day) { const f = freeTimes(st.day, c.m); st.fr = { d: st.day, t: f.length ? f[0] : (rangesOf(pd(st.day))[0] || [S])[0] }; }
    const ok = fits(st.fr.d, st.fr.t, c.m);
    el.innerHTML = `${errBox()}<p style="margin-top:0">Træk den grønne ramme hen på en ledig tid, eller tryk et sted i de lyse felter. Rammen er ${dur(c.m)} lang.</p>${custCal(c.m)}
    <div class="row"><button class="btn ghost" id="bk">Tilbage</button><button class="btn" id="nx" ${ok ? '' : 'disabled'}>${ok ? `Book kl. ${hm(st.fr.t)}` : 'Vælg en ledig tid'}</button></div>`;
    bindDrag(c.m);
    if (st.jump) { st.jump = false; document.getElementById('frame')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  } else if (st.step === 3) {
    el.innerHTML = `${errBox()}<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:28px">
    <div><p style="margin-top:0">Betal depositum for at sikre din tid</p><div class="big">${DEPOSIT} kr.</div>
    <div class="sum" style="margin-top:16px"><b>${esc(c.n)}</b><br>${fmt(st.fr.d)} kl. ${hm(st.fr.t)} til ${hm(st.fr.t + c.m)}<br>Pris i alt ${c.p} kr. Depositum ${DEPOSIT} kr. trækkes fra, så du betaler <b>${c.p - DEPOSIT} kr.</b> efter behandlingen.</div></div>
    <div><button class="btn" id="pay" style="width:100%;min-height:56px;font-size:18px" ${st.busy ? 'disabled' : ''}>${st.busy ? '<span class="spin"></span> Et øjeblik...' : `Betal ${DEPOSIT} kr. og book`}</button>
    <p class="note">Du kan betale med MobilePay, Apple Pay, Google Pay eller betalingskort på næste side. Tiden holdes til dig i 30 minutter.</p>
    <div class="row"><button class="btn ghost" id="bk">Skift tid</button></div></div></div>`;
  } else {
    el.innerHTML = `<p><span class="spin"></span> Bekræfter din booking...</p>`;
  }
}
function done(b) {
  steps();
  st.fr = null; const bd = pd(b.day), t = today(); st.mo = (bd.getFullYear() - t.getFullYear()) * 12 + bd.getMonth() - t.getMonth();
  const el = document.getElementById('stage');
  el.innerHTML = `<div class="sum"><h3 style="font-size:32px;margin-bottom:8px">Tak, ${esc(b.name)}! Din tid er booket</h3><b>${esc(b.treatment)}</b><br>${fmt(b.day)} kl. ${hm(b.start_min)} til ${hm(b.start_min + b.dur_min)}<br>Gasværksvej 4, 4230 Skælskør<br>${b.deposit_paid ? `Depositum ${b.deposit_paid} kr. er betalt${b.pay_method ? ' med ' + esc(b.pay_method) : ''}. ` : ''}Du betaler ${b.price - (b.deposit_paid || 0)} kr. efter behandlingen.<br><span class="note">Du får også en bekræftelse på mail. Afbud senest 24 timer før på +45 27 81 48 35.</span></div>
  <div id="minecal"></div><div class="row"><a class="btn ghost" href="/">Til forsiden</a></div>`;
  loadMonth(st.mo, true).then(() => { document.getElementById('minecal').innerHTML = custCal(b.dur_min, { d: b.day, t: b.start_min }); }).catch(() => {});
}
function bindDrag(len) {
  const cal = document.getElementById('ccal'); if (!cal) return;
  const at = (x, y) => { for (const cb of cal.querySelectorAll('.cb')) { const r = cb.getBoundingClientRect(); if (x >= r.left && x <= r.right) { let t = S + Math.round(((y - r.top) / PX) / 30) * 30; t = Math.max(S, Math.min(E - len, t)); return { d: cb.dataset.day, t }; } } return null; };
  let drag = null;
  cal.addEventListener('pointerdown', e => {
    const f = e.target.closest('#frame');
    if (f) { const r = f.getBoundingClientRect(); drag = { dy: e.clientY - r.top }; f.setPointerCapture(e.pointerId); e.preventDefault(); return; }
    if (e.target.closest('.cb')) { const p = at(e.clientX, e.clientY - len * PX / 2); if (p) { st.fr = p; st.err = ''; render(); } }
  });
  cal.addEventListener('pointermove', e => { if (!drag) return; const p = at(e.clientX, e.clientY - drag.dy); if (!p) return;
    const f = document.getElementById('frame'); const same = st.fr.d === p.d; st.fr = p;
    if (same && f) { f.style.top = (p.t - S) * PX + 'px'; const ok = fits(p.d, p.t, len); f.classList.toggle('bad', !ok); f.innerHTML = hm(p.t) + ' til ' + hm(p.t + len) + (ok ? '' : '<br>Ikke ledig'); }
    else { drag = null; render(); } });
  const end = () => { if (drag) { drag = null; render(); } };
  cal.addEventListener('pointerup', end); cal.addEventListener('pointercancel', end);
}
async function pay() {
  st.busy = true; st.err = ''; render();
  try {
    const r = await api('/api/book', { sel: sel(), d: st.fr.d, t: st.fr.t, ...st.who });
    try { sessionStorage.setItem('mk', JSON.stringify({ s: st.s, a: st.a, x: st.x, who: st.who })); } catch {}
    if (r.pay) { location.href = r.pay; return; }
    st.busy = false; st.step = 4; await confirmLoop(r.id);
  } catch (e) {
    st.busy = false; st.err = e.message;
    if (e.status === 409) { st.step = 2; st.fr = null; loaded = null; }
    render();
  }
}
async function confirmLoop(id) {
  st.step = 4; render();
  for (let i = 0; i < 15; i++) {
    try { const b = await api('/api/booking?id=' + encodeURIComponent(id));
      if (b.status === 'confirmed') return done(b);
      if (b.status !== 'pending') break; } catch {}
    await new Promise(r => setTimeout(r, 1500));
  }
  document.getElementById('stage').innerHTML = `<p class="err">Vi har modtaget din betaling, men kunne ikke bekræfte tiden automatisk. Kontakt Mette, så finder hun ud af det.<br>${HELP}</p>`;
}

function route() {
  const v = location.hash === '#booking' ? 'booking' : 'home';
  document.getElementById('v-home').hidden = v !== 'home'; document.getElementById('v-booking').hidden = v !== 'booking';
  if (v === 'booking' && st.step < 4) render();
  if (v === 'booking' || location.hash.length < 2) window.scrollTo(0, 0);
  else document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
}
window.addEventListener('hashchange', route);
document.addEventListener('click', e => {
  const g = e.target.closest('button'); if (!g || !g.closest('#stage')) return; const ds = g.dataset;
  if (ds.s !== undefined) { st.s = ds.s; st.fr = null; st.mo = null; st.day = null; }
  else if (ds.a) { st.a[ds.a] = !st.a[ds.a]; st.fr = null; st.day = null; }
  else if (ds.x) { st.x = Math.max(0, Math.min(ONE.max, st.x + +ds.x)); }
  else if (ds.mo) { st.mo = Math.max(0, Math.min(MAX_MO, st.mo + +ds.mo)); }
  else if (ds.pick) { st.day = ds.pick; st.fr = null; st.err = ''; st.jump = true; }
  else if (ds.dn) { // næste/forrige dag med ledig tid inden for den hentede periode
    const len = calc().m; let d = pd(st.day);
    for (let i = 0; i < 45; i++) { d = addDays(d, +ds.dn); const k = ymd(d); if (k < loaded[0] || k > loaded[1]) break;
      if (freeTimes(k, len).length) { st.day = k; st.fr = null; st.jump = true; const t = today(); st.mo = (d.getFullYear() - t.getFullYear()) * 12 + d.getMonth() - t.getMonth(); break; } } }
  else if (g.id === 'tomd') { st.day = null; st.fr = null; }
  else if (g.id === 'pay') return pay();
  else if (g.id === 'nx') { st.step++; st.err = ''; }
  else if (g.id === 'bk') { if (st.step === 2 && st.day) { st.day = null; st.fr = null; } else st.step--; st.err = ''; }
  else return;
  render();
});
document.addEventListener('submit', e => {
  e.preventDefault(); const v = id => document.getElementById(id).value.trim();
  st.who = { name: v('nm'), phone: v('tl'), email: v('em'), note: v('ms') }; st.step = 2; render();
});

// Tilbage fra betaling
const qs = new URLSearchParams(location.search);
try { const saved = JSON.parse(sessionStorage.getItem('mk') || 'null'); if (saved) Object.assign(st, saved); } catch {}
if (qs.get('ok')) { history.replaceState(null, '', '/#booking'); route(); confirmLoop(qs.get('ok')); }
else {
  if (qs.get('fortryd')) { api('/api/booking', { id: qs.get('fortryd') }).catch(() => {}); history.replaceState(null, '', '/#booking'); st.step = st.s && st.who ? 2 : 0; st.err = 'Betalingen blev afbrudt, så tiden er ikke booket. Vælg en tid igen.'; }
  route();
}
