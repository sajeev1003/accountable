import type { Locator, Page } from '@playwright/test'
import type { Deal, Stage } from '../frontend/src/crm/types.ts'
import { expect, test, type Api } from './fixtures.ts'
import { breakSaving, choose, day, dollars, expectMessage, openSection, reload, requestFailed, row, search, shown } from './helpers.ts'

const stages: [Stage, string][] = [
  ['new', 'New'],
  ['qualified', 'Qualified'],
  ['proposal', 'Proposal'],
  ['negotiation', 'Negotiation'],
  ['won', 'Won'],
  ['lost', 'Lost'],
]
const open: Stage[] = ['new', 'qualified', 'proposal', 'negotiation']

const columnOf = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
/** Deals can share a name, so a card is found by the deal it opens. */
const cardOf = (within: Page | Locator, deal: Deal) => within.locator(`li a[href="/deals/${deal.id}"]`)

async function dealsIn(api: Api, stage: Stage): Promise<Deal[]> {
  return (await api.list('deals')).filter((deal) => deal.stage === stage).sort((a, b) => a.position - b.position)
}

/** The ids of the first cards in a column, from top to bottom. */
async function topCards(column: Locator, count: number): Promise<number[]> {
  const links = await column.locator('li a').evaluateAll((all) =>
    all
      .map((link) => ({ id: Number(link.getAttribute('href')!.split('/').pop()), top: link.getBoundingClientRect().top }))
      .sort((a, b) => a.top - b.top),
  )
  return links.slice(0, count).map(({ id }) => id)
}

async function expectTopCards(column: Locator, ids: number[]) {
  await expect.poll(() => topCards(column, ids.length)).toEqual(ids)
}

/**
 * Drags a card with the mouse, and holds it over another card or in the space below it. The held card takes the place
 * of the nearest one, and the gap on the board shows where it will go.
 */
async function drag(page: Page, card: Locator, target: Locator, where: 'on' | 'below' = 'on') {
  // Cards glide to their places after a move, so wait until they're still.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((animation) => animation.finished)))
  const from = (await card.boundingBox())!
  await page.mouse.move(from.x + 40, from.y + 30)
  await page.mouse.down()
  await page.mouse.move(from.x + 50, from.y + 40, { steps: 3 })
  const to = (await target.boundingBox())!
  // The card is held 30px below its top. It stops a little off, as a person's would.
  await page.mouse.move(to.x + 50, to.y + 30 + (where === 'on' ? -15 : to.height), { steps: 12 })
}

/** Presses a key at a person's pace. The board needs a moment after Space before it can follow the arrows. */
async function press(page: Page, key: string) {
  await page.waitForTimeout(100)
  await page.keyboard.press(key)
}

async function expectFigures(column: Locator, deals: Deal[]) {
  const value = deals.reduce((sum, deal) => sum + deal.value, 0)
  await expect(column.locator('header')).toContainText(String(deals.length))
  await expect(column.getByText(dollars(value), { exact: true }).first()).toBeVisible()
}

/** The two figures at the top, worked out from the API's data. */
function boardFigures(deals: Deal[]) {
  const its = deals.filter((deal) => open.includes(deal.stage))
  return {
    count: its.length,
    value: dollars(its.reduce((sum, deal) => sum + deal.value, 0)),
    expected: dollars(its.reduce((sum, deal) => sum + (deal.value * deal.probability) / 100, 0)),
  }
}

async function expectBoardFigures(page: Page, { count, value, expected }: ReturnType<typeof boardFigures>) {
  const header = page.getByRole('main').locator('dl').first()
  await expect(header.getByText(`Open deals, ${count} in all`)).toBeVisible()
  await expect(header.getByText(value, { exact: true })).toBeVisible()
  await expect(header.getByText(expected, { exact: true })).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/pipeline')
  await expect(columnOf(page, 'Lost').getByRole('listitem').first()).toBeVisible()
})

test('every deal is on the board, in its stage and in order, with the right figures', async ({ page, api }) => {
  expect(await page.getByRole('main').getByRole('region').evaluateAll((all) => all.map((one) => one.ariaLabel))).toEqual(
    stages.map(([, name]) => name),
  )
  await expectBoardFigures(page, boardFigures(await api.list('deals')))
  for (const [stage, name] of stages) {
    const deals = await dealsIn(api, stage)
    await expectFigures(columnOf(page, name), deals)
    await expectTopCards(columnOf(page, name), deals.slice(0, 6).map(({ id }) => id))
  }
})

