# Where the files came from

## Sources

1. **Lewis's icon set** (`icons/`): copied byte for byte from `~/files/avioweave-brand/`, the same files published at
   https://avioweave.github.io/brand/ (repository avioweave/avioweave.github.io, `brand/`). The SVGs were traced from
   Lewis's own "Bold" artwork (`icons/avioweave-bold-512-original.png`). The icons follow the logo terms in
   [TRADEMARKS.md](TRADEMARKS.md), not the MIT license (Lewis's decision, 2026-12-29); so do the social preview
   images of every AvioWeave repository, which the ZIP's covers (`06-Examples/`) were copies of.
2. **AvioWeave Brand Kit v1**, a ZIP Lewis made with ChatGPT from the social previews it had drawn for each library
   (`AvioWeave-Brand-Kit-v1.zip`, 35,094,038 bytes, SHA-256
   `c5eb245966f55519f53b857168fcead2947addcd9696d6778e0a3ea8e83d3235`, received 2026-12-29). Everything else in this
   repository comes from it, changed as listed below.

## What changed from the ZIP

| ZIP | Here | Change |
| --- | --- | --- |
| `01-Logos/aw-*.svg` | `logos/svg/avioweave-*.svg` | Renamed; `<title>`, `role="img"` and `aria-label` added; SVGO (2 decimals). Renders match the ZIP's PNGs (mean difference under 0.02 of 255). |
| `aw-signature-*.svg` | `avioweave-signature-*.svg` | viewBox 300 → 320 tall: the trails ran 8 units past the bottom edge and were cut off. |
| `aw-stacked.svg` | `avioweave-stacked-reverse.svg` | viewBox starts at y = −16: the jet ran 6 units past the top edge. |
| `aw-jet`, `aw-loop`, `aw-symbol`, `aw-trails`, `aw-avatar` | `avioweave-jet-white`, `-loop-reverse`, `-symbol-reverse`, `-trails`, `-avatar` | Names say which background they need. |
| (new) | `avioweave-lockup-reverse/positive.svg` | Lewis's rounded icon beside the ZIP's wordmark. |
| `01-Logos/*.png` | `logos/png/*.png` | Re-rendered from the cleaned SVGs with resvg (`npm run build`); `npm run check` proves each PNG is pixel-identical to its SVG. |
| `01-Logos/3D/Jet, Loop, Signature.png` | `logos/3d/avioweave-3d-*.png` | Empty canvas trimmed to a 24 px margin. |
| `01-Logos/3D/Wordmark, Horizontal, Chrome.png` | (replaced in v0.2.0) | The ZIP's 3D lettering was broken: the notch of each "v" was filled in solid and triangle seams showed on the A, v and W faces, and its chrome was dark gray on navy. Cause: the glyph outlines cross themselves at the notch tips (see below), which SVG's nonzero fill hides but three.js triangulation (earcut) fills. Re-rendered from cleaned outlines by the rebuilt studio as `logos/3d/avioweave-3d-wordmark.png`, `-horizontal.png`, `-chrome.png` and `-wordmark-social.png` (`npm run render-3d`). |
| `01-Logos/Web/*` | (left out) | The ZIP's favicons use its redrawn jet. Lewis's icon set is the one in use. |
| `02-Backgrounds/*.svg` | `backgrounds/*.svg` | Empty paths removed; SVGO at 1 decimal (210 KB → 107 KB, mean difference 0.18 of 255). |
| `02-Backgrounds/*.png` | `backgrounds/*.png` | Re-rendered from the SVGs, 128-color palette PNG (650 KB → 185 KB). |
| `hangar.jpg`, `valley.jpg` | same | Re-encoded with mozjpeg at quality 84. |
| `03-Templates/*.png` | `templates/*-proof.jpg` | JPEG proofs. The PSDs (14 MB) are in the v0.1.0 release, not in git. |
| `04-Studio/` | `studio/` | v0.1: unchanged except the header icon, favicons and font paths. v0.2.0: the 3D part is rewritten in `studio/source.js` (three.js r187 bundled with esbuild): live perspective camera with OrbitControls on the preview (the ZIP's version drew a fixed orthographic render with yaw/tilt sliders and had no mouse controls at all), a polished metal floor with a blurred, fading Reflector reflection and a contact shadow, brighter chrome, a Brand metal finish and 1280 × 640 export. The 3D subjects moved from `assets.js` into `studio/shapes.js` with cleaned outlines. |
| `05-Foundations/` | `foundations/` | Colors moved into `tokens.json` (adds the light-background and icon colors); `tokens.css` and `AvioWeave.gpl` are generated from it. ASE copied. Inter subset to Latin WOFF2 (340 KB → 19 KB per weight), OFL kept. |
| `06-Examples/` | (left out) | The 21 original covers already live in each library's repository and on the home page. |
| `index.html` | (replaced) | Replaced by this repository's `index.html`. |
| `AvioWeave-Brand-Guidelines.pdf` | (release asset) | 9.9 MB, 9 pages; its content is on the web page. Attached to the v0.1.0 release only, as a snapshot of the ZIP. It names the ZIP's files (`aw-avatar.png`, `04-Studio/`), uses the ZIP's redrawn jet rather than Lewis's icon, and page 8 shows the broken 3D wordmark. |

## Review notes on the ZIP

- All logo SVGs are real vector paths: the lettering is outlined Inter Bold, no `<text>`, no fonts needed, no
  embedded images. The ZIP's PNGs are exact resvg renders of its SVGs.
- The ZIP's glyph outlines cross themselves: the inner edges of A, v, W (and the e and a bowls) overshoot at the
  notch tips, forming tiny bow-ties. Flat SVG fills look right, but any tool that triangulates or extrudes the
  outline (three.js, Blender, CNC and embroidery software) fills the notch. In v0.2.0 the lettering paths of the
  wordmark, horizontal, stacked and lockup masters and the studio's subjects were run through skia-pathops
  `simplify` (same filled area, non-crossing contours, 2 decimals); their PNGs changed in at most 57 edge pixels.
  `npm test` checks that every 3D glyph triangulates to its outline area and that the counters render see-through.
- The wordmark's letters are scaled 0.0922 wide by 0.098 tall, so Inter Bold is condensed to 94% of its width. It
  reads fine and matches the original covers; it is noted because the guidelines say not to stretch the logo.
- The positive logos use three colors that the ZIP's palette doesn't list (`#0066C9`, `#007CB0`, `#00ABBB`); they are
  now named in `tokens.json` as the "on light" colors.
- The ZIP's jet, symbol and avatar are a redrawing of Lewis's icon (symmetrical jet with square engines, thinner
  ribbons, smaller jet), not the same drawing. Lewis's icon stays the icon.
- The contour maps are generated linework, not elevation data. `valley.jpg` and `hangar.jpg` are AI illustrations;
  the valley's airstrip, hangars, bridge and two farmhouses are invented, not a real place.
