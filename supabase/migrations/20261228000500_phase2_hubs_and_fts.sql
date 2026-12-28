-- Phase 2: Shared Community Hubs (Events + RSVPs, Learning Hub + Progress) & PostgreSQL Full-Text Search.
-- Additive & safe: enables pg_trgm in extensions schema, creates RLS-protected tables, seeds starter hubs,
-- adds trigger-maintained tsvector + GIN indexes, and adds visibility-safe search RPC.

create extension if not exists pg_trgm with schema extensions;

/* ============================================================================
   1. Events & Event RSVPs
   ============================================================================ */

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '' check (char_length(description) <= 1200),
  event_type text not null default 'hackathon'
    check (event_type in ('hackathon', 'workshop', 'webinar', 'meetup', 'competition', 'community_session', 'mentorship')),
  format text not null default 'online'
    check (format in ('online', 'in_person', 'hybrid')),
  organizer text not null default 'The Next Wave' check (char_length(organizer) between 1 and 100),
  location text not null default '' check (char_length(location) <= 160),
  start_at timestamptz,
  registration_deadline timestamptz,
  eligibility text not null default 'Open to all' check (char_length(eligibility) <= 200),
  registration_url text check (public.is_safe_http_url(registration_url)),
  banner_url text check (public.is_safe_http_url(banner_url)),
  cta_label text not null default 'Learn more' check (char_length(cta_label) between 1 and 40),
  is_featured boolean not null default false,
  status text not null default 'published' check (status in ('draft', 'published', 'cancelled')),
  created_by uuid references auth.users (id) on delete set null,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.event_rsvps (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  rsvp_status text not null check (rsvp_status in ('interested', 'going')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

create index if not exists events_published_start_idx
  on public.events (is_featured desc, start_at asc nulls last, created_at desc)
  where status = 'published';
create index if not exists event_rsvps_user_idx on public.event_rsvps (user_id);

drop trigger if exists events_set_updated_at on public.events;
create trigger events_set_updated_at
before update on public.events
for each row execute function public.set_updated_at();

drop trigger if exists event_rsvps_set_updated_at on public.event_rsvps;
create trigger event_rsvps_set_updated_at
before update on public.event_rsvps
for each row execute function public.set_updated_at();

alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;

revoke all on public.events, public.event_rsvps from anon, authenticated;
grant select on public.events to anon, authenticated;
grant insert, update, delete on public.events to authenticated;
grant select, insert, update, delete on public.event_rsvps to authenticated;

drop policy if exists "Published events are public" on public.events;
create policy "Published events are public"
on public.events for select to anon, authenticated
using (status = 'published');

drop policy if exists "Admins manage events" on public.events;
create policy "Admins manage events"
on public.events for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Members manage their own event RSVPs" on public.event_rsvps;
create policy "Members manage their own event RSVPs"
on public.event_rsvps for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Admins read all event RSVPs" on public.event_rsvps;
create policy "Admins read all event RSVPs"
on public.event_rsvps for select to authenticated
using ((select public.is_admin()));

-- Aggregate RSVP counts without exposing individual user_ids publicly.
create or replace function public.get_event_rsvp_counts(p_event_ids uuid[])
returns table (event_id uuid, interested_count bigint, going_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    e.id as event_id,
    count(r.user_id) filter (where r.rsvp_status = 'interested') as interested_count,
    count(r.user_id) filter (where r.rsvp_status = 'going') as going_count
  from public.events e
  left join public.event_rsvps r on r.event_id = e.id
  where e.id = any(p_event_ids)
    and e.status = 'published'
  group by e.id;
$$;

revoke all on function public.get_event_rsvp_counts(uuid[]) from public;
grant execute on function public.get_event_rsvp_counts(uuid[]) to anon, authenticated;

/* ============================================================================
   2. Learning Paths, Resources & Member Progress
   ============================================================================ */

create table if not exists public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 600),
  topic text not null check (char_length(topic) between 1 and 60),
  difficulty text not null default 'all_levels' check (difficulty in ('beginner', 'intermediate', 'advanced', 'all_levels')),
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.learning_resources (
  id uuid primary key default gen_random_uuid(),
  path_id uuid references public.learning_paths (id) on delete set null,
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '' check (char_length(description) <= 600),
  topic text not null check (char_length(topic) between 1 and 60),
  level text not null default 'All levels' check (level in ('Beginner', 'Intermediate', 'Advanced', 'All levels')),
  resource_type text not null default 'guide' check (resource_type in ('roadmap', 'course', 'docs', 'sheet', 'guide', 'video', 'repo')),
  url text not null unique check (public.is_safe_http_url(url)),
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_learning_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  resource_id uuid not null references public.learning_resources (id) on delete cascade,
  status text not null check (status in ('saved', 'in_progress', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);

create index if not exists learning_resources_topic_idx
  on public.learning_resources (is_featured desc, sort_order asc, created_at desc)
  where is_published = true;
create index if not exists user_learning_progress_user_idx on public.user_learning_progress (user_id);

drop trigger if exists learning_paths_set_updated_at on public.learning_paths;
create trigger learning_paths_set_updated_at
before update on public.learning_paths
for each row execute function public.set_updated_at();

drop trigger if exists learning_resources_set_updated_at on public.learning_resources;
create trigger learning_resources_set_updated_at
before update on public.learning_resources
for each row execute function public.set_updated_at();

drop trigger if exists user_learning_progress_set_updated_at on public.user_learning_progress;
create trigger user_learning_progress_set_updated_at
before update on public.user_learning_progress
for each row execute function public.set_updated_at();

alter table public.learning_paths enable row level security;
alter table public.learning_resources enable row level security;
alter table public.user_learning_progress enable row level security;

revoke all on public.learning_paths, public.learning_resources, public.user_learning_progress from anon, authenticated;
grant select on public.learning_paths, public.learning_resources to anon, authenticated;
grant insert, update, delete on public.learning_paths, public.learning_resources to authenticated;
grant select, insert, update, delete on public.user_learning_progress to authenticated;

drop policy if exists "Published learning paths are public" on public.learning_paths;
create policy "Published learning paths are public"
on public.learning_paths for select to anon, authenticated
using (is_published = true);

drop policy if exists "Admins manage learning paths" on public.learning_paths;
create policy "Admins manage learning paths"
on public.learning_paths for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Published learning resources are public" on public.learning_resources;
create policy "Published learning resources are public"
on public.learning_resources for select to anon, authenticated
using (is_published = true);

drop policy if exists "Admins manage learning resources" on public.learning_resources;
create policy "Admins manage learning resources"
on public.learning_resources for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Members manage their own learning progress" on public.user_learning_progress;
create policy "Members manage their own learning progress"
on public.user_learning_progress for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

/* ============================================================================
   3. PostgreSQL Full-Text Search (tsvector + GIN + pg_trgm)
   Trigger-maintained so text[] and JSONB team_members are safely indexed.
   ============================================================================ */

alter table public.profiles add column if not exists search_vector tsvector;
alter table public.projects add column if not exists search_vector tsvector;

create or replace function public.update_profile_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.display_name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.headline, '') || ' ' || coalesce(array_to_string(new.skills, ' '), '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.bio, '') || ' ' || coalesce(array_to_string(new.interests, ' '), '')), 'C');
  return new;
end;
$$;

create or replace function public.update_project_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_team_text text;
begin
  select coalesce(string_agg(coalesce(m.value ->> 'name', '') || ' ' || coalesce(m.value ->> 'contribution', ''), ' '), '')
    into v_team_text
    from jsonb_array_elements(coalesce(new.team_members, '[]'::jsonb)) as m(value);

  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(array_to_string(new.technologies, ' '), '') || ' ' || coalesce(array_to_string(new.topics, ' '), '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.description, '') || ' ' || coalesce(new.contribution, '') || ' ' || v_team_text), 'C');
  return new;
end;
$$;

create or replace function public.update_event_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.event_type, '') || ' ' || coalesce(new.organizer, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.description, '') || ' ' || coalesce(new.location, '')), 'C');
  return new;
end;
$$;

create or replace function public.update_resource_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.topic, '') || ' ' || coalesce(new.level, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.description, '')), 'C');
  return new;
