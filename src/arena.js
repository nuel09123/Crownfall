import * as T from 'three'
import { texture } from './finish.js'

const { PI, cos, sin } = Math
const sides = [-1, 1],
  span = 20
const gold = 0xdba455,
  brass = 0x886234,
  iron = 0x30252a

// Store the painted terrain, small contact shadows and pools of torchlight in one atlas.
function terrace(id, rand, small) {
  let c
  const map = texture(small ? 1024 : 1536, (ctx, n) => {
    c = ctx
    c.translate(n / 2, n / 2)
    c.scale(n / span, n / span)
  })
  const field = () => c.fillRect(-10, -10, 20, 20)
  const spot = (x, z, w, h, col, angle = 0) => {
    c.save()
    c.translate(x, z)
    c.rotate(angle)
    c.scale(w, h)
    const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    grad.addColorStop(0, col)
    grad.addColorStop(1, col.slice(0, 7) + '00')
    c.fillStyle = grad
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  c.fillStyle = ['#47392e', '#566d2c', '#262432', '#bd905c'][id]
  field()
  if (id === 0 || id === 2) {
    const hall = id === 2
    c.save()
    if (hall) c.rotate(PI / 4)
    for (let j = -15; j < 15; j++)
      for (let i = -16; i < 16; i++) {
        const x = i + (hall ? 0 : (j % 2) * 0.5)
        c.fillStyle = hall ? ((i + j) % 2 ? '#41404c' : '#393541') : '#98836e'
        c.fillRect(x + 0.012, j + 0.01, 0.976, 0.98)
        c.fillStyle = 'rgba(24,16,22,' + rand() * 0.32 + ')'
        c.fillRect(x + 0.012, j + 0.01, 0.976, 0.98)
        c.strokeStyle = hall ? '#c99e6555' : '#f3dabb88'
        c.lineWidth = 0.018
        c.strokeRect(x + 0.035, j + 0.035, 0.93, 0.93)
        if (hall) {
          c.fillStyle = '#c59565'
          c.fillRect(x - 0.068, j - 0.068, 0.136, 0.136)
        }
      }
    c.restore()
    if (hall)
      for (let edge = 0; edge < 4; edge++) {
        c.rotate(PI / 2)
        c.fillStyle = '#68172b'
        c.fillRect(-6.2, 4.6, 12.4, 1.6)
        for (let i = 0; i < 2; i++) {
          const y = 4.67 + 1.41 * i
          c.fillStyle = '#d8a75f'
          c.fillRect(-6.2, y, 12.4, 0.04)
          c.fillRect(-6.2, y + 0.085 - i * 0.13, 12.4, 0.015)
        }
        for (let i = -10; i <= 10; i++) {
          c.save()
          c.translate(i * 0.58, 5.39)
          c.rotate(PI / 4)
          c.strokeStyle = '#bf784855'
          c.lineWidth = 0.025
          c.strokeRect(-0.2, -0.2, 0.4, 0.4)
          c.strokeRect(-0.32, -0.32, 0.64, 0.64)
          c.fillStyle = '#ffbc6188'
          c.fillRect(-0.055, -0.055, 0.11, 0.11)
          c.restore()
        }
      }
  } else if (id === 3) {
    for (let i = 0; i < 5; i++) {
      c.beginPath()
      c.arc(0, 0, 6.42 + 0.1 * i, 0, PI * 2)
      c.lineWidth = i === 2 ? 0.07 : 0.022
      c.strokeStyle = '#794331aa'
      c.stroke()
    }
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2)
      c.save()
      c.translate(0, 5.57)
      for (let j = 0; j < 16; j++) {
        c.rotate(PI / 8)
        c.fillStyle = '#74412c85'
        c.beginPath()
        c.moveTo(-0.055, 0.38)
        c.lineTo(0, j % 2 === 0 ? 0.72 : 0.56)
        c.lineTo(0.055, 0.38)
        c.fill()
      }
      c.restore()
    }
  }
  const palette = [
    ['#39251e49', '#dcad782f'],
    ['#baba444e', '#293a1255', '#14321c66'],
    ['#24162777', '#78779630'],
    ['#80411b3a', '#f3c5895a'],
  ][id]
  for (let i = 0; i < 1200; i++) {
    const size = 0.04 + rand() ** 2 * 1.75
    spot(
      rand() * 18 - 9,
      rand() * 18 - 9,
      size,
      size * (0.28 + rand() * 0.72),
      palette[i % palette.length],
      rand() * PI,
    )
  }
  // Fine albedo grain, anisotropic fade into the distant landscape.
  function finish() {
    const n = c.canvas.width,
      grain = [24, 44, 14, 40][id],
      pixels = c.getImageData(0, 0, n, n),
      data = pixels.data
    for (let p = 0; p < data.length; p += 4) {
      const delta = (rand() - 0.5) * grain
      data[p] += delta
      data[p + 1] += delta
      data[p + 2] += delta
    }
    c.putImageData(pixels, 0, 0)
    c.globalCompositeOperation = 'destination-in'
    for (let i = 0; i < 2; i++) {
      const g = c.createLinearGradient(-10, 0, 10, 0)
      const outer = id === 3 ? 0.015 : 0.09,
        inner = id === 3 ? 0.135 : 0.224
      g.addColorStop(outer, '#0000')
      g.addColorStop(inner, '#000')
      g.addColorStop(1 - inner, '#000')
      g.addColorStop(1 - outer, '#0000')
      c.fillStyle = g
      field()
      c.rotate(PI / 2)
    }
    c.globalCompositeOperation = 'source-over'
  }
  return { map, spot, finish }
}

