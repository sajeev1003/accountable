import { expect, test } from 'vitest'
import { count, money, moneyShort, number, percent } from './format'

test('money has its dollar sign and separators, and no cents', () => {
  expect(money(0)).toBe('$0')
  expect(money(48_500)).toBe('$48,500')
  expect(money(100_000_000)).toBe('$100,000,000')
  expect(money(475_000.5)).toBe('$475,001')
  expect(money(475_000.4)).toBe('$475,000')
})

test.each([
  [0, '$0'],
  [950, '$950'],
  [999.6, '$1k'],
  [1_000, '$1k'],
  [20_600, '$21k'],
  [224_000, '$224k'],
  [999_499, '$999k'],
  [999_999, '$1M'],
  [2_218_000, '$2.2M'],
  [3_000_000, '$3M'],
  [1_234_500_000, '$1,234.5M'],
])('%d in short form is %s', (amount, short) => {
  expect(moneyShort(amount)).toBe(short)
})

test('numbers, shares and counts', () => {
  expect(number(1000)).toBe('1,000')
  expect(percent(31 / 43)).toBe('72%')
  expect(percent(0)).toBe('0%')
  expect(count(1, 'deal')).toBe('1 deal')
  expect(count(0, 'deal')).toBe('0 deals')
  expect(count(1234, 'activity', 'activities')).toBe('1,234 activities')
})
