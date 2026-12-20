import Stripe from 'stripe';
import { db, expirePending, extrasBetween } from '../../lib/db.js';
import { json, readBody, isYmd, todayCph, siteUrl, hm, fmtDay } from '../../lib/util.js';
import { sendConfirmation } from '../../lib/mail.js';
import { quote, rangesOn, within, DEPOSIT, MIN_DAYS_AHEAD, MAX_WEEKS_AHEAD } from '../../public/catalog.js';
export const config = { path: '/api/book' };
const clean = (s, n) => String(s ?? '').trim().slice(0, n);

export default async req => {
  if (req.method !== 'POST') return json(405, { error: 'Brug POST' });
  const b = await readBody(req);
  const q = quote(b.sel);
  const name = clean(b.name, 80), phone = clean(b.phone, 30), email = clean(b.email, 120), note = clean(b.note, 600);
  const t = parseInt(b.t);
  if (!q) return json(400, { error: 'Vælg en behandling' });
  if (!name || phone.replace(/\D/g, '').length < 8) return json(400, { error: 'Skriv navn og telefonnummer' });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: 'E-mailen ser forkert ud' });
  if (!isYmd(b.d) || b.d < todayCph(MIN_DAYS_AHEAD) || b.d > todayCph(MAX_WEEKS_AHEAD * 7)) return json(400, { error: 'Den dato kan ikke bookes' });
  const ranges = rangesOn(b.d, await extrasBetween(b.d, b.d));
  if (t % 30 !== 0 || !within(ranges, t, q.m)) return json(400, { error: 'Tiden ligger uden for åbningstiden' });

  await expirePending();
  const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;
  const { data: row, error } = await db.from('bookings').insert({
    day: b.d, start_min: t, dur_min: q.m, status: stripe ? 'pending' : 'confirmed',
    treatment: q.n, choice: b.sel, price: q.p, name, phone, email: email || null, note: note || null,
  }).select().single();
  if (error) {
    if (error.code === '23P01') return json(409, { error: 'Tiden er lige blevet taget. Vælg en anden.' });
    console.error(error); return json(500, { error: 'Noget gik galt. Prøv igen.' });
  }
  if (!stripe) { // Uden Stripe: bookingen bekræftes med det samme (depositum betales i salonen)
    await sendConfirmation(row);
    return json(200, { id: row.id, confirmed: true });
  }
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment', locale: 'da',
      line_items: [{ quantity: 1, price_data: { currency: 'dkk', unit_amount: DEPOSIT * 100,
        product_data: { name: 'Depositum, M K Negle', description: `${q.n}, ${fmtDay(b.d)} kl. ${hm(t)}. Trækkes fra prisen.` } } }],
      customer_email: email || undefined,
      metadata: { booking_id: row.id },
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: `${siteUrl()}/?ok=${row.id}#booking`,
      cancel_url: `${siteUrl()}/?fortryd=${row.id}#booking`,
    });
    await db.from('bookings').update({ stripe_session: session.id }).eq('id', row.id);
    return json(200, { id: row.id, pay: session.url });
  } catch (e) {
    console.error(e);
    await db.from('bookings').update({ status: 'expired' }).eq('id', row.id);
    return json(502, { error: 'Betalingen kunne ikke startes. Prøv igen.' });
  }
};
