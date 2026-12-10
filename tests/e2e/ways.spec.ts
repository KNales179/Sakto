import { expect, test } from '@playwright/test'
import { fakeGps, openApp, pick } from './helpers.ts'

test('a trip lists the roads the driver may take; picking one prices it and plans the trip on it', async ({ page }) => {
  await fakeGps(page)
  await openApp(page)
  await pick(page, 'From', 'perez park', /^Perez Park/)
  await pick(page, 'To', 'sm city', /^SM City Lucena/)

  const group = page.getByRole('group', { name: 'Roads the driver may take' })
  const ways = group.getByRole('radio')
  await expect(ways.first()).toBeChecked({ timeout: 30_000 })
  expect(await ways.count()).toBeGreaterThanOrEqual(2)
  // Each says which road, how far, and what it costs.
  const rows = group.locator('label')
  for (const text of await rows.allTextContents()) expect(text).toMatch(/^via .+\d+\.\d\d km.*₱\d+\.\d\d$/)

  const [, km, fare] = (await rows.nth(1).textContent())!.match(/(\d+\.\d\d) km.*(₱\d+\.\d\d)$/)!
  await rows.nth(1).click()
  await expect(ways.nth(1)).toBeChecked()
  await expect(ways.first()).not.toBeChecked()
  await expect(page.getByText(`per passenger · ${km} km by road`)).toBeVisible()

  // The list is priced with the card's switches.
  await page.getByRole('radio', { name: 'Special trip' }).click()
  for (const text of await rows.allTextContents()) expect(Number(text.match(/₱(\d+)\.\d\d$/)![1])).toBeGreaterThanOrEqual(60)
  await page.getByRole('radio', { name: 'Regular' }).click()

  await page.getByRole('button', { name: 'Start trip' }).click()
  await expect(page.getByText(`Planned ${fare}`)).toBeVisible()
})

test('the keyboard can move between the roads', async ({ page }) => {
  await openApp(page)
  await pick(page, 'From', 'perez park', /^Perez Park/)
  await pick(page, 'To', 'sm city', /^SM City Lucena/)
  const ways = page.getByRole('group', { name: 'Roads the driver may take' }).getByRole('radio')
  await expect(ways.first()).toBeChecked({ timeout: 30_000 })
  await ways.first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(ways.nth(1)).toBeChecked()
  await expect(ways.nth(1)).toBeFocused()
})

for (const viewport of [{ width: 360, height: 740 }, { width: 400, height: 860 }]) {
  test.describe(`on a ${viewport.width}×${viewport.height} screen`, () => {
    test.use({ viewport })
    test('the map frames every road and its fare tag above the sheet', async ({ page }) => {
      await openApp(page)
      await pick(page, 'From', 'perez park', /^Perez Park/)
      await pick(page, 'To', 'sm city', /^SM City Lucena/)
      await expect(page.getByRole('group', { name: 'Roads the driver may take' }).getByRole('radio').first()).toBeChecked({ timeout: 30_000 })
      await page.waitForTimeout(1600) // the camera's move to frame the roads
      const { marks, sheetTop } = await page.evaluate(() => ({
        marks: [...document.querySelectorAll('.maplibregl-marker')].map((m) => {
          const b = m.getBoundingClientRect()
          return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
        }),
        sheetTop: [...document.querySelectorAll('div')].find((d) => d.className.includes('max-h-['))!.getBoundingClientRect().top,
      }))
      expect(marks.length).toBeGreaterThanOrEqual(4) // start, end, and a tag on each road
      for (const m of marks) {
        expect(m.y).toBeLessThan(sheetTop)
        expect(m.x).toBeGreaterThan(0)
        expect(m.x).toBeLessThan(viewport.width)
      }
    })
  })
}
