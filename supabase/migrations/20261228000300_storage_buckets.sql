-- Supabase Storage Buckets & RLS Policies (Step 2)
-- Run in Supabase after 20261228000200_database_hardening.sql.
-- Path convention: <bucket>/<user_id>/<entity_id>/<uuid>.<ext>
-- Note: SVG uploads are intentionally disallowed to avoid stored XSS.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'avatars',
    'avatars',
    true,
    2097152, -- 2 MB
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'project-media',
    'project-media',
    true,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'event-banners',
    'event-banners',
    true,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'achievement-evidence',
    'achievement-evidence',
    true,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  ),
  (
    'verification-docs',
    'verification-docs',
    false,   -- STRICTLY PRIVATE: short-lived signed URLs only
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'application/pdf']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

/* ============================================================================
   avatars & project-media & achievement-evidence (public read, owner write)
   ============================================================================ */

drop policy if exists "Public media is readable" on storage.objects;
create policy "Public media is readable"
on storage.objects for select
to anon, authenticated
using (bucket_id in ('avatars', 'project-media', 'event-banners', 'achievement-evidence'));

drop policy if exists "Members can upload their own media" on storage.objects;
create policy "Members can upload their own media"
on storage.objects for insert
to authenticated
with check (
  bucket_id in ('avatars', 'project-media', 'achievement-evidence')
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Members can update their own media" on storage.objects;
create policy "Members can update their own media"
on storage.objects for update
to authenticated
using (
  bucket_id in ('avatars', 'project-media', 'achievement-evidence')
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id in ('avatars', 'project-media', 'achievement-evidence')
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Members can delete their own media" on storage.objects;
create policy "Members can delete their own media"
on storage.objects for delete
to authenticated
using (
  bucket_id in ('avatars', 'project-media', 'achievement-evidence')
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

/* ============================================================================
   event-banners (public read, admin write)
   ============================================================================ */

drop policy if exists "Admins can manage event banners" on storage.objects;
create policy "Admins can manage event banners"
on storage.objects for all
to authenticated
using (bucket_id = 'event-banners' and (select public.is_admin()))
with check (bucket_id = 'event-banners' and (select public.is_admin()));

/* ============================================================================
   verification-docs (STRICTLY PRIVATE: owner submit/read/delete, admin review)
   No anon access and no owner overwrite (preserves evidence integrity).
   ============================================================================ */

drop policy if exists "Owner or admin can read verification docs" on storage.objects;
create policy "Owner or admin can read verification docs"
on storage.objects for select
to authenticated
using (
  bucket_id = 'verification-docs'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.is_admin())
  )
);

drop policy if exists "Members can upload their own verification docs" on storage.objects;
create policy "Members can upload their own verification docs"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'verification-docs'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Owner or admin can delete verification docs" on storage.objects;
create policy "Owner or admin can delete verification docs"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'verification-docs'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or (select public.is_admin())
  )
);
