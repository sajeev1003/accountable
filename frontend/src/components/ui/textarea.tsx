import type { ComponentProps } from 'react'
import { fieldClasses } from '@/components/ui/input'
import { cn } from '@/lib/utils'

function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(fieldClasses, 'min-h-20 resize-y py-2', className)} {...props} />
}

export { Textarea }
