import * as T from 'three'
import { buildings, bridges, rail, signs } from './world.js'

export const moonDirection = new T.Vector3(0.064, 0.281, -1).normalize()
export const moonGLSL = `vec3(${moonDirection.toArray().join(',')})`

// Bake a low-frequency lighting volume once. X and Z span 1152 m, with a
// vertical slice every 6 m. Channels store sky visibility, moon visibility
// and warm/cool spill from nearby windows and illuminated signs.
export function bakeLight(skyline) {
  const width = 144,
    levels = 72,
    plane = width * width
  const data = new Uint8Array(plane * levels * 4)
  const solid = new Uint8Array(plane * levels)
  function stamp(x, z, rx, rz, bottom, top) {
    const index = (v) => T.MathUtils.clamp(Math.round(v / 8 + width / 2), 0, width)
    const left = index(x - rx),
      right = index(x + rx),
      start = index(z - rz),
      end = index(z + rz)
    for (let k = Math.max(0, Math.floor(bottom / 6)); k < Math.min(levels, Math.ceil(top / 6)); k++)
      for (let row = start; row < end; row++) {
        const base = k * plane + row * width
        solid.fill(1, base + left, base + right)
      }
  }
  for (const { x, z, w, h } of buildings) stamp(x, z, w * 29, w * 27, 0, h)
  for (const { x, z, w, d, h } of skyline) stamp(x, z, w / 2, d / 2, 0, h)
  for (const { x, z, y, span } of bridges) stamp(x, z, span / 2, 6, y - 4, y + 5)
  // Only the load-bearing parts of the transparent tube block the sky.
  const track = Array.from({ length: width }, (_, row) => rail((row + 0.5 - width / 2) * 8))
  for (const { x, y, z } of track) stamp(x, z, 4, 4, y - 10, y - 5)
  for (let z = -540; z <= 540; z += 90) {
    const p = rail(z)
    stamp(p.x, z, 4, 4, 0, p.y - 10)
  }
  const shadow = new Float32Array(plane * levels)
  // Propagate occlusion downwards from the moon, widening the penumbra
  // with distance. The ray slopes towards negative Z like the sky disk.
  const ring = [1, 1 + width, width, width - 1, -1, -1 - width, -width, 1 - width]
  const stepX = (6 / 8) * moonDirection.x / moonDirection.y
  const stepZ = (6 / 8) * moonDirection.z / moonDirection.y
  const dx = Math.floor(stepX), dz = Math.floor(stepZ)
  const fx = stepX - dx, fz = stepZ - dz
  for (let k = levels - 1; k >= 0; k--) {
    for (let z = 0; z < width; z++)
      for (let x = 0; x < width; x++) {
        const i = k * plane + z * width + x
        const a = i + plane + dz * width + dx
        let shade = 0
        if (k < levels - 1 && z + dz >= 0 && z + dz < width - 1 && x + dx >= 0 && x + dx < width - 1) {
          shade =
            0.97 *
            ((1 - fx) * ((1 - fz) * shadow[a] + fz * shadow[a + width]) +
              fx * ((1 - fz) * shadow[a + 1] + fz * shadow[a + width + 1]))
        }
        shadow[i] = solid[i] || shade
        data[4 * i + 1] = Math.round((1 - shade) * 255)
        // Sample the surrounding sky hemisphere with two rings. A nearby
        // obstruction matters more than a distant one at the same angle.
        let occ = 0,
          warm = 0,
          cool = 0
        if (x >= 4 && x < width - 4 && z >= 4 && z < width - 4 && k < levels - 4) {
          for (let j = 0; j < 8; j++) {
            const step = ring[j]
            occ += solid[i + step + plane] * 2 + solid[i + 4 * step + 4 * plane]
            const glow = solid[i + step] + solid[i + step * 2] * 0.5
            if ((x + step + z + k) % 5 < 2) warm += glow
            else cool += glow
          }
        }
        data[4 * i] = Math.round(255 - (207 * occ) / 24)
        data[4 * i + 2] = warm * 18
        data[4 * i + 3] = cool * 18
      }
  }
  // Bake the blue guide lights and rose stripe into nearby surfaces and air.
  for (const [row, p] of track.entries()) {
    const center = Math.floor(p.x / 8 + width / 2)
    for (let k = Math.floor(p.y / 6) - 5; k <= Math.floor(p.y / 6) + 5; k++) {
      const dy = k * 6 + 3 - p.y
      for (let x = center - 4; x <= center + 4; x++) {
        const dx = (x + 0.5 - width / 2) * 8 - p.x
        const i = (k * plane + row * width + x) * 4
        const strip = Math.max(0, 1 - ((dx - 3) ** 2 + (dy + 4) ** 2) / 441)
        const blue = Math.max(0, 1 - ((Math.abs(dx) - 10) ** 2 + dy * dy) / 625)
        data[i + 2] = Math.min(255, data[i + 2] + 94 * strip ** 2)
        data[i + 3] = Math.min(255, data[i + 3] + 173 * blue ** 2)
      }
    }
  }
  for (const [sx, sy, sz, , art] of signs) {
    for (let k = 0; k < levels; k++) {
      if (Math.abs(6 * k - sy) > 65) continue
      for (let z = 0; z < width; z++) {
        const dz = 8 * (z + 0.5 - width / 2) - sz
        if (Math.abs(dz) > 54) continue
        for (let x = 0; x < width; x++) {
          const dx = 8 * (x + 0.5 - width / 2) - sx
          const d = dx * dx + dz * dz + (0.8 * (k * 6 + 3 - sy)) ** 2
          const glow = Math.max(0, 1 - d / 2800) ** 2
          const i = (k * plane + z * width + x) * 4
          data[i + 2] = Math.min(255, data[i + 2] + glow * (art === 1 ? 0 : 192))
          data[i + 3] = Math.min(255, data[i + 3] + glow * (art === 0 ? 0 : 204))
        }
      }
    }
  }
  const volume = new T.Data3DTexture(data, width, width, levels)
  volume.minFilter = volume.magFilter = T.LinearFilter
  volume.needsUpdate = true
  return volume
}

