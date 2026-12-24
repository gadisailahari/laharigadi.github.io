// A 3D scene for the hero and one for each project, drawn from simple shapes.
// The page works without this file.
import * as THREE from 'three';
import { EffectComposer } from './vendor/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const $ = id => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp, rand = (a, b) => a + Math.random() * (b - a);
const FONT = '"Familjen Grotesk",Figtree,sans-serif';

/* ---------- materials and shapes ---------- */
const mat = (color, o = {}) => {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.45, envMapIntensity: 0.55, ...o });
};
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
const add = (p, geo, m, x = 0, y = 0, z = 0) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.castShadow = e.receiveShadow = true; p.add(e); return e; };
const group = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
const box = (p, w, h, d, c, x, y, z, r = 0.05) => add(p, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), c.isMaterial ? c : mat(c), x, y, z);
const ball = (p, r, c, x, y, z) => add(p, new THREE.SphereGeometry(r, 24, 18), c.isMaterial ? c : mat(c), x, y, z);
const cyl = (p, r1, r2, h, c, x, y, z, seg = 24) => add(p, new THREE.CylinderGeometry(r1, r2, h, seg), c.isMaterial ? c : mat(c), x, y, z);
const pill = (p, r, len, c, x, y, z) => add(p, new THREE.CapsuleGeometry(r, len, 6, 16), c.isMaterial ? c : mat(c), x, y, z);
const between = (p, a, b, r, c) => { const d = b.clone().sub(a), e = pill(p, r, d.length(), c, 0, 0, 0); e.position.copy(a).add(b).multiplyScalar(0.5); e.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return e; };

