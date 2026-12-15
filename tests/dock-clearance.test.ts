import assert from 'node:assert/strict'
import test from 'node:test'
import {initRapier, radius} from '../src/player/physics'
import {docking} from '../src/systems/capsule'
import {Journey, still} from '../src/systems/journey'
import {berth, plan} from '../src/world/plan'

await initRapier()

test('an older checkpoint flush with a side panel gains clearance on its own apron',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 for(const sign of [-1,1]){
  const v=j.save()
  v.pos={x:1.45*sign,y:0,z:docking[0]+.165}
  assert.ok(j.restore(v))
  assert.ok(j.walker.safe(j.pos))
  assert.equal(j.pos.x,v.pos.x)
  assert.ok(j.pos.z-v.pos.z>.25)
  assert.ok(Math.abs(j.pos.z-v.pos.z)<.3)
  assert.equal(j.prompt()?.kind,'send')
  v.pos.z=docking[1]-.165 // An impossible save within the solid laboratory wall.
  assert.equal(j.restore(v),false)
  v.pos.z=docking[0]+.165
  v.pos.y=4.23
  assert.equal(j.restore(v),false)
 }
})

function move(j:Journey, ticks:number, forward=0, right=0, brisk=false){
  for(let i=0;i<ticks;i++)j.step({...still,forward,right,brisk})
}

// Keep the spawn heading. Approach both docks through the actual entry,
// moving floor and return path, without placing the visitor at a test point.
function walk(j:Journey,axis:'x'|'z',target:number){
  for(let i=0;i<1800;i++){
    const left=target-j.pos[axis]
    if(Math.abs(left)<.03)break
    const direction=Math.sign(left)
    move(j,1,axis==='z'?-direction:0,axis==='x'?direction:0,Math.abs(left)>.6)
  }
  move(j,6)
  assert.ok(Math.abs(j.pos[axis]-target)<.06,'Blocked walking to '+axis+'='+target+' at '+JSON.stringify(j.pos))
}

function checkpoint(j:Journey){
  assert.ok(j.walker.safe(j.pos),'Gate overlaps the caller during '+j.pod.phase)
  const save=j.save()
  assert.ok(j.restore(save),'Rejected reachable checkpoint '+JSON.stringify(save))
  assert.deepEqual(j.save(),save)
}

for(const side of [0,1] as const)for(const hand of [-1,1]){
  test('dispatch and call against '+(hand<0?'left':'right')+' dock panel at '+(side?'laboratory':'entrance'),t=>{
    const j=new Journey()
    t.after(()=>j.dispose())
    const dock=docking[side],out=side===0?1:-1
    walk(j,'z',plan.entry.door+.76)
    assert.equal(j.prompt()?.kind,'unlock')
    j.interact()
    move(j,42)
    if(side===1){
      walk(j,'z',berth[0])
      assert.equal(j.prompt()?.kind,'ride')
      j.interact()
      move(j,640)
    }
    assert.equal(j.pod.dock,side)
    walk(j,'z',dock+out*.98)
    walk(j,'x',hand*1.46)
    move(j,45,out,0,true)
    move(j,8)
    assert.equal(j.prompt()?.kind,'send')
    const start={...j.pos}
    const camera=()=>j.walker.cameraTravel(j.eye,{x:0,y:0,z:-out},2)
    const limit=camera()
    j.interact()
    move(j,16)
    assert.equal(j.pod.phase,'closing')
    checkpoint(j)
    assert.ok((start.z-dock)*out>radius+.035,'Caller entered the gate plane')
    assert.ok(limit>0 && limit<.22,'Open gate lost its side panel')
    move(j,120,out,0,true)
    assert.equal(j.pod.phase,'travelling')
    assert.equal(j.pod.riding,false)
    checkpoint(j)
    move(j,504)
    assert.equal(j.prompt()?.kind,'call')
    assert.ok(Math.abs(camera()-limit)<.01,'Closing the gate changed the fixed panel')
    checkpoint(j)
    j.interact()
    move(j,640)
    assert.equal(j.pod.dock,side)
    assert.ok(Math.hypot(j.pos.x-start.x,j.pos.z-start.z)<.012,'Empty trip moved the caller')
    checkpoint(j)

    // The point nearest the opening on the same fixed pane is still
    // outside the swept path of both sliding leaves.
    walk(j,'x',hand*1.11)
    move(j,16,out)
    assert.equal(j.prompt()?.kind,'send','Lost the dispatch prompt at the inner edge of the panel')
    j.interact()
    for(let tick=0;tick<40 && j.pod.phase==='closing';tick++){
      move(j,1,out,-hand,true)
      assert.ok(j.walker.safe(j.pos),'Approaching the doorway entered a closing leaf')
    }
    assert.equal(j.pod.phase,'recovery')
    assert.equal(j.prompt()?.label,'Door obstructed · step clear')
    checkpoint(j)
    move(j,100)
    assert.ok(j.pod.idle)
    assert.equal(j.pod.dock,side)

    // Return to the opening. A body straddling the threshold still prevents
    // departure, and the entire centre strip remains open for boarding.
    walk(j,'z',dock+out*.98)
    walk(j,'x',0)
    walk(j,'z',dock-out*.21)
    assert.equal(j.prompt()?.label,'Step clear of the doorway')
    j.interact()
    assert.ok(j.pod.idle)
    walk(j,'z',berth[side])
    assert.equal(j.prompt()?.kind,'ride')
    assert.equal(j.rescues,0)
  })
}
