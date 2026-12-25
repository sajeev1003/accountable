// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { activity, contact, crm, deal, organization } from '@/crm/logic/testData'
import { DashboardPage } from '@/crm/pages/dashboard/DashboardPage'
import { CrmContext } from '@/crm/queries'
import type { Crm } from '@/crm/types'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 18, 15))
  // jsdom lays nothing out, so everything has a size here, or the charts would draw no axes.
  for (const [side, size] of [
    ['clientWidth', 400],
    ['clientHeight', 250],
    ['offsetWidth', 400],
    ['offsetHeight', 250],
  ] as const) {
    vi.spyOn(HTMLElement.prototype, side, 'get').mockReturnValue(size)
  }
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function many<Item>(count: number, make: (n: number) => Item): Item[] {
  return Array.from({ length: count }, (_, i) => make(i + 1))
}

/** Every piece of text on the screen, including what only a screen reader hears. */
function everythingWritten(): string[] {
  const texts: string[] = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) texts.push(walker.currentNode.textContent!)
  const labels = [...document.querySelectorAll('[aria-label]')].map((element) => element.getAttribute('aria-label')!)
  return [...texts, ...labels]
}

function showDashboard(data: Crm) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <CrmContext value={data}>
          <DashboardPage />
        </CrmContext>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const panel = (name: string) => screen.getByRole('region', { name })

test('every count on the dashboard is written with commas, such as 1,234', () => {
  const big = crm({
    organizations: [organization(1)],
    contacts: [contact(1, 1)],
    deals: [
      ...many(1234, (n) => deal(n, { name: 'Rooftop solar', stage: 'won', close_date: '2026-12-10', value: 100 })),
      ...many(1500, (n) => deal(10_000 + n, { name: 'Rooftop solar', stage: 'lost', close_date: '2026-12-11', value: 100 })),
      ...many(1100, (n) => deal(20_000 + n, { name: 'Rooftop solar', stage: 'proposal', position: n - 1, value: 100 })),
    ],
    activities: [
      ...many(1345, (n) => activity(n, { description: 'Call back', contact_id: 1, follow_up_date: '2026-11-02' })),
      ...many(1200, (n) => activity(10_000 + n, { description: 'Send quote', contact_id: 1, follow_up_date: '2026-12-18' })),
    ],
  })

  showDashboard(big)

  // Years, such as 2026, are the only figures of four digits or more that have no commas.
  const withoutCommas = everythingWritten().filter((text) =>
    (text.match(/\d{4,}/g) ?? []).some((digits) => !/^20\d\d$/.test(digits)),
  )
  expect(withoutCommas).toEqual([])

  expect(document.body).toHaveTextContent('You have 1,345 overdue follow-ups and 1,200 due today.')
  const followUps = panel('Follow-ups')
  expect(within(followUps).getByText('1,345 overdue')).toBeInTheDocument()
  expect(within(followUps).getByText('2,539 more follow-ups')).toBeInTheDocument()
  const december = (table: string) =>
    within(screen.getByRole('table', { name: table })).getByRole('rowheader', { name: 'December 2026' }).parentElement!
  expect(within(december('Revenue won by month')).getByText('1,234')).toBeInTheDocument()
  expect(within(december('Deals won and lost by month')).getByText('1,234')).toBeInTheDocument()
  expect(within(december('Deals won and lost by month')).getByText('1,500')).toBeInTheDocument()
})

describe('with no deals in the flow band', () => {
  const people = { organizations: [organization(1)], contacts: [contact(1, 1)] }

  test('it says there are no deals yet only when there are none at all', () => {
    showDashboard(crm(people))

    expect(panel('How value moves through the pipeline')).toHaveTextContent(
      'No deals yet. Add an organization and a contact, then start a deal with them.',
    )
  })

  test('with only deals closed more than 12 months ago, it and the charts say what they leave out', () => {
    showDashboard(
      crm({
        ...people,
        deals: [
          deal(1, { stage: 'won', close_date: '2025-11-30' }),
          deal(2, { stage: 'lost', close_date: '2024-03-08' }),
        ],
      }),
    )

    const band = panel('How value moves through the pipeline')
    expect(band).toHaveTextContent('No open deals, and none won or lost in the last 12 months.')
    expect(band).not.toHaveTextContent('No deals yet')
    expect(within(band).getByRole('link', { name: 'Go to the pipeline' })).toHaveAttribute('href', '/pipeline')
    expect(panel('Revenue won')).toHaveTextContent('Nothing won in the last 12 months.')
    expect(panel('Deals won and lost')).toHaveTextContent('No deals closed in the last 12 months.')
  })
})
