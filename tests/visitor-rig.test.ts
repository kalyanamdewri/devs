import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, MeshStandardMaterial, SkinnedMesh, Texture, Vector3, Quaternion } from 'three'
import { createVisitor, type VisitorPose } from '../src/player/visitor'
import { channel, visitorStride } from '../src/player/visitor-motion'
import { run, walk } from '../src/player/visitor-gait'
import { initRapier } from '../src/player/physics'
import { Journey, still, type Motion } from '../src/systems/journey'
import { support } from '../scripts/visitor-contact'

const figure = createVisitor()
after(() => figure.dispose())
const { root, feet } = figure
const mesh = root.getObjectByName('VISITOR.mesh') as SkinnedMesh
const g = mesh.geometry
const skeleton = mesh.skeleton
const n = g.attributes.position.count
const vertex = new Vector3()
const idle: VisitorPose = {time:0, distance:0, speed:0, turn:0, reach:0, seated:false}
function pose(p: Partial<VisitorPose>) {
  figure.pose({...idle,...p})
  root.updateMatrixWorld(true)
}
function joint(name: string) {
  const target = skeleton.getBoneByName('VISITOR.'+name)
  assert.ok(target,name)
  return target
}
function near(a:number,b:number,tolerance=1e-6) {
  assert.ok(Math.abs(a-b)<=tolerance, `${a} vs ${b} within ${tolerance}`)
}

test('authored visitor has a current occlusion field, skin and finite attributes', () => {
  assert.ok(mesh.castShadow && mesh.receiveShadow)
  assert.ok(g.userData.occlusion,'Run node --import tsx scripts/visitor-bake.mjs after remodelling')
  const pieces:Mesh[]=[]
  root.traverse(o=>{ if (o instanceof Mesh) pieces.push(o) })
  assert.equal(pieces.length,3,'Body, spectacles and seated contact')
  const triangles=pieces.reduce((sum,p)=>sum+p.geometry.index!.count/3,0)
  assert.ok(n<65536 && triangles<100000,'Character geometry budget')
  let varied=0
  for (let i=0;i<n;i++) {
    const a = g.attributes.skinIndex, w = g.attributes.skinWeight
    const pair = g.attributes.ambientPair
    if (pair.getX(i)!==pair.getY(i)) varied++
    near(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i),1)
    assert.ok(a.getX(i)<skeleton.bones.length && a.getY(i)<skeleton.bones.length)
    const {uv,normal} = g.attributes
    assert.ok(Number.isFinite(uv.getX(i)) && uv.getY(i)>=0 && uv.getY(i)<=1)
    assert.ok(Number.isFinite(vertex.fromBufferAttribute(normal,i).lengthSq()))
  }
  assert.ok(varied>1000)
  for (const index of g.index!.array) assert.ok(index<n)
  for (const name of ['eyelids','gaze','knot','hood','toe.l','toe.r','tip.index.r','knuckle.thumb.l'])
    joint(name)
})

test('reduced walking and running cycles wrap at either end and pace lengthens continuously', () => {
  for (const key of Object.keys(walk) as (keyof typeof walk)[]) {
    if (key==='duration'||key==='stride'||key==='contact') continue
    for (const [brisk,tracks] of [[0,walk],[1,run]] as const) {
      assert.equal(tracks[key].length,32)
      assert.ok(tracks[key].every(Number.isFinite))
      for (let i=0;i<32;i++) near(channel(key,i/32,brisk),tracks[key][i])
      near(channel(key,-.001,brisk),channel(key,.999,brisk))
      near(channel(key,-1e-8,brisk),channel(key,1e-8,brisk))
    }
  }
  assert.ok(walk.contact>.5 && run.contact<.5)
  assert.ok(visitorStride(2.22)>1.5 && visitorStride(4.05)>2.2)
  for (let i=1; i<420; i++) {
    const delta=visitorStride(i*.01)-visitorStride((i-1)*.01)
    assert.ok(delta>=0 && delta<.012)
  }
})

