-- Phase 3A: Core Community Infrastructure
-- Tables: communities, community_members, posts, comments (nested up to depth 2),
--         reactions, bookmarks, reports, user_blocks.
-- Keeps PostgreSQL as single source of truth with strict RLS, trigger guards,
-- privacy-safe aggregate RPCs, and search_community() integration.

/* ============================================================================
   1. Communities (Topic Spaces) & Memberships
   ============================================================================ */

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 300),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.community_members (
  community_id uuid not null references public.communities (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'moderator')),
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create index if not exists community_members_user_idx on public.community_members (user_id);

drop trigger if exists communities_set_updated_at on public.communities;
create trigger communities_set_updated_at
before update on public.communities
for each row execute function public.set_updated_at();

alter table public.communities enable row level security;
alter table public.community_members enable row level security;

revoke all on public.communities, public.community_members from anon, authenticated;
grant select on public.communities to anon, authenticated;
grant insert, update, delete on public.communities to authenticated;
grant select, insert, delete on public.community_members to authenticated;

drop policy if exists "Active communities are public" on public.communities;
create policy "Active communities are public"
on public.communities for select to anon, authenticated
using (is_active = true);

drop policy if exists "Admins manage communities" on public.communities;
create policy "Admins manage communities"
on public.communities for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Members read their own community memberships" on public.community_members;
create policy "Members read their own community memberships"
on public.community_members for select to authenticated
using ((select auth.uid()) = user_id or (select public.is_admin()));

drop policy if exists "Members join communities as member only" on public.community_members;
create policy "Members join communities as member only"
on public.community_members for insert to authenticated
with check ((select auth.uid()) = user_id and role = 'member');

drop policy if exists "Members leave communities" on public.community_members;
create policy "Members leave communities"
on public.community_members for delete to authenticated
using ((select auth.uid()) = user_id or (select public.is_admin()));

/* ============================================================================
   2. Posts, Q&A, Nested Comments
   ============================================================================ */

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  post_type text not null default 'discussion'
    check (post_type in ('discussion', 'question', 'showcase', 'announcement')),
  title text not null check (char_length(title) between 3 and 160),
  body text not null check (char_length(body) between 1 and 5000),
  accepted_comment_id uuid,
  visibility text not null default 'public' check (visibility in ('public', 'members')),
  status text not null default 'published' check (status in ('published', 'hidden', 'removed')),
  is_pinned boolean not null default false,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  status text not null default 'published' check (status in ('published', 'hidden', 'removed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.posts
  drop constraint if exists posts_accepted_comment_fk;
alter table public.posts
  add constraint posts_accepted_comment_fk
  foreign key (accepted_comment_id) references public.comments (id) on delete set null;

create index if not exists posts_feed_idx
  on public.posts (is_pinned desc, created_at desc)
  where status = 'published';
create index if not exists posts_community_feed_idx
  on public.posts (community_id, is_pinned desc, created_at desc)
  where status = 'published';
create index if not exists posts_author_idx on public.posts (author_id);
create index if not exists comments_post_created_idx
  on public.comments (post_id, created_at asc)
  where status = 'published';
create index if not exists comments_parent_idx on public.comments (parent_id);

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
before update on public.posts
for each row execute function public.set_updated_at();

drop trigger if exists comments_set_updated_at on public.comments;
create trigger comments_set_updated_at
before update on public.comments
for each row execute function public.set_updated_at();

-- Guard: non-admins cannot pin posts, post announcements, or overturn hidden/removed status.
create or replace function public.protect_post_moderation()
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

  if tg_op = 'INSERT' then
    if new.is_pinned then
      raise exception 'Only administrators can pin posts';
    end if;
    if new.post_type = 'announcement' then
      raise exception 'Only administrators can publish announcements';
    end if;
    if new.status <> 'published' then
      raise exception 'Invalid initial post status';
    end if;
  elsif tg_op = 'UPDATE' then
    if new.is_pinned is distinct from old.is_pinned then
      raise exception 'Only administrators can pin or unpin posts';
    end if;
    if new.post_type = 'announcement' and old.post_type <> 'announcement' then
      raise exception 'Only administrators can publish announcements';
    end if;
    if old.status in ('hidden', 'removed') and new.status = 'published' then
      raise exception 'Moderated posts cannot be restored without administrator review';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.protect_post_moderation() from public, anon, authenticated;

drop trigger if exists posts_moderation_guard on public.posts;
create trigger posts_moderation_guard
before insert or update on public.posts
for each row execute function public.protect_post_moderation();

-- Guard: enforce same-post parent and max nesting depth of 2 (post -> comment -> reply).
create or replace function public.validate_comment_hierarchy()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_parent_post_id uuid;
  v_grandparent_id uuid;
begin
  if new.parent_id is null then
    return new;
  end if;

  select post_id, parent_id
    into v_parent_post_id, v_grandparent_id
    from public.comments
    where id = new.parent_id;

  if v_parent_post_id is null then
    raise exception 'Parent comment not found';
  end if;
  if v_parent_post_id <> new.post_id then
    raise exception 'Reply must belong to the same post';
  end if;
  if v_grandparent_id is not null then
    raise exception 'Replies can be nested at most one level deep';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_comment_hierarchy() from public, anon, authenticated;

drop trigger if exists comments_hierarchy_guard on public.comments;
create trigger comments_hierarchy_guard
before insert or update of post_id, parent_id on public.comments
for each row execute function public.validate_comment_hierarchy();

-- Full-text search vector trigger for posts
create or replace function public.update_post_search_vector()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.post_type, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.body, '')), 'C');
  return new;
