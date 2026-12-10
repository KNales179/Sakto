import { expect, test } from '@playwright/test'
import { openApp, pick } from './helpers.ts'

test('the download waits for Start before opening the map', async ({ page }) => {
  await page.goto('/app')
  await page.getByTestId('splash').click()
  await page.getByRole('button', { name: 'English' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Lucena is ready offline')).toBeVisible({ timeout: 60_000 })
  await page.waitForTimeout(1500) // it used to jump to the map on its own after 0.9 s
  await expect(page.getByText('Where to?')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Start', exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await expect(page.getByText('Where to?')).toBeVisible({ timeout: 30_000 })
})

test('the welcome card offers the tour once, the tour steps through, and Settings replays it', async ({ page }) => {
  await openApp(page, 'keep')
  await expect(page.getByRole('dialog', { name: 'Welcome to Sakto' })).toBeVisible()
  await page.getByRole('button', { name: 'Take the tour' }).click()
  const bubble = page.getByRole('dialog', { name: 'A quick look around' })
  await expect(bubble).toBeVisible()
  await expect(bubble).toContainText(/1 of \d/)
  const next = page.getByRole('button', { name: 'Next' })
  while (await next.isVisible()) await next.click()
  await expect(page.getByRole('dialog', { name: "You're all set" })).toBeVisible()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.reload()
  await expect(page.getByText('Where to?')).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(800)
  await expect(page.getByRole('dialog', { name: 'Welcome to Sakto' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Take the tour again' }).click()
  await expect(page.getByRole('dialog', { name: 'A quick look around' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'A quick look around' })).toHaveCount(0)
})

test('the map starts flat, and the tilt choice is remembered', async ({ page }) => {
  await openApp(page)
  const tilt = page.getByRole('button', { name: 'Tilt the map' })
  await expect(tilt).toHaveAttribute('aria-pressed', 'false')
  await tilt.click()
  await expect(tilt).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Tilt the map' })).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 })
})

test('fare details fold down to the fare and distance, and stay folded', async ({ page }) => {
  await openApp(page)
  await pick(page, 'From', 'perez park', /^Perez Park/)
  await pick(page, 'To', 'sm city', /^SM City Lucena/)
  await expect(page.getByText(/km by road/)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('First 2 km')).toBeVisible()
  const toggle = page.getByRole('button', { name: 'Hide details' })
  const region = page.locator(`#${await toggle.getAttribute('aria-controls')}`)
  await toggle.click()
  await expect(page.getByRole('button', { name: 'Details', exact: true })).toHaveAttribute('aria-expanded', 'false')
  await expect.poll(async () => (await region.boundingBox())?.height).toBeLessThan(1)
  await expect(region).toHaveAttribute('inert')
  await expect(page.getByText(/^₱\d+\.\d\d$/).first()).toBeVisible()
  await expect(page.getByText(/km by road/)).toBeVisible()
  await page.reload()
  await pick(page, 'From', 'perez park', /^Perez Park/)
  await pick(page, 'To', 'sm city', /^SM City Lucena/)
  await expect(page.getByRole('button', { name: 'Details', exact: true })).toHaveAttribute('aria-expanded', 'false', { timeout: 30_000 })
})

test('the language choice says Tagalog', async ({ page }) => {
  await page.goto('/app')
  await page.getByTestId('splash').click()
  await expect(page.getByRole('button', { name: 'Tagalog' })).toBeVisible()
})
