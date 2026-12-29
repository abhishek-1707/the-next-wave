# Product Roadmap

## Phase 1 — Community Brand, Identity & Browseable Showcase ✅ Implemented

- Dark wave theme matched to `next-wave-logo.png` + split CSS tokens (`tokens.css`, `global.css`).
- Clean `react-router-dom` routing + `vercel.json` SPA rewrite + legacy `#/...` redirects.
- Community-first homepage powered by real PDF copy and live Supabase snapshots.
- Browseable `/members`, `/members/:slug`, `/projects`, `/projects/:id`, and `/achievements`.
- Curated starter `/events` (no longer redirects to ChatGPT) and `/learn` (Striver’s A2Z DSA sheet + curated free guides).
- `/about`, `/collaborate`, `/guidelines`, draft `/privacy` & `/terms`, and full community footer.
- Auth password reset/recovery flow (`/reset-password`).
- Upgraded `PortfolioBuilder` exposing unused DB columns (`technologies`, `contribution`, `demo_url`, `source_url`, `occurred_on`, `evidence_url`) plus Phase 1 fields (`visibility`, `member_role`, `interests`, `external_links`, `project_status`, `roles_needed`, `topics`).
- Authenticated `/app/home` combining live community activity with `ProgressWidget`.
- Additive SQL migration `20261228000100_community_profiles_and_fields.sql` with verification-escalation guard trigger.

### Remaining Manual Step for Phase 1
- Apply all 5 migrations in Supabase, configure `.env.local` + auth redirect URLs, and review draft `/privacy` & `/terms` copy before public launch.
- Verify authenticated user journeys, mobile layouts, and RLS behavior against a live Supabase instance.

---

## Phase 2 — Shared Community Hubs (Database-Backed) ✅ Implemented

- **`events` & `event_rsvps`:** Live events table with aggregate RSVP counts (`get_event_rsvp_counts()` keeps attendee IDs private) and signed-in `Interested` / `Going` toggles on `/events`.
- **`learning_paths`, `learning_resources`, `user_learning_progress`:** Live resources table seeded with Striver’s A2Z DSA Sheet + free guides, with signed-in `Saved` / `In progress` / `Done` tracking on `/learn`.
- **PostgreSQL Full-Text Search:** `pg_trgm` (`extensions` schema), trigger-maintained `tsvector` + GIN indexes, and visibility-safe `search_community()` RPC.
- **Remaining:** Wire global search bar UI to `search_community()`, build Storage image upload UI, and add verified Discord/WhatsApp/GitHub/LinkedIn/email links.

---

## Phase 3 — Interaction, Collaboration, Verification & Safety

- **Phase 3A — Topic communities & discussions (✅ Implemented):** `communities` (10 seeded topics), `community_members`, `posts`, `comments` (max depth 2), `reactions`, `bookmarks`, `reports`, `user_blocks`, `/community`, `/community/:slug`, and `/community/posts/:id`.
- **Phase 3B — Project collaboration & connections (✅ Implemented):** `project_members`, `project_join_requests`, `project_updates`, `connections`, atomic `respond_to_join_request()` RPC, upgraded `/projects/:id` and `/members/:slug`.
- **Phase 3C — Verification, notifications, audit logs & `/admin` (✅ Implemented):** `verification_requests` with private `verification-docs` bucket (120s signed links only), expanded `user_roles` (`admin`, `moderator`, `event_organizer`, `mentor`, `organization`), `audit_logs`, `notifications` + `notification_preferences` (+ 4 triggers), `review_verification_request()` RPC, `/app/notifications`, `/app/verification`, and `/admin` console.

## Phase 4 — Growth & Ecosystem ✅ Implemented

- **Mentorship (`/mentorship`):** `mentor_profiles`, `mentorship_requests`, privacy-safe opt-in directory, structured request/accept/decline/withdraw/complete workflow, and in-app notifications.
- **Organizations (`/organizations`, `/organizations/:slug`):** `organizations`, `organization_members`, owner auto-assignment, admin verification guard, and linked open opportunities.
- **Curated opportunities (`/opportunities`):** `opportunities` (3 real public programs seeded: GSoC, LFX Mentorship, MLH Fellowship), `opportunity_bookmarks`, transparent `source_url` links, and admin/verified-org authoring.
- **Event & discovery enhancements:** Client-side RFC 5545 `.ics` calendar export, optional `discussion_post_id` team-formation link on `/events`, `event_organizer` role policies, and `search_community()` extended with `opportunity` & `organization` results.

---

## What Not to Build Too Early

Avoid spending early engineering time on:
- Complex AI chatbots or recommendation engines
- Internal video calling or full real-time chat
- Full LMS / hosted video course library
- Payments or subscriptions
- Native mobile apps
- Custom code editors or microservices

## Key Success Metrics (Illustrative 90-Day Targets)

Focus on **meaningful participation** over raw sign-ups:
- Registered & verified members (target: 100 verified)
- Weekly active members (target: 30 WAM)
- Active projects & collaboration request acceptance (target: 15 active projects)
- Community events hosted & attended (target: 4 events)
- Percentage of new members making a first meaningful contribution
