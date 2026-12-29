import { aircraftFinish } from './aircraft.js'
import { streets } from './streets.js'
import { trainHead } from './world.js'
import { bakeLight, moonDirection, weather } from './lighting.js'
import * as T from 'three'
import { infrastructure } from './details.js'
import { curtainWall } from './glass.js'
import { nightSky, noiseMap, tunnelGlass, pavement } from './atmosphere.js'

function lightRig() {
  const rig = new T.Group()
  const rim = new T.DirectionalLight(0xa6c7ff, 2.3)
  rim.position.copy(moonDirection)
  const fill = new T.DirectionalLight(0xc67cff, 0.86)
  fill.position.set(-46, 17, 75)
  rig.add(rim, fill, new T.HemisphereLight(0xb3ccff, 0x6654c7, 0.76))
  return rig
}

export function createLook(world, cabin, probeSize = 512) {
  const probe = new T.WebGLCubeRenderTarget(probeSize, {
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const cube = new T.CubeCamera(0.5, 2200, probe)
  cube.position.set(0, 160, 90)
  const noise = noiseMap()
  const time = { value: 0 }
  const rig = lightRig()
  const volume = bakeLight(world.skyline)
  const air = {
    districtLight: { value: volume },
    clock: time,
    noiseTex: { value: noise },
    economy: { value: false },
  }
  const sky = nightSky(noise, time)
  const metal = (color, metalness, roughness, extra = {}) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      envMap: probe.texture,
      envMapIntensity: 1.16,
      ...extra,
    })
  const surfaces = {
    Sky: sky,
    Ribs: weather(metal(0x687e97, 0.78, 0.29), air),
    Metal: weather(metal(0x344058, 0.69, 0.38), air),
    Rail: weather(metal(0x627491, 0.88, 0.22), air),
    Concrete: weather(metal(0x727a87, 0.04, 0.82), air, true),
    Tube: tunnelGlass(probe.texture),
    Airframe: aircraftFinish(metal(0xffffff, 0.56, 0.24), air),
    Alloy: metal(0xa2b6cf, 0.74, 0.25),
    TrainGlass: metal(0x123152, 0.44, 0.13),
  }

  const artwork = world.root.children
    .filter((o) => o.material?.name === 'Display')
    .map((o) => o.material.map)
  const shared = new Map()
  const bindings = []
  world.root.traverse((mesh) => {
    if (!mesh.isMesh) return
    const old = mesh.material
    const key = old.name
    if (!key) return
    if (!shared.has(old)) {
      let next = surfaces[key]
      if (key === 'Glass') next = curtainWall(probe.texture, old.uniforms.atlas.value, air, artwork)
      if (key === 'Asphalt') next = pavement(probe.texture, air)
      if (key === 'Line') next = new T.MeshBasicMaterial({ color: new T.Color(1.95, 1.89, 2.05) })
      if (next) shared.set(old, next)
    }
    if (mesh.name === 'Lakeshore / Glass') {
      const { uniforms, vertexShader, fragmentShader } = shared.get(old)
      const balconies = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader })
      balconies.defines = { BALCONIES: 1 }
      bindings.push({ mesh, old, next: balconies })
    } else if (shared.has(old)) bindings.push({ mesh, old, next: shared.get(old) })
  })
  const strips = world.root.getObjectByName('Street strips')
  const glass = shared.get(world.root.getObjectByName('Background').material)
  const disposeDetails = infrastructure(rig, surfaces.Metal, surfaces.Ribs, glass, world.skyline)
  const boulevard = streets(rig, air)
  const glowLeft = { value: new T.Color(0) },
    glowRight = { value: new T.Color(0) }
  const axis = new T.Vector3()
  const delta = new T.Vector3()
  const tint = new T.Color()
  function bounceLight() {
    const { signs, neon } = glass.uniforms
    axis.set(1, 0, 0).applyQuaternion(cabin.quaternion)
    glowLeft.value.setRGB(0.002, 0.006, 0.011)
    glowRight.value.copy(glowLeft.value)
    signs.value.forEach((center, i) => {
      delta.subVectors(center, cabin.position)
      const distance = delta.length()
      const strength = 0.22 * Math.max(0, 1 - distance / 124) ** 2
      const right = 0.5 + (0.45 * axis.dot(delta)) / Math.max(1, distance)
      glowLeft.value.add(tint.copy(neon.value[i]).multiplyScalar(strength * (1 - right)))
      glowRight.value.add(tint.copy(neon.value[i]).multiplyScalar(strength * right))
    })
  }
  cabin.traverse((mesh) => {
    if (!mesh.isMesh) return
    const old = mesh.material
    if (old.name === 'Amber' || old.name === 'LED') return
    const trim = old.name === 'Trim'
    const next = metal(old.color, trim ? 0.76 : 0.47, trim ? 0.27 : 0.49, {
      side: T.DoubleSide,
      fog: false,
      envMapIntensity: trim ? 0.75 : 0.29,
      emissive: old.color,
      emissiveIntensity: 0.28,
    })
    // Illuminate each edge of the cabin independently during flybys.
    next.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { glowLeft, glowRight })
      shader.vertexShader =
        'varying vec2 deck;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        deck=position.xy;`,
        )
      shader.fragmentShader =
        'varying vec2 deck; uniform vec3 glowLeft,glowRight;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        float edge=smoothstep(.16,1.,abs(deck.x));
        vec3 tint=mix(glowLeft,glowRight,smoothstep(-.72,.72,deck.x));
        outgoingLight+=tint*(.055+.72*edge)*(.22+.78*smoothstep(-1.,-.66,deck.y));
        #include <opaque_fragment>`,
        )
    }
    bindings.push({ mesh, old, next })
  })

  let enabled = false,
    ready = false
  function select(active) {
    if (active === enabled) return
    for (const { mesh, old, next } of bindings) mesh.material = active ? next : old
    world.dome.children[0].visible = !active
    strips.visible = !active
    world.taxis.visible = active
    for (const child of world.vehicles.children)
      if (child.name === 'Simple') child.visible = !active
    rig.visible = active
    enabled = active
  }
  rig.visible = false

  // Bake only after the world has been mounted. Use the original, non-reflective
  // buildings to avoid sampling from the same cube we are rendering into.
  function capture(gl, scene) {
    const trains = world.root.children.filter((o) => o.name === 'Train')
    const excluded = [cabin, world.vehicles, ...trains, world.dome.children[0]]
    const visible = excluded.map((o) => o.visible)
    const previous = world.dome.material
    const origin = world.dome.position.clone()
    try {
      excluded.forEach((o) => (o.visible = false))
      world.dome.material = sky
      world.dome.position.copy(cube.position)
      cube.update(gl, scene)
      ready = true
    } finally {
      world.dome.position.copy(origin)
      world.dome.material = previous
      excluded.forEach((o, i) => (o.visible = visible[i]))
    }
  }
  return {
    rig,
    select,
    update(gl, scene, active, t, economy = false) {
      air.economy.value = economy
      time.value = t
      surfaces.Tube.uniforms.head.value = trainHead(t)
      if (active) {
        boulevard.update(t)
        bounceLight()
      }
      if (!ready) capture(gl, scene)
      select(active)
    },
    dispose() {
      select(false)
      for (const material of new Set(bindings.map((b) => b.next))) {
        material.dispose()
      }
      glass.uniforms.rooms.value.dispose()
      boulevard.dispose()
      volume.dispose()
      disposeDetails()
      noise.dispose()
      probe.dispose()
    },
  }
}
