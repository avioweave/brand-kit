// AvioWeave Studio: social cards (index.html, data-mode="1") and 3D marks (marks.html, data-mode="0").
// Bundled into vendor/studio.js by `npm run studio` (esbuild). Edit this file, not the bundle.
import * as T from 'three'
import {SVGLoader} from 'three/examples/jsm/loaders/SVGLoader.js'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {shapes} from './shapes.js'

const $ = id => document.getElementById(id), val = id => $(id).value, num = id => Number(val(id))
const card = document.body.dataset.mode === '1'
const canvas = $('preview'), c = canvas.getContext('2d'), imgs = {}
const DEG = Math.PI / 180
let queued = false

function load(s) { return new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = s }) }

// ---------------------------------------------------------------- 3D scene
const S = {renderer: null}

const blurShader = new T.ShaderMaterial({
 uniforms: {tex: {value: null}, dir: {value: new T.Vector2()}},
 vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
 fragmentShader: `uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
 void main(){
  // Clamp each tap: a specular highlight (HDR, far above 1) would otherwise bloom into a white blob.
  vec4 s = min(texture2D(tex, vUv), 1.0) * 0.2270270270;
  s += (min(texture2D(tex, vUv + dir * 1.3846153846), 1.0) + min(texture2D(tex, vUv - dir * 1.3846153846), 1.0)) * 0.3162162162;
  s += (min(texture2D(tex, vUv + dir * 3.2307692308), 1.0) + min(texture2D(tex, vUv - dir * 3.2307692308), 1.0)) * 0.0702702703;
  gl_FragColor = s;
 }`,
 depthTest: false, depthWrite: false
})
const quad = new FullScreenQuad(blurShader)

// Separable gaussian, ping-ponging between two targets. Returns the target holding the result.
function blur(renderer, src, a, b, passes, spread, stretchY = 1) {
 let from = src
 for (let i = 0; i < passes; i++) {
  const k = spread * (1 + i)
  blurShader.uniforms.tex.value = from.texture
  blurShader.uniforms.dir.value.set(k / a.width, 0)
  renderer.setRenderTarget(a); quad.render(renderer)
  blurShader.uniforms.tex.value = a.texture
  blurShader.uniforms.dir.value.set(0, k * stretchY / b.height)
  renderer.setRenderTarget(b); quad.render(renderer)
  from = b
 }
 return b
}

