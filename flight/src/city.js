import { fleet } from './aircraft.js'
import { boardTexture } from './boards.js'
import { destinations } from './destinations.js'
import { blocks, avenues } from './streets.js'
import * as T from 'three'
import { buildings, bridges, landmarkStyles, randomSource, rail, signs, trainHead } from './world.js'
import { facade, texture, sky } from './materials.js'

const basic = (color, brightness = 1) =>
  new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(brightness) })

function instances(root, geometry, material, items) {
  const mesh = new T.InstancedMesh(geometry, material, items.length)
  const helper = new T.Object3D()
  items.forEach(({ x, y = 0, z, w = 1, h = 1, d = w, color, rotation }, i) => {
    helper.position.set(x, y, z)
    helper.scale.set(w, h, d)
    if (rotation) helper.quaternion.copy(rotation)
    helper.updateMatrix()
    mesh.setMatrixAt(i, helper.matrix)
    if (color) mesh.setColorAt(i, new T.Color(color))
  })
  root.add(mesh)
  return mesh
}

function towers(root, assets) {
  const mats = {
    Glass: facade(),
    Line: basic('white', 2.32),
    Metal: basic('#0b1122'),
    Ribs: basic('#27314c'),
    Lamp: basic('#ff264a', 6),
    Amber: basic('#ffaf62', 2.35),
    LED: basic('#c7edff', 2.1),
  }
  for (const [name, material] of Object.entries(mats)) material.name = name
  const colors = ['#39ceff', '#7194ff', '#e13b9b', '#4ee5ff', '#9483ff', '#ff8949']
  const accents = {
    WestLoop: '#6fc5ff',
    Lakeshore: '#70eeff',
    Meridian: '#ffbd87',
    Terminal: '#59f5dd',
    Skybridge: '#9bd9ff',
  }
  function placeModel(style, plots) {
    assets.getObjectByName(style).traverse((part) => {
      if (!part.isMesh) return
      const key = part.material.name
      const placements =
        key === 'Line'
          ? plots.map((b, i) => ({ ...b, color: accents[style] || colors[i % colors.length] }))
          : plots
      const batch = instances(root, part.geometry, mats[key], placements)
      batch.name = style + ' / ' + key
    })
  }
  for (const style of ['Fork', 'Halo', 'Relay', ...landmarkStyles]) {
    placeModel(
      style,
      buildings.filter((b) => b.style === style).map((b) => ({ ...b, h: b.h / 200 })),
    )
  }
  placeModel(
    'Skybridge',
    bridges.map(({ x, y, z, span }) => ({ x, y, z, w: span / 200, h: 1, d: 1 })),
  )

  // Distant skyline and street grid below the playable blocks.
  const far = [],
    roof = [],
    streets = [],
    rand = randomSource(754)
  for (let i = -12; i <= 12; i++)
    for (let j = -13; j <= 13; j++) {
      const x = i * 74 + rand() * 18,
        z = j * 74 + rand() * 18
      const outer = Math.abs(x) > 530 || Math.abs(z) > 570
      const h = 45 + rand() ** 2 * 315
      const w = 23 + rand() * 41
      if (!outer) continue
      far.push({ x, y: h / 2, z, w, h, d: w * 0.87 })
      roof.push({ x, y: h + 0.5, z, w: w * 0.65, h: 1, d: w * 0.54 })
    }
  // Low storefronts face the inner avenues. Keep the block ends and
  // existing train pylons free. Tower blocks have their own podiums.
  for (const block of blocks)
    for (const side of [-1, 1]) {
      for (const offset of [-20, 0, 20]) {
        const x = side * 31,
          z = block + offset
        const pylon = Math.round(z / 90) * 90
        if (Math.abs(pylon - z) < 15 && Math.abs(rail(pylon).x - x) < 20) continue
        const h = 5 + rand() * 11,
          w = 24 + rand() * 8
        far.push({ x, z, w, h, y: h / 2, d: 18 })
        roof.push({ x, z, w: w + 0.6, h: 0.5, y: h + 0.25, d: 18.6 })
      }
    }
  // The facade shader uses the instance dimensions to scale unit cube UVs.
  const box = new T.BoxGeometry()
  instances(root, box, mats.Glass, far).name = 'Background'
  instances(root, box, mats.Metal, roof)
  for (const x of avenues) {
    streets.push({ x, y: 1, z: 0, w: 1.4, h: 1, d: 1350, color: '#ff9048' })
  }
  for (const block of blocks) {
    streets.push({ z: block - 45.5, y: 1, x: 0, d: 1.4, h: 1, w: 1350, color: '#3ae3ef' })
  }
  instances(root, box, basic('white', 2.5), streets).name = 'Street strips'
  const ground = texture(1024, 1024, (ctx) => {
    ctx.fillStyle = '#080d1b'
    ctx.fillRect(0, 0, 1024, 1024)
    // Lanes, service roads and dotted trails of headlights.
    for (let axis = 0; axis < 2; axis++) {
      for (let lane = 0; lane < 8; lane++) {
        const x = lane * 128 + 50
        ctx.fillStyle = '#1e2846'
        ctx.fillRect(x - 11, 0, 22, 1024)
        for (let i = 0; i < 240; i++) {
          const sign = i % 2 ? 1 : -1
          ctx.fillStyle = sign > 0 ? '#ed6b49' : '#8beaff'
          ctx.fillRect(x + sign * (2 + rand() * 7), rand() * 1024, 1, rand() * 9)
        }
      }
      ctx.translate(1024, 0)
      ctx.rotate(Math.PI / 2)
    }
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = rand() < 0.6 ? '#13233e' : '#344264'
      ctx.fillRect(rand() * 1024, rand() * 1024, rand() * 14, rand() * 9)
    }
  })
  ground.wrapS = ground.wrapT = T.RepeatWrapping
  ground.repeat.set(4, 4)
  const slab = new T.Mesh(new T.PlaneGeometry(2368, 2368), new T.MeshBasicMaterial({ map: ground }))
  slab.material.name = 'Asphalt'
  slab.rotation.x = -Math.PI / 2
  root.add(slab)
  const vents = [],
    markers = []
  for (const b of far) {
    if (b.h > 18) continue
    for (let i = 0; i < 4; i++) {
      const x = b.x + (rand() - 0.5) * b.w * 0.72,
        z = b.z + (rand() - 0.5) * b.d * 0.7
      const w = 2 + rand() * 5,
        h = 2 + rand() * 3
      vents.push({ x, y: b.h + 0.5 + h * 0.5, z, w, h, d: 2 + rand() * 3 })
      markers.push({
        x,
        y: b.h + h + 0.67,
        z,
        w: 0.38,
        d: 0.66,
        h: 0.5,
        color: rand() > 0.5 ? '#fc7635' : '#34bbff',
      })
    }
  }
  instances(root, box, mats.Ribs, vents)
  instances(root, box, basic('white', 4), markers)
  return far
}

