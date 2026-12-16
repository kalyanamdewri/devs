"""Independent sightlines from ART14. No source photography required.
Run from the project root with .venv/bin/python -B scripts/bench-reverse.py.
Coordinates use the original 1,600 x 1,067 production still.
"""
from pathlib import Path
import json
import numpy as np
from scipy.spatial import ConvexHull

world=json.loads(Path('research/world.json').read_text())
lab=world['dimensions']['lab']
B,E=lab['bench'],lab['equipment']
C,Q,W=lab['cell'],lab['well'],lab['wall']
L=lambda id:next(x for x in world['cameras']if x['id']==id)
cam=L('gallery')
FRAME=(1600,1067)


class Lens:
    def __init__(self,v=cam,frame=FRAME):
        self.c=np.array(v['pos'])
        self.size=np.array(frame)
        self.f=.5*frame[1]/np.tan(np.deg2rad(v['fov'])*.5)
        front=np.subtract(v['at'],self.c)
        front/=np.linalg.norm(front)
        right=np.cross(front,[0,1,0])
        right/=np.linalg.norm(right)
        self.axes=np.array([right,np.cross(front,right),front])
    def proj(self,points):
        p=(np.array(points)-self.c)@self.axes.T
        return self.size*.5+self.f*p[...,:2]/p[...,2:]
    def ray(self,uv):
        q=(np.array(uv)-self.size*.5)/self.f
        return q@self.axes[:2]+self.axes[2]
    def at(self,uv,dim,target):
        ray=self.ray(uv)
        return self.c+ray*((target-self.c[dim])/ray[...,dim,None])
    def range(self,points):
        px=self.proj(points)
        return np.array([px.min(axis=0),px.max(axis=0)])


def prism(center,size):
    return np.asarray(center)+np.array(size)*(np.array(list(np.ndindex(2,2,2)))-.5)


def geometry(turned=False):
    x,z=B['x'],B['z']
    height=B['top']
    lip=height-B['cushion']+B['overlap']
    base=lip-B['plinth']
    parts={'cushion':prism([x,height-B['cushion']/2,z-.008],[B['length'],B['cushion'],B['width']]),
           'plinth':prism([x,(base+lip)*.5,z],[B['length'],B['plinth'],B['width']])}
    for u in [-1,1]:
        for v in [-1,1]:
            parts['leg%d%d'%(u,v)]=prism([x+u*1.62,base/2,z+v*.336],[.024,base,.021])
    scan=lab['scanner']
    parts['scanner']=prism([scan['x'],.908,scan['z']],[2.65,.121,1.48])
    if turned:
        for k,p in parts.items():
            p[:,[0,2]]=np.c_[4*C-p[:,2],p[:,0]]
    return parts


OLD_E={**E,'x':7.34,'first':-2.744,'pitch':.587,'housingScale':1.}


def stands(previous=False):
    e=OLD_E if previous else E
    scale=e['housingScale']
    x,y,top=e['x'],e['deck'],e['height']
    pitch=e['pitch']
    frames={}
    for bank in range(2):
        z0=e['first']+pitch*(1+3*bank)+e['gap']*bank
        for i in range(3):
            z=z0+(i-1)*pitch
            pts=np.array([[x+dx*scale,h,z+sz*.155*scale] for dx,h in
                [(-.248,y+.024),(.248,y+.024),(.248,top),(-.018,top),(-.248,y+.058)]
                for sz in (-1,1)])
            frames['case'+str(bank*3+i+1)]=pts
        for j in range(4):
            z=z0+(j-1.5)*(pitch-.047/3.)
            for u in [-1,1]:
                p=[x+u*(e['width']-e['rail'])*.5,y*.5,z]
                frames['post%d%d%d'%(bank,j,u)]=prism(p,[.04,y,.046])
    return frames


def mirror(parts,axis,coord):
    out={k:v.copy()for k,v in parts.items()}
    for p in out.values():p[:,axis]=2*coord-p[:,axis]
    return out

A=Lens()

def layer(lens,points,uv):
    # Convex projection of the face bounds.
    xy=lens.proj(points)
    h=ConvexHull(xy)
    q=h.equations
    return np.all(uv@q[:,:2].T+q[:,2]<=1.e-8,axis=-1)


