import { expect, test } from '@playwright/test'

const PUBLIC_ROUTES = [
  '/',
  '/community',
  '/members',
  '/projects',
  '/achievements',
  '/events',
  '/learn',
  '/mentorship',
  '/opportunities',
  '/organizations',
  '/about',
  '/collaborate',
  '/guidelines',
  '/privacy',
  '/terms',
]

const AUTH_GATED_ROUTES = [
  { path: '/app/home', expectedText: /sign in/i },
  { path: '/app/saved', expectedText: /sign in/i },
  { path: '/app/notifications', expectedText: /sign in/i },
  { path: '/app/verification', expectedText: /sign in/i },
  { path: '/admin', expectedText: /sign in|restricted|access/i },
]

test.describe('Public routes smoke check', () => {
  for (const route of PUBLIC_ROUTES) {
    test(`loads ${route} cleanly without errors or horizontal overflow`, async ({ page }) => {
      const pageErrors: string[] = []
      page.on('pageerror', (err) => pageErrors.push(err.message))

      await page.goto(route, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main')).toBeVisible()
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 10_000 })

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow, `Horizontal overflow on ${route} (${overflow}px)`).toBeLessThanOrEqual(2)
      expect(pageErrors, `Uncaught errors on ${route}: ${pageErrors.join(' | ')}`).toEqual([])
    })
  }
})

test.describe('Global Search modal', () => {
  test('opens with Ctrl+K and closes with Escape', async ({ page }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('h1').first()).toBeVisible()

    await page.keyboard.press('Control+k')
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog.locator('input')).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })
})

test.describe('Auth-gated routes when signed out', () => {
  for (const { path, expectedText } of AUTH_GATED_ROUTES) {
    test(`${path} displays clean unauthenticated state`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main')).toContainText(expectedText, { timeout: 10_000 })
    })
  }
})

test('legacy hash route redirects cleanly', async ({ page }) => {
  await page.goto('/#/dsa', { waitUntil: 'domcontentloaded' })
  await expect(page).toHaveURL(/\/learn$/)
})
