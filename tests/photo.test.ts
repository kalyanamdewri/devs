import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lensRadius,metres,sliderAt} from '../src/visual/photograph'
test('the focus scale round trips from 200 mm to the far stop',()=>{
 for(let i=0;i<=1000;i++){
  const d=metres(i)
  assert.ok(Math.abs(i-sliderAt(d))<1e-9)
  if(i)assert.ok(d>metres(i-1))
 }
 assert.equal(metres(-1),.20);assert.equal(metres(1100),160)
})
test('thin-lens radius retains a sharp focal plane and scales with format and stop',()=>{
 const disc=(z:number,s=4,n=2)=>lensRadius(1080,32,n,s)*(1-s/z)
 assert.equal(disc(4),0)
 assert.ok(disc(2)<0)
 assert.ok(disc(50)>0)
 assert.ok(Math.abs(disc(1,4,4)*2-disc(1))<1e-6)
 assert.ok(lensRadius(1080,47,1.8,2)<lensRadius(1080,36,1.8,2))
 assert.equal(lensRadius(1080,34,0,3),0)
})