def registration(kind='active'):
    shot=L('registration')
    cfg=json.loads(Path('research/through-window.json').read_text())[kind]
    v=dict(shot)
    v['pos']=[*shot['pos'][:2],cfg['z']]
    v['at']=[*shot['at'][:2],shot['at'][2]+cfg['z']-shot['pos'][2]]
    return Lens(dict(v,fov=cfg['verticalFov']),(2500,1250))


def patch(l,step=1):
    c=world['dimensions']['cube']
    face=c['radius']
    gap=c['third']/6-c['reveal']['bead']
    z=np.arange(2050,2500,step)
    y=np.arange(435,840,step)
    uv=np.stack(np.meshgrid(z,y),axis=-1).reshape(-1,2).astype(float)+step/2
    limits=[]
    for dim,side in [(2,0),(0,2)]:
        a=uv
        for i,offset in [(side,c['reveal']['jambProjection']),(1,c['reveal']['headProjection'])]:
            for plane in [face+offset,face-c['wall']-offset]:
                p=l.at(a,dim,plane)
                middle=c['centreY']if i==1 else c['third']
                a=a[np.abs(p[:,i]-middle)<=gap]
        uv=a
        limits.append(uv)
    return limits


def boxset(x=6.96,z=8.76,turned=False):
    parts=geometry(turned)
    del parts['scanner']
    table={
      'board':prism([x,.908,z],[2.65,.121,1.48]),
      'trim':prism([x,.805,z],[2.49,.132,1.373]),
      'sample':prism([x,1.0975,z],[.192,.192,.192]),
      'base':prism([x,.433,z],[1.937,.62,.924]),
    }
    table['mount']=prism([x,.985,z],[.324,.033,.324])
    for s in (-1,1):
        table['fretX'+str(s)]=prism([x+s*1.26,.976,z],[.01,.016,1.36])
        table['fretZ'+str(s)]=prism([x,.976,z+s*.678],[2.536,.016,.01])
    if turned:
        for k,p in table.items():
            p[:,[0,2]]=np.c_[4*C-p[:,2],p[:,0]]
    return {**parts,**table}


def scanmask(l,uv,x=6.96,z=8.76,turned=False):
    g=boxset(x,z,turned)
    ids={k:layer(l,v,uv)for k,v in g.items()}
    def region(terms):
        data=uv[np.logical_or.reduce([ids[k]for k in terms])]
        if len(data)==0:return dict(count=0)
        return dict(count=len(data),extent=[data.min(axis=0),data.max(axis=0)])
    seat=[k for k in g if k.startswith(('leg','cushion','plinth'))]
    return dict(table=region([k for k in ids if k not in seat]),
                board=region(['board']),sample=region(['sample']),seat=region(seat))

# These are samples along high-contrast edges, not extra canon geometry.
AMBER=np.array([1224.,665.])
LOW_L=np.array([[262,713],[306,692],[334,680]])
LOW_R=np.array([[1210,657],[1224,663],[1231,667],[1260,680],[1300,699],[1337,716]])
HIGH_R=np.array([[1210,629],[1224,634],[1231,637],[1260,648],[1300,664],[1337,678]])
DESK_CASES=[[2105,2158],[2161,2211],[2216,2266],[2275,2338],[2342,2392],[2396,2448]]
SILLS=[[2187,735],[2192,735],[2200,736],[2210,737],[2225,739],[2240,740],[2250,740],
       [2270,742],[2290,745],[2310,746],[2350,751],[2370,753],[2390,755],[2400,756]]


def line_check(pts,side):
    coeff=np.polyfit(pts[:,0],pts[:,1],1)
    rms=np.sqrt(np.mean((np.polyval(coeff,pts[:,0])-pts[:,1])**2))
    return dict(picks=pts,slope=coeff[0],intercept=coeff[1],rms=rms,
                onPartition=A.at(pts,2,side*C),onFloor=A.at(pts,1,0.))


