// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { DealForm } from '@/crm/components/DealForm'
import { contact, crm, deal, organization } from '@/crm/logic/testData'
import { CrmContext } from '@/crm/queries'
import type { Deal, Stage } from '@/crm/types'
import { addDays, formatDay, toDay } from '@/lib/dates'

const today = toDay(new Date())
const in30Days = formatDay(addDays(today, 30))

const records = crm({
  organizations: [organization(1, { name: 'Harbor Logistics' }), organization(2, { name: 'Copperline Grocers' })],
  contacts: [
    contact(1, 1, { name: 'Dana Ruiz' }),
    contact(2, 1, { name: 'Omar Haddad' }),
    contact(3, 2, { name: 'Marcus Bell' }),
    contact(4, null, { name: 'Nina Alone' }),
  ],
})
const saved = deal(7, {
  name: 'Rooftop solar 180 kW',
  stage: 'proposal',
  probability: 55,
  value: 96_000,
  close_date: '2027-02-10',
})

/** What the form sent, as [method, address, body]. */
let sent: [string, string, Record<string, unknown>][]
beforeEach(() => {
  sent = []
  vi.stubGlobal('fetch', async (address: string, { method, body }: RequestInit) => {
    if (method !== 'GET') sent.push([method!, address, JSON.parse(body as string)])
    return new Response(JSON.stringify({ ...saved, new_customer: null }))
  })
})

function open(props: { deal?: Deal; stage?: Stage } = {}) {
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CrmContext value={records}>
        <DealForm {...props} onClose={onClose} />
      </CrmContext>
    </QueryClientProvider>,
  )
  return { user: userEvent.setup(), onClose }
}
type User = ReturnType<typeof userEvent.setup>

const probability = () => screen.getByRole('textbox', { name: 'Probability (%)' })
const closeDate = () => screen.getByRole('button', { name: 'Close date' })
const organizationPicker = () => screen.getByRole('combobox', { name: 'Organization' })
const contactPicker = () => screen.getByRole('combobox', { name: 'Main contact' })
const save = (user: User) => user.click(screen.getByRole('button', { name: 'Save' }))

async function choose(user: User, field: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: field }))
  await user.click(await screen.findByRole('option', { name: option }))
}

async function chooseDay(user: User, day: string) {
  await user.click(closeDate())
  const cell = (await screen.findByRole('grid')).querySelector(`[data-day="${day}"] button`)
  await user.click(cell!)
}

describe('probability', () => {
  test("follows the stage, can then be changed by hand, and follows the next stage's again", async () => {
    const { user } = open()
    expect(probability()).toHaveValue('5')
    await choose(user, 'Stage', 'Negotiation')
    expect(probability()).toHaveValue('70')

    await user.clear(probability())
    await user.type(probability(), '85')
    expect(probability()).toHaveValue('85')

    await choose(user, 'Stage', 'Qualified')
    expect(probability()).toHaveValue('20')
  })

  test('is locked for Won and Lost', async () => {
    const { user } = open()
    await choose(user, 'Stage', 'Won')
    expect(probability()).toHaveValue('100')
    expect(probability()).toBeDisabled()
    expect(screen.getByText('Won deals are always 100%.')).toBeVisible()

    await choose(user, 'Stage', 'Lost')
    expect(probability()).toHaveValue('0')
    expect(probability()).toBeDisabled()

    await choose(user, 'Stage', 'Proposal')
    expect(probability()).toHaveValue('40')
    expect(probability()).toBeEnabled()
  })

  test("going back to a saved deal's own stage brings its own probability back", async () => {
    const { user } = open({ deal: saved })
    await choose(user, 'Stage', 'Negotiation')
    await choose(user, 'Stage', 'Proposal')
    expect(probability()).toHaveValue('55')
  })
})

