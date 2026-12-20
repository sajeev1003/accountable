import { expect, test } from 'vitest'
import type { Stage } from '@/crm/types'
import { isLate, isOpen, STAGES, stageName, stageOrder, usualProbability } from './stages'

const all: Stage[] = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']

test('the stages are in pipeline order, with their names', () => {
  expect(STAGES.map((stage) => stage.key)).toEqual(all)
  expect(all.map(stageOrder)).toEqual([0, 1, 2, 3, 4, 5])
  expect(all.map(stageName)).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
})

test('every stage but Won and Lost is open', () => {
  expect(all.filter(isOpen)).toEqual(['new', 'qualified', 'proposal', 'negotiation'])
})

test('each stage has its usual probability', () => {
  expect(all.map(usualProbability)).toEqual([5, 20, 40, 70, 100, 0])
})

test('an open deal is late the day after its close date, and not on the day', () => {
  const late = (stage: Stage, close_date: string) => isLate({ stage, close_date }, '2026-12-18')
  expect(late('proposal', '2026-12-17')).toBe(true)
  expect(late('proposal', '2025-12-31')).toBe(true)
  expect(late('proposal', '2026-12-18')).toBe(false)
  expect(late('proposal', '2026-12-19')).toBe(false)
})

test('won and lost deals are never late', () => {
  expect(isLate({ stage: 'won', close_date: '2026-01-01' }, '2026-12-18')).toBe(false)
  expect(isLate({ stage: 'lost', close_date: '2026-01-01' }, '2026-12-18')).toBe(false)
})
