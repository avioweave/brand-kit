// Build and check the AvioWeave brand kit.
//   npm run build   -> PNG exports from the SVG masters, tokens.css and AvioWeave.gpl from tokens.json
//   npm run check   -> re-render every SVG and compare with its PNG, check clipping, links and repo size
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const p = (...a) => path.join(root, ...a);
const check = process.argv.includes('--check');

// Export width in pixels for each logo (default 1600) and the edges where artwork may run off on purpose.
const WIDTH = { 'avioweave-avatar': 1024, 'avioweave-symbol-reverse': 1024, 'avioweave-jet-white': 600 };
const BLEED = (name) => name === 'avioweave-avatar' ? ['top', 'right', 'bottom', 'left']
  : name.startsWith('avioweave-lockup') ? ['top', 'bottom', 'left'] // the icon tile itself
  : /horizontal|signature|stacked|loop|trails|symbol/.test(name) ? ['left'] : [];
const BG_WIDTH = 2560;

const render = (file, width) => new Resvg(fs.readFileSync(file), { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } }).render().asPng();
const raw = async (buf) => sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

async function diff(a, b) {
  const A = await raw(a), B = await raw(b);
  if (A.info.width !== B.info.width || A.info.height !== B.info.height) return { size: `${A.info.width}x${A.info.height} vs ${B.info.width}x${B.info.height}`, mean: Infinity, max: 255 };
  // Compare premultiplied values: fully transparent pixels may carry any color.
  let sum = 0, max = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const aa = A.data[i + 3], ba = B.data[i + 3];
    for (let c = 0; c < 4; c++) {
      const va = c === 3 ? aa : A.data[i + c] * aa / 255, vb = c === 3 ? ba : B.data[i + c] * ba / 255;
      const d = Math.abs(va - vb); sum += d; if (d > max) max = d;
    }
  }
  max = Math.round(max);
  return { mean: sum / A.data.length, max };
}

async function edges(buf) {
  const { data, info } = await raw(buf); const { width: w, height: h } = info;
  const a = (x, y) => data[(y * w + x) * 4 + 3];
  const hit = { top: false, right: false, bottom: false, left: false };
  for (let x = 0; x < w; x++) { if (a(x, 0) > 8) hit.top = true; if (a(x, h - 1) > 8) hit.bottom = true; }
  for (let y = 0; y < h; y++) { if (a(0, y) > 8) hit.left = true; if (a(w - 1, y) > 8) hit.right = true; }
  return Object.keys(hit).filter(k => hit[k]);
}

function tokens() {
  const t = JSON.parse(fs.readFileSync(p('foundations/tokens.json'), 'utf8'));
  const flat = [];
  const walk = (o, pre) => { for (const [k, v] of Object.entries(o)) { if (k.startsWith('$')) continue; if (v.$value !== undefined) flat.push([pre.concat(k), v]); else walk(v, pre.concat(k)); } };
  walk(t, []);
  const cssName = (parts) => '--aw-' + (parts[0] === 'color' ? parts.slice(1) : parts).join('-');
  const val = (v) => Array.isArray(v.$value) ? v.$value.map(f => f.includes(' ') ? `"${f}"` : f).join(', ').replace(/^Inter/, '"Inter"') : v.$value;
  const css = ['/* AvioWeave design tokens. Generated from tokens.json by scripts/build.mjs; edit tokens.json, not this file. */', ':root {']
    .concat(flat.map(([k, v]) => `  ${cssName(k)}: ${val(v)};`))
    .concat(['  --aw-font: var(--aw-font-family);', '}', '']).join('\n');
  const gpl = ['GIMP Palette', 'Name: AvioWeave', 'Columns: 4', '#']
    .concat(flat.filter(([k, v]) => v.$type === 'color').map(([k, v]) => {
      const h = v.$value.slice(1); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
      return `${String(r).padStart(3)} ${String(g).padStart(3)} ${String(b).padStart(3)}\t${k.slice(1).join(' ')}`;
    })).join('\n') + '\n';
  return { css, gpl };
}

