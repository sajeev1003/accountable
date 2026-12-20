// @vitest-environment jsdom
import { useState } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { DeleteDialog } from '@/components/DeleteDialog'

function List({ names }: { names: string[] }) {
  const [left, setLeft] = useState(names)
  const [deleting, setDeleting] = useState<string>()
  return (
    <>
      <input aria-label="Search" />
      <ul>
        {left.map((name) => (
          <li key={name}>
            <button type="button">Edit {name}</button>
            <button type="button" onClick={() => setDeleting(name)}>
              Delete {name}
            </button>
          </li>
        ))}
        <li>Nothing to press here</li>
      </ul>
      {deleting && (
        <DeleteDialog
          name={deleting}
          warning="It goes for good."
          onDelete={async () => setLeft(left.filter((name) => name !== deleting))}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </>
  )
}

const button = (name: string) => screen.getByRole('button', { name })

test('closing a dialog gives the focus back to the button that opened it', async () => {
  const user = userEvent.setup()
  render(<List names={['one', 'two', 'three']} />)
  await user.click(button('Delete two'))
  await user.click(button('Cancel'))
  await waitFor(() => expect(document.activeElement).toBe(button('Delete two')))
})

test('if that button has gone, the one that took its place gets it', async () => {
  const user = userEvent.setup()
  render(<List names={['one', 'two', 'three']} />)
  await user.click(button('Delete two'))
  await user.click(button('Delete'))
  await waitFor(() => expect(document.activeElement).toBe(button('Delete three')))
  // The last one goes to the one above it, skipping a row with no buttons.
  await user.click(button('Delete three'))
  await user.click(button('Delete'))
  await waitFor(() => expect(document.activeElement).toBe(button('Delete one')))
})

test('with none left, the first control nearby gets it', async () => {
  const user = userEvent.setup()
  render(<List names={['one']} />)
  await user.click(button('Delete one'))
  await user.click(button('Delete'))
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Search' })))
})
