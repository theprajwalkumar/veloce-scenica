"""Offline Blender mesh bakery. Metres, Y up, +Z forward, like the game."""
from pathlib import Path
import gzip, json, random
from math import sin, cos, pi, tau
import bpy, bmesh
from mathutils import Vector, Matrix

out = Path(__file__).resolve().parents[1] / 'public/assets'
assets = {}
wood, iron, cream = '835235', '30363a', 'efdfc0'

def begin():
    global bm, colors
    bm = bmesh.new()
    colors = []

def shape(v, f, color, bevel=0, smooth=False):
    chunk = bmesh.new()
    verts = [chunk.verts.new(p) for p in v]
    for face in f:
        chunk.faces.new([verts[i] for i in face])
    bmesh.ops.recalc_face_normals(chunk, faces=list(chunk.faces))
    if bevel:
        bmesh.ops.bevel(chunk, geom=list(chunk.edges), offset=bevel,
                        segments=3, affect='EDGES', clamp_overlap=True)
    links = {v: bm.verts.new(v.co) for v in chunk.verts}
    for face in chunk.faces:
        poly = bm.faces.new([links[v] for v in face.verts])
        poly.material_index = len(colors)
        poly.smooth = smooth
    colors.append(int(color,16))
    chunk.free()

def beam(pos, size, color, bevel=0, roll=0):
    rot = Matrix.Rotation(roll,3,'Z')
    v = [Vector(pos)+rot@Vector(tuple((.5 if i & (1<<k) else -.5)*size[k]
                                      for k in range(3))) for i in range(8)]
    shape(v, [(0,1,3,2),(4,5,7,6),(0,4,5,1),(2,6,7,3),(0,2,6,4),(1,3,7,5)],color,bevel)

def ring(profile, color, n=64):
    # Revolve around the axle. The last pair closes the inner barrel.
    m = len(profile)
    v = [(r*cos(tau*i/n),r*sin(tau*i/n),z) for i in range(n) for r,z in profile]
    f = [(i*m+j, i*m+(j+1)%m, ((i+1)%n)*m+(j+1)%m, ((i+1)%n)*m+j)
         for i in range(n) for j in range(m)]
    shape(v,f,color,smooth=True)

def finish(name):
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    bm.normal_update()
    rows, lookup, indices = [], {}, []
    for face in bm.faces:
        for v in face.verts:
            normal = v.normal if face.smooth else face.normal
            # Dominant-axis planar UVs at one repeat per metre.
            axis = max(range(3),key=lambda k: abs(normal[k]))
            row = tuple(round(x*10000) for x in (*v.co,*normal,v.co[(axis+1)%3],
                                                  v.co[(axis+2)%3]))+(colors[face.material_index],)
            if row not in lookup:
                lookup[row] = len(rows)
                rows.append(row)
            indices.append(lookup[row])
    bounds = [[fn(r[k] for r in rows)/10000 for k in range(3)] for fn in (min,max)]
    assets[name] = dict(vertices=rows,indices=indices,bounds=bounds)
    bm.free()

for lite in (False,True):
    begin()
    profile = [(.26,-.14),(.31,-.158),(.35,-.15),(.366,-.126)]
    for z in (-.09,-.03,.03,.09):
        profile.extend([(.371,z-.006),(.361,z-.004),(.361,z+.004),(.371,z+.006)])
    ring(profile+[(r,-z) for r,z in reversed(profile[:4])],'1e2022',48 if lite else 112)
    if not lite:
        for i in range(80):
            a=i*tau/80
            for s in (-1,1):
                beam((.368*cos(a),.368*sin(a),s*.112),(.005,.017,.033),'151618',0,a)
    finish('tyreLow' if lite else 'tyre')
    begin()
    ring([(.24,-.105),(.267,-.1),(.267,.155),(.262,.166),(.251,.163),(.242,.139)],'c2ccd2')
    ring([(.002,.105),(.064,.107),(.065,.151),(.054,.158),(.002,.159)],'515761',32)
    for i in range(5):
        a=i*tau/5
        for s in (-1,1):
            beam((.15*cos(a+s*.14),.15*sin(a+s*.14),.143),(.218,.021,.027),
                 'c3cdd5',0 if lite else .005,a+s*.25)
        beam((.042*cos(a),.042*sin(a),.16),(.013,.013,.01),iron,.002,a)
    finish('rimLow' if lite else 'rim')

begin()
ring([(.035,.05),(.219,.05),(.219,.076),(.035,.076)],'85878a')
for i in range(40):
    a=i*tau/40
    beam((.19*cos(a),.19*sin(a),.077),(.013,.007,.003),iron,0,a)
