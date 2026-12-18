import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

let request, levels
const metal = {
  Steel: 0.66,
  Silver: 0.71,
  Gold: 0.75,
  Bronze: 0.68,
  Leather: 0.08,
  Shade: 0.4,
  Cloak: 0.025,
  Velvet: 0.016,
  Mail: 0.54,
  Gem: 0.36,
  Black: 0.1,
  Edge: 0.8,
}

// Multi-material Blender objects become a group with one child per material.
// Read the original node name before the loader's filename/animation sanitization.
function attachment(node, ids) {
  for (let o = node; o; o = o.parent) {
    const match = /^(LO|HI)_([a-z]+(?:-?1)?)/i.exec(o.userData.name || o.name)
    if (match && ids.has(match[2])) return [match[1], ids.get(match[2])]
  }
  throw new Error('Unbound pawn part: ' + node.name)
}

// Flatten the static hard-surface pieces in bind space once per detail level.
// A single rigid weight per vertex avoids stretching plates at elbows and knees.
function flatten(parts) {
  if (!parts.length) throw new Error('Vanguard detail level missing')
  let vertices = 0,
    indices = 0
  for (const { mesh } of parts) {
    const g = mesh.geometry
    vertices += g.attributes.position.count
    indices += g.index?.count ?? g.attributes.position.count
  }
  const index = vertices >= 65535 ? new Uint32Array(indices) : new Uint16Array(indices)
  const position = new Float32Array(vertices * 3),
    normal = new Float32Array(vertices * 3)
  const skinIndex = new Uint16Array(vertices * 4),
    skinWeight = new Float32Array(vertices * 4)
  const alloy = new Float32Array(vertices),
    tone = new Float32Array(vertices)
  const ranges = []
  const v = new T.Vector3(),
    normalMatrix = new T.Matrix3()
  let start = 0,
    at = 0
  for (const { mesh, joint } of parts) {
    const g = mesh.geometry
    const role = mesh.material.name.split(/[._]/)[0]
    const count = g.attributes.position.count
    if (!g.attributes.normal) g.computeVertexNormals()
    normalMatrix.getNormalMatrix(mesh.matrixWorld)
    const { position: p, normal: n, color: c } = g.attributes
    for (let i = 0; i < count; i++) {
      const vertex = start + i
      v.fromBufferAttribute(p, i)
        .applyMatrix4(mesh.matrixWorld)
        .toArray(position, vertex * 3)
      const light = 0.78 + 0.22 * T.MathUtils.smoothstep(v.y, 0, 1.5)
      tone[vertex] = light * (c ? c.getX(i) : 1)
      v.fromBufferAttribute(n, i)
        .applyNormalMatrix(normalMatrix)
        .toArray(normal, vertex * 3)
      skinIndex[vertex * 4] = joint
      skinWeight[vertex * 4] = 1
      alloy[vertex] = metal[role] ?? 0.56
    }
    const mirrored = mesh.matrixWorld.determinant() < 0
    for (let i = 0; i < (g.index?.count ?? count); i += 3) {
      index[at++] = start + (g.index?.getX(i) ?? i)
      const second = i + (mirrored ? 2 : 1),
        third = i + (mirrored ? 1 : 2)
      index[at++] = start + (g.index?.getX(second) ?? second)
      index[at++] = start + (g.index?.getX(third) ?? third)
    }
    ranges.push({ start, count, role })
    start += count
  }
  return { index, position, normal, skinIndex, skinWeight, alloy, tone, ranges }
}

async function importModel(makeBones) {
  const response = await fetch(globalThis.offlineVanguard || '/vanguard.glb')
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const { scene } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '')
  const bones = makeBones(),
    ids = new Map(bones.map(({ key }, index) => [key, index]))
  const parts = { HI: [], LO: [] }
  scene.updateMatrixWorld(true)
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return
    const [level, joint] = attachment(mesh, ids)
    parts[level].push({ mesh, joint })
  })
  levels = { bones, HI: flatten(parts.HI), LO: flatten(parts.LO) }
  return true
}

export function loadModel(makeBones) {
  return (request ??= importModel(makeBones).catch((error) => {
    console.warn('Using the standard guard instead of the Vanguard.', error)
    return false
  }))
}
export const vanguardReady = () => !!levels

// The two armies share the vertex data but own their BufferAttributes, so
// switching boards or disposing the inspection scene cannot release a live VAO.
export function vanguardSuit(palette, black, low) {
  const { index, position, normal, skinIndex, skinWeight, alloy, tone, ranges } = low ? levels.LO : levels.HI
  const [blue, red, pearl, iron, gold] = palette
  const steel = new T.Color(black ? iron : pearl),
    cloth = new T.Color(black ? red : blue)
  const colors = {
    Steel: steel,
    Silver: steel.clone().lerp(new T.Color(0xeaf3ff), black ? 0.15 : 0.41),
    Gold: new T.Color(gold),
    Bronze: new T.Color(gold).multiplyScalar(0.42),
    Leather: new T.Color(0x512e23),
    Shade: steel.clone().multiplyScalar(0.3),
    Cloak: cloth,
    Velvet: cloth.clone().multiplyScalar(0.39),
    Mail: new T.Color(black ? 0x4e5463 : 0x777f8e),
    Gem: new T.Color(black ? 0xff364d : 0x45dfff),
    Black: new T.Color(0x101218),
    Edge: new T.Color(0xe2edff),
  }
  const color = new Float32Array(position.length)
  for (const { role, start, count } of ranges) {
    const tint = colors[role] ?? steel
    for (let i = start; i < start + count; i++) {
      color[i * 3] = tint.r * tone[i]
      color[i * 3 + 1] = tint.g * tone[i]
      color[i * 3 + 2] = tint.b * tone[i]
    }
  }
  const geo = new T.BufferGeometry()
  geo.name = low ? 'Vanguard Board' : 'Vanguard Duel'
  geo.setIndex(new T.BufferAttribute(index, 1))
  for (const [key, array, size] of [
    ['position', position, 3],
    ['normal', normal, 3],
    ['skinIndex', skinIndex, 4],
    ['skinWeight', skinWeight, 4],
    ['alloy', alloy, 1],
    ['color', color, 3],
  ])
    geo.setAttribute(key, new T.BufferAttribute(array, size))
  return { geo, bones: levels.bones }
}
