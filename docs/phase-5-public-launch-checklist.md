# Phase 5 — Public Launch Checklist

**Status:** Pre-launch readiness checklist (no fake data, no fabricated legal claims, no invented URLs).

---

## 1. Legal Pages Review (`/privacy` & `/terms`)

**Inspected File:** `src/pages/public/LegalPages.tsx`

### Current Issues Found
- Both pages show eyebrow **`"Draft legal notice"`** and subtitle `"review and finalize before large-scale public launch."`
- `/privacy` line 61 has stale text: `"(after the Phase 1 database migration is applied)"`.
- `/privacy` line 68 has stale text: `"Future identity or affiliation verification documents will be stored privately..."` (already implemented in Phase 3C).

### Information Required from Community Leads (Before Finalizing)
- [ ] **Effective date** and **governing jurisdiction / country** (for Terms).
- [ ] **Operating entity / responsible party name** (individual leads vs. registered student org/entity).
- [ ] **Dedicated privacy / support contact email** (do not publish personal phone numbers).
- [ ] **Data retention & deletion SLA** (e.g., how many days after a deletion email request is data erased, and how long verification documents are kept after review).
- [ ] **Exact subprocessors list:**
  - **Supabase** (Auth, PostgreSQL, Storage)
  - **Vercel** (hosting & edge logs)
  - **Google Fonts** (`index.html` loads `Inter` and `Space Grotesk` from `fonts.googleapis.com`)
- [ ] **Browser storage disclosure:** `localStorage` key `nextwave_portfolio_draft_v1` (stores unsaved portfolio drafts on device).
- [ ] **Minimum age policy** (e.g., 13+ or 16+ depending on audience/school policy).
- [ ] **Content takedown / plagiarism / abuse reporting timeline** (linking to in-app *Report* button + contact email).
- [ ] **Public Storage URL notice:** Clearly note that `avatars`, `project-media`, and `achievement-evidence` use public CDN URLs, whereas `verification-docs` are strictly private.
- [ ] **Human/legal review** sign-off before removing the *Draft* label.

> *Note: This checklist does not constitute legal advice or certify compliance with GDPR/DPDP/CCPA.*

---

## 2. Official Community Links Integration Plan

**Repo Scan Result:** Currently **0** Discord, WhatsApp, GitHub org, LinkedIn, or `mailto:` links exist anywhere in `src/`, `index.html`, `vercel.json`, or `README.md`.

### Links to Provide (Real URLs Only — Do Not Invent)
| Channel | Purpose | Owner | Status |
|---|---|---|---|
| **Official Email** (`mailto:...`) | Privacy, partnerships, moderation appeals | Utkarsh / Abhishek | [ ] Pending real address |
| **Discord Server** (non-expiring invite) | Daily chats, voice builds, hackathon teams | Utkarsh Shakya | [ ] Pending real URL |
| **WhatsApp Community** *(optional)* | Fast announcements for student cohorts | Utkarsh Shakya | [ ] Pending real URL |
| **GitHub Organization** | Open-source repos & collaborative builds | Abhishek Pratap Singh | [ ] Pending real URL |
| **LinkedIn Page** | Public showcase, partners & org outreach | Abhishek Pratap Singh | [ ] Pending real URL |

### Exact Places in Codebase to Wire (Once Approved & URLs Provided)
- `src/data/identity.ts` — Add single `COMMUNITY_LINKS` config object (no duplicated URLs).
- `src/components/layout/Footer.tsx` — Add clean *Connect* icon/text links row.
- `src/pages/public/CollaboratePage.tsx` — Wire direct email/LinkedIn/Discord options under `#contacts` for **Utkarsh Shakya** & **Abhishek Pratap Singh**.
- `src/pages/public/LegalPages.tsx` — Wire official contact email in `/privacy` and `/terms`.
- `src/pages/hubs/EventsPage.tsx` — Optional community chat CTA for hackathon team-finding.

---

## 3. Initial Genuine Core Member Profiles (3–5 Members)

**Rule:** Never fabricate biographies, projects, achievements, or credentials. Every profile must be created and published by the real person via `/profile/edit`.

### Recommended First Cohort
1. **Utkarsh Shakya** — Community Management Lead
2. **Abhishek Pratap Singh** — Growth and Community Lead
3. **2–3 Founding / Active Project Builders** — invited personally before opening wider access

### What Each Core Profile Should Include
- **Display name** (real name)
- **Headline & role** (e.g., *Community Management Lead*, *Growth and Community Lead*, *Builder / Designer / Hardware*)
- **Short authentic intro/bio** (what they are building and happy to help with)
- **Skills & interests** (accurate tags matching `COMMUNITY_TOPICS` where relevant)
- **1–2 real projects** (with accurate `project_status`, `technologies`, `roles_needed` if recruiting, and fair `team_members` credit)
- **Real achievements** (only verifiable items, ideally with `https://` proof URLs)
- **External links** (real GitHub / LinkedIn / personal site)
- **Optional avatar** (clear photo or custom mark; JPEG/PNG/WebP ≤ 2 MB)

---

## 4. First-Time Visitor Launch Experience Review

| Experience Check | Current State | Risk of Drop-Off | Action |
|---|---|---|---|
| **Homepage clarity (`/`)** | Clear tagline (*Learn. Build. Connect. Grow.*), mission, core beliefs, 6-step journey, live pulse card | Low — strong positioning | Keep concise; ensure real stats (>0) once core 3–5 profiles publish |
| **Trust signals** | Shows real leads' names & roles, working rules, community guidelines | Medium — no external social proof/links yet | Add real Discord/GitHub/LinkedIn links + 3–5 real member profiles |
| **Empty states** | Honest empty states across `/members`, `/projects`, `/community`, `/mentorship`, `/organizations` | Medium — zero posts/projects feels empty on day 1 | Seed 1–2 genuine welcome/intro posts + 1 real event before soft-launch invites |
| **Registration friction** | Clean `/signup` → email confirmation → `/app/home` | Medium — email confirmation spam risk | Confirm delivery in Gmail/Outlook; add note *"Check spam folder"* on confirmation screen |
| **Navigation** | Compact top bar (5–6 links) + `Ctrl+K` Search + Footer links to Mentorship, Opportunities, Organizations | Low | Verify on `375px` mobile drawer |
| **Calls to action** | Clear *Join the community →*, *Explore projects*, *Partner with us →* | Low | Verify every CTA destination loads cleanly |
| **Browser metadata & favicon** | `index.html` has title, theme-color, description — **no explicit favicon or Open Graph (`og:image`, `og:title`) tags** | Medium — links shared on WhatsApp/LinkedIn/Discord look plain | Add favicon + OG meta tags using `next-wave-logo.png` during Stage E |

---

## 5. Launch Communications Readiness
- [ ] Draft 1 short welcome announcement post (pinned in `/community`) explaining how to introduce yourself and pick a topic.
- [ ] Draft 1 invite message for WhatsApp/Discord/LinkedIn targeting the first 20–50 builders.
- [ ] Prepare quick troubleshooting note for invitees (if confirmation email doesn't arrive, check spam or use *Resend confirmation*).
- [ ] Confirm Utkarsh & Abhishek know how to check `/admin` → *Reports* and *Verification Queue* daily during launch week.
