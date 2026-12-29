import { Box3, DynamicDrawUsage, Frustum, Matrix4, Sphere, Vector3 } from 'three'

// Limit the 3D buffer even when a large display already exceeds the
// pixel budget at 1x. HTML instruments remain at native resolution.
export function scenePixelRatio(width, height, density, compact) {
  const budget = compact ? 1_200_000 : 5_200_000
  return Math.min(density, 1.55, Math.sqrt(budget / Math.max(1, width * height)))
}

export function flightResolution(pixelRatio, glow, scale, focused) {
  if (focused) return pixelRatio
  return (glow ? pixelRatio : Math.min(pixelRatio, 1)) * scale
}

// The exterior glass and lights stay at every distance. Only secondary
// details that disappear in the haze switch off at the far level of detail.
const distanceLimits = new Map([
  ['Halo / Ribs', 610],
  ['Relay / Ribs', 620],
  ['Skybridge / Lamp', 620],
  ['Tower entrances', 490],
  ['Transit shelters', 390],
  ['Street trees', 515],
  ['Streetlights', 615],
  ['Lamp mist', 300],
  ['Road traffic', 610],
  ['Headlights', 610],
])

// TubeGeometry lays out each section consecutively. A single draw can
// skip the invisible prefix and suffix without splitting the curved rail.
function railFilter(geometry) {
  const { radialSegments, tubularSegments } = geometry.parameters
  const stride = radialSegments + 1
  const sections = []
  const vertex = new Vector3()
  for (let start = 0; start < tubularSegments; start += 6) {
    const end = Math.min(start + 6, tubularSegments)
    const box = new Box3()
    for (let i = start * stride; i < (end + 1) * stride; i++) {
      box.expandByPoint(vertex.fromBufferAttribute(geometry.attributes.position, i))
    }
    sections.push({ box, start, end })
  }
  return (frustum) => {
    let first = 0
    let last = sections.length - 1
    while (first <= last && !frustum.intersectsBox(sections[first].box)) first++
    while (last > first && !frustum.intersectsBox(sections[last].box)) last--
    const indices = radialSegments * 6
    if (first > last) geometry.setDrawRange(0, 0)
    else {
      geometry.setDrawRange(
        sections[first].start * indices,
        (sections[last].end - sections[first].start) * indices,
      )
    }
  }
}

function batchFilter(mesh) {
  const dynamic = mesh.userData.moving
  const matrix = new Matrix4()
  let lastVersion = -1
  const { instanceMatrix, instanceColor, geometry } = mesh
  const streamed = mesh.userData.streamed
  const count = instanceMatrix.count
  const matrices = instanceMatrix.array
  const originals = dynamic ? matrices : matrices.slice()
  const colors = streamed ? null : instanceColor?.array.slice()
  const ids = Int32Array.from({ length: count }, (_, i) => i)
  const limit = distanceLimits.get(mesh.name) ?? Infinity
  const farRings = mesh.name === 'Distant rings'
  const rings = farRings || mesh.name === 'Close rings'
  const lastVisible = new Uint8Array(count)
  const sphere = new Sphere()
  const point = new Vector3()
  geometry.computeBoundingBox()
  const bounds = dynamic
    ? null
    : Array.from({ length: count }, (_, i) => {
        matrix.fromArray(originals, i * 16)
        return new Box3().copy(geometry.boundingBox).applyMatrix4(matrix).expandByScalar(0.5)
      })
  // The shared centre of an instanced batch moves as we compact its rows.
  // Disable Three's cached group bounds in favour of the per-row test below.
  mesh.frustumCulled = false
  instanceMatrix.setUsage(DynamicDrawUsage)
  instanceColor?.setUsage(DynamicDrawUsage)
  return (frustum, eye, economy) => {
    // A hidden simulation may not have replenished its source rows.
    if (dynamic && lastVersion === instanceMatrix.version) return
    lastVersion = instanceMatrix.version
    let n = 0,
      dirty = false
    // Streamed traffic rebuilds both transforms and paint rows per LOD.
    const rows = streamed ? mesh.count : count
    const range = economy && mesh.name !== 'Lamp mist' ? limit * 0.72 : limit
    for (let i = 0; i < rows; i++) {
      const offset = i * 16
      if (rings) {
        // Classify before frustum rejection so both levels retain the
        // same hysteresis history even while a ring is behind the pilot.
        point.fromArray(originals, offset + 12)
        const radius = (economy ? 120 : 190) + 22 * lastVisible[i]
        const near = point.distanceToSquared(eye) < radius * radius
        lastVisible[i] = near ? 1 : 0
        if (near === farRings) continue
      }
      if (dynamic) {
        // Animated writers repopulate every source row before this pass.
        sphere.center.fromArray(matrices, offset + 12)
        sphere.radius = mesh.userData.radius
        if (!frustum.intersectsSphere(sphere)) continue
      } else if (!frustum.intersectsBox(bounds[i])) continue
      if (limit !== Infinity) {
        point.fromArray(originals, offset + 12)
        const max = range + (lastVisible[i] ? 22 : 0)
        lastVisible[i] = point.distanceToSquared(eye) < max * max ? 1 : 0
        if (!lastVisible[i]) continue
      }
      if (ids[n] !== i) {
        ids[n] = i
        dirty = true
        if (!dynamic) matrices.set(originals.subarray(offset, offset + 16), n * 16)
        if (colors) instanceColor.array.set(colors.subarray(i * 3, i * 3 + 3), n * 3)
      }
      if (dynamic && i !== n) {
        matrices.copyWithin(n * 16, offset, offset + 16)
        if (streamed) instanceColor.array.copyWithin(n * 3, i * 3, i * 3 + 3)
      }
      n++
    }
    mesh.count = n
    if (dirty) {
      if (!dynamic) instanceMatrix.needsUpdate = true
      if (colors) instanceColor.needsUpdate = true
    }
  }
}

