"""Check physical interpretations of the glass seams and floor junctions.

Run python scripts/threshold-check.py --write after npm run plans. All
input is numeric. No reference pictures, playback or renderer required.
"""
import argparse
import json
from pathlib import Path
from runpy import run_path

import numpy as np
from scipy.optimize import least_squares, minimize_scalar

ROOT = Path(__file__).resolve().parents[1]
t = run_path(str(ROOT/'scripts/tunnel-fit.py'))
D, T, C, V = t['D'], t['T'], t['C'], t['V']
R = t['CAMS']['registration']
t['FRAMES']['registration'] = (2500,1250)
project, rms = t['render'], t['rms']
P = D['pod']
G = t['GATE']
I = D['cube']['radius']+.12
A = P['side']/2
L = P['aperture']/2
EDGE = P['glassSpan']/2  # inferred from the closed glass
OUTER = P['sealInset'][0]
OLD_INSET = .205
OLD_LENS = dict(id='capsule',pos=[0.,1.49,9.48],at=[0.,1.54,19.4],
                fov=39.25,aspect=2,pod=14.84)
assert np.isclose(L,.97) and EDGE < L
SIDES = (-1,1)
SEAM = t['SEAM']
CENTER = np.array([1001.,916.])
# Near and far refer to the camera in each image. In both car crops the
# assessed glass is the outer, +Z end. The left base in DOCK15 is partly
# blocked. Extend the upper seam to the sill. A few pixels are uncertain.
CAR_GLASS = {
    'DOCK15': np.array([[849.,237.],[1158.,235.],[843.,831.],[1165.,830.]]),
    'C09':    np.array([[865.,265.],[1193.,263.],[857.,851.],[1189.,849.]]),
}


def point(x):
    return np.round(x,3).tolist()


def floor(shot, z, half):
    return project(shot,[[s*half,0,z] for s in SIDES])


def at_row(shot,z,x,row):
    marks = project(shot,[[x,h,z] for h in [3.02,0]])
    return float(np.interp(row,marks[:,1],marks[:,0]))


def layers(podz,inset=OUTER):
    return {
        'outerFixedPane':G+.04,
        'outerMovingLeaves':G,
        'cabExtremeAtRoof':podz+A,
        'cabOuterLeaves':podz+A-inset,
        'cabCheekFoot':podz+A-(P['cheekTop']-P['cheekFoot']),
        'cabCheekRoot':podz+A-P['cheekTop'],
        'cabInnerLeaves':podz-A+P['sealInset'][1],
        'innerDock':I,
    }


def low_dock():
    out = {}
    for feature,z in layers(T['pod']).items():
        row = {
            'z':round(z,5),
            'centreAtFloor':point(project(T,[[0,0,z]])[0]),
        }
        for tag,w in [('outerEdge',L),('narrowerLine',EDGE)]:
            p = floor(T,z,w)
            row[tag] = {'projected':point(p),'rmsPx':round(rms(p-SEAM),3)}
        out[feature] = row
    # A free change of Z is deliberately favourable to a 1.94 metre pair.
    # Determine whether the matching width would still meet the floor.
    trial = minimize_scalar(lambda z:rms(floor(T,z,L)-SEAM),
                            method='bounded',bounds=(I,G))
    assert trial.success
    z = trial.x
    p = floor(T,z,L)
    # Solve the wing spacing holding the glass at the dock instead.
    fit = least_squares(lambda q:(floor(T,G,q[0])-SEAM).ravel(),[EDGE])
    assert fit.success
    # Allow a further vertical offset at the free Z to estimate how far
    # the feet of this pair would have to reach above or below the deck.
    def vertical(q):
        lifted = project(T,[[s*L,q[0],z] for s in SIDES])
        return lifted[:,1]-SEAM[:,1]
    drop = least_squares(vertical,[0.])
    assert drop.success
    return {
        'source':'DOCK15','frame':[2000,1334],'outerSeam':SEAM.tolist(),
        'centre':CENTER.tolist(), 'jambFoot':t['JAMB'].tolist(),
        'podZ':T['pod'],'comparison':out,
        'freeDepthWithOldWidth':{
            'z':round(z,4),'projected':point(p),'rmsPx':round(trial.fun,3),
            'cabCentreIfOuterLeaf':round(z-A+P['sealInset'][0],4),
            'verticalCorrectionM':round(drop.x[0],4),
        },
        'freeHalfSpacingAtDock':round(fit.x[0],4),
        'note':'Candidate Z values are projected onto a common floor. The roof tip has no floor glass.',
    }