end;
$$;

revoke all on function public.update_post_search_vector() from public, anon, authenticated;

drop trigger if exists posts_search_vector_trg on public.posts;
create trigger posts_search_vector_trg
before insert or update of title, body, post_type on public.posts
for each row execute function public.update_post_search_vector();

create index if not exists posts_search_gin_idx on public.posts using gin (search_vector);

alter table public.posts enable row level security;
alter table public.comments enable row level security;

revoke all on public.posts, public.comments from anon, authenticated;
grant select on public.posts, public.comments to anon, authenticated;
grant insert, update, delete on public.posts, public.comments to authenticated;

drop policy if exists "Public published posts are readable" on public.posts;
create policy "Public published posts are readable"
on public.posts for select to anon
using (status = 'published' and visibility = 'public');

drop policy if exists "Members read published or own posts" on public.posts;
create policy "Members read published or own posts"
on public.posts for select to authenticated
using (
  (status = 'published' and visibility in ('public', 'members'))
  or (select auth.uid()) = author_id
  or (select public.is_admin())
);

drop policy if exists "Members create their own posts" on public.posts;
create policy "Members create their own posts"
on public.posts for insert to authenticated
with check ((select auth.uid()) = author_id);

drop policy if exists "Authors or admins update posts" on public.posts;
create policy "Authors or admins update posts"
on public.posts for update to authenticated
using ((select auth.uid()) = author_id or (select public.is_admin()))
with check ((select auth.uid()) = author_id or (select public.is_admin()));

drop policy if exists "Authors or admins delete posts" on public.posts;
create policy "Authors or admins delete posts"
on public.posts for delete to authenticated
using ((select auth.uid()) = author_id or (select public.is_admin()));

drop policy if exists "Comments on readable public posts are public" on public.comments;
create policy "Comments on readable public posts are public"
on public.comments for select to anon
using (
  status = 'published'
  and exists (
    select 1 from public.posts p
    where p.id = comments.post_id
      and p.status = 'published'
      and p.visibility = 'public'
  )
);

drop policy if exists "Members read comments on visible posts" on public.comments;
create policy "Members read comments on visible posts"
on public.comments for select to authenticated
using (
  (
    status = 'published'
    and exists (
      select 1 from public.posts p
      where p.id = comments.post_id
        and (
          (p.status = 'published' and p.visibility in ('public', 'members'))
          or p.author_id = (select auth.uid())
        )
    )
  )
  or (select auth.uid()) = author_id
  or (select public.is_admin())
);

drop policy if exists "Members create their own comments" on public.comments;
create policy "Members create their own comments"
on public.comments for insert to authenticated
with check ((select auth.uid()) = author_id and status = 'published');

drop policy if exists "Authors or admins update comments" on public.comments;
create policy "Authors or admins update comments"
on public.comments for update to authenticated
using ((select auth.uid()) = author_id or (select public.is_admin()))
with check ((select auth.uid()) = author_id or (select public.is_admin()));

drop policy if exists "Authors or admins delete comments" on public.comments;
create policy "Authors or admins delete comments"
on public.comments for delete to authenticated
using ((select auth.uid()) = author_id or (select public.is_admin()));

/* ============================================================================
   3. Reactions, Bookmarks, Reports & User Blocks
   ============================================================================ */

create table if not exists public.reactions (
  user_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment')),
  target_id uuid not null,
  kind text not null check (kind in ('like', 'helpful', 'celebrate')),
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id, kind)
);

create index if not exists reactions_target_idx on public.reactions (target_type, target_id);

create table if not exists public.bookmarks (
  user_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'project', 'resource', 'event')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

create index if not exists bookmarks_user_idx on public.bookmarks (user_id, target_type, created_at desc);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'profile', 'project')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'harassment', 'plagiarism', 'unsafe_link', 'off_topic', 'other')),
  details text not null default '' check (char_length(details) <= 800),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reports_status_idx on public.reports (status, created_at desc);

drop trigger if exists reports_set_updated_at on public.reports;
create trigger reports_set_updated_at
before update on public.reports
for each row execute function public.set_updated_at();

create table if not exists public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (blocker_id <> blocked_id),
  primary key (blocker_id, blocked_id)
);

alter table public.reactions enable row level security;
alter table public.bookmarks enable row level security;
alter table public.reports enable row level security;
alter table public.user_blocks enable row level security;

