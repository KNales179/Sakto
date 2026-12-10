import { expect, test } from '@playwright/test'
import { fakeGps, openApp, pick } from './helpers.ts'

// A ride from Perez Park to SM City Lucena, one GPS fix every ~90 m, that leaves the planned route through
// Lucena's streets for five fixes (82–236 m away from it) and rejoins it. Worked out from the pack's roads.
const RIDE: [number, number][] = [
  [121.612366, 13.92891], [121.612454, 13.929714], [121.613281, 13.929616], [121.613467, 13.930281], [121.613533, 13.931087],
  [121.613625, 13.931892], [121.614141, 13.932182], [121.614234, 13.932987], [121.614335, 13.93379], [121.614874, 13.934015],
  [121.615692, 13.933862], [121.616442, 13.934119], [121.617061, 13.934659], [121.617558, 13.935307], [121.617946, 13.936022],
  [121.618253, 13.936775], [121.619032, 13.936704], [121.61985, 13.936543], [121.620459, 13.93668], [121.620602, 13.937477],
  [121.620227, 13.938198], [121.619797, 13.938878], [121.619775, 13.939462], [121.620459, 13.939913], [121.621209, 13.940268],
  [121.62196, 13.94062], [121.6227, 13.940993], [121.62343, 13.941383], [121.624235, 13.941486], [121.625069, 13.941486],
  [121.625903, 13.941488], [121.626091, 13.940866],
]
const LEAVES_AT = 16 // the first fix off the planned route

test('a planned trip says when the ride takes a different road, and compares the fare with the plan', async ({ page }) => {
  await fakeGps(page)
  await openApp(page)
  await pick(page, 'From', 'perez park', /^Perez Park/)
  await pick(page, 'To', 'sm city', /^SM City Lucena/)
  await expect(page.getByText(/km by road/)).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Start trip' }).click()
  await expect(page.getByText(/^Planned ₱\d+\.\d\d$/)).toBeVisible()

  const send = (i: number) => page.evaluate(([lon, lat, t]) => window.__fix(lon, lat, t), [...RIDE[i], 1_765_000_000_000 + i * 10_000])
  for (let i = 0; i < LEAVES_AT; i++) await send(i)
  // Every fix so far measured (the distance has settled), and none of them is off the planned route.
  const distance = page.getByText(/^\d\.\d\d km$/)
  let last = ''
  await expect
    .poll(async () => {
      const now = (await distance.textContent()) ?? ''
      const settled = now === last && now !== '0.00 km'
      last = now
      return settled
    }, { intervals: [500] })
    .toBe(true)
  await expect(page.getByText('Different road from the plan')).toHaveCount(0)

  for (let i = LEAVES_AT; i < RIDE.length; i++) await send(i)
  // What the rider sees, and what a screen reader announces once.
  await expect(page.getByText('Different road from the plan', { exact: true })).toBeVisible()
  await expect(page.getByText('The fare follows the road taken, as measured by GPS.', { exact: true })).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: 'Different road from the plan. The fare follows the road taken' })).toHaveCount(1)

  await page.getByRole('button', { name: 'End trip' }).click()
  await expect(page.getByRole('heading', { name: 'Your ride' })).toBeVisible()
  await expect(page.getByText(/^Planned route · \d+\.\d\d km$/)).toBeVisible()
  await expect(page.getByText(/^(₱\d+\.\d\d (more|less) than planned|Same fare as planned)$/)).toBeVisible()
})

test('a meter has no plan to compare with', async ({ page }) => {
  await fakeGps(page)
  await openApp(page)
  await page.getByRole('button', { name: 'Start meter' }).click()
  await expect(page.getByText('Meter running')).toBeVisible()
  await expect(page.getByText(/^Planned ₱/)).toHaveCount(0)
  await page.evaluate(() => window.__fix(121.612366, 13.92891, 1_765_000_000_000))
  await page.getByRole('button', { name: 'Stop meter' }).click()
  await expect(page.getByRole('heading', { name: 'Your ride' })).toBeVisible()
  await expect(page.getByText(/^Planned route/)).toHaveCount(0)
})
