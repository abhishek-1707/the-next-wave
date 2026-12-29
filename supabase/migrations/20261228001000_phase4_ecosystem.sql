-- Phase 4: Mentorship, Organizations, Curated Opportunities & Event Enhancements
-- Tables: mentor_profiles, mentorship_requests, organizations, organization_members,
--         opportunities, opportunity_bookmarks.
-- Upgrades: events.discussion_post_id + event_organizer write policy,
--           notifications.kind check, search_community() RPC.

/* ============================================================================
   1. Notifications kind extension (add mentorship & organization)
   ============================================================================ */

alter table public.notifications
  drop constraint if exists notifications_kind_check;
alter table public.notifications
  add constraint notifications_kind_check
  check (kind in (
    'join_request',
    'join_decision',
    'connection',
    'comment_reply',
    'verification',
    'mentorship',
    'organization',
    'system'
  ));

/* ============================================================================
   2. Helper for event_organizer role
   ============================================================================ */

create or replace function public.is_event_organizer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = (select auth.uid())
      and role in ('admin', 'event_organizer')
  );
$$;

revoke all on function public.is_event_organizer() from public, anon;
grant execute on function public.is_event_organizer() to authenticated;

/* ============================================================================
   3. Mentorship (mentor_profiles & mentorship_requests)
      Privacy: no email, phone, or private contact fields exposed publicly.
   ============================================================================ */

create table if not exists public.mentor_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  expertise_topics text[] not null default '{}'::text[]
    check (public.is_valid_tag_array(expertise_topics, 12, 50)),
  availability text not null default 'open'
    check (availability in ('open', 'limited', 'paused')),
  preferred_format text not null default 'async'
    check (preferred_format in ('async', 'call', 'both')),
  bio text not null default '' check (char_length(bio) <= 800),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists mentor_profiles_set_updated_at on public.mentor_profiles;
create trigger mentor_profiles_set_updated_at
before update on public.mentor_profiles
for each row execute function public.set_updated_at();

