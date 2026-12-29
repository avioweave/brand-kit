# AvioWeave name, icons and logos

> **Draft for Lewis's review.** This is the proposed wording; it takes effect when Lewis approves it. Lewis
> decided on 2026-12-29 that the icons and the social preview images follow these terms, not the MIT license.

The AvioWeave name, the AvioWeave icon (the jet and woven ribbons), the wordmark, the logos and the artwork in
`icons/`, `logos/`, `backgrounds/` and `templates/` are © Lewis Moten. All rights are reserved for the marks.

The same terms cover:

- **The icon set** published at https://avioweave.github.io/brand/ (the `brand/` folder of
  [avioweave/avioweave.github.io](https://github.com/avioweave/avioweave.github.io)): the icon SVGs, favicons,
  app icons, the topographic profile picture and the original artwork. They are the same files as `icons/` here.
- **The social preview and banner images** of every AvioWeave repository: each repository's
  `docs/social-preview*.jpg` (its GitHub social preview and README banner), the organization and home page preview
  `brand/social-preview*.jpg` on avioweave.github.io, and copies of them on the home page (`img/`).

These files sit in repositories whose code is MIT licensed, but the MIT license does not cover them.

## What you may do

- Use the name and the unchanged logos **to refer to AvioWeave**: link to a library or demo, write or teach about
  it, list it in a directory, or say that your project works with or is built on an AvioWeave library.
- Copy the icon files into a fork or a copy of an AvioWeave demo, so its favicon and home link keep working.
- Show a repository's social preview image, unchanged, when you link to or write about that repository.
- Use the colors, the design tokens and the CSS (they are MIT, see [LICENSE](LICENSE)).

## What needs permission

- Using the name or logos for your own product, project, package or organization, or in a way that suggests Lewis
  made, sponsors or endorses something he did not.
- Changing the icons or logos (recoloring, redrawing, combining them with another mark) and presenting the result as
  AvioWeave. The one exception is the limited-color rule below.
- Selling merchandise with the marks on it.

Ask by opening an issue in [avioweave/brand-kit](https://github.com/avioweave/brand-kit/issues).

## Recoloring: only on limited-color displays

Recoloring the wordmark, logos or icon is not allowed, except on a display that can't show the brand colors, such as
a 16-color operating system, a text-mode screen, a gray LCD or a display driver with a fixed palette. Colors may only
change where the display can't show them. There, make a reasonable effort to choose the nearest color for each part
and keep its hue: the light blue becomes blue (`#0000FF`), never red (`#FF0000`); on a gray display, the gray of the
nearest lightness.

**E-paper and other displays without blue.** Never substitute red, yellow or any other hue for the blue. For
example, an e-paper panel that shows only black, white and red (or yellow) gets the wordmark in solid black on white
or solid white on black, never a red or yellow "Weave". Hardware makers who want the AvioWeave colors should choose a
display that has blue; otherwise use solid black on white or white on black.

The [guidelines](https://avioweave.github.io/brand-kit/#limited) give the rule, the mapping for the standard
16-color palettes and for 2 colors, worked examples (EGA, a 4-gray LCD, e-paper) and ready-made files.

## Code is separate

Every AvioWeave code repository is MIT licensed. The MIT license gives you rights to the code; it does not give
you rights to the AvioWeave name, icons, logos or social preview images. If you fork a library and change it
substantially, please give your version its own name and icon.

## Third-party material

- Inter: © The Inter Project Authors, SIL Open Font License 1.1 ([foundations/fonts/OFL.txt](foundations/fonts/OFL.txt)).
- three.js in `studio/vendor/`: © three.js authors, MIT ([studio/vendor/THREE-LICENSE.txt](studio/vendor/THREE-LICENSE.txt)).
- The backgrounds and illustrations were generated for AvioWeave and show no real places or people.