// a flat picture or sign drawn on a canvas
function board(p, w, h, draw, x, y, z, { lit = false, px = 160 } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px);
  const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = lit ? new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, transparent: true }) : new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false });
  const mesh = add(p, new THREE.PlaneGeometry(w, h), m, x, y, z); mesh.castShadow = false;
  mesh.paint = (...a) => { g.clearRect(0, 0, c.width, c.height); draw(g, c.width, c.height, ...a); t.needsUpdate = true; };
  mesh.paint(); return mesh;
}
const round = (g, x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
const write = (g, text, x, y, size, color, max = 1e4, align = 'center') => {
  g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.font = `700 ${size}px ${FONT}`;
  while (g.measureText(text).width > max && size > 10) { size -= 2; g.font = `700 ${size}px ${FONT}`; }
  g.fillText(text, x, y);
};
// a floating read-out card: small title, big value
const card = (p, w, h, title, value, color, x, y, z) => board(p, w, h, (g, W, H, v = value, c = color) => {
  round(g, 4, 4, W - 8, H - 8, H * 0.18, '#0c1630ee'); g.strokeStyle = c; g.lineWidth = 6; g.stroke();
  write(g, title, W / 2, H * 0.3, H * 0.2, '#b9cbea', W * 0.86); write(g, v, W / 2, H * 0.67, H * 0.34, '#fff', W * 0.86);
}, x, y, z);

/* ---------- props ---------- */
// origin at the hips; standing feet are at y = -1.2
function person(p, { shirt, pants = 0x22314f, skin = 0xc98e6a, hair = 0x1d120d, long = false, sit = false, x = 0, y = 0, z = 0, turn = 0, s = 1 }) {
  const g = group(p, x, y, z); g.rotation.y = turn; g.scale.setScalar(s);
  pill(g, 0.36, 0.5, shirt, 0, 0.6, 0).scale.z = 0.75;
  cyl(g, 0.11, 0.11, 0.2, skin, 0, 1.18, 0);
  const head = group(g, 0, 1.55, 0); ball(head, 0.34, skin, 0, 0, 0);
  add(head, new THREE.SphereGeometry(0.37, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), mat(hair, { roughness: 0.7 }), 0, 0.03, -0.02).rotation.x = -0.35;
  if (long) pill(head, 0.27, 0.4, mat(hair, { roughness: 0.7 }), 0, -0.2, -0.17).scale.z = 0.65;
  for (const sx of [-0.12, 0.12]) ball(head, 0.04, 0x241008, sx, 0, 0.31);
  add(head, new THREE.TorusGeometry(0.09, 0.018, 8, 16, Math.PI), mat(0x7a2a2a), 0, -0.1, 0.31).rotation.z = Math.PI;
  for (const sx of [-0.19, 0.19]) {
    if (sit) { between(g, V(sx, 0, 0), V(sx, 0, 0.6), 0.15, pants); between(g, V(sx, 0, 0.62), V(sx, -0.75, 0.66), 0.13, pants); }
    else between(g, V(sx, 0, 0), V(sx, -1.02, 0), 0.15, pants);
    box(g, 0.24, 0.14, 0.42, 0x111827, sx, sit ? -0.88 : -1.16, sit ? 0.74 : 0.08, 0.06);
  }
  const arm = (side, elbow, hand) => { const sh = V(side * 0.42, 0.92, 0); between(g, sh, elbow, 0.11, shirt); between(g, elbow, hand, 0.095, skin); ball(g, 0.12, skin, hand.x, hand.y, hand.z); };
  return { g, head, arm };
}
function phone(p, x, y, z, s = 1) {
  const g = group(p, x, y, z); g.scale.setScalar(s);
  box(g, 0.42, 0.78, 0.07, mat(0x111827, { metalness: 0.6, roughness: 0.3 }), 0, 0, 0, 0.1);
  board(g, 0.36, 0.68, (c, W, H) => { round(c, 0, 0, W, H, 10, '#38bdf8'); round(c, W * 0.12, H * 0.2, W * 0.6, H * 0.12, 8, '#fff'); round(c, W * 0.3, H * 0.4, W * 0.58, H * 0.12, 8, '#0b2545'); round(c, W * 0.12, H * 0.6, W * 0.5, H * 0.12, 8, '#fff'); }, 0, 0, 0.04);
  return g;
}
function book(p, w, h, d, color, x, y, z, turn = 0) {
  const g = group(p, x, y, z); g.rotation.y = turn;
  box(g, w, h, d, color, 0, 0, 0, 0.03); box(g, w * 0.96, h * 0.66, d, 0xf3ead2, 0.035, 0, 0.02, 0.01); return g;
}
function openBook(p, x, y, z, s = 1) {
  const g = group(p, x, y, z); g.scale.setScalar(s);
  for (const side of [-1, 1]) {
    const half = group(g); half.rotation.z = side * 0.12;
    box(half, 0.56, 0.05, 0.72, 0x2752c9, side * 0.29, -0.03, 0, 0.02);
    box(half, 0.52, 0.05, 0.68, 0xded6c2, side * 0.28, 0.02, 0, 0.02);
    for (let i = 0; i < 4; i++) box(half, 0.36, 0.006, 0.035, 0x7f8aa3, side * 0.28, 0.05, -0.2 + i * 0.13, 0.002);
  }
  return g;
}
function pencil(p, len, x, y, z, color = 0xffc22e) {
  const g = group(p, x, y, z);
  cyl(g, 0.11, 0.11, len, color, 0, 0, 0, 6);
  cyl(g, 0.115, 0.115, 0.14, mat(0xcfd6e4, { metalness: 0.9, roughness: 0.25 }), 0, len / 2 + 0.06, 0);
  cyl(g, 0.11, 0.11, 0.17, 0xff7f9e, 0, len / 2 + 0.2, 0);
  const tip = cyl(g, 0.11, 0.025, 0.3, 0xe9c79a, 0, -len / 2 - 0.15, 0, 6); tip.castShadow = false;
  add(g, new THREE.ConeGeometry(0.035, 0.1, 6), mat(0x222222), 0, -len / 2 - 0.33, 0).rotation.x = Math.PI;
  return g;
}
function pen(p, len, x, y, z) {
  const g = group(p, x, y, z), body = mat(0x2752c9, { metalness: 0.5, roughness: 0.25 });
  cyl(g, 0.09, 0.09, len, body, 0, 0, 0); add(g, new THREE.ConeGeometry(0.09, 0.26, 16), mat(0xcfd6e4, { metalness: 0.9, roughness: 0.2 }), 0, -len / 2 - 0.13, 0).rotation.x = Math.PI;
  box(g, 0.04, len * 0.5, 0.06, mat(0xcfd6e4, { metalness: 0.9 }), 0.11, len * 0.22, 0); return g;
}
function laptop(p, x, y, z, turn, screen) {
  const g = group(p, x, y, z); g.rotation.y = turn; const alu = mat(0xaeb8c9, { metalness: 0.8, roughness: 0.3 });
  box(g, 1.5, 0.08, 1, alu, 0, 0, 0); box(g, 1.2, 0.01, 0.5, 0x2a3448, 0, 0.05, -0.08);
  const lid = group(g, 0, 0.04, -0.5); lid.rotation.x = -0.2;
  box(lid, 1.5, 1, 0.06, alu, 0, 0.5, 0); const s = board(lid, 1.38, 0.88, screen, 0, 0.5, 0.035); return s;
}
function table(p, w, d, top, x, y, z, h) {
  const g = group(p, x, y, z); box(g, w, 0.14, d, top, 0, 0, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 0.055, 0.045, h, 0x3b465e, sx * (w / 2 - 0.15), -h / 2, sz * (d / 2 - 0.15));
  return g;
}
function heart(p, x, y, z, s) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0.55);
  sh.bezierCurveTo(0, 1.05, -0.95, 1.1, -0.95, 0.35); sh.bezierCurveTo(-0.95, -0.2, -0.3, -0.55, 0, -0.95);
  sh.bezierCurveTo(0.3, -0.55, 0.95, -0.2, 0.95, 0.35); sh.bezierCurveTo(0.95, 1.1, 0, 1.05, 0, 0.55);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelThickness: 0.2, bevelSize: 0.14, bevelSegments: 6, curveSegments: 24 }); g.center();
  const m = add(p, g, mat(0xe8243f, { roughness: 0.25, emissive: 0x70101d }), x, y, z); m.scale.setScalar(s); return m;
}
// a plate of real food: broccoli, tomatoes, carrots, salmon, rice and an avocado half
function plate(p, x, y, z, s) {
  const g = group(p, x, y, z); g.scale.setScalar(s);
  const rim = [[0, 0], [0.75, 0], [1.2, 0.16], [1.24, 0.2], [1.16, 0.22], [0.8, 0.09], [0, 0.07]].map(q => new THREE.Vector2(...q));
  add(g, new THREE.LatheGeometry(rim, 64), mat(0xd9d6d0, { side: THREE.DoubleSide, roughness: 0.2 }));
  const food = group(g, 0, 0.09, 0), leaf = mat(0x2f8f3a, { roughness: 0.8 });
  for (const [bx, bz] of [[-0.55, -0.25], [-0.2, -0.55]]) { cyl(food, 0.08, 0.1, 0.28, 0x9ccc65, bx, 0.14, bz); for (const [a, b, c, r] of [[0, .42, 0, .2], [.16, .33, .03, .15], [-.16, .33, .03, .15], [0, .33, .15, .15], [0, .33, -.14, .15]]) add(food, new THREE.IcosahedronGeometry(r, 2), leaf, bx + a, b, bz + c); }
  for (const [tx, tz, r] of [[0.55, -0.35, 0.2], [0.75, 0.05, 0.17]]) { ball(food, r, mat(0xe0261b, { roughness: 0.2 }), tx, r, tz).scale.y = 0.88; add(food, new THREE.ConeGeometry(0.08, 0.08, 6), leaf, tx, r * 1.95, tz); }
  for (const [cx, cz, a] of [[-0.55, 0.35, 0.5], [-0.3, 0.55, 0.9]]) { const c = add(food, new THREE.ConeGeometry(0.11, 0.7, 18), mat(0xff7a1a), cx, 0.11, cz); c.rotation.set(0, a, Math.PI / 2, 'YXZ'); }
  const fish = group(food, 0.2, 0.12, 0.4); fish.rotation.y = -0.4; box(fish, 0.72, 0.2, 0.42, 0xfa8a62, 0, 0, 0, 0.09); for (let i = -2; i < 3; i++) box(fish, 0.03, 0.02, 0.4, 0xffd2bc, i * 0.13, 0.11, 0, 0.005).rotation.y = 0.3;
  for (let i = 0; i < 110; i++) { const a = rand(0, 6.28), r = Math.sqrt(Math.random()) * 0.3; const e = pill(food, 0.022, 0.05, 0xfffaf0, 0.05 + Math.cos(a) * r, 0.04 + (0.3 - r) * 0.4 + rand(0, 0.03), -0.12 + Math.sin(a) * r); e.rotation.set(1.57, 0, rand(0, 3)); e.castShadow = false; }
  const av = group(food, 0.6, 0.07, 0.42); ball(av, 0.23, 0x2e5d24, 0, 0, 0).scale.set(1, 0.45, 1.3); ball(av, 0.2, 0xd7e56b, 0, 0.04, 0).scale.set(1, 0.4, 1.28); ball(av, 0.08, 0x6b3f1d, 0, 0.11, 0.03);
  return g;
}
function cloudPoints(n, spread, color, size) {
  const pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) pos.set([rand(-spread[0], spread[0]), rand(-spread[1], spread[1]), rand(-spread[2] * 2, -spread[2])], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.7 }));
}

