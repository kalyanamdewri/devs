# Devs — Amaya Research Facility

[Walk through the facility](https://kalyanamdewri.github.io/devs/)

A WebGL 2 study of the set from *Devs*. Start in the redwoods, ride the glass capsule across the gap and explore the laboratory. The whole route fits in one scene. You can watch the capsule make the return trip from either side of the glass.

[![The glass capsule crossing the chamber](output/playwright/views/cover.jpg)](https://kalyanamdewri.github.io/devs/)

## First visit

Follow the lights to the bunker. Press **E** at the reader, step all the way into the capsule and press **E** again. **C** gives you a side view during the ride.

At the lab, turn left for the workstations or right for the theatre. Take a seat and choose **Your last crossing** to watch the ride you just made. The projection replays the positions of the cabin and the visitor. It disappears when you reload.

| Control | Action |
| --- | --- |
| WASD or IJKL, Shift | Walk, hold Shift to move faster |
| Mouse, drag or arrow keys | Look around |
| E or Enter | Use a control, sit or stand |
| M | Open the floor plan |
| N | Switch the forest between day and night |
| V, then hold Q | Switch to third person and orbit the visitor |
| P | Open the workstation or theatre controls |
| F | Take a photo |
| G | Inspect a camera angle, object or source |
| Esc | Close a panel, release the pointer or pause |

On touchscreens, use the left pad to move, drag to look and tap the prompts. If movement feels slow, try the Low graphics preset. Saves and preferences stay in your browser. Any media you open in the theatre stays on your device.

## Run locally

Use Node.js 22.12 or later and npm.

```sh
npm ci
npm run dev
```

Open [localhost on port 5178](http://127.0.0.1:5178/). For a production preview, run `npm run build` followed by `npm run preview` and open [port 4178](http://127.0.0.1:4178/).

To run offline, use `npm run portable` after the build and open `release/devs-v2-play.html`. Some browsers restrict saving and pointer capture for local files. To host the site, serve the entire `dist/` directory over HTTP or HTTPS.

## How the rooms fit together

The [floor plan](research/plan.svg) and [section](research/section.svg) show the same geometry you walk through. A useful place to check the scale is the capsule dock. The gap in the floor, the door opening and the view through the bunker all have to line up from both ends of the track.

The [source notes](research/coverage.md) distinguish visible details from estimates. They cover the [layout](research/layout.md), [lighting and glass](research/optics-v2.md), [instrument](research/instrument-v2.md), [visitor](research/visitor.md) and [sound](research/audio.md). The [rendering notes](research/architecture.md) explain how the scene handles reflections and motion.

This is an independent interpretation. The project excludes episode footage, production photographs, performer likenesses and the original soundtrack. See the [asset inventory](research/assets.json), [woodland credits](public/grove/credits.json), [surface credits](public/surfaces/credits.json) and [licenses](public/licenses/).

## Verify or extend

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The build runs the TypeScript check. The browser tests use a production preview on port 4178. The [verification notes](reports/verification.md) cover the recorded walks and performance measurements. To see the interactive reports, open `reports/walk.html`, `reports/comparison.html` or `reports/timing.html` from a local checkout.

See [building and testing](research/build.md) for the lighting bake, camera studies, browser checks and offline builds.
