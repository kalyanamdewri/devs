import {MathUtils, type PerspectiveCamera} from 'three'
import type {Capsule} from '../systems/capsule'
import {berth,innerDock,outerDock,plan} from '../world/plan'

/** An optional exterior view while riding. Every point of the camera track
 * lies in the empty strip between the glass decks. It cannot leave this
 * rail, move the visitor, attach to an empty transit or change a save. */
export function sideAvailable(pod:Capsule){
 return pod.riding&&!pod.idle&&pod.phase!=='recovery'&&pod.phase!=='opening'
}

export function crossingCamera(cam:PerspectiveCamera,pod:Capsule,reduced:boolean){
 // Reverse sides on the way back so an uninterrupted trip reads left to
 // right. Derive everything from the same smoothed displacement as the deck.
 const sign=pod.from===0?1:-1
 const u=reduced?.5:pod.progress
 const mid=(berth[0]+berth[1])*.5
 const x=14.16-3.44*u
 cam.position.set(sign*x,2.14-1.18*u,mid+sign*(.83-u*1.41))
 const aim=mid+(pod.z-mid)*(reduced?0:.32)
 cam.lookAt(0,plan.pod.head*.5-.136,aim)
 const reach=(outerDock-innerDock)*.5+1.39
 const span=Math.max(.396,reach/((x-1.3)*cam.aspect))
 const fov=MathUtils.clamp(2*Math.atan(span)*180/Math.PI,40,116)
 if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
}
