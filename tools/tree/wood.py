"""Draws the wood of the trust tree: trunk, three limbs, twigs and roots.

Built from photos of mango trees: a low fork with a swollen collar, limbs made of
nearly straight stretches that change direction where a side branch leaves, wood
that thins after every fork, and a root flare. Run it only to redraw the tree:
    python3 tools/tree/wood.py > js/tree-wood.js
"""
import math, json, sys
import numpy as np
from shapely.geometry import Polygon, LineString, box
from shapely.ops import unary_union

G = 330.0   # ground line

def curve(pts, n=22):
    """Centripetal Catmull-Rom through (x, y, radius)."""
    p=[np.array(q,float) for q in pts]
    p=[2*p[0]-p[1]]+p+[2*p[-1]-p[-2]]
    out=[]
    for i in range(1,len(p)-2):
        p0,p1,p2,p3=p[i-1],p[i],p[i+1],p[i+2]
        d=lambda a,b: max(1e-3,np.linalg.norm((b-a)[:2]))**.5
        t0=0;t1=t0+d(p0,p1);t2=t1+d(p1,p2);t3=t2+d(p2,p3)
        for k in range(n):
            t=t1+(t2-t1)*k/n
            A1=(t1-t)/(t1-t0)*p0+(t-t0)/(t1-t0)*p1
            A2=(t2-t)/(t2-t1)*p1+(t-t1)/(t2-t1)*p2
            A3=(t3-t)/(t3-t2)*p2+(t-t2)/(t3-t2)*p3
            B1=(t2-t)/(t2-t0)*A1+(t-t0)/(t2-t0)*A2
            B2=(t3-t)/(t3-t1)*A2+(t-t1)/(t3-t1)*A3
            out.append((t2-t)/(t2-t1)*B1+(t-t1)/(t2-t1)*B2)
    out.append(p[-2]); return np.array(out)

def noise(n,seed,every):
    r=np.random.RandomState(seed);k=max(2,int(n/every));v=r.uniform(-1,1,k+3)
    x=np.linspace(0,k,n);i=x.astype(int);f=x-i;f=f*f*(3-2*f);return v[i]*(1-f)+v[i+1]*f

def limb(pts,seed=1,rough=.035,collar=0):
    q=curve(pts);c=q[:,:2];r=np.clip(q[:,2],.35,None)
    d=np.gradient(c,axis=0);l=np.hypot(d[:,0],d[:,1])+1e-9;n=np.stack([-d[:,1]/l,d[:,0]/l],1)
    s=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(c,axis=0).T))]);t=s/s[-1]
    r=r*(1+collar*np.exp(-s/7.0))
    a=r*(1+rough*noise(len(c),seed,14));b=r*(1+rough*noise(len(c),seed+50,14))
    L=c+n*a[:,None];R=c-n*b[:,None]
    return dict(c=c,n=n,t=t,r=r,poly=unary_union([Polygon(np.vstack([L,R[::-1]])).buffer(0),LineString(c[-3:]).buffer(r[-1])]))

