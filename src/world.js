import * as T from 'three'
import { sculpt } from './sculpt'

// Each diorama has its own camera, lights and resources. All coordinates in metres.
export function createWorld(renderer, avatarIndex = 0, initialPosition) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(53, 1, 0.1, 165)
  const { PI, cos, sin, abs, hypot, min, max } = Math,
    TAU = PI * 2
  const { clamp, lerp } = T.MathUtils
  // Keep CPU-backed browsers playable without changing the board renderer.
  const gl = renderer.getContext(),
    ext = gl.getExtension('WEBGL_debug_renderer_info')
  const software =
    !!ext && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  let originalDpr = renderer.getPixelRatio()
  function lit(params) {
    if (!software) return new T.MeshStandardMaterial(params)
    const { metalness, roughness, bumpMap, bumpScale, ...lambert } = params
    return new T.MeshLambertMaterial(lambert)
  }
  let seed = 15237
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const tint = (hex, k = 1) => new T.Color(hex).multiplyScalar(k)
  const wood = 0x503331,
    gold = 0xedb35a,
    black = 0x242235,
    iron = 0x495265,
    stone = 0x96887e,
    ivory = 0xffefcf
  const heraldry = [0xa3351c, 0x2d788e, 0x832749]
  const arena = [
    [-4.7, 0],
    [0, -4.5],
    [4.7, 0],
  ]
  const spawn = initialPosition || [0, 6.8]
  const tex = (w, h, paint) => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    paint(canvas.getContext('2d'), w, h)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    return map
  }
  const sky = tex(1024, 768, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h * 0.45)
    g.addColorStop(0, '#8795ad')
    g.addColorStop(0.36, '#ebb795')
    g.addColorStop(0.7, '#ffdda4')
    g.addColorStop(1, '#ffdba7')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    const sun = c.createRadialGradient(w * 0.29, h * 0.18, 3, w * 0.29, h * 0.18, h * 0.37)
    sun.addColorStop(0, '#fffeda')
    sun.addColorStop(0.12, '#fff8cb')
    sun.addColorStop(0.7, '#ffbe652a')
    sun.addColorStop(1, '#ffba4c00')
    c.fillStyle = sun
    c.fillRect(0, 0, w, h)
  })
  scene.background = sky
  scene.fog = new T.FogExp2(0xffbd83, 0.024)
  const key = new T.DirectionalLight(0xffdfae, 3.2)
  key.position.set(-14, 18, -7)
  key.castShadow = !software
  key.shadow.mapSize.setScalar(innerWidth < 720 ? 1024 : 1536)
  Object.assign(key.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 0.05, far: 56 })
  key.shadow.normalBias = 0.022
  key.shadow.bias = -0.00025
  const rim = new T.DirectionalLight(0xffeedc, 1.05)
  rim.position.set(5, 6, 9)
  scene.add(new T.HemisphereLight(0xfff3e2, 0xa6b0cb, 1.11), key, rim)

  // Geometry sources are shared among batches. Animated sections bake vertex colors
  // per joint, while static repeated objects use hardware instancing.
  const box = new T.BoxGeometry(),
    cyl = new T.CylinderGeometry(1, 1, 1, software ? 10 : 16)
  const cone = new T.ConeGeometry(1, 1, 10),
    flared = new T.CylinderGeometry(0.73, 1, 1, software ? 9 : 14)
  const pineCone = new T.ConeGeometry(1, 1, 7),
    sphere = new T.SphereGeometry(1, software ? 9 : 12, software ? 6 : 8)
  const rock = new T.IcosahedronGeometry(1),
    gem = new T.OctahedronGeometry(1)
  const satin = lit({ roughness: 0.8 })
  const metal = lit({ metalness: 0.33, roughness: 0.28 })
  const glow = new T.MeshBasicMaterial({ toneMapped: false })
  const heroMat = lit({ vertexColors: true, roughness: 0.49, metalness: 0.16 })
  const dummy = new T.Object3D(),
    batches = new Map()
  let joint = null
  function place(g, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, material = satin) {
    dummy.position.set(x, y, z)
    dummy.rotation.set(rx, ry, rz)
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    const col = tint(color)
    if (joint) {
      const attr = g.attributes,
        v = new T.Vector3(),
        n = new T.Matrix3().getNormalMatrix(dummy.matrix)
      const count = g.index ? g.index.count : attr.position.count
      for (let i = 0; i < count; i++) {
        const j = g.index ? g.index.getX(i) : i
        v.fromBufferAttribute(attr.position, j).applyMatrix4(dummy.matrix)
        joint.p.push(v.x, v.y, v.z)
        v.fromBufferAttribute(attr.normal, j).applyMatrix3(n).normalize()
        joint.n.push(v.x, v.y, v.z)
        joint.c.push(col.r, col.g, col.b)
      }
      return
    }
    const id = g.id + '-' + material.id
    if (!batches.has(id)) batches.set(id, { g, material, items: [] })
    batches.get(id).items.push([dummy.matrix.clone(), col])
  }
  function bake(parent, x, y, z, draw) {
    const buff = new T.BufferGeometry()
    joint = { p: [], n: [], c: [] }
    draw()
    for (const [name, arr] of [
      ['position', joint.p],
      ['normal', joint.n],
      ['color', joint.c],
    ])
      buff.setAttribute(name, new T.Float32BufferAttribute(arr, 3))
    joint = null
    const mesh = new T.Mesh(buff, heroMat)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  function commit() {
    for (const { g, material, items } of batches.values()) {
      const batch = new T.InstancedMesh(g, material, items.length)
      items.forEach(([m, c], i) => {
        batch.setMatrixAt(i, m)
        batch.setColorAt(i, c)
      })
      batch.castShadow = material !== glow && material !== masonry && material !== shadowMat
      batch.receiveShadow = material !== glow
      scene.add(batch)
    }
    batches.clear()
  }
  const dustMap = tex(256, 256, (c, w, h) => {
    c.fillStyle = '#e4e1e2'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 6000; i++) {
      const r = rand() ** 6 * 6 + 0.5
      c.fillStyle = rand() < 0.38 ? '#fff9df24' : '#6045380a'
      c.beginPath()
      c.arc(rand() * w, rand() * h, r, 0, TAU)
      c.fill()
    }
    const g = c.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, '#ffffff33')
    g.addColorStop(0.08, '#ffffff00')
    g.addColorStop(1, '#3420240a')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    c.strokeStyle = '#38292616'
    c.lineWidth = 5
    c.strokeRect(0, 0, w, h)
  })
  const masonry = lit({ map: dustMap, roughness: 0.85, bumpMap: dustMap, bumpScale: 0.018 })
  const radial = tex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.24, '#ffffffa0')
    g.addColorStop(0.63, '#ffffff40')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const shadowMat = new T.MeshBasicMaterial({ map: radial, transparent: true, depthWrite: false, opacity: 0.75 })
  const plane = new T.PlaneGeometry(1, 1).rotateX(-PI / 2)
  function shadow(x, z, r) {
    place(plane, 0x1c1420, x, 0.021, z, r, 0.1, r, 0, 0, 0, shadowMat)
    if (software)
      place(plane, 0x342030, x + r * 0.48, 0.022, z + r * 0.22, r * 1.91, 0.1, r * 0.75, 0, -0.46, 0, shadowMat)
  }
  function halo(x, y, z, size, color, opacity = 0.7) {
    const light = new T.Sprite(
      new T.SpriteMaterial({
        map: radial,
        blending: T.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        color,
        opacity,
      }),
    )
    light.scale.setScalar(size)
    light.position.set(x, y, z)
    scene.add(light)
    return light
  }
  // Steep peaks and receding battlements.
  for (let i = 0; i < 36; i++) {
    const x = rand() * 140 - 70,
      z = -34 - rand() * 49,
      r = 8 + rand() * 18,
      h = 13 + rand() * 32
    const rot = (rand() - 0.5) * 0.8
    place(pineCone, 0x49556a, x, 3, z, r, h, r, 0.1, 0, rot)
    place(
      pineCone,
      0xc4c3c2,
      x - sin(rot) * h * 0.37,
      3 + cos(rot) * h * 0.37,
      z + 0.9,
      0.27 * r,
      0.27 * h,
      0.27 * r,
      0.1,
      0,
      rot,
    )
  }
  function turret(x, z, r, h, roof = true) {
    const base = tint(stone, 0.86 + rand() * 0.4)
    place(cyl, base, x, h / 2 - 1, z, r, h + 2, r)
    for (const [y, s, k, color] of [
      [0.8, 1.15, 1.6, iron],
      [1.72, 1.2, 0.22, stone],
      [h - 0.9, 1.04, 0.2, iron],
      [h - 0.65, 1.15, 0.3, base],
      [h - 0.47, 1.17, 0.08, gold],
      [h - 0.22, 1.18, 0.45, stone],
    ]) {
      place(cyl, color, x, y, z, r * s, k, r * s)
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6,
        dx = sin(a),
        dz = cos(a)
      place(box, base, x + dx * r * 1.05, h + 0.25, z + dz * r * 1.05, r * 0.3, 0.59, r * 0.3, 0, a)
      if (j % 2 === 0) {
        const y = h - 2.28
        place(box, black, x + dx * r, y, z + dz * r, 0.34, 1.32, 0.11, 0, a)
        place(box, 0xffc664, x + dx * r * 1.03, y, z + dz * r * 1.03, 0.15, 1, 0.11, 0, a, 0, glow)
      }
    }
    if (!roof) return
    const len = 3 * r
    for (let j = 0; j < 4; j++) {
      const b = 1 - j * 0.23
      place(cone, 0x243654, x, h + 0.13 + len * (1 - b / 2), z, r * b * 1.18, len * b, r * b * 1.18)
      place(cyl, j === 0 ? gold : iron, x, h + 0.13 + len * (1 - b), z, r * b * 1.21, 0.085, r * b * 1.21)
    }
    place(cyl, gold, x, h + len + 0.9, z, 0.042, 2.2, 0.042)
    place(gem, gold, x, h + len, z, 0.19, 0.34, 0.19)
    place(box, 0x852336, x + 0.73, h + len + 1.45, z, 1.4, 0.72, 0.07, 0, 0.1, 0.06)
    place(box, gold, x + 0.52, h + len + 1.45, z, 0.32, 0.32, 0.09, 0, 0.1, PI / 4)
  }
  for (let i = -2; i <= 2; i++) {
    turret(i * 6, -27 + abs(i) * 1.6, 2.3 - abs(i) * 0.33, 13 - abs(i) * 2.7)
    if (i) turret(i * 4, -32, 1.1, 16 - abs(i) * 2.4)
  }
  for (const s of [-1, 1]) {
    turret(9.2 * s, -14, 2.1, 8.6)
    turret(16 * s, -5, 2.45, 9, false)
    turret(16 * s, 10, 2, 7.6)
    place(box, stone, 15.5 * s, 1, 1, 1, 5, 29)
    for (let i = 0; i < 24; i++) place(box, stone, 15.5 * s, 3.9, -12 + i * 1.2, 1, 0.8, 0.67)
  }
  place(box, stone, 0, 1.7, -15, 31, 5, 1.4)
  place(box, iron, 0, 4.1, -15, 31, 0.25, 1.64)
  for (let i = -13; i <= 13; i++) place(box, stone, i * 1.1, 4.56, -15, 0.65, 0.75, 1.32)
  // Gatehouse, keystone arch and wooden portcullis.
  place(box, stone, 0, 2.5, -13.9, 6.9, 6, 2)
  place(box, iron, 0, 5.6, -13.9, 7.2, 0.4, 2.3)
  for (let i = -4; i <= 4; i++) place(box, stone, i * 0.81, 6, -13.9, 0.46, 0.75, 2)
  place(box, black, 0, 1.18, -12.87, 3.82, 2.6, 0.1)
  place(cyl, black, 0, 2.4, -12.87, 1.9, 0.1, 1.9, PI / 2)
  for (let i = -7; i <= 7; i++) {
    const x = i * 0.236,
      h = 2.4 + Math.sqrt(1.77 ** 2 - x * x)
    place(box, tint(wood, 0.9 + rand() * 0.3), x, h * 0.5, -12.76, 0.219, h, 0.1)
    place(box, iron, x * 1.07, 1.6, -12.58, 0.058, 3.2, 0.06)
  }
  for (let i = 0; i < 3; i++) place(box, iron, 0, 0.4 + i * 1.11, -12.63, 3.6, 0.15, 0.1)
  for (let i = -7; i <= 7; i++) {
    const a = (i * PI) / 15
    place(
      box,
      i === 0 ? gold : 0xc7b6a0,
      2.14 * sin(a),
      2.4 + 2.14 * cos(a),
      -12.67,
      0.43,
      i === 0 ? 0.88 : 0.56,
      0.69,
      0,
      0,
      -a,
    )
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) place(box, 0xc7b6a0, 2.14 * s, 0.29 + i * 0.6, -12.67, 0.56, 0.57, 0.69)
  // Paved plaza, alternating inlaid pathways and tournament circles.
  place(box, 0x403337, 0, -0.23, 0, 32, 0.22, 34)
  for (let i = -15; i <= 15; i++)
    for (let j = -14; j <= 16; j++) {
      const onPath = abs(i) <= 1 || abs(j) <= 1 || abs(i) === 8 || abs(j) === 8
      const color = onPath ? ((i + j) % 2 ? 0xb9a995 : 0x776a62) : 0x9d8d7c
      place(
        plane,
        tint(color, 0.77 + 0.31 * rand()),
        i,
        0,
        j,
        0.982,
        1,
        0.982,
        0,
        (Math.floor(rand() * 4) * PI) / 2,
        0,
        masonry,
      )
    }
  for (const s of [-1, 1]) {
    for (const d of [1.5, 1.63, 8.6]) {
      place(box, gold, s * d, 0.002, 0, 0.043, 0.007, 27)
      place(box, gold, 0, 0.003, s * d, 27, 0.008, 0.043)
    }
  }
  function crest(x, z, r, base) {
    place(cyl, base, x, 0.002, z, r, 0.013, r)
    for (const [i, w, c] of [
      [1, 0.045, gold],
      [0.92, 0.015, ivory],
      [0.62, 0.05, gold],
      [0.53, 0.016, ivory],
    ]) {
      const g = new T.RingGeometry(i - w, i, software ? 36 : 64).rotateX(-PI / 2)
      place(g, c, x, 0.012, z, r, 1, r, 0, 0, 0, metal)
    }
    for (let j = 0; j < 16; j++) {
      const a = (j * PI) / 8
      place(
        box,
        j % 2 ? gold : ivory,
        x + r * 0.748 * sin(a),
        0.013,
        z + r * 0.748 * cos(a),
        r * 0.103,
        0.006,
        r * 0.103,
        0,
        a + PI / 4,
        0,
        metal,
      )
    }
    for (let j = 0; j < 4; j++) place(box, gold, x, 0.014, z, 0.07 * r, 0.005, r, 0, (j * PI) / 4, 0, metal)
  }
  crest(0, 2.25, 1.68, 0x3b4652)
  arena.forEach(([x, z], i) => crest(x, z, 1.47, heraldry[i]))
  // The side of the plaza in the sun catches a subtle pool of atmospheric light.
  halo(-8, 7.8, -8.5, 17, 0xffb664, 0.34)
  halo(-6.7, 8.8, -11.6, 9, 0xffcc7a, 0.36)
  const obstacles = arena.map(([x, z]) => [x, z, 1.04]),
    fires = []
  // Beds of flowers and conifers along the outer arcade.
  function fir(x, z, h) {
    const width = 0.23 * h
    place(cyl, wood, x, h * 0.35, z, h * 0.033, h * 0.7, h * 0.033)
    for (let i = 0; i < 5; i++) {
      const r = width * (1 - 0.14 * i)
      place(pineCone, tint(0x214a40, 0.7 + 0.14 * i), x, h * (0.35 + i * 0.137), z, r, h * 0.411, r, 0, rand())
      for (let j = 0; j < (software ? 3 : 7); j++) {
        const a = ((j + rand() * 0.5) * TAU) / 7
        place(
          pineCone,
          tint(0x2c5045, 0.75 + 0.13 * i + rand() * 0.19),
          x + r * 0.62 * cos(a),
          h * (0.28 + i * 0.137),
          z + r * 0.62 * sin(a),
          0.39 * r,
          h * 0.23,
          0.39 * r,
          cos(a) * 0.26,
          0,
          sin(a) * 0.26,
        )
      }
    }
    shadow(x, z, width * 3)
  }
  function flowerbed(x, z, w, d) {
    place(box, 0x635f5a, x, 0.13, z, w, 0.26, d)
    place(box, 0x706248, x, 0.27, z, w - 0.2, 0.07, d - 0.2)
    for (let i = 0; i < w * d * 1.25; i++) {
      const xx = x + (rand() - 0.5) * (w - 0.35),
        zz = z + (rand() - 0.5) * (d - 0.35),
        r = 0.29 + rand() * 0.45
      place(rock, tint(0x58612b, 0.55 + rand()), xx, 0.32, zz, r, 0.78 * r, r, 0, rand(), rand())
      for (let j = 0; j < 4; j++) {
        const a = rand() * TAU
        place(
          gem,
          rand() < 0.4 ? 0xf7c34b : 0xc34934,
          xx + cos(a) * r * 0.55,
          0.31 + r * 0.67,
          zz + sin(a) * r * 0.55,
          0.07,
          0.13,
          0.07,
          0,
          0,
          rand() - 0.5,
        )
      }
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 8; i++) fir(s * (12.8 + rand()), -10 + 3.05 * i, 3 + rand() * 5)
    flowerbed(12.86 * s, 0.2, 3.7, 24)
    flowerbed(7.32 * s, -11.8, 7.2, 2.7)
    for (let i = 0; i < 3; i++) fir(s * (5 + 2.16 * i), -11.2 - rand(), 3 + rand() * 3)
    for (let i = 0; i < 11; i++) fir(s * (16 + rand() * 7), -19 + rand() * 29, 8 + rand() * 7)
  }
  function brazier(x, z) {
    shadow(x, z, 2)
    obstacles.push([x, z, 0.78])
    for (const [y, r, h, c] of [
      [0.12, 0.46, 0.24, iron],
      [0.29, 0.33, 0.11, gold],
      [0.78, 0.25, 0.91, black],
      [1.23, 0.3, 0.09, gold],
      [1.3, 0.45, 0.1, iron],
      [1.42, 0.5, 0.15, black],
      [1.52, 0.52, 0.07, gold],
    ]) {
      place(cyl, c, x, y, z, r, h, r, 0, 0, 0, metal)
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3
      place(gem, gold, x + 0.44 * cos(a), 1.62, z + 0.44 * sin(a), 0.057, 0.3, 0.057)
      place(
        cone,
        i % 2 ? 0xffcf5b : 0xff6e1d,
        x + 0.16 * cos(a),
        1.76,
        z + 0.16 * sin(a),
        0.2,
        0.5 + rand() * 0.35,
        0.21,
        0.24 * cos(a),
        0,
        0.23 * sin(a),
        glow,
      )
    }
    fires.push(halo(x, 1.92, z, 2.7, 0xff972e))
    halo(x, 1.74, z, 1.3, 0xffde59)
  }
  function banner(x, z, color) {
    shadow(x, z, 1.9)
    obstacles.push([x, z, 0.69])
    place(cyl, iron, x, 0.14, z, 0.33, 0.28, 0.33)
    place(cyl, wood, x, 2.2, z, 0.054, 4.4, 0.054)
    place(gem, gold, x, 4.46, z, 0.12, 0.28, 0.12)
    place(box, gold, x, 4.13, z, 1.51, 0.064, 0.064)
    for (const s of [-1, 1]) place(gem, gold, x + 0.76 * s, 4.13, z, 0.122, 0.074, 0.074)
    for (let j = -8; j <= 8; j++) {
      const h = 2.1 - 0.066 * abs(j)
      place(
        box,
        abs(j) === 8 ? gold : tint(color, 0.85 + 0.22 * cos(j * 1.8)),
        x + j * 0.071,
        4.09 - h / 2,
        z + 0.09 + 0.033 * sin(j * 1.8),
        0.073,
        h,
        0.06,
      )
      place(box, gold, x + j * 0.071, 4.17 - h, z + 0.09 + 0.033 * sin(j * 1.8), 0.073, 0.069, 0.07)
    }
    for (let j = 0; j < 4; j++)
      place(box, gold, x, 3.26, z + 0.18, 0.074, j % 2 ? 0.61 : 0.78, 0.025, 0, 0, (j * PI) / 4, metal)
    place(box, gold, x, 3.26, z + 0.21, 0.37, 0.37, 0.02, 0, 0, PI / 4, metal)
    place(box, black, x, 3.26, z + 0.24, 0.21, 0.21, 0.02, 0, 0, PI / 4)
  }
  for (const s of [-1, 1]) {
    banner(s * 6.3, -1.28, s < 0 ? heraldry[0] : heraldry[2])
    banner(s * 1.88, -6.3, heraldry[1])
    brazier(s * 3, -8.7)
    brazier(s * 7.2, 1.24)
    brazier(s * 9.85, 7.68)
    brazier(s * 9.85, -6.4)
  }

  // Echo the match pieces at architectural scale on either side of the gate.
  const [horse, bridle] = sculpt('n', 0, true)
  for (const s of [-1, 1]) {
    const x = s * 5.52,
      z = -9.78,
      yaw = s < 0 ? -0.47 : PI + 0.47
    shadow(x, z, 4.8)
    obstacles.push([x, z, 1.82])
    place(box, iron, x, 0.22, z, 2.75, 0.44, 2.75)
    place(box, gold, x, 0.471, z, 2.58, 0.068, 2.58)
    place(box, stone, x, 0.75, z, 2.46, 0.51, 2.46)
    place(box, iron, x, 1.13, z, 2.64, 0.25, 2.64)
    place(horse, s < 0 ? ivory : black, x, 1.255, z, 3.12, 3.12, 3.12, 0, yaw, 0, metal)
    place(bridle, gold, x, 1.255, z, 3.12, 3.12, 3.12, 0, yaw, 0, metal)
  }

  // Joint origins are the shoulders, hips, knees and hem anchor, respectively.
  function person(id, x, z) {
    const colors = [0x234997, 0x0f5e42, 0x4d2349, ...heraldry]
    const cloth = colors[id],
      hair = [0x271a1c, 0x9d3919, 0x21171a, 0xb4542d, 0xe7d9ca, 0xd4c3ab][id]
    const armor = [0xb7bdca, 0x734431, gold, 0x7c4b32, 0xc3d3da, 0xa47234][id]
    const skin = [0xd19871, 0xf5b38b, 0x78432e, 0xd68b62, 0xf5b892, 0xb57d58][id]
    const wide = id === 3 ? 1.22 : id === 1 || id === 4 ? 0.88 : 1
    const root = new T.Group(),
      pelvis = new T.Group()
    root.position.set(x, 0.024, z)
    root.rotation.y = id > 2 ? -x * 0.1 : PI
    root.add(pelvis)
    scene.add(root)
    root.scale.setScalar(id > 2 ? 1.09 : 1)
    const shoeShadow = new T.Mesh(plane, shadowMat.clone())
    shoeShadow.material.color.setHex(0x12091c)
    shoeShadow.scale.set(1.53, 1, 1.17)
    root.add(shoeShadow)
    if (software) {
      const longShadow = new T.Mesh(plane, shoeShadow.material.clone())
      longShadow.material.opacity = 0.47
      longShadow.scale.set(2.9, 1, 1.05)
      longShadow.rotation.y = -0.46
      scene.add(longShadow)
      root.userData.cast = longShadow
    }
    const torso = bake(pelvis, 0, 0.92, 0, () => {
      place(flared, cloth, 0, 0.012, 0, 0.296, 0.363, 0.219)
      place(flared, gold, 0, -0.15, 0, 0.292, 0.045, 0.212)
      place(cyl, wood, 0, 0.1, 0, 0.259, 0.14, 0.212)
      place(box, gold, 0, 0.09, 0.214, 0.139, 0.098, 0.033)
      place(flared, armor, 0, 0.375, 0, 0.293 * wide, 0.45, 0.228, 0, 0, PI)
      for (let i = 0; i < 3; i++)
        place(
          cyl,
          i === 0 ? gold : iron,
          0,
          0.238 + i * 0.067,
          0,
          0.245 * wide + 0.015 * i,
          0.035,
          0.202 + 0.01 * i,
        )
      place(gem, gold, 0, 0.449, 0.233, 0.095, 0.131, 0.028)
      place(gem, cloth, 0, 0.448, 0.255, 0.042, 0.073, 0.016)
      place(cyl, skin, 0, 0.662, 0, 0.094, 0.18, 0.102)
      place(cyl, cloth, 0, 0.613, 0, 0.205, 0.079, 0.189)
      place(cyl, gold, 0, 0.645, 0, 0.214, 0.021, 0.197)
      if (id === 4) {
        place(flared, cloth, 0, -0.44, 0, 0.42, 0.78, 0.324)
        place(cyl, gold, 0, -0.8, 0, 0.419, 0.053, 0.327)
      }
      if (id === 3 || id === 5) {
        for (let i = -4; i <= 4; i++)
          place(
            rock,
            id === 5 ? ivory : 0x533833,
            i * 0.084,
            0.6 - 0.004 * i * i,
            0.116 + 0.084 * cos(i * 0.5),
            0.109,
            0.082,
            0.094,
          )
      }
      // Scabbard and gilded hilt
      if (id !== 4) {
        place(box, wood, -0.294, -0.192, -0.086, 0.072, 0.83, 0.081, 0.43)
        place(box, gold, -0.294, 0.173, 0.09, 0.071, 0.047, 0.261, 0.43)
        place(cyl, black, -0.294, 0.282, 0.155, 0.026, 0.19, 0.026, 0.43)
        place(gem, gold, -0.294, 0.387, 0.2, 0.043, 0.071, 0.046)
      }
    })
    const head = bake(torso, 0, 0.693, 0, () => {
      place(sphere, skin, 0, 0.117, 0.013, 0.139, 0.181, 0.151)
      place(flared, skin, 0, 0.051, 0.023, 0.107, 0.112, 0.118, 0, 0, PI)
      place(sphere, hair, 0, 0.19, -0.02, 0.166, 0.176, 0.158)
      place(sphere, hair, 0, 0.234, 0.054, 0.16, 0.102, 0.115, 0, 0, 0.179)
      place(gem, skin, 0, 0.081, 0.16, 0.022, 0.05, 0.035)
      place(box, 0x78392d, 0, 0.027, 0.144, 0.049, 0.01, 0.008)
      for (const s of [-1, 1]) {
        place(sphere, skin, 0.136 * s, 0.098, 0, 0.027, 0.048, 0.028)
        place(sphere, black, 0.057 * s, 0.112, 0.148, 0.015, 0.011, 0.009)
        place(box, hair, 0.057 * s, 0.136, 0.145, 0.047, 0.012, 0.012, 0, 0, 0.128 * s)
        place(sphere, hair, 0.136 * s, 0.179, 0.041, 0.031, 0.086, 0.05)
        if (id === 1 || id === 4) place(sphere, hair, 0.133 * s, 0.086, -0.07, 0.055, 0.242, 0.097, 0, 0, 0.06 * s)
      }
      if (id === 3 || id === 5 || id === 0) {
        place(cone, hair, 0, id === 0 ? 0.019 : -0.037, 0.065, 0.131, id === 0 ? 0.094 : 0.209, 0.127, PI)
        place(sphere, hair, 0, 0.049, 0.145, 0.075, 0.026, 0.037)
      }
      if (id === 4 || id === 5 || id === 2) {
        place(cyl, gold, 0, 0.262, 0, 0.183, 0.075, 0.183)
        for (let i = 0; i < 9; i++) {
          const a = (i * TAU) / 9
          place(gem, gold, 0.159 * cos(a), 0.326, 0.158 * sin(a), 0.062, i % 3 ? 0.088 : 0.139, 0.069)
        }
        place(gem, cloth, 0, 0.293, 0.18, 0.044, 0.061, 0.026)
      } else if (id === 1) {
        place(sphere, cloth, 0, 0.163, -0.085, 0.205, 0.235, 0.195)
        place(sphere, cloth, 0, 0.286, 0.024, 0.194, 0.109, 0.158)
      } else {
        for (let i = 0; i < 9; i++) {
          const a = (i * TAU) / 9
          place(rock, hair, 0.097 * cos(a), 0.255, 0.102 * sin(a), 0.082, 0.088, 0.077)
        }
      }
    })
    const legs = [],
      arms = [],
      knees = []
    for (const s of [-1, 1]) {
      const leg = bake(pelvis, 0.137 * s, 0.907, 0, () => {
        place(flared, black, 0, -0.218, 0, 0.109, 0.44, 0.118, 0, 0, PI)
        place(cyl, wood, 0, -0.207, 0, 0.118, 0.048, 0.121)
      })
      const knee = bake(leg, 0, -0.43, 0, () => {
        place(flared, wood, 0, -0.182, 0, 0.107, 0.402, 0.11, 0, 0, PI)
        place(sphere, armor, 0, 0, 0.071, 0.102, 0.121, 0.08)
        place(cyl, gold, 0, -0.095, 0, 0.115, 0.034, 0.121)
        place(cyl, iron, 0, -0.331, 0, 0.096, 0.048, 0.102)
        place(sphere, wood, 0, -0.391, 0.053, 0.097, 0.084, 0.171)
        place(box, black, 0, -0.441, 0.055, 0.18, 0.047, 0.288)
      })
      legs.push(leg)
      knees.push(knee)
      arms.push(
        bake(torso, s * 0.326 * wide, 0.518, 0, () => {
          place(flared, cloth, 0, -0.155, 0, 0.104, 0.328, 0.107, 0, 0, PI)
          place(sphere, armor, 0, 0.017, 0, 0.17, 0.134, 0.171)
          place(cyl, gold, 0, -0.021, 0, 0.172, 0.043, 0.173)
          place(flared, armor, 0, -0.072, 0, 0.162, 0.079, 0.143)
          place(gem, gold, 0, 0.02, 0.166, 0.048, 0.062, 0.022)
          place(flared, iron, 0, -0.416, 0.041, 0.099, 0.274, 0.103, -0.28)
          place(cyl, gold, 0, -0.46, 0.056, 0.099, 0.045, 0.107, -0.28)
          place(sphere, wood, 0, -0.574, 0.105, 0.076, 0.114, 0.079)
        }),
      )
    }
    const cape = bake(torso, 0, 0.571, -0.175, () => {
      // Pleats, brass hem and a stitched eight-point royal sun.
      for (let i = -10; i <= 10; i++) {
        const a = i * 0.015,
          l = 1.29 - 0.0022 * i * i
        place(
          box,
          abs(i) === 10 ? gold : tint(cloth, 0.89 + 0.22 * cos(i * 1.8)),
          i * 0.032,
          -l / 2,
          0.019 * cos(i * 1.8),
          0.057,
          l,
          0.042,
          0,
          0,
          a,
        )
        place(
          box,
          gold,
          i * 0.032 + l * 0.49 * sin(a),
          -l + 0.05,
          0.019 * cos(i * 1.8),
          0.056,
          0.036,
          0.051,
          0,
          0,
          a,
        )
      }
      for (let i = 0; i < 4; i++)
        place(box, gold, 0, -0.453, -0.049, 0.044, i % 2 ? 0.335 : 0.442, 0.016, 0, 0, (i * PI) / 4)
      place(box, ivory, 0, -0.453, -0.067, 0.152, 0.152, 0.017, 0, 0, PI / 4)
      place(box, gold, 0, -0.453, -0.077, 0.118, 0.118, 0.018, 0, 0, PI / 4)
      place(box, cloth, 0, -0.453, -0.093, 0.068, 0.068, 0.018, 0, 0, PI / 4)
    })
    return {
      root,
      animate(t, cycle = 0, speed = 0) {
        const beat = sin(cycle) * speed
        if (software) root.userData.cast.position.set(root.position.x + 0.73, 0.023, root.position.z + 0.37)
        pelvis.position.y = 0.008 * sin(t * 3 + id) + abs(beat) * 0.042
        head.rotation.y = sin(t * 1.3 + id) * 0.103 * (1 - speed)
        torso.rotation.y = beat * 0.097
        torso.rotation.x = 0.121 * speed
        cape.rotation.x = 0.176 + speed * 0.24 + 0.042 * sin(t * 2) + beat * 0.061
        for (let i = 0; i < 2; i++) {
          const sign = i === 0 ? 1 : -1
          arms[i].rotation.x = -0.18 - sign * beat * 0.53
          arms[i].rotation.z = -sign * (0.122 + 0.023 * sin(3 * t))
          legs[i].rotation.x = sign * beat * 0.59 - 0.109 * speed
          knees[i].rotation.x = 0.051 + max(0, sign * cos(cycle)) * speed * 0.74
        }
      },
    }
  }
  const player = person(avatarIndex, spawn[0], spawn[1])
  const npc = arena.map(([x, z], i) => person(i + 3, x, z))
  commit()
  const sparks = new T.BufferGeometry(),
    motes = new Float32Array(195 * 3)
  for (let i = 0; i < motes.length; i += 3) {
    motes[i] = rand() * 27 - 13.5
    motes[i + 1] = rand() * 5
    motes[i + 2] = rand() * 24 - 12
  }
  sparks.setAttribute('position', new T.BufferAttribute(motes, 3))
  const fireflies = new T.Points(
    sparks,
    new T.PointsMaterial({
      map: radial,
      color: 0xffda7d,
      size: 0.086,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(fireflies)
  const indicator = new T.Mesh(
    new T.RingGeometry(0.88, 1, 32).rotateX(-PI / 2),
    new T.MeshBasicMaterial({ color: 0xffda65, transparent: true, opacity: 0.83 }),
  )
  scene.add(indicator)
  indicator.visible = false
  const pos = player.root.position,
    anchor = pos.clone(),
    point = new T.Vector3(),
    ray = new T.Raycaster()
  const ground = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const labels = npc.map(() => ({ x: 0, y: 0, visible: false, distance: Infinity }))
  let width = 0,
    height = 0,
    phase = 0,
    stride = 0,
    vx = 0,
    vz = 0,
    route = [],
    shoulder = 0
  function input(x, z) {
    vx = x
    vz = z
    if (vx || vz) route = []
  }
  const bounds = (x, z) => [clamp(x, -10.4, 10.4), clamp(z, -9.9, 10.4)]
  function slide(x, z, extra = 0) {
    for (const [cx, cz, r] of obstacles) {
      const d = hypot(x - cx, z - cz)
      if (d <= 0.001) {
        x = cx
        z = cz + r + extra
      } else if (d < r + extra) {
        x = cx + ((x - cx) / d) * (r + extra)
        z = cz + ((z - cz) / d) * (r + extra)
      }
    }
    return bounds(x, z)
  }
  function clear(x, z, tx, tz) {
    const a = tx - x,
      b = tz - z
    for (const [cx, cz, r] of obstacles) {
      const u = clamp(((cx - x) * a + (cz - z) * b) / (a * a + b * b || 1), 0, 1)
      if (hypot(x + a * u - cx, z + b * u - cz) < r - 0.001) return false
    }
    return true
  }
  // Shortest-route search on a half-metre lattice with direct line-of-sight shortcuts.
  function walkTo(x, z) {
    const [tx, tz] = slide(...bounds(x, z), 0.16)
    route = []
    if (clear(pos.x, pos.z, tx, tz)) route.push([tx, tz])
    else {
      const queue = [[pos.x, pos.z, null]],
        seen = new Set()
      for (let i = 0; i < queue.length; i++) {
        const [a, b] = queue[i]
        if (clear(a, b, tx, tz)) {
          route.push([tx, tz])
          for (let node = queue[i]; node[2]; node = node[2]) route.unshift(node.slice(0, 2))
          break
        }
        for (let j = 0; j < 8; j++) {
          const u = a + Math.round(cos((j * PI) / 4)) * 0.5,
            v = b + Math.round(sin((j * PI) / 4)) * 0.5
          const id = Math.round(u * 2) * 100 + Math.round(v * 2)
          if (abs(u) > 10.4 || v < -9.9 || v > 10.4 || seen.has(id) || !clear(a, b, u, v)) continue
          seen.add(id)
          queue.push([u, v, queue[i]])
        }
      }
    }
    indicator.position.set(tx, 0.033, tz)
  }
  function target(x, y) {
    if (!width || !height) return
    for (let i = 0; i < labels.length; i++) {
      const l = labels[i]
      if (!l.visible) continue
      const [cx, cz] = arena[i]
      point.set(cx, 0, cz).project(camera)
      const bottom = ((1 - point.y) * height) / 2
      if (abs(x - l.x) < max(27, (bottom - l.y) * 0.28) && y >= l.y - 42 && y <= bottom + 7) {
        walkTo(cx, cz + 1.52)
        return
      }
    }
    ray.setFromCamera({ x: (x * 2) / width - 1, y: 1 - (y * 2) / height }, camera)
    if (ray.ray.intersectPlane(ground, point)) walkTo(point.x, point.z)
  }
  function step(dt) {
    while (route.length > 1 && clear(pos.x, pos.z, ...route[1])) route.shift()
    let x = vx,
      z = vz
    if (route.length) {
      x = route[0][0] - pos.x
      z = route[0][1] - pos.z
    }
    const d = hypot(x, z),
      oldX = pos.x,
      oldZ = pos.z
    const delta = dt * 3.75
    if (d > 0.0001) {
      const step = route.length ? min(d, delta) : min(1, d) * delta
      const [px, pz] = slide(oldX + (x * step) / d, oldZ + (z * step) / d)
      pos.x = px
      pos.z = pz
      const diff = Math.atan2(x, z) - player.root.rotation.y
      player.root.rotation.y += Math.atan2(sin(diff), cos(diff)) * (1 - Math.exp(-dt * 19))
    }
    if (route.length && d <= delta + 0.005) route.shift()
    const distance = hypot(pos.x - oldX, pos.z - oldZ)
    stride = lerp(stride, min(1, distance / max(delta, 0.001)), 1 - Math.exp(-dt * 14))
    phase += distance * 3.6
    anchor.lerp(pos, 1 - Math.exp(-dt * 9))
  }
  function frame(dt, elapsed) {
    const canvas = renderer.domElement
    const w = canvas.clientWidth || innerWidth,
      h = canvas.clientHeight || innerHeight
    if (w !== width || h !== height) {
      width = w
      height = h
      if (software) {
        const ratio = renderer.getPixelRatio()
        if (ratio >= 1) originalDpr = ratio
        renderer.setPixelRatio(min(originalDpr, Math.sqrt(510000 / (w * h))))
      }
      camera.aspect = w / h
      camera.fov = 53 + clamp(1 - w / h, 0, 0.6) * 27
      camera.updateProjectionMatrix()
    }
    for (let left = min(dt, software ? 0.6 : 0.2); left > 0; left -= 1 / 60) step(min(1 / 60, left))
    indicator.visible = route.length > 0
    indicator.scale.setScalar(0.31 + sin(elapsed * 7) * 0.05)
    player.animate(elapsed, phase, stride)
    const narrow = clamp(1 - width / height, 0, 0.58) * 2
    // Pull to the shoulder when approaching a rival to keep both faces and
    // costume silhouettes apart. Lift at the far gate so the return path stays visible.
    let closest = 6
    for (const [x, z] of arena) closest = min(closest, hypot(x - pos.x, z - pos.z))
    const focus = clamp((3.8 - closest) * 0.48, 0, 1)
    shoulder = lerp(shoulder, focus, 1 - Math.exp(-dt * 5.2))
    const lift = clamp((-anchor.z - 2.75) * 0.53, 0, 3.55)
    camera.position.set(anchor.x + 2.25 * shoulder, 3.34 + narrow * 3.0 + lift, anchor.z + 5.23 + narrow * 5.54)
    camera.lookAt(anchor.x - 0.88 * shoulder, 1.67, anchor.z - 3.64 + lift * 0.79)
    camera.updateMatrixWorld()
    let near = -1,
      best = 2.43
    npc.forEach((actor, i) => {
      actor.animate(elapsed)
      const [x, z] = arena[i],
        distance = hypot(pos.x - x, pos.z - z),
        l = labels[i]
      if (distance < best) {
        best = distance
        near = i
      }
      const yaw = actor.root.rotation.y,
        diff = (distance < 3.5 ? Math.atan2(pos.x - x, pos.z - z) : -x * 0.1) - yaw
      actor.root.rotation.y += Math.atan2(sin(diff), cos(diff)) * (1 - Math.exp(-dt * 5))
      point.set(x, 2.38, z).project(camera)
      l.x = ((1 + point.x) * width) / 2
      l.y = ((1 - point.y) * height) / 2
      l.distance = distance
      l.visible = point.z < 1 && point.z > -1 && abs(point.x) < 0.985 && abs(point.y) < 0.985
    })
    fires.forEach((light, i) => {
      light.material.opacity = 0.77 + 0.11 * sin(i + elapsed * 13) + 0.04 * cos(elapsed * 21 + i)
    })
    fireflies.position.set(0.7 * sin(elapsed * 0.47), 0.29 * cos(elapsed * 0.75) + 0.24, 0)
    if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
    return { labels, near, position: [pos.x, pos.z] }
  }
  function dispose() {
    const materials = new Set([heroMat, metal, masonry, satin, glow, shadowMat]),
      geometries = new Set([box, cyl, cone, flared, pineCone, sphere, rock, gem, plane, sparks])
    scene.traverse((n) => {
      if (n.isInstancedMesh) n.dispose()
      if (n.geometry && !n.isSprite) geometries.add(n.geometry)
      if (n.material) materials.add(n.material)
    })
    for (const m of materials) m.dispose()
    for (const g of geometries) g.dispose()
    if (software) renderer.setPixelRatio(originalDpr)
    key.shadow.dispose()
    sky.dispose()
    radial.dispose()
    dustMap.dispose()
  }
  return { frame, input, target, dispose }
}
