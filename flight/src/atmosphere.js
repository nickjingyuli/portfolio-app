import { airGLSL, moonGLSL } from './lighting.js'
import * as T from 'three'
import { randomSource } from './world.js'

// Periodic value noise. Bake the low and high cloud frequencies once so
// the sky and height fog can share the same slowly evolving weather.
function weatherField(data) {
  const field = new Float32Array(256 * 256)
  const smooth = (x) => x * x * (3 - 2 * x)
  const mix = (a, b, t) => a + (b - a) * t
  const rand = randomSource(897)
  for (let size = 4; size <= 256; size *= 2) {
    const grid = Float32Array.from({ length: size * size }, () => rand() - 0.5)
    const weight = 0.83 * (4 / size) ** 0.79
    for (let y = 0; y < 256; y++) {
      const v = (y * size) / 256
      const row = Math.floor(v) * size
      const next = (row + size) % grid.length
      const b = smooth(v % 1)
      for (let x = 0; x < 256; x++) {
        const u = (x * size) / 256
        const left = Math.floor(u)
        const right = (left + 1) % size
        const a = smooth(u % 1)
        const i = y * 256 + x
        field[i] += weight * mix(
          mix(grid[row + left], grid[row + right], a),
          mix(grid[next + left], grid[next + right], a),
          b,
        )
        if (size === 16) data[i * 4 + 2] = (field[i] + 0.5) * 255
      }
    }
  }
  for (let i = 0; i < field.length; i++) data[i * 4 + 1] = (field[i] + 0.5) * 255
}

// A small lunar albedo map with dark basins, bright crater rims and
// shadowed bowls. It occupies the otherwise unused alpha channel.
function moonSurface(data) {
  const rand = randomSource(209)
  for (let i = 0; i < 256 * 256; i++) {
    const offset = i * 4
    const detail = ((i * 3) % 256) + ((Math.floor(i / 256) * 3) % 256) * 256
    const maria = data[offset + 1] * 0.72 + data[detail * 4 + 1] * 0.28
    data[offset + 3] = 173 + data[offset] * 0.16 - 92 / (1 + Math.exp((maria - 106) / 8))
  }
  for (let j = 0; j < 1450; j++) {
    const cx = 256 * rand()
    const cy = 256 * rand()
    const radius = 1 + 11 * rand() ** 9
    const bound = Math.ceil(radius * 1.26)
    for (let y = Math.max(0, Math.floor(cy) - bound); y <= Math.min(255, cy + bound); y++) {
      for (let x = Math.max(0, Math.floor(cx) - bound); x <= Math.min(255, cx + bound); x++) {
        const dx = (x - cx) / radius, dy = (y - cy) / radius
        const r = dx * dx + dy * dy
        if (r > 1.5) continue
        const wall = Math.max(0, 1 - Math.abs(r - 0.78) * 2.6)
        const relief = (r < 0.78 ? -23 : 0) + wall * (39 + 73 * (dx - dy * 0.42))
        data[(y * 256 + x) * 4 + 3] += relief
      }
    }
  }
}

