import { useState } from 'react'
import { toast } from 'sonner'
import { DeleteDialog } from '@/components/DeleteDialog'
import { organizationDeleteWarning } from '@/crm/logic/messages'
import { useCrm, useDelete } from '@/crm/queries'
import type { Organization } from '@/crm/types'

/** `onDeleted` runs as soon as it's gone, so that its own page can be left. */
export function DeleteOrganization({
  organization,
  onDeleted,
  onClose,
}: {
  organization: Organization
  onDeleted?: () => void
  onClose: () => void
}) {
  const crm = useCrm()
  const remove = useDelete('organizations', onDeleted)
  // Worked out once, so it doesn't change as the lists are loaded again.
  const [warning] = useState(() => organizationDeleteWarning(crm, organization))
  return (
    <DeleteDialog
      name={organization.name}
      warning={warning}
      onDelete={async () => {
        await remove.mutateAsync(organization.id)
        toast.success(`${organization.name} deleted.`)
      }}
      onClose={onClose}
    />
  )
}
