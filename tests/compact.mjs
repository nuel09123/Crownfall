import { browser, p, click, shot } from './visit.mjs'
try {
  await p.setViewportSize({ width: 768, height: 1024 })
  await shot('tablet')
  await p.setViewportSize({ width: 844, height: 390 })
  await shot('landscape')
  await click('setup')
  await shot('shortsetup')
  await click('start')
  await shot('shortplay')
  await click('camera')
  await p.setViewportSize({ width: 667, height: 375 })
  await shot('tinyplay')
  await p.setViewportSize({ width: 700, height: 768 })
  await shot('square')
} finally {
  await browser.close()
}
