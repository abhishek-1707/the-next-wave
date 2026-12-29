-- DRAFT ONLY (Phase 6B Part 2) — Do NOT wire frontend to cover_image_url
-- until this migration has been reviewed and applied to Supabase.
--
-- 1. Adds optional projects.cover_image_url with http(s) validation.
-- 2. Updates publish_my_portfolio() to persist cover_image_url and safely handle
--    JSON null values on optional text fields.

alter table public.projects
  add column if not exists cover_image_url text;

alter table public.projects
  drop constraint if exists projects_cover_image_url_check;

alter table public.projects
  add constraint projects_cover_image_url_check
  check (
    cover_image_url is null
    or cover_image_url ~ '^https?://'
  );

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
  v_avatar_url text;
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
  v_avatar_url := case
    when pg_catalog.jsonb_typeof(p_profile -> 'avatar_url') = 'string'
      then nullif(pg_catalog.btrim(p_profile ->> 'avatar_url'), '')
    else null
  end;
  v_member_role := coalesce(nullif(pg_catalog.btrim(p_profile ->> 'member_role'), ''), 'builder');
  v_visibility := coalesce(nullif(pg_catalog.btrim(p_profile ->> 'visibility'), ''), 'public');
  v_external_links := case
    when pg_catalog.jsonb_typeof(p_profile -> 'external_links') = 'object'
      then p_profile -> 'external_links'
    else '{}'::jsonb
  end;

  select coalesce(pg_catalog.array_agg(pg_catalog.btrim(val)), '{}'::text[])
    into v_skills
    from pg_catalog.jsonb_array_elements_text(
      case when pg_catalog.jsonb_typeof(p_profile -> 'skills') = 'array' then p_profile -> 'skills' else '[]'::jsonb end
    ) as t(val)
    where pg_catalog.btrim(val) <> '';

  select coalesce(pg_catalog.array_agg(pg_catalog.btrim(val)), '{}'::text[])
    into v_interests
    from pg_catalog.jsonb_array_elements_text(
      case when pg_catalog.jsonb_typeof(p_profile -> 'interests') = 'array' then p_profile -> 'interests' else '[]'::jsonb end
    ) as t(val)
    where pg_catalog.btrim(val) <> '';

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

  insert into public.profiles (
    id, slug, display_name, headline, bio, avatar_url, skills, member_role, interests, visibility, external_links, status
  )
  values (
    v_user_id, v_slug, v_display_name, v_headline, v_bio, v_avatar_url, v_skills, v_member_role, v_interests, v_visibility, v_external_links, 'approved'
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    headline = excluded.headline,
    bio = excluded.bio,
    avatar_url = excluded.avatar_url,
    skills = excluded.skills,
    member_role = excluded.member_role,
    interests = excluded.interests,
    visibility = excluded.visibility,
    external_links = excluded.external_links,
    status = 'approved';

  v_idx := 0;
  for v_project in select value from pg_catalog.jsonb_array_elements(p_projects)
  loop
    v_project_id := coalesce(
      nullif(pg_catalog.btrim(v_project ->> 'id'), '')::uuid,
      gen_random_uuid()
    );

    insert into public.projects (
      id, user_id, title, description, contribution, technologies, demo_url, source_url,
      cover_image_url, team_members, project_status, roles_needed, topics, sort_order, status
    )
    values (
      v_project_id,
      v_user_id,
      pg_catalog.btrim(coalesce(v_project ->> 'title', '')),
      pg_catalog.btrim(coalesce(v_project ->> 'description', '')),
      pg_catalog.btrim(coalesce(v_project ->> 'contribution', '')),
      coalesce(
        (select pg_catalog.array_agg(pg_catalog.btrim(val))
         from pg_catalog.jsonb_array_elements_text(
           case when pg_catalog.jsonb_typeof(v_project -> 'technologies') = 'array' then v_project -> 'technologies' else '[]'::jsonb end
         ) as t(val)
         where pg_catalog.btrim(val) <> ''),
        '{}'::text[]
      ),
      nullif(pg_catalog.btrim(v_project ->> 'demo_url'), ''),
      nullif(pg_catalog.btrim(v_project ->> 'source_url'), ''),
      case
        when pg_catalog.jsonb_typeof(v_project -> 'cover_image_url') = 'string'
          then nullif(pg_catalog.btrim(v_project ->> 'cover_image_url'), '')
        else null
      end,
      case when pg_catalog.jsonb_typeof(v_project -> 'team_members') = 'array' then v_project -> 'team_members' else '[]'::jsonb end,
      coalesce(nullif(pg_catalog.btrim(v_project ->> 'project_status'), ''), 'completed'),
      coalesce(
        (select pg_catalog.array_agg(pg_catalog.btrim(val))
         from pg_catalog.jsonb_array_elements_text(
           case when pg_catalog.jsonb_typeof(v_project -> 'roles_needed') = 'array' then v_project -> 'roles_needed' else '[]'::jsonb end
         ) as t(val)
         where pg_catalog.btrim(val) <> ''),
        '{}'::text[]
      ),
      coalesce(
        (select pg_catalog.array_agg(pg_catalog.btrim(val))
         from pg_catalog.jsonb_array_elements_text(
           case when pg_catalog.jsonb_typeof(v_project -> 'topics') = 'array' then v_project -> 'topics' else '[]'::jsonb end
         ) as t(val)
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
      cover_image_url = excluded.cover_image_url,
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
