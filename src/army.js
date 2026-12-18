import * as T from 'three'
import { loadModel, vanguardReady, vanguardSuit } from './vanguard.js'

const PI = Math.PI,
  TAU = PI * 2,
  v = (...p) => new T.Vector3(...p)
const ink = 0x11121c,
  leather = 0x432321,
  blade = 0xe3f5ff,
  chain = 0x414650,
  bone = 0xffedd0
const palette = [
  [0x1b5ca2, 0xbe1f3d, 0xebedef, 0x46485b, 0xffbd51],
  [0x722b0c, 0x240e28, 0xffdb94, 0x532432, 0xff7134],
  [0x087098, 0x4f2a79, 0xc8efff, 0x192941, 0x66eaff],
  [0x166757, 0x3b1444, 0xecffe3, 0x133839, 0xfec650],
  [0x47657d, 0x731722, 0xe3ba77, 0x562c1c, 0xffc776],
]
// The rig is authored in metres, facing -Z. Coordinates for surfaces and
// joints are in bind space. One indexed draw batch per complete character.
function tailor(reduced) {
  const positions = [],
    indices = [],
    normals = [],
    colors = [],
    metals = [],
    joints = [],
    weights = [],
    bones = []
  let current = 0
  function joint(key, x, y, z, parent) {
    const id = bones.length
    bones.push({ key, at: v(x, y, z), parent })
    return (current = id)
  }
  const use = (id) => (current = id)
  function patch(geo, color, metal = 0) {
    const c = new T.Color(color),
      offset = positions.length / 3
    if (!geo.attributes.normal) geo.computeVertexNormals()
    const { position: p, normal: n } = geo.attributes
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        k = 0.87 + 0.13 * Math.min(1, y * 1.4) + 0.032 * Math.sin(p.getX(i) * 149 + y * 115)
      positions.push(p.getX(i), y, p.getZ(i))
      normals.push(n.getX(i), n.getY(i), n.getZ(i))
      colors.push(c.r * k, c.g * k, c.b * k)
      metals.push(metal)
      joints.push(current, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    }
    if (geo.index) for (const i of geo.index.array) indices.push(i + offset)
    else for (let i = 0; i < p.count; i++) indices.push(i + offset)
    geo.dispose()
  }
  function grid(pos, idx, c, m) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    patch(geo, c, m)
  }
  // Elliptical sections with independent depth, forward offset and fluting.
  function form(x, z, sections, c, m = 0, n = 12, fold = 0) {
    const pos = [],
      idx = []
    if (reduced) n = Math.max(6, Math.round(n * 0.52))
    sections.forEach(([y, rx, rz = rx, dz = 0, dx = 0], j) => {
      for (let i = 0; i < n; i++) {
        const a = (TAU * i) / n,
          r = 1 + fold * Math.sin(7 * a + j * 0.3)
        pos.push(x + dx + rx * r * Math.sin(a), y, z + dz + rz * r * Math.cos(a))
        const k = n * j + i,
          b = n * j + ((i + 1) % n)
        if (j) idx.push(k - n, b - n, k, b - n, b, k)
      }
    })
    grid(pos, idx, c, m)
  }
  function orb(x, y, z, rx, ry, rz, c, m = 0, tilt = 0, roll = 0, n = 10) {
    if (reduced && Math.max(rx, ry, rz) < 0.037) return
    if (reduced) n = Math.max(5, Math.round(n * 0.54))
    patch(
      new T.SphereGeometry(1, n, Math.max(reduced ? 3 : 5, Math.round(n * 0.65)))
        .scale(rx, ry, rz)
        .rotateX(tilt)
        .rotateZ(roll)
        .translate(x, y, z),
      c,
      m,
    )
  }
  function stick(a, b, r1, r2, c, m = 0, n = 8) {
    const start = v(...a),
      end = v(...b),
      d = end.clone().sub(start)
    const geo = new T.CylinderGeometry(r2, r1, d.length(), reduced ? 5 : n, 1, true)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()))
    patch(geo.translate(...start.lerp(end, 0.5).toArray()), c, m)
  }
  function block(x, y, z, w, h, d, c, m = 0, r = 0, ry = 0) {
    patch(new T.BoxGeometry(w, h, d).rotateZ(r).rotateY(ry).translate(x, y, z), c, m)
  }
  function plate(pts, z, d, c, m = 0) {
    const s = new T.Shape(pts.map((p) => new T.Vector2(...p)))
    patch(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, z), c, m)
  }
  function finish() {
    const geo = new T.BufferGeometry()
    for (const [key, a, n] of [
      ['position', positions, 3],
      ['normal', normals, 3],
      ['color', colors, 3],
      ['alloy', metals, 1],
      ['skinWeight', weights, 4],
    ])
      geo.setAttribute(key, new T.Float32BufferAttribute(a, n))
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
    geo.setIndex(indices)
    return { geo, bones }
  }
  return { use, joint, patch, grid, form, orb, stick, block, plate, finish }
}
function suit(type, black, style, reduced) {
  const b = tailor(reduced),
    { joint, use, form, orb, stick, block, plate, grid } = b
  const [azure, red, pearl, iron, gold] = palette[style]
  const cloth = black ? red : azure,
    steel = black ? iron : pearl,
    edge = black ? 0x9ca7bc : 0xc9e1fa,
    trim = black ? 0xff9560 : gold,
    silk = black ? 0x510e2a : 0x142b61,
    gem = black ? 0xff3453 : 0x5ddcff
  const pawn = type === 'p',
    rook = type === 'r',
    knight = type === 'n',
    bishop = type === 'b',
    king = type === 'k',
    queen = type === 'q',
    royal = king || queen,
    robe = royal || bishop
  const root = joint('root', 0, 0, 0)
  if (knight) mount(b, { cloth, steel, gold, black, edge, trim }, root)
  const pelvis = joint('hips', 0, 0.94, 0, root)
  const body = joint('chest', 0, 1.07, 0, pelvis)
  const width = rook ? 1.23 : queen ? 0.84 : 1
  // Fitted cuirass with a fine waist, flared skirt, gorget and gilt belts.
  form(
    0,
    0,
    [
      [0.87, 0.185, 0.142],
      [1.04, 0.147, 0.114],
      [1.21, 0.157, 0.119],
      [1.42, 0.202, 0.142, -0.008],
      [1.49, 0.206, 0.096],
      [1.535, 0.082, 0.075],
    ],
    silk,
    0,
    16,
  )
  form(
    0,
    0,
    [
      [1.048, 0.16 * width, 0.135],
      [1.07, 0.171 * width, 0.139],
      [1.13, 0.166 * width, 0.134],
      [1.312, 0.206 * width, 0.169, -0.013],
      [1.39, 0.233 * width, 0.166, -0.017],
      [1.47, 0.222 * width, 0.141],
      [1.53, 0.115, 0.102],
    ],
    bishop ? cloth : steel,
    bishop ? 0.05 : 0.64,
    16,
  )
  for (const [y, x, z, col] of [
    [1.047, 0.181, 0.143, leather],
    [1.084, 0.179, 0.143, gold],
    [1.164, 0.182, 0.15, gold],
    [1.493, 0.145, 0.131, gold],
    [1.542, 0.129, 0.115, steel],
  ]) {
    form(
      0,
      0,
      [
        [y - 0.024, x * width, z],
        [y, x * width, z],
        [y + 0.009, (x - 0.012) * width, z - 0.01],
      ],
      col,
      0.65,
    )
  }
  block(0, 1.05, -0.152, 0.091, 0.067, 0.018, gold, 0.8)
  block(0, 1.05, -0.165, 0.038, 0.038, 0.012, cloth, 0.24, PI / 4)
  for (let s of [-1, 1]) {
    stick([s * 0.184 * width, 1.466, -0.097], [0, 1.311, -0.195], 0.016, 0.007, gold, 0.68)
    stick([0, 1.311, -0.195], [s * 0.073, 1.17, -0.134], 0.008, 0.006, gold, 0.68)
    orb(0.148 * width * s, 1.466, -0.112, 0.035, 0.036, 0.023, gold, 0.75)
  }
  orb(0, 1.322, -0.195, 0.026, 0.038, 0.016, gem, 0.37)
  if (!robe) {
    // Plated tassets over a divided tabard.
    for (let j = 0; j < 3; j++) {
      const y = 0.858 + j * 0.062,
        r = 0.238 - 0.017 * j
      form(
        0,
        0,
        [
          [y, r, 0.189 - j * 0.014],
          [y + 0.061, r - 0.016, 0.175 - j * 0.014],
        ],
        j === 1 ? steel : edge,
        0.62,
      )
      form(
        0,
        0,
        [
          [y - 0.01, r, 0.192 - j * 0.014],
          [y + 0.004, r, 0.191 - j * 0.014],
        ],
        gold,
        0.68,
      )
    }
    plate(
      [
        [-0.079, 1.01],
        [0.079, 1.01],
        [0.109, 0.68],
        [0, 0.6],
        [-0.109, 0.68],
      ],
      -0.2,
      0.014,
      cloth,
    )
    block(0, 0.74, -0.205, 0.07, 0.07, 0.01, gold, 0.6, PI / 4)
  } else {
    form(
      0,
      0,
      [
        [0.036, queen ? 0.43 : 0.35, 0.34, 0.032],
        [0.2, 0.326, 0.277],
        [0.57, 0.257, 0.228],
        [0.82, 0.223, 0.18],
        [0.95, 0.206, 0.168],
        [1.08, 0.153, 0.13],
      ],
      bishop ? steel : cloth,
      0.04,
      32,
      0.09,
    )
    form(
      0,
      0,
      [
        [0.04, queen ? 0.438 : 0.36, 0.348, 0.032],
        [0.084, queen ? 0.416 : 0.35, 0.338, 0.026],
      ],
      gold,
      0.55,
      32,
      0.09,
    )
    for (let s of [-1, 1]) {
      stick([s * 0.08, 1, -0.16], [s * 0.126, 0.48, -0.218], 0.019, 0.02, gold, 0.55)
      stick([s * 0.126, 0.48, -0.218], [s * 0.189, 0.078, -0.283], 0.02, 0.019, gold, 0.6)
    }
    if (bishop) {
      for (const s of [-1, 1]) {
        stick([s * 0.127, 1.488, -0.133], [s * 0.083, 1.11, -0.15], 0.037, 0.031, cloth)
        stick([s * 0.083, 1.11, -0.15], [s * 0.14, 0.24, -0.24], 0.032, 0.045, cloth)
      }
    }
  }
  // Cloaks are built from pleated strips with a contrasting lining and hem.
  if (!knight) {
    const length = robe ? 1.46 : rook ? 0.95 : 0.806
    joint('cape', 0, 1.49, 0.096, body)
    const drape = (u, f, off = 0) => {
      const amp = Math.cos(u * PI * 3 + f * 0.745)
      return [
        u * (0.192 * width + f * (robe ? 0.259 : 0.125)),
        1.5 - length * f + 0.034 * Math.cos(u * 5) * f ** 5,
        0.111 + f * (robe ? 0.363 : 0.27) + amp * (0.021 + 0.024 * f) - 0.071 * u * u + off,
      ]
    }
    const drapePanel = (a, b, top, btm, c, m = 0, off = 0) => {
      const pos = [],
        idx = [],
        n = reduced ? 13 : 27
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < n; i++) {
          pos.push(...drape(a + ((b - a) * i) / (n - 1), top + ((btm - top) * j) / 4, off))
          const k = j * n + i
          if (i && j) idx.push(k - n - 1, k - 1, k, k - n - 1, k, k - n)
        }
      grid(pos, idx, c, m)
    }
    drapePanel(-1, 1, 0, 1, cloth)
    drapePanel(-1, 1, 0.936, 0.968, gold, 0.54, 0.006)
    for (const s of [-1, 1])
      for (let j = 0; j < 8; j++)
        stick(drape(s, j / 8, 0.004), drape(s, (j + 1) / 8, 0.004), 0.01, 0.011, gold, 0.45, 6)
    // The sun and northern star of the two houses.
    const emblem = (u, f, r) => {
      const [x, y, z] = drape(u, f, 0.008)
      return [x, y, z + r]
    }
    const y = emblem(0, 0.36, 0)[1]
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4,
        dx = Math.cos(a) * 0.112,
        dy = Math.sin(a) * (j % 2 ? 0.086 : 0.145)
      stick(
        [0, y, 0.111 + 0.36 * (robe ? 0.363 : 0.27) + 0.042],
        [dx, y + dy, 0.111 + (0.36 - dy / length) * (robe ? 0.363 : 0.27) + 0.04],
        0.027,
        0.001,
        gold,
        0.49,
        5,
      )
    }
    if (royal) {
      use(body)
      for (let j = -5; j <= 5; j++) {
        const a = j * 0.27
        orb(
          0.251 * Math.sin(a),
          1.467 + 0.047 * Math.cos(a),
          0.143 * Math.cos(a),
          0.081,
          0.061,
          0.079,
          bone,
          0.03,
          0,
          0,
          8,
        )
      }
    }
  }
  // Knees and sabatons, relaxed staggered stance.
  for (let s of [-1, 1]) {
    const x = 0.121 * s,
      z = s * 0.081
    const leg = joint('leg' + s, x, 0.934, 0, pelvis)
    stick([x, 0.967, 0], [x, 0.473, z], 0.105, 0.076, chain, 0.32, 10)
    stick([x, 0.81, z * 0.3], [x, 0.54, z], 0.105, 0.087, steel, 0.58, 10)
    joint('shin' + s, x, 0.49, z, leg)
    form(
      x,
      z,
      [
        [0.092, 0.069, 0.071],
        [0.243, 0.062, 0.067],
        [0.357, 0.082, 0.089],
        [0.451, 0.077, 0.077],
      ],
      steel,
      0.63,
      10,
    )
    orb(x, 0.485, z - 0.024, 0.089, 0.101, 0.093, steel, 0.62)
    orb(x, 0.492, z - 0.086, 0.064, 0.055, 0.038, gold, 0.72, 0, 0, 8)
    for (let y of [0.13, 0.41]) stick([x, y, z], [x, y + 0.024, z], 0.084, 0.083, gold, 0.57)
    form(
      x,
      z,
      [
        [0.004, 0.082, 0.151, -0.066],
        [0.04, 0.082, 0.15, -0.066],
        [0.086, 0.079, 0.144, -0.059],
        [0.137, 0.063, 0.068],
      ],
      leather,
      0.12,
    )
    orb(x, 0.067, z - 0.14, 0.083, 0.054, 0.103, steel, 0.59)
  }
  function shield(x, y, z) {
    const outline = [
      [0, 0.348],
      [0.25, 0.244],
      [0.238, -0.05],
      [0.163, -0.211],
      [0, -0.385],
      [-0.163, -0.211],
      [-0.238, -0.05],
      [-0.25, 0.244],
    ]
    for (const [r, depth, col, m] of [
      [1, 0, gold, 0.76],
      [0.918, -0.018, ink, 0.44],
      [0.87, -0.027, cloth, 0.25],
    ]) {
      plate(
        outline.map(([u, w]) => [x + r * u, y + r * w]),
        z + depth,
        0.032,
        col,
        m,
      )
    }
    for (const [u, w] of outline)
      orb(x + u * 0.947, y + w * 0.947, z - 0.013, 0.017, 0.017, 0.012, blade, 0.84, 0, 0, 6)
    for (let j = 0; j < 8; j++) {
      const a = (TAU * j) / 8
      stick(
        [x, y, z - 0.038],
        [x + Math.sin(a) * (j % 2 ? 0.139 : 0.183), y + Math.cos(a) * (j % 2 ? 0.143 : 0.241), z - 0.039],
        0.044,
        0.002,
        trim,
        0.73,
        5,
      )
    }
    orb(x, y, z - 0.044, 0.07, 0.07, 0.036, gold, 0.75)
    orb(x, y, z - 0.065, 0.048, 0.048, 0.03, gem, 0.5)
  }
  // The right arm carries the striking implement. Forearm is already bent
  // in bind pose. Weapon pivots sit in the centre of the gauntlet.
  for (let s of [-1, 1]) {
    const x = s * 0.248 * width,
      hx = s * (0.318 * width),
      y = knight ? 1.19 : 1.043
    const shoulder = joint('arm' + s, x, 1.412, 0, body)
    stick([x, 1.41, 0], [hx, 1.12, 0], 0.093, 0.072, robe ? cloth : chain, 0.18)
    const wide = rook ? 0.151 : queen ? 0.092 : 0.12
    for (let j = 0; j < (rook ? 4 : 3); j++) {
      const ty = 1.297 + j * 0.066,
        r = wide * (0.84 + 0.08 * j)
      form(
        x + s * (0.034 - j * 0.012),
        0,
        [
          [ty, r, r * 1.2],
          [ty + 0.038, r, r * 1.18],
          [ty + 0.086, r * 0.78, r],
          [ty + 0.112, 0.002, 0.002],
        ],
        j === 2 && robe ? gold : steel,
        0.68,
      )
      form(
        x + s * (0.034 - j * 0.012),
        0,
        [
          [ty - 0.008, r, r * 1.215],
          [ty + 0.014, r * 1.006, r * 1.21],
        ],
        gold,
        0.66,
      )
    }
    orb(hx, 1.12, 0, 0.082, 0.083, 0.093, chain, 0.47)
    const elbow = joint('elbow' + s, hx, 1.12, 0, shoulder)
    stick([hx, 1.12, 0], [hx, y, -0.274], 0.085, 0.053, steel, 0.72, 10)
    stick([hx, y + 0.008, -0.21], [hx, y + 0.004, -0.24], 0.073, 0.076, gold, 0.73, 10)
    orb(hx, y, -0.28, 0.068, 0.075, 0.077, leather, 0.24)
    for (let j = 0; j < 4; j++) orb(hx, y - 0.047 + 0.031 * j, -0.318, 0.06, 0.019, 0.04, edge, 0.62, 0, 0, 6)
    joint('hand' + s, hx, y, -0.281, elbow)
    if (s === 1) {
      if (pawn || rook) shield(hx, y + 0.014, -0.408)
      else if (king) orb(hx, y + 0.113, -0.28, 0.086, 0.088, 0.086, gold, 0.8)
      continue
    }
    const X = hx,
      Z = -0.281
    if (rook) {
      stick([X, 0.653, Z], [X, 1.83, Z], 0.035, 0.033, leather, 0.2)
      for (let sign of [-1, 1]) {
        block(X, 1.787, Z + 0.097 * sign, 0.151, 0.171, 0.18, steel, 0.7)
        block(X, 1.787, Z + 0.2 * sign, 0.182, 0.219, 0.066, gold, 0.71)
        block(X, 1.787, Z + 0.245 * sign, 0.178, 0.192, 0.034, edge, 0.63)
      }
      stick([X, 1.884, Z], [X, 2.022, Z], 0.066, 0, gold, 0.72)
    } else if (bishop || queen || knight) {
      const high = knight ? 2.28 : 1.953
      stick([X, knight ? 0.6 : 0.02, Z], [X, high, Z], 0.022, 0.019, knight ? leather : gold, 0.55)
      for (let ty of [high - 0.205, high - 0.143, high - 0.05, 0.61, 1.3])
        stick([X, ty, Z], [X, ty + 0.04, Z], 0.029, 0.032, trim, 0.63)
      if (knight) {
        plate(
          [
            [X, high + 0.293],
            [X + 0.065, high],
            [X, high - 0.045],
            [X - 0.065, high],
          ],
          Z,
          0.014,
          blade,
          0.7,
        )
        plate(
          [
            [X, high - 0.02],
            [X + 0.298, high - 0.114],
            [X + 0.002, high - 0.199],
          ],
          Z,
          0.01,
          cloth,
        )
      } else {
        b.patch(new T.TorusGeometry(0.12, 0.022, 6, 18).translate(X, high + 0.079, Z), gold, 0.77)
        block(X, high + 0.079, Z, 0.087, 0.087, 0.065, gem, 0.28, PI / 4)
        stick([X, high + 0.191, Z], [X, high + 0.293, Z], 0.036, 0, trim, 0.7)
        if (bishop) block(X, high + 0.079, Z, 0.215, 0.019, 0.017, trim, 0.57)
      }
    } else {
      stick([X, 0.852, Z], [X, 1.194, Z], 0.028, 0.028, leather, 0.04)
      orb(X, 0.859, Z, 0.042, 0.043, 0.042, gold, 0.8)
      block(X, 1.148, Z, 0.26, 0.036, 0.043, gold, 0.72)
      for (const a of [-1, 1]) orb(X + 0.123 * a, 1.148, Z, 0.029, 0.033, 0.028, trim, 0.74, 0, 0, 7)
      const high = king ? 2.19 : 1.958
      for (const s of [1, -1]) {
        const side = [
          [X - 0.042, 1.17, Z],
          [X + 0.042, 1.17, Z],
          [X + 0.029, high - 0.145, Z],
          [X, high, Z],
          [X - 0.029, high - 0.145, Z],
        ]
        grid(
          [...side.flat(), X, 1.181, Z + s * 0.019, X, high - 0.141, Z + s * 0.011],
          [0, 1, 5, 5, 1, 2, 5, 2, 6, 6, 2, 3, 6, 3, 4, 6, 4, 5, 5, 4, 0],
          blade,
          0.64,
        )
      }
      block(X, 1.158, Z - 0.024, 0.067, 0.067, 0.028, gem, 0.46, PI / 4)
    }
  }
  joint('head', 0, 1.553, 0, body)
  if (robe) {
    const skin = black ? 0xb97451 : 0xe1a276,
      hair = queen ? (black ? 0x2f1721 : 0xc8772c) : king ? 0xc6c3b8 : 0x553625
    form(
      0,
      0,
      [
        [1.495, 0.075, 0.07],
        [1.624, 0.069, 0.08],
      ],
      skin,
    )
    form(
      0,
      0,
      [
        [1.574, 0.044, 0.058, -0.054],
        [1.616, 0.087, 0.084, -0.034],
        [1.682, 0.102, 0.107, -0.017],
        [1.789, 0.102, 0.105],
        [1.835, 0.077, 0.086],
        [1.868, 0.021, 0.037],
      ],
      skin,
      0,
      16,
    )
    orb(0, 1.678, -0.125, 0.019, 0.036, 0.022, skin, 0.02, -0.31)
    orb(0, 1.626, -0.118, 0.038, 0.007, 0.006, 0x6a3026)
    for (let s of [-1, 1]) {
      orb(s * 0.042, 1.706, -0.116, 0.024, 0.007, 0.007, 0x4d2d20)
      orb(s * 0.041, 1.705, -0.121, 0.007, 0.007, 0.006, ink)
      orb(s * 0.044, 1.727, -0.113, 0.037, 0.009, 0.007, hair, 0, 0, s * 0.14)
      orb(0.103 * s, 1.681, 0, 0.019, 0.035, 0.025, skin)
    }
    orb(0, 1.774, 0.015, 0.121, 0.122, 0.122, hair)
    for (let j = -5; j <= 5; j++) {
      const a = j * 0.408
      orb(
        0.096 * Math.sin(a),
        queen ? 1.594 : 1.721,
        0.087 * Math.cos(a) + 0.021,
        0.044,
        queen ? 0.278 : 0.107,
        0.057,
        hair,
        0.02,
        queen ? 0.29 : 0,
        0.06 * j,
      )
    }
    if (!queen) {
      form(
        0,
        0,
        [
          [1.451, 0.006, 0.016, -0.137],
          [1.499, 0.056, 0.072, -0.091],
          [1.611, 0.101, 0.108, -0.035],
          [1.644, 0.095, 0.096, -0.028],
        ],
        hair,
        0.02,
        18,
        0.05,
      )
      for (let s of [-1, 1]) orb(s * 0.034, 1.639, -0.131, 0.048, 0.014, 0.016, hair, 0, 0, -s * 0.36)
    }
    if (bishop) {
      form(
        0,
        0,
        [
          [1.768, 0.139, 0.134],
          [1.917, 0.16, 0.126],
          [2.071, 0.093, 0.068],
          [2.201, 0.008, 0.009],
        ],
        steel,
        0.2,
      )
      for (let s of [-1, 1]) stick([0, 1.791, 0.133 * s], [0, 2.2, 0], 0.021, 0.01, gold, 0.76)
    } else {
      for (let j = 0; j < 10; j++) {
        const a = (TAU * j) / 10,
          height = (j % 2 ? 0.115 : 0.205) * (king ? 1 : 0.83)
        const p = [0.122 * Math.sin(a), 1.813, 0.122 * Math.cos(a)],
          q = [0.149 * Math.sin(a), 1.81 + height, 0.149 * Math.cos(a)]
        stick(p, q, 0.048, 0.006, gold, 0.77, 5)
        orb(...q, 0.018, 0.018, 0.018, trim, 0.69, 0, 0, 6)
      }
      if (king) {
        orb(0, 1.846, 0, 0.115, 0.122, 0.115, cloth)
        block(0, 2.016, 0, 0.035, 0.206, 0.035, gold, 0.73)
        block(0, 2.03, 0, 0.132, 0.035, 0.036, gold, 0.73)
      }
    }
    form(
      0,
      0,
      [
        [1.767, 0.139, 0.139],
        [1.821, 0.141, 0.14],
      ],
      gold,
      0.71,
      16,
    )
    block(0, 1.803, -0.139, 0.052, 0.052, 0.025, gem, 0.45, PI / 4)
  } else {
    // Armet, pointed visor, recessed sight slit and brass ventilation studs.
    form(
      0,
      0,
      [
        [1.514, 0.11, 0.104],
        [1.613, 0.143, 0.137],
        [1.743, 0.137, 0.148],
        [1.81, 0.11, 0.12],
        [1.85, 0.068, 0.084],
        [1.873, 0.001, 0.001],
      ],
      steel,
      0.7,
      16,
    )
    form(
      0,
      0,
      [
        [1.552, 0.077, 0.116, -0.036],
        [1.619, 0.131, 0.149, -0.029],
        [1.678, 0.139, 0.183, -0.028],
        [1.697, 0.137, 0.169, -0.023],
      ],
      edge,
      0.71,
      12,
    )
    form(
      0,
      0,
      [
        [1.693, 0.14, 0.18, -0.021],
        [1.736, 0.141, 0.167, -0.019],
      ],
      ink,
      0.32,
      16,
    )
    form(
      0,
      0,
      [
        [1.731, 0.153, 0.177, -0.016],
        [1.751, 0.147, 0.165, -0.014],
        [1.767, 0.135, 0.152],
      ],
      gold,
      0.72,
      16,
    )
    stick([0, 1.574, -0.153], [0, 1.687, -0.213], 0.009, 0.012, trim, 0.69)
    stick([0, 1.693, -0.205], [0, 1.748, -0.19], 0.011, 0.014, gold, 0.68)
    for (let s of [-1, 1]) {
      orb(s * 0.139, 1.69, 0, 0.021, 0.05, 0.05, gold, 0.69, 0, 0, 8)
      for (let j = 0; j < 3; j++)
        orb(s * (0.028 + j * 0.02), 1.658, -0.201 + j * 0.009, 0.006, 0.017, 0.006, ink, 0.12, 0.27, 0, 6)
    }
    if (!rook) {
      const h = knight ? 0.255 : 0.174
      form(
        0,
        0,
        [
          [1.813, 0.052, 0.091],
          [1.874, 0.063, 0.133, 0.053],
          [1.847 + h * 0.64, 0.054, 0.155, 0.084],
          [1.85 + h, 0.012, 0.093, 0.109],
        ],
        cloth,
        0.06,
        12,
      )
      orb(0, 1.861, 0.21, 0.048, h * 0.846, 0.072, cloth, 0.02, -0.532)
    } else {
      for (let j = 0; j < 8; j++) {
        const a = (TAU * j) / 8
        block(0.121 * Math.sin(a), 1.829, 0.121 * Math.cos(a), 0.066, 0.098, 0.034, steel, 0.66, 0, a)
      }
      form(
        0,
        0,
        [
          [1.76, 0.143, 0.141],
          [1.803, 0.144, 0.143],
        ],
        gold,
        0.74,
      )
    }
  }
  return b.finish()
}
// Courser and harness. The front knees fold backward in the jump and
// the hind legs extend through takeoff, independently of the rider.
function mount(b, p, root) {
  const { joint, use, stick, orb, form, block } = b,
    { steel, gold, cloth, black, edge } = p
  const hide = black ? 0x422525 : 0xd8b886,
    mane = black ? 0x211724 : 0x603724
  orb(0, 1.119, 0.062, 0.287, 0.361, 0.763, hide, 0, -0.04, 0, 16)
  orb(0, 1.089, 0.505, 0.307, 0.389, 0.347, hide, 0, 0, 0, 14)
  orb(0, 1.137, -0.404, 0.278, 0.398, 0.314, hide)
  orb(0, 1.16, 0.174, 0.324, 0.367, 0.524, cloth, 0.04)
  orb(0, 1.451, 0.073, 0.285, 0.105, 0.397, leather, 0.07)
  for (const s of [-1, 1]) {
    block(0.306 * s, 1.093, 0.168, 0.042, 0.441, 0.72, cloth)
    block(0.306 * s, 0.884, 0.168, 0.048, 0.03, 0.725, gold, 0.66)
    block(0.332 * s, 1.054, 0.39, 0.031, 0.134, 0.134, gold, 0.68, Math.PI / 4, Math.PI / 2)
    stick([0.269 * s, 1.263, -0.49], [0.14 * s, 1.012, -0.703], 0.04, 0.043, leather)
    stick([0.11 * s, 1.002, -0.7], [0.269 * s, 1.309, -0.435], 0.025, 0.023, gold, 0.69)
  }
  joint('tail', 0, 1.293, 0.692, root)
  form(
    0,
    0,
    [
      [0.303, 0.008, 0.023, 1.073],
      [0.68, 0.079, 0.096, 1.028],
      [0.983, 0.096, 0.082, 0.933],
      [1.241, 0.076, 0.082, 0.799],
      [1.33, 0.01, 0.023, 0.702],
    ],
    mane,
    0,
    10,
    0.11,
  )
  for (const s of [-1, 1])
    for (const d of [-1, 1]) {
      const x = s * 0.166,
        z = d < 0 ? -0.424 : 0.49,
        kz = z + (d > 0 ? 0.176 : -0.047)
      const id = s + ':' + d
      const leg = joint('horse' + id, x, 1.118, z, root)
      orb(x, 1.02, z, 0.137, 0.377, 0.191, hide, 0, d < 0 ? 0.237 : -0.269)
      stick([x, 0.973, z - 0.043], [x, 0.535, kz], 0.117, 0.062, hide)
      joint('hoof' + id, x, 0.53, kz, leg)
      orb(x, 0.531, kz, 0.077, 0.083, 0.083, hide)
      stick([x, 0.538, kz], [x, 0.133, z], 0.056, 0.045, hide)
      stick([x, 0.298, (kz + z) / 2], [x, 0.153, z], 0.06, 0.064, steel, 0.6)
      stick([x, 0.16, z], [x, 0.193, z], 0.069, 0.068, gold, 0.64)
      orb(x, 0.127, z, 0.068, 0.076, 0.064, mane)
      form(
        x,
        z,
        [
          [0.005, 0.077, 0.098, -0.036],
          [0.079, 0.073, 0.085, -0.021],
          [0.141, 0.052, 0.058],
        ],
        ink,
        0.24,
      )
    }
  joint('neck', 0, 1.283, -0.423, root)
  form(
    0,
    0,
    [
      [1.214, 0.2, 0.241, -0.447],
      [1.456, 0.211, 0.263, -0.502],
      [1.737, 0.148, 0.228, -0.612],
      [1.941, 0.127, 0.169, -0.728],
      [2.012, 0.072, 0.113, -0.783],
    ],
    hide,
    0.03,
    14,
  )
  for (let j = 0; j < 8; j++) orb(0, 1.51 + j * 0.071, -0.252 - j * 0.05, 0.07, 0.159, 0.079, mane, 0, -0.477)
  orb(0, 1.865, -0.814, 0.162, 0.216, 0.229, hide, 0, 0.28, 0, 12)
  stick([0, 1.944, -0.882], [0, 1.609, -1.139], 0.14, 0.091, hide, 0, 11)
  orb(0, 1.614, -1.137, 0.111, 0.1, 0.106, mane)
  stick([0, 1.697, -1.068], [0, 1.659, -1.096], 0.122, 0.125, leather)
  stick([0, 2.018, -0.89], [0, 1.751, -1.12], 0.111, 0.067, steel, 0.64)
  for (let s of [-1, 1]) {
    orb(s * 0.141, 1.897, -0.948, 0.029, 0.033, 0.024, ink, 0.15)
    orb(s * 0.15, 1.903, -0.965, 0.008, 0.008, 0.008, blade)
    stick([s * 0.077, 1.961, -0.788], [s * 0.11, 2.209, -0.733], 0.057, 0.004, hide)
    stick([s * 0.126, 2.017, -0.797], [s * 0.107, 1.666, -1.105], 0.019, 0.017, leather)
    orb(s * 0.114, 1.674, -1.113, 0.033, 0.035, 0.029, gold, 0.7)
    stick([s * 0.119, 1.665, -1.102], [s * 0.251, 1.518, -0.62], 0.011, 0.011, leather)
    stick([s * 0.251, 1.518, -0.62], [s * 0.317, 1.769, -0.28], 0.011, 0.01, leather)
  }
}
function armorMaterial(lite) {
  if (lite)
    return new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      specular: 0x66666f,
      shininess: 36,
    })
  const mat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, envMapIntensity: 1.47 })
  // Per-vertex alloy distinguishes matte fabric and skin from burnished metal.
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float alloy; varying float metal;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nmetal=alloy;')
    shader.fragmentShader =
      'varying float metal;\n' +
      shader.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor=metal; roughnessFactor=0.83-metal*0.71;',
      )
  }
  return mat
}
const scales = { p: 0.493, r: 0.626, n: 0.458, b: 0.551, q: 0.58, k: 0.61 }
export function loadVanguard() {
  // Keep pivot positions and hierarchy identical to the authored pawn animation rig.
  return loadModel(() => suit('p', false, 0, true).bones)
}
export function armyKit(style, lite, low) {
  const cache = {},
    material = armorMaterial(lite)
  function make(type, color) {
    const black = color === 'b',
      imported = type === 'p' && vanguardReady(),
      id = (imported ? 'vanguard' : type) + color
    const forge = (reduced) =>
      imported ? vanguardSuit(palette[style], black, reduced) : suit(type, black, style, reduced)
    const { geo, bones } = (cache[id] ??= forge(imported || low))
    const rig = {},
      chain = []
    for (const { key, at, parent } of bones) {
      const j = (rig[key] = new T.Bone())
      chain.push(j)
      j.position.copy(at)
      if (parent != null) {
        chain[parent].add(j)
        j.position.sub(bones[parent].at)
      }
    }
    const mesh = new T.SkinnedMesh(geo, material)
    mesh.add(rig.root)
    mesh.bind(new T.Skeleton(chain))
    mesh.scale.setScalar(scales[type])
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    mesh.name = type
    mesh.rotation.y = black ? PI : 0
    mesh.userData.vanguard = imported
    mesh.userData.closeup = (near) => {
      if (!low && !imported) return
      mesh.geometry = near ? (cache[id + '-close'] ??= forge(false)).geo : geo
      mesh.boundingSphere = mesh.boundingBox = null
    }
    mesh.userData.pose = (phase = {}) => pose(rig, type, phase)
    mesh.userData.pose()
    return mesh
  }
  return {
    make,
    dispose() {
      material.dispose()
      Object.values(cache).forEach((s) => s.geo.dispose())
    },
  }
}
function pose(
  j,
  type,
  { step = 0, stride = 0, air = 0, lean = 0, wind = 0, strike = 0, fall = 0, idle = 0, guard = 0 },
) {
  const rider = type === 'n',
    pawn = type === 'p',
    rook = type === 'r',
    mage = type === 'b' || type === 'q',
    long = mage || type === 'k'
  const walk = Math.sin(step) * stride,
    bend = Math.cos(step) * stride
  j.hips.position.y = 0.94 + (rider ? 0.572 : 0) + 0.037 * Math.abs(walk) + idle * 0.006 - fall * 0.416
  j.hips.rotation.set(
    -0.036 - 0.094 * stride - 0.249 * strike + 0.22 * wind - 0.54 * fall,
    (rider ? 0 : 0.095 * walk) + 0.5 * wind - 0.64 * strike,
    -0.12 * fall,
  )
  j.chest.rotation.set(
    -0.017 + idle * 0.013 - 0.12 * strike + 0.21 * guard,
    -0.15 * walk + 0.24 * wind - 0.34 * strike,
    0,
  )
  j.head.rotation.set(
    -0.036 + 0.083 * stride - 0.27 * wind + 0.18 * strike - 0.4 * fall,
    -0.053 - 0.59 * wind + 0.71 * strike + idle * 0.043,
    -0.05 * fall,
  )
  if (j.cape) j.cape.rotation.set(-0.28 * stride - 0.085 * wind - 0.041 * idle, 0.128 * walk, 0.044 * wind)
  for (const s of [-1, 1]) {
    const left = s === 1,
      power = left ? 0 : 1
    j['leg' + s].rotation.set(
      rider ? 0.78 : walk * s * (long ? 0.21 : 0.52) + 0.98 * fall,
      0,
      s * (rider ? 0.91 : 0.059),
    )
    j['shin' + s].rotation.set(
      rider ? -1.24 : -(0.03 + Math.max(0, bend * s) * (long ? 0.24 : 0.72) + 1.73 * fall),
      0,
      rider ? -s * 0.611 : 0,
    )
    const arm = j['arm' + s],
      hand = j['hand' + s],
      elbow = j['elbow' + s]
    arm.rotation.set(
      (left && pawn ? 0.043 : -0.079) -
        s * walk * 0.24 +
        power * (1.44 * wind + 0.813 * strike) +
        guard * (left ? 0.616 : 0.193) -
        0.26 * fall,
      (left ? 0.15 : -0.07) + power * (0.49 * wind - 0.113 * strike),
      (0.045 + 0.02 * idle + fall * 0.62) * s - power * (0.5 * wind + 0.23 * strike),
    )
    elbow.rotation.x = 0.05 + power * (0.47 * wind - 0.288 * strike) + guard * 0.252
    hand.rotation.set(
      left
        ? -0.107 - 0.68 * guard
        : (mage ? -0.046 : rider ? -0.39 : rook ? -0.23 : -0.413) -
            0.281 * wind -
            1.226 * strike -
            0.082 * stride -
            0.027 * idle,
      left ? 0.28 : -0.094,
      left ? 0.02 : 0.143 * strike + 0.117,
    )
  }
  if (rider) {
    j.root.rotation.x = lean
    j.neck.rotation.x = 0.037 * idle + 0.159 * air - 0.15 * strike
    j.tail.rotation.x = -0.204 * stride + 0.073 * idle
    for (const s of [-1, 1])
      for (const d of [-1, 1]) {
        const id = s + ':' + d
        j['horse' + id].rotation.x = -d * air * 0.884 + s * d * walk * 0.542
        j['hoof' + id].rotation.x = (d === -1 ? -1.313 : 0.382) * air - Math.max(0, bend * s * d) * 0.523
      }
  }
}
