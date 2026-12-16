# A continuous walk

The [layout](layout.md) uses metres, with Y pointing up and the origin on the floor at the centre of the instrument. The [door and vehicle dimensions](../src/world/layout.ts) feed both the visible scene and the collision model. Changing a doorway affects the walk and every camera that looks through it.

## What the entrance hides

The bunker wall hides almost all the lab from the forest. A narrow opening still reveals the computer and part of the moving capsule. Dropping the entire interior beyond a fixed distance would make those objects disappear.

The [visibility test](../src/visual/entry-volume.ts) checks the opening from the current eye position. Reflections use the eye of the reflected camera. The [approach measurements](../reports/optical-cost.md#from-the-redwoods-through-the-dock) include low and oblique views where the distinction matters.

## Two layers of glass

The most visible pane gets a live reflection. Less prominent surfaces sample the surrounding scene from fixed points. The floor and washroom mirror share a separate reflection pass. A mirror never renders another mirror recursively. The [optics study](optics-v2.md) shows which details this leaves out.

## Movement and recovery

The [controller](../src/player/physics.ts) advances at 60 Hz. Walking distance drives the [stride cycle](visitor-motion.md) so the feet stay in step when speed changes. Sitting moves the visitor and chair together, and leaving the seat returns the visitor to a clear patch of floor.

**Resume** uses the latest automatic checkpoint. **Load** uses the position pinned by **Save**. The last completed [capsule trip](crossing-record.md) lives in memory separately from both positions. Watching it in the theatre leaves the current capsule where it is.

## Plan and section

The map and the section follow the visitor and the capsule in the same coordinate system. The [depth study](portal-depth.md) compares the position of the capsule, its glazing and the door reveals along a common sightline. The section can overlay the wall thickness suggested by dialogue without changing collision geometry.

## Projection and sound

The [timeline](../src/systems/timeline.ts) maps a playback position to a sample. The [projection system](../src/systems/projection.ts) draws an independent view to a render target and passes its light to the room. [Local media](../src/systems/media.ts) uses in-memory file objects and object URLs. The [sound model](audio.md) treats the passage, sealed cabin and theatre separately.
