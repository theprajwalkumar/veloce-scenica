"""Bake the clothed walker cycle and riding pose. Requires numpy and
fast_simplification. Inputs: MakeHuman CC0 base.obj and default_weights.mhw.
Only garment helper, clothed head/neck, eyes and hands enter the game mesh.
"""
import gzip,json,sys
import numpy as np
from math import sin,cos,pi
import fast_simplification as simplify
from collections import defaultdict

vertices,groups=[],defaultdict(list)
for line in open(sys.argv[1]):
    fields=line.split()
    if not fields: continue
    if fields[0]=='v':vertices.append(list(map(float,fields[1:])))
    if fields[0]=='g':group=fields[1]
    if fields[0]=='f':
        face=[int(n.split('/')[0])-1 for n in fields[1:]]
        for j in range(2,len(face)):groups[group].append([face[0],face[j-1],face[j]])
v=np.array(vertices)
weights=json.load(open(sys.argv[2]))['weights']
bones=defaultdict(lambda:np.zeros((len(v),1)))
for key,entries in weights.items():
    for prefix,part in [('upperarm','arm'),('lowerarm','forearm'),('wrist','hand'),('finger','hand'),
                        ('metacarpal','hand'),('upperleg','thigh'),('lowerleg','shin'),('toe','foot'),('foot','foot')]:
        if key.startswith(prefix):
            for i,w in entries:bones[part+key[-1]][i]+=w
            break

def joint(name):
    return v[groups['joint-l-'+name]].mean(axis=(0,1))

def align(a,b):
    x=a/np.linalg.norm(a)
    y=b/np.linalg.norm(b)
    i,j,k=np.cross(x,y)
    skew=np.array([[0,-k,j],[k,0,-i],[-j,i,0]])
    return np.eye(3)+skew+skew@skew/(1+np.dot(x,y))

def pose(t,bike=False):
    out=v.copy()
    if bike:
        a=.61
        out=(v-[0,.49,.12])@np.array([[1,0,0],[0,cos(a),sin(a)],[0,-sin(a),cos(a)]])+[0,9.4,-3.6]
    else:
        out[:,2]+=.047*v[:,1]
        out[:,0]+=.14*cos(t)
        out[:,1]+=.19*sin(t)**2
    base=out.copy()
    for sign,suffix in [(1,'L'),(-1,'R')]:
        hip,knee,ankle,shoulder,elbow,hand=[joint(n)*[sign,1,1] for n in ['upper-leg','knee','ankle','shoulder','elbow','hand']]
        def limb(part,a,b,origin,end):
            rotation=align(b-a,end-origin)
            pts=(v-a)@rotation.T+origin
            delta=(end-origin)-rotation@(b-a)
            pts+=np.clip(((v-a)@(b-a))/np.dot(b-a,b-a),0,1)[:,None]*delta
            out[:]+=bones[part+suffix]*(pts-base)
            return rotation
        if bike:
            pelvis=np.array([1.25*sign,9.4,-3.6])
            thigh=np.array([2.75*sign,6.8,.45])
            foot=np.array([2.3*sign,3.8,-2.55])
            upper=np.array([1.87*sign,13.35,-.78])
            lower=np.array([3.2*sign,11.14,.3])
            palm=np.array([3*sign,10,2.86])
        else:
            stride=sin(t)*sign
            lift=max(0,sign*cos(t))
            pelvis=hip+[.14*cos(t),.19*sin(t)**2,0]
            thigh=np.array([sign*.98+.14*cos(t),-3.66+lift*.37,.29+1.51*stride+.85*lift])
            foot=np.array([sign*.83,-7.45+lift*.94,.04+3.02*stride-.88*lift])
            upper=shoulder+[.14*cos(t),.19*sin(t)**2,.25-.13*stride]
            lower=upper+[sign*.54,-2.24+.21*stride**2,-.32-.69*stride]
            palm=lower+[-sign*.08,-2.26+.22*stride**2,.85-.54*stride]
        limb('thigh',hip,knee,pelvis,thigh)
        limb('shin',knee,ankle,thigh,foot)
        out+=bones['foot'+suffix]*(v-ankle+foot-base)
        limb('arm',shoulder,elbow,upper,lower)
        R=limb('forearm',elbow,hand,lower,palm)
        out+=bones['hand'+suffix]*((v-hand)@R.T+palm-base)
    if not bike:out[:,1]+=8.24
    return out

frames=[pose(2*pi*t/12) for t in range(12)]+[pose(0,True)]
triangles=[]
palette=np.zeros(len(v),dtype=int)
for group in ['helper-tights','body','helper-l-eye','helper-r-eye']:
    faces=np.array(groups[group])
    if group=='body':
        mean=v[faces].mean(axis=1)
        faces=faces[(mean[:,1]>5.71)|((abs(mean[:,0])>3.92)&(mean[:,1]<2.92))]
    triangles.extend(faces)
    for i in np.unique(faces):
        x,y,z=v[i]
        if group=='helper-tights':
            palette[i]=1 if y>1.23 else 2 if y>.97 else 3 if y>-7.19 else 4 if y>-8.02 else 5
        elif group=='body':
            if y>7.5+min(.26,(z-.96)*.73) or (y>6.83 and z<.08):
                palette[i]=6
                for frame in frames:frame[i]+=[.074*x,.103,.07*(z-.5)]
            elif 6.76<y<6.89 and z>1.44:palette[i]=7
        else:palette[i]=6 if z>1.35 else 5
# Slight drape and cloth creasing rather than bare limb contours.
for i in np.unique(groups['helper-tights']):
    x,y,z=v[i]
    if abs(x)<1.95 and 1.12<y<4.7:
        for f in frames:f[i]+=[x*.09,0,.11*z+.043*sin(12*y+x)]
    if y<-.2:
        for f in frames:f[i]+=[.064*sin(8*y)*np.sign(x),0,.082*cos(11*y+x)]
out=[]
for count in [5200,1300]:
    indices=np.unique(triangles)
    local=np.searchsorted(indices,triangles)
    _,_,collapses=simplify.simplify(frames[0][indices],local,target_count=count,return_collapses=True)
    points,faces,mapping=simplify.replay_simplification(frames[0][indices].astype('float32'),local.astype('int32'),collapses)
    closest=np.zeros(len(points),int)
    for k in np.argsort(np.linalg.norm(points[mapping]-frames[0][indices],axis=1))[::-1]:
        closest[mapping[k]]=indices[k]
    poses=[np.round(f[closest]*100).astype(int).flatten().tolist() for f in frames]
    out.append(dict(poses=poses,palette=palette[closest].tolist(),index=faces.flatten().tolist()))
with gzip.open('public/assets/people.mesh.gz','wt') as f:json.dump(out,f,separators=(',',':'))
