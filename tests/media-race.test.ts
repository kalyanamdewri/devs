import {test} from 'node:test'
import assert from 'node:assert/strict'
import {LocalMedia} from '../src/systems/media'
import {Timeline} from '../src/systems/timeline'

const settled=()=>new Promise(resolve=>setImmediate(resolve))
function setup(){
 const media=new LocalMedia(),clock=new Timeline()
 const attempts:Array<(reason:Error)=>void>=[]
 const video={
  currentTime:1,duration:5,readyState:4,paused:true,
  play(){this.paused=false;return new Promise<void>((_,reject)=>attempts.push(reject))},
  pause(){this.paused=true},load(){},removeAttribute(){}
 }
 media.active={url:'blob:local-test',label:'test',video:video as unknown as HTMLVideoElement,duration:5,ratio:1}
 clock.select('local',5)
 const tick=(visible=true)=>media.update(clock,visible,.4)
 tick()
 return {media,clock,attempts,tick,video}
}
test('a cancelled play request cannot pause a new film or a newer attempt on the same video',async()=>{
 for(const action of ['blur','leave','change','replace','dispose','resume']){
  const {media,clock,attempts,tick,video}=setup()
  if(action==='leave')tick(false)
  else if(action==='dispose')media.dispose()
  else if(action==='change')clock.select('future')
  else if(action==='replace')media.active=undefined
  else media.pause()
  if(action==='resume')tick()
  attempts[0](new DOMException('interrupted',action==='leave'?'AbortError':'NotAllowedError'))
  await settled()
  assert.equal(media.error,'',action)
  assert.equal(clock.playing,true,action)
  if(action==='resume'){
   // A stale finally() must not open a second concurrent play slot.
   video.paused=true
   tick()
   assert.equal(attempts.length,2)
   attempts[1](new DOMException('denied','NotAllowedError'))
   await settled()
   assert.match(media.error,/blocked/)
  }
 }
})
test('genuine autoplay denial remains visible until an explicit retry',async()=>{
 const {media,clock,attempts,tick,video}=setup()
 video.paused=true
 attempts[0](new DOMException('not permitted','NotAllowedError'))
 await settled()
 assert.equal(clock.playing,false)
 assert.match(media.error,/blocked/)
 tick()
 assert.equal(attempts.length,1)
 media.permit();clock.playing=true;tick()
 assert.equal(attempts.length,2)
 assert.equal(media.error,'')
 attempts[1](new DOMException('pause','AbortError'))
 await settled()
 assert.equal(clock.playing,true)
 assert.equal(media.error,'')
})
test('a damaged stream after the first frame stops once and gives a decode-specific explanation',async()=>{
 const {media,clock,tick,video,attempts}=setup()
 Object.assign(video,{error:{code:3}})
 tick()
 assert.equal(video.paused,true)
 assert.equal(clock.playing,false)
 assert.match(media.error,/decoding/)
 media.error=''
 tick()
 assert.equal(media.error,'')
 assert.equal(attempts.length,1)
 const codec=setup()
 codec.attempts[0](new DOMException('decoder failed','NotSupportedError'))
 await settled()
 assert.equal(codec.clock.playing,false)
 assert.match(codec.media.error,/codec/)
 assert.doesNotMatch(codec.media.error,/blocked/i)
})