def stripe():
    left,right=line_check(LOW_L,-1),line_check(LOW_R,1)
    x=(right['intercept']-left['intercept'])/(left['slope']-right['slope'])
    return dict(miniature=[740,402,967],native=AMBER,
                floorPoint=A.at(AMBER,1,0),seatingHeight=A.at(AMBER,1,B['top']),
                onEastSeatNearPlane=A.at(AMBER,2,B['z']-B['width']*.5),
                onTurnedSeatNearPlane=A.at(AMBER,2,B['x']-B['length']*.5),
                lowerLeft=left,lowerRight=right,upperRight=line_check(HIGH_R,1),
                joint=[x,x*left['slope']+left['intercept']],vanishing=A.proj([1.e9,0.,0.]))


def camera_sensitivity():
    # Repeat the established lens solve without using any seat imagery.
    from scipy.optimize import least_squares
    row=json.loads(Path('research/lens-fits.json').read_text())['gallery']
    xyz=np.array([v[:3]for v in row['picks']])
    coords=np.array([v[3:5]for v in row['picks']])
    weights=np.array([v[5]if len(v)>5 else 1 for v in row['picks']])[:,None]
    rng=np.random.default_rng(14081)
    def camera(p):
        a,b=np.radians(p[3:5])
        f=np.array([-np.sin(a)*np.cos(b),np.sin(b),-np.cos(a)*np.cos(b)])
        return dict(pos=p[:3],at=p[:3]+8*f,fov=p[5])
    def one(jitter):
        def loss(p):
            uv=Lens(camera(p),row['referenceSize']).proj(xyz)
            return ((uv-coords-jitter)*weights).ravel()
        sol=least_squares(loss,[-2.89,1.45,0,-90,-1,53],bounds=([-3.35,1.,-.6,-100,-8,30],[-1.65,1.9,.6,-80,8,69]),
                          loss='soft_l1',f_scale=10.)
        assert sol.success
        l=Lens(camera(sol.x))
        return np.r_[sol.x,l.range(geometry()['cushion'])[0,0],l.range(geometry(True)['cushion'])[0,0],
                     l.at(AMBER,1,0)[2],l.at(AMBER,1,B['top'])[2],l.at(AMBER,2,C)[1]]
    trials=np.array([one(rng.uniform(-10,10,coords.shape))for _ in range(128)])
    return dict(seed=14081,count=len(trials),pixelsAt1100=10,
                labels=['eyeX','eyeY','eyeZ','yaw','pitch','verticalFov','minXEast','minXTurn',
                        'floorZ','cushionHeightZ','partitionY'],
                original=one(np.zeros_like(coords)),p05MedianP95=np.percentile(trials,[5,50,95],axis=0),
                minCushionX=trials[:,6:8].min(axis=0))


def case_images(previous=False):
    data=stands(previous)
    out={}
    for coord in [0.,-C,C,-Q,Q]:
        key='direct' if not coord else ('south' if coord>0 else 'north')+('Outer' if abs(coord)==C else 'Well')
        parts=mirror(data,2,coord) if coord else data
        readings=[]
        for k,p in parts.items():
            if not k.startswith('case'):continue
            point=p.mean(axis=0)
            a,b=A.range(p)
            slope=A.proj([np.mean(p[6:8],axis=0),np.mean(p[8:],axis=0)])
            row=dict(id=k,pixels=[a,b],rampHighToLow=slope)
            if coord:
                t=(coord-A.c[2])/(point[2]-A.c[2])
                q=(point-A.c)*t+A.c
                row.update(reflection=q,withinPanel=0<t<1 and abs(q[0])<=abs(coord) and 0<q[1]<lab['ceiling'])
            readings.append(row)
        out[key]=dict(cases=readings,nearPosts=[A.range(p)for k,p in parts.items()if k.startswith('post1')and k.endswith('-1')])
    return out


def masks():
    x,y=np.meshgrid(np.arange(1430,1590),np.arange(540,681))
    p=np.c_[x.ravel(),y.ravel()]+.5
    east=layer(A,geometry()['cushion'],p)
    south=layer(A,geometry(True)['cushion'],p)
    return p,east,south


