import { expect, test, type Locator, type Page } from '@playwright/test'
import { openApp } from './helpers.ts'

// Credit, disclaimer and "Report & feedback": on the public page for visitors, and in Settings for the installed app
// (which never shows the public page).
const YEAR = new Date().getFullYear()

async function mail(link: Locator) {
  const href = (await link.getAttribute('href')) ?? ''
  const [to, query] = href.slice('mailto:'.length).split('?')
  const q = new URLSearchParams(query)
  return { to, subject: q.get('subject') ?? '', body: q.get('body') ?? '' }
}

async function sendReport(page: Page, scope: Locator, kind: string, message: string) {
  // Riders tap the row; the radio inside it is visually hidden.
  await scope.locator('label').filter({ hasText: kind }).click()
  await expect(scope.getByRole('radio', { name: kind })).toBeChecked()
  await scope.getByRole('textbox', { name: 'Your message' }).fill(message)
  return mail(scope.getByRole('link', { name: 'Send by email' }))
}

test('the public page credits IBell, has the disclaimer, more to read, and a way to report', async ({ page }) => {
  await page.goto('/')
  const footer = page.getByRole('contentinfo')
  await expect(footer).toContainText('Built by IBell (Ivhel)')
  await expect(footer.getByRole('link', { name: /Portfolio/ })).toHaveAttribute('href', 'https://nales-portfolio-v2.vercel.app/')
  await expect(footer.getByRole('link', { name: 'ibelldev179@gmail.com' })).toHaveAttribute('href', 'mailto:ibelldev179@gmail.com')
  await expect(footer).toContainText(`© ${YEAR} IBell. All rights reserved.`)

  await expect(page.getByRole('heading', { name: 'Disclaimer' })).toBeVisible()
  await expect(page.getByText(/isn't made by, or connected with, the City Government of Lucena/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'What Sakto can do' })).toBeVisible()
  await expect(page.getByText('Regular or special trip?')).toBeVisible()
  await expect(page.locator('details')).toHaveCount(8)

  const form = page.getByRole('region', { name: 'Report & feedback' })
  const m = await sendReport(page, form, 'Wrong fare', 'Perez Park to SM: Sakto said ₱25, I paid ₱40')
  expect(m.to).toBe('ibelldev179@gmail.com')
  expect(m.subject).toBe('Sakto: Wrong fare')
  expect(m.body.startsWith('Perez Park to SM: Sakto said ₱25, I paid ₱40\r\n')).toBe(true)
  expect(m.body).toContain('App version: ')
})

test('Settings has the credit, the disclaimer and a report form that carries the app and map version', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await openApp(page)
  await page.getByRole('button', { name: 'Settings' }).click()

  await expect(page.getByText('Built by IBell (Ivhel)')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Disclaimer' })).toBeVisible()
  await expect(page.getByText(`© ${YEAR} IBell. All rights reserved.`)).toBeVisible()

  const form = page.getByRole('region', { name: 'Report & feedback' })
  const m = await sendReport(page, form, 'Road missing or wrong', 'Enriquez Street is one-way going east')
  expect(m.subject).toBe('Sakto: Road missing or wrong')
  expect(m.body).toContain('Enriquez Street is one-way going east')
  expect(m.body).toContain('Lucena map: v1')
  expect(m.body).toContain('Language: en')

  // No email app on this phone? The address can be copied.
  await form.getByRole('button', { name: 'Copy email address' }).click()
  await expect(form.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('ibelldev179@gmail.com')
})
