import { useMemo, useState } from 'react'
import { createColumnHelper } from '@tanstack/react-table'
import { PlusIcon } from 'lucide-react'
import { Link } from 'react-router'
import { DataTable, type DataTableFeatures, type TableFilter } from '@/components/DataTable'
import { None } from '@/components/None'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { STATUS_CHOICES, StatusBadge, statusName } from '@/crm/components/badges'
import { contactRows, type ContactRow } from '@/crm/logic/rows'
import { DeleteContact } from '@/crm/pages/contacts/DeleteContact'
import { ContactForm } from '@/crm/pages/contacts/ContactForm'
import { useCrm } from '@/crm/queries'
import type { Contact } from '@/crm/types'
import { dayOf, formatDay } from '@/lib/dates'

const helper = createColumnHelper<DataTableFeatures, ContactRow>()
const columns = helper.columns([
  helper.accessor('name', {
    header: 'Name',
    enableGlobalFilter: true,
    meta: { width: '14%' },
    cell: ({ row }) => (
      <Link to={`/contacts/${row.original.id}`} className="font-semibold hover:underline">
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
  helper.accessor((row) => row.job_title ?? undefined, {
    id: 'job_title',
    header: 'Job title',
    enableGlobalFilter: true,
    meta: { width: '14%' },
    cell: ({ getValue }) => getValue() ?? <None />,
  }),
  helper.accessor((row) => row.email ?? undefined, {
    id: 'email',
    header: 'Email',
    enableGlobalFilter: true,
    meta: { width: '24%' },
    cell: ({ getValue }) => getValue() ?? <None />,
  }),
  helper.accessor((row) => row.phone ?? undefined, {
    id: 'phone',
    header: 'Phone',
    enableGlobalFilter: true,
    meta: { width: '12.5%' },
    cell: ({ getValue }) => getValue() ?? <None />,
  }),
  helper.accessor((row) => statusName(row.status), {
    id: 'status',
    header: 'Status',
    enableGlobalFilter: true,
    meta: { width: '10%' },
    cell: ({ row }) => <StatusBadge status={row.original.status} />,
  }),
  helper.accessor((row) => (row.lastActivity === null ? undefined : Date.parse(row.lastActivity)), {
    id: 'lastActivity',
    header: 'Last activity',
    meta: { width: '11.5%' },
    cell: ({ row }) => (row.original.lastActivity === null ? <None /> : formatDay(dayOf(row.original.lastActivity))),
  }),
])

const byStatus: TableFilter<ContactRow> = {
  label: 'Status',
  choices: STATUS_CHOICES,
  valueOf: (contact) => contact.status,
}

export function ContactsPage() {
  const crm = useCrm()
  const rows = useMemo(() => contactRows(crm), [crm])
  const [editing, setEditing] = useState<Contact | 'new'>()
  const [deleting, setDeleting] = useState<Contact>()

  return (
    <>
      <PageHeader title="Contacts">
        <Button onClick={() => setEditing('new')}>
          <PlusIcon />
          New contact
        </Button>
      </PageHeader>
      <DataTable
        label="Contacts"
        rows={rows}
        columns={columns}
        sortedBy="name"
        linkTo={({ id }) => `/contacts/${id}`}
        filter={byStatus}
        emptyMessage="No contacts yet. Add the people you sell to, then start a deal with them."
        onEdit={({ id }) => setEditing(crm.contactById.get(id))}
        onDelete={({ id }) => setDeleting(crm.contactById.get(id))}
      />
      {editing && (
        <ContactForm contact={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />
      )}
      {deleting && <DeleteContact contact={deleting} onClose={() => setDeleting(undefined)} />}
    </>
  )
}
