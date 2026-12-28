-- Phase 3C: Trust, Verification, Notifications, Audit Logs & Expanded Roles
-- Tables: verification_requests, notifications, notification_preferences, audit_logs.
-- RPCs:   is_moderator_or_admin(), review_verification_request().

/* ============================================================================
   1. Expand user_roles allow-list & moderator helper
   ============================================================================ */

alter table public.user_roles
  drop constraint if exists user_roles_role_check;
alter table public.user_roles
  add constraint user_roles_role_check
  check (role in ('admin', 'moderator', 'event_organizer', 'mentor', 'organization'));

create or replace function public.is_moderator_or_admin()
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
      and role in ('admin', 'moderator')
  );
$$;

revoke all on function public.is_moderator_or_admin() from public, anon;
grant execute on function public.is_moderator_or_admin() to authenticated;

drop policy if exists "Members read their own roles" on public.user_roles;
create policy "Members read their own roles"
on public.user_roles for select to authenticated
using ((select auth.uid()) = user_id or (select public.is_admin()));

-- Allow moderators to review/update reports alongside admins.
drop policy if exists "Members read their own reports or admin reads all" on public.reports;
create policy "Members read their own reports or admin reads all"
on public.reports for select to authenticated
using ((select auth.uid()) = reporter_id or (select public.is_moderator_or_admin()));

drop policy if exists "Admins update or delete reports" on public.reports;
create policy "Admins update or delete reports"
on public.reports for update to authenticated
using ((select public.is_moderator_or_admin()))
with check ((select public.is_moderator_or_admin()));

/* ============================================================================
   2. Append-Only Audit Logs
   ============================================================================ */

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) between 1 and 80),
  target_type text not null check (char_length(target_type) between 1 and 50),
  target_id text not null check (char_length(target_id) between 1 and 120),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

alter table public.audit_logs enable row level security;

revoke all on public.audit_logs from anon, authenticated;
grant select, insert on public.audit_logs to authenticated;

drop policy if exists "Admins read audit logs" on public.audit_logs;
create policy "Admins read audit logs"
on public.audit_logs for select to authenticated
using ((select public.is_admin()));

drop policy if exists "Moderators and admins append audit logs" on public.audit_logs;
create policy "Moderators and admins append audit logs"
on public.audit_logs for insert to authenticated
with check (
  actor_id = (select auth.uid())
  and (select public.is_moderator_or_admin())
);

/* ============================================================================
   3. Notifications & Preferences (strictly private per user)
   ============================================================================ */

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('join_request', 'join_decision', 'connection', 'comment_reply', 'verification', 'system')),
  title text not null check (char_length(title) between 1 and 140),
  body text not null default '' check (char_length(body) <= 400),
  href text not null default '/app/home' check (href like '/%'),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, is_read, created_at desc);

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  join_requests boolean not null default true,
  connections boolean not null default true,
  replies boolean not null default true,
  verification boolean not null default true,
  events boolean not null default true,
  updated_at timestamptz not null default now()
);

drop trigger if exists notification_preferences_set_updated_at on public.notification_preferences;
create trigger notification_preferences_set_updated_at
before update on public.notification_preferences
for each row execute function public.set_updated_at();

alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;

revoke all on public.notifications, public.notification_preferences from anon, authenticated;
grant select, update, delete on public.notifications to authenticated;
grant select, insert, update on public.notification_preferences to authenticated;

drop policy if exists "Members manage their own notifications" on public.notifications;
create policy "Members manage their own notifications"
on public.notifications for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Members manage their own notification preferences" on public.notification_preferences;
create policy "Members manage their own notification preferences"
on public.notification_preferences for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

-- Automatic notification triggers (SECURITY DEFINER, never callable via RPC)
create or replace function public.notify_on_connection_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender_name text;
  v_sender_slug text;
begin
  select display_name, slug into v_sender_name, v_sender_slug from public.profiles where id = new.requester_id;
  insert into public.notifications (user_id, kind, title, body, href)
  values (
    new.addressee_id,
    'connection',
    coalesce(nullif(v_sender_name, ''), 'A member') || ' sent a connection request',
    'Open their profile to accept or decline.',
    case when v_sender_slug is not null then '/members/' || v_sender_slug else '/members' end
  );
  return new;
end;
$$;

create or replace function public.notify_on_join_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner_id uuid;
  v_title text;
begin
  select user_id, title into v_owner_id, v_title from public.projects where id = new.project_id;
  if v_owner_id is not null and v_owner_id <> new.applicant_id then
    insert into public.notifications (user_id, kind, title, body, href)
    values (
      v_owner_id,
      'join_request',
      'New collaboration request',
      'Someone asked to join "' || coalesce(v_title, 'your project') || '" as ' || new.desired_role || '.',
      '/projects/' || new.project_id::text
    );
  end if;
  return new;
