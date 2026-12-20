import { db, expirePending, extrasBetween } from '../../lib/db.js';
import { json, readBody, isYmd, isAdmin, query } from '../../lib/util.js';
export const config = { path: '/api/admin/bookings' };
// Mettes kalender: se, tilføje (aftaler "efter aftale" eller blokeret tid) og aflyse bookinger
export default async req => {
  if (!isAdmin(req)) return json(401, { error: 'Log ind' });
  if (req.method === 'GET') {
    const { from, to } = query(req);
    if (!isYmd(from) || !isYmd(to)) return json(400, { error: 'Mangler datoer' });
    await expirePending();
    const { data, error } = await db.from('bookings').select('*').gte('day', from).lte('day', to)
      .in('status', ['pending', 'confirmed']).order('day').order('start_min');
    return error ? json(500, { error: error.message }) : json(200, { rows: data, openings: await extrasBetween(from, to) });
  }
  if (req.method === 'POST') {
    const b = await readBody(req), t = parseInt(b.t), m = parseInt(b.m);
    if (!isYmd(b.d) || !(t >= 0 && t < 1440) || !(m > 0 && t + m <= 1440)) return json(400, { error: 'Tjek dato og tid' });
    const { data, error } = await db.from('bookings').insert({
      day: b.d, start_min: t, dur_min: m, status: 'confirmed', manual: true,
      treatment: String(b.treatment || 'Blokeret tid').slice(0, 120), price: parseInt(b.price) || 0,
      name: String(b.name || 'Blokeret').slice(0, 80), phone: String(b.phone || '-').slice(0, 30), note: b.note ? String(b.note).slice(0, 600) : null,
    }).select().single();
    if (error?.code === '23P01') return json(409, { error: 'Der er allerede en booking i det tidsrum' });
    return error ? json(500, { error: error.message }) : json(200, data);
  }
  if (req.method === 'DELETE') {
    const { id } = query(req);
    const { error } = await db.from('bookings').update({ status: 'cancelled' }).eq('id', id);
    return error ? json(500, { error: error.message }) : json(200, { ok: true });
  }
  return json(405, {});
};
