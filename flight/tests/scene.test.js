import {
  arrival,
  cameraGuide,
  clearPath,
  destinations,
  displayPicker,
  homeView,
} from '../src/destinations.js'
import { compressDistrict } from '../pack.mjs'
import { decodeDistrict } from '../src/districtLoader.js'
import { flightResolution, resolutionGovernor, scenePixelRatio, visibility } from '../src/performance.js'
import test from 'node:test'
import { isDeepStrictEqual } from 'node:util'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Frustum, Matrix4, Vector3, Box3, PerspectiveCamera } from 'three'
import { avenues, streets } from '../src/streets.js'
import { bakeLight } from '../src/lighting.js'
import { noiseMap } from '../src/atmosphere.js'
import { createLook } from '../src/look.js'
import { district } from '../src/city.js'
import {
  signs,
  newPilot,
  boulevardPilot,
  step,
  manual,
  blocked,
  rail,
  buildings,
  bridges,
  landmarkStyles,
  insideBridge,
  release,
} from '../src/world.js'

test('tour completes a full circuit without entering a collision volume', () => {
  const p = newPilot()
  for (let i = 0; i < 4800; i++) {
    step(p, 1 / 60)
    assert.ok(!blocked(p.x, p.y, p.z))
  }
  assert.ok(p.distance > 1650)
})
test('manual flight, inertial braking and boost', () => {
  const p = newPilot()
  manual(p)
  p.pitch = 0
  p.keys.add('KeyW')
  for (let i = 0; i < 60; i++) step(p, 1 / 60)
  assert.ok(p.z < 300 && p.speed > 35)
  p.keys.add('ShiftLeft')
  for (let i = 0; i < 60; i++) step(p, 1 / 60)
  assert.ok(p.speed > 81)
  release(p)
  for (let i = 0; i < 120; i++) step(p, 1 / 60)
  assert.ok(p.speed < 0.1)
})
test('boost cannot tunnel through tower, railway, or ceiling', () => {
  for (const [x, y, z, key] of [
    [36, 160, 206, 'KeyD'],
    [rail(0).x, 146, 0, 'KeyQ'],
    [0, 380, 0, 'Space'],
  ]) {
    const p = Object.assign(newPilot(), { x, y, z })
    manual(p)
    p.keys.add('ShiftLeft')
    p.keys.add(key)
    for (let i = 0; i < 35; i++) {
      step(p, 0.08)
      assert.ok(!blocked(p.x, p.y, p.z))
    }
    assert.equal(p.warning, true)
  }
})
test('skybridges stop boosted flight while leaving space above and below', () => {
  assert.equal(bridges.length, 4)
  for (const { x, y, z } of bridges) {
    assert.ok(blocked(x, y, z))
    assert.ok(!blocked(x, y - 12, z))
    assert.ok(!blocked(x, y + 15, z))
    const p = Object.assign(newPilot(), { x, y, z: z + 22, pitch: 0 })
    manual(p)
    p.keys.add('ShiftLeft')
    p.keys.add('KeyW')
    for (let i = 0; i < 12; i++) step(p, 0.08)
    assert.ok(p.warning && p.z > z + 6.7 && !blocked(p.x, p.y, p.z))
  }
})

