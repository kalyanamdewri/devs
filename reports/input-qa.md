# Input timing

## Photo boundary

The first complete V2 browser pass closed the inspector, resumed the fixed-step walk, and entered photo mode. A comparison against a position sampled before pausing failed. The lateral coordinate had changed from 0.000002475170845 m to 0.000002237059093 m on a grounded player. The other coordinates were identical. The two measurements spanned active physics frames.

The [updated test](../tests/e2e/controls.spec.ts) still uses native inputs and the same camera fit. It checks the position at the capture phase of the F key against the position after switching modes and again after saving the image. Both comparisons require exact equality. The earlier walking sample must stay within 0.05 mm on every axis. Three consecutive focused runs passed. This was a change to when the test takes its measurement. The controller and render code are unchanged.

## Late key release at the scanner turn

During a Chromium verification run with the other browser checks active, the operator test missed the scanner opening. The end-to-end visit and other engines were independent walks. The failed operator run is excluded from the passing records.

## Trace

The previous driver held Shift and W from the desk aisle and waited for z = 5.54 m. The arrival condition checked the first instant that the visitor was within 45 mm of that plane or had advanced beyond it. The driver started the next leg as soon as Playwright reported a release.

| Event | Chromium trace time, ms | Sample |
|---|---:|---|
| Before pressing Shift and W | 69,562 | x = −0.026, z = 8.137 |
| Wait for the approach begins | 69,579 | W is down |
| Wait resolves | 70,317 | Reached the turn plane |
| Runner requests key up | 70,469 | 152 ms after wait completion |
| Key-up call returns | 70,669 | Further 200 ms elapsed |
| Before pressing D | 70,681 | x = −0.026, z = 4.019 |
| Timeout on lateral leg | 82,717 | x = 3.022, z = 4.020 |

The [west scanner partition](../src/world/layout.ts) lies at x = 3.375 m. Its doorway is centred on z = 5.55 m and spans 1.55 m. The walker at 4.019 m was outside that opening. The stopped x matches half the 115 mm glass proxy plus the 283 mm character radius and 12 mm contact inset. The trace identifies late input delivery. It does not determine exactly how much time was spent in the operating system, renderer or automation protocol.

## Stopping at the scanner

The [driver](../tests/e2e/driver.ts) samples the actual stop, allows up to two corrections along the same axis at walking speed and refuses a stop more than 2.2 m beyond the target. A blocked movement still times out. The driver never writes a transform, changes body size or moves a collider.

[The focused case](../tests/e2e/controls.spec.ts) deliberately holds the key 365 ms longer, requires more travel than the direct route and checks that it ends within 11 cm without a rescue. [The operator case](../tests/e2e/lifecycle.spec.ts) also repeats the delay at the original turn before approaching the scan table. The final [test record](test-results.json) and [walking viewer](walk.html#03b-sample) retain the outcome. Browser traces and temporary diagnostic screenshots stay in ignored scratch storage.
