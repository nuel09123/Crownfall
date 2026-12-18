import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: [
    '--no-sandbox',
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--disable-gpu-compositing',
  ],
})
const p = await b.newPage({ viewport: { width: 1130, height: 700 } })
const errors = [],
  consoleErrors = []
p.setDefaultTimeout(60000)
p.on('console', (e) => {
  if (e.type() === 'error') consoleErrors.push(e.text())
})
async function measure(mode) {
  if (process.env.CANVAS_INSPECTOR) {
    const { inspect } = await import(process.env.CANVAS_INSPECTOR)
    await inspect(p, mode, errors, consoleErrors)
  }
}

p.on('pageerror', (e) => {
  console.log(e)
  errors.push(e.message)
})
p.on('console', (e) => {
  if (e.type() === 'error' || !e.text().includes('GPU stall')) console.log(e.text().slice(0, 850))
})
const read = () => p.evaluate(() => probe.read())
const click = async (id) => {
  const el = p.locator('[data-do="' + id + '"]').first()
  await el.waitFor({ state: 'visible' })
  await el.evaluate((e) => e.click())
}
const shot = (n) => p.screenshot({ path: 'artifacts/' + n + '.jpg', quality: 94 })
const move = async (a, c) => {
  for (const s of [a, c]) await p.mouse.click(...(await p.evaluate((s) => probe.point(s), s)))
}
const wait = async () => p.waitForFunction(() => !probe.read().moving)
const set = (fen) => p.evaluate((fen) => probe.set(fen), fen)
const setup = async (n) => {
  await click('setup')
  await click('mode-1')
  await click('arena-' + n)
  await click('start')
  await p.waitForTimeout(500)
}
const exit = async () => {
  await click('pause')
  await click('exit')
  await click('leave')
}
try {
  await p.goto(process.env.URL || 'http://127.0.0.1:5173', { waitUntil: 'networkidle' })
  await shot('crown')
  console.log(await read())
  await setup(0)
  assert.equal((await read()).vanguard, 16)
  await shot('royal')
  await measure('desktop')
  console.log(await read())
  await move('e2', 'e4')
  await wait()
  await move('d7', 'd5')
  await wait()
  await p.evaluate(() => {
    const canvas = document.querySelector('canvas'),
      buffer = document.createElement('canvas')
    buffer.width = 550
    buffer.height = 340
    const ctx = buffer.getContext('2d')
    window.combat = []
    let last = 0
    function frame(now) {
      const s = probe.read()
      if (s.history.length === 3) {
        if (now - last > 74 || !s.moving) {
          ctx.clearRect(0, 0, buffer.width, buffer.height)
          ctx.drawImage(canvas, 0, 0, buffer.width, buffer.height)
          combat.push({
            time: Math.round(now),
            close: document.body.classList.contains('cinematic'),
            clocks: s.clocks,
            moving: s.moving,
            img: buffer.toDataURL('image/jpeg', 0.94).split(',')[1],
          })
          last = now
        }
        if (!s.moving) return
      }
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  })
  await move('e4', 'd5')
  await p.waitForSelector('body.cinematic', { state: 'attached' })
  for (let k = 0; k < 6; k++) {
    if (!(await p.locator('.cinematic').count())) break
    await shot('battle' + k)
  }
  await wait()
  const frames = await p.evaluate(() => combat)
  mkdirSync('artifacts/duel', { recursive: true })
  frames.forEach(({ img }, i) =>
    writeFileSync('artifacts/duel/action-' + String(i).padStart(2, '0') + '.jpg', Buffer.from(img, 'base64')),
  )
  writeFileSync(
    'artifacts/duel/frames.json',
    JSON.stringify(
      frames.map(({ img, ...meta }) => meta),
      null,
      2,
    ),
  )
  const close = frames.filter((f) => f.close)
  assert.ok(close.length >= 4)
  assert.ok(close.every((f) => f.clocks.w === close[0].clocks.w && f.clocks.b === close[0].clocks.b))
  console.log('capture frames', frames.length, close.length, await read())
  assert.deepEqual((await read()).history, ['e4', 'd5', 'exd5'])
  await shot('return')
  for (let i = 1; i <= 3; i++) {
    await exit()
    await setup(i)
    await shot('field' + i)
    if (i === 1) {
      await p.setViewportSize({ width: 390, height: 844 })
      await p.waitForTimeout(500)
      await measure('mobile')
    }
    console.log(i, (await read()).info)
    await set('4k3/6pp/5n2/8/4P3/8/1R6/4K3 b - - 0 1')
    // Capture directly after the game draws. A composited screenshot may
    // complete after this short animation on CPU-only test machines.
    await p.evaluate((i) => {
      window.duelFrame = null
      let frames = 0
      const record = () => {
        if (document.body.classList.contains('cinematic') && ++frames === 3) {
          const canvas = document.getElementById('scene')
          window.duelFrame = canvas.toDataURL('image/jpeg', 0.97).split(',')[1]
          if (i === 1) document.getElementById('skip').click()
          else window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
          return
        }
        requestAnimationFrame(record)
      }
      requestAnimationFrame(record)
    }, i)
    await move('f6', 'e4')
    await p.waitForFunction(() => !!window.duelFrame)
    writeFileSync(
      'artifacts/lance' + i + '.jpg',
      Buffer.from(await p.evaluate(() => window.duelFrame), 'base64'),
    )
    await wait()
    assert.equal((await read()).modal, '')
    assert.equal(await p.locator('body.cinematic').count(), 0)
    console.log('Skipped in arena', i)
    assert.equal((await read()).history[0], 'Nxe4')
    if (i === 1) await p.setViewportSize({ width: 1130, height: 700 })
  }
  await exit()
  await click('setup')
  await click('army-0')
  await click('start')
  await shot('stone')
  assert.equal((await read()).army, false)
  await move('e2', 'e4')
  await wait()
  assert.equal((await read()).history[0], 'e4')
  assert.deepEqual(errors, [])
  assert.deepEqual(consoleErrors, [])
} finally {
  await b.close()
}
