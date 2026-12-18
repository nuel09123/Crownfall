import { browser, p, click, shot } from './visit.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const prefix = process.env.SINGLE ? 'offline-forge-' : 'forge-'
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
const inspect = (n) => p.locator('[data-inspect=' + n + ']')
const size = async (width, height) => p.setViewportSize({ width, height })
try {
  if (process.env.SINGLE) await p.context().setOffline(true)
  await p.waitForSelector('.inspect-button', { timeout: 9000 })
  assert.equal(await p.locator('.loadout').count(), 0)
  assert.equal(await p.locator('#scene').isVisible(), false)
  for (const [w, h] of [
    [1440, 900],
    [1920, 893],
    [970, 768],
    [844, 390],
    [320, 568],
    [390, 844],
  ]) {
    await size(w, h)
    await shot(prefix + w, 170)
  }
  if (process.env.MENUONLY) process.exitCode = 0
  else {
    await click('inspect')
    await inspect('attack').waitFor({ timeout: 14000 })
    await shot(prefix + 'mobile-view')
    if (process.env.SINGLE) assert.equal(await inspect('download').count(), 0)
    else {
      const [dl] = await Promise.all([p.waitForEvent('download'), inspect('download').click()])
      assert.ok(readFileSync(await dl.path()).equals(readFileSync('public/Vanguard.blend')))
      console.log('Blender scene download verified')
    }
    await size(1110, 680)
    await shot(prefix + 'view')
    await inspect('in').click()
    await inspect('w').click()
    await inspect('left').click()
    await shot(prefix + 'white')
    await inspect('attack').click()
    await p.waitForSelector('[data-inspect=attack][aria-busy]', { state: 'hidden' })
    await inspect('back').click()
    await click('setup')
    await shot(prefix + 'setup')
    await click('mode-1')
    await click('start')
    await p.waitForSelector('.match')
    await shot(prefix + 'play', 1100)
    assert.deepEqual(errors, [])
    console.log('Showcase passes')
  }
} finally {
  await browser.close()
}
