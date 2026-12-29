-- QA Security, RLS & Integrity Hardening Migration (#15)
-- Fixes verified findings from the multi-agent audit:
--   H1: Close 2-step rejected -> draft -> approved bypass in protect_rejected_content()
--   H2: Add protect_comment_moderation() guard trigger + visibility check on comment insert
--   H3: Pin participants & finalized status in protect_connection_update()
--   H4: Restrict project_join_requests owner UPDATE to pending, pin columns, add FOR UPDATE in RPC
--   H5: Enforce mentorship_requests state machine & immutable columns + fix completion notification target
--   H6: Add SECURITY DEFINER is_org_admin()/is_org_owner() helpers (no cycle, no lockout, no admin->owner escalation)
--   M2/M3: Enforce same-post published accepted_comment_id & prevent comment self-parenting/depth-3 reparenting
--   M4/M7: Explicit published/active/visibility filters in search_community() & community/org SELECT policies
--   M5: Block path traversal in verification_requests.evidence_path & lock review_verification_request()
--   M6: Add SELECT policies for event_organizer own drafts & org admins own org draft opportunities
--   M8/Low: Tighten notifications.href against '//' and '/\', revoke EXECUTE on set_updated_at()

/* ============================================================================
   1. H1 — Close 2-step rejected -> draft -> approved bypass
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

  if tg_op = 'UPDATE' and old.status = 'rejected' and new.status is distinct from 'rejected' then
    raise exception 'Rejected content cannot be modified without administrator review';
  end if;

  return new;
end;
$$;
revoke all on function public.protect_rejected_content() from public, anon, authenticated;

-- Low: revoke unused direct RPC execute on set_updated_at()
revoke all on function public.set_updated_at() from public, anon, authenticated;

/* ============================================================================
   2. H2, M2, M3 — Comment moderation, hierarchy & accepted_comment guards
   ============================================================================ */

create or replace function public.protect_comment_moderation()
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

  if new.post_id is distinct from old.post_id then
    raise exception 'Comments cannot be moved to another post';
  end if;
  if old.status in ('hidden', 'removed') and new.status is distinct from old.status then
    raise exception 'Moderated comments cannot be restored without administrator review';
  end if;
  if new.status in ('hidden', 'removed') and old.status = 'published' then
    raise exception 'Only administrators can hide or remove comments';
  end if;

  return new;
end;
$$;
revoke all on function public.protect_comment_moderation() from public, anon, authenticated;

drop trigger if exists comments_moderation_guard on public.comments;
create trigger comments_moderation_guard
before update on public.comments
for each row execute function public.protect_comment_moderation();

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

  if new.parent_id = new.id then
    raise exception 'A comment cannot be its own parent';
  end if;

  if tg_op = 'UPDATE' and exists (select 1 from public.comments c where c.parent_id = new.id) then
    raise exception 'Cannot convert a comment with replies into a reply';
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

create or replace function public.validate_post_accepted_comment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.accepted_comment_id is not null then
    if not exists (
      select 1 from public.comments c
      where c.id = new.accepted_comment_id
        and c.post_id = new.id
        and c.status = 'published'
    ) then
      raise exception 'Accepted answer must be a published comment on the same post';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.validate_post_accepted_comment() from public, anon, authenticated;

drop trigger if exists posts_accepted_comment_guard on public.posts;
create trigger posts_accepted_comment_guard
before insert or update of accepted_comment_id on public.posts
for each row execute function public.validate_post_accepted_comment();

drop policy if exists "Members create their own comments" on public.comments;
create policy "Members create their own comments"
on public.comments for insert to authenticated
with check (
  (select auth.uid()) = author_id
  and status = 'published'
  and exists (
    select 1 from public.posts p
    join public.communities c on c.id = p.community_id
    where p.id = comments.post_id
      and p.status = 'published'
      and c.is_active = true
      and (p.visibility in ('public', 'members') or p.author_id = (select auth.uid()))
  )
);

/* ============================================================================
   3. H3 & H4 — Pin participants & status on connections & project_join_requests
   ============================================================================ */

create or replace function public.protect_connection_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.requester_id is distinct from old.requester_id
     or new.addressee_id is distinct from old.addressee_id then
    raise exception 'Connection participants cannot be changed';
  end if;
  if old.status <> 'pending' and new.status is distinct from old.status then
    raise exception 'Connection request has already been decided';
  end if;
  return new;
end;
$$;
revoke all on function public.protect_connection_update() from public, anon, authenticated;

drop trigger if exists connections_update_guard on public.connections;
create trigger connections_update_guard
before update on public.connections
for each row execute function public.protect_connection_update();

create or replace function public.protect_join_request_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.project_id is distinct from old.project_id
     or new.applicant_id is distinct from old.applicant_id
     or new.desired_role is distinct from old.desired_role
     or new.message is distinct from old.message then
    raise exception 'Join request details cannot be altered after submission';
  end if;
  if old.status <> 'pending' and new.status is distinct from old.status then
    raise exception 'Join request has already been handled';
  end if;
  return new;
end;
$$;
revoke all on function public.protect_join_request_update() from public, anon, authenticated;

drop trigger if exists project_join_requests_update_guard on public.project_join_requests;
create trigger project_join_requests_update_guard
before update on public.project_join_requests
for each row execute function public.protect_join_request_update();

drop policy if exists "Project owners or admins update join requests" on public.project_join_requests;
create policy "Project owners or admins update join requests"
on public.project_join_requests for update to authenticated
using (
  status = 'pending'
  and (
    (select public.is_admin())
    or exists (
      select 1 from public.projects pr
      where pr.id = project_join_requests.project_id
        and pr.user_id = (select auth.uid())
    )
  )
)
with check (
  (select public.is_admin())
  or exists (
    select 1 from public.projects pr
    where pr.id = project_join_requests.project_id
      and pr.user_id = (select auth.uid())
  )
);

/* ============================================================================
   4. H5 & M8 — Mentorship state machine & notification target fix
   ============================================================================ */

create or replace function public.protect_mentorship_request_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  jwt_role text := (select auth.role());
begin
  if public.is_admin()
    or jwt_role = 'service_role'
    or (jwt_role is null and session_user in ('postgres', 'supabase_admin')) then
    return new;
  end if;
  if new.mentor_id is distinct from old.mentor_id
     or new.mentee_id is distinct from old.mentee_id
     or new.topic is distinct from old.topic
     or new.goal is distinct from old.goal then
    raise exception 'Mentorship request participants and details cannot be changed';
  end if;
  if v_uid = old.mentee_id and new.mentor_note is distinct from old.mentor_note then
    raise exception 'Only the mentor can edit mentor_note';
  end if;
  if old.status = 'pending' and new.status not in ('accepted', 'declined', 'withdrawn') then
    raise exception 'Invalid status transition from pending';
  end if;
  if old.status = 'accepted' and new.status <> 'completed' and new.status is distinct from old.status then
    raise exception 'Accepted mentorship can only move to completed';
  end if;
  if old.status in ('declined', 'withdrawn', 'completed') and new.status is distinct from old.status then
    raise exception 'Finalized mentorship requests cannot change status';
  end if;
  return new;
end;
$$;
revoke all on function public.protect_mentorship_request_update() from public, anon, authenticated;

drop trigger if exists mentorship_requests_update_guard on public.mentorship_requests;
create trigger mentorship_requests_update_guard
before update on public.mentorship_requests
for each row execute function public.protect_mentorship_request_update();

create or replace function public.notify_on_mentorship_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient uuid;
begin
  if old.status is distinct from new.status and new.status in ('accepted', 'declined', 'completed') then
    v_recipient := case
      when new.status = 'completed' and (select auth.uid()) = new.mentee_id then new.mentor_id
      else new.mentee_id
    end;
    insert into public.notifications (user_id, kind, title, body, href)
    values (
      v_recipient,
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
revoke all on function public.notify_on_mentorship_decision() from public, anon, authenticated;

/* ============================================================================
   5. H6 — Organization helpers (eliminate cycle, lockout & admin->owner escalation)
   ============================================================================ */

create or replace function public.is_org_owner(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = p_org_id
      and user_id = (select auth.uid())
      and role = 'owner'
  );
$$;

create or replace function public.is_org_admin(p_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = p_org_id
      and user_id = (select auth.uid())
      and role in ('owner', 'admin')
  );
$$;

revoke all on function public.is_org_owner(uuid) from public, anon;
revoke all on function public.is_org_admin(uuid) from public, anon;
grant execute on function public.is_org_owner(uuid) to authenticated;
grant execute on function public.is_org_admin(uuid) to authenticated;

drop policy if exists "Org admins or global admins update organizations" on public.organizations;
create policy "Org admins or global admins update organizations"
on public.organizations for update to authenticated
using ((select public.is_admin()) or public.is_org_admin(id))
with check ((select public.is_admin()) or public.is_org_admin(id));

drop policy if exists "Memberships of active orgs are public" on public.organization_members;
create policy "Memberships of active orgs are public"
on public.organization_members for select to anon, authenticated
using (
  user_id = (select auth.uid())
  or (select public.is_admin())
  or exists (
    select 1 from public.organizations o
    where o.id = organization_members.organization_id
      and (o.is_active = true or o.created_by = (select auth.uid()))
  )
);

drop policy if exists "Org owners/admins or global admins manage members" on public.organization_members;
create policy "Org owners/admins or global admins manage members"
on public.organization_members for insert to authenticated
with check (
  (select public.is_admin())
  or public.is_org_owner(organization_id)
  or (public.is_org_admin(organization_id) and role = 'member')
);

drop policy if exists "Org owners/admins or self remove membership" on public.organization_members;
create policy "Org owners/admins or self remove membership"
on public.organization_members for delete to authenticated
using (
  (select public.is_admin())
  or user_id = (select auth.uid())
  or public.is_org_owner(organization_id)
  or (public.is_org_admin(organization_id) and role = 'member')
);

/* ============================================================================
   6. M5 & Low — Verification path traversal guard, review lock, notifications href
   ============================================================================ */

alter table public.verification_requests
  drop constraint if exists verification_requests_evidence_path_safe;
alter table public.verification_requests
  add constraint verification_requests_evidence_path_safe
  check (evidence_path !~ '(^|/)\.\.(/|$)' and evidence_path !~ '\\');

alter table public.notifications
  drop constraint if exists notifications_href_check;
alter table public.notifications
  add constraint notifications_href_check
  check (href like '/%' and left(href, 2) <> '//' and left(href, 2) <> '/\');

create or replace function public.review_verification_request(
  p_request_id uuid,
  p_decision text,
  p_reviewer_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_req public.verification_requests%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Only administrators can review verification requests' using errcode = '42501';
  end if;
  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected';
  end if;

  select * into v_req from public.verification_requests where id = p_request_id for update;
  if v_req.id is null then
    raise exception 'Verification request not found';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Request has already been reviewed';
  end if;

  update public.verification_requests
  set
    status = p_decision,
    reviewer_note = coalesce(p_reviewer_note, ''),
    reviewed_by = v_admin_id,
    reviewed_at = now()
  where id = p_request_id and status = 'pending';

  if p_decision = 'approved' then
    update public.profiles
    set verification_level = v_req.requested_level
    where id = v_req.user_id
      and (v_req.requested_level = 'org_verified' or verification_level = 'registered');

    if not exists (select 1 from public.profiles where id = v_req.user_id) then
      raise exception 'Member must create a profile before verification can be approved';
    end if;
  end if;

  insert into public.audit_logs (actor_id, action, target_type, target_id, metadata)
  values (
    v_admin_id,
    'verification_' || p_decision,
    'verification_request',
    p_request_id::text,
    jsonb_build_object('user_id', v_req.user_id, 'requested_level', v_req.requested_level)
  );

  insert into public.notifications (user_id, kind, title, body, href)
  values (
    v_req.user_id,
    'verification',
    case when p_decision = 'approved' then 'Profile verified!' else 'Verification request updated' end,
    case when p_decision = 'approved'
      then 'Your verification badge (' || v_req.requested_level || ') is now active.'
      else coalesce(nullif(p_reviewer_note, ''), 'Your request was not approved this time. You may submit updated evidence.')
    end,
    '/app/verification'
  );

  return jsonb_build_object('id', p_request_id, 'status', p_decision);
end;
$$;
revoke all on function public.review_verification_request(uuid, text, text) from public, anon;
grant execute on function public.review_verification_request(uuid, text, text) to authenticated;

/* ============================================================================
   7. M6 & M7 — Missing SELECT policies & explicit search_community() filters
   ============================================================================ */

drop policy if exists "Event organizers read their own events" on public.events;
create policy "Event organizers read their own events"
on public.events for select to authenticated
using ((select public.is_event_organizer()) and created_by = (select auth.uid()));

drop policy if exists "Open opportunities are public" on public.opportunities;
create policy "Open opportunities are public"
on public.opportunities for select to anon, authenticated
using (
  status = 'open'
  or (select public.is_admin())
  or created_by = (select auth.uid())
  or (organization_id is not null and public.is_org_admin(organization_id))
);

create or replace function public.search_community(p_query text, p_limit integer default 24)
returns table (entity_type text, entity_id text, title text, subtitle text, href text, rank real)
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (select websearch_to_tsquery('english', coalesce(trim(p_query), '')) as tsq),
  combined as (
    select 'member'::text as entity_type, p.id::text as entity_id, p.display_name as title,
      coalesce(nullif(p.headline, ''), p.member_role) as subtitle, '/members/' || p.slug as href,
      ts_rank_cd(p.search_vector, q.tsq) as rank
    from public.profiles p, q
    where p.status = 'approved' and p.search_vector @@ q.tsq
    union all
    select 'project'::text, pr.id::text, pr.title,
      coalesce(nullif(left(pr.description, 120), ''), pr.project_status), '/projects/' || pr.id::text,
      ts_rank_cd(pr.search_vector, q.tsq)
    from public.projects pr, q
    where pr.status = 'approved' and pr.search_vector @@ q.tsq
    union all
    select 'post'::text, po.id::text, po.title,
      po.post_type || ' · ' || left(po.body, 100), '/community/posts/' || po.id::text,
      ts_rank_cd(po.search_vector, q.tsq)
    from public.posts po
    join public.communities c on c.id = po.community_id and c.is_active = true, q
    where po.status = 'published' and po.search_vector @@ q.tsq
    union all
    select 'event'::text, e.id::text, e.title,
      coalesce(nullif(left(e.description, 120), ''), e.event_type), '/events',
      ts_rank_cd(e.search_vector, q.tsq)
    from public.events e, q
    where e.status = 'published' and e.search_vector @@ q.tsq
    union all
    select 'resource'::text, lr.id::text, lr.title,
      lr.topic || ' · ' || lr.level, '/learn',
      ts_rank_cd(lr.search_vector, q.tsq)
    from public.learning_resources lr, q
    where lr.is_published = true and lr.search_vector @@ q.tsq
    union all
    select 'opportunity'::text, op.id::text, op.title,
      op.organization_name || ' · ' || replace(op.opportunity_type, '_', ' '), '/opportunities',
      ts_rank_cd(op.search_vector, q.tsq)
    from public.opportunities op, q
    where op.status = 'open' and op.search_vector @@ q.tsq
    union all
    select 'organization'::text, org.id::text, org.name,
      replace(org.org_type, '_', ' ') || case when org.location <> '' then ' · ' || org.location else '' end,
      '/organizations/' || org.slug,
      ts_rank_cd(org.search_vector, q.tsq)
    from public.organizations org, q
    where org.is_active = true and org.search_vector @@ q.tsq
  )
  select entity_type, entity_id, title, subtitle, href, rank
  from combined
  order by rank desc, title asc
  limit greatest(1, least(coalesce(p_limit, 24), 60));
$$;
revoke all on function public.search_community(text, integer) from public;
grant execute on function public.search_community(text, integer) to anon, authenticated;

/* ============================================================================
   8. Extra Hardening — respond_to_join_request lock, user_blocks & JSON-null guard
   ============================================================================ */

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
  where id = p_request_id
  for update;

  if v_req.id is null then
    raise exception 'Join request not found';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Only pending requests can be updated';
  end if;

  select user_id into v_owner_id from public.projects where id = v_req.project_id;
  if v_owner_id is distinct from v_user_id and not public.is_admin() then
    raise exception 'Only the project owner or admin can respond' using errcode = '42501';
  end if;

  update public.project_join_requests
  set status = p_decision
  where id = p_request_id and status = 'pending';

  if not found then
    raise exception 'Join request has already been handled';
  end if;

  if p_decision = 'accepted' then
    select display_name into v_applicant_name from public.profiles where id = v_req.applicant_id;
    insert into public.project_members (project_id, profile_id, display_name, role, contribution, is_lead)
    values (
      v_req.project_id,
      v_req.applicant_id,
      left(coalesce(nullif(btrim(v_applicant_name), ''), 'Community Member'), 70),
      v_req.desired_role,
      left(coalesce(nullif(v_req.message, ''), 'Joined via collaboration request'), 250),
      false
    )
    on conflict (project_id, profile_id) where profile_id is not null do nothing;
  end if;

  return jsonb_build_object('id', p_request_id, 'status', p_decision);
end;
$$;
revoke all on function public.respond_to_join_request(uuid, text) from public, anon;
grant execute on function public.respond_to_join_request(uuid, text) to authenticated;

-- Enforce user_blocks on new connections & mentorship requests
drop policy if exists "Members send connection requests" on public.connections;
create policy "Members send connection requests"
on public.connections for insert to authenticated
with check (
  (select auth.uid()) = requester_id
  and status = 'pending'
  and not exists (
    select 1 from public.user_blocks ub
    where (ub.blocker_id = connections.addressee_id and ub.blocked_id = (select auth.uid()))
       or (ub.blocker_id = (select auth.uid()) and ub.blocked_id = connections.addressee_id)
  )
);

drop policy if exists "Mentees create pending mentorship requests" on public.mentorship_requests;
create policy "Mentees create pending mentorship requests"
on public.mentorship_requests for insert to authenticated
with check (
  (select auth.uid()) = mentee_id
  and status = 'pending'
  and exists (
    select 1 from public.mentor_profiles mp
    join public.profiles p on p.id = mp.user_id
    where mp.user_id = mentorship_requests.mentor_id
      and mp.is_active = true
      and mp.availability <> 'paused'
      and p.status = 'approved'
      and p.visibility in ('public', 'members')
  )
  and not exists (
    select 1 from public.user_blocks ub
    where (ub.blocker_id = mentorship_requests.mentor_id and ub.blocked_id = (select auth.uid()))
       or (ub.blocker_id = (select auth.uid()) and ub.blocked_id = mentorship_requests.mentor_id)
  )
);