// The floor: a dark brushed-metal plane with a blurred mirror reflection (three.js Reflector render, then a
// gaussian blur that grows with distance from the object and fades out), plus a soft contact shadow.
const FloorShader = {
 name: 'AvioWeaveFloor',
 uniforms: {
  color: {value: new T.Color(0x0b1626)}, tDiffuse: {value: null}, textureMatrix: {value: null},
  tBlur: {value: null}, tShadow: {value: null}, shadowMatrix: {value: new T.Matrix4()},
  center: {value: new T.Vector3()}, halfExt: {value: new T.Vector2(1, 1)}, height: {value: 1},
  radius: {value: 6}, strength: {value: 0.6}, blurAmount: {value: 0.6}, texel: {value: new T.Vector2(1 / 512, 1 / 512)},
  res: {value: new T.Vector2(1, 1)}, opacity: {value: 0.94}
 },
 vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
 #include <common>
 #include <logdepthbuf_pars_vertex>
 void main(){
  vUv = textureMatrix * vec4(position, 1.0);
  vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
  #include <logdepthbuf_vertex>
 }`,
 fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform sampler2D tBlur; uniform sampler2D tShadow;
 uniform mat4 shadowMatrix; uniform vec3 center; uniform vec2 halfExt; uniform float height, radius, strength, blurAmount, opacity;
 uniform vec2 texel; uniform vec2 res;
 varying vec4 vUv; varying vec3 vWorld;
 #include <common>
 #include <logdepthbuf_pars_fragment>
 float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
 void main(){
  #include <logdepthbuf_fragment>
  vec2 uv = vUv.xy / vUv.w;
  vec2 rel = vWorld.xz - center.xz;
  float dist = length(max(abs(rel) - halfExt, 0.0));            // distance from the object's footprint
  float t = clamp(dist / max(height, 1e-3), 0.0, 1.0);
  // Blurred reflection: wider taps farther from the contact line, stretched along the view (brushed metal).
  vec4 sharp = min(texture2D(tDiffuse, uv), 1.0);
  vec4 soft = vec4(0.0);
  float r = 6.0 * (0.4 + 1.8 * t);
  for (int i = 0; i < 12; i++) {
   float a = float(i) * 2.39996;
   float rr = r * sqrt((float(i) + 0.5) / 12.0);
   soft += texture2D(tBlur, uv + vec2(cos(a), sin(a) * 1.8) * rr * texel);
  }
  soft /= 12.0;
  vec4 refl = mix(sharp, soft, clamp(blurAmount * (0.55 + t), 0.0, 1.0));
  vec3 V = normalize(cameraPosition - vWorld);
  float f = 1.0 - clamp(V.y, 0.0, 1.0);
  float fres = 0.55 + 0.45 * f * f * f;
  float fade = exp(-1.6 * t) * strength * fres;
  // Contact shadow from the up-looking depth render.
  vec4 sp = shadowMatrix * vec4(vWorld, 1.0);
  vec2 suv = sp.xy / sp.w * 0.5 + 0.5;
  float inside = step(0.0, suv.x) * step(suv.x, 1.0) * step(0.0, suv.y) * step(suv.y, 1.0);
  float sh = clamp(texture2D(tShadow, suv).a * inside, 0.0, 1.0);
  // Brushed streaks and a soft spotlight pool so the floor reads as metal, not paint.
  float streak = h21(vec2(floor(vWorld.z * 160.0), floor(vWorld.x * 2.5)));
  float pool = 1.0 + 0.6 * exp(-dot(rel, rel) / (radius * radius * 0.08));
  vec3 base = color * pool * (0.88 + 0.24 * streak);
  // Coverage: fade out with distance and before the image edge, so a card background shows through.
  vec2 sc = gl_FragCoord.xy / res;
  float edge = smoothstep(0.0, 0.1, sc.x) * smoothstep(0.0, 0.1, 1.0 - sc.x) * smoothstep(0.0, 0.08, sc.y) * smoothstep(0.0, 0.12, 1.0 - sc.y);
  float fall = 1.0 - smoothstep(radius * 0.15, radius, length(rel));
  float cover = opacity * fall * fall * edge;
  float ra = clamp(refl.a * fade * edge, 0.0, 1.0);
  float sa = sh * 0.85 * edge;
  vec3 P = base * cover * (1.0 - sh * 0.9) + refl.rgb * fade * edge;   // premultiplied
  float A = 1.0 - (1.0 - cover) * (1.0 - ra) * (1.0 - sa);
  gl_FragColor = vec4(P / max(A, 1e-4), A);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`
}