def cross_view():
    # The second VIS03 pair is fainter. In each reference the model X
    # side is determined by the direction of view along the crossing.
    lines = [
        ('C08',R,I,625.,[1136.,1360.]),
        ('VIS03 secondary',V,G,256.,[218.,788.]),
        ('VIS03 prominent',V,G,256.,[249.,756.]),
    ]
    results = []
    for name,shot,z,row,observed in lines:
        rec = {'source':name,'row':row,'observed':observed}
        for title,w in [('leaf',L),('line',EDGE)]:
            x = np.sort([at_row(shot,z,s*w,row) for s in SIDES])
            rec[title] = {'x':point(x),'rmsX':round(np.sqrt(np.mean((x-observed)**2)),3)}
        results.append(rec)
    # C09's far left corner is hidden. Keep the centre estimate separate
    # from the one visible right seam and the rightmost wall contact.
    far = {
        'source':'C09','rightSeam':[1110,703],
        'centreEstimate':1026,'rightJambEstimate':1237,
        'leaf':point(project(C,[[-L,0,G]])[0]),'line':point(project(C,[[-EDGE,0,G]])[0]),
    }
    ratios = {}
    for name,span,reference in [
        ('DOCK15',1266-740,1621-385),
        ('C08',1360-1136,1507-986),
        ('C09 right half',1110-1026,1237-1026),
    ]:
        fraction = span/reference
        # Interpret the bordering line as the inner framing, jamb axis or
        # the entire nominal 12 ft envelope. The smallest and largest
        # choices give a sensitivity range, not statistical uncertainty.
        ratios[name] = {'seamPx':span,'borderPx':reference,
                        'requiredFullBorderForExistingWidthM':round(2*L/fraction,3),
                        'fraction':round(fraction,4),
                        'spacingM':point(2*fraction*np.array([A-.158,A-.061,A]))}
    return {'projectedLines':results,'throughCar':far,'ratios':ratios}


def car_glass(reverse=C,inset=OUTER):
    result = {}
    for ref,shot in [('DOCK15',T),('C09',reverse)]:
        obs = CAR_GLASS[ref]
        z = layers(shot['pod'],inset)['cabOuterLeaves']
        record = {'marks':obs.tolist(),'podZ':shot['pod'],'outerLeafZ':round(z,4)}
        def spans(q):
            top = q[1,0]-q[0,0]
            foot = q[3,0]-q[2,0]
            height = (q[2:,1]-q[:2,1]).mean()
            return np.array([top,foot,height])
        a = spans(obs)
        record['observedHeadFootHeightPx'] = point(a)
        for tag,w in [('leaf',L),('line',EDGE)]:
            q = project(shot,[[x,y,z] for y in (P['clear'],0.) for x in (-w,w)])
            q = q[[1,0,3,2]] if ref=='C09' else q
            f = spans(q)
            record[tag] = {'projected':point(q),'rmsPx':round(rms(q-obs),3),
                           'headFootHeightPx':point(f)}
        # Normalize each of the two widths by the height at this door.
        # This removes common magnification. The projected aspect term
        # accounts for the small angle of the camera relative to the face.
        record['widthFromAspectM'] = point(2*EDGE*a[:2]/f[:2]*f[2]/a[2])
        result[ref] = record
    return result


def movement():
    out = {}
    for design,w,mark in [
        ('narrower leaf',EDGE,EDGE),('existing leaf with inner line',L,EDGE),
        ('existing leaf, outer edge',L,L)]:
        poses = []
        for u in [0.,.25,.5,.75,1.]:
            poses.append({
                'open':u,'rightMeetingX':round(w*u,4),
                'rightLineX':round(mark+w*u,4),
                'rightLeafOutsideX':round(w*(1+u),4),
                'rightLineAtFloorPx':point(project(T,[[mark+w*u,0,G]])[0]),
            })
        out[design] = {'clearWidthM':round(2*w,4),'poses':poses,
                       'centredClearEachSideM':round(w-.283-.012,4)}
    return out

# Dark boundary and lit band below the VIS03 opening. Report guide
# coordinates after taking two rows from each edge. C09 gives two thin
# highlights through the glazing. The left corner there is occluded.
BAND = {
    'VIS03': {'frame':[1024,512], 'interval':[405.,409.], 'ends':[358.,663.]},
    'C09': {'frame':[2048,1024], 'interval':[619.,626.], 'ends':None},
}


