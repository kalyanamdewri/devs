# Which lines can locate a room?

[Spatial findings](accuracy.md) · [Check a line](../reports/reading.html#L2367) · [All context decisions](context-check.json) · [Primary notes](reading.json)

An isolated measurement can make a model worse. In episode 4 an inch is an example of how two histories could differ. The useful evidence for chair spacing is the image of the viewing room, [PROJ07](theatre-fit.md). The distinction also matters for sound. An echo in another landscape gives no reason to add a long tail to the laboratory.

## From the full reading to a second check

1. Read the eight sections in sequence. Mark the 68 contiguous passages and index claims separately. The primary set has 80 findings. A finding can cite several lines or ranges. A range can support more than one finding.
2. Return to the same file to look for omissions. Search for vocabulary concerning the approach, building fabric, movement, workplace and perception. Count each matching line once, including music and sound cues. Skip the eight episode headings. Strip a simple uppercase speaker prefix for the match. Keep the original line numbers.
3. Compare the hits with the ranges cited in the primary set. A hit inside any such range counts once as already cited. For the other lines, check who or what the cue refers to, what happens on either side and how secure the location is. Group related uses within each episode. The grouped numbers need not form consecutive ranges.
4. Keep a contextual decision separate from a primary observation. Even an apparently technical word can be a name, a metaphor, a lyric, an argument about an image or a comment on a different building. A keyword search cannot prove every relevant idea has been found.

| Episode | File lines | Hits | Already cited | Additional lines | Context notes |
|---:|---:|---:|---:|---:|---:|
| 1 | 1–646 | 93 | 71 | 22 | 8 |
| 2 | 647–1228 | 65 | 12 | 53 | 10 |
| 3 | 1229–1826 | 70 | 28 | 42 | 9 |
| 4 | 1827–2479 | 97 | 42 | 55 | 11 |
| 5 | 2480–3002 | 47 | 17 | 30 | 9 |
| 6 | 3003–3723 | 107 | 52 | 55 | 9 |
| 7 | 3724–4311 | 103 | 34 | 69 | 13 |
| 8 | 4312–4713 | 62 | 51 | 11 | 3 |
| **Total** | **1–4713** | **644** | **307** | **337** | **72** |

The 337 additional lines fall into four groups. **Other place** accounts for 133, **Wording** for 128, **Related** for 60 and **Uncertain** for 16. The last two warrant particular caution. A line can strengthen an interpretation, yet contribute no independent dimension. A door sound beside an edit leaves its setting open.

## Cases worth trying

| Line in the compilation | How context changes the reading |
|---|---|
| [373](../reports/reading.html#L373) | A verb shares the spelling of a metal mentioned earlier. Use the material description where the layers are explained. |
| [979](../reports/reading.html#L979) | The chair and window belong to a home. This passage has a plot guard in the guide. |
| [1616](../reports/reading.html#L1616) | A height difference on the wider campus leaves the cube roof and floor count open. This link leads to a primary finding. |
| [1844](../reports/reading.html#L1844) | The apparent lift refers to a head movement around the tremor. There is no case here for a vertical transport shaft. |
| [2367](../reports/reading.html#L2367) | The small displacement concerns a difference between histories. |
| [2829](../reports/reading.html#L2829) | The two weeks belong to a different story. They cannot set the time taken by the experiment at the scanning table. |
| [3105](../reports/reading.html#L3105) | Metal describes taste. It supplies no evidence about cladding. |
| [4165](../reports/reading.html#L4165) | Counting in a different language produces an apparent mention of a tree. |
| [4221](../reports/reading.html#L4221) | An opening and closing immediately before a change of subject do not pin down which side of a door we are on. The later tunnel reference is stronger. |

## Check the index

Run `npm run reading` to validate the line ranges and episode boundaries. The [validator](../scripts/reading.mjs) can also check an optional local transcript with `npm run reading -- --text transcript.txt`. It compares the episode headings, several cues and the line numbers of all keyword matches with the index. Matching those locations establishes alignment, not the identity or accuracy of the text.

## Read beside a model view

Open the [chamber note](../reports/reading.html#T1-GAP) and choose **Read with room views**. Each rendered view leads to its evidence, uncertainty and any fitted lens study. A finding without a camera opens as text. The plot switch applies to both notes and passages.

The guide works without a transcript. Selecting a local file checks the number of lines, headings and keyword positions. For compatible text the reader displays the cited ranges and marks neighbouring lines separately. **Remove text** clears the in-memory copy. See [building and testing](build.md) for the offline reader test.
