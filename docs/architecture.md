# Architecture

## 1. High-Level Overview

**The Next Wave** currently runs as a **modular client-side Single-Page Application (SPA)** backed directly by **Supabase** (Auth + PostgreSQL + Row-Level Security). There is no separate custom backend server required for Phase 1.

```mermaid
flowchart LR
  Browser["Browser (React + TS + Vite SPA)"]
  Router["React Router (BrowserRouter)"]
  Lib["src/lib (supabase.ts + communityApi.ts)"]
  SBAuth["Supabase Auth (Email, Confirm, Recovery)"]
  SBDB["Supabase PostgreSQL + RLS"]
  Vercel["Vercel SPA Rewrite (vercel.json)"]

  Browser --> Vercel
  Browser --> Router
  Router --> Lib
  Lib --> SBAuth
  Lib --> SBDB
```

## 2. Tech Stack

| Layer | Technology | Notes |
|---|---|---|
| UI | React + TypeScript (`strict: true`) | Function components and hooks |
| Build & Dev | Vite 8 + `@vitejs/plugin-react` | `tsc -b && vite build` |
| Routing | `react-router-dom` | Clean URLs + `vercel.json` fallback rewrite |
| Styling | Plain CSS layered in `src/styles/` (`tokens`, `base`, `layout`, `home`, `community`, `features`, `responsive`) | CSS custom properties, zero runtime overhead |
| Backend / DB | `@supabase/supabase-js` + PostgreSQL + RLS | 12s `AbortController` fetch timeout |
| Server utility (installed) | `@supabase/server` | Reserved for future Edge/API functions **only** — never import in `src/` |

## 3. Repository Structure

```text
├── index.html                  # HTML entry, theme-color, Google Fonts (Space Grotesk + Inter)
├── vercel.json                 # SPA rewrite: /* -> /index.html
├── vite.config.ts              # Vite configuration
├── tsconfig.json               # Strict TypeScript compiler options
├── CONTRIBUTING.md             # Local dev, conventions & migration workflow
├── docs/                       # Architecture, design, database, product & roadmap docs
├── supabase/
│   └── migrations/             # Ordered SQL migrations (standard Supabase CLI path)
└── src/
    ├── main.tsx                # React mount + stylesheet entry
    ├── App.tsx                 # Route tree, auth listener, recovery redirect, layout shell
    ├── assets/                 # Official transparent brand logo (next-wave-logo.png)
    ├── styles/
    │   ├── tokens.css          # CSS custom properties (palette, fonts, radii, shadows)
    │   ├── base.css            # Reset, app shell, typography helpers, buttons
    │   ├── layout.css          # Brand logo, navbar, mobile drawer, footer
    │   ├── home.css            # Hero, pulse card, sections, grids, badges, banners
    │   ├── community.css       # Filters/search, member & project cards, details, states
    │   ├── features.css        # Auth panel, profile editor, app home, prose pages
    │   └── responsive.css      # Breakpoints & prefers-reduced-motion
    ├── components/
    │   ├── layout/             # BrandLogo, Navbar, Footer
    │   ├── cards/              # MemberCard, ProjectCard
    │   └── ui/                 # EmptyState, VerificationBadge, ProgressWidget
    ├── features/               # Stateful multi-step interactive modules
    │   ├── auth/               # AuthPanel (sign-in, sign-up, resend, password recovery)
    │   └── profile-editor/     # PortfolioBuilder, About/Projects/Achievements sections, LivePreview, profileSync, types
    ├── pages/
    │   ├── public/             # HomePage, AboutPage, CollaboratePage, LegalPages
    │   ├── community/          # MembersPage, ProfilePage, ProjectsPage, ProjectDetailPage, AchievementsPage
    │   ├── hubs/               # EventsPage, LearnPage
    │   └── member/             # AppHomePage
    ├── data/                   # identity.ts, topics.ts, resources.ts, index.ts
    └── lib/                    # supabase.ts, errorMessage.ts, types.ts, format.ts, communityApi.ts
```

