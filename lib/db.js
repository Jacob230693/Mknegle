import { createClient } from '@supabase/supabase-js';
export const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });

// Ventende bookinger, der ikke er betalt inden 35 minutter, frigives
export async function expirePending() {
  const cutoff = new Date(Date.now() - 35 * 60 * 1000).toISOString();
  await db.from('bookings').update({ status: 'expired' }).eq('status', 'pending').lt('created_at', cutoff);
}
