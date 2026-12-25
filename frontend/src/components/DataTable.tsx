import { useMemo, useRef, useState, type MouseEvent } from 'react'
import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  metaHelper,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDownIcon, ArrowUpIcon, ChevronLeftIcon, ChevronRightIcon, EllipsisIcon, SearchIcon } from 'lucide-react'
import { useNavigate } from 'react-router'
import { EmptyState } from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { number } from '@/lib/format'
import { matches } from '@/lib/search'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 25

export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  columnMeta: metaHelper<{
    /** The column's share of the table's width, such as "20%". */
    width: string
    /** Figures line up on the right. */
    figure?: boolean
  }>(),
})

export type DataTableFeatures = typeof dataTableFeatures
type Row = { id: number; name: string }

const alphabetical = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

/** Text sorts by the alphabet whatever its case, and figures by size. Blanks are undefined, and always come last. */
function compare(a: unknown, b: unknown): number {
  return typeof a === 'string' && typeof b === 'string' ? alphabetical.compare(a, b) : Number(a) - Number(b)
}

/** Narrows the table to one group of rows. */
export type TableFilter<Item> = {
  label: string
  choices: { value: string; label: string }[]
  valueOf: (row: Item) => string
}

const ALL = 'all'

/** A table with search, sorting, paging, and Edit and Delete on each row. Clicking a row opens its page. */
export function DataTable<Item extends Row>({
  label,
  rows,
  columns,
  sortedBy,
  linkTo,
  filter,
  emptyMessage,
  onEdit,
  onDelete,
}: {
  /** What the table lists, such as "Organizations". */
  label: string
  rows: Item[]
  // The helper gives each column its own value type, which only `any` can hold together.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<DataTableFeatures, Item, any>[]
  /** The column it's sorted by at first. */
  sortedBy: string
  linkTo: (row: Item) => string
  filter?: TableFilter<Item>
  /** What to say when there are no records at all. */
  emptyMessage: string
  onEdit: (row: Item) => void
  onDelete: (row: Item) => void
}) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [choice, setChoice] = useState(ALL)
  const [sorting, setSorting] = useState<SortingState>([{ id: sortedBy, desc: false }])
  const [page, setPage] = useState(0)

  const chosenRows = useMemo(
    () => (filter && choice !== ALL ? rows.filter((row) => filter.valueOf(row) === choice) : rows),
    [rows, filter, choice],
  )

  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: chosenRows,
    getRowId: (row) => String(row.id),
    state: { globalFilter: search, sorting, pagination: { pageIndex: page, pageSize: PAGE_SIZE } },
    // Without this, a column whose first row is blank would be left out of the search.
    getColumnCanGlobalFilter: () => true,
    globalFilterFn: (row, columnId, wanted: string) => matches(wanted, [row.getValue<string | undefined>(columnId)]),
    defaultColumn: {
      // Text columns turn this on, so the search box looks in them.
      enableGlobalFilter: false,
      sortFn: (a, b, columnId) => compare(a.getValue(columnId), b.getValue(columnId)),
      sortUndefined: 'last',
      sortDescFirst: false,
    },
    onSortingChange: (change) => {
      setSorting(change)
      setPage(0)
    },
    enableSortingRemoval: false,
    enableMultiSort: false,
    autoResetPageIndex: false,
  })

  const found = table.getFilteredRowModel().rows.length
  const lastPage = Math.max(0, Math.ceil(found / PAGE_SIZE) - 1)
  // Deleting the only row on the last page leaves that page empty. Setting state while drawing is React's own way to
  // put that right: it draws again at once, before anything is shown, where an effect would show the empty page first.
  if (page > lastPage) setPage(lastPage)

  function openRow(event: MouseEvent<HTMLTableRowElement>, row: Item) {
    const target = event.target as HTMLElement
    const onAControl = !event.currentTarget.contains(target) || target.closest('a, button') !== null
    const selectingText = window.getSelection()?.isCollapsed === false
    if (!onAControl && !selectingText) navigate(linkTo(row))
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-panel bg-panel">
        <EmptyState message={emptyMessage} />
      </div>
    )
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-[320px]">
          <SearchIcon className="pointer-events-none absolute top-3 left-3 size-4 text-ink-muted" />
          <Input
            type="search"
            aria-label={`Search ${label.toLowerCase()}`}
            placeholder={`Search ${label.toLowerCase()}`}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(0)
            }}
            className="pl-9"
          />
        </div>
        {filter && (
          <Segmented
            label={filter.label}
            value={choice}
            onChange={(next) => {
              setChoice(next)
              setPage(0)
            }}
            options={[{ value: ALL, label: 'All' }, ...filter.choices].map(({ value, label }) => ({
              value,
              label: (
                <>
                  {label}{' '}
                  <span className="font-mono text-xs font-normal">
                    {number(value === ALL ? rows.length : rows.filter((row) => filter.valueOf(row) === value).length)}
                  </span>
                </>
              ),
            }))}
          />
        )}
      </div>

      <div className="rounded-panel bg-panel px-3 pt-2 pb-3">
        <table aria-label={label} className="w-full table-fixed border-separate border-spacing-0">
          <thead>
            <tr>
              {table.getLeafHeaders().map((header) => {
                const sorted = header.column.getIsSorted()
                const { width, figure } = header.column.columnDef.meta!
                const Arrow = sorted === 'desc' ? ArrowDownIcon : ArrowUpIcon
                return (
                  <th
                    key={header.id}
                    scope="col"
                    style={{ width }}
                    aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined}
                    className="px-1 py-1 font-medium"
                  >
                    <button
                      type="button"
                      onClick={header.column.getToggleSortingHandler()}
                      className={cn(
                        'flex w-full items-center gap-1 rounded-lg px-2 py-1.5 text-left text-[13px] text-ink-muted hover:bg-page hover:text-ink',
                        figure && 'flex-row-reverse text-right',
                        sorted && 'font-semibold text-ink',
                      )}
                    >
                      <table.FlexRender header={header} />
                      {sorted && <Arrow className="size-3.5 shrink-0" />}
                    </button>
                  </th>
                )
              })}
              <th scope="col" className="w-12">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} onClick={(event) => openRow(event, row.original)} className="group cursor-pointer">
                {row.getAllCells().map((cell) => (
                  <td
                    key={cell.id}
                    // Long text is cut short to fit, so hovering shows all of it.
                    title={cell.column.columnDef.enableGlobalFilter ? cell.getValue<string | undefined>() : undefined}
                    className={cn(
                      'h-11 border-t border-line px-3 whitespace-nowrap group-hover:bg-soft',
                      cell.column.columnDef.meta!.figure
                        ? 'text-right font-mono text-[13px]'
                        : 'overflow-hidden text-ellipsis',
                    )}
                  >
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
                <td className="border-t border-line pr-2 text-right group-hover:bg-soft">
                  <RowMenu
                    name={row.original.name}
                    onEdit={() => onEdit(row.original)}
                    onDelete={() => onDelete(row.original)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {found === 0 ? (
          <EmptyState message={`No ${label.toLowerCase()} match what you're looking for.`}>
            <Button
              variant="quiet"
              onClick={() => {
                setSearch('')
                setChoice(ALL)
              }}
            >
              Show all {label.toLowerCase()}
            </Button>
          </EmptyState>
        ) : (
          <div className="flex items-center justify-end gap-2 pt-3 pr-1 text-[13px]">
            <p role="status" className="mr-2 font-mono">
              {number(page * PAGE_SIZE + 1)}–{number(Math.min((page + 1) * PAGE_SIZE, found))} of {number(found)}
            </p>
            <Button variant="quiet" size="icon" aria-label="Previous page" inactive={page === 0} onClick={() => setPage(page - 1)}>
              <ChevronLeftIcon />
            </Button>
            <Button variant="quiet" size="icon" aria-label="Next page" inactive={page >= lastPage} onClick={() => setPage(page + 1)}>
              <ChevronRightIcon />
            </Button>
          </div>
        )}
      </div>
    </>
  )
}

/** Edit and Delete for one row. */
function RowMenu({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  const trigger = useRef<HTMLButtonElement>(null)
  const chosen = useRef<() => void>(undefined)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={trigger} variant="ghost" size="icon" aria-label={`Actions for ${name}`}>
          <EllipsisIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        onCloseAutoFocus={(event) => {
          // The dialog opens after the focus is back on the button, so that's where closing the dialog returns it.
          event.preventDefault()
          trigger.current?.focus()
          chosen.current?.()
          chosen.current = undefined
        }}
      >
        <DropdownMenuItem aria-label={`Edit ${name}`} onSelect={() => (chosen.current = onEdit)}>
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          aria-label={`Delete ${name}`}
          onSelect={() => (chosen.current = onDelete)}
          className="text-alert-text"
        >
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
