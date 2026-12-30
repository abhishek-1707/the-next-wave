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

test('unknown URL renders the 404 page with recovery links', async ({ page }) => {
  await page.goto('/this-page-does-not-exist-xyz', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: /page not found/i })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('link', { name: /back to home/i })).toBeVisible()
})

test('legacy hash route redirects cleanly', async ({ page }) => {
  await page.goto('/#/dsa', { waitUntil: 'domcontentloaded' })
  await expect(page).toHaveURL(/\/learn$/)
})

test('mobile navigation drawer opens and closes cleanly', async ({ page, isMobile }) => {
  test.skip(!isMobile && (page.viewportSize()?.width ?? 1280) > 860, 'Mobile drawer only renders at <=860px')
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const menuBtn = page.getByRole('button', { name: /toggle navigation menu/i })
  await expect(menuBtn).toBeVisible()
  await menuBtn.click()
  await expect(menuBtn).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.mobile-drawer.open')).toBeVisible()
  await menuBtn.click()
  await expect(menuBtn).toHaveAttribute('aria-expanded', 'false')
})

test('community and learn pages show interactive filter controls', async ({ page }) => {
  await page.goto('/learn', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('tab', { name: /^All$/i })).toBeVisible({ timeout: 10_000 })

  await page.goto('/community', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 10_000 })
  await expect(page.getByRole('link', { name: /sign in/i }).first()).toBeVisible()
})

test('dark-default theme toggle switches data-theme cleanly', async ({ page, isMobile }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  const html = page.locator('html')
  await expect(html).toHaveAttribute('data-theme', 'dark')

  if (isMobile || (page.viewportSize()?.width ?? 1280) <= 860) {
    await page.getByRole('button', { name: /toggle navigation menu/i }).click()
  }
  await page.getByRole('button', { name: /switch to light theme/i }).first().click()
  await expect(html).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: /switch to dark theme/i }).first().click()
  await expect(html).toHaveAttribute('data-theme', 'dark')
})

test('global Living Digital Atmosphere replaces legacy mesh, persists across nav, and stays static under reduced motion', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  await page.goto('/', { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.nw-ascii-canvas')
  expect(await page.locator('.open-hero-webgl-layer, .hero-css-fallback').count()).toBe(0)
  await page.evaluate(() => {
    ;(window as Window & { __nwTestCanvas?: Element | null }).__nwTestCanvas =
      document.querySelector('.nw-ascii-canvas')
  })
  await page.getByRole('link', { name: 'Members' }).first().click()
  await expect(page).toHaveURL(/\/members$/)
  const persisted = await page.evaluate(
    () =>
      document.querySelector('.nw-ascii-canvas') ===
      (window as Window & { __nwTestCanvas?: Element | null }).__nwTestCanvas,
  )
  expect(persisted).toBe(true)
  await page.goto('/signin', { waitUntil: 'domcontentloaded' })
  expect(await page.locator('.hero-css-fallback').count()).toBe(0)
  await ctx.close()

  const rmCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const rmPage = await rmCtx.newPage()
  await rmPage.goto('/about', { waitUntil: 'domcontentloaded' })
  await rmPage.waitForSelector('.nw-ascii-canvas')
  await rmPage.evaluate(() => document.fonts?.ready)
  await rmPage.waitForTimeout(350)
  const snapA = await rmPage.evaluate(() => (document.querySelector('.nw-ascii-canvas') as HTMLCanvasElement)?.toDataURL('image/png') ?? '')
  await rmPage.mouse.move(480, 320, { steps: 3 })
  await rmPage.mouse.click(480, 320)
  await rmPage.waitForTimeout(450)
  const snapB = await rmPage.evaluate(() => (document.querySelector('.nw-ascii-canvas') as HTMLCanvasElement)?.toDataURL('image/png') ?? '')
  expect(snapA.length).toBeGreaterThan(2000)
  expect(snapA).toBe(snapB)
  await rmCtx.close()
})