end;
$$;

revoke all on function public.update_profile_search_vector() from public, anon, authenticated;
revoke all on function public.update_project_search_vector() from public, anon, authenticated;
revoke all on function public.update_event_search_vector() from public, anon, authenticated;
revoke all on function public.update_resource_search_vector() from public, anon, authenticated;

drop trigger if exists profiles_search_vector_trg on public.profiles;
create trigger profiles_search_vector_trg
before insert or update of display_name, headline, bio, skills, interests on public.profiles
for each row execute function public.update_profile_search_vector();

drop trigger if exists projects_search_vector_trg on public.projects;
create trigger projects_search_vector_trg
before insert or update of title, description, contribution, technologies, topics, team_members on public.projects
for each row execute function public.update_project_search_vector();

drop trigger if exists events_search_vector_trg on public.events;
create trigger events_search_vector_trg
before insert or update of title, description, event_type, organizer, location on public.events
for each row execute function public.update_event_search_vector();

drop trigger if exists resources_search_vector_trg on public.learning_resources;
create trigger resources_search_vector_trg
before insert or update of title, description, topic, level on public.learning_resources
for each row execute function public.update_resource_search_vector();

-- Backfill existing rows (safe if tables are empty)
update public.profiles set display_name = display_name where search_vector is null;
update public.projects set title = title where search_vector is null;

