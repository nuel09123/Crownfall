import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import {
  ArrowLeft,
  Swords,
  Download,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ChessPawn,
  createElement,
} from 'lucide'
import { armyKit } from './army.js'
import { texture } from './finish.js'
import { sound } from './sound.js'
import './inspect.css'

const { PI, sin, cos } = Math
const { clamp, smoothstep } = T.MathUtils
const icon = (node) => createElement(node, { 'aria-hidden': 'true', 'stroke-width': 1.6 }).outerHTML
function gallery() {
  const tools = [
    ['left', 'Rotate left', ChevronLeft],
    ['out', 'Zoom out', ZoomOut],
    ['reset', 'Reset view', RotateCcw],
    ['in', 'Zoom in', ZoomIn],
    ['right', 'Rotate right', ChevronRight],
  ]
  const panel = document.createElement('section')
  panel.className = 'vg-view'
  panel.setAttribute('aria-label', 'Inspect knight')
  panel.innerHTML = `
    <div class="vg-turntable" aria-hidden="true"></div>
    <div class="vg-bar">
      <button type="button" data-inspect="back">${icon(ArrowLeft)}Back</button>
      ${
        import.meta.env.PROD && !window.offlineBoards
          ? `<a href="./Vanguard.blend" download data-inspect="download">${icon(Download)}Download .blend</a>`
          : ''
      }
    </div>
    <div class="vg-frame" aria-hidden="true"></div>
    <div class="vg-details">
      <div class="vg-caption">
        <div class="vg-role">${icon(ChessPawn)}Pawn</div>
        <h2>The Vanguard</h2>
      </div>
      <div class="vg-actions">
        <div class="vg-sides" role="group" aria-label="Army">
          <button type="button" data-inspect="w" aria-pressed="false"><i></i>White</button>
          <button type="button" data-inspect="b" aria-pressed="true"><i></i>Black</button>
        </div>
        <button type="button" class="btn gold" data-inspect="attack">${icon(Swords)}Play attack</button>
      </div>
    </div>
    <div class="vg-control" role="group" aria-label="View controls">
      ${tools.map(([action, title, node]) => `<button type="button" data-inspect="${action}" aria-label="${title}" title="${title}">${icon(node)}</button>`).join('')}
    </div>`
  return panel
}

function pedestal() {
  const group = new T.Group()
  const dial = texture(768, (ctx, w) => {
    // Veined slate cut across the grain. The engraved diamonds echo the heraldry.
    const pixels = ctx.createImageData(w, w)
    let seed = 44
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        seed = (1664525 * seed + 1013904223) >>> 0
        const vein = x * 0.02 + y * 0.029 + sin(x * 0.023) * 1.5 + sin((x - y) * 0.054) * 0.27
        const t = 44 + 8 * sin(vein) + 17 * Math.pow(Math.abs(cos(vein)), 45) + (seed / 4294967296) * 17
        const i = 4 * (y * w + x)
        pixels.data[i] = t * 0.9
        pixels.data[i + 1] = t
        pixels.data[i + 2] = t * 1.12
        pixels.data[i + 3] = 255
      }
    ctx.putImageData(pixels, 0, 0)
    ctx.translate(w / 2, w / 2)
    ctx.strokeStyle = '#e7c179'
    for (const r of [319, 323, 363, 372]) {
      ctx.beginPath()
      ctx.arc(0, 0, r, 0, PI * 2)
      ctx.lineWidth = r === 363 ? 5 : 2
      ctx.stroke()
    }
    for (let i = 0; i < 96; i++) {
      ctx.rotate(PI / 48)
      if (i % 4 === 0) {
        ctx.fillStyle = '#d6a65e'
        ctx.beginPath()
        ctx.moveTo(-10, 342)
        ctx.lineTo(0, 328)
        ctx.lineTo(10, 342)
        ctx.lineTo(0, 357)
        ctx.fill()
      } else {
        ctx.fillStyle = '#aa8651'
        ctx.fillRect(-1.8, 336, 3.6, 13)
      }
    }
    const shade = ctx.createRadialGradient(0, 0, 32, 0, 0, 255)
    shade.addColorStop(0, '#030002e8')
    shade.addColorStop(1, '#02040600')
    ctx.fillStyle = shade
    ctx.fillRect(-260, -260, 520, 520)
  })
  const marble = new T.MeshStandardMaterial({ map: dial, metalness: 0.11, roughness: 0.59 })
  const slate = new T.MeshStandardMaterial({ color: 0x2c2a2d, metalness: 0.33, roughness: 0.41 })
  const gold = new T.MeshStandardMaterial({ color: 0xe9b662, metalness: 0.82, roughness: 0.265 })
  function layer(geometry, material) {
    const obj = new T.Mesh(geometry, material)
    obj.receiveShadow = true
    group.add(obj)
  }
  const turn = (profile, material) =>
    layer(
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        96,
      ),
      material,
    )
  turn(
    [
      [0.872, -0.189],
      [0.9, -0.177],
      [0.9, -0.153],
      [0.88, -0.134],
      [0.851, -0.126],
      [0.832, -0.053],
      [0.85, -0.045],
      [0.85, -0.019],
      [0.826, -0.004],
    ],
    slate,
  )
  turn(
    [
      [0.902, -0.169],
      [0.905, -0.165],
      [0.905, -0.152],
      [0.896, -0.147],
    ],
    gold,
  )
  turn(
    [
      [0.858, -0.056],
      [0.858, -0.049],
      [0.846, -0.04],
    ],
    gold,
  )
  turn(
    [
      [0.851, -0.022],
      [0.853, -0.017],
      [0.829, -0.001],
      [0.81, -0.001],
    ],
    gold,
  )
  layer(new T.CircleGeometry(0.826, 96).rotateX(-PI / 2), marble)
  const studs = new T.InstancedMesh(new T.OctahedronGeometry(0.024), gold, 48)
  const matrix = new T.Matrix4()
  for (let i = 0; i < studs.count; i++) {
    const a = (PI * i) / 24
    studs.setMatrixAt(i, matrix.makeRotationY(a).setPosition(0.841 * sin(a), -0.092, 0.841 * cos(a)))
  }
  group.add(studs)
  return group
}

