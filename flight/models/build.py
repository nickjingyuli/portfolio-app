"""Run in a separate Blender background process with --factory-startup.
Dimensions are metres for buildings and normalized windshield units for the cabin.
"""
import bpy
import sys
from math import cos, sin, pi, hypot
from pathlib import Path

if not bpy.app.background:
    raise RuntimeError("Use Blender --background for this generator")

scene = bpy.data.scenes.new("Chicago Flight")
bpy.context.window.scene = scene
palette = {"Glass": "13263e", "Ribs": "29364b", "Metal": "111a30", "Line": "48cfff",
           "Lamp": "ff3739", "Deck": "0e1622", "Trim": "263953", "LED": "81ecff",
           "Amber": "ff9954", "Inset": "040812"}
materials = {}
for key, color in palette.items():
    mat = bpy.data.materials.new(key)
    mat.diffuse_color = [pow(n / 255, 2.2) for n in bytes.fromhex(color)] + [1]
    materials[key] = mat

verts, faces, slots, uvs = [], [], [], []
smooth = set()
def finish(name):
    mesh = bpy.data.meshes.new(name)
    # Ground-level undersides are hidden and often overlap the footing.
    visible = [(f, m, uv) for f, m, uv in zip(faces, slots, uvs)
               if name in ("Skimmer", "SkimmerFar", "Cabin", "Skybridge") or any(verts[i][2] for i in f)]
    mesh.from_pydata(verts, [], [f for f, _, _ in visible])
    used = list(dict.fromkeys(m for _, m, _ in visible))
    for k in used:
        mesh.materials.append(materials[k])
    layer = mesh.uv_layers.new()
    for poly, (indices, key, uv) in zip(mesh.polygons, visible):
        poly.material_index = used.index(key)
        if len(indices)==4 and indices[0] in smooth:
            poly.use_smooth=True
        # Trim shares a tile. Preserve the continuous metre UVs on glazing.
        if uv is None:
            if len(indices)==4:
                uv=[(0,0),(1,0),(1,1),(0,1)]
            else:
                uv=[(.5+.5*cos(i*2*pi/len(indices)),.5+.5*sin(i*2*pi/len(indices)))
                    for i in range(len(indices))]
        for i, value in zip(poly.loop_indices, uv):
            layer.data[i].uv = value
    smooth.clear()
    mesh.update()
    scene.collection.objects.link(bpy.data.objects.new(name, mesh))
    for a in [verts, faces, slots, uvs]:
        a.clear()

def face(indices, mat, uv=None):
    faces.append(indices)
    slots.append(mat)
    uvs.append(uv)

def outline(w,d,r=0):
    a,b=w/2,d/2
    if r == 0:
        return [(-a,-b),(a,-b),(a,b),(-a,b)]
    return [(-a+r,-b),(a-r,-b),(a,-b+r),(a,b-r),(a-r,b),(-a+r,b),(-a,b-r),(-a,-b+r)]

def extrude(points,z,h,m,top=1,x=0,y=0):
    base=len(verts)
    n=len(points)
    for level,s in [(z,1),(z+h,top)]:
        verts.extend((x+a*s, y+b*s, level) for a,b in points)
    cap = "Metal" if m=="Glass" else m
    face(list(reversed(range(base,base+n))),cap)
    face(list(range(base+n,base+2*n)),cap)
    u=0
    for i,(a,b) in enumerate(points):
        j=(i+1)%n
        c,d=points[j]
        v=u+hypot(c-a,d-b)
        face([base+i,base+j,base+j+n,base+i+n],m,[(u,z),(v,z),(v,z+h),(u,z+h)])
        u=v

def box(x,y,z,w,d,h,m,r=0,top=1):
    extrude(outline(w,d,r),z,h,m,top,x,y)

def mast(x,y,z,h):
    for start,length,width in [(0,.32,2.4),(.32,.31,1.3),(.63,.37,.54)]:
        box(x,y,z+h*start,width,width,h*length,"Ribs",top=.65)
    for t in [.3,.61,.98]:
        box(x,y,z+t*h,1.1,1.1,1,"Lamp")

def crown(z,w,d):
    box(0,0,z,w,d,2.4,"Ribs",2)
    box(0,0,z+2.4,w-1,d-1,.7,"Line",2)
    for i in range(-2,3):
        box(w*i*.145,0,z+3, w*.123,d*.62,3.7,"Metal",.5)
        for j in range(5):
            box(w*i*.145,d*(j-2)*.11,z+6.7,w*.11,.5,.45,"Ribs")

