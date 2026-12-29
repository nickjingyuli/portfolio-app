import { texture } from './materials.js'
import { airGLSL } from './lighting.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import { randomSource, rail } from './world.js'

// Each avenue runs between two rows of towers. The two inner boulevards
// flank the railway. Leave enough room for the pylons at the tightest bend.
export const avenues = [-1, 1].flatMap((side) =>
  Array.from({ length: 4 }, (_, i) => side * (62 + 107 * i)),
)
export const blocks = Array.from({ length: 12 }, (_, i) => 475 - 91 * i)

// Build small multicolour objects with one material and one draw per family.
function model() {
  const positions = [],
    colors = []
  function face(a, b, c, d, color) {
    for (const p of [a, b, c, a, c, d]) {
      positions.push(...p)
      colors.push(...color)
    }
  }
  function tier(x, z, y, w, d, top, tw, td, color, lid = color) {
    const corners = (level, a, b) =>
      [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ].map(([s, t]) => [x + (s * a) / 2, level, z + (t * b) / 2])
    const bottom = corners(y, w, d),
      upper = corners(top, tw, td)
    face(...upper, lid)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(
        bottom[i],
        bottom[j],
        upper[j],
        upper[i],
        color.map((v) => v * (i % 2 ? 0.72 : 1)),
      )
    }
  }
  function geometry() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    return geo
  }
  return { tier, face, geometry }
}

function sedan() {
  const { tier, face, geometry } = model()
  tier(0, 0, 0.12, 1.85, 4.65, 0.84, 1.94, 4.55, [0.055, 0.073, 0.117], [0.17, 0.23, 0.32])
  tier(0, 0.14, 0.84, 1.83, 3.25, 1.49, 1.54, 1.82, [0.009, 0.019, 0.043], [0.19, 0.27, 0.39])
  for (const s of [-1, 1]) {
    for (const dir of [-1, 1]) {
      const z = dir * 2.32,
        l = s * 0.35,
        r = s * 0.89
      face(
        [l, 0.51, z],
        [r, 0.51, z],
        [r, 0.9, z - dir * 0.14],
        [l, 0.9, z - dir * 0.14],
        dir === -1 ? [4.5, 7, 10] : [8, 0.13, 0.055],
      )
    }
  }
  return geometry()
}

function lamp() {
  const { tier, geometry } = model()
  const pole = [0.053, 0.084, 0.14]
  tier(0, 0, 0.01, 0.43, 0.43, 6.3, 0.17, 0.17, pole)
  tier(-0.78, 0, 6.2, 1.92, 0.35, 6.44, 1.92, 0.35, pole)
  tier(-1.5, 0, 6.16, 1.04, 0.46, 6.49, 1.04, 0.46, [4, 2, 0.71])
  return geometry()
}

// Each tree is three intersecting branch cards plus a horizontal canopy.
// The overhead layer keeps the crown full when flying directly above it.
function grove() {
  const rand = randomSource(215)
  const leaves = texture(512, 512, (c) => {
    c.strokeStyle = '#352e36'
    c.lineCap = 'round'
    function branch(x, y, angle, length, width) {
      const a = x + Math.cos(angle) * length,
        b = y + Math.sin(angle) * length
      c.lineWidth = width
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(a, b)
      c.stroke()
      return [a, b]
    }
    branch(256, 512, -Math.PI / 2, 277, 19)
    for (let j = 0; j < 26; j++) {
      const angle = -Math.PI / 2 + (rand() - 0.5) * 2.62
      const [x, y] = branch(256, 245 + rand() * 136, angle, 85 + rand() * 84, 6)
      branch(x, y, angle + 0.31, 42, 3)
      branch(x, y, angle - 0.48, 32, 3)
    }
    const palette = [
      '#132528',
      '#183936',
      '#23443b',
      '#245145',
      '#355b44',
      '#447353',
      '#698456',
      '#91976a',
    ]
    for (let j = 0; j < 168; j++) {
      const a = rand() * Math.PI * 2,
        r = Math.sqrt(rand())
      const x = 256 + Math.cos(a) * 179 * r,
        y = 212 + Math.sin(a) * 151 * r
      const size = 21 + rand() * 38
      const shade = rand() * 2.6 + 1.3 - y / 244
      for (let n = 0; n < 147; n++) {
        const phase = rand() * Math.PI * 2,
          dr = Math.sqrt(rand()) * size
        const dy = Math.sin(phase) * dr
        const tint = Math.floor(1 + shade - (3 * dy) / size + rand() * 1.8)
        c.fillStyle = palette[Math.max(0, Math.min(7, tint))]
        c.beginPath()
        c.ellipse(
          x + Math.cos(phase) * dr,
          y + dy,
          2 + rand() * 5,
          3 + rand() * 6,
          phase,
          0,
          Math.PI * 2,
        )
        c.fill()
      }
    }
  })
  const cards = [0, 1, 2].map((i) =>
    new T.PlaneGeometry(2.34, 3.34).translate(0, 1.67, 0).rotateY((i * Math.PI) / 3),
  )
  const top = new T.PlaneGeometry(2.14, 2.15, 2, 2)
  const { uv, position } = top.attributes
  for (let i = 0; i < uv.count; i++) {
    // Curve the top and exclude the trunk from the overhead silhouette.
    uv.setY(i, 0.22 + 0.78 * uv.getY(i))
    position.setZ(i, 0.65 - 0.73 * (position.getX(i) ** 2 + position.getY(i) ** 2))
  }
  cards.push(top.rotateX(-Math.PI / 2).translate(0, 1.98, 0))
  const geometry = mergeGeometries(cards)
  cards.forEach((card) => card.dispose())
  const material = new T.MeshBasicMaterial({
    map: leaves,
    color: 0xb3b9da,
    side: T.DoubleSide,
    alphaTest: 0.53,
  })
  return { geometry, material }
}