function stoneFinish() {
  return texture(192, (c, n) => {
    const pixels = c.createImageData(n, n)
    let seed = 125
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const p = (y * n + x) * 4
        const mottling = 7 * sin(x * 0.08 + cos(y * 0.07)) + 6 * sin(y * 0.18 + sin(x * 0.13))
        const luminance = 236 + mottling + (seed / 4294967296 - 0.5) * 39
        pixels.data[p] = pixels.data[p + 1] = pixels.data[p + 2] = luminance
        pixels.data[p + 3] = 255
      }
    }
    c.putImageData(pixels, 0, 0)
  })
}

function crest(id) {
  return texture(256, (c, n) => {
    const silk = c.createLinearGradient(0, 0, n, 0)
    const base = ['#183674', '', '#8e0d2c', '#91291c'][id]
    for (let i = 0; i < 9; i++) silk.addColorStop(i / 8, i % 2 ? '#230d27' : base)
    c.fillStyle = silk
    c.fillRect(0, 0, n, n)
    c.strokeStyle = c.fillStyle = '#ffce70'
    c.lineWidth = 6
    c.strokeRect(5, 4, 246, 248)
    c.lineWidth = 2
    c.strokeRect(14, 10, 228, 234)
    c.translate(128, id === 3 ? 106 : 123)
    c.scale(1, 0.55)
    for (let i = 0; i < 24; i++) {
      c.rotate(PI / 12)
      c.beginPath()
      c.moveTo(-5, 56)
      c.lineTo(0, i % 3 ? 71 : 94)
      c.lineTo(5, 56)
      c.fill()
    }
    c.beginPath()
    c.arc(0, 0, 47, 0, PI * 2)
    c.lineWidth = 5
    c.stroke()
    c.beginPath()
    c.moveTo(-22, 12)
    for (const [x, y] of [
      [-30, -18],
      [-12, -6],
      [0, -29],
      [12, -6],
      [30, -18],
      [22, 12],
    ])
      c.lineTo(x, y)
    c.fill()
    c.fillRect(-22, 16, 44, 6)
  })
}

