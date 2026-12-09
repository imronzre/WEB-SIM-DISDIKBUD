import { createClient } from '@supabase/supabase-js';

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function toValidUuid(val: unknown): string | null {
  if (typeof val === 'string' && UUID_REGEX.test(val.trim())) {
    return val.trim();
  }
  return null;
}

export function isValidEmail(email: unknown): boolean {
  if (typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export function getAnonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export type AdminSupabaseClient = NonNullable<ReturnType<typeof getAdminClient>>;

export async function listAllAuthUsers(supabaseAdmin: AdminSupabaseClient) {
  const allUsers: Array<{
    id: string;
    email?: string;
    banned_until?: string | null;
    user_metadata?: Record<string, unknown>;
    created_at?: string;
  }> = [];
  let page = 1;
  while (true) {
    const { data: authData, error } = await supabaseAdmin.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error) break;
    const batch = authData?.users || [];
    allUsers.push(...batch);
    if (batch.length < 1000) break;
    page += 1;
  }
  return allUsers;
}

/**
 * Deletes an account cleanly from Supabase Auth (`auth.users`) and `public.profiles`.
 */
export async function deleteUserAccountEverywhere(
  supabaseAdmin: AdminSupabaseClient,
  opts: { id?: string | null; email?: string | null }
): Promise<{ id: string | null }> {
  let targetId = toValidUuid(opts.id);
  const cleanEmail =
    typeof opts.email === 'string' ? opts.email.trim().toLowerCase() : '';

  if (!targetId && cleanEmail) {
    const allAuthUsers = await listAllAuthUsers(supabaseAdmin);
    const matched = allAuthUsers.find(
      (u) => (u.email || '').trim().toLowerCase() === cleanEmail
    );
    if (matched?.id) {
      targetId = matched.id;
    }
  }

  if (targetId) {
    const { error: delAuthErr } =
      await supabaseAdmin.auth.admin.deleteUser(targetId);
    if (delAuthErr && !delAuthErr.message.toLowerCase().includes('not found')) {
      throw new Error(delAuthErr.message);
    }

    const { error: delProfByIdErr } = await supabaseAdmin
      .from('profiles')
      .delete()
      .eq('id', targetId);
    if (delProfByIdErr) {
      throw new Error(delProfByIdErr.message);
    }
  }

  if (cleanEmail) {
    const { error: delProfByEmailErr } = await supabaseAdmin
      .from('profiles')
      .delete()
      .ilike('email', cleanEmail);
    if (delProfByEmailErr) {
      throw new Error(delProfByEmailErr.message);
    }
  }

  return { id: targetId || null };
}