revoke all on public.reactions, public.bookmarks, public.reports, public.user_blocks from anon, authenticated;
grant select, insert, delete on public.reactions to authenticated;
grant select, insert, delete on public.bookmarks to authenticated;
grant select, insert on public.reports to authenticated;
grant update, delete on public.reports to authenticated;
grant select, insert, delete on public.user_blocks to authenticated;

drop policy if exists "Members manage their own reactions" on public.reactions;
create policy "Members manage their own reactions"
on public.reactions for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Members manage their own bookmarks" on public.bookmarks;
create policy "Members manage their own bookmarks"
on public.bookmarks for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Members submit their own reports" on public.reports;
create policy "Members submit their own reports"
on public.reports for insert to authenticated
with check ((select auth.uid()) = reporter_id and status = 'open');

drop policy if exists "Members read their own reports or admin reads all" on public.reports;
create policy "Members read their own reports or admin reads all"
on public.reports for select to authenticated
using ((select auth.uid()) = reporter_id or (select public.is_admin()));

drop policy if exists "Admins update or delete reports" on public.reports;
create policy "Admins update or delete reports"
on public.reports for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

drop policy if exists "Admins delete reports" on public.reports;
create policy "Admins delete reports"
on public.reports for delete to authenticated
using ((select public.is_admin()));

drop policy if exists "Members manage their own blocks" on public.user_blocks;
create policy "Members manage their own blocks"
on public.user_blocks for all to authenticated
using ((select auth.uid()) = blocker_id)
with check ((select auth.uid()) = blocker_id);

/* ============================================================================
   4. Privacy-Safe Aggregate RPCs & Global Search Upgrade
   ============================================================================ */

create or replace function public.get_community_stats(p_community_ids uuid[])
returns table (community_id uuid, member_count bigint, post_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id as community_id,
    (select count(*) from public.community_members cm where cm.community_id = c.id) as member_count,
    (select count(*) from public.posts p where p.community_id = c.id and p.status = 'published') as post_count
  from public.communities c
  where c.id = any(p_community_ids)
    and c.is_active = true;
$$;

revoke all on function public.get_community_stats(uuid[]) from public;
grant execute on function public.get_community_stats(uuid[]) to anon, authenticated;

create or replace function public.get_reaction_counts(p_target_type text, p_target_ids uuid[])
returns table (target_id uuid, kind text, total bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select r.target_id, r.kind, count(*)::bigint as total
  from public.reactions r
  where r.target_type = p_target_type
    and r.target_id = any(p_target_ids)
    and (
      (
        p_target_type = 'post'
        and exists (
          select 1 from public.posts p
          where p.id = r.target_id
            and p.status = 'published'
            and (p.visibility = 'public' or (select auth.uid()) is not null)
        )
      )
      or (
        p_target_type = 'comment'
        and exists (
          select 1 from public.comments c
          join public.posts p on p.id = c.post_id
          where c.id = r.target_id
            and c.status = 'published'
            and p.status = 'published'
            and (p.visibility = 'public' or (select auth.uid()) is not null)
        )
      )
    )
  group by r.target_id, r.kind;
$$;

revoke all on function public.get_reaction_counts(text, uuid[]) from public;
grant execute on function public.get_reaction_counts(text, uuid[]) to anon, authenticated;

-- Extend search_community() to include published community posts (still SECURITY INVOKER!)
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
  )
  select entity_type, entity_id, title, subtitle, href, rank
  from combined
  order by rank desc, title asc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;

revoke all on function public.search_community(text, integer) from public;
grant execute on function public.search_community(text, integer) to anon, authenticated;

/* ============================================================================
   5. Seed the 10 Official Topic Communities (idempotent)
   ============================================================================ */

insert into public.communities (slug, name, description, sort_order)
values
  ('ai-ml', 'AI & ML', 'Models, agents, datasets, and applied machine learning.', 1),
  ('web-dev', 'Web Dev', 'Frontend, backend, APIs, performance, and accessibility.', 2),
  ('app-dev', 'App Dev', 'Android, iOS, Flutter, React Native, and cross-platform apps.', 3),
  ('cybersecurity', 'Cybersecurity', 'Application security, CTFs, defense, and responsible disclosure.', 4),
  ('data-science', 'Data Science', 'Analytics, SQL, statistics, notebooks, and visualization.', 5),
  ('competitive-programming', 'Competitive Programming', 'DSA, contests, problem solving, and interview prep.', 6),
  ('robotics-iot', 'Robotics & IoT', 'Embedded systems, microcontrollers, sensors, and automation.', 7),
  ('open-source', 'Open Source', 'First PRs, tooling, documentation, and community repositories.', 8),
  ('electronics-hardware', 'Electronics & Hardware', 'Circuits, PCBs, soldering, and hardware prototyping.', 9),
  ('entrepreneurship', 'Entrepreneurship', 'Product thinking, MVPs, user discovery, and ventures.', 10)
on conflict (slug) do nothing;
