// Headless GPU test for the 3D studio (npm test; serve the repo first, or set BASE).
//   a) every glyph of the 3D wordmark keeps its counters: hole counts per shape, triangulated area == outline
//      area (a filled notch or counter adds area), and the counters render see-through
//   b) a mouse drag, right-drag and wheel on the preview move the camera (OrbitControls), Reset view restores it
//   c) the floor shows a reflection under the object, and it is blurred (less detail than the object)
// Screenshots go to $SHOTS (default tests/screenshots/, git-ignored).
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const shots = process.env.SHOTS || path.join(root, 'tests/screenshots')
fs.mkdirSync(shots, {recursive: true})
let server, base = process.env.BASE
if (!base) {
 const port = 6190 + Math.floor(Math.random() * 400)
 server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', root], {stdio: 'ignore'})
 base = `http://127.0.0.1:${port}/`
 await new Promise(r => setTimeout(r, 800))
}
const gpu = process.env.SWIFTSHADER ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=vulkan', '--enable-features=Vulkan', '--enable-gpu']
const browser = await chromium.launch({headless: true, args: [...gpu, '--ignore-gpu-blocklist']})
const page = await browser.newPage({viewport: {width: 1500, height: 1000}})
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
let failed = 0
async function test(name, fn) {
 try { await fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message.split('\n').join('\n     ')) }
}
const set = (pairs) => page.evaluate((pairs) => {
 for (const [id, v] of pairs) { const el = document.getElementById(id); el.value = v; el.oninput && el.oninput() }
 window.studio.render()
}, pairs)
async function shot(name) {
 const url = await page.evaluate(() => document.getElementById('preview').toDataURL())
 const f = path.join(shots, name + '.png'); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); return f
}

