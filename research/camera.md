# Camera controls

## Watching the crossing

Press C or choose **Side view** to see the passenger and the space on both sides of the cabin. Use C again to return or V to change the passenger lens. The camera returns inside as the cabin doors start opening. A normal ride needs none of these extra controls.

The [camera path](../src/visual/crossing-camera.ts) uses the real displacement of the deck. Two mirrored paths maintain left-to-right motion on the outward and return journeys. Each eye moves 3.44 m toward the centre and descends 1.18 m. Reduced motion fixes the eye at the middle of the path. A wider field of view keeps the dock edges legible in portrait. The camera positions are original choices for showing the relationship visible in C07 and C08. This is a live view and is independent of both the [replay](crossing-record.md) and the inspector.

The [framing test](../tests/crossing-camera.test.ts) projects eight outer cabin corners at 65 travel positions across seven aspect ratios in both directions, with and without the movement. The [walk](../tests/e2e/route.spec.ts) tests keyboard and button activation and the automatic return. The [touch test](../tests/e2e/controls.spec.ts) travels from the path to the lab and rotates the viewport during travel.

## Focusing a photograph

F opens photo mode at the current viewpoint. It holds the walk, animation and clock. Use the Lens control to change vertical field of view. High and Cinematic on a browser with floating point colour attachments also offer focus.

- Choose a stop or click a subject to use ƒ/1.8. Use E for the centre of the frame or the focus slider for an explicit distance.
- A wider aperture, closer subject and longer lens increase the separation from the background. Select Deep to keep every distance sharp.
- H hides the tools. Enter exports a full-quality PNG without controls. Escape restores the original walking lens and releases the extra attachments.

The [photo pass](../src/visual/photograph.ts) uses the vertical field of view and a 24 mm high virtual film gate. Given focal length f, f-number N, image height H in pixels, focus distance S and eye-space depth d in metres, the signed disc radius is H f² (1 − S/d) / (0.048 N (S − f)). Negative radii belong to the foreground. The calculation is evaluated in linear HDR before the final display transform. The 24 mm gate models a still camera. No claim about an actual production lens is intended.

One depth sample at the selected pixel gives distance from the lens plane. This handles alpha-tested leaves and the clothed character. Most transmissive panes have no depth write so the lens sees the object beyond them. An opaque mirror focuses at its physical surface. It cannot recover the depth of the reflected scene. A nine-blade gather estimates background spread and a separate weighted mask spreads nearer silhouettes. The gather is capped at 32 pixels. Complete optical integration, multiple refractions, hidden background detail and motion blur are outside the model.

The photo pass uses a short preview during adjustment, then at most 118 deterministic samples for the still. At 1280 × 720 the temporary film is 7,372,800 bytes. Walking and fixed reference views incur no additional photo render pass. The photographic controls are intentionally absent on Low. The [browser test](../tests/e2e/photograph.spec.ts) compares exported pixels on either side of a focus change, repeated captures, narrow viewports, the focus scale and resource release.
