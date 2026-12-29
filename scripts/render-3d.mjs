// Render the 3D logo PNGs in logos/3d/ with the studio (headless Chromium, real GPU when present).
//   node scripts/render-3d.mjs            (serves the repo itself on a random local port)
// Each render: transparent background, blurred floor reflection, trimmed to a 24 px margin, palette PNG.
import {chromium} from 'playwright'
import sharp from 'sharp'
import fs from 'node:fs'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const RENDERS = [
 // file, subject, finish, background, export size
 ['avioweave-3d-wordmark.png', 'Wordmark', 'Brand metal', 'Transparent', '1600 × 600'],
 ['avioweave-3d-horizontal.png', 'Horizontal', 'Brand metal', 'Transparent', '1600 × 600'],
 ['avioweave-3d-chrome.png', 'Wordmark', 'Chrome', 'Transparent', '1600 × 600'],
 ['avioweave-3d-wordmark-social.png', 'Wordmark', 'Brand metal', 'Midnight', '1280 × 640']
]
const port = 6600 + Math.floor(Math.random() * 300)
const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', root], {stdio: 'ignore'})
await new Promise(r => setTimeout(r, 800))
const browser = await chromium.launch({headless: true, args: ['--use-angle=vulkan', '--enable-features=Vulkan', '--enable-gpu', '--ignore-gpu-blocklist']})
const page = await browser.newPage({viewport: {width: 1500, height: 1000}})
await page.goto(`http://127.0.0.1:${port}/studio/marks.html`)
await page.waitForFunction(() => window.studio && window.studio.ready, null, {timeout: 90000})
for (const [file, model, finish, bg, res] of RENDERS) {
 const url = await page.evaluate(([model, finish, bg, res]) => {
  const set = (id, v) => { const el = document.getElementById(id); el.value = v; el.oninput && el.oninput() }
  set('model', model); set('finish', finish); set('bg', bg); set('res', res); set('lines', 'Off'); set('blur', '55'); set('size', '92')
  window.studio.render(); document.getElementById('resetview').click(); window.studio.render()
  return document.getElementById('preview').toDataURL()
 }, [model, finish, bg, res])
 let img = sharp(Buffer.from(url.split(',')[1], 'base64'))
 if (bg === 'Transparent') img = sharp(await img.trim({threshold: 0}).toBuffer()).extend({top: 24, bottom: 24, left: 24, right: 24, background: {r: 0, g: 0, b: 0, alpha: 0}})
 const out = path.join(root, 'logos/3d', file)
 await img.png({palette: true, colors: 256, dither: 0.6, compressionLevel: 9, effort: 10}).toFile(out)
 const m = await sharp(out).metadata()
 console.log(`${file}: ${m.width}x${m.height}, ${(fs.statSync(out).size / 1024).toFixed(0)} KB`)
}
await browser.close()
server.kill()
