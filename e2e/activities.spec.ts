import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { breakSaving, chooseDay, day, expectMessage, reload, requestFailed, shown } from './helpers.ts'

const form = (page: Page) => page.getByRole('form', { name: 'Log activity' })
const entries = (page: Page) => page.getByRole('region', { name: 'Timeline' }).getByRole('listitem')

for (const { path, kind } of [
  { path: '/contacts/5', kind: 'a contact' },
  { path: '/deals/50', kind: 'a deal' },
]) {
  test(`log a call with a follow-up on ${kind}, and mark it done`, async ({ page }) => {
    await page.goto(path)
    await form(page).getByRole('button', { name: 'Log activity' }).click()
    await expect(form(page).getByText('Enter a description')).toBeVisible()

    await form(page).getByRole('radio', { name: 'Call' }).click()
    await form(page).getByLabel('Description').fill('Walked through the quote.\nThey want it by Friday.')
    await chooseDay(page, 'Follow-up date (optional)', day(1))
    await form(page).getByRole('button', { name: 'Log activity' }).click()
    await expectMessage(page, 'Call logged.')
    await expect(form(page).getByLabel('Description')).toHaveValue('')

    await reload(page)
    const newest = entries(page).first()
    await expect(newest).toContainText('Walked through the quote.')
    await expect(newest).toContainText(/Just now|minute/)
    await expect(newest.getByRole('img', { name: 'Call' })).toBeVisible()

    const done = newest.getByRole('checkbox', { name: `Follow up ${shown(day(1))}` })
    await expect(done).not.toBeChecked()
    await done.click()
    await expect(done).toBeChecked()
    await reload(page)
    await expect(done).toBeChecked()
    await done.click()
    await expect(done).not.toBeChecked()
  })
}