/* ---------- one stage per scene ---------- */
function stage(host, { bg, fov = 32, floor, stars = 250, view }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  const ratio = Math.min(devicePixelRatio, innerWidth < 700 ? 1.25 : 1.6);
  renderer.setPixelRatio(ratio); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement; canvas.setAttribute('aria-hidden', 'true'); host.prepend(canvas);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.04).texture; pm.dispose();
  scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x1a2238, 0.6));
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.35); sun.position.set(-4, 8, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 }); scene.add(sun);
  const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.3); rimLight.position.set(6, 3, -6); scene.add(rimLight);
  scene.add(cloudPoints(stars, [14, 9, 6], 0x9fc4ff, 0.05));
  if (floor != null) {
    const f = add(scene, new THREE.CircleGeometry(7.2, 64), mat(0x101c38, { roughness: 0.6, transparent: true, opacity: 0.92 }), 0, floor, 0); f.rotation.x = -Math.PI / 2; f.castShadow = false;
    for (const r of [7.2, 7.6]) add(scene, new THREE.TorusGeometry(r, 0.02, 8, 140), glow(0x38bdf8, 0.6), 0, floor + 0.01, 0).rotation.x = Math.PI / 2;
  }
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100), composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.45, 1.15)); composer.addPass(new OutputPass());
  const tags = [], label = (text, ...p) => { const e = document.createElement('span'); e.className = 'tag'; e.textContent = text; (view.labels || host).append(e); tags.push({ e, p: V(...p), q: V(0, 0, 0) }); return e; };
  const s = { scene, camera, label, tick() {}, mx: 0, my: 0 };
  let W = 1, H = 1, F = { x: 0, y: 0, w: 1, h: 1 }, on = false, raf = 0, last = 0, t = 0;
  const frame = ms => {
    raf = 0; const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms; if (!calm) t += dt;
    s.tick(t, calm ? 0 : dt);
    view.aim(camera, s, t, F, H);
    camera.updateMatrixWorld();
    for (const g of tags) { g.q.copy(g.p).project(camera); const x = (g.q.x + 1) / 2 * W - F.x, half = g.e.offsetWidth / 2; g.e.style.transform = `translate(${clamp(x, half, F.w - half)}px,${(1 - g.q.y) / 2 * H - F.y}px) translate(-50%,-50%)`; }
    composer.render(); if (on && !calm && !document.hidden) s.draw();
  };
  s.draw = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const size = () => {
    const a = host.getBoundingClientRect(), b = (view.labels || host).getBoundingClientRect(); if (!a.width || !a.height) return;
    W = a.width; H = a.height; F = { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height };
    renderer.setSize(W, H, false); composer.setPixelRatio(ratio); composer.setSize(W, H); camera.aspect = W / H;
    if (view.labels) camera.setViewOffset(W, H, W / 2 - (F.x + F.w / 2), H / 2 - (F.y + F.h / 2), W, H);
    camera.updateProjectionMatrix(); s.draw();
  };
  s.start = () => {
    size(); const ro = new ResizeObserver(size); ro.observe(host); if (view.labels) ro.observe(view.labels);
    new IntersectionObserver(e => { on = e.at(-1).isIntersecting; if (on) s.draw(); }).observe(host);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && on) s.draw(); });
    (view.labels ? window : host).addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); s.mx = view.labels ? e.clientX / innerWidth - 0.5 : (e.clientX - r.left) / r.width - 0.5; s.my = view.labels ? e.clientY / innerHeight - 0.5 : (e.clientY - r.top) / r.height - 0.5; if (calm) s.draw(); }, { passive: true });
  };
  return s;
}
// camera for a project card: looks at (0, cy, 0) and fits a box of the given size
const orbit = (wide, tall, cy, lift) => ({ aim(camera, s, t) {
  const tan = Math.tan(camera.fov * Math.PI / 360), d = Math.max(wide / (2 * tan * camera.aspect), tall / (2 * tan));
  const yaw = s.mx * 0.55 + (calm ? 0 : Math.sin(t * 0.3) * 0.13), el = lift + s.my * 0.15;
  camera.position.set(Math.sin(yaw) * Math.cos(el) * d, cy + Math.sin(el) * d, Math.cos(yaw) * Math.cos(el) * d); camera.lookAt(0, cy, 0);
} });

