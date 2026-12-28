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
5. `supabase/migrations/20261228000100_community_profiles_and_fields.sql` — Adds profile visibility (`public` / `members` / `private`), `verification_level` (protected by trigger so only admins can change it), `member_role`, `interests`, `external_links`, and project `project_status`, `roles_needed`, `topics`, plus `updated_at` triggers.

> The frontend automatically falls back to base columns if migration `20261228000100` hasn't been run yet, so existing databases keep working while you upgrade.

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
