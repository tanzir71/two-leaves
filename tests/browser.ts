import { chromium, firefox, webkit, type BrowserType } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const url = process.env.PLAY_URL || 'http://localhost:4382/'
const dir = 'test-results'
mkdirSync(dir, { recursive: true })
const seconds = Number(process.env.PLAY_SECONDS || 60)
async function play(engine: BrowserType, phone: boolean, name: string, channel?: string) {
  const browser = await engine.launch({
    channel,
    args: engine === chromium ? ['--enable-unsafe-swiftshader'] : [],
  })
  try {
    const context = await browser.newContext({
      viewport: phone ? { width: 844, height: 390 } : { width: 1440, height: 810 },
      hasTouch: phone,
      deviceScaleFactor: 1,
    })
    const page = await context.newPage(),
      errors: string[] = []
    page.on('requestfailed', (req) => {
      if (req.failure()?.errorText !== 'net::ERR_ABORTED')
        console.log(name, 'failed', req.url(), req.failure())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    let bytes = 0
    page.on('response', async (r) => {
      try {
        bytes += (await r.request().sizes()).responseBodySize
      } catch {}
    })
    const shot = async (k: string) =>
      page.screenshot({ path: dir + '/' + name + '-' + k + '.png', timeout: 15000 })
    const click = async (t: string | RegExp) =>
      page.getByRole('button', { name: t, exact: typeof t === 'string' }).click({ timeout: 12000 })
    const visible = async (t: RegExp) =>
      page.getByText(t).first().waitFor({ state: 'visible', timeout: 18000 })
    const watermark = async () =>
      assert(
        await page.locator('.mark').evaluate((a) => {
          const r = a.getBoundingClientRect()
          return document.elementFromPoint(r.x + 6, r.y + 6) === a
        }),
      )
    try {
      await page.goto(url)
      await visible(/New run/)
      await watermark()
      await shot('title')
      await click('New run')
      await click('Begin')
      await visible(/600 taka/)
      console.log(name, 'opened', bytes, 'bytes including any concurrent cache fill')
      await watermark()
      await shot('city')
      await page.keyboard.press('j')
      await shot('board')
      await click('Take job 1')
      await visible(/Drive to Malnicherra/)
      const start = Date.now()
      await page.keyboard.down('t')
      await page.waitForTimeout(2200)
      await shot('drive')
      await page.waitForTimeout(Math.max(0, seconds * 1000 - (Date.now() - start)))
      await page.keyboard.up('t')
      const before = await page.locator('#hud').innerText()
      assert(before.includes('Malnicherra') || before.includes('Pluck'))
      console.log(name, 'after drive', before.slice(0, 160))
      await page.reload()
      await click(/Resume/)
      await visible(/600 taka|Pluck 13/)
      await watermark()
      const after = await page.locator('#hud').innerText()
      assert(after.includes('Malnicherra') || after.includes('Pluck'))
      await page.keyboard.press('Escape')
      await visible(/Paused/)
      await shot('pause')
      await watermark()
      await click('Save and quit')
      await click('Tea shift at Malnicherra')
      await visible(/Horn in/)
      if (phone) {
        const b = await page.getByRole('button', { name: 'Pluck', exact: true }).boundingBox()
        assert(b)
        await page.mouse.move(b.x + 20, b.y + 20)
        await page.mouse.down()
      } else await page.keyboard.down('f')
      await page.waitForTimeout(1700)
      await shot('tea')
      if (phone) await page.mouse.up()
      else await page.keyboard.up('f')
      await watermark()
      assert.match(await page.locator('#hud').innerText(), /0\.[1-9]|1\.\d kg/)
      const ready = await page.evaluate(() => !!navigator.serviceWorker?.controller)
      if (ready) {
        await context.setOffline(true)
        await page.reload()
        await click(/Resume/)
        await visible(/600 taka|Pluck 13/)
      }
      console.log(name, 'offline', ready, 'errors', errors.slice(0, 3))
      assert.equal(errors.length, 0)
    } catch (e) {
      console.error(
        name,
        errors.slice(0, 5),
        await page
          .locator('body')
          .innerText()
          .catch(() => ''),
      )
      throw e
    }
  } finally {
    await browser.close()
  }
}
const targets: Record<string, [BrowserType, boolean, string?]> = {
  desktop: [chromium, false],
  phone: [chromium, true],
  firefox: [firefox, false],
  webkit: [webkit, true],
  edge: [chromium, false, 'msedge'],
  chrome: [chromium, false, 'chrome'],
}
const results = await Promise.allSettled(
  (process.argv.length > 2 ? process.argv.slice(2) : ['desktop', 'phone']).map((k) => {
    const [b, phone, channel] = targets[k]
    return play(b, phone, k, channel)
  }),
)
for (const r of results)
  if (r.status === 'rejected') {
    console.error(r.reason)
    process.exitCode = 1
  }
