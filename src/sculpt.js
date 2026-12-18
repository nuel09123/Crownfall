import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const tau = 2 * Math.PI
export function merge(geos) {
  return mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)))
}
export function sculpt(type, style, low) {
  const stone = [],
    trim = [],
    step = style === 2 ? 10 : style === 1 ? 14 : style === 3 ? 16 : low ? 22 : 36
  const turn = (pts, out = stone, n = step) =>
    out.push(
      new T.LatheGeometry(
        pts.map(([r, y]) => new T.Vector2(r, y)),
        n,
      ),
    )
  const ring = (r, y, t = 0.016, out = trim) =>
    out.push(new T.TorusGeometry(r, t, low ? 5 : 7, step).rotateX(Math.PI / 2).translate(0, y, 0))
  const ball = (r, y, x = 0, z = 0, out = stone, a = 1, b = 1, c = 1) =>
    out.push(new T.SphereGeometry(r, low ? 12 : 20, low ? 8 : 14).scale(a, b, c).translate(x, y, z))
  const box = (w, h, d, x, y, z, out = stone, angle = 0, t = 0.012) =>
    out.push(new RoundedBoxGeometry(w, h, d, 1, t).translate(x, y, z).rotateY(angle))
  const slim = type === 'p' ? 0.81 : type === 'k' || type === 'q' ? 1.04 : 0.96
  turn([
    [0, 0],
    [0.34, 0],
    [0.358, 0.015],
    [0.37, 0.045],
    [0.376, 0.075],
    [0.37, 0.093],
    [0.348, 0.107],
    [0.345, 0.126],
    [0.35, 0.14],
    [0.344, 0.155],
    [0.315, 0.17],
    [0.306, 0.195],
    [0.28, 0.22],
    [0.245, 0.234],
    [0.237, 0.258],
    [0.25, 0.28],
    [0.244, 0.295],
    [0.21, 0.31],
    [0, 0.31],
  ])
  ring(0.369, 0.093, 0.011)
  ring(0.346, 0.143, 0.012)
  ring(0.24, 0.266, 0.014)
  if (style === 2 || style === 1) {
    for (let i = 0; i < 10; i++) box(0.043, 0.12, 0.026, 0, 0.082, 0.369, trim, (i * tau) / 10)
  }
  if (style === 3) ring(0.32, 0.18, 0.015)
  function trunk(h, w = 0.22) {
    turn([
      [0, 0.28],
      [0.218, 0.28],
      [0.207, 0.32],
      [0.185, 0.34],
      [0.15, 0.34 + (h - 0.34) * 0.27],
      [w * 0.54, h - 0.12],
      [w * 0.58, h - 0.078],
      [w * 0.7, h - 0.043],
      [w * 0.98, h - 0.023],
      [w, h],
      [w * 0.99, h + 0.022],
      [w * 0.8, h + 0.043],
      [w * 0.7, h + 0.066],
      [w * 0.76, h + 0.09],
      [0, h + 0.09],
    ])
    ring(w * 0.95, h + 0.024, 0.012)
    ring(w * 0.72, h + 0.084, 0.016)
    if (style === 2 || style === 3) ring(w * 0.59, h - 0.11, 0.022)
  }
  switch (type) {
    case 'p':
      trunk(0.56, 0.209)
      ball(0.212, 0.808)
      break
    case 'r':
      turn([
        [0, 0.29],
        [0.234, 0.29],
        [0.234, 0.316],
        [0.203, 0.338],
        [0.185, 0.675],
        [0.202, 0.7],
        [0.249, 0.731],
        [0.263, 0.758],
        [0.263, 0.824],
        [0.191, 0.824],
        [0.179, 0.794],
        [0, 0.794],
      ])
      ring(0.242, 0.73)
      ring(0.267, 0.783, 0.012)
      for (let i = 0; i < 6; i++) box(0.152, 0.148, 0.086, 0, 0.884, 0.217, stone, (i * tau) / 6)
      break
    case 'b':
      trunk(0.79, 0.254)
      turn([
        [0, 0.853],
        [0.144, 0.853],
        [0.192, 0.906],
        [0.205, 0.968],
        [0.198, 1.036],
        [0.166, 1.1],
        [0.12, 1.153],
        [0.06, 1.216],
        [0, 1.25],
      ])
      ball(0.056, 1.246, 0, 0, trim)
      trim.push(new T.TorusGeometry(0.193, 0.012, 5, step).rotateX(1.03).translate(0, 1.023, 0))
      break
    case 'q':
      trunk(0.94, 0.238)
      turn([
        [0, 1],
        [0.176, 1],
        [0.174, 1.054],
        [0.18, 1.093],
        [0.238, 1.19],
        [0.255, 1.222],
        [0.222, 1.225],
        [0.167, 1.163],
        [0.164, 1.224],
        [0.122, 1.286],
        [0.062, 1.305],
        [0, 1.31],
      ])
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10
        ball(0.034, 1.261, 0.256 * Math.cos(a), 0.256 * Math.sin(a), trim, 1, 1.2, 1)
        trim.push(new T.ConeGeometry(0.052, 0.114, 6).translate(0, 1.223, 0.239).rotateY(a))
      }
      ring(0.186, 1.096)
      ball(0.078, 1.358, 0, 0, trim)
      break
    case 'k':
      trunk(0.99, 0.254)
      turn([
        [0, 1.05],
        [0.16, 1.05],
        [0.18, 1.101],
        [0.189, 1.167],
        [0.24, 1.24],
        [0.248, 1.27],
        [0.235, 1.29],
        [0.175, 1.3],
        [0.13, 1.33],
        [0.072, 1.342],
        [0, 1.342],
      ])
      ring(0.238, 1.282, 0.016)
      ring(0.176, 1.108)
      ball(0.073, 1.35, 0, 0, trim)
      box(0.077, 0.297, 0.073, 0, 1.493, 0, trim)
      box(0.233, 0.074, 0.071, 0, 1.533, 0, trim)
      break
    case 'n': {
      ring(0.217, 0.309, 0.024)
      // Sculpt the knight in profile, then turn it toward its opponent.
      const horse = (coords, thick, bev, out) => {
        const s = new T.Shape(coords.map((p) => new T.Vector2(...p)))
        out.push(
          new T.ExtrudeGeometry(s, {
            depth: thick,
            bevelThickness: bev,
            bevelSize: bev,
            bevelSegments: 3,
            steps: 1,
          }).translate(0, 0, -thick / 2),
        )
      }
      horse(
        [
          [-0.22, 0.346],
          [-0.25, 0.57],
          [-0.209, 0.805],
          [-0.133, 0.978],
          [-0.062, 1.067],
          [-0.09, 1.173],
          [0.017, 1.113],
          [0.089, 1.105],
          [0.158, 1.026],
          [0.197, 0.935],
          [0.342, 0.799],
          [0.32, 0.72],
          [0.262, 0.686],
          [0.156, 0.738],
          [0.101, 0.804],
          [0.022, 0.791],
          [0.076, 0.67],
          [0.184, 0.535],
          [0.201, 0.346],
        ],
        0.144,
        0.043,
        stone,
      )
      horse(
        [
          [-0.248, 0.41],
          [-0.311, 0.48],
          [-0.278, 0.5],
          [-0.32, 0.6],
          [-0.28, 0.59],
          [-0.294, 0.717],
          [-0.259, 0.679],
          [-0.254, 0.834],
          [-0.227, 0.81],
          [-0.18, 0.96],
          [-0.153, 0.94],
          [-0.075, 1.09],
          [-0.03, 1.063],
          [-0.125, 0.896],
          [-0.2, 0.653],
        ],
        0.106,
        0.014,
        trim,
      )
      for (const sign of [-1, 1]) {
        ball(0.026, 0.978, 0.119, 0.119 * sign, trim)
        ball(0.072, 0.862, 0.005, 0.109 * sign, stone, 1.18, 1.28, 0.5)
        ball(0.033, 1.123, 0.022, 0.079 * sign, stone, 1, 2.56, 1)
        const curve = new T.CatmullRomCurve3(
          [
            [0.194, 0.93],
            [0.093, 0.864],
            [0.03, 0.8],
            [-0.043, 0.64],
            [-0.203, 0.496],
          ].map(([x, y]) => new T.Vector3(x, y, 0.122 * sign)),
        )
        trim.push(new T.TubeGeometry(curve, 12, 0.012, 5, false))
      }
      ring(0.224, 0.347, 0.018)
    }
  }
  let h = type === 'p' ? 0.85 : type === 'r' ? 1.08 : 1
  if (style === 4) h *= 0.94
  return [stone, trim].map((arr) => merge(arr).scale(slim, h, slim))
}
