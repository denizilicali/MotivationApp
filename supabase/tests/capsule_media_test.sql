-- Verifies capsule media RPCs and storage RLS: media is invisible until unlock_at passes,
-- invisible to other users, and attachments cannot be added after sealing.
-- Run: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/capsule_media_test.sql
begin;

do $$
declare
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  v_cap uuid;
  v_old uuid;
  v_path text;
  v_cnt integer;
begin
  insert into auth.users (id) values (v_a), (v_b);

  -- User A seals a capsule (unlocks in the future) and attaches a photo
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select id into v_cap from public.create_locked_capsule('Media test', 'hello', now() + interval '1 year');
  v_path := v_a::text || '/' || v_cap::text || '/photo1.jpg';

  perform public.add_capsule_media(v_cap, 'image', v_path, 'image/jpeg', 1000);

  -- Invalid path (other user's folder) must fail
  begin
    perform public.add_capsule_media(v_cap, 'image', v_b::text || '/' || v_cap::text || '/x.jpg', 'image/jpeg', 10);
    raise exception 'FAILURE: path outside own folder accepted';
  exception when others then
    if sqlerrm not like '%Invalid storage path%' then raise; end if;
  end;

  -- Max 6 attachments
  for i in 2..6 loop
    perform public.add_capsule_media(v_cap, 'image', v_a::text || '/' || v_cap::text || '/p' || i || '.jpg', 'image/jpeg', 10);
  end loop;
  begin
    perform public.add_capsule_media(v_cap, 'video', v_a::text || '/' || v_cap::text || '/v.mp4', 'video/mp4', 10);
    raise exception 'FAILURE: 7th attachment accepted';
  exception when others then
    if sqlerrm not like '%at most 6%' then raise; end if;
  end;

  -- Locked: list_capsule_media must refuse
  begin
    perform * from public.list_capsule_media(v_cap);
    raise exception 'SECURITY FAILURE: media listed while capsule locked';
  exception when others then
    if sqlerrm not like '%still locked%' then raise; end if;
  end;

  -- Storage read policy: object invisible while locked
  reset role;
  insert into storage.objects (bucket_id, name) values ('capsule-media', v_path);
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_cnt from storage.objects where bucket_id = 'capsule-media' and name = v_path;
  if v_cnt <> 0 then raise exception 'SECURITY FAILURE: locked media readable'; end if;

  -- Simulate unlock (superuser): capsule becomes ready
  reset role;
  alter table public.capsules disable trigger all;
  update public.capsules set created_at = now() - interval '2 years', unlock_at = now() - interval '1 minute' where id = v_cap;
  alter table public.capsules enable trigger all;

  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_cnt from public.list_capsule_media(v_cap);
  if v_cnt <> 6 then raise exception 'FAILURE: expected 6 media after unlock, got %', v_cnt; end if;
  select count(*) into v_cnt from storage.objects where bucket_id = 'capsule-media' and name = v_path;
  if v_cnt <> 1 then raise exception 'FAILURE: unlocked media not readable by owner'; end if;

  -- Cannot add attachments after the sealing window
  begin
    perform public.add_capsule_media(v_cap, 'image', v_a::text || '/' || v_cap::text || '/late.jpg', 'image/jpeg', 10);
    raise exception 'FAILURE: attachment added after sealing window';
  exception when others then
    if sqlerrm not like '%while sealing%' then raise; end if;
  end;

  -- User B can never read A's media, even after unlock
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  select count(*) into v_cnt from storage.objects where bucket_id = 'capsule-media' and name = v_path;
  if v_cnt <> 0 then raise exception 'SECURITY FAILURE: user B can read user A media'; end if;
  begin
    perform * from public.list_capsule_media(v_cap);
    raise exception 'SECURITY FAILURE: user B listed user A media';
  exception when others then
    if sqlerrm not like '%still locked%' then raise; end if;
  end;

  raise notice 'ALL CAPSULE MEDIA SECURITY TESTS PASSED!';
end;
$$;

rollback;
