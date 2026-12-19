import { db, expirePending } from '../../lib/db.js';
import { json, isYmd, query } from '../../lib/util.js';
export const config = { path: '/api/busy' };
// Optagne tider i en periode. Viser kun tidspunkter, aldrig hvem der har booket.
export default async req => {
  const { from, to } = query(req);
  if (!isYmd(from) || !isYmd(to)) return json(400, { error: 'from og to skal være datoer' });
  await expirePending();
  const { data, error } = await db.from('bookings').select('day,start_min,dur_min')
    .gte('day', from).lte('day', to).in('status', ['pending', 'confirmed']);
  if (error) return json(500, { error: 'Kunne ikke hente tider' });
  return json(200, data.map(b => ({ d: b.day, t: b.start_min, m: b.dur_min })));
};
