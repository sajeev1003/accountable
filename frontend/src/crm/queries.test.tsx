// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { useDelete, useLoadCrm, useMoveDeal, useSave, type Kind } from '@/crm/queries'

afterEach(() => vi.unstubAllGlobals())

const gone = "That record doesn't exist. It may have been deleted."

/**
 * The lists, with a backend that answers every list and refuses every change, as when the record was deleted in
 * another tab. Gives the hooks, and the lists loaded again since they were first loaded.
 */
async function withChangesFailing() {
  const loaded: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (address: string, init?: RequestInit) => {
      if ((init?.method ?? 'GET') !== 'GET') return new Response(JSON.stringify({ message: gone }), { status: 404 })
      loaded.push(address.replace('/api/', ''))
      return new Response('[]')
    }),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const { result } = renderHook(
    () => ({
      crm: useLoadCrm().crm,
      save: {
        organizations: useSave('organizations'),
        contacts: useSave('contacts'),
        deals: useSave('deals'),
        activities: useSave('activities'),
      },
      remove: {
        organizations: useDelete('organizations'),
        contacts: useDelete('contacts'),
        deals: useDelete('deals'),
        activities: useDelete('activities'),
      },
      move: useMoveDeal(),
    }),
    { wrapper },
  )
  await waitFor(() => expect(result.current.crm).not.toBeNull())
  loaded.length = 0
  return { hooks: () => result.current, loaded }
}

type Hooks = ReturnType<Awaited<ReturnType<typeof withChangesFailing>>['hooks']>
/** What a change is, and how to make it. */
type Change = [string, (hooks: Hooks) => Promise<unknown>]
const kinds: Kind[] = ['organizations', 'contacts', 'deals', 'activities']

const changes: Change[] = [
  ...kinds.map((kind): Change => [`adding to ${kind}`, (hooks) => hooks.save[kind].mutateAsync({ values: {} })]),
  ...kinds.map((kind): Change => [`editing in ${kind}`, (hooks) => hooks.save[kind].mutateAsync({ id: 7, values: {} })]),
  ...kinds.map((kind): Change => [`deleting from ${kind}`, (hooks) => hooks.remove[kind].mutateAsync(7)]),
  ['moving a deal on the board', (hooks) => hooks.move.mutateAsync({ id: 7, stage: 'won', index: 0 })],
]

// A change can fail because of a record it links to, such as the contact an activity is logged on, so every list is
// loaded again, not only the one changed.
test.each(changes)('%s that fails loads every list again, so the screen shows how things are', async (_, change) => {
  const { hooks, loaded } = await withChangesFailing()
  await expect(change(hooks())).rejects.toThrow(gone)
  await waitFor(() => expect(new Set(loaded)).toEqual(new Set(kinds)))
})
