import { test as base, expect, type Page } from '@playwright/test'
import type { Activity, Contact, Deal, Organization } from '../frontend/src/crm/types.ts'

/** Fails a test if the browser's console shows an error or a warning. */
export class ConsoleWatch {
  private problems: string[] = []
  private allowed: RegExp[] = []

  watch(page: Page) {
    page.on('console', (message) => {
      if (message.type() !== 'error' && message.type() !== 'warning') return
      this.problems.push(`${message.type()}: ${message.text()} (${message.location().url})`)
    })
    page.on('pageerror', (error) => this.problems.push(`page error: ${error.message}`))
  }

  /** For a test that causes a failure on purpose: allows only the messages that match. */
  allow(pattern: RegExp) {
    this.allowed.push(pattern)
  }

  check() {
    const unexpected = this.problems.filter((problem) => !this.allowed.some((pattern) => pattern.test(problem)))
    expect(unexpected, 'The console should have no errors or warnings').toEqual([])
  }
}

export type DataSet = 'sample' | 'large' | 'empty'

/** Reads a list straight from the backend, to check the screens against it. */
export type Api = {
  list: <Kind extends keyof Lists>(kind: Kind) => Promise<Lists[Kind][]>
  post: (path: string, data: object) => Promise<{ id: number }>
}
type Lists = { organizations: Organization; contacts: Contact; deals: Deal; activities: Activity }

export const test = base.extend<{ data: DataSet; freshData: void; consoleWatch: ConsoleWatch; api: Api }>({
  /** Which records a test starts with. */
  data: ['sample', { option: true }],
  freshData: [
    async ({ request, data }, use) => {
      const response = await request.post('/api/test/reset', { data: { data } })
      expect(response.ok(), 'The data should be reset').toBe(true)
      await use()
    },
    { auto: true },
  ],
  consoleWatch: [
    async ({ page }, use) => {
      const watch = new ConsoleWatch()
      watch.watch(page)
      await use(watch)
      watch.check()
    },
    { auto: true },
  ],
  api: async ({ request }, use) => {
    await use({
      list: async (kind) => (await request.get(`/api/${kind}`)).json(),
      post: async (path, data) => {
        const response = await request.post(`/api/${path}`, { data })
        expect(response.status(), await response.text()).toBeLessThan(300)
        return response.json()
      },
    })
  },
})

export { expect }
