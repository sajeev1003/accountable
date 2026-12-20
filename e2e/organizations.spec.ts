import { expect, test } from './fixtures.ts'
import {
  breakSaving,
  column,
  dollars,
  expectMessage,
  openSection,
  reload,
  requestFailed,
  row,
  rowAction,
  search,
} from './helpers.ts'

const open = ['new', 'qualified', 'proposal', 'negotiation']

test.beforeEach(async ({ page }) => {
  await page.goto('/organizations')
})

test('the table shows every organization, by name, with its own figures', async ({ page, api }) => {
  const [organizations, contacts, deals] = [
    await api.list('organizations'),
    await api.list('contacts'),
    await api.list('deals'),
  ]
  expect(await column(page, 'Name')).toEqual(organizations.map(({ name }) => name).sort((a, b) => a.localeCompare(b)))
  for (const { id, name } of organizations) {
    const its = deals.filter((deal) => deal.organization_id === id && open.includes(deal.stage))
    const cells = row(page, name).getByRole('cell')
    await expect(cells.nth(3)).toHaveText(String(contacts.filter((contact) => contact.organization_id === id).length))
    await expect(cells.nth(4)).toHaveText(String(its.length))
    await expect(cells.nth(5)).toHaveText(dollars(its.reduce((sum, deal) => sum + deal.value, 0)))
  }
})

test('add an organization, with a website that has no https://', async ({ page }) => {
  await page.getByRole('button', { name: 'New organization' }).click()
  const dialog = page.getByRole('dialog', { name: 'New organization' })
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Enter a name')).toBeVisible()

  await dialog.getByLabel('Name').fill('HARBOR logistics')
  await expect(dialog.getByText('That organization already exists')).toBeVisible()

  await dialog.getByLabel('Name').fill('Tidewater Canoes')
  await dialog.getByLabel('Website').fill('tidewatercanoes.example/boats')
  await dialog.getByLabel('Industry').fill('Hospitality')
  await dialog.getByLabel('Notes').fill('Two boathouses and a cafe.')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  await expectMessage(page, 'Tidewater Canoes added.')

  await reload(page)
  await search(page, 'tidewater')
  await expect(row(page, 'Tidewater Canoes').getByRole('cell').nth(1)).toHaveText('Hospitality')
  const website = row(page, 'Tidewater Canoes').getByRole('link', { name: 'tidewatercanoes.example/boats' })
  await expect(website).toHaveAttribute('href', 'https://tidewatercanoes.example/boats')
  await expect(website).toHaveAttribute('target', '_blank')
})

test('the industry field suggests the ones in use', async ({ page, api }) => {
  await page.getByRole('button', { name: 'New organization' }).click()
  const suggestions = await page.locator('datalist option').evaluateAll((options) =>
    options.map((option) => (option as HTMLOptionElement).value),
  )
  const inUse = new Set((await api.list('organizations')).flatMap(({ industry }) => industry ?? []))
  expect(suggestions).toEqual([...inUse].sort())
  await expect(page.getByLabel('Industry')).toHaveAttribute('list', /.+/)
})

test('search and sort', async ({ page, api }) => {
  const organizations = await api.list('organizations')
  await search(page, 'LOGISTICS')
  const matching = organizations.filter((organization) =>
    [organization.name, organization.website, organization.industry].some((text) =>
      text?.toLowerCase().includes('logistics'),
    ),
  )
  expect((await column(page, 'Name')).sort()).toEqual(matching.map(({ name }) => name).sort())
  await search(page, 'no such place')
  await expect(page.getByText("No organizations match what you're looking for.")).toBeVisible()
  await page.getByRole('button', { name: 'Show all organizations' }).click()

  await page.getByRole('button', { name: 'Name' }).click()
  expect(await column(page, 'Name')).toEqual(
    organizations.map(({ name }) => name).sort((a, b) => b.localeCompare(a)),
  )
  await page.getByRole('button', { name: 'Open pipeline value' }).click()
  const values = (await column(page, 'Open pipeline value')).map((text) => Number(text.replace(/\D/g, '')))
  expect(values).toEqual([...values].sort((a, b) => a - b))
})

