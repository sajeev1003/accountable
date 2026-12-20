/** The steps that several tests share. */
import { expect, type Locator, type Page } from '@playwright/test'

/** Today on this computer, such as "2026-12-18", or another day counted from it. */
export function day(fromToday = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + fromToday)
  const part = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}`
}

/** A day as the screens show it, such as "Dec 18, 2026". */
export function shown(date: string): string {
  const [year, month, dayOfMonth] = date.split('-').map(Number)
  return new Date(year!, month! - 1, dayOfMonth).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function dollars(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`
}

/** Goes to a section by its link in the rail, and waits for it to open. */
export async function openSection(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name }).click()
  await expect(page).toHaveTitle(`${name} | Accountable`)
}

/** The table's row for a record. */
export function row(page: Page, name: string): Locator {
  return page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) })
}

/** What's in one column of the rows on screen, such as every name. */
export async function column(page: Page, heading: string): Promise<string[]> {
  await expect(page.getByRole('table')).toBeVisible()
  const headings = await page.getByRole('columnheader').allInnerTexts()
  const index = headings.findIndex((text) => text.trim() === heading)
  expect(index, `The table should have a "${heading}" column`).toBeGreaterThanOrEqual(0)
  return page.locator(`tbody tr td:nth-child(${index + 1})`).allInnerTexts()
}

/** Chooses from a searchable picker or a plain list of options. */
export async function choose(within: Page | Locator, field: string, option: string) {
  const page = 'page' in within ? within.page() : within
  await within.getByRole('combobox', { name: field }).click()
  await page.getByRole('option').filter({ hasText: option }).first().click()
}

/** Picks a day near today from a date field's calendar. Tomorrow may be in the next month, whose first days show too. */
export async function chooseDay(page: Page, field: string, date: string) {
  await page.getByRole('button', { name: field }).click()
  await page.locator(`[data-day="${date}"] button`).first().click()
}

/** Picks Edit or Delete from a row's menu. */
export async function rowAction(page: Page, action: 'Edit' | 'Delete', name: string) {
  await row(page, name).getByRole('button', { name: `Actions for ${name}` }).click()
  await page.getByRole('menuitem', { name: `${action} ${name}` }).click()
}

export async function search(page: Page, text: string) {
  await page.getByRole('searchbox').fill(text)
}

/** Waits for the message that confirms a change. */
export async function expectMessage(page: Page, text: string) {
  await expect(page.getByRole('region', { name: /Notifications/ }).getByText(text)).toBeVisible()
}

/** A change that's still there after a reload was really saved. */
export async function reload(page: Page) {
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

/** The text that the browser logs when a request fails, which a test of failing has to allow. */
export const requestFailed = /Failed to load resource/

/** Makes every change fail, as if Accountable had stopped, until the returned function is called. */
export async function breakSaving(page: Page): Promise<() => Promise<void>> {
  const pattern = '**/api/**'
  await page.route(pattern, (route) => (route.request().method() === 'GET' ? route.continue() : route.abort()))
  return () => page.unroute(pattern)
}
