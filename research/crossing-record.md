# Replay of the latest capsule crossing

The [recorder](../src/systems/crossing-record.ts) keeps the most recent complete trip the visitor rode, in either direction. It supplies the original visitor pose and cabin motion to a separate reconstruction camera. The camera angle, projection noise and lighting belong to the reconstruction. They describe how the replay is presented. The ride and the visitor's movements come from play.

## Capture and privacy

Call `record.step(journey)` immediately after each fixed [Journey](../src/systems/journey.ts) step, including every substep of a slow display frame. The first eligible sample is the first tick of a ridden closure. The last sample is the first fully open tick at the other berth. By then the capsule has released the rider.

Only the cabin phase, departure side, phase clock, rider flag, visitor position, yaw, simulation time, movement speeds, distance, gait phase, turn rate and reach are copied. Time is the simulation clock in seconds. No pixels, sound, local media, raw controls, account data or wall-clock timestamps are collected. The recorder makes no network or storage calls and adds nothing to a saved game. Its private fields are absent from JSON serialization.

The class holds at most one complete trip and one attempt of up to 1,200 samples each at 60 Hz. A failed attempt leaves the previous trip intact. Call `reset()` to discard both. Closing the page also releases this session's record. A load that starts partway across the chamber cannot supply the missing beginning.

## Continuity and playback

A second [capsule state machine](../src/systems/capsule.ts) checks the next observed tick against the preceding position. It contributes no frames. A weak identity check detects when [Walker.place](../src/player/physics.ts) replaces the position vector on restore, even at an identical clock value. Empty journeys, obstruction recovery, skipped physics ticks and interrupted attempts cannot replace a complete recording.

Until a trip completes, `ready` is false, `duration` is zero and `sample(seconds)` returns `undefined`. The current ride spans 607 observations and 606 elapsed intervals, or 10.10 seconds. Zero seconds returns the first observed closing tick. The duration endpoint returns the newly docked, fully open state. Finite seeks clamp to the endpoints. Nonfinite seeks have no result.

Samples can be requested in any order. Each call returns detached values. Exact ticks preserve the recorded values. At 24 fps the display often falls between ticks. The sampler interpolates continuous channels within a cabin phase and takes the shortest turn between two yaw angles. At phase boundaries it holds the earlier observation until the next tick. Passing `live: false` to the [visitor](visitor.md) makes arbitrary seeks repeatable. Brief live gait smoothing can differ from the replay during a direction reversal.

## Screening

Choose **Your last crossing** in the player after a complete trip. A dedicated [film scene](../src/world/crossing-film.ts) includes a second visitor and skeleton, carrier, lacquered panels, door leaves, approach lamps, chamber and a reduced view of the first bays beyond each dock. The desk positions and leaf pitch come from the main floor plan. The film borrows the unchanging stamped-metal texture and environment. Its lamps, view, control displays, bones and transport state are independent. There is no recursive picture or off-camera live avatar move. The pendulum impacts are silent during the ride film.

Fresh walks and reloads clear this information. Restoring a position within the same visit cancels an incomplete attempt and retains the completed film. A manual save contains the walk position and door state only. Imported files, video, microphone data and movement history stay out of every checkpoint.

The first 1080p High timing of film selection had one 311.6 ms interval. Preparing the isolated set once at startup with a neutral pose brought the maximum over the five-second replay to 19.6 ms on the next development run. The startup work is measured under `replay warm-up` and counted separately. The neutral pose never enters the recording. The calibrated test route also includes the first run of this reel, plus the earlier 3.8 seconds of seated pendulum playback.

## Replay tests

All five [Node tests](../tests/crossing-record.test.ts) passed with the Rapier-backed visitor controller. They compared all 607 samples in reverse order on each leg of a controlled round trip. They also covered fractional seeks, yaw wrap, empty calls and dispatches, door obstruction, load during every transit phase, a missed tick, identical-time restore, reset and mutation isolation. A brisk exit during opening can place the rider on the dock on the last sample. The projected contact patch now stops at the sill. The [browser journey](../tests/e2e/route.spec.ts) verifies seeks at both endpoints and the midpoint with a stationary, seated viewer.

```sh
node --import tsx --test tests/crossing-record.test.ts
```
