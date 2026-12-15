# VISITOR motion data

## Origin and permitted use

The visitor's overground walking and running use numeric motion-capture data. The model, pose solver and other actions are original to this project. The measurements guide stride timing, weight transfer and coordination between limbs. It says nothing about the costume, the set, or any performer in the series.

**MOTION01** • Object `VISITOR` • Accessed 2026-12-14 • Research dataset • Directly measured from the listed numeric files • High confidence for those files • Distributable under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

Riglet, Louis, Corentin Delphin, Lauranne Claquesin, Baptiste Orliac, Paul Ornetti, Davy Laroche and colleagues (2024). [3D motion analysis dataset of healthy young adult volunteers walking and running on overground and treadmill](https://doi.org/10.6084/m9.figshare.25592865.v1). Figshare, version 1. See also the [dataset paper](https://doi.org/10.1038/s41597-024-03420-y).

The [versioned Figshare metadata](https://api.figshare.com/v2/articles/25592865/versions/1) lists CC0, file ID `45621447`, size 30,376,071,035 bytes and archive MD5 `59da4a9b89386709cf949409b98f00bc`. This is the publisher's archive hash. Only selected byte ranges were fetched here. [The reducer](../scripts/visitor-gait.py) verifies each of the 16 decompressed CSV files with an independent SHA-256 pin. It rejects a changed dataset version, different licensing metadata, oversized entries and a server that ignores range requests.

The eight trial codes are `AJ026`, `BD004`, `BL025`, `CF027`, `CL007`, `DA013`, `DC005` and `GF022`. Each contributed the following two files.

```text
Data_Run_Walk/{code}/Session1/Overground_Walk/Walk_Fast/Post_Process/Walk_Fast1.csv
Data_Run_Walk/{code}/Session1/Overground_Run/Run_Comfortable/Post_Process/Run_Comfortable1.csv
```

Only the reduced [two mean cycles](../src/player/visitor-gait.ts) enter the application. There are no raw trials, photos, video or recordings of identifiable individuals in the bundle. The optional source cache stays in the ignored `output/playwright/scratch/vis2-motion/` directory. The generator reads numeric CSVs and executes no third-party scripts from the archive.

## Reduction

1. Interpret each 100 Hz file in seconds and millimetres. Fit the horizontal direction of travel to the midpoint of the hip joint centres. Project the markers into forward, right and vertical coordinates. Check the left/right convention against the hip centres.
2. Divide both legs into complete strike-to-strike cycles. Verify a single foot-off event inside each interval. Mirror left strides into the right frame. Scale linear values to the visitor's 0.839 m combined thigh and shin length. The resulting stride lengths are **rig-scaled estimates**.
3. Extract vertical and lateral hip displacement, hip yaw and roll, torso lean, twist and roll, head yaw and nod, upper-arm pitch and abduction, elbow flexion, knee flexion, longitudinal ankle displacement and foot pitch. Derive the angles directly from marker vectors. Each output channel uses metres or radians.
4. Interpolate each cycle at 33 uniformly spaced instants, subtract endpoint drift and discard the duplicate final knot. Centre displacement and rotation channels where appropriate. Set the pitch reference to early stance.
5. Average across complete cycles, including both sides. Keep harmonics one through five for the upper body and through seven for knee, foot pitch and ankle drive. Save the 32 samples per channel to five decimal places. At runtime, periodic cubic interpolation joins the final sample to the first.

| Reduced input | Complete strides | Mean duration | Mean scaled stride | Mean ground-contact fraction |
| --- | ---: | ---: | ---: | ---: |
| Fast walk | 24 | 0.93792 s | 1.67310 m | 0.59031 |
| Comfortable run | 31 | 0.74677 s | 1.94946 m | 0.37488 |

## Retargeting

[Journey](../src/systems/journey.ts) integrates measured horizontal displacement divided by [the current stride](../src/player/visitor-motion.ts) at the simulation rate. This shares footfall phase with the view and sound systems. The walk uses the full scaled stride at 2.22 m/s. At 4.05 m/s the run stretches to 2.34325 m. Ground-contact distance remains bounded at the captured value. The additional travel occurs in flight.

The [rig](../src/player/visitor.ts) solves legs from the shoe support envelope and the sampled knee bend. Each foot rolls about the heel or forefoot and flexes at a toe joint. On level ground a planted ankle follows the inverse turn arc. Rough terrain, abrupt stops and moving between walking and running remain approximations. Camera movement, step sounds and shadow weights do not measure biomechanical force.

The two captures describe straight travel. Lateral and reverse travel, pivot steps, reaching, glances, blinks, seated posture, hair and cloth follow-through are authored. A short transition limits changes of heading and pace between adjacent live frames. It reverses a cycle from the current pose and eases back toward the shared phase. Direct studies and replays are absolute samples. Rewinding, changing seats, resetting position or seeking past 220 ms clears the live transition.

## Reproduce

The runtime and normal build work offline after the Node dependencies are installed. Regenerating the reduced data is optional. This run used CPython 3.14.6, NumPy 2.5.5 and requests 2.34.2. In a Python environment with those packages, run from the repository root.

```sh
python3 scripts/visitor-gait.py
python3 scripts/visitor-gait.py --offline
shasum -a 256 src/player/visitor-gait.ts
```

The first command checks the licence metadata and downloads any missing source ranges. The second reads an existing cache only and fails if a required range is absent. The original online run and the offline repeat yielded the same SHA-256, `17346fd354daa735598fedcb4d0028a00f1f774f0e4f77da41e472364dde2e63`. Library and floating-point differences on other systems can change rounding near a half unit in the final decimal.
