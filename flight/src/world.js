import { Vector3, MathUtils } from 'three'

export function randomSource(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

export const buildings = []
const random = randomSource(2089)
for (const side of [-1, 1]) {
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 12; i++) {
      const x = side * (112 + row * 107 + random() * 12)
      const z = 470 - 91 * i + random() * 10
      const w = 0.76 + random() * 0.42
      const h = 82 + random() * 228
      buildings.push({ x, z, w, h, style: ['Relay', 'Fork', 'Halo'][Math.floor(random() * 3)] })
    }
  }
}
// Parcel numbers stay fixed so landmarks, signs, and the flight path line up.
Object.assign(buildings[3], { x: -115, z: 208, h: 280, style: 'Fork', w: 1.13 })
Object.assign(buildings[4], { x: -115, z: 115, h: 193, style: 'Halo' })
Object.assign(buildings[6], { x: -115, z: -72, h: 329, style: 'Relay' })
Object.assign(buildings[51], { x: 115, z: 206, h: 242, style: 'Halo', w: 1.14 })
Object.assign(buildings[52], { x: 111, z: 110, h: 296, style: 'Fork' })
Object.assign(buildings[54], { x: 112, z: -71, h: 177, style: 'Halo' })

export const landmarkStyles = ['WestLoop', 'Lakeshore', 'Meridian', 'Terminal']
const lots = {
  WestLoop: [3, 21, 56],
  Lakeshore: [51, 19],
  Meridian: [6, 49, 66],
  Terminal: [5, 9, 54, 63],
}
for (const [style, ids] of Object.entries(lots)) {
  for (const id of ids) buildings[id].style = style
}

// Bridge decks run east-west. Both ends enter their host towers. All
// dimensions apart from span are in metres, matching the Blender mesh.
function crossing(west, east, height, z) {
  const x1 = buildings[west].x,
    x2 = buildings[east].x
  return { x: (x1 + x2) * 0.5, y: height, z, span: x2 - x1, west, east }
}
export const bridges = [
  crossing(3, 51, 219, 206),
  crossing(8, 56, 54, -254),
  crossing(18, 6, 121, -70),
  crossing(52, 64, 64, 110),
]

// The deck sits under two suspension cables. Use the upper end of each
// ten-metre bay as a conservative clearance limit for the sloping spans.
export function insideBridge(bridge, x, y, z, padding = 3) {
  if (Math.abs(z - bridge.z) > 6.7 + padding || y < bridge.y - 5.2 - padding) return false
  const u = ((Math.abs(x - bridge.x) + padding) * 2) / bridge.span
  if (Math.abs(x - bridge.x) > bridge.span * 0.51 + padding) return false
  const end = Math.min(1, Math.ceil(u * 10) / 10)
  return y <= bridge.y + 6.5 + 25 * end * end + padding
}

// Center, orientation, artwork and dimensions shared by signs and collision checks.
export const signs = [
  [-69, 161, 189, 1.08, 0, 33, 51],
  [65, 164, 217, -0.85, 1, 29, 44],
  [-77, 123, 17, 1.3, 2, 38, 57],
  [75, 116, -151, -1.34, 0, 38, 57],
  [76, 124, -271, -1.23, 2, 37, 55],
  [-72, 180, -332, 1.56, 1, 38, 57],
]

export function trainHead(time) {
  return 90 - (((time * 43 + 590) % 1240) - 590)
}

export function rail(z) {
  return new Vector3(46 * Math.sin((181 - z) * 0.012), 107 + 14 * Math.cos((z - 231) * 0.009), z)
}

// A stadium-shaped tour, parameterized by distance so the turns stay smooth.
const radius = 36,
  straight = 710,
  halfLap = straight + Math.PI * radius
export function route(distance) {
  const s = (distance + 30) % (2 * halfLap)
  const sign = s < halfLap ? 1 : -1
  const local = s % halfLap
  const turn = Math.max(0, local - straight) / radius
  return {
    x: sign * radius * Math.cos(turn),
    y: 168 + 9 * Math.sin((distance * 2 * Math.PI) / halfLap),
    z: sign * (straight / 2 - Math.min(local, straight) - radius * Math.sin(turn)),
    yaw: turn + (sign < 0 ? Math.PI : 0),
  }
}