W=dict(
 trunk=limb([(207,G+4,20),(206.5,G-5,15.4),(205.5,G-17,12.9),(203.5,G-38,11.8),(203,G-62,10.9),(205.5,G-84,10.7),(207,G-100,11.6),(207,G-111,10)],3,.022),
 fl1  =limb([(202,G-34,3.5),(196,G-16,5.2),(188,G-5,4.6),(175,G+3,3.0)],4,.03),
 fl2  =limb([(211,G-37,3.5),(217,G-17,5.2),(226,G-5,4.6),(240,G+3,3.0)],5,.03),
 L =limb([(206,G-94,7.4),(192,G-114,7.2),(172,G-131,6.6),(150,G-143,5.6),(124,G-157,4.9),(101,G-172,3.5),(83,G-190,2.5),(70,G-210,1.5)],6,.03,.10),
 L2=limb([(158,G-139,4.0),(149,G-157,3.6),(135,G-181,2.9),(126,G-206,2.1),(121,G-232,1.3)],7,.03,.25),
 L3=limb([(116,G-162,3.3),(100,G-163,2.8),(82,G-159,2.1),(67,G-152,1.6),(56,G-147,1.2)],8,.03,.25),
 M =limb([(207,G-100,7.5),(210,G-125,6.6),(206,G-151,6.0),(208,G-174,4.8),(213,G-197,3.9),(210,G-225,2.7),(207,G-255,1.4)],9,.03,.10),
 M2=limb([(206,G-153,3.8),(196,G-172,3.3),(182,G-192,2.6),(174,G-211,1.9),(168,G-228,1.3)],10,.03,.25),
 M3=limb([(211,G-186,3.4),(222,G-200,3.0),(237,G-213,2.3),(245,G-227,1.7),(249,G-239,1.3)],11,.03,.25),
 N =limb([(208,G-94,7.4),(223,G-116,7.2),(244,G-133,6.5),(268,G-144,5.5),(293,G-156,4.8),(314,G-171,3.4),(331,G-190,2.4),(343,G-210,1.5)],12,.03,.10),
 N2=limb([(260,G-141,3.9),(269,G-159,3.5),(281,G-182,2.8),(288,G-207,2.0),(291,G-231,1.3)],13,.03,.25),
 N3=limb([(300,G-160,3.2),(318,G-162,2.7),(334,G-157,2.0),(346,G-149,1.5),(355,G-143,1.2)],14,.03,.25),
 S1=limb([(201,G-80,2.3),(190,G-86,1.9),(179,G-88,1.5),(170,G-94,1.0)],15,.02,.5),
 S2=limb([(212,G-88,2.3),(223,G-96,1.9),(233,G-99,1.5),(242,G-108,1.0)],16,.02,.5),
 S3=limb([(209,G-61,2.3),(222,G-67,1.9),(236,G-68,1.5),(252,G-73,1.0)],17,.02,.5),
 S4=limb([(197,G-46,2.2),(186,G-51,1.8),(174,G-51,1.4),(161,G-56,1.0)],18,.02,.5),
 S5=limb([(211,G-36,2.1),(221,G-42,1.7),(231,G-42,1.3),(239,G-46,1.0)],19,.02,.5),
)
# twigs that are drawn only when a bough has more questions than its first three tips can hold
X=dict(
 Q1a=limb([(136,G-150,2.8),(122,G-138,2.3),(105,G-131,1.7),(92,G-122,1.1)],41,.03,.3),
 Q1b=limb([(92,G-180,2.4),(92,G-200,2.0),(98,G-222,1.6),(96,G-243,1.1)],42,.03,.3),
 Q2a=limb([(210,G-215,2.6),(221,G-233,2.2),(232,G-250,1.6),(238,G-268,1.1)],43,.03,.3),
 Q2b=limb([(208,G-205,2.6),(197,G-225,2.2),(187,G-247,1.6),(178,G-266,1.1)],44,.03,.3),
 Q2c=limb([(207,G-165,2.8),(218,G-172,2.3),(230,G-174,1.7),(241,G-181,1.1)],45,.03,.3),
 Q3a=limb([(282,G-151,2.8),(297,G-139,2.3),(312,G-131,1.7),(325,G-121,1.1)],46,.03,.3),
 Q3b=limb([(322,G-180,2.4),(323,G-201,2.0),(317,G-222,1.6),(320,G-243,1.1)],47,.03,.3),
)
def close(g,r,o=.3): return g.buffer(r,join_style=1).buffer(-r,join_style=1).buffer(-o).buffer(o)
wood=close(unary_union([w['poly'] for w in W.values()]),1.5).intersection(box(-50,-50,500,G))

def root(*pts,seed=1): return limb(pts,seed,.05)['poly']
roots=close(unary_union([
 Polygon([(173,G-1),(242,G-1),(229,G+5),(220,G+15),(213,G+23),(201,G+23),(194,G+15),(185,G+5)]),
 root((207,G,12),(208.5,G+18,9),(204,G+36,6.2),(207.5,G+54,3.9),(205,G+72,2.0),(207,G+88,.6),seed=21),
 root((188,G+1,6.6),(166,G+10,6.6),(142,G+18,5.2),(117,G+30,4.0),(90,G+35,2.7),(64,G+46,1.6),(38,G+49,.5),seed=22),
 root((227,G+1,6.6),(247,G+12,6.6),(268,G+18,5.3),(295,G+22,4.2),(322,G+33,2.8),(350,G+36,1.7),(389,G+47,.5),seed=23),
 root((197,G+8,7),(187,G+24,5.4),(172,G+39,3.7),(160,G+55,2.1),(144,G+66,.5),seed=24),
 root((217,G+8,7),(228,G+22,5.4),(239,G+41,3.6),(256,G+52,2.2),(266,G+71,1.1),(280,G+80,.4),seed=25),
 root((125,G+26,3.2),(110,G+41,2.3),(93,G+52,1.4),(82,G+66,.5),seed=26),
 root((283,G+20,3.2),(301,G+37,2.4),(311,G+53,1.5),(329,G+63,.9),(335,G+76,.4),seed=27),
 root((160,G+13,2.8),(140,G+11,2.0),(116,G+14,1.3),(90,G+12,.45),seed=28),
 root((262,G+15,2.6),(286,G+9,1.9),(309,G+11,1.2),(341,G+7,.45),seed=29),
 root((96,G+34,2.0),(76,G+31,1.3),(54,G+33,.9),(30,G+29,.4),seed=30),
 root((318,G+32,2.0),(337,G+45,1.4),(358,G+50,.9),(372,G+62,.4),seed=31),
 root((205,G+38,2.6),(195,G+52,1.7),(190,G+68,1.0),(181,G+80,.4),seed=32),
 root((207,G+55,2.0),(217,G+66,1.3),(221,G+80,.8),(229,G+90,.4),seed=33),
 root((176,G+36,2.0),(157,G+42,1.3),(138,G+43,.9),(120,G+50,.4),seed=34),
 root((236,G+34,1.9),(255,G+36,1.3),(271,G+45,.9),(288,G+46,.4),seed=35),
 root((158,G+56,1.4),(152,G+68,.9),(154,G+82,.4),seed=36),
 root((242,G+43,1.5),(243,G+58,1.0),(250,G+72,.7),(247,G+88,.35),seed=37),
]),1.3,.12).intersection(box(-50,G,500,G+140))

