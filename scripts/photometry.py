"""Read-only comparisons of still-image statistics. Optional, needs local refs.
Run after npm run capture. These are display luma values, not light-meter
readings. Rectangles cover whole features on a common uncropped 2:1 canvas.
"""
from pathlib import Path
import argparse,json
import numpy as np
from scipy.ndimage import label,find_objects
from PIL import Image
from hashlib import sha256

root=Path(__file__).resolve().parents[1]
refs={s['id']:s for s in json.loads((root/'research/shots.json').read_text())}
sets={
 'passenger':('C07',[
 ('Near upper leaf',18,32,205,120),('Shoulder',20,166,178,215),('Low return',28,268,171,327),('Bottom corner',38,344,204,390),
 ('Outer portal',298,178,311,236),('Cabin glass',380,178,428,240),('Above car',367,60,442,132),('Below car',370,268,441,349),
 ('Upper rail',532,14,690,101),('Lower rail',546,316,667,391),('Oblique window',572,178,611,232),('Charcoal and inlays',654,123,765,236)]),
 'registration':('C08',[
 ('Upper recess',247,34,565,96),('Lower recess',247,316,566,381),('Upper inlay',4,9,181,72),('Middle inlay',113,130,213,253),
 ('Left return',244,116,294,285),('Portal edge',314,117,489,132),('Glass across core',373,168,436,236),
 ('Middle seam',401,151,411,285),('Low doors',359,248,457,289),('Small pane',153,189,179,227),('Side window',28,176,87,244)]),
 'diagonal':('C02',[
 ('Upper rail',367,88,513,158),('Lower rail',368,259,517,320),('Receding windows',418,169,482,246),
 ('Belt corner',485,150,528,232),('Gold above',111,43,204,125),('Gold below',140,292,233,369),('Opposite bay',674,155,753,243)])
}
# Line windows, not repeated point selections. Locate every separate bright
# island in the strip even if there are more or fewer than nine.
bands={'C07':(859,1162,872,194,-.66,7),'C02':(598,843,609,220,-.24,5),'POD-D':(715,1280,735,410,.0814,6)}
def load(path,lock=True):
 with Image.open(path) as im:
  return np.asarray(im.convert('RGB').resize((1330,665 if lock else round(im.height*1330/im.width)),Image.Resampling.LANCZOS))
def lights(rgb,s):
 x0,x1,u,v,m,e=bands[s]
 ids,n=label((rgb[:,:,0]>240)&(rgb[:,:,1]>221)&(rgb[:,:,2]>165))
 marks=[]
 for ys,xs in find_objects(ids):
  x,y=(xs.start+xs.stop)*.5,(ys.start+ys.stop)*.5
  w,h=xs.stop-xs.start,ys.stop-ys.start
  if x0<=x<=x1 and abs(y-v-(x-u)*m)<=e and w>=4 and h>=5:marks.append([x,y,w,h])
 return sorted(marks)
def read(rgb,box):
 x1,y1,x2,y2=np.round(np.array(box)*1330/815).astype(int)
 crop=rgb[y1:y2,x1:x2,:]
 y=crop@[.2126,.7152,.0722]
 return [round(float(z),1) for z in np.percentile(y,[10,50,90])]
def digest(filename):
 return sha256(filename.read_bytes()).hexdigest()

def study(args):
 def path(s):return root/'research'/refs[s]['local']
 manifest=json.loads((root/'output/playwright/views/manifest.json').read_text())
 report=dict(build=manifest['signature'],size=[1330,665],pickingCanvasWidth=815,method='sRGB code-value luma from 0 to 255. Each triple is the 10th, 50th and 90th percentile. Areas are unwarped. Geometry, shutter and grading all affect these readings. No exposure calibration or overall fidelity score.',
             lampMethod='1330 px width with original aspect. x, y, width, height of separate bright islands along the inner-to-outer run. Visual count cross-check only.',sources={},rails={},comparisons={})
 for s in [*bands,'C08']:
  report['sources'][s]=digest(path(s))
  if args.save:assert digest(path(s))==refs[s]['sha256']
  if s not in bands:continue
  bright=lights(load(path(s),False),s)
  print(s,len(bright),'lamp candidates',[x[0] for x in bright])
  report['rails'][s]=bright
 for shot,(s,patches) in sets.items():
  real=load(path(s))
  filename=root/args.images/(args.prefix+shot+'.'+args.ext)
  if not filename.exists() and not args.save: continue
  if args.save:
   assert not args.prefix and digest(filename)==manifest['views'][shot]['sha256']
   assert s in manifest['views'][shot]['refs']
  app=load(filename)
  rows=[]
  for title,*box in patches:
   actual=read(real,box)
   rendered=read(app,box)
   print(f'{title:20} '+(' / '.join(f'{x:3.0f}' for x in actual))+'    '+(' / '.join(f'{x:3.0f}' for x in rendered)))
   rows.append(dict(area=title,box=box,reference=actual,walk=rendered))
  report['comparisons'][shot]=dict(evidence=s,frameSha256=digest(filename),rows=rows)
 if args.save:
  assert all(len(v)==9 for v in report['rails'].values())
  (root/'research/photometry.json').write_text(json.dumps(report,indent=2)+'\n')
if __name__=='__main__':
 parser=argparse.ArgumentParser()
 parser.add_argument('--images',default='output/playwright/views')
 parser.add_argument('--prefix',default='')
 parser.add_argument('--ext',default='jpg')
 parser.add_argument('--save',action='store_true')
 study(parser.parse_args())
