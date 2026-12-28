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

## Phase 2 — Shared Community Hubs (Database-Backed)

- **`events` & `event_rsvps`:** Admin/organizer-published hackathons, workshops & meetups with deadlines, eligibility, format, and `interested` / `going` counts.
- **`learning_paths`, `learning_resources`, `user_learning_progress`:** Move curated resources from `src/data/communityContent.ts` into Supabase with member progress checkboxes (`saved`, `in_progress`, `done`).
- **Server-side search & pagination:** Move directory/project search from client-side filtering to PostgreSQL full-text search as member count grows.
- **Public link updates:** Add verified community Discord/WhatsApp/GitHub/LinkedIn/email links to footer and `/collaborate`.

---

## Phase 3 — Interaction, Collaboration, Verification & Safety

- **Topic communities & discussions:** `communities`, `community_members`, `posts`, `comments`, `reactions`, bookmarks.
- **Project collaboration workflow:** `project_join_requests` + linking `team_members` entries to real member profile IDs so shared credit appears across every teammate’s profile automatically.
- **Verification & roles workflow:** `verification_requests` with private Supabase Storage bucket (never expose documents publicly), plus expanded `user_roles` (`moderator`, `event_organizer`, `mentor`, `organization`).
- **Safety & minimal `/admin` console:** Content reporting, blocking, appeals, `audit_logs`, and admin views for events, resources, verification review, and reports.
- **In-app notifications:** Respecting `notification_preferences`.
- **Mentorship & opportunities:** Curated external internships/research/open-source listings with transparent source/deadline/eligibility metadata.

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