def band_study(capsule=C):
    door = D['entry']['door']
    face = D['bunker']['face']
    rows = {}
    reverse = {}
    images = [('VIS03',V),('C09',capsule)]
    for ref,shot in images:
        def line_y(z,y):
            return project(shot,[[0,y,z]])[0,1]
        def inverse(row):
            ground = least_squares(lambda q:[line_y(q[0],0)-row],[face])
            height = least_squares(lambda q:[line_y(door,q[0])-row],[.4])
            assert ground.success and height.success
            return [ground.x[0],height.x[0]]
        vals = [inverse(row) for row in BAND[ref]['interval']]
        reverse[ref] = {'groundZ':point(sorted(v[0] for v in vals)),
                        'heightAtDoorM':point(sorted(v[1] for v in vals))}

    def score(z,y):
        # Pixel distances are normalized to a common 1024 px frame width.
        # This is a conditional diagnostic. The two dark boundaries may
        # not denote the same physical feature at all.
        dy = []
        record = {}
        for ref,shot in images:
            band = BAND[ref]
            u,v = project(shot,[[0,y,z]])[0]
            lo,hi = band['interval']
            dy.append((v-(lo+hi)/2)*1024/band['frame'][0])
            item = {'projectedY':round(v,3),
                    'outsideIntervalPx':round(max(0.,v-hi,lo-v),3)}
            if ref=='VIS03':
                # At its deepest opening the clear frame is only 2 m
                # wide. A transverse patch farther away is clipped here.
                half = D['entry']['aperture']/2
                yy = shot['pos'][1]+(y-shot['pos'][1])*(door-shot['pos'][2])/(z-shot['pos'][2])
                edge = project(shot,[[s*half, yy, door] for s in (1,-1)])
                item['admittedX'] = point(edge[:,0])
            record[ref] = item
        return {'z':round(z,4),'heightM':round(y,4),'projections':record,
                'rmsYPer1024':round(np.sqrt(np.mean(np.array(dy)**2)),3)}

    for tag,z,y in [
        ('openingFloor',door,0.), ('existingSillTop',door,.05),
        ('stepLimit',door,.17), ('raisedTrial',door,.475),
        ('recessLip',face,0.), ('trailOneMetreBeyond',face+1.,0.),
    ]:
        rows[tag] = score(z,y)
    # Free ground transition, independent of the unmeasured lateral extent.
    def objective(p):
        return np.array([
            (project(shot,[[0.,0.,p[0]]])[0,1]-np.mean(BAND[ref]['interval']))*
            1024/BAND[ref]['frame'][0] for ref,shot in images])
    r = least_squares(objective,[face+.5],bounds=([door],[face+5.]))
    assert r.success
    rows['bestFlatTransition'] = score(r.x[0],0.)
    # Compare a transverse stripe or obstacle on the door plane under
    # the same objective. No penalty is assigned for its physical cost.
    def on_door(q):
        return np.array([
            (project(shot,[[0.,q[0],door]])[0,1]-np.mean(BAND[ref]['interval']))*
            1024/BAND[ref]['frame'][0] for ref,shot in images])
    p = least_squares(on_door,[.4],bounds=([0.],[.8]))
    assert p.success
    rows['bestDoorHeight'] = score(door,p.x[0])
    return {'observedPx':BAND,'inverse':reverse,'alternatives':rows}


# DOCK15, paired lamps in the hood. Rounded native pixel centres from
# separate 104 x 58 windows, row 129, horizontal centres 812 and 1192.
# The bright footprints have all three channels above 120. Neither the
# size of the lit area nor the thickness of the bezel sets the lens.
LAMPS = np.array([[812.,159.],[1192.,155.]])


def lamp_fit():
    # See transport.ts. Front of lens is .015 + .003 in front of
    # the head face, itself .006 behind the plane of the moving pane.
    def lamps(inset):
        z = T['pod']+A-inset+.012
        return project(T,[[s*.822,3.088,z] for s in SIDES])
    out = {'observed':LAMPS.tolist(),'facingOffset':.012}
    for title,d in [('previousTrial',OLD_INSET),('selected',OUTER)]:
        q = lamps(d)
        out[title] = {'insetM':d,'projected':point(q),
                      'rmsPx':round(rms(q-LAMPS),3),
                      'spanPx':round(q[1,0]-q[0,0],3),
                      'meanRow':round(q[:,1].mean(),3)}
    for title,metric in [
        ('fromSpanM',lambda p: np.diff(p[:,0])),
        ('fromRowM',lambda p: [p[:,1].mean()]),
        ('fromBothM',lambda p: p.ravel()),
    ]:
        opt = least_squares(lambda q:np.subtract(metric(lamps(q[0])),metric(LAMPS)),
                            [OUTER],bounds=(0.,P['cheekTop']))
        assert opt.success
        out[title] = round(opt.x[0],5)
    return out


