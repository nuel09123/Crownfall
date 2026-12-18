import { browser, p, click } from './visit.mjs'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
try {
  await p.setViewportSize({ width: 700, height: 490 })
  await click('setup')
  await click('mode-1')
  await click('start')
  const tap = async (s) => p.mouse.click(...(await p.evaluate((s) => probe.point(s), s)))
  await tap('g1')
  await p.evaluate(() => {
    const cv = document.getElementById('scene'),
      buf = document.createElement('canvas')
    buf.width = 350
    buf.height = 245
    const c = buf.getContext('2d')
    const times = [],
      frames = []
    let began = false,
      t0
    function record() {
      const { moving, history } = probe.read()
      if (moving || history.length) {
        const t = performance.now()
        if (!began) {
          began = true
          t0 = t
        }
        c.drawImage(cv, 0, 0, 350, 245)
        times.push(Math.round(t - t0))
        frames.push(buf.toDataURL('image/jpeg', 0.88).split(',')[1])
        if (!moving) {
          window.trace = { times, frames }
          return
        }
      }
      requestAnimationFrame(record)
    }
    requestAnimationFrame(record)
  })
  await tap('f3')
  await p.waitForFunction(() => window.trace)
  const { times, frames } = await p.evaluate(() => trace)
  console.log('Knight animation frames', times)
  assert.ok(frames.length >= 4)
  frames.forEach((im, i) => writeFileSync('artifacts/jump' + i + '.jpg', Buffer.from(im, 'base64')))
  assert.deepEqual(await p.evaluate(() => probe.read().history), ['Nf3'])
} finally {
  await browser.close()
}
