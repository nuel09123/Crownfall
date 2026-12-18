import { armyKit } from './army'
import { startDuel, animateArmy } from './duel'
import { makeArena } from './arena'
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { sculpt, merge } from './sculpt'
import { themes, surface, texture, boardUrl } from './finish'
const PI = Math.PI,
  V = T.Vector3,
  files = 'abcdefgh'
export const sqPos = (s) => new V(files.indexOf(s[0]) - 3.5, 0, 4.5 - s[1])
const flat = (size, mat, y = 0) => {
  let m = new T.Mesh(new T.PlaneGeometry(size, size).rotateX(-PI / 2), mat)
  m.position.y = y
  return m
}
function dispose(root) {
  const seen = new Set()
  root.traverse((o) => {
    for (const v of [o.geometry, o.material, o.material?.map])
      if (v && !seen.has(v)) {
        v.dispose()
        seen.add(v)
      }
  })
}
export function board(renderer, invalidate = () => {}) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(32, 1, 0.1, 100),
    caster = new T.Raycaster()
  const pm = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment()
  scene.environment = pm.fromScene(room, 0.03).texture
  scene.environmentIntensity = 0.43
  pm.dispose()
  room.dispose()
  const sun = new T.DirectionalLight(0xffdaaa, 3.58)
  sun.position.set(-5, 8, -7)
  sun.castShadow = true
  const gl = renderer.getContext(),
    ext = gl.getExtension('WEBGL_debug_renderer_info'),
    software = ext && /swiftshader|llvmpipe/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  const low = innerWidth < 650 || software
  sun.shadow.mapSize.setScalar(software ? 768 : low ? 1024 : 2048)
  sun.shadow.normalBias = 0.018
  sun.shadow.bias = -0.00025
  sun.shadow.radius = 2
  Object.assign(sun.shadow.camera, { left: -7, right: 7, bottom: -7, top: 7, near: 0.3, far: 25 })
  const fill = new T.DirectionalLight(0xffe6cc, 0.69)
  fill.position.set(5, 6, 5)
  const rim = new T.DirectionalLight(0xffb45b, 1.4)
  rim.position.set(1, 2, -8)
  scene.add(sun, fill, rim, new T.HemisphereLight(0xd5e6ff, 0x553628, 0.42))
  let living = true,
    theater,
    arenaId = -1,
    army,
    lastIdle = 0
  let style = -1,
    kit,
    set,
    tiles,
    pieces = {},
    anim = null,
    burst = null,
    marks = new T.Group(),
    status = {},
    hover = '',
    pulse = null
  let layout = 'home',
    flipped = false,
    tilt = 0,
    turn = 0
  scene.add(marks)
  const aoMap = texture(128, (c, w) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    ;['#000f', '#000c', '#0004', '#0000'].forEach((color, i) => g.addColorStop([0, 0.51, 0.68, 1][i], color))
    c.fillStyle = g
    c.fillRect(0, 0, w, w)
  })
  const contact = new T.MeshBasicMaterial({ map: aoMap, transparent: true, depthWrite: false, opacity: 0.9 })
  // A blurred directional contact footprint keeps the feet grounded on
  // software WebGL, which does not render the second depth pass in play.
  const footprint = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    opacity: 0.71,
    map: texture(192, (ctx, n) => {
      const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, 39)
      g.addColorStop(0, '#160c06cf')
      g.addColorStop(0.53, '#130b0668')
      g.addColorStop(1, '#130d0700')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, n, n)
      ctx.filter = 'blur(4px)'
      ctx.strokeStyle = '#160f0c80'
      ctx.lineCap = 'round'
      ctx.lineWidth = 21
      ctx.beginPath()
      ctx.moveTo(95, 96)
      ctx.lineTo(116, 129)
      ctx.stroke()
      ctx.lineWidth = 35
      ctx.beginPath()
      ctx.moveTo(116, 129)
      ctx.lineTo(132, 151)
      ctx.stroke()
      ctx.lineWidth = 23
      ctx.beginPath()
      ctx.moveTo(131, 152)
      ctx.lineTo(141, 163)
      ctx.stroke()
    }),
  })
  const floor = flat(
    13,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: texture(384, (c, n) => {
        c.shadowColor = '#000'
        c.shadowBlur = 19
        c.fillStyle = 'black'
        for (let i = 0; i < 3; i++) c.fillRect(58, 58, 268, 268)
      }),
    }),
    -0.43,
  )
  floor.position.z = 0.12
  floor.renderOrder = -5
  scene.add(floor)
  const motes = new T.InstancedMesh(
    new T.OctahedronGeometry(0.038),
    new T.MeshBasicMaterial({ color: 0xffdf88 }),
    32,
  )
  const dummy = new T.Object3D()
  motes.visible = false
  motes.frustumCulled = false
  scene.add(motes)
  function finish(i) {
    const lite = software && layout === 'play'
    sun.castShadow = !lite
    if (i === style && lite === kit.lite && living === !!army) return
    army?.dispose()
    army = living ? armyKit(i, lite, low) : null
    if (set) {
      scene.remove(set)
      dispose(set)
      Object.values(kit.shapes)
        .flat()
        .forEach((g) => g.dispose())
      kit.body.forEach((m) => m.dispose())
    }
    style = i
    set = new T.Group()
    scene.add(set)
    const [, , , base, brass, ivory, ebony] = themes[i]
    const mat = (color, metalness, roughness) =>
      lite
        ? new T.MeshPhongMaterial({ color, specular: metalness > 0.6 ? 0xe7b65e : 0x414043, shininess: 55 })
        : new T.MeshStandardMaterial({ color, metalness, roughness })
    const gold = mat(brass, 0.8, 0.235)
    if (i === 1 || i === 2) {
      gold.emissive.set(brass)
      gold.emissiveIntensity = i === 1 ? 0.91 : 0.47
    }
    const wood = mat(base, 0.19, 0.32)
    const slab = (w, h, y, r, m) => {
      let obj = new T.Mesh(new RoundedBoxGeometry(w, h, w, 2, r), m)
      obj.position.y = y
      obj.receiveShadow = true
      set.add(obj)
    }
    slab(9.16, 0.092, -0.367, 0.034, wood)
    slab(9.165, 0.031, -0.316, 0.013, gold)
    slab(9.113, 0.235, -0.198, 0.04, wood)
    slab(9.16, 0.034, -0.083, 0.012, gold)
    slab(9.124, 0.079, -0.047, 0.024, wood)
    const tex = new T.TextureLoader().load(
      boardUrl(style),
      (t) => {
        if (tiles.material.map === t) {
          orientLabels()
          invalidate()
        }
      },
      undefined,
      () => {
        if (style === i) {
          top.map = surface(style)
          invalidate()
        }
      },
    )
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    const top = lite
      ? new T.MeshBasicMaterial({ map: tex, toneMapped: false })
      : new T.MeshStandardMaterial({ map: tex, roughness: style === 4 ? 0.63 : 0.54, metalness: 0.08 })
    tiles = flat(9, top)
    tiles.renderOrder = -10
    tiles.receiveShadow = true
    set.add(tiles)
    let trim = []
    for (let side = 0; side < 4; side++) {
      for (let i = -8; i <= 8; i++) {
        const size = i % 2 ? 0.048 : 0.083
        trim.push(
          new T.BoxGeometry(size, size, 0.016)
            .rotateZ(PI / 4)
            .translate(i * 0.51, -0.198, 4.555)
            .rotateY((side * PI) / 2),
        )
      }
      for (let s of [-1, 1])
        trim.push(
          new T.BoxGeometry(0.27, 0.215, 0.028).translate(s * 4.382, -0.197, 4.554).rotateY((side * PI) / 2),
        )
    }
    set.add(new T.Mesh(merge(trim), gold))
    kit = {
      lite,
      shapes: {},
      gold,
      body: [
        mat(ivory, style === 2 ? 0.55 : 0.16, style === 4 ? 0.36 : 0.235),
        mat(ebony, style === 2 ? 0.72 : 0.34, 0.238),
      ],
    }
    if (lite) {
      kit.body[1].color.multiplyScalar(1.65)
      kit.body[1].emissive.set(0x11121c)
    }
    if (!living) for (const t of 'prnbqk') kit.shapes[t] = sculpt(t, i, low)
  }
  function place(p) {
    const g = new T.Group(),
      black = p.color === 'b'
    if (living) {
      const soldier = army.make(p.type, p.color)
      g.add(soldier)
    } else
      kit.shapes[p.type].forEach((geo, k) => {
        const m = new T.Mesh(geo, k === 0 ? kit.body[+black] : kit.gold)
        m.castShadow = true
        m.receiveShadow = true
        if (p.type === 'n') m.rotation.y = black ? -2.28 : 0.86
        g.add(m)
      })
    const shadow = flat(p.type === 'p' ? 1.01 : 1.22, living && kit.lite ? footprint : contact, 0.007)
    contact.opacity = living ? 0.62 : 0.9
    if (living) shadow.scale.set(0.62, 1, p.type === 'n' ? 1.17 : 0.65)
    if (living && kit.lite) shadow.scale.set(1.29, 1, 1.31)
    shadow.renderOrder = 3
    scene.add(shadow, g)
    g.position.copy(sqPos(p.square))
    shadow.position.x = g.position.x
    shadow.position.z = g.position.z
    g.userData = { ...p, shadow }
    pieces[p.square] = g
  }
  function clearPiece(g) {
    scene.remove(g, g.userData.shadow)
    g.children[0].skeleton?.dispose()
    g.userData.shadow.geometry.dispose()
  }
  function sync(game, i = style, humans = true, arena = 0) {
    document.body.classList.remove('cinematic')
    living = humans
    if (theater && arenaId !== arena) {
      scene.remove(theater)
      dispose(theater)
      theater = null
    }
    arenaId = arena
    if (layout === 'play' && !theater) {
      theater = makeArena(arena, software)
      scene.add(theater)
    }
    if (theater) theater.visible = layout === 'play'
    sun.color.set([0xffdaaa, 0xfff3d9, 0xffc381, 0xffe1b8][arena])
    sun.intensity = [3.58, 3.05, 2.88, 3.42][arena]
    fill.color.set([0xffe6cc, 0xc8eaff, 0xffb16a, 0xffeddd][arena])
    fill.intensity = living ? 1.46 : 0.69
    rim.color.set([0xffb45b, 0xd5f5ff, 0xff9848, 0x88b8ff][arena])
    rim.intensity = living ? 2.2 : 1.4
    scene.environmentIntensity = living ? 0.64 : 0.43
    Object.values(pieces).forEach(clearPiece)
    pieces = {}
    anim = null
    burst = null
    motes.visible = false
    hover = ''
    finish(i)
    game.board().flat().filter(Boolean).forEach(place)
    mark({})
  }
  function mark(info) {
    status = info
    dispose(marks)
    marks.clear()
    pulse = null
    function add(s, color, alpha, size = 1, dot = false) {
      let m = new T.MeshBasicMaterial({ color, transparent: true, opacity: alpha, depthWrite: false })
      let o = dot
        ? new T.Mesh(
            new T.RingGeometry(pieces[s] ? 0.4 : 0, pieces[s] ? 0.482 : 0.144, 40).rotateX(-PI / 2),
            m,
          )
        : flat(size, m)
      o.position.copy(sqPos(s))
      o.position.y = 0.004
      o.renderOrder = 1
      marks.add(o)
      return o
    }
    if (info.last) for (let s of [info.last.from, info.last.to]) add(s, 0xe9aa25, 0.52)
    if (hover && layout === 'play') add(hover, 0xffed98, 0.27)
    if (info.selected) add(info.selected, 0x59d9a8, 0.74)
    for (let s of new Set(info.moves || [])) add(s, pieces[s] ? 0xff5822 : 0x08887b, 0.97, 1, true)
    if (info.check) pulse = add(info.check, 0xe31109, 0.83)
  }
  function orientLabels() {
    const map = tiles?.material.map
    if (!map?.image || flipped === !!map.userData.inverted) return
    // Rotate each printed coordinate in place so the far side can read it too.
    const original = map.userData.source ?? map.image
    if (flipped) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 1800
      const c = canvas.getContext('2d')
      c.drawImage(original, 0, 0)
      for (let n = 200; n <= 1600; n += 200)
        for (const [x, y] of [
          [n, 50],
          [n, 1750],
          [50, n],
          [1750, n],
        ]) {
          c.save()
          c.translate(x, y)
          c.rotate(PI)
          c.drawImage(original, x - 31, y - 31, 62, 62, -31, -31, 62, 62)
          c.restore()
        }
      map.userData.source = original
      map.image = canvas
    } else map.image = original
    map.userData.inverted = flipped
    map.needsUpdate = true
  }
  function frameCamera(mode = layout, rotate = flipped, angle = tilt) {
    if (layout !== mode) turn = 0
    layout = mode
    flipped = rotate
    tilt = angle
    orientLabels()
    const W = innerWidth,
      H = innerHeight,
      a = W / H,
      mobile = a <= 0.91,
      home = mode === 'home'
    const yaw = home ? 0.54 + turn : rotate ? PI : 0,
      e = home ? (mobile ? 0.47 : 0.407) : [1.04, 1.43, 0.82][angle]
    const dist = home ? 19 : 24
    cam.aspect = a
    cam.zoom = 1
    cam.clearViewOffset()
    cam.position
      .set(Math.sin(yaw) * Math.cos(e), Math.sin(e), Math.cos(yaw) * Math.cos(e))
      .multiplyScalar(dist)
    cam.lookAt(0, 0, 0)
    cam.updateMatrixWorld()
    cam.updateProjectionMatrix()
    let l = Infinity,
      r = -l,
      b = l,
      t = -l
    for (let x of [-4.59, 4.59])
      for (let z of [-4.59, 4.59])
        for (let y of [-0.42, home ? 1.04 : 0.61]) {
          const p = new V(x, y, z).project(cam)
          l = Math.min(p.x, l)
          r = Math.max(p.x, r)
          b = Math.min(p.y, b)
          t = Math.max(p.y, t)
        }
    const head = H <= 690 ? 0.016 * H + 82 : 0.035 * H + 101,
      foot = H <= 690 ? 0.1 * H + 60 : 0.105 * H + 72
    let w = home ? (mobile ? 0.98 : 0.626) : a > 1.22 ? 0.662 : 0.99,
      h = home ? (mobile ? 0.31 : 0.553) : a > 1.22 ? 0.948 : Math.max(0.35, 1 - (head + foot) / H)
    cam.zoom = Math.min((w * 2) / (r - l), (h * 2) / (t - b))
    const cx = home ? (mobile ? 0.5 : 0.666) : a > 1.22 ? 0.397 : 0.5,
      cy = home ? (mobile ? 0.468 : 0.579) : a > 1.22 ? 0.504 : 0.5 + ((head - foot) * 0.5) / H
    cam.setViewOffset(
      W,
      H,
      W * (0.5 - cx + (r + l) * 0.25 * cam.zoom),
      H * (0.5 - cy - (t + b) * 0.25 * cam.zoom),
      W,
      H,
    )
  }
  function project(s) {
    const p = sqPos(s).project(cam)
    return [(innerWidth * (p.x + 1)) / 2, (innerHeight * (1 - p.y)) / 2]
  }
  function pick(x, y) {
    caster.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, cam)
    const p = caster.intersectObject(tiles)[0]?.point
    let s =
      p && Math.abs(p.x) < 4 && Math.abs(p.z) < 4
        ? files[Math.floor(p.x + 4)] + (8 - Math.floor(p.z + 4))
        : ''
    if (status.moves?.includes(s)) return s
    const hit = caster.intersectObjects(Object.values(pieces), true)[0]
    if (hit && (!s || !pieces[s] || hit.object.parent.userData.square === s))
      return hit.object.parent.userData.square
    return s
  }
  const srcLength = (m) => sqPos(m.from).distanceTo(sqPos(m.to))
  function move(m, game, short, done) {
    const g = pieces[m.from],
      target = pieces[m.isEnPassant() ? m.to[0] + m.from[1] : m.to]
    const rook = m.isKingsideCastle() ? 'h' : m.isQueensideCastle() ? 'a' : null
    const cinematic = living && !!target && !short
    anim = {
      cinematic,
      m,
      game,
      done,
      g,
      target,
      start: performance.now(),
      progress: 0,
      duration: short
        ? 130
        : cinematic
          ? 2790
          : living
            ? rook
              ? 950
              : 545 + srcLength(m) * 127
            : m.piece === 'n'
              ? 690
              : rook
                ? 740
                : 465,
      src: sqPos(m.from),
      dst: sqPos(m.to),
      rook,
    }
    if (cinematic) {
      startDuel(anim)
      g.children[0].userData.closeup(true)
      target.children[0].userData.closeup(true)
    }
    hover = ''
    mark({})
  }
  function arrive(g, to) {
    delete pieces[g.userData.square]
    g.userData.square = to
    pieces[to] = g
    g.position.copy(sqPos(to))
    g.rotation.set(0, 0, 0)
    if (living) g.children[0].userData.pose()
    g.userData.shadow.position.set(g.position.x, 0.007, g.position.z)
  }
  function skip() {
    if (anim?.cinematic) {
      anim.skip = true
      burst = null
      motes.visible = false
      invalidate()
    }
  }
  function restore() {
    anim.g.children[0].userData.closeup(false)
    anim.target.children[0].userData.closeup(false)
    document.body.classList.remove('cinematic')
    for (const g of Object.values(pieces)) g.visible = g.userData.shadow.visible = true
    frameCamera()
    anim.close = false
  }
  function update(now) {
    if (
      living &&
      !software &&
      now - lastIdle > 38 &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      lastIdle = now
      for (const g of Object.values(pieces)) {
        if (g === anim?.g || g === anim?.target) continue
        const pos = g.position
        g.children[0].userData.pose({
          idle: Math.sin(now * 0.00194 + 2 * pos.x + pos.z),
          guard: status.selected === g.userData.square ? 0.49 : 0,
        })
      }
    }
    if (pulse) pulse.material.opacity = 0.7 + 0.2 * Math.sin(now / 140)
    if (anim) {
      const { m, g, target, start, duration, done, src, dst, rook, game } = anim
      // Do not skip the apex on a slow GPU, even after a long frame.
      const maxStep = duration <= 130 ? 1 : anim.cinematic ? 0.085 : m.piece === 'n' || rook ? 0.25 : 0.5
      const t = anim.skip
          ? 1
          : (anim.progress = Math.max(0, Math.min(1, anim.progress + maxStep, (now - start) / duration))),
        u = t * t * (3 - 2 * t),
        a = Math.sin(t * PI)
      if (living) {
        if (anim.cinematic && t >= 0.877 && !anim.restored) {
          restore()
          anim.restored = true
        }
        animateArmy(anim, t, cam, pieces, (point) => {
          burst = { dst: point, start: now, hit: true }
        })
      } else {
        g.position.lerpVectors(src, dst, u)
        const knight = m.piece === 'n'
        g.position.y = a * (knight ? 1.39 : m.piece === 'r' ? 0.035 : m.piece === 'p' ? 0.23 : 0.41)
        if (knight) {
          g.rotation.z = 0.27 * Math.sin(2 * PI * t)
          g.rotation.y = 0.28 * a
          g.position.x += 0.17 * a
        }
        if (m.piece === 'p') g.rotation.x = (m.color === 'w' ? -1 : 1) * 0.13 * Math.sin(PI * t * 2)
        if (m.piece === 'b' || m.piece === 'q') g.rotation.y = a * (m.piece === 'q' ? 1.7 : 0.59)
        if (m.piece === 'k') g.rotation.z = a * 0.09
        g.userData.shadow.position.set(g.position.x, 0.008, g.position.z)
        if (target) {
          const q = Math.max(0, 1 - t * 1.6)
          target.scale.setScalar(Math.min(1, q * 3))
          target.userData.shadow.visible = q > 0.1
        }
        if (rook) {
          const r = pieces[rook + m.from[1]]
          r.position.x = T.MathUtils.lerp(rook === 'a' ? -3.5 : 3.5, rook === 'a' ? -0.5 : 1.5, u)
          r.position.y = a * 1.76
          r.userData.shadow.position.x = r.position.x
        }
      }
      if (t >= 1) {
        if (target) {
          delete pieces[target.userData.square]
          clearPiece(target)
        }
        arrive(g, m.to)
        if (rook) arrive(pieces[rook + m.from[1]], (rook === 'a' ? 'd' : 'f') + m.from[1])
        if (m.promotion) {
          clearPiece(g)
          place({ ...game.get(m.to), square: m.to })
        }
        if (duration > 150 && ((!living && target) || game.inCheck() || m.promotion))
          burst = { dst, start: now }
        anim = null
        done()
      }
    }
    if (burst) {
      const t = (now - burst.start) / (burst.hit ? 500 : 645)
      motes.visible = t < 1
      if (t >= 1) burst = null
      else {
        for (let i = 0; i < 32; i++) {
          const r = 0.22 + t * (0.42 + (i % 5) * 0.126),
            a = i * 2.4
          dummy.position.copy(burst.dst)
          dummy.position.x += Math.sin(a) * r
          dummy.position.z += Math.cos(a) * r
          dummy.position.y = 0.13 + t * (2 + (i % 6) * 0.51) - t * t * 3.4
          dummy.scale.set(1 - t, (1 - t) * 2, 1 - t)
          if (burst.hit) {
            dummy.position.lerp(burst.dst, 0.42)
            dummy.position.y += 0.425
            dummy.scale.multiplyScalar(0.36)
          }
          dummy.rotation.set(0, a, t * 5)
          dummy.updateMatrix()
          motes.setMatrixAt(i, dummy.matrix)
        }
        motes.instanceMatrix.needsUpdate = true
      }
    }
    renderer.render(scene, cam)
  }
  return {
    software,
    skip,
    sync,
    mark,
    move,
    update,
    pick,
    project,
    frameCamera,
    rotate(dx) {
      turn += dx * 0.006
      frameCamera()
    },
    hover(s) {
      if (hover !== s) {
        hover = s
        mark(status)
        invalidate()
      }
    },
    get environment() {
      return scene.environment
    },
    get vanguard() {
      return Object.values(pieces).filter((g) => g.children[0].userData.vanguard).length
    },
    get ready() {
      return !!tiles?.material.map?.image
    },
    get moving() {
      return !!anim
    },
    get active() {
      return !!(
        anim ||
        burst ||
        (pulse && !software) ||
        (living &&
          !software &&
          performance.now() - lastIdle > 40 &&
          !matchMedia('(prefers-reduced-motion: reduce)').matches)
      )
    },
  }
}
