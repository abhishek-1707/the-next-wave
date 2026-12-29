# Phase 5 — End-to-End Testing Plan (Desktop & Mobile `375px`)

**Status:** Test plan ready — **no live browser tests executed in this turn** (all rows marked `NOT EXECUTED` until actually run).  
**Viewports to test:** Desktop (`1440×900`) and Mobile (`375×812`).  
**Accounts needed for full run:**
- **Anon visitor** (signed out / incognito window)
- **User A (Admin)** — seeded in `public.user_roles` with `role = 'admin'`
- **User B (Regular member)** — no privileged role
- **User C (Optional Moderator / Second Member)** — for block/report/connection/join-request flows

**Severity legend:** `S1` Blocker (auth/data loss/security) · `S2` High (broken core flow) · `S3` Medium (UX/layout glitch) · `S4` Low (cosmetic)

---

## 1. Authentication & Session (`AUTH`)

| ID | Feature | Preconditions | Steps | Expected Result | Actual | Status | Sev |
|---|---|---|---|---|---|---|---|
| AUTH-01 | Sign up & email confirm | Anon, fresh email | Submit `/signup` → click email confirmation link | Redirects to `/app/home`, session active | — | NOT EXECUTED | S1 |
| AUTH-02 | Sign in & persistence | Confirmed user | Sign in at `/signin` → refresh page → hard-navigate to `/projects` | Session persists, member navbar shown | User reported login works | PARTIAL | S1 |
| AUTH-03 | Invalid password / unconfirmed | Anon | Submit wrong password; submit unconfirmed email | Clear error alert; resend button shown for unconfirmed | — | NOT EXECUTED | S2 |
| AUTH-04 | Password recovery | Confirmed user | `/signin` → *Forgot password?* → email link → `/reset-password` → new password | Updates password, redirects to `/app/home`, old password rejected | — | NOT EXECUTED | S1 |
| AUTH-05 | Sign out state cleanup | Signed in on `/admin`, `/community`, `/mentorship`, `/opportunities`, `/profile/edit` | Click *Sign out* in navbar | Clears private state, redirects `/`, user-only filters/tabs reset cleanly | — | NOT EXECUTED | S1 |
| AUTH-06 | Route switch `/signin` ↔ `/signup` | Anon | Toggle between Sign in and Join links | Form heading/mode updates immediately (no stale mode) | — | NOT EXECUTED | S3 |

---

## 2. Profiles & Portfolio Builder (`PROF`)

| ID | Feature | Preconditions | Steps | Expected Result | Actual | Status | Sev |
|---|---|---|---|---|---|---|---|
| PROF-01 | Create & publish profile | User B signed in | Fill `/profile/edit` → Publish | Saves atomically via `publish_my_portfolio()`; displays `/members/:slug` link | — | NOT EXECUTED | S1 |
| PROF-02 | Slug stability on rename | Published User B | Change display name → Publish again | Existing `/members/:slug` URL stays unchanged (no broken link) | — | NOT EXECUTED | S2 |
| PROF-03 | Avatar upload & SVG rejection | User B | Upload SVG → expect rejection; upload 3 MB image → expect rejection; upload valid JPEG/PNG | SVG & >2 MB rejected clearly; valid image compresses to WebP & renders | — | NOT EXECUTED | S2 |
| PROF-04 | Avatar remove & re-publish | User B with avatar | Click Remove → Publish | Avatar removed from profile view; no broken `<img>` | — | NOT EXECUTED | S3 |
| PROF-05 | Project + team credits | User B | Add project with status `recruiting`, roles needed, 2 team members → Publish | Visible on `/projects` and `/projects/:id` with accurate team box | — | NOT EXECUTED | S1 |
| PROF-06 | Achievement + local date | User B | Add achievement with `occurred_on` date & valid `https://` proof URL → Publish | Renders exact calendar date (no -1 day shift) & clickable proof link | — | NOT EXECUTED | S2 |
| PROF-07 | Profile visibility (`public` / `members` / `private`) | User B sets `private` | View `/members/:slug` as Anon, User A, and User B | Hidden from Anon & others; visible to owner (User B) | — | NOT EXECUTED | S1 |
| PROF-08 | `ProgressWidget` (new account) | Account < 30 days old | Open `/app/home` and watch DevTools Performance/Console | No rapid re-render loop, no CPU spike, shows unlock date cleanly | — | NOT EXECUTED | S1 |

---

## 3. Global Search (`SRCH`)