export const airGLSL = `
  uniform highp sampler3D districtLight;
  uniform sampler2D noiseTex;
  uniform float clock;
  uniform bool economy;
  vec4 illumination(vec3 p){
    vec3 q=vec3(p.xz/1152.+.5,p.y/432.);
    float edge=smoothstep(.44,.5,max(abs(q.x-.5),abs(q.y-.5)));
    return mix(texture(districtLight,q),vec4(1.,1.,0.,0.),edge);
  }
  vec3 spill(vec4 light){
    return vec3(.21,.058,.039)*light.b+vec3(.019,.098,.246)*light.a;
  }
  // Integrate exponential height fog over the actual segment between eye
  // and surface. Sample wind-driven density where it crosses the mist layer.
  vec3 aerial(vec3 color,vec3 p){
    vec3 ray=p-cameraPosition;
    float dist=length(ray);
    float nearFog=exp(-cameraPosition.y*.012);
    float farFog=exp(-p.y*.012);
    float depth=abs(ray.y)<1.?nearFog:(nearFog-farFog)/(.012*ray.y);
    vec3 mid=mix(cameraPosition,p,.5);
    vec2 wind=mid.xz+vec2(1.45,.45)*clock;
    vec2 field=texture2D(noiseTex,wind/880.).gb;
    float wisps=.68*field.x+.32*texture2D(noiseTex,wind/284.+field.y*.23).g;
    float mist=smoothstep(.32,.81,wisps);
    float layer=1.-smoothstep(8.,61.,abs(mid.y-98.+(field.y-.5)*42.));
    float haze=1.-exp(-dist*(.00065+.0034*depth*(.65+.78*mist)+.00135*layer*mist));
    // A uniform branch lets slower devices keep drifting mist while
    // skipping two trilinear volume lookups per shaded fragment.
    vec4 radiance=illumination(mid);
    if(!economy){
      radiance=.4*radiance+.3*(illumination(mid-.31*ray)+illumination(mid+.31*ray));
    }
    vec3 viewDir=ray/max(dist,.01);
    float forward=clamp(dot(viewDir,${moonGLSL}),0.,1.);
    float dusk=pow(forward,7.)*exp(-abs(viewDir.y)*5.);
    vec3 air=mix(vec3(.018,.036,.091),vec3(.048,.089,.181),radiance.r);
    air+=vec3(.122,.036,.029)*dusk*(.36+.64*radiance.r);
    float scatter=pow(forward,13.)*radiance.g*(.32+.68*mist);
    air+=spill(radiance)*(.38+.48*mist)+vec3(.09,.136,.22)*scatter;
    return mix(color,air,haze);
  }
`