/* ---------- Pulse & Plate (top of the page) ---------- */
function hero() {
  const header = $('top'), frameBox = $('stage');
  let shake = 0, born = null;
  const s = stage(header, { bg: 0x040814, floor: -2.45, stars: 900, view: { labels: frameBox, aim(camera, s, t, F, H) {
    born ??= t; const intro = calm ? 1 : 1 - (1 - clamp((t - born) / 2.4, 0, 1)) ** 3;
    const tan = Math.tan(camera.fov * Math.PI / 360), d = Math.max(12.8 * H / (2 * tan * F.w), 7.4 * H / (2 * tan * F.h)) * (1 + (1 - intro) * 0.8);
    const yaw = s.mx * 0.3 + (calm ? 0 : Math.sin(t * 0.25) * 0.08) - (1 - intro) * 0.7, el = 0.19 + s.my * 0.1;
    camera.position.set(Math.sin(yaw) * Math.cos(el) * d + rand(-1, 1) * shake * 0.08, Math.sin(el) * d + rand(-1, 1) * shake * 0.08, Math.cos(yaw) * Math.cos(el) * d); camera.lookAt(0, 0, 0);
  } } });
  header.querySelector('canvas').id = 'film';
  const W = s.scene;

  // the AI writes a diet plan on a laptop
  table(W, 2.2, 1.4, 0x8a5a33, -4.5, -1.15, 0, 1.25);
  laptop(W, -4.5, -1.04, 0, 0.35, (g, w, h) => { g.fillStyle = '#0b1630'; g.fillRect(0, 0, w, h); round(g, w * 0.06, h * 0.1, w * 0.22, h * 0.3, 14, '#38bdf8'); write(g, 'AI', w * 0.17, h * 0.26, h * 0.18, '#04101f'); for (let i = 0; i < 5; i++) round(g, w * 0.34, h * (0.14 + i * 0.16), w * (i % 2 ? 0.45 : 0.58), h * 0.07, 6, i ? '#8fb4ee' : '#fff'); });

  // code checks the plan: a shield with a tick or a cross
  const gate = group(W, -0.9, 0.35, 0);
  const sh = new THREE.Shape(); sh.moveTo(0, 1.55); sh.quadraticCurveTo(0.7, 1.2, 1.25, 1.2); sh.lineTo(1.25, 0.1); sh.quadraticCurveTo(1.2, -0.95, 0, -1.55); sh.quadraticCurveTo(-1.2, -0.95, -1.25, 0.1); sh.lineTo(-1.25, 1.2); sh.quadraticCurveTo(-0.7, 1.2, 0, 1.55);
  const shieldMat = mat(0x1d4ed8, { metalness: 0.5, roughness: 0.28 });
  add(gate, new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelThickness: 0.1, bevelSize: 0.09, bevelSegments: 4 }), shieldMat, 0, 0, -0.45);
  const verdict = board(gate, 1.9, 1.9, (g, w, h, ok) => {
    g.lineCap = g.lineJoin = 'round'; g.lineWidth = w * 0.12; g.strokeStyle = '#fff'; g.beginPath();
    if (ok === false) { g.moveTo(w * 0.3, h * 0.3); g.lineTo(w * 0.7, h * 0.7); g.moveTo(w * 0.7, h * 0.3); g.lineTo(w * 0.3, h * 0.7); } else { g.moveTo(w * 0.25, h * 0.52); g.lineTo(w * 0.43, h * 0.7); g.lineTo(w * 0.76, h * 0.33); }
    g.stroke();
  }, 0, 0, -0.08);
  const chips = [['Sodium', '#ffc24b', -2.6, 1.9], ['Protein', '#ff8fa3', -1.4, 2.5], ['Fiber', '#7ee08a', -0.1, 2.5], ['Calories', '#8fd6ff', 1.1, 1.9]].map(([n, c, x, y]) => board(W, 1.05, 0.42, (g, w, h) => { round(g, 2, 2, w - 4, h - 4, h / 2, c); write(g, n, w / 2, h / 2, h * 0.52, '#08122a', w * 0.85); }, x, y, -0.6));

  // the patient, their plate, heart and health numbers
  const patient = person(W, { shirt: 0x14958a, pants: 0x2a3550, long: true, x: 4.75, y: -1.25, z: -0.25, turn: -0.35 });
  patient.arm(-1, V(-0.62, 0.45, 0.2), V(-0.85, 0.3, 0.65)); patient.arm(1, V(0.55, 0.4, 0.05), V(0.55, -0.05, 0.15));
  table(W, 2.6, 1.7, 0x8a5a33, 2.75, -1.15, 0.35, 1.25);
  const dish = plate(W, 2.75, -1.06, 0.35, 0.95);
  const ticker = heart(W, 3.2, 1.25, 0, 0.55);
  const bp = card(W, 1.55, 0.9, 'Blood pressure', '128/82', '#ff6b81', 5.25, 2.05, -0.3);
  card(W, 1.1, 0.82, 'BMI', '24.6', '#7ee08a', 1.75, 0.9, 0);
  const risk = board(W, 1.75, 1.2, (g, w, h) => {
    round(g, 3, 3, w - 6, h - 6, 26, '#0c1630ee'); g.lineWidth = h * 0.11; g.lineCap = 'round';
    [['#7ee08a', 1, 1.33], ['#ffc24b', 1.36, 1.66], ['#ff5470', 1.69, 2]].forEach(([c, a, b]) => { g.strokeStyle = c; g.beginPath(); g.arc(w / 2, h * 0.64, h * 0.42, Math.PI * a, Math.PI * b); g.stroke(); });
    g.strokeStyle = '#fff'; g.lineWidth = h * 0.045; g.beginPath(); g.moveTo(w / 2, h * 0.64); g.lineTo(w / 2 + Math.cos(Math.PI * 1.27) * h * 0.34, h * 0.64 + Math.sin(Math.PI * 1.27) * h * 0.34); g.stroke();
    write(g, 'Hypertension risk 18%', w / 2, h * 0.84, h * 0.13, '#fff', w * 0.9);
  }, 3.55, 2.75, -0.5);

  // fallback: a recipe book of safe, rule-based meals
  const recipes = group(W, 0.55, -2.1, 1.7);
  book(recipes, 1.35, 0.26, 1, 0xc0392b, 0, -0.08, 0, 0.25); book(recipes, 1.2, 0.22, 0.9, 0x1d8a54, 0, 0.17, 0, -0.15); openBook(recipes, 0, 0.37, 0, 0.95);

  // the plan sheet that travels
  const sheet = group(W);
  box(sheet, 0.95, 1.22, 0.05, 0xfdfaf0, 0, 0, 0, 0.02);
  const page = board(sheet, 0.9, 1.16, (g, w, h, ok) => { write(g, 'Diet plan', w / 2, h * 0.12, h * 0.11, '#14213d', w * 0.85); ['Oats and berries', 'Salmon and greens', 'Lentil soup', 'Yogurt and nuts'].forEach((v, i) => write(g, '• ' + v, w * 0.1, h * (0.29 + i * 0.11), h * 0.072, '#3c4a68', w * 0.82, 'left'));
    if (ok != null) { round(g, w * 0.2, h * 0.73, w * 0.6, h * 0.2, 20, ok ? '#17924a' : '#d3164f'); write(g, ok ? 'Passed' : 'Fix it', w / 2, h * 0.83, h * 0.1, '#fff', w * 0.5); } }, 0, 0, 0.032);

  const curve = pts => new THREE.CatmullRomCurve3(pts.map(p => V(...p)));
  const P = {
    in: curve([[-4.4, 0.55, 0.3], [-3.3, 0.9, 0.8], [-2.2, 0.55, 0.9], [-0.9, 0.3, 0.9]]),
    out: curve([[-0.9, 0.3, 0.9], [0.5, 0.9, 1.1], [1.8, 0.7, 1], [2.6, -0.35, 0.8]]),
    retry: curve([[-0.9, 0.3, 0.9], [-1.5, 2.4, 1.3], [-3.2, 2.7, 1], [-4.4, 0.55, 0.3]]),
    drop: curve([[-0.9, 0.3, 0.9], [-1.2, -0.9, 1.6], [-0.4, -1.4, 1.9], [0.55, -1.25, 1.75]]),
    safe: curve([[0.55, -1.25, 1.75], [1.3, -0.2, 1.8], [2.1, 0.2, 1.3], [2.6, -0.35, 0.8]])
  };

  s.label('AI writes a diet plan', -4.5, -2.75, 1);
  s.label('Code checks it', -1.5, -1.65, 1);
  s.label('Patient gets the meal', 3.9, -2.75, 1.2);
  s.label('Safe recipe fallback', 0.55, -2.95, 2.1);
  s.label('Sample readings', 5.25, 1.35, -0.3);

  let run = 0, moving = null, served = 1, to = 1;
  const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
  const state = ok => { verdict.paint(ok); page.paint(ok); shieldMat.color.set(ok === false ? 0xc2123f : ok ? 0x128a45 : 0x1d4ed8); };
  const move = (key, sec) => new Promise(done => { if (calm) { sheet.position.copy(P[key].getPoint(1)); return done(); } moving = { key, sec, t: 0, done }; });
  async function play(fails) {
    const me = ++run, q = fails > 1 ? 0.62 : 1, dead = () => me !== run;
    if (moving) { moving.done(); moving = null; }
    sheet.visible = true; sheet.position.copy(P.in.getPoint(0)); to = calm ? 1 : 0;
    for (let f = 0; f <= fails; f++) {
      state(); await move('in', 1.4 * q); if (dead()) return;
      await wait(550 * q); if (dead()) return;
      const bad = f < fails; state(!bad); shake = bad ? 1 : 0.25; s.draw(); await wait(750 * q); if (dead()) return;
      if (!bad) { await move('out', 1.4); break; }
      if (f === 3) { await move('drop', 1); if (dead()) return; await wait(400); if (dead()) return; state(true); await move('safe', 1.4); break; }
      await move('retry', 1.3 * q); if (dead()) return;
    }
    if (dead()) return;
    sheet.visible = false; to = 1; s.draw(); await wait(1500); if (!dead()) state();
  }
  s.tick = (t, dt) => {
    shake = Math.max(0, shake - dt * 2.2);
    if (moving) { const m = moving; m.t += dt; const k = clamp(m.t / m.sec, 0, 1); sheet.position.copy(P[m.key].getPoint(k * k * (3 - 2 * k))); sheet.rotation.z = m.key === 'retry' ? k * Math.PI * 2 : Math.sin(k * Math.PI) * -0.18; if (k >= 1) { moving = null; m.done(); } }
    const beat = (t * 1.2) % 1; ticker.scale.setScalar(0.55 * (1 + (beat < 0.14 ? Math.sin(beat / 0.14 * Math.PI) * 0.18 : beat > 0.22 && beat < 0.34 ? Math.sin((beat - 0.22) / 0.12 * Math.PI) * 0.1 : 0)));
    ticker.rotation.y = Math.sin(t * 0.8) * 0.45;
    served += (to - served) * (1 - Math.exp(-dt * 5)); dish.children[1].scale.setScalar(Math.max(0.001, served)); dish.children[1].visible = served > 0.02;
    chips.forEach((c, i) => { c.position.y += Math.sin(t * 1.6 + i * 1.7) * dt * 0.12; });
    patient.head.rotation.z = Math.sin(t * 0.9) * 0.05; risk.position.y = 2.75 + Math.sin(t * 1.1) * 0.06; bp.position.y = 2.05 + Math.sin(t * 1.3 + 2) * 0.06;
  };
  sheet.position.copy(P.in.getPoint(0.6)); state();
  frameBox.classList.add('on'); header.classList.add('live'); s.start();
  return play;
}