beam((-.167,.03,.09),(.082,.189,.06),'bf3023',.019,-.2)
finish('brake')

begin()
for y in (.37,.46,.55):
    beam((0,y,-.18), (1.68,.08,.065),wood,.009)
for z in (-.1,.01,.12):
    beam((0,.39,z),(1.68,.06,.098),wood,.007)
for x in (-.64,.64):
    for z in (-.15,.14):
        beam((x,.18,z),(.066,.4,.062),iron,.006)
    beam((x,.59,-.23),(.06,.47,.066),iron,.007)
for y in (.66,.76,.86):
    beam((0,y,-.18),(1.68,.083,.056),'a36840',.009)
finish('bench')

begin()
beam((0,0,0),(.44,.02,.73),'202528',.007)
for i in range(12):
    beam((0,.013,i*.058-.32),(.416,.015,.026),'535554',.004)
finish('drain')

begin()
beam((0,-.42,0),(16.24,.8,7.98),'857f74',.052)
for side in (-1,1):
    x=side*7.85
    beam((x,-4.7,0),(1.12,8,1.64),'857f74',.07)
    beam((x,.19,0),(.52,.34,8),'a8a090',.026)
    beam((x,1.23,0),(.29,.19,8),cream,.026)
    for i in range(16):
        z=i*.5-3.75
        beam((x,.72,z),(.151,.89,.146),'b5aa96',.021)
        beam((x,1.02,z),(.24,.16,.21),'a39882',.017)
finish('viaduct')

for lite in (False,True):
    begin()
    for i in range(27):
        a,b = pi*i/27+.002, pi*(i+1)/27-.002
        p=[(r*cos(t),3.1+r*.73*sin(t),z) for z in (-1.1,1.1)
           for r in (6.65,7.55) for t in (a,b)]
        shape(p,[(0,1,3,2),(4,5,7,6),(0,4,5,1),(2,6,7,3),(0,2,6,4),(1,3,7,5)],
              ['847a69','a39886','918877'][i%3],0 if lite else .018)
    for side in (-1,1):
        for j in range(8):
            beam((side*7.11,j*.42-.04,0),(1.03,.415,2.25),'968e7e',0 if lite else .018)
        beam((side*7.11,3.07,0),(1.32,.27,2.52),cream,.03)
    finish('archLow' if lite else 'arch')

# A steeply pitched inn, with dormer-like timber trusses and recessed glazing.
for style in range(2):
    begin()
    wall=['d5bd94','e3dcd1'][style]
    beam((0,3,0),(9,8,7),wall,.09)
    for s in (-1,1):
        beam((s*2.43,8.23,0),(5.7,.26,8),['703c2b','453d39'][style],.04,-s*.47)
        for j in range(13):
            beam((s*2.43,8.4,j*.62-3.72),(5.68,.055,.055),'422f28',0,-s*.47)
        for j in range(9):
            beam((s*(j+.5)*.5,7.57-j*.127,0),(.51,2.46-j*.254,7),wood)
        beam((s*4.38,3.55,3.54),(.21,7.1,.24),wood,.02)
    beam((2.8,8.6,-2),(.74,3,.74),wall,.04)
    for side in (-1,1):
        for z in (-1.85,1.85):
            for y in (1.54,4.92):
                beam((side*4.53,y,z),(.16,2.22,1.73),cream,.02)
                beam((side*4.62,y,z),(.08,2,1.51),'394551')
                beam((side*4.68,y,z),(.065,2,.076),wood)
                beam((side*4.68,y+.23,z),(.065,.076,1.6),wood)
    for floor in (0,1):
        y=1.55+floor*3.37
        beam((0,y+1.65,3.54),(9.5,.21,.32),wood,.025)
        for x in (-3,0,3):
            beam((x,y,3.53),(1.5,2.2,.17),cream,.03)
            beam((x,y,3.63),(1.28,2,.07),'29343a')
            beam((x,y,3.7),(.06,2,.06),cream)
            beam((x,y+.35,3.7),(1.3,.06,.06),cream)
            for s in (-1,1):
                beam((x+s*1.03,y,3.62),(.53,2.1,.13),['435143','823e2a'][style],.02)
        if floor:
            beam((0,y-1.03,4),(8.68,.17,1.23),wood,.02)
            beam((0,y-.12,4.56),(8.68,.1,.13),wood,.02)
            for j in range(35):
                beam((j*.25-4.25,y-.58,4.56),(.097,.9,.1),wood)
    finish('inn'+str(style))

raw=json.dumps(assets,separators=(',',':')).encode()
(out/'tour.mesh.gz').write_bytes(gzip.compress(raw,mtime=0))
print(bpy.app.version_string, {k:len(v['indices'])//3 for k,v in assets.items()})
