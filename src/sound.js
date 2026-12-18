let ctx, master
export function unlock(volume) {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') ctx.resume()
  master.gain.value = volume
}
function note(freq, vol, length, delay = 0, type = 'sine', end = freq) {
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime + delay
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(end, t + length)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, t + length)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + length + 0.01)
}
export function sound(event) {
  if (!ctx) return
  if (event === 'drawSteel') {
    note(725, 0.065, 0.48, 0, 'triangle', 1540)
    note(1672, 0.036, 0.56, 0.04)
    return
  }
  if (event === 'swing') {
    note(304, 0.069, 0.24, 0, 'triangle', 64)
    note(664, 0.042, 0.21, 0.03, 'sine', 149)
    return
  }
  if (event === 'clang') {
    for (const f of [973, 1586, 2676, 3578, 4358]) note(f, 0.081, 0.46 + f / 6100, 0, 'sine', f * 0.976)
    note(102, 0.39, 0.39, 0, 'triangle', 32)
    return
  }
  if (event === 'move' || event === 'capture') {
    note(429, 0.36, 0.117, 0, 'triangle', 133)
    note(1081, 0.14, 0.04)
    note(205, 0.29, 0.16, 0.014, 'sine', 94)
    if (event === 'capture') {
      note(135, 0.42, 0.32, 0.05, 'triangle', 44)
      note(2800, 0.08, 0.52, 0.06)
    }
  } else if (event === 'select') note(845, 0.095, 0.14, 0, 'sine', 605)
  else if (event === 'jump') note(234, 0.058, 0.31, 0, 'triangle', 625)
  else {
    const chords = {
      check: [330, 311, 165],
      win: [392, 494, 587, 784],
      loss: [311, 261, 196, 130],
      start: [293, 440, 587],
      draw: [392, 330, 392],
    }
    ;(chords[event] || [660, 990]).forEach((f, i) => {
      note(f, 0.106, 1.3, i * 0.14)
      note(f * 2.01, 0.046, 0.68, i * 0.14)
      note(f / 2, 0.075, 1.6, i * 0.14, 'triangle')
    })
  }
}