export function visibility(...roots) {
  const frustum = new Frustum()
  const pv = new Matrix4(),
    last = new Matrix4()
  const fixed = [],
    moving = [],
    followers = []
  const shared = new Map()
  let previousEconomy
  for (const root of roots)
    root.traverse((mesh) => {
      if (mesh.name === 'Rail tube') fixed.push(railFilter(mesh.geometry))
      if (!mesh.isInstancedMesh) return
      const leader = shared.get(mesh.instanceMatrix)
      if (leader) {
        followers.push({ mesh, leader })
        return
      }
      shared.set(mesh.instanceMatrix, mesh)
      const filter = batchFilter(mesh)
      if (mesh.userData.moving) moving.push({ mesh, filter })
      else fixed.push(filter)
    })
  return (camera, economy = false) => {
    camera.updateMatrixWorld()
    pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (!pv.equals(last) || previousEconomy !== economy) {
      frustum.setFromProjectionMatrix(pv)
      for (const filter of fixed) filter(frustum, camera.position, economy)
      last.copy(pv)
      previousEconomy = economy
    }
    for (const { mesh, filter } of moving) {
      if (mesh.visible && mesh.parent.visible) filter(frustum, camera.position, economy)
    }
    for (const { mesh, leader } of followers) mesh.count = leader.count
  }
}

// Measure sustained frame time. Ignore background tabs, shader warmup and
// isolated hitches. A longer recovery window avoids repeated canvas resizes.
export function resolutionGovernor() {
  let elapsed = 0,
    frames = 0,
    slow = 0,
    fast = 0,
    scale = 1,
    warmup = 2,
    stalls = 0
  return (delta) => {
    if (delta <= 0 || delta > 0.5) return scale
    // Ignore one long frame, but include repeated 2–5 FPS frames so
    // even severely GPU-bound devices can exit the full-quality mode.
    stalls = delta > 0.2 ? stalls + 1 : 0
    if (stalls === 1) return scale
    if (warmup > 0) {
      warmup -= delta
      return scale
    }
    elapsed += delta
    frames++
    if (elapsed < 1) return scale
    const fps = frames / elapsed
    frames = elapsed = 0
    slow = fps < 46 ? slow + 1 : 0
    fast = fps > 56 ? fast + 1 : 0
    if (slow >= 2 || fast >= 8) {
      const reduction = fps < 24 ? 0.24 : 0.12
      const target = Math.round(100 * (scale + (slow >= 2 ? -reduction : 0.06)))
      const next = Math.max(64, Math.min(100, target)) / 100
      slow = fast = 0
      if (scale !== next) warmup = 1
      scale = next
    }
    return scale
  }
}
