import { createClient } from '@supabase/supabase-js';

// Forbindelsen oprettes først, når den bruges, så en manglende miljøvariabel giver en tydelig fejl
let client;
function get() {
  if (!client) {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) throw new Error('SUPABASE_URL eller SUPABASE_SERVICE_KEY mangler i Netlify');
    client = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
  }
  return client;
}
export const db = { from: t => get().from(t) };

// Ventende bookinger, der ikke er betalt inden 35 minutter, frigives
export async function expirePending() {
  const cutoff = new Date(Date.now() - 35 * 60 * 1000).toISOString();
  const { error } = await db.from('bookings').update({ status: 'expired' }).eq('status', 'pending').lt('created_at', cutoff);
  if (error) throw new Error('Database: ' + error.message);
}

// Frigivne tider i en periode som [{id, d, s, e}]
export async function extrasBetween(from, to) {
  const { data, error } = await db.from('openings').select('id,day,start_min,end_min').gte('day', from).lte('day', to);
  if (error) { console.error('openings', error.message); return []; } // virker videre med faste tider
  return data.map(o => ({ id: o.id, d: o.day, s: o.start_min, e: o.end_min }));
}
