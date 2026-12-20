import type { Activity, Deal } from '../frontend/src/crm/types.ts'
import { expect, test } from './fixtures.ts'
import { breakSaving, day, dollars, expectMessage, reload, requestFailed, row, search, shown } from './helpers.ts'

const open = ['new', 'qualified', 'proposal', 'negotiation']
const sum = (deals: Deal[]) => deals.reduce((total, deal) => total + deal.value, 0)
/** Timeline order: when it happened, then when it was saved. */
const newestFirst = (activities: Activity[]) =>
  [...activities].sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at) || b.id - a.id)

test("an organization's page has its figures, contacts, deals and whole timeline", async ({ page, api }) => {
  const [organizations, contacts, deals, activities] = [
    await api.list('organizations'),
    await api.list('contacts'),
    await api.list('deals'),
    await api.list('activities'),
  ]
  const dealsOf = (id: number) => deals.filter((deal) => deal.organization_id === id)
  const organization = organizations.find(({ id }) => {
    const stages = dealsOf(id).map(({ stage }) => stage)
    return stages.includes('won') && stages.some((stage) => open.includes(stage))
  })!
  const its = dealsOf(organization.id)
  const itsContacts = contacts.filter((contact) => contact.organization_id === organization.id)

  await page.goto('/organizations')
  await row(page, organization.name).getByText(organization.industry!).click()
  await expect(page.getByRole('heading', { level: 1, name: organization.name })).toBeVisible()
  const fact = (label: string) => page.getByText(label, { exact: true }).locator('xpath=following-sibling::dd')
  await expect(fact('Open pipeline')).toHaveText(dollars(sum(its.filter(({ stage }) => open.includes(stage)))))
  await expect(fact('Revenue won')).toHaveText(dollars(sum(its.filter(({ stage }) => stage === 'won'))))
  await expect(page.getByRole('definition').nth(2)).toHaveText(String(itsContacts.length))

  const contactPanel = page.getByRole('region', { name: 'Contacts' })
  await expect(contactPanel.getByRole('listitem')).toHaveCount(itsContacts.length)
  const dealPanel = page.getByRole('region', { name: 'Deals' })
  await expect(dealPanel.getByRole('listitem')).toHaveCount(its.length)

  const contactIds = itsContacts.map(({ id }) => id)
  const dealIds = its.map(({ id }) => id)
  const expected = newestFirst(
    activities.filter(({ contact_id, deal_id }) => contactIds.includes(contact_id!) || dealIds.includes(deal_id!)),
  )
  const entries = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')
  await expect(entries).toHaveCount(expected.length)
  for (const [i, activity] of expected.slice(0, 12).entries()) {
    await expect(entries.nth(i)).toContainText(activity.description)
    const on = activity.deal_id
      ? `on deal ${deals.find(({ id }) => id === activity.deal_id)!.name}`
      : `with contact ${contacts.find(({ id }) => id === activity.contact_id)!.name}`
    await expect(entries.nth(i)).toContainText(on)
  }
  // Activities are logged on a contact or a deal, not here.
  await expect(page.getByRole('button', { name: 'Log activity' })).toHaveCount(0)

  await contactPanel.getByRole('link').first().click()
  await expect(page).toHaveURL(`/contacts/${[...itsContacts].sort((a, b) => a.name.localeCompare(b.name))[0]!.id}`)
})

test("a contact's timeline includes their deals, and its newest entry is the table's last activity", async ({
  page,
  api,
}) => {
  const [contacts, deals, activities] = [
    await api.list('contacts'),
    await api.list('deals'),
    await api.list('activities'),
  ]
  const timelineOf = (contactId: number) => {
    const dealIds = deals.filter((deal) => deal.contact_id === contactId).map(({ id }) => id)
    return newestFirst(
      activities.filter(({ contact_id, deal_id }) => contact_id === contactId || dealIds.includes(deal_id!)),
    )
  }
  // Someone whose newest entry is on one of their deals.
  const contact = contacts.find(({ id }) => timelineOf(id)[0]?.deal_id)!
  const [newest] = timelineOf(contact.id)
  const deal = deals.find(({ id }) => id === newest!.deal_id)!

  await page.goto('/contacts')
  await search(page, contact.email!)
  const lastActivity = await row(page, contact.name).getByRole('cell').nth(6).innerText()
  await row(page, contact.name).getByRole('link', { name: contact.name }).click()

  await expect(page.getByRole('link', { name: contact.email! })).toHaveAttribute('href', `mailto:${contact.email}`)
  await expect(page.getByRole('link', { name: contact.phone! })).toHaveAttribute(
    'href',
    `tel:${contact.phone!.replace(/\D/g, '')}`,
  )
  const entries = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')
  await expect(entries).toHaveCount(timelineOf(contact.id).length)
  await expect(entries.first()).toContainText(lastActivity)
  await expect(entries.first()).toContainText(`on deal ${deal.name}`)
  await entries.first().getByRole('link', { name: deal.name }).click()
  await expect(page).toHaveURL(`/deals/${deal.id}`)
})

