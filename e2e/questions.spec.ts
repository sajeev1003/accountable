import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { column, dollars, row } from './helpers.ts'

/**
 * Criterion 9: someone new, with only the sample data, finds each answer within two clicks of the dashboard.
 * Every click goes through `click`, which counts them.
 */
let clicks = 0

async function click(page: Page, role: 'link' | 'button', name: string | RegExp) {
  clicks += 1
  expect(clicks, 'Clicks from the dashboard').toBeLessThanOrEqual(2)
  await page.getByRole(role, { name, exact: typeof name === 'string' }).first().click()
}

test.beforeEach(async ({ page }) => {
  clicks = 0
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Follow-ups' })).toBeVisible()
})

test('which companies do we deal with?', async ({ page, api }) => {
  await click(page, 'link', 'Organizations')
  await expect(page).toHaveTitle('Organizations | Accountable')
  const names = (await api.list('organizations')).map(({ name }) => name).sort((a, b) => a.localeCompare(b, 'en'))
  expect(await column(page, 'Name')).toEqual(names.slice(0, 25))
})

test('who are our contacts?', async ({ page, api }) => {
  await click(page, 'link', 'Contacts')
  await expect(page).toHaveTitle('Contacts | Accountable')
  const contacts = await api.list('contacts')
  const [first] = await column(page, 'Name')
  const contact = contacts.find(({ name }) => name === first)!
  await expect(row(page, contact.name)).toContainText(contact.email!)
})

test("what's in the pipeline?", async ({ page, api }) => {
  const open = (await api.list('deals')).filter(({ stage }) => stage !== 'won' && stage !== 'lost')
  const value = dollars(open.reduce((sum, deal) => sum + deal.value, 0))
  await expect(page.getByText(value, { exact: true })).toBeVisible()
  await click(page, 'link', 'Pipeline')
  for (const name of ['New', 'Qualified', 'Proposal', 'Negotiation']) {
    await expect(page.getByRole('region', { name, exact: true }).getByRole('listitem').first()).toBeVisible()
  }
})

test('what happened last with a customer?', async ({ page, api }) => {
  const customers = new Set((await api.list('contacts')).filter(({ status }) => status === 'customer').map(({ name }) => name))
  await click(page, 'link', 'Contacts')
  await expect(page).toHaveTitle('Contacts | Accountable')
  const customer = (await column(page, 'Name')).find((name) => customers.has(name))!
  await click(page, 'link', customer)
  await expect(page.getByRole('heading', { level: 1, name: customer })).toBeVisible()
  const newest = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem').first()
  await expect(newest.getByRole('time')).toBeInViewport()
})

test('what needs doing next?', async ({ page }) => {
  const followUps = page.getByRole('region', { name: 'Follow-ups' })
  await expect(followUps.getByRole('listitem').first()).toContainText('overdue')
  await expect(followUps.getByText('Today', { exact: true }).first()).toBeVisible()
  await click(page, 'button', /more follow-ups/)
  await expect(followUps.getByRole('listitem')).toHaveCount(16)
})
