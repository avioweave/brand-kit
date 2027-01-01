# Audit (2027-01-01)

Scope: verify the live Pages demo(s) work with zero console errors, verify real test
coverage, and check whether this repo's icon set is consumed consistently by sibling
repos (dependency vs. independently-copied static file, risking drift).

## Live demos — both clean

- `https://avioweave.github.io/brand-kit/` (guidelines page, Pages source `main:/`) —
  loaded with a script injected via `Page.addScriptToEvaluateOnNewDocument` (captures
  `console.error`, `window.onerror`, `unhandledrejection` from the very first script,
  not just after load) in a real headless Chromium: **zero errors**. Page renders the
  wordmark, the family links, the icon table, colors, type and building instructions.
- `https://avioweave.github.io/brand-kit/studio/` (the three.js social-card / 3D-marks
  tool) — same zero-error check, both the "Social card" and "3D marks" tabs: **zero
  errors**, reflection/orbit render correctly (screenshots taken).
- All referenced assets 200 (favicon, studio page, root page).

## Real test coverage — confirmed, not just claimed

- `npm test` → `node tests/studio.test.mjs`: real headless-Chromium checks (glyph
  counters stay see-through/triangulated, mouse drag/pan/zoom works, floor reflection
  exists and is blurred, 1280×640 card export) — **all passed**, "no page errors"
  reported by the test itself too.
- `npm run check` → `scripts/build.mjs --check && scripts/examples.mjs --check`: every
  PNG matches its SVG (pixel-diff tolerance), repo size under the 15 MB budget, and the
  three `examples/` palettes (EGA, 4-gray LCD, e-paper) are confirmed up to date —
  **all passed**.
- This is genuine verification, not a rubber stamp: the glyph-counter check and the
  palette-mapping checks print real measured numbers (mean pixel difference, per-glyph
  see-through sample counts), not just a pass/fail flag.

## Icon-set consumption across the family — NOT a dependency, and that's mostly fine, with one real documentation gap

Checked `avioweave/interiors`, `avioweave/draft`, and (as a third data point)
`avioweave/buildings` against this repo's own published icon set.

**What's actually happening, confirmed by diffing real files:**

- `brand-kit` is `"private": true` and never published to npm — there is no
  `@avioweave/brand-kit` package for any repo to `npm install`. Consumption is two
  separate, real mechanisms, not one:
  1. **Live URL reference** to the shared master AvioWeave brand icon/wordmark/tokens
     (`https://avioweave.github.io/brand/<file>`, `.../brand-kit/foundations/fonts.css`,
     `.../tokens.css`) — this is the correct "single source of truth" pattern and it
     works: any repo linking these URLs always gets the current file, no copy to drift.
  2. **Each sibling repo has its own independent, repo-specific `icon.svg`** (different
     artwork per repo — e.g. interiors' icon is a floor-plan motif, draft's is a
     clipboard+pencil-ish motif, buildings' is a little building — NOT a copy of
     `brand-kit/icon.svg`) and its own independently-generated `favicon.ico` built from
     that repo-specific SVG. **This is by design, not drift**: confirmed across
     interiors, draft, and buildings, each repo's `icon.svg`/`favicon.ico` intentionally
     differs from brand-kit's and from each other's, and from brand-kit's own — the
     `<title>` inside every one of them literally reads `AvioWeave / <reponame>`. There
     is nothing here for a future brand-kit edit to silently desync, because the files
     were never meant to be identical copies in the first place.
- **The one real gap:** this repo's own README explicitly states the org-wide
  convention as "READMEs start with the icon linked to the same page" (the top-of-file
  `<a href="https://avioweave.github.io/"><img src=".../brand/avioweave-icon-rounded.svg">`
  line). In practice, **none of the three sibling repos checked (interiors, draft,
  buildings) actually has that top link** — this repo (brand-kit) is the only one that
  follows its own stated convention. So either the convention was asserted here without
  ever being rolled out, or it's aspirational/stale. Needs Lewis's call: retrofit the
  top-icon link across sibling repos to match what this README claims, or soften this
  README's wording to "recommended" rather than stating it as the real practice. Not
  fixed here — it's a cross-repo documentation/rollout decision, not a bug local to
  this repo, and touching every sibling repo's README is outside this audit's scope.

## Nothing else found needing a fix

No bugs found in this repo's own code/build/demo during this pass.