async function loadDistrict(t) {
  // No GPU required. Only stub out the canvas used for painting textures.
  const paint = new Proxy(
    {},
    { get: (_, k) => (String(k).includes('Gradient') ? () => ({ addColorStop() {} }) : () => {}) },
  )
  globalThis.document = { createElement: () => ({ getContext: () => paint }) }
  t.after(() => delete globalThis.document)
  const file = await readFile(new URL('../models/district.glb', import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '')
  return scene
}
test('Blender assets load, instance and animate in Three.js', async (t) => {
  const scene = await loadDistrict(t)
  for (const name of ['Fork', 'Halo', 'Relay', ...landmarkStyles, 'Cabin', 'Skimmer']) {
    const asset = scene.getObjectByName(name)
    assert.ok(asset)
    const size = new Box3().setFromObject(asset).getSize(new Vector3())
    if (name === 'Cabin') assert.ok(size.x > 2 && size.z < 0.2 && size.y > 1)
    else if (name === 'Skimmer') assert.ok(size.x > 4 && size.z > 5 && size.y < 2)
    else assert.ok(size.y > 200 && size.y < 245 && size.x < 70)
  }
  const world = district(scene)
  const camera = new PerspectiveCamera()
  camera.position.set(36, 168, 325)
  for (const sec of [0, 1, 15, 55, 90]) world.update(sec, camera)
  let triangles = 0,
    calls = 0
  world.root.traverse((mesh) => {
    if (!mesh.isMesh) return
    assert.ok(mesh.material)
    if (mesh.isInstancedMesh) assert.ok(mesh.instanceMatrix.array.every(Number.isFinite))
    triangles +=
      ((mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3) *
      (mesh.count ?? 1)
    calls++
  })
  assert.equal(buildings.length, 96)
  assert.equal(buildings.filter((b) => landmarkStyles.includes(b.style)).length, 12)
  assert.ok(calls < 150 && triangles < 500000)
  t.diagnostic(`${calls} world meshes, ${triangles} triangles before culling`)
})

test('collision bounds contain every instanced bridge deck, truss and cable', async (t) => {
  const { root } = district(await loadDistrict(t))
  const transform = new Matrix4()
  const pos = new Vector3()
  const batches = root.children.filter((m) => m.name.startsWith('Skybridge / '))
  assert.ok(batches.length > 0)
  for (const batch of batches) {
    const points = batch.geometry.attributes.position
    assert.equal(batch.count, bridges.length)
    bridges.forEach((bridge, index) => {
      batch.getMatrixAt(index, transform)
      for (let j = 0; j < points.count; j++) {
        pos.fromBufferAttribute(points, j).applyMatrix4(transform)
        assert.ok(insideBridge(bridge, pos.x, pos.y, pos.z))
      }
    })
  }
})

test('boulevard view and all avenue centerlines are clear for low flight', () => {
  const p = boulevardPilot()
  assert.equal(p.mode, 'manual')
  assert.ok(avenues.includes(p.x))
  assert.equal(p.speed, 0)
  for (const x of avenues)
    for (let z = -510; z <= 510; z++) {
      assert.ok(!blocked(x, p.y, z), 'blocked at ' + [x, p.y, z])
    }
})

test('weather and lunar detail share a repeatable texture with the surface grain', (t) => {
  const map = noiseMap()
  const copy = noiseMap()
  t.after(() => {
    map.dispose()
    copy.dispose()
  })
  const { width, height, data } = map.image
  assert.equal(data.length, width * height * 4)
  assert.deepEqual(data, copy.image.data)
  // The cloud fields must stay smooth at the repeat seam as they drift.
  for (const channel of [1, 2]) {
    let seam = 0
    for (let i = 0; i < width; i++) {
      const x = 4 * i + channel
      const y = 4 * i * width + channel
      seam += Math.abs(data[x] - data[x + 4 * width * (height - 1)])
      seam += Math.abs(data[y] - data[y + 4 * (width - 1)])
    }
    assert.ok(seam / (width + height) < 12)
  }
  for (const channel of [0, 1, 2, 3]) {
    const values = new Set()
    for (let i = channel; i < data.length; i += 4) values.add(data[i])
    assert.ok(values.size > 100)
  }
})

test('lighting volume transmits moonlight over roofs and shades streets and rail supports', () => {
  const map = bakeLight([])
  const { width, height, depth, data } = map.image
  assert.ok(map.isData3DTexture)
  assert.equal(data.length, width * height * depth * 4)
  const lightAt = (x, y, z) => {
    const offset =
      4 *
      ((Math.floor(y / 6) * height + Math.floor(z / 8 + height / 2)) * width +
        Math.floor(x / 8 + width / 2))
    return data.slice(offset, offset + 4)
  }
  assert.equal(lightAt(62, 414, 315)[1], 255)
  assert.ok(lightAt(62, 3, 315)[1] < 240)
  assert.ok(lightAt(-69, 161, 189)[2] > 150)
  assert.ok(lightAt(65, 164, 217)[3] > 150)
  const p = rail(180)
  assert.ok(lightAt(p.x, p.y - 12, p.z + 18)[1] < 120)
  assert.ok(lightAt(p.x, p.y + 12, p.z)[1] > 240)
  assert.ok(lightAt(p.x - 10, p.y, p.z)[3] > lightAt(p.x - 40, p.y, p.z)[3] + 100)
  map.dispose()
})

test('cars and lights travel together, stay on the road and wrap in both directions', async (t) => {
  const root = await loadDistrict(t)
  const street = streets(root)
  const cars = root.getObjectByName('Road traffic')
  const lamps = root.getObjectByName('Headlights')
  const posts = root.getObjectByName('Streetlights')
  const mist = root.getObjectByName('Lamp mist')
  assert.deepEqual(mist.instanceMatrix.array, posts.instanceMatrix.array)
  assert.equal(mist.geometry.index.count, 6)
  assert.equal(cars.count, 320)
  assert.equal(cars.instanceMatrix, lamps.instanceMatrix)
  const m = new Matrix4(),
    pos = new Vector3()
  const start = []
  for (const time of [0, 1, 80, 425]) {
    street.update(time)
    for (let i = 0; i < cars.count; i++) {
      cars.getMatrixAt(i, m)
      pos.setFromMatrixPosition(m)
      const center = avenues.find((x) => Math.abs(x - pos.x) < 6)
      assert.ok(center)
      assert.ok(pos.z >= -572 && pos.z < 520)
      if (time === 0) start.push(pos.clone())
      if (time === 1) {
        const dz = pos.z - start[i].z
        assert.ok((pos.x - center) * dz < 0 || Math.abs(dz) > 1000)
      }
      assert.ok(
        !buildings.some(
          (b) => Math.abs(b.z - pos.z) < 32 * b.w + 2.4 && Math.abs(b.x - pos.x) < 33.25 * b.w + 1,
        ),
      )
    }
  }
  street.dispose()
  assert.equal(root.getObjectByName('Boulevards'), undefined)
})

test('lighting comparison swaps geometry and materials without restarting the simulation', async (t) => {
  const scene = await loadDistrict(t)
  const world = district(scene)
  const cabin = scene.getObjectByName('Cabin').clone()
  const look = createLook(world, cabin, 128)
  t.after(() => look.dispose())
  const background = world.root.getObjectByName('Background')
  const original = background.material
  const traffic = world.vehicles.children.find((child) => child.name === 'Simple')
  const camera = new PerspectiveCamera()
  camera.position.set(36, 168, 325)
  const start = camera.position.clone()
  for (const active of [true, false, true, false]) {
    look.select(active)
    world.update(14, camera)
    assert.equal(traffic.visible, !active)
    assert.equal(world.taxis.visible, active)
    assert.equal(look.rig.visible, active)
    assert.equal(background.material !== original, active)
    assert.deepEqual(camera.position, start)
    if (active) {
      assert.ok(background.material.uniforms.skyline.value.isCubeTexture)
      assert.equal(world.taxis.children.length, 3)
      const [near, far, lights] = world.taxis.children
      assert.equal(near.count + far.count, 90)
      assert.ok(lights.count > 0 && lights.count <= 90)
      assert.equal(near.material, far.material)
      assert.ok(near.material.isMeshStandardMaterial)
      for (const part of world.taxis.children) {
        assert.equal(part.instanceMatrix.count, 90)
        assert.ok(part.instanceMatrix.array.every(Number.isFinite))
      }
      let triangles = 0,
        calls = 0
      for (const group of [world.root, look.rig, cabin])
        group.traverseVisible((mesh) => {
          if (!mesh.isMesh) return
          calls++
          triangles +=
            ((mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) / 3) *
            (mesh.count ?? 1)
        })
      t.diagnostic(`Cinematic scene uses ${calls} meshes and ${triangles} triangles`)
      assert.ok(calls < 150 && triangles < 500000)
    }
  }
})

test('packed Blender model keeps geometry, hierarchy and material slots', async (t) => {
  const bytes = await readFile(new URL('../models/district.glb', import.meta.url))
  const packed = await compressDistrict(bytes)
  assert.ok(packed.length < bytes.length * 0.12)
  assert.ok(packed.length <= 180000, 'District exceeds 180 KB transfer budget')
  t.diagnostic(`Packed district: ${packed.length} bytes`)
  const source = (await decodeDistrict(bytes)).scene
  const output = (await decodeDistrict(packed)).scene
  const parts = (root) => {
    const data = []
    root.traverse((m) => {
      if (m.isMesh) data.push(m)
    })
    return data
  }
  const before = parts(source),
    after = parts(output)
  assert.equal(after.length, before.length)
  let maxError = 0
  before.forEach((mesh, i) => {
    const m = after[i]
    assert.equal(m.parent.name, mesh.parent.name)
    assert.equal(m.material.name, mesh.material.name)
    assert.equal(m.geometry.index.count, mesh.geometry.index.count)
    const a = mesh.geometry.attributes.position,
      b = m.geometry.attributes.position
    assert.equal(b.count, a.count)
    if (m.material.name === 'Glass') {
      assert.ok(m.geometry.attributes.uv)
      assert.deepEqual(m.geometry.attributes.uv.array, mesh.geometry.attributes.uv.array)
    } else {
      assert.equal(m.geometry.attributes.uv, undefined)
    }
    if (['Cabin', 'Skimmer'].includes(m.parent.name)) assert.deepEqual(b.array, a.array)
    for (let j = 0; j < a.count; j++)
      for (let k = 0; k < 3; k++) {
        maxError = Math.max(maxError, Math.abs(a.getComponent(j, k) - b.getComponent(j, k)))
      }
  })
  assert.ok(maxError <= 0.0005, 'Maximum vertex error ' + maxError)
})

test('landmarks share the interior atlas and stay inside their flight bounds', async (t) => {
  const scene = await loadDistrict(t)
  const world = district(scene)
  const look = createLook(world, scene.getObjectByName('Cabin').clone(), 128)
  t.after(() => look.dispose())
  look.select(true)
  const office = world.root.getObjectByName('WestLoop / Glass').material
  const apartment = world.root.getObjectByName('Lakeshore / Glass').material
  assert.equal(apartment.defines.BALCONIES, 1)
  assert.equal(office.defines.BALCONIES, undefined)
  assert.equal(apartment.uniforms.rooms.value, office.uniforms.rooms.value)
  for (const style of new Set(buildings.map((b) => b.style))) {
    const bounds = new Box3().setFromObject(scene.getObjectByName(style))
    for (const point of [bounds.min, bounds.max]) {
      assert.ok(Math.abs(point.x) <= 35 && Math.abs(point.z) <= 33, style)
      assert.ok(point.y <= 244, style)
    }
  }
})

// Match each visible light to its aircraft after both distance selection
// and frustum compaction. A paint mismatch changes the engine color.
function verifyFleet(world, camera) {
  const [near, far, lights] = world.taxis.children
  const transform = new Matrix4()
  const position = new Vector3()
  const expected = new Map()
  function key(mesh, i) {
    mesh.getMatrixAt(i, transform)
    position.setFromMatrixPosition(transform)
    return transform.elements.join(',')
  }
  function paint(mesh, i) {
    return mesh.instanceColor.array.slice(i * 3, i * 3 + 3)
  }
  for (const mesh of [near, far]) {
    for (let i = 0; i < mesh.count; i++) {
      const id = key(mesh, i)
      const distance = position.distanceTo(camera.position)
      assert.ok(mesh === near ? distance <= 136.001 : distance >= 115.999)
      assert.ok(!expected.has(id), 'duplicate aircraft')
      if (distance < 670) expected.set(id, paint(mesh, i))
    }
  }
  for (let i = 0; i < lights.count; i++) {
    const id = key(lights, i)
    assert.deepEqual(paint(lights, i), expected.get(id))
    expected.delete(id)
  }
  assert.equal(expected.size, 0)
}

test('air traffic changes detail without dropping contacts or detaching lights', async (t) => {
  const world = district(await loadDistrict(t))
  world.taxis.visible = true
  const [near, far, lights] = world.taxis.children
  assert.ok(near.geometry.index.count / 3 < 2500 && far.geometry.index.count / 3 < 500)
  const camera = new PerspectiveCamera(67, 2, .075, 2200)
  const cull = visibility(world.taxis)
  const target = world.contacts[0]
  world.update(4, camera)
  for (const [z, detailed] of [[70,true],[126,true],[145,false],[125,false],[102,true]]) {
    camera.position.copy(target)
    camera.position.z += z
    world.update(4, camera)
    assert.equal(near.count + far.count, 90)
    cull(camera)
    verifyFleet(world, camera)
    const selected = detailed ? near : far
    const pos = new Vector3().fromArray(selected.instanceMatrix.array, 12)
    assert.ok(selected.count && pos.distanceTo(target) < .001)
  }
  let peak = 0
  for (let time = 0; time < 90; time += .5) {
    world.update(time, camera)
    assert.equal(near.count + far.count, world.contacts.length)
    assert.equal(lights.material.uniforms.flightClock.value, time)
    const cost = world.taxis.children.reduce((sum, m) => sum + m.count * m.geometry.index.count/3, 0)
    peak = Math.max(peak, cost)
    cull(camera)
    verifyFleet(world, camera)
  }
  t.diagnostic(`Peak sampled fleet cost before frustum culling: ${peak} triangles`)
  assert.ok(peak < 60000)
})

test('view culling restores instance transforms, lights and colors after turning around', async (t) => {
  const scene = await loadDistrict(t)
  const world = district(scene)
  const street = streets(world.root)
  t.after(() => street.dispose())
  world.taxis.visible = true
  for (const part of world.vehicles.children) if (part.name === 'Simple') part.visible = false
  const cull = visibility(world.root)
  const camera = new PerspectiveCamera(67, 2, 0.075, 2200)
  const original = world.root.getObjectByName('Background').count
  const sample = (p, yaw) => {
    camera.position.set(p.x, p.y, p.z)
    camera.rotation.set(p.pitch, yaw, 0, 'YXZ')
    world.update(2, camera)
    street.update(2)
    cull(camera)
    let total = 0
    const state = []
    world.root.traverseVisible((mesh) => {
      if (!mesh.isInstancedMesh || !mesh.count) return
      total +=
        (mesh.count * (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count)) / 3
      state.push([
        mesh.name,
        mesh.instanceMatrix.array.slice(0, mesh.count * 16),
        mesh.instanceColor?.array.slice(0, mesh.count * 3),
      ])
    })
    assert.ok(total < 345000)
    assert.ok(world.root.getObjectByName('Background').count < original)
    verifyFleet(world, camera)
    return state
  }
  const start = sample(newPilot(), 0)
  sample(newPilot(), Math.PI)
  const again = sample(newPilot(), 0)
  assert.equal(again.length, start.length)
  for (const [i, part] of start.entries()) {
    assert.ok(isDeepStrictEqual(part, again[i]), 'Mismatched batch ' + i + ' ' + part[0])
  }
  sample(boulevardPilot(), 0)
})

test('rail culling preserves visible sections and assigns each ring to exactly one level', async (t) => {
  const world = district(await loadDistrict(t))
  const cull = visibility(world.root)
  const camera = new PerspectiveCamera(67, 390 / 844, 0.075, 2200)
  const tubes = world.root.children.filter((m) => m.name === 'Rail tube')
  const near = world.root.getObjectByName('Close rings')
  const far = world.root.getObjectByName('Distant rings')
  const centers = Array.from({ length: near.count }, (_, i) =>
    new Vector3().fromArray(near.instanceMatrix.array, 16 * i + 12),
  )
  assert.equal(tubes.length, 7)
  assert.equal(centers.length, 77)
  const frustum = new Frustum()
  function sample(pose, economy) {
    camera.position.copy(pose)
    camera.rotation.set(pose.pitch, pose.yaw, 0, 'YXZ')
    cull(camera, economy)
    frustum.setFromProjectionMatrix(
      new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    const seen = new Set()
    let triangles = 0
    for (const batch of [near, far]) {
      const light = world.root.getObjectByName(batch.name + ' / Light')
      assert.equal(batch.instanceMatrix, light.instanceMatrix)
      assert.equal(batch.count, light.count)
      triangles += (batch.count * (batch.geometry.index.count + light.geometry.index.count)) / 3
      for (let i = 0; i < batch.count; i++) {
        const z = batch.instanceMatrix.array[16 * i + 14]
        assert.ok(!seen.has(z), 'duplicate ring at ' + z)
        seen.add(z)
      }
    }
    for (const center of centers) {
      if (frustum.containsPoint(center)) assert.ok(seen.has(center.z), 'missing ring at ' + center.z)
    }

    const vertex = new Vector3()
    for (const { geometry } of tubes) {
      const { start, count } = geometry.drawRange
      assert.ok(start >= 0 && start + count <= geometry.index.count)
      triangles += count / 3
      // Every triangle touching a vertex inside the view must be submitted.
      for (let i = 0; i < geometry.index.count; i++) {
        if (i >= start && i < start + count) continue
        vertex.fromBufferAttribute(geometry.attributes.position, geometry.index.getX(i))
        assert.ok(!frustum.containsPoint(vertex))
      }
    }
    return triangles
  }

  const p = newPilot()
  const full = sample(p, false)
  const compact = sample(p, true)
  assert.ok(compact < full)
  const boulevard = sample(boulevardPilot(), true)
  assert.ok(boulevard < 29000)
  assert.equal(sample({ ...p, yaw: -Math.PI / 2, x: 300, pitch: 0 }, false), 0)
  sample({ ...p, yaw: Math.PI }, true)
  assert.equal(sample(p, false), full)
  t.diagnostic(`Portrait rail triangles: ${compact} opening, ${boulevard} boulevard`)
})

test('pixel budgets survive rotation and billboard focus bypasses flight scaling', () => {
  const mobile = scenePixelRatio(390, 844, 3, true)
  assert.equal(mobile, 1.55)
  assert.equal(scenePixelRatio(844, 390, 3, true), mobile)
  assert.equal(flightResolution(mobile, false, 0.64, false), 0.64)
  assert.equal(flightResolution(mobile, true, 0.64, false), mobile * 0.64)
  assert.equal(flightResolution(mobile, false, 0.64, true), mobile)
  for (const [compact, budget] of [[true, 1200000], [false, 5200000]]) {
    const ratio = scenePixelRatio(3840, 2160, 1, compact)
    assert.ok(3840 * 2160 * ratio ** 2 <= budget + 1)
    assert.equal(flightResolution(ratio, false, 1, false), ratio)
  }
})

test('repeated severe stalls activate lighter rendering while a single hitch is ignored', () => {
  const adapt = resolutionGovernor()
  for (let i = 0; i < 180; i++) adapt(1 / 60)
  assert.equal(adapt(0.45), 1)
  for (let i = 0; i < 120; i++) assert.equal(adapt(1 / 60), 1)
  for (let i = 0; i < 12; i++) adapt(0.25)
  assert.ok(adapt(0.25) <= 0.76)
})

test('adaptive resolution ignores isolated stutters, scales down, then recovers slowly', () => {
  const adapt = resolutionGovernor()
  const run = (fps, seconds) => {
    let scale
    for (let i = 0; i < fps * seconds; i++) scale = adapt(1 / fps)
    return scale
  }
  assert.equal(run(60, 3), 1)
  assert.equal(adapt(1.5), 1)
  assert.equal(run(25, 1), 1)
  assert.ok(run(25, 3) < 1)
  assert.equal(run(25, 20), 0.64)
  assert.equal(run(60, 5), 0.64)
  assert.equal(run(60, 70), 1)
})

test('steering banks and settles, reduced motion skips roll and steering lag', () => {
  const p = newPilot()
  manual(p)
  p.dragYaw = 0.18
  p.keys.add('KeyE')
  step(p, 0.03)
  assert.ok(p.yaw > 0 && p.yaw < 0.18 && p.bank > 0 && p.climb > 0)
  p.keys.clear()
  for (let i = 0; i < 150; i++) step(p, 1 / 60)
  assert.ok(Math.abs(p.yaw - 0.18) < 0.0001 && Math.abs(p.bank) < 0.001 && p.climb < 0.001)
  p.reducedMotion = true
  p.dragYaw = 0.5
  step(p, 0.02)
  assert.equal(p.bank, 0)
  assert.ok(Math.abs(p.yaw - 0.68) < 0.0001)
})

test('every destination opens from its visible billboard and ignores steering drags', async (t) => {
  const world = district(await loadDistrict(t))
  world.root.updateMatrixWorld(true)
  const boards = world.root.children.filter((o) => o.material?.name === 'Display')
  assert.equal(boards.length, 6)
  const camera = new PerspectiveCamera(67, 16 / 9, 0.075, 2200)
  const picker = displayPicker(world, camera, {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1440, height: 810 }),
  })
  const home = Object.assign(newPilot(), homeView(camera.aspect))
  function aim(view) {
    camera.position.set(view.x, view.y, view.z)
    camera.rotation.set(view.pitch, view.yaw, view.bank, 'YXZ')
    camera.updateMatrixWorld()
  }
  for (const [i, d] of destinations.entries()) {
    aim(home)
    const point = boards[i].position.clone().project(camera)
    assert.ok(point.x > -0.3 && point.x < 0.86 && Math.abs(point.y) < 0.35, d.label)
    const event = { clientX: (point.x + 1) * 720, clientY: (1 - point.y) * 405 }
    picker.down(event)
    assert.equal(picker.up(event)?.id, i, d.label)
    picker.down(event)
    assert.equal(picker.up({ ...event, clientX: event.clientX + 12 }), undefined)
    const target = arrival(i, camera.aspect)
    assert.ok(clearPath(home, target), d.label)
    aim(target)
    const framed = boards[i].position.clone().project(camera)
    assert.ok(Math.hypot(framed.x, framed.y) < 1e-6, d.label)
  }
  // Repeat signs along the route must focus in place, too.
  for (const [id, board] of boards.entries()) {
    assert.equal(board.material.map, boards[signs[id][4]].material.map)
    for (const aspect of [16 / 9, 1, 390 / 844]) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
      const view = arrival(id, aspect)
      assert.ok(!blocked(view.x, view.y, view.z))
      aim(view)
      for (const x of [-0.5, 0.5])
        for (const y of [-0.5, 0.5]) {
          const corner = new Vector3(x * signs[id][5], y * signs[id][6], 0)
            .applyMatrix4(board.matrixWorld)
            .project(camera)
          assert.ok(Math.abs(corner.x) <= 0.941 && Math.abs(corner.y) <= 0.911)
        }
      const middle = { clientX: 720, clientY: 405 }
      assert.ok(picker.reading())
      picker.down(middle)
      assert.equal(picker.up(middle)?.id, id)
      if (board.userData.destination === 2) {
        for (const [y, protocol] of [
          [960, 'mailto:'],
          [1200, 'https:'],
        ]) {
          const point = new Vector3(0, (0.5 - y / 1536) * signs[id][6], 0)
            .applyMatrix4(board.matrixWorld)
            .project(camera)
          const tap = { clientX: 720, clientY: (1 - point.y) * 405 }
          picker.down(tap)
          assert.equal(picker.up(tap)?.action, undefined)
          picker.down(tap, true)
          assert.ok(picker.up(tap, true)?.action?.href.startsWith(protocol))
        }
      }
    }
  }
})

