import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DetachedBindMode, Mesh, type MeshBasicMaterial, Quaternion, SkinnedMesh, Vector3} from 'three'
import {seats, type Seat} from '../src/world/layout'
import {plan} from '../src/world/plan'
import {createVisitor, seatedEyeHeight, seatAdvance, type VisitorPose} from '../src/player/visitor'
import {support} from '../scripts/visitor-contact'

const kinds=['office','projection','bench'] as const
const still:VisitorPose={time:0,speed:0,distance:0,reach:0,seated:true,turn:0}
const near=(x:number,y:number,eps=1e-7)=>assert.ok(Math.abs(x-y)<=eps,`${x} / ${y} within ${eps}`)
const part=(v:ReturnType<typeof createVisitor>)=>v.root.getObjectByName('VISITOR.mesh') as SkinnedMesh

test('an omitted transfer is identical to the fully seated endpoint at any breathing phase',()=>{
  const actor=createVisitor()
  const mesh=part(actor)
  const contact=actor.root.getObjectByName('VISITOR.seatedContact') as Mesh
  const material=contact.material as MeshBasicMaterial
  function sample(p:VisitorPose){
    actor.pose(p)
    actor.root.updateMatrixWorld(true)
    return [mesh.skeleton.bones.map(b=>b.matrixWorld.toArray()),contact.visible,material.opacity,contact.matrix.toArray(),
      actor.feet.left.toArray(),actor.feet.right.toArray(),actor.feet.leftLoad,actor.feet.rightLoad]
  }
  try{
    for(const seatKind of kinds)for(const time of [0,.74,2.11,5.82]){
      const p={...still,time,seatKind}
      const direct=sample(p)
      assert.ok(contact.visible && material.opacity===1)
      sample({...p,sit:.5})
      assert.equal(contact.visible,false)
      sample({...p,sit:.8})
      assert.ok(contact.visible && material.opacity>0 && material.opacity<1)
      near(contact.position.z,seatAdvance(.8,seatKind))
      assert.deepEqual(sample({...p,sit:1}),direct)
      assert.deepEqual(sample({...p,sit:1.1}),direct)
      assert.deepEqual(sample({...p,sit:-.4}),sample({...p,sit:0}))
      const walk={...p,seated:false,phase:.72,speed:2.22}
      assert.deepEqual(sample({...walk,sit:.28}),sample(walk))
      assert.equal(seatAdvance(1,seatKind),0)
      assert.equal(seatAdvance(2,seatKind),0)
      near(seatedEyeHeight(1,seatKind),1.22)
    }
  }finally{actor.dispose()}
})

test('the feet stay planted in every chair orientation, including the reverse transfer',t=>{
  const v=createVisitor()
  const mesh=part(v),skeleton=mesh.skeleton
  const joint=(name:string)=>skeleton.getBoneByName('VISITOR.'+name)!
  const pelvis=joint('pelvis'),eye=joint('gaze')
  const ankles=[joint('ankle.l'),joint('ankle.r')]
  const wrists=[joint('wrist.l'),joint('wrist.r')]
  const max={slide:0,rotate:0,camera:0,wrist:0,angle:0}
  const here=new Vector3(),rotation=new Quaternion()
  const choices=seats.filter((s,i)=>seats.findIndex(q=>q.kind===s.kind&&q.yaw===s.yaw)===i)
  try{
    for(const {kind,x,z,yaw} of choices){
      const start=[new Vector3(),new Vector3()],facing=[new Quaternion(),new Quaternion()]
      const hands=[new Vector3(),new Vector3()]
      const shoulders=[joint('shoulder.l'),joint('shoulder.r')]
      const previous=shoulders.map(()=>new Quaternion())
      const rug=kind==='projection' ? .0115 : 0
      let old=Infinity,low=Infinity
      for(let i=0;i<=240;i++){
        const progress=1-Math.abs(i-120)/120
        const distance=seatAdvance(progress,kind)
        v.root.position.set(x-Math.sin(yaw)*distance,0,z-Math.cos(yaw)*distance)
        v.root.rotation.y=yaw
        v.pose({...still,sit:progress,seatKind:kind,time:.68+i/120})
        v.root.updateMatrixWorld(true)
        const y=pelvis.position.y
        if(i===0||i===240)near(y,.919+rug)
        if(i===120)assert.ok(y>.56&&y<.58)
        assert.ok(i<=120?y<=old+1e-8:y>=old-1e-8)
        old=y
        const height=eye.getWorldPosition(here).y
        low=Math.min(low,height)
        max.camera=Math.max(max.camera,Math.abs(height-seatedEyeHeight(progress,kind)))
        for(const side of [0,1]){
          const foot=side===0?v.feet.left:v.feet.right
          near(foot.y,rug)
          near(foot.z-distance,-.48+(side===0 ? -.035 : .035)-(side===1&&kind==='office' ? .006 : 0))
          const ankle=ankles[side]
          ankle.getWorldPosition(here)
          ankle.getWorldQuaternion(rotation)
          if(i===0){start[side].copy(here);facing[side].copy(rotation)}
          max.slide=Math.max(max.slide,here.distanceTo(start[side]))
          max.rotate=Math.max(max.rotate,rotation.angleTo(facing[side]))
          wrists[side].getWorldPosition(here)
          shoulders[side].getWorldQuaternion(rotation)
          if(i>0){
            max.wrist=Math.max(max.wrist,hands[side].distanceTo(here))
            max.angle=Math.max(max.angle,rotation.angleTo(previous[side]))
          }
          hands[side].copy(here)
          previous[side].copy(rotation)
        }
      }
      assert.ok(low<1.226+rug,'head should come down toward the final pose')
    }
    t.diagnostic('largest changes, metres and radians '+JSON.stringify(max))
    assert.ok(max.slide<1e-6&&max.rotate<1e-6)
    assert.ok(max.camera<.016&&max.wrist<.019&&max.angle<.052)
  }finally{v.dispose()}
})