end;
$$;

create or replace function public.notify_on_join_decision()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  if old.status = 'pending' and new.status in ('accepted', 'declined') then
    select title into v_title from public.projects where id = new.project_id;
    insert into public.notifications (user_id, kind, title, body, href)
    values (
      new.applicant_id,
      'join_decision',
      case when new.status = 'accepted' then 'Request accepted!' else 'Collaboration request updated' end,
      'Your request to join "' || coalesce(v_title, 'a project') || '" was ' || new.status || '.',
      '/projects/' || new.project_id::text
    );
  end if;
  return new;
end;
$$;

create or replace function public.notify_on_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_post_author uuid;
  v_post_title text;
  v_parent_author uuid;
begin
  select author_id, title into v_post_author, v_post_title from public.posts where id = new.post_id;
  if v_post_author is not null and v_post_author <> new.author_id then
    insert into public.notifications (user_id, kind, title, body, href)
    values (
      v_post_author,
      'comment_reply',
      'New reply on your post',
      'Someone commented on "' || left(coalesce(v_post_title, 'your discussion'), 90) || '".',
      '/community/posts/' || new.post_id::text
    );
  end if;

  if new.parent_id is not null then
    select author_id into v_parent_author from public.comments where id = new.parent_id;
    if v_parent_author is not null and v_parent_author <> new.author_id and v_parent_author is distinct from v_post_author then
      insert into public.notifications (user_id, kind, title, body, href)
      values (
        v_parent_author,
        'comment_reply',
        'Someone replied to your comment',
        'Open the thread to read the response.',
        '/community/posts/' || new.post_id::text
      );
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.notify_on_connection_request() from public, anon, authenticated;
revoke all on function public.notify_on_join_request() from public, anon, authenticated;
revoke all on function public.notify_on_join_decision() from public, anon, authenticated;
revoke all on function public.notify_on_comment() from public, anon, authenticated;

drop trigger if exists connections_notify_trg on public.connections;
create trigger connections_notify_trg
after insert on public.connections
for each row execute function public.notify_on_connection_request();

drop trigger if exists join_requests_notify_trg on public.project_join_requests;
create trigger join_requests_notify_trg
after insert on public.project_join_requests
for each row execute function public.notify_on_join_request();

drop trigger if exists join_requests_decision_notify_trg on public.project_join_requests;
create trigger join_requests_decision_notify_trg
after update of status on public.project_join_requests
for each row execute function public.notify_on_join_decision();

drop trigger if exists comments_notify_trg on public.comments;
create trigger comments_notify_trg
after insert on public.comments
for each row execute function public.notify_on_comment();

/* ============================================================================
   4. Verification Requests (private evidence in verification-docs bucket)
   ============================================================================ */

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  requested_level text not null check (requested_level in ('profile_verified', 'org_verified')),
  evidence_type text not null
    check (evidence_type in ('college_id', 'github_portfolio', 'work_email', 'organization_doc', 'community_vouch', 'other')),
  evidence_path text not null check (char_length(evidence_path) between 3 and 300),
  notes text not null default '' check (char_length(notes) <= 600),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewer_note text not null default '' check (char_length(reviewer_note) <= 400),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists verification_requests_one_pending_idx
  on public.verification_requests (user_id)
  where status = 'pending';
create index if not exists verification_requests_status_idx
  on public.verification_requests (status, created_at desc);

drop trigger if exists verification_requests_set_updated_at on public.verification_requests;
create trigger verification_requests_set_updated_at
before update on public.verification_requests
for each row execute function public.set_updated_at();

alter table public.verification_requests enable row level security;

revoke all on public.verification_requests from anon, authenticated;
grant select, insert, update on public.verification_requests to authenticated;

drop policy if exists "Owner or admin reads verification requests" on public.verification_requests;
create policy "Owner or admin reads verification requests"
on public.verification_requests for select to authenticated
using ((select auth.uid()) = user_id or (select public.is_admin()));

drop policy if exists "Members submit own verification request" on public.verification_requests;
create policy "Members submit own verification request"
on public.verification_requests for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and status = 'pending'
  and evidence_path like ((select auth.uid())::text || '/%')
);

drop policy if exists "Admins review verification requests" on public.verification_requests;
create policy "Admins review verification requests"
on public.verification_requests for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

-- Atomic admin review RPC: updates request, upgrades profile badge, logs audit entry, notifies user.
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

  select * into v_req from public.verification_requests where id = p_request_id;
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
  where id = p_request_id;

  if p_decision = 'approved' then
    update public.profiles
    set verification_level = v_req.requested_level
    where id = v_req.user_id;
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