| ID | Feature | Preconditions | Steps | Expected Result | Actual | Status | Sev |
|---|---|---|---|---|---|---|---|
| SRCH-01 | Open/close & focus restore | Any page | Press `Ctrl+K` (or click Search) → press `Esc` | Opens modal focused in input; `Esc` clears query & restores focus | — | NOT EXECUTED | S3 |
| SRCH-02 | Search `"GSoC"` | Seeded opportunities | Type `GSoC` | Grouped under **Opportunities** → clicking navigates to `/opportunities` | — | NOT EXECUTED | S2 |
| SRCH-03 | Search `"hackathon"` | Seeded events | Type `hackathon` | Grouped under **Events & Hackathons** → navigates to `/events` | — | NOT EXECUTED | S2 |
| SRCH-04 | Search `"DSA"` | Seeded resources | Type `DSA` | Grouped under **Learning Resources** (Striver’s A2Z DSA) → navigates to `/learn` | — | NOT EXECUTED | S2 |
| SRCH-05 | Empty state & private exclusion | Private profile exists | Search random string `zzzxq99`; search private profile name as Anon | Clean empty state; private/draft/hidden records never returned | — | NOT EXECUTED | S1 |

---

## 4. Community Feed & Safety (`COMM`)

| ID | Feature | Preconditions | Steps | Expected Result | Actual | Status | Sev |
|---|---|---|---|---|---|---|---|
| COMM-01 | Browse topics & feed | Anon & User B | Visit `/community` and `/community/web-dev` | 10 seeded topic spaces load; no double flash on invalid slug | — | NOT EXECUTED | S2 |
| COMM-02 | Create & delete post | User B | Publish discussion/question → open `/community/posts/:id` → delete | Appears in feed; deletes cleanly and redirects `/community` | — | NOT EXECUTED | S1 |
| COMM-03 | Comment & nested reply | User B + User C | Post comment → reply under comment → verify switching reply clears previous text | Max nesting depth 2; separate reply drafts | — | NOT EXECUTED | S2 |
| COMM-04 | Accept Q&A answer | User B (question author) | Mark User C's comment as accepted answer | Highlighted green; reflected in User C's contribution count | — | NOT EXECUTED | S2 |
| COMM-05 | Reactions & bookmarks | User B | Toggle reactions rapidly; bookmark post; filter *Saved* | Counts sync accurately; no duplicate `23505` errors | — | NOT EXECUTED | S2 |
| COMM-06 | Report & block user | User B vs User C | Submit report on User C post; block User C | Report appears in `/admin` Reports; User C hidden from User B | — | NOT EXECUTED | S1 |
| COMM-07 | Bad-URL error display | User B | Open `/community/posts/00000000-0000-0000-0000-000000000000` | Clean *"Post not found"* (and error state when offline) | — | NOT EXECUTED | S3 |

---

## 5. Projects, Collaboration & Connections (`COLLAB`)

| ID | Feature | Preconditions | Steps | Expected Result | Actual | Status | Sev |
|---|---|---|---|---|---|---|---|
| COL-01 | Request to join & withdraw | User C on User B's recruiting project | Submit join request → withdraw → re-verify | Status transitions cleanly; button disabled while busy | — | NOT EXECUTED | S2 |
| COL-02 | Accept / decline join request | User B (owner) | Accept User C's request | Atomic RPC adds User C to `project_members`; shown on both profiles | — | NOT EXECUTED | S1 |
| COL-03 | Project timeline update | User B or accepted User C | Post milestone update → delete update | Appears chronologically; unauthorized user cannot post/delete | — | NOT EXECUTED | S2 |
| COL-04 | Member connections | User B → User C | Click *Connect* on `/members/:slug` → User C accepts → remove | Works cleanly; transient errors show inline alert without wiping page | — | NOT EXECUTED | S2 |

---

## 6. Events, Learning, Mentorship, Opportunities & Orgs (`HUB`)

