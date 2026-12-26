"""The app icon: the trust tree reduced to its trunk, three limbs, three copper shoots and the colour flip at the ground."""
import math, sys, importlib.util
from shapely.ops import unary_union
from shapely.geometry import Polygon, box
from shapely import affinity
spec=importlib.util.spec_from_file_location('wood','wood.py'); W=importlib.util.module_from_spec(spec); spec.loader.exec_module(W)
sky,ink,flush='#F4B223','#14432F','#A23B34'; G=366
wood=W.close(unary_union([W.limb([(256,G+6,44),(256,G-10,31),(255,G-34,24),(254,G-66,22),(256,G-92,20)],3,.02)['poly'],
 W.limb([(254,G-74,19),(228,G-112,17),(188,G-138,14),(146,G-166,11),(118,G-200,8)],5,.02)['poly'],
 W.limb([(256,G-78,19),(259,G-120,16),(254,G-168,12.5),(256,G-222,8)],6,.02)['poly'],
 W.limb([(258,G-74,19),(284,G-112,17),(324,G-138,14),(366,G-166,11),(394,G-200,8)],7,.02)['poly']]),7,.4).intersection(box(0,0,512,G))
r=lambda *p,s=1: W.limb(p,s,.03)['poly']
roots=W.close(unary_union([Polygon([(213,G-1),(299,G-1),(284,G+22),(228,G+22)]),
 r((256,G,26),(254,G+44,15),(257,G+90,6),(255,G+128,1.5),s=8), r((236,G+15,15),(182,G+32,12.5),(112,G+44,7),(56,G+72,1.5),s=9), r((277,G+15,15),(332,G+33,12.5),(400,G+42,7),(458,G+70,1.5),s=10),
 r((232,G+14,14),(204,G+58,9),(170,G+98,4),(146,G+124,1.2),s=11), r((280,G+14,14),(309,G+58,9),(344,G+96,4),(368,G+124,1.2),s=12)]),5,.3).intersection(box(0,G,512,512))
def leaf(x,y,deg,L,w=.155,bend=26):
    s=1 if math.cos(math.radians(deg))>=0 else -1; b=bend*s*abs(math.cos(math.radians(deg)))
    pts=[];px,py=x,y;N=30;A=[];B=[];rib=[]
    for i in range(N+1):
        t=i/N;a=math.radians(deg+b*t**1.2);wd=L*w*(max(0,t-.05)**.85*(1-t)**.9)/.29
        A.append((px-math.sin(a)*wd,py+math.cos(a)*wd));B.append((px+math.sin(a)*wd,py-math.cos(a)*wd));rib.append((px,py))
        px+=math.cos(a)*L/N;py+=math.sin(a)*L/N
    return Polygon(A+B[::-1]).buffer(0),rib
def shoot(x,y,L,fan):
    s=''
    for d in sorted(fan,key=lambda f:-abs(f+90)):
        p,rib=leaf(x,y,d,L*(.86 if abs(d+90)<20 else 1)); dd=W.path(p,1,.12)
        s+=f'<path d="{dd}" fill="{flush}" stroke="{sky}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"/>'
        q=rib[6:]; s+='<path d="M'+' '.join(f'{a:.1f} {b:.1f}' for a,b in q[::3])+f'" fill="none" stroke="{sky}" stroke-width="4" stroke-linecap="round"/>'
    return s+f'<circle cx="{x}" cy="{y}" r="8" fill="{ink}"/>'
def art():
    return (f'<path d="{W.path(wood,1,.15)}" fill="{ink}"/>'+shoot(118,164,98,[-205,-150,-90,-32,22])+shoot(394,164,98,[-202,-148,-90,-30,25])+shoot(256,140,108,[-198,-143,-90,-37,18]))
def svg(rx,k=1,dy=0):
    g=f'<g transform="translate(256 {256+dy}) scale({k}) translate(-256 -256)">'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><clipPath id="c"><rect width="512" height="512" rx="{rx}"/></clipPath></defs><g clip-path="url(#c)"><rect width="512" height="512" fill="{sky}"/>{g}<rect x="-600" y="{G}" width="1712" height="900" fill="{ink}"/><path d="{W.path(roots,1,.15)}" fill="{sky}"/>{art()}</g></g></svg>'''
D=sys.argv[1]
open(D+'/icon.svg','w').write(svg(112,1.0)); open('/tmp/mask.svg','w').write(svg(0,.80,4)); open('/tmp/full.svg','w').write(svg(0,.97,2))
