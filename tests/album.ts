import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { world } from './map'
const map = await world()
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    serviceWorkers: 'block',
  })
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  // Skip the bus cut only. The photos are taken with normal input and timing.
  await page.addInitScript(() => {
    const timeout = window.setTimeout
    window.setTimeout = ((fn: TimerHandler, ms: number, ...args: unknown[]) =>
      timeout(fn, ms === 8000 ? 0 : ms, ...args)) as typeof window.setTimeout
  })
  await page.goto(process.env.PLAY_URL || 'http://localhost:4382/')
  const click = async (n: string) =>
    page.getByRole('button', { name: n, exact: true }).click({ timeout: 10000 })
  await click('New run')
  await click('Begin')
  const loaded = () => page.waitForSelector('#hud [data-name="Place sign"]', { timeout: 18000 })
  await loaded()
  for (const p of map.places) {
    await page.keyboard.press('p')
    await page.locator('[data-act="view-' + p.id + '"]').click({ timeout: 12000 })
    await click('Night bus')
    await loaded()
    await page.keyboard.down('e')
    try {
      await page.getByRole('button', { name: 'Keep going' }).waitFor({ timeout: 12000 })
    } catch (e) {
      console.log('unreachable', p.key, errors, await page.locator('body').innerText())
      throw e
    } finally {
      await page.keyboard.up('e')
    }
    await click('Keep going')
    if ((p.id + 1) % 6 === 0) console.log(p.id + 1, 'cards collected')
  }
  await page.keyboard.press('Escape')
  await click('End run')
  await click('End and archive')
  const download = page.waitForEvent('download', { timeout: 10000 })
  await click('Save PNG')
  const png = await download
  assert.equal(png.suggestedFilename(), 'two-leaves.png')
  await png.saveAs('test-results/share.png')
  await click('Title')
  await click('Album')
  await page.getByText(/24 of 24/).waitFor({ timeout: 5000 })
  assert.deepEqual(errors, [])
  console.log('All cards persisted and PNG downloaded')
} finally {
  await browser.close()
}