/* ---------- EduAgent: a classroom ---------- */
function edu(host) {
  const s = stage(host, { bg: 0x081126, floor: -2.3, view: orbit(11.4, 8, 0.25, 0.3) }), W = s.scene;
  // blackboard with a lesson being chalked on it
  box(W, 6.5, 3.6, 0.16, 0x9a6232, 0, 0.9, -2);
  const chalk = board(W, 6.2, 3.3, (g, w, h, k = 1) => {
    g.fillStyle = '#17463a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = g.lineJoin = 'round';
    write(g, 'Lesson: Pythagoras', w / 2, h * 0.13, h * 0.1, '#ffe9a8', w * 0.9);
    const pts = [[0.1, 0.78], [0.1, 0.36], [0.4, 0.78], [0.1, 0.78]], n = clamp(k * 1.8, 0, 1) * 3; g.beginPath(); g.moveTo(pts[0][0] * w, pts[0][1] * h);
    for (let i = 1; i < 4; i++) { const f = clamp(n - i + 1, 0, 1); if (!f) break; g.lineTo((pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f) * w, (pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f) * h); } g.stroke();
    ['a² + b² = c²', '3² + 4² = 5²', '9 + 16 = 25'].forEach((v, i) => { const f = clamp(k * 4 - 1.2 - i * 0.8, 0, 1); if (f) write(g, v.slice(0, Math.ceil(v.length * f)), w * 0.48, h * (0.38 + i * 0.19), h * 0.12, '#fff', w * 0.48, 'left'); });
  }, 0, 0.9, -1.9);
  box(W, 6.5, 0.12, 0.3, 0x9a6232, 0, -0.95, -1.82); for (const [x, c] of [[-0.6, 0xffffff], [0, 0xffd84d], [0.6, 0xff9ab0]]) cyl(W, 0.05, 0.05, 0.4, c, x, -0.85, -1.75).rotation.z = 1.57;
  // teacher pointing at the board
  const teacher = person(W, { shirt: 0x8e3ba8, long: true, x: -4.1, y: -1.1, z: -0.9, turn: 0.3 });
  teacher.arm(-1, V(-0.62, 0.45, 0), V(-0.55, 0, 0.2)); teacher.arm(1, V(0.85, 1, 0), V(1.25, 1.35, -0.1));
  between(teacher.g, V(1.25, 1.35, -0.1), V(2.0, 1.75, -0.35), 0.025, 0xd9a86c);
  // students at their desks, facing the board at an angle
  const students = [[-2.5, 0xf4792b, 0x1d120d, true, 2.35], [0.1, 0x2f7de1, 0x3b2415, false, 2.75], [2.7, 0x23a86b, 0x120d0b, true, -2.5]].map(([x, shirt, hair, long, turn], i) => {
    const kid = person(W, { shirt, hair, long, sit: true, x, y: -1.45, z: 1.75, turn, s: 0.82, skin: [0xc98e6a, 0xe8b48c, 0x9a6444][i] });
    kid.arm(-1, V(-0.55, 0.45, 0.25), V(-0.3, 0.4, 0.7)); kid.arm(1, V(0.55, 0.45, 0.25), V(0.3, 0.4, 0.7));
    table(W, 1.7, 0.95, 0xc58a4e, x, -1.2, 0.85, 1.05);
    openBook(W, x - 0.12, -1.07, 0.85, 0.82); pencil(W, 0.55, x + 0.55, -1.07, 0.9).rotation.set(1.57, 0, 0.4); pencil(W, 0.55, x - 0.68, -1.07, 0.9, 0xff5a5f).rotation.set(1.57, 0, -0.3);
    return kid;
  });
  // books, pencil, pen, apple
  const stack = group(W, 4.35, -2.1, -0.4); [[0xc0392b, 0.2], [0x2752c9, -0.15], [0x1d8a54, 0.3], [0xf0a32a, -0.05]].forEach(([c, a], i) => book(stack, 1.4 - i * 0.08, 0.3, 1, c, 0, i * 0.31, 0, a));
  ball(stack, 0.26, mat(0xe0261b, { roughness: 0.2 }), 0, 1.4, 0); cyl(stack, 0.02, 0.02, 0.18, 0x5a3b1c, 0, 1.68, 0);
  const bigPencil = pencil(W, 1.6, 4.3, 1.5, -0.6), bigPen = pen(W, 1.4, -5.2, 1.9, -0.8), flyer = openBook(W, 4.6, 0.1, 0.6, 1);
  s.label('Teacher', -4.4, -2.75, 0); s.label('Students', 0.1, -2.75, 2.2);
  let step = -1;
  s.tick = t => {
    const k = calm ? 1 : Math.min(1, (t % 8) / 5.5), n = Math.round(k * 45); if (n !== step) { step = n; chalk.paint(k); }
    bigPencil.rotation.set(0.1, t * 0.8, -0.55 + Math.sin(t) * 0.1); bigPen.rotation.set(0, t, 0.6); flyer.rotation.set(0.9 + Math.sin(t * 1.3) * 0.15, t * 0.5, 0); flyer.position.y = 0.1 + Math.sin(t * 1.4) * 0.2;
    teacher.head.rotation.y = Math.sin(t * 0.7) * 0.4; students.forEach((k, i) => { k.head.rotation.x = Math.sin(t * 1.3 + i * 2) * 0.1; });
  };
  s.start();
}

