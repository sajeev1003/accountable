// @vitest-environment jsdom
import { createColumnHelper } from '@tanstack/react-table'
import { render, screen, within } from '@testing-library/react'
import { Profiler } from 'react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { describe, expect, test, vi } from 'vitest'
import { DataTable, type DataTableFeatures, type TableFilter } from './DataTable'

type Fruit = { id: number; name: string; origin?: string; price: number }

const helper = createColumnHelper<DataTableFeatures, Fruit>()
const columns = helper.columns([
  helper.accessor('name', { header: 'Name', enableGlobalFilter: true, meta: { width: '40%' } }),
  helper.accessor('origin', { header: 'Origin', enableGlobalFilter: true, meta: { width: '30%' } }),
  helper.accessor('price', { header: 'Price', meta: { width: '30%', figure: true } }),
])

const few: Fruit[] = [
  { id: 3, name: 'Éclair plum', price: 9 },
  { id: 1, name: 'pear', origin: 'Oregon', price: 100 },
  { id: 2, name: 'Apple', origin: 'Washington', price: 25 },
  { id: 4, name: 'Fig', origin: 'California', price: 1000 },
]
const many: Fruit[] = Array.from({ length: 312 }, (_, i) => ({
  id: i + 1,
  name: `Fruit ${i + 1}`,
  origin: i % 2 ? 'Oregon' : 'Peru',
  price: i,
}))
const byOrigin: TableFilter<Fruit> = {
  label: 'Origin',
  choices: [
    { value: 'Oregon', label: 'Oregon' },
    { value: 'Peru', label: 'Peru' },
  ],
  valueOf: (fruit) => fruit.origin ?? '',
}

function Address() {
  return <p data-testid="address">{useLocation().pathname}</p>
}

function show(rows: Fruit[], filter?: TableFilter<Fruit>) {
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  /** How many rows were on screen each time the table was drawn. */
  const drawn: number[] = []
  const table = (fruit: Fruit[]) => (
    <MemoryRouter>
      <Profiler id="table" onRender={() => drawn.push(document.querySelectorAll('tbody tr').length)}>
        <DataTable
        label="Fruit"
        rows={fruit}
        columns={columns}
        sortedBy="name"
        linkTo={(fruit) => `/fruit/${fruit.id}`}
        filter={filter}
        emptyMessage="No fruit yet. Add some."
        onEdit={onEdit}
        onDelete={onDelete}
        />
      </Profiler>
      <Address />
    </MemoryRouter>
  )
  const { rerender } = render(table(rows))
  return { user: userEvent.setup(), onEdit, onDelete, drawn, change: (next: Fruit[]) => rerender(table(next)) }
}

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]!.textContent)
const heading = (name: string) => screen.getByRole('columnheader', { name })
const footer = () => screen.getByRole('status').textContent

describe('sorting', () => {
  test('starts with the default column, and a click on it reverses the order', async () => {
    const { user } = show(few)
    expect(names()).toEqual(['Apple', 'Éclair plum', 'Fig', 'pear'])
    expect(heading('Name')).toHaveAttribute('aria-sort', 'ascending')

    await user.click(screen.getByRole('button', { name: 'Name' }))
    expect(names()).toEqual(['pear', 'Fig', 'Éclair plum', 'Apple'])
    expect(heading('Name')).toHaveAttribute('aria-sort', 'descending')

    await user.click(screen.getByRole('button', { name: 'Name' }))
    expect(heading('Name')).toHaveAttribute('aria-sort', 'ascending')
  })

  test('puts figures in order of size, not as text', async () => {
    const { user } = show(few)
    await user.click(screen.getByRole('button', { name: 'Price' }))
    expect(names()).toEqual(['Éclair plum', 'Apple', 'pear', 'Fig'])
    expect(heading('Price')).toHaveAttribute('aria-sort', 'ascending')
    expect(heading('Name')).not.toHaveAttribute('aria-sort')
  })

  test('keeps blanks last both ways', async () => {
    const { user } = show(few)
    await user.click(screen.getByRole('button', { name: 'Origin' }))
    expect(names()).toEqual(['Fig', 'pear', 'Apple', 'Éclair plum'])
    await user.click(screen.getByRole('button', { name: 'Origin' }))
    expect(names()).toEqual(['Apple', 'pear', 'Fig', 'Éclair plum'])
  })
})

