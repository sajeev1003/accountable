/** Loading the four lists, and saving changes to them. */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { createContext, useContext, useMemo } from 'react'
import { api } from '@/lib/api'
import type { Move } from '@/crm/logic/board'
import { buildCrm } from '@/crm/logic/records'
import type { Activity, Contact, Crm, Deal, Organization, SavedDeal } from '@/crm/types'

type Saved = { organizations: Organization; contacts: Contact; deals: SavedDeal; activities: Activity }
export type Kind = keyof Saved

/** The lists a change can affect, which are loaded again once it's saved. */
const affectedBySaving: Record<Kind, Kind[]> = {
  organizations: ['organizations'],
  contacts: ['contacts'],
  deals: ['deals', 'contacts', 'activities'],
  activities: ['activities'],
}
const affectedByDeleting: Record<Kind, Kind[]> = {
  organizations: ['organizations', 'contacts', 'deals'],
  contacts: ['contacts', 'deals', 'activities'],
  deals: ['deals', 'activities'],
  activities: ['activities'],
}

function useList<Item>(kind: Kind) {
  return useQuery({ queryKey: [kind], queryFn: () => api<Item[]>('GET', `/${kind}`) })
}

/** Loads every record once. `crm` is null until all four lists are in. */
export function useLoadCrm() {
  const organizations = useList<Organization>('organizations')
  const contacts = useList<Contact>('contacts')
  const deals = useList<Deal>('deals')
  const activities = useList<Activity>('activities')

  const crm = useMemo(
    () =>
      organizations.data && contacts.data && deals.data && activities.data
        ? buildCrm(organizations.data, contacts.data, deals.data, activities.data)
        : null,
    [organizations.data, contacts.data, deals.data, activities.data],
  )
  const lists = [organizations, contacts, deals, activities]
  return {
    crm,
    failed: lists.some((list) => list.isError),
    retry: () => lists.forEach((list) => void list.refetch()),
  }
}

export const CrmContext = createContext<Crm | null>(null)

/** Every record. Screens are only shown once the records have loaded. */
export function useCrm(): Crm {
  return useContext(CrmContext)!
}

function refetch(client: QueryClient, kinds: Kind[]) {
  return Promise.all(kinds.map((kind) => client.invalidateQueries({ queryKey: [kind] })))
}

/**
 * A change that fails loads every list again, without waiting, in case the screen is out of date. It may have failed
 * because a record was deleted in another tab: the one changed, or one it links to, such as the contact an activity
 * is logged on. The message about it shows at once, and the screen catches up when the lists arrive: a deleted
 * record's page says "Not found", its row or card goes, and the pickers stop offering it.
 */
function catchUp(client: QueryClient) {
  void refetch(client, ['organizations', 'contacts', 'deals', 'activities'])
}

/** Adds a record, or edits the one with the given id. It's finished once the screen shows the change. */
export function useSave<K extends Kind>(kind: K) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: object }) =>
      id === undefined
        ? api<Saved[K]>('POST', `/${kind}`, values)
        : api<Saved[K]>('PATCH', `/${kind}/${id}`, values),
    onSuccess: () => refetch(client, affectedBySaving[kind]),
    onError: () => catchUp(client),
  })
}

/** Deletes a record. `onDeleted` runs before the screen updates, so a record's own page can be left first. */
export function useDelete(kind: Kind, onDeleted?: () => void) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>('DELETE', `/${kind}/${id}`),
    onSuccess: () => {
      onDeleted?.()
      return refetch(client, affectedByDeleting[kind])
    },
    onError: () => catchUp(client),
  })
}

/**
 * Moves a card on the board. Moves are sent one at a time, in the order they were made, so quick ones can't
 * overwrite each other. A card whose move fails goes back at once.
 */
export function useMoveDeal() {
  const client = useQueryClient()
  return useMutation({
    scope: { id: 'moves' },
    mutationFn: ({ id, ...place }: Move) => api<SavedDeal>('POST', `/deals/${id}/move`, place),
    onSuccess: () => refetch(client, affectedBySaving.deals),
    onError: () => catchUp(client),
  })
}
