import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { column, day, expectMessage, row } from './helpers.ts'

// The mouse isn't used at all here. Moving a card by keyboard is in pipeline.spec.ts.

/** Where the focus is, and whether someone looking at the screen could tell. */
async function focusShows(page: Page): Promise<{ where: string; shows: boolean }> {
  return page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null
    if (!element || element === document.body) return { where: 'nowhere', shows: false }
    const style = getComputedStyle(element)
    const ring = style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2
    // Choices in an open menu or list have a background instead of a ring.
    const choice = element.closest('[role="menuitem"]')
    const filled = choice !== null && getComputedStyle(choice).backgroundColor !== 'rgba(0, 0, 0, 0)'
    const { top, bottom, left, right } = element.getBoundingClientRect()
    const inWindow = bottom > 0 && top < innerHeight && right > 0 && left < innerWidth
    const where = `${element.tagName.toLowerCase()} "${(element.ariaLabel ?? element.textContent ?? '').trim().slice(0, 40)}"`
    return { where, shows: (ring || filled) && inWindow }
  })
}

async function expectFocusShows(page: Page) {
  await expect.poll(() => focusShows(page)).toMatchObject({ shows: true })
}

/** Holds each key for a moment, as a person does. */
async function press(page: Page, ...keys: string[]) {
  for (const key of keys) {
    await page.keyboard.press(key, { delay: 30 })
    await expectFocusShows(page)
  }
}

/** Presses Tab until something has the focus, checking that the focus shows at every stop on the way. */
async function tabTo(page: Page, target: Locator) {
  await expect(target).toBeVisible()
  for (let i = 0; i < 120; i++) {
    if (await target.evaluate((element) => element === document.activeElement)) return
    await press(page, 'Tab')
  }
  throw new Error(`Tab never reached ${target}`)
}

async function type(page: Page, target: Locator, text: string) {
  await tabTo(page, target)
  await page.keyboard.type(text)
}

