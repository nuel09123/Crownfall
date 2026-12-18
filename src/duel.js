import * as T from 'three'
import { sound } from './sound'
const V = T.Vector3,
  PI = Math.PI
const ease = (t, a = 0, b = 1) => T.MathUtils.smoothstep(t, a, b)
const reach = { p: 0.68, r: 0.84, n: 0.98, b: 0.82, q: 0.84, k: 0.83 }
const facing = (v, g) => {
  const yaw = Math.atan2(-v.x, -v.z) - (g.userData.color === 'b' ? PI : 0)
  return Math.atan2(Math.sin(yaw), Math.cos(yaw))
}
function actor(g, anim) {
  g.children[0].userData.pose(anim)
  g.userData.shadow.position.set(g.position.x, 0.009, g.position.z)
}
function stride(g, src, dst, t, azimuth = 0) {
  const d = dst.distanceTo(src),
    steps = Math.max(1, Math.round(d * 1.51))
  const u = ease(t),
    a = Math.sin(t * PI)
  g.position.lerpVectors(src, dst, u)
  g.rotation.y = facing(dst.clone().sub(src), g) * ease(t, 0, 0.18) * (1 - ease(t, 0.8, 1)) + azimuth
  const horse = g.userData.type === 'n'
  if (horse) {
    g.position.y = 1.46 * a
    g.position.x += 0.113 * a
  }
  actor(g, {
    step: PI * u * steps,
    stride: Math.min(1, 3 * a),
    air: horse ? a : 0,
    lean: horse ? 0.24 * Math.sin(t * PI * 2) : 0,
  })
}
function shot(cam, anim, t, pieces) {
  const { g, target, focus, dir, side } = anim
  const tall = g.userData.type === 'n' || target.userData.type === 'n',
    h = tall ? 0.741 : 0.576
  cam.clearViewOffset()
  cam.aspect = innerWidth / innerHeight
  cam.zoom = Math.min(1, cam.aspect / (tall ? 1.36 : 1.22))
  cam.updateProjectionMatrix()
  const offset = side
    .clone()
    .multiplyScalar((tall ? 3.89 : 3.06) - 0.456 * ease(t, 0, 0.6) + 0.26 * ease(t, 0.7, 1))
    .addScaledVector(dir, 0.67 - 1.37 * t)
  cam.position.copy(focus).add(offset)
  cam.position.y = h + 0.32 - 0.12 * Math.sin(PI * t) + 0.35 * ease(t, 0.67, 1)
  const aim = focus.clone()
  aim.y = h - 0.11 * ease(t, 0.57, 0.85)
  const shake = Math.max(0, 1 - Math.abs(t - 0.54) * 18)
  aim.y += shake * 0.031 * Math.sin(190 * t)
  cam.lookAt(aim)
  cam.updateMatrixWorld()
  // Cull only foreground bystanders in this lens. The duel can occur
  // on any edge or between two fully occupied ranks.
  for (const p of Object.values(pieces)) {
    if (p === g || p === target) continue
    const vec = p.position.clone().sub(focus)
    const d = vec.dot(offset.clone().normalize())
    const visible = d < 0.24 || Math.abs(vec.dot(dir)) > 1.38
    p.visible = p.userData.shadow.visible = visible
  }
}
export function startDuel(a) {
  const { src, dst, g, target, m } = a
  const vector = dst.clone().sub(src).normalize()
  const end = target.position.clone()
  const distance = reach[m.piece] + (target.userData.type === 'n' ? 0.23 : 0)
  // En passant reaches the defender's rank first, then the vacant square.
  const dir = m.isEnPassant() ? end.clone().sub(src).normalize() : vector
  const stage = end.clone().addScaledVector(dir, -Math.max(distance + 0.28, 1.075))
  const focus = stage.clone().lerp(end, 0.535)
  const side = new V(dir.z, 0, -dir.x)
  if (focus.dot(side) > 0.44) side.negate()
  Object.assign(a, {
    end,
    stage,
    dir,
    side,
    focus,
    distance,
    attack: facing(dir, g),
    defend: facing(dir.clone().negate(), target),
  })
}
export function animateArmy(a, t, cam, pieces, impact) {
  const { g, target, src, dst, m, rook } = a
  if (!a.cinematic) {
    stride(g, src, dst, t)
    if (target) {
      const q = 1 - ease(t, 0.18, 0.7)
      target.scale.setScalar(Math.max(0.001, q))
      target.userData.shadow.visible = q > 0.1
    }
    if (rook) {
      const r = pieces[rook + m.from[1]]
      const from = new V(rook === 'a' ? -3.5 : 3.5, 0, src.z)
      const to = new V(rook === 'a' ? -0.5 : 1.5, 0, src.z)
      // Step around the king instead of walking through it.
      stride(r, from, to, t)
      r.position.z += Math.sin(t * PI) * (m.color === 'w' ? 0.88 : -0.88)
      r.userData.shadow.position.z = r.position.z
    }
    return
  }
  const { stage, dir, end, attack, defend, distance } = a
  if (t < 0.19) {
    stride(g, src, stage, t / 0.19)
    g.rotation.y = attack * ease(t, 0, 0.12)
    target.rotation.y = defend * ease(t, 0, 0.18)
    return
  }
  if (t < 0.877) {
    if (!a.close) {
      a.close = true
      document.body.classList.add('cinematic')
      sound('drawSteel')
    }
    const wind = ease(t, 0.22, 0.417) * (1 - ease(t, 0.418, 0.535))
    const strike = ease(t, 0.408, 0.532) * (1 - ease(t, 0.59, 0.763))
    const fall = ease(t, 0.528, 0.753)
    const retreat = ease(t, 0.53, 0.71)
    const guard = ease(t, 0.195, 0.334) * (1 - ease(t, 0.524, 0.649))
    const approach = ease(t, 0.22, 0.532)
    g.position
      .copy(stage)
      .lerp(end.clone().addScaledVector(dir, -distance), approach)
      .addScaledVector(dir, -0.077 * wind + 0.075 * strike)
    g.rotation.y = attack
    actor(g, {
      wind,
      strike,
      step: PI * approach,
      stride: 0.54 * Math.sin(PI * approach),
      lean: 0.091 * wind,
    })
    target.position.copy(end).addScaledVector(dir, 0.084 * retreat)
    target.rotation.y = defend
    target.rotation.x = 0.17 * retreat
    target.rotation.z = -0.87 * fall
    actor(target, { guard, fall })
    target.scale.setScalar(Math.max(0.001, 1 - ease(t, 0.765, 0.875)))
    target.userData.shadow.visible = t < 0.836
    if (t > 0.423 && !a.swung) {
      a.swung = true
      sound('swing')
    }
    if (t >= 0.526 && !a.hit) {
      a.hit = true
      impact(end.clone().addScaledVector(dir, -0.278))
      sound('clang')
    }
    shot(cam, a, t, pieces)
  } else {
    const u = ease(t, 0.877, 1)
    g.position.lerpVectors(end.clone().addScaledVector(dir, -distance), dst, u)
    g.rotation.y = attack * (1 - u)
    actor(g, { stride: Math.sin(u * PI), step: 2 * PI * u })
    target.visible = target.userData.shadow.visible = false
  }
}