create table if not exists public.mentorship_requests (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.mentor_profiles (user_id) on delete cascade,
  mentee_id uuid not null references auth.users (id) on delete cascade,
  topic text not null check (char_length(topic) between 2 and 80),
  goal text not null check (char_length(goal) between 10 and 800),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'withdrawn', 'completed')),
  mentor_note text not null default '' check (char_length(mentor_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (mentor_id <> mentee_id)
);

create unique index if not exists mentorship_requests_one_pending_idx
  on public.mentorship_requests (mentor_id, mentee_id)
  where status = 'pending';
create index if not exists mentorship_requests_mentor_idx
  on public.mentorship_requests (mentor_id, created_at desc);
create index if not exists mentorship_requests_mentee_idx
  on public.mentorship_requests (mentee_id, created_at desc);

drop trigger if exists mentorship_requests_set_updated_at on public.mentorship_requests;
create trigger mentorship_requests_set_updated_at
before update on public.mentorship_requests
for each row execute function public.set_updated_at();

alter table public.mentor_profiles enable row level security;
alter table public.mentorship_requests enable row level security;

revoke all on public.mentor_profiles, public.mentorship_requests from anon, authenticated;
grant select on public.mentor_profiles to anon, authenticated;
grant insert, update, delete on public.mentor_profiles to authenticated;
grant select, insert, update on public.mentorship_requests to authenticated;

drop policy if exists "Public active mentors are visible" on public.mentor_profiles;
create policy "Public active mentors are visible"
on public.mentor_profiles for select to anon
using (
  is_active = true
  and exists (
    select 1 from public.profiles p
    where p.id = mentor_profiles.user_id
      and p.status = 'approved'
      and p.visibility = 'public'
  )
);

drop policy if exists "Members read active mentors or own profile" on public.mentor_profiles;
create policy "Members read active mentors or own profile"
on public.mentor_profiles for select to authenticated
using (
  (select auth.uid()) = user_id
  or (select public.is_admin())
  or (
    is_active = true
    and exists (
      select 1 from public.profiles p
      where p.id = mentor_profiles.user_id
        and p.status = 'approved'
        and p.visibility in ('public', 'members')
    )
  )
);

drop policy if exists "Members manage their own mentor profile" on public.mentor_profiles;
create policy "Members manage their own mentor profile"
on public.mentor_profiles for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "Members update their own mentor profile" on public.mentor_profiles;
create policy "Members update their own mentor profile"
on public.mentor_profiles for update to authenticated
using ((select auth.uid()) = user_id or (select public.is_admin()))
with check ((select auth.uid()) = user_id or (select public.is_admin()));

drop policy if exists "Members delete their own mentor profile" on public.mentor_profiles;
create policy "Members delete their own mentor profile"
on public.mentor_profiles for delete to authenticated
using ((select auth.uid()) = user_id or (select public.is_admin()));

drop policy if exists "Participants or admins read mentorship requests" on public.mentorship_requests;
create policy "Participants or admins read mentorship requests"
on public.mentorship_requests for select to authenticated
using (
  (select auth.uid()) = mentor_id
  or (select auth.uid()) = mentee_id
  or (select public.is_admin())
);

drop policy if exists "Mentees create pending mentorship requests" on public.mentorship_requests;
create policy "Mentees create pending mentorship requests"
on public.mentorship_requests for insert to authenticated
with check (
  (select auth.uid()) = mentee_id
  and status = 'pending'
  and exists (
    select 1 from public.mentor_profiles mp
    where mp.user_id = mentorship_requests.mentor_id
      and mp.is_active = true
      and mp.availability <> 'paused'
  )
);

drop policy if exists "Participants update mentorship request status" on public.mentorship_requests;
create policy "Participants update mentorship request status"
on public.mentorship_requests for update to authenticated
using (
  (select auth.uid()) = mentor_id
  or (select auth.uid()) = mentee_id
  or (select public.is_admin())
)
with check (
  (select public.is_admin())
  or (
    (select auth.uid()) = mentee_id
    and status in ('withdrawn', 'completed')
  )
  or (
    (select auth.uid()) = mentor_id
    and status in ('accepted', 'declined', 'completed')
  )
);

-- Notification triggers for mentorship requests
create or replace function public.notify_on_mentorship_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mentee_name text;
begin
  select display_name into v_mentee_name from public.profiles where id = new.mentee_id;
  insert into public.notifications (user_id, kind, title, body, href)
  values (
    new.mentor_id,
    'mentorship',
    coalesce(nullif(v_mentee_name, ''), 'A member') || ' requested mentorship',
    'Topic: ' || left(new.topic, 80) || '.',
    '/mentorship'
  );
  return new;
end;
$$;

create or replace function public.notify_on_mentorship_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status is distinct from new.status and new.status in ('accepted', 'declined', 'completed') then
    insert into public.notifications (user_id, kind, title, body, href)
    values (
      new.mentee_id,
      'mentorship',
      case
        when new.status = 'accepted' then 'Mentorship request accepted!'
        when new.status = 'completed' then 'Mentorship session marked completed'
        else 'Mentorship request updated'
      end,
      'Topic "' || left(new.topic, 60) || '" is now ' || new.status || '.',
      '/mentorship'
    );
  end if;
  return new;
end;
$$;

revoke all on function public.notify_on_mentorship_request() from public, anon, authenticated;
revoke all on function public.notify_on_mentorship_decision() from public, anon, authenticated;

drop trigger if exists mentorship_requests_notify_trg on public.mentorship_requests;
create trigger mentorship_requests_notify_trg
after insert on public.mentorship_requests
for each row execute function public.notify_on_mentorship_request();

drop trigger if exists mentorship_requests_decision_notify_trg on public.mentorship_requests;
create trigger mentorship_requests_decision_notify_trg
after update of status on public.mentorship_requests
for each row execute function public.notify_on_mentorship_decision();

/* ============================================================================
   4. Organizations & Organization Members
   ============================================================================ */

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 120),
  org_type text not null default 'club'
    check (org_type in ('college', 'club', 'startup', 'community', 'company', 'nonprofit')),
  description text not null default '' check (char_length(description) <= 1000),
  website_url text check (public.is_safe_http_url(website_url)),
  logo_url text check (public.is_safe_http_url(logo_url)),
  location text not null default '' check (char_length(location) <= 120),
  is_verified boolean not null default false,
  is_active boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create index if not exists org_members_user_idx on public.organization_members (user_id);

drop trigger if exists organizations_set_updated_at on public.organizations;
create trigger organizations_set_updated_at
before update on public.organizations
for each row execute function public.set_updated_at();

-- Prevent non-admins from self-verifying an organization
create or replace function public.protect_organization_verification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  jwt_role text := (select auth.role());
begin
  if public.is_admin()
    or jwt_role = 'service_role'
    or (jwt_role is null and session_user in ('postgres', 'supabase_admin')) then
    return new;
  end if;

  if tg_op = 'INSERT' and new.is_verified then
    raise exception 'Only administrators can verify organizations';
  end if;
  if tg_op = 'UPDATE' and new.is_verified is distinct from old.is_verified then
    raise exception 'Only administrators can change organization verification';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_organization_verification() from public, anon, authenticated;

