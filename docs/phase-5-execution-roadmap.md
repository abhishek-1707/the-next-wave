# Phase 5 — Master Execution Roadmap

**Objective:** Move **The Next Wave** safely from **`READY FOR INTERNAL TESTING`** → **`CLOSED BETA`** → **`SOFT LAUNCH` (20–50 real members)** → **`PUBLIC LAUNCH`**.  
**Rule:** Do **not** begin executing tasks until explicitly approved. No new feature work during Phase 5 except bug fixes discovered in Stage C.

---

## Stage Overview & Estimated Effort

| Stage | Name | Depends On | Estimated Effort | Gate to Advance |
|---|---|---|---|---|
| **STAGE A** | Critical Security & Configuration | Approval | ~1–2 hours | Live Auth URLs, admin seeded, Vercel env vars clean, old secret deleted |
| **STAGE B** | Migration History & Database Verification | Stage A | ~1–2 hours | All 31 tables + RLS + #15 triggers verified; history reconciled |
| **STAGE C** | End-to-End Testing & Bug Fixes | Stage A + B | ~4–6 hours | Zero S1/S2 failures across desktop & `375px` mobile |
| **STAGE D** | Deployment & Production Verification | Stage C | ~1 hour | `main` deployed, SPA refresh `200`, security headers checked |
| **STAGE E** | Public Launch Preparation | Stage D *(legal copy can start earlier)* | ~2–4 hours | `/privacy` & `/terms` finalized, real links wired, 3–5 real core profiles live |
| **STAGE F** | Initial Member Onboarding (Wave 0–1) | Stage E | ~1 week (async) | 10–15 founding members confirmed & active |
| **STAGE G** | Soft Launch & Feedback (Wave 2) | Stage F | ~2–4 weeks | 20–50 members, Sprint #1 completed, P0/P1 feedback fixed |
| **STAGE H** | Growth Monitoring & Iteration | Stage G | Ongoing weekly | Weekly KPI review, Playwright smoke CI, trigger-based scale decisions |

---

## Detailed Task Breakdown

### STAGE A — Critical Security & Configuration

#### `P5-A1` — Confirm Production Domain & Configure Supabase Auth URLs
- **Priority:** P0 (Blocker) · **Effort:** 15 min · **Role:** Release Lead (Manual) · **Dependencies:** None
- **Affected systems:** Supabase Dashboard (`tifgdbfnxjviqxradree`) → Authentication → URL Configuration.
- **Security implications:** Avoid wildcard `https://*.vercel.app/**` (prevents open token redirect).
- **Testing:** Request email confirmation & password recovery on localhost and prod.
- **Acceptance criteria:** Site URL and exact local/prod redirect URLs saved; recovery lands on `/reset-password`.
- **Rollback:** Revert URL entries in Dashboard if redirects misbehave.

#### `P5-A2` — Verify Vercel Env Vars & Old Secret Key Revocation
- **Priority:** P0 (Blocker) · **Effort:** 15 min · **Role:** DevOps / Release Lead (Manual) · **Dependencies:** None
- **Affected systems:** Vercel Dashboard → Env Vars; Supabase Dashboard → API Keys.
- **Security implications:** Prevents exposing `service_role` / secret key in frontend bundles.
- **Testing:** Confirm zero `VITE_` secret vars; verify old secret key is deleted; grep `dist/assets/*.js` for `sb_secret_` (0 matches).
- **Acceptance criteria:** Only `VITE_SUPABASE_URL` & `VITE_SUPABASE_PUBLISHABLE_KEY` exist in Vercel; old secret revoked.
- **Rollback:** Re-add publishable key & trigger Vercel redeploy if site loses connectivity.

#### `P5-A3` — Seed First Administrator Account in `public.user_roles`
- **Priority:** P0 (Blocker) · **Effort:** 10 min · **Role:** Release Lead (Manual) · **Dependencies:** `P5-A1`
- **Affected systems:** Supabase Auth → Users; `public.user_roles`.
- **Security implications:** Never hardcode admin email/UUID in client code; verify non-admin cannot self-insert.
- **Testing:** Sign in as admin → confirm `/admin` loads all 6 tabs; sign in as regular user → confirm denied screen.
- **Acceptance criteria:** Exactly the intended lead UUID has `role = 'admin'`; zero duplicate rows.
- **Rollback:** Delete row from `public.user_roles` via SQL Editor if wrong UUID inserted.

---

### STAGE B — Migration History & Database Verification

