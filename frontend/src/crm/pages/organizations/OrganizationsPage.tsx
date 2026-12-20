import { useMemo, useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { PlusIcon } from 'lucide-react'
import { Link } from 'react-router'
import { DataTable, type DataTableFeatures } from '@/components/DataTable'
import { None } from '@/components/None'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { WebsiteLink } from '@/crm/components/WebsiteLink'
import { organizationRows, type OrganizationRow } from '@/crm/logic/rows'
import { DeleteOrganization } from '@/crm/pages/organizations/DeleteOrganization'
import { OrganizationForm } from '@/crm/pages/organizations/OrganizationForm'
import { useCrm } from '@/crm/queries'
import type { Organization } from '@/crm/types'
import { money, number } from '@/lib/format'

const helper = createColumnHelper<DataTableFeatures, OrganizationRow>()
const columns = helper.columns([
  helper.accessor('name', {
    header: 'Name',
    enableGlobalFilter: true,
    meta: { width: '24%' },
    cell: ({ row }) => (
      <Link to={`/organizations/${row.original.id}`} className="font-semibold hover:underline">
        {row.original.name}
      </Link>
    ),
  }),
  helper.accessor((row) => row.industry ?? undefined, {
    id: 'industry',
    header: 'Industry',
    enableGlobalFilter: true,
    meta: { width: '15%' },
    cell: ({ getValue }) => getValue() ?? <None />,
  }),
  helper.accessor((row) => row.website ?? undefined, {
    id: 'website',
    header: 'Website',
    enableGlobalFilter: true,
    meta: { width: '22%' },
    cell: ({ getValue }) => {
      const website = getValue()
      return website ? <WebsiteLink website={website} /> : <None />
    },
  }),
  helper.accessor('contacts', {
    header: 'Contacts',
    meta: { width: '11%', figure: true },
    cell: ({ getValue }) => number(getValue()),
  }),
  helper.accessor('openDeals', {
    header: 'Open deals',
    meta: { width: '12%', figure: true },
    cell: ({ getValue }) => number(getValue()),
  }),
  helper.accessor('openPipeline', {
    header: 'Open pipeline value',
    meta: { width: '16%', figure: true },
    cell: ({ getValue }) => money(getValue()),
  }),
])

export function OrganizationsPage() {
  const crm = useCrm()
  const rows = useMemo(() => organizationRows(crm), [crm])
  const [editing, setEditing] = useState<Organization | 'new'>()
  const [deleting, setDeleting] = useState<Organization>()

  return (
    <>
      <PageHeader title="Organizations">
        <Button onClick={() => setEditing('new')}>
          <PlusIcon />
          New organization
        </Button>
      </PageHeader>
      <DataTable
        label="Organizations"
        rows={rows}
        columns={columns}
        sortedBy="name"
        linkTo={({ id }) => `/organizations/${id}`}
        emptyMessage="No organizations yet. Add one first, then the people who work there."
        onEdit={({ id }) => setEditing(crm.organizationById.get(id))}
        onDelete={({ id }) => setDeleting(crm.organizationById.get(id))}
      />
      {editing && (
        <OrganizationForm
          organization={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {deleting && <DeleteOrganization organization={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  )
}
