-- Database Hardening Migration (Phase 1.5)
-- Fixes:
--   1. protect_profile_verification() now allows SQL Editor (postgres/supabase_admin) and service_role.
--   2. Adds DB-level URL, external_links JSON shape, member_role allow-list, and array-length checks.
--   3. Adds partial feed indexes for created_at DESC on approved projects & achievements.
--   4. Prevents non-admins from overturning a 'rejected' moderation status back to 'approved'.
--   5. Adds transactional SECURITY INVOKER RPC public.publish_my_portfolio(...) that preserves existing slugs.
--
-- Safe & additive: preserves existing rows, self-publishing, and team_members validation.
-- Before applying to a live database with existing data, ensure no legacy rows violate URL/role constraints.

/* ============================================================================
   1. Reusable immutable validation helpers
   ============================================================================ */

create or replace function public.is_safe_http_url(url text)
returns boolean
language sql
immutable
parallel safe
set search_path = ''
as $$
  select url is null
    or (
      pg_catalog.char_length(url) <= 2048
      and url ~ '^https?://[^\s]+$'
    );
$$;

revoke all on function public.is_safe_http_url(text) from public;
grant execute on function public.is_safe_http_url(text) to anon, authenticated, service_role;

create or replace function public.is_valid_external_links(links jsonb)
returns boolean
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  entry record;
begin
  if pg_catalog.jsonb_typeof(links) is distinct from 'object' then
    return false;
  end if;

  if links - array['github', 'linkedin', 'website']::text[] <> '{}'::jsonb then
    return false;
  end if;

  for entry in
    select kv.key, kv.value
    from pg_catalog.jsonb_each(links) as kv(key, value)
  loop
    if pg_catalog.jsonb_typeof(entry.value) is distinct from 'string' then
      return false;
    end if;
    if not public.is_safe_http_url(entry.value #>> '{}') then
      return false;
    end if;
  end loop;

  return true;
end;
$$;

revoke all on function public.is_valid_external_links(jsonb) from public;
grant execute on function public.is_valid_external_links(jsonb) to anon, authenticated, service_role;

create or replace function public.is_valid_tag_array(
  tags text[],
  max_items integer,
  max_item_length integer
)
returns boolean
language plpgsql
immutable
parallel safe
set search_path = ''
as $$
declare
  tag text;
begin
  if tags is null then
    return true;
  end if;

  if pg_catalog.cardinality(tags) > max_items then
    return false;
  end if;

  foreach tag in array tags
  loop
    if tag is null
      or pg_catalog.btrim(tag) = ''
      or pg_catalog.char_length(tag) > max_item_length then
      return false;
    end if;
  end loop;

  return true;
end;
$$;

revoke all on function public.is_valid_tag_array(text[], integer, integer) from public;
grant execute on function public.is_valid_tag_array(text[], integer, integer) to anon, authenticated, service_role;

/* ============================================================================
   2. Fix privileged-caller check on protect_profile_verification()
      Uses session_user (NOT current_user) because trigger is SECURITY DEFINER.
   ============================================================================ */

create or replace function public.protect_profile_verification()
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

  if tg_op = 'INSERT' and new.verification_level is distinct from 'registered' then
    raise exception 'Only an administrator can assign verification levels';
  end if;

  if tg_op = 'UPDATE' and new.verification_level is distinct from old.verification_level then
    raise exception 'Only an administrator can change verification levels';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_profile_verification() from public;

/* ============================================================================
   3. Guard against members overturning 'rejected' moderation status
   ============================================================================ */

create or replace function public.protect_rejected_content()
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

  if tg_op = 'UPDATE' and old.status = 'rejected' and new.status = 'approved' then
    raise exception 'Rejected content cannot be re-published without administrator review';
  end if;

  return new;
end;
$$;

revoke all on function public.protect_rejected_content() from public;

drop trigger if exists profiles_rejected_guard on public.profiles;
create trigger profiles_rejected_guard
before update on public.profiles
for each row execute function public.protect_rejected_content();

drop trigger if exists projects_rejected_guard on public.projects;
create trigger projects_rejected_guard
before update on public.projects
for each row execute function public.protect_rejected_content();

drop trigger if exists achievements_rejected_guard on public.achievements;
create trigger achievements_rejected_guard
before update on public.achievements
for each row execute function public.protect_rejected_content();

/* ============================================================================
   4. Domain constraints (URLs, JSON shape, role allow-list, array caps)
   ============================================================================ */

alter table public.profiles
  drop constraint if exists profiles_avatar_url_safe,
  drop constraint if exists profiles_external_links_is_object,
  drop constraint if exists profiles_external_links_valid,
  drop constraint if exists profiles_member_role_check,
  drop constraint if exists profiles_skills_valid,
  drop constraint if exists profiles_interests_valid;

alter table public.profiles
  add constraint profiles_avatar_url_safe
    check (public.is_safe_http_url(avatar_url)),
  add constraint profiles_external_links_valid
    check (public.is_valid_external_links(external_links)),
  add constraint profiles_member_role_check
    check (member_role in ('member', 'learner', 'builder', 'designer', 'hardware', 'founder', 'mentor')),
  add constraint profiles_skills_valid
    check (public.is_valid_tag_array(skills, 25, 50)),
  add constraint profiles_interests_valid
    check (public.is_valid_tag_array(interests, 20, 50));

alter table public.projects
  drop constraint if exists projects_demo_url_safe,
  drop constraint if exists projects_source_url_safe,
  drop constraint if exists projects_technologies_valid,
  drop constraint if exists projects_roles_needed_valid,
  drop constraint if exists projects_topics_valid;

alter table public.projects
  add constraint projects_demo_url_safe
    check (public.is_safe_http_url(demo_url)),
  add constraint projects_source_url_safe
    check (public.is_safe_http_url(source_url)),
  add constraint projects_technologies_valid
    check (public.is_valid_tag_array(technologies, 25, 50)),
  add constraint projects_roles_needed_valid
    check (public.is_valid_tag_array(roles_needed, 15, 60)),
  add constraint projects_topics_valid
    check (public.is_valid_tag_array(topics, 10, 60));

alter table public.achievements
  drop constraint if exists achievements_evidence_url_safe;

alter table public.achievements
  add constraint achievements_evidence_url_safe
    check (public.is_safe_http_url(evidence_url));

/* ============================================================================
   5. Feed & discovery indexes for created_at DESC ordering
   ============================================================================ */

create index if not exists projects_public_recent_idx
  on public.projects (created_at desc)
  where status = 'approved';

create index if not exists achievements_public_recent_idx
  on public.achievements (created_at desc)
  where status = 'approved';

create index if not exists projects_public_recruiting_idx
  on public.projects (created_at desc)
  where status = 'approved' and project_status = 'recruiting';

/* ============================================================================
   6. Transactional profile publishing RPC (SECURITY INVOKER — honors all RLS)
      Preserves existing profile slug so shared /members/:slug URLs never break.
   ============================================================================ */

create or replace function public.publish_my_portfolio(
  p_profile jsonb,
  p_projects jsonb default '[]'::jsonb,
  p_achievements jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_existing_slug text;
  v_slug_base text;
  v_slug text;
  v_display_name text;
  v_headline text;
  v_bio text;
  v_skills text[];
  v_member_role text;
  v_interests text[];
  v_visibility text;
  v_external_links jsonb;
  v_project jsonb;
  v_project_id uuid;
  v_kept_project_ids uuid[] := '{}'::uuid[];
  v_project_ids_out jsonb := '[]'::jsonb;
  v_achievement jsonb;
  v_achievement_id uuid;
  v_kept_achievement_ids uuid[] := '{}'::uuid[];
  v_achievement_ids_out jsonb := '[]'::jsonb;
  v_idx integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if pg_catalog.jsonb_typeof(p_profile) is distinct from 'object' then
    raise exception 'Profile payload must be a JSON object';
  end if;
  if pg_catalog.jsonb_typeof(p_projects) is distinct from 'array' then
    raise exception 'Projects payload must be a JSON array';
  end if;
  if pg_catalog.jsonb_typeof(p_achievements) is distinct from 'array' then
    raise exception 'Achievements payload must be a JSON array';
  end if;

  v_display_name := pg_catalog.btrim(coalesce(p_profile ->> 'display_name', ''));
  if v_display_name = '' then
    raise exception 'Display name is required';
  end if;

  v_headline := pg_catalog.btrim(coalesce(p_profile ->> 'headline', ''));
  v_bio := pg_catalog.btrim(coalesce(p_profile ->> 'bio', ''));
  v_member_role := coalesce(nullif(pg_catalog.btrim(p_profile ->> 'member_role'), ''), 'builder');
  v_visibility := coalesce(nullif(pg_catalog.btrim(p_profile ->> 'visibility'), ''), 'public');
  v_external_links := coalesce(p_profile -> 'external_links', '{}'::jsonb);

  select coalesce(pg_catalog.array_agg(pg_catalog.btrim(val)), '{}'::text[])
    into v_skills
    from pg_catalog.jsonb_array_elements_text(coalesce(p_profile -> 'skills', '[]'::jsonb)) as t(val)
    where pg_catalog.btrim(val) <> '';

  select coalesce(pg_catalog.array_agg(pg_catalog.btrim(val)), '{}'::text[])
    into v_interests
    from pg_catalog.jsonb_array_elements_text(coalesce(p_profile -> 'interests', '[]'::jsonb)) as t(val)
    where pg_catalog.btrim(val) <> '';

  -- Preserve existing slug if profile already exists
  select slug into v_existing_slug
  from public.profiles
  where id = v_user_id;

  if v_existing_slug is not null then
    v_slug := v_existing_slug;
  else
    v_slug_base := pg_catalog.btrim(
      pg_catalog.regexp_replace(
        pg_catalog.lower(v_display_name),
        '[^a-z0-9]+',
        '-',
        'g'
      ),
      '-'
    );
    if v_slug_base = '' then
      v_slug_base := 'member';
    end if;
    v_slug := v_slug_base || '-' || pg_catalog.substr(v_user_id::text, 1, 8);
  end if;

  -- Never touch verification_level; defaults to 'registered' on insert, preserved on update.
  insert into public.profiles (
    id, slug, display_name, headline, bio, skills, member_role, interests, visibility, external_links, status
  )
  values (
    v_user_id, v_slug, v_display_name, v_headline, v_bio, v_skills, v_member_role, v_interests, v_visibility, v_external_links, 'approved'
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    headline = excluded.headline,
    bio = excluded.bio,
    skills = excluded.skills,
    member_role = excluded.member_role,
    interests = excluded.interests,
    visibility = excluded.visibility,
    external_links = excluded.external_links,
    status = 'approved';

  -- Upsert projects atomically, forcing user_id = auth.uid()
  v_idx := 0;
  for v_project in select value from pg_catalog.jsonb_array_elements(p_projects)
  loop
    v_project_id := coalesce(
      nullif(pg_catalog.btrim(v_project ->> 'id'), '')::uuid,
      gen_random_uuid()
    );

    insert into public.projects (
      id, user_id, title, description, contribution, technologies, demo_url, source_url,
      team_members, project_status, roles_needed, topics, sort_order, status
    )
    values (
      v_project_id,
      v_user_id,
      pg_catalog.btrim(coalesce(v_project ->> 'title', '')),
      pg_catalog.btrim(coalesce(v_project ->> 'description', '')),
      pg_catalog.btrim(coalesce(v_project ->> 'contribution', '')),
      coalesce(
        (select pg_catalog.array_agg(pg_catalog.btrim(val))
         from pg_catalog.jsonb_array_elements_text(coalesce(v_project -> 'technologies', '[]'::jsonb)) as t(val)
         where pg_catalog.btrim(val) <> ''),
        '{}'::text[]
      ),
      nullif(pg_catalog.btrim(v_project ->> 'demo_url'), ''),
      nullif(pg_catalog.btrim(v_project ->> 'source_url'), ''),
      coalesce(v_project -> 'team_members', '[]'::jsonb),
      coalesce(nullif(pg_catalog.btrim(v_project ->> 'project_status'), ''), 'completed'),
      coalesce(
        (select pg_catalog.array_agg(pg_catalog.btrim(val))
         from pg_catalog.jsonb_array_elements_text(coalesce(v_project -> 'roles_needed', '[]'::jsonb)) as t(val)
         where pg_catalog.btrim(val) <> ''),
        '{}'::text[]
      ),
      coalesce(
        (select pg_catalog.array_agg(pg_catalog.btrim(val))
         from pg_catalog.jsonb_array_elements_text(coalesce(v_project -> 'topics', '[]'::jsonb)) as t(val)
         where pg_catalog.btrim(val) <> ''),
        '{}'::text[]
      ),
      coalesce((v_project ->> 'sort_order')::integer, v_idx),
      'approved'
    )
    on conflict (id) do update set
      title = excluded.title,
      description = excluded.description,
      contribution = excluded.contribution,
      technologies = excluded.technologies,
      demo_url = excluded.demo_url,
      source_url = excluded.source_url,
      team_members = excluded.team_members,
      project_status = excluded.project_status,
      roles_needed = excluded.roles_needed,
      topics = excluded.topics,
      sort_order = excluded.sort_order,
      status = 'approved'
    where public.projects.user_id = v_user_id;

    if not found then
      raise exception 'Cannot modify a project owned by another user' using errcode = '42501';
    end if;

    v_kept_project_ids := array_append(v_kept_project_ids, v_project_id);
    v_project_ids_out := v_project_ids_out || pg_catalog.jsonb_build_object(
      'sort_order', coalesce((v_project ->> 'sort_order')::integer, v_idx),
      'id', v_project_id
    );
    v_idx := v_idx + 1;
  end loop;

  delete from public.projects
  where user_id = v_user_id
    and not (id = any(v_kept_project_ids));

  -- Upsert achievements atomically, forcing user_id = auth.uid()
  v_idx := 0;
  for v_achievement in select value from pg_catalog.jsonb_array_elements(p_achievements)
  loop
    v_achievement_id := coalesce(
      nullif(pg_catalog.btrim(v_achievement ->> 'id'), '')::uuid,
      gen_random_uuid()
    );

    insert into public.achievements (
      id, user_id, title, details, occurred_on, evidence_url, sort_order, status
    )
    values (
      v_achievement_id,
      v_user_id,
      pg_catalog.btrim(coalesce(v_achievement ->> 'title', '')),
      pg_catalog.btrim(coalesce(v_achievement ->> 'details', '')),
      nullif(pg_catalog.btrim(v_achievement ->> 'occurred_on'), '')::date,
      nullif(pg_catalog.btrim(v_achievement ->> 'evidence_url'), ''),
      coalesce((v_achievement ->> 'sort_order')::integer, v_idx),
      'approved'
    )
    on conflict (id) do update set
      title = excluded.title,
      details = excluded.details,
      occurred_on = excluded.occurred_on,
      evidence_url = excluded.evidence_url,
      sort_order = excluded.sort_order,
      status = 'approved'
    where public.achievements.user_id = v_user_id;

    if not found then
      raise exception 'Cannot modify an achievement owned by another user' using errcode = '42501';
    end if;

    v_kept_achievement_ids := array_append(v_kept_achievement_ids, v_achievement_id);
    v_achievement_ids_out := v_achievement_ids_out || pg_catalog.jsonb_build_object(
      'sort_order', coalesce((v_achievement ->> 'sort_order')::integer, v_idx),
      'id', v_achievement_id
    );
    v_idx := v_idx + 1;
  end loop;

  delete from public.achievements
  where user_id = v_user_id
    and not (id = any(v_kept_achievement_ids));

  return pg_catalog.jsonb_build_object(
    'slug', v_slug,
    'projects', v_project_ids_out,
    'achievements', v_achievement_ids_out
  );
end;
$$;

revoke all on function public.publish_my_portfolio(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.publish_my_portfolio(jsonb, jsonb, jsonb) to authenticated;
