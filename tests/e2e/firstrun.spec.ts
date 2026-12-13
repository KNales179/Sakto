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

test('the fare sheet opens and folds under the finger, settles on a size, and keeps it', async ({ page }) => {
  await openApp(page)
  await pick(page, 'From', 'perez park', /^Perez Park/)
  await pick(page, 'To', 'sm city', /^SM City Lucena/)
  await expect(page.getByText(/km by road/)).toBeVisible({ timeout: 30_000 })
  const handle = page.locator('[data-tour="handle"]')
  const details = page.locator('[data-tour="details"]')
  const fields = page.locator('[data-tour="fields"]')
  const press = async () => {
    // The card may still be resizing from the last drag: press where the bar ends up, as a finger would.
    let last = -1
    await expect.poll(async () => {
      const y = (await handle.boundingBox())!.y
      const still = Math.abs(y - last) < 0.5
      last = y
      return still
    }, { intervals: [120] }).toBe(true)
    const box = (await handle.boundingBox())!
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    return { x, y }
  }
  const dragBy = async (dy: number) => {
    const { x, y } = await press()
    for (let i = 1; i <= 10; i++) await page.mouse.move(x, y + (dy * i) / 10)
    await page.waitForTimeout(150) // stop before letting go, so it's a drag, not a flick
    await page.mouse.up()
  }
  const height = async (l: typeof fields) => (await l.evaluate((e) => e.parentElement!.getBoundingClientRect().height))
  const full = async (fold: 'fields' | 'details') => page.locator(`[data-fold="${fold}"] > div`).evaluate((e) => e.scrollHeight)
  const fieldsH = await full('fields'), detailsH = await full('details')

  // Full: details and From/To show.
  await expect(details).toHaveAttribute('aria-expanded', 'true')
  await expect(handle).toHaveAccessibleName('Show less')

  // Drag down past the part of the details you can see (the sheet may be at its height limit, the rest scrolled
  // away): they fold, From and To stay.
  const seen = await page.locator('[data-fold="details"]').evaluate((d) => {
    const sheet = document.querySelector('[data-tour="handle"]')!.parentElement!
    const col = sheet.lastElementChild!
    const after = col.getBoundingClientRect().bottom + parseFloat(getComputedStyle(sheet).paddingBottom) - d.getBoundingClientRect().bottom
    return Math.min(d.getBoundingClientRect().height, sheet.getBoundingClientRect().bottom - after - d.getBoundingClientRect().top)
  })
  await dragBy(seen * 0.8)
  await expect(details).toHaveAttribute('aria-expanded', 'false')
  await expect.poll(() => height(fields)).toBeGreaterThan(40)

  // Down again past From and To: only the fare is left.
  await dragBy(fieldsH * 0.8)
  await expect(handle).toHaveAccessibleName('Show everything')
  await expect.poll(() => height(fields)).toBeLessThan(1)
  await expect(page.getByText(/^₱\d+\.\d\d$/).first()).toBeVisible()
  await expect(page.getByText(/km by road/)).toBeVisible()

  // It stays that small next time.
  await page.reload()
  await pick(page, 'From', 'perez park', /^Perez Park/)
  await pick(page, 'To', 'sm city', /^SM City Lucena/)
  await expect(page.locator('[data-tour="handle"]')).toHaveAccessibleName('Show everything', { timeout: 30_000 })

  // Mid-drag, before letting go, the sheet has already grown and From and To are opening.
  const { x, y } = await press()
  for (let i = 1; i <= 6; i++) await page.mouse.move(x, y - (fieldsH * 0.6 * i) / 6)
  await expect.poll(() => height(fields)).toBeGreaterThan(fieldsH * 0.4)
  await expect.poll(async () => { const box = (await handle.boundingBox())!; return box.y + box.height / 2 }).toBeLessThan(y - fieldsH * 0.4)
  // Carry on up past the details and let go: everything shows.
  for (let i = 1; i <= 6; i++) await page.mouse.move(x, y - fieldsH * 0.6 - ((fieldsH * 0.4 + detailsH * 0.8) * i) / 6)
  await page.waitForTimeout(150)
  await page.mouse.up()
  // The arrow keys step too.
  await expect(details).toHaveAttribute('aria-expanded', 'true')
  await handle.focus()
  await page.keyboard.press('ArrowDown')
  await expect(details).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('ArrowUp')
  await expect(details).toHaveAttribute('aria-expanded', 'true')
})

test('the language choice says Tagalog', async ({ page }) => {
  await page.goto('/app')
  await page.getByTestId('splash').click()
  await expect(page.getByRole('button', { name: 'Tagalog' })).toBeVisible()
})

test("after an update, What's new shows once, and Settings lists every update with the version", async ({ page }) => {
  await openApp(page)
  // This phone last saw the first release's notes: the next open is "after an update".
  await page.evaluate(() => localStorage.setItem('sakto.seenVersion', '1.0.0'))
  await page.reload()
  const news = page.getByRole('dialog', { name: /^What's new · v\d+\.\d+\.\d+$/ })
  await expect(news).toBeVisible({ timeout: 30_000 })
  await expect(news).toContainText('v1.1.0') // everything missed, not just the newest
  await expect(news).not.toContainText('v1.0.0')
  await page.getByRole('button', { name: 'Got it' }).click()
  await expect(news).toHaveCount(0)

  await page.reload()
  await expect(page.getByText('Where to?')).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(800)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByText(/^Sakto \d+\.\d+\.\d+ · built/)).toBeVisible()
  await page.getByRole('button', { name: "What's new →" }).click()
  const all = page.getByRole('dialog', { name: "What's new" })
  await expect(all).toContainText('v1.0.0')
  await expect(all).toContainText('Sakto is here')
})
