"""Seeded leaf sprays for the Nilgiri canopy, tea and grasses. Pillow only."""
from PIL import Image,ImageDraw
from random import Random
from math import sin,cos,pi
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'public/assets/textures'
r=Random(718)
u=r.uniform
def leaf(x,y,a,h,w,c):
    dx,dy=sin(a),-cos(a)
    draw.polygon([(x,y),(x+h*.45*dx-w*dy,y+h*.45*dy+w*dx),
                  (x+h*dx,y+h*dy),(x+h*.58*dx+w*dy,y+h*.58*dy-w*dx)],fill=c)

for name in ['gum','tea','grass']:
    im=Image.new('RGBA',(1024,1024),(52,82,32,0))
    draw=ImageDraw.Draw(im)
    if name=='gum':
        def branch(x,y,a,length,level):
            X,Y=x+length*sin(a),y-length*cos(a)
            draw.line((x,y,X,Y),(82,79,61,255),max(1,int(level**2*.58)))
            if level:
                for side in (-1,0,1):
                    t=u(.44,.88) if side else 1
                    branch(x+t*(X-x),y+t*(Y-y),a+side*u(.35,1.12)+u(-.26,.26),
                           length*u(.48,.74),level-1)
            else:
                lit=u(.54,1.14)*(1.16-y*.00056)
                for j in range(23):
                    f=r.random()
                    tone=lit*u(.58,1.4)
                    leaf(x+f*(X-x)+u(-12,12),y+f*(Y-y)+u(-10,10),pi+u(-1.38,1.38),
                         u(11,53),u(2,7),tuple(int(k*tone) for k in (86,113,66)))
        for a in (-1.12,-.78,.85,1.15,-.49,.4,0):
            branch(512,1024,a,240 if abs(a)<.6 else 169,4)
    elif name=='tea':
        for j in range(600):
            x=u(45,980)
            y=u(125,980)+.00072*(x-512)**2
            if y>1000:continue
            draw.line((512,1024,x,y),(44,53,23),6)
        for i in range(10500):
            x=u(12,1012)
            y=1040-i*.089+u(-38,38)+.00058*(x-512)**2+16*sin(x*.043)
            light=(1.32-y*.00088)*u(.52,1.35)
            leaf(x,y,u(-1.54,1.54),u(21,72),u(7,18),tuple(int(k*light) for k in (105,143,42)))
    else:
        for i in range(510):
            x=u(60,964)
            leaf(x,1026,u(-.42,.42)+(x-512)*.0007,u(115,965),u(2,8),
                 tuple(int(k*u(.48,1.23)) for k in (115,141,48)))
    im.resize((512,512),Image.Resampling.LANCZOS).save(out/(name+'.png'))
