<a href="https://avioweave.github.io/"><img src="https://avioweave.github.io/brand/avioweave-icon-rounded.svg" width="32" alt="AvioWeave"></a>

# AvioWeave brand kit

<img src="icon.svg" width="72" height="72" alt="icon" align="right">


<img src="logos/png/avioweave-lockup-reverse.png" width="480" alt="AvioWeave: the icon beside the wordmark">

The AvioWeave icon, logos, colors, type and backgrounds in one place, with the rules for using them.
Part of the AvioWeave family of small, open-source libraries for flight simulation in the browser.

**See the family together:** [AvioWeave Sim](https://github.com/avioweave/sim) is a browser sim where you drive
and fly a real county (Warren County, Virginia). Live demo: https://avioweave.github.io/sim/
All AvioWeave libraries: https://github.com/avioweave

**Guidelines and downloads:** https://avioweave.github.io/brand-kit/

> Version 0.2.1 is a draft waiting for Lewis's review. The icon is final and already in use; the logo lockups,
> palette names, minimum sizes and the [trademark notice](TRADEMARKS.md) are proposals.

## What's inside

| Folder | Contents |
| --- | --- |
| [`icons/`](icons/) | The AvioWeave icon (Lewis's artwork): SVG square, rounded and mark-only, `favicon.ico`, 16/32 px, apple-touch 180, 192/512, the topographic profile picture and the original artwork. The same files as `https://avioweave.github.io/brand/<file>`. Not MIT: see [TRADEMARKS.md](TRADEMARKS.md). |
| [`logos/svg/`](logos/svg/) | Vector masters: icon lockup, wordmark, horizontal, signature, stacked, loop, trails, jet. Reverse (dark backgrounds), positive (light), photo (white Avio and Sky Weave, for photos), ink and white (one color), and hard-edged limited-palette versions (`-pc16`, `-win16`, `-mono`). |
| [`logos/png/`](logos/png/) | PNG exports of every SVG, 1600 px wide (icons 1024, jet 600), transparent. |
| [`logos/3d/`](logos/3d/) | 3D renders for social art, on a reflective floor (`npm run render-3d` re-renders the wordmark, horizontal and chrome). |
| [`examples/`](examples/) | Worked examples of the limited-color rule, at each display's own resolution: EGA 16 colors, a 4-gray LCD and e-paper (`npm run examples`). |
| [`backgrounds/`](backgrounds/) | Three topographic patterns (dark map and transparent contours), a route overlay, and two illustrated plates. |
| [`foundations/`](foundations/) | `tokens.json`, `tokens.css`, `fonts.css`, GIMP and Adobe swatches, Inter WOFF2 with its license. |
| [`templates/`](templates/) | Proofs of the social preview templates (PSDs in the [release](https://github.com/avioweave/brand-kit/releases/tag/v0.1.0)). |
| [`studio/`](studio/) | Browser tools for social cards and 3D marks (three.js: mouse orbit, blurred floor reflection): https://avioweave.github.io/brand-kit/studio/. Source in `studio/source.js`, bundled by `npm run studio`. |

## The icon

| | | |
| --- | --- | --- |
| <img src="icons/avioweave-icon-rounded.svg" width="96" alt="Rounded icon"> | <img src="icons/avioweave-icon.svg" width="96" alt="Square icon"> | <img src="icons/avioweave-topo-512.jpg" width="96" alt="Topographic profile picture"> |
| `avioweave-icon-rounded.svg` | `avioweave-icon.svg` | `avioweave-topo-512.jpg` |

Every demo copies `favicon.ico`, `favicon-32.png` and `apple-touch-icon.png` next to its page and shows the rounded
icon as a small link to https://avioweave.github.io/. READMEs start with the icon linked to the same page.

## Logos

| On dark | On light |
| --- | --- |
| <img src="logos/png/avioweave-wordmark-reverse.png" width="300" alt="Wordmark, reverse"> | <img src="logos/png/avioweave-wordmark-positive.png" width="300" alt="Wordmark, positive"> |
| <img src="logos/png/avioweave-horizontal-reverse.png" width="300" alt="Horizontal, reverse"> | <img src="logos/png/avioweave-horizontal-positive.png" width="300" alt="Horizontal, positive"> |
| <img src="logos/png/avioweave-signature-reverse.png" width="300" alt="Signature, reverse"> | <img src="logos/png/avioweave-signature-positive.png" width="300" alt="Signature, positive"> |

On photos and illustrations, "Avio" is white and "Weave" is Sky `#00BEF2`, as on every AvioWeave social preview:
use [`avioweave-wordmark-photo`](logos/svg/avioweave-wordmark-photo.svg) or
[`avioweave-lockup-photo`](logos/svg/avioweave-lockup-photo.svg) over a dark part of the picture.

Don't recolor the logos. The only exception is a limited-color display (16 colors, text mode, a fixed-palette
driver): pick the nearest palette color in the same hue family, so the light blue becomes blue `#0000FF`, never red.
On e-paper with only black, white and red or yellow, never use the red or yellow for the blue: use the wordmark in
solid black on white or white on black (hardware makers: choose a display that has blue). The
[guidelines](https://avioweave.github.io/brand-kit/#limited) have the table, worked examples (EGA, a 4-gray LCD,
e-paper) and ready-made files.

(The previews on GitHub sit on whatever background your theme uses; the guidelines page shows each one on the right
background.)

## Colors

| Name | Hex | Use |
| --- | --- | --- |
| Midnight | `#031325` | Main background |
| Abyss | `#010B19` | Behind detailed imagery |
| Azure | `#008FFF` | Lower ribbon, routes |
| Sky | `#00BEF2` | Accent text, the "Weave" in the wordmark |
| Aqua | `#00F2F2` | Upper ribbon, small highlights |
| White | `#FFFFFF` | Titles, the jet |
| Mist | `#B8D4EA` | Secondary text |
| Sun | `#FFB653` | Lighting accent only |

Darker versions for light backgrounds and the icon's own colors are in [`foundations/tokens.json`](foundations/tokens.json).

```html
<link rel="stylesheet" href="https://avioweave.github.io/brand-kit/foundations/fonts.css">
<link rel="stylesheet" href="https://avioweave.github.io/brand-kit/foundations/tokens.css">
<style>body { font-family: var(--aw-font-family); background: var(--aw-midnight); color: var(--aw-white); }</style>
```

## Type

Inter Bold for names and titles, Inter Regular for text. The wordmark is outlined Inter Bold, so it needs no font.

## Building

The PNG exports, `tokens.css` and `AvioWeave.gpl` are generated. After changing an SVG or `tokens.json`:

```sh
npm install
npm run build   # PNGs from the SVGs, tokens.css and AvioWeave.gpl from tokens.json
npm run check   # every PNG matches its SVG, nothing is clipped, links resolve, repo stays under 15 MB, examples are current
npm run examples  # examples/: the limited-color rule applied to EGA, a 4-gray LCD and e-paper
npm run studio  # bundle studio/source.js (three.js) into studio/vendor/studio.js
npm test        # headless Chromium on the GPU: letter counters stay open, mouse orbit works, the floor reflection is blurred
npm run render-3d  # re-render logos/3d/avioweave-3d-{wordmark,horizontal,chrome,wordmark-social}.png
```

`npm test` and `npm run render-3d` need Playwright's Chromium (`npx playwright install chromium`); set
`SWIFTSHADER=1` for `npm test` on a machine without a GPU. Screenshots go to `tests/screenshots/` (not committed).

## Where it came from

The icon is Lewis Moten's own artwork. The rest started as a brand kit Lewis made with ChatGPT from the social
previews of every library; [PROVENANCE.md](PROVENANCE.md) lists what was kept, fixed and left out.

## License

Code, CSS, tokens and scripts: [MIT](LICENSE). The AvioWeave name, icons, logos and artwork are © Lewis Moten,
not MIT: see [TRADEMARKS.md](TRADEMARKS.md) (use them unchanged to refer to AvioWeave; ask before using them for
anything else). The same terms cover the icon set at https://avioweave.github.io/brand/ and the social preview and
banner images of every AvioWeave repository. Inter: SIL Open Font License 1.1. three.js in the studio: MIT.
