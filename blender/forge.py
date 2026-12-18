"""Crownfall | The Vanguard
Build: blender -b -t 2 -P blender/forge.py -- game
       blender -b -t 2 -P blender/forge.py -- portrait 640 4
Coordinates in metres (x, height, depth), facing -depth.
"""
import bpy, os, sys, random
from math import *
from mathutils import Vector,Quaternion
from collections import defaultdict
args=sys.argv[sys.argv.index('--')+1:]
directory=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'))
work=os.path.join(directory,'../work')
pub=os.path.join(directory,'public')
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
rng=random.Random(138)
hero=args[0]!='game'
V=Vector
tau=2*pi
steel='Steel'; edge='Edge'; silver='Silver'; gold='Gold'; bronze='Bronze'; black='Black'; shade='Shade'; mail='Mail'; cloth='Cloak'; velvet='Velvet'; gem='Gem'; leather='Leather'
palette={steel:((.17,.202,.245),.93,.3),shade:((.055,.069,.094),.86,.38),edge:((.599,.68,.72),.92,.205),silver:((.346,.427,.472),.91,.29),gold:((.76,.455,.157),.89,.26),bronze:((.39,.155,.04),.87,.35),black:((.006,.006,.008),.2,.58),mail:((.087,.088,.10),.82,.44),cloth:((.269,.006,.009),.03,.69),velvet:((.149,.003,.009),.03,.62),gem:((.51,.003,.011),.44,.15),leather:((.061,.021,.012),.12,.57)}
mats={}
def material(name,col,metal,roughness):
    m=bpy.data.materials.new(name)
    mats[name]=m
    m.diffuse_color=(*col,1);m.metallic=metal;m.roughness=roughness
    if not hero:return
    m.use_nodes=True
    n=m.node_tree.nodes; link=m.node_tree.links.new
    bs=n.get('Principled BSDF')
    bs.inputs['Metallic'].default_value=metal
    bs.inputs['Roughness'].default_value=roughness
    bs.inputs['Base Color'].default_value=(*col,1)
    fiber=name in (cloth,velvet)
    if fiber:
        bs.inputs['Sheen Weight'].default_value=.28
        bs.inputs['Sheen Tint'].default_value=(.44,.05,.016,1)
    def add(t,x,y):
        q=n.new(t);q.location=x,y;return q
    coords=add('ShaderNodeTexCoord',-1190,130)
    def noise(scale,detail,x,y,vec=None):
        nn=add('ShaderNodeTexNoise',x,y);nn.inputs['Scale'].default_value=scale;nn.inputs['Detail'].default_value=detail
        nn.inputs['Roughness'].default_value=.64
        link(coords.outputs['Object'] if vec is None else vec,nn.inputs['Vector'])
        return nn.outputs[0]
    large=noise(16,6,-860,325)
    ramp=add('ShaderNodeValToRGB',-451,320)
    for e,q,f in zip(ramp.color_ramp.elements,[.22,.76],[.275,1.32]):
        e.position=q;e.color=(*[min(1,j*f) for j in col],1)
    link(large,ramp.inputs[0]);link(ramp.outputs[0],bs.inputs['Base Color'])
    scale=add('ShaderNodeVectorMath',-1010,-180);scale.operation='MULTIPLY'
    scale.inputs[1].default_value=(1.4,2,.13) if metal>.7 else (1,1,1)
    link(coords.outputs['Object'],scale.inputs[0])
    fine=noise(366 if not fiber else 798,2,-779,-130,scale.outputs[0])
    rough=add('ShaderNodeMapRange',-354,-41)
    rough.inputs['From Min'].default_value=.23;rough.inputs['From Max'].default_value=.8
    rough.inputs['To Min'].default_value=roughness*.67;rough.inputs['To Max'].default_value=roughness*1.6
    link(fine,rough.inputs[0]);link(rough.outputs[0],bs.inputs['Roughness'])
    bump=add('ShaderNodeBump',-220,-350);bump.inputs['Distance'].default_value=.0007
    bump.inputs['Strength'].default_value=.53 if metal<.5 else .21
    link(fine,bump.inputs['Height']);link(bump.outputs[0],bs.inputs['Normal'])