test('add, find, edit and delete a contact', async ({ page, api }) => {
  await page.goto('/')
  await tabTo(page, page.getByRole('link', { name: 'Contacts' }))
  await page.keyboard.press('Enter')
  await expect(page).toHaveTitle('Contacts | Accountable')

  // Add
  const newContact = page.getByRole('button', { name: 'New contact' })
  await tabTo(page, newContact)
  await page.keyboard.press('Enter')
  const form = page.getByRole('dialog')
  await expect(form).toBeVisible()
  await type(page, form.getByRole('textbox', { name: 'Name' }), 'Jamie Okoro')
  const picker = form.getByRole('combobox', { name: 'Organization' })
  await tabTo(page, picker)
  await page.keyboard.press('Enter')
  const [organization] = await api.list('organizations')
  await page.keyboard.type(organization!.name)
  await expect(page.getByRole('option').first()).toContainText(organization!.name)
  await page.keyboard.press('Enter')
  await expect(picker).toContainText(organization!.name)
  await tabTo(page, form.getByRole('button', { name: 'Save' }))
  await page.keyboard.press('Enter')
  await expectMessage(page, 'Jamie Okoro added.')
  await expect(form).toBeHidden()
  await expect(newContact).toBeFocused()

  // Find, sort and filter
  await type(page, page.getByRole('searchbox'), 'jamie ok')
  await expect.poll(() => column(page, 'Name')).toEqual(['Jamie Okoro'])
  await press(page, 'ControlOrMeta+a', 'Delete')
  await tabTo(page, page.getByRole('radio', { name: /^All/ }))
  await press(page, 'ArrowRight')
  await expect(page.getByRole('radio', { name: /^Lead/ })).toBeChecked()
  await press(page, 'ArrowLeft')
  const heading = page.getByRole('columnheader', { name: 'Name' })
  await tabTo(page, heading.getByRole('button'))
  await press(page, 'Enter')
  await expect(heading).toHaveAttribute('aria-sort', 'descending')
  const next = page.getByRole('button', { name: 'Next page' })
  await tabTo(page, next)
  await press(page, 'Enter')
  await expect(page.getByText(/^26–/)).toBeVisible()

  // Edit, from the row's menu
  await page.keyboard.press('Shift+Tab')
  await page.reload()
  await type(page, page.getByRole('searchbox'), 'jamie ok')
  const menu = page.getByRole('button', { name: 'Actions for Jamie Okoro' })
  await tabTo(page, menu)
  await press(page, 'Enter')
  await expect(page.getByRole('menuitem', { name: 'Edit Jamie Okoro' })).toBeFocused()
  await page.keyboard.press('Enter')
  await type(page, form.getByRole('textbox', { name: 'Job title' }), 'Facilities lead')
  await page.keyboard.press('Enter')
  await expectMessage(page, 'Jamie Okoro saved.')
  await expect(row(page, 'Jamie Okoro')).toContainText('Facilities lead')
  await expect(menu).toBeFocused()

  // Delete: first think better of it, then go ahead.
  const warning = page.getByRole('alertdialog')
  await press(page, 'Enter', 'ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Delete Jamie Okoro' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(warning).toBeVisible()
  await expectFocusShows(page)
  await page.keyboard.press('Escape')
  await expect(warning).toBeHidden()
  await expect(menu).toBeFocused()
  await press(page, 'Enter', 'ArrowDown')
  await page.keyboard.press('Enter')
  await tabTo(page, warning.getByRole('button', { name: /^Delete/ }))
  await page.keyboard.press('Enter')
  await expectMessage(page, 'Jamie Okoro deleted.')
  await expect(warning).toBeHidden()
  await expectFocusShows(page)
})

for (const { path, button, heading } of [
  { path: '/organizations', button: 'New organization', heading: 'Industry' },
  { path: '/deals', button: 'New deal', heading: 'Value' },
]) {
  test(`use the table on ${path}`, async ({ page }) => {
    await page.goto(path)
    const open = page.getByRole('button', { name: button })
    await tabTo(page, open)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(open).toBeFocused()

    await type(page, page.getByRole('searchbox'), 'lakeshore')
    await expect.poll(async () => (await column(page, 'Name')).length).toBeLessThan(15)

    const sort = page.getByRole('columnheader', { name: heading })
    await tabTo(page, sort.getByRole('button'))
    await press(page, 'Enter')
    await expect(sort).toHaveAttribute('aria-sort', /ascending|descending/)

    const [name] = await column(page, 'Name')
    await tabTo(page, page.getByRole('link', { name, exact: true }).first())
    await expectFocusShows(page)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  })
}

test('move a deal to another stage, log a call with a follow-up, and mark it done', async ({ page, api }) => {
  const deal = (await api.list('deals')).find(({ stage }) => stage === 'proposal')!
  await page.goto(`/deals/${deal.id}`)
  const negotiation = page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Negotiation' })
  await tabTo(page, negotiation)
  await page.keyboard.press('Enter')
  await expectMessage(page, 'Moved to Negotiation.')
  await expect(negotiation).toBeFocused()

  const form = page.getByRole('form', { name: 'Log activity' })
  await tabTo(page, form.getByRole('radio', { name: 'Note' }))
  await press(page, 'ArrowRight')
  await expect(form.getByRole('radio', { name: 'Call' })).toBeChecked()
  await type(page, form.getByLabel('Description'), 'Agreed the start date')
  await tabTo(page, form.getByRole('button', { name: 'Follow-up date' }))
  await page.keyboard.press('Enter')
  const today = page.locator(`[data-day="${day()}"] button`)
  await expect(today).toBeFocused()
  await expectFocusShows(page)
  await page.keyboard.press('Enter')
  await tabTo(page, form.getByRole('button', { name: 'Log activity' }))
  await page.keyboard.press('Enter')
  await expectMessage(page, 'Call logged.')
  await expectFocusShows(page)

  const entry = page.getByRole('region', { name: 'Timeline' }).getByRole('listitem').first()
  await expect(entry).toContainText('Agreed the start date')
  await tabTo(page, entry.getByRole('button', { name: /^Edit/ }))
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog')
  await type(page, dialog.getByLabel('Description'), ' with everyone')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(entry.getByRole('button', { name: /^Edit/ })).toBeFocused()

  // The follow-up is on the dashboard, and leaves it once it's done. The focus goes to the one beside it.
  await page.goto('/')
  const followUps = page.getByRole('region', { name: 'Follow-ups' })
  await tabTo(page, followUps.getByRole('button', { name: /more follow-ups/ }))
  await press(page, 'Enter')
  const box = followUps.getByRole('checkbox', { name: 'Mark done: Agreed the start date' })
  await page.keyboard.press('Shift+Tab')
  for (let i = 0; i < 40 && !(await box.evaluate((one) => one === document.activeElement)); i++) {
    await press(page, 'Shift+Tab')
  }
  await page.keyboard.press('Space')
  await expect(box).toHaveCount(0)
  await expect(followUps.getByRole('checkbox').and(page.locator(':focus'))).toHaveCount(1)
  await expectFocusShows(page)
})

for (const path of ['/', '/organizations', '/contacts', '/deals', '/pipeline', '/organizations/4', '/contacts/5', '/deals/50']) {
  test(`the focus shows at every stop on ${path}`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('main').getByRole('link').first()).toBeVisible()
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab')
      const { where, shows } = await focusShows(page)
      if (where === 'nowhere') break
      expect(shows, `The focus on ${where}`).toBe(true)
    }
  })
}
