# World audio

## Scope and activation

The world mix is original to this project. All source samples, room responses, animal calls and mechanical cues come from [deterministic synthesis](../src/systems/audio-samples.ts). It uses no soundtrack, field recordings, downloads, microphone, voice model, recorder or external service. The pitches, surfaces, source positions and room responses are artistic choices. They are not measurements of the set.

[Experience](../src/experience.ts) owns the sound preference and master level. The cover and inspection cameras create no context on their own. Enter, Resume or the sound control can activate [Soundscape](../src/systems/audio.ts) through a user gesture. The master starts silent. When sound is off or volume reaches zero the graph fades to digital silence. Permission denial leaves the walkthrough available. Blur and tab suspension fade the master before suspending the context. A menu has a longer grace period so rapid closing can cancel the pending suspension. A gesture on return can resume an interrupted context.

The graph never receives a user media object. [Local playback](../src/systems/media.ts) controls its own element volume and transport. The synthetic pendulum and projector motor fall silent on selecting local media, while the underlying room remains audible.

## Sources and placement

The seated listener follows the moving eye and turn through the approach, lowering and standing transitions. At [night](night.md), a short synthetic insect phrase replaces the spaced forest bird calls, with 3.7–8.6 seconds between phrases. The sealed room, crossing and projection layers are unchanged.

[Scene rules](../src/systems/audio-space.ts) read the listener position, view and orbit angles, door apertures, transport state, gait and timeline. The signs follow the Y-up scene, with −Z forward at zero yaw. Varying stereo balance and level approximate horizontal direction and range.

| Source | Behaviour |
| --- | --- |
| Redwood path | Two offset canopy loops, two nearby leaf layers, intermittent short and long bird phrases. A bird remains at its chosen world position while the listener turns. The entry aperture controls leakage into the threshold. |
| Visitor | Twice the shared stride phase gives the contact index. Odd and even contacts pan to opposite sides. Impact strength, rate and variant depend on speed, side and a seeded sequence. Turns and faster travel occasionally brush the outer fabric. |
| Ground | Separate heel, toe and grain envelopes distinguish forest litter, concrete or hard tile, bronze deck and sills, vinyl over the capsule frame, and the projection rug. The harder materials preserve more short high-frequency impacts. |
| Capsule | Roller movement, latch compression, landing, pressure release and obstruction reversal follow the capsule state. The two frame resonances shift with the journey. Only the occupant hears the drive. Each waiting dock hears its own coupling mechanism. No air or wind bed travels through the vacuum. |
| Interior | A restrained room tone sits under the instrument's detuned 81 Hz group. Distance and the core doors influence the instrument level. Workstation and scanner sounds follow their fixture positions. Door catches and the reader are short local cues. |
| Projection | [The actual pendulum](../src/systems/timeline.ts) crosses zero at 0.465 s and every 0.93 s after that, in a 1.86 s period. Single and paired releases use distinct damped impacts. The level follows the decay of the pictured swing. Pauses, seeks, wraps, reel changes and mute reset the contact history and release any obsolete click. Clarity adjustments can continue across a strike. |

Four generated stereo responses add early reflections and a filtered tail to local impacts. Their lengths are 420 ms in the grove, 710 ms on hard interior surfaces, 196 ms in the capsule and 290 ms in the lined theatre. The screen impact carries its own short decay so a scrub cannot leave a long return from the previous picture. There is no room ray tracing, vertical localization or headphone-specific head transfer model.

The generator makes mono material at 24 kHz and the convolution responses at the audio context's own rate. Same-variant sources share their buffers. A maximum of 16 short voices can be live. Finished voices disconnect in their end handler. Silent loops retire after their fade. Disposing the graph releases its nodes, samples and reflection buffers and closes the owned context.

## Audio tests

The [offline study](../scripts/audio-study.mjs) exercised the [recorded sound graph](../reports/audio-study.json) in Chromium 160.0.8195.19 with a two-channel 48 kHz OfflineAudioContext. It used synthetic listener snapshots, the project capsule and the actual timeline. Only measurements and cue metadata were saved. The fixture did not open a speaker device. The route isolates regions for repeatable measurements. The separate walkthrough tests cover physical navigation.

| Render | Duration | Volume | Peak dBFS | Stereo RMS dBFS | Cue starts | Peak short voices |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Region samples and occupied crossing | 47 s | 0.64 | −13.16 | −38.62 | 52 | 3 |
| Projection and edit boundaries | 24 s | 1.00 | −18.54 | −42.53 | 21 | 1 |
| Repeated fast steps, doors and cloth | 16 s | 1.00 | −9.63 | −30.02 | 147 | 6 |
| Basin and cooler | 16 s | 1.00 | −20.61 | −38.94 | 4 | 1 |

The values use the maximum absolute sample and the square root of the mean sample power across both channels, including silent spans. They do not measure acoustic sound pressure, perceptual loudness or performance on physical speakers.

- A half-turn near the computer reversed the louder side by about 7.5 dB. The theatre rug measured −42.88 dBFS RMS, compared with −37.76 dBFS for bronze walking in these intervals.
- The projected first impact rose about 14.5 dB above the preceding peak. All 21 audible impacts in the edit trace were dispatched within 15.67 ms of a mathematical zero crossing at a 60 Hz update rate. Device latency, render cadence and the separate 24 fps image sampling can affect perceived synchronization.
- Running the tap raised the sample RMS from −40.04 to −35.78 dBFS. From the left side of the basin the right channel measured 3.67 dB louder than the left. From the separate pantry location both cooler events panned left. The relative direction follows the virtual listener.
- The sampled isolated gap and muted intervals measured zero. All four scenes ended with zero playing loops and zero transient voices. The route peaked at five looping layers and retained 5,128,216 bytes of sample and response data before final disposal. All tracked resource counts returned to zero. Browser storage and internal convolution workspaces are excluded.
- A disposable offline context with simulated state changes checked denied initialization, external interruption, rapid resume, both fade timers and idempotent disposal. The [six unit tests](../tests/audio-world.test.ts) separately check signal edges, impulse energy at three sample rates, surface choices, spatial signs, empty and occupied docks, recovery, pendulum timing and unavailable Web Audio.

## Reproduce

From the repository root after installing dependencies and Playwright Chromium, run the following.

```sh
npm run typecheck
node --import tsx --test tests/audio-world.test.ts
npm run dev
```

With that server running on port 5178, run `node scripts/audio-study.mjs` in a second shell. The local output is `output/playwright/scratch/vis2-audio.json`. Floating point, convolution kernels and scheduling can vary by browser. The study checks tolerances, silence, dispatch times and lifetime counts instead of exact waveform equality.
