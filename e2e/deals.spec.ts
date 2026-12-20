import { expect, test } from './fixtures.ts'
import { choose, column, day, dollars, expectMessage, reload, row, rowAction, search, shown } from './helpers.ts'

const open = ['new', 'qualified', 'proposal', 'negotiation']

test.beforeEach(async ({ page }) => {
  await page.goto('/deals')
})

test('the table starts with the earliest close date, and marks late deals', async ({ page, api }) => {
  const deals = (await api.list('deals')).sort((a, b) => a.close_date.localeCompare(b.close_date))
  expect(await column(page, 'Close date')).toEqual(deals.slice(0, 25).map((deal) => shown(deal.close_date)))

  const late = deals.filter((deal) => open.includes(deal.stage) && deal.close_date < day())
  expect(late.length).toBeGreaterThan(0)
  let badges = 0
  for (let next = true; next; ) {
    badges += await page.getByText('Late', { exact: true }).count()
    next = await page.getByRole('button', { name: 'Next page' }).isEnabled()
    if (next) await page.getByRole('button', { name: 'Next page' }).click()
  }
  expect(badges).toBe(late.length)
})

test('sort by stage, value and expected revenue', async ({ page }) => {
  const figures = async (heading: string) =>
    (await column(page, heading)).map((text) => Number(text.replace(/\D/g, '')))
  await page.getByRole('button', { name: 'Stage' }).click()
  expect((await column(page, 'Stage'))[0]).toBe('New')
  await page.getByRole('button', { name: 'Stage' }).click()
  expect((await column(page, 'Stage'))[0]).toBe('Lost')

  for (const heading of ['Value', 'Expected revenue']) {
    await page.getByRole('button', { name: heading }).click()
    const ascending = await figures(heading)
    expect(ascending).toEqual([...ascending].sort((a, b) => a - b))
    await page.getByRole('button', { name: heading }).click()
    const descending = await figures(heading)
    expect(descending).toEqual([...descending].sort((a, b) => b - a))
  }
})

test('search finds a deal by its organization, main contact or stage', async ({ page, api }) => {
  const [deal] = await api.list('deals')
  const organization = (await api.list('organizations')).find(({ id }) => id === deal!.organization_id)!
  const contact = (await api.list('contacts')).find(({ id }) => id === deal!.contact_id)!
  await search(page, organization.name.toUpperCase())
  expect(new Set(await column(page, 'Organization'))).toEqual(new Set([organization.name]))
  await search(page, contact.name.toLowerCase())
  expect(await column(page, 'Main contact')).toContain(contact.name)
  await search(page, 'negotiation')
  expect(new Set(await column(page, 'Stage'))).toEqual(new Set(['Negotiation']))
})

test('add a deal', async ({ page, api }) => {
  await page.getByRole('button', { name: 'New deal' }).click()
  const dialog = page.getByRole('dialog', { name: 'New deal' })
  await expect(dialog.getByRole('combobox', { name: 'Main contact' })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'Close date' })).toHaveText(shown(day(30)))

  const harbor = (await api.list('organizations')).find(({ name }) => name === 'Harbor Logistics')!
  const colleagues = (await api.list('contacts')).filter((contact) => contact.organization_id === harbor.id)
  await dialog.getByLabel('Name').fill('EV chargers ×40')
  await choose(dialog, 'Organization', 'Harbor Logistics')
  await dialog.getByRole('combobox', { name: 'Main contact' }).click()
  await expect(page.getByRole('option')).toHaveCount(colleagues.length)
  await page.getByRole('option').filter({ hasText: colleagues[0]!.name }).click()
  await choose(dialog, 'Stage', 'Proposal')
  await expect(dialog.getByLabel('Probability (%)')).toHaveValue('40')
  await dialog.getByLabel('Probability (%)').fill('45')
  await dialog.getByLabel('Value (US dollars)').fill('212000')

  await dialog.getByRole('button', { name: 'Close date' }).click()
  await page.getByRole('button', { name: 'Go to the Next Month' }).click()
  await page.locator('td:not([data-outside]) button').filter({ hasText: /^15$/ }).click()
  const closeDate = await dialog.getByRole('button', { name: 'Close date' }).innerText()
  expect(closeDate).toMatch(/ 15, 20\d\d$/)

  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectMessage(page, 'EV chargers ×40 added.')
  await reload(page)
  await search(page, '×40')
  await expect(row(page, 'EV chargers ×40').getByRole('cell')).toHaveText([
    closeDate,
    'EV chargers ×40',
    'Harbor Logistics',
    colleagues[0]!.name,
    'Proposal',
    '$212,000',
    '45%',
    '$95,400',
    '',
  ])
})

