// Supabase Edge Function: dispatch-capsule-notifications
// Triggered periodically (e.g., every minute via pg_cron or scheduled HTTP call).
// Security: Requires X-Dispatch-Secret header matching NOTIFICATION_DISPATCH_SECRET
// (or Supabase service role Authorization).
// Privacy: NEVER includes capsule title or content in the push payload.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

interface ClaimedJob {
  job_id: string;
  user_id: string;
  capsule_id: string;
  scheduled_at: string;
  attempts: number;
}

interface ExpoPushMessage {
  to: string;
  sound: 'default';
  title: string;
  body: string;
  data: {
    type: 'capsule_unlocked';
    capsuleId: string;
    url: string;
  };
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const dispatchSecret = Deno.env.get('NOTIFICATION_DISPATCH_SECRET');
  const providedSecret = req.headers.get('x-dispatch-secret') ?? '';

  if (!dispatchSecret || !timingSafeEqual(providedSecret, dispatchSecret)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Server misconfigured' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: jobs, error: claimError } = await supabase.rpc('claim_due_notification_jobs', {
    p_limit: 50,
  });

  if (claimError) {
    console.error('Failed to claim notification jobs', { code: claimError.code });
    return new Response(JSON.stringify({ error: 'Failed to claim jobs' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const claimed = (jobs ?? []) as ClaimedJob[];
  let sentCount = 0;
  let failedCount = 0;
  let skippedCount = 0;

  const expoAccessToken = Deno.env.get('EXPO_ACCESS_TOKEN');

  for (const job of claimed) {
    try {
      // Capsule unlock alerts are sent whenever the device has a registered push token
      // (the user granted OS notification permission). They are independent from the
      // optional daily-reminder toggle (profiles.notification_enabled).
      const { data: profile } = await supabase
        .from('profiles')
        .select('language')
        .eq('id', job.user_id)
        .single();

      const { data: tokens } = await supabase
        .from('push_tokens')
        .select('expo_push_token')
        .eq('user_id', job.user_id);

      if (!tokens || tokens.length === 0) {
        await supabase
          .from('notification_jobs')
          .update({ status: 'cancelled', last_error: 'No registered push token' })
          .eq('id', job.job_id);
        skippedCount++;
        continue;
      }

      // Localized generic notification text — NEVER exposes private capsule title or content
      const copyByLang: Record<string, { title: string; body: string }> = {
        en: {
          title: 'A time capsule is ready',
          body: 'A message from your past self is waiting to be opened.',
        },
        de: {
          title: 'Eine Zeitkapsel ist bereit',
          body: 'Eine Nachricht von deinem früheren Ich wartet auf dich.',
        },
        es: {
          title: 'Una cápsula del tiempo está lista',
          body: 'Un mensaje de tu yo del pasado está esperando a ser abierto.',
        },
      };
      const copy = copyByLang[profile?.language ?? 'en'] ?? copyByLang.en;

      const messages: ExpoPushMessage[] = tokens.map((t: { expo_push_token: string }) => ({
        to: t.expo_push_token,
        sound: 'default',
        title: copy.title,
        body: copy.body,
        data: {
          type: 'capsule_unlocked',
          capsuleId: job.capsule_id,
          url: `/capsule/${job.capsule_id}`,
        },
      }));

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      if (expoAccessToken) {
        headers.Authorization = `Bearer ${expoAccessToken}`;
      }

      const expoResponse = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers,
        body: JSON.stringify(messages),
      });

      if (!expoResponse.ok) {
        throw new Error(`Expo Push API returned HTTP ${expoResponse.status}`);
      }

      await supabase
        .from('notification_jobs')
        .update({
          status: 'sent',
          sent_at: new Date().toISOString(),
          last_error: null,
        })
        .eq('id', job.job_id);

      sentCount++;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message.slice(0, 200) : 'Unknown error';
      await supabase
        .from('notification_jobs')
        .update({
          status: 'failed',
          last_error: errorMessage,
        })
        .eq('id', job.job_id);
      failedCount++;
    }
  }

  return new Response(
    JSON.stringify({
      processed: claimed.length,
      sent: sentCount,
      failed: failedCount,
      skipped: skippedCount,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }
  );
});
