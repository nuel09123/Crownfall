import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const b = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-gpu'] })
const p = await b.newPage()
await p.goto('http://localhost:3000/src/finish.js')
for (let i = 0; i < 5; i++) {
  const img = await p.evaluate(
    async (i) => (await import('/src/finish.js')).surface(i).image.toDataURL('image/webp', 0.925),
    i,
  )
  writeFileSync('public/board' + i + '.webp', Buffer.from(img.split(',')[1], 'base64'))
}
await b.close()
