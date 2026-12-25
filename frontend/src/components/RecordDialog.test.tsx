// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { describe, expect, test } from 'vitest'
import { showProblem } from '@/components/RecordDialog'
import { ApiError } from '@/lib/api'

/** The message under each field, and the one above the buttons as "root", after a save fails with `error`. */
function shown(error: ApiError): Record<string, string | undefined> {
  const { result } = renderHook(() => {
    const form = useForm({ defaultValues: { description: '', follow_up_date: '' } })
    void form.formState.errors // So the hook draws again when they change.
    return form
  })
  act(() => showProblem(result.current, error))
  return Object.fromEntries(Object.entries(result.current.formState.errors).map(([field, { message }]) => [field, message]))
}

const refused = (fields: Record<string, string>) => new ApiError('Some of the details need another look.', fields)

describe('a save that fails', () => {
  test('shows each message under its field', () => {
    expect(shown(refused({ description: 'Enter a description' }))).toEqual({ description: 'Enter a description' })
  })

  test("says in the backend's words what's wrong with something that isn't on the form", () => {
    expect(shown(refused({ contact_id: 'Choose a contact' }))).toEqual({ root: 'Not saved. Choose a contact.' })
  })

  test('keeps every message when only some are about fields on the form', () => {
    expect(shown(refused({ description: 'Enter a description', deal_id: 'Choose a deal' }))).toEqual({
      description: 'Enter a description',
      root: 'Not saved. Choose a deal.',
    })
  })

  test('says why when the backend gave no answer', () => {
    expect(shown(new ApiError("Accountable isn't answering."))).toEqual({ root: "Not saved. Accountable isn't answering." })
  })
})
