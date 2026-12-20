import { useMemo, useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { PlusIcon } from 'lucide-react'
import { Link } from 'react-router'
import { DataTable, type DataTableFeatures } from '@/components/DataTable'
import { None } from '@/components/None'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { StageBadge } from '@/crm/components/badges'
import { CloseDate } from '@/crm/components/CloseDate'
import { DealForm } from '@/crm/components/DealForm'
import { dealRows, type DealRow } from '@/crm/logic/rows'
import { DeleteDeal } from '@/crm/pages/deals/DeleteDeal'
import { useCrm } from '@/crm/queries'
import type { Deal } from '@/crm/types'
import { money } from '@/lib/format'

const helper = createColumnHelper<DataTableFeatures, DealRow>()
const columns = helper.columns([
  helper.accessor('close_date', {
    header: 'Close date',
    meta: { width: '15%' },
    cell: ({ row }) => <CloseDate deal={row.original} />,
  }),
  helper.accessor('name', {
    header: 'Name',
    enableGlobalFilter: true,
    meta: { width: '18%' },
    cell: ({ row }) => (
      <Link to={`/deals/${row.original.id}`} className="font-semibold hover:underline">
        {row.original.name}
      </Link>
    ),
  }),
  helper.accessor((row) => row.organization ?? undefined, {
    id: 'organization',
    header: 'Organization',
    enableGlobalFilter: true,
    meta: { width: '14%' },
    cell: ({ getValue }) => getValue() ?? <None />,
  }),
  helper.accessor((row) => row.contact ?? undefined, {
    id: 'contact',
    header: 'Main contact',
    enableGlobalFilter: true,
    meta: { width: '11.5%' },
    cell: ({ getValue }) => getValue() ?? <None />,
  }),
  helper.accessor('stageName', {
    header: 'Stage',
    enableGlobalFilter: true,
    sortFn: (a, b) => a.original.stageOrder - b.original.stageOrder,
    meta: { width: '9.5%' },
    cell: ({ row }) => <StageBadge stage={row.original.stage} />,
  }),
  helper.accessor('value', {
    header: 'Value',
    meta: { width: '10.5%', figure: true },
    cell: ({ getValue }) => money(getValue()),
  }),
  helper.accessor('probability', {
    header: 'Probability',
    meta: { width: '9%', figure: true },
    cell: ({ getValue }) => `${getValue()}%`,
  }),
  helper.accessor('expected', {
    header: 'Expected revenue',
    meta: { width: '12.5%', figure: true },
    cell: ({ getValue }) => money(getValue()),
  }),
])

export function DealsPage() {
  const crm = useCrm()
  const rows = useMemo(() => dealRows(crm), [crm])
  const [editing, setEditing] = useState<Deal | 'new'>()
  const [deleting, setDeleting] = useState<Deal>()

  return (
    <>
      <PageHeader title="Deals">
        <Button onClick={() => setEditing('new')}>
          <PlusIcon />
          New deal
        </Button>
      </PageHeader>
      <DataTable
        label="Deals"
        rows={rows}
        columns={columns}
        sortedBy="close_date"
        linkTo={({ id }) => `/deals/${id}`}
        emptyMessage="No deals yet. Add one to start your pipeline."
        onEdit={({ id }) => setEditing(crm.dealById.get(id))}
        onDelete={({ id }) => setDeleting(crm.dealById.get(id))}
      />
      {editing && <DealForm deal={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteDeal deal={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  )
}