# lines cut out of the ink, along the grain, as in a wood-block print
def cut(name,t0,t1,off,w,seed):
    l=W[name];c,n,t,r=l['c'],l['n'],l['t'],l['r'];m=(t>=t0)&(t<=t1);k=m.sum()
    if k<6: return None
    u=(t[m]-t0)/(t1-t0);th=w*np.sin(math.pi*u)**.8*(1+.18*noise(k,seed,12))
    b=c[m]+n[m]*(r[m]*(off+.05*noise(k,seed+9,20)))[:,None]
    return Polygon(np.vstack([b+n[m]*(th/2)[:,None],(b-n[m]*(th/2)[:,None])[::-1]])).buffer(0)
rows=[('trunk',.06,.46,-.66,1.6),('trunk',.38,.93,-.62,1.3),('trunk',.12,.63,-.36,1.25),('trunk',.67,.97,-.30,1.0),
 ('trunk',.05,.34,-.04,1.0),('trunk',.41,.88,-.06,1.0),('trunk',.13,.55,.27,.85),('trunk',.60,.92,.24,.75),('trunk',.24,.50,.58,.65),
 ('L',.05,.33,.56,1.3),('L',.20,.52,.10,.95),('L',.40,.70,.55,.95),('L',.62,.88,.10,.7),
 ('M',.10,.42,-.52,1.15),('M',.30,.62,-.05,.85),('M',.55,.86,-.45,.8),
 ('N',.05,.33,-.10,1.15),('N',.20,.52,-.55,1.15),('N',.42,.70,-.10,.85),('N',.62,.88,-.45,.75),
 ('L2',.10,.70,-.30,.8),('L3',.12,.72,-.30,.7),('M2',.12,.72,-.30,.75),('M3',.12,.72,-.30,.7),('N2',.10,.70,-.35,.8),('N3',.12,.72,-.35,.7)]
cuts=unary_union([p for i,r in enumerate(rows) if (p:=cut(*r,200+i)) is not None]).intersection(wood.buffer(-.7))

def path(g,prec=1,simp=.07,small=.3):
    d=''
    for q in ([g] if isinstance(g,Polygon) else [q for q in g.geoms if isinstance(q,Polygon)]):
        if q.area<small: continue
        q=q.simplify(simp)
        for ring in [q.exterior]+list(q.interiors):
            p=list(ring.coords)[:-1];n=len(p)
            if n<3: continue
            f=lambda v:('%.*f'%(prec,v)).rstrip('0').rstrip('.') if '.' in '%.*f'%(prec,v) else '%d'%v
            d+=f'M{f(p[0][0])} {f(p[0][1])}'
            def sharp(a,b,c):
                v1=(b[0]-a[0],b[1]-a[1]);v2=(c[0]-b[0],c[1]-b[1]);m=math.hypot(*v1)*math.hypot(*v2)
                return m==0 or (v1[0]*v2[0]+v1[1]*v2[1])/m<.5
            for i in range(n):
                p0,p1,p2,p3=p[i-1],p[i],p[(i+1)%n],p[(i+2)%n];ln=math.dist(p1,p2)
                if abs(p1[1]-G)<.6 and abs(p2[1]-G)<.6:
                    d+=f'L{f(p2[0])} {f(p2[1])}';continue
                def h(o,a,b,s):
                    v=((b[0]-a[0])/6*s,(b[1]-a[1])/6*s);m=math.hypot(*v)
                    if m>ln*.4: v=(v[0]*ln*.4/m,v[1]*ln*.4/m)
                    return (o[0]+v[0],o[1]+v[1])
                c1=p1 if sharp(p0,p1,p2) else h(p1,p0,p2,1)
                c2=p2 if sharp(p1,p2,p3) else h(p2,p1,p3,-1)
                d+=f'C{f(c1[0])} {f(c1[1])} {f(c2[0])} {f(c2[1])} {f(p2[0])} {f(p2[1])}'
            d+='Z'
    return d
def tip(l):
    c=l['c'];v=c[-1]-c[-8];return [round(float(c[-1][0]),1),round(float(c[-1][1]),1),round(math.degrees(math.atan2(v[1],v[0])),1)]
out=dict(width=412,ground=G,wood=path(wood),cuts=path(cuts,2,.04,.05),roots=path(roots),
 tips=dict(Q1=[tip(W['L2']),tip(W['L']),tip(W['L3'])],Q2=[tip(W['M']),tip(W['M2']),tip(W['M3'])],Q3=[tip(W['N2']),tip(W['N']),tip(W['N3'])],All=[tip(W[k]) for k in ('S1','S2','S3','S4','S5')]),
 extra={q:[dict(tip=tip(X[k]),d=path(close(X[k]['poly'],.5,.1))) for k in X if k.startswith(q)] for q in ('Q1','Q2','Q3')})
if __name__=='__main__':
    print('// Made by tools/tree/wood.py. Do not edit by hand.\nexport const WOOD = '+json.dumps(out,separators=(',',':'))+';')
