import type { Page } from '@playwright/test'
import type { Activity, Deal, Stage } from '../frontend/src/crm/types.ts'
import { expect, test } from './fixtures.ts'
import { chooseDay, day, dollars, expectMessage, openSection, shown } from './helpers.ts'

// Every figure here is worked out from the API's data, without the app's own code, then compared with the screen.

const path: [Stage, string][] = [
  ['new', 'New'],
  ['qualified', 'Qualified'],
  ['proposal', 'Proposal'],
  ['negotiation', 'Negotiation'],
  ['won', 'Won'],
]
const open = path.slice(0, 4)
const isOpen = (stage: Stage | null) => open.some(([key]) => key === stage)

const panel = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const sum = (deals: Deal[]) => deals.reduce((value, deal) => value + deal.value, 0)
const expected = (deals: Deal[]) => deals.reduce((value, deal) => value + (deal.value * deal.probability) / 100, 0)
const deals = (count: number) => `${count} deal${count === 1 ? '' : 's'}`
const percent = (part: number, whole: number) => `${Math.round((part / whole) * 100)}%`
const short = (amount: number) =>
  amount >= 999_500 ? `$${Math.round(amount / 100_000) / 10}M` : amount >= 1000 ? `$${Math.round(amount / 1000)}k` : `$${amount}`

/** This month and the 11 before it, such as "2026-12", oldest first. */
function months(): string[] {
  const now = new Date()
  return Array.from({ length: 12 }, (_, i) => {
    const month = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1)
    return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`
  })
}

/** Finds one of the four figures at the top by the start of its label. */
async function expectFigure(page: Page, label: string, figure: string) {
  const one = page.getByRole('main').locator('dl > div').filter({ has: page.getByText(label, { exact: true }) })
  await expect(one.getByRole('definition')).toHaveText(figure)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
})

test('the header has the date, a greeting, what is due and the four figures', async ({ page, api }) => {
  const all = await api.list('deals')
  const still = all.filter(({ stage }) => isOpen(stage))
  const closed = all.filter((deal) => !isOpen(deal.stage) && months().includes(deal.close_date.slice(0, 7)))
  const won = closed.filter(({ stage }) => stage === 'won')
  const now = won.filter((deal) => deal.close_date.startsWith(day().slice(0, 7)))

  const main = page.getByRole('main')
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  await expect(main.getByText(today, { exact: true })).toBeVisible()
  await expect(main.getByRole('heading', { level: 1 })).toHaveText(
    /^Good (morning|afternoon|evening)\. Here's where sales stand\.$/,
  )
  await expect(main.getByText('You have 6 overdue follow-ups and 2 due today.')).toBeVisible()
  await expectFigure(page, `Won this month, ${deals(now.length)}`, dollars(sum(now)))
  await expectFigure(page, `Open pipeline, ${deals(still.length)}`, dollars(sum(still)))
  await expectFigure(page, 'Expected revenue', dollars(expected(still)))
  await expectFigure(page, 'Win rate, 12 months', percent(won.length, closed.length))
})

test('the flow band shows what reached each stage, what carried on and what was lost', async ({ page, api }) => {
  const all = (await api.list('deals')).filter(
    (deal) => isOpen(deal.stage) || months().includes(deal.close_date.slice(0, 7)),
  )
  const entries = (await api.list('activities'))
    .filter(({ type }) => type === 'stage_change')
    .sort((a, b) => a.occurred_at.localeCompare(b.occurred_at) || a.id - b.id)
  const furthest = (deal: Deal): number => {
    let stage: Stage = deal.stage
    if (stage === 'lost') {
      const its = entries.filter(({ deal_id }) => deal_id === deal.id).flatMap((entry) => [entry.from_stage, entry.to_stage])
      stage = its.filter(isOpen).at(-1) ?? 'new'
    }
    return path.findIndex(([key]) => key === stage)
  }

  const blocks = panel(page, 'How value moves through the pipeline').getByRole('listitem')
  await expect(blocks).toHaveCount(5)
  const reached = path.map((_, i) => all.filter((deal) => furthest(deal) >= i))
  for (const [i, [, name]] of path.entries()) {
    const block = blocks.nth(i)
    await expect(block.getByRole('heading')).toHaveText(name)
    await expect(block.getByText(dollars(sum(reached[i]!)), { exact: true })).toBeVisible()
    await expect(block.getByText(deals(reached[i]!.length), { exact: true })).toBeVisible()
    await expect(block.getByText(percent(sum(reached[i]!), sum(reached[0]!)), { exact: true }).first()).toBeVisible()
    if (i === 4) continue
    const lost = all.filter((deal) => deal.stage === 'lost' && furthest(deal) === i)
    await expect(block.getByText(`${short(sum(lost))} lost`)).toBeVisible()
    await expect(block).toContainText(
      `${percent(sum(reached[i + 1]!), sum(reached[i]!))} carried on to ${path[i + 1]![1]}`,
    )
  }
  expect(reached[4]!.every(({ stage }) => stage === 'won')).toBe(true)
})

test('the two charts show each month, and its figures when pointed at', async ({ page, api }) => {
  const all = await api.list('deals')
  const closedIn = (month: string, stage: Stage) =>
    all.filter((deal) => deal.stage === stage && deal.close_date.startsWith(month))
  const name = (month: string) =>
    new Date(`${month}-15T12:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  const revenue = panel(page, 'Revenue won')
  const results = panel(page, 'Deals won and lost')
  const won = months().map((month) => closedIn(month, 'won'))
  const lost = months().map((month) => closedIn(month, 'lost'))
  await expect(revenue.getByText(dollars(sum(won.flat())), { exact: true }).first()).toBeVisible()
  await expect(revenue.getByRole('row')).toHaveText([
    'MonthWonDeals',
    ...months().map((month, i) => `${name(month)}${dollars(sum(won[i]!))}${won[i]!.length}`),
  ])
  await expect(results.getByRole('row')).toHaveText([
    'MonthWonLost',
    ...months().map((month, i) => `${name(month)}${won[i]!.length}${lost[i]!.length}`),
  ])

  const last = months()[11]!
  const box = (await revenue.locator('.recharts-surface').first().boundingBox())!
  await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2)
  const tip = revenue.locator('.recharts-tooltip-wrapper')
  await expect(tip).toContainText(name(last))
  await expect(tip).toContainText(`${dollars(sum(won[11]!))} from ${deals(won[11]!.length)}`)

  await results.scrollIntoViewIfNeeded()
  const bars = (await results.locator('.recharts-surface').first().boundingBox())!
  await page.mouse.move(bars.x + bars.width - 10, bars.y + bars.height / 2)
  await expect(results.locator('.recharts-tooltip-wrapper')).toContainText(
    `${name(last)}${won[11]!.length}won${lost[11]!.length}lost`,
  )
})

