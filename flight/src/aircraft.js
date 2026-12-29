import * as T from 'three'
import { texture } from './materials.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// One draw per level of detail. Keep material boundaries from the Blender
// mesh as vertex IDs so paint, metal and glass can use a common light rig.
const finishes = ['Ribs', 'Metal', 'Trim', 'Glass', 'Line', 'LED', 'Lamp', 'Inset', 'Deck']

function airframe(asset) {
  const parts = []
  asset.traverse((part) => {
    if (!part.isMesh) return
    const finish = finishes.indexOf(part.material.name)
    if (finish < 0) throw new Error('Unknown aircraft finish ' + part.material.name)
    const g = new T.BufferGeometry()
    const { position, normal } = part.geometry.attributes
    g.setIndex(part.geometry.index)
    g.setAttribute('position', position)
    g.setAttribute('normal', normal)
    g.setAttribute('finishID', new T.Uint8BufferAttribute(new Uint8Array(position.count).fill(finish), 1))
    parts.push(g)
  })
  return mergeGeometries(parts)
}

const signals = `
  uniform float flightClock;
  float beacon(float phase){
    // Two short pulses, phased by aircraft to avoid synchronized flashes.
    float t=fract(flightClock*.78+phase);
    return 1.-smoothstep(.008,.041,min(abs(t-.08),abs(t-.215)));
  }
  vec3 engineColor(float phase){
    return mix(vec3(.065,.68,1.),vec3(1.,.31,.095),step(.78,phase));
  }
  vec3 wingColor(float x){
    return x>0.?vec3(1.,.012,.004):vec3(.012,1.,.28);
  }
`

