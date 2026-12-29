   # Phase 5 — Live Configuration Plan

**Status:** Planning & manual checklist only (no live changes performed)  
**Target Supabase Project Ref:** `tifgdbfnxjviqxradree`  
**GitHub Repository:** `https://github.com/abhishek-1707/the-next-wave` (production branch: `main`)

> **Important:** Live Supabase, GitHub Actions, and Vercel dashboards were **not** inspectable from this session. Complete each item manually and record confirmation evidence (timestamp + initials, never secrets).

---

## 1. Supabase Authentication Configuration

Open: `https://supabase.com/dashboard/project/tifgdbfnxjviqxradree/auth/url-configuration`

### A. Production Domain Discovery
- **Repository check:** Neither `vercel.json`, `index.html`, `README.md`, nor `src/` specifies a production URL.
- **Conversation note:** `https://next-wave-lac.vercel.app` was mentioned in an earlier message — **confirm your actual active production domain in Vercel Dashboard before pasting it into Supabase.**

### B. Required URL Settings
| Setting | Exact Value to Configure | Purpose |
|---|---|---|
| **Site URL** | `https://<VERIFIED_PRODUCTION_DOMAIN>` | Default link target in auth emails |
| **Redirect URL (Local)** | `http://localhost:5173/**` | Local Vite dev sign-up confirmation & password reset |
| **Redirect URL (Prod)** | `https://<VERIFIED_PRODUCTION_DOMAIN>/**` | Production `/app/home` and `/reset-password` redirects |
| **Redirect URL (Preview, optional)** | Avoid wildcard `https://*.vercel.app/**` (security risk — allows other Vercel apps!). Use explicit preview URLs only when testing a PR. | Safe PR preview testing |

### C. Auth Providers & Email Settings
Open: **Authentication → Providers** and **Authentication → Email**
- [ ] Confirm **Email** provider is enabled and **Confirm email** is enabled for public launch.
- [ ] Verify email confirmation link redirects to `<origin>/app/home` (`src/features/auth/AuthPanel.tsx:45`).
- [ ] Verify password recovery link redirects to `<origin>/reset-password` (`src/features/auth/AuthPanel.tsx:56`).
- [ ] Verify **Sign-up / Email rate limits** are enabled (default Supabase Auth limits are acceptable for 20–50 soft-launch members; plan custom SMTP later if default hourly email cap becomes a bottleneck).
- [ ] *(Recommended before large launch)* Configure a custom SMTP provider so confirmation emails don't land in spam or hit Supabase's built-in sending cap.

---

## 2. First Administrator Setup Procedure

> **Never** invent a UUID, hardcode admin emails in frontend code, or expose `service_role` / secret keys.

1. **Create your real account** via `/signup` on the app and confirm the email address.
2. **Locate your exact Auth UUID** in **Supabase Dashboard → Authentication → Users** (copy the `UID` column for your verified email).
3. **Inspect existing roles first** (read-only check in SQL Editor):
   ```sql
   select user_id, role, created_at
   from public.user_roles
   order by created_at asc;
   ```
4. **Insert the first `admin` role safely** (prevents duplicate records via composite PK + `on conflict do nothing`):
   ```sql
   -- Replace ONLY the placeholder with your real Auth UUID from Authentication -> Users
   insert into public.user_roles (user_id, role)
   values ('00000000-0000-0000-0000-000000000000', 'admin')
   on conflict (user_id, role) do nothing;
   ```
5. **Verify admin access:**
   - Run `select public.is_admin();` as your account or reload the app signed in.
   - Confirm **`Admin console`** appears in the `Navbar` account dropdown and `/admin` loads all 6 tabs (*Verification Queue*, *Reports*, *Events & Resources*, *Opportunities*, *Organizations*, *Audit Log*).
6. **Confirm ordinary users cannot self-escalate:**
   - Sign in as a second non-admin test account and verify:
     - `/admin` shows `"Admin or moderator access required"`.
     - Direct client insert into `public.user_roles` returns RLS permission denied (`42501`).
     - Updating `profiles.verification_level` returns trigger exception (`Only an administrator can change verification levels`).

---

## 3. Vercel Deployment Configuration

Open: **Vercel Dashboard → Project Settings**

| Setting | Expected Value | Verification Check |
|---|---|---|
| **Git Repository** | `abhishek-1707/the-next-wave` | Confirm connected repo matches |
| **Production Branch** | `main` | Auto-deploys on push to `main` |
| **Latest Commit** | `40d0890` | Compare commit hash in **Deployments** tab |
| **Framework Preset** | `Vite` | Matches `package.json` |
| **Build Command** | `npm run build` (`tsc -b && vite build`) | Runs on Linux CI cleanly |
| **Output Directory** | `dist` | Matches Vite default |
| **SPA Routing** | `vercel.json` rewrite `/(.*) → /index.html` | Hard-refresh `/members`, `/community`, `/admin` → HTTP `200`, not `404` |
| **Preview Deployments** | Enabled for PRs/branches | Ensure preview uses safe publishable key (or separate staging project later) |

