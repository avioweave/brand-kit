// Worked examples for the limited-color rule (guidelines #limited): the wordmark on a 16-color EGA screen, a
// 4-gray LCD and e-paper panels, rendered at each display's own resolution with hard edges.
//   npm run examples          -> examples/*.png and examples/mappings.json
//   node scripts/examples.mjs --check  -> fail if a file is missing or out of date
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = (...a) => path.join(root, ...a);
const check = process.argv.includes('--check');

// ---- Color math: sRGB -> CIE Lab (D65), LCh hue, CIEDE2000 ----
const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function lab(h) {
  const [r, g, b] = hex(h).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const X = (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047;
  const Y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
  const Z = (0.0193339 * r + 0.1191920 * g + 0.9503041 * b) / 1.08883;
  const f = (t) => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const deg = (r) => r * 180 / Math.PI, rad = (d) => d * Math.PI / 180;
const chroma = ([, a, b]) => Math.hypot(a, b);
const hue = ([, a, b]) => (deg(Math.atan2(b, a)) + 360) % 360;
const hueDiff = (x, y) => { const d = Math.abs(x - y) % 360; return d > 180 ? 360 - d : d; };
function de2000(c1, c2) {
  const [L1, a1, b1] = c1, [L2, a2, b2] = c2;
  const Cb = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = a1 * (1 + G), a2p = a2 * (1 + G);
  const C1 = Math.hypot(a1p, b1), C2 = Math.hypot(a2p, b2);
  const h1 = C1 ? (deg(Math.atan2(b1, a1p)) + 360) % 360 : 0, h2 = C2 ? (deg(Math.atan2(b2, a2p)) + 360) % 360 : 0;
  const dL = L2 - L1, dC = C2 - C1;
  let dh = 0; if (C1 * C2) { dh = h2 - h1; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(C1 * C2) * Math.sin(rad(dh / 2));
  const Lb = (L1 + L2) / 2, Cbp = (C1 + C2) / 2;
  let hb = h1 + h2; if (C1 * C2) { hb = Math.abs(h1 - h2) > 180 ? (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2 : (h1 + h2) / 2; }
  const T = 1 - 0.17 * Math.cos(rad(hb - 30)) + 0.24 * Math.cos(rad(2 * hb)) + 0.32 * Math.cos(rad(3 * hb + 6)) - 0.20 * Math.cos(rad(4 * hb - 63));
  const SL = 1 + 0.015 * (Lb - 50) ** 2 / Math.sqrt(20 + (Lb - 50) ** 2), SC = 1 + 0.045 * Cbp, SH = 1 + 0.015 * Cbp * T;
  const RT = -2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7)) * Math.sin(rad(60 * Math.exp(-(((hb - 275) / 25) ** 2))));
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH));
}
// Near-black, near-white and gray colors form one neutral family (Midnight and the icon navy count as black).
const neutral = (c) => chroma(c) < 10 || c[0] < 12 || c[0] > 95;

// The guidelines' rule. Returns { to, step } where step says which branch picked the color.
function nearest(from, palette) {
  const f = lab(from);
  const cands = palette.map(h => ({ h, c: lab(h) }));
  const best = (list, key) => list.slice().sort((x, y) => {
    const d = key(x) - key(y);
    if (Math.abs(d) >= 1 || neutral(f)) return d;
    return hueDiff(hue(x.c), hue(f)) - hueDiff(hue(y.c), hue(f)); // within 1 unit: smaller hue difference wins
  })[0];
  if (neutral(f)) return { to: best(cands.filter(x => neutral(x.c)), x => de2000(f, x.c)).h, step: 'neutral' };
  const chromatic = cands.filter(x => !neutral(x.c));
  for (const [limit, step] of [[45, 'hue'], [90, 'wide']]) {
    const fam = chromatic.filter(x => hueDiff(hue(x.c), hue(f)) <= limit);
    if (fam.length) return { to: best(fam, x => de2000(f, x.c)).h, step };
  }
  // No color of a related hue: neutrals only, matched on lightness. Never another hue.
  return { to: best(cands.filter(x => neutral(x.c)), x => Math.abs(x.c[0] - f[0])).h, step: 'lightness' };
}