await page.goto(base + 'studio/marks.html')
await page.waitForFunction(() => window.studio && window.studio.ready, null, {timeout: 90000})
const renderer = await page.evaluate(() => { const gl = window.studio.S.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown' })
console.log('renderer: ' + renderer)

// Expected [holes per shape] for each path, in drawing order.
const GLYPHS = {A: [1], v: [0], i: [0, 0], o: [1], W: [0], e: [1], a: [1]}
const WORD = ['A', 'v', 'i', 'o', 'W', 'e', 'a', 'v', 'e']

await test('a) wordmark glyphs keep their counters (hole counts, triangulated area)', async () => {
 for (const [subject, marks] of [['Wordmark', 0], ['Horizontal', 3]]) {
  const rep = await page.evaluate((id) => window.studio.holeReport(window.studio.shapes[id]), subject)
  assert.equal(rep.length, marks + WORD.length, `${subject}: path count`)
  rep.slice(marks).forEach((p, i) => {
   const g = WORD[i]
   assert.deepEqual(p.shapes.map(s => s.holes), GLYPHS[g], `${subject} "${g}" (#${i}): holes per shape`)
   for (const s of p.shapes) assert.ok(Math.abs(s.triArea - s.polyArea) / s.polyArea < 0.002, `${subject} "${g}": triangles cover ${s.triArea.toFixed(0)} vs outline ${s.polyArea.toFixed(0)} (filled notch or counter)`)
  })
  // The jet, trails and every other subject triangulate without extra area too.
 }
 for (const id of ['Jet', 'Symbol', 'Signature', 'Loop']) {
  const rep = await page.evaluate((id) => window.studio.holeReport(window.studio.shapes[id]), id)
  for (const p of rep) for (const s of p.shapes) assert.ok(Math.abs(s.triArea - s.polyArea) / s.polyArea < 0.002, `${id}: triangles ${s.triArea.toFixed(0)} vs outline ${s.polyArea.toFixed(0)}`)
 }
})

await test('a) counters and notches render see-through (front view, no floor, transparent)', async () => {
 await set([['model', 'Wordmark'], ['bg', 'Transparent'], ['floor', 'Off'], ['res', '2048 × 2048'], ['size', '92']])
 const samples = await page.evaluate(() => {
  const {S, shapes} = window.studio, cam = S.camera, b = S.box, x = S.xform
  const cy = (b.min.y + b.max.y) / 2
  cam.fov = 4 // nearly orthographic, so counter walls don't hide the see-through gap
  const dist = (b.max.x - b.min.x) * 0.62 / Math.tan(2 * Math.PI / 180)
  cam.position.set(0, cy, dist); S.controls.target.set(0, cy, 0); S.controls.update(); cam.updateProjectionMatrix()
  S.controls.enabled = false
  window.studio.render()
  const c = document.getElementById('preview'), g = c.getContext('2d')
  return window.studio.gapPoints(shapes.Wordmark).map(h => {
   const v = cam.position.clone().set(h.x * x.s + x.tx, -h.y * x.s + x.ty, b.max.z).project(cam)
   const px = Math.round((v.x + 1) / 2 * c.width), py = Math.round((1 - v.y) / 2 * c.height)
   const d = g.getImageData(px - 1, py - 1, 3, 3).data
   let a = 0; for (let i = 3; i < d.length; i += 4) a = Math.max(a, d[i])
   return {path: h.path, px, py, alpha: a}
  })
 })
 await shot('a-wordmark-front')
 const per = WORD.map((g, i) => samples.filter(s => s.path === i).length)
 console.log('     see-through samples per glyph', WORD.map((g, i) => g + ':' + per[i]).join(' '))
 for (const [g, i] of [['A', 0], ['v', 1], ['o', 3], ['W', 4], ['e', 5], ['a', 6], ['v', 7], ['e', 8]]) assert.ok(per[i] > 0, `no gap found for "${g}"`)
 for (const s of samples) assert.ok(s.alpha < 10, `"${WORD[s.path]}" is filled at ${s.px},${s.py} (alpha ${s.alpha}); its counter or notch should be open`)
})

await page.goto(base + 'studio/marks.html')
await page.waitForFunction(() => window.studio && window.studio.ready, null, {timeout: 90000})

await test('b) mouse drag rotates, right-drag pans, wheel zooms, Reset view restores', async () => {
 await set([['model', 'Wordmark']])
 const box = await page.locator('#preview').boundingBox()
 const cx = box.x + box.width / 2, cy = box.y + box.height / 2
 const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y).id, [cx, cy])
 assert.equal(hit, 'preview', 'something covers the preview canvas: ' + hit)
 const state = () => page.evaluate(() => { const {S} = window.studio; return {p: S.camera.position.toArray(), t: S.controls.target.toArray(), d: S.camera.position.distanceTo(S.controls.target)} })
 const settle = () => page.waitForTimeout(700)
 const s0 = await state()
 await page.mouse.move(cx, cy); await page.mouse.down()
 for (let i = 1; i <= 12; i++) await page.mouse.move(cx + i * 15, cy + i * 4)
 await page.mouse.up(); await settle()
 const s1 = await state()
 const moved = Math.hypot(...s1.p.map((v, i) => v - s0.p[i]))
 assert.ok(moved > 0.3, `drag did not rotate the camera (moved ${moved.toFixed(3)})`)
 assert.ok(Math.abs(s1.d - s0.d) < 0.05 * s0.d, 'drag changed the distance')
 await page.mouse.move(cx, cy); await page.mouse.down({button: 'right'})
 for (let i = 1; i <= 10; i++) await page.mouse.move(cx + i * 10, cy - i * 6)
 await page.mouse.up({button: 'right'}); await settle()
 const s2 = await state()
 const panned = Math.hypot(...s2.t.map((v, i) => v - s1.t[i]))
 assert.ok(panned > 0.05, `right-drag did not pan (target moved ${panned.toFixed(3)})`)
 await page.mouse.move(cx, cy)
 for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, -200); await page.waitForTimeout(40) }
 await settle()
 const s3 = await state()
 assert.ok(s3.d < s2.d * 0.9, `wheel did not zoom in (${s2.d.toFixed(2)} -> ${s3.d.toFixed(2)})`)
 const frames = await page.evaluate(() => window.studio.frames)
 await shot('b-after-mouse')
 await page.click('#resetview'); await settle()
 const s4 = await state()
 assert.ok(Math.hypot(...s4.p.map((v, i) => v - s0.p[i])) < 0.05, 'Reset view did not restore the camera')
 assert.ok(frames > 5, 'preview did not redraw while dragging')
})

