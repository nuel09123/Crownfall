import { chromium } from 'playwright'
export const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--disable-gpu-compositing',
  ],
})
export const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
p.on('pageerror', (e) => console.log('error', e))
p.on('console', (e) => {
  if (!e.text().includes('GPU stall')) console.log(e.type(), e.text().slice(0, 500))
})
p.on('request', (r) => {
  if (process.env.SINGLE && r.url().startsWith('http')) console.log('Request', r.url())
})
await p.goto(process.env.URL || 'http://localhost:3000', { waitUntil: 'networkidle' })
export async function shot(n, ms = 300) {
  await p.waitForTimeout(ms)
  await p.screenshot({ path: 'artifacts/' + n + '.jpg', quality: 93 })
}
export async function click(id) {
  await p
    .locator('[data-do="' + id + '"]')
    .first()
    .click({ timeout: 17000 })
}
