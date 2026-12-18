// Exercise the production build locally. All external network requests are intercepted.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--enable-unsafe-swiftshader',
    '--disable-gpu-compositing',
  ],
})
try {
  const page = await browser.newPage()
  let id = '',
    requests = 0
  const url = 'https://nuel09123.github.io/Crownfall/'
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url())
    if (u.hostname === 'www.googletagmanager.com') {
      requests++
      return route.fulfill({ body: '', contentType: 'application/javascript' })
    }
    if (u.origin !== new URL(url).origin) return route.abort()
    const path = u.pathname.replace(/^\/(Crownfall\/)?/, '')
    if (path === 'analytics.json')
      return route.fulfill({ json: { measurementId: id } })
    return route.fulfill({
      path: resolve(process.env.BUILD_DIR || 'dist', path || 'index.html'),
    })
  })
  const check = async () =>
    page.evaluate(
      () =>
        window.dataLayer?.filter((a) => a[0] === 'event').map((a) => a[1]) ||
        [],
    )
  await page.goto(url, { waitUntil: 'networkidle' })
  assert.equal(await page.locator('#privacy').count(), 0)
  id = 'G-TEST000001'
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByText('Decline', { exact: true }).click()
  assert.equal(requests, 0)
  const click = (id) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click()
  await click('settings')
  await click('privacy')
  await page.getByText('Allow', { exact: true }).click()
  await click('close')
  await click('setup')
  await click('mode-1')
  await click('start')
  await page.waitForSelector('.match')
  assert.equal(requests, 1)
  assert.deepEqual(await check(), ['page_view', 'match_start'])
  await click('pause')
  await click('resign')
  await click('giveup')
  await page.waitForFunction(
    () => window.dataLayer.some((a) => a[1] === 'match_end'),
    null,
    { timeout: 6000 },
  )
  assert.deepEqual(await check(), ['page_view', 'match_start', 'match_end'])
  console.log('Consent and GA4 event tests passed')
} finally {
  await browser.close()
}
