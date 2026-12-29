import { contactAction } from './boards.js'
import { MathUtils, Raycaster, Vector2 } from 'three'
import { signs, blocked, route } from './world.js'

export const destinations = [
  { id: 'experience', label: 'Experience', name: 'Nova', color: '#ff90bc' },
  { id: 'skills', label: 'Skills', name: 'Orbit', color: '#79eeff' },
  { id: 'contact', label: 'Contact', name: 'Aero', color: '#c5acff' },
]

// Fit the entire screen from its normal using the cockpit field of view.
export const flightFov = 67
export function arrival(board, aspect) {
  const [x, y, z, angle, , width, height] = signs[board]
  const distance =
    Math.max(height / (aspect < 1 ? 0.78 : 0.91), width / (aspect * 0.94)) /
    (2 * Math.tan((flightFov * Math.PI) / 360))
  return {
    x: x + Math.sin(angle) * distance,
    y,
    z: z + Math.cos(angle) * distance,
    yaw: angle,
    pitch: 0,
    bank: 0,
  }
}

export function clearPath(from, to) {
  const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)
  if (length > 360) return false
  const steps = Math.max(1, Math.ceil(length))
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    if (
      blocked(
        MathUtils.lerp(from.x, to.x, t),
        MathUtils.lerp(from.y, to.y, t),
        MathUtils.lerp(from.z, to.z, t),
      )
    )
      return false
  }
  return true
}

// On wide displays, face the three signs and leave room for the name.
export function homeView(aspect) {
  return aspect > 1.2 ? { x: 36, y: 156, z: 354, yaw: 0.38 } : route(0)
}

function pose({ x, y, z, yaw, pitch, bank }) {
  return { x, y, z, yaw, pitch, bank }
}
export function cameraGuide() {
  let previous = -1,
    wasHome = false,
    ratio = 0,
    current,
    start,
    end,
    elapsed = 0,
    duration = 0
  function guide(pilot, index, aspect, dt, home = false) {
    const launchingTour = wasHome && !home && pilot.mode === 'tour'
    wasHome = home
    if (home) Object.assign(pilot, homeView(aspect))
    if (launchingTour || index !== previous || (index >= 0 && ratio !== aspect)) {
      start = pose(current ?? pilot)
      end = index < 0 ? pose(pilot) : arrival(index, aspect)
      const turn = end.yaw - start.yaw
      end.yaw = start.yaw + Math.atan2(Math.sin(turn), Math.cos(turn))
      // From arbitrary free flight, cut to a clear view instead of moving
      // through a building. Reduced motion always uses direct cuts.
      duration = !pilot.reducedMotion && clearPath(start, end) ? 1.18 : 0
      elapsed = 0
      previous = index
      ratio = aspect
    }
    if (elapsed < duration) {
      elapsed += dt
      const t = MathUtils.smootherstep(elapsed, 0, duration)
      current = {}
      for (const key of Object.keys(end)) current[key] = MathUtils.lerp(start[key], end[key], t)
    } else current = index >= 0 ? end : home ? pose(pilot) : pilot
    return current
  }

  // A flight input can interrupt either leg of a camera move. Start from
  // the last rendered pose, retaining the input and discarding tour inertia.
  guide.takeControl = (pilot) => {
    if (!current || (previous < 0 && elapsed >= duration)) return
    Object.assign(pilot, pose(current), { mode: 'manual', speed: 0, climb: 0, warning: false })
    pilot.v.setScalar(0)
    previous = -1
    wasHome = false
    duration = elapsed = 0
    current = pilot
  }
  return guide
}

// Test only the six displays. The view may be moving while the pointer is
// down, so require the same display on press and release.
export function displayPicker(world, camera, canvas) {
  const ray = new Raycaster()
  const cursor = new Vector2()
  const boards = world.root.children.filter((o) => o.material?.name === 'Display')
  const pilotPoint = new Vector2()
  let pressed = null
  function hit(event, focused) {
    const rect = canvas.getBoundingClientRect()
    cursor.set(
      (2 * (event.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (event.clientY - rect.top)) / rect.height,
    )
    if (!focused && (cursor.y < -0.68 || Math.abs(cursor.x) > 0.96)) return null
    ray.setFromCamera(cursor, camera)
    const item = ray.intersectObjects(boards, false)[0]
    if (!item || item.distance > 450) return null
    // Skip signs obscured by a solid part of the district.
    const p = ray.ray.origin,
      d = ray.ray.direction
    for (let s = 6; s < item.distance - 9; s += 5) {
      if (blocked(p.x + d.x * s, p.y + d.y * s, p.z + d.z * s)) return null
    }
    return item
  }
  return {
    reading() {
      const { left, top, width, height } = canvas.getBoundingClientRect()
      return hit({ clientX: left + width / 2, clientY: top + height / 2 })?.distance < 95
    },
    down(e, focused) {
      pilotPoint.set(e.clientX, e.clientY)
      pressed = hit(e, focused)
    },
    move(e, focused) {
      if (e.buttons || e.pointerType === 'touch') return
      const item = hit(e, focused)
      canvas.style.cursor =
        item && (!focused || (item.object.userData.destination === 2 && contactAction(item.uv)))
          ? 'pointer'
          : ''
    },
    up(e, focused) {
      const board = pressed
      const item = hit(e, focused)
      pressed = null
      if (
        !board ||
        Math.hypot(e.clientX - pilotPoint.x, e.clientY - pilotPoint.y) > 6 ||
        board.object !== item?.object
      )
        return
      const action =
        focused && item.object.userData.destination === 2 ? contactAction(item.uv) : undefined
      return {
        id: item.object.userData.board,
        action: action === contactAction(board.uv) ? action : undefined,
      }
    },
  }
}
