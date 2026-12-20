import { useState } from 'react'
import { toast } from 'sonner'
import { DeleteDialog } from '@/components/DeleteDialog'
import { contactDeleteWarning } from '@/crm/logic/messages'
import { useCrm, useDelete } from '@/crm/queries'
import type { Contact } from '@/crm/types'

/** `onDeleted` runs as soon as they're gone, so that their own page can be left. */
export function DeleteContact({
  contact,
  onDeleted,
  onClose,
}: {
  contact: Contact
  onDeleted?: () => void
  onClose: () => void
}) {
  const crm = useCrm()
  const remove = useDelete('contacts', onDeleted)
  // Worked out once, so it doesn't change as the lists are loaded again.
  const [warning] = useState(() => contactDeleteWarning(crm, contact))
  return (
    <DeleteDialog
      name={contact.name}
      warning={warning}
      onDelete={async () => {
        await remove.mutateAsync(contact.id)
        toast.success(`${contact.name} deleted.`)
      }}
      onClose={onClose}
    />
  )
}