def gallery(previous=False):
    p,east,south=masks()
    # A right-side ray reaches the outer +Z glass first and the fixed
    # partition at +X second, except at the glazed corner post itself.
    lines=np.array([[1430,599],[1490,605],[1550,614],[1599,621]])
    glass=A.at(lines,2,C)
    partition=A.at(lines,0,C)
    core=prism([C,lab['ceiling']/2,C],[.146,lab['ceiling'],.146])
    door=next(d for d in world['doors']if d['id']=='DOOR-SCAN-W')
    j=prism([C+.019,1.3,door['z']-.5*door['width']-.033],[.068,2.60,.068])
    reflected=mirror(stands(previous),2,C)
    posts=np.logical_or.reduce([layer(A,v,p)for k,v in reflected.items() if k.startswith('post')])
    return dict(eye=A.c,at=cam['at'],fov=cam['fov'],frame=FRAME,
                east={k:A.range(v)for k,v in geometry().items()},
                south={k:A.range(v)for k,v in geometry(True).items()if k!='scanner'},
                rays=lines,coreSouth=glass,scanWest=partition,cornerPost=A.range(core),doorJamb=A.range(j),
                ROI=[1430,540,1590,681],eastCount=east.sum(),southCount=south.sum(),
                samePixels=(east&south).sum(),eastAcrossReflectedPosts=(east&posts).sum(),
                southAcrossReflectedPosts=(south&posts).sum())


def other_views(previous=False):
    out={}
    for name,frame,ref in [('workstations',(2500,1668),'DESK22'),('instrument',(1400,934),'ART13'),('corner',(2400,1601),'ART15')]:
        l=Lens(L(name),frame)
        def pose(turned):
            pm=geometry(turned)['cushion']
            dist=(pm-l.c)@l.axes[2]
            return dict(depth=[dist.min(),dist.max()],pixels=l.range(pm) if dist.min()>0 else None)
        row=dict(frame=frame,east=pose(False),south=pose(True))
        if name=='workstations':
            cases=[l.range(p) for k,p in stands(previous).items() if k.startswith('case')]
            centers=np.mean(cases,axis=1)[:,0]
            row.update(observedHorizontal=DESK_CASES,projectedCases=cases,
                       centerShift=centers-np.mean(DESK_CASES,axis=1))
        out[ref]=row
    return out


# Recorded samples permit a structural rerun without private photographs.
# The --images option recomputes descriptive sample statistics locally.
SOURCE_RGB=[[29,11,4],[38,18,5],[33,15,4]]
FRAME_RGB=[[93,65,42],[103,80,39],[51,33,18]]
BASELINE_BUILD='69c6f5b79f6c5338b21860ba1ca9928476424201d21bbe1e8858da31cc62633f'
BASELINE='d140b24a4875de99c5c9f290b775d8545d34cc8f6f310f63fe363ebaacd76eb2'
SOURCE_LEVELS=[24.33,45.67,61.33,78.33,106.,144.07,193.33]


def image_measurements():
    from hashlib import sha256
    from PIL import Image
    from scipy.ndimage import gaussian_filter1d,map_coordinates
    refs={v['id']:v for v in json.loads(Path('research/shots.json').read_text())}
    def load(key):
        path=Path('research')/refs[key]['local']
        assert sha256(path.read_bytes()).hexdigest()==refs[key]['sha256']
        return np.array(Image.open(path).convert('RGB'),float)
    photograph=load('ART14')
    p,mask,turned=masks()
    file=Path('output/playwright/views/gallery.jpg')
    render=np.array(Image.open(file).convert('RGB'),float)
    h,w=render.shape[:2]
    sha=sha256(file.read_bytes()).hexdigest()
    def colors(test):
        src=[]
        dst=[]
        for delta in (0,-25,25):
            q=p[test]+[0,delta]
            a=photograph[q[:,1].astype(int),q[:,0].astype(int)]
            xy=(q[:,::-1]*[h/FRAME[1],w/FRAME[0]]-.5).T
            b=np.stack([map_coordinates(render[:,:,k],xy,order=1)for k in range(3)],axis=1)
            src.append(np.rint(np.median(a,axis=0)).astype(int).tolist())
            dst.append(np.rint(np.median(b,axis=0)).astype(int).tolist())
        return dict(source=src,frame=dst)
    c08=load('C08').mean(axis=2)
    l=registration()
    _,uv=patch(l)
    affected=uv[layer(l,boxset()['board'],uv)].astype(int)
    counts=c08[affected[:,1],affected[:,0]]
    measures=np.round(np.percentile(counts,[0,5,25,50,75,95,100]),2).tolist()
    sills=[]
    for x,_ in SILLS:
        rows=c08[700:790,x-3:x+4].mean(axis=1)
        line=gaussian_filter1d(rows,1.25)
        sills.append([x,int(np.where(line>30)[0][-1])+700])
    return dict(sha256=sha,original=(sha==BASELINE),east=colors(mask),south=colors(turned),
                sillPicks=sills,C08Levels=measures)


