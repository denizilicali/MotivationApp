// Supabase Edge Function: delete-account
// Authenticated endpoint that permanently deletes the caller's auth.users record
// and cascades deletion to profiles, favorite_quotes, capsules, capsule_contents,
// push_tokens, and notification_jobs (AUTH-06).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return new Response(JSON.stringify({ error: 'Missing authorization token' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Server misconfigured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Verify the caller's JWT using the anon client
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: userError,
  } = await userClient.auth.getUser();

  if (userError || !user) {
    return new Response(JSON.stringify({ error: 'Invalid or expired session' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Delete user via admin API (cascades to all user-owned tables via ON DELETE CASCADE)
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Remove the user's private capsule media files (storage objects are not removed by DB cascades)
  try {
    const bucket = adminClient.storage.from('capsule-media');
    const { data: folders } = await bucket.list(user.id, { limit: 1000 });
    for (const folder of folders ?? []) {
      const { data: files } = await bucket.list(`${user.id}/${folder.name}`, { limit: 1000 });
      const paths = (files ?? []).map((f: { name: string }) => `${user.id}/${folder.name}/${f.name}`);
      if (paths.length > 0) await bucket.remove(paths);
    }
  } catch (err) {
    console.error('Media cleanup failed', { message: err instanceof Error ? err.message : 'unknown' });
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(user.id);

  if (deleteError) {
    console.error('Account deletion failed', { code: deleteError.status });
    return new Response(JSON.stringify({ error: 'Unable to delete account right now' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ deleted: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