const failures = [];
const fail = (m) => { failures.push(m); console.log('  FAIL ' + m); };

// Logos
const logos = fs.readdirSync(p('logos/svg')).filter(f => f.endsWith('.svg')).sort();
console.log(`${check ? 'Checking' : 'Building'} ${logos.length} logos`);
for (const f of logos) {
  const name = f.replace(/\.svg$/, '');
  const png = render(p('logos/svg', f), WIDTH[name] || 1600);
  const out = p('logos/png', name + '.png');
  if (check) {
    if (!fs.existsSync(out)) { fail(`${name}.png missing`); continue; }
    const d = await diff(png, fs.readFileSync(out));
    if (d.size || d.max > 0) fail(`${name}: PNG differs from SVG (${d.size || `mean ${d.mean.toFixed(3)}, max ${d.max}`})`);
  } else {
    fs.writeFileSync(out, png); // resvg's own PNG: re-encoding with sharp rounds faint edge pixels
  }
  const touch = await edges(png), allowed = BLEED(name);
  const bad = touch.filter(e => !allowed.includes(e));
  if (bad.length) fail(`${name}: artwork clipped at ${bad.join(', ')} edge`);
}

// Backgrounds: lossy PNG (palette) exports, so allow a small difference.
const bgs = fs.readdirSync(p('backgrounds')).filter(f => f.endsWith('.svg')).sort();
console.log(`${check ? 'Checking' : 'Building'} ${bgs.length} backgrounds`);
for (const f of bgs) {
  const name = f.replace(/\.svg$/, '');
  const png = render(p('backgrounds', f), BG_WIDTH);
  const out = p('backgrounds', name + '.png');
  if (check) {
    if (!fs.existsSync(out)) { fail(`${name}.png missing`); continue; }
    const d = await diff(png, fs.readFileSync(out));
    if (d.size || d.mean > 1.5) fail(`${name}: PNG differs from SVG (${d.size || `mean ${d.mean.toFixed(3)}`})`);
    else console.log(`  ${name}: mean difference ${d.mean.toFixed(3)} (palette PNG)`);
  } else {
    await sharp(png).png({ palette: true, colors: 128, dither: 0, compressionLevel: 9, effort: 10 }).toFile(out);
  }
}

// Tokens
const { css, gpl } = tokens();
if (check) {
  if (fs.readFileSync(p('foundations/tokens.css'), 'utf8') !== css) fail('foundations/tokens.css is out of date (npm run build)');
  if (fs.readFileSync(p('foundations/AvioWeave.gpl'), 'utf8') !== gpl) fail('foundations/AvioWeave.gpl is out of date (npm run build)');
} else {
  fs.writeFileSync(p('foundations/tokens.css'), css);
  fs.writeFileSync(p('foundations/AvioWeave.gpl'), gpl);
}

if (check) {
  // Every local href/src in index.html and README.md points at a file in the repo.
  for (const doc of ['index.html', 'README.md']) {
    const text = fs.readFileSync(p(doc), 'utf8').replace(/<pre>[\s\S]*?<\/pre>|```[\s\S]*?```/g, '');
    const refs = [...text.matchAll(/(?:href|src)="([^"#?]+)"|\]\(([^)#?\s]+)\)/g)].map(m => m[1] || m[2])
      .filter(u => !/^(https?:|mailto:|data:)/.test(u));
    for (const u of new Set(refs)) {
      if (!fs.existsSync(p(u))) fail(`${doc}: broken link ${u}`);
    }
  }
  // Repository size (tracked files only, ignoring node_modules).
  let total = 0;
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (['.git', 'node_modules', 'screenshots'].includes(e.name)) continue; const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else total += fs.statSync(f).size; } };
  walk(root);
  console.log(`Repository files: ${(total / 1048576).toFixed(2)} MB`);
  if (total > 15 * 1048576) fail('repository is over the 15 MB budget');
  if (failures.length) { console.log(`${failures.length} problem(s)`); process.exit(1); }
  console.log('All checks passed');
}
