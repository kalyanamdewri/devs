# Building and testing

Start with the [local setup](../README.md#run-locally). The repository includes the baked lighting, texture maps and small media fixtures.

## Changing the scene

After a static geometry change, run these commands in order. The lighting bake requires a C++17 compiler.

```sh
npm run bake
npm run research
npm run build
```

The optional `npm run surfaces` step rebuilds the surface maps from the credited inputs using curl, unzip and cwebp. Run `npm run fixtures` to regenerate the test media with FFmpeg.

## Running the checks

Run `npm test` for the simulation and component tests. Use `npm run test:e2e` for walking, collision, controls and visual checks. The reviewed image baselines use Metal on macOS. Other renderers compare repeated frames. Set `SOFTWARE=1` to request software rendering on a machine without a suitable GPU.

To record a complete set of reports, build once and keep `npm run preview` running in another terminal. The following commands replace the local captures and measurements. Run each benchmark on its own.

```sh
npx playwright install chromium firefox webkit
npm run test:record
npm run test:engines
npm run capture
npm run compare
npm run upgrade
npm run benchmark
npm run benchmark:night
npm run budget
npm run test:release
```

The [route viewer](../reports/walk.html) follows ordinary keyboard input. The [camera comparison](../reports/comparison.html) uses fixed poses. Optional reference images belong in the ignored `research/local-reference/` directory. Without them, the viewer still shows the browser images, observations and source links.

[Frame timings](../reports/timing.html) show the intervals between animation callbacks. The [release check](../scripts/check-static.mjs) compares the reports with the built files, then tests the site under a nested URL. To verify a deployed copy against the recorded file hashes, run `node scripts/check-pages.mjs`.

## Standalone editions

Run `npm run portable` after the production build. Use `npm run test:frames` to compare eight views with the HTTP build and `npm run test:portable` for the offline browser checks.

The separate `npm run upgrade` command writes a [comparison viewer](../reports/upgrade.html) and a self-contained copy in `release/devs-v2-comparison.html`. It pairs 32 matching camera positions and includes six additional views.

With the preview running, `npm run film` records a walk and a chapter log in `release/`. The recorder uses Chromium, FFmpeg and FFprobe. Run `npm run test:extras` once the recordings, standalone files and offline checks are complete.
