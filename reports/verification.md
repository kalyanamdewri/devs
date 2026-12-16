# Verifying V3

The [test results](test-results.json) cover simulation, input, rendering and recovery. The [walk viewer](walk.html) links each screenshot to a position, camera and capsule state. The main route enters from the forest, rides to the laboratory, visits the instrument, scanner and projection room, then returns to the forest. Other routes cover the rear rooms and reloading during a ride.

## Visual checks

The [camera viewer](comparison.html) pairs 47 fixed views with notes on scale, apertures, framing and light. Reference photographs are optional and excluded from the repository. The [V2 and V3 comparison](upgrade.html) identifies changed framing and new views. The [room guide](reading.html) links individual observations to the corresponding places in the walk.

Pixel comparisons detect rendering regressions. They cannot establish fidelity to the show. The [coverage guide](../research/coverage.md) and [open questions](../research/unknowns.md) describe the evidence behind the model.

## Runtime checks

[Browser checks](engine-checks.md) cover preview and local-file playback. The [visibility study](visibility.md) tests the effect of omitting occluded surfaces. The [signal study](../research/signal-study.md) measures projection detail and noise.

The [performance report](timing.html) includes a daylight route at three quality levels and a separate night run. [Resource limits](budgets.json) cover the initial compressed code and metadata, total static file size, estimated graphics memory, draw calls and triangles. Frame timings depend on the browser and graphics backend. The allocation figures are estimates.

[Building and testing](../research/build.md) lists the commands for reproducing these checks and serving the build from a subdirectory.
