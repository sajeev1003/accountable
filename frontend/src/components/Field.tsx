import { useId, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

/** What a form control needs so that its label, hint and error are read out with it. */
export type FieldControl = { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }

/** A labelled form field, with its error underneath. */
export function Field({
  label,
  optional,
  hint,
  error,
  className,
  children,
}: {
  label: string
  optional?: boolean
  hint?: string
  error?: string
  className?: string
  children: (control: FieldControl) => ReactNode
}) {
  const id = useId()
  const message = error ?? hint
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <Label htmlFor={id}>
        {label}
        {optional && <span className="font-normal text-ink-muted"> (optional)</span>}
      </Label>
      {children({ id, 'aria-invalid': error !== undefined, 'aria-describedby': message && `${id}-message` })}
      {message && (
        <p id={`${id}-message`} className={cn('text-[13px]', error ? 'text-alert-text' : 'text-ink-muted')}>
          {message}
        </p>
      )}
    </div>
  )
}
