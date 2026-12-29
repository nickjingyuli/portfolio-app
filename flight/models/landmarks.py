"""Architecture kit for Chicago 2089. Z up, units in metres.

Tower lots are a maximum 70 x 66 m, scaled by the district layout.
A separate 200 m bridge mesh spans the gap between a pair of foundations.
"""

from math import cos, sin, tau
from mathutils import Vector


def build(verts, face, box, extrude, outline, mast, finish):
    def beam(a, b, width, mat, depth=None):
        """Box beam with its local Z axis between two connection points."""
        a, b = Vector(a), Vector(b)
        axis = (b - a).normalized()
        up = Vector((0, 0, 1)) if abs(axis.z) < .95 else Vector((0, 1, 0))
        u = axis.cross(up).normalized() * (width / 2)
        v = axis.cross(u.normalized()) * ((depth or width) / 2)
        base = len(verts)
        for point in (a, b):
            verts.extend(tuple(point + offset) for offset in (-u-v, u-v, u+v, -u+v))
        face([base+i for i in (3, 2, 1, 0)], mat)
        face([base+i for i in (4, 5, 6, 7)], mat)
        for i in range(4):
            f, g = base+i, base+(i+1) % 4
            face([f, g, g+4, f+4], mat)

    def band(points, height, top, mat, inset=1):
        """An uncapped perimeter, used for thin rainscreens and light strips."""
        first = len(verts)
        count = len(points)
        for z, scale in ((height, 1), (top, inset)):
            verts.extend((x*scale, y*scale, z) for x, y in points)
        for i in range(count):
            a, b = first+i, first+(i+1) % count
            face([a, b, b+count, a+count], mat)

    def circle(r, n=32):
        return [(cos(i*tau/n)*r, sin(i*tau/n)*r) for i in range(n)]

    def node(side, across, radius, z):
        # Layered, bevel-edged gussets where the two diagonals intersect.
        # Each plate is recessed into the next one, with a narrow amber slot.
        def plate(distance, w, h, depth, chamfer, material):
            x, y = (w, depth) if across else (depth, w)
            box(0 if across else side*distance, side*distance if across else 0,
                z-h/2, x, y, h, material, chamfer)
        plate(radius+1.04, 5.2, 4.2, 1.04, .45, "Metal")
        plate(radius+1.58, 3.62, 2.54, .58, .25, "Ribs")
        plate(radius+1.89, 2.18, .39, .24, 0, "Metal")
        plate(radius+2.03, 1.71, .16, .09, 0, "Amber")

    # West Loop. A steel exoskeleton carries five progressively narrower bays.
    # Recess the glazing so the columns project past it from oblique angles.
    for j in range(5):
        z = j*40
        a, b = 30-j*2, 28-j*2
        box(0, 0, z+1, 2*a-2, 2*a-2, 39, "Glass", 3, (b-1)/(a-1))
        box(0, 0, z, 2*a+3, 2*a+3, 3.6, "Metal", 3)
        for k in range(4):
            band(outline(2*a+3.2, 2*a+3.2, 3), z+.5+k*.75, z+.69+k*.75, "Ribs")
        band(outline(2*a+3.3, 2*a+3.3, 3), z+3.3, z+3.58, "Amber")
        for s in (-1, 1):
            for across in (False, True):
                node(s, across, a-1, z+21)
                # Transfer floor joints and service lights between the louvers.
                for i in range(-2, 3):
                    offset = i*(a-5)*.42
                    def anchor(d, u, h):
                        x, y = s*(a+d), s*(offset+u)
                        return (-y,x,z+h) if across else (x,y,z+h)
                    # A U section wraps the ends of the louvers. Its back
                    # and ends are buried in the belt and need no faces.
                    base = len(verts)
                    for height in (.07,3.48):
                        for d,u in [(1.42,-.24),(1.9,-.24),(1.9,.24),(1.42,.24)]:
                            verts.append(anchor(d,u,height))
                    for k in range(base,base+3):
                        face([k,k+1,k+5,k+4],"Metal")
                    base = len(verts)
                    for d, h in [(1.898,2.32),(1.99,2.91)]:
                        for u in (-.09,.09):
                            verts.append(anchor(d,u,h))
                    face([base,base+1,base+3,base+2],"Amber")
            for t in (-1, 1):
                beam((s*(a-2), t*(a-2), z), (s*(b-2), t*(b-2), z+40), 3.35, "Metal")
                beam((s*a, t*(a-2), z+2), (s*b, t*(b-2), z+40), .48, "Line")
                for transpose in (False, True):
                    def point(x, y, height):
                        return (y, x, height) if transpose else (x, y, height)
                    beam(point(s*a, t*(a-2), z+2), point(s*b, -t*(b-2), z+40), 1.35, "Ribs", 1.9)
                    beam(point(s*(a+1), t*(a-2), z+2), point(s*(b+1), -t*(b-2), z+40), .25, "Metal")
                    for offset in (8, 16):
                        beam(point(s*(a-1), t*offset, z+3), point(s*(b-1), t*offset, z+40), .36, "Ribs")
    box(0, 0, 200, 43, 43, 3, "Metal", 4)
    box(0, 0, 203, 39, 39, 5, "Glass", 4)
    box(0, 0, 208, 40, 40, .65, "Amber", 4)
    for x in (-13, 13):
        mast(x, 0, 208.6, 34)
        for y in (-10, 10):
            beam((x, y, 208), (x, 0, 222), .87, "Ribs")
        for z in (214, 226, 234):
            box(x, 0, z, 5.6, .81, .52, "Ribs")
    finish("WestLoop")

    # Lakeshore. Each balcony has a different outline, with deep alternating
    # bays and rounded corners wrapping a continuous glass cylinder.
    def shore(level, extra=0):
        points = []
        for i in range(32):
            angle = tau*i/32
            r = 29.4+extra+2.5*sin(3*angle+level*.29)+1.25*cos(5*angle-level*.23)
            points.append((r*cos(angle), .91*r*sin(angle)))
        return points

    extrude(circle(25, 48), 0, 199.6, "Glass")
    for i in range(40):
        floor = i*5
        contour = shore(i)
        extrude(contour, floor, .64, "Ribs", .994)
        # Low parapet and raised handrail. Leave daylight under the top
        # rail and close its underside so it reads when flying up from below.
        band(shore(i, -.25), floor+.64, floor+1.17, "Metal")
        band(shore(i, -.1), floor+1.56, floor+1.71, "Line" if i % 6 == 3 else "Ribs")
        band(shore(i, -.1)[::-1], floor+1.56, floor+1.56, "Metal", .989)
        for k in range(0,32,2):
            x,y = contour[k]
            # A folded stanchion straddles the joint between adjacent panels.
            base = len(verts)
            for dz in (1.14, 1.58):
                for u in (-1,0,1):
                    px,py = contour[(k+u)%32]
                    verts.append((x*.993+(px-x)*.025,y*.993+(py-y)*.025,floor+dz))
            for p in (base,base+1):
                face([p,p+1,p+4,p+3],"Ribs")
            if k % 4:
                continue
            # Deep, staggered privacy screens between apartment terraces.
            length = (x*x+y*y)**.5
            if length < 27:
                continue
            beam((x*24.52/length,y*24.52/length,floor+2.05),
                 (x*.98,y*.98,floor+2.05),.28,"Metal",2.88)
            # Recessed warm downlights face the street, not the apartments.
            if i and (k//4+i)%3:
                a = tau*k/32
                base = len(verts)
                for u,v in ((-.85,-.14),(-.85,.14),(.85,.14),(.85,-.14)):
                    verts.append((x*.946+u*sin(a)+v*cos(a),
                                  y*.946-u*cos(a)+v*sin(a),floor-.05-v*.37))
                face([base+j for j in range(4)],"Amber")
    for i in range(16):
        a = i*tau/16
        box(25*cos(a), 25*sin(a), 0, .42, .42, 200, "Ribs")
    extrude(shore(40), 199.5, 1.2, "Ribs")
    extrude(circle(19), 200.7, 6, "Glass")
    extrude(circle(21), 206.7, .84, "Line")
    for i in range(16):
        a = i*tau/16
        beam((23*cos(a), 23*sin(a), 200), (15*cos(a+.35), 15*sin(a+.35), 219), 1.2, "Ribs")
    extrude(circle(15.6), 218.7, 1.2, "Metal")
    band(circle(15.72), 219.4, 219.78, "Line", .99)
    mast(0, 0, 219.84, 17)
    finish("Lakeshore")

    # Meridian. Art Deco setbacks, bronze-toned illuminated flutes, flying
    # buttresses at the lantern, and a central broadcast spire.
    for z, h, w in [(0, 73, 62), (73, 56, 51), (129, 38, 39), (167, 20, 29), (187, 14, 20)]:
        box(0, 0, z, w, w, h, "Glass", w*.125)
        for s in (-1,1):
            for i in range(-3,4):
                offset = w*i*.105
                spire = 2.2 + (3-abs(i))*1.25
                for across in (False,True):
                    x, y = (offset,s*w/2) if across else (s*w/2,offset)
                    box(x, y, z, 1.47, 1.47, h+spire, "Ribs", top=.72)
                    if i % 2 == 0:
                        box(x*1.003 if across else x+s*.78, y+s*.78 if across else y*1.003,
                            z+h*.5, .28, .28, h*.5+spire, "Amber")
            for t in (-1,1):
                x, y = s*w*.434, t*w*.434
                box(x, y, z, 3.22, 3.22, h+1, "Metal")
                box(x+s*1.53, y+t*1.53, z, .4, .4, h+1, "Line")
        box(0, 0, z+h-2.2, w+.74, w+.74, 2.2, "Metal", w*.125)
        band(outline(w+.88, w+.88, w*.125), z+h-.87, z+h-.58, "Amber")
    for i in range(12):
        a = i*tau/12
        beam((10*cos(a), 10*sin(a), 201), (2*cos(a), 2*sin(a), 221), .87, "Ribs")
    extrude(circle(6, 12), 201, 18, "Amber", .35)
    mast(0, 0, 219, 24)
    finish("Meridian")

    # Terminal. The upper apron includes a painted touchdown ring, inset
    # approach beacons, a service lift and a braced cantilever under the slab.
    box(0, 0, 0, 57, 57, 132, "Glass", 8)
    box(0, 0, 132, 49, 49, 48, "Glass", 6)
    for z in (32, 78, 128, 175):
        w = 62 if z<132 else 54
        box(0, 0, z, w, w, 4.2, "Metal", 6)
        for i in range(5):
            band(outline(w+.25,w+.25,6), z+i*.82, z+i*.82+.22, "Ribs")
        band(outline(w+.5,w+.5,6), z+3.6, z+4.2, "Line")
    for s in (-1,1):
        for t in (-1,1):
            for a in (0,1):
                x, y = (26*s, 16*t) if a else (16*s, 26*t)
                box(x, y, 0, 5, 5, 180, "Metal", .7)
                box(x*1.09, y*1.09, 20, .59, .59, 159, "Amber")
                beam((x*.75, y*.75, 162), (x*1.14, y*1.14, 188), 1.55, "Ribs")
    box(0, 0, 179, 36, 36, 9, "Glass", 6)
    box(0, 0, 187, 66, 64, 3, "Metal", 9)
    band(outline(66.4,64.4,9), 188.45, 189.12, "Line")
    extrude(circle(25,48), 190, .48, "Ribs")
    extrude(circle(23,48), 190.48, .08, "Metal")
    for i in range(40):
        a, b = i*tau/40, (i+.96)*tau/40
        beam((18*cos(a),18*sin(a),190.62),(18*cos(b),18*sin(b),190.62),.74,"Amber",.09)
        box(24*cos(a), 24*sin(a), 190.47, .6,.6,.37,"Line")
    for x in (-4,4):
        box(x,0,190.58,2,18,.1,"LED")
    box(0,0,190.58,7,2,.1,"LED")
    box(0,28,190,24,6,7,"Metal",1)
    box(0,28,197,26,8,4,"Glass",1)
    box(0,28,201,27,9,1,"Ribs",1)
    for s in (-1,1):
        mast(s*9,28,202,16)
        for t in (-1,1):
            box(s*28,t*23,190,1,1,3,"Ribs")
            box(s*28,t*23,193,1.15,1.15,.68,"Lamp")
    finish("Terminal")

    # Enclosed pedestrian bridge. Local origin is at the deck centre. A
    # shallow catenary and vertical hangers transfer the deck load to each end.
    box(0,0,-3.2,200,10,6.4,"Glass")
    box(0,0,-4.7,200,13,1.5,"Metal")
    box(0,0,3.2,200,12,.85,"Ribs")
    for s in (-1,1):
        box(0,s*6.47,-4.35,199.8,.28,.25,"Line")
        box(0,s*5.97,3.54,199.8,.24,.25,"Amber")
        for i in range(20):
            x=-100+10*i
            beam((x,s*5.4,-3.6),(x+5,s*5.4,3.45),.47,"Ribs")
            beam((x+5,s*5.4,3.45),(x+10,s*5.4,-3.6),.47,"Ribs")
            box(x,s*5.68,-4.45,.69,.69,8.43,"Metal")
            if i%2==0:
                box(x,s*6.1,-4.85,2.4,.72,.16,"LED")
            def cable(u):
                return 6+25*(u/100)**2
            beam((x,s*5.72,cable(x)),(x+10,s*5.72,cable(x+10)),.55,"Ribs")
            box(x,s*5.72,3.6,.2,.2,cable(x)-3.6,"Ribs")
            # Swaged cable collars and stepped shoes on the bridge roof.
            box(x,s*5.72,cable(x)-.67,.61,.74,.99,"Metal",top=.87)
            box(x,s*5.72,3.91,.88,.85,1.03,"Metal",top=.46)
            if i%4==2:
                box(x,s*5.72,4.78,.55,.54,.14,"Amber")
        for i in range(9):
            box((i-4)*20,s*4.5,4.03,.57,.57,.4,"Lamp")
    for i in range(20):
        x=-95+10*i
        box(x,0,-5.1,1.06,11.5,.54,"Ribs")
        box(x,0,4,4.8,3,.73,"Metal")
        # Alternating maintenance access and slatted ventilation hatches.
        if i%2:
            for j in range(-2,3):
                box(x+j*.83,0,4.71,.44,2.69,.19,"Ribs",top=.83)
        else:
            box(x,0,4.69,3.6,2.42,.22,"Ribs",.27)
    finish("Skybridge")