test('a card shows its deal, and opens it', async ({ page, api }) => {
  const [deal] = await dealsIn(api, 'proposal')
  const organization = (await api.list('organizations')).find(({ id }) => id === deal!.organization_id)!
  const card = cardOf(page, deal!)
  for (const text of [deal!.name, organization.name, dollars(deal!.value), `${deal!.probability}%`, shown(deal!.close_date)]) {
    await expect(card).toContainText(text)
  }
  await card.click()
  await expect(page).toHaveURL(`/deals/${deal!.id}`)
  await expect(page.getByRole('heading', { level: 1, name: deal!.name })).toBeVisible()
})

test('late cards have a badge, and no others do', async ({ page, api }) => {
  for (const [stage, name] of stages.slice(0, 4)) {
    for (const deal of await dealsIn(api, stage)) {
      const card = cardOf(columnOf(page, name), deal)
      await card.scrollIntoViewIfNeeded()
      await expect(card.getByText('Late', { exact: true })).toHaveCount(deal.close_date < day() ? 1 : 0)
    }
  }
  await expect(columnOf(page, 'Won').getByText('Late', { exact: true })).toHaveCount(0)
})

test('drag to another column: the stage, probability and totals change at once, and survive a reload', async ({
  page,
  api,
}) => {
  const before = await api.list('deals')
  const [moved, ...left] = await dealsIn(api, 'new')
  const [first, second, ...rest] = await dealsIn(api, 'negotiation')
  const after = before.map((deal) => (deal.id === moved!.id ? { ...deal, stage: 'negotiation' as const, probability: 70 } : deal))

  // The answer is held back, so whatever the board shows is from before the move was saved.
  let answer = () => {}
  const held = new Promise<void>((resolve) => (answer = resolve))
  await page.route('**/api/deals/*/move', async (route) => {
    await held
    await route.continue()
  })

  await drag(page, cardOf(page, moved!), cardOf(page, second!))
  await page.mouse.up()
  const order = [first, moved, second, ...rest].map((deal) => deal!.id).slice(0, 5)
  await expectTopCards(columnOf(page, 'Negotiation'), order)
  await expectFigures(columnOf(page, 'Negotiation'), [first!, moved!, second!, ...rest])
  await expectFigures(columnOf(page, 'New'), left)
  await expectBoardFigures(page, boardFigures(after))
  await expect(cardOf(page, moved!)).toContainText('70%')
  expect((await dealsIn(api, 'negotiation')).map(({ id }) => id), 'Not saved yet').not.toContain(moved!.id)

  answer()
  await expectMessage(page, 'Moved to Negotiation.')
  await reload(page)
  await expectTopCards(columnOf(page, 'Negotiation'), order)
  await expectBoardFigures(page, boardFigures(after))

  await openSection(page, 'Deals')
  await search(page, moved!.name)
  const its = page.getByRole('row').filter({ has: page.locator(`a[href="/deals/${moved!.id}"]`) })
  await expect(its).toContainText('Negotiation')
  await expect(its).toContainText('70%')
})

test('drag within a column: the new place survives a reload, and nothing else changes', async ({ page, api }) => {
  const [first, second, third, fourth] = await dealsIn(api, 'qualified')
  const figures = boardFigures(await api.list('deals'))
  await drag(page, cardOf(page, first!), cardOf(page, third!))
  await page.mouse.up()
  const order = [second, third, first, fourth].map((deal) => deal!.id)
  await expectTopCards(columnOf(page, 'Qualified'), order)
  await expect.poll(async () => (await dealsIn(api, 'qualified')).slice(0, 4).map(({ id }) => id)).toEqual(order)
  await reload(page)
  await expectTopCards(columnOf(page, 'Qualified'), order)
  await expectBoardFigures(page, figures)
})

test('drag to Won: it closes today and its contact becomes a customer, who stays one if it reopens', async ({
  page,
  api,
}) => {
  const organization = (await api.list('organizations'))[0]!
  const contact = await api.post('contacts', {
    name: 'Robin Vale',
    organization_id: organization.id,
    status: 'lead',
  })
  const { id } = await api.post('deals', {
    name: 'Rooftop solar for the depot',
    organization_id: organization.id,
    contact_id: contact.id,
    stage: 'new',
    value: 12_000,
    probability: 5,
    close_date: day(40),
  })
  await reload(page)
  const deal = (await api.list('deals')).find((one) => one.id === id)!
  await cardOf(page, deal).scrollIntoViewIfNeeded()
  await drag(page, cardOf(page, deal), columnOf(page, 'Won').getByRole('listitem').first())
  await page.mouse.up()
  await expectMessage(page, `Moved to Won. Robin Vale is now a customer. The close date is now ${shown(day())}.`)
  const card = cardOf(columnOf(page, 'Won'), deal)
  await expect(card).toContainText('100%')
  await expect(card).toContainText(shown(day()))

  await drag(page, card, columnOf(page, 'Proposal').getByRole('listitem').first())
  await page.mouse.up()
  await expectMessage(page, 'Moved to Proposal.')
  await expect(cardOf(columnOf(page, 'Proposal'), deal)).toContainText('40%')
  await openSection(page, 'Contacts')
  await search(page, 'Robin Vale')
  await expect(row(page, 'Robin Vale')).toContainText('Customer')
})

