# Phase 5 — Analytics, KPIs & Growth Plan

**Approach:** Privacy-conscious, database-first measurement. Measure **meaningful participation** inside PostgreSQL — do **not** add invasive third-party trackers, session-recording scripts, or unnecessary personal data collection during soft launch.

---

## 1. Privacy-Conscious Measurement Strategy

### Recommended Tooling (Low/Zero Cost)
1. **Supabase SQL Queries (Primary — Zero Extra Tracking):** Compute all membership, engagement, collaboration, event, and learning KPIs directly from existing tables (`profiles`, `projects`, `posts`, `comments`, `reactions`, `event_rsvps`, `user_learning_progress`, `project_join_requests`).
2. **Vercel Web Analytics *(Optional, Privacy-Friendly)*:** Cookieless page-view & referrer counts if enabled later on Vercel (no cross-site tracking or PII).
3. **Never add during soft launch:** Heavy ad pixels, session replay tools, or fingerprinting scripts.

---

## 2. Core KPIs & Realistic Soft-Launch Targets (First 30–90 Days)

| Category | Metric | Initial 30-Day Target | 90-Day Target | Source Table |
|---|---|---|---|---|
| **Membership** | Total registered members | 25 | 100+ | `auth.users` |
| **Membership** | Profile completion rate (`profiles` row ÷ `auth.users`) | ≥ 60% | ≥ 70% | `profiles` vs `auth.users` |
| **Membership** | Verified members (`profile_verified` / `org_verified`) | 5 | 25+ | `profiles.verification_level` |
| **Engagement** | Weekly active members (WAM — wrote post, comment, reaction, RSVP, progress, or project update) | 10 | 30+ | Union across activity tables |
| **Engagement** | Posts created (per month) | 15 | 50+ | `posts` |
| **Engagement** | Comments & replies (per month) | 30 | 120+ | `comments` |
| **Engagement** | First-week intro/reply participation | ≥ 50% of new sign-ups | ≥ 60% | `posts` + `comments` |
| **Collaboration** | Published projects | 5 | 15+ | `projects` |
| **Collaboration** | Active recruiting/building projects | 3 | 8+ | `projects.project_status` |
| **Collaboration** | Join requests sent / accepted | 5 / 2 | 20 / 10 | `project_join_requests` |
| **Events** | Community events hosted | 1 | 4 | `events` |
| **Events** | Event RSVPs (`interested` + `going`) | 15 | 60+ | `event_rsvps` |
| **Learning** | Saved / in-progress / completed resources | 20 | 100+ | `user_learning_progress` |
| **Retention** | Week-4 returning active members | ≥ 25% of Wave 1–2 | ≥ 35% | Cohort SQL query |
| **Safety** | Unresolved reports older than 48h | **0** | **0** | `reports` |

> *Treat these targets as honest learning benchmarks, not vanity numbers. Review trends weekly and talk to inactive members to learn why they dropped off.*

---

## 3. Ready-to-Run Read-Only KPI Queries (Supabase SQL Editor)

```sql
-- Snapshot: core counts
select
  (select count(*) from auth.users) as total_users,
  (select count(*) from public.profiles where status = 'approved') as published_profiles,
  (select count(*) from public.profiles where verification_level <> 'registered') as verified_profiles,
  (select count(*) from public.projects where status = 'approved') as published_projects,
  (select count(*) from public.projects where status = 'approved' and project_status in ('recruiting', 'building')) as active_projects,
  (select count(*) from public.posts where status = 'published') as published_posts,
  (select count(*) from public.comments where status = 'published') as published_comments,
  (select count(*) from public.project_join_requests) as join_requests_total,
  (select count(*) from public.project_join_requests where status = 'accepted') as join_requests_accepted,
  (select count(*) from public.event_rsvps) as event_rsvps,
  (select count(*) from public.user_learning_progress) as learning_items_tracked,
  (select count(*) from public.reports where status in ('open', 'reviewing')) as open_reports;

-- Weekly Active Members (last 7 days) — unique users with >=1 meaningful action
with recent_actors as (
  select author_id as user_id from public.posts where created_at >= now() - interval '7 days'
  union select author_id from public.comments where created_at >= now() - interval '7 days'
  union select user_id from public.reactions where created_at >= now() - interval '7 days'
  union select user_id from public.event_rsvps where updated_at >= now() - interval '7 days'
  union select user_id from public.user_learning_progress where updated_at >= now() - interval '7 days'
  union select user_id from public.projects where updated_at >= now() - interval '7 days'
  union select author_id from public.project_updates where created_at >= now() - interval '7 days'
  union select applicant_id from public.project_join_requests where created_at >= now() - interval '7 days'
  union select mentee_id from public.mentorship_requests where created_at >= now() - interval '7 days'
)
select count(distinct user_id) as weekly_active_members from recent_actors;
```

---

## 4. Future Infrastructure Triggers (Do NOT Build Prematurely)

| Technology | Real Trigger to Adopt | Simpler Alternative Today | Cost / Complexity Tradeoff |
|---|---|---|---|
| **Redis / Upstash** | Measurable spam/abuse hitting write tables, slow hot queries (>500ms p95), or background job queues needed | Supabase Auth rate limits, Postgres indexes, manual moderation | Adds external service, cache invalidation bugs, and secret management; free/low tier until traffic grows |
| **Email Notifications / Digests** | ≥15–20% of join/mentorship/reply notifications go unread for >48h and members ask for email alerts | In-app `/app/notifications` + live navbar badge | Requires Supabase Edge Function (`@supabase/server`), SMTP provider (e.g., Resend), unsubscribe controls, and bounce handling |
| **`pgvector` (in Supabase Postgres)** | Content corpus grows large enough that keyword search misses useful semantic matches (~500+ projects/resources/posts as a planning guideline, not a hard rule) | Postgres `tsvector` + GIN + topic/tag filtering | Adds embedding generation API cost, backfill/update jobs, and HNSW index memory; no separate vector DB needed |
| **Typesense** | Postgres FTS + `pg_trgm` measurably fails relevance/latency SLAs or strict typo-tolerant faceted autocomplete is essential (~10k+ records as a planning guideline) | `public.search_community()` RPC (`SECURITY INVOKER`) | High operational complexity (sync outbox, reindexing, strict visibility mirroring, hosting cost) |

---

## 5. Weekly Review Cadence (15 Minutes Every Sunday)
1. Run the two read-only SQL queries above and record totals in a simple spreadsheet or Notion page.
2. Check **0** unresolved reports older than 48h.
3. Pick **1** bottleneck to address this week (e.g., *sign-up → profile completion drop-off*, *empty topic space*, *slow reply time*).
4. Celebrate **1** real member or project publicly in `/community`.
