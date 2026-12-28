# The Next Wave

**Learn. Build. Connect. Grow.**

A creative engineering community platform where **code, circuits, design, and storytelling** come together — built with **React, TypeScript, Vite, and Supabase**.

> *We believe in action, innovation, and collaboration. Together, let’s code, create, and conquer!*

---

## Quick Start

```powershell
# Use npm.cmd on Windows if PowerShell blocks npm.ps1
npm.cmd install
npm.cmd run dev
```

Build & strict TypeScript check:

```powershell
npm.cmd run build
```

To connect live Supabase data, copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, then apply all migrations in `supabase/migrations/`. See [docs/supabase-setup.md](docs/supabase-setup.md).

---

## Documentation

| Guide | What’s Inside |
|---|---|
| [docs/README.md](docs/README.md) | Full documentation index |
| [docs/architecture.md](docs/architecture.md) | Stack, Mermaid diagram, routing table, data flow & security boundaries |
| [docs/design-system.md](docs/design-system.md) | Brand logo rules, dark wave palette tokens, typography, components & accessibility |
| [docs/database.md](docs/database.md) | ER diagram, table reference, triggers, RLS matrix & migration log |
| [docs/supabase-setup.md](docs/supabase-setup.md) | Project setup, ordered migrations, admin seeding & auth redirect URLs |
| [docs/product-and-community.md](docs/product-and-community.md) | Vision, mission, beliefs, member journey, roles, leads & guidelines |
| [docs/roadmap.md](docs/roadmap.md) | Phase 1 (shipped), Phases 2–3 plan, and community metrics |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Folder conventions, security checklist & local workflow |

---

## Repository Layout

```text
├── docs/                # Architecture, design system, DB, setup, product & roadmap docs
├── supabase/migrations/ # Ordered PostgreSQL + RLS migrations (000100 -> 20261228000100)
├── src/
│   ├── assets/                 # Official transparent brand logo (next-wave-logo.png)
│   ├── styles/                 # Ordered CSS layers: tokens, base, layout, home, community, features, responsive
│   ├── components/
│   │   ├── layout/             # BrandLogo, Navbar, Footer
│   │   ├── cards/              # MemberCard, ProjectCard
│   │   └── ui/                 # EmptyState, VerificationBadge, ProgressWidget
│   ├── features/
│   │   ├── auth/               # AuthPanel (sign-in, sign-up, resend, password recovery)
│   │   └── profile-editor/     # PortfolioBuilder + About/Projects/Achievements sections, LivePreview, sync & types
│   ├── pages/
│   │   ├── public/             # HomePage, AboutPage, CollaboratePage, LegalPages
│   │   ├── community/          # MembersPage, ProfilePage, ProjectsPage, ProjectDetailPage, AchievementsPage
│   │   ├── hubs/               # EventsPage, LearnPage
│   │   └── member/             # AppHomePage
│   ├── data/                   # identity, topics, resources (+ index barrel)
│   ├── lib/                    # supabase, errorMessage, types, format, communityApi
│   ├── App.tsx                 # BrowserRouter route tree & auth state listener
│   └── main.tsx                # App entry & ordered stylesheet imports
├── index.html           # Fonts, theme color & HTML shell
├── vercel.json          # SPA fallback rewrite
├── package.json
└── tsconfig.json
```

---

## Community Contacts

- **Utkarsh Shakya** — Community Management Lead
- **Abhishek Pratap Singh** — Growth and Community Lead

See `/collaborate` in the app or [docs/product-and-community.md](docs/product-and-community.md) for partnership options.