test('add a deal in a column, which starts at that stage', async ({ page, api }) => {
  const contact = (await api.list('contacts')).find(({ organization_id }) => organization_id !== null)!
  const organization = (await api.list('organizations')).find(({ id }) => id === contact.organization_id)!
  for (const [stage, name] of [stages[2]!, stages[4]!]) {
    await columnOf(page, name).getByRole('button', { name: `Add deal to ${name}` }).click()
    const dialog = page.getByRole('dialog', { name: 'New deal' })
    await expect(dialog.getByRole('combobox', { name: 'Stage' })).toHaveText(name)
    await dialog.getByRole('textbox', { name: 'Name' }).fill(`Audit for ${name}`)
    await choose(dialog, 'Organization', organization.name)
    await choose(dialog, 'Main contact', contact.name)
    await dialog.getByRole('textbox', { name: 'Value' }).fill('4500')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expectMessage(page, `Audit for ${name} added.`)
    const added = (await api.list('deals')).find((deal) => deal.name === `Audit for ${name}`)!
    expect(added.stage).toBe(stage)
    const card = cardOf(columnOf(page, name), added)
    await card.scrollIntoViewIfNeeded()
    await expect(card).toBeVisible()
  }
})

test('move a card with the keyboard', async ({ page, api }) => {
  const [first, second, ...others] = await dealsIn(api, 'new')
  const [top, next] = await dealsIn(api, 'qualified')
  const status = page.locator('[id^="DndLiveRegion"]')
  const card = cardOf(page, second!)

  // Escape puts it back.
  await card.focus()
  await press(page, 'Space')
  await expect(status).toHaveText(`${second!.name} is at place 2 in New.`)
  await press(page, 'ArrowRight')
  await expect(status).toHaveText(`${second!.name} is at place 2 in Qualified.`)
  await press(page, 'Escape')
  await expect(status).toHaveText(`${second!.name} put back.`)
  await expectTopCards(columnOf(page, 'New'), [first!.id, second!.id])
  await expect(card).toBeFocused()

  // Into the next column, then up to its top.
  await press(page, 'Space')
  await expect(status).toHaveText(`${second!.name} is at place 2 in New.`)
  await press(page, 'ArrowRight')
  await expect(status).toHaveText(`${second!.name} is at place 2 in Qualified.`)
  await press(page, 'ArrowUp')
  await expect(status).toHaveText(`${second!.name} is at place 1 in Qualified.`)
  await press(page, 'Space')
  await expectMessage(page, 'Moved to Qualified.')
  await expect(card).toBeFocused()
  const order = [second, top, next].map((deal) => deal!.id)
  await expectTopCards(columnOf(page, 'Qualified'), order)
  await expectTopCards(columnOf(page, 'New'), [first!.id, others[0]!.id])

  await reload(page)
  await expectTopCards(columnOf(page, 'Qualified'), order)
  await card.focus()
  await press(page, 'Enter')
  await expect(page).toHaveURL(`/deals/${second!.id}`)
})

test('two quick moves are saved one after the other, and both stick', async ({ page, api }) => {
  const [first, second] = await dealsIn(api, 'new')
  let waiting = 0
  let most = 0
  await page.route('**/api/deals/*/move', async (route) => {
    most = Math.max(most, ++waiting)
    await new Promise((resolve) => setTimeout(resolve, 700))
    const response = await route.fetch()
    waiting -= 1
    await route.fulfill({ response })
  })
  const target = columnOf(page, 'Proposal').getByRole('listitem').first()
  await drag(page, cardOf(page, first!), target)
  await page.mouse.up()
  await drag(page, cardOf(page, second!), target)
  await page.mouse.up()
  await expectTopCards(columnOf(page, 'Proposal'), [second!.id, first!.id])
  await expect.poll(async () => (await dealsIn(api, 'proposal')).slice(0, 2).map(({ id }) => id)).toEqual([second!.id, first!.id])
  expect(most, 'Moves being saved at the same time').toBe(1)
  await reload(page)
  await expectTopCards(columnOf(page, 'Proposal'), [second!.id, first!.id])
})

