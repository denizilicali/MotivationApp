-- ============================================================================
-- RLS & Authorization Verification Test Script (Run against local Supabase DB)
-- Verifies CAP-03, CAP-05, CAP-10, CAP-12 in PostgreSQL directly.
-- Usage: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_security_test.sql
-- ============================================================================

begin;

do $$
declare
  v_user_a uuid := '11111111-1111-1111-1111-111111111111';
  v_user_b uuid := '22222222-2222-2222-2222-222222222222';
  v_future_capsule_id uuid;
  v_ready_capsule_id uuid;
  v_leaked_count integer;
  v_opened_content text;
begin
  -- Create two test users in auth.users
  insert into auth.users (id, aud, role, email)
  values
    (v_user_a, 'authenticated', 'authenticated', 'user_a@example.test'),
    (v_user_b, 'authenticated', 'authenticated', 'user_b@example.test')
  on conflict (id) do nothing;

  -- Impersonate User A
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- 1. CAP-03: Past timestamp must be rejected
  begin
    perform * from public.create_locked_capsule('Past test', 'Should fail', now() - interval '5 minutes');
    raise exception 'EXPECTED FAILURE: Past timestamp was allowed!';
  exception when others then
    if sqlerrm not like '%future%' then
      raise;
    end if;
  end;

  -- 2. Create a valid future capsule as User A
  select id into v_future_capsule_id
  from public.create_locked_capsule('For next year', 'Top secret future note', now() + interval '7 days');

  -- 3. CAP-05 & CAP-12: Direct SELECT on capsule_contents MUST return 0 rows while locked
  select count(*) into v_leaked_count
  from public.capsule_contents
  where capsule_id = v_future_capsule_id;

  if v_leaked_count <> 0 then
    raise exception 'SECURITY FAILURE (CAP-05): Locked capsule content leaked via direct query!';
  end if;

  -- 4. CAP-05 & CAP-12: open_capsule RPC MUST reject before unlock_at
  begin
    perform * from public.open_capsule(v_future_capsule_id);
    raise exception 'SECURITY FAILURE (CAP-05): open_capsule succeeded before unlock_at!';
  exception when others then
    if sqlerrm not like '%still locked%' then
      raise;
    end if;
  end;

  -- 5. CAP-10: Impersonate User B and verify zero access to User A's capsule metadata
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);

  select count(*) into v_leaked_count
  from public.capsules
  where id = v_future_capsule_id;

  if v_leaked_count <> 0 then
    raise exception 'SECURITY FAILURE (CAP-10): User B can view User A capsule!';
  end if;

  -- 6. Simulate a capsule whose unlock_at has passed (as superuser) and verify User A can open it
  reset role;
  insert into public.capsules (user_id, title, created_at, unlock_at, status)
  values (v_user_a, 'Unlocked memory', now() - interval '2 days', now() - interval '1 minute', 'locked')
  returning id into v_ready_capsule_id;

  insert into public.capsule_contents (capsule_id, user_id, content)
  values (v_ready_capsule_id, v_user_a, 'Hello from two days ago!');

  -- User B still cannot open User A's ready capsule
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform * from public.open_capsule(v_ready_capsule_id);
    raise exception 'SECURITY FAILURE (CAP-10): User B opened User A ready capsule!';
  exception when others then
    if sqlerrm not like '%not found%' then
      raise;
    end if;
  end;

  -- User A CAN open their own ready capsule (CAP-07)
  perform set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  select content into v_opened_content
  from public.open_capsule(v_ready_capsule_id);

  if v_opened_content <> 'Hello from two days ago!' then
    raise exception 'FAILURE (CAP-07): Unexpected opened capsule content!';
  end if;

  raise notice 'ALL RLS & CAPSULE SECURITY TESTS PASSED!';
end;
$$;

rollback;
