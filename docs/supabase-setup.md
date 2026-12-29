# Supabase setup

The Next Wave uses **Supabase Auth + PostgreSQL + Row-Level Security (RLS)**. For the full ER diagram, table reference, and RLS policy matrix, see [database.md](./database.md).

## 1. Create the project and configure environment variables

1. Create a Supabase project in the Supabase dashboard.
2. In the project's **Connect** panel, copy the Project URL and publishable key.
3. Copy `.env.example` to `.env.local` and set:

   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
   ```

4. Restart the Vite dev server after changing `.env.local`.

Never put a secret or service-role key in a `VITE_` variable or any file under `src/`.

## 2. Apply all database migrations (in order)

Open the SQL Editor in Supabase and run these files in order:

1. `supabase/migrations/20261222000100_initial_portfolios.sql` — Base schema (`user_roles`, `profiles`, `projects`, `achievements`), `is_admin()`, and RLS.
2. `supabase/migrations/20261222000200_self_publishing.sql` — Removes the blocking moderation trigger and enables **self-publishing** (`status = 'approved'`).
3. `supabase/migrations/20261222000300_project_team_contributions.sql` — Adds `projects.team_members` (`jsonb`).
4. `supabase/migrations/20261222000400_validate_team_contributions.sql` — Enforces shape/size validation on `team_members` (max 20 entries, `{ name, contribution }`).
5. `supabase/migrations/20261228000100_community_profiles_and_fields.sql` — Adds profile visibility (`public` / `members` / `private`), `verification_level` (protected by trigger), `member_role`, `interests`, `external_links`, and project `project_status`, `roles_needed`, `topics`, plus `updated_at` triggers.
6. `supabase/migrations/20261228000200_database_hardening.sql` — Hardens `protect_profile_verification()` for SQL Editor / `service_role`, adds URL/JSON/role/array constraints, guards `rejected` status, adds feed indexes, and creates the transactional `publish_my_portfolio(...)` RPC preserving existing profile slugs.
7. `supabase/migrations/20261228000300_storage_buckets.sql` — Creates Storage buckets (`avatars`, `project-media`, `event-banners`, `achievement-evidence`, and strictly private `verification-docs`) with MIME/size caps and owner/admin RLS policies.
8. `supabase/migrations/20261228000400_security_advisor_fixes.sql` — Revokes unused `EXECUTE` grants on trigger functions and `anon` execute on `is_admin()`.
9. `supabase/migrations/20261228000500_phase2_hubs_and_fts.sql` — Enables `pg_trgm`, adds `events`, `event_rsvps`, `learning_paths`, `learning_resources`, `user_learning_progress` with RLS, seeds starter hubs, and adds PostgreSQL full-text search indexes + `search_community()` RPC.
10. `supabase/migrations/20261228000600_publish_rpc_avatar_url.sql` — Adds `profiles.avatar_url` persistence to `publish_my_portfolio()`.
11. `supabase/migrations/20261228000700_phase3a_community.sql` — Creates Phase 3A community tables (`communities` seeded with 10 topics, `community_members`, `posts`, `comments`, `reactions`, `bookmarks`, `reports`, `user_blocks`), moderation/hierarchy guards, aggregate RPCs, and adds `posts` to `search_community()`.
12. `supabase/migrations/20261228000800_phase3b_collaboration.sql` — Creates Phase 3B collaboration tables (`project_members`, `project_join_requests`, `project_updates`, `connections`) and atomic `respond_to_join_request()` RPC.
13. `supabase/migrations/20261228000900_phase3c_trust_admin.sql` — Expands `user_roles` (`admin`, `moderator`, `event_organizer`, `mentor`, `organization`), adds `is_moderator_or_admin()`, `audit_logs`, `notifications`, `notification_preferences` (+ triggers), `verification_requests`, and atomic `review_verification_request()` RPC.
14. `supabase/migrations/20261228001000_phase4_ecosystem.sql` — Creates `mentor_profiles`, `mentorship_requests`, `organizations`, `organization_members`, `opportunities` (3 seeded public programs), and `opportunity_bookmarks`; extends `events`, `notifications.kind`, and `search_community()`.
15. `supabase/migrations/20261228001100_qa_security_and_rls_fixes.sql` — QA audit security, RLS, trigger, and integrity hardening (blocks 2-step rejected bypass, adds comment moderation & accepted-answer guards, pins connection/join/mentorship participants, adds `is_org_owner()`/`is_org_admin()`, blocks `evidence_path` traversal, locks RPC updates, enforces `user_blocks`, and adds explicit `search_community()` status filters).

> All 15 migrations have been run on the hosted `the-next-wave` project (`tifgdbfnxjviqxradree`) — 31 public tables, all with RLS enabled. Reconcile `supabase_migrations.schema_migrations` timestamps before ever running `supabase db push` (see [phase-5-live-configuration-plan.md](./phase-5-live-configuration-plan.md)).

## 3. Add the first administrator

1. Create and confirm an account using Supabase Auth.
2. Copy its UUID from **Authentication → Users**.
3. Run in the SQL Editor:

   ```sql
   insert into public.user_roles (user_id, role)
   values ('PASTE_AUTH_USER_UUID_HERE', 'admin');
   ```

Admin roles and profile `verification_level` upgrades are never self-assignable from the client app.

## 4. Auth redirect URLs

In **Authentication → URL Configuration**, add your local dev URL (e.g. `http://localhost:5173/**`) and deployed domain (e.g. `https://your-site.vercel.app/**`) so email confirmation and password-reset links redirect back cleanly to `/app/home` and `/reset-password`.