/* ---------- TelecomCo: a customer and a support agent talking ---------- */
const CALLS = [
  ['Which plan suits two lines?', 'Here is a two-line plan.', 'Plans'],
  ['Why is my bill higher?', 'Let’s check your bill.', 'Billing'],
  ['My data is slow.', 'I’ll check your network.', 'Troubleshooting'],
  ['I want a person.', 'Connecting you now.', 'Escalation']
];
function telecom(host) {
  const s = stage(host, { bg: 0x081126, floor: -2.3, view: orbit(11.6, 8, 0.35, 0.23) }), W = s.scene;
  // customer on the phone
  const caller = person(W, { shirt: 0xf4792b, pants: 0x2a3550, x: -3.7, y: -1.1, z: 0.4, turn: 0.55 });
  caller.arm(-1, V(-0.62, 0.45, 0), V(-0.55, -0.05, 0.15)); caller.arm(1, V(0.82, 0.75, 0.25), V(0.48, 1.4, 0.2));
  phone(caller.g, 0.45, 1.55, 0.3, 0.75).rotation.set(0, -0.25, -0.25);
  // support agent with a headset at a desk
  const agent = person(W, { shirt: 0x2f7de1, long: true, sit: true, x: 3.6, y: -1.2, z: -0.25, turn: -0.5 });
  agent.arm(-1, V(-0.55, 0.4, 0.3), V(-0.35, 0.22, 0.85)); agent.arm(1, V(0.55, 0.4, 0.3), V(0.35, 0.22, 0.85));
  const set = mat(0x111827, { metalness: 0.6 });
  add(agent.head, new THREE.TorusGeometry(0.4, 0.04, 10, 32, Math.PI), set, 0, 0.02, 0);
  for (const x of [-0.39, 0.39]) cyl(agent.head, 0.13, 0.13, 0.12, set, x, 0, 0).rotation.z = 1.57;
  between(agent.head, V(0.4, -0.05, 0.05), V(0.14, -0.2, 0.4), 0.022, set); ball(agent.head, 0.06, 0x38bdf8, 0.13, -0.2, 0.41);
  table(W, 2.5, 1.2, 0xc58a4e, 3.1, -0.95, 0.75, 1.3);
  laptop(W, 2.6, -0.84, 0.8, -2.6, (g, w, h) => { g.fillStyle = '#0b1630'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5; i++) round(g, w * 0.08, h * (0.1 + i * 0.17), w * 0.84, h * 0.11, 8, i === 1 ? '#ffc24b' : '#2a4374'); });
  cyl(W, 0.14, 0.12, 0.3, 0xe34b5f, 4.1, -0.73, 0.9);
  const sign = card(W, 2, 0.75, 'Support team', 'Escalation', '#ffc24b', 3.9, -1.55, 1.75);
  // cell tower with signal waves
  const tower = group(W, 0, -2.3, -2.2), steel = mat(0xc9d3e6, { metalness: 0.8, roughness: 0.3 });
  for (const [x, z] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) between(tower, V(x * 0.8, 0, z * 0.8), V(x * 0.12, 4.2, z * 0.12), 0.05, steel);
  for (let i = 1; i < 7; i++) { const y = i * 0.6, r = 0.8 - y / 4.2 * 0.68; add(tower, new THREE.TorusGeometry(r * 1.25, 0.03, 6, 4), steel, 0, y, 0).rotation.set(1.57, 0, 0.785); }
  cyl(tower, 0.05, 0.05, 0.8, steel, 0, 4.55, 0); ball(tower, 0.13, mat(0xff3355, { emissive: 0xff3355, emissiveIntensity: 1.4 }), 0, 5, 0);
  const waves = [0, 1, 2].map(() => add(tower, new THREE.TorusGeometry(1, 0.035, 8, 64), glow(0x38bdf8, 0.8), 0, 4.9, 0));
  // speech bubbles
  const bubble = (x, y, fill, ink, tail) => board(W, 3.6, 1.25, (g, w, h, text = '') => {
    round(g, 6, 6, w - 12, h * 0.74, 46, fill); g.beginPath(); g.moveTo(w * tail - 30, h * 0.73); g.lineTo(w * tail + 34, h * 0.73); g.lineTo(w * tail + (tail < 0.5 ? -30 : 30), h - 6); g.fillStyle = fill; g.fill();
    write(g, text, w / 2, h * 0.4, h * 0.22, ink, w * 0.88);
  }, x, y, 0.3);
  const ask = bubble(-2.45, 2.35, '#ffffff', '#14213d', 0.25), answer = bubble(2.5, 3.0, '#38bdf8', '#04121f', 0.78);
  const notes = Array.from({ length: 6 }, (_, i) => board(W, 0.55, 0.4, (g, w, h) => { round(g, 2, 2, w - 4, h - 4, 14, i % 2 ? '#38bdf8' : '#ffffff'); for (let k = 0; k < 3; k++) round(g, w * 0.18, h * (0.22 + k * 0.22), w * (k === 2 ? 0.4 : 0.64), h * 0.1, 4, '#14213d'); }, 0, 0, 0.6));
  const handset = phone(W, -0.1, -0.9, 1.6, 1.5);
  s.label('Customer', -3.9, -2.75, 0.4); s.label('Support agent', 2.3, -2.75, 1.2);
  let chosen = window.lastPick ?? 3, since = 9;
  const show = i => { chosen = i; since = 0; ask.paint(CALLS[i][0]); answer.paint(CALLS[i][1]); sign.paint(CALLS[i][2]); s.draw(); };
  window.telecomPick = show; show(chosen);
  s.tick = (t, dt) => {
    since += dt; const pop = k => calm ? 1 : clamp(k * 3, 0, 1) + Math.sin(clamp(k * 3, 0, 1) * Math.PI) * 0.12;
    ask.scale.setScalar(Math.max(0.01, pop(since))); answer.scale.setScalar(Math.max(0.01, pop(since - 0.6)));
    notes.forEach((n, i) => { const k = (t * 0.25 + i / 6) % 1, k2 = i % 2 ? 1 - k : k; n.position.set(-2.6 + k2 * 5.2, 0.55 + Math.sin(k2 * Math.PI) * 0.75 + (i % 2 ? -0.35 : 0), 0.6); n.scale.setScalar(Math.sin(k * Math.PI) + 0.001); });
    waves.forEach((w, i) => { const k = (t * 0.55 + i / 3) % 1; w.scale.setScalar(0.15 + k * 1.5); w.material.opacity = (1 - k) * 0.8; });
    handset.rotation.set(-0.15, Math.sin(t * 0.8) * 0.5, 0.12); handset.position.y = -0.9 + Math.sin(t * 1.5) * 0.1;
    caller.head.rotation.z = Math.sin(t * 1.4) * 0.07; agent.head.rotation.x = Math.sin(t * 2) * 0.07;
  };
  s.start();
}

