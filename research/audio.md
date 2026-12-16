# World audio

## Scope and activation

The world mix is original to this project. All source samples, room responses, animal calls and mechanical cues come from [deterministic synthesis](../src/systems/audio-samples.ts). It uses no soundtrack, field recordings, downloads, microphone, voice model, recorder or external service. The pitches, surfaces, source positions and room responses are artistic choices. The [episode reading](sensory-reading.md) distinguishes textual evidence from those estimates.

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
| Washroom | Each accepted flush produces a 2.61 s sequence of button return, turbulent water and falling bubble pitch. Its position follows the fixture through a turn. A rejected press, leaving the room or resetting cannot retrigger it. The tap has an independent valve sound and water loop. |
| Projection | The [scripted pendulum](../src/systems/timeline.ts) crosses zero at 0.465 s and every 0.93 s after that, in a 1.86 s period. Single and paired releases use distinct damped impacts. The level follows the decay of the pictured swing. Pauses, seeks, wraps, reel changes and mute reset the contact history and release obsolete clicks. Clarity adjustments can continue across a strike. |

Five generated stereo responses add early reflections and a filtered tail to local impacts. Their lengths are 420 ms in the grove, 840 ms in the entrance passage, 710 ms on hard interior surfaces, 196 ms in the capsule and 290 ms in the lined theatre. The screen impact carries its own short decay so a scrub cannot leave a long return from the previous picture. There is no room ray tracing, vertical localization or headphone-specific head transfer model.

The generator makes mono material at 24 kHz and the convolution responses at the audio context's own rate. Same-variant sources share their buffers. A maximum of 16 short voices can be live. Finished voices disconnect in their end handler. Silent loops retire after their fade. Disposing the graph releases its nodes, samples and reflection buffers and closes the owned context.

## V3 sound changes from the subtitle reading

**Passage.** Episode 7, lines 4006–4054 and 4228–4233, motivates a distinctive interior acoustic on arrival. The [world plan](../src/world/plan.ts) supplies the width, height and door-to-dock distance. One representative footfall 44% along that length feeds two side paths, a ceiling path, both ends and a double reflection. The calculation subtracts the direct path before converting excess distance to time at a nominal 343 m/s. The assumed source and ear heights are 0.03 m and 1.58 m with 0.174 m ear spacing. These are mixing choices. Both ears share a fixed reference position throughout the passage. The capsule uses its own response and the gap stays silent.

**Reconstruction sound.** Episode 3, lines 1232–1245, and episode 4, lines 2186–2224 and 2380–2382, support interrupted sound and a stage where sound improves before the image. The experiment uses the existing original releases. In `early`, lookback increases the number of missing contacts, narrows the signal bandwidth and extends a short gap in each surviving impact. The same contact always receives the same rank, so increasing lookback retains earlier omissions. The hiss and motor soften around these gaps. In `sound`, an intact contact plays over exactly the same image quality. The `resolved`, `auto` and `manual` modes also use the intact source.

**Workstation headphones.** Episode 4, lines 2186–2201, places the listening work on headphones. At any of the eight desks, use **Listen** to compare **Early** and **Recovered**. The [desk comparison](../src/systems/audition.ts) plays the first five seconds of the synthetic pendulum at lookback 0.72. A separate clock leaves the theatre playhead and local media untouched. Both listening positions use the same timing and dropout rules. The headset feed stays centred when turning, omits the projector motor and bypasses room reflections. Nearby room, workstation and instrument levels ease down to 36% during the comparison. These gain, duration and filtering choices are estimates. The five indicators advance even on omitted beats. Finishing retains the last indicator. **Stop** resets the display.

**Comparison and limit.** Episode 7, lines 3804–3832, motivates a one-second lead on the known source. Timing, decay and omissions all follow the displayed source time. Episode 6, lines 3481–3502, motivates a separate fixed loss. For the fictional alternative only, the default limit at 12 s replaces the motor and contacts with quiet filtered noise. Seeking back restores the earlier sound without catching up on missed impacts. The 12 s mark, dropout pattern and filter strengths are inventions. The two continuous textures use seeded loops that run on the audio clock. A seek reproduces the event and gain pattern without forcing a discontinuous jump in loop phase.

### Direct signal checks