### Placement Rules
- **Page** (`src/pages/`): Maps directly to a URL route and composes shared components.
- **Feature** (`src/features/<domain>/`): Self-contained stateful flow (forms, drafts, sync, wizards). Future Phase 2/3 flows (`events/`, `discussions/`, `admin/`) belong here.
- **Component** (`src/components/`): Reusable presentational or small stateful UI building block shared across pages.
- **Lib** (`src/lib/`): External clients, API queries, type definitions, and pure validation helpers.
- **Data** (`src/data/`): Non-secret static copy and starter catalogs.

## 4. Route Map

| Route | Component | Access | Purpose |
|---|---|---|---|
| `/` | `HomePage` | Public | Community landing page with live snapshot card & featured projects |
| `/members` | `MembersPage` | Public | Browseable member directory (loads immediately) + skill/keyword filters |
| `/members/:slug` | `ProfilePage` | Public* | Shareable member profile, bio, links, projects & milestones |
| `/projects` | `ProjectsPage` | Public | Browseable project showcase + status/topic filters |
| `/projects/:id` | `ProjectDetailPage` | Public* | Full project detail, technologies, roles needed & team contributions |
| `/achievements` | `AchievementsPage` | Public | Community milestones feed with optional evidence links |
| `/events` | `EventsPage` | Public | Events & hackathons hub (curated links + community sessions) |
| `/learn` | `LearnPage` | Public | Curated learning resources (featuring Striver’s A2Z DSA sheet) |
| `/about` | `AboutPage` | Public | Mission, vision, beliefs, goals, offerings, journey, rules & structure |
| `/collaborate` | `CollaboratePage` | Public | Partnership options and community leadership contacts |
| `/guidelines` | `GuidelinesPage` | Public | Working rules, fair credit & safety guidelines |
| `/privacy`, `/terms` | `LegalPages` | Public | Draft Privacy Policy & Terms of Service |
| `/signin`, `/signup` | `AuthPanel` | Public | Email/password auth with `key` props for clean mode reset |
| `/reset-password` | `AuthPanel` | Recovery | Password update view after `PASSWORD_RECOVERY` auth event |
| `/app/home` | `AppHomePage` | Signed-in** | Community-first home with recruiting builds, peers & `ProgressWidget` |
| `/profile/edit` | `PortfolioBuilder` | Public draft / Signed-in publish | Edit profile, projects, teammates & achievements |

Legacy redirects are handled automatically: `#/home` → `/`, `#/search` → `/members`, `#/hackathons` → `/events`, `#/dsa` → `/learn`, `#/dashboard` → `/app/home`, `/dashboard` → `/app/home`, `/search` → `/members`, `/portfolio-builder` → `/profile/edit`.

*\*Subject to Supabase RLS and profile `visibility` (`public` vs `members` vs `private`).*  
*\*\*Shows a friendly sign-in prompt if visited while signed out.*

## 5. Data & Error Handling Patterns

- **Graceful unconfigured mode:** When `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY` is missing, `supabase` is `null` and `supabaseIsConfigured` is `false`. Public pages render clean setup notices instead of crashing.
- **Backward-compatible schema fallback:** Queries in [communityApi.ts](../src/lib/communityApi.ts) and [PortfolioBuilder.tsx](../src/features/profile-editor/PortfolioBuilder.tsx) inspect Supabase errors for missing-column codes (`42703`, `PGRST204`) and automatically retry with base columns if migration `20261228000100` has not yet been applied.
- **Network resilience:** [supabase.ts](../src/lib/supabase.ts) wraps `fetch` with a 12-second `AbortController` timeout, and [errorMessage.ts](../src/lib/errorMessage.ts) translates low-level fetch/timeout/abort errors into clear user-facing guidance.
- **Local drafts:** `PortfolioBuilder` stores drafts in `localStorage` under `nextwave_portfolio_draft_v1` so visitors can draft before creating an account.

## 6. Security Boundaries

- **Frontend uses only the publishable key.** Never put a service-role or secret key in any `VITE_*` variable or `src/` file.
- **Authorization lives in PostgreSQL RLS & triggers.** UI checks are UX only; database policies enforce ownership, `visibility`, and prevent non-admins from changing `verification_level`.
- **Safe external URLs:** User-supplied URLs (`demo_url`, `source_url`, `evidence_url`, `avatar_url`, `external_links`) are passed through `isSafeHttpUrl()` so only `http:` and `https:` links are rendered.
- **No self-assigned admin or verification privileges:** Roles live in `public.user_roles` (admin-read, SQL-managed).