def overlap(l,uv,board):
    mask=layer(l,board,uv)
    if not np.any(mask):return 0
    edge=np.interp(uv[:,0],*np.array(SILLS).T)
    return int((mask&(uv[:,1]<=edge)&(uv[:,0]<=2400)).sum())


def compare_openings(kind):
    l=registration(kind)
    front,through=patch(l)
    records={}
    configs={'early':[6.79,6.35,False],'trial':[6.96,8.76,False],
             'active':[lab['scanner']['x'],lab['scanner']['z'],False],
             'towardWall':[5.55,8.83,False],'rotatedAlternative':[6.96,8.76,True],
             'rotatedActive':[lab['scanner']['x'],lab['scanner']['z'],True]}
    for key,(x,z,t) in configs.items():
        board=boxset(x,z,t)['board']
        records[key]=dict(boardCenter=board.mean(axis=0),turned=t,
                          front=scanmask(l,front,x,z,t),through=scanmask(l,through,x,z,t),
                          nearBrightSill=overlap(l,front,board),boardBounds=l.range(board),
                          ART14=A.range(board),seatline=Lens(L('seatline'),(1600,800)).range(board))
    return dict(eye=l.c,frame=l.size,frontCount=len(front),throughCount=len(through),
                throughExtent=[through.min(axis=0),through.max(axis=0)],poses=records)


def envelope():
    src=lab['scanner']
    def gaps(z):
        return dict(benchAisle=z-.74-B['z']-.425,rear=W-z-.74,
                    west=src['x']-1.325-C-.115/2)
    return dict(active=gaps(src['z']),towardWall=gaps(8.83))


def report():
    views=gallery()
    cones={k:compare_openings(k)for k in ('active','free')}
    modes={'active':L('registration'),'free':json.loads(Path('research/through-window.json').read_text())['free']}
    assert views['east']['cushion'][0,0]>AMBER[0] and views['south']['cushion'][0,0]>AMBER[0]
    assert all(c['poses']['active']['through']['table']['count']==0 for c in cones.values())
    assert all(c['poses']['trial']['through']['board']['count']>0 for c in cones.values())
    return dict(sources=['ART14','ART13','ART15','DESK22','C08'],
                units='metres and native pixels, upper-left origin, x right and y down',
                gallery=views,illumination=stripe(),cameraSensitivity=camera_sensitivity(),
                equipment=E,stands=case_images(),otherViews=other_views(),
                beforeCaseFit=dict(equipment=OLD_E,stands=case_images(True),gallery=gallery(True),
                                   workstations=other_views(True)['DESK22']),
                registration=dict(models=modes,comparisons=cones,sillSamples=SILLS,clearances=envelope()),
                samples=dict(galleryBuild=BASELINE_BUILD,gallerySha256=BASELINE,deltaY=[0,-25,25],
                             eastMaskART14=SOURCE_RGB,eastMaskBaseline=FRAME_RGB,
                             C08TrialBoardPercentiles=[0,5,25,50,75,95,100],C08TrialBoardLevels=SOURCE_LEVELS))


def rounded(value):
    if isinstance(value,np.ndarray):return rounded(value.tolist())
    if isinstance(value,dict):return {k:rounded(v)for k,v in value.items()}
    if isinstance(value,(list,tuple)):return list(map(rounded,value))
    if isinstance(value,(float,np.floating)):return round(float(value),5)
    if isinstance(value,np.integer):return int(value)
    if isinstance(value,np.bool_):return bool(value)
    return value


if __name__=='__main__':
    import sys
    if '--images' in sys.argv:
        a=image_measurements()
        assert a['east']['source']==SOURCE_RGB and a['sillPicks']==SILLS and a['C08Levels']==SOURCE_LEVELS
        if a['original']: assert a['east']['frame']==FRAME_RGB
    else:
        a=report()
    print(json.dumps(rounded(a),indent=2,allow_nan=False))