function init() {
 try {
  const r = new T.WebGLRenderer({alpha: true, antialias: true, preserveDrawingBuffer: true})
  r.setClearColor(0x000000, 0)
  r.toneMapping = T.NeutralToneMapping
  r.toneMappingExposure = 1.0
  S.renderer = r
 } catch { S.renderer = null; return }
 const r = S.renderer
 S.scene = new T.Scene()
 S.scene.environment = new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture
 S.scene.environmentIntensity = 1.1
 S.camera = new T.PerspectiveCamera(30, 2, 0.05, 200)
 S.key = new T.DirectionalLight(0xffffff, 2.2)
 S.rim = new T.DirectionalLight(0x9fd8ff, 1.4)
 S.scene.add(S.key, S.rim, new T.HemisphereLight(0xdcefff, 0x0b2240, 0.55))
 // Controls listen on the visible preview canvas; the WebGL canvas is drawn into it.
 S.controls = new OrbitControls(S.camera, canvas)
 Object.assign(S.controls, {enableDamping: true, dampingFactor: 0.12, screenSpacePanning: true, maxPolarAngle: Math.PI / 2 - 0.03, zoomSpeed: 0.9})
 S.controls.addEventListener('change', request)
 canvas.style.cursor = 'grab'
 canvas.addEventListener('pointerdown', () => canvas.style.cursor = 'grabbing')
 addEventListener('pointerup', () => canvas.style.cursor = 'grab')
 // Floor
 S.floor = new Reflector(new T.PlaneGeometry(40, 40), {shader: FloorShader, color: 0x0b1626, textureWidth: 512, textureHeight: 512, clipBias: 0.002, multisample: 4})
 S.floor.rotation.x = -Math.PI / 2
 S.floor.material.transparent = true
 S.floor.material.depthWrite = false
 S.floor.renderOrder = -1
 const rt = () => new T.WebGLRenderTarget(256, 256, {type: T.HalfFloatType})
 S.blurA = rt(); S.blurB = rt()
 S.floor.material.uniforms.tBlur.value = S.blurB.texture
 const reflect = S.floor.onBeforeRender
 S.floor.onBeforeRender = function (renderer, scene, camera, ...rest) {
  reflect.call(this, renderer, scene, camera, ...rest)
  const cur = renderer.getRenderTarget()
  blur(renderer, this.getRenderTarget(), S.blurA, S.blurB, 2, 1.0 + 2.5 * this.material.uniforms.blurAmount.value)
  renderer.setRenderTarget(cur)
 }
 S.scene.add(S.floor)
 // Contact shadow: render the object's underside from the floor, looking up, with darkness = closeness.
 S.shadowA = rt(); S.shadowB = rt(); S.shadowC = rt()
 S.shadowCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 0.6)
 S.shadowMat = new T.ShaderMaterial({
  vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'void main(){ float k = 1.0 - clamp(gl_FragCoord.z, 0.0, 1.0); gl_FragColor = vec4(0.0, 0.0, 0.0, k * k); }',
  side: T.DoubleSide
 })
 S.floor.material.uniforms.tShadow.value = S.shadowB.texture
}

const FINISH = {
 'Brand metal': (col) => [{color: col, metalness: 0.7, roughness: 0.24}, {color: col.clone().multiplyScalar(0.75), metalness: 0.85, roughness: 0.3}],
 Porcelain: (col) => [{color: col, metalness: 0.08, roughness: 0.32}, {color: new T.Color(0x0a68a4), metalness: 0.6, roughness: 0.28}],
 Chrome: () => [{color: new T.Color(0xf4f8fc), metalness: 1, roughness: 0.16, envMapIntensity: 2.6}, {color: new T.Color(0xcfe2f2), metalness: 1, roughness: 0.2, envMapIntensity: 2.4}],
 Cobalt: () => [{color: new T.Color(0x008fff), metalness: 0.6, roughness: 0.3}, {color: new T.Color(0x0a68a4), metalness: 0.62, roughness: 0.28}],
 Graphite: () => [{color: new T.Color(0x52657e), metalness: 0.6, roughness: 0.34}, {color: new T.Color(0x2a3a50), metalness: 0.62, roughness: 0.3}]
}

// Build the subject from its SVG. ShapePath.toShapes (fill-rule winding) pairs each counter (the inside of A, o, e, a) with
// its outline as a hole, so ExtrudeGeometry leaves it open. shapes.js holds outlines without self-crossings.
function buildSubject(id, finish, depth) {
 if (S.group) {
  S.scene.remove(S.group)
  S.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.forEach(m => m.dispose()) } })
 }
 const svg = new SVGLoader().parse(shapes[id])
 const raw = new T.Group()
 const geos = svg.paths.map(p => [p, p.toShapes()])
 const box2 = new T.Box2()
 geos.forEach(([, ss]) => ss.forEach(s => s.getPoints(8).forEach(v => box2.expandByPoint(v))))
 const sz = box2.getSize(new T.Vector2()), s = Math.min(4 / sz.x, 2.2 / sz.y) // fit 4 x 2.2 world units
 const d = depth * 0.0225 / s, bevel = 0.012 / s
 geos.forEach(([p, ss], i) => {
  const geo = new T.ExtrudeGeometry(ss, {depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.5, bevelSegments: 3, curveSegments: 14})
  geo.rotateX(Math.PI) // SVG y points down; a rotation (not a mirror) keeps the winding and extrudes backward
  geo.scale(s, s, s)
  geo.translate(0, 0, i * 0.004)
  const [cap, side] = FINISH[finish](p.color.clone())
  raw.add(new T.Mesh(geo, [new T.MeshStandardMaterial(cap), new T.MeshStandardMaterial(side)]))
 })
 const box = new T.Box3().setFromObject(raw), ctr = box.getCenter(new T.Vector3())
 raw.children.forEach(m => m.geometry.translate(-ctr.x, -box.min.y + 0.002, -ctr.z))
 S.group = raw
 S.xform = {s, tx: -ctr.x, ty: -box.min.y + 0.002, tz: -ctr.z}
 S.scene.add(raw)
 S.box = new T.Box3().setFromObject(raw)
 S.shadowDirty = true
}

