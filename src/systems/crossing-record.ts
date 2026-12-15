import { dt } from '../player/physics'
import type { VisitorPose } from '../player/visitor'
import { Capsule, type Transit } from './capsule'
import type { Journey } from './journey'

export type CrossingSample = {
  transit: Transit
  pos: {x: number, y: number, z: number}
  yaw: number
  pose: VisitorPose
}

// Only a ridden crossing can enter this path. The extra fields are always
// present on the recorded walking pose, even when the rider stands still.
type Frame = CrossingSample & {pose: VisitorPose & {phase: number, strafe: number}}
type Take = {next: Capsule, frames: Frame[], origin: WeakSet<Journey['pos']>}
const maxFrames = Math.ceil(20 / dt)
const channels = ['time','speed','strafe','distance','phase','turn','reach'] as const

function capture(j: Journey): Frame {
  const {x, y, z} = j.pos
  return {
    transit: j.pod.save(), pos: {x, y, z}, yaw: j.yaw,
    pose: {
      time: j.time, speed: j.speed, strafe: j.strafe, distance: j.distance, phase: j.gaitPhase,
      turn: j.turn, reach: Math.sin(Math.PI*j.reach), seated: false, live: false,
    },
  }
}

/** A validator advances the real state machine from the last observed tick.
 * Its output is only compared. No generated frame enters the recording. */
function contiguous(take: Take, j: Journey) {
  const previous = take.frames[take.frames.length-1]
  // Walker moves this vector in place. Loading or resetting replaces it,
  // even if the saved capsule clock happens to match the expected tick.
  if (!take.origin.has(j.pos) || take.frames.length >= maxFrames ||
      j.time !== previous.pose.time + dt) return false
  const {next} = take
  next.step(dt, previous.pos)
  const {phase, from, t, riding} = j.pod
  return phase === next.phase && from === next.from && t === next.t && riding === next.riding
}

/** Session-only samples. A failed or incomplete trip never replaces the last
 * completed one. Call step exactly once immediately after each Journey.step. */
export class CrossingRecord {
  #pending?: Take
  #latest: Frame[] = []

  get ready() { return this.#latest.length > 0 }
  get duration() { return this.ready ? (this.#latest.length-1)*dt : 0 }

  cancelAttempt() {
    this.#pending = undefined
  }

  reset() {
    this.cancelAttempt()
    this.#latest = []
  }

  step(j: Journey) {
    const {phase, riding, t} = j.pod
    if (phase === 'recovery' || j.seated || j.transfer) {
      this.#pending = undefined
      return
    }
    if (phase === 'closing' && riding && t === dt) {
      const first = capture(j)
      const next = new Capsule()
      this.#pending = next.restore(first.transit)
        ? {next, frames: [first], origin: new WeakSet([j.pos])}
        : undefined
      return
    }
    const pending = this.#pending
    if (!pending) return
    if (!contiguous(pending, j)) {
      this.#pending = undefined
      return
    }
    pending.frames.push(capture(j))
    // On this final tick the capsule has changed ends and released the rider.
    if (phase === 'docked/open') {
      this.#latest = pending.frames
      this.#pending = undefined
      return true
    }
  }

  sample(seconds: number): CrossingSample | undefined {
    if (!this.ready || !Number.isFinite(seconds)) return
    const tick = Math.max(0, Math.min(seconds, this.duration)) / dt
    const i = Math.floor(tick + 1e-9)
    const a = this.#latest[i], b = this.#latest[i+1]
    const frame = {transit: {...a.transit}, pos: {...a.pos}, yaw: a.yaw, pose: {...a.pose}}
    // The 24 fps projection lands halfway between physics ticks on alternate
    // frames. Blend within one phase only. At a boundary the pod clock resets.
    const f = tick - i
    if (f <= 1e-9 || !b || a.transit.phase !== b.transit.phase) return frame
    const mix = (x: number, y: number) => x + (y-x)*f
    frame.transit.t = mix(a.transit.t, b.transit.t)
    frame.pos.x = mix(a.pos.x, b.pos.x)
    frame.pos.y = mix(a.pos.y, b.pos.y)
    frame.pos.z = mix(a.pos.z, b.pos.z)
    const angle = b.yaw-a.yaw
    frame.yaw += Math.atan2(Math.sin(angle), Math.cos(angle))*f
    for (const key of channels) frame.pose[key] = mix(a.pose[key], b.pose[key])
    return frame
  }
}