#### `P5-B1` — Run Read-Only DB & Storage Integrity Queries
- **Priority:** P0 (Blocker) · **Effort:** 20 min · **Role:** Database Architect · **Dependencies:** `P5-A1`
- **Affected systems:** Supabase SQL Editor (read-only queries from `phase-5-live-configuration-plan.md` §4).
- **Security implications:** Confirms migration #15 guards (`protect_rejected_content`, `protect_comment_moderation`, `is_org_admin`, etc.) and `verification-docs.public = false` are actually live.
- **Testing:** Compare output vs. expected 31 tables, all `rowsecurity = true`, 5 buckets, 10 guard/helper functions.
- **Acceptance criteria:** Zero missing tables, policies, or functions; export saved locally (no secrets).
- **Rollback:** N/A (read-only).

#### `P5-B2` — Reconcile Migration History Drift (Approved Plan Only)
- **Priority:** P1 · **Effort:** 30–60 min · **Role:** Database Architect · **Dependencies:** `P5-B1` + explicit approval
- **Affected systems:** `supabase_migrations.schema_migrations` vs. `supabase/migrations/`.
- **Security implications:** Prevents accidental re-application of old migrations if `supabase db push` is ever used.
- **Testing:** Verify `schema_migrations` aligns cleanly with local 15 migrations (read-only diff).
- **Acceptance criteria:** Documented mapping verified; team agrees on single migration workflow going forward.
- **Rollback:** Save full CSV/JSON export of `schema_migrations` before any approved repair command.

---

### STAGE C — End-to-End Testing & Bug Fixes

#### `P5-C1` — Execute Full Manual E2E Matrix (Desktop + `375px` Mobile)
- **Priority:** P0 (Blocker) · **Effort:** 2–3 hrs · **Role:** QA Lead / Leads · **Dependencies:** `P5-A3`, `P5-B1`
- **Affected systems:** All routes listed in [phase-5-e2e-testing-plan.md](./phase-5-e2e-testing-plan.md).
- **Security implications:** Explicitly executes `PROF-07` (private profile), `SRCH-05` (search isolation), `TRST-03` (private verification doc), `TRST-06` (`/admin` denial).
- **Testing:** Fill *Actual* & *Status* columns for every test ID using Anon, Admin, and Regular Member accounts.
- **Acceptance criteria:** All S1/S2 tests executed; failures logged with exact repro steps.
- **Rollback:** N/A (testing; clean up test accounts/posts afterward).

#### `P5-C2` — Fix Confirmed S1/S2 QA Bugs & Upload Timeout (`12s` → `60s` for Storage)
- **Priority:** P0 (if S1/S2 found) / P1 · **Effort:** 1–3 hrs · **Role:** Full-Stack Engineer · **Dependencies:** `P5-C1`
- **Affected files:** `src/lib/supabase.ts` (storage timeout), plus any failing test component.
- **Security implications:** Re-verify RLS/validation tests after any fix.
- **Testing:** `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`, re-run failed E2E test IDs.
- **Acceptance criteria:** 0 open S1/S2 bugs.
- **Rollback:** Git revert commit if regression appears.

---

### STAGE D — Deployment & Production Verification

#### `P5-D1` — Add Security Headers in `vercel.json` & Metadata in `index.html`
- **Priority:** P1 · **Effort:** 30 min · **Role:** DevOps / Frontend · **Dependencies:** `P5-C2`
- **Affected files:** `vercel.json` (`headers`), `index.html` (favicon + OG tags).
- **Security implications:** Adds `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and starter report-only CSP.
- **Testing:** Verify fonts, Supabase Auth/Storage, and avatars still load cleanly with zero CSP errors.
- **Acceptance criteria:** Security headers verified via `curl -I` / DevTools; rich link previews on WhatsApp/LinkedIn.
- **Rollback:** Revert `vercel.json` headers block and redeploy.

#### `P5-D2` — Verify Production Deploy, CI Green & SPA Hard Refresh
- **Priority:** P0 (Blocker) · **Effort:** 30 min · **Role:** Release Engineer · **Dependencies:** `P5-D1`
- **Affected systems:** GitHub Actions CI, Vercel Production deployment.
- **Testing:** Confirm CI passes; hard-refresh `/members`, `/community`, `/events`, `/opportunities`, `/admin` on production domain (HTTP `200`).
- **Acceptance criteria:** Production commit matches `main` HEAD; zero console/network errors on load.
- **Rollback:** Use Vercel **Instant Rollback** to previous healthy deployment.

---

### STAGE E — Public Launch Preparation

#### `P5-E1` — Finalize `/privacy` & `/terms` Legal Pages
- **Priority:** P0 (Blocker) · **Effort:** 1–2 hrs · **Role:** Community Leads + Legal Review · **Dependencies:** Real contact email & retention policy decisions
- **Affected files:** `src/pages/public/LegalPages.tsx`.
- **Security implications:** Removes stale Phase 1 / "future verification" claims; discloses Supabase, Vercel, Google Fonts, `localStorage`, and public CDN vs private `verification-docs`.
- **Testing:** Render check on desktop & `375px` mobile; verify all links work.
- **Acceptance criteria:** *Draft* banner removed after human review; effective date & real contact email shown.
- **Rollback:** Restore prior version via Git.

#### `P5-E2` — Wire Real Official Community Links
- **Priority:** P1 · **Effort:** 30 min · **Role:** Frontend · **Dependencies:** Leads provide real URLs (Discord, WhatsApp, GitHub org, LinkedIn, email)
- **Affected files:** `src/data/identity.ts`, `Footer.tsx`, `CollaboratePage.tsx`, `LegalPages.tsx`.
- **Security implications:** Use `https://` / `mailto:` only; `rel="noreferrer"` on external tabs.
- **Testing:** Click every link on desktop & mobile.
- **Acceptance criteria:** Zero placeholder/broken links.
- **Rollback:** Remove broken link entry & redeploy.

