import { expect, test } from 'vitest'
import { matches } from './search'

// A deal's row: its name, with its organization's and its main contact's beside it.
const row = ['EV chargers ×12', 'Northgate Medical', 'Marcus Bell', null, undefined]

test.each(['chargers', 'CHARGERS', 'ev ch', '×12', 'northgate', 'bell', '  marcus  ', ''])('"%s" finds it', (search) => {
  expect(matches(search, row)).toBe(true)
})

test.each(['solar', 'chargers northgate', 'null', 'undefined'])('"%s" does not', (search) => {
  expect(matches(search, row)).toBe(false)
})

test('accented letters ignore case too', () => {
  expect(matches('ÉCOLE', ['École Primaire'])).toBe(true)
})