test('edit an organization', async ({ page }) => {
  await rowAction(page, 'Edit', 'Harbor Logistics')
  const dialog = page.getByRole('dialog', { name: 'Edit organization' })
  await expect(dialog.getByLabel('Website')).toHaveValue('https://harborlogistics.example')
  // Its own name doesn't count as taken, even in another case.
  await dialog.getByLabel('Name').fill('Harbor LOGISTICS')
  await dialog.getByLabel('Website').fill('')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectMessage(page, 'Harbor LOGISTICS saved.')

  await reload(page)
  await expect(row(page, 'Harbor LOGISTICS').getByRole('cell').nth(2)).toHaveText('None')
})

test('delete an organization, keeping its contacts and deals', async ({ page, api }) => {
  const deals = await api.list('deals')
  const contacts = await api.list('contacts')
  const organization = (await api.list('organizations')).find(({ id }) =>
    deals.some((deal) => deal.organization_id === id && open.includes(deal.stage)),
  )!
  const itsContacts = contacts.filter((contact) => contact.organization_id === organization.id)
  const itsDeals = deals.filter((deal) => deal.organization_id === organization.id)
  const count = (amount: number, word: string) => `${amount} ${word}${amount === 1 ? '' : 's'}`

  await rowAction(page, 'Delete', organization.name)
  const dialog = page.getByRole('alertdialog', { name: `Delete ${organization.name}?` })
  await expect(dialog).toContainText(
    `Its ${count(itsContacts.length, 'contact')} and ${count(itsDeals.length, 'deal')} will be kept, with no organization. This can't be undone.`,
  )
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(row(page, organization.name)).toBeVisible()

  await rowAction(page, 'Delete', organization.name)
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expectMessage(page, `${organization.name} deleted.`)
  await reload(page)
  await expect(page.getByRole('table')).toBeVisible()
  await expect(row(page, organization.name)).toHaveCount(0)

  await openSection(page, 'Contacts')
  await search(page, itsContacts[0]!.name)
  await expect(row(page, itsContacts[0]!.name).getByRole('cell').nth(1)).toHaveText('None')
  await openSection(page, 'Deals')
  await search(page, itsDeals[0]!.name)
  await expect(page.locator('tbody tr').filter({ hasText: 'None' }).first()).toBeVisible()
  expect((await api.list('deals')).filter((deal) => deal.organization_id === null)).toHaveLength(itsDeals.length)
})

test('a save that fails keeps the form open, and a delete that fails keeps the record', async ({
  page,
  consoleWatch,
}) => {
  consoleWatch.allow(requestFailed)
  const mend = await breakSaving(page)
  await page.getByRole('button', { name: 'New organization' }).click()
  const form = page.getByRole('dialog', { name: 'New organization' })
  await form.getByLabel('Name').fill('Tidewater Canoes')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form.getByRole('alert')).toHaveText(
    "Not saved. Accountable isn't answering. Check that it's still running, then try again.",
  )
  await expect(form.getByLabel('Name')).toHaveValue('Tidewater Canoes')

  await mend()
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form).toBeHidden()
  await expect(row(page, 'Tidewater Canoes')).toBeVisible()

  await breakSaving(page)
  await rowAction(page, 'Delete', 'Tidewater Canoes')
  const warning = page.getByRole('alertdialog')
  await expect(warning).toContainText("It has no contacts or deals. This can't be undone.")
  await warning.getByRole('button', { name: 'Delete' }).click()
  await expect(warning.getByRole('alert')).toContainText('Not deleted.')
  await warning.getByRole('button', { name: 'Cancel' }).click()
  await expect(row(page, 'Tidewater Canoes')).toBeVisible()
})

test('a message from the backend shows under its field', async ({ page, api, consoleWatch }) => {
  consoleWatch.allow(requestFailed)
  await page.getByRole('button', { name: 'New organization' }).click()
  // Added elsewhere, such as in another tab, so this screen doesn't know the name is taken.
  await api.post('organizations', { name: 'Tidewater Canoes' })
  const dialog = page.getByRole('dialog', { name: 'New organization' })
  await dialog.getByLabel('Name').fill('tidewater canoes')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('That organization already exists')).toBeVisible()
  await expect(dialog.getByLabel('Name')).toBeFocused()
})
