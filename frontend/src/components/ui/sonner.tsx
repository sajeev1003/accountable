import { CircleAlertIcon, CircleCheckIcon } from 'lucide-react'
import { Toaster as Sonner } from 'sonner'

/** Messages at the bottom of the screen, such as "Deal saved". */
function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      icons={{
        success: <CircleCheckIcon className="size-[18px] text-primary" />,
        error: <CircleAlertIcon className="size-[18px] text-[#ff8fa8]" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex w-[356px] items-center gap-3 rounded-card bg-ink px-4 py-3 font-sans text-sm font-medium text-on-dark shadow-popover',
        },
      }}
    />
  )
}

export { Toaster }
