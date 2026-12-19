import Stripe from 'stripe';
import { db } from '../../lib/db.js';
import { sendConfirmation } from '../../lib/mail.js';
import { DEPOSIT } from '../../public/catalog.js';
export const config = { path: '/api/stripe-webhook' };
const NAMES = { card: 'kort', mobilepay: 'MobilePay', apple_pay: 'Apple Pay', google_pay: 'Google Pay' };

export default async req => {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  let ev;
  try { ev = stripe.webhooks.constructEvent(await req.text(), req.headers.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET); }
  catch { return new Response('Bad signature', { status: 400 }); }
  const s = ev.data.object, id = s.metadata?.booking_id;
  if (id && ev.type === 'checkout.session.completed' && s.payment_status === 'paid') {
    let method = 'kort';
    try {
      const pi = await stripe.paymentIntents.retrieve(s.payment_intent, { expand: ['payment_method'] });
      const pm = pi.payment_method; method = NAMES[pm?.card?.wallet?.type] || NAMES[pm?.type] || method;
    } catch {}
    const { data: b } = await db.from('bookings')
      .update({ status: 'confirmed', deposit_paid: DEPOSIT, pay_method: method })
      .eq('id', id).in('status', ['pending', 'expired']).select().single();
    if (b) await sendConfirmation(b);
    else console.error('Betalt booking kunne ikke bekræftes, tjek manuelt', id);
  }
  if (id && ev.type === 'checkout.session.expired')
    await db.from('bookings').update({ status: 'expired' }).eq('id', id).eq('status', 'pending');
  return new Response('ok');
};
