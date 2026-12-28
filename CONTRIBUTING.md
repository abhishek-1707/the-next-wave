# Contributing to The Next Wave

Thanks for helping build **The Next Wave**!

## 1. Local Development

```powershell
# Windows PowerShell (use npm.cmd if npm.ps1 is blocked by execution policy)
npm.cmd install
npm.cmd run dev
```

Copy `.env.example` to `.env.local` and fill in your Supabase URL and publishable key to load live data. The app still runs and degrades gracefully without `.env.local`.

Before opening a pull request or asking to deploy, run:

```powershell
npm.cmd run build   # Runs strict TypeScript check (tsc -b) + Vite production build
```

## 2. Where Code Goes

- **`src/pages/<group>/`** — Route-level views grouped by audience (`public/`, `community/`, `hubs/`, `member/`).
- **`src/features/<name>/`** — Multi-step stateful flows split into subcomponents, types, and sync helpers (`auth/`, `profile-editor/`).
- **`src/components/<group>/`** — Reusable shared UI pieces (`layout/`, `cards/`, `ui/`).
- **`src/data/`** — Non-secret static copy split into `identity.ts`, `topics.ts`, `resources.ts`, re-exported via `index.ts`.
- **`src/lib/`** — Supabase client (`supabase.ts`), error normalizer (`errorMessage.ts`), shared domain types (`types.ts`), pure helpers (`format.ts`), and typed queries (`communityApi.ts`).
- **`src/styles/`** — Layered CSS loaded in order from `main.tsx`: `tokens.css` → `base.css` → `layout.css` → `home.css` → `community.css` → `features.css` → `responsive.css`.
- **`docs/`** — Update the relevant doc whenever routes, tokens, database schema, or community copy change.

## 3. Database & Security Rules

- Add **new ordered SQL files** under `supabase/migrations/` (`YYYYMMDDHHMMSS_short_name.sql`). Do **not** edit migrations that may already be applied in production.
- Enable **Row-Level Security (RLS)** on every new table and write explicit policies for `anon` and `authenticated`.
- Never allow client code to self-assign admin roles, moderator roles, or `verification_level`.
- Never commit `.env`, `.env.local`, service-role keys, or secrets.
- Never import `@supabase/server` inside `src/` browser code — it is reserved strictly for server/edge runtimes.
- Validate any user-supplied URLs with `isSafeHttpUrl()` before rendering `<a href>` or `<img src>`.

## 4. Visual & Copy Standards

- Follow [docs/design-system.md](docs/design-system.md): use CSS custom properties from `tokens.css` rather than hardcoding hex colors.
- Keep copy community-centered (*we/our teams/builders*) rather than individual-only.
- Always provide clean **loading**, **empty**, and **error** states using `EmptyState`.
- Verify mobile (`375px`), tablet (`768px`), and desktop (`1280px+`) layouts when changing CSS or pages.

## 5. Git Workflow

- Keep commits small, focused, and descriptive.
- Do not force-push `main` or rewrite shared history.
- Keep `README.md` and `docs/` in sync with behavior changes.
