# Devs · Amaya Research Facility

**[Play V3 in your browser](https://kalyanamdewri.github.io/devs/)**

Explore an interpretation of the research facility from *Devs*. Follow the lights through the redwoods, call the glass capsule and cross to the suspended laboratory. Walk around the computer, try the workstations or take a seat in the projection room.

[![View of the isolation chamber in the browser](output/playwright/views/cover.jpg)](https://kalyanamdewri.github.io/devs/)

## First visit

Use **E** at the entrance reader. Step fully inside the capsule, press **E** to depart and try **C** for a view from the side. In the theatre, select **Your last crossing** to replay the trip you just made. Scrub the timeline or adjust the signal to see how the image resolves.

V3 adds a section through the chamber alongside the floor plan. Open it at either dock to see how the gap, doorways and capsule line up. The inspector connects specific views to source notes and shows where the dimensions are estimates.

| Control | Action |
| --- | --- |
| WASD or IJKL · Shift | Walk · move faster |
| Mouse, drag or arrow keys | Look around |
| E or Enter | Interact, sit or stand |
| V · hold Q in third person | Switch view · orbit the visitor |
| C | Toggle the side camera during a crossing |
| M · N | Open the plan and section · toggle day and night |
| P | Open workstation or projection controls |
| F · G | Photo mode · reference inspector |
| Esc | Close a panel, release the pointer or pause |

On touchscreens, move with the left pad, drag to look and tap an action. WebGL 2 is required. Try the Low preset on slower devices. Saves and preferences stay in the browser. Imported media and the current crossing replay stay in memory until you reload.

## Run locally

Use Node.js 22.12 or later with npm.

```sh
npm ci
npm run dev
```

Open [the development server](http://127.0.0.1:5178/). For a production preview, run `npm run build` followed by `npm run preview` and open [port 4178](http://127.0.0.1:4178/). Serve the contents of `dist/` over HTTPS to host the walk.

## Architecture

Vite builds the TypeScript application. Three.js renders one continuous scene. The geometry and Rapier controller share [dimensions](src/world/layout.ts) in metres. A fixed 60 Hz simulation keeps the visitor on the moving capsule. The projector replays a separate scene so changing playback never moves the live capsule.

Run `npm run typecheck` and `npm test` for the core checks. Install Chromium with `npx playwright install chromium` before `npm run test:e2e`. See [building and testing](research/build.md), [rendering](research/architecture.md) and [browser checks](reports/verification.md).

## Sources and credits

This independent study uses original geometry, animation, projection scenes and sound. The [source guide](research/coverage.md) distinguishes observations from interpretation. The project includes no episode footage, subtitle files, production photographs or original soundtrack.

[Asset inventory](research/assets.json) · [Woodland assets](public/grove/credits.json) · [Surfaces](public/surfaces/credits.json) · [Licenses](public/licenses/)
