# The trail at night

GR11 and GR12 in the [woodland ledger](grove-evidence.json) show an overhanging disc, dark upper canopy, hot rim and a much brighter strip of bark below each fixture. GR09 gives a second angle on the spacing. None of those frames measures light output or establishes the sky or the bunker at the same time of night. The cyan fill, door spill, amber post faces, pools of mist and sound cues are interpretations. The route, buildings, planting, lamp IDs and collisions are identical in both conditions.

## Lighting

- Press **N** while walking or choose **Forest at night** in Settings. The setting persists locally. The two night inspection views use their own fixed lighting and do not overwrite this choice.
- [RingLight](../src/visual/night.ts) reads all 24 physical diffuser transforms. A 132 × 192 byte RGBA lookup over the path supplies the four closest centres per cell. Distance to a circular arc, surface direction, height below the emitter and a broader fill term shape the response. The visitor casts a short moving shadow in the weighted local direction. The permanent sky shadow uses a single fixed direction.
- High and Cinematic integrate low mist from the eye to opaque depth. The half-resolution pass uses the nearest lamp, 14 or 24 steps and a 27 m limit. Low keeps the material response, fog and lit foliage. There are no shadow maps per emitter. The screen-space pass cannot resolve light shafts through individual needles or account for every hidden trunk. The result can leak around a leaf card or adjacent branches.
- When the time changes, the meadow reflection and shadow update once. Interior probes and all interior lamp values stay in place. A change can cost one longer frame. The feature has no real-world clock, weather system or simulated electricity.

## Checks

`tests/night.test.ts` compares all 25,344 lookup cells to the physical light list and checks the shadow vector at 2,500 points. `tests/e2e/night.spec.ts` presses N during play, verifies camera and foot coordinates, tests reload and Low, then compares central image luminance using real Chromium screenshots. The study initially found the soil unlit, because its material had replaced a standard Three.js shader insertion point. A dedicated hook now lights the ground. A close leaf fade prevents a 48 mm clearance from turning the whole screen into a defocused branch.
