import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { column, row } from './helpers.ts'

/**
 * The spec's budgets, in milliseconds, with the large set of data. The test prints the real times and fails at twice
 * the budget, because timings on a busy computer vary.
 */
const OPENING = 1000
const UPDATING = 200

test.use({ data: 'large' })

const times: { what: string; took: number; budget: number }[] = []

function record(what: string, took: number, budget: number) {
  times.push({ what, took, budget })
  expect.soft(took, what).toBeLessThan(budget * 2)
}

test.afterAll(() => {
  if (times.length === 0) return
  console.log('\nTimes with the large set of data:')
  for (const { what, took, budget } of times) {
    console.log(`  ${`${Math.round(took)} ms`.padStart(8)}  ${what}${took > budget ? `  (over the budget of ${budget} ms)` : ''}`)
  }
})

/** Times an action from the click or the key press until the table has changed and been drawn. */
async function timeUpdate(page: Page, act: () => Promise<void>, changed: () => Promise<void>): Promise<number> {
  await expect(page.getByRole('table')).toBeVisible()
  await page.evaluate(() => {
    const timing = { start: 0, end: 0 }
    Object.assign(window, { timing })
    for (const type of ['click', 'input']) {
      window.addEventListener(type, () => (timing.start ||= performance.now()), { capture: true, once: true })
    }
    new MutationObserver(() => requestAnimationFrame(() => setTimeout(() => (timing.end = performance.now())))).observe(
      document.querySelector('table')!,
      { subtree: true, childList: true, characterData: true, attributes: true },
    )
  })
  await act()
  await changed()
  await page.waitForTimeout(100)
  const { start, end } = await page.evaluate(() => (window as unknown as { timing: { start: number; end: number } }).timing)
  expect(start, 'The action should have started').toBeGreaterThan(0)
  expect(end, 'The table should have changed').toBeGreaterThan(start)
  return end - start
}

test('each screen shows its data within a second of opening', async ({ page, api }) => {
  const [organization] = await api.list('organizations')
  const [contact] = await api.list('contacts')
  const [deal] = await api.list('deals')
  const screens = [
    { what: 'Dashboard', path: '/', shows: page.getByRole('region', { name: 'Recent activity' }).getByRole('link').first() },
    { what: 'Organizations', path: '/organizations', shows: page.getByRole('cell').first() },
    { what: 'Contacts', path: '/contacts', shows: page.getByRole('cell').first() },
    { what: 'Deals', path: '/deals', shows: page.getByRole('cell').first() },
    { what: 'Pipeline', path: '/pipeline', shows: page.getByRole('region', { name: 'Lost' }).getByRole('listitem').first() },
    { what: 'An organization', path: `/organizations/${organization!.id}`, shows: page.getByRole('heading', { level: 1, name: organization!.name }) },
    { what: 'A contact', path: `/contacts/${contact!.id}`, shows: page.getByRole('heading', { level: 1, name: contact!.name }) },
    { what: 'A deal', path: `/deals/${deal!.id}`, shows: page.getByRole('heading', { level: 1, name: deal!.name }) },
  ]
  // The development server prepares each file the first time it's asked for, so that visit doesn't count.
  await page.goto('/')
  await expect(screens[0]!.shows).toBeVisible()
  for (const { what, path, shows } of screens) {
    const start = Date.now()
    await page.goto(path, { waitUntil: 'commit' })
    await shows.waitFor()
    record(`open ${what}`, Date.now() - start, OPENING)
  }
})

for (const { path, sortBy } of [
  { path: '/organizations', sortBy: 'Open pipeline value' },
  { path: '/contacts', sortBy: 'Last activity' },
  { path: '/deals', sortBy: 'Expected revenue' },
]) {
  test(`searching, sorting and paging ${path} update within a fifth of a second`, async ({ page }) => {
    await page.goto(path)
    const heading = page.getByRole('columnheader').filter({ has: page.getByRole('button', { name: sortBy }) })
    const took = {
      sort: await timeUpdate(
        page,
        () => page.getByRole('button', { name: sortBy }).click(),
        () => expect(heading).toHaveAttribute('aria-sort', /ascending|descending/),
      ),
      'go to the next page of': await timeUpdate(
        page,
        () => page.getByRole('button', { name: 'Next page' }).click(),
        () => expect(page.getByText(/^26–50 of/)).toBeVisible(),
      ),
    }
    const [name] = await column(page, 'Name')
    const search = await timeUpdate(
      page,
      () => page.getByRole('searchbox').fill(name!),
      () => expect(row(page, name!).first()).toBeVisible(),
    )
    for (const [what, time] of Object.entries({ ...took, search })) record(`${what} ${path.slice(1)}`, time, UPDATING)
  })
}

test('the contact status filter updates within a fifth of a second', async ({ page }) => {
  await page.goto('/contacts')
  const took = await timeUpdate(
    page,
    () => page.getByRole('radio', { name: /^Customer/ }).click(),
    async () => expect.poll(async () => new Set(await column(page, 'Status'))).toEqual(new Set(['Customer'])),
  )
  record('filter contacts', took, UPDATING)
})

test('a dropped card changes the figures the moment it lands', async ({ page, api }) => {
  await page.goto('/pipeline')
  const count = (await api.list('deals')).filter(({ stage }) => stage === 'new').length
  const from = page.getByRole('region', { name: 'New', exact: true })
  const card = from.getByRole('listitem').first()
  const target = page.getByRole('region', { name: 'Proposal' }).getByRole('listitem').first()
  const start = (await card.boundingBox())!
  const end = (await target.boundingBox())!
  await page.mouse.move(start.x + 40, start.y + 30)
  await page.mouse.down()
  await page.mouse.move(start.x + 60, start.y + 40, { steps: 3 })
  await page.mouse.move(end.x + 50, end.y + 30, { steps: 15 })
  await page.evaluate(() => {
    const timing = { start: 0, end: 0 }
    Object.assign(window, { timing })
    window.addEventListener('pointerup', () => (timing.start = performance.now()), { capture: true, once: true })
    new MutationObserver(() => requestAnimationFrame(() => setTimeout(() => (timing.end ||= performance.now())))).observe(
      document.querySelector('section[aria-label="New"] header')!,
      { subtree: true, childList: true, characterData: true },
    )
  })
  await page.mouse.up()
  await expect(from.locator('header')).toContainText(String(count - 1))
  await page.waitForTimeout(100)
  const timing = await page.evaluate(() => (window as unknown as { timing: { start: number; end: number } }).timing)
  record('drop a card', timing.end - timing.start, UPDATING)
})