// ---- Palettes ----
const CGA16 = ['#000000', '#0000AA', '#00AA00', '#00AAAA', '#AA0000', '#AA00AA', '#AA5500', '#AAAAAA',
  '#555555', '#5555FF', '#55FF55', '#55FFFF', '#FF5555', '#FF55FF', '#FFFF55', '#FFFFFF'];
const EGA64 = []; for (let i = 0; i < 64; i++) {
  // EGA color byte: bits rgbRGB (secondary r g b = 0x55, primary R G B = 0xAA)
  const ch = (pri, sec) => ((i >> pri & 1) * 0xAA + (i >> sec & 1) * 0x55).toString(16).padStart(2, '0');
  EGA64.push(('#' + ch(2, 5) + ch(1, 4) + ch(0, 3)).toUpperCase());
}
const GRAY4 = ['#000000', '#555555', '#AAAAAA', '#FFFFFF'];
const EPD_BWR = ['#000000', '#FFFFFF', '#FF0000'];
const EPD_BWY = ['#000000', '#FFFFFF', '#FFFF00'];
const EPD_6 = ['#000000', '#FFFFFF', '#FF0000', '#FFFF00', '#00FF00', '#0000FF'];

// ---- Rendering ----
const wordmark = (v) => fs.readFileSync(p('logos/svg', `avioweave-wordmark-${v}.svg`), 'utf8');
// Recolor the two parts (Avio, Weave), stretch to w x h (non-square pixels) and draw with hard edges.
function mark(svg, avio, weave, w, h) {
  let i = 0;
  const s = svg.replace(/fill="[^"]*"/g, () => `fill="${i++ === 0 ? avio : weave}"`)
    .replace(/<svg /, `<svg shape-rendering="crispEdges" preserveAspectRatio="none" `)
    .replace(/ width="\d+" height="\d+"/, ` width="${w}" height="${h}"`);
  return new Resvg(s, { fitTo: { mode: 'original' }, font: { loadSystemFonts: false } }).render().asPng();
}
// screen: { w, h, bands: [{ y, h, bg, svg, avio, weave, mw, aspect }] } -> PNG at native resolution, every pixel
// snapped to the screen's palette.
async function screen({ w, h, palette, bands }) {
  const layers = [];
  const base = Buffer.alloc(w * h * 3);
  for (const b of bands) {
    const [r, g, bl] = hex(b.bg);
    for (let y = b.y; y < b.y + b.h; y++) for (let x = 0; x < w; x++) base.set([r, g, bl], (y * w + x) * 3);
    if (!b.svg) continue;
    const mh = Math.round(b.mw * 190 / 1000 * (b.aspect || 1));
    layers.push({ input: mark(b.svg, b.avio, b.weave, b.mw, mh), left: Math.round((w - b.mw) / 2), top: b.y + Math.round((b.h - mh) / 2) });
  }
  const { data } = await sharp(base, { raw: { width: w, height: h, channels: 3 } }).composite(layers).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const pal = palette.map(hex);
  for (let i = 0; i < data.length; i += 3) {
    let bi = 0, bd = Infinity;
    pal.forEach((c, k) => { const d = (c[0] - data[i]) ** 2 + (c[1] - data[i + 1]) ** 2 + (c[2] - data[i + 2]) ** 2; if (d < bd) { bd = d; bi = k; } });
    data.set(pal[bi], i);
  }
  return sharp(data, { raw: { width: w, height: h, channels: 3 } }).png({ palette: true, colors: Math.max(2, palette.length), dither: 0, compressionLevel: 9, effort: 10 }).toBuffer();
}

const REV = { Midnight: '#031325', Avio: '#FFFFFF', Weave: '#00BEF2' }; // reverse wordmark on Midnight
const POS = { Background: '#FFFFFF', Avio: '#031325', Weave: '#007CB0' }; // positive wordmark on white
const map = (src, palette) => Object.fromEntries(Object.entries(src).map(([k, v]) => [k, { from: v, ...nearest(v, palette) }]));

const mappings = {
  'ega-default': map(REV, CGA16),
  'ega-64': map(REV, EGA64),
  'lcd-4gray-positive': map(POS, GRAY4),
  'lcd-4gray-reverse': map(REV, GRAY4),
  'epaper-bwr': map(POS, EPD_BWR),
  'epaper-bwy': map(POS, EPD_BWY),
  'epaper-6color': map(POS, EPD_6),
};
const m = (k, part) => mappings[k][part].to;

