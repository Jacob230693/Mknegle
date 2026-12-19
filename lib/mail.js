import { fmtDay, hm, siteUrl } from './util.js';
const ADDRESS = 'Gasværksvej 4, 4230 Skælskør';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function send(to, subject, html) {
  if (!process.env.RESEND_API_KEY || !to) return;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'M K Negle <booking@mknegle.dk>', to, subject, html }),
  });
  if (!r.ok) console.error('Mail fejlede', r.status, await r.text());
}

export async function sendConfirmation(b) {
  const when = `${fmtDay(b.day)} kl. ${hm(b.start_min)} til ${hm(b.start_min + b.dur_min)}`;
  const rest = b.price - (b.deposit_paid || 0);
  await send(b.email, 'Din tid hos M K Negle er booket',
    `<div style="font-family:Georgia,serif;color:#5a3426;max-width:520px">
     <h2 style="color:#b08463">Tak, ${esc(b.name)}!</h2>
     <p>Din tid er booket: <b>${esc(b.treatment)}</b><br>${when}<br>${ADDRESS}</p>
     <p>Pris i alt ${b.price} kr. Depositum ${b.deposit_paid} kr. er betalt, så du betaler ${rest} kr. efter behandlingen.</p>
     <p>Afbud senest 24 timer før på telefon +45 27 81 48 35.</p>
     <p>Kærlig hilsen<br>Mette, M K Negle</p></div>`);
  await send(process.env.ADMIN_EMAIL, `Ny booking: ${b.name}, ${fmtDay(b.day)} kl. ${hm(b.start_min)}`,
    `<p><b>${esc(b.name)}</b> (${esc(b.phone)}${b.email ? ', ' + esc(b.email) : ''})<br>${esc(b.treatment)}<br>${when}<br>Pris ${b.price} kr., depositum ${b.deposit_paid} kr. betalt${b.pay_method ? ' med ' + esc(b.pay_method) : ''}.</p>
     ${b.note ? `<p>Ønsker: ${esc(b.note)}</p>` : ''}<p><a href="${siteUrl()}/kalender">Åbn kalenderen</a></p>`);
}