test("a move that can't be saved puts the card back, and says so", async ({ page, api, consoleWatch }) => {
  consoleWatch.allow(requestFailed)
  const [first, second] = await dealsIn(api, 'new')
  const figures = boardFigures(await api.list('deals'))
  const mend = await breakSaving(page)
  await drag(page, cardOf(page, first!), columnOf(page, 'Won').getByRole('listitem').first())
  await page.mouse.up()
  await expectMessage(page, `${first!.name} wasn't moved.`)
  await expectTopCards(columnOf(page, 'New'), [first!.id, second!.id])
  await expectBoardFigures(page, figures)

  await mend()
  await drag(page, cardOf(page, first!), columnOf(page, 'Won').getByRole('listitem').first())
  await page.mouse.up()
  await expect(cardOf(columnOf(page, 'Won'), first!)).toBeVisible()
  await expect.poll(async () => (await dealsIn(api, 'won'))[0]!.id).toBe(first!.id)
})

test('a move that fails because the deal has gone brings the board up to date', async ({ page, api, request, consoleWatch }) => {
  consoleWatch.allow(requestFailed)
  const [first, second] = await dealsIn(api, 'new')
  // Deleted somewhere else, such as in another tab, after the board was loaded.
  expect((await request.delete(`/api/deals/${first!.id}`)).status()).toBe(204)
  await expect(cardOf(page, first!)).toBeVisible()

  await drag(page, cardOf(page, first!), columnOf(page, 'Won').getByRole('listitem').first())
  await page.mouse.up()
  await expectMessage(page, `${first!.name} wasn't moved.`)
  await expect(cardOf(page, first!)).toHaveCount(0)
  await expectTopCards(columnOf(page, 'New'), [second!.id])
})

test('all six columns fit without sideways scrolling, and each scrolls on its own', async ({ page, api }) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(viewport)
    const boxes = await Promise.all(stages.map(([, name]) => columnOf(page, name).boundingBox()))
    const widths = boxes.map((box) => Math.round(box!.width))
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(180)
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1)
    // The scrollbars sit between the columns, so they don't make the cards narrower than their headers.
    for (const [index, [, name]] of stages.entries()) {
      const card = (await columnOf(page, name).getByRole('listitem').first().boundingBox())!
      expect(Math.abs(card.x - boxes[index]!.x)).toBeLessThanOrEqual(1)
      expect(Math.abs(card.width - boxes[index]!.width)).toBeLessThanOrEqual(1)
    }
    const last = boxes.at(-1)!
    expect(last.x + last.width).toBeLessThanOrEqual(viewport.width)
    const page_ = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])
    expect(page_).toEqual([viewport.width, viewport.height])
  }

  const won = await dealsIn(api, 'won')
  const firstNew = cardOf(page, (await dealsIn(api, 'new'))[0]!)
  const place = await firstNew.boundingBox()
  await columnOf(page, 'Won').hover()
  await page.mouse.wheel(0, 100_000)
  await expect(cardOf(page, won.at(-1)!)).toBeInViewport({ ratio: 1 })
  expect(await firstNew.boundingBox()).toEqual(place)
})

test('an empty column takes a card, with the mouse and with the keyboard', async ({ page, api }) => {
  for (const deal of await dealsIn(api, 'negotiation')) {
    expect((await page.request.delete(`/api/deals/${deal.id}`)).ok()).toBe(true)
  }
  await reload(page)
  const negotiation = columnOf(page, 'Negotiation')
  const [first, second] = await dealsIn(api, 'proposal')
  await expect(cardOf(page, first!)).toBeVisible()
  await expectFigures(negotiation, [])

  await cardOf(page, first!).focus()
  const status = page.locator('[id^="DndLiveRegion"]')
  await press(page, 'Space')
  await expect(status).toHaveText(`${first!.name} is at place 1 in Proposal.`)
  await press(page, 'ArrowRight')
  await expect(status).toHaveText(`${first!.name} is at place 1 in Negotiation.`)
  // On to the next column and back, which is empty again in between.
  await press(page, 'ArrowRight')
  await expect(status).toHaveText(`${first!.name} is at place 1 in Won.`)
  await press(page, 'Escape')
  await expect(cardOf(columnOf(page, 'Proposal'), first!)).toBeFocused()

  await drag(page, cardOf(page, first!), negotiation.getByRole('list'))
  await page.mouse.up()
  await expectMessage(page, 'Moved to Negotiation.')
  await drag(page, cardOf(page, second!), cardOf(negotiation, first!), 'below')
  await page.mouse.up()
  await expectTopCards(negotiation, [first!.id, second!.id])
  await expect.poll(async () => (await dealsIn(api, 'negotiation')).map(({ id }) => id)).toEqual([first!.id, second!.id])
})