test('an activity goes in order of when it happened', async ({ page }) => {
  await page.goto('/deals/50')
  // A note logged straight after a stage change goes above it, though the form only shows the minute.
  const stages = page.getByRole('group', { name: 'Stage' })
  await stages.locator('[aria-pressed=false]').first().click()
  await expect(entries(page).first()).toContainText('Moved from')
  await form(page).getByLabel('Description').fill('Logged after the move')
  await form(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(entries(page).first()).toContainText('Logged after the move')

  await form(page).getByLabel('Description').fill('Forgot to log this one')
  await form(page).getByRole('button', { name: 'When it happened' }).click()
  await page.getByRole('button', { name: 'Go to the Previous Month' }).click()
  await page.locator('td:not([data-outside]) button').filter({ hasText: /^1$/ }).click()
  await form(page).getByLabel('Time it happened').fill('09:15')
  await form(page).getByRole('button', { name: 'Log activity' }).click()
  const older = entries(page).filter({ hasText: 'Forgot to log this one' })
  await expect(older).toContainText('9:15 AM')
  await expect(entries(page).first()).not.toContainText('Forgot to log this one')
})

test('edit and delete an activity', async ({ page }) => {
  await page.goto('/contacts/5')
  await form(page).getByLabel('Description').fill('Sent the brochure')
  await form(page).getByRole('button', { name: 'Log activity' }).click()
  const entry = entries(page).filter({ hasText: 'brochure' })
  await expect(entry).toBeVisible()
  const count = await entries(page).count()

  await entry.getByRole('button', { name: 'Edit note: Sent the brochure' }).click()
  const dialog = page.getByRole('dialog', { name: 'Edit note' })
  await dialog.getByRole('radio', { name: 'Email' }).click()
  await dialog.getByLabel('Description').fill('Emailed the brochure and prices')
  await chooseDay(page, 'Follow-up date (optional)', day(1))
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expectMessage(page, 'Email saved.')
  await reload(page)
  await expect(entry).toContainText('Emailed the brochure and prices')
  await expect(entry).toContainText(`Follow up ${shown(day(1))}`)
  await expect(entry.getByRole('img', { name: 'Email' })).toBeVisible()

  await entry.getByRole('button', { name: /^Delete email/ }).click()
  const warning = page.getByRole('alertdialog', { name: 'Delete this email?' })
  await expect(warning).toContainText("Its follow-up will go too. This can't be undone.")
  await warning.getByRole('button', { name: 'Cancel' }).click()
  await expect(entry).toBeVisible()
  await entry.getByRole('button', { name: /^Delete email/ }).click()
  await warning.getByRole('button', { name: 'Delete' }).click()
  await expectMessage(page, 'Email deleted.')
  await reload(page)
  await expect(entries(page)).toHaveCount(count - 1)
  await expect(entry).toHaveCount(0)
})

test("automatic entries can't be edited or deleted, on screen or through the API", async ({ page, api, request }) => {
  const activities = await api.list('activities')
  const moved = activities.find(({ type }) => type === 'stage_change')!
  await page.goto(`/deals/${moved.deal_id}`)
  const automatic = entries(page).filter({ hasText: 'Moved from' })
  await expect(automatic.first()).toBeVisible()
  await expect(automatic.getByRole('button')).toHaveCount(0)

  const became = activities.find(({ type }) => type === 'status_change')!
  await page.goto(`/contacts/${became.contact_id}`)
  const customer = entries(page).filter({ hasText: 'Became a customer' })
  await expect(customer).toHaveCount(1)
  await expect(customer.getByRole('button')).toHaveCount(0)

  for (const { id } of [moved, became]) {
    expect((await request.patch(`/api/activities/${id}`, { data: { description: 'Changed' } })).status()).toBe(409)
    expect((await request.delete(`/api/activities/${id}`)).status()).toBe(409)
  }
})

test("what can't be saved goes back to how it was, and says so", async ({ page, api, consoleWatch }) => {
  consoleWatch.allow(requestFailed)
  const waiting = (await api.list('activities')).find(
    ({ follow_up_date, done, contact_id }) => follow_up_date && !done && contact_id,
  )!
  await page.goto(`/contacts/${waiting.contact_id}`)
  const entry = entries(page).filter({ hasText: waiting.description }).first()
  const mend = await breakSaving(page)

  await entry.getByRole('checkbox').click()
  await expectMessage(page, "Not saved. Accountable isn't answering. Check that it's still running, then try again.")
  await expect(entry.getByRole('checkbox')).not.toBeChecked()

  await form(page).getByLabel('Description').fill('Worth keeping')
  await form(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(form(page).getByRole('alert')).toContainText('Not saved.')
  await expect(form(page).getByLabel('Description')).toHaveValue('Worth keeping')
  await mend()
  await form(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(entries(page).first()).toContainText('Worth keeping')
})

test('marking a follow-up done takes it off the dashboard', async ({ page, consoleWatch }) => {
  consoleWatch.allow(requestFailed)
  await page.goto('/')
  const followUps = page.getByRole('region', { name: 'Follow-ups' })
  await expect(page.getByText('You have 6 overdue follow-ups and 2 due today.')).toBeVisible()
  const first = followUps.getByRole('listitem').first()
  const box = first.getByRole('checkbox')
  const name = (await box.getAttribute('aria-label'))!
  expect(name).toMatch(/^Mark done: /)
  const record = (await first.getByRole('link').getAttribute('href'))!

  // If it can't be saved, it stays, not done.
  const mend = await breakSaving(page)
  await box.click()
  await expectMessage(page, 'Not saved.')
  await expect(box).not.toBeChecked()
  await mend()

  await box.click()
  await expect(page.getByText('You have 5 overdue follow-ups and 2 due today.')).toBeVisible()
  await expect(followUps.getByText('5 overdue', { exact: true })).toBeVisible()
  await expect(followUps.locator(`a[href="${record}"]`)).toHaveCount(0)
  await reload(page)
  await expect(page.getByText('You have 5 overdue follow-ups and 2 due today.')).toBeVisible()
})