def inside_marks():
    # Lab-facing end. C09 has two pairs at the top of the near glass.
    # Only one pair starts BELOW the upper assembly. The base of that
    # pair falls at the crop. Use a tolerance band on its y position.
    out = {}
    for name,shot,head,base,span in [
        ('DOCK15',T,390.,796.,[900.,1116.]),
        ('C09',C,107.,1018.,[794.,1273.]),
    ]:
        z = layers(shot['pod'])['cabInnerLeaves']
        row = 450. if name=='DOCK15' else 160.
        def xmarks(half):
            return np.sort([at_row(shot,z,s*half,row) for s in SIDES])
        def fit(pair):
            opt = least_squares(lambda q:xmarks(q[0])-pair,[EDGE])
            assert opt.success
            return round(2*opt.x[0],4)
        q = project(shot,[[0,y,z] for y in (P['clear'],0)])
        # This aspect diagnostic only assumes small tilt, unlike the
        # depth-dependent reprojection. Test a 20 px height uncertainty.
        length = (span[1]-span[0])*P['clear']
        out[name] = {
            'row':row,'observedX':span,'assumedRows':[head,base],
            'projectedX':point(xmarks(EDGE)),'projectedRows':point(q[:,1]),
            'spacingFromModelDepthM':fit(span),
            'spacingFromImageShapeM':round(length/(base-head),4),
            'spacingIfHeightPlusMinus20px':point(length/(base-head+np.array([20.,-20.]))),
        }
        if name=='C09':
            out[name]['markAboveHeader'] = [810.,1242.]
            out[name]['approxNearPairAtMidHeight'] = [801.,1246.]
            row = 512.
            out[name]['nearPairSpacingAtModelDepthM'] = fit([801.,1246.])
    return out


# C09 is a wider reverse angle than VIS03. Fit in native, uncropped
# pixels. Hardware offsets relative to the generated plan are taken from
# transport.ts. Jamb and post are horizontal silhouettes at waist level,
# not point features. Their height is excluded from the optimizer.
FIT = dict(glass=1.,grille=1.,dock=2.5,head=1.,arc=.7,middle=.8,
           outer=.75,post=.7)
X_ONLY = {'outer','post','near'}


def capsule_marks(podz):
    z = layers(podz)['cabOuterLeaves']
    def sides(x,ys,depth):
        return [[u,y,depth] for y in ys for u in (x,-x)]
    e = D['entry']
    cy = e['dialFace']['y']
    r = e['dialRadius']
    return {
        'glass': (sides(EDGE,[P['clear'],0.],z),CAR_GLASS['C09']),
        'grille': (sides(1.4005,[3.182,2.952],podz+A-P['cheekTop']-.056),
                   [[705,144],[1353,144],[705,205],[1353,205]]),
        'dock': (sides(A-.143,[3.01,-.026],G-.08),
                 [[790,295],[1256,295],[789,726],[1256,725]]),
        'head': ([[-a['half'],a['head'],a['z']] for a in e['returns'][1:]],t['C_HEAD']),
        'arc': ([[-t['AXIS'],y,G+e['dialOffset']] for y in [cy+r,cy,cy-r]],
                [[1207,376],[1207,508],[1207,640]]),
        'middle': ([[0.,P['clear'],z],[0.,0.,z]],[[1030,265],[1023,850]]),
        'outer': (sides(A-.004,[1.5],podz-A),[[300,512],[1740,512]]),
        'post': (sides(1.675-.0665,[1.5],podz-A+P['returnDepth']-.006),
                 [[396,512],[1646,512]]),
        # Not part of this numerical objective. Several are interpretations
        # already inspected in the previous study, not new blind evidence.
        'dockSeam': ([[-EDGE,0.,G]],[[1110,703]]),
        'panel': ([[1.4,1.32,z-.107]],[[661.5,579]]),
        'pilots': (sides(1.39,[.17],z-.08),[[699,815],[1348,815]]),
        'near': (sides(EDGE,[1.5],layers(podz)['cabInnerLeaves']),
                 [[801,512],[1246,512]]),
    }


def reverse_errors(cam,podz):
    result = {}
    for key,(xyz,obs) in capsule_marks(podz).items():
        diff = t['project'](cam,xyz,t['FRAMES']['capsule'])-obs
        result[key] = diff[:,:1] if key in X_ONLY else diff
    return result