describe('main contact', () => {
  test("can't be chosen before the organization, and then only from the people who work there", async () => {
    const { user } = open()
    expect(contactPicker()).toBeDisabled()
    expect(screen.getByText('Choose an organization first.')).toBeVisible()

    await choose(user, 'Organization', 'Harbor Logistics')
    expect(contactPicker()).toBeEnabled()
    await user.click(contactPicker())
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Dana Ruiz', 'Omar Haddad'])
  })

  test('is cleared when another organization is chosen', async () => {
    const { user } = open()
    await choose(user, 'Organization', 'Harbor Logistics')
    await choose(user, 'Main contact', 'Dana Ruiz')
    await choose(user, 'Organization', 'Copperline Grocers')
    expect(contactPicker()).toHaveTextContent('Choose a main contact')
  })

  test("comes back with a saved deal's own organization, even if they work elsewhere now", async () => {
    const { user } = open({ deal: { ...saved, contact_id: 3 } })
    expect(contactPicker()).toHaveTextContent('Marcus Bell')
    await choose(user, 'Organization', 'Copperline Grocers')
    expect(contactPicker()).toHaveTextContent('Marcus Bell')
    await choose(user, 'Organization', 'Harbor Logistics')
    expect(contactPicker()).toHaveTextContent('Marcus Bell')
  })

  test('links left blank by a deleted record show None, and can be saved that way', async () => {
    const { user, onClose } = open({ deal: { ...saved, organization_id: null, contact_id: null } })
    expect(organizationPicker()).toHaveTextContent('None')
    expect(contactPicker()).toHaveTextContent('None')
    expect(contactPicker()).toBeDisabled()

    await user.type(screen.getByRole('textbox', { name: 'Name' }), ' and battery')
    await save(user)
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(sent).toEqual([['PATCH', '/api/deals/7', { name: 'Rooftop solar 180 kW and battery' }]])
  })
})

describe('close date', () => {
  test('starts 30 days out, and is today for Won and Lost', async () => {
    const { user } = open()
    expect(closeDate()).toHaveTextContent(in30Days)
    await choose(user, 'Stage', 'Won')
    expect(closeDate()).toHaveTextContent(formatDay(today))
    await choose(user, 'Stage', 'New')
    expect(closeDate()).toHaveTextContent(in30Days)
  })

  test('is today from the start when adding at Won', () => {
    open({ stage: 'won' })
    expect(closeDate()).toHaveTextContent(formatDay(today))
    expect(probability()).toHaveValue('100')
  })

  test('is kept once set by hand', async () => {
    const { user } = open()
    const day = `${addDays(today, 30).slice(0, 7)}-15`
    await chooseDay(user, day)
    expect(closeDate()).toHaveTextContent(formatDay(day))
    await choose(user, 'Stage', 'Won')
    expect(closeDate()).toHaveTextContent(formatDay(day))
  })

  test('of a saved deal shows today, and is locked, while it is being won', async () => {
    const { user } = open({ deal: saved })
    expect(closeDate()).toHaveTextContent('Feb 10, 2027')
    await choose(user, 'Stage', 'Won')
    expect(closeDate()).toHaveTextContent(formatDay(today))
    expect(closeDate()).toBeDisabled()
    await choose(user, 'Stage', 'Proposal')
    expect(closeDate()).toHaveTextContent('Feb 10, 2027')
    expect(closeDate()).toBeEnabled()
  })
})

describe('saving', () => {
  test('sends a new deal in full, with whole dollars', async () => {
    const { user, onClose } = open({ stage: 'qualified' })
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'EV chargers ×12')
    await choose(user, 'Organization', 'Harbor Logistics')
    await choose(user, 'Main contact', 'Omar Haddad')
    const value = screen.getByRole('textbox', { name: 'Value (US dollars)' })
    await user.type(value, '78000')
    await user.tab()
    expect(value).toHaveValue('78,000')

    await save(user)
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(sent).toEqual([
      [
        'POST',
        '/api/deals',
        {
          name: 'EV chargers ×12',
          organization_id: 1,
          contact_id: 2,
          stage: 'qualified',
          value: 78_000,
          probability: 20,
          close_date: addDays(today, 30),
        },
      ],
    ])
  })

  test("sends the probability with a new stage, even when it's the same as before", async () => {
    const { user, onClose } = open({ deal: saved })
    await choose(user, 'Stage', 'Negotiation')
    await user.clear(probability())
    await user.type(probability(), '55')
    await save(user)
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(sent[0]![2]).toEqual({ stage: 'negotiation', probability: 55 })
  })

  test('says what is missing, and sends nothing', async () => {
    const { user, onClose } = open()
    await save(user)
    expect(await screen.findByText('Enter a name')).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveFocus()
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAccessibleDescription('Enter a name')
    expect(screen.getByText('Enter whole dollars, from $0 to $100,000,000')).toBeVisible()
    expect(sent).toEqual([])
    expect(onClose).not.toHaveBeenCalled()
  })
})