function frame(w, h) {
 // Default view: slightly above the floor, turned like the kit's renders.
 const size = S.box.getSize(new T.Vector3()), cam = S.camera
 cam.aspect = w / h
 const tan = Math.tan(cam.fov * DEG / 2)
 const fit = Math.max(size.y * 1.6 / 2 / tan, size.x * 1.4 / 2 / (tan * cam.aspect))
 const target = new T.Vector3(0, size.y * 0.32, 0)
 const az = (size.x > size.y * 2.5 ? -15 : -21) * DEG, el = 9 * DEG
 cam.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(fit).add(target)
 cam.updateProjectionMatrix()
 S.controls.target.copy(target)
 S.controls.minDistance = fit * 0.25
 S.controls.maxDistance = fit * 4
 S.controls.update()
 S.controls.saveState()
}

function updateShadow() {
 const r = S.renderer, b = S.box, pad = 0.45
 const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2
 const hx = (b.max.x - b.min.x) / 2 + pad, hz = (b.max.z - b.min.z) / 2 + pad
 const cam = S.shadowCam
 Object.assign(cam, {left: -hx, right: hx, top: hz, bottom: -hz, near: 0, far: Math.min(0.9, (b.max.y - b.min.y) * 0.6 + 0.1)})
 cam.position.set(cx, 0, cz); cam.up.set(0, 0, -1); cam.lookAt(cx, 1, cz)
 cam.updateProjectionMatrix(); cam.updateMatrixWorld()
 S.floor.material.uniforms.shadowMatrix.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
 const vis = S.floor.visible
 S.floor.visible = false
 S.scene.overrideMaterial = S.shadowMat
 r.setRenderTarget(S.shadowA); r.clear(); r.render(S.scene, cam)
 S.scene.overrideMaterial = null
 S.floor.visible = vis
 blur(r, S.shadowA, S.shadowC, S.shadowB, 3, 1.2)
 r.setRenderTarget(null)
 S.shadowDirty = false
}