def capsule_solve():
    # A near-axial study. Positive Z is outward. The minimum study Z is
    # .18 m in front of the inner gate to exclude that glass from the view.
    lo = np.array([-.025,1.35,I+.18,-.3,-5.,38.,14.])
    hi = np.array([ .025,1.90,11.80, .3, 5.,60.,16.])
    def view(q):
        return np.array([*q[:3],180+q[3],q[4],0.,q[5]])
    def error(q):
        errs = reverse_errors(view(q),q[6])
        return np.concatenate([errs[k].ravel()*weight for k,weight in FIT.items()])
    fit = least_squares(error,.5*(lo+hi),bounds=(lo,hi))
    assert fit.success
    q = fit.x
    yaw,pitch = np.radians(q[3:5])
    at = q[:3]+8*np.array([np.sin(yaw)*np.cos(pitch),np.sin(pitch),
                           np.cos(yaw)*np.cos(pitch)])
    result = {
        'bounds':{'order':['x','y','z','yawOffset','pitch','fov','pod'],
                  'low':point(lo),'high':point(hi)},
        'residualMultipliers':FIT, 'xOnly':sorted(X_ONLY),
        'solved':{'pos':q[:3].round(6).tolist(),'at':at.round(6).tolist(),
                  'fov':round(q[5],5),'pod':round(q[6],5)},
    }
    for label,shot in [('previousLens',OLD_LENS),('activeLens',C)]:
        res = reverse_errors(t['camera'](shot),shot['pod'])
        result[label] = {k:round(rms(v),3) for k,v in res.items()}
    return result


def capsule_guide():
    groups = capsule_marks(C['pod'])
    rows,labels,spans = [],[],[]
    def add(name,indices,names,span=False):
        xyz,obs = groups[name]
        src = np.asarray(obs)[indices]
        dst = project(C,np.asarray(xyz)[indices])
        rows.extend(np.c_[src,dst].tolist())
        labels.extend(names)
        if span:
            spans.append(point([src.ravel(),dst.ravel()]))
    add('grille',[0,1],['Louvre left','Louvre right'],True)
    add('glass',[0,1,2,3],['Car upper left','Car upper right','Car lower left','Car lower right'])
    add('dock',[0,1],['Dock upper left','Dock upper right'],True)
    add('dock',[2,3],['Dock lower left','Dock lower right'],True)
    add('arc',[0,2],['Right dial top','Right dial base'],True)
    add('head',[0,1,2,3],['Return 2','Return 3','Return 4','Return 5'])
    k = len(rows)
    add('dockSeam',[0],['Dock seam at floor'])
    add('panel',[0],['Left car control'])
    add('pilots',[0,1],['Left foot lamp','Right foot lamp'])
    d = np.asarray(rows)
    err = d[:,2:]-d[:,:2]
    return dict(ref='C09',frame=t['FRAMES']['capsule'],
                **{key:C[key] for key in ('pos','at','fov','pod')},
                labels=labels,points=point(d),spans=spans,checkCount=len(rows)-k,
                fitRms=round(rms(err[:k]),2),checkRms=round(rms(err[k:]),2))


def previous_study():
    z = layers(T['pod'],OLD_INSET)['cabOuterLeaves']
    reverse = band_study(OLD_LENS)
    return {'insetM':OLD_INSET,'lens':OLD_LENS,
            'lowDock':{'cabOuterZ':round(z,4),
                       'floorRow':round(project(T,[[0,0,z]])[0,1],3),
                       'leafRms':round(rms(floor(T,z,L)-SEAM),3),
                       'lineRms':round(rms(floor(T,z,EDGE)-SEAM),3)},
            'carGlass':car_glass(OLD_LENS,OLD_INSET),
            'bandInverse':reverse['inverse'],
            'bandFits':{k:reverse['alternatives'][k] for k in
                        ('bestFlatTransition','bestDoorHeight')}}


def report():
    return {'modelSpacingM':2*L,'alternateLineSpacingM':2*EDGE,
            'lowDock':low_dock(),'otherAngles':cross_view(),
            'carGlass':car_glass(),'opening':movement(),'reverseBand':band_study(),
            'hoodLamps':lamp_fit(),'labFacingEnd':inside_marks(),
            'previousStudy':previous_study(),'capsuleCamera':capsule_solve(),
            'guide':{'capsule':capsule_guide()}}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write',action='store_true',help='Refresh research/threshold-check.json')
    args = parser.parse_args()
    results = report()
    data = json.dumps(results,indent=2,allow_nan=False)+'\n'
    if args.write:
        (ROOT/'research/threshold-check.json').write_text(data)
    else:
        print(data,end='')