# Tapered, bundled setbacks and a twin-antenna crown
for z,h,w,d in [(0,108,64,60),(108,58,52,52),(166,34,35,44)]:
    box(0,0,z,w,d,h,"Glass",4)
    for s in [-1,1]:
        for i in [-.36,-.18,0,.18,.36]:
            box(w*i,s*d/2,z,1.2,1.3,h,"Ribs")
            box(s*w/2,d*i,z,1.3,1.2,h,"Ribs")
    for off in [h*.51,h-3]:
        box(0,0,z+off,w+1,d+1,2.8,"Metal",4)
    box(0,0,z+h-1,w+1.2,d+1.2,.55,"Line",4)
crown(200,36,45)
for s in [-1,1]:
    mast(10*s,0,203,38)
finish("Relay")

# Elliptical terraces. Keep the glass round, but use just one tapered
# casting per ledge. Light inlays need no end caps inside the casting.
def oval(a,b,n=32):
    return [(a*cos(i*2*pi/n),b*sin(i*2*pi/n)) for i in range(n)]
extrude(oval(31,28),0,198,"Glass")
for j in range(1,11):
    z=j*19.65
    extrude(oval(33,30,24),z,2.35,"Ribs",.97)
    if j%3==1:
        base=len(verts)
        for dz,r in [(1.54, .985),(2.13, .978)]:
            verts.extend((x*r,y*r,z+dz) for x,y in oval(33,30,24))
        for i in range(24):
            a,b=base+i,base+(i+1)%24
            face([a,b,b+24,a+24],"Line")
# Recessed glass bays between paired, splayed sun fins. End the fins
# inside the final ledge so they don't break the crown silhouette.
for i in range(2,32,4):
    a=i*pi/16
    for side in (-1,1):
        profile=[]
        for u,v in [(-.15,-.22),(.15,-.22),(.105,1.27),(-.105,1.27)]:
            offset=side*(.54+.23*v)+u
            profile.append(((31+v)*cos(a)-offset*sin(a),(28+v)*sin(a)+offset*cos(a)))
        extrude(profile,0,197,"Metal")
for s in [-1,1]:
    box(30*s,0,0,7,12,207,"Metal",2)
    box(33.6*s,0,25,.5,1,180,"Line")
extrude(oval(25,23),198,8,"Metal",.7)
crown(206,26,24)
mast(0,0,212,17)
finish("Halo")

# Split penthouses on a chamfered plinth
box(0,0,0,62,59,124,"Glass",7)
for s in [-1,1]:
    h=76 if s>0 else 59
    box(16*s,0,124,28,55,h,"Glass",4)
    box(16*s,0,124+h,29,56,3,"Ribs",4)
    box(16*s,0,127+h,28,55,1.2,"Line",4)
    mast(17*s,0,128+h,19)
    # Projecting fins shade the outer face of each penthouse.
    for i in [-2,-1,0,1,2]:
        box(30.36*s,i*6.4,125.4,1.46,.46,h-1.2,"Ribs",top=.72)
    for t in [-1,1]:
        box(26*s,22*t,0,7,9,132+h,"Metal",1)
        box(26*s,26.7*t,125.42,1,1,h+5.58,"Line")
        box(29.7*s,22*t,24,1,1,h+107,"Line")
for z in (35,77,121):
    box(0,0,z,64,61,4,"Metal",7)
    box(0,0,z+4,64,61,.55,"Line",7)
    # Folded intake blades. Recess their returns into the mechanical
    # floor and share the tower's ribs batch instead of instancing boxes.
    for i in range(4):
        for edge,span,axis in [(32,24.7,0),(30.5,25.7,1)]:
            for side in (-1,1):
                start=len(verts)
                for d,rise in [(-.02,0),(.42,.12),(.42,.25),(-.02,.3)]:
                    for u in (-span,span):
                        a,b=side*(edge+d),side*u
                        x,y=(a,b) if axis==0 else (-b,a)
                        verts.append((x,y,z+.44+i*.78+rise))
                for v in range(start,start+6,2):
                    face([v,v+1,v+3,v+2],"Ribs")
box(0,0,157,12,23,6,"Ribs")
finish("Fork")

# Faceted cockpit. The front panel lies in XZ, with depth along Blender Y.
def panel(points, depth, mat):
    pts=[(x,depth,z) for x,z in points]
    base=len(verts)
    verts.extend(pts)
    verts.extend((x,y+.03,z) for x,y,z in pts)
    n=len(pts)
    face(list(range(base,base+n)),mat)
    for i in range(n):
        j=(i+1)%n
        face([base+i,base+j,base+j+n,base+i+n], "Inset")