for k,v in palette.items(): material(k,*v)
def clamp(x):return max(0,min(x,1))
def start(key):global part;part=key
def count(n):return max(4,round(n*(1.75 if hero else .415 if lo else 1)))
def grid(m,rows,loop=False,flat=False,reverse=False):
    if not rows:return
    pts,pol,mi,sm=geo[part];w=len(rows[0]);o=len(pts)
    for j,row in enumerate(rows):
        assert len(row)==w
        for i,p in enumerate(row):
            x,h,z=p
            if hero:
                if part=='head':
                    a=-.188;x,z=x*cos(a)-z*sin(a),x*sin(a)+z*cos(a)
                    # Bow the visor just toward the opponent.
                    h,z=1.58+(h-1.58)*cos(.181)+z*sin(.181),z*cos(.181)-(h-1.58)*sin(.181)
                if part=='hand-1':
                    a=.312;u=x+.318;t=h-1.043;x,h=-.346+u*cos(a)-t*sin(a),1.084+u*sin(a)+t*cos(a)
                    z-=.031
                if part=='hand1':
                    a=.53;x,z=.369+(x-.318)*cos(a)-(z+.281)*sin(a),-.281+(x-.318)*sin(a)+(z+.281)*cos(a)
                    h-=.146
                    u=x-.47;x,h=.47+u*cos(.247)+(h-.89)*sin(.247),.89-u*sin(.247)+(h-.89)*cos(.247)
                if part=='elbow1':h-=.154*clamp(-z/.266);x+=.039*clamp(-z/.266)
                if part=='elbow-1':h+=.043*clamp(-z/.26);z-=.031*clamp(-z/.26)
            pts.append((x,z,h) if hero else (-x,-z,h))
            if j and (loop or i):
                l=o+j*w+(i-1)%w;r=o+j*w+i;face=(l-w,r-w,r,l)
                pol.append(face[::-1] if reverse else face);mi.append(list(mats).index(m));sm.append(not flat)
def rings(m,sections,n=16,warper=None,flat=False):
    rows=[]
    for j,q in enumerate(sections):
        h,x,z,w,d=q;row=[]
        for i in range(n):
            a=tau*i/n
            p=(x+w*sin(a),h,z-d*cos(a))
            row.append(warper(a,j,*p) if warper else p)
        rows.append(row)
    grid(m,rows,True,flat)
def form(m,x,z,sec,n=16,warp=None,flat=False):
    rings(m,[(q[0],x,z+(q[3] if len(q)>3 else 0),q[1],q[2] if len(q)>2 else q[1]) for q in sec],count(n),warp,flat)