function shelter() {
  const { tier, geometry } = model()
  const steel = [0.039, 0.066, 0.091],
    silver = [0.13, 0.19, 0.24]
  tier(0, 0, 0, 2.85, 7.6, 0.22, 2.85, 7.6, silver)
  for (const s of [-1, 1]) {
    tier(0.94, 3 * s, 0.2, 0.17, 0.17, 3.3, 0.17, 0.17, steel)
    tier(0.94, s * 1.55, 0.4, 0.08, 2.81, 3.22, 0.08, 2.81, [0.024, 0.092, 0.124])
    tier(0.38, 1.77 * s, 0.21, 0.45, 0.16, 0.68, 0.45, 0.16, steel)
  }
  tier(0.38, 0, 0.68, 0.69, 4.21, 0.79, 0.69, 4.21, [0.25, 0.131, 0.052])
  tier(0, 0, 3.18, 2.66, 7.32, 3.32, 2.66, 7.32, [0.51, 1.46, 1.97])
  tier(0, 0, 3.32, 2.82, 7.42, 3.52, 2.82, 7.42, steel, silver)
  for (const z of [-2.35, 0, 2.35])
    tier(0, z, 3.53, 2.38, 2.18, 3.59, 2.38, 2.18, [0.017, 0.04, 0.083])
  tier(0, 3, 0.26, 2, 0.095, 2.96, 2, 0.095, [0.36, 0.57, 0.86])
  return geometry()
}

// Local +X points back into the tower. Broad steps, recessed glazing,
// light strips and a projecting canopy give each entrance a human scale.
function entrance() {
  const { tier, face, geometry } = model()
  const edge = [0.077, 0.093, 0.131],
    granite = [0.126, 0.14, 0.17],
    brass = [0.24, 0.144, 0.076]
  for (let i = 0; i < 4; i++)
    tier(
      10 + i * 0.22,
      0,
      i * 0.16,
      20 - i * 0.44,
      15 - i * 0.55,
      (i + 1) * 0.16,
      20 - i * 0.44,
      15 - i * 0.55,
      edge,
      granite,
    )
  tier(13, 0, 0.64, 18, 12, 5.5, 18, 12, [0.051, 0.073, 0.1])
  // Recessed strips of warm glazing with dark mullions on either side.
  for (const side of [-1, 1]) {
    const z = side * 6.015
    for (let i = 0; i < 7; i++) {
      const x = 4.18 + i * 1.95
      const lit = i % 3 !== 1
      tierWindow(x, x + 1.81, z, lit ? [0.31, 0.159, 0.065] : [0.107, 0.093, 0.074])
    }
  }
  function tierWindow(a, b, z, color) {
    face([a, 1.3, z], [b, 1.3, z], [b, 4.63, z], [a, 4.63, z], color)
    face(
      [a, 4.36, z + 0.01 * Math.sign(z)],
      [b, 4.36, z + 0.01 * Math.sign(z)],
      [b, 4.56, z + 0.01 * Math.sign(z)],
      [a, 4.56, z + 0.01 * Math.sign(z)],
      [0.94, 0.64, 0.33],
    )
  }
  face(
    [3.97, 0.77, -5.97],
    [3.97, 0.77, 5.97],
    [3.97, 4.98, 5.97],
    [3.97, 4.98, -5.97],
    [0.36, 0.21, 0.098],
  )
  tier(2.9, 0, 0.65, 1.7, 4.32, 3.53, 1.7, 4.32, [0.016, 0.049, 0.072])
  for (const s of [-1, 1]) {
    for (let i = 1; i <= 4; i++)
      tier(3.96, s * i * 1.49, 0.64, 0.25, 0.145, 5.55, 0.25, 0.145, edge)
    tier(1.21, s * 5.82, 0.64, 0.41, 0.43, 5.31, 0.29, 0.36, brass)
    tier(3.15, s * 8.9, 0, 5.32, 2.45, 0.81, 5.32, 2.45, granite, [0.017, 0.084, 0.059])
    tier(0.6, s * 8.9, 0.4, 0.32, 2.53, 0.52, 0.32, 2.53, [2.1, 1.23, 0.44])
  }
  tier(10, 0, 5.19, 20, 14.55, 5.54, 20, 14.55, edge)
  tier(10, 0, 5.55, 20, 14.57, 5.7, 20, 14.57, [2.5, 1.36, 0.45])
  tier(10, 0, 5.7, 20, 14.7, 6.01, 20, 14.7, edge)
  for (let i = -2; i <= 2; i++)
    tier(6, 2.65 * i, 6.01, 10.1, 2.48, 6.14, 10.1, 2.48, [0.026, 0.055, 0.092])
  return geometry()
}