drop trigger if exists organizations_verification_guard on public.organizations;
create trigger organizations_verification_guard
before insert or update on public.organizations
for each row execute function public.protect_organization_verification();

-- Auto-assign creator as organization owner
create or replace function public.add_org_creator_as_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.created_by is not null then
    insert into public.organization_members (organization_id, user_id, role)
    values (new.id, new.created_by, 'owner')
    on conflict (organization_id, user_id) do nothing;
  end if;
  return new;
end;
$$;

revoke all on function public.add_org_creator_as_owner() from public, anon, authenticated;

drop trigger if exists organizations_add_owner_trg on public.organizations;
create trigger organizations_add_owner_trg
after insert on public.organizations
for each row execute function public.add_org_creator_as_owner();

-- Organization search vector
create or replace function public.update_organization_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.org_type, '') || ' ' || coalesce(new.location, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.description, '')), 'C');
  return new;
end;
$$;

revoke all on function public.update_organization_search_vector() from public, anon, authenticated;

drop trigger if exists organizations_search_vector_trg on public.organizations;
create trigger organizations_search_vector_trg
before insert or update of name, org_type, location, description on public.organizations
for each row execute function public.update_organization_search_vector();

create index if not exists organizations_search_gin_idx on public.organizations using gin (search_vector);

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;

revoke all on public.organizations, public.organization_members from anon, authenticated;
grant select on public.organizations, public.organization_members to anon, authenticated;
grant insert, update, delete on public.organizations, public.organization_members to authenticated;

drop policy if exists "Active organizations are public" on public.organizations;
create policy "Active organizations are public"
on public.organizations for select to anon, authenticated
using (
  is_active = true
  or created_by = (select auth.uid())
  or (select public.is_admin())
);

drop policy if exists "Members create unverified organizations" on public.organizations;
create policy "Members create unverified organizations"
on public.organizations for insert to authenticated
with check (
  created_by = (select auth.uid())
  and is_verified = false
);

drop policy if exists "Org admins or global admins update organizations" on public.organizations;
create policy "Org admins or global admins update organizations"
on public.organizations for update to authenticated
using (
  (select public.is_admin())
  or exists (
    select 1 from public.organization_members om
    where om.organization_id = organizations.id
      and om.user_id = (select auth.uid())
      and om.role in ('owner', 'admin')
  )
)
with check (
  (select public.is_admin())
  or exists (
    select 1 from public.organization_members om
    where om.organization_id = organizations.id
      and om.user_id = (select auth.uid())
      and om.role in ('owner', 'admin')
  )
);

drop policy if exists "Admins delete organizations" on public.organizations;
create policy "Admins delete organizations"
on public.organizations for delete to authenticated
using ((select public.is_admin()));

drop policy if exists "Memberships of active orgs are public" on public.organization_members;
create policy "Memberships of active orgs are public"
on public.organization_members for select to anon, authenticated
using (
  exists (
    select 1 from public.organizations o
    where o.id = organization_members.organization_id
      and (o.is_active = true or (select public.is_admin()))
  )
);

drop policy if exists "Org owners/admins or global admins manage members" on public.organization_members;
create policy "Org owners/admins or global admins manage members"
on public.organization_members for insert to authenticated
with check (
  (select public.is_admin())
  or exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_members.organization_id
      and om.user_id = (select auth.uid())
      and om.role in ('owner', 'admin')
  )
);

drop policy if exists "Org owners/admins or self remove membership" on public.organization_members;
create policy "Org owners/admins or self remove membership"
on public.organization_members for delete to authenticated
using (
  (select public.is_admin())
  or user_id = (select auth.uid())
  or exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_members.organization_id
      and om.user_id = (select auth.uid())
      and om.role in ('owner', 'admin')
  )
);

/* ============================================================================
   5. Curated Opportunities & Bookmarks
   ============================================================================ */

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id) on delete set null,
  title text not null check (char_length(title) between 3 and 140),
  organization_name text not null check (char_length(organization_name) between 2 and 120),
  description text not null default '' check (char_length(description) <= 1200),
  opportunity_type text not null default 'internship'
    check (opportunity_type in ('internship', 'job', 'open_source', 'research', 'fellowship', 'volunteering', 'grant')),
  work_mode text not null default 'remote'
    check (work_mode in ('remote', 'hybrid', 'onsite')),
  location text not null default '' check (char_length(location) <= 120),
  eligibility text not null default 'Open to eligible students and builders' check (char_length(eligibility) <= 240),
  topics text[] not null default '{}'::text[]
    check (public.is_valid_tag_array(topics, 10, 50)),
  source_url text not null unique check (public.is_safe_http_url(source_url)),
  deadline date,
  stipend_or_pay text not null default '' check (char_length(stipend_or_pay) <= 100),
  status text not null default 'open' check (status in ('draft', 'open', 'closed', 'archived')),
  is_featured boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists opportunities_open_idx
  on public.opportunities (is_featured desc, deadline asc nulls last, created_at desc)
  where status = 'open';

