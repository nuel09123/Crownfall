import { p, browser, shot } from './visit.mjs'
await shot('menu', 300)
await p.setViewportSize({ width: 390, height: 844 })
await shot('mobile', 500)
await browser.close()