describe('paging', () => {
  test('shows 25 rows a page, and where you are', async () => {
    const { user } = show(many)
    expect(names()).toHaveLength(25)
    expect(names()[24]).toBe('Fruit 25')
    expect(footer()).toBe('1–25 of 312')
    expect(screen.getByRole('button', { name: 'Previous page' })).toHaveAttribute('aria-disabled', 'true')

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(names()[0]).toBe('Fruit 26')
    expect(footer()).toBe('26–50 of 312')

    for (let page = 3; page <= 13; page++) await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(footer()).toBe('301–312 of 312')
    expect(names()).toHaveLength(12)
    expect(screen.getByRole('button', { name: 'Next page' })).toHaveAttribute('aria-disabled', 'true')

    await user.click(screen.getByRole('button', { name: 'Previous page' }))
    expect(footer()).toBe('276–300 of 312')
  })

  test('searching, sorting and filtering go back to page 1', async () => {
    const { user } = show(many, byOrigin)
    const goToPage2 = () => user.click(screen.getByRole('button', { name: 'Next page' }))

    await goToPage2()
    await user.type(screen.getByRole('searchbox'), 'fruit')
    expect(footer()).toBe('1–25 of 312')

    await goToPage2()
    await user.click(screen.getByRole('button', { name: 'Price' }))
    expect(footer()).toBe('1–25 of 312')

    await goToPage2()
    await user.click(screen.getByRole('radio', { name: 'Oregon 156' }))
    expect(footer()).toBe('1–25 of 156')
  })

  test('a change to the records keeps the page, unless that page has gone', async () => {
    const { user, change } = show(many.slice(0, 51))
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    change(many.slice(0, 51).map((fruit) => ({ ...fruit, price: 5 })))
    expect(footer()).toBe('26–50 of 51')

    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(footer()).toBe('51–51 of 51')
    change(many.slice(0, 50))
    expect(footer()).toBe('26–50 of 50')
  })

  test('moves back from a page that has gone without ever drawing it empty, even for a moment', async () => {
    const { user, change, drawn } = show(many.slice(0, 51))
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    expect(footer()).toBe('51–51 of 51')

    drawn.length = 0
    change(many.slice(0, 50))
    expect(footer()).toBe('26–50 of 50')
    expect(drawn).toEqual([25])

    // Or when only a few records are left, from any page.
    drawn.length = 0
    change(many.slice(0, 10))
    expect(footer()).toBe('1–10 of 10')
    expect(drawn).toEqual([10])
  })
})

describe('searching', () => {
  test('looks in every text column, ignoring case, and not in figures', async () => {
    const { user } = show(few)
    const box = screen.getByRole('searchbox', { name: 'Search fruit' })
    await user.type(box, 'OREG')
    expect(names()).toEqual(['pear'])
    expect(footer()).toBe('1–1 of 1')

    await user.clear(box)
    await user.type(box, '1000')
    expect(screen.getByText("No fruit match what you're looking for.")).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Show all fruit' }))
    expect(names()).toHaveLength(4)
    expect(box).toHaveValue('')
  })

  test('works together with the filter, whose counts stay those of every record', async () => {
    const { user } = show(many, byOrigin)
    await user.click(screen.getByRole('radio', { name: 'Peru 156' }))
    await user.type(screen.getByRole('searchbox'), 'fruit 31')
    expect(names()).toEqual(['Fruit 31', 'Fruit 311'])
    expect(screen.getByRole('radio', { name: 'All 312' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'Peru 156' })).toBeChecked()
  })
})

describe('rows', () => {
  test('a click opens the record', async () => {
    const { user } = show(few)
    await user.click(screen.getByText('California'))
    expect(screen.getByTestId('address')).toHaveTextContent('/fruit/4')
  })

  test('Edit and Delete are in a menu that names the record, and do not open it', async () => {
    const { user, onEdit, onDelete } = show(few)
    await user.click(screen.getByRole('button', { name: 'Actions for Fig' }))
    await user.click(screen.getByRole('menuitem', { name: 'Edit Fig' }))
    await vi.waitFor(() => expect(onEdit).toHaveBeenCalledWith(few[3]))
    expect(screen.getByRole('button', { name: 'Actions for Fig' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Actions for pear' }))
    await user.click(screen.getByRole('menuitem', { name: 'Delete pear' }))
    await vi.waitFor(() => expect(onDelete).toHaveBeenCalledWith(few[1]))
    expect(onEdit).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('address')).toHaveTextContent(/^\/$/)
  })
})

test('with no records, it says what to do next', () => {
  show([])
  expect(screen.getByText('No fruit yet. Add some.')).toBeVisible()
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
})
