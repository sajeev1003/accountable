import { describe, expect, test } from 'vitest'
import type { Deal } from '@/crm/types'
import { activity, contact, crm, deal, organization } from './testData'
import { contactTimeline, dealTimeline, lastActivities, newestEntries, organizationTimeline, type Entry } from './timelines'

const harbor = 1
const copperline = 2
const dana = 1
const marcus = 2
const solar = 1
const lighting = 2
const at = (hour: number) => `2026-12-10T${String(hour).padStart(2, '0')}:00:00Z`

/** Dana works at Harbor and has the solar deal. Marcus works at Copperline and has the lighting deal. */
function records(changes: { deals?: Deal[]; danaWorksAt?: number } = {}) {
  return crm({
    organizations: [organization(harbor), organization(copperline)],
    contacts: [
      contact(dana, changes.danaWorksAt ?? harbor, { name: 'Dana Ruiz' }),
      contact(marcus, copperline, { name: 'Marcus Bell' }),
      contact(3, harbor, { name: 'Nobody Yet' }),
    ],
    deals: changes.deals ?? [
      deal(solar, { name: 'Rooftop solar 180 kW', organization_id: harbor, contact_id: dana, stage: 'won' }),
      deal(lighting, { name: 'LED retrofit, 3 stores', organization_id: copperline, contact_id: marcus }),
    ],
    activities: [
      activity(1, { contact_id: dana, occurred_at: at(9) }),
      activity(2, { deal_id: solar, occurred_at: at(11) }),
      activity(3, { deal_id: solar, type: 'stage_change', from_stage: 'negotiation', to_stage: 'won', occurred_at: at(14) }),
      activity(4, { contact_id: dana, type: 'status_change', occurred_at: at(14) }),
      activity(5, { contact_id: marcus, occurred_at: at(12) }),
      activity(6, { deal_id: lighting, occurred_at: at(10) }),
    ],
  })
}

const ids = (entries: Entry[]) => entries.map((entry) => entry.activity.id)

describe("a deal's timeline", () => {
  test('has what was logged on it and its stage changes, newest first', () => {
    expect(ids(dealTimeline(records(), solar))).toEqual([3, 2])
  })
})

describe("a contact's timeline", () => {
  test("includes their deals' entries, with nothing twice and ties by when saved", () => {
    expect(ids(contactTimeline(records(), dana))).toEqual([4, 3, 2, 1])
  })

  test('says which record each entry is on', () => {
    expect(contactTimeline(records(), dana).map((entry) => entry.on)).toEqual([
      { kind: 'contact', id: dana, name: 'Dana Ruiz' },
      { kind: 'deal', id: solar, name: 'Rooftop solar 180 kW' },
      { kind: 'deal', id: solar, name: 'Rooftop solar 180 kW' },
      { kind: 'contact', id: dana, name: 'Dana Ruiz' },
    ])
  })
})

describe("an organization's timeline", () => {
  test('has everything on its contacts and its deals, automatic entries included', () => {
    expect(ids(organizationTimeline(records(), harbor))).toEqual([4, 3, 2, 1])
    expect(ids(organizationTimeline(records(), copperline))).toEqual([5, 6])
  })
})

describe('timelines follow the current links', () => {
  test("a deal's history moves to its new main contact", () => {
    const moved = records({
      deals: [deal(solar, { organization_id: harbor, contact_id: 3 }), deal(lighting, { contact_id: marcus })],
    })
    expect(ids(contactTimeline(moved, dana))).toEqual([4, 1])
    expect(ids(contactTimeline(moved, 3))).toEqual([3, 2])
  })

  test("a contact's history moves with them, and their old organization keeps its deal's", () => {
    const moved = records({ danaWorksAt: copperline })
    expect(ids(organizationTimeline(moved, copperline))).toEqual([4, 5, 6, 1])
    expect(ids(organizationTimeline(moved, harbor))).toEqual([3, 2])
  })

  test('a deal with no main contact or organization is on nobody else', () => {
    const blank = records({ deals: [deal(solar, { organization_id: null, contact_id: null }), deal(lighting)] })
    expect(ids(dealTimeline(blank, solar))).toEqual([3, 2])
    expect(ids(contactTimeline(blank, dana))).toEqual([4, 6, 1])
    expect(ids(organizationTimeline(blank, harbor))).toEqual([4, 6, 1])
  })
})

test('an activity whose record has just been deleted is left out', () => {
  const left = crm({ contacts: [contact(dana, null)], activities: [activity(1, { contact_id: marcus }), activity(2, { deal_id: solar }), activity(3, { contact_id: dana })] })
  expect(ids(newestEntries(left, 6))).toEqual([3])
  expect([...lastActivities(left).keys()]).toEqual([dana])
})

describe('last activity', () => {
  test("is the top of each contact's timeline, deals included", () => {
    const all = records()
    const last = lastActivities(all)
    for (const { id } of all.contacts) expect(last.get(id)).toBe(contactTimeline(all, id)[0]?.activity)
    expect(last.get(marcus)?.id).toBe(5)
    expect(last.has(3)).toBe(false)
  })
})

describe('the newest entries', () => {
  test('are of any kind, newest first, and no more than asked for', () => {
    expect(ids(newestEntries(records(), 4))).toEqual([4, 3, 5, 2])
    expect(ids(newestEntries(records(), 6))).toEqual([4, 3, 5, 2, 6, 1])
    expect(newestEntries(crm({}), 6)).toEqual([])
  })

  test('are in order even within the same second', () => {
    const close = crm({
      contacts: [contact(dana, null)],
      activities: [
        activity(1, { contact_id: dana, occurred_at: '2026-12-10T09:00:00.250000Z' }),
        activity(2, { contact_id: dana, occurred_at: '2026-12-10T09:00:00Z' }),
      ],
    })
    expect(ids(newestEntries(close, 6))).toEqual([1, 2])
  })
})
