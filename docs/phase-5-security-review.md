# Phase 5 — Pre-Launch Security & Privacy Review

**Date:** 29 December 2026  
**Scope:** Full frontend (`src/`), deployment config (`vercel.json`), and all 15 SQL migration designs (`supabase/migrations/`)  
**Inspection Limit:** Live Supabase dashboard settings, Vercel env vars, and active DB trigger state were **not** directly queried in this session and require manual verification (see [phase-5-live-configuration-plan.md](./phase-5-live-configuration-plan.md)).

---

## 1. Security Posture Summary

| Domain | Assessment | Current Risk |
|---|---|---|
| **Authentication & Session** | Supabase Auth (`VITE_SUPABASE_PUBLISHABLE_KEY` only); password recovery route; sign-out clears UI state. Live Redirect URLs & email rate limits pending verification. | **MEDIUM** |
| **RLS & Role Authorization** | Every table designed with RLS enabled; `is_admin()`, `is_moderator_or_admin()`, `is_event_organizer()`, `is_org_owner()`, `is_org_admin()` use `SECURITY DEFINER` + `set search_path = ''`. | **LOW** *(pending live verification of migration #15)* |
| **Private Verification Docs** | `verification-docs` bucket is `public = false`, max `5 MB`, JPEG/PNG/PDF only (SVG blocked), no owner overwrite, 120s signed URLs, path traversal blocked in SQL (#15) & client (`trustAdminApi.ts`). | **LOW** *(verify live bucket flag & policies)* |
| **Privileged DB Functions** | Trigger functions revoke `EXECUTE` from `public, anon, authenticated`; `session_user` + `auth.role()` used properly (never `current_user`). | **LOW** |
| **XSS & Input Validation** | Zero `dangerouslySetInnerHTML`; `isSafeHttpUrl()` rejects non-http(s) & control/CRLF chars; `.ics` emits normalized URLs; DB checks URLs, tag arrays, and JSON shapes. | **LOW** |
| **SQL / Filter Injection** | Parameterized Supabase SDK queries; strict UUID validation before PostgREST `.or()` calls; `search_community()` is `SECURITY INVOKER`. | **LOW** |
| **Secret Management** | Prior exposed `SUPABASE_SECRET_KEY` was rotated by user; `.env.local` is gitignored; secret scan found zero tokens in tracked files. | **MEDIUM** *(verify Vercel env vars & delete old keys if unused)* |
| **HTTP Security Headers** | `vercel.json` currently has **no** security headers (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`). | **MEDIUM** |
| **Rate Limiting & Abuse** | No server/edge rate limiter on posts, comments, reports, join requests, mentorship requests, or uploads. | **MEDIUM** |

---

## 2. Detailed Findings Register

### HIGH Severity
| ID | Finding | Component | Potential Impact | Remediation | Verification |
|---|---|---|---|---|---|
| SEC-H1 | **Migration #15 live application unverified** | Live Supabase DB (`20261228001100_qa_security_and_rls_fixes.sql`) | If #15 failed partially or wasn't run completely, 2-step `rejected → draft → approved` bypass, missing `comments` moderation guard, participant-ID tampering (`connections`, `project_join_requests`, `mentorship_requests`), and org admin→owner escalation remain open. | Run the read-only verification queries in [phase-5-live-configuration-plan.md](./phase-5-live-configuration-plan.md) §4 confirming all guard triggers & helpers exist. | Confirm all 10 functions appear in `pg_proc`. |
| SEC-H2 | **Live Auth Redirect URLs & `user_roles` unverified** | Supabase Auth / `public.user_roles` | Misconfigured wildcard redirect URLs risk OAuth/recovery token phishing; unverified `user_roles` could leave `/admin` unusable or misassigned. | Configure exact local + production URLs only (no `*.vercel.app/**` wildcard). Audit `select user_id, role from public.user_roles;`. | Test password recovery & confirm non-admin gets `42501` on `user_roles` insert. |

### MEDIUM Severity
| ID | Finding | Component | Potential Impact | Remediation | Verification |
|---|---|---|---|---|---|
| SEC-M1 | **Missing HTTP security headers** | `vercel.json` | Reduced clickjacking (`X-Frame-Options`/`frame-ancestors`), MIME-sniffing (`X-Content-Type-Options`), and referrer-leakage protection. | Add `headers` block in `vercel.json` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and report-only CSP first so Google Fonts + Supabase aren't broken). | Inspect response headers on production URL via browser DevTools / `curl -I`. |
| SEC-M2 | **No API/Edge rate limiting** | Public & authenticated writes (posts, comments, reports, requests) | A compromised or spammer account can flood feeds, notifications, or Storage buckets. | Acceptable for 20–50 invited soft-launch members with manual moderation; add Upstash Redis + `@supabase/server` Edge Function rate limiting before open public promotion. | Load-test / verify throttling once Edge layer is added. |
| SEC-M3 | **Public Storage buckets vs. `private` profile visibility** | `avatars`, `project-media`, `achievement-evidence` (`20261228000300_storage_buckets.sql`) | Anyone holding a previously copied direct image URL can still fetch it even after a member switches profile `visibility = 'private'`. | Document clearly on `/privacy` during Phase 5; migrate sensitive media behind signed URLs only if member demand requires strict media revocation. | Verify `verification-docs` remains strictly `public = false`. |
| SEC-M4 | **Global `12s` fetch timeout on uploads** | `src/lib/supabase.ts:11` | `5 MB` uploads on mobile networks abort prematurely, leaving confusing *"Cannot reach Supabase"* messages. | Use a separate longer timeout (e.g., `60s`) for `/storage/v1/` requests and distinguish `AbortError` timeouts from DNS/network failures. | Test `2–4 MB` upload on throttled Slow 3G in DevTools. |
| SEC-M5 | **Sign-up error reveals existing email** | `src/features/auth/AuthPanel.tsx:85-87` | Minor account-enumeration signal (`"An account with this email already exists"`). | Optional: switch to neutral confirmation copy if anti-enumeration is prioritized (rate-limit message is already separated). | Check response copy on duplicate email sign-up. |
| SEC-M6 | **Unverified Vercel environment variables & old secret revocation** | Vercel Dashboard & Supabase API Keys | Leaving a stale secret or accidentally adding `VITE_` prefix exposes full DB bypass access. | Confirm old `sb_secret_...` is deleted/revoked, Vercel has only `VITE_SUPABASE_URL` & `VITE_SUPABASE_PUBLISHABLE_KEY`, and redeploy. | Search built `dist/assets/*.js` for `sb_secret_` (must return 0 hits). |

### LOW Severity
| ID | Finding | Component | Potential Impact | Remediation | Verification |
|---|---|---|---|---|---|
| SEC-L1 | **Deprecated `auth.role()` in older triggers** | `20261228000200`–`20261228001100` | Works today, but Supabase recommends `(select auth.jwt() ->> 'role')`. | Migrate during next planned DB maintenance window. | Re-run trigger tests. |
| SEC-L2 | **`owner` delete policy on `verification-docs` Storage** | `20261228000300_storage_buckets.sql:126` | Owner can delete a file path referenced by a pending/approved request and re-upload a different file to the same path. | Restrict `DELETE` on `verification-docs` to `is_admin()` (or only allow deleting unreferenced paths). | Attempt delete as non-admin owner. |
| SEC-L3 | **No automated `npm audit` / Dependabot / ESLint** | `.github/workflows/ci.yml` | Dependency advisories could go unnoticed. | Add Dependabot or periodic `npm audit --production` check during Stage G. | Review GitHub Security tab. |
| SEC-L4 | **`get_community_stats()` counts `members`-only posts for `anon`** | `20261228000700_phase3a_community.sql:436` | Aggregate post count may differ slightly from visible anonymous posts. | Acceptable minor metadata difference; filter `visibility = 'public'` if exact parity is desired. | Compare anon vs auth stats. |
| SEC-L5 | **Snyk advisories on `.agents/skills/*`** | Developer-only AI skills (not bundled in `dist/`) | Zero runtime risk to website users; review skill markdown before granting agent elevated permissions. | Keep `.agents/` read-reviewed and never store secrets in skill files. | Audit `git diff` on skill updates. |
| SEC-L6 | **Self-service account/data deletion not implemented** | Member settings / `/privacy` | Deletion requests must currently be handled manually by leads. | Acceptable for 20–50 member soft launch; build Edge Function deletion workflow before wide public growth. | Test manual deletion SOP once. |

---

## 3. Verification Procedures for Highest-Risk Assets

1. **Private Verification Documents (`verification-docs`):**
   - Confirm `select id, public from storage.buckets where id = 'verification-docs';` returns `public = false`.
   - Upload a test PNG as User B via `/app/verification`.
   - Confirm direct unauthenticated `GET` to `/storage/v1/object/public/verification-docs/...` returns `400/404`.
   - Confirm User C cannot call `createSignedUrl()` on User B's path (`403/400`).
   - Confirm User A (`admin`) can open a 120s signed link via `/admin`.
2. **Search Visibility Isolation (`search_community()`):**
   - Create a `private` profile and a `draft` project as User B.
   - Run `search_community()` as Anon and User C — confirm **0** rows returned for either.
3. **Bundle Secret Check (Local):**
   - After `npm.cmd run build`, run:
     `Select-String -Path dist\assets\*.js -Pattern 'sb_secret_|service_role' -SimpleMatch` → must return **0 matches**.
