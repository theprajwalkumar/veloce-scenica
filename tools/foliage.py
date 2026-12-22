"""Bake a backlit twig cluster with real transparent gaps, no image inputs."""
from PIL import Image, ImageDraw
from math import sin, cos
from random import Random
from pathlib import Path

rng=Random(589)
img=Image.new('RGBA',(1024,1024),(59,91,45,0))
draw=ImageDraw.Draw(img)

def twig(x,y,a,length,depth):
    u,v=x+length*sin(a),y-length*cos(a)
    draw.line((x,y,u,v),fill=(79,64,39,255),width=1+depth*depth//2)
    if depth:
        for s in [-1,0,1]:
            t=rng.uniform(.42,.94) if s else .98
            twig(x+(u-x)*t,y+(v-y)*t,a+s*rng.uniform(.38,1.1)+rng.uniform(-.23,.23),
                 length*rng.uniform(.59,.76),depth-1)
    else:
        for i in range(11):
            j=i/11
            angle=a+(-1 if i%2 else 1)*rng.uniform(.45,1.37)
            size=rng.uniform(15,38)
            X,Y=x+j*(u-x),y+j*(v-y)
            def point(t,w):
                return (X+size*(t*sin(angle)+w*cos(angle)),Y+size*(-t*cos(angle)+w*sin(angle)))
            shade=rng.uniform(.6,1.1)*(1.27-y*.0006)
            tint=(int(98*shade),int(131*shade),int(51*shade),255)
            draw.polygon([point(0,0),point(.4,.26),point(.79,.16),point(1,0),point(.52,-.26)],fill=tint)
            draw.line([point(0,0),point(.84,0)],fill=(135,158,74,255))

for a in [-1.14,1.14,-.71,.71,-.29,.31,0]:
    twig(512,1024,a,255 if abs(a)<.5 else 184,4)
img.resize((512,512),Image.Resampling.LANCZOS).save(
    Path(__file__).resolve().parents[1]/'public/assets/textures/copse.png')