test("the stage bar moves a deal, says what changed, and shows it on the contact's timeline", async ({ page, api }) => {
  const contacts = await api.list('contacts')
  const deal = (await api.list('deals')).find(
    ({ stage, contact_id }) =>
      stage === 'proposal' && contacts.find(({ id }) => id === contact_id)!.status !== 'customer',
  )!
  const contact = contacts.find(({ id }) => id === deal.contact_id)!
  await page.goto(`/deals/${deal.id}`)
  const stages = page.getByRole('group', { name: 'Stage' })
  const entries = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')
  await expect(stages.getByRole('button', { name: 'Proposal' })).toHaveAttribute('aria-pressed', 'true')

  await stages.getByRole('button', { name: 'Negotiation' }).click()
  await expectMessage(page, 'Moved to Negotiation.')
  await expect(page.getByText('70%', { exact: true })).toBeVisible()
  await expect(entries.first()).toContainText('Moved from Proposal to Negotiation')

  await stages.getByRole('button', { name: 'Won' }).click()
  await expectMessage(page, `Moved to Won. ${contact.name} is now a customer. The close date is now ${shown(day())}.`)
  await expect(stages.getByRole('button', { name: 'Won' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('100%', { exact: true })).toBeVisible()
  await expect(entries.first()).toContainText('Moved from Negotiation to Won')

  await reload(page)
  await expect(stages.getByRole('button', { name: 'Won' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('link', { name: contact.name }).click()
  await expect(page.getByRole('heading', { level: 1 }).locator('..')).toContainText('Customer')
  await expect(entries.first()).toContainText(`Became a customer when ${deal.name} was won`)

  // Reopening the deal keeps the customer and the close date.
  await page.goBack()
  await stages.getByRole('button', { name: 'Proposal' }).click()
  await expectMessage(page, 'Moved to Proposal.')
  await expect(page.locator('dl').getByText(shown(day()), { exact: true })).toBeVisible()
  await page.getByRole('link', { name: contact.name }).click()
  await expect(page.getByRole('heading', { level: 1 }).locator('..')).toContainText('Customer')
})

test('a stage change that fails leaves the deal where it was, and says so', async ({ page, consoleWatch }) => {
  consoleWatch.allow(requestFailed)
  await page.goto('/deals/1')
  const current = page.getByRole('group', { name: 'Stage' }).locator('[aria-pressed=true]')
  const before = await current.innerText()
  await breakSaving(page)
  await page.getByRole('button', { name: before === 'Proposal' ? 'Qualified' : 'Proposal' }).click()
  await expectMessage(page, "Not saved. Accountable isn't answering. Check that it's still running, then try again.")
  await expect(current).toHaveText(before)
})

for (const { kind, path, title } of [
  { kind: 'organizations', path: '/organizations', title: 'Organizations' },
  { kind: 'contacts', path: '/contacts', title: 'Contacts' },
  { kind: 'deals', path: '/deals', title: 'Deals' },
] as const) {
  test(`edit from a page in ${kind}, then delete it and go back to the table`, async ({ page, api }) => {
    const [record] = await api.list(kind)
    await page.goto(`${path}/${record!.id}`)
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    await page.getByRole('dialog').getByLabel('Name').fill('Renamed on its page')
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Renamed on its page' })).toBeVisible()
    await expect(page).toHaveTitle('Renamed on its page | Accountable')

    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()
    await expect(page).toHaveURL(path)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expectMessage(page, 'Renamed on its page deleted.')
    await expect(page.getByRole('alertdialog')).toHaveCount(0)

    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible()
  })
}

test("a record that doesn't exist shows Not found", async ({ page }) => {
  for (const path of ['/organizations/99999', '/contacts/99999', '/deals/99999', '/deals/first', '/contacts/1/more']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible()
  }
})