await test('c) the floor reflection exists under the object and is blurred', async () => {
 const measure = (blur) => page.evaluate(async (blur) => {
  const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.oninput && el.oninput() }
  set('bg', 'Midnight'); set('floor', 'Reflective metal'); set('blur', String(blur)); set('res', '1280 × 640')
  window.studio.render()
  const {S} = window.studio, c = document.getElementById('preview'), g = c.getContext('2d'), W = c.width, H = c.height
  const b = S.box
  const corners = []
  for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) corners.push(S.camera.position.clone().set(x, y, z).project(S.camera))
  const sx = corners.map(v => (v.x + 1) / 2 * W), sy = corners.map(v => (1 - v.y) / 2 * H)
  const x0 = Math.max(0, Math.min(...sx)), x1 = Math.min(W, Math.max(...sx))
  const top = Math.max(0, Math.min(...sy)), bottom = Math.min(H, Math.max(...sy))
  const objH = bottom - top
  const region = (ya, yb) => {
   ya = Math.round(ya); yb = Math.round(Math.min(H, yb))
   const d = g.getImageData(Math.round(x0), ya, Math.round(x1 - x0), yb - ya), w = d.width, h = d.height, L = new Float32Array(w * h)
   for (let i = 0; i < w * h; i++) L[i] = 0.2126 * d.data[i * 4] + 0.7152 * d.data[i * 4 + 1] + 0.0722 * d.data[i * 4 + 2]
   let sum = 0, lap = [], lit = 0
   for (let i = 0; i < L.length; i++) { sum += L[i]; if (L[i] > 24) lit++ } // Midnight is L 16
   for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; lap.push(4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w]) }
   const m = lap.reduce((a, v) => a + v, 0) / lap.length
   return {mean: sum / L.length, lit: lit / L.length, lapVar: lap.reduce((a, v) => a + (v - m) ** 2, 0) / lap.length, box: [Math.round(x0), ya, Math.round(x1), yb]}
  }
  // The object spans top..bottom; its reflection lies below the base line.
  return {object: region(top + objH * 0.15, bottom - objH * 0.1), reflection: region(bottom + objH * 0.06, bottom + objH * 0.7)}
 }, blur)
 await set([['model', 'Wordmark'], ['finish', 'Porcelain']])
 await page.click('#resetview'); await page.waitForTimeout(600)
 const sharp = await measure(0)
 await shot('c-reflection-mirror')
 const soft = await measure(60)
 await shot('c-reflection-blurred')
 console.log('     object', JSON.stringify(soft.object), '\n     reflection (blur 60)', JSON.stringify(soft.reflection), '\n     reflection (blur 0)', JSON.stringify(sharp.reflection))
 const bg = 0.2126 * 3 + 0.7152 * 0x13 + 0.0722 * 0x25
 assert.ok(soft.reflection.mean > bg + 6, `reflection region is empty (mean ${soft.reflection.mean.toFixed(1)}, background ${bg.toFixed(1)})`)
 assert.ok(soft.reflection.lit > 0.15, `too few reflected pixels (${(soft.reflection.lit * 100).toFixed(1)}%)`)
 assert.ok(soft.reflection.lapVar < soft.object.lapVar * 0.25, `reflection is not blurred (detail ${soft.reflection.lapVar.toFixed(1)} vs object ${soft.object.lapVar.toFixed(1)})`)
 assert.ok(soft.reflection.lapVar < sharp.reflection.lapVar, `the blur setting has no effect (${soft.reflection.lapVar.toFixed(1)} vs mirror ${sharp.reflection.lapVar.toFixed(1)})`)
})

await test('c) every 3D subject renders with a reflection; card exports 1280 x 640', async () => {
 for (const id of ['Jet', 'Symbol', 'Signature', 'Loop', 'Horizontal', 'Wordmark']) {
  await set([['model', id], ['blur', '60']]); await page.click('#resetview'); await page.waitForTimeout(300)
  await shot('c-marks-' + id.toLowerCase())
 }
 await page.goto(base + 'studio/index.html')
 await page.waitForFunction(() => window.studio && window.studio.ready, null, {timeout: 90000})
 await set([['model', 'Wordmark'], ['finish', 'Brand metal']])
 const size = await page.evaluate(() => [document.getElementById('preview').width, document.getElementById('preview').height])
 assert.deepEqual(size, [1280, 640])
 await shot('c-card-wordmark')
})

await test('no page errors', async () => assert.deepEqual(errors, []))
await browser.close()
if (server) server.kill()
console.log(failed ? `${failed} test(s) failed` : 'all studio tests passed')
process.exit(failed ? 1 : 0)
