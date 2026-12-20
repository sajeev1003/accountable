import { PencilIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** The Edit and Delete buttons at the top of a record's page. */
export function RecordActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex shrink-0 gap-2">
      <Button variant="quiet" onClick={onEdit}>
        <PencilIcon />
        Edit
      </Button>
      <Button onClick={onDelete} className="bg-alert-tint text-on-alert-tint hover:bg-[#fad0da]">
        <Trash2Icon />
        Delete
      </Button>
    </div>
  )
}
