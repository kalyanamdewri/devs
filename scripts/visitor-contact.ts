/** Offline geometry checks in the seated character's local frame. No renderer. */
import { BufferGeometry, SkinnedMesh, Vector3 } from 'three'
import { pathToFileURL } from 'node:url'
import { taskBack, upholstery } from '../src/world/furniture-forms'
import { benchDatum, projector, seats, type Seat } from '../src/world/layout'
import { plan } from '../src/world/plan'
import { createVisitor } from '../src/player/visitor'

const { abs, min, max, floor, hypot } = Math
type Face = [Vector3,Vector3,Vector3]
const hash = (x:number,z:number) => x*4096+z

/** Topmost ray hit on an indexed triangle field. Inputs in metres. */
class Envelope {
  private cells = new Map<number, Face[]>()
  add(a:Vector3,b:Vector3,c:Vector3) {
    const f:Face = [a,b,c]
    const lx=floor(min(a.x,b.x,c.x)*40), hx=floor(max(a.x,b.x,c.x)*40)
    const lz=floor(min(a.z,b.z,c.z)*40), hz=floor(max(a.z,b.z,c.z)*40)
    for (let x=lx; x<=hx; x++) for (let z=lz; z<=hz; z++) {
      const key=hash(x,z)
      const cell=this.cells.get(key)
      if (cell) cell.push(f)
      else this.cells.set(key,[f])
    }
  }
  top(x:number,z:number) {
    let y=-Infinity
    const cell=this.cells.get(hash(floor(x*40),floor(z*40)))
    if (!cell) return y
    for (const [a,b,c] of cell) {
      const ux=b.x-a.x, uz=b.z-a.z, vx=c.x-a.x, vz=c.z-a.z
      const det=ux*vz-uz*vx
      if (abs(det)<1e-13) continue
      const s=((x-a.x)*vz-(z-a.z)*vx)/det
      const t=((z-a.z)*ux-(x-a.x)*uz)/det
      if (min(s,t,1-s-t) >= -1e-7) y=max(y,a.y+s*(b.y-a.y)+t*(c.y-a.y))
    }
    return y
  }
}

function envelope(g:BufferGeometry, back=false) {
  const surface=new Envelope()
  const pos=g.getAttribute('position'), ix=g.index!.array
  const points=Array.from({length:pos.count},(_,i)=>{
    const p=new Vector3().fromBufferAttribute(pos,i)
    return back ? p.set(p.x,-p.z,p.y) : p
  })
  for (let i=0; i<ix.length; i+=3) surface.add(points[ix[i]],points[ix[i+1]],points[ix[i+2]])
  g.dispose()
  return surface
}

/** Local top silhouette of the upholstered panel and the return over its lip. */
export const chairTop=envelope(taskBack(true))
const screening = seats.find(s=>s.kind==='projection')!
const bench = seats.find(s=>s.kind==='bench')!
const pads = {
  projection: envelope(upholstery('seat').translate(0,.370,projector.seatZ-.100-screening.z)),
  office: envelope(upholstery('task').translate(0,.4095,0)),
  bench: envelope(upholstery('bench').rotateY(Math.PI/2).translate(benchDatum.x-bench.x,plan.lab.bench.top-plan.lab.bench.cushion/2,benchDatum.z-.008-bench.z)),
}
const backs = {
  office: envelope(taskBack(false),true),
  projection: envelope(upholstery('back').rotateX(-Math.PI/2+.136)
    .translate(0,.634,projector.seatZ+.328-screening.z),true),
}

function clearance(x:number,y:number,z:number,cx:number,cy:number,cz:number,dx:number,dy:number,dz:number) {
  return max(abs(abs(x)-cx)-dx/2,abs(y-cy)-dy/2,abs(z-cz)-dz/2)
}

export function support(figure: ReturnType<typeof createVisitor>, seatKind: Seat['kind'], time: number, pad=0, tap=0) {
  const {root, pose} = figure
  pose({time,distance:0,speed:0,turn:0,reach:0,seated:true,seatKind,pad,tap})
  root.updateMatrixWorld(true)
  const m=root.children[0] as SkinnedMesh
  const g=m.geometry, ix=g.index!.array
  const tags=m.skeleton.bones.map(b=>b.name.split('.')[1])
  const points = Array.from({length:g.attributes.position.count},(_,i)=>m.getVertexPosition(i,new Vector3()))
  const legs=new Envelope()
  const tag=(i:number)=>tags[g.attributes.skinIndex.getX(i)]
  for (let i=0; i<ix.length; i+=3) {
    const a=points[ix[i]]
    if (a.y>.45 && a.z<-.08 && ['knee','seat','hip'].includes(tag(ix[i])))
      legs.add(a,points[ix[i+1]],points[ix[i+2]])
  }
  let cushion=Infinity, back=Infinity, arm=Infinity, desk=Infinity, wheel=Infinity
  let lap=Infinity, floor=Infinity, close=0, depth=0
  const touches: Record<string, number>={}
  for (let i=0;i<points.length;i++) {
    const {x,y,z}=points[i]
    floor=min(floor,y)
    depth=max(depth,z)
    if (y>.27 && y<.55) {
      const d=y-pads[seatKind].top(x,z)
      cushion=min(cushion,d)
      if (abs(d)<.003) close++
      if (d<-.0001) touches[tag(i)] = (touches[tag(i)]??0)+1
    }
    if (seatKind!=='bench' && y>.33 && z>.04)
      back=min(back,-z-backs[seatKind].top(x,y))
    if (seatKind==='office') {
      arm=min(arm,clearance(x,y,z,.247,.657,-.027,.051,.035,.231),
        clearance(x,y,z,.236,.542,.036,.025,.217,.034))
      const offset=plan.lab.seatOffset
      desk=min(desk,clearance(x,y,z,0,.744,-offset,plan.lab.desks.pitch-.005,.059,.944),
        clearance(x,y,z,0,.738,.467-offset,plan.lab.desks.pitch-.008,.067,.035),
        clearance(x,y,z,0,.638,-offset-.31,plan.lab.desks.pitch-.08,.149,.23))
      // Maximum radial envelope of the wheel at any swivel or spoke angle.
      if (y<.14) {
        const r=abs(hypot(x,z)-.295)
        wheel=min(wheel,hypot(r,y-.0323)-.0395,max(r-.014,abs(y-.066)-.0245))
      }
    }
    if (y<.73 && ['knuckle','middle','tip','base','wrist'].includes(tag(i)))
      lap=min(lap,y-legs.top(x,z))
  }
  return {seatKind,time,cushion,close,back,arm,desk,wheel,lap,floor,depth,touches}
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const v=createVisitor()
  try {
    for (const kind of ['office','projection','bench'] as const) {
      for (const time of [0,.714,2.142]) {
        const data=support(v,kind,time)
        console.log(JSON.stringify(data,(_,n)=>typeof n==='number'?+n.toFixed(6):n))
      }
    }
  } finally { v.dispose() }
}
