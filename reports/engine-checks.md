# Browser compatibility

The [route driver](../scripts/compatibility.ts) takes a visitor from the forest through the reader and capsule, inspects the computer, plays a projection and returns outside. It uses the normal keyboard controls and checks that the visitor never needs a recovery move. Each linked record lists the browser version, preset, checkpoints, screenshots and any console warnings.

| Engine | Production preview | Offline HTML |
| --- | --- | --- |
| Chromium | [Browser suite](test-results.json) | [File walk](portable/chromium.json) |
| Firefox | [Preview walk](engines/firefox.json) | [File walk](portable/firefox.json) |
| WebKit | [Preview walk](engines/webkit.json) | [File walk](portable/webkit.json) |

The offline driver disables the network and confirms the embedded fonts and notices load. The [frame comparisons](portable/frames.json) check that the local file and HTTP build draw the same fixed views in Chromium. [Reproduction instructions](../research/build.md) cover both editions.

Playwright's WebKit engine does not establish compatibility with every Safari release or phone. Local file permissions and supported video codecs vary by browser.
