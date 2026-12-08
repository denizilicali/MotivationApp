-- ============================================================================
-- Migration 005: Photo & video attachments for time capsules (Premium)
-- Files live in the PRIVATE storage bucket `capsule-media` under
-- {user_id}/{capsule_id}/{file}. Reading is blocked by RLS until the parent
-- capsule's unlock_at <= now() (server time), exactly like the text content.
-- ============================================================================

-- 1. Private bucket (50 MB per file; images + videos only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'capsule-media',
  'capsule-media',
  false,
  52428800,
  array['image/jpeg', 'image/png', 'image/heic', 'image/heif', 'image/webp',
        'video/mp4', 'video/quicktime', 'video/x-m4v']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Metadata table
create table public.capsule_media (
  id uuid primary key default gen_random_uuid(),
  capsule_id uuid not null references public.capsules(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('image', 'video')),
  storage_path text not null unique,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 52428800),
  created_at timestamptz not null default now()
);

create index idx_capsule_media_capsule on public.capsule_media(capsule_id);
create index idx_capsule_media_user on public.capsule_media(user_id);

alter table public.capsule_media enable row level security;
-- Owners may read their own metadata rows (required so the storage read policy below can
-- evaluate its subquery under RLS). The file bytes themselves stay locked until unlock_at.
-- Writes happen only through add_capsule_media().
create policy "Users can view own capsule media metadata"
  on public.capsule_media for select
  to authenticated
  using (auth.uid() = user_id);

-- 3. Storage policies on the private bucket
create policy "Users can upload to own capsule-media folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'capsule-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "Users can read capsule media only after unlock"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'capsule-media'
    and exists (
      select 1
      from public.capsule_media m
      join public.capsules c on c.id = m.capsule_id
      where m.storage_path = storage.objects.name
        and m.user_id = auth.uid()
        and c.unlock_at <= now()
    )
  );

create policy "Users can delete own capsule-media files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'capsule-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 4. add_capsule_media: register an uploaded file for a freshly sealed capsule.
-- Allowed only for the owner, within 30 minutes of sealing, max 6 files per capsule,
-- and only for paths inside {user_id}/{capsule_id}/.
create or replace function public.add_capsule_media(
  p_capsule_id uuid,
  p_kind text,
  p_storage_path text,
  p_mime_type text,
  p_size_bytes bigint
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_capsule public.capsules%rowtype;
  v_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_capsule from public.capsules
  where id = p_capsule_id and user_id = v_user_id;
  if not found then
    raise exception 'Capsule not found' using errcode = 'P0002';
  end if;

  if v_capsule.created_at < now() - interval '30 minutes' then
    raise exception 'Attachments can only be added while sealing a capsule' using errcode = '42501';
  end if;

  if p_kind not in ('image', 'video') then
    raise exception 'Invalid media kind' using errcode = '22023';
  end if;

  if p_storage_path not like (v_user_id::text || '/' || p_capsule_id::text || '/%') then
    raise exception 'Invalid storage path' using errcode = '22023';
  end if;

  if (select count(*) from public.capsule_media where capsule_id = p_capsule_id) >= 6 then
    raise exception 'A capsule can hold at most 6 attachments' using errcode = '22023';
  end if;

  insert into public.capsule_media (capsule_id, user_id, kind, storage_path, mime_type, size_bytes)
  values (p_capsule_id, v_user_id, p_kind, p_storage_path, p_mime_type, p_size_bytes)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.add_capsule_media(uuid, text, text, text, bigint) from public;
grant execute on function public.add_capsule_media(uuid, text, text, text, bigint) to authenticated;

-- 5. list_capsule_media: returns attachments ONLY once the capsule is unlocked.
create or replace function public.list_capsule_media(p_capsule_id uuid)
returns table (
  id uuid,
  kind text,
  storage_path text,
  mime_type text,
  size_bytes bigint
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.capsules c
    where c.id = p_capsule_id and c.user_id = v_user_id and c.unlock_at <= now()
  ) then
    raise exception 'This capsule is still locked' using errcode = '42501';
  end if;

  return query
  select m.id, m.kind, m.storage_path, m.mime_type, m.size_bytes
  from public.capsule_media m
  where m.capsule_id = p_capsule_id and m.user_id = v_user_id
  order by m.created_at asc;
end;
$$;

revoke all on function public.list_capsule_media(uuid) from public;
grant execute on function public.list_capsule_media(uuid) to authenticated;