// EGA 640 x 350 shows on a 4:3 monitor, so each pixel is 1.37 times taller than wide: draw the wordmark squashed.
const EGA_ASPECT = 350 / 480;
const rev = wordmark('reverse'), pos = wordmark('positive');
const screens = {
  'ega-default': { w: 640, h: 350, palette: CGA16, bands: [{ y: 0, h: 350, bg: m('ega-default', 'Midnight'), svg: rev, avio: m('ega-default', 'Avio'), weave: m('ega-default', 'Weave'), mw: 420, aspect: EGA_ASPECT }] },
  'ega-64': { w: 640, h: 350, palette: EGA64, bands: [{ y: 0, h: 350, bg: m('ega-64', 'Midnight'), svg: rev, avio: m('ega-64', 'Avio'), weave: m('ega-64', 'Weave'), mw: 420, aspect: EGA_ASPECT }] },
  'lcd-4gray': { w: 160, h: 144, palette: GRAY4, bands: [
    { y: 0, h: 72, bg: m('lcd-4gray-positive', 'Background'), svg: pos, avio: m('lcd-4gray-positive', 'Avio'), weave: m('lcd-4gray-positive', 'Weave'), mw: 136 },
    { y: 72, h: 72, bg: m('lcd-4gray-reverse', 'Midnight'), svg: rev, avio: m('lcd-4gray-reverse', 'Avio'), weave: m('lcd-4gray-reverse', 'Weave'), mw: 136 }] },
  // Black, white and red (or yellow) e-paper: no blue, so the one-color wordmark.
  'epaper-black': { w: 296, h: 128, palette: EPD_BWR, bands: [{ y: 0, h: 128, bg: '#FFFFFF', svg: pos, avio: '#000000', weave: '#000000', mw: 248 }] },
  'epaper-white': { w: 296, h: 128, palette: EPD_BWR, bands: [{ y: 0, h: 128, bg: '#000000', svg: rev, avio: '#FFFFFF', weave: '#FFFFFF', mw: 248 }] },
  'epaper-red-dont': { w: 296, h: 128, palette: EPD_BWR, bands: [{ y: 0, h: 128, bg: '#FFFFFF', svg: pos, avio: '#000000', weave: '#FF0000', mw: 248 }] },
  'epaper-yellow-dont': { w: 296, h: 128, palette: EPD_BWY, bands: [{ y: 0, h: 128, bg: '#000000', svg: rev, avio: '#FFFFFF', weave: '#FFFF00', mw: 248 }] },
  'epaper-6color': { w: 296, h: 128, palette: EPD_6, bands: [{ y: 0, h: 128, bg: m('epaper-6color', 'Background'), svg: pos, avio: m('epaper-6color', 'Avio'), weave: m('epaper-6color', 'Weave'), mw: 248 }] },
};

const failures = [];
fs.mkdirSync(p('examples'), { recursive: true });
const json = JSON.stringify(mappings, null, 2) + '\n';
const jf = p('examples/mappings.json');
if (check) { if (!fs.existsSync(jf) || fs.readFileSync(jf, 'utf8') !== json) failures.push('examples/mappings.json is out of date (npm run examples)'); }
else fs.writeFileSync(jf, json);
for (const [k, v] of Object.entries(mappings)) console.log(k.padEnd(20), Object.entries(v).map(([part, x]) => `${part} ${x.from}->${x.to} (${x.step})`).join(', '));
for (const [name, s] of Object.entries(screens)) {
  const png = await screen(s), out = p('examples', name + '.png');
  if (check) {
    if (!fs.existsSync(out)) { failures.push(`examples/${name}.png missing`); continue; }
    const [a, b] = await Promise.all([png, fs.readFileSync(out)].map(x => sharp(x).removeAlpha().raw().toBuffer()));
    if (!a.equals(b)) failures.push(`examples/${name}.png is out of date (npm run examples)`);
  } else fs.writeFileSync(out, png);
}
if (failures.length) { failures.forEach(f => console.log('  FAIL ' + f)); process.exit(1); }
console.log(check ? 'Examples up to date' : `Wrote ${Object.keys(screens).length} examples`);