/* ---------- Luna: searching for a job ---------- */
function luna(host) {
  const s = stage(host, { bg: 0x081126, floor: -2.3, view: orbit(11.4, 8, 0.3, 0.27) }), W = s.scene;
  const seeker = person(W, { shirt: 0x8e3ba8, long: true, sit: true, x: -3.3, y: -1.2, z: -0.3, turn: 0.65 });
  seeker.arm(-1, V(-0.55, 0.4, 0.3), V(-0.35, 0.22, 0.85)); seeker.arm(1, V(0.55, 0.4, 0.3), V(0.35, 0.22, 0.85));
  box(W, 1.2, 0.14, 1, 0x3b465e, -3.55, -1.45, -0.65); box(W, 1.2, 1.5, 0.14, 0x3b465e, -3.95, -0.65, -0.95).rotation.y = 0.65;
  table(W, 2.6, 1.4, 0xc58a4e, -2.45, -0.95, 0.35, 1.3);
  laptop(W, -2.4, -0.84, 0.4, -2.25, (g, w, h) => { g.fillStyle = '#0b1630'; g.fillRect(0, 0, w, h); round(g, w * 0.1, h * 0.12, w * 0.8, h * 0.18, 10, '#fff'); for (let i = 0; i < 3; i++) round(g, w * 0.1, h * (0.4 + i * 0.18), w * 0.8, h * 0.12, 8, '#38bdf8'); });
  // job openings with match scores
  const jobs = [['AI Engineer', 92, -0.2, 1.9], ['Data Analyst', 41, 2.4, 2.5], ['ML Engineer', 87, 3.9, 0.9], ['Web Designer', 33, 1.4, 0.2]].map(([title, score, x, y], i) => ({ x, y, i, good: score > 70, m: board(W, 2.1, 1.3, (g, w, h) => {
    round(g, 4, 4, w - 8, h - 8, 26, '#ffffff'); round(g, w * 0.08, h * 0.16, h * 0.24, h * 0.2, 8, '#8a5a33'); g.strokeStyle = '#8a5a33'; g.lineWidth = 7; g.strokeRect(w * 0.08 + h * 0.07, h * 0.1, h * 0.1, h * 0.06);
    write(g, title, w * 0.64, h * 0.27, h * 0.15, '#14213d', w * 0.6); round(g, w * 0.14, h * 0.52, w * 0.72, h * 0.3, 40, score > 70 ? '#17924a' : '#8a93a8'); write(g, `${score}% match`, w / 2, h * 0.67, h * 0.15, '#fff', w * 0.65);
  }, x, y, -0.8) }));
  const resume = () => { const g = group(W); box(g, 0.75, 0.98, 0.03, 0xfdfaf0, 0, 0, 0, 0.01); board(g, 0.7, 0.92, (c, w, h) => { write(c, 'Resume', w / 2, h * 0.11, h * 0.11, '#14213d', w * 0.85); c.fillStyle = '#2752c9'; c.beginPath(); c.arc(w * 0.24, h * 0.3, w * 0.11, 0, 7); c.fill(); for (let i = 0; i < 6; i++) round(c, i < 2 ? w * 0.44 : w * 0.12, h * (i < 2 ? 0.25 + i * 0.09 : 0.3 + i * 0.1), w * (i < 2 ? 0.42 : i % 2 ? 0.6 : 0.76), h * 0.04, 3, '#7f8aa3'); }, 0, 0, 0.02); return g; };
  const papers = [0, 1, 2].map(resume);
  // magnifying glass that inspects each opening
  const glass = group(W), rim = mat(0xffc24b, { metalness: 0.85, roughness: 0.2 });
  add(glass, new THREE.TorusGeometry(0.62, 0.09, 16, 48), rim); add(glass, new THREE.CircleGeometry(0.6, 48), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.18, depthWrite: false })); between(glass, V(0.45, -0.45, 0), V(1.05, -1.05, 0), 0.1, 0x3b2415);
  const brief = group(W, 4.3, -1.75, 0.8); box(brief, 1.4, 0.95, 0.45, 0x8a5a33, 0, 0, 0, 0.12); add(brief, new THREE.TorusGeometry(0.26, 0.06, 10, 24, Math.PI), mat(0x5a3b1c), 0, 0.48, 0); box(brief, 0.25, 0.18, 0.05, rim, 0, 0.15, 0.25);
  const send = board(W, 2.3, 0.75, (g, w, h) => { round(g, 3, 3, w - 6, h - 6, h / 2, '#ffc24b'); write(g, 'Submit application', w / 2, h / 2, h * 0.36, '#1a1200', w * 0.85); }, 1.6, -1.15, 1.5);
  const tap = group(W); ball(tap, 0.17, 0xc98e6a, 0, 0, 0); between(tap, V(0, 0, 0), V(0.3, -0.5, 0.3), 0.09, 0xc98e6a);
  s.label('You', -3.5, -2.75, 0.6); s.label('You press submit', 1.6, -2.75, 1.7);
  s.tick = t => {
    const at = Math.floor(t / 2.2) % 4, j = jobs[at];
    jobs.forEach(o => { o.m.position.y = o.y + Math.sin(t * 1.2 + o.i * 1.6) * 0.1; o.m.scale.setScalar(o.i === at ? 1.14 : 0.94); });
    const goal = V(j.x + 0.35, j.y - 0.1, -0.2); if (calm || !t) glass.position.copy(goal); else glass.position.lerp(goal, 0.07);
    papers.forEach((p, i) => { const k = (t * 0.2 + i / 3) % 1; p.position.set(-1.9 + k * 3.5, -0.2 + Math.sin(k * Math.PI) * 1.4 - k * 0.9, 1); p.rotation.set(0, Math.sin(t + i) * 0.4, -k * 1.2 + 0.4); p.scale.setScalar(Math.min(1, k * 5, (1 - k) * 4) + 0.001); });
    const press = Math.max(0, Math.sin(t * 2.4)) ** 4; tap.position.set(2.5, -1.45 + press * 0.3, 1.7); send.scale.setScalar(1 - press * 0.08);
    seeker.head.rotation.x = Math.sin(t * 1.1) * 0.08;
  };
  s.start();
}

