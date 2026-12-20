import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'

/** Asks before deleting. `name` is what goes, and `warning` says what happens to the records linked to it. */
export function DeleteDialog({
  name,
  warning,
  onDelete,
  onClose,
}: {
  name: string
  warning: string
  onDelete: () => Promise<void>
  onClose: () => void
}) {
  const [deleting, setDeleting] = useState(false)
  const [problem, setProblem] = useState<string>()

  async function confirm() {
    setDeleting(true)
    setProblem(undefined)
    try {
      await onDelete()
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      setProblem(`Not deleted. ${error.message}`)
      setDeleting(false)
      return
    }
    onClose()
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !deleting && onClose()}>
      <AlertDialogContent>
        <AlertDialogTitle>Delete {name}?</AlertDialogTitle>
        <AlertDialogDescription>{warning}</AlertDialogDescription>
        {problem && (
          <p role="alert" className="mt-4 rounded-control bg-alert-tint px-3 py-2 text-on-alert-tint">
            {problem}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <AlertDialogCancel asChild>
            <Button variant="quiet" inactive={deleting}>
              Cancel
            </Button>
          </AlertDialogCancel>
          <Button variant="danger" onClick={confirm} inactive={deleting}>
            {deleting ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
