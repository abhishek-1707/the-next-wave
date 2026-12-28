-- Phase 3B: Project Collaboration Lifecycle, Member Connections & Timeline Updates
-- Tables: project_members, project_join_requests, project_updates, connections.
-- RPC:    respond_to_join_request(uuid, text) — atomic accept/decline (SECURITY INVOKER).

/* ============================================================================
   1. Linked Project Members (real profiles + external contributors)
   ============================================================================ */

create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete set null,
  display_name text not null check (char_length(display_name) between 1 and 70),
  role text not null default 'Contributor' check (char_length(role) between 1 and 60),
  contribution text not null default '' check (char_length(contribution) <= 250),
  is_lead boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index if not exists project_members_unique_profile_idx
  on public.project_members (project_id, profile_id)
  where profile_id is not null;
create index if not exists project_members_profile_idx
  on public.project_members (profile_id)
  where profile_id is not null;
create index if not exists project_members_project_idx
  on public.project_members (project_id);

alter table public.project_members enable row level security;

revoke all on public.project_members from anon, authenticated;
grant select on public.project_members to anon, authenticated;
grant insert, update, delete on public.project_members to authenticated;

drop policy if exists "Project members on public projects are readable" on public.project_members;
create policy "Project members on public projects are readable"
on public.project_members for select to anon
using (
  exists (
    select 1 from public.projects pr
    join public.profiles pf on pf.id = pr.user_id
    where pr.id = project_members.project_id
      and pr.status = 'approved'
      and pf.status = 'approved'
      and pf.visibility = 'public'
  )
);

drop policy if exists "Members read project members on visible projects" on public.project_members;
create policy "Members read project members on visible projects"
on public.project_members for select to authenticated
using (
  profile_id = (select auth.uid())
  or (select public.is_admin())
  or exists (
    select 1 from public.projects pr
    join public.profiles pf on pf.id = pr.user_id
    where pr.id = project_members.project_id
      and (
        pr.user_id = (select auth.uid())
        or (pr.status = 'approved' and pf.status = 'approved' and pf.visibility in ('public', 'members'))
      )
  )
);

drop policy if exists "Project owner or admin manages project members" on public.project_members;
create policy "Project owner or admin manages project members"
on public.project_members for all to authenticated
using (
  (select public.is_admin())
  or exists (
    select 1 from public.projects pr
    where pr.id = project_members.project_id
      and pr.user_id = (select auth.uid())
  )
)
with check (
  (select public.is_admin())
  or exists (
    select 1 from public.projects pr
    where pr.id = project_members.project_id
      and pr.user_id = (select auth.uid())
  )
);

/* ============================================================================
   2. Project Join Requests & Atomic Respond RPC
   ============================================================================ */

create table if not exists public.project_join_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  applicant_id uuid not null references auth.users (id) on delete cascade,
  desired_role text not null default 'Contributor' check (char_length(desired_role) between 1 and 60),
  message text not null default '' check (char_length(message) <= 600),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists project_join_requests_pending_unique_idx
  on public.project_join_requests (project_id, applicant_id)
  where status = 'pending';
create index if not exists project_join_requests_project_idx
  on public.project_join_requests (project_id, status, created_at desc);
create index if not exists project_join_requests_applicant_idx
  on public.project_join_requests (applicant_id, created_at desc);

drop trigger if exists project_join_requests_set_updated_at on public.project_join_requests;
create trigger project_join_requests_set_updated_at
before update on public.project_join_requests
for each row execute function public.set_updated_at();

alter table public.project_join_requests enable row level security;

revoke all on public.project_join_requests from anon, authenticated;
grant select, insert, update, delete on public.project_join_requests to authenticated;

drop policy if exists "Applicants or project owners read join requests" on public.project_join_requests;
create policy "Applicants or project owners read join requests"
on public.project_join_requests for select to authenticated
using (
  applicant_id = (select auth.uid())
  or (select public.is_admin())
  or exists (
    select 1 from public.projects pr
    where pr.id = project_join_requests.project_id
      and pr.user_id = (select auth.uid())
  )
);

drop policy if exists "Members submit join requests for others projects" on public.project_join_requests;
create policy "Members submit join requests for others projects"
on public.project_join_requests for insert to authenticated
with check (
  applicant_id = (select auth.uid())
  and status = 'pending'
  and exists (
    select 1 from public.projects pr
    where pr.id = project_join_requests.project_id
      and pr.status = 'approved'
      and pr.user_id <> (select auth.uid())
  )
);

drop policy if exists "Applicants withdraw own pending requests" on public.project_join_requests;
create policy "Applicants withdraw own pending requests"
on public.project_join_requests for update to authenticated
using (applicant_id = (select auth.uid()) and status = 'pending')
with check (applicant_id = (select auth.uid()) and status = 'withdrawn');

drop policy if exists "Project owners or admins update join requests" on public.project_join_requests;
create policy "Project owners or admins update join requests"
on public.project_join_requests for update to authenticated
using (
  (select public.is_admin())
  or exists (
    select 1 from public.projects pr
    where pr.id = project_join_requests.project_id
      and pr.user_id = (select auth.uid())
  )
)
with check (
  status in ('accepted', 'declined')
  and (
    (select public.is_admin())
    or exists (
      select 1 from public.projects pr
      where pr.id = project_join_requests.project_id
        and pr.user_id = (select auth.uid())
    )
  )
);

