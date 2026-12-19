import { db } from '../../lib/db.js';
import { safeEqual, todayCph, query } from '../../lib/util.js';
export const config = { path: '/api/calendar' };
// Kalender-abonnement til iPhone/Google: /api/calendar?key=ICS_KEY
const pad = n => String(n).padStart(2, '0');
const stamp = (day, min) => day.replaceAll('-', '') + 'T' + pad(Math.floor(min / 60)) + pad(min % 60) + '00';
const txt = s => String(s ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
export default async req => {
  if (!process.env.ICS_KEY || !safeEqual(query(req).key || '', process.env.ICS_KEY)) return new Response('Nej', { status: 403 });
  const { data } = await db.from('bookings').select('*').eq('status', 'confirmed').gte('day', todayCph(-30));
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const ev = (data || []).map(b => ['BEGIN:VEVENT', `UID:${b.id}@mknegle.dk`, `DTSTAMP:${now}`,
    `DTSTART;TZID=Europe/Copenhagen:${stamp(b.day, b.start_min)}`, `DTEND;TZID=Europe/Copenhagen:${stamp(b.day, b.start_min + b.dur_min)}`,
    `SUMMARY:${txt(b.name + ': ' + b.treatment)}`,
    `DESCRIPTION:${txt(`Tlf. ${b.phone}\nPris ${b.price} kr., depositum ${b.deposit_paid} kr.${b.note ? '\nØnsker: ' + b.note : ''}`)}`,
    'END:VEVENT'].join('\r\n'));
  return new Response(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//mknegle//booking//DA', 'X-WR-CALNAME:M K Negle', 'X-WR-TIMEZONE:Europe/Copenhagen', ...ev, 'END:VCALENDAR'].join('\r\n'),
    { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
};
