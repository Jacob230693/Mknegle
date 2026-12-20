import { db } from '../../lib/db.js';
import { json, readBody, isYmd, isAdmin, query } from '../../lib/util.js';
export const config = { path: '/api/admin/openings' };
// Mette frigiver ekstra tid (POST {d, s, e}) eller fjerner den igen (DELETE ?id=)
export default async req => {
  if (!isAdmin(req)) return json(401, { error: 'Log ind' });
  if (req.method === 'POST') {
    const b = await readBody(req), s = parseInt(b.s), e = parseInt(b.e);
    if (!isYmd(b.d) || !(s >= 0 && e > s && e <= 1440)) return json(400, { error: 'Tjek dato og tid' });
    const { data, error } = await db.from('openings').insert({ day: b.d, start_min: s, end_min: e }).select().single();
    return error ? json(500, { error: error.message }) : json(200, data);
  }
  if (req.method === 'DELETE') {
    const { id } = query(req);
    const { error } = await db.from('openings').delete().eq('id', id);
    return error ? json(500, { error: error.message }) : json(200, { ok: true });
  }
  return json(405, {});
};
