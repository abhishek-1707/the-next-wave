-- Phase 1: Community profile visibility, verification levels, and richer project metadata.
-- Additive and non-destructive: preserves existing rows, self-publishing, and team_members validation.

alter table public.profiles
  add column if not exists avatar_url text,
  add column if not exists member_role text not null default 'member',
  add column if not exists interests text[] not null default '{}',
  add column if not exists external_links jsonb not null default '{}'::jsonb,
  add column if not exists visibility text not null default 'public',
  add column if not exists verification_level text not null default 'registered';

alter table public.profiles
  drop constraint if exists profiles_visibility_check;
alter table public.profiles
  add constraint profiles_visibility_check
  check (visibility in ('public', 'members', 'private'));

alter table public.profiles
  drop constraint if exists profiles_verification_level_check;
alter table public.profiles
  add constraint profiles_verification_level_check
  check (verification_level in ('registered', 'profile_verified', 'org_verified'));

alter table public.profiles
  drop constraint if exists profiles_member_role_check;
alter table public.profiles
  add constraint profiles_member_role_check
  check (char_length(member_role) between 1 and 40);

alter table public.profiles
  drop constraint if exists profiles_external_links_is_object;
alter table public.profiles
  add constraint profiles_external_links_is_object
  check (jsonb_typeof(external_links) = 'object');

alter table public.projects
  add column if not exists project_status text not null default 'completed',
  add column if not exists roles_needed text[] not null default '{}',
  add column if not exists topics text[] not null default '{}';

alter table public.projects
  drop constraint if exists projects_project_status_check;
alter table public.projects
  add constraint projects_project_status_check
  check (project_status in ('idea', 'recruiting', 'building', 'completed'));

-- Shared updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

drop trigger if exists achievements_set_updated_at on public.achievements;
create trigger achievements_set_updated_at
before update on public.achievements
for each row execute function public.set_updated_at();

-- Prevent non-admin users from self-assigning or escalating verification_level
create or replace function public.protect_profile_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' and new.verification_level is distinct from 'registered' then
      raise exception 'Only an administrator can assign verification levels';
    end if;
    if tg_op = 'UPDATE' and new.verification_level is distinct from old.verification_level then
      raise exception 'Only an administrator can change verification levels';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.protect_profile_verification() from public;

drop trigger if exists profiles_verification_guard on public.profiles;
create trigger profiles_verification_guard
before insert or update on public.profiles
for each row execute function public.protect_profile_verification();

-- Respect visibility on public reads (keeps self-publishing intact)
drop policy if exists "Profiles are public after approval" on public.profiles;
create policy "Profiles are public after approval"
on public.profiles for select to anon
using (status = 'approved' and visibility = 'public');

drop policy if exists "Profiles are visible to members" on public.profiles;
create policy "Profiles are visible to members"
on public.profiles for select to authenticated
using (status = 'approved' and visibility in ('public', 'members'));

drop policy if exists "Approved projects on approved profiles are public" on public.projects;
create policy "Approved projects on approved profiles are public"
on public.projects for select to anon
using (
  status = 'approved'
  and exists (
    select 1 from public.profiles
    where profiles.id = projects.user_id
      and profiles.status = 'approved'
      and profiles.visibility = 'public'
  )
);

drop policy if exists "Approved projects are visible to members" on public.projects;
create policy "Approved projects are visible to members"
on public.projects for select to authenticated
using (
  status = 'approved'
  and exists (
    select 1 from public.profiles
    where profiles.id = projects.user_id
      and profiles.status = 'approved'
      and profiles.visibility in ('public', 'members')
  )
);

drop policy if exists "Approved achievements on approved profiles are public" on public.achievements;
create policy "Approved achievements on approved profiles are public"
on public.achievements for select to anon
using (
  status = 'approved'
  and exists (
    select 1 from public.profiles
    where profiles.id = achievements.user_id
      and profiles.status = 'approved'
      and profiles.visibility = 'public'
  )
);

drop policy if exists "Approved achievements are visible to members" on public.achievements;
create policy "Approved achievements are visible to members"
on public.achievements for select to authenticated
using (
  status = 'approved'
  and exists (
    select 1 from public.profiles
    where profiles.id = achievements.user_id
      and profiles.status = 'approved'
      and profiles.visibility in ('public', 'members')
  )
);

create index if not exists profiles_visibility_status_idx on public.profiles (status, visibility);
create index if not exists projects_status_idx on public.projects (project_status) where status = 'approved';
