# Database Schema & Security Reference

**Engine:** PostgreSQL (via Supabase) with Row-Level Security (RLS) enabled on every table.

## 1. Entity Relationship Diagram

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : "1:1 id"
  AUTH_USERS ||--o{ USER_ROLES : "has roles"
  PROFILES ||--o{ PROJECTS : "owns"
  PROFILES ||--o{ ACHIEVEMENTS : "owns"

  PROFILES {
    uuid id PK
    text slug UK
    text display_name
    text headline
    text bio
    text[] skills
    content_status status
    text avatar_url
    text member_role
    text[] interests
    jsonb external_links
    text visibility
    text verification_level
    timestamptz created_at
    timestamptz updated_at
  }

  PROJECTS {
    uuid id PK
    uuid user_id FK
    text title
    text description
    text contribution
    text[] technologies
    text demo_url
    text source_url
    jsonb team_members
    int sort_order
    content_status status
    text project_status
    text[] roles_needed
    text[] topics
    timestamptz created_at
    timestamptz updated_at
  }

  ACHIEVEMENTS {
    uuid id PK
    uuid user_id FK
    text title
    text details
    date occurred_on
    text evidence_url
    int sort_order
    content_status status
    timestamptz created_at
    timestamptz updated_at
  }

  USER_ROLES {
    uuid user_id PK
    text role PK
    timestamptz created_at
  }
```

## 2. Migration Log (`supabase/migrations/`)

Always apply migrations in strict filename order:

| # | File | Summary |
|---|---|---|
| 1 | `20261222000100_initial_portfolios.sql` | Creates `content_status` enum (`draft`, `pending`, `approved`, `rejected`), tables (`user_roles`, `profiles`, `projects`, `achievements`), `is_admin()`, indexes, initial moderation trigger, and RLS policies. |
| 2 | `20261222000200_self_publishing.sql` | Drops the blocking moderation trigger and allows authenticated members to publish their own rows directly with `status = 'approved'`. |
| 3 | `20261222000300_project_team_contributions.sql` | Adds `projects.team_members jsonb` array column (default `'[]'`). |
| 4 | `20261222000400_validate_team_contributions.sql` | Adds `is_valid_project_team_members(jsonb)` constraint: max 20 entries, exact keys `{name, contribution}`, non-empty `name` (≤ 70 chars), `contribution` (≤ 250 chars). |
| 5 | `20261228000100_community_profiles_and_fields.sql` | Adds `profiles` (`avatar_url`, `member_role`, `interests`, `external_links`, `visibility`, `verification_level`), `projects` (`project_status`, `roles_needed`, `topics`), `set_updated_at()` triggers, `protect_profile_verification()` trigger, and visibility-aware RLS policies. |

## 3. Triggers & Guard Functions

- **`public.is_admin()`** (`security definer`, `search_path = ''`): Returns `true` when `auth.uid()` has `role = 'admin'` in `public.user_roles`.
- **`public.is_valid_project_team_members(jsonb)`**: Enforces team-member JSON structure and length limits at the database boundary.
- **`public.protect_profile_verification()`** (`security definer`): Prevents non-admin users from setting `verification_level` to anything other than `'registered'` on `INSERT`, or changing `verification_level` on `UPDATE`.
- **`public.set_updated_at()`**: Automatically updates `updated_at` on `profiles`, `projects`, and `achievements`.

## 4. Row-Level Security Matrix

| Table | Anonymous (`anon`) | Signed-in member (`authenticated`) | Admin (`is_admin()`) |
|---|---|---|---|
| `profiles` | `SELECT` where `status='approved'` AND `visibility='public'` | `SELECT` own row OR (`status='approved'` AND `visibility in ('public','members')`); `INSERT/UPDATE/DELETE` own row (`status in ('draft','approved')`, cannot alter `verification_level`) | Full access (`FOR ALL`) |
| `projects` | `SELECT` where `status='approved'` on `public` approved profile | `SELECT` own rows OR approved rows on `public`/`members` approved profile; `INSERT/UPDATE/DELETE` own rows (`status in ('draft','approved')`) | Full access (`FOR ALL`) |
| `achievements` | `SELECT` where `status='approved'` on `public` approved profile | `SELECT` own rows OR approved rows on `public`/`members` approved profile; `INSERT/UPDATE/DELETE` own rows (`status in ('draft','approved')`) | Full access (`FOR ALL`) |
| `user_roles` | No access | No write access; `SELECT` restricted to admins | `SELECT` all rows |

> **Design rule:** `status` (whether the member published it) is intentionally **separate** from `verification_level` (whether an authorized reviewer verified identity or organization affiliation) and `visibility` (who can view it).

## 5. Planned Schema Additions (Not Yet Created)

- **Phase 2:** `events`, `event_rsvps`, `learning_paths`, `learning_resources`, `user_learning_progress`.
- **Phase 3:** `communities`, `community_members`, `posts`, `comments`, `reactions`, `project_join_requests`, `verification_requests` (private Storage bucket), `reports`, `audit_logs`, `notifications`, `notification_preferences`, and expanded `user_roles` (`moderator`, `event_organizer`, `mentor`, `organization`).