### Environment Variables Audit (Vercel + Local)
Only these **2** variables should ever have the `VITE_` prefix:
- `VITE_SUPABASE_URL` (`https://tifgdbfnxjviqxradree.supabase.co`)
- `VITE_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`)

**Checklist:**
- [ ] Confirm **NO** `VITE_SUPABASE_SECRET_KEY`, `VITE_SERVICE_ROLE_KEY`, or `VITE_DATABASE_PASSWORD` exists in Vercel or `.env.local`.
- [ ] Confirm the rotated secret key (if stored anywhere server-side) is updated or removed in Vercel.
- [ ] Confirm local `.env.local` stays untracked (`git status` clean, ignored by `.gitignore`).
- [ ] Do **not** print secret values into screenshots, tickets, or chat.

---

## 4. Migration History Reconciliation Plan (Read-Only First!)

### Background
Local `supabase/migrations/` contains **15 ordered files**:

| # | Local Filename | Version Prefix |
|---|---|---|
| 1 | `20261222000100_initial_portfolios.sql` | `20261222000100` |
| 2 | `20261222000200_self_publishing.sql` | `20261222000200` |
| 3 | `20261222000300_project_team_contributions.sql` | `20261222000300` |
| 4 | `20261222000400_validate_team_contributions.sql` | `20261222000400` |
| 5 | `20261228000100_community_profiles_and_fields.sql` | `20261228000100` |
| 6 | `20261228000200_database_hardening.sql` | `20261228000200` |
| 7 | `20261228000300_storage_buckets.sql` | `20261228000300` |
| 8 | `20261228000400_security_advisor_fixes.sql` | `20261228000400` |
| 9 | `20261228000500_phase2_hubs_and_fts.sql` | `20261228000500` |
| 10 | `20261228000600_publish_rpc_avatar_url.sql` | `20261228000600` |
| 11 | `20261228000700_phase3a_community.sql` | `20261228000700` |
| 12 | `20261228000800_phase3b_collaboration.sql` | `20261228000800` |
| 13 | `20261228000900_phase3c_trust_admin.sql` | `20261228000900` |
| 14 | `20261228001000_phase4_ecosystem.sql` | `20261228001000` |
| 15 | `20261228001100_qa_security_and_rls_fixes.sql` | `20261228001100` |

### Known Discrepancies to Inspect
- Migrations #1–#13 were applied via `supabase_mcp` `apply_migration`, which recorded real UTC timestamps (`20261228083832`–...) instead of local prefixes (`20261222000100`–`20261228000900`).
- Migration #14 (`20261228001000`) was applied via `execute_sql` batches and manually inserted into `supabase_migrations.schema_migrations`.
- Migration #15 (`20261228001100`) was executed manually in the Supabase SQL Editor and is **probably NOT recorded** in `supabase_migrations.schema_migrations`.

### Read-Only Diagnostic Queries (Run in SQL Editor — Do NOT Modify Anything Yet!)
```sql
-- 1. Inspect recorded migration history
select version, name
from supabase_migrations.schema_migrations
order by version asc;

-- 2. Confirm all 31 expected public tables exist and have RLS enabled
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename asc;

-- 3. Confirm key migration #15 objects exist
select proname
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in (
    'protect_rejected_content',
    'protect_comment_moderation',
    'protect_connection_update',
    'protect_join_request_update',
    'protect_mentorship_request_update',
    'validate_post_accepted_comment',
    'is_org_owner',
    'is_org_admin',
    'respond_to_join_request',
    'review_verification_request'
  )
order by proname;

-- 4. Confirm Storage buckets & privacy
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
order by id;
```

### Strict Do-Not-Run Rules Until Reviewed & Approved
- **DO NOT** run `supabase db push` (timestamp drift could cause the CLI to re-apply migrations #1–#15!).
- **DO NOT** delete or rewrite `supabase_migrations.schema_migrations` rows before saving a query export and getting explicit review.
- **DO NOT** run `supabase db reset` on the hosted project.

### Approved Reconciliation Path (After Exporting Results Above)
1. Compare exported `schema_migrations` rows against the 15 local files.
2. Confirm schema matches via read-only queries #2–#4 above (0 missing tables, 0 missing triggers/functions, `rowsecurity = true` on all 31 tables, `verification-docs.public = false`).
3. **Recommended option:** Use `npx.cmd supabase migration repair --status applied <version>` (or align local filenames carefully to match remote history on a dedicated branch) **only after** reviewing the exact diff.
4. Keep `supabase/migrations/` as the single source of truth going forward (one migration method only — never mix manual SQL Editor edits without recording them).

---

## 5. Supabase MCP Activation (Optional Tooling)
Your `~/.gemini/antigravity/mcp_config.json` is configured with `read_only=true`. Restart Antigravity to load it and complete OAuth — useful for future read-only schema/advisor/log inspections without granting write access to production.
