import { db } from '../../lib/db.js';
import { json, readBody, query } from '../../lib/util.js';
export const config = { path: '/api/booking' };
// GET ?id=  : status på kundens egen booking (vises efter betaling)
// POST {id} : kunden fortrød betalingen, så tiden frigives
const ok = id => typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id);
export default async req => {
  if (req.method === 'POST') {
    const { id } = await readBody(req);
    if (ok(id)) await db.from('bookings').update({ status: 'expired' }).eq('id', id).eq('status', 'pending');
    return json(200, { ok: true });
  }
  const { id } = query(req);
  if (!ok(id)) return json(400, { error: 'Ukendt booking' });
  const { data } = await db.from('bookings').select('status,day,start_min,dur_min,treatment,price,deposit_paid,pay_method,name').eq('id', id).single();
  if (!data) return json(404, { error: 'Ukendt booking' });
  return json(200, { ...data, name: data.name.split(' ')[0] });
};
