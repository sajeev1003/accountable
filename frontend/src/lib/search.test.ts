import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { folded, matches } from './search'
import { onATurkishComputer } from './testLanguage'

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

test('an accent typed as a separate mark finds the letter that has it, and the other way round', () => {
  expect(matches('E\u0301cole', ['École Primaire'])).toBe(true)
  expect(matches('école', ['E\u0301COLE PRIMAIRE'])).toBe(true)
})

test('"strasse" finds "Straße", as the duplicate-name check and the backend compare them', () => {
  expect(matches('strasse', ['Straße Bau'])).toBe(true)
  expect(matches('STRASSE', ['Straße Bau'])).toBe(true)
  expect(matches('straße', ['STRASSE BAU'])).toBe(true)
})

// Groups of names that count as the same. The backend's tests check the same groups, so the two always agree.
const sameNames: string[][] = JSON.parse(readFileSync(new URL('./sameNames.json', import.meta.url), 'utf8'))

test('counts the same names as the same as the backend does, and no others', () => {
  const groups = sameNames.map((names) => new Set(names.map(folded)))
  expect(groups.map((group) => group.size)).toEqual(sameNames.map(() => 1))
  const all = groups.flatMap((group) => [...group])
  expect(new Set(all).size, 'Names from different groups should differ').toBe(all.length)
})

test('works the same on a computer set to Turkish', () => {
  onATurkishComputer()
  expect('I'.toLocaleLowerCase(), 'The computer should be set to Turkish').toBe('ı')

  expect(matches('india', ['INDIA FOODS'])).toBe(true)
  expect(matches('INDIA', ['India Foods'])).toBe(true)
  expect(matches('ı', ['India Foods'])).toBe(false)
  expect(folded('Illinois Iron')).toBe('illinois iron')
})