export function aircraftFinish(material, air) {
  const markings = texture(256, 256, (ctx) => {
    for (let i = 0; i < 4; i++) {
      const y = 64 * i
      ctx.fillStyle = '#d5eaff'
      ctx.font = 'bold 42px monospace'
      ctx.fillText(['JL 08', 'JL 17', 'JL 26', 'JL 39'][i], 67, y + 45)
      ctx.fillRect(13, y + 13, 13, 34)
      ctx.fillRect(33, y + 13, 6, 34)
      ctx.fillRect(46, y + 13, 4, 34)
    }
  })
  material.addEventListener('dispose', () => markings.dispose())
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tailMark = { value: markings }
    shader.uniforms.flightClock = air.clock
    shader.uniforms.flightLight = air.districtLight
    const varyings = 'varying vec3 localPoint; varying float skin; varying vec4 cityLight;\n'
    shader.vertexShader = varyings + `
      uniform float flightClock;
      attribute float finishID;
      uniform highp sampler3D flightLight;
    ` + shader.vertexShader.replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      float theta=flightClock*sign(position.x)*13.;
      mat2 spin=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
      if(abs(finishID-7.)<.5) objectNormal.xy=spin*objectNormal.xy;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      if(abs(finishID-7.)<.5){
        vec2 hub=vec2(sign(position.x)*1.844,.027);
        transformed.xy=hub+spin*(position.xy-hub);
      }
      // Only outward tail faces carry the registration.
      skin=finishID>7.5 && normal.x*sign(position.x)<.6 ? 1. : finishID;
      localPoint=position;
      vec3 center=instanceMatrix[3].xyz;
      cityLight=texture(flightLight,vec3(center.xz/1152.+.5,center.y/432.));
    `)
    shader.fragmentShader = varyings + signals + 'uniform sampler2D tailMark;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `
        vec3 paint=vColor.rgb;
        float phase=fract(dot(paint,vec3(3.13,8.49,5.7)));
        vec3 p=localPoint;
        vec3 q=vec3(abs(p.x),p.y,p.z);
        float gloss=.305;
        float stencil=0.;
        float nearView=1.-smoothstep(22.,69.,length(vViewPosition));
        float alloy=.53;
        if(skin<.5){
          diffuseColor.rgb=paint;
          // Ceramic belly, contrasting belt line and paired engine bands.
          float stripe=1.-smoothstep(.016,.029,abs(q.y+.134));
          if(q.x>1.26 && q.x<2.4) stripe=1.-smoothstep(.052,.069,abs(q.z-.19));
          float seam=abs(fract(q.z*.84+.25)-.5);
          float cut=1.-smoothstep(.004,.012,seam);
          diffuseColor.rgb*=1.-.73*stripe;
          diffuseColor.rgb*=1.-.49*cut*nearView;
          if(q.x>1.31 && q.x<2.4){
            float band=abs(q.z+.06);
            float caution=step(.47,fract(q.z*11.+q.y*7.));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.39,.034)*(.2+.8*caution),
              nearView*(1.-smoothstep(.057,.072,band)));
          }
          diffuseColor.rgb*=.46+.54*smoothstep(-.44,-.12,q.y);
        }else if(skin>7.5){
          vec2 uvMark=vec2((-q.z-.832*(q.y-.36)-1.95)*sign(p.x)+.5,(q.y-.62)*2.67);
          if(all(lessThan(abs(uvMark-.5),vec2(.5)))){
            uvMark.y=(uvMark.y+floor(phase*4.))*.25;
            stencil=textureLod(tailMark,uvMark,clamp(log2(length(vViewPosition)*.27),0.,4.)).a*nearView;
          }
          diffuseColor.rgb=mix(vec3(.041,.06,.089),paint,step(.998,q.y));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.94,1.),stencil);
        }else if(skin<1.5){
          diffuseColor.rgb=vec3(.039,.054,.084); gloss=.38; alloy=.74;
        }else if(skin<2.5 || skin>6.5){
          diffuseColor.rgb=vec3(.41,.48,.57); gloss=.23; alloy=.87;
        }else{
          diffuseColor.rgb=vec3(.011,.046,.078); gloss=.095; alloy=.47;
        }
      `)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gloss;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=alloy;')
      .replace('#include <opaque_fragment>', `
        vec3 engine=engineColor(phase);
        float flash=beacon(phase);
        vec3 spill=vec3(.49,.083,.042)*cityLight.b+vec3(.019,.16,.54)*cityLight.a;
        outgoingLight*=.44+.36*cityLight.r+.2*cityLight.g;
        // A bright reflection on a small fairing should not read as a lamp.
        outgoingLight=outgoingLight/(1.+.62*outgoingLight);
        outgoingLight+=spill*(.24+.67*diffuseColor.rgb);
        if(skin<3.5 || skin>6.5){
          outgoingLight+=stencil*vec3(.31,.39,.47);
          // Bounce at the jet collars, running lights and beacon housing.
          vec3 d=q-vec3(1.844,.027,-2.85);
          outgoingLight+=engine*.35*max(0.,1.-dot(d,d)*1.8);
          d=q-vec3(.636,-.076,3.25);
          outgoingLight+=vec3(.31,.53,.79)*max(0.,1.-dot(d,d)*5.);
          d=q-vec3(0.,.92,-.17);
          outgoingLight+=vec3(.92,.032,.015)*flash*max(0.,1.-dot(d,d)*1.9);
        }else if(skin<4.5){
          float radius=length(q.xy-vec2(1.844,.027));
          outgoingLight=q.z< -2.?mix(vec3(4.8),engine*1.82,smoothstep(.015,.135,radius)):engine*1.8;
        }else if(skin<5.5){
          outgoingLight=vec3(2.1,3.1,4.4);
        }else if(q.x>2.7){
          outgoingLight=wingColor(p.x)*2.55;
        }else if(q.y>.8){
          outgoingLight=vec3(1.,.025,.012)*(.45+9.*flash);
        }else{
          outgoingLight=vec3(3.3,.035,.007);
        }
        #include <opaque_fragment>
      `)
  }
  return material
}

// Soft light sprites and tapered exhaust ribbons in one depth-tested draw.
// Centers are in the model's local space so a bank rotates the whole rig.
function lightRig() {
  const positions = []
  const corners = []
  const kinds = []
  const indices = []
  function quad(x, y, z, kind) {
    const first = kinds.length
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      positions.push(x, y, z)
      kinds.push(kind)
      corners.push(u, v)
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
  }
  for (const s of [-1, 1]) {
    quad(0.636 * s, -0.076, 3.332, 0) // landing lights
    quad(1.844 * s, 0.027, -2.94, 1) // engine cores
    quad(1.844 * s, 0.027, -2.91, 2) // exhaust
    quad(3.05 * s, 0.005, -2.07, 3) // wing tips
    quad(0.614 * s, 0.101, -3.13, 4) // tail
  }
  quad(0, 0.973, -0.17, 5)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(corners, 2))
  g.setAttribute('kind', new T.Float32BufferAttribute(kinds, 1))
  g.setIndex(indices)
  return g
}

function lightMaterial() {
  return new T.ShaderMaterial({
    uniforms: { flightClock: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `
      ${signals}
      attribute float kind;
      varying vec2 coord;
      varying vec3 radiance;
      varying float ribbon;
      void main(){
        float phase=fract(dot(instanceColor,vec3(3.13,8.49,5.7)));
        vec4 center=modelViewMatrix*instanceMatrix*vec4(position,1.);
        vec3 forward=mat3(modelViewMatrix)*instanceMatrix[2].xyz;
        vec3 eye=normalize(-center.xyz);
        float facing=dot(forward,eye);
        float dist=length(center.xyz);
        float size=.86;
        float falloff=1.-smoothstep(115.,655.,dist);
        vec3 engine=engineColor(phase);
        coord=uv;
        ribbon=0.;
        if(kind<.5){
          size=1.19;
          radiance=vec3(.56,.81,1.)*(.08+1.65*pow(max(facing,0.),6.));
        }else if(kind<1.5){
          size=.97;
          radiance=engine*(.08+.88*max(0.,-facing));
        }else if(kind<2.5){
          ribbon=1.;
          float t=uv.y*.5+.5;
          coord.y=t;
          float burn=.86+.11*sin(flightClock*8.+phase*24.);
          vec3 across=cross(forward,eye);
          float sideways=length(across);
          center.xyz+=across/max(.001,sideways)*uv.x*mix(.33,.048,t);
          center.xyz-=forward*t*(2.2+2.4*phase)*burn;
          radiance=engine*1.5*burn*smoothstep(.04,.4,sideways);
        }else if(kind<3.5){
          radiance=wingColor(position.x)*.84;
        }else if(kind<4.5){
          radiance=vec3(1.,.027,.006)*smoothstep(-.1,.77,-facing);
        }else{
          size=1.65;
          radiance=vec3(1.,.03,.009)*beacon(phase)*1.9;
        }
        if(ribbon<.5){
          center.xy+=uv*size*(1.+dist*.005);
          center.xyz+=eye*.055;
        }
        radiance*=falloff*smoothstep(1.,5.,dist);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying vec3 radiance;
      varying float ribbon;
      void main(){
        float r2=dot(coord,coord);
        float intensity=pow(max(0.,1.-r2),3.)/(1.+12.*r2);
        if(ribbon>.5){
          intensity=pow(1.-coord.y,2.)*pow(max(0.,1.-coord.x*coord.x),2.);
        }
        gl_FragColor=vec4(radiance*intensity,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

export function fleet(group, assets, capacity) {
  const paints = [0xedeada, 0xcd5729, 0x4682a1, 0xe0ac4b, 0x72849b, 0xd2deec, 0x995553, 0x344267]
    .map((hex) => new T.Color(hex))
  function batch(name, geometry, material) {
    const mesh = new T.InstancedMesh(geometry, material, capacity)
    mesh.name = name
    mesh.count = 0
    mesh.setColorAt(0, paints[0])
    mesh.frustumCulled = false
    mesh.userData = { moving: true, streamed: true, radius: 8 }
    group.add(mesh)
    return mesh
  }
  const shell = new T.MeshBasicMaterial()
  shell.name = 'Airframe'
  const near = batch('Skimmer', airframe(assets.getObjectByName('Skimmer')), shell)
  const far = batch('SkimmerFar', airframe(assets.getObjectByName('SkimmerFar')), shell)
  const lights = batch('Aircraft lights', lightRig(), lightMaterial())
  lights.material.forceSinglePass = true
  const close = new Uint8Array(capacity)
  function write(mesh, matrix, color) {
    mesh.setMatrixAt(mesh.count, matrix)
    mesh.setColorAt(mesh.count, color)
    mesh.count++
  }
  return {
    begin(t) {
      near.count = far.count = lights.count = 0
      lights.material.uniforms.flightClock.value = t
    },
    add(i, matrix, distanceSq) {
      const threshold = close[i] ? 136 : 116
      close[i] = distanceSq < threshold * threshold
      const color = paints[i % paints.length]
      write(close[i] ? near : far, matrix, color)
      if (distanceSq < 670 * 670) write(lights, matrix, color)
    },
    end() {
      for (const mesh of group.children) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor.needsUpdate = true
      }
    },
  }
}
