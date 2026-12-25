/**
 * A record can be deleted somewhere else, such as in another tab, while a screen still shows it. A change to it then
 * fails, says why, and the screen catches up: its page says "Not found", and its row or entry goes. A dialog stays
 * open over that until it's closed, so nothing typed in it is lost.
 */
import type { APIRequestContext, Page } from '@playwright/test'
import { expect, test, type Api } from './fixtures.ts'
import { choose, day, expectMessage, requestFailed, row, rowAction, search } from './helpers.ts'

const gone = "That record doesn't exist. It may have been deleted."
const entries = (page: Page) => page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')
const notFound = (page: Page) => page.getByRole('heading', { level: 1, name: 'Not found' })

// Every test sends a change that's refused, which the browser logs.
test.beforeEach(({ consoleWatch }) => consoleWatch.allow(requestFailed))

async function deleteElsewhere(request: APIRequestContext, path: string) {
  expect((await request.delete(`/api${path}`)).status(), `${path} should be deleted`).toBe(204)
}

test('the stage bar of a deal deleted elsewhere says so, and its page then says Not found', async ({ page, request }) => {
  await page.goto('/deals/1')
  const stages = page.getByRole('group', { name: 'Stage' })
  const current = await stages.locator('[aria-pressed=true]').innerText()
  await deleteElsewhere(request, '/deals/1')

  await stages.getByRole('button', { name: current === 'Proposal' ? 'Qualified' : 'Proposal' }).click()
  await expectMessage(page, `Not saved. ${gone}`)
  await expect(notFound(page)).toBeVisible()
})

/**
 * What's behind an open dialog. The page is hidden from screen readers while the dialog is open, so it can't be found
 * by role, but it's drawn.
 */
const behindTheDialog = (page: Page, text: string) => page.locator('main').getByText(text, { exact: true })