drop trigger if exists opportunities_set_updated_at on public.opportunities;
create trigger opportunities_set_updated_at
before update on public.opportunities
for each row execute function public.set_updated_at();

create or replace function public.update_opportunity_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.organization_name, '') || ' ' || coalesce(new.opportunity_type, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(array_to_string(new.topics, ' '), '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.description, '')), 'C');
  return new;
end;
$$;

revoke all on function public.update_opportunity_search_vector() from public, anon, authenticated;

drop trigger if exists opportunities_search_vector_trg on public.opportunities;
create trigger opportunities_search_vector_trg
before insert or update of title, organization_name, opportunity_type, topics, description on public.opportunities
for each row execute function public.update_opportunity_search_vector();

create index if not exists opportunities_search_gin_idx on public.opportunities using gin (search_vector);

create table if not exists public.opportunity_bookmarks (
  user_id uuid not null references auth.users (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

alter table public.opportunities enable row level security;
alter table public.opportunity_bookmarks enable row level security;

revoke all on public.opportunities, public.opportunity_bookmarks from anon, authenticated;
grant select on public.opportunities to anon, authenticated;
grant insert, update, delete on public.opportunities to authenticated;
grant select, insert, delete on public.opportunity_bookmarks to authenticated;

drop policy if exists "Open opportunities are public" on public.opportunities;
create policy "Open opportunities are public"
on public.opportunities for select to anon, authenticated
using (
  status = 'open'
  or (select public.is_admin())
  or created_by = (select auth.uid())
);

drop policy if exists "Admins or verified org leads post opportunities" on public.opportunities;
create policy "Admins or verified org leads post opportunities"
on public.opportunities for insert to authenticated
with check (
  (select public.is_admin())
  or (
    created_by = (select auth.uid())
    and is_featured = false
    and organization_id is not null
    and exists (
      select 1
      from public.organizations o
      join public.organization_members om on om.organization_id = o.id
      where o.id = opportunities.organization_id
        and o.is_verified = true
        and om.user_id = (select auth.uid())
        and om.role in ('owner', 'admin')
    )
  )
);

drop policy if exists "Admins or verified org leads update opportunities" on public.opportunities;
create policy "Admins or verified org leads update opportunities"
on public.opportunities for update to authenticated
using (
  (select public.is_admin())
  or (
    organization_id is not null
    and exists (
      select 1
      from public.organizations o
      join public.organization_members om on om.organization_id = o.id
      where o.id = opportunities.organization_id
        and o.is_verified = true
        and om.user_id = (select auth.uid())
        and om.role in ('owner', 'admin')
    )
  )
)
with check (
  (select public.is_admin())
  or (
    is_featured = false
    and organization_id is not null
    and exists (
      select 1
      from public.organizations o
      join public.organization_members om on om.organization_id = o.id
      where o.id = opportunities.organization_id
        and o.is_verified = true
        and om.user_id = (select auth.uid())
        and om.role in ('owner', 'admin')
    )
  )
);

drop policy if exists "Admins delete opportunities" on public.opportunities;
create policy "Admins delete opportunities"
on public.opportunities for delete to authenticated
using ((select public.is_admin()));

drop policy if exists "Members manage their own opportunity bookmarks" on public.opportunity_bookmarks;
create policy "Members manage their own opportunity bookmarks"
on public.opportunity_bookmarks for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

/* ============================================================================
   6. Event Enhancements & event_organizer write policy
   ============================================================================ */

alter table public.events
  add column if not exists discussion_post_id uuid references public.posts (id) on delete set null;

drop policy if exists "Event organizers create their own events" on public.events;
create policy "Event organizers create their own events"
on public.events for insert to authenticated
with check (
  (select public.is_event_organizer())
  and created_by = (select auth.uid())
  and is_featured = false
);

drop policy if exists "Event organizers update their own events" on public.events;
create policy "Event organizers update their own events"
on public.events for update to authenticated
using (
  (select public.is_event_organizer())
  and created_by = (select auth.uid())
)
with check (
  (select public.is_event_organizer())
  and created_by = (select auth.uid())
  and is_featured = false
);

/* ============================================================================
   7. Extend search_community() with Opportunities & Organizations
      Remains SECURITY INVOKER so RLS visibility is strictly enforced.
   ============================================================================ */

create or replace function public.search_community(
  p_query text,
  p_limit integer default 24
)
returns table (
  entity_type text,
  entity_id text,
  title text,
  subtitle text,
  href text,
  rank real
)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select websearch_to_tsquery('english', coalesce(trim(p_query), '')) as tsq
  ),
  combined as (
    select
      'member'::text as entity_type,
      p.id::text as entity_id,
      p.display_name as title,
      coalesce(nullif(p.headline, ''), p.member_role) as subtitle,
      '/members/' || p.slug as href,
      ts_rank_cd(p.search_vector, q.tsq) as rank
    from public.profiles p, q
    where p.search_vector @@ q.tsq

    union all

    select
      'project'::text,
      pr.id::text,
      pr.title,
      coalesce(nullif(left(pr.description, 120), ''), pr.project_status),
      '/projects/' || pr.id::text,
      ts_rank_cd(pr.search_vector, q.tsq)
    from public.projects pr, q
    where pr.search_vector @@ q.tsq

    union all

    select
      'post'::text,
      po.id::text,
      po.title,
      po.post_type || ' · ' || left(po.body, 100),
      '/community/posts/' || po.id::text,
      ts_rank_cd(po.search_vector, q.tsq)
    from public.posts po, q
    where po.search_vector @@ q.tsq

    union all

    select
      'event'::text,
      e.id::text,
      e.title,
      coalesce(nullif(left(e.description, 120), ''), e.event_type),
      '/events',
      ts_rank_cd(e.search_vector, q.tsq)
    from public.events e, q
    where e.search_vector @@ q.tsq

    union all

    select
      'resource'::text,
      lr.id::text,
      lr.title,
      lr.topic || ' · ' || lr.level,
      '/learn',
      ts_rank_cd(lr.search_vector, q.tsq)
    from public.learning_resources lr, q
    where lr.search_vector @@ q.tsq

    union all

    select
      'opportunity'::text,
      op.id::text,
      op.title,
      op.organization_name || ' · ' || replace(op.opportunity_type, '_', ' '),
      '/opportunities',
      ts_rank_cd(op.search_vector, q.tsq)
    from public.opportunities op, q
    where op.search_vector @@ q.tsq

    union all

    select
      'organization'::text,
      org.id::text,
      org.name,
      replace(org.org_type, '_', ' ') || case when org.location <> '' then ' · ' || org.location else '' end,
      '/organizations/' || org.slug,
      ts_rank_cd(org.search_vector, q.tsq)
    from public.organizations org, q
    where org.search_vector @@ q.tsq
  )
  select entity_type, entity_id, title, subtitle, href, rank
  from combined
  order by rank desc, title asc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

revoke all on function public.search_community(text, integer) from public;
grant execute on function public.search_community(text, integer) to anon, authenticated;

/* ============================================================================
   8. Seed 3 Real Public Programs in Opportunities (no fake mentors/orgs)
   ============================================================================ */

insert into public.opportunities (
  title,
  organization_name,
  description,
  opportunity_type,
  work_mode,
  location,
  eligibility,
  topics,
  source_url,
  stipend_or_pay,
  status,
  is_featured
)
values
  (
    'Google Summer of Code (GSoC)',
    'Google Open Source',
    'Global, online program focused on bringing new contributors into open-source software development under the guidance of experienced mentors.',
    'open_source',
    'remote',
    'Global',
    'Students and beginner open-source contributors (check official eligibility each cycle).',
    array['Open Source', 'Web Dev', 'AI & ML'],
    'https://summerofcode.withgoogle.com/',
    'Stipend provided',
    'open',
    true
  ),
  (
    'LFX Mentorship Program',
    'Linux Foundation',
    'Paid, remote mentorship terms pairing developers with maintainers across CNCF, Kubernetes, PyTorch Foundation, and other Linux Foundation projects.',
    'open_source',
    'remote',
    'Global',
    'Open to developers worldwide who meet the specific project track requirements.',
    array['Open Source', 'Cloud', 'Cybersecurity'],
    'https://mentorship.lfx.linuxfoundation.org/',
    'Stipend varies by track',
    'open',
    true
  ),
  (
    'MLH Fellowship',
    'Major League Hacking',
    'Remote 12-week internship alternative where fellows collaborate in small cohorts on real open-source and software engineering projects.',
    'fellowship',
    'remote',
    'Global',
    'Students and early-career technologists able to commit part-time or full-time.',
    array['Open Source', 'Web Dev', 'Software Engineering'],
    'https://fellowship.mlh.io/',
    'Educational stipend',
    'open',
    false
  )
on conflict (source_url) do nothing;
