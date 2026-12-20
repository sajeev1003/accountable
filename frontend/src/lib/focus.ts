import { useState } from 'react'

/** What had the focus when a dialog opened, what was around it, and which row of a table or list it was in, if any. */
type Opener = { element: HTMLElement; around: Element[]; list: Element | null; row: number; button: number }

function findOpener(): Opener | undefined {
  const element = document.activeElement
  if (!(element instanceof HTMLElement) || element === document.body) return undefined
  const row = element.closest('tr, li')
  const around: Element[] = []
  for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    around.push(parent)
  }
  return {
    element,
    around,
    list: row?.parentElement ?? null,
    row: row ? [...row.parentElement!.children].indexOf(row) : -1,
    button: row ? buttonsIn(row).indexOf(element) : -1,
  }
}

function buttonsIn(row: Element): HTMLElement[] {
  return [...row.querySelectorAll<HTMLElement>('button')]
}

/**
 * If the opener has gone, such as a deleted row's menu, this is the same button in the row that took its place. With no
 * rows left, it's the first control that's still there nearby, such as the search above the table.
 */
function findReturn({ element, around, list, row, button }: Opener): HTMLElement | null | undefined {
  if (element.isConnected) return element
  if (list?.isConnected) {
    const rows = [...list.children].map(buttonsIn)
    const nearest = [...rows.slice(row), ...rows.slice(0, row).reverse()].find((buttons) => buttons.length > 0)
    if (nearest) return nearest[button] ?? nearest[0]
  }
  return around
    .filter((parent) => parent.isConnected)
    .map((parent) => parent.querySelector<HTMLElement>('input, button, a[href]'))
    .find((control) => control !== null)
}

/** Gives the keyboard's focus back when a dialog closes. Pass the result to the dialog's `onCloseAutoFocus`. */
export function useReturnFocus() {
  const [opener] = useState(findOpener)
  return (event: Event) => {
    event.preventDefault()
    if (opener) findReturn(opener)?.focus()
  }
}
