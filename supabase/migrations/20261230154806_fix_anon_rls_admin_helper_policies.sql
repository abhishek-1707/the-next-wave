-- Phase 6.1: Fix HTTP 401 ("permission denied for function is_admin") for anon reads
-- on /opportunities, /organizations, organization_members, and anon search_community().
--
-- Root cause:
--   Privileged SECURITY DEFINER helpers (is_admin(), is_org_admin(uuid), is_org_owner(uuid),
--   is_moderator_or_admin(), is_event_organizer()) are correctly revoked from PUBLIC and anon
--   and granted only to authenticated. However, three SELECT policies were declared
--   `to anon, authenticated` while calling public.is_admin() (and public.is_org_admin() on
--   opportunities). PostgreSQL checks EXECUTE privilege on functions referenced in active
--   RLS policies for the calling role, causing every signed-out SELECT on those tables to
--   fail with 42501 ("permission denied for function is_admin").
--
-- Fix:
--   Split each combined SELECT policy into an explicit `to anon` policy (pure public
--   predicate with zero privileged helper calls) and an explicit `to authenticated` policy
--   preserving the exact existing predicates verbatim.
--
-- Security invariants preserved:
--   - NO EXECUTE grants added for anon or PUBLIC on any privileged helper function.
--   - RLS remains enabled on all tables; no table grants or write policies are modified.
--   - anon can read only active organizations, memberships of active organizations, and
--     open opportunities.
--   - authenticated member, creator, org owner, org admin, and global admin access is unchanged.

/* ============================================================================
   1. public.organizations
   ============================================================================ */

drop policy if exists "Active organizations are public" on public.organizations;
drop policy if exists "Active organizations are visible to members" on public.organizations;

create policy "Active organizations are public"
on public.organizations for select to anon
using (is_active = true);

create policy "Active organizations are visible to members"
on public.organizations for select to authenticated
using (
  is_active = true
  or created_by = (select auth.uid())
  or (select public.is_admin())
);

/* ============================================================================
   2. public.organization_members
   ============================================================================ */

drop policy if exists "Memberships of active orgs are public" on public.organization_members;
drop policy if exists "Memberships of active orgs are visible to members" on public.organization_members;

create policy "Memberships of active orgs are public"
on public.organization_members for select to anon
using (
  exists (
    select 1 from public.organizations o
    where o.id = organization_members.organization_id
      and o.is_active = true
  )
);

create policy "Memberships of active orgs are visible to members"
on public.organization_members for select to authenticated
using (
  user_id = (select auth.uid())
  or (select public.is_admin())
  or exists (
    select 1 from public.organizations o
    where o.id = organization_members.organization_id
      and (o.is_active = true or o.created_by = (select auth.uid()))
  )
);

/* ============================================================================
   3. public.opportunities
   ============================================================================ */

drop policy if exists "Open opportunities are public" on public.opportunities;
drop policy if exists "Open opportunities are visible to members" on public.opportunities;

create policy "Open opportunities are public"
on public.opportunities for select to anon
using (status = 'open');

create policy "Open opportunities are visible to members"
on public.opportunities for select to authenticated
using (
  status = 'open'
  or (select public.is_admin())
  or created_by = (select auth.uid())
  or (organization_id is not null and public.is_org_admin(organization_id))
);