test('a mesh sweep bounds upholstery compression and clears the lap, armrests, desk and swivel base',t=>{
  const v=createVisitor()
  const mesh=part(v)
  // Use the seat as the reference frame for the existing triangle sampler.
  // Detached binding returns vertex positions after the moving root offset.
  mesh.bindMode=DetachedBindMode
  const prep=process.env.VISITOR_DENSE==='1'
  const steps=prep?120:16
  const starts=prep?[.183,1.618,3.053,4.488]:[.45]
  const position=mesh.geometry.getAttribute('position')
  const torso:number[]=[],shoes:number[]=[]
  for(let i=0;i<position.count;i++){
    const h=position.getY(i)
    if(h>.62&&h<1.342)torso.push(i)
    if(h<.21)shoes.push(i)
  }
  const p=new Vector3()
  function sweep(kind:Seat['kind'],offset=0){
    let sit=0
    // The bench has a single mesh and two sitting positions. The elevation
    // varies with the soft folds, including along its long axis.
    v.root.position.x=offset
    const framed={...v,pose:(q:VisitorPose)=>{
      v.root.position.z=-seatAdvance(sit,kind)
      v.pose({...q,sit})
    }}
    const lowest={cushion:Infinity,lap:Infinity,back:Infinity,arm:Infinity,wheel:Infinity,
      desk:Infinity,upper:Infinity,console:Infinity,spoke:Infinity,rail:Infinity,turn:Infinity}
    for(const start of starts)for(let i=0;i<=steps;i++){
      sit=i/steps
      const q=support(framed,kind,start+sit)
      for(const key of ['arm','wheel','desk','back','cushion','lap'] as const)
        lowest[key]=Math.min(lowest[key],q[key])
      near(q.floor,kind==='projection' ? .0115 : 0)
      if(offset===0)assert.deepEqual(q.touches,{})
      else if(Object.keys(q.touches).length)assert.deepEqual(q.touches,{trouserSeat:1})
      if(kind==='bench')continue
      if(kind==='office')for(const index of shoes){
        // The seat can rotate above the stationary hub. Radius bounds every
        // swivel angle, including between the two extreme poses. Spoke and
        // ankle rail dimensions follow the base in src/world/furniture.ts.
        mesh.getVertexPosition(index,p)
        const radius=Math.hypot(p.x,p.z)
        if(p.y<=.16)lowest.spoke=Math.min(lowest.spoke,radius-.307)
        const edge=plan.lab.seatOffset-.442-.024/2
        lowest.rail=Math.min(lowest.rail,edge+p.z)
        lowest.turn=Math.min(lowest.turn,edge-radius)
      }
      for(const index of torso){
        mesh.getVertexPosition(index,p)
        if(kind==='projection'){
          // Inner face of either padded theatre arm.
          lowest.upper=Math.min(lowest.upper,.508-.066-Math.abs(p.x))
        }else{
          // Additional clearance above the desktop for the keyboard, upper
          // trim, tilted supports and monitor. Local forward is negative Z.
          const dz=plan.lab.seatOffset-Math.hypot(p.x,p.z)
          if(p.y>=.704 && p.y<=.789)lowest.upper=Math.min(lowest.upper,dz-.485)
          if(p.y>.789 && p.y<=.83)lowest.console=Math.min(lowest.console,dz-.451)
          if(p.y>.83)lowest.console=Math.min(lowest.console,dz-.074)
        }
      }
    }
    t.diagnostic(kind+(offset===0?'':' right')+' minimum clearances in mm '+JSON.stringify(lowest,(_,x)=>
      typeof x==='number'?+(1000*x).toFixed(4):x))
    const softLimit=offset===0 ? 0 : -.0002
    assert.ok(lowest.cushion>=softLimit&&lowest.cushion<.001)
    assert.ok(lowest.lap>=0&&lowest.back>.009)
    assert.ok(lowest.arm>.002&&lowest.wheel>.003&&lowest.desk>.024)
    assert.ok(lowest.upper>.02&&lowest.console>.03)
    assert.ok(lowest.spoke>.03&&lowest.rail>.009&&lowest.turn>.001)
  }
  try{
    for(const kind of kinds)sweep(kind)
    const benches=seats.filter(q=>q.kind==='bench')
    for(const seat of benches.slice(1))sweep('bench',seat.x-benches[0].x)
  }finally{v.dispose()}
})
