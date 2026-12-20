import { db, expirePending, extrasBetween } from '../../lib/db.js';
import { json, isYmd, query } from '../../lib/util.js';
export const config = { path: '/api/busy' };
// Optagne og ekstra frigivne tider i en periode. Viser kun tidspunkter, aldrig hvem der har booket.
export default async req => {
  const { from, to } = query(req);
  if (!isYmd(from) || !isYmd(to)) return json(400, { error: 'from og to skal være datoer' });
  let data, error;
  try {
    await expirePending();
    ({ data, error } = await db.from('bookings').select('day,start_min,dur_min')
      .gte('day', from).lte('day', to).in('status', ['pending', 'confirmed']));
  } catch (e) { error = e; }
  if (error) { console.error(error); return json(500, { error: 'Kunne ikke hente tider', detail: error.message }); }
  const extra = (await extrasBetween(from, to)).map(({ d, s, e }) => ({ d, s, e }));
  return json(200, { busy: data.map(b => ({ d: b.day, t: b.start_min, m: b.dur_min })), extra });
};
