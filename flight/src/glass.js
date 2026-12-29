import { airGLSL, moonGLSL } from './lighting.js'
import * as T from 'three'
import { randomSource, signs } from './world.js'
import { texture } from './materials.js'

// Each tile contains a silhouette layer. The fragment shader intersects this
// plane separately from the interior walls, giving furniture its own parallax.
function furnishings() {
  const rand = randomSource(902)
  return texture(1024, 512, (c) => {
    for (let i = 0; i < 16; i++) {
      c.save()
      c.translate((i % 4) * 256, Math.floor(i / 4) * 128)
      const rect = (x, y, w, h, color = '#172231') => {
        c.fillStyle = color
        c.fillRect(x, y, w, h)
      }
      // The last canvas row (bottom UV row) is reserved for apartments.
      if (i === 14) {
        // Dining room with a cluster of three pendant lights.
        rect(64, 91, 129, 5)
        for (const x of [73, 171]) {
          rect(x, 96, 5, 30)
          rect(x - 13, 77, 28, 29, '#2e303e')
        }
        for (const [x, h] of [[89, 35], [128, 47], [167, 30]]) {
          rect(x, 0, 2, h)
          rect(x - 9, h, 20, 12, '#ffdd9b')
        }
      } else if (i === 15) {
        // Wide shelving interrupts the otherwise continuous curtains.
        rect(49, 35, 68, 90)
        for (let y = 40; y < 115; y += 21) {
          rect(53, y, 60, 17, '#716157')
          for (let x = 57; x < 104; x += 6) rect(x, y + 6, 5, 11, '#362d36')
        }
        rect(188, 47, 3, 78)
        rect(171, 36, 37, 23, '#ffefd5')
      } else if (i >= 12) {
        const x = i % 2 ? 55 : 178
        // Low sofa and cushions, side table, pendant and floor lamp.
        rect(x - 53, 95, 106, 25)
        for (let j = 0; j < 3; j++) rect(x - 46 + j * 31, 88, 29, 18, '#435165')
        for (const side of [-1, 1]) {
          rect(x + side * 51 - 5, 98, 10, 21)
          rect(x + side * 42, 117, 4, 9)
        }
        const table = 244 - x
        rect(table - 20, 99, 40, 4)
        rect(table - 2, 103, 4, 23)
        rect(table - 1, 73, 2, 26)
        rect(table - 11, 67, 22, 13, '#ffdd9b')
        if (i === 13) {
          rect(x, 0, 2, 35)
          rect(x - 16, 34, 34, 8)
          rect(x - 14, 42, 30, 3, '#ffe3ae')
        }
      } else if (i % 3 === 0) {
        rect(15, 48, 33, 76)
        for (let y = 52; y < 120; y += 12) rect(17, y, 28, 9, '#384352')
      }
      if (i < 12 && i % 4 !== 2)
        for (let j = 0; j < (i % 3 === 1 ? 1 : 2); j++) {
          const x = 35 + 100 * j + rand() * 27
          rect(x - 7, 91, 83, 4)
          rect(x - 3, 95, 3, 29)
          rect(x + 67, 95, 3, 29)
          rect(x + 15, 81, 3, 10)
          rect(x, 65, 32, 19)
          if (rand() > 0.55) rect(x + 2, 67, 28, 15, '#5fbbff')
          rect(x + 40, 71, 21, 26)
          rect(x + 49, 97, 4, 25)
          rect(x + 40, 119, 22, 3)
        }
      if (i % 2 === 1) {
        rect(15, 102, 15, 22)
        for (let n = 0; n < 18; n++) {
          c.save()
          c.translate(22, 104)
          c.rotate(rand() * 1.6 - 0.8)
          rect(0, -35 - rand() * 25, 2, 60)
          c.restore()
        }
      }
      c.restore()
    }
  })
}

