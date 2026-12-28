# The Next Wave

**Learn. Build. Connect. Grow.**

A creative engineering community platform built with **React, TypeScript, Vite, and Supabase** — bringing together members, collaborative projects with fair teammate credit, achievements, curated learning resources, and community events.

## Run locally

```powershell
npm.cmd install
npm.cmd run dev
```

Build check:

```powershell
npm.cmd run build
```

## Main routes

- `/` — Community homepage (mission, beliefs, member journey, live stats, projects, topics, collaboration)
- `/members` & `/members/:slug` — Browseable member directory & shareable public profile pages
- `/projects` & `/projects/:id` — Browseable community projects with status/topic filters & team contributions
- `/achievements` — Community milestones & proof links
- `/events` — Events & hackathons hub
- `/learn` — Curated learning resources (featuring Striver’s A2Z DSA sheet)
- `/about` — Vision, goals, working rules, and community structure
- `/collaborate` — Partnership options & community leads (**Utkarsh Shakya**, **Abhishek Pratap Singh**)
- `/guidelines`, `/privacy`, `/terms` — Community guidelines and draft legal pages
- `/signin`, `/signup`, `/reset-password` — Supabase Auth (including email confirmation resend & password recovery)
- `/app/home` — Member home with active builds & personal progress widget
- `/profile/edit` — Member profile, project, team, and achievement editor (supports local drafts + Supabase publishing)

## Supabase setup

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
3. Apply **all five** SQL migrations in `supabase/migrations/` in filename order (see [docs/supabase-setup.md](docs/supabase-setup.md)).
4. Never expose a Supabase secret or service-role key in `VITE_` variables or browser code.
