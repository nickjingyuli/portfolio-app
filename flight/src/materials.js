import * as T from 'three'
import { randomSource } from './world.js'

export function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

function windows() {
  const rand = randomSource(481)
  const map = texture(1024, 1024, (ctx) => {
    ctx.fillStyle = '#050a15'
    ctx.fillRect(0, 0, 1024, 1024)
    for (let j = 0; j < 64; j++) {
      const level = rand()
      let group = 0
      for (let i = 0; i < 64; i++) {
        if (i % 4 === 0) group = rand()
        const on = rand() * 0.5 + group * 0.3 + level * 0.2 > 0.64
        const x = i * 16,
          y = j * 16
        ctx.globalAlpha = 1
        ctx.fillStyle = on
          ? ['#85baff', '#ade4ff', '#628eff', '#ffcca2', '#e6faff'][Math.floor(rand() * 5)]
          : '#395980'
        ctx.globalAlpha = on ? 0.29 + rand() * 0.7 : 0.13 + rand() * 0.37
        const size = rand() > 0.92 ? 5 : 10
        ctx.fillRect(x + 1, y + 3, 14, size)
        ctx.fillStyle = on ? '#efffff' : '#729abb'
        ctx.fillRect(x + 1, y + 3, 14, 1)
        ctx.fillStyle = '#040b20'
        if (rand() > 0.35) ctx.fillRect(x + 7, y + 3, 1, 10)
        if (rand() > 0.5) ctx.fillRect(x + 3, y + 9, 6, 4)
      }
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

const haze = `
  float dist=distance(cameraPosition,vWorld);
  float mist=1.-exp(-.00133*dist);
  float low=exp(-max(vWorld.y,0.)*.014);
  vec3 air=mix(vec3(.088,.15,.36),vec3(.29,.095,.33),.5+.5*sin(vWorld.x*.011+vWorld.z*.006));
  col=mix(col,air,mist*.91)+low*vec3(.036,.064,.15);
`

export function facade() {
  return new T.ShaderMaterial({
    uniforms: { atlas: { value: windows() } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld, vNormal;
      varying float seed;
      void main(){
        vec4 world=instanceMatrix*vec4(position,1.);
        vWorld=world.xyz;
        vNormal=normal;
        seed=fract(sin(instanceMatrix[3].x*1.21+instanceMatrix[3].z)*434.3);
        vUv=uv*vec2(.0063*length(instanceMatrix[0].xyz),.0048*length(instanceMatrix[1].xyz))+seed;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      varying vec2 vUv;
      varying vec3 vWorld,vNormal;
      varying float seed;
      void main(){
        vec3 V=normalize(vWorld-cameraPosition);
        vec3 R=reflect(V,normalize(vNormal));
        float edge=pow(1.-abs(dot(V,normalize(vNormal))),3.);
        float band=smoothstep(.67,.99,sin(10.*R.x+4.*R.y+seed*12.));
        vec3 tint=mix(vec3(.37,.8,1.),vec3(1.,.53,.86),smoothstep(.52,.99,seed));
        vec3 refl=mix(vec3(.01,.018,.045),vec3(.17,.058,.23),band)*(.3+edge);
        vec3 col=texture2D(atlas,vUv).rgb*tint*(1.6+seed*1.4)+refl;
        col+=vec3(.018,.045,.11)*edge+vec3(.048,.022,.078)*max(R.y,0.);
        ${haze}
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

export function sky() {
  const rand = randomSource(239)
  const map = texture(2048, 1024, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h)
    ;[
      [0, '#01051a'],
      [0.25, '#0a1033'],
      [0.38, '#222361'],
      [0.46, '#6659a2'],
      [0.5, '#da859b'],
      [0.56, '#344579'],
      [1, '#050b20'],
    ].forEach(([t, col]) => sky.addColorStop(t, col))
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 3100; i++) {
      c.globalAlpha = rand() * 0.85
      c.fillStyle = '#d9ecff'
      c.fillRect(rand() * w, rand() * h * 0.47, rand() * 1.9, 0.8)
    }
    for (let i = 0; i < 470; i++) {
      const x = rand() * w,
        y = h * (0.33 + rand() * 0.17)
      c.save()
      c.translate(x, y)
      c.scale(1, 0.06 + rand() * 0.13)
      const r = 15 + rand() * 151
      const cloud = c.createRadialGradient(0, 0, 0, 0, 0, r)
      cloud.addColorStop(0, rand() > 0.42 ? '#171b50' : '#b37abb')
      cloud.addColorStop(1, 'transparent')
      c.globalAlpha = rand() * 0.22
      c.fillStyle = cloud
      c.fillRect(-r, -r, 2 * r, 2 * r)
      c.restore()
    }
  })
  const dome = new T.Mesh(
    new T.SphereGeometry(1600, 60, 36),
    new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false, depthWrite: false }),
  )
  const moon = texture(512, 512, (c) => {
    const g = c.createRadialGradient(256, 256, 0, 256, 256, 256)
    ;[
      [0, '#fffaff'],
      [0.245, '#ffccdb'],
      [0.248, '#eab3ff91'],
      [0.45, '#a66aea43'],
      [1, '#8844ef00'],
    ].forEach(([t, v]) => g.addColorStop(t, v))
    c.fillStyle = g
    c.fillRect(0, 0, 512, 512)
    c.fillStyle = '#ab80bd44'
    for (let i = 0; i < 35; i++) c.fillRect(185, 214 + rand() * 99, 144, rand() * 2)
  })
  const disc = new T.Sprite(
    new T.SpriteMaterial({
      map: moon,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  )
  disc.scale.setScalar(590)
  disc.position.set(67, 307, -1160)
  dome.add(disc)
  return dome
}
