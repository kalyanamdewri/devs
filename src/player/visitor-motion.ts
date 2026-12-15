import { walk, run } from './visitor-gait'

const { min, max, floor } = Math

function smooth(start: number, end: number, value: number) {
  const t = min(1, max(0, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}
export const runWeight = (speed: number) => smooth(2.22, 3.66, Math.abs(speed))

/** Distance per complete left-right cycle. The controller integrates this at
 * each physics step, so changing pace never reinterprets the travelled path. */
export function visitorStride(speed: number) {
  const v = Math.abs(speed)
  const normal = walk.stride * (.53 + .47 * smooth(0, 1.94, v))
  const brisk = run.stride * (1 + .202 * smooth(2.46, 4.05, v))
  return normal + runWeight(v) * (brisk - normal)
}

type Channel = Exclude<keyof typeof walk, 'duration' | 'stride' | 'contact'>

/** Periodic Catmull-Rom interpolation in time. Knots are in strike-to-strike
 * phase, including the wrap from the final sample to the next contact. */
function curve(values: readonly number[], phase: number) {
  const u = phase * 32
  const i = floor(u), t = u - i
  const a = values[(i - 1) & 31], b = values[i & 31]
  const c = values[(i + 1) & 31], d = values[(i + 2) & 31]
  return b + .5 * t * ((c - a) + t * (2*a - 5*b + 4*c - d + t * (3*(b - c) + d - a)))
}

export function channel(name: Channel, phase: number, brisk: number) {
  if (brisk === 0) return curve(walk[name], phase)
  if (brisk === 1) return curve(run[name], phase)
  return (1 - brisk) * curve(walk[name], phase) + brisk * curve(run[name], phase)
}
export const walkStride = walk.stride
export const referenceStride = (brisk: number) => walk.stride + brisk*(run.stride-walk.stride)
export const stance = (brisk: number) => walk.contact + brisk * (run.contact - walk.contact)

const approach = (from:number,to:number,step:number) => from+min(step,max(-step,to-from))

/** Per-actor continuity for adjacent frames of live input only. The equivalent
 * forward and reversed walking bases differ by half a revolution at pure
 * sidestep. Do not switch the whole skeleton to the new basis in one tick.
 * Ease into the new bearing and shorten the stride while crossing over.
 * Changes here do not modify the controller, collision or camera position. */
export class LiveStride {
  private time = -Infinity
  private phase = 0
  private distance = 0
  velocity = 0
  heading = 0
  cycle = 0
  direction = 1
  sample(live:boolean, time:number, distance:number, phase:number,
    velocity:number, heading:number, direction:number) {
    const dt = time - this.time
    const elapsed = phase - this.phase
    if (!live || dt < 0 || dt > .22 || elapsed < 0 || distance < this.distance ||
      distance - this.distance > 4.25*dt + .012) {
      this.velocity = velocity
      this.heading = heading
      this.direction = direction
      this.cycle = phase * direction
    } else if (dt > 0) {
      this.heading = approach(this.heading, heading, 9.7*dt)
      const pivot = smooth(.64, 1.65, Math.abs(this.heading-heading))
      this.velocity = approach(this.velocity, velocity*(1-.58*pivot), 15.7*dt)
      this.direction = approach(this.direction, direction, 13*dt)
      // Reverse about the current point in the cycle. Recover the shared
      // footfall phase by the shortest route, without changing stance abruptly.
      this.cycle += direction * elapsed
      const error = phase * direction - this.cycle
      this.cycle += approach(0, error - Math.round(error), .46*dt)
    }
    this.time = live ? time : -Infinity
    this.phase = phase
    this.distance = distance
    return this
  }
}