test('stance locks world-space ankles during level travel, strafing, reversing and turns', () => {
  const axis = new Vector3(0,1,0)
  const outsole = Array.from({length:n},(_,i)=>i).filter(i=>g.attributes.position.getY(i)<.012)
  const conditions = [
    [2.22,0,0],[-2.22,0,0],[0,2.22,0],[2.22,0,1.85],[-2.22,0,1.85],
    [0,-2.22,-1.85],[1.57,1.57,-1.85],[0,0,1.85],[0,0,-1.85],[4.05,0,0],[4.05,0,1.85],
  ]
  const anchors: (Vector3 | undefined)[] = []
  for (const [speed,strafe,turn] of conditions) {
    const velocity = Math.hypot(speed,strafe)
    const period = velocity ? visitorStride(velocity)/velocity : 1/1.24
    let airborne=0, flat=0
    anchors.length=0
    for (let step=0;step<=128;step++) {
      const phase=step/128, time=period*phase, yaw=turn*time
      pose({time,phase,distance:velocity*time,speed,strafe,turn})
      const floor=[Infinity,Infinity]
      for (const index of outsole) {
        mesh.getVertexPosition(index,vertex)
        const i=g.attributes.position.getX(index)>0 ? 1 : 0
        floor[i]=Math.min(floor[i],vertex.y)
      }
      near(floor[0],feet.left.y)
      near(floor[1],feet.right.y)
      if (Math.min(...floor)>.00001) airborne++
      for (const [i,side] of ['l','r'].entries()) {
        const p=joint('ankle.'+side).getWorldPosition(new Vector3())
        if (Math.abs(p.y-.085)>.000001) {
          anchors[i]=undefined
          continue
        }
        // Analytically advance the root on a constant-speed turn. The rig's
        // root remains at identity for the skinned sole checks above.
        p.applyAxisAngle(axis,yaw)
        if (turn) {
          p.x+=(strafe*Math.sin(yaw)+speed*(Math.cos(yaw)-1))/turn
          p.z+=(strafe*(Math.cos(yaw)-1)-speed*Math.sin(yaw))/turn
        } else {
          p.x+=strafe*time
          p.z-=speed*time
        }
        if (!anchors[i]) anchors[i]=p
        else {
          assert.ok(p.distanceTo(anchors[i])<.0001,`Foot slip in ${speed} / ${strafe} / ${turn}`)
          flat++
        }
      }
    }
    assert.ok(flat>=4)
    if (velocity>3) assert.ok(airborne>15 && airborne<64)
    else assert.equal(airborne,0)
  }
})

test('a turning shuffle keeps a supporting foot when the independent clocks disagree', () => {
  for (const speed of [.01, .05, .1, .11, .27, .38, .62, .91, 1.1, 2.22]) {
    for (let i=0;i<=96;i++) {
      const phase=i/96, time=.33+phase*1.79
      pose({time,phase,speed,turn:1.85})
      near(Math.min(feet.left.y,feet.right.y),0)
    }
  }
})

test('idle weight transfer, breathing, blink and pointing preserve repeatable poses', () => {
  const hips:number[]=[], gaze:number[]=[]
  const before=new Vector3(), max=new Vector3()
  pose({})
  before.copy(feet.left)
  max.copy(feet.right)
  for (let i=0;i<=150;i++) {
    pose({time:i/8})
    const hip=joint('pelvis')
    hips.push(hip.position.x)
    gaze.push(joint('neck').rotation.y)
    near(feet.left.distanceTo(before),0)
    near(feet.right.distanceTo(max),0)
  }
  assert.ok(Math.max(...hips)-Math.min(...hips)>.026)
  assert.ok(Math.max(...gaze)-Math.min(...gaze)>.09)
  pose({time:2.7})
  assert.ok(joint('eyelids').scale.y<.08)
  pose({time:3.1,reach:1})
  assert.ok(joint('eyelids').scale.y>.99)
  const index=joint('tip.index.r').getWorldPosition(new Vector3())
  const middle=joint('tip.middle.r').getWorldPosition(new Vector3())
  assert.ok(index.z<middle.z-.025 && index.z<-.6)
  const frame={time:.22,phase:.341,distance:.81,speed:4.05,turn:.81,reach:.21}
  pose(frame)
  assert.ok(Math.abs(joint('knot').rotation.x)>.008)
  assert.ok(Math.abs(joint('drawstring.l').rotation.x)>.02)
  const matrices=skeleton.bones.map(b=>b.matrixWorld.toArray())
  pose({seated:true,seatKind:'projection',time:5.1})
  pose({speed:-2.22,turn:-1.8,time:9.1})
  pose(frame)
  assert.deepEqual(skeleton.bones.map(b=>b.matrixWorld.toArray()),matrices)
})

test('gaze leads each head turn, holds on pause and sweeps the upper lid over the pupil', () => {
  const gaze=joint('gaze'), lids=joint('eyelids'), neck=joint('neck')
  const sample=(time:number, seated=false)=>{
    pose({time,seated,seatKind:'projection'})
    return {x:gaze.position.x, y:gaze.position.y, yaw:neck.rotation.y,
      aperture:lids.scale.y, height:lids.position.y}
  }
  for (const [lead,settled] of [[3.37,4.35],[11.20,12.10]]) {
    const first=sample(lead), held=sample(settled)
    assert.ok(Math.abs(first.x)>Math.abs(held.x)+.0004)
    assert.ok(Math.abs(first.yaw)<Math.abs(held.yaw))
    assert.ok(Math.abs(sample(lead,true).x)<.00053)
    assert.deepEqual(first,sample(lead))
  }
  for(const at of [2.7,6.82,9.53]){
    const open=sample(at-.09), half=sample(at-.04), shut=sample(at)
    assert.equal(open.aperture,1)
    assert.ok(half.aperture>.42&&half.aperture<.63)
    assert.ok(shut.aperture>0&&shut.aperture<.045)
    const drop=open.height-shut.height
    assert.ok(drop>.002&&drop<.0026)
    assert.ok(sample(at+.06).aperture<half.aperture)
    assert.equal(sample(at+.18).aperture,1)
    assert.deepEqual(shut,sample(at),'seek back into the blink')
    assert.deepEqual(shut,sample(at),'hold the same time while paused')
  }
})

