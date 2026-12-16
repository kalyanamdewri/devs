import assert from 'node:assert/strict'
import test from 'node:test'
import {dt, initRapier, inset, radius, type Obstacle} from '../src/player/physics'
import {Journey, still} from '../src/systems/journey'
import {blocks} from '../src/world/layout'
import {plan} from '../src/world/plan'

await initRapier()

// TRAIL_DENSE=1 node --import tsx --test tests/trail-support.test.ts
const dense = process.env.TRAIL_DENSE === '1'
const face = plan.bunker.face
const ground = blocks.find(b => b.id === 'GROVE-GROUND')!
const y = ground.y + ground.h / 2
const near = face + 1, far = face + plan.path.end - 3

// Frozen colliders from the two sides of the halo stand. The fast tests
// avoid constructing meshes. The dense run checks these against the
// generated planting and installs every marker and trunk on both walks.
const samples: Obstacle[] = [
  {id:'GROVE/TRUNK/007', x:-1.93, z:plan.path.spawn - 12.75, r:.363 * 1.17},
  {id:'GROVE/TRUNK/015', x:2.65, z:plan.path.spawn + 4.1, r:.61 * 1.17},
]

async function grove() {
  const {buildGrove} = await import('../src/world/grove')
  const site = buildGrove({start:plan.path.spawn, halfWidth:plan.bunker.width / 2,
    depth:plan.bunker.depth, low:true})
  try {
    for (const sample of samples) {
      assert.deepEqual(site.obstacles.find(item => item.id === sample.id), sample)
    }
    return site.obstacles
  } finally {
    site.dispose()
  }
}

const generated = dense ? await grove() : undefined

function start(j:Journey, x:number, z:number) {
  // Restore only the starting pose. Every subsequent tick takes ordinary
  // movement input with the character controller and collisions enabled.
  assert.ok(j.restore({...j.save(), pos:{x,y,z}}))
}

test('offset trail walks keep support and signed stride in both directions', t => {
  const j = new Journey()
  t.after(() => j.dispose())
  if (generated) j.walker.trees(generated)
  // At 60 Hz these lanes encountered a bad group of slab normals near
  // Z 81.54, a missed stride near 60.34 and a false sweep hit near 81.46.
  // Both default directions run past the last failure at ~51 m.
  const distance = dense ? far-near : 55
  const routes: [number, number, boolean][] = dense ? [] : [
    [1.05, 1, false], [1.05, -1, false], [.075, -1, false], [-.375, -1, true],
  ]
  if (dense) {
    for (let i=-16; i<=16; i++) for (const d of [1,-1]) for (const brisk of [false,true]) {
      routes.push([i*75/1000,d,brisk])
    }
  }
  for (const [x, d, brisk] of routes) {
    const origin = d > 0 ? far : near
    start(j, x, origin)
    const input = {...still, forward:d, brisk}
    const stride = (brisk ? 4.05 : 2.22) * dt
    const limit = Math.ceil(distance/stride) + 10
    for (let i=0; i<limit && (origin-j.pos.z)*d < distance; i++) {
      const z = j.pos.z
      j.step(input)
      const advance = (z-j.pos.z)*d
      if (!j.walker.grounded || Math.abs(j.pos.y-y) > .0002 ||
          Math.abs(j.pos.x-x) > .005 || (i >= 10 && Math.abs(advance-stride) > .00065)) {
        assert.fail(`Lane ${x}, direction ${d}, tick ${i+1}, Z ${z}, grounded ${j.walker.grounded}, ` +
          `height error ${j.pos.y-y}, drift ${j.pos.x-x}, advance ${advance} expected ${stride}`)
      }
    }
    assert.ok((origin-j.pos.z)*d >= distance, 'Stopped short of the requested distance')
    assert.equal(j.rescues, 0)
  }
})

test('a glancing trunk contact deflects the walk and a clear tangent holds its line', t => {
  const j = new Journey()
  t.after(() => j.dispose())
  j.walker.trees(generated ?? samples)
  const gaps = dense ? [-.35,-.2,-.075,-.035,-.01,-.005,-.002,0,.002,.005,.01,.02] : [-.075,.005]
  for (const tree of samples) for (const gap of gaps) for (const brisk of [true,false]) {
    for (const offset of dense ? [-.1,0,.05,.15] : [0]) {
      const d = -Math.sign(tree.x)
      const z = face + tree.z
      const x = tree.x + d*(tree.r + radius + inset + gap)
      start(j, x, z + d*(2.5 + offset))
      const stride = (brisk ? 4.05 : 2.22) * dt
      const input = {...still, forward:d, brisk}
      let closest = Infinity
      for (let i=0; i<Math.ceil(6/stride)+10; i++) {
        const a = j.pos.x - tree.x, b = j.pos.z - z
        j.step(input)
        const u = j.pos.x - tree.x - a, v = j.pos.z - z - b
        // Test the entire swept centre segment against the upright cylinder.
        const h = Math.max(0, Math.min(1, -(a*u+b*v)/(u*u+v*v || 1)))
        closest = Math.min(closest, Math.hypot(a+h*u,b+h*v) - radius - tree.r)
        assert.ok(j.walker.grounded && Math.abs(j.pos.y-y) < inset)
        assert.ok(Math.hypot(u,v) < stride + .001, 'Correction added a leap')
        if ((z-j.pos.z)*d > 1.2) assert.ok(Math.abs(-v*d-stride) < .00065)
      }
      assert.ok(closest >= 0 && closest < .04, `${tree.id} clearance ${closest}`)
      assert.ok((z-j.pos.z)*d > 3, 'Failed to clear the trunk')
      if (gap < -.03) assert.ok((j.pos.x-x)*d > -gap-.015, 'Failed to slide around the trunk')
      if (gap >= .002) assert.ok(Math.abs(j.pos.x-x) < .002, 'False obstruction')
      assert.equal(j.rescues, 0)
    }
  }
})

test('continued reverse pressure respects the backstop and walking away restores stride', t => {
  const j = new Journey()
  t.after(() => j.dispose())
  if (generated) j.walker.trees(generated)
  const end = blocks.find(b => b.id === 'TRAIL-LIMIT')!
  const bound = end.z-end.d/2-radius
  start(j, .425, far)
  const backward = {...still, forward:-1, brisk:true}
  for (let i=0; i<98; i++) {
    j.step(backward)
    assert.ok(j.pos.z <= bound)
    if (i > 50) assert.ok(bound-j.pos.z < 2*inset && j.walker.grounded)
  }
  const forward = {...still, forward:1}
  for (let i=0; i<55; i++) j.step(forward)
  assert.ok(j.pos.z < bound-1.5 && j.speed > 2.2)
  assert.equal(j.rescues, 0)
})
