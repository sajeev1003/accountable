import { expect, test } from './fixtures.ts'
import {
  choose,
  column,
  expectMessage,
  openSection,
  reload,
  row,
  rowAction,
  search,
} from './helpers.ts'

test.beforeEach(async ({ page }) => {
  await page.goto('/contacts')
})

test('the status filter narrows the table, and shows how many have each status', async ({ page, api }) => {
  const contacts = await api.list('contacts')
  for (const [label, status] of [
    ['Lead', 'lead'],
    ['Qualified', 'qualified'],
    ['Customer', 'customer'],
  ]) {
    const having = contacts.filter((contact) => contact.status === status)
    await page.getByRole('radio', { name: `${label} ${having.length}` }).click()
    await expect(page.getByRole('status')).toContainText(`of ${having.length}`)
    expect(new Set(await column(page, 'Status'))).toEqual(new Set([label]))
  }
  await page.getByRole('radio', { name: `All ${contacts.length}` }).click()
  await expect(page.getByRole('status')).toHaveText(`1–25 of ${contacts.length}`)
})

test('pages of 25, and searching goes back to the first', async ({ page, api }) => {
  const contacts = await api.list('contacts')
  const names = contacts.map(({ name }) => name).sort((a, b) => a.localeCompare(b))
  expect(await column(page, 'Name')).toEqual(names.slice(0, 25))
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByRole('status')).toHaveText(`26–50 of ${contacts.length}`)
  expect(await column(page, 'Name')).toEqual(names.slice(25, 50))

  // Harbor Logistics is the organization, so this finds contacts by a linked name.
  await search(page, 'harbor logistics')
  const harbor = (await api.list('organizations')).find(({ name }) => name === 'Harbor Logistics')!
  const there = contacts.filter((contact) => contact.organization_id === harbor.id)
  await expect(page.getByRole('status')).toHaveText(`1–${there.length} of ${there.length}`)
})

test('sort by last activity, with contacts that have none at the end both ways', async ({ page }) => {
  const sortButton = page.getByRole('button', { name: 'Last activity' })
  const time = (text: string) => (text === 'None' ? null : new Date(text).getTime())
  const lastPage = async () => {
    const next = page.getByRole('button', { name: 'Next page' })
    while (await next.isEnabled()) await next.click()
  }

  await sortButton.click()
  const oldest = (await column(page, 'Last activity')).map(time)
  expect(oldest).toEqual([...oldest].sort((a, b) => a! - b!))
  expect(oldest).not.toContain(null)
  await lastPage()
  expect((await column(page, 'Last activity')).at(-1)).toBe('None')

  await sortButton.click()
  const newest = (await column(page, 'Last activity')).map(time)
  expect(newest).toEqual([...newest].sort((a, b) => b! - a!))
  await lastPage()
  expect((await column(page, 'Last activity')).at(-1)).toBe('None')
})

test('add a contact, who needs an organization', async ({ page }) => {
  await page.getByRole('button', { name: 'New contact' }).click()
  const dialog = page.getByRole('dialog', { name: 'New contact' })
  await expect(dialog.getByRole('combobox', { name: 'Status' })).toHaveText('Lead')
  await dialog.getByLabel('Name').fill('Robin Ashdown')
  await dialog.getByLabel('Email').fill('robin.ashdown')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByRole('paragraph').filter({ hasText: 'Choose an organization' })).toBeVisible()
  await expect(dialog.getByText('Enter an email address, such as dana@harborlogistics.example')).toBeVisible()

  // The picker searches as you type, and works with the keyboard alone.
  await dialog.getByRole('combobox', { name: 'Organization' }).click()
  await page.getByPlaceholder('Search organizations').fill('harbor')
  await expect(page.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(dialog.getByRole('combobox', { name: 'Organization' })).toHaveText('Harbor Logistics')

  await dialog.getByLabel('Email').fill('robin.ashdown@harborlogistics.example')
  await dialog.getByLabel('Job title').fill('Yard manager')
  await dialog.getByLabel('Phone').fill('(503) 555-0142')
  await choose(dialog, 'Status', 'Qualified')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectMessage(page, 'Robin Ashdown added.')

  await reload(page)
  await search(page, 'robin ash')
  await expect(row(page, 'Robin Ashdown').getByRole('cell')).toHaveText([
    'Robin Ashdown',
    'Harbor Logistics',
    'Yard manager',
    'robin.ashdown@harborlogistics.example',
    '(503) 555-0142',
    'Qualified',
    'None',
    '',
  ])
})

test('edit a contact', async ({ page }) => {
  const [name] = await column(page, 'Name')
  await rowAction(page, 'Edit', name!)
  const dialog = page.getByRole('dialog', { name: 'Edit contact' })
  await dialog.getByLabel('Job title').fill('Chief engineer')
  await choose(dialog, 'Organization', 'Copperline Grocers')
  await choose(dialog, 'Status', 'Customer')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectMessage(page, `${name} saved.`)

  await reload(page)
  const cells = row(page, name!).getByRole('cell')
  await expect(cells.nth(1)).toHaveText('Copperline Grocers')
  await expect(cells.nth(2)).toHaveText('Chief engineer')
  await expect(cells.nth(5)).toHaveText('Customer')
})

test('delete a contact: their deals stay with no main contact, and their activities go', async ({ page, api }) => {
  const [contacts, deals, activities] = [
    await api.list('contacts'),
    await api.list('deals'),
    await api.list('activities'),
  ]
  const onThem = (id: number) => activities.filter((activity) => activity.contact_id === id).length
  const theirDeals = (id: number) => deals.filter((deal) => deal.contact_id === id).length
  const contact = contacts.find(({ id }) => theirDeals(id) > 1 && onThem(id) > 1)!

  await search(page, contact.name)
  await rowAction(page, 'Delete', contact.name)
  const dialog = page.getByRole('alertdialog', { name: `Delete ${contact.name}?` })
  await expect(dialog).toContainText(
    `Their ${theirDeals(contact.id)} deals will be kept, with no main contact. The ${onThem(contact.id)} activities logged on them will be deleted. This can't be undone.`,
  )
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expectMessage(page, `${contact.name} deleted.`)
  await reload(page)
  await expect(page.getByRole('radio', { name: `All ${contacts.length - 1}` })).toBeVisible()

  expect((await api.list('activities')).filter((activity) => activity.contact_id === contact.id)).toEqual([])
  await openSection(page, 'Deals')
  await page.getByRole('button', { name: 'Main contact' }).click()
  await page.getByRole('button', { name: 'Next page' }).click()
  await page.getByRole('button', { name: 'Next page' }).click()
  expect((await column(page, 'Main contact')).slice(-theirDeals(contact.id))).toEqual(
    Array(theirDeals(contact.id)).fill('None'),
  )
})