test('live strafe and reverse changes redirect the body over several ticks', async () => {
  await initRapier()
  const j = new Journey()
  const left = joint('ankle.l'), right = joint('ankle.r'), hip = joint('pelvis')
  const snapshot = () => ({
    left:left.getWorldPosition(new Vector3()), right:right.getWorldPosition(new Vector3()),
    hip:hip.getWorldQuaternion(new Quaternion()),
  })
  const states: [Partial<Motion>,number][] = [
    [{},3], [{forward:1},29], [{right:1},17], [{right:1,forward:-1},19],
    [{forward:-1},18], [{right:-1},23], [{forward:1},31], [{forward:1,brisk:true},52],
    [{},8], [{right:-1,brisk:true},21], [{},9], [{turn:1},19], [{},6],
  ]
  let maxAngle=0,maxStep=0,prev:ReturnType<typeof snapshot>|undefined
  try {
    for (const [input,ticks] of states) for (let i=0;i<ticks;i++) {
      j.step({...still,...input})
      root.position.copy(j.pos)
      root.rotation.y=j.yaw
      pose({live:true, time:j.time, distance:j.distance, phase:j.gaitPhase, speed:j.speed,
        strafe:j.strafe, turn:j.turn})
      const current = snapshot()
      if (prev) {
        maxAngle = Math.max(maxAngle,prev.hip.angleTo(current.hip))
        maxStep = Math.max(maxStep,prev.left.distanceTo(current.left),prev.right.distanceTo(current.right))
      }
      prev = current
    }
    assert.ok(maxAngle<.26, 'Single-tick pelvis rotation was '+maxAngle+' radians')
    assert.ok(maxStep<.27, 'Single-tick ankle displacement was '+maxStep+' m')
  } finally {
    root.position.set(0,0,0)
    root.rotation.set(0,0,0)
    pose({})
    j.dispose()
  }
})

test('live redirection clears on rewind, direct poses, seating and replay seeks', () => {
  const matrices = () => skeleton.bones.map(b=>b.matrixWorld.toArray())
  const sample={time:1.1,phase:.341,distance:.81,speed:2.22,turn:.81,reach:.21}
  const next={time:1.11,phase:.354,distance:.832,strafe:-2.22,turn:.81}
  pose(sample)
  const expected=matrices()
  pose(next)
  const expectedNext=matrices()
  pose({...sample,live:true})
  pose({...next,live:true})
  const transition=matrices()
  assert.notDeepEqual(transition,expectedNext)
  pose({...next,live:true})
  assert.deepEqual(matrices(),transition)
  pose({...sample,live:true})
  assert.deepEqual(matrices(),expected)
  pose(next)
  assert.deepEqual(matrices(),expectedNext)
  pose({...sample,live:true})
  pose({time:1.105,seated:true,live:true,seatKind:'office'})
  pose({...next,live:true})
  assert.deepEqual(matrices(),expectedNext)
  pose({...sample,live:true})
  pose({...next,live:true,time:3.11})
  const seek=matrices()
  pose({...next,time:3.11})
  assert.deepEqual(matrices(),seek)
})

test('seated body clears the sampled upholstery, armrests, caster sweep and worktop', () => {
  for (const kind of ['bench','office','projection'] as const) {
    for (const time of [0,.714,2.142]) {
      const {cushion,close,lap,back,arm,wheel,desk,floor}=support(figure,kind,time)
      assert.ok(cushion>=-1e-5 && cushion<.001 && close>8,`${kind} pad clearance ${cushion}`)
      assert.ok(lap>=0 && lap<.004,`${kind} hand clearance ${lap}`)
      assert.ok(back>.008 && arm>.003 && wheel>.003 && desk>.020)
      near(floor,kind==='projection' ? .0115 : 0)
    }
  }
})

test('visitor geometry, materials and textures are released on disposal', () => {
  const v=createVisitor()
  const disposables=new Set<Mesh['geometry'] | MeshStandardMaterial | Texture>()
  const scene=v.root
  scene.traverse(o=>{
    if (!(o instanceof Mesh)) return
    disposables.add(o.geometry)
    disposables.add(o.material)
    for (const value of Object.values(o.material)) if (value instanceof Texture) disposables.add(value)
  })
  assert.equal(disposables.size,8)
  let released=0
  for (const resource of disposables) resource.addEventListener('dispose',()=>released++)
  v.dispose()
  assert.equal(released,disposables.size)
})
