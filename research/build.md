# Building and testing

Install the locked dependencies with `npm ci`. The [local setup](../README.md#run-locally) uses port 5178 for development and 4178 for the production preview. If either port is occupied, set `DEVS_DEV_PORT` or `DEVS_PREVIEW_PORT` to another port in each participating terminal.

## Changing the scene

The repository includes the baked lighting, local texture maps and synthetic media fixtures. After changing static geometry, regenerate the light field with `npm run bake` using a C++17 compiler. Run `npm run research` to rebuild the instrument inventory, plans, evidence index and asset hashes, then `npm run build`.

Use `npm run surfaces` only to regenerate maps from their credited sources. It requires curl, unzip and cwebp. Run `npm run fixtures` to regenerate the local media samples with FFmpeg.

## Checking a build

`npm test` runs the component tests. `npm run build` includes type checking. With Chromium installed, `npm run test:e2e` starts or reuses the preview. The tests cover the complete walk, media, keyboard and touch input, collisions, saves and failure recovery. Fixed camera checks compare against reviewed images where the renderer is compatible. Set `SOFTWARE=1` to request software rendering on a machine without a suitable GPU.

To exercise the current build as a static site without replacing the recorded reports, run `CANDIDATE_SITE=dist npm run test:release`. The check serves the app under a nested URL.

## Recording reports

Build once and keep `npm run preview` and `npm run dev` running in separate terminals. The following commands replace local measurements and captures. Run the benchmarks one at a time without other GPU workloads.

```sh
npx playwright install chromium firefox webkit
npm run test:record
npm run test:engines
npm run capture
npm run reading:depth
npm run reading:report
npm run compare
npm run upgrade
npm run test:visibility
npm run test:signal
npm run benchmark
npm run benchmark:night
npm run budget
npm run test:release
```

The [walking record](../reports/walk.html) follows keyboard input. The [camera comparison](../reports/comparison.html) uses fixed poses. It works without the optional reference images, which belong in the ignored `research/local-reference/` folder. [Timing charts](../reports/timing.html) show intervals between animation callbacks. See [verification](../reports/verification.md) for how these checks differ.

## Optional local editions

- After a production build, run `npm run portable` and open `release/devs-v3-play.html`. To check the local file, run `npm run test:frames` and `npm run test:portable`. Browser policies for local files can affect saving and pointer capture.
- `npm run reading` validates the annotated index. After generating the reader, run `npm run test:reading-local -- --text transcript.txt` with a compatible local file to check alignment offline. The [guide](../reports/reading.html) works without it.
- `npm run film` records the walk from the preview with Chromium, FFmpeg and ffprobe. `npm run tour` adds a chapter viewer. The movie and inspection data stay in `release/`. `npm run test:extras` checks the local editions against the same build and requires matching optical measurements. To update those measurements with local references, use `npm run compare -- --inspect`, `python3 scripts/photometry.py --save` and `python3 scripts/surface-patches.py --save` with Pillow, NumPy and SciPy installed.

## Static hosting

Copy the complete contents of `dist/` to a static host. Use normal MIME types for JavaScript, WebP, WOFF2 and JSON. Serve `lighting/diffuse.bin` as binary data without HTTP gzip content encoding. The application decompresses it itself. GitHub Pages uses a root `.nojekyll` file on the publication branch. To check the public site against the recorded file hashes, run `node scripts/check-pages.mjs`.