// The street furniture and cars should disappear into the same pockets
// of fog as the pavement beneath them, especially down long avenues.
function streetHaze(material, air) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air)
    shader.vertexShader = 'varying vec3 streetPos;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      streetPos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`,
    )
    shader.fragmentShader = 'varying vec3 streetPos;\n' + airGLSL + shader.fragmentShader
      .replace('#include <opaque_fragment>', `outgoingLight=aerial(outgoingLight,streetPos);
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', '')
  }
}

export function streets(parent, air) {
  const group = new T.Group()
  group.name = 'Boulevards'
  parent.add(group)
  const rand = randomSource(787)
  const painted = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  const m = new T.Matrix4()
  function batch(name, geometry, material, items) {
    const mesh = new T.InstancedMesh(geometry, material, items.length)
    mesh.name = name
    items.forEach(({ x, z, yaw = 0, scale = 1, color }, i) => {
      m.makeRotationY(yaw)
        .scale(new T.Vector3(scale, scale, scale))
        .setPosition(x, 0, z)
      mesh.setMatrixAt(i, m)
      if (color) mesh.setColorAt(i, color)
    })
    group.add(mesh)
    return mesh
  }

  const posts = [],
    trees = [],
    traffic = [],
    stops = [],
    entries = []
  for (const avenue of avenues) {
    for (const s of [-1, 1]) {
      const yaw = s > 0 ? 0 : Math.PI
      // Road lamps share their pitch with the pavement light pools.
      for (const block of blocks) {
        if (s === Math.sign(avenue) && block > -500)
          entries.push({ x: avenue + s * 15, z: block, yaw })
        if (Math.abs(avenue) < 200 && s === Math.sign(avenue) && block > -500) {
          stops.push({ x: avenue + s * 10, z: block + 15, yaw })
        }
        for (let i = -1; i <= 1; i++) {
          const z = block + (i * 91) / 3
          const x = avenue + s * 8.5
          if (Math.abs(avenue) < 200 || i === 0) posts.push({ x, z, yaw })
          if (Math.abs(avenue) > 200) continue
          for (const offset of [-7, 7]) {
            const tx = x + s * 2.6,
              tz = z + offset
            if (Math.abs(tx - rail(tz).x) < 8 && Math.abs(tz - Math.round(tz / 90) * 90) < 10)
              continue
            trees.push({
              x: tx,
              z: tz,
              yaw: rand() * 6.28,
              scale: 1.72 + rand() * 1.23,
              color: new T.Color(0.78 + rand() * 0.56, 0.5 + rand() * 0.72, 0.52 + rand() * 0.67),
            })
          }
        }
      }
      for (let i = 0; i < 20; i++) {
        const lane = i % 3 === 0 ? 5.14 : 1.99
        const color = rand()
        traffic.push({
          x: avenue + s * lane,
          z: -545 + i * 54.6 + rand() * 32,
          yaw,
          speed: -s * (lane > 3 ? 10.4 : 14.6),
          color:
            color < 0.25
              ? new T.Color(1, 0.48, 0.31)
              : new T.Color().setScalar(0.42 + rand() * 0.68),
        })
      }
    }
  }
  batch('Streetlights', lamp(), painted, posts)
  // One camera-facing sheet per nearby lamp for light scattered by mist.
  // Keep the base at pavement level and the bright core at the fixture.
  const mist = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 delta;
      varying float fade;
      void main(){
        vec3 source=(instanceMatrix*vec4(-1.5,6.3,0.,1.)).xyz;
        vec3 eye=cameraPosition-source;
        vec3 right=vec3(eye.z,0.,-eye.x)/max(.01,length(eye.xz));
        delta=vec2((uv.x-.5)*9.,6.3-position.y);
        vec3 p=source+right*delta.x-vec3(0.,delta.y,0.);
        fade=(1.-smoothstep(125.,285.,length(eye)))*smoothstep(.1,.55,length(eye.xz)/length(eye));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec2 delta;
      varying float fade;
      void main(){
        float d=length(delta*vec2(.82,1.));
        float cone=delta.x/(.48+max(0.,delta.y)*.52);
        float glow=.43*exp(-1.74*d)+.087*exp(-cone*cone*1.7)
          *smoothstep(-.18,.28,delta.y)*(1.-smoothstep(.25,6.3,delta.y));
        gl_FragColor=vec4(1.,.54,.21,fade*glow);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  // Give the CPU culler the full XZ extent of the rotating sheet.
  const sheet = new T.PlaneGeometry(9 * Math.SQRT2, 10).rotateY(Math.PI / 4).translate(-1.5, 5, 0)
  batch('Lamp mist', sheet, mist, posts)
  const canopy = grove()
  if (air) {
    streetHaze(painted, air)
    streetHaze(canopy.material, air)
  }
  batch('Street trees', canopy.geometry, canopy.material, trees)
  batch('Tower entrances', entrance(), painted, entries)
  batch('Transit shelters', shelter(), painted, stops)
  const cars = batch('Road traffic', sedan(), painted, traffic)
  cars.instanceMatrix.setUsage(T.DynamicDrawUsage)
  cars.frustumCulled = false
  cars.userData = { moving: true, radius: 14 }
  const beam = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    vertexShader: `
      varying vec2 local;
      varying float range;
      void main(){
        local=position.xz;
        vec4 p=instanceMatrix*vec4(position,1.);
        range=distance(p.xyz,cameraPosition);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 local;
      varying float range;
      void main(){
        float t=max(0.,-local.y-2.);
        float edge=abs(abs(local.x)-.71)/(.37+.19*t);
        vec3 head=vec3(.32,.63,1.)*exp(-edge*edge-.25*t);
        float rear=max(0.,local.y-2.3);
        float lens=(abs(local.x)-.69)/(.23+.135*rear);
        vec3 tail=vec3(1.48,.037,.014)*exp(-lens*lens-.74*rear)*(1.-smoothstep(3.,4.2,rear));
        vec3 light=local.y<0.?head:tail;
        float fade=smoothstep(1.55,2.37,abs(local.y))*(1.-smoothstep(7.,12.,t));
        float shadow=(1.-smoothstep(.81,1.78,abs(local.x)))*(1.-smoothstep(2.,3.,abs(local.y)));
        gl_FragColor=vec4(light*fade*(1.-smoothstep(2.5,4.,abs(local.x))),.76*shadow)*exp(-.0038*range);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const quad = new T.PlaneGeometry(8, 19).rotateX(-Math.PI / 2).translate(0, 0.07, -3)
  const pools = batch('Headlights', quad, beam, traffic)
  pools.instanceMatrix = cars.instanceMatrix
  pools.frustumCulled = false
  return {
    update(time) {
      traffic.forEach(({ x, z, yaw, speed }, i) => {
        const along = T.MathUtils.euclideanModulo(z + time * speed + 572, 1092) - 572
        m.makeRotationY(yaw).setPosition(x, 0, along)
        cars.setMatrixAt(i, m)
      })
      cars.instanceMatrix.needsUpdate = true
    },
    dispose() {
      group.children.forEach((mesh) => {
        mesh.dispose()
        mesh.geometry.dispose()
      })
      canopy.material.map.dispose()
      canopy.material.dispose()
      painted.dispose()
      mist.dispose()
      beam.dispose()
      parent.remove(group)
    },
  }
}
