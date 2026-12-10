import { expect, test } from '@playwright/test'
import { field, openApp, pick } from './helpers.ts'

test('first open downloads Lucena, then everything works with the network off', async ({ page, context }) => {
  await openApp(page)
  await page.waitForFunction(() => navigator.serviceWorker?.controller !== null, null, { timeout: 30_000 })

  const outside: string[] = []
  const origin = new URL(page.url()).origin
  page.on('request', (r) => {
    if (!r.url().startsWith(origin) && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) outside.push(r.url())
  })

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText('Where to?')).toBeVisible({ timeout: 30_000 })
  await pick(page, 'From', 'perez park', /^Perez Park/)
  await pick(page, 'To', 'sm city', /^SM City Lucena/)
  await expect(page.getByText(/km by road/)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/^₱\d+\.\d\d$/).first()).toBeVisible()
  await expect(page.getByText(/charged as \d+ km/)).toBeVisible()
  expect(outside).toEqual([])
})

test('the first download says what it brings and why, and ticks off each part', async ({ page }) => {
  await page.goto('/app')
  await page.getByTestId('splash').click()
  await page.getByRole('button', { name: 'English' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'Get Lucena on your phone' })).toBeVisible()
  await expect(page.getByText(/fares, routes and search work with no signal or load/)).toBeVisible()
  const parts = page.getByRole('list', { name: 'In this download' }).getByRole('listitem')
  await expect(parts).toHaveText([/^Map of Lucena/, /^Roads/, /^Places to search/, /^Fare table.*City Ordinance No\. 2914, s\. 2025/, /^City limits/])
  await expect(parts.filter({ hasText: 'Downloaded' })).toHaveCount(5, { timeout: 60_000 })
  await expect(page.getByText('Lucena is ready offline')).toBeVisible()
})

test('search says what and where each place is, and the keyboard can pick one', async ({ page }) => {
  await openApp(page)
  await pick(page, 'From', 'perez park', /^Perez Park/)

  const to = field(page, 'To')
  await to.click()
  await to.fill('jollibee')
  const options = page.getByRole('option')
  await expect(options.first()).toBeVisible()
  // Every branch says what it is and where, and how far it is from the start of the ride.
  for (const text of await options.allTextContents()) expect(text).toMatch(/^Jollibee.*Fast food · .+\d+(\.\d)? k?m$/)

  await to.press('ArrowDown')
  await to.press('ArrowDown')
  await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(to).toHaveAttribute('aria-activedescendant', (await options.nth(1).getAttribute('id'))!)
  await to.press('Enter')
  await expect(options).toHaveCount(0)
  // The field keeps the branch, so the rider can see which Jollibee they picked.
  await expect(to).toHaveValue(/^Jollibee.*, .+/)
  await expect(page.getByText(/km by road/)).toBeVisible({ timeout: 30_000 })

  await to.click()
  await to.fill('qqzzxx')
  await expect(page.getByText('No places match “qqzzxx”')).toBeVisible()
  await expect(page.getByText('Try another spelling, or tap the spot on the map.')).toBeVisible()
  await to.press('Escape')
  await expect(page.getByText('No places match')).toHaveCount(0)
})

test('the installed app skips the public page', async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.matchMedia.bind(window)
    window.matchMedia = (q: string) => (q === '(display-mode: standalone)' ? ({ matches: true, media: q, addEventListener() {}, removeEventListener() {} } as unknown as MediaQueryList) : real(q))
  })
  await page.goto('/')
  await expect(page).toHaveURL(/\/app$/)
})

test('in a browser, / is the public page', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('tricycle fare in Lucena')
  // The disclaimer says Sakto isn't the city's or TFRO's app.
  await expect(page.getByText(/isn't made by, or connected with, the City Government of Lucena or TFRO/)).toBeVisible()
})

test('the splash plays once per session', async ({ page }) => {
  await page.goto('/app')
  await expect(page.getByTestId('splash')).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('splash')).toHaveCount(0)
})

test('nobody who asks for less motion sees the splash', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/app')
  await expect(page.getByText('Choose your language')).toBeVisible()
  await expect(page.getByTestId('splash')).toHaveCount(0)
})
