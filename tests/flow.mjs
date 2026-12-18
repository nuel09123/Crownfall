import { p, click, shot, browser } from './visit.mjs'
import assert from 'node:assert/strict'
const read = () => p.evaluate(() => probe.read())
const move = async (a, b) => {
  for (let s of [a, b]) {
    const xy = await p.evaluate((s) => probe.point(s), s)
    await p.mouse.click(...xy)
  }
  await p.waitForFunction(() => !probe.read().moving)
  console.log((await read()).history)
}
try {
  await shot('menu')
  await click('setup')
  await shot('setup')
  await click('mode-1')
  await click('start')
  await shot('play')
  console.log(await read())
  await move('f2', 'f3')
  await move('e7', 'e5')
  await move('g2', 'g4')
  await move('d8', 'h4')
  await shot('mate', 1700)
  assert.equal((await read()).over.reason, 'Checkmate')
  await click('start')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot('mplay')
  await move('g1', 'f3')
  await shot('mknight')
  await click('pause')
  await click('exit')
  await click('leave')
  await click('world')
  await shot('mworld', 1000)
  await p.setViewportSize({ width: 1366, height: 768 })
  await shot('world', 1000)
  await click('npc-0')
  await p.waitForFunction(() => probe.read().near === 0, null, { timeout: 15000 })
  await click('challenge')
  await click('start')
  await move('e2', 'e4')
  await p.waitForFunction(() => probe.read().history.length === 2 && !probe.read().moving)
  await shot('ai')
  console.log(await read())
} finally {
  await browser.close()
}