// Flatten objects into a handful of static meshes by surface role. Each insert is transformed
// in local coordinates, so all four environments share the same prop construction tools.
function batch(root, software) {
  const buffers = new Map()
  const basis = new T.Matrix4(),
    matrix = new T.Matrix4(),
    normals = new T.Matrix3()
  const pos = new T.Vector3(),
    q = new T.Quaternion(),
    scale = new T.Vector3(),
    e = new T.Euler()
  const color = new T.Color()
  function align(x, z, ry = 0, y = 0) {
    basis.makeRotationY(ry).setPosition(x, y, z)
  }
  function insert(geo, material, tint, x, y, z, w = 1, h = 1, d = 1, ry = 0, rz = 0, rx = 0) {
    if (!buffers.has(material)) buffers.set(material, { p: [], n: [], c: [], uv: [], i: [] })
    const out = buffers.get(material),
      offset = out.p.length / 3,
      { position, normal, uv } = geo.attributes
    q.setFromEuler(e.set(rx, ry, rz, 'YXZ'))
    matrix.compose(pos.set(x, y, z), q, scale.set(w, h, d)).premultiply(basis)
    normals.getNormalMatrix(matrix)
    color.set(tint)
    for (let i = 0; i < position.count; i++) {
      pos.fromBufferAttribute(position, i).applyMatrix4(matrix)
      out.p.push(pos.x, pos.y, pos.z)
      pos.fromBufferAttribute(normal, i).applyNormalMatrix(normals)
      out.n.push(pos.x, pos.y, pos.z)
      out.c.push(color.r, color.g, color.b)
      if (uv) out.uv.push(uv.getX(i), uv.getY(i))
    }
    if (geo.index) for (const i of geo.index.array) out.i.push(offset + i)
    else for (let i = 0; i < position.count; i++) out.i.push(offset + i)
  }
  function finish() {
    for (const [material, b] of buffers) {
      const g = new T.BufferGeometry()
      for (const [name, array, k] of [
        ['position', b.p, 3],
        ['color', b.c, 3],
        ['normal', b.n, 3],
        ['uv', b.uv, 2],
      ]) {
        if (array.length) g.setAttribute(name, new T.Float32BufferAttribute(array, k))
      }
      g.setIndex(b.i)
      const mesh = new T.Mesh(g, material)
      mesh.name = material.name
      mesh.receiveShadow = !software
      root.add(mesh)
    }
  }
  return { align, insert, finish }
}