create index if not exists profiles_search_gin_idx on public.profiles using gin (search_vector);
create index if not exists profiles_skills_gin_idx on public.profiles using gin (skills);
create index if not exists profiles_name_trgm_idx on public.profiles using gin (display_name extensions.gin_trgm_ops);

create index if not exists projects_search_gin_idx on public.projects using gin (search_vector);
create index if not exists projects_topics_gin_idx on public.projects using gin (topics);
create index if not exists projects_technologies_gin_idx on public.projects using gin (technologies);
create index if not exists projects_title_trgm_idx on public.projects using gin (title extensions.gin_trgm_ops);

create index if not exists events_search_gin_idx on public.events using gin (search_vector);
create index if not exists resources_search_gin_idx on public.learning_resources using gin (search_vector);

-- Visibility-safe server-side search RPC (SECURITY INVOKER -> respects all RLS!)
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
  )
  select entity_type, entity_id, title, subtitle, href, rank
  from combined
  order by rank desc, title asc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

revoke all on function public.search_community(text, integer) from public;
grant execute on function public.search_community(text, integer) to anon, authenticated;

/* ============================================================================
   4. Seed initial curated learning resources & starter events (idempotent)
   ============================================================================ */

insert into public.learning_resources (title, topic, level, resource_type, description, url, is_featured, sort_order)
values
  ('Striver’s A2Z DSA Sheet', 'Competitive Programming', 'All levels', 'sheet',
   'Topic-by-topic data structures and algorithms roadmap with curated problems and explanations.',
   'https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet', true, 1),
  ('MDN Web Docs — Learn Web Development', 'Web Dev', 'Beginner', 'docs',
   'Foundational guides for HTML, CSS, JavaScript, accessibility, and modern web standards.',
   'https://developer.mozilla.org/en-US/docs/Learn_web_development', false, 2),
  ('Full Stack Open', 'Web Dev', 'Intermediate', 'course',
   'Deep, free university course covering React, Node.js, TypeScript, GraphQL, and databases.',
   'https://fullstackopen.com/en/', false, 3),
  ('GitHub Skills', 'Open Source', 'Beginner', 'guide',
   'Hands-on interactive courses to learn Git, pull requests, Markdown, and open-source collaboration.',
   'https://skills.github.com/', false, 4),
  ('fast.ai — Practical Deep Learning', 'AI & ML', 'Intermediate', 'course',
   'Code-first approach to building and deploying real machine learning models.',
   'https://course.fast.ai/', false, 5),
  ('roadmap.sh — Role & Skill Roadmaps', 'All topics', 'All levels', 'roadmap',
   'Community-maintained visual learning paths for frontend, backend, AI, security, DevOps, and more.',
   'https://roadmap.sh/', false, 6)
on conflict (url) do nothing;

insert into public.events (title, event_type, format, organizer, description, registration_url, cta_label, is_featured, status)
select
  'Devpost Global Hackathons', 'hackathon', 'hybrid', 'Devpost',
  'Browse open student and developer hackathons worldwide. Form a Next Wave team and list your build when you ship.',
  'https://devpost.com/hackathons', 'Browse Devpost', true, 'published'
where not exists (select 1 from public.events where title = 'Devpost Global Hackathons');

insert into public.events (title, event_type, format, organizer, description, registration_url, cta_label, is_featured, status)
select
  'MLH Hackathon Season', 'hackathon', 'hybrid', 'Major League Hacking',
  'Official calendar of beginner-friendly weekend hackathons and workshops.',
  'https://mlh.io/seasons/2026/events', 'View MLH schedule', false, 'published'
where not exists (select 1 from public.events where title = 'MLH Hackathon Season');

insert into public.events (title, event_type, format, organizer, description, registration_url, cta_label, is_featured, status)
select
  'Next Wave Project-Building & Review Sessions', 'community_session', 'hybrid', 'The Next Wave',
  'Regular sessions where teams share progress, debug blockers together, and get constructive feedback on prototypes.',
  null, 'RSVP to join', true, 'published'
where not exists (select 1 from public.events where title = 'Next Wave Project-Building & Review Sessions');