export function noiseMap() {
  const rand = randomSource(431)
  const data = new Uint8ClampedArray(256 * 256 * 4)
  for (let i = 0; i < data.length; i += 4) data[i] = rand() * 256
  weatherField(data)
  moonSurface(data)
  const map = new T.DataTexture(new Uint8Array(data.buffer), 256, 256, T.RGBAFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export function nightSky(noise, clock) {
  return new T.ShaderMaterial({
    uniforms: { noiseTex: { value: noise }, clock },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 direction;
      uniform sampler2D noiseTex;
      uniform float clock;
      void main(){
        vec3 dir=normalize(direction);
        vec3 moon=${moonGLSL};
        float d=length(dir-moon);
        float h=max(0.,dir.y);
        float forward=max(0.,dot(dir,moon));
        float dusk=pow(forward,9.);
        vec3 horizon=mix(vec3(.083,.17,.34),vec3(.63,.237,.164),dusk);
        vec3 color=mix(vec3(.002,.006,.03),horizon,exp(-h*8.1));
        color+=vec3(.105,.048,.245)*exp(-h*3.8)*(.36+.64*dusk);
        // Slightly different temperatures and apparent sizes for stars.
        vec2 s=vec2(atan(dir.z,dir.x),asin(clamp(dir.y,-1.,1.)))*395.;
        float spark=textureLod(noiseTex,(floor(s)+.5)/256.,0.).r;
        float point=1.-smoothstep(0.,.21+.2*step(.998,spark),length(fract(s)-.5));
        color+=mix(vec3(.49,.7,1.),vec3(1.,.82,.61),fract(spark*731.))*
          point*step(.993,spark)*smoothstep(.035,.34,h)*(1.-.74*dusk);
        // Two moving strata. Project rays to fixed altitudes so clouds
        // shift more quickly than the stars as the pilot gains altitude.
        vec2 plane=dir.xz/(h+.045);
        vec2 uv=(cameraPosition.xz+plane*(880.-cameraPosition.y))/4920.;
        vec2 drift=vec2(.00091,.00022)*clock;
        vec2 base=texture2D(noiseTex,uv+drift).gb;
        vec2 curl=texture2D(noiseTex,uv*3.45+drift*3.7+base.y*.21).gb;
        float fine=texture2D(noiseTex,uv*12.6+drift*13.+curl.y*.26).g;
        float depth=base.x*.54+curl.x*.32+fine*.14;
        float edge=texture2D(noiseTex,uv+drift+vec2(.002,-.009)).g-base.x;
        float cirrus=texture2D(noiseTex,plane*vec2(.115,.41)+drift*1.6+.46).g;
        float veil=smoothstep(.44,.81,cirrus)*smoothstep(.005,.22,h);
        color+=vec3(.096,.103,.174)*veil*(.42+dusk);
        // Forward scattering stays visible through thin cloud cover.
        vec3 halo=vec3(.56,.72,1.)*(.24*exp(-d*10.)+.57*exp(-d*29.));
        color+=halo;
        float disk=1.-smoothstep(.0508,.052,d);
        if(disk>0.){
          vec3 right=normalize(cross(moon,vec3(0.,1.,0.)));
          vec2 xy=vec2(dot(dir,right),dot(dir,cross(right,moon)))/.052;
          float limb=sqrt(max(0.,1.-dot(xy,xy)));
          float lunar=textureLod(noiseTex,xy*.475+.5,.6).a;
          float light=clamp(.72*limb+.26-.27*xy.x+.19*xy.y,.12,1.);
          vec3 surface=vec3(1.36,1.43,1.55)*(.056+lunar*1.33)*(.36+.64*light);
          color=mix(color,surface,disk);
        }
        float cover=smoothstep(.397,.67,depth)*smoothstep(.006,.093,h);
        float rim=max(0.,.61-depth+edge*.63);
        vec3 shadow=mix(vec3(.006,.014,.045),vec3(.075,.055,.129),dusk);
        vec3 underglow=vec3(.34,.117,.075)*exp(-h*9.)*(.28+dusk);
        vec3 cloud=shadow+underglow+vec3(.57,.71,1.)*(.08+rim)*(.14+1.75*exp(-d*5.6));
        color=mix(color,cloud,cover*(.91-.44*disk));
        color+=halo*(.25+rim)*cover;
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

export function tunnelGlass(cube) {
  return new T.ShaderMaterial({
    uniforms: { skyline: { value: cube }, head: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vN,vPos;
      void main(){
        vN=normal;
        vPos=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform samplerCube skyline;
      uniform float head;
      varying vec3 vN,vPos;
      void main(){
        vec3 V=normalize(vPos-cameraPosition);
        vec3 n=normalize(vN);
        float rim=pow(1.-abs(dot(V,n)),2.45);
        vec3 env=textureLod(skyline,reflect(V,n),1.4).rgb;
        float glint=pow(max(0.,dot(reflect(V,n),${moonGLSL})),270.);
        vec3 color=vec3(.025,.087,.145)+env*vec3(.8,1.32,1.7)+glint*2.3;
        // The passing carriages wash the inside of the tube with light.
        float z=vPos.z-head;
        float cars=1.-smoothstep(48.,61.,abs(z-45.));
        float strip=exp(-7.*abs(n.y+.14))*(.68+.32*cos(z*.349066));
        float rear=exp(-.026*(z-98.)*(z-98.));
        color+=vec3(.018,.56,.95)*cars*(.12+strip)+vec3(.97,.048,.22)*rear*abs(n.x);
        gl_FragColor=vec4(color,(.21+.72*rim)*exp(-distance(vPos,cameraPosition)*.0018));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

// Pavement is evaluated in metres, on the same grid as the lamp and car batches.
export function pavement(cube, air) {
  return new T.ShaderMaterial({
    uniforms: { skyline: { value: cube }, ...air },
    vertexShader: `
      varying vec3 pos;
      void main(){
        pos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      ${airGLSL}
      varying vec3 pos;
      uniform samplerCube skyline;
      float ink(float d,float aa){
        return 1.-smoothstep(-aa,aa,d);
      }
      // Intersect the mirror ray with the plane of the lamp heads. Use
      // the nearest fixture and stretch its highlight at grazing angles.
      float lampReflection(vec3 V,float wet,float grain,float aa){
        vec2 hit=pos.xz+V.xz*6.3/max(-V.y,.01);
        float center=62.+107.*clamp(floor((abs(hit.x)-8.5)/107.),0.,3.);
        float pitch=center<200.?91./3.:91.;
        float extra=center<200.?1.:0.;
        float row=clamp(floor((475.-hit.y)/pitch+.5),-extra,1001./pitch+extra);
        float side=abs(hit.x)<center?-1.:1.;
        vec2 offset=vec2(abs(hit.x)-center-side*7.,hit.y-475.+row*pitch);
        offset.x*=hit.x<0.?-1.:1.;
        vec2 axis=V.xz/max(length(V.xz),.001);
        float streak=dot(offset,axis);
        float spread=.35+.47*(1.-wet)+min(aa,1.);
        float width=length(offset-axis*streak)/spread;
        float height=streak*max(.12,-V.y)*.62/spread;
        float shape=width*width+height*height;
        return (exp(-shape*2.8)+.21*exp(-shape*.24))*(.17+wet)*(.24+1.4*grain);
      }
      void main(){
        vec2 uv=pos.xz;
        vec3 V=normalize(pos-cameraPosition);
        float dist=length(pos-cameraPosition);
        float aa=max(.013,.6*max(fwidth(uv.x),fwidth(uv.y)));
        float avenue=abs(uv.x)-(62.+107.*max(floor((abs(uv.x)-8.5)/107.),0.));
        float crossStreet=mod(uv.y-475.,91.)-45.5;
        float x=abs(avenue),z=abs(crossStreet);
        float road=ink(min(x-7.3,z-3.7),aa);
        float grain=texture2D(noiseTex,uv*.12).r;
        vec2 film=texture2D(noiseTex,uv*vec2(.034,.064)).rg;
        float wet=smoothstep(.24,.71,film.y*.64+film.x*.19+grain*.17);
        vec2 slab=abs(fract(uv/2.4)-.5);
        float joint=ink(min(slab.x,slab.y)*2.4-.023,aa);
        vec3 concrete=vec3(.066,.079,.113)*(.68+.64*grain-.31*joint);
        vec3 albedo=mix(concrete,vec3(.012,.019,.034)*(.82+.36*grain),road);
        float curb=ink(abs(min(x-7.43,z-3.83))-.12,aa);
        float stop=ink(abs(z-9.)-.22,aa)*ink(x-7.,aa)*step(0.,crossStreet*avenue);
        float lane=ink(abs(x-3.55)-.085,aa)*ink(abs(mod(uv.y,7.)-3.5)-1.65,aa);
        float crossing=ink(abs(z-6.4)-1.42,aa)*ink(x-6.9,aa)*ink(abs(fract(x)-.5)-.26,aa);
        crossing+=ink(abs(x-9.3)-1.37,aa)*ink(z-3.35,aa)*ink(abs(fract(z)-.5)-.26,aa);
        float close=1.-smoothstep(.3,1.3,aa);
        albedo+=vec3(.38,.46,.55)*(curb+stop+crossing+lane*step(10.,z))*close;
        albedo+=vec3(.64,.31,.059)*ink(abs(x-.18)-.075,aa)*step(9.,z)*close;
        vec4 light=illumination(pos+vec3(0.,2.,0.));
        float pitch=abs(uv.x)<215.?91./3.:91.;
        float along=mod(uv.y-475.+pitch*.5,pitch)-pitch*.5;
        float gate=exp(-.044*((avenue-16.)*(avenue-16.)+.35*along*along));
        gate*=1.-smoothstep(10.,16.,45.5-z);
        float paving=ink(abs(x-13.7)-.22,aa)*step(5.,z);
        albedo+=vec3(.21,.24,.29)*paving*close;
        albedo+=vec3(.42,.28,.10)*ink(z-.09,aa)*step(12.,x)*close;
        float pool=exp(-.022*(pow(abs(x-7.),2.)+along*along));
        vec3 sky=vec3(.29,.42,.78)*(.47+.53*light.r)*(.27+.73*light.g);
        vec3 indirect=spill(light)*1.42+vec3(1.,.52,.22)*gate*1.76+vec3(1.,.54,.194)*pool*1.86;
        vec3 color=albedo*(sky+indirect);
        vec3 reflected=reflect(V,vec3(0.,1.,0.));
        reflected.xz+=(vec2(grain,film.x)-.5)*(.28-.21*wet);
        vec3 city=textureLod(skyline,reflected,3.35-2.1*wet).rgb;
        color+=city*(.048+.43*wet)*(.41+road)*pow(1.-abs(V.y),1.25);
        color+=vec3(.12,.055,.021)*pool*(.27+wet);
        color+=vec3(1.95,.86,.28)*lampReflection(V,wet,film.x,aa)*(.25+.75*road)*close;
        color+=vec3(.29,.15,.094)*gate*wet;
        float tile=texture2D(noiseTex,(floor(uv/2.4+.5)+.5)/256.).r;
        color+=vec3(.037,.046,.079)*(1.-road)*(.4+.6*light.r)*(.48+.5*tile+.35*grain);
        color*=1.-.36*joint*close*(1.-road);
        float recess=ink(abs(avenue-20.)-5.4,aa)*ink(45.5-z-8.1,aa);
        color*=1.-.68*recess;
        float edging=ink(abs(avenue-16.)-.14,aa)*step(6.,z)*step(z,33.);
        color+=vec3(.26,.16,.07)*edging*close;
        // Darken the trunk and the softer canopy shadow cast away from
        // the nearest lamp. Include the sidewalk diffuse fill in the shadow.
        vec2 trunk=vec2(x-11.1,abs(along)-7.);
        vec2 canopy=trunk-vec2(1.85,3.15);
        float tree=.77*exp(-1.28*dot(trunk,trunk))+.48*exp(-.174*dot(canopy,canopy))*(.66+.68*film.x);
        vec2 post=vec2(x-8.5,along);
        float foot=.76*exp(-2.8*dot(post,post));
        color*=1.-close*max(foot,tree*step(abs(uv.x),200.));
        gl_FragColor=vec4(aerial(color,pos),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}