let cacheKey = '', lastSize = ''
function subject(w, h) {
 const id = val('model'), finish = val('finish')
 if (!S.renderer || !shapes[id]) return
 w = Math.round(w); h = Math.round(h)
 const key = [id, finish, num('depth')].join()
 if (key !== cacheKey) {
  const keepView = cacheKey && cacheKey.split(',')[0] === id
  const pos = S.camera.position.clone(), tgt = S.controls.target.clone()
  buildSubject(id, finish, num('depth'))
  frame(w, h)
  if (keepView) { S.camera.position.copy(pos); S.controls.target.copy(tgt); S.controls.update() }
  cacheKey = key; lastSize = w + 'x' + h
 }
 if (lastSize !== w + 'x' + h) { S.camera.aspect = w / h; lastSize = w + 'x' + h }
 const r = S.renderer
 if (r.domElement.width !== w || r.domElement.height !== h) r.setSize(w, h, false)
 const rw = Math.max(64, w >> 1), rh = Math.max(64, h >> 1)
 const rt = S.floor.getRenderTarget()
 if (rt.width !== rw || rt.height !== rh) { rt.setSize(rw, rh); S.blurA.setSize(rw >> 1, rh >> 1); S.blurB.setSize(rw >> 1, rh >> 1) }
 const u = S.floor.material.uniforms, b = S.box
 u.center.value.set((b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2)
 u.halfExt.value.set((b.max.x - b.min.x) / 2, (b.max.z - b.min.z) / 2)
 u.height.value = b.max.y - b.min.y
 u.radius.value = Math.max(b.max.x - b.min.x, 3) * 1.1
 u.blurAmount.value = num('blur') / 100
 u.texel.value.set(1 / (rw >> 1), 1 / (rh >> 1))
 u.res.value.set(w, h)
 S.floor.visible = val('floor') !== 'Off'
 const clear = val('bg') === 'Transparent'
 u.opacity.value = clear ? 0 : 0.94 // transparent exports keep only the reflection and shadow
 u.strength.value = clear ? 1.0 : 0.8 // with no floor behind it, a stronger reflection reads the same
 S.camera.zoom = num('size') / (card ? 86 : 92)
 S.camera.updateProjectionMatrix()
 const a = num('light') * DEG
 S.key.position.set(Math.sin(a) * 6, 5, Math.cos(a) * 6)
 S.rim.position.set(-Math.sin(a) * 5, 3, -Math.cos(a) * 5)
 if (S.shadowDirty) updateShadow()
 r.setRenderTarget(null)
 r.render(S.scene, S.camera)
 return r.domElement
}

// ---------------------------------------------------------------- 2D composition
function render() {
 queued = false
 const moving = S.controls ? S.controls.update() : false
 const [W, H] = val('res').split(' × ').map(Number); canvas.width = W; canvas.height = H
 const w = card ? 1280 : W, h = w * H / W; c.setTransform(W / w, 0, 0, W / w, 0, 0)
 const bg = val('bg'), m = val('model'), lines = val('lines')
 $('bgfile').hidden = bg !== 'Custom'; $('upfile').hidden = m !== 'Upload'
 const is3d = !!S.renderer && !!shapes[m]
 $('effects').hidden = !is3d; $('resetview').hidden = !is3d
 if (bg !== 'Transparent') {
  c.fillStyle = '#031325'; c.fillRect(0, 0, w, h)
  const b = imgs[bg.toLowerCase()]
  if (b) { const s = Math.max(w / b.width, h / b.height); c.drawImage(b, (w - b.width * s) / 2, (h - b.height * s) / 2, b.width * s, b.height * s) }
  if (card) { const fade = c.createLinearGradient(0, 0, 850, 0); fade.addColorStop(0, '#011022'); fade.addColorStop(.5, '#021325f5'); fade.addColorStop(1, '#03132500'); c.fillStyle = fade; c.fillRect(0, 0, 850, h) }
  if (lines !== 'Off') { c.globalAlpha = num('alpha') / 100; c.drawImage(imgs['contours-' + lines.toLowerCase()], 0, 0, w, h); if (card) c.drawImage(imgs.routes, 0, 0, w, h); c.globalAlpha = 1 }
 }
 const ox = w * num('x') / 100, oy = h * num('y') / 100
 if (is3d) {
  // The 3D view fills its whole area (the right half of a card); Size is camera zoom, so the floor is never cut off.
  const out = subject(card ? W / 2 : W, H)
  if (out) c.drawImage(out, (card ? w / 2 : 0) + ox, oy, card ? w / 2 : w, h)
 } else {
  const ob = m === 'Upload' ? imgs.upload : imgs[m]
  const factor = num('size') / 100, sw = card ? 640 : w
  if (ob) { const scale = Math.min(sw / ob.width, h / ob.height) * factor, dx = scale * ob.width, dy = scale * ob.height; c.drawImage(ob, (card ? 944 : w / 2) + ox - dx / 2, h / 2 + oy - dy / 2, dx, dy) }
 }
 if (card) {
  c.drawImage(imgs['aw-signature-reverse'], 0, 16, 500, 206)
  c.drawImage(imgs['aw-wordmark-reverse'], 45, 236, 438, 83)
  for (let [s, y, sz, clr] of [[val('title'), 369, 51, 'white'], [val('tag'), 420, 28, '#00D9FA']]) {
   do { c.font = '700 ' + sz-- + 'px Inter,Arial' } while (c.measureText(s).width > 510 && sz > 10)
   c.fillStyle = clr; c.fillText(s, 48, y, 510)
  }
 }
 $('info').textContent = val('res') + ' px  /  PNG' + (is3d ? '  ·  drag to turn, right-drag to pan, wheel to zoom' : '') + (!S.renderer ? ' · Flat mode (WebGL unavailable)' : '') + (m === 'Upload' && !imgs.upload ? ' · Choose an image' : '')
 S.frames = (S.frames || 0) + 1
 if (moving) request()
}
function request() { if (!queued) { queued = true; requestAnimationFrame(render) } }

// ---------------------------------------------------------------- test hooks
function holeReport(svgText) {
 const svg = new SVGLoader().parse(svgText)
 return svg.paths.map(p => ({
  color: '#' + p.color.getHexString(),
  shapes: p.toShapes().map(s => {
   const pts = s.extractPoints(12)
   const tri = T.ShapeUtils.triangulateShape(pts.shape, pts.holes) // drops repeated end points in place
   const all = pts.shape.concat(...pts.holes)
   let triArea = 0
   for (const [a, b, q] of tri) triArea += Math.abs((all[b].x - all[a].x) * (all[q].y - all[a].y) - (all[q].x - all[a].x) * (all[b].y - all[a].y)) / 2
   const polyArea = Math.abs(T.ShapeUtils.area(pts.shape)) - pts.holes.reduce((t, hh) => t + Math.abs(T.ShapeUtils.area(hh)), 0)
   return {holes: s.holes.length, triArea, polyArea}
  })
 }))
}

// Points that must stay see-through: gaps between filled runs (counters, notches, the space between letters)
// along scan lines every 10 % of each shape's height (clear 3.5 % above and below), in SVG coordinates.
function gapPoints(svgText) {
 const inPoly = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c } return c }
 const out = []
 new SVGLoader().parse(svgText).paths.forEach((path, pi) => path.toShapes().forEach(sh => {
  const pts = sh.extractPoints(16), box = new T.Box2().setFromPoints(pts.shape), w = box.max.x - box.min.x, h = box.max.y - box.min.y
  const inside = q => inPoly(q, pts.shape) && !pts.holes.some(hh => inPoly(q, hh))
  for (let f = 0.1; f < 0.95; f += 0.1) {
   const y = box.min.y + h * f, n = 400, runs = []
   let prev = null
   for (let k = 0; k <= n; k++) { const x = box.min.x + w * k / n, v = inside(new T.Vector2(x, y)); if (v !== prev) { runs.push({v, a: x, b: x}); prev = v } else runs[runs.length - 1].b = x }
   runs.forEach((r, k) => { const mx = (r.a + r.b) / 2, clear = [-1, 1].every(sg => !inside(new T.Vector2(mx, y + sg * h * 0.035)))
   if (!r.v && k > 0 && k < runs.length - 1 && r.b - r.a > w * 0.06 && clear) out.push({path: pi, x: mx, y, width: r.b - r.a}) })
  }
 }))
 return out
}