test('reading pauses flight through the return transition and honors reduced motion', () => {
  const pilot = newPilot(),
    guide = cameraGuide(),
    aspect = 16 / 9
  const original = { ...pilot }
  for (const index of [0, 1, 2, -1]) {
    for (let frame = 0; frame < 75; frame++) {
      const view = guide(pilot, index, aspect, 1 / 60)
      assert.ok(!blocked(view.x, view.y, view.z))
      if (frame === 2) assert.notEqual(view, pilot)
    }
  }
  assert.equal(guide(pilot, -1, aspect, 1 / 60), pilot)
  assert.deepEqual(pilot, original)
  pilot.reducedMotion = true
  const shot = guide(pilot, 1, aspect, 1 / 60)
  assert.equal(shot.z, arrival(1, aspect).z)
  assert.equal(guide(pilot, -1, aspect, 1 / 60), pilot)
  assert.equal(clearPath(pilot, { ...pilot, z: -400 }), false)
})

test('taking control keeps the exact board view and applies the first flight input immediately', () => {
  for (const reducedMotion of [false, true]) {
    for (const board of signs.keys()) {
      const pilot = newPilot(),
        guide = cameraGuide()
      pilot.reducedMotion = reducedMotion
      step(pilot, 0.06)
      for (let i = 0; i < 80; i++) guide(pilot, board, 16 / 9, 1 / 60, true)
      const view = arrival(board, 16 / 9)
      guide.takeControl(pilot)
      pilot.keys.add('KeyS')
      assert.equal(guide(pilot, -1, 16 / 9, 1 / 60, false), pilot)
      assert.equal(pilot.mode, 'manual')
      assert.equal(pilot.v.length(), 0)
      assert.equal(pilot.y, view.y)
      assert.equal(pilot.z, view.z)
      assert.equal(pilot.x, view.x)
      assert.ok(Math.abs(pilot.yaw - view.yaw) < 1e-6)
      step(pilot, 1 / 60)
      assert.ok(pilot.speed > 0)
      assert.ok(pilot.z > view.z)
    }
  }
})

test('steering interrupts approach and return without a jump or a dropped drag', () => {
  for (const returning of [false, true]) {
    const pilot = newPilot(),
      guide = cameraGuide()
    for (let i = 0; i < 45; i++) guide(pilot, 0, 16 / 9, 1 / 60)
    const view = guide(pilot, returning ? -1 : 0, 16 / 9, 0.05)
    guide.takeControl(pilot)
    pilot.dragYaw = 0.05
    assert.equal(guide(pilot, -1, 16 / 9, 1 / 60), pilot)
    assert.equal(pilot.z, view.z)
    step(pilot, 1 / 60)
    assert.ok(pilot.yaw > view.yaw)
  }
})
