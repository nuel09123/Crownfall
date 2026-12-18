import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--disable-gpu-compositing',
  ],
})
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
const errors = []
p.on('pageerror', (err) => errors.push(err.message))
const tap = (id) =>
  p
    .locator('[data-do="' + id + '"]')
    .first()
    .tap()
try {
  await p.goto('http://localhost:3000/', { waitUntil: 'networkidle' })
  assert.equal(await p.locator('html').getAttribute('lang'), 'en')
  assert.equal(await p.title(), 'Crownfall · Battle Chess')
  await tap('settings')
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('.download').tap()])
  assert.equal(statSync(await download.path()).size, statSync('dist/Crownfall.html').size)
  await tap('close')
  await tap('setup')
  assert.deepEqual(await p.locator('.arenaCard span').allTextContents(), [
    'Royal Citadel',
    'Wildflower Vale',
    'Throne Hall',
    'Sunspire Colosseum',
  ])
  assert.equal(await p.locator('[data-do="army-1"]').getAttribute('aria-pressed'), 'true')
  await tap('arena-1')
  assert.equal(await p.locator('.arenaCard.chosen').innerText(), 'Wildflower Vale')
  await tap('enemy-0')
  await tap('side-b')
  await tap('start')
  await p.waitForSelector('#history>div', { state: 'attached' })
  console.log('Opening move', await p.locator('#history').textContent())
  assert.equal(await p.locator('#landscape').getAttribute('class'), 'arena-1')
  await tap('pause')
  await tap('exit')
  await tap('leave')
  await tap('world')
  await tap('npc-1')
  await tap('challenge')
  await p.waitForSelector('.challenger')
  assert.equal(await p.locator('.arenaCard.chosen').innerText(), 'Wildflower Vale')
  assert.equal(await p.locator('#title').textContent(), 'Challenge Queen Celia')
  console.log('Touch challenge', await p.locator('#title').innerText())
  assert.deepEqual(errors, [])
  console.log('Release passed')
} finally {
  await b.close()
}