export function curtainWall(cube, atlas, air, artwork) {
  const panels = signs.map(([x, y, z]) => new T.Vector3(x, y, z))
  const colors = signs.map(
    ([, , , , design]) => new T.Color(['#ff278f', '#15ceff', '#a259ff'][design]),
  )
  return new T.ShaderMaterial({
    uniforms: {
      ...air,
      skyline: { value: cube },
      rooms: { value: furnishings() },
      atlas: { value: atlas },
      signs: { value: panels },
      layouts: {
        value: signs.map(
          ([, , , angle, , w, h]) => new T.Vector4(Math.sin(angle), Math.cos(angle), 1 / w, 1 / h),
        ),
      },
      designs: { value: signs.map((sign) => sign[4]) },
      nova: { value: artwork[0] },
      orbit: { value: artwork[1] },
      aero: { value: artwork[2] },
      neon: { value: colors },
    },
    vertexShader: `
      varying vec3 pos, N;
      varying float meters,seed,floorHeight;
      void main(){
        pos=(instanceMatrix*vec4(position,1.)).xyz;
        // Towers scale independently in height and width. Correct the
        // reflection normal on tapered faces (axis-aligned instances).
        N=normalize(normal/vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z));
        floorHeight=0.;
        #ifdef BALCONIES
          floorHeight=5.*instanceMatrix[1].y;
        #endif
        vec2 span=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
        meters=uv.x*mix(span.x,span.y,abs(normal.x));
        seed=fract(sin(dot(instanceMatrix[3].xz,vec2(.147,.219)))*1738.93);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      ${airGLSL}
      uniform samplerCube skyline;
      uniform sampler2D rooms,atlas,nova,orbit,aero;
      uniform vec4 layouts[${signs.length}];
      uniform float designs[${signs.length}];
      uniform vec3 signs[${signs.length}],neon[${signs.length}];
      varying vec3 pos,N;
      varying float meters,seed,floorHeight;
      float hash(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float strip(float x,float width,float aa){
        return 1.-smoothstep(max(0.,width-aa),width+aa,abs(x));
      }
      // Trace a view ray through the glass to a room's first wall.
      vec3 roomInterior(vec2 p,vec2 slope,float variation,vec3 lamp,float aa) {
        vec2 depth=mix(-p,1.-p,step(vec2(0.),slope))/
          (slope+vec2(.00001));
        float t=clamp(min(depth.x,depth.y),0.,1.);
        vec2 q=p+slope*t;
        float ceiling=step(.999,q.y);
        float wall=step(.999,t);
        float panel=step(.44,fract(q.x*4.+variation))*step(.21,q.y)*step(q.y,.79);
        vec3 room=lamp*(.05+.37*ceiling+.19*wall+.09*q.y+.075*panel*wall);
        #ifndef BALCONIES
          float light=strip(abs(q.x-.5)-.235,.137,aa)*strip(fract(t*2.)-.45,.065,aa)*ceiling;
          room+=lamp*light*3.8;
        #endif
        room*=.55+.45*smoothstep(0.,.12,q.y);
        // A separate furniture plane sits between the front and rear walls.
        vec2 furniture=p+slope*.37;
        #ifdef BALCONIES
          vec2 tile=vec2(floor(4.*variation),0.);
        #else
          vec2 tile=vec2(mod(floor(12.*variation),4.),1.+floor(3.*variation));
        #endif
        // Discontinuous room IDs make automatic mip selection blur the
        // furniture at room boundaries. Filter within a single tile.
        float lod=clamp(log2(aa*375.),0.,4.);
        vec4 layer=textureLod(rooms,(tile+clamp(furniture,.03,.97))*.25,lod);
        #ifdef BALCONIES
          room*=vec3(.92,.83,.77);
          float glow=max(0.,1.-length(q-vec2(.23+.54*variation,.58))*1.65);
          room+=lamp*.58*glow*glow;
          room=mix(room,layer.rgb*(.018+lamp*1.13),layer.a*step(.37,t));
          float fold=strip(fract(p.x*23.)-.5,.22,min(.48,aa*23.));
          float opening=abs(p.x-.5)+.22*variation;
          float curtain=smoothstep(.46-aa,.46+aa,opening);
          return mix(room,lamp*(.085+.08*fold),curtain);
        #else
          room=mix(room,layer.rgb*(.25+lamp*.25),layer.a*step(.37,t));
          float shade=step(.61,variation)*smoothstep(1.-(variation-.6)*1.8-aa,1.-(variation-.6)*1.8+aa,p.y);
          float slat=strip(fract(p.y*19.)-.5,.32,min(.49,aa*19.));
          return mix(room,lamp*(.14+.16*slat),shade);
        #endif
      }
      void main(){
        vec3 n=normalize(N);
        vec3 V=normalize(pos-cameraPosition);
        float dist=distance(pos,cameraPosition);
        // Stable architectural scale, independent of tower height.
        vec2 coord=vec2(meters/(5.4+seed*1.7),pos.y/(floorHeight>0.?floorHeight:3.55+seed*.49));
        vec2 cell=floor(coord);
        vec2 p=fract(coord);
        vec2 fw=max(fwidth(coord)*.54,vec2(.0001));
        float aa=max(fw.x,fw.y);
        vec3 farLight=texture2D(atlas,coord*vec2(2.,1.)/64.+seed).rgb*vec3(1.,1.21,1.6);
        // Skip room and billboard work when the smallest room features
        // are subpixel. Blend to the same distant glass before branching.
        float distant=smoothstep(.095,.18,aa)*smoothstep(280.,440.,dist);
        if(economy) distant=max(distant,smoothstep(285.,450.,dist));
        vec3 hazeGlass=farLight+vec3(.009,.017,.036);
        vec3 col=hazeGlass;
        if(distant<1. || abs(n.y)>.8){
          float level=hash(vec2(cell.y,seed));
          float variation=hash(cell+seed*71.);
          float unit=hash(vec2(floor(cell.x*.33),cell.y)+seed*71.);
          float occupied=smoothstep(.54,.62,level*.28+unit*.46+variation*.26);
          vec3 lamp=mix(vec3(.48,.74,1.),vec3(1.,.61,.29),smoothstep(.66,.83,unit*.51+seed*.49));
          lamp=mix(lamp,vec3(.17,.44,1.),.6*step(.84,level));
          #ifdef BALCONIES
            lamp=mix(vec3(1.,.55,.26),vec3(.55,.78,1.),smoothstep(.51,.83,unit));
            occupied=smoothstep(.42,.56,.76*unit+.24*variation);
          #endif
          lamp*=mix(.02,occupied*(.85+1.85*variation),.97)+.01;
          vec3 side=cross(vec3(0.,1.,0.),n);
          float cosine=clamp(-dot(V,n),.001,1.);
          vec2 slope=vec2(dot(V,side)*.91,V.y*1.54)/cosine;
          float detail=1.-smoothstep(.025,.115,aa);
          if(economy) detail*=1.-smoothstep(140.,250.,dist);
          vec3 interior=farLight;
          if(detail>.001) interior=mix(farLight,roomInterior(p,slope,variation,lamp,aa),detail);

          // Slight bowing in each insulated panel breaks up the skyline reflection.
          float panel=fract(p.x*3.);
          float pane=fract(variation*4.13+floor(p.x*3.)*.382);
          vec2 bow=vec2(panel,p.y)-.5;
          vec2 warp=bow*(.013+.034*dot(bow,bow))+vec2(pane-.5,variation-.5)*.013;
          vec3 bent=normalize(n+(side*warp.x+vec3(0.,warp.y,0.))*detail);
          vec3 R=reflect(V,bent);
          float grazing=pow(1.-cosine,3.4);
          // Project the reflected ray onto a box around the capture position
          // so the skyline slides across the glass as the pilot moves.
          vec3 offset=pos-vec3(0.,160.,90.);
          vec3 bounds=vec3(330.,294.,480.);
          vec3 hit=(bounds-sign(R)*offset)/max(abs(R),vec3(.0001));
          float inside=1.-smoothstep(.72,1.,max(abs(offset.x)/330.,abs(offset.z)/480.));
          vec3 sampleRay=mix(R,normalize(offset+R*max(1.,min(hit.x,min(hit.y,hit.z)))),inside*.76);
          float runoff=textureLod(noiseTex,vec2(meters*.043,pos.y*.0018),clamp(log2(dist*.014),0.,4.)).r;
          vec3 reflection=textureLod(skyline,sampleRay,.22+pane*.39+.56*runoff+smoothstep(90.,460.,dist)*1.9).rgb;
          vec4 light=illumination(pos+n*5.);
          reflection*=.57+.43*light.r;
          float moon=pow(max(0.,dot(R,${moonGLSL})),460.);
          reflection+=vec3(.67,.81,1.)*moon*light.g;
          vec3 tint=mix(vec3(.43,.83,1.),vec3(.95,.74,1.),seed);
          tint*=mix(vec3(1.),vec3(.79+.34*pane,.86+.24*pane,1.),detail);
          vec3 glass=reflection*tint*(.41+1.23*grazing)+vec3(.002,.006,.014);
          glass+=interior*(1.-.79*grazing);

          // Sill, aluminum mullions and the floor slab between storeys.
          float edge=min(panel,1.-panel);
          float mullion=strip(edge,.028,fw.x*3.);
          float spandrel=strip(p.y-.086,.098,fw.y);
          float rim=strip(p.y-.167,.012,fw.y)+strip(panel-.017,.011,fw.x*3.);
          float reveal=strip(p.y-.122,.017,fw.y);
          vec3 metal=vec3(.009,.016,.029)+reflection*.19+vec3(.092,.136,.2)*rim;
          metal*=1.-.69*reveal;
          metal*=.44+.33*light.r+.23*light.g;
          metal+=lamp*.043*exp(-abs(p.y-.18)*12.);
          // Soft contact at the head and jambs, stronger below deep balconies.
          float recess=(1.-smoothstep(.02,.14,edge))*.34+smoothstep(.86,1.,p.y)*.56;
          #ifdef BALCONIES
            recess+=.32*smoothstep(.58,1.,p.y);
          #endif
          glass*=1.-min(.88,recess)*detail;
          col=mix(glass,metal,detail*max(mullion,spandrel));
          col+=spill(light)*.095;
          col*=1.-.17*runoff*detail*exp(-p.y*4.);
          col*=1.-.29*strip(p.y-.215,.022,fw.y)*detail;

          for(int i=0;i<${signs.length};i++){
            vec3 delta=pos-signs[i];
            // Local planar reflections. Trace the view ray against the actual
            // billboard rectangles, sharing their artwork and sweep clock.
            if(dist<280. && dot(delta,delta)<32400.){
              vec4 layoutInfo=layouts[i];
              float facing=dot(R.xz,layoutInfo.xy);
              float along=dot(delta.xz,layoutInfo.xy);
              if(facing<-.03 && along>0.){
                vec3 point=delta-R*(along/facing);
                vec2 board=vec2(dot(point.xz,vec2(layoutInfo.y,-layoutInfo.x)),point.y)*layoutInfo.zw+.5;
                if(all(lessThan(abs(board-.5),vec2(.5)))){
                  float art=designs[i];
                  float lod=1.6+dist*.005;
                  vec3 image=art<.5?textureLod(nova,board,lod).rgb:
                    (art<1.5?textureLod(orbit,board,lod).rgb:textureLod(aero,board,lod).rgb);
                  image+=vec3(.32,.63,1.)*(1.-smoothstep(.0,.013,abs(board.y-1.+fract(clock*.18+art*.34))));
                  float weight=(1.-smoothstep(80.,180.,length(delta)))*(1.-smoothstep(170.,280.,dist));
                  col+=image*(.24+.44*grazing)*weight*(1.-.85*max(mullion,spandrel));
                }
              }
            }
            delta.y*=.77;
            float falloff=max(0.,1.-dot(delta,delta)/4500.);
            col+=neon[i]*.132*falloff*falloff*(.65+reflection);
          }
          col=mix(col,hazeGlass,distant);
          if(abs(n.y)>.8) {
            vec2 tile=fract(pos.xz*.39);
            float seam=smoothstep(.02,.06,min(tile.x,tile.y));
            col=(vec3(.018,.026,.041)*seam+.16*reflection)*(.42+.58*light.g);
          }
        }
        col=aerial(col,pos);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}