for (const kind of ['organizations', 'contacts', 'deals'] as const) {
  test(`editing ${kind} on its page after it was deleted elsewhere keeps what was typed, and says why`, async ({
    page,
    api,
    request,
  }) => {
    const [record] = await api.list(kind)
    await page.goto(`/${kind}/${record!.id}`)
    await page.getByRole('button', { name: 'Edit', exact: true }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Name').fill('Renamed too late')
    await deleteElsewhere(request, `/${kind}/${record!.id}`)

    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog.getByRole('alert')).toHaveText(`Not saved. ${gone}`)
    // The page has caught up behind the dialog, and the dialog is still open, with what was typed.
    await expect(behindTheDialog(page, 'Not found')).toBeVisible()
    await expect(dialog.getByLabel('Name')).toHaveValue('Renamed too late')

    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(notFound(page)).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  test(`deleting ${kind} on its page after it was deleted elsewhere says so`, async ({ page, api, request }) => {
    const [record] = await api.list(kind)
    await page.goto(`/${kind}/${record!.id}`)
    await page.getByRole('button', { name: 'Delete', exact: true }).click()
    await deleteElsewhere(request, `/${kind}/${record!.id}`)

    const dialog = page.getByRole('alertdialog')
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(dialog.getByRole('alert')).toHaveText(`Not deleted. ${gone}`)
    await expect(behindTheDialog(page, 'Not found')).toBeVisible()
    await expect(dialog).toBeVisible()

    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(notFound(page)).toBeVisible()
    await expect(page).toHaveURL(`/${kind}/${record!.id}`)
  })
}

test('a dialog that was open when its record was deleted elsewhere stays open when the screen catches up', async ({
  page,
  api,
  request,
}) => {
  const [deal] = await api.list('deals')
  await page.goto(`/deals/${deal!.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Name').fill('Still typing')
  await deleteElsewhere(request, `/deals/${deal!.id}`)

  // Coming back from another tab loads the lists again, without anything being saved.
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await expect(behindTheDialog(page, 'Not found')).toBeVisible()
  await expect(dialog.getByLabel('Name')).toHaveValue('Still typing')
})

test('editing a contact from the table after it was deleted elsewhere says why, and its row goes', async ({
  page,
  api,
  request,
}) => {
  const [contact] = await api.list('contacts')
  await page.goto('/contacts')
  await search(page, contact!.name)
  await rowAction(page, 'Edit', contact!.name)
  const dialog = page.getByRole('dialog', { name: 'Edit contact' })
  await dialog.getByLabel('Job title').fill('Renamed too late')
  await deleteElsewhere(request, `/contacts/${contact!.id}`)

  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByRole('alert')).toHaveText(`Not saved. ${gone}`)
  await expect(dialog.getByLabel('Job title')).toHaveValue('Renamed too late')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(row(page, contact!.name)).toHaveCount(0)
})

test('deleting an organization that was deleted elsewhere says so, and its row goes', async ({ page, api, request }) => {
  const [organization] = await api.list('organizations')
  await page.goto('/organizations')
  await search(page, organization!.name)
  await rowAction(page, 'Delete', organization!.name)
  await deleteElsewhere(request, `/organizations/${organization!.id}`)

  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(dialog.getByRole('alert')).toHaveText(`Not deleted. ${gone}`)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(row(page, organization!.name)).toHaveCount(0)
})

/** A note with a follow-up on a contact, worded as no other note is, so its entry can be found. */
async function addNote(api: Api, contactId: number, description: string): Promise<number> {
  return (await api.post('activities', { type: 'note', description, contact_id: contactId, follow_up_date: day(1) })).id
}

test('ticking a follow-up that was deleted elsewhere says so, and it leaves the timeline', async ({
  page,
  api,
  request,
}) => {
  const id = await addNote(api, 5, 'Ring back about the quote')
  await page.goto('/contacts/5')
  const entry = entries(page).filter({ hasText: 'Ring back about the quote' })
  await expect(entry).toHaveCount(1)
  await deleteElsewhere(request, `/activities/${id}`)

  await entry.getByRole('checkbox').click()
  await expectMessage(page, `Not saved. ${gone}`)
  await expect(entry).toHaveCount(0)
})

test('editing the only activity on a timeline after it was deleted elsewhere keeps what was typed, and says why', async ({
  page,
  api,
  request,
}) => {
  const contact = await api.post('contacts', { name: 'Robin Ashdown', organization_id: 1 })
  const id = await addNote(api, contact.id, 'Ask about the roof survey')
  await page.goto(`/contacts/${contact.id}`)
  await expect(entries(page)).toHaveCount(1)
  await entries(page).getByRole('button', { name: /^Edit note/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit note' })
  await dialog.getByLabel('Description').fill('Changed too late')
  await deleteElsewhere(request, `/activities/${id}`)

  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByRole('alert')).toHaveText(`Not saved. ${gone}`)
  // The timeline is empty behind the dialog now, and the dialog is still open, with what was typed.
  await expect(behindTheDialog(page, 'Nothing has happened with them yet. Log a note, call or email above.')).toBeVisible()
  await expect(dialog.getByLabel('Description')).toHaveValue('Changed too late')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(entries(page)).toHaveCount(0)
})

test('logging an activity on a contact deleted elsewhere ends on Not found', async ({ page, request }) => {
  await page.goto('/contacts/5')
  const form = page.getByRole('form', { name: 'Log activity' })
  await form.getByLabel('Description').fill('Too late to log')
  await deleteElsewhere(request, '/contacts/5')

  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(notFound(page)).toBeVisible()
})

test("a new contact at an organization deleted elsewhere says to choose another, which the picker no longer offers", async ({
  page,
  api,
  request,
}) => {
  const [organization] = await api.list('organizations')
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'New contact' }).click()
  const dialog = page.getByRole('dialog', { name: 'New contact' })
  await dialog.getByLabel('Name').fill('Robin Ashdown')
  await choose(dialog, 'Organization', organization!.name)
  await deleteElsewhere(request, `/organizations/${organization!.id}`)

  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByRole('paragraph').filter({ hasText: 'Choose an organization' })).toBeVisible()
  await dialog.getByRole('combobox', { name: 'Organization' }).click()
  await expect(page.getByRole('option').filter({ hasText: organization!.name })).toHaveCount(0)
})
