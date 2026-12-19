import { json, readBody, makeToken, safeEqual } from '../../lib/util.js';
export const config = { path: '/api/admin/login' };
export default async req => {
  if (req.method === 'DELETE') return json(200, { ok: true }, { 'Set-Cookie': 'mk_admin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax' });
  if (req.method !== 'POST') return json(405, {});
  const { password } = await readBody(req);
  await new Promise(r => setTimeout(r, 400)); // gør gætteri langsomt
  if (!process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET || !safeEqual(password || '', process.env.ADMIN_PASSWORD))
    return json(401, { error: 'Forkert kode' });
  return json(200, { ok: true }, { 'Set-Cookie': `mk_admin=${encodeURIComponent(makeToken())}; Path=/; Max-Age=${30 * 86400}; HttpOnly; Secure; SameSite=Lax` });
};