// warp-speed stars behind the contact details
function warp() {
  const host = $('contact'), c = document.createElement('canvas'); c.id = 'warp'; c.setAttribute('aria-hidden', 'true'); host.prepend(c);
  const g = c.getContext('2d'), star = () => ({ x: rand(-1, 1), y: rand(-1, 1), z: rand(0.05, 1) }), list = Array.from({ length: 260 }, star);
  let on = false, raf = 0;
  const frame = () => {
    raf = 0; const w = c.width = host.clientWidth, h = c.height = host.clientHeight, cx = w * 0.72, cy = h * 0.5;
    g.lineCap = 'round';
    for (const s of list) {
      const z0 = s.z; if (!calm) s.z -= 0.006; if (s.z < 0.05) { Object.assign(s, star(), { z: 1 }); continue; }
      const x = cx + s.x / s.z * w * 0.3, y = cy + s.y / s.z * h * 0.3;
      g.strokeStyle = `rgba(150,205,255,${1 - s.z})`; g.lineWidth = (1 - s.z) * 2.4; g.beginPath(); g.moveTo(cx + s.x / (z0 + 0.03) * w * 0.3, cy + s.y / (z0 + 0.03) * h * 0.3); g.lineTo(x, y); g.stroke();
    }
    if (on && !calm) raf = requestAnimationFrame(frame);
  };
  new IntersectionObserver(e => { on = e.at(-1).isIntersecting; if (on && !raf) raf = requestAnimationFrame(frame); }).observe(host);
}


// drifting network behind the whole page
function sky() {
  const c = document.createElement('canvas'); c.id = 'net'; c.setAttribute('aria-hidden', 'true'); document.body.prepend(c);
  const g = c.getContext('2d'), list = Array.from({ length: innerWidth < 700 ? 40 : 85 }, () => ({ x: Math.random(), y: Math.random(), z: rand(0.3, 1), vx: rand(-1, 1), vy: rand(-1, 1) }));
  let last = 0, mx = -999, my = -999;
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
  const frame = ms => {
    if (!calm) requestAnimationFrame(frame);
    if (ms - last < 33) return; last = ms;
    const w = innerWidth, h = innerHeight; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else g.clearRect(0, 0, w, h);
    const pts = list.map(p => { if (!calm) { p.x = (p.x + p.vx * 0.00035 + 1) % 1; p.y = (p.y + p.vy * 0.00035 + 1) % 1; } return [p.x * w, ((p.y * h - scrollY * p.z * 0.12) % h + h) % h, p.z]; });
    pts.forEach(([x, y, z], i) => {
      g.fillStyle = `rgba(125,200,255,${z * 0.8})`; g.fillRect(x, y, z * 2.8, z * 2.8);
      for (let j = i + 1; j < pts.length; j++) { const d = Math.hypot(x - pts[j][0], y - pts[j][1]); if (d < 160) { g.strokeStyle = `rgba(56,189,248,${(1 - d / 160) * 0.4})`; g.beginPath(); g.moveTo(x, y); g.lineTo(pts[j][0], pts[j][1]); g.stroke(); } }
      const m = Math.hypot(x - mx, y - my); if (m < 180) { g.strokeStyle = `rgba(255,194,75,${(1 - m / 180) * 0.55})`; g.beginPath(); g.moveTo(x, y); g.lineTo(mx, my); g.stroke(); }
    });
  };
  requestAnimationFrame(frame);
}

await document.fonts.ready;
try { window.stage3d = hero(); } catch (err) { console.warn('3D hero skipped:', err.message); }
dispatchEvent(new Event('stage3d'));
warp(); sky();
for (const [id, make] of [['fxTel', telecom], ['fxEdu', edu], ['fxLuna', luna]]) {
  const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); try { $(id).classList.add('on'); make($(id)); } catch (err) { $(id).classList.remove('on'); console.warn('3D scene skipped:', err.message); } } }, { rootMargin: '300px' });
  o.observe($(id).closest('.card'));
}