// Keep Three's PBR lighting and environment filtering. Use world-space
// coordinates because the Blender export shares UVs on non-glass panels.
export function weather(material, uniforms, concrete = false) {
  material.customProgramCacheKey = () => (concrete ? 'cast-concrete' : 'brushed-alloy')
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      'varying vec3 surfacePos;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      surfacePos=(vec4(mvPosition.xyz,1.)*viewMatrix).xyz + cameraPosition;`,
      )
    shader.fragmentShader = 'varying vec3 surfacePos;\n' + airGLSL + shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `
      #include <roughnessmap_fragment>
      vec3 nWorld=normalize((vec4(vNormal,0.)*viewMatrix).xyz);
      bool roof=abs(nWorld.y)>.7;
      vec3 uAxis=roof || abs(nWorld.z)>.7 ? vec3(1.,0.,0.) : vec3(0.,0.,1.);
      vec3 vAxis=roof ? vec3(0.,0.,1.) : vec3(0.,1.,0.);
      vec2 st=vec2(dot(surfacePos,uAxis),dot(surfacePos,vAxis));
      vec2 panel=st/${concrete ? 'vec2(2.8,1.75)' : 'vec2(1.6,3.6)'};
      float grain=texture2D(noiseTex,st*vec2(.16,.54)).r;
      float stains=texture2D(noiseTex,st*vec2(.021,.0016)).r;
      float finish=textureLod(noiseTex,(floor(panel)+.5)/256.,0.).r;
      float nearby=1.-smoothstep(38.,170.,length(vViewPosition));
      vec2 seam=(fract(panel+.5)-.5)/max(fwidth(panel),vec2(.001));
      vec2 lips=1.-smoothstep(vec2(.05),vec2(1.35),abs(seam));
      float joint=max(lips.x,lips.y)*nearby;
      float patina=clamp(.4*finish+.38*stains+.22*grain,0.,1.);
      // Runoff collects under horizontal joins. Cast formwork has
      // recessed tie holes, while metal catches light on its folded lips.
      float drip=(1.-smoothstep(.0,.38,1.-fract(panel.y)))*stains*nearby;
      ${concrete ? `
        vec2 hole=abs(fract(panel)-.5)-vec2(.385,.33);
        float pit=1.-smoothstep(.011,.033,length(hole));
        diffuseColor.rgb*=.66+.65*patina-(.54*pit+.12*drip)*nearby;
      ` : `
        diffuseColor.rgb*=mix(vec3(.76,.83,.94),vec3(1.18,1.09,.95),finish)*(.68+.72*patina);
      `}
      diffuseColor.rgb*=1.-.45*joint;
      roughnessFactor=clamp(roughnessFactor+.35*(patina-.46)+.14*joint-.18*drip,.1,.98);
      vec4 lightSample=illumination(surfacePos+nWorld*5.);
    `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec2 bevel=sign(seam)*lips*${concrete ? '.09' : '.29'};
        vec2 micro=vec2(stains-.5,grain-.5)*${concrete ? '.13' : '.034'};
        vec2 slope=(bevel+micro)*nearby;
        vec3 bump=mat3(viewMatrix)*(uAxis*slope.x+vAxis*slope.y);
        normal=normalize(normal-bump);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
      outgoingLight*= (.56+.44*lightSample.r)*(.67+.33*lightSample.g);
      outgoingLight+=spill(lightSample)*(.24+.35*patina)+vec3(.007,.011,.02)*lightSample.r;
      outgoingLight=aerial(outgoingLight,surfacePos);
      #include <opaque_fragment>
    `,
      )
      .replace('#include <fog_fragment>', '')
  }
  return material
}
