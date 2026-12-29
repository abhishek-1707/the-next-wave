# Database Schema & Security Reference

**Engine:** PostgreSQL (via Supabase) with Row-Level Security (RLS) enabled on every table.

## 1. Entity Relationship Diagram

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : "1:1 id"
  AUTH_USERS ||--o{ USER_ROLES : "has roles"
  PROFILES ||--o{ PROJECTS : "owns"
  PROFILES ||--o{ ACHIEVEMENTS : "owns"

  PROFILES {
    uuid id PK
    text slug UK
    text display_name
    text headline
    text bio
    text[] skills
    content_status status
    text avatar_url
    text member_role
    text[] interests
    jsonb external_links
    text visibility
    text verification_level
    timestamptz created_at
    timestamptz updated_at
  }

  PROJECTS {
    uuid id PK
    uuid user_id FK
    text title
    text description
    text contribution
    text[] technologies
    text demo_url
    text source_url
    text cover_image_url
    jsonb team_members
    int sort_order
    content_status status
    text project_status
    text[] roles_needed
    text[] topics
    timestamptz created_at
    timestamptz updated_at
  }

  ACHIEVEMENTS {
    uuid id PK
    uuid user_id FK
    text title
    text details
    date occurred_on
    text evidence_url
    int sort_order
    content_status status
    timestamptz created_at
    timestamptz updated_at
  }

  USER_ROLES {
    uuid user_id PK
    text role PK
    timestamptz created_at
  }
```

## 2. Migration Log (`supabase/migrations/`)

Always apply migrations in strict filename order:

| # | File | Summary |
|---|---|---|
| 1 | `20261222000100_initial_portfolios.sql` | Creates `content_status` enum (`draft`, `pending`, `approved`, `rejected`), tables (`user_roles`, `profiles`, `projects`, `achievements`), `is_admin()`, indexes, initial moderation trigger, and RLS policies. |
| 2 | `20261222000200_self_publishing.sql` | Drops the blocking moderation trigger and allows authenticated members to publish their own rows directly with `status = 'approved'`. |
| 3 | `20261222000300_project_team_contributions.sql` | Adds `projects.team_members jsonb` array column (default `'[]'`). |
| 4 | `20261222000400_validate_team_contributions.sql` | Adds `is_valid_project_team_members(jsonb)` constraint: max 20 entries, exact keys `{name, contribution}`, non-empty `name` (≤ 70 chars), `contribution` (≤ 250 chars). |
| 5 | `20261228000100_community_profiles_and_fields.sql` | Adds `profiles` (`avatar_url`, `member_role`, `interests`, `external_links`, `visibility`, `verification_level`), `projects` (`project_status`, `roles_needed`, `topics`), `set_updated_at()` triggers, `protect_profile_verification()` trigger, and visibility-aware RLS policies. |
| 6 | `20261228000200_database_hardening.sql` | Fixes `protect_profile_verification()` for SQL Editor (`session_user`) & `service_role`; adds URL/JSON/array/role checks, `protect_rejected_content()`, `created_at desc` feed indexes, and transactional `publish_my_portfolio(...)` RPC preserving existing slugs. |
| 7 | `20261228000300_storage_buckets.sql` | Configures Storage buckets (`avatars`, `project-media`, `event-banners`, `achievement-evidence`, strictly private `verification-docs`), MIME/size limits (no SVG), and owner/admin RLS policies. |
| 8 | `20261228000400_security_advisor_fixes.sql` | Revokes unused `EXECUTE` privileges on trigger functions (`protect_profile_verification`, `protect_rejected_content`) and `anon` execute on `is_admin()`. |
| 9 | `20261228000500_phase2_hubs_and_fts.sql` | Enables `pg_trgm` in `extensions`; creates `events`, `event_rsvps`, `learning_paths`, `learning_resources`, `user_learning_progress` with RLS, seeds starter events/resources, adds trigger-maintained `tsvector` + GIN indexes, `get_event_rsvp_counts()`, and visibility-safe `search_community()` RPC. |
| 10 | `20261228000600_publish_rpc_avatar_url.sql` | Updates `publish_my_portfolio()` RPC to persist `profiles.avatar_url` atomically. |
| 11 | `20261228000700_phase3a_community.sql` | Creates `communities` (10 seeded topics), `community_members`, `posts`, `comments` (max depth 2 trigger), `reactions`, `bookmarks`, `reports`, `user_blocks`, moderation guards, privacy-safe aggregate RPCs (`get_community_stats`, `get_reaction_counts`), and adds `posts` to `search_community()`. |
| 12 | `20261228000800_phase3b_collaboration.sql` | Creates `project_members`, `project_join_requests`, `project_updates`, `connections` (bidirectional unique pair), and atomic `respond_to_join_request()` RPC (`SECURITY INVOKER`). |
| 13 | `20261228000900_phase3c_trust_admin.sql` | Expands `user_roles` allow-list (`admin`, `moderator`, `event_organizer`, `mentor`, `organization`), adds `is_moderator_or_admin()`, updates `reports` RLS for moderators, creates `audit_logs` (append-only), `notifications` + `notification_preferences` + 4 triggers, `verification_requests` (private `evidence_path`, 1 pending per user), and atomic `review_verification_request()` RPC. |
| 14 | `20261228001000_phase4_ecosystem.sql` | Creates `mentor_profiles`, `mentorship_requests` (+ notification triggers), `organizations`, `organization_members` (+ owner/verification triggers), `opportunities` (3 real public programs seeded), `opportunity_bookmarks`; adds `events.discussion_post_id` + `event_organizer` write policies; extends `notifications.kind` and `search_community()` RPC. |
| 15 | `20261228001100_qa_security_and_rls_fixes.sql` | Hardens `protect_rejected_content()`, adds `protect_comment_moderation()`, `validate_post_accepted_comment()`, `protect_connection_update()`, `protect_join_request_update()`, `protect_mentorship_request_update()`, `is_org_owner()`/`is_org_admin()`, `verification_requests.evidence_path` traversal check, `notifications.href` guard, `respond_to_join_request()` `FOR UPDATE`, `user_blocks` insert checks, explicit `search_community()` status filters, and revokes `EXECUTE` on `set_updated_at()`. |
| 16 | `20261229000100_project_cover_image.sql` | Adds nullable `projects.cover_image_url` (`http(s)://` check constraint) and updates `publish_my_portfolio()` (`SECURITY INVOKER`) to persist `cover_image_url` and harden JSON-`null` handling. |
| 17 | `20261229000200_add_general_community_spaces.sql` | Adds default `General / None` (`sort_order: 0`) plus `Introductions`, `UI/UX & Design`, `Cloud & DevOps`, `Hackathons & Teams`, `Careers & Help`, `Resources & Opportunities`, and `Feedback & Suggestions` (18 total topic spaces). |

## 3. Triggers & Guard Functions

- **`public.is_admin()`** (`security definer`, `search_path = ''`): Returns `true` when `auth.uid()` has `role = 'admin'` in `public.user_roles`.
- **`public.is_valid_project_team_members(jsonb)`**: Enforces team-member JSON structure and length limits at the database boundary.
- **`public.protect_profile_verification()`** (`security definer`): Prevents non-admin client users from setting `verification_level` to anything other than `'registered'` on `INSERT`, or changing it on `UPDATE` — while allowing admins, `service_role`, and direct SQL Editor sessions (`session_user`).
- **`public.protect_rejected_content()`** (`security definer`): Prevents non-admins from overturning a `'rejected'` status back to `'approved'`.
- **`public.is_safe_http_url(text)`**, **`public.is_valid_external_links(jsonb)`**, **`public.is_valid_tag_array(text[], int, int)`**: Immutable boundary validators for URLs (`http://`/`https://` only), allowed `external_links` keys, and array size/length limits.
- **`public.publish_my_portfolio(jsonb, jsonb, jsonb)`** (`security invoker`): Atomic transactional save for profile, projects, and achievements under caller RLS; preserves existing `slug` so shared `/members/:slug` links never break.
- **`public.set_updated_at()`**: Automatically updates `updated_at` on `profiles`, `projects`, and `achievements`.

## 4. Row-Level Security Matrix

| Table | Anonymous (`anon`) | Signed-in member (`authenticated`) | Admin (`is_admin()`) |
|---|---|---|---|
| `profiles` | `SELECT` where `status='approved'` AND `visibility='public'` | `SELECT` own row OR (`status='approved'` AND `visibility in ('public','members')`); `INSERT/UPDATE/DELETE` own row (`status in ('draft','approved')`, cannot alter `verification_level`) | Full access (`FOR ALL`) |
| `projects` | `SELECT` where `status='approved'` on `public` approved profile | `SELECT` own rows OR approved rows on `public`/`members` approved profile; `INSERT/UPDATE/DELETE` own rows (`status in ('draft','approved')`) | Full access (`FOR ALL`) |
| `achievements` | `SELECT` where `status='approved'` on `public` approved profile | `SELECT` own rows OR approved rows on `public`/`members` approved profile; `INSERT/UPDATE/DELETE` own rows (`status in ('draft','approved')`) | Full access (`FOR ALL`) |
| `user_roles` | No access | No write access; `SELECT` restricted to admins | `SELECT` all rows |

> **Design rule:** `status` (whether the member published it) is intentionally **separate** from `verification_level` (whether an authorized reviewer verified identity or organization affiliation) and `visibility` (who can view it).

## 5. Planned Schema Additions (Not Yet Created)

- **Phase 2 (✅ Implemented & applied live):** `events`, `event_rsvps`, `learning_paths`, `learning_resources`, `user_learning_progress`, `tsvector` + GIN + `pg_trgm` search indexes, `get_event_rsvp_counts()`, and `search_community()` RPC.
- **Phase 3A (✅ Implemented & applied live):** `communities`, `community_members`, `posts`, `comments`, `reactions`, `bookmarks`, `reports`, `user_blocks`.
- **Phase 3B (✅ Implemented & applied live):** `project_members`, `project_join_requests`, `project_updates`, `connections`, and `respond_to_join_request()` RPC.
- **Phase 3C (✅ Implemented & applied live):** `verification_requests`, `audit_logs`, `notifications`, `notification_preferences`, expanded `user_roles`, `is_moderator_or_admin()`, `review_verification_request()` RPC, `/app/notifications`, `/app/verification`, and `/admin` console.
- **Phase 4 (✅ Implemented & applied live):** `mentor_profiles`, `mentorship_requests`, `organizations`, `organization_members`, `opportunities`, `opportunity_bookmarks`, `events.discussion_post_id`, `event_organizer` policies, `.ics` calendar export, and extended `search_community()`.
- **Scale / Future (Deferred until triggers hit):** Upstash Redis, `pgvector` semantic search, and Typesense search engine.
- **Verified Live Snapshot (29 December 2026, `tifgdbfnxjviqxradree`):** 31 public tables (0 with RLS disabled), 5 Storage buckets (`verification-docs` `public: false`), 10/10 security & helper functions live (including #15 guards), 16 migration files (15 rows in `schema_migrations` — #15 was applied manually in SQL Editor), 2 Auth users, and 1 admin role already seeded.