for s in [-1,1]:
    def mirror(pts,d,m):
        panel([(s*x,z) for x,z in pts],d,m)
    mirror([(1.1,.38),(.898,-.39),(.68,-.78),(.36,-1.19),(1.2,-1.2)],.024,"Trim")
    mirror([(1.1,.33),(.912,-.39),(.695,-.78),(.43,-1.19),(1.2,-1.2)],.012,"Deck")
    mirror([(1.1,.19),(.941,-.42),(.718,-.817),(.69,-.82),(.917,-.397)],.008,"Inset")
    mirror([(.961,-.218),(.918,-.392),(.805,-.591),(.814,-.59),(.925,-.397),(.968,-.218)],.004,"LED")
    mirror([(0,-.68),(.24,-.68),(.32,-.73),(.7,-.73),(1.13,-.51),(1.2,-1.16),(0,-1.16)],0,"Trim")
    mirror([(0,-.70),(.24,-.70),(.32,-.75),(.7,-.75),(1.13,-.53),(1.2,-1.16),(0,-1.16)],-.012,"Deck")
    mirror([(.26,-.754),(.7,-.754),(.612,-1.12),(.33,-1.12)],-.023,"Inset")
    mirror([(.705,-.77),(1.1,-.567),(1.1,-1.08),(.636,-1.08)],-.025,"Metal")
    for j in range(12):
        x=.727+.023*j
        z=-.79+.011*j
        mirror([(x,z),(x+.015,z+.007),(x+.001,z-.045),(x-.014,z-.052)],-.034,"Inset")
        mirror([(x,z),(x+.012,z+.006),(x+.012,z-.001),(x,z-.007)],-.041,"Amber" if j<3 else "Trim")
    for j in range(4):
        x=.728+.06*j
        mirror([(x,-.906),(x+.043,-.906),(x+.036,-.958),(x-.006,-.958)],-.037,"Trim")
        mirror([(x+.003,-.912),(x+.038,-.912),(x+.037,-.922),(x+.002,-.922)],-.041,"LED" if j==1 else "Inset")
panel([(-.24,-.714),(.24,-.714),(.318,-1.105),(-.318,-1.105)],-.032,"Inset")
# Layered glareshield, fasteners and annunciators. All detail remains
# behind the windshield aperture and shares the existing material slots.
for s in [-1,1]:
    def plate(x,z,w,h,d,mat,slant=0):
        panel([(s*a,b) for a,b in [(x,z),(x+w,z+slant),(x+w,z+slant-h),(x,z-h)]], d, mat)
    plate(.27,-.738,.41,.013,-.028,"Trim")
    plate(.279,-.743,.38,.003,-.032,"Metal")
    plate(.13,-.694,.106,.008,-.027,"Metal")
    for j in range(7):
        plate(.137+j*.013,-.695,.008,.004,-.031,"Trim" if j!=2 else "LED")
    # Guarded pairs of mechanical switches.
    for j in range(3):
        x=.722+j*.072
        z=-.854+j*.026
        plate(x,z,.059,.052,-.042,"Inset",.021)
        plate(x+.004,z-.002,.05,.041,-.048,"Trim",.018)
        plate(x+.008,z-.004,.044,.028,-.052,"Deck",.016)
        plate(x+.013,z-.009,.032,.004,-.054,"Amber" if j==0 else "Metal",.012)
    for x,z in [(.713,-.783),(.687,-.925),(.953,-.638),(.249,-.733)]:
        for radius,depth,mat in [(.007,-.046,"Trim"),(.004,-.048,"Inset")]:
            panel([(s*(x+radius*.68*cos(j*pi/4)),z+radius*sin(j*pi/4)) for j in range(8)],depth,mat)
    plate(.731,-.724,.225,.009,-.036,"Trim",.113)
    plate(.737,-.723,.205,.003,-.039,"Metal",.102)
    # Canopy edge seals and the brushed metal rail behind the edge LEDs.
    panel([(s*x,z) for x,z in [(.956,-.145),(.906,-.387),(.769,-.641),
                               (.777,-.646),(.915,-.391),(.964,-.15)]],-.008,"Trim")
finish("Cabin")
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
import skimmer
skimmer.build(verts, face, box, extrude, finish, smooth)
import landmarks
landmarks.build(verts, face, box, extrude, outline, mast, finish)

bpy.ops.export_scene.gltf(filepath=str(Path(__file__).with_name('district.glb')),
    use_active_scene=True, export_format='GLB', export_yup=True)
