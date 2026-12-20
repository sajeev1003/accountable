import { useState } from 'react'
import { toast } from 'sonner'
import { DeleteDialog } from '@/components/DeleteDialog'
import { dealDeleteWarning } from '@/crm/logic/messages'
import { useCrm, useDelete } from '@/crm/queries'
import type { Deal } from '@/crm/types'

/** `onDeleted` runs as soon as it's gone, so that its own page can be left. */
export function DeleteDeal({
  deal,
  onDeleted,
  onClose,
}: {
  deal: Deal
  onDeleted?: () => void
  onClose: () => void
}) {
  const crm = useCrm()
  const remove = useDelete('deals', onDeleted)
  // Worked out once, so it doesn't change as the lists are loaded again.
  const [warning] = useState(() => dealDeleteWarning(crm, deal))
  return (
    <DeleteDialog
      name={deal.name}
      warning={warning}
      onDelete={async () => {
        await remove.mutateAsync(deal.id)
        toast.success(`${deal.name} deleted.`)
      }}
      onClose={onClose}
    />
  )
}