| ID | Feature | Preconditions | Steps | Expected Result | Actual | Status | Sev |
|---|---|---|---|---|---|---|---|
| HUB-01 | Events RSVP & aggregate counts | User B on `/events` | Toggle `Interested` / `Going` → view as Anon | Counts update; attendee IDs never exposed to Anon | — | NOT EXECUTED | S2 |
| HUB-02 | `.ics` calendar download | Event with `start_at` | Click `+ Calendar (.ics)` → open in Google/Apple/Outlook calendar | Valid RFC 5545 file imports title, time, description, safe URL | — | NOT EXECUTED | S2 |
| HUB-03 | Learning progress | User B on `/learn` | Filter by topic → mark `Saved` / `In progress` / `Done` → refresh | Progress persists in DB; completion count updates | — | NOT EXECUTED | S2 |
| HUB-04 | Mentorship opt-in & request | User A (mentor) + User B (mentee) | Opt in as mentor → User B sends request → User A accepts → mark completed | No email/phone exposed; notifications sent to both parties on completion | — | NOT EXECUTED | S1 |
| HUB-05 | Opportunities board & save | User B on `/opportunities` | Filter *Open Source*, search `GSoC`, bookmark, click *Official link ↗* | 3 seeded programs visible; bookmarks persist; safe new tab | — | NOT EXECUTED | S2 |
| HUB-06 | Organizations create & view | User B on `/organizations` | Create unverified club page → open `/organizations/:slug` | Creation notice visible; creator is `owner`; badge shows *Unverified* | — | NOT EXECUTED | S2 |

---

## 7. Notifications, Verification & Admin (`TRUST`)

| ID | Feature | Preconditions | Steps | Expected Result | Actual | Status | Sev |
|---|---|---|---|---|---|---|---|
| TRST-01 | Notifications live badge | User B receives comment/connection | Check Navbar count → open `/app/notifications` → mark read / mark all / delete | Badge updates **immediately** without page reload | — | NOT EXECUTED | S2 |
| TRST-02 | Notification preferences | User B | Toggle preferences → refresh | Preferences persist in DB | — | NOT EXECUTED | S3 |
| TRST-03 | Verification upload & privacy | User B | Submit PNG/PDF request → copy storage path → attempt read as User C/Anon | Stored privately; unauthorized access denied; owner sees 2-min link | — | NOT EXECUTED | S1 |
| TRST-04 | Verification popup blocker check | User B / User A | Click *Open evidence (2 min link)* | Opens in new tab reliably (synchronous `window.open` pattern) | — | NOT EXECUTED | S2 |
| TRST-05 | Admin tabs & audit logs | User A (`admin`) | Test all 6 tabs: Verification (approve/reject), Reports (resolve), Events & Resources, Opportunities, Organizations (verify/revoke), Audit Log | Each action persists & appends audit entry; badge upgrades member profile | — | NOT EXECUTED | S1 |
| TRST-06 | Unauthorized `/admin` guard | Anon & User B | Visit `/admin` directly | Clean denied screen; no privileged data fetched | — | NOT EXECUTED | S1 |

---

## 8. Mobile `375px` & Responsive Audit (`MOB`)

| ID | Feature | Preconditions | Steps | Expected Result | Actual | Status | Sev |
|---|---|---|---|---|---|---|---|
| MOB-01 | Navbar & drawer | `375×812` | Open/close mobile Menu; tap Search, Notifications, Verification, Admin | Zero overlap, zero horizontal scroll (`scrollWidth <= 375`) | — | NOT EXECUTED | S2 |
| MOB-02 | Public pages & grids | `375×812` | Scroll `/`, `/members`, `/projects`, `/events`, `/learn`, `/opportunities` | Single-column collapse, readable text, tappable buttons (≥40px height) | — | NOT EXECUTED | S2 |
| MOB-03 | Dark-theme forms | `375×812` | Inspect `/signin`, `/profile/edit`, `/app/verification`, `/mentorship`, `/admin` | Dark inputs/selects/textareas/file buttons legible with visible focus ring | — | NOT EXECUTED | S2 |
| MOB-04 | SPA hard refresh | Production URL | Press `F5` directly on `/members`, `/community`, `/events`, `/admin` | Returns HTTP `200` with rendered route (not Vercel `404`) | — | NOT EXECUTED | S1 |

---

## 9. Recommended Automated E2E Baseline (Post-Smoke-Test)
Once manual checks pass, add a minimal **Playwright** smoke suite in Stage G (`tests/e2e/smoke.spec.ts`) covering:
1. Public route render check (`/`, `/members`, `/projects`, `/events`, `/learn`, `/opportunities`, `/organizations`, `/about`, `/collaborate`, `/guidelines`).
2. `Ctrl+K` Global Search returning `GSoC`, `hackathon`, `DSA`.
3. Unauthenticated gating on `/app/home`, `/app/notifications`, `/app/verification`, `/admin`.
4. Mobile `375px` horizontal-overflow assertion (`document.documentElement.scrollWidth <= window.innerWidth`).