async function start() {
 const entries = Object.entries({...window.art, ...Object.fromEntries(Object.entries(shapes).map(([k, v]) => [k, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(v)]))})
 await Promise.all(entries.map(async ([k, v]) => imgs[k] = await load(v)))
 await document.fonts.load('700 51px Inter'); init()
 document.querySelectorAll('select,input').forEach(u => {
  if (u.type === 'file') { u.onchange = async () => { if (!u.files.length) return; const url = URL.createObjectURL(u.files[0]); try { imgs[u.id === 'file' ? 'upload' : 'custom'] = await load(url); request() } catch { $('info').textContent = 'Choose a valid image file.' } finally { URL.revokeObjectURL(url) } }; return }
  u.oninput = () => { if (u.type === 'range') u.previousElementSibling.value = u.value; request() }; u.oninput()
 })
 $('save').onclick = () => { render(); const a = document.createElement('a'); a.href = canvas.toDataURL(); a.download = 'AvioWeave-' + (card ? val('title') : val('model')).replace(/[^a-z0-9-]/gi, '-') + '.png'; a.click() }
 $('reset').onclick = () => location.reload()
 $('resetview').onclick = () => { if (S.controls) { S.controls.reset(); request() } }
 render()
 window.studio = {S, shapes, holeReport, gapPoints, render, get frames() { return S.frames }, ready: true}
}
start().catch(e => { $('info').textContent = 'Cannot load studio. Keep the extracted folders together.'; console.error(e) })