export function inspectKnight(renderer, onClose, environment = null) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1, 0.05, 35)
  const root = gallery(),
    stage = root.querySelector('.vg-turntable'),
    frame = root.querySelector('.vg-frame')
  const control = (name) => root.querySelector('[data-inspect="' + name + '"]')
  const curtain = document.createElement('div')
  curtain.className = 'vg-curtain arena-2'
  curtain.setAttribute('aria-hidden', 'true')
  renderer.domElement.before(curtain)
  document.body.append(root)
  const listeners = new AbortController()
  const listen = (el, type, handler) => el.addEventListener(type, handler, { signal: listeners.signal })
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const software = document.documentElement.classList.contains('software')
  let ownEnvironment
  if (!environment) {
    const generator = new T.PMREMGenerator(renderer),
      room = new RoomEnvironment()
    ownEnvironment = generator.fromScene(room, 0.035)
    environment = ownEnvironment.texture
    room.dispose()
    generator.dispose()
  }
  scene.environment = environment
  scene.environmentIntensity = 0.72
  function light(color, strength, x, y, z) {
    const source = new T.DirectionalLight(color, strength)
    source.position.set(x, y, z)
    scene.add(source)
    return source
  }
  const key = light(0xffdfa8, 3.36, -3, 4.7, 3.6)
  key.castShadow = !software
  key.shadow.bias = -0.00035
  key.shadow.normalBias = 0.009
  key.shadow.mapSize.setScalar(innerWidth < 680 ? 768 : 1024)
  Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, bottom: -1.1, top: 2.2, near: 0.5, far: 12 })
  light(0xabcaff, 1.14, 3, 2, 2)
  light(0xff9940, 4.7, 2.5, 3, -2.4)
  light(0x83bfff, 2.46, -2.6, 1, -2.5)
  scene.add(new T.HemisphereLight(0xe1ebff, 0xb27d58, 0.37))
  const wheel = pedestal()
  scene.add(wheel)
  const kit = armyKit(0, false, true)
  const sides = {}
  let actor,
    dirty = true,
    elapsed = 0,
    last = 0,
    attack = null
  function side(color) {
    if (actor) scene.remove(actor)
    actor = sides[color] ??= kit.make('p', color)
    actor.scale.setScalar(1)
    actor.userData.closeup(true)
    scene.add(actor)
    for (const key of ['w', 'b']) control(key).setAttribute('aria-pressed', String(color === key))
    dirty = true
  }
  side('b')
  control('back').focus({ preventScroll: true })
  const start = { yaw: PI - 0.32, zoom: 1, height: 0.855 }
  const view = { ...start }
  let dest = { ...start }
  let fitDistance = 5,
    centerX = 0.5,
    centerY = 0.5
  function resize() {
    const rect = frame.getBoundingClientRect(),
      w = innerWidth,
      h = innerHeight
    centerX = rect.x + rect.width / 2
    centerY = rect.y + rect.height / 2
    curtain.style.setProperty('--vg-x', centerX + 'px')
    curtain.style.setProperty('--vg-y', centerY + 'px')
    fitDistance =
      Math.max((2.68 * h) / rect.height, (2.05 * h) / rect.width) / (2 * Math.tan((camera.fov * PI) / 360))
    camera.setViewOffset(w, h, w * 0.5 - centerX, h * 0.5 - centerY, w, h)
    dirty = true
  }
  resize()
  function zoom(factor) {
    const next = clamp(dest.zoom * factor, 1, 2.65)
    dest.height = clamp(dest.height + 1.21 * (1 / dest.zoom - 1 / next), 0.22, 1.68)
    if (next === 1) dest.height = start.height
    dest.zoom = next
    dirty = true
  }
  function command(action) {
    if (action === 'back') {
      onClose()
      return
    }
    if (action === 'download') return
    if (action === 'attack') {
      if (attack) return
      attack = { time: 0, swung: false }
      sound('drawSteel')
      control('attack').setAttribute('aria-busy', 'true')
      // The overhead sword arc needs more room than a portrait close-up.
      dest.zoom = 1
      dest.height = start.height
    } else {
      sound('select')
      if (action === 'reset') dest = { ...start }
      else if (action === 'left' || action === 'right') dest.yaw += ((action === 'left' ? -1 : 1) * PI) / 4
      else if (action === 'in' || action === 'out') zoom(action === 'in' ? 1.32 : 1 / 1.32)
      else if (action === 'w' || action === 'b') side(action)
    }
    dirty = true
  }
  listen(root, 'click', (e) => {
    const button = e.target.closest('[data-inspect]')
    if (button) command(button.dataset.inspect)
  })
  listen(window, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const action = {
      ArrowLeft: 'left',
      ArrowRight: 'right',
      '+': 'in',
      '=': 'in',
      '-': 'out',
      Home: 'reset',
    }[e.key]
    if (action) {
      e.preventDefault()
      command(action)
    }
  })
  listen(stage, 'wheel', (e) => {
    e.preventDefault()
    zoom(Math.exp(clamp(-e.deltaY * 0.00195, -0.4, 0.4)))
  })
  const touches = new Map()
  const pinching = () => {
    const [a, b] = touches.values()
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  listen(stage, 'pointerdown', (e) => {
    if (e.button !== 0 || touches.size >= 2) return
    stage.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
  })
  listen(stage, 'pointermove', (e) => {
    const pt = touches.get(e.pointerId)
    if (!pt) return
    const before = touches.size === 2 ? pinching() : null
    const dx = e.clientX - pt.x,
      dy = e.clientY - pt.y
    pt.x = e.clientX
    pt.y = e.clientY
    if (before !== null) zoom(pinching() / before)
    else {
      dest.yaw += (dx * PI) / Math.min(420, innerWidth * 0.56)
      if (dest.zoom > 1.01)
        dest.height = clamp(dest.height + (2.9 * dy) / (innerHeight * dest.zoom), 0.22, 1.68)
    }
    dirty = true
  })
  for (const evt of ['pointerup', 'pointercancel', 'lostpointercapture'])
    listen(stage, evt, (e) => touches.delete(e.pointerId))
  listen(window, 'blur', () => touches.clear())
  listen(document, 'visibilitychange', () => touches.clear())

  function update(now) {
    const idle = !software && !reduced
    const dt = last ? Math.min(software ? 0.145 : 0.08, (now - last) / 1000) : 0
    if (!dirty && !attack && (!idle || dt < 0.04)) return
    last = now
    elapsed += dt
    dirty = false
    let wind = 0,
      strike = 0
    if (attack) {
      attack.time += dt
      const t = attack.time / 1.28
      wind = smoothstep(t, 0, 0.33) * (1 - smoothstep(t, 0.32, 0.52))
      strike = smoothstep(t, 0.3, 0.5) * (1 - smoothstep(t, 0.57, 0.94))
      if (t > 0.32 && !attack.swung) {
        attack.swung = true
        sound('swing')
      }
      if (t >= 1) {
        control('attack').removeAttribute('aria-busy')
        attack = null
      }
    }
    for (const key of ['yaw', 'height', 'zoom']) {
      if (software || reduced || Math.abs(dest[key] - view[key]) < 0.001) view[key] = dest[key]
      else {
        view[key] = T.MathUtils.damp(view[key], dest[key], 16, dt)
        dirty = true
      }
    }
    control('out').disabled = dest.zoom <= 1
    control('in').disabled = dest.zoom >= 2.65
    actor.rotation.y = wheel.rotation.y = view.yaw
    actor.userData.pose({ idle: idle ? sin(elapsed * 1.89) : 0, wind, strike })
    const radius = fitDistance / view.zoom,
      tilt = 0.139 / view.zoom
    camera.position.set(0, view.height + sin(tilt) * radius, cos(tilt) * radius)
    camera.lookAt(0, view.height, 0)
    renderer.render(scene, camera)
  }

  function dispose() {
    listeners.abort()
    root.remove()
    curtain.remove()
    for (const mesh of Object.values(sides)) mesh.skeleton.dispose()
    kit.dispose()
    const assets = new Set()
    wheel.traverse((o) => {
      for (const a of [o.geometry, o.material, o.material?.map]) if (a) assets.add(a)
      if (o.isInstancedMesh) o.dispose()
    })
    assets.forEach((a) => a.dispose())
    key.shadow.dispose()
    ownEnvironment?.dispose()
  }
  return { update, resize, dispose }
}