def ball(m,p,w,h=None,d=None,n=8):
    x,y,z=p;k=count(n);b=max(3,k//2)
    rings(m,[(y+(h or w)*sin(a),x,z,max(.00003,w*cos(a)),max(.00003,(d or w)*cos(a))) for a in [-pi/2+pi*j/b for j in range(b+1)]],k)
def pipe(m,ps,r,n=6,flat=False):
    k=max(3, n if hero else 4 if lo else n-1)
    vs=[V(p) for p in ps];rows=[];u=None
    for i,p in enumerate(vs):
        t=(vs[min(len(vs)-1,i+1)]-vs[max(i-1,0)]).normalized()
        if u is None:u=t.orthogonal().normalized()
        b=t.cross(u).normalized();u=b.cross(t).normalized()
        R=r[i] if isinstance(r,list) else r
        rows.append([p+R*(u*cos(tau*l/k)+b*sin(tau*l/k)) for l in range(k)])
    grid(m,rows,True,flat,True)
def bez(ps,n=12):
    def interp(v,t):
        if len(v)==1:return v[0]
        return interp([a.lerp(b,t) for a,b in zip(v,v[1:])],t)
    return [interp(list(map(V,ps)),i/n) for i in range(n+1)]
def blade(m,spine,widths,normal):
    vs=list(map(V,spine));norm=V(normal).normalized()
    sides=[]
    for i,p in enumerate(vs):
        t=(vs[min(len(vs)-1,i+1)]-vs[max(i-1,0)]).normalized();w=widths[i]
        side=t.cross(norm).normalized()
        sides.append([p+side*w,p+norm*w*.32,p-side*w,p-norm*w*.32])
    grid(m,sides,True,True)
def studs(m,p,r):
    if not lo:ball(m,p,r,n=6)
def discs(m,x,y,z,r,d):
    rings(m,[(y,x,z,1,1)],3) if False else None
    pipe(m,[(x,y,z+d*.3),(x,y,z),(x,y,z-d*.75),(x,y,z-d),(x,y,z-d*1.18)],[.001,r*.85,r,r*.91,.001],18)
def star(x,h,z,r,mat=gold,ratio=1):
    for i in range(8):
        a=pi*i/4;l=r*(.64 if i%2 else 1);dx=sin(a)*l;dy=cos(a)*l*ratio
        blade(mat,[(x,h,z),(x+dx*.31,h+dy*.31,z-.005),(x+dx,h+dy,z)],[.003,r*.112,.0002],(0,0,-1))
    discs(bronze,x,h,z-.005,r*.206,.009)
    ball(gem,(x,h,z-.016),r*.119,r*.119,.009)
def mid(t):return max(0,cos(t))
def helmet():
    start('head')
    # Close helm, raised comb and extended brow around a slanted eye opening.
    form(black,0,0,[(1.52,.088,.113),(1.624,.132,.151),(1.699,.136,.154),(1.766,.114,.136),(1.84,.021,.04)],24)
    def crown(a,j,x,y,z):
        f=mid(a)
        return (x,y+(.104*f**1.5 if j==0 else .075*f if j==1 else .013*f if j==2 else 0),z)
    form(steel,0,.012,[(1.592,.138,.135),(1.664,.144,.155),(1.737,.142,.161),(1.789,.132,.141),(1.839,.105,.11),(1.869,.069,.074),(1.887,.006,.01)],32,crown)
    def upper(a,q):
        f=mid(a);x=sin(a);w=.15-.024*q*q
        return (x*w,1.684+.044*f-.027*f**14+q*(.082-.02*f),.001-cos(a)*(.167-.026*q)-f**13*(.043-.018*q))
    def lower(a,q):
        f=mid(a);h=1.662+.041*f-.035*f**14
        return (sin(a)*(.146-.022*q-.025*q*q),h-(.098+.041*f)*q,.002-cos(a)*(.165-q*.032)-f**7*(.054+.014*sin(pi*q)-.02*q))
    steps=count(32)
    def plate(fn,a,b,m):
        qs=[i/(3 if lo else 8) for i in range(4 if lo else 9)]
        grid(m,[[fn(a+i*(b-a)/steps,q) for i in range(steps+1)] for q in qs],reverse=fn==lower)
    for fn,m in [(upper,silver),(lower,steel)]:
        plate(fn,-1.68,1.68,m)
        for q in ([0] if lo else [0,1]):
            pipe(gold if fn==upper else bronze,[fn(-1.68+3.36*i/steps,q) for i in range(steps+1)],.0052,7)
    pipe(gold,[lower(0,k/8) for k in range(9)],.004)
    for s in [-1,1]:
        # gilded cheeks and breathing slots, domed side hinges
        pipe(gold,[(s*.142,1.696,0),(s*.152,1.696,0),(s*.162,1.696,0),(s*.167,1.696,0)],[.035,.039,.031,.002],18)
        ball(bronze,(s*.165,1.696,0),.009,.018,.018)
        if not lo:
            for j in range(7):
                a=s*(.196+.119*j);ps=[]
                for q in [.165,.205,.51+.052*cos(j*1.7),.55+.052*cos(j*1.7)]:
                    x,h,z=lower(a,q);ps.append((x+s*.001,h,z-.0013))
                pipe(black,ps,[.001,.005,.004,.001],6)
            for j in range(10):
                a=s*(.073+.144*j)
                studs(gold,upper(a,.213),.0029)
                studs(gold,lower(a,.79),.0031)
            for i in range(4):
                ps=bez([(s*.009,1.752-.007*i,-.206),(s*.033,1.757,-.171),(s*(.06+.012*i),1.817-.014*i,-.122+i*.008)],7)
                blade(gold,ps,[.001,.003,.006,.008,.008,.006,.003,.0001],(0,.25,-1))
    # Tall gilt keel with enamel and a crested crimson horsehair brush.
    spine=[(0,1.676,-.225),(0,1.715,-.22),(0,1.757,-.193),(0,1.797,-.146),(0,1.858,-.096),(0,1.894,-.028),(0,1.888,.057),(0,1.85,.112),(0,1.786,.146)]
    blade(gold,spine,[.002,.014,.024,.017,.013,.016,.013,.011,.001],(0,.62,-1))
    ball(gem,(0,1.743,-.213),.009,.016,.008)
    form(bronze,0,.025,[(1.866,.038,.06),(1.904,.029,.05),(1.924,.022,.036)],14)
    form(gold,0,.025,[(1.903,.03,.054),(1.911,.033,.054),(1.919,.026,.05)],14)
    curve=[(0,1.903,.03),(.006,2.064,-.014),(.009,2.07,.178),(.006,1.965,.279),(.02,1.758,.343)]
    cp=bez(curve,count(17)); pipe(cloth,cp,[.021+.055*sin(pi*i/(len(cp)-1))**.68-.017*i/(len(cp)-1) for i in range(len(cp))],14)
    if not lo:
        for j in range(145 if hero else 13):
            a=tau*rng.random();dx=cos(a);dy=sin(a);b=rng.uniform(.048,.099);z=rng.uniform(.281,.456)
            w=rng.uniform(.002,.009)
            hair=bez([(.021*dx,1.912,.024+dy*.019),(dx*b,2.12+b*dy,-.055),(.06*dx,2.066+dy*b,.25),(.02+dx*b,1.945,.28),(.04+dx*.048,1.787+.062*dy,z)],16 if hero else 7)
            pipe(rng.choice([cloth,cloth,velvet]),hair,[w*(1-(i/(len(hair)-1))**2) for i in range(len(hair))],4)
def torso():
    start('chest')
    form(mail,0,0,[(.917,.19,.127),(1.376,.239,.141),(1.449,.234,.127),(1.531,.119,.116),(1.607,.104,.104)],18)
    # Fluted breastplate. Build gauntlet-clear waist and an outward keel.
    def vf(a,j,x,y,z):
        f=mid(a)
        return (x,y-.058*f**3*max(0,min(1,(1.398-y)*3)),z-.041*f**8)
    form(steel,0,0,[(1.046,.165,.122),(1.142,.181,.138),(1.231,.208,.15),(1.333,.231,.166),(1.391,.238,.164),(1.464,.217,.118),(1.502,.143,.116)],32,vf)
    for k in range(3):
        y=1.061+.051*k;r=.179+.013*k;d=.14+.011*k
        def belly(a,j,x,h,z):return x,h+(.065 if k==2 else .019)*mid(a)**6,z-.037*mid(a)**7
        form(shade if k==0 else steel,0,0,[(y-.026,r-.008,d-.014),(y+.025,r,d),(y+.032,r+.003,d+.005)],22,belly)
        form(gold if k==2 else silver,0,0,[(y+.023,r+.003,d+.005),(y+.033,r+.003,d+.005)],22,belly)
    for j in range(3):
        h=1.465+.043*j;r=.193-j*.029
        def collar(a,i,x,y,z):return (x,y-.059*mid(a)**3,z-.023*mid(a)**5)
        form(shade if j==1 else silver,0,0,[(h-.018,r,.151-.014*j),(h+.029,r-.016,.137-.014*j)],24,collar)
        form(gold,0,0,[(h-.019,r+.004,.154-.014*j),(h-.011,r+.004,.153-.014*j)],24,collar)
    # Repoussé winged sun
    for s in [-1,1]:
        for i in range(6 if not lo else 3):
            x=.161-.014*i;h=1.423-.031*i;z=-.104-.011*i
            curve=bez([(s*.012,1.353-.012*i,-.217),(s*.057,1.358-.018*i,-.201),(s*x,h-.041,z-.025),(s*(x+.014),h,z)],9)
            blade(gold,curve,[.001,.005,.009,.011,.011,.01,.008,.006,.003,.0001],(s*.49,0,-1))
        if not lo:
            for i in range(3):
                pipe(bronze,bez([(s*.012,1.218,-.195),(s*.043,1.23,-.19),(s*(.203-.014*i),1.238+.058*i,-.103)],10),.0028)
    star(0,1.339,-.224,.074,gold,1.34)
    start('hips')
    for j in range(3):
        h=.86+.058*j;r=.243-.021*j;d=.182-.012*j
        form(steel,0,0,[(h,r,d),(h+.016,r,d),(h+.085,r-.023,d-.011)],22)
        form(silver,0,0,[(h-.004,r+.002,d+.002),(h+.007,r+.002,d+.002)],22)
    form(leather,0,0,[(.989,.209,.17),(1.011,.209,.171),(1.071,.193,.159)],26)
    for h,w,d in [(1.002,.211,.174),(1.065,.199,.163)]:
        form(bronze,0,0,[(h-.004,w,d),(h+.004,w,d)],22)
    discs(gold,0,1.036,-.175,.055,.015);discs(shade,0,1.036,-.197,.04,.007);star(0,1.036,-.206,.036)
    if not lo:
        for i in range(18):
            a=tau*i/18;studs(gold,(.21*sin(a),1.033,-.172*cos(a)),.008)
    for s in [-1,1]:
        rows=[]
        for i in range(10):
            f=i/9;rows.append([(s*(.013+j*(.058+.045*f)/6+.035*f),.979-.421*f+.054*sin(j*.6)*f,-.19-.088*f-.017*sin(j*1.5+f)) for j in range(7)])
        grid(cloth,rows)
        pipe(gold,[row[-1] for row in rows],.004)
    start('cape')
    def cape(t,u):
        wind=(.67 if hero else .11)*u**1.46
        return (t*(.288+.21*u)+wind,1.505-1.355*u+.042*cos(11*t)*u**3-.062*t**2+.14*wind*t,.116+u*(.28+.088*t)+(.034+.055*u)*sin(14*t+2*u)-.109*t*t)
    n=count(33);k=26 if hero else 7 if lo else 16
    grid(cloth,[[cape(2*i/n-1,j/k) for i in range(n+1)] for j in range(k+1)])
    for s in [-1,1]:
        pipe(bronze,[cape(s,j/k) for j in range(k+1)],.006)
    for u in [.954,.972]:
        pipe(gold,[cape(2*i/n-1,u) for i in range(n+1)],.005)
    start('chest')
    for s in [-1,1]:
        ball(cloth,(s*.206,1.483,.027),.137,.081,.186,16)
        discs(bronze,s*.185,1.463,-.124,.057,.029);discs(gold,s*.185,1.463,-.161,.043,.009)
        discs(shade,s*.185,1.463,-.179,.032,.006)
        star(s*.185,1.463,-.189,.029)
def limbs():
    for s in [-1,1]:
        x=.124*s;z=.076*s
        start('leg'+str(s))
        rings(mail,[(.45,x,z,.087,.075),(.676,x,z*.61,.103,.112),(.92,x*.87,0,.113,.114)],count(13))
        rings(steel,[(.536,x,z,.097,.092),(.586,x,z,.103,.114),(.783,x,.025,.112,.127),(.837,x,.023,.101,.115)],count(14))
        for i in range(3):
            h=.694+i*.068
            def tasset(a,j,x,y,z):return x,y-.022*mid(a),z
            form(steel,x,.004,[(h,.12,.157),(h+.064,.114,.151),(h+.079,.113,.151)],12,tasset)
            form(bronze,x,.004,[(h,.124,.16),(h+.009,.123,.158)],12,tasset)
        start('shin'+str(s))
        form(leather,x,z,[(.03,.087,.166,-.063),(.071,.086,.168,-.061),(.141,.077,.085),(.268,.082,.087),(.44,.087,.081),(.52,.068,.079)],14)
        form(steel,x,z,[(.104,.087,.081),(.168,.081,.079),(.246,.073,.083),(.388,.096,.099),(.446,.081,.086)],15)
        for j in range(3):
            ball(silver if j==1 else steel,(x,.062+j*.019,z-.169+.049*j),.089,.06,.101,n=10)
        ball(shade,(x,.488,z),.104,.106,.101)
        ball(silver,(x,.483,z-.076),.111,.109,.071,n=13)
        blade(gold,[(x,.399,z-.118),(x,.479,z-.156),(x,.575,z-.112)],[.002,.031,.002],(0,0,-1))
        for h in [.152,.404,.566]:
            form(bronze,x,z,[(h,.093,.101),(h+.012,.093,.103)],12)
        start('arm'+str(s));x=s*.269
        rings(mail,[(1.079,s*.318,0,.075,.077),(1.206,s*.301,0,.091,.101),(1.429,x,0,.105,.112)],count(13))
        for j in range(3):
            h=1.172+j*.047
            form(steel,s*(.31-.008*j),0,[(h,.093,.097),(h+.026,.097,.1),(h+.063,.092,.1)],12)
            form(bronze if j==0 else silver,s*(.31-.008*j),0,[(h,.096,.101),(h+.009,.095,.101)],12)
        # Tiered and counter-fluted spaulders
        for j in range(3):
            h=1.255+j*.071;r=.129+j*.016;d=.153+j*.021;x=(.284-.008*j)*s
            def shoulder(a,k,x,y,z):
                f=(1+s*sin(a))*.5
                return (x,y+.035*f**4-.022*mid(a)**3,z)
            form(steel,x,0,[(h,r-.021,d-.019),(h+.006,r,d),(h+.032,r,d),(h+.103,r*.76,d*.79),(h+.143,r*.44,d*.46),(h+.158,.002,.002)],22,shoulder)
            form(gold if j==2 else bronze,x,0,[(h+.004,r+.004,d+.004),(h+.019,r+.004,d+.004),(h+.024,r,d)],22,shoulder)
            if not lo:
                for i in range(-2,7):
                    a=i*.316*s
                    studs(gold,shoulder(a,0,x+r*sin(a),h+.038,-d*cos(a)),.005)
                    if j==2:
                        p=shoulder(a,0,x+r*sin(a),h+.04,-d*cos(a))
                        blade(silver,[p,shoulder(a,0,x+.907*r*sin(a),h+.079,-d*.904*cos(a)),shoulder(a,0,x+.32*r*sin(a),h+.153,-d*.359*cos(a))],[.009,.006,.0002],(sin(a),.43,-cos(a)))
        start('elbow'+str(s));x=s*.318
        ball(shade,(x,1.124,0),.096,.093,.095)
        ball(steel,(x+.035*s,1.114,0),.084,.103,.129)
        pipe(mail,[(x,1.125,0),(x,1.042,-.29)],[.075,.066],12)
        pipe(steel,[(x,1.118,-.036),(x,1.113,-.064),(x,1.09,-.165),(x,1.06,-.229)],[.085,.096,.083,.069],18)
        for k in [.069,.201,.222]:
            pipe(gold,[(x,1.13-k*.285,-k),(x,1.13-k*.285,-k-.01)],.099 if k<.1 else .082,16)
        start('hand'+str(s))
        ball(leather,(x,1.043,-.284),.072,.091,.078,12)
        for j in range(4):
            y=.992+j*.033
            pipe(silver if j%2 else steel,[(x+.052*s,y,-.299),(x+.037*s,y,-.348),(x-.031*s,y,-.352),(x-.048*s,y,-.311)],.0169,9)
            studs(gold,(x+s*.026,y,-.364),.006)
        pipe(steel,[(x-s*.053,1.061,-.255),(x-s*.055,1.102,-.294),(x-s*.021,1.085,-.339)],.029,10)
        if s==1:shield(x,1.034,-.433)
        else:sword(x,-.289)
def sword(x,z):
    pipe(leather,[(x,.845,z),(x,1.18,z)],.026,12)
    for h in [.899,.962,1.113]:
        form(gold,x,z,[(h,.031),(h+.013,.031)],14)
    ball(gold,(x,.852,z),.045,.059,.045,13)
    ball(gem,(x,.852,z-.035),.021,.028,.014)
    # Diamond section, crowned guard, sharpened edges, deep central fuller.
    for s in [-1,1]:
        pipe(gold,[(x,1.16,z),(x+s*.059,1.15,z),(x+s*.12,1.167,z),(x+s*.172,1.196,z)],[.038,.024,.017,.006],9,True)
        ball(bronze,(x+s*.14,1.18,z),.021,.019,.023)
        ball(gold,(x+s*.144,1.186,z),.015)
    discs(bronze,x,1.162,z-.024,.049,.019)
    star(x,1.162,z-.055,.043)
    for s in [-1,1]:
        for a,b,d,e,m in [(-1,-.77,0,.009,edge),(-.77,-.17,.009,.016,silver),(-.17,.17,.012,.012,shade),(.17,.77,.016,.009,silver),(.77,1,.009,0,edge)]:
            grid(m,[[(x+w*a,h,z+d*s*w/.04),(x+w*b,h,z+e*s*w/.04)] for h,w in [(1.177,.035),(1.245,.049),(1.314,.042),(1.875,.028),(2.03,.0003)]],flat=True)
    for j in range(6):
        if not lo:ball(gold,(x,1.277+.039*j,z-.014),.0045,.011,.003,6)
def shield(x,h,z):
    def pos(t,u,d=0):
        w=.261*(1-.71*max(0,u-.35)**1.8-.304*u**3)
        return (x+w*t,h+.35-.804*u-.094*abs(t)*(1-u)**4+.121*abs(t)**1.35*u**4,z-.091*(1-t*t)-d)
    def panel(m,a,b,y0,y1,depth):
        n=8 if lo else 16;k=6 if lo else 12
        grid(m,[[pos(a+i*(b-a)/n,y0+j*(y1-y0)/k,depth) for i in range(n+1)]for j in range(k+1)],reverse=True)
    panel(steel,-1,1,0,1,0)
    panel(cloth,-.91,.91,.034,.965,.005)
    for s in [-1,1]:
        for dist in ([1] if lo else [1,.9,.84]):
            pipe(gold if dist>=.9 else bronze,[pos(s*dist,.025+i*.975/12,.009) for i in range(13)],.012 if dist==1 else .0045)
        for j in range(9):studs(edge,pos(s*.942,.072+j*.094,.012),.0063)
        for u in [0,1]:
            pipe(gold,[pos(i/8,u,.008) for i in range(-8,9)],.014)
    for j in range(16 if not lo else 8):
        a=tau*j/(16 if not lo else 8)
        k=.94 if j%2==0 else .59
        blade(gold,[pos(k*b*.746*sin(a),.42+k*b*.287*cos(a),.012) for b in [.15,.4,.74,1]],[.01,.018,.012,0],(.21*sin(a),0,-1))
    discs(bronze,x,h+.016,z-.116,.088,.018)
    discs(gold,x,h+.016,z-.141,.071,.015)
    ball(steel,(x,h+.016,z-.148),.058,.058,.034)
    star(x,h+.016,z-.183,.043)
def build(prefix):
    global geo
    geo=defaultdict(lambda:[[],[],[],[]])
    torso();limbs();helmet()
    if hero:details()
    total=0
    for key,(vertices,faces,material_ids,smooth) in geo.items():
        name=prefix+key
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(vertices,[],faces)
        for m in mats.values():mesh.materials.append(m)
        mesh.polygons.foreach_set("material_index",material_ids)
        mesh.polygons.foreach_set("use_smooth",smooth)
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        S.collection.objects.link(obj)
        total+=len(faces)*2
    print(prefix,'triangles',total,flush=True)
if not hero:
    for lo in [True,False]:build('LO_' if lo else 'HI_')
    bpy.ops.export_scene.gltf(filepath=pub+'/vanguard.glb',export_format='GLB',export_yup=True,export_tangents=False,export_animations=False,export_cameras=False)
def details():
    # Gathered silk cowl, with overlapping folds tucked behind the neck.
    start('chest')
    for j in range(5):
        def folds(a,k,x,y,z):
            return x,y+.042*sin(a+.31*j)-.027*cos(a*2+j*.34)-.021*sin(a*3),z-.056*mid(a)
        h=1.435+.021*j;r=.229-.017*j;d=.148-.008*j
        form(velvet if j<2 else cloth,0,.005,[(h-.02,r*.937,d*.96),(h-.011,r,d),(h,r+.013,d+.009),(h+.011,r+.006,d+.005),(h+.028,r-.014,d-.014)],32,folds)
    # Fine brocade on the edge of the shield.
    start('hand1')
    for s in [-1,1]:
        for j in range(13):
            u=.104+.049*j;w=.261*(1-.71*max(0,u-.35)**1.8-.304*u**3)
            def bead(t,v):return (.318+w*s*t,1.384-.804*v-.094*t*(1-v)**4+.121*t**1.35*v**4,-.433-.091*(1-t*t)-.012)
            pipe(bronze,[bead(t,v) for t,v in [(.811,u),(.77,u+.024),(.811,u+.049),(.852,u+.024),(.811,u)]],.002)
            ball(gold,bead(.811,u+.024),.0035)
    # Chased rings and sun rays.
    for r in [.115,.123]:
        pipe(bronze,[(.318+cos(a)*r,1.05+sin(a)*r,-.532+.091*(r*cos(a)/.26)**2) for a in [i*tau/76 for i in range(77)]],.0026)
    for i in range(40):
        a=i*tau/40
        pipe(gold,[(.318+cos(a)*r,1.05+sin(a)*r,-.535+.091*(r*cos(a)/.26)**2) for r in [.129,.142]],[.004,.0001])
    # Separate mail links at upper arms, waist and the gorget.
    for key,cx,cy,z,r,d,num,rows in [('chest',0,1.514,0,.135,.133,53,8),('hips',0,.786,0,.235,.173,77,7),('arm1',.314,1.14,0,.092,.093,39,6),('arm-1',-.314,1.14,0,.092,.093,39,6)]:
        start(key)
        for j in range(rows):
            for l in range(num):
                a=tau*(l+.5*(j%2))/num
                x=cx+sin(a)*r;h=cy+.009*j;dep=z-cos(a)*d
                def link(t):
                    f=.008*cos(t)
                    return (x+f*cos(a)+sin(a)*.005*sin(t),h+.008*sin(t),dep+f*sin(a)-cos(a)*.005*sin(t))
                pipe(mail if (j+l)%4 else steel,[link(i*tau/10) for i in range(11)],.00175,5)
    # Heavy linked ceremonial chain connecting mantle clasps.
    start('chest')
    for i in range(31):
        t=i/15-1;x=.18*t;y=1.39+.07*t*t;z=-.234+.073*t*t
        pipe(gold if i%2 else bronze,[(x+.012*cos(a),y+.01*t*cos(a)+.008*sin(a)*(1 if i%2 else .38),z+.01*t*cos(a)+.008*sin(a)*(.3 if i%2 else 1)) for a in [j*tau/12 for j in range(13)]],.0022,6)
    # Wind picks up the knight's long overmantle behind the shield.
    start('cape')
    def silk(t,f):
        return (.071+1.48*t+.128*sin(f*6)*t,1.489-.183*t+.143*sin(7*t)-(.92+.37*t)*f+.236*sin(8*t+f*3.5)*t,.192+.369*t+.177*sin(f*19+t*8)*t+.213*f)
    grid(velvet,[[silk(i/55,j/48) for i in range(56)]for j in range(49)])
    for f in [0,.019,.038]:
        pipe(gold if f==.019 else cloth,[silk(i/55,f) for i in range(56)],.0054,6)
def point(obj,v):obj.rotation_euler=(V(v)-obj.location).to_track_quat('-Z','Y').to_euler()
def light(name,position,energy,size,col,target=(0,0,1.35),height=None):
    data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.color=col
    data.shape='RECTANGLE';data.size=size;data.size_y=height if height else size
    obj=bpy.data.objects.new(name,data);S.collection.objects.link(obj);obj.location=position;point(obj,target)
def studio(width,samples):
    world=bpy.data.worlds.new('Stormbreak');world.use_nodes=True;S.world=world
    world.node_tree.nodes.get('Background').inputs[0].default_value=(.13,.175,.224,1)
    world.node_tree.nodes.get('Background').inputs[1].default_value=.43
    light('Window',(-1.95,-2.1,3.02),97,1.25,(.84,.91,1),height=2.54)
    light('West sun',(-1.35,.96,2.35),337,.74,(1,.50,.163),height=1.2)
    light('Sky',(.89,.46,2.53),55,.57,(.52,.665,1),height=2.05)
    light('Flag reflection',(2.3,-1.86,1.35),32,.3,(.57,.76,1),height=2.15)
    light('Hearth',(-.48,-1.5,.31),11,.46,(1,.35,.12),height=.127)
    data=bpy.data.cameras.new('Watchtower');cam=bpy.data.objects.new('Watchtower',data);S.collection.objects.link(cam)
    cam.location=(1.12,-2.91,1.175);point(cam,(0,0,1.352));data.lens=59;S.camera=cam
    data.dof.use_dof=False
    S.render.engine='CYCLES';S.cycles.samples=samples;S.cycles.use_denoising=False;S.cycles.max_bounces=3;S.cycles.diffuse_bounces=2;S.cycles.glossy_bounces=2;S.cycles.sample_clamp_indirect=2
    S.render.film_transparent=True
    S.render.resolution_x=width;S.render.resolution_y=round(width*.85);S.render.resolution_percentage=100
    S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA'
    S.render.filepath=work+'/knight'+str(width)+'.png'
    S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
    for scr in bpy.data.screens:
        for area in scr.areas:
            if area.type=='VIEW_3D':
                v=area.spaces.active;v.overlay.show_overlays=False;v.shading.color_type='MATERIAL';v.region_3d.view_perspective='CAMERA'
    if args[0]=='final':
        S.render.filepath='//Vanguard.png';bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=pub+'/Vanguard.blend',compress=True)
        S.render.filepath=work+'/knight'+str(width)+'.png'
    bpy.ops.render.render(write_still=True)
if hero:
    lo=False;build('Vanguard • ');studio(int(args[1]),int(args[2]))
