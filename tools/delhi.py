"""Bake a local OSM extract into a metric street network and block footprints.

python3 tools/delhi.py delhi.osm (Shapely 2.1+)
Source: https://api.openstreetmap.org/api/0.6/map?bbox=77.202,28.640,77.214,28.652
© OpenStreetMap contributors, ODbL 1.0. See ATTRIBUTION.md.
"""
import json
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from shapely import LineString, Polygon, box, union_all, constrained_delaunay_triangles, prepare
from math import hypot
from random import Random

root = ET.parse(sys.argv[1])
nodes = {n.get('id'): (round((77.20780-float(n.get('lon')))*97750, 2),
                       round((float(n.get('lat'))-28.64602)*110825, 2))
         for n in root.findall('node')}
area = box(-590,-650,550,650)
widths = dict(secondary=5.5, secondary_link=4, tertiary=4.6, tertiary_link=3.8,
              residential=3.55, living_street=3.1, service=3, unclassified=3.5)
roads, outlines, buildings = [], [], []

def parts(geom, kind):
    if geom.is_empty:
        return
    if geom.geom_type == kind:
        yield geom
    elif hasattr(geom, 'geoms'):
        for sub in geom.geoms:
            yield from parts(sub, kind)

def coords(p):
    return [[round(x,2),round(z,2)] for x,z in p.coords]

for way in root.findall('way'):
    t = {a.get('k'):a.get('v') for a in way.findall('tag')}
    points = [nodes[n.get('ref')] for n in way.findall('nd')]
    road = t.get('highway')
    if road in widths and t.get('access') not in ('private','no'):
        width = widths[road]
        for line in parts(LineString(points).intersection(area), 'LineString'):
            if line.length < .3:
                continue
            roads.append([t.get('name',''), width, t.get('oneway')=='yes', coords(line)])
            outlines.append(line.buffer(width,quad_segs=5))
    if 'building' in t and len(points)>=4:
        levels=t.get('building:levels','')
        buildings.append((Polygon(points).buffer(0),int(levels) if levels.isdigit() else 0))

paved=union_all(outlines).simplify(.15)
blocks=[]
clearance=paved.buffer(1.75)
for b,levels in buildings:
    for poly in parts(b.intersection(area).difference(clearance),'Polygon'):
        if poly.area>22:
            blocks.append([levels,coords(poly.simplify(.32).exterior)[:-1]])
rng=Random(64602)
# Sparse OSM courtyards get fictional shop infill along major roads only.
occupied=union_all([clearance]+[b for b,_ in buildings])
prepare(occupied)
infill=[]
for _,width,_,points in roads:
    if width<4: continue
    line=LineString(points)
    for d in range(9,int(line.length)-8,17):
        p,q=line.interpolate(d),line.interpolate(d+1)
        dx,dz=q.x-p.x,q.y-p.y
        for side in (-1,1):
            off=side*(width+rng.uniform(2.6,5))
            poly=Polygon([(p.x+dx*x-dz*(off+side*z),p.y+dz*x+dx*(off+side*z))
                          for x,z in [(-7,0),(7,0),(7,10),(-7,10)]])
            if not occupied.intersects(poly) and not any(b.intersects(poly) for b in infill):
                infill.append(poly)
                blocks.append([-1,coords(poly.exterior)[:-1]])
ground=[]
edges=[]
for p in parts(paved,'Polygon'):
    for ring in [p.exterior,*p.interiors]:
        edges.append(coords(ring))
    for tri in constrained_delaunay_triangles(p).geoms:
        ground.extend(coords(tri.exterior)[:3])
data=dict(credit='© OpenStreetMap contributors · ODbL 1.0',roads=roads,blocks=blocks,ground=ground,edges=edges)
Path('public/assets/delhi.json').write_text(json.dumps(data,separators=(',',':')))
print(len(roads),'road sections,',len(blocks),'buildings,',len(ground)//3,'road triangles')