#### `P5-E3` — Publish 3–5 Real Core Member Profiles & Update Docs
- **Priority:** P1 · **Effort:** 1–2 hrs · **Role:** Utkarsh, Abhishek & Founding Builders · **Dependencies:** `P5-D2`
- **Affected systems:** Live profiles via `/profile/edit`; `docs/accomplishments.md` & `docs/database.md` synced to migration #15.
- **Security implications:** Zero fabricated profiles/credentials; real consent from each member.
- **Testing:** Open `/` as Anon — live pulse card shows real non-zero members & projects.
- **Acceptance criteria:** 3–5 genuine profiles, ≥3 real projects, 1 pinned welcome intro thread in `/community`.
- **Rollback:** Unpublish/edit own profile via `/profile/edit`.

---

### STAGE F — Initial Member Onboarding (Wave 0–1)
- **Tasks (`P5-F1`):** Personally invite 10–15 founding peers/builders using welcome template in [phase-5-community-activation-plan.md](./phase-5-community-activation-plan.md); assist with confirmation emails; reply to every intro post within 24h.
- **Effort:** ~1 week async · **Dependencies:** Stage E complete.
- **Acceptance criteria:** ≥10 confirmed members, ≥6 published profiles, zero unresolved auth/email failures.

### STAGE G — Soft Launch & Feedback (Wave 2)
- **Tasks (`P5-G1`):** Invite 20–30 builders; publish & run **Next Wave Weekend Build Sprint #1** on `/events` + linked team-formation thread on `/community`; collect structured feedback & run P0/P1 triage.
- **Tasks (`P5-G2`):** Add minimal **Playwright** smoke test suite in `.github/workflows/ci.yml` covering public routes, `Ctrl+K` search, auth gating, and `375px` overflow.
- **Effort:** ~2–4 weeks · **Dependencies:** Stage F complete.

### STAGE H — Growth Monitoring & Iteration
- **Tasks (`P5-H1`):** Run Sunday 15-min KPI review SQL queries from [phase-5-analytics-and-growth-plan.md](./phase-5-analytics-and-growth-plan.md); triage reports/verifications daily; only consider **Redis**, **email digests**, **`pgvector`**, or **Typesense** when real usage triggers hit.

---

## First 10 Tasks to Execute (In Exact Order)
1. `P5-A1` — Confirm exact Vercel production URL & set Supabase Auth Site/Redirect URLs.
2. `P5-A2` — Audit Vercel env vars (`VITE_*` only) & confirm old secret key is revoked.
3. `P5-A3` — Seed your first `'admin'` UUID in `public.user_roles`.
4. `P5-B1` — Run read-only SQL checks confirming all 31 tables, RLS, 5 buckets, and migration #15 functions.
5. `P5-B2` — Review `schema_migrations` export and reconcile drift (approved plan only).
6. `P5-C1` — Run the E2E checklist across desktop & `375px` mobile (Anon, Admin, Member).
7. `P5-C2` — Fix any S1/S2 bugs found + separate Storage upload timeout in `src/lib/supabase.ts`.
8. `P5-D1` — Add security headers to `vercel.json` + favicon/OG tags to `index.html`.
9. `P5-E1` & `P5-E2` — Finalize `/privacy` & `/terms` + wire real community/contact links.
10. `P5-E3` — Have 3–5 real core members publish genuine profiles/projects, sync docs, deploy, and start Wave 1 invites!
