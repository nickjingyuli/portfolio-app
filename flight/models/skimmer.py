"""A twin-duct commuter. Both levels share the same lamp and engine stations.
Blender nose = -Y, port = +X. In the flight shaders the nose is +Z.
"""
from math import cos, sin, tau


def build(verts, face, box, extrude, finish, smooth):
    # Cross-sections travel nose to tail. Join only adjacent sections so
    # paint changes, glazing seals and turbine rings need no interior caps.
    octagon = [(-.65,-1),(.65,-1),(1,-.47),(1,.36),(.62,1),(-.62,1),(-1,.36),(-1,-.47)]
    def loft(x, stations, skins, profile=octagon, front=None, rear=None):
        base, n = len(verts), len(profile)
        for y, width, height, center in stations:
            verts.extend((x+u*width, y, center+v*height) for u,v in profile)
        if front:
            face(list(range(base,base+n)),front)
        for j, mat in enumerate(skins):
            row = base+j*n
            # Smooth only the axial strips of the turbines. Flat faces
            # at the intake lip and nozzle preserve their machined edges.
            if profile is not octagon and abs(stations[j][0]-stations[j+1][0])>.085:
                smooth.update(range(row,row+n))
            for i in range(n):
                a,b = row+i, row+(i+1)%n
                face([a,a+n,b+n,b],mat)
        if rear:
            face(list(reversed(range(len(verts)-n,len(verts)))),rear)

    def foil(side, outline, low, high, material, sweep=0):
        # Sweep the upper XY outline aft as the fin rises.
        polygon = [(side*x,y) for x,y in outline]
        if side<0:
            polygon.reverse()
        extrude(polygon, low, high-low, material)
        if sweep:
            for k in range(len(verts)-len(polygon),len(verts)):
                x,y,z=verts[k]
                verts[k]=(x+side*sweep*.34,y+sweep,z)

    for close in (True,False):
        waist = [(-3.46,.44,.124,-.137),(-3.08,.9,.229,-.097),(-1.38,1.17,.404,-.06),
                 (.74,1.23,.48,-.025),(2.43,.99,.38,.018),(3.07,.74,.25,.08)]
        if not close:
            waist.pop(1)
        loft(0,waist,["Ribs"]*(len(waist)-1),front="Metal",rear="Metal")
        roof = [(-2.73,.74,.085,.119),(-1.21,.932,.36,.441),
                (.72,.98,.39,.462),(1.92,.763,.14,.342)]
        loft(0,roof,["Glass"]*3,front="Trim",rear="Metal")
        loft(0,[(-1.27,.56,.035,.774),(.69,.626,.047,.85),
                (2.17,.666,.098,.345)],["Ribs","Metal"],rear="Metal")
        # Chin spoiler and dark lower hull, visible on low-altitude passes.
        if close:
            loft(0,[(-3.43,.5,.061,-.25),(-2.46,.92,.095,-.308),(-.5,1.027,.16,-.405),
                    (1.64,1.01,.134,-.369),(2.9,.72,.09,-.153)],
                 ["Metal","Metal","Metal","Trim"],front="Trim",rear="Metal")
            for y in (-1.22,.19,1.15):
                def section(t):
                    for a,b in zip(roof,roof[1:]):
                        if a[0]<=t<=b[0]:
                            r=(t-a[0])/(b[0]-a[0])
                            return (t,a[1]+(b[1]-a[1])*r+.028,a[2]+(b[2]-a[2])*r+.02,
                                    a[3]+(b[3]-a[3])*r)
                loft(0,[section(y-.049),section(y+.049)],["Trim"])
            # Aft heat exchanger and recessed running lights.
            for j in range(5):
                box(0,2.18+j*.16,.396-.021*j,1.18-.055*j,.094,.071,"Metal",top=.89)
        box(0,3.063,.067,1.31,.062,.096,"Lamp")
        box(0,.17,.867,.16,.20,.086,"Lamp")
        for s in (-1,1):
            foil(s,[(.69,-1.78),(2.99,1.41),(3.12,2.27),(2.81,2.43),(.69,1.88)],
                 -.15,.045,"Ribs")
            foil(s,[(1.68,.83),(1.97,1.42),(1.95,2.55),(1.71,2.49)],
                 .36,1.105,"Deck",.62)
            box(s*3.049,2.07,-.099,.138,.37,.188,"Lamp")
            box(s*.636,-3.242,-.076,.359,.154,.128,"LED")
            box(s*.614,3.064,.101,.201,.099,.139,"Lamp")
            if close:
                foil(s,[(1.15,-1.22),(2.91,1.324),(2.94,1.46),(1.14,-.89)],
                     .028,.096,"Trim")
                # Splitters below the windows and outboard anti-slip steps.
                loft(s*1.057,[(-2.1,.023,.061,.006),(-.88,.156,.104,.041),
                               (1.05,.182,.115,.079),(1.78,.056,.084,.063)],
                     ["Metal","Metal","Metal"],front="Metal",rear="Metal")
                box(s*1.215,-.116,.055,.057,1.69,.051,"Line")
                box(s*.633,-3.17,-.123,.467,.218,.219,"Metal",.059)
                box(s*.66,2.964,.055,.347,.18,.228,"Trim",.047)
                box(s*.615,.29,-.613,.244,2.17,.168,"Metal",.076)
                for j in range(3):
                    box(s*.615,.27+j*.22,-.635,.164,.096,.064,"Trim")
                foil(s,[(1.89,1.56),(2.142,2.023),(2.151,3.14),(1.928,3.108)],
                     1.074,1.138,"Ribs")
            # The intake rolls over into a recessed impeller. The aft
            # shroud flares out before tapering down to a luminous throat.
            count = 12 if close else 6
            ring = [(cos(tau*i/count),sin(tau*i/count)) for i in range(count)]
            def duct(stations, mats, front=None, rear=None):
                loft(s*1.844, [(y,r,r,.027) for y,r in stations], mats, ring, front,rear)
            if close:
                duct([(-.762,.349),(-.97,.367),(-.993,.427),(-.862,.502),(-.38,.535),
                      (.81,.48),(1.01,.475),(2.31,.469),(2.46,.495),(2.84,.414),
                      (2.92,.385),(2.92,.324),(2.77,.296)],
                     ["Metal","Trim","Ribs","Ribs","Ribs","Metal","Ribs","Trim",
                      "Metal","Trim","Trim","Metal"],front="Metal",rear="Line")
                duct([(-.982,.078),(-.871,.14),(-.747,.149)],["Trim","Metal"],front="Trim")
                for i in range(10):
                    base=len(verts)
                    for a,r,y in [(0,.121,-.841),(.25,.35,-.807),(.47,.35,-.86),(.31,.121,-.878)]:
                        t=tau*i/10+a
                        verts.append((s*1.844+r*cos(t),y,.027+r*sin(t)))
                    face([base,base+1,base+2,base+3],"Inset")
                # Cooling slats on the outside of each nozzle.
                for i in range(8):
                    angle=i*tau/8
                    base=len(verts)
                    for y,r in [(2.425,.478),(2.792,.438)]:
                        for da in (-.105,.105):
                            verts.append((s*1.844+cos(angle+da)*r,y,.027+sin(angle+da)*r))
                    face([base,base+2,base+3,base+1],"Trim")
            else:
                duct([(-.986,.453),(-.37,.524),(2.55,.46),(2.873,.355)],
                     ["Ribs","Ribs","Metal"],front="Metal",rear="Line")
        finish("Skimmer" if close else "SkimmerFar")
