# Walking and checkpoint tests

Node 22.14.0 · fixed 60 Hz simulation · Rapier 0.21.0

**Five tests passed**, with zero failures or skips in the recorded run. The isolated test module and its imports also passed strict type checking. Reproduce from the project root.

```sh
node --import tsx --test tests/edge.test.ts
```

[Source](../tests/edge.test.ts) · [route and state](../src/systems/journey.ts) · [controller](../src/player/physics.ts) · [transport](../src/systems/capsule.ts)

The tests turn toward waypoints and move with normal fixed-step input. They never set the player's position or disable collisions. Checkpoint tests explicitly reset, then load their own serialized saves. The malformed-save test deliberately supplies invalid positions and requires rejection.

| Check | Observed result |
|---|---|
| Interior loop | Crossed the scanner from west to north, turned through the cinema, entered the computer room from the east and exited west. Used both projection chairs, standing controls, six terminal fronts, six office stools and both bench positions. Reached washroom and pantry, then walked back to the pod. All automatic doors opened. No fall rescues. |
| Collisions and interlocks | Pressed into the well glass, sealed dock gates and locked inside entrance. Dispatched and called an empty capsule from both docks. Entering a closing doorway from inside triggered recovery at each dock. The entrance stayed open over an occupied sill for seven seconds and locked after departure. |
| Moving frame | Sustained turning and diagonal input contacted all four sides during the crossing without escaping or losing the floor. Resumed at every active journey phase and at midspan. Reset during the return trip restored the grove and outer berth. |
| Persistence | Valid snapshots restored across an empty dispatch in motion, recovery, seated viewing, each service room, the threshold and a tree collision. A seated save resumed standing at the previous collision-safe position. All 12 invalid checkpoints returned to the trail. |
| Grove | Registered the actual generated obstacles. At trunk 001 the camera shortened to approximately 0.13 m against a 2.5 m request and the body maintained approximately 0.295 m clearance from the collision cylinder. Reset, then walked an off-axis route to the entrance. |

## Invalid transit states

A saved transit phase represented as the JSON array `["travelling"]` passed the original property lookup because the lookup coerced that array to a string. The state switch required the primitive string and the transport could remain stuck indefinitely. To reproduce on the earlier code, save at spawn, replace the phase with this array, restore and step the simulation. The load succeeded and transit elapsed time increased without a valid phase transition. A recovery record carrying a passenger also passed despite the fact that the live recovery path clears that flag.

The loader now checks the phase type before the lookup and rejects recovery with a passenger attached. The fourth regression test now verifies that both records fail safely.

## Scope

This is a controller and serialization check. Browser key bindings, visible mesh alignment, avatar poses, tab suspension, browser storage, audio and frame times need their own browser evidence. Only the fifth test registers the generated tree and marker colliders. The other tests isolate the building, route and transport. Door and motion checks cover the paths above and do not constitute an exhaustive proof of the walkable space.