The [twelve world audio tests](../tests/audio-world.test.ts) exercise generated samples and timing. At 48 kHz the passage response starts at 7.46 ms and the hard room at 18.52 ms on the left. With the [revised chamber geometry](room-reading.md) and a 7.4303 m modeled passage, the two end reflections arrive at 15.06 and 20.15 ms. Feeding both rooms the same metal footfall at 24 kHz produces reflected RMS levels of 0.110 left and 0.107 right in the passage during the first 17 ms, before applying room gain. The hard room contributes no reflection in this interval. At lookback 0.6 the early mode drops contacts 1, 4, 9, 12 and 14 of 17, counting from zero. At the desk setting of 0.72, contact 6 drops out too. The [response curve](../src/systems/timeline.ts) maps this setting to 0.5421 of the full loss, in the middle of three filter bands. The offline check requires band 2 for every surviving early impact and the dry sample for every recovered impact. Tests also check progressively darker filtering, mute, the future limit, editing, the one-second comparison, local media, both docks and washroom activation.

The [three audition tests](../tests/audio-audition.test.ts) compare desk indicators with screen signal state at equal lookback. The five source contacts occur at 0.465, 1.395, 2.325, 3.255 and 4.185 s. At 24, 30, 60 and 120 updates per second the interrupted pass retained the first, third and fourth. The recovered pass retained all five. A restart, early stop or change of source cannot forward a stale contact.

## V3 browser checks

The [offline study](../scripts/audio-study.mjs) ran the game graph in a two-channel 48 kHz OfflineAudioContext in Chromium 160.0.8195.19. The study uses simulated listener positions, the project capsule and the actual timeline. The [six-render report](../reports/audio-study-v3.json) contains measurements and cue metadata. Speaker output, hardware latency, perceived loudness and physical navigation are outside this test.

| Render | Duration | Volume | Peak dBFS | Stereo RMS dBFS | Cue starts | Peak short voices |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Region samples and occupied crossing | 47 s | 0.64 | −13.20 | −38.61 | 52 | 3 |
| Projection and edit boundaries | 24 s | 1.00 | −18.54 | −42.53 | 21 | 1 |
| Three signal modes and the future limit | 24 s | 1.00 | −18.94 | −43.01 | 16 | 1 |
| Workstation headphone comparison | 16 s | 1.00 | −18.80 | −40.27 | 8 | 1 |
| Repeated fast steps, doors and cloth | 16 s | 1.00 | −9.63 | −30.02 | 147 | 6 |
| Basin, cooler and flush | 18 s | 1.00 | −16.31 | −37.65 | 5 | 1 |

- Of five source contacts the early pass played three, while the two recovered passes played all five. The second contact window peaked at −36.46 dBFS during the omission, −19.19 in sound recovery and −18.94 in full recovery. Room and motor textures remain audible between contacts.
- Both runs of the one-second comparison reached the same paired contact around 11.625 s of source time. The lost-signal interval had no impacts and measured −45.91 dBFS RMS including the room. Disabling the limit restored a contact after 12 s. Maximum dispatch delay was 15.00 ms over the 16 profile contacts and 15.67 ms on the 21-contact edit trace at a 60 Hz update rate.
- At the workstation, the second contact window peaked at −37.38 dBFS in the interrupted pass and −19.07 dBFS in the recovered pass. All eight impacts stayed centred through a turn, with maximum dispatch delay of 15.00 ms. The theatre stayed paused at 13.25 s. A cancelled excerpt and a separate pass outside the office produced no extra impacts.
- From 0.99 m left of the washroom fixture, the flush interval measured −32.00 dBFS RMS and the right channel was 9.44 dB above the left. One flush sounded. The other four cues came from the separate valve and cooler.
- The isolated gap and muted intervals measured zero. The route retained 5,450,776 bytes of sample and response data before disposal, an extra 322,560 bytes for the new stereo passage response at this rate. All six runs ended without active voices or loops. All tracked buffers and returns were released on disposal. The initialization denial, pause and resume checks passed with simulated browser states.

## V2 browser baseline

The [earlier four-render report](../reports/audio-study.json) used the same browser and sample rate before the separate passage response and projection modes. It remains available as a historical comparison.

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
- A disposable offline context with simulated state changes checked denied initialization, external interruption, rapid resume, both fade timers and idempotent disposal. Six unit tests at V2 separately checked signal edges, impulse energy at three sample rates, surface choices, spatial signs, empty and occupied docks, recovery, pendulum timing and unavailable Web Audio.

## Reproduce

From the repository root after installing dependencies and Playwright Chromium, run the following.

```sh
npm run typecheck
node --import tsx --test tests/audio*.test.ts
npm run dev
```

With that server running on port 5178, run `node scripts/audio-study.mjs` in a second shell. The local output is `output/playwright/scratch/vis3-audio.json`. Floating point, convolution kernels and scheduling can vary by browser. The study checks tolerances, silence, dispatch times and lifetime counts without requiring exact waveform equality.