-- Atomic accept/decline RPC (SECURITY INVOKER -> respects all RLS policies!)
create or replace function public.respond_to_join_request(
  p_request_id uuid,
  p_decision text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_req public.project_join_requests%rowtype;
  v_owner_id uuid;
  v_applicant_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_decision not in ('accepted', 'declined') then
    raise exception 'Decision must be accepted or declined';
  end if;

  select * into v_req
  from public.project_join_requests
  where id = p_request_id;

  if v_req.id is null then
    raise exception 'Join request not found';
  end if;

  select user_id into v_owner_id
  from public.projects
  where id = v_req.project_id;

  if v_owner_id <> v_user_id and not public.is_admin() then
    raise exception 'Only the project owner or an administrator can respond' using errcode = '42501';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'This request has already been handled';
  end if;

  update public.project_join_requests
  set status = p_decision
  where id = p_request_id;

  if p_decision = 'accepted' then
    select display_name into v_applicant_name
    from public.profiles
    where id = v_req.applicant_id;

    insert into public.project_members (project_id, profile_id, display_name, role, contribution, is_lead)
    values (
      v_req.project_id,
      v_req.applicant_id,
      coalesce(nullif(btrim(v_applicant_name), ''), 'Community Member'),
      v_req.desired_role,
      '',
      false
    )
    on conflict (project_id, profile_id) where profile_id is not null do nothing;
  end if;

  return jsonb_build_object('id', p_request_id, 'status', p_decision);
end;
$$;

revoke all on function public.respond_to_join_request(uuid, text) from public, anon;
grant execute on function public.respond_to_join_request(uuid, text) to authenticated;

/* ============================================================================
   3. Project Timeline Updates
   ============================================================================ */

create table if not exists public.project_updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  update_type text not null default 'progress'
    check (update_type in ('milestone', 'progress', 'demo', 'blocker')),
  title text not null check (char_length(title) between 3 and 140),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists project_updates_project_created_idx
  on public.project_updates (project_id, created_at desc);

drop trigger if exists project_updates_set_updated_at on public.project_updates;
create trigger project_updates_set_updated_at
before update on public.project_updates
for each row execute function public.set_updated_at();

alter table public.project_updates enable row level security;

revoke all on public.project_updates from anon, authenticated;
grant select on public.project_updates to anon, authenticated;
grant insert, update, delete on public.project_updates to authenticated;

drop policy if exists "Updates on public projects are readable" on public.project_updates;
create policy "Updates on public projects are readable"
on public.project_updates for select to anon
using (
  exists (
    select 1 from public.projects pr
    join public.profiles pf on pf.id = pr.user_id
    where pr.id = project_updates.project_id
      and pr.status = 'approved'
      and pf.status = 'approved'
      and pf.visibility = 'public'
  )
);

drop policy if exists "Members read updates on visible projects" on public.project_updates;
create policy "Members read updates on visible projects"
on public.project_updates for select to authenticated
using (
  author_id = (select auth.uid())
  or (select public.is_admin())
  or exists (
    select 1 from public.projects pr
    join public.profiles pf on pf.id = pr.user_id
    where pr.id = project_updates.project_id
      and (
        pr.user_id = (select auth.uid())
        or (pr.status = 'approved' and pf.status = 'approved' and pf.visibility in ('public', 'members'))
      )
  )
);

drop policy if exists "Project team or admin posts updates" on public.project_updates;
create policy "Project team or admin posts updates"
on public.project_updates for insert to authenticated
with check (
  author_id = (select auth.uid())
  and (
    (select public.is_admin())
    or exists (
      select 1 from public.projects pr
      where pr.id = project_updates.project_id
        and pr.user_id = (select auth.uid())
    )
    or exists (
      select 1 from public.project_members pm
      where pm.project_id = project_updates.project_id
        and pm.profile_id = (select auth.uid())
    )
  )
);

drop policy if exists "Author, project owner, or admin deletes updates" on public.project_updates;
create policy "Author, project owner, or admin deletes updates"
on public.project_updates for delete to authenticated
using (
  author_id = (select auth.uid())
  or (select public.is_admin())
  or exists (
    select 1 from public.projects pr
    where pr.id = project_updates.project_id
      and pr.user_id = (select auth.uid())
  )
);

/* ============================================================================
   4. Member Connections (bidirectional unique pair)
   ============================================================================ */

create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);

create unique index if not exists connections_pair_unique_idx
  on public.connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists connections_requester_idx on public.connections (requester_id);
create index if not exists connections_addressee_idx on public.connections (addressee_id);

drop trigger if exists connections_set_updated_at on public.connections;
create trigger connections_set_updated_at
before update on public.connections
for each row execute function public.set_updated_at();

alter table public.connections enable row level security;

revoke all on public.connections from anon, authenticated;
grant select, insert, update, delete on public.connections to authenticated;

drop policy if exists "Members read their own connections" on public.connections;
create policy "Members read their own connections"
on public.connections for select to authenticated
using (
  requester_id = (select auth.uid())
  or addressee_id = (select auth.uid())
  or (select public.is_admin())
);

drop policy if exists "Members send connection requests" on public.connections;
create policy "Members send connection requests"
on public.connections for insert to authenticated
with check (requester_id = (select auth.uid()) and status = 'pending');

drop policy if exists "Addressee responds to connection request" on public.connections;
create policy "Addressee responds to connection request"
on public.connections for update to authenticated
using (addressee_id = (select auth.uid()) and status = 'pending')
with check (addressee_id = (select auth.uid()) and status in ('accepted', 'declined'));

drop policy if exists "Participants remove connection" on public.connections;
create policy "Participants remove connection"
on public.connections for delete to authenticated
using (
  requester_id = (select auth.uid())
  or addressee_id = (select auth.uid())
  or (select public.is_admin())
);
