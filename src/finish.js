import * as T from 'three'
export const themes = [
  ['Royal Classic', '#ead8af', '#523223', '#32190f', '#e9b455', '#ffebc9', '#201d22'],
  ['Obsidian Lava', '#c98058', '#301919', '#26100d', '#ff6225', '#ffcf87', '#281414'],
  ['Iron Titan', '#bccadb', '#243344', '#101928', '#69dcff', '#d2e6ff', '#182642'],
  ['Imperial Jade', '#e0e7cb', '#125548', '#072d2b', '#eaca74', '#edffeb', '#074839'],
  ['Ancient Oak', '#ddb277', '#683522', '#3a1c12', '#c88f4d', '#efc083', '#522310'],
]
export function texture(size, paint) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  paint(c.getContext('2d', { willReadFrequently: true }), size)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function random() {
  let n = 42
  return () => ((n = (Math.imul(1664525, n) + 1013904223) | 0) >>> 0) / 4294967296
}
export function surface(style) {
  const [, light, dark, border, metal] = themes[style],
    rand = random()
  const tex = texture(1800, (c, N) => {
    c.fillStyle = border
    c.fillRect(0, 0, N, N)
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 8; i++) {
        let x = 100 + i * 200,
          y = 100 + j * 200
        c.fillStyle = (i + j) % 2 ? dark : light
        c.fillRect(x, y, 200, 200)
        c.fillStyle = 'rgba(0,0,0,' + rand() * 0.116 + ')'
        c.fillRect(x, y, 200, 200)
        c.strokeStyle = '#150e0899'
        c.lineWidth = 2
        c.strokeRect(x, y, 200, 200)
        c.strokeStyle = '#fff5cc66'
        c.strokeRect(x + 2, y + 2, 196, 196)
        if (style === 2) {
          c.fillStyle = '#0003'
          for (let k = 0; k < 4; k++)
            c.fillRect(x + 10 + (k % 2) * 174, y + 10 + Math.floor(k / 2) * 174, 6, 6)
          c.strokeStyle = '#0c203959'
          c.strokeRect(x + 9, y + 9, 182, 182)
        }
      }
    // Layered grain, marble veins and lava fractures
    const wood = style === 4
    if (style !== 2)
      for (let i = 0; i < (wood ? 3600 : 176); i++) {
        let x = rand() * N,
          y = rand() * N
        c.beginPath()
        c.moveTo(x, y)
        if (wood) {
          c.moveTo(x, 0)
          c.bezierCurveTo(x + rand() * 70, 700, x - 40, 1100, x + 10, N)
        } else {
          let angle = rand() * Math.PI * 2
          for (let j = 0; j < 60; j++) {
            angle += (rand() - 0.5) * 0.82
            x += Math.sin(angle) * 10 + rand() * 10 - 5
            y += Math.cos(angle) * 10 + rand() * 10 - 5
            c.lineTo(x, y)
          }
        }
        c.lineWidth = rand() * 2 + 0.5
        c.strokeStyle = style === 1 && i % 4 === 0 ? '#ffb039' : rand() < 0.5 ? '#faf0ce20' : '#18050018'
        c.stroke()
        if (!wood) {
          c.lineWidth = 9
          c.strokeStyle = style === 1 ? '#ff390030' : '#fff9dd0d'
          c.stroke()
          c.lineWidth = 27
          c.strokeStyle = style === 1 ? '#ff350014' : '#22160606'
          c.stroke()
        }
      }
    const data = c.getImageData(0, 0, N, N)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        let k = (x + y * N) * 4,
          grain =
            (rand() - 0.5) * 16 +
            Math.sin(x / 24 + Math.sin(y / 29) + Math.sin(y / 88)) * 3 +
            Math.cos((x + y) / 77) * 3
        for (let d = 0; d < 3; d++) data.data[k + d] += grain
      }
    c.putImageData(data, 0, 0)
    c.strokeStyle = c.fillStyle = metal
    for (let m of [6, 15, 84, 94]) {
      c.lineWidth = m === 15 || m === 84 ? 2 : 6
      c.strokeRect(m, m, N - m * 2, N - m * 2)
    }
    c.font = 'bold 47px Georgia'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 8; j++) {
        c.save()
        c.translate(200 + j * 200, 52)
        if (i === 2 || i === 3) c.rotate(Math.PI)
        c.fillText(i % 2 ? (i === 1 ? j + 1 : 8 - j) : (i === 0 ? 'ABCDEFGH' : 'HGFEDCBA')[j], 0, 0)
        c.restore()
        c.save()
        c.translate(100 + j * 200, 50)
        c.rotate(Math.PI / 4)
        c.fillRect(-5, -5, 10, 10)
        c.restore()
      }
      c.save()
      c.translate(50, 50)
      for (let j = 0; j < 8; j++) {
        c.rotate(Math.PI / 4)
        c.beginPath()
        c.moveTo(-6, 0)
        c.lineTo(0, -(j % 2 ? 27 : 40))
        c.lineTo(6, 0)
        c.fill()
      }
      c.restore()
      c.translate(0, N)
      c.rotate(-Math.PI / 2)
    }
  })
  return tex
}
export function boardUrl(i) {
  return window.offlineBoards?.[i] ?? import.meta.env.BASE_URL + 'board' + i + '.webp'
}
