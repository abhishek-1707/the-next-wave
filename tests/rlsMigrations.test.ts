import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MIGRATIONS_DIR = path.resolve(__dirname, '../supabase/migrations')

const AUTH_ONLY_HELPERS =
  /\b(?:public\.)?(?:is_admin|is_org_admin|is_org_owner|is_moderator_or_admin|is_event_organizer)\s*\(/i

type PolicyEntry = {
  table: string
  name: string
  roles: string[]
  command: string
  body: string
  sourceFile: string
}

function stripSqlComments(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\r\n]*/g, ' ')
}

function replayPolicies(files: string[]): Map<string, PolicyEntry> {
  const policies = new Map<string, PolicyEntry>()

  for (const file of files) {
    const raw = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8')
    const sql = stripSqlComments(raw)
    const statements = sql.split(';')

    for (const stmt of statements) {
      const dropMatch = stmt.match(
        /\bdrop\s+policy\s+(?:if\s+exists\s+)?"([^"]+)"\s+on\s+([\w.]+)/i,
      )
      if (dropMatch) {
        const key = `${dropMatch[2].toLowerCase()}::${dropMatch[1].toLowerCase()}`
        policies.delete(key)
        continue
      }

      const createMatch = stmt.match(
        /\bcreate\s+policy\s+"([^"]+)"\s+on\s+([\w.]+)\s+for\s+(all|select|insert|update|delete)(?:\s+to\s+([a-z0-9_,\s]+?))?\s+(?:using|with\s+check)\b([\s\S]*)/i,
      )
      if (createMatch) {
        const name = createMatch[1]
        const table = createMatch[2].toLowerCase()
        const command = createMatch[3].toLowerCase()
        const roles = createMatch[4]
          ? createMatch[4].split(',').map((r) => r.trim().toLowerCase()).filter(Boolean)
          : ['public']
        const key = `${table}::${name.toLowerCase()}`
        policies.set(key, {
          table,
          name,
          roles,
          command,
          body: stmt.trim(),
          sourceFile: file,
        })
      }
    }
  }

  return policies
}

function findAnonHelperViolations(policies: Map<string, PolicyEntry>): PolicyEntry[] {
  const violations: PolicyEntry[] = []
  for (const entry of policies.values()) {
    const exposesAnon = entry.roles.includes('anon') || entry.roles.includes('public')
    if (exposesAnon && AUTH_ONLY_HELPERS.test(entry.body)) {
      violations.push(entry)
    }
  }
  return violations.sort((a, b) => `${a.table}::${a.name}`.localeCompare(`${b.table}::${b.name}`))
}

describe('Supabase RLS migration regression guards', () => {
  const allMigrationFiles = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort()

  it('reproduces the exact 3 offending policies prior to the Phase 6.1 fix', () => {
    const preFixFiles = allMigrationFiles.filter(
      (f) => f < '20261230154806_fix_anon_rls_admin_helper_policies.sql',
    )
    const violations = findAnonHelperViolations(replayPolicies(preFixFiles))
    expect(violations.map((v) => `${v.table}::${v.name}`)).toEqual([
      'public.opportunities::Open opportunities are public',
      'public.organization_members::Memberships of active orgs are public',
      'public.organizations::Active organizations are public',
    ])
  })

  it('ensures no effective anon/public RLS policy calls authenticated-only helper functions', () => {
    const violations = findAnonHelperViolations(replayPolicies(allMigrationFiles))
    expect(violations).toEqual([])
  })

  it('keeps public SELECT predicates scoped and preserves authenticated policies on fixed tables', () => {
    const policies = replayPolicies(allMigrationFiles)

    const orgAnon = policies.get('public.organizations::active organizations are public')
    const orgAuth = policies.get('public.organizations::active organizations are visible to members')
    expect(orgAnon?.roles).toEqual(['anon'])
    expect(orgAnon?.body).toMatch(/\bis_active\s*=\s*true\b/i)
    expect(orgAuth?.roles).toEqual(['authenticated'])
    expect(orgAuth?.body).toMatch(/public\.is_admin\(\)/i)

    const memAnon = policies.get('public.organization_members::memberships of active orgs are public')
    const memAuth = policies.get('public.organization_members::memberships of active orgs are visible to members')
    expect(memAnon?.roles).toEqual(['anon'])
    expect(memAnon?.body).toMatch(/\bo\.is_active\s*=\s*true\b/i)
    expect(memAuth?.roles).toEqual(['authenticated'])
    expect(memAuth?.body).toMatch(/public\.is_admin\(\)/i)

    const oppAnon = policies.get('public.opportunities::open opportunities are public')
    const oppAuth = policies.get('public.opportunities::open opportunities are visible to members')
    expect(oppAnon?.roles).toEqual(['anon'])
    expect(oppAnon?.body).toMatch(/\bstatus\s*=\s*'open'/i)
    expect(oppAuth?.roles).toEqual(['authenticated'])
    expect(oppAuth?.body).toMatch(/public\.is_admin\(\)/i)
    expect(oppAuth?.body).toMatch(/public\.is_org_admin\(organization_id\)/i)
  })

  it('does not add anon/public function grants or disable RLS in the Phase 6.1 migration', () => {
    const raw = fs.readFileSync(
      path.join(MIGRATIONS_DIR, '20261230154806_fix_anon_rls_admin_helper_policies.sql'),
      'utf8',
    )
    const sql = stripSqlComments(raw)
    expect(sql).not.toMatch(/\bgrant\b/i)
    expect(sql).not.toMatch(/\bdisable\s+row\s+level\s+security\b/i)
    expect(sql).not.toMatch(/\bfor\s+(insert|update|delete|all)\b/i)
    expect(sql).not.toMatch(/\bsecurity\s+definer\b/i)
  })
})