function billboard(root, maps, id) {
  const [x, y, z, angle, design, w, h] = signs[id]
  const panel = new T.Mesh(new T.PlaneGeometry(w, h), basic('white', 1.04))
  panel.material.name = 'Display'
  // Slightly favor the sharper mip for small lettering on angled signs.
  panel.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      'diffuseColor *= texture2D( map, vMapUv, -0.6 );',
    )
  }
  panel.userData.destination = design
  panel.userData.board = id
  panel.material.map = maps[design]
  panel.rotation.y = angle
  panel.position.set(x, y, z)
  const scan = new T.Mesh(new T.PlaneGeometry(w, 0.34), basic('#a8ebff', 1.03))
  scan.material.transparent = true
  scan.material.opacity = 0.045
  scan.position.z = 0.1
  panel.add(scan)
  root.add(panel)
  return (t) => {
    scan.position.y = h * (0.5 - ((t * 0.18 + design * 0.34) % 1))
  }
}

function transit(root) {
  const track = new T.CatmullRomCurve3(Array.from({ length: 65 }, (_, i) => rail(720 - i * 22.5)))
  const glass = new T.Mesh(
    new T.TubeGeometry(track, 210, 10.7, 28, false),
    new T.MeshBasicMaterial({
      color: '#74baff',
      transparent: true,
      opacity: 0.1,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  glass.material.name = 'Tube'
  glass.name = 'Rail tube'
  root.add(glass)
  for (const [x, y, r, color, power] of [
    [0, -7, 3.9, '#10152b', 1],
    [-3, -3.9, 0.28, '#38ccff', 5],
    [3, -3.9, 0.28, '#ff6eb2', 4],
    [-10.55, 0, 0.14, '#58bbff', 4],
    [10.55, 0, 0.14, '#77abff', 4],
    [0, 10.55, 0.64, '#11182a', 1],
  ]) {
    const curve = new T.CatmullRomCurve3(
      track.points.map((v) => v.clone().add(new T.Vector3(x, y, 0))),
    )
    const railMaterial = basic(color, power)
    if (power === 1) railMaterial.name = 'Rail'
    const line = new T.Mesh(new T.TubeGeometry(curve, 220, r, power === 1 ? 8 : 5), railMaterial)
    line.name = 'Rail tube'
    root.add(line)
  }
  const rings = [],
    supports = []
  for (let z = -684; z <= 684; z += 18) {
    const p = rail(z)
    const tangent = rail(z + 1)
      .sub(p)
      .normalize()
    rings.push({
      ...p,
      rotation: new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), tangent),
    })
    if (z % 90 === 0) supports.push({ x: p.x, y: (p.y - 10) / 2, z, w: 7, d: 8, h: p.y - 10 })
  }
  const frame = basic('#222a45')
  frame.name = 'Rail'
  const glow = basic('#63cfff', 3.5)
  for (const far of [false, true]) {
    const segments = far ? 16 : 32
    const steel = instances(root, new T.TorusGeometry(10.7, 0.62, far ? 3 : 5, segments), frame, rings)
    const light = instances(root, new T.TorusGeometry(10.06, 0.18, far ? 3 : 4, segments), glow, rings)
    // The inner light and outer ring always use the same visible rows.
    light.instanceMatrix = steel.instanceMatrix
    steel.name = far ? 'Distant rings' : 'Close rings'
    light.name = steel.name + ' / Light'
    light.frustumCulled = false
    if (far) steel.count = light.count = 0
  }
  instances(root, new T.BoxGeometry(), basic('#17263d'), supports).material.name = 'Concrete'

  // Four material batches replace six copies of the train assembly.
  function trainPart(geo, mat, count) {
    const mesh = new T.InstancedMesh(geo, mat, count)
    mesh.name = 'Train'
    mesh.frustumCulled = false
    mesh.userData = { moving: true, radius: 11 }
    root.add(mesh)
    return mesh
  }
  const body = trainPart(
    new T.CapsuleGeometry(3.6, 10, 4, 12).rotateX(Math.PI / 2),
    basic('#a1aec9'),
    6,
  )
  body.material.name = 'Alloy'
  const windows = trainPart(new T.BoxGeometry(7.42, 2.1, 12), basic('#121a37'), 6)
  windows.material.name = 'TrainGlass'
  const strips = trainPart(new T.BoxGeometry(0.42, 0.48, 12), basic('#35ecff', 6), 12)
  const lamps = trainPart(new T.SphereGeometry(0.61, 8, 6), basic('#ff3783', 8), 12)
  const carriage = new T.Object3D()
  const part = new T.Matrix4()
  return (t) => {
    const head = trainHead(t)
    for (let i = 0; i < 6; i++) {
      const z = head + i * 18
      carriage.position.copy(rail(z))
      carriage.lookAt(rail(z + 1))
      carriage.updateMatrix()
      body.setMatrixAt(i, carriage.matrix)
      windows.setMatrixAt(i, carriage.matrix)
      for (let j = 0; j < 2; j++) {
        const side = j * 2 - 1
        strips.setMatrixAt(
          i * 2 + j,
          part.makeTranslation(side * 3.65, -1.24, 0).premultiply(carriage.matrix),
        )
        lamps.setMatrixAt(
          i * 2 + j,
          part.makeTranslation(side * 1.3, 0, 8.26).premultiply(carriage.matrix),
        )
      }
    }
    for (const batch of [body, windows, strips, lamps]) batch.instanceMatrix.needsUpdate = true
  }
}

function traffic(root, assets, taxis, contacts) {
  const rand = randomSource(552)
  const craft = [],
    lamps = [],
    trails = []
  for (let i = 0; i < 90; i++) {
    const side = i % 2 ? 1 : -1
    const along = i % 4 < 2
    const p = {
      x: side * (49 + rand() * 15),
      y: 65 + rand() * 205,
      z: 414 - rand() * 850,
      along,
      speed: (26 + rand() * 31) * (i % 3 ? side : -side),
    }
    if (!along) p.z = 429 - 91 * Math.floor(rand() * 10)
    if (p.y > 86 && p.y < 134) p.y += 55
    // Keep flight lanes out of the viewing space in front of each sign.
    // Longitudinal lanes run beside the facades, cross streets at fixed z.
    const crossesDisplay = signs.some(
      ([x, y, z, , , , h]) =>
        (along ? Math.sign(x) === side : Math.abs(p.z - z) < 48) && Math.abs(p.y - y) < h / 2 + 5,
    )
    if (crossesDisplay) p.y = i % 3 === 0 ? 70 + (i % 15) : 262 + ((i * 7) % 41)
    // Shift longitudinal traffic lanes clear of bridge cables and decks.
    if (along) {
      for (const b of bridges) {
        if (Math.abs(p.x - b.x) < b.span / 2 + 4 && p.y > b.y - 9 && p.y < b.y + 35)
          p.y = Math.max(136, b.y + 36) + ((i * 7) % 12)
      }
    }
    // Two express lanes through the opening vista, clear of the rail,
    // bridge decks and signs. Stagger passes along the same 980 m loop.
    if (i % 20 === 0 || i % 20 === 1) {
      const inbound = i % 2 === 1
      p.x = inbound ? 8 : 20
      p.y = inbound ? 158 : 147
      p.speed = inbound ? 31 : -23
      p.start = (inbound ? 574 : 892) + 196 * Math.floor(i / 20)
    }
    craft.push(p)
    contacts.push(new T.Vector3())
    const color = i % 3 ? '#5efaff' : '#ff704d'
    lamps.push({ x: 0, z: 0, color })
    trails.push({ x: 0, z: 0, color })
  }
  const hull = instances(root, new T.OctahedronGeometry(1, 0), basic('#25324b'), craft)
  const wings = instances(root, new T.OctahedronGeometry(1, 0), basic('#495677'), craft)
  const lights = instances(root, new T.BoxGeometry(), basic('white', 9), lamps)
  const canopy = instances(root, new T.OctahedronGeometry(1, 0), basic('#68d2ff', 1.75), craft)
  const trail = instances(
    root,
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    trails,
  )
  const aircraft = fleet(taxis, assets, craft.length)
  const attitude = new T.Euler(0, 0, 0, 'YXZ')
  const m = new T.Matrix4()
  const simple = [hull, wings, lights, canopy, trail]
  for (const mesh of simple) {
    mesh.name = 'Simple'
    mesh.frustumCulled = false
    mesh.userData = { moving: true, radius: mesh === trail ? 9 : 7 }
  }
  return (t, camera) => {
    if (taxis.visible) aircraft.begin(t)
    craft.forEach(({ x, y, z, speed, along, start }, i) => {
      const shift = (((t * speed + (start ?? i * 109)) % 980 + 980) % 980) - 490
      const dir = Math.sign(speed)
      const phase = i * 2.39 + t * 0.71
      const drift = Math.sin(phase) * 1.25
      const altitude = y + Math.sin(phase * 0.67) * 0.58
      const pos = contacts[i]
      pos.set(along ? x + drift : shift, altitude, along ? shift : z + drift)
      if (taxis.visible) {
        const yaw = along ? (dir > 0 ? 0 : Math.PI) : Math.PI * 0.5 * dir
        // Follow the tangent of the lateral drift, then bank into the turn.
        const lateral = along ? dir : -dir
        attitude.set(
          -0.28 * Math.cos(phase * 0.67) / Math.abs(speed),
          yaw + lateral * 0.89 * Math.cos(phase) / Math.abs(speed),
          lateral * 0.064 * Math.sin(phase),
        )
        m.makeRotationFromEuler(attitude).setPosition(pos)
        aircraft.add(i, m, pos.distanceToSquared(camera.position))
      } else {
        function place(mesh, width, height, len, distance) {
          const s = shift - dir * distance
          m.makeScale(along ? width : len, height, along ? len : width)
          m.setPosition(along ? pos.x : s, pos.y, along ? s : pos.z)
          mesh.setMatrixAt(i, m)
        }
        place(hull, 2.8, 1.15, 5, 0)
        place(wings, 4.7, 0.26, 1.5, 1.1)
        place(canopy, 1.64, 0.88, 2.9, -1.32)
        place(lights, 1.78, 0.46, 0.61, 2.35)
        place(trail, 0.21, 0.18, 14, 9.4)
      }
    })
    if (taxis.visible) aircraft.end()
    else for (const mesh of simple) mesh.instanceMatrix.needsUpdate = true
  }
}

export function district(assets) {
  const root = new T.Group()
  const skyline = towers(root, assets)
  const dome = sky()
  dome.material.name = 'Sky'
  dome.renderOrder = 2
  root.add(dome)
  const vehicles = new T.Group()
  const taxis = new T.Group()
  taxis.visible = false
  vehicles.add(taxis)
  root.add(vehicles)
  const contacts = []
  const maps = destinations.map(boardTexture)
  const updates = [
    transit(root),
    traffic(vehicles, assets, taxis, contacts),
    ...signs.map((_, id) => billboard(root, maps, id)),
  ]
  return {
    root,
    dome,
    vehicles,
    taxis,
    skyline,
    contacts,
    update(t, camera) {
      dome.position.copy(camera.position)
      updates.forEach((animate) => animate(t, camera))
    },
  }
}
