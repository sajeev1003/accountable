import { expect, test } from './fixtures.ts'
import { openSection } from './helpers.ts'

test('with no internet, every screen works in the brand fonts, and a move is saved', async ({ page, api }) => {
  // Everything outside this computer is blocked. Chrome's own offline switch would block this computer as well, so
  // the page is told there's no connection instead.
  const outside: string[] = []
  await page.route(
    (url) => !['localhost', '127.0.0.1'].includes(url.hostname) && url.protocol.startsWith('http'),
    (route) => {
      outside.push(route.request().url())
      return route.abort()
    },
  )
  await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'onLine', { get: () => false }))

  await page.goto('/')
  expect(await page.evaluate(() => navigator.onLine)).toBe(false)
  await expect(page.getByRole('region', { name: 'Revenue won' })).toBeVisible()
  for (const section of ['Organizations', 'Contacts', 'Deals']) {
    await openSection(page, section)
    const first = page.getByRole('table').locator('tbody').getByRole('link').first()
    await first.click()
    await expect(page.getByRole('region', { name: 'Timeline' }).getByRole('listitem').first()).toBeVisible()
  }

  await openSection(page, 'Pipeline')
  const deal = (await api.list('deals')).find(({ stage, position }) => stage === 'new' && position === 0)!
  const card = page.locator(`li a[href="/deals/${deal.id}"]`)
  await card.focus()
  for (const key of ['Space', 'ArrowRight', 'Space']) {
    await page.waitForTimeout(100)
    await page.keyboard.press(key)
  }
  await expect(page.getByText('Moved to Qualified.')).toBeVisible()
  expect((await api.list('deals')).find(({ id }) => id === deal.id)!.stage).toBe('qualified')

  await openSection(page, 'Dashboard')
  const loaded = await page.evaluate(() =>
    [...document.fonts].filter(({ status }) => status === 'loaded').map(({ family }) => family.replaceAll('"', '')),
  )
  expect(new Set(loaded)).toEqual(new Set(['Instrument Sans Variable', 'Instrument Serif', 'JetBrains Mono Variable']))
  expect(outside, 'Requests to the internet').toEqual([])
})