export function blocked(x, y, z) {
  if (Math.abs(x) > 464 || Math.abs(z) > 510 || y < 32 || y > 408) return true
  if (
    buildings.some(
      (b) =>
        Math.abs(x - b.x) < b.w * 35 + 5 && Math.abs(z - b.z) < b.w * 33 + 5 && y < b.h * 1.22 + 4,
    )
  )
    return true
  if (bridges.some((b) => insideBridge(b, x, y, z))) return true
  for (const [sx, sy, sz, angle, , width, height] of signs) {
    if (Math.abs(y - sy) > height / 2 + 3) continue
    const c = Math.cos(angle),
      s = Math.sin(angle)
    if (
      Math.abs((x - sx) * c - (z - sz) * s) < width / 2 + 3 &&
      Math.abs((x - sx) * s + (z - sz) * c) < 4
    )
      return true
  }
  const p = rail(z)
  return (
    Math.hypot(x - p.x, y - p.y) < 17 ||
    (y < p.y && Math.abs(p.x - x) < 9 && Math.abs(z - Math.round(z / 90) * 90) < 9)
  )
}

export function newPilot() {
  const p = route(0)
  return {
    ...p,
    pitch: -0.109,
    bank: 0,
    yawRate: 0,
    pitchRate: 0,
    dragYaw: 0,
    dragPitch: 0,
    climb: 0,
    reducedMotion: false,
    speed: 0,
    mode: 'tour',
    distance: 0,
    warning: false,
    v: new Vector3(),
    keys: new Set(),
    stick: { x: 0, y: 0 },
  }
}

export function boulevardPilot() {
  return { ...newPilot(), mode: 'manual', x: 62, y: 34, z: 315, pitch: -0.39 }
}

export function release(p) {
  p.keys.clear()
  p.yawRate = p.pitchRate = p.dragPitch = p.dragYaw = 0
  p.stick.x = p.stick.y = 0
}

export function manual(p) {
  if (p.mode === 'tour') {
    p.v.set(-Math.sin(p.yaw) * p.speed, 0, -Math.cos(p.yaw) * p.speed)
    p.mode = 'manual'
  }
}

export function step(p, dt) {
  if (p.mode === 'tour') {
    p.speed = MathUtils.damp(p.speed, 24, 0.34, dt)
    p.distance += p.speed * dt
    const previous = p.y
    Object.assign(p, route(p.distance))
    p.climb = (p.y - previous) / Math.max(0.0001, dt)
    p.pitch = -0.109 + 0.035 * Math.sin((p.distance * 3 * Math.PI) / halfLap)
    p.bank = MathUtils.damp(
      p.bank,
      (p.distance + 30) % halfLap > straight && !p.reducedMotion ? 0.115 : 0,
      3,
      dt,
    )
    return
  }
  const key = (k) => Number(p.keys.has(k))
  const turn = key('ArrowLeft') - key('ArrowRight')
  const tilt = key('ArrowUp') - key('ArrowDown')
  p.yawRate = p.reducedMotion ? turn * 1.45 : MathUtils.damp(p.yawRate, turn * 1.45, 11, dt)
  p.pitchRate = p.reducedMotion ? tilt : MathUtils.damp(p.pitchRate, tilt, 12, dt)
  // Consume the full pointer displacement with a short, frame-independent lag.
  const blend = p.reducedMotion ? 1 : 1 - Math.exp(-26 * dt)
  const yawStep = p.yawRate * dt + p.dragYaw * blend
  p.yaw += yawStep
  const pitch = p.pitch + p.pitchRate * dt + p.dragPitch * blend
  p.pitch = MathUtils.clamp(pitch, -1.15, 1.15)
  p.dragYaw *= 1 - blend
  p.dragPitch = pitch === p.pitch ? p.dragPitch * (1 - blend) : 0
  const f = key('KeyW') - key('KeyS') - p.stick.y,
    r = key('KeyD') - key('KeyA') + p.stick.x
  const up = key('Space') + key('KeyE') - key('KeyQ') - key('ControlLeft')
  const speed = key('ShiftLeft') || key('ShiftRight') ? 83 : 36
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw),
    a = f * Math.cos(p.pitch)
  const target = new Vector3(r * c - a * s, up + f * Math.sin(p.pitch), -a * c - r * s).clampLength(
    0,
    1,
  )
  p.v.lerp(target.multiplyScalar(speed), 1 - Math.exp(-4.8 * dt))
  const roll = MathUtils.clamp((yawStep / Math.max(0.001, dt)) * 0.086 - 0.09 * r, -0.19, 0.19)
  p.bank = p.reducedMotion ? 0 : MathUtils.damp(p.bank, roll, 5.5, dt)
  p.warning = false
  // Slide along walls. Substeps prevent tunneling at low frame rates.
  const n = Math.ceil((dt * speed) / 1.5) || 1
  for (let i = 0; i < n; i++)
    for (const k of ['x', 'y', 'z']) {
      const old = p[k]
      p[k] += (p.v[k] * dt) / n
      if (blocked(p.x, p.y, p.z)) {
        p[k] = old
        p.v[k] = 0
        p.warning = true
      }
    }
  p.speed = p.v.length()
  p.climb = p.v.y
}