test('open pipeline has a row for each open stage', async ({ page, api }) => {
  const all = await api.list('deals')
  const rows = panel(page, 'Open pipeline').getByRole('listitem')
  await expect(rows).toHaveCount(4)
  for (const [i, [key, name]] of open.entries()) {
    const its = all.filter(({ stage }) => stage === key)
    for (const text of [name, deals(its.length), dollars(sum(its)), `${dollars(expected(its))} expected`]) {
      await expect(rows.nth(i)).toContainText(text)
    }
  }
})

test('recent activity is the 6 newest entries, with links to their records', async ({ page, api }) => {
  const newest = (await api.list('activities'))
    .sort((a, b) => b.occurred_at.localeCompare(a.occurred_at) || b.id - a.id)
    .slice(0, 6)
  const rows = panel(page, 'Recent activity').getByRole('listitem')
  await expect(rows).toHaveCount(6)
  for (const [i, entry] of newest.entries()) {
    await expect(rows.nth(i)).toContainText(entry.description)
    await expect(rows.nth(i).getByRole('link')).toHaveAttribute(
      'href',
      entry.deal_id === null ? `/contacts/${entry.contact_id}` : `/deals/${entry.deal_id}`,
    )
  }
})

/** The follow-ups that should show, soonest first. */
function dueSoon(activities: Activity[]) {
  return activities
    .filter(({ done, follow_up_date }) => !done && follow_up_date !== null && follow_up_date <= day(14))
    .map(({ follow_up_date, description }) => ({ due: follow_up_date!, description }))
    .sort((a, b) => a.due.localeCompare(b.due))
}

test('follow-ups start with 3 overdue, 2 due today and 1 upcoming, and open to the whole list', async ({ page, api }) => {
  const all = dueSoon(await api.list('activities'))
  const overdue = all.filter(({ due }) => due < day())
  expect([overdue.length, all.filter(({ due }) => due === day()).length, all.length]).toEqual([6, 2, 16])
  const label = (due: string) => (due === day() ? 'Today' : shown(due).replace(/, \d+$/, ''))

  const followUps = panel(page, 'Follow-ups')
  const dates = followUps.getByRole('time')
  await expect(followUps.getByText('6 overdue', { exact: true })).toBeVisible()
  await expect(dates).toHaveText([...overdue.slice(0, 3), ...all.slice(6, 9)].map(({ due }) => label(due)))
  const late = Math.round((Date.parse(day()) - Date.parse(overdue[0]!.due)) / 86_400_000)
  await expect(followUps.getByRole('listitem').first()).toContainText(`${late} day${late === 1 ? '' : 's'} overdue`)

  const height = (await followUps.boundingBox())!.height
  await followUps.getByRole('button', { name: '10 more follow-ups' }).click()
  await expect(dates).toHaveText(all.map(({ due }) => label(due)))
  expect(Math.abs((await followUps.boundingBox())!.height - height)).toBeLessThanOrEqual(2)
  await followUps.getByRole('listitem').last().scrollIntoViewIfNeeded()
  await expect(followUps.getByRole('listitem').last()).toBeInViewport()
  await followUps.getByRole('button', { name: 'Show fewer' }).click()
  await expect(dates).toHaveCount(6)
})

test('winning a deal and adding a follow-up change the dashboard straight away', async ({ page, api }) => {
  const all = await api.list('deals')
  const deal = all.find(({ stage }) => stage === 'negotiation')!
  const still = all.filter(({ stage, id }) => isOpen(stage) && id !== deal.id)
  const now = all.filter(({ stage, close_date }) => stage === 'won' && close_date.startsWith(day().slice(0, 7)))

  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Won' }).click()
  await expectMessage(page, 'Moved to Won.')
  const form = page.getByRole('form', { name: 'Log activity' })
  await form.getByLabel('Description').fill('Arrange the thank-you visit')
  await chooseDay(page, 'Follow-up date (optional)', day())
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expectMessage(page, 'Note logged.')

  await openSection(page, 'Dashboard')
  await expectFigure(page, `Won this month, ${deals(now.length + 1)}`, dollars(sum(now) + deal.value))
  await expectFigure(page, `Open pipeline, ${deals(still.length)}`, dollars(sum(still)))
  await expectFigure(page, 'Expected revenue', dollars(expected(still)))
  await expect(page.getByText('You have 6 overdue follow-ups and 3 due today.')).toBeVisible()
  await expect(panel(page, 'Follow-ups')).toContainText('Arrange the thank-you visit')
  await expect(panel(page, 'Recent activity').getByRole('listitem').first()).toContainText('Arrange the thank-you visit')
})
