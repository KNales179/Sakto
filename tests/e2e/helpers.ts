import { expect, type Page } from '@playwright/test'

export const field = (page: Page, name: 'From' | 'To') => page.getByRole('combobox', { name, exact: true })

export async function pick(page: Page, name: 'From' | 'To', query: string, place: RegExp) {
  const input = field(page, name)
  await input.click()
  await input.fill(query)
  await page.getByRole('option', { name: place }).first().click()
}

/** Downloads Lucena on a fresh browser and opens the map. The welcome card is skipped unless the test wants it. */
export async function openApp(page: Page, tour: 'skip' | 'keep' = 'skip') {
  await page.goto('/app')
  await page.getByTestId('splash').click() // a tap skips the splash
  await expect(page.getByTestId('splash')).toHaveCount(0)
  await page.getByRole('button', { name: 'English' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Lucena is ready offline')).toBeVisible({ timeout: 60_000 })
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  if (tour === 'skip') await page.getByRole('button', { name: 'Skip for now' }).click()
  await expect(page.getByText('Where to?')).toBeVisible({ timeout: 30_000 })
}

declare global {
  interface Window {
    /** Test-only: sends a GPS fix to every watchPosition callback. */
    __fix(lon: number, lat: number, t: number): void
  }
}

/** Replaces the browser's GPS with one the test drives through `window.__fix`. */
export async function fakeGps(page: Page) {
  await page.addInitScript(() => {
    const watchers = new Map<number, PositionCallback>()
    let next = 1
    const geolocation = {
      getCurrentPosition() {},
      watchPosition(ok: PositionCallback) {
        watchers.set(next, ok)
        return next++
      },
      clearWatch(id: number) {
        watchers.delete(id)
      },
    }
    Object.defineProperty(navigator, 'geolocation', { value: geolocation, configurable: true })
    window.__fix = (lon, lat, t) => {
      const coords = { longitude: lon, latitude: lat, accuracy: 8, altitude: null, altitudeAccuracy: null, heading: null, speed: null }
      for (const ok of watchers.values()) ok({ coords, timestamp: t } as GeolocationPosition)
    }
  })
}
