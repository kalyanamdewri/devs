"""Compare C07 interpretations on one pinhole model. Run after npm run plans.
The actual renderer has a single world. No evaluation image is required here.
"""
import json
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares

w = json.loads(Path("research/world.json").read_text())
dims, local = w["dimensions"], w["anchors"]
q, y, bay = [dims["cube"][k] for k in ("radius","centreY","third")]
pod = dims["pod"]
a, top, tail, flare = pod["side"]/2, pod["cheekTop"], pod["returnDepth"], pod["cheekTop"] - pod["cheekFoot"]
inside = local["innerDock"]
inset = inside-q
nominal = dims["shielding"]["vacuum"]
# Approximate point associations. Focus the solve on actual silhouette edges
# and the central reveal. Two inner cheek corners and farther light centers
# are reserved as independent checks, never included in the minimization.
def points(gap, sample):
    r = q+gap
    out = r-inset
    z = out-a + (inside+2*a-out)*sample
    return [
        ("Cabin · outer top",a,pod["head"],z+a,570,269),
        ("Cabin · outer foot",a,-.18,z+a-flare,592,419),
        ("Cabin · inner top",a,pod["head"],z-a,728,269),
        ("Cabin · inner foot",a,-.18,z-a,728,419),
        ("Outer gate · near top",1.85,3.53,out,475,254),
        ("Outer gate · near foot",1.85,0,out,475,428),
        ("Outer gate · far top",-1.85,3.53,out,531,273),
        ("Outer gate · far foot",-1.85,0,out,531,399),
        ("Central reveal · near top",bay/2,3.46,q+.015,865.5,249),
        ("Far rail · top",-9.75,y+3,q+dims["cube"]["lampDepth"],757,271),
        ("Far rail · bottom",-9.75,y-3,q+dims["cube"]["lampDepth"],757,403),
        ("Wall return",-r,1.8,r,580,335),
        ("Nearest cube corner",q,y,q,1186,332.5),
        ("First near lamp · top",3.75,y+3,q+dims["cube"]["lampDepth"],872,194),
        ("First near lamp · bottom",3.75,y-3,q+dims["cube"]["lampDepth"],873,488),
        ("Outer cheek · inside",a,pod["head"],z+a-top,610,269),
        ("Inner cheek · inside",a,pod["head"],z-a+tail,711,269),
        ("Window · right head",7.875,y+1.125,q,1008,257),
        ("Window · right sill",7.875,y-1.125,q,1008,420),
        ("Rail · fifth",6.75,y+3,q+dims["cube"]["lampDepth"],955,139),
        ("Rail · eighth",9.0,y+3,q+dims["cube"]["lampDepth"],1076,56)]
K=15
def solve(name,g=None,mid=False):
    def unpack(p):
        return (g if g is not None else p[-1], .5 if mid else p[6])
    def project(p):
        loc=points(*unpack(p))
        yaw,pitch=np.deg2rad(p[3:5])
        f=np.array([-np.sin(yaw)*np.cos(pitch),np.sin(pitch),-np.cos(yaw)*np.cos(pitch)])
        u=np.array([np.cos(yaw),0,-np.sin(yaw)])
        v=np.cross(u,f)
        x=(np.array([line[1:4] for line in loc])-p[:3])@np.array([u,v,f]).T
        return [665,332.5]+x[:,:2]*[1,-1]*332.5/np.tan(np.deg2rad(p[5]/2))/np.maximum(.1,x[:,2:])
    target=np.array([line[4:] for line in points(nominal,.5)])
    def residual(p):
        return (project(p)[:K]-target[:K]).ravel()
    seed,low,high=[14.0,1.8,13.6,90,0,60],[11.2,.7,11.4,76,-8,35],[16.9,2.9,16.4,104,8,80]
    if not mid:
        seed.append(.5);low.append(.02);high.append(.98)
    if g is None:
        seed.append(8.0);low.append(6);high.append(10.5)
    p=least_squares(residual,seed,bounds=(low,high),loss='soft_l1',f_scale=10).x
    gap,u=unpack(p)
    xy=project(p)
    dist=np.linalg.norm(xy-target,axis=1)
    def stats(x):
        return dict(medianPx=round(float(np.median(x)),2),rmsPx=round(float(np.mean(x*x)**.5),2),maxPx=round(float(max(x)),2))
    f=np.deg2rad(p[3:5])
    aim=p[:3]+np.array([-np.sin(f[0])*np.cos(f[1]),np.sin(f[1]),-np.cos(f[0])*np.cos(f[1])])*8
    ans=dict(case=name,gapM=round(float(gap),5),strokeM=round(float(gap-2*inset-2*a),5),
             travelFraction=round(float(u),5),eye=p[:3].round(4).tolist(),aim=aim.round(4).tolist(),
             fovY=round(float(p[5]),3),fit=stats(dist[:K]),checks=stats(dist[K:]),
             cabinZ=round(float(points(gap,u)[0][3]-a),5),
             projected=xy.round(1).tolist(),error=dist.round(2).tolist())
    print(name,ans['gapM'],ans['travelFraction'],ans['fit'],ans['checks'])
    return ans
cases=[
 solve("V2 · midpoint",8.275,True),
 solve("Eight yards · midpoint",nominal,True),
 solve("Eight yards · free cabin",nominal),
 solve("Clear between gate planes",nominal+inset*2),
 solve("V2 · free cabin",8.275),
 solve("Clear below central fittings",nominal+sum(dims["chamber"][k]["centre"]+.5*dims["chamber"][k]["thickness"] for k in ("fieldCap","cubeCap"))),
 solve("Fitted solely from C07")]
output=dict(reference="C07",width=1330,height=665,fitCount=K,checkCount=len(cases[0]["error"])-K,
 method="Six camera variables, optional car displacement and optional gap. First 15 correspondences enter robust least squares. Last six are checks on the same picture. Sensitivity only. Pixel picks and assumed associations have uncertainty.",
 landmarks=[dict(name=line[0],imageXY=line[4:]) for line in points(nominal,.5)],cases=cases)
Path("research/clearance-fit.json").write_text(json.dumps(output,indent=2)+'\n')
