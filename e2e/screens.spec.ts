import { AxeBuilder } from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { choose, requestFailed } from './helpers.ts'

const sections = ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline']

/** Every screen, with something that shows its data has loaded, and what it says when there's none. */
const screens = [
  { path: '/', loaded: 'listitem', empty: 'No deals yet. Add an organization and a contact, then start a deal with them.' },
  { path: '/organizations', loaded: 'table', empty: 'No organizations yet. Add one first, then the people who work there.' },
  { path: '/contacts', loaded: 'table', empty: 'No contacts yet. Add the people you sell to, then start a deal with them.' },
  { path: '/deals', loaded: 'table', empty: 'No deals yet. Add one to start your pipeline.' },
  { path: '/pipeline', loaded: 'listitem', empty: 'No deals yet. Add one to start your pipeline.' },
] as const
const recordPages = ['/organizations/4', '/contacts/5', '/deals/50'].map((path) => ({ path, loaded: 'list' as const }))

async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  const found = violations.flatMap(({ id, help, nodes }) => nodes.map(({ target }) => `${id}: ${help} (${target})`))
  expect(found).toEqual([])
}

/** All the text in the page is in one of the brand's fonts, and none of it has fallen back to another. */
async function expectBrandFonts(page: Page) {
  const fonts = await page.evaluate(() => {
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const found = new Set<string>()
    while (texts.nextNode()) {
      const parent = texts.currentNode.parentElement!
      if (!texts.currentNode.nodeValue?.trim() || parent.closest('script, style, noscript')) continue
      found.add(getComputedStyle(parent).fontFamily.replaceAll('"', ''))
    }
    return [...found]
  })
  expect(fonts.filter((font) => !/^(Instrument Sans|Instrument Serif|JetBrains Mono)/.test(font))).toEqual([])
}

async function expectNoSidewaysScrolling(page: Page) {
  const { content, window } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    window: document.documentElement.clientWidth,
  }))
  expect(content).toBeLessThanOrEqual(window)
}

test('the rail opens every section and marks the current one', async ({ page }) => {
  await page.goto('/')
  const rail = page.getByRole('navigation', { name: 'Sections' })
  for (const section of sections) {
    await rail.getByRole('link', { name: section }).click()
    await expect(rail.getByRole('link', { name: section })).toHaveAttribute('aria-current', 'page')
    await expect(page).toHaveTitle(`${section} | Accountable`)
  }
})

test('on the dashboard, the whole follow-ups panel shows without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const followUps = page.getByRole('region', { name: 'Follow-ups' })
  await expect(followUps.getByRole('listitem')).toHaveCount(6)
  await expect(followUps).toBeInViewport({ ratio: 1 })
  const revenue = page.getByRole('region', { name: 'Revenue won' })
  expect((await revenue.boundingBox())!.height).toBe((await followUps.boundingBox())!.height)
})

test('an unknown address shows Not found, with a way back', async ({ page }) => {
  await page.goto('/nowhere')
  await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible()
  await page.getByRole('link', { name: 'Go to the dashboard' }).click()
  await expect(page).toHaveURL('/')
})

for (const { path, loaded } of [...screens, ...recordPages]) {
  test(`${path} is accessible and fits both window sizes`, async ({ page }) => {
    for (const viewport of [
      { width: 1440, height: 900 },
      { width: 1280, height: 720 },
    ]) {
      await page.setViewportSize(viewport)
      await page.goto(path)
      await expect(page.getByRole(loaded).first()).toBeVisible()
      await expectNoSidewaysScrolling(page)
      await expectBrandFonts(page)
      // For checking by eye against the mockup and the brand.
      const name = `${path === '/' ? 'dashboard' : path.slice(1).replace('/', '-')}-${viewport.width}.png`
      await page.evaluate(() => document.fonts.ready)
      await page.screenshot({ path: `test-results/screens/${name}`, fullPage: true })
    }
    await expectAccessible(page)
  })
}

test("messages are in the brand's font too", async ({ page }) => {
  await page.goto('/deals/50')
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'New' }).click()
  await expect(page.getByText('Moved to New.')).toBeVisible()
  await expectBrandFonts(page)
})

test('the longest form is accessible, and its Save button can be reached in a small window', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/deals')
  await page.getByRole('button', { name: 'New deal' }).click()
  const dialog = page.getByRole('dialog')
  await choose(dialog, 'Stage', 'Won')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog.getByText('Enter a name')).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 })
  // The dialog fades in, and half-faded text has less contrast.
  await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)))
  await expectAccessible(page)
})

test.describe('with no data', () => {
  test.use({ data: 'empty' })

  for (const { path, empty } of screens) {
    test(`${path} says what to do next`, async ({ page }) => {
      await page.goto(path)
      await expect(page.getByText(empty)).toBeVisible()
      await expectAccessible(page)
    })
  }
})

test("with the backend not answering, it says the data can't be loaded, and can try again", async ({
  page,
  consoleWatch,
}) => {
  consoleWatch.allow(requestFailed)
  await page.route('**/api/**', (route) => route.abort())
  await page.goto('/contacts')
  await expect(page.getByRole('heading', { name: "Your data can't be loaded" })).toBeVisible()
  await page.unroute('**/api/**')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('table')).toBeVisible()
})
