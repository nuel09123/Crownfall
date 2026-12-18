import { browser, p, shot, click } from './visit.mjs'
import assert from 'node:assert/strict'
try {
  await p.context().setOffline(true)
  await p.setViewportSize({ width: 880, height: 600 })
  await click('setup')
  for (let i = 1; i < 5; i++) {
    await click('next')
    await shot('skin' + i, 650)
  }
  await click('enemy-0')
  await click('side-b')
  await click('start')
  await p.waitForSelector('#history>div', { timeout: 20000 })
  await shot('offline')
  assert.equal(await p.locator('#history>div').count(), 1)
  console.log('Offline AI opening', await p.locator('#history').innerText())
} finally {
  await browser.close()
}
