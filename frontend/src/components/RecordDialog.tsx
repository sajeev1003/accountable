import type { ReactNode } from 'react'
import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogTitle } from '@/components/ui/dialog'
import { ApiError } from '@/lib/api'

/**
 * A form for adding or editing a record. `onSave` sends it. If that fails, the dialog stays open with what was typed,
 * and says what went wrong.
 */
export function RecordDialog<Typed extends FieldValues, Values>({
  title,
  form,
  onSave,
  onClose,
  children,
}: {
  title: string
  form: UseFormReturn<Typed, unknown, Values>
  onSave: (values: Values) => Promise<void>
  onClose: () => void
  children: ReactNode
}) {
  const { isSubmitting: saving, errors } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSave(values)
    } catch (error) {
      showProblem(form, error)
      return
    }
    onClose()
  })

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      {/* A stray click outside doesn't lose what was typed. */}
      <DialogContent aria-describedby={undefined} onInteractOutside={(event) => event.preventDefault()}>
        <DialogTitle>{title}</DialogTitle>
        <form noValidate onSubmit={submit} className="flex min-h-0 flex-col">
          <DialogBody className="grid grid-cols-2 gap-x-4 gap-y-4">{children}</DialogBody>
          {errors.root?.message && (
            <p role="alert" className="mx-6 mt-4 rounded-control bg-alert-tint px-3 py-2 text-on-alert-tint">
              {errors.root.message}
            </p>
          )}
          <DialogFooter>
            <Button variant="quiet" onClick={onClose} inactive={saving}>
              Cancel
            </Button>
            <Button type="submit" inactive={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Puts each message under its field, and anything else above the buttons. That includes a message about something
 * that isn't on the form, such as the contact an activity is logged on, in the backend's own words.
 */
export function showProblem<Typed extends FieldValues, Values>(
  form: UseFormReturn<Typed, unknown, Values>,
  error: unknown,
) {
  if (!(error instanceof ApiError)) throw error
  const values = form.getValues()
  const fields = Object.entries(error.fields)
  const onTheForm = fields.filter(([field]) => field in values)
  onTheForm.forEach(([field, message], index) =>
    form.setError(field as Path<Typed>, { message }, { shouldFocus: index === 0 }),
  )
  const elsewhere = fields.filter(([field]) => !(field in values)).map(([, message]) => `${message}.`)
  if (onTheForm.length === 0 || elsewhere.length > 0) {
    form.setError('root', { message: `Not saved. ${elsewhere.length > 0 ? elsewhere.join(' ') : error.message}` })
  }
}