test('edit a deal, and win it from its form', async ({ page, api }) => {
  const contacts = await api.list('contacts')
  const isCustomer = (id: number | null) => contacts.find((contact) => contact.id === id)!.status === 'customer'
  const names = (await api.list('deals')).map(({ name }) => name)
  const deal = (await api.list('deals')).find(
    ({ name, stage, contact_id }) =>
      open.includes(stage) && !isCustomer(contact_id) && names.filter((other) => other === name).length === 1,
  )!
  const contact = contacts.find(({ id }) => id === deal.contact_id)!

  await search(page, deal.name)
  await rowAction(page, 'Edit', deal.name)
  const dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await dialog.getByLabel('Value (US dollars)').fill('$250,000')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectMessage(page, `${deal.name} saved.`)
  await expect(row(page, deal.name).getByRole('cell').nth(5)).toHaveText('$250,000')
  await expect(row(page, deal.name).getByRole('cell').nth(7)).toHaveText(dollars(2500 * deal.probability))

  await rowAction(page, 'Edit', deal.name)
  await choose(dialog, 'Stage', 'Won')
  await expect(dialog.getByRole('button', { name: 'Close date' })).toHaveText(shown(day()))
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectMessage(
    page,
    `${deal.name} saved. Moved to Won. ${contact.name} is now a customer. The close date is now ${shown(day())}.`,
  )

  await reload(page)
  await search(page, deal.name)
  const cells = row(page, deal.name).getByRole('cell')
  await expect(cells.nth(0)).toHaveText(shown(day()))
  await expect(cells.nth(4)).toHaveText('Won')
  await expect(cells.nth(6)).toHaveText('100%')
})

test('a won deal that is reopened keeps its close date, and a new one can be set', async ({ page, api }) => {
  const deals = await api.list('deals')
  const deal = deals.find(
    ({ name, stage, close_date }) =>
      stage === 'won' && close_date < day(-2) && deals.filter((other) => other.name === name).length === 1,
  )!
  await search(page, deal.name)
  await rowAction(page, 'Edit', deal.name)
  const dialog = page.getByRole('dialog', { name: 'Edit deal' })
  await choose(dialog, 'Stage', 'Negotiation')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectMessage(page, `${deal.name} saved. Moved to Negotiation.`)
  await expect(row(page, deal.name).getByRole('cell').first()).toHaveText(`${shown(deal.close_date)}Late`)

  await rowAction(page, 'Edit', deal.name)
  await dialog.getByRole('button', { name: 'Close date' }).click()
  for (let month = deal.close_date.slice(0, 7); month <= day().slice(0, 7); ) {
    await page.getByRole('button', { name: 'Go to the Next Month' }).click()
    const next = new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 1)
    month = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`
  }
  await page.locator('td:not([data-outside]) button').filter({ hasText: /^20$/ }).click()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expect(row(page, deal.name).getByText('Late')).toHaveCount(0)
})

test('delete a deal and its activities', async ({ page, api }) => {
  const activities = await api.list('activities')
  const deals = await api.list('deals')
  const deal = deals.find(({ name }) => deals.filter((other) => other.name === name).length === 1)!
  const its = activities.filter((activity) => activity.deal_id === deal.id).length

  await search(page, deal.name)
  await rowAction(page, 'Delete', deal.name)
  const dialog = page.getByRole('alertdialog', { name: `Delete ${deal.name}?` })
  await expect(dialog).toContainText(`Its ${its} activities, stage changes included, will be deleted.`)
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expectMessage(page, `${deal.name} deleted.`)
  await reload(page)
  await expect(page.getByRole('status')).toHaveText(`1–25 of ${deals.length - 1}`)
  expect(await api.list('activities')).toHaveLength(activities.length - its)
})