export function makeArena(index = 0, software = false) {
  const root = new T.Group()
  root.name = ['Royal Citadel', 'Wildflower Vale', 'Throne Hall', 'Sunspire Colosseum'][index]
  root.position.y = -0.45
  let seed = 193 + index
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const small = software || (typeof innerWidth !== 'undefined' && innerWidth < 650)
  const ground = terrace(index, rand, small),
    { spot } = ground
  const lit = (name, metalness, roughness, opts = {}) =>
    software
      ? new T.MeshPhongMaterial({
          name,
          vertexColors: true,
          specular: metalness > 0.5 ? 0xcfab66 : 0x171310,
          shininess: 45,
          ...opts,
        })
      : new T.MeshStandardMaterial({ name, vertexColors: true, metalness, roughness, ...opts })
  const floor = new T.Mesh(
    new T.PlaneGeometry(span, span).rotateX(-PI / 2),
    lit('Terrace', 0.045, index === 2 ? 0.41 : 0.89, {
      map: ground.map,
      vertexColors: false,
      transparent: true,
      depthWrite: false,
    }),
  )
  floor.receiveShadow = !software
  floor.renderOrder = -12
  root.add(floor)
  const kit = batch(root, software),
    { align, insert } = kit
  const stone = lit('Stone', 0.02, 0.83, { map: stoneFinish() }),
    metal = lit('Metalwork', 0.76, 0.33)
  const light = new T.MeshBasicMaterial({ name: 'Flame', vertexColors: true, toneMapped: false })
  const box = new T.BoxGeometry(),
    oct = new T.OctahedronGeometry(1)
  const cylinder = new T.CylinderGeometry(1, 1, 1, small ? 10 : 14),
    cone = new T.CylinderGeometry(1, 0.42, 1, 10)
  const block = (col, x, y, z, w, h, d, mat = stone, ry = 0, rz = 0) =>
    insert(box, mat, col, x, y, z, w, h, d, ry, rz)
  const round = (col, x, y, z, r, h, mat = metal, shape = cylinder) =>
    insert(shape, mat, col, x, y, z, r, h, r)
  let cloth, fabric, halo
  function flag(x, z, a, w, h, top) {
    if (!cloth) {
      cloth = lit('Embroidered velvet', 0.12, 0.62, { side: T.DoubleSide, map: crest(index) })
      fabric = new T.PlaneGeometry(1, 1, 16, 5)
      const pos = fabric.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i),
          y = pos.getY(i),
          t = 0.5 - y
        pos.setXYZ(i, x, y - (0.5 - Math.abs(x)) * t ** 4 * 0.36, sin(x * 8 * PI + t) * 0.032 + t * t * 0.08)
      }
      fabric.computeVertexNormals()
    }
    align(x, z, a)
    insert(fabric, cloth, 0xffffff, 0, top - h * 0.5, -0.07, w, h, w)
    const bar = index === 2 ? 1.98 : w + 0.19
    insert(cylinder, metal, gold, 0, top, -0.06, 0.028, bar, 0.028, 0, PI / 2)
    if (index !== 2) block(brass, 0, top, 0.02, 0.07, 0.065, 0.32, metal)
    for (const s of sides) insert(oct, metal, gold, s * (w * 0.5 + 0.1), top, -0.06, 0.075, 0.055, 0.055)
  }
  function glow(x, y, z, r) {
    if (!halo) {
      const map = texture(96, (c, n) => {
        const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
        g.addColorStop(0, '#fff9c2ed')
        g.addColorStop(0.14, '#ffb0409b')
        g.addColorStop(0.43, '#ff511832')
        g.addColorStop(1, '#ff421200')
        c.fillStyle = g
        c.fillRect(0, 0, n, n)
      })
      halo = new T.SpriteMaterial({
        map,
        depthWrite: false,
        transparent: true,
        toneMapped: false,
        blending: T.AdditiveBlending,
      })
    }
    const fire = new T.Sprite(halo)
    fire.position.set(x, y, z)
    fire.scale.set(r, r, 1)
    fire.renderOrder = 2
    root.add(fire)
  }
  function beacon(x, z, y) {
    align(x, z, 0, y)
    spot(x + 0.18, z + 0.28, 0.56, 0.94, '#130b0cad', -0.47)
    spot(x, z, 1.45, 1.45, '#ff842577')
    round(iron, 0, 0.075, 0, 0.32, 0.15)
    round(gold, 0, 0.16, 0, 0.27, 0.04)
    round(brass, 0, 0.4, 0, 0.12, 0.47)
    round(gold, 0, 0.31, 0, 0.15, 0.045)
    round(gold, 0, 0.55, 0, 0.15, 0.045)
    round(iron, 0, 0.7, 0, 0.31, 0.26, metal, cone)
    round(gold, 0, 0.83, 0, 0.32, 0.045)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      insert(oct, metal, brass, 0.27 * cos(a), 0.83, 0.27 * sin(a), 0.044, 0.184, 0.044)
      insert(
        oct,
        light,
        i % 2 ? 0xff9537 : 0xffc452,
        0.125 * cos(a),
        0.98,
        0.125 * sin(a),
        0.088,
        0.16 + rand() * 0.14,
        0.088,
        a,
        0.22,
      )
    }
    insert(oct, light, 0xfff1a3, 0, 1.015, 0, 0.122, 0.33, 0.122, 0, 0.12)
    glow(x, y + 1.04, z, 1.48)
  }

  if (index === 0) {
    // Castellated terrace, alternating dressed blocks and metal-capped merlons.
    const dressed = [0x826a56, 0x9c866e, 0x927e70, 0x8b7462]
    for (let edge = 0; edge < 4; edge++) {
      const a = (edge * PI) / 2,
        x = 5.95 * sin(a),
        z = 5.95 * cos(a)
      align(x, z, a)
      for (let i = -9; i <= 9; i++) {
        if (edge % 2 === 0 && Math.abs(i) <= 2) continue
        const dx = i * 0.608
        block(dressed[(i + 9) % 4], dx, 0.192, 0, 0.602, 0.384, 0.446)
        block(0xb59e7e, dx, 0.411, 0, 0.606, 0.072, 0.506)
        block(0x513b2e, dx, 0.47, 0, 0.6, 0.05, 0.443)
        if (i % 2 === 0) {
          block(dressed[(i + 8) % 4], dx, 0.645, 0, 0.52, 0.341, 0.41)
          block(0xbd9b73, dx, 0.83, 0, 0.589, 0.085, 0.49)
          block(gold, dx, 0.699, -0.214, 0.131, 0.131, 0.022, metal, 0, PI / 4)
        }
      }
      spot(x, z, 0.77, 7.6, '#170e0daa', -a + PI / 2)
    }
    for (const s of sides) {
      for (const z of [-3.85, 0, 3.85]) beacon(5.126 * s, z, 0)
      for (const z of [-2.34, 2.34]) {
        const x = s * 5.98
        align(x, z, (s * PI) / 2)
        block(0x594537, 0, 0.463, 0, 0.734, 0.925, 0.676)
        block(0xbf9e71, 0, 0.94, 0, 0.804, 0.113, 0.754)
        round(iron, 0, 2.11, 0, 0.053, 2.46)
        for (const y of [1.08, 1.14, 2.94, 3.21]) round(gold, 0, y, 0, 0.083, 0.065)
        insert(oct, metal, gold, 0, 3.43, 0, 0.107, 0.227, 0.107)
        flag(x - s * 0.13, z, (s * PI) / 2, 1.08, 1.61, 3.085)
        spot(x, z, 0.94, 0.92, '#140e11ac')
      }
      for (const t of sides) {
        // Octagonal sentry turrets at the four corners carry finials on slate roofs.
        const x = 5.93 * s,
          z = 5.93 * t
        align(x, z)
        round(0x876f58, 0, 0.674, 0, 0.558, 1.348, stone)
        round(0xb19876, 0, 1.35, 0, 0.647, 0.228, stone, cone)
        round(iron, 0, 1.48, 0, 0.658, 0.105)
        round(gold, 0, 1.543, 0, 0.658, 0.026)
        insert(new T.ConeGeometry(0.676, 1.35, 10), metal, 0x37455b, 0, 2.231, 0)
        round(gold, 0, 2.869, 0, 0.055, 0.324)
        insert(oct, metal, gold, 0, 3.08, 0, 0.087, 0.176, 0.087)
        for (let i = 0; i < 10; i++) {
          const a = (i * PI) / 5
          block(0x302627, 0.552 * sin(a), 0.873, 0.552 * cos(a), 0.085, 0.476, 0.05, stone, a)
        }
      }
    }
  }
  if (index === 1) {
    // Mixed grass, spires of lupine and small daisies. Each blade leans towards
    // the same prevailing breeze, with a different length and root position.
    const meadow = lit('Meadow', 0, 0.98, { side: T.DoubleSide })
    const blades = [],
      normals = [],
      colors = [],
      ink = new T.Color()
    const point = (x, y, z, col, factor) => {
      blades.push(x, y, z)
      ink.set(col).multiplyScalar(factor)
      colors.push(ink.r, ink.g, ink.b)
      normals.push(0, 1, 0)
    }
    function blade(x, z, w, h, a, col) {
      const u = w * cos(a),
        v = w * sin(a)
      point(x - u, 0, z - v, col, 0.39)
      point(x + u, 0, z + v, col, 0.55)
      point(x + h * (0.226 + v * 8), h, z + h * (u * 7), col, 1.24)
    }
    const grasses = [0x7a9027, 0x7ea838, 0x528039, 0x567c23, 0xb2af4e]
    const flowers = [0x9e82da, 0x9271dd, 0x587cc4, 0xffeacd, 0xc978bd]
    const petal = new T.CircleGeometry(1, 5).rotateX(-PI / 2)
    for (let edge = 0; edge < 4; edge++) {
      const a = (edge * PI) / 2
      for (let i = 0; i < (small ? 630 : 1080); i++) {
        const d = 4.61 + rand() ** 1.4 * 2.7,
          l = rand() * 12.2 - 6.1
        const x = d * sin(a) + l * cos(a),
          z = d * cos(a) - l * sin(a)
        const h = 0.04 + rand() ** 2 * 0.176
        for (let j = 0; j < 4; j++)
          blade(
            x + rand() * 0.1,
            z + rand() * 0.1,
            0.009 + rand() * 0.017,
            h * (0.72 + 0.41 * rand()),
            rand() * PI,
            grasses[i % 5],
          )
      }
      for (let i = 0; i < 17; i++) {
        const d = 5.08 + rand() * 1.55,
          l = (i - 8) * 0.68 + rand() * 0.57
        const x = d * sin(a) + l * cos(a),
          z = d * cos(a) - l * sin(a)
        spot(x, z, 0.56, 0.5, '#21350eb2')
        const col = flowers[(i + edge) % 5]
        for (let j = 0; j < 5; j++) {
          const h = 0.18 + rand() * 0.28,
            dx = x + rand() * 0.482 - 0.241,
            dz = z + rand() * 0.482 - 0.241
          blade(dx, dz, 0.014, h, PI / 2, 0x34602c)
          const tx = dx + h * 0.338
          for (let k = 0; k < 4; k++) blade(dx, dz, 0.035, h * 0.69, (k * PI) / 4, 0x527627)
          if (i % 2 === 0) {
            const r = 0.041 + 0.02 * rand()
            for (let k = 0; k < 5; k++) {
              const b = k * PI * 0.4
              insert(
                petal,
                meadow,
                j % 2 ? 0xffe58b : 0xf7f5df,
                tx + sin(b) * r * 0.58,
                h,
                dz + cos(b) * r * 0.58,
                r * 0.47,
                1,
                r * 0.614,
                b,
                0,
                -0.34,
              )
            }
            insert(oct, meadow, 0xec9725, tx, h + 0.012, dz, 0.022, 0.012, 0.022)
          } else {
            for (let k = 0; k < 6; k++) {
              const b = k * 2.4,
                r = 0.047 - k * 0.0047
              insert(
                oct,
                meadow,
                k < 5 ? col : 0xddb7ef,
                tx + 0.021 * cos(b) + k * 0.011,
                h + k * 0.034,
                dz + 0.021 * sin(b),
                r,
                r * 1.35,
                r,
              )
            }
          }
        }
      }
    }
    const geometry = new T.BufferGeometry()
    for (const [key, array] of [
      ['position', blades],
      ['normal', normals],
      ['color', colors],
    ])
      geometry.setAttribute(key, new T.Float32BufferAttribute(array, 3))
    const grass = new T.Mesh(geometry, meadow)
    grass.receiveShadow = !software
    grass.name = 'Wind-swept grass'
    root.add(grass)
    const lump = new T.DodecahedronGeometry(1)
    for (let i = 0; i < 86; i++) {
      const x = (5.04 + rand() * 2.02) * (i % 2 ? -1 : 1),
        z = rand() * 12.52 - 6.26
      const w = 0.07 + rand() ** 3 * 0.42
      insert(lump, stone, [0x807b69, 0x645c4e, 0x797a61][i % 3], x, 0.043, z, w, w * 0.63, w * 0.76, i, 0.24)
      spot(x, z, w * 1.7, w * 1.25, '#10160bc1')
    }
    for (const s of sides)
      for (const t of sides) {
        const x = s * 6.355,
          z = t * 4.92
        align(x, z)
        spot(x + 0.26, z + 0.26, 0.88, 1.26, '#28250ed1', -0.56)
        // Overgrown remnants of a garden colonnade.
        block(0x666653, 0, 0.14, 0, 0.823, 0.28, 0.823)
        round(0x999774, 0, 0.317, 0, 0.42, 0.094, stone)
        round(0x96917b, 0, 0.425, 0, 0.365, 0.132, stone)
        const height = s * t > 0 ? 1.36 : 0.69
        round(0x9d9782, 0, 0.464 + height / 2, 0, 0.286, height, stone)
        round(0x52642e, 0, 0.467 + height, 0, 0.289, 0.066, stone)
        for (let i = 0; i < 16; i++) {
          const a = (i * PI) / 8
          insert(
            lump,
            stone,
            0x596e29,
            0.26 * sin(a),
            0.45 + height - rand() * 0.41,
            0.26 * cos(a),
            0.093,
            0.174,
            0.14,
            i,
            0.28,
          )
        }
      }
  }
  if (index === 2) {
    for (const side of sides) {
      for (let i = -2; i <= 2; i++) {
        const x = side * 6.675,
          z = i * 2.56
        align(x, z)
        spot(x, z, 1.48, 1.48, '#10070fd3')
        // Clustered shafts and stepped gilded capitals.
        for (const end of [0, 1]) {
          const y = end * 4.87,
            dir = 1 - end * 2
          block(0x26202a, 0, y + dir * 0.14, 0, 1.14, 0.28, 1.14)
          block(gold, 0, y + dir * 0.286, 0, 1.16, 0.053, 1.16, metal)
          round(0x372f3b, 0, y + dir * 0.427, 0, 0.581, 0.22, stone)
          round(brass, 0, y + dir * 0.594, 0, 0.52, 0.137)
          round(gold, 0, y + dir * 0.693, 0, 0.47, 0.075)
          round(gold, 0, y + dir * 0.842, 0, 0.457, 0.049)
        }
        round(0x383342, 0, 2.435, 0, 0.405, 3.616, stone)
        for (let j = 0; j < 8; j++)
          round(
            j % 2 ? 0x443747 : brass,
            0.36 * cos((j * PI) / 4),
            2.435,
            0.36 * sin((j * PI) / 4),
            0.084,
            3.46,
            j % 2 ? stone : metal,
          )
        if (i !== 2) flag(x, z + 1.28, (side * PI) / 2, 1.235, 2.715, 3.966)
      }
      for (let i = -2; i <= 2; i++) {
        const x = side * 5.45,
          z = i * 2.24
        align(x, z, (side * PI) / 2)
        spot(x, z, 1.4, 1.37, '#f5943688')
        spot(x + 0.105, z + 0.17, 0.52, 0.683, '#1c11159e', -0.46)
        const h = i % 2 === 0 ? 1.37 : 0.856
        round(brass, 0, 0.085, 0, 0.286, 0.17)
        round(gold, 0, 0.18, 0, 0.214, 0.043)
        round(brass, 0, h * 0.5, 0, 0.064, h * 0.824)
        for (const y of [0.27, 0.64, 0.78]) round(gold, 0, h * y, 0, 0.106, 0.051)
        insert(oct, metal, gold, 0, 0.475 * h, 0, 0.15, 0.22, 0.15)
        for (let j = -2; j <= 2; j++) {
          const dx = j * 0.178,
            y = h - Math.abs(j) * 0.114
          if (j)
            insert(
              cylinder,
              metal,
              gold,
              dx * 0.5,
              y - 0.04,
              0,
              0.024,
              Math.abs(dx) * 1.07,
              0.024,
              0,
              -Math.sign(j) * PI * 0.443,
            )
          round(gold, dx, y, 0, 0.084, 0.095, metal, cone)
          round(0xffdeb2, dx, y + 0.13, 0, 0.038, 0.195, stone)
          insert(oct, light, 0xffce68, dx, y + 0.283, 0, 0.033, 0.087, 0.033, 0, 0.175)
        }
        glow(x, h + 0.202, z, 1.66)
      }
    }
  }
  if (index === 3) {
    // Chord-based amphitheatre. The upper tier opens over the ends so that
    // either player can use the lowest board camera without hiding a square.
    const n = 28,
      r = 8.235,
      step = (2 * PI) / n,
      width = 2 * r * Math.tan(step * 0.5)
    const voussoir = new T.RingGeometry(0.639, 0.963, 1, 1, -0.004, PI / 9 - 0.012)
    // RingGeometry has a minimum of three segments. Keep ample detail for close-ups.
    const rock = [0xb39372, 0xa28064, 0xc09a70, 0xb28a66]
    const shaft = new T.CylinderGeometry(0.107, 0.132, 1, 8)
    for (let i = 0; i < n; i++) {
      const a = i * step
      align(sin(a) * r, cos(a) * r, a)
      for (let j = 0; j < 3; j++) {
        const h = 0.138 + j * 0.132
        block(rock[(i + j) % 4], 0, h, -1.09 + j * 0.29, width * (0.88 + j * 0.04), h * 2, 0.31)
      }
      for (let level = 0; level < (Math.abs(sin(a)) > 0.73 ? 2 : 1); level++) {
        const base = level * 2.38
        const tint = rock[i % 4]
        block(tint, 0, base + 0.4, 0, width + 0.1, 0.8, 0.676)
        block(0xd7b890, 0, base + 0.792, 0, width + 0.08, 0.099, 0.713)
        block(rock[(i + 1) % 4], -width * 0.5, base + 1.127, 0, width - 1.258, 0.648, 0.57)
        const left = -width * 0.5 + 0.036
        insert(shaft, stone, 0xd6b38c, left, base + 1.115, -0.32)
        for (const y of [0.84, 1.454]) {
          block(0xe5c299, left, base + y, -0.36, 0.35, 0.12, 0.345)
          block(tint, left, base + y + 0.071, -0.36, 0.389, 0.041, 0.38)
        }
        for (let j = 0; j < 9; j++) {
          const b = (j * PI) / 9
          // Voussoir face, intrados and central keystone.
          insert(voussoir, stone, rock[(i + j) % 4], 0, base + 1.413, -0.297, 1, 1, 1, PI, b)
          const mid = ((j + 0.5) * PI) / 9
          block(
            rock[(i + j) % 4],
            0.774 * cos(mid),
            base + 1.413 + 0.774 * sin(mid),
            0,
            0.314,
            0.304,
            0.574,
            stone,
            0,
            mid,
          )
        }
        for (const s of sides) {
          block(tint, s * 0.82, base + 2.026, 0, 0.343, 0.584, 0.511)
          block(tint, s * 0.54, base + 2.195, 0, 0.34, 0.312, 0.511)
        }
        block(0xdaba8f, 0, base + 2.239, -0.336, 0.226, 0.394, 0.173)
        block(0xb79877, 0, base + 2.365, 0, width + 0.15, 0.16, 0.812)
        block(0x71503d, 0, base + 2.276, -0.322, width + 0.116, 0.048, 0.146)
      }
      if (i % 2 === 0) flag((r - 0.61) * sin(a), (r - 0.61) * cos(a), a, 0.826, 1.317, 2.39)
    }
    for (const s of sides)
      for (const t of sides) {
        beacon(s * 5.29, t * 3.37, 0)
        const x = s * 5.804,
          z = t * 1.58
        align(x, z)
        spot(x + 0.13, z + 0.28, 0.381, 0.741, '#432a1788', -0.47)
        round(iron, 0, 0.103, 0, 0.205, 0.206)
        round(brass, 0, 1.102, 0, 0.041, 2.204)
        insert(oct, metal, gold, 0, 2.295, 0, 0.091, 0.207, 0.091)
        flag(x - s * 0.095, z, (s * PI) / 2, 0.73, 1.304, 2.085)
      }
  }
  ground.finish()
  kit.finish()
  return root
}
