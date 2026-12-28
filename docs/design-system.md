# Design System

The Next Wave uses a **dark-first, crisp engineering aesthetic** derived directly from the official transparent wave-arrow logo (`src/assets/next-wave-logo.png`) and the community pitch deck.

## 1. Brand Logo

- **Primary asset:** `src/assets/next-wave-logo.png` (`1029×864`, transparent background PNG).
- **Component:** [BrandLogo.tsx](../src/components/layout/BrandLogo.tsx)
  - `variant="compact"` — Crops and frames the wave-arrow icon beside crisp `Space Grotesk` `NEXT WAVE` wordmark text and optional `LEARN · BUILD · CONNECT` subtitle. Used in the sticky navbar and footer for maximum legibility at small heights.
  - `variant="full"` / `"full-lg"` — Displays the full logo PNG with a subtle cyan drop shadow. Used on `/about` and brand feature areas.
- **Placement rules:** Always render on dark charcoal surfaces (`#121518`, `#181C21`, `#0E1114`). Do not stretch, rotate, or place inside a contrasting white box.

## 2. Color Tokens (`src/styles/tokens.css`)

| Token | Hex / Value | Usage |
|---|---|---|
| `--bg-base` | `#121518` | Page canvas |
| `--bg-surface` | `#181c21` | Cards, panels, modals, mobile drawer |
| `--bg-elevated` | `#1f252c` | Hover states, nested tags, active highlights |
| `--bg-glass` | `rgba(18, 21, 24, 0.86)` | Sticky blurred top navbar |
| `--border` | `#2a323c` | Hairlines, dividers, default card borders |
| `--border-strong` | `#394656` | Focus-adjacent borders, hero cards, inputs |
| `--text-primary` | `#f1f5f9` | Headings and emphasized labels |
| `--text-secondary` | `#cbd5e1` | Body prose and navigation links |
| `--text-muted` | `#8b98a9` | Metadata, hints, placeholders, footer copy |
| `--wave-cyan` | `#52c7eb` | Active highlights, links, eyebrows (from logo arrow) |
| `--wave-blue` | `#2b8ac6` | Gradient midtone, card accents (from logo body) |
| `--wave-deep` | `#1e5b94` | Gradient end (from logo base) |
| `--wave-gradient` | `135deg #52c7eb → #2b8ac6 → #1e5b94` | Primary CTAs, progress bars, top accent rules |
| `--accent-amber` | `#f0b429` | Beliefs, milestones, recruiting roles, deck motto |
| `--accent-terracotta` | `#e07a47` | Micro-accent for Events & Hackathons |
| `--status-success` | `#34d399` | Completed projects, org verification, success alerts |
| `--status-danger` | `#f87171` | Errors, remove actions, sign-out |

> **Restraint principle:** Keep cyan/blue as the primary structural accent and amber as a secondary highlight. Avoid rainbow gradients or heavy glow effects.

## 3. Typography

Loaded in [index.html](../index.html) via Google Fonts:
- **Display & Headings (`--font-display`):** `Space Grotesk` (`500`, `600`, `700`) — tight negative tracking (`-0.025em`) to complement the geometric `NEXT WAVE` wordmark.
- **Body & UI (`--font-body`):** `Inter` (`400`, `500`, `600`, `700`) — crisp dark-mode legibility at `15px` base / `1.6` line-height.
- Never use script/cursive fonts on interactive controls, body copy, or forms.

## 4. Layout & Spacing Tokens

- Max container width: `--wrap-width: 1180px` (`calc(100% - 48px)` on desktop/tablet, `calc(100% - 32px)` under `600px`).
- Border radii: `--radius-sm` (`6px`), `--radius-md` (`10px`), `--radius-lg` (`14px`), `--radius-pill` (`999px`).
- Elevations: `--shadow-card` and `--shadow-elevated` reserved for floating hero/auth/dropdown/preview panels.

### Responsive Breakpoints
- **Desktop (`> 1024px`):** Full 2-col hero, 4-col beliefs, 5-col topics grid, 4-col footer, sticky preview in editor.
- **Tablet (`<= 1024px`):** Stacked hero, 2-col grids, 3-col topics, 2-col footer, non-sticky editor preview.
- **Nav collapse (`<= 860px`):** Desktop links swap to the `Menu` button + `.mobile-drawer`.
- **Mobile (`<= 600px`):** Single-column grids, tighter padding and `.wrap` gutter (`32px`).

## 5. Core Component Catalog

| Component | Purpose |
|---|---|
| `Navbar` | Sticky glass header; switches link set based on auth state; includes account dropdown and mobile drawer |
| `Footer` | 4-column community footer (`About`, `Explore`, `Community`, `Trust & Legal`) |
| `BrandLogo` | Compact navbar mark and full transparent PNG variants |
| `MemberCard` | Directory card linking to `/members/:slug` with avatar, role, verification badge, skills & project count |
| `ProjectCard` | Showcase card with status tag, roles needed, topics, tech stack, team credit box & links |
| `VerificationBadge` | Compact pill (`registered`, `profile_verified`, `org_verified`) |
| `ProgressWidget` | Personal building-activity card inside `/app/home` (1-month & 2-month snapshots) |
| `EmptyState` | Consistent loading, empty, and error feedback box |

## 6. Accessibility & Motion Rules

- Maintain WCAG AA contrast (`>= 4.5:1`) for primary/secondary body text on `#121518` and `#181c21`.
- Preserve visible `:focus-visible` cyan outlines across all links, buttons, chips, and inputs.
- Provide `sr-only` labels on icon-less search inputs and `role="alert"` / `role="status"` on feedback messages.
- Respect `@media (prefers-reduced-motion: reduce)` (defined in `src/styles/responsive.css`).
