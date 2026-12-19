// STABLE: The Race. Four horses (gold, silver, oil, dollars) gallop down a night track in real time.
// Scrolling drives the camera through the shots and the light from red (the trenches) to emerald.
// Loaded only when the section gets close; renders only while it is on screen.
import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

const host = document.getElementById('race'), mount = document.getElementById('raceGL');
if (host && mount) {
  let started = false;
  const go = () => { if (started) return; started = true; init().catch((e) => { console.warn('[stable race]', e.message); mount.classList.add('fail'); }); };
  new IntersectionObserver((es) => { if (es[0].isIntersecting) go(); }, { rootMargin: '1200px 0px' }).observe(host);
  // build the race while the page is idle after loading, so the work is done before anyone scrolls down to it
  addEventListener('load', () => { const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200)); idle(go, { timeout: 3500 }); });
}

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const lerp = (a, b, k) => a + (b - a) * k;
const frac = (x) => x - Math.floor(x);

async function init() {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = innerWidth < 760;
  const V = 15; // ground speed in m/s
  let seed = 20261217; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const mono = getComputedStyle(document.documentElement).getPropertyValue('--mono').trim() || 'monospace';
  try { await document.fonts.load('700 60px ' + mono); } catch (e) { /* draw with the fallback */ }

  const renderer = new THREE.WebGLRenderer({ antialias: !small, powerPreference: 'high-performance' });
  // resolution adapts: it starts sharp and steps down while frames run slow on this machine, then back up when they are quick again
  const PR_MAX = Math.min(small ? 1 : 1.5, devicePixelRatio || 1), PR_MIN = Math.min(PR_MAX, small ? 0.75 : 1);
  let pr = PR_MAX, slow = 0, quick = 0;
  renderer.setPixelRatio(pr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !small; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.Fog(0x000000, 24, 110);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 600);

  const PAL = {
    red: { bg: new THREE.Color(0x120304), fog: new THREE.Color(0x160405), key: new THREE.Color(0xff7a58), rim: new THREE.Color(0xff3326), sky: new THREE.Color(0x6a1410), gnd: new THREE.Color(0x050101), keyI: 1.7, rimI: 2.9, hemiI: 0.42, env: 0.36 },
    grn: { bg: new THREE.Color(0x04150e), fog: new THREE.Color(0x06190f), key: new THREE.Color(0xfff0d6), rim: new THREE.Color(0x96ebbe), sky: new THREE.Color(0x96ebbe), gnd: new THREE.Color(0x020c08), keyI: 2.7, rimI: 2.5, hemiI: 0.48, env: 0.95 }
  };
  const hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 0.5);
  const key = new THREE.DirectionalLight(0xffffff, 2.5);
  key.position.set(-9, 15, 8); key.target.position.set(0, 0, 1.5); key.castShadow = !small;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  const rim = new THREE.DirectionalLight(0xffffff, 2.4); rim.position.set(7, 8, -14);
  scene.add(hemi, key, key.target, rim);

  // the track: 4 lanes of 2.4 m, painted lane names, mowing stripes
  const TRACK_W = 12, TILE = 48, LEN = 480;
  const turf = (() => {
    const c = document.createElement('canvas'); c.width = small ? 512 : 1024; c.height = small ? 2048 : 4096; const g = c.getContext('2d');
    const sx = c.width / 1024, sy = c.height / 4096; g.scale(sx, sy);
    const pm = 1024 / TRACK_W, pz = 4096 / TILE;
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#062c1b' : '#073721'; g.fillRect(0, i * 3 * pz, 1024, 3 * pz); }
    for (let i = 0; i < 26000; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(150,235,190,${(rnd() * 0.07).toFixed(3)})` : `rgba(0,0,0,${(rnd() * 0.12).toFixed(3)})`; g.fillRect(rnd() * 1024, rnd() * 4096, 2, 2 + rnd() * 7); }
    g.fillStyle = '#04170e'; g.fillRect(0, 0, 1.2 * pm, 4096); g.fillRect((1.2 + 9.6) * pm, 0, 1.2 * pm, 4096);
    g.fillStyle = 'rgba(150,235,190,.5)'; for (let l = 1; l < 4; l++) { const x = (1.2 + l * 2.4) * pm; for (let y = 0; y < 4096; y += 64) g.fillRect(x - 3, y, 6, 40); }
    g.fillStyle = 'rgba(246,238,220,.75)'; g.fillRect(1.2 * pm - 6, 0, 12, 4096); g.fillRect((1.2 + 9.6) * pm - 6, 0, 12, 4096);
    const L = [['GOLD · XAUt0', '#e2b454'], ['SILVER · SLVon', '#dde4e8'], ['OIL · USOon', '#2fbf7f'], ['DOLLARS · USDC', '#96ebbe']];
    g.font = '700 60px ' + mono; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const yy of [1000, 3048]) for (let l = 0; l < 4; l++) { g.save(); g.translate((1.2 + l * 2.4 + 1.2) * pm, yy); g.rotate(Math.PI / 2); g.globalAlpha = 0.9; g.fillStyle = L[l][1]; g.fillText(L[l][0], 0, 0); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.repeat.set(1, LEN / TILE); return t;
  })();
  const track = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W, LEN), new THREE.MeshStandardMaterial({ map: turf, roughness: 0.92, metalness: 0, envMapIntensity: 0.15 }));
  track.rotation.x = -Math.PI / 2; track.position.set(0, 0, 60); track.receiveShadow = true; scene.add(track);
  const fieldTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#031009'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '120,200,160' : '0,0,0'},${(rnd() * 0.08).toFixed(3)})`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2 + rnd() * 5); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 90); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 600), new THREE.MeshStandardMaterial({ map: fieldTex, roughness: 1, envMapIntensity: 0.1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.02, 60); ground.receiveShadow = !small; scene.add(ground);

  const railMat = new THREE.MeshStandardMaterial({ color: 0xe9e2cf, roughness: 0.55, metalness: 0.1, envMapIntensity: 0.6 });
  const POST = 3, NP = small ? 50 : 90;
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 1.15, 0.1), railMat, NP * 2); posts.castShadow = !small; scene.add(posts);
  for (const s of [-1, 1]) for (const y of [1.12, 0.62]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, LEN), railMat); r.position.set(s * 6.1, y, 60); r.castShadow = !small; scene.add(r); }
  const TOWER = 34, NT = 16;
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.22, 18, 8), new THREE.MeshStandardMaterial({ color: 0x0c1f16, roughness: 0.8 }), NT * 2); scene.add(poles);
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.9, 0.4), new THREE.MeshBasicMaterial({ color: 0xfff3dc, fog: false, toneMapped: false }), NT * 2); scene.add(lamps);
  // a soft halo on every floodlight so the lamps read as lights, not boxes
  const halo = document.createElement('canvas'); halo.width = halo.height = 128;
  { const g = halo.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.16, 'rgba(255,255,255,.55)'); gr.addColorStop(0.45, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const gpos = new Float32Array(NT * 2 * 3), glowGeo = new THREE.BufferGeometry(); glowGeo.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
  const glow = new THREE.Points(glowGeo, new THREE.PointsMaterial({ size: 16, map: new THREE.CanvasTexture(halo), color: 0xfff3dc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, opacity: 0.85 }));
  glow.frustumCulled = false; scene.add(glow);
  const NS = small ? 60 : 140;
  const lines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.022, 0.022, 1), new THREE.MeshBasicMaterial({ color: 0x96ebbe, transparent: true, opacity: 0.34 }), NS); scene.add(lines);
  const SL = []; for (let i = 0; i < NS; i++) { let x; do { x = (rnd() - 0.5) * 34; } while (Math.abs(x) < 7.2); SL.push({ x, y: 0.4 + rnd() * 9, z: rnd() * 160 - 60, s: 1 + rnd() * 4.5, v: 1.2 + rnd() * 1.6 }); }
  const ND = small ? 30 : 60, dustGeo = new THREE.BufferGeometry();
  const dpos = new Float32Array(4 * ND * 3), dcol = new Float32Array(4 * ND * 4);
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3)); dustGeo.setAttribute('color', new THREE.BufferAttribute(dcol, 4));
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; { const g = dot.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.34, map: new THREE.CanvasTexture(dot), vertexColors: true, transparent: true, depthWrite: false })); dust.frustumCulled = false; scene.add(dust);
  const DR = Array.from({ length: 4 * ND }, () => [rnd(), rnd(), rnd(), rnd()]);

  // the four horses
  const phys = (o) => new THREE.MeshPhysicalMaterial(Object.assign({ flatShading: true }, o));
  const LOOKS = [
    phys({ color: 0xf0a83c, metalness: 1, roughness: 0.27 }),
    phys({ color: 0xdde3e8, metalness: 1, roughness: 0.2 }),
    small ? phys({ color: 0x0b0d0c, metalness: 0.6, roughness: 0.18 }) : phys({ color: 0x0b0d0c, metalness: 0.35, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 720] }),
    phys({ color: 0x86e3b2, metalness: 1, roughness: 0.3 })
  ];
  const EYE = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.25 });
  const LANES = [-3.6, -1.2, 1.2, 3.6], LEAD = [0.35, -0.25, 0.1, -0.45];
  const loader = new GLTFLoader(); const horses = [];
  // one download, four independent horses (each parse makes its own skeleton and animation)
  const glb = await (await fetch('assets/models/horse.glb')).arrayBuffer();
  const gltfs = await Promise.all([0, 1, 2, 3].map(() => loader.parseAsync(glb, 'assets/models/')));
  gltfs.forEach((gltf, i) => {
    const root = gltf.scene;
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (!/horse/i.test(o.name) && !/horse/i.test(o.parent && o.parent.name)) { o.visible = false; return; }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const nm = mats.map((m) => (/eye/i.test(m.name) ? EYE : LOOKS[i]));
      o.material = Array.isArray(o.material) ? nm : nm[0]; o.castShadow = !small; o.frustumCulled = false;
    });
    root.scale.setScalar(2.3 / 4.83);
    const rig = new THREE.Group(); rig.add(root); scene.add(rig);
    const mixer = new THREE.AnimationMixer(root);
    const clip = gltf.animations.find((a) => a.name === 'Gallop') || gltf.animations[0];
    const act = mixer.clipAction(clip); act.timeScale = 1.1 + i * 0.025; act.play();
    horses.push({ rig, mixer, phase: i * 0.137 + 0.05 });
  });
  const hz = (i, t) => LEAD[i] + 0.55 * Math.sin(0.47 * t + i * 1.7) + 0.25 * Math.sin(1.13 * t + i);

  // camera shots in "story time" ts (the same cut as the film), chosen by scroll
  function shot(ts, t) {
    const shake = (a) => [Math.sin(t * 7.1) * a + Math.sin(t * 13.3) * a * 0.5, Math.sin(t * 9.7 + 1) * a];
    const wide = small ? 1.35 : 1; // phones see the scene from a little further back
    if (ts < 7.2) { const u = ts / 7.2, s = shake(0.03); return { p: [(-10.8 + u * 2.6) * wide + s[0], 0.95 + u * 0.25 + s[1], 4.2 - u * 2.2], l: [-1.2, 1.25, 1.4 - u * 0.4], fov: 30 }; }
    if (ts < 12.6) { const u = ease((ts - 7.2) / 5.4), a = lerp(-1.38, -0.42, u), r = lerp(10.5, 13.5, u) * wide; return { p: [Math.sin(a) * r, lerp(1.15, 3.8, u), 1.2 + Math.cos(a) * r], l: [0, lerp(1.25, 1.05, u), 1.2], fov: lerp(30, 34, u) }; }
    if (ts < 24.0) { const s = Math.min(3, Math.floor((ts - 12.6) / 2.85)), u = ((ts - 12.6) - s * 2.85) / 2.85, x = LANES[s], z = hz(s, t); return { p: [x + 1.5 - u * 0.5, 1.45 + u * 0.15, z + (10.8 - u * 1.4) * wide], l: [x, 1.55, z + 0.3], fov: 17 }; }
    if (ts < 30.0) { const u = (ts - 24) / 6; return { p: [lerp(-1.2, 1.2, u), lerp(14.5, 11.5, u) * wide, lerp(-10.5, -7.5, u)], l: [0, 0.4, lerp(7, 8.5, u)], fov: 40 }; }
    if (ts < 33.0) { const u = (ts - 30) / 3; return { p: [12.5 * wide, lerp(5.8, 4.6, u), lerp(-1, 2.2, u)], l: [0, 1.15, 1.6], fov: 31 }; }
    if (ts < 36.1) { const u = (ts - 33) / 3.1, s = shake(0.025); return { p: [0.7 + s[0], 1.05 + s[1], lerp(-8.5, -6.8, u) * wide], l: [0, 1.45, 4], fov: 34 }; }
    const u = clamp((ts - 36.1) / 4.9); return { p: [0.35, lerp(0.5, 0.65, u), lerp(11.8, 9.2, u) * wide], l: [0, 1.5, 0.2], fov: 34 };
  }
  // scroll progress -> story time
  const MAP = [[0, 0], [0.28, 6.6], [0.42, 12.6], [0.70, 24.0], [0.80, 30.0], [0.89, 33.0], [0.95, 36.1], [1, 41]];
  const storyAt = (p) => { for (let i = 1; i < MAP.length; i++) if (p <= MAP[i][0]) { const [p0, t0] = MAP[i - 1], [p1, t1] = MAP[i]; return t0 + (t1 - t0) * (p - p0) / (p1 - p0); } return 41; };

  // captions and labels by scroll progress
  const caps = [...host.querySelectorAll('[data-p]')].map((el) => { const [a, b] = el.dataset.p.split(',').map(Number); return { el, a, b }; });
  const bar = host.querySelector('.race-bar i');
  const progress = () => { const r = host.getBoundingClientRect(); const span = host.offsetHeight - innerHeight; return span > 0 ? clamp(-r.top / span) : 0; };

  let W = 0, H = 0;
  const resize = () => { W = mount.clientWidth; H = mount.clientHeight; renderer.setSize(W, H, false); cam.aspect = W / Math.max(1, H); cam.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  let mx = 0, my = 0; addEventListener('mousemove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  let visible = true; new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(mount);
  mount.classList.add('ready'); host.classList.add('ready');

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1);
  const clock = new THREE.Clock(); let t = 0, ts = storyAt(progress()), cmx = 0, cmy = 0;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    if (!visible || document.hidden) { slow = 0; quick = 0; return; }
    if (dt > 0.024) { slow++; quick = 0; } else if (dt < 0.0175) { quick++; if (slow) slow--; }
    if (slow > 40 && pr > PR_MIN) { pr = Math.max(PR_MIN, pr - 0.25); renderer.setPixelRatio(pr); renderer.setSize(W, H, false); slow = 0; }
    else if (quick > 300 && pr < PR_MAX) { pr = Math.min(PR_MAX, pr + 0.25); renderer.setPixelRatio(pr); renderer.setSize(W, H, false); quick = 0; }
    t += RM ? 0 : dt;
    const p = progress(), target = storyAt(p);
    ts += (target - ts) * (RM ? 1 : 1 - Math.exp(-dt * 7));
    // light: red trenches -> emerald
    const k = smooth(6.6, 8.2, ts), R = PAL.red, G = PAL.grn;
    scene.background.copy(R.bg).lerp(G.bg, k); scene.fog.color.copy(R.fog).lerp(G.fog, k);
    key.color.copy(R.key).lerp(G.key, k); key.intensity = lerp(R.keyI, G.keyI, k);
    rim.color.copy(R.rim).lerp(G.rim, k); rim.intensity = lerp(R.rimI, G.rimI, k);
    hemi.color.copy(R.sky).lerp(G.sky, k); hemi.groundColor.copy(R.gnd).lerp(G.gnd, k); hemi.intensity = lerp(R.hemiI, G.hemiI, k);
    scene.environmentIntensity = lerp(R.env, G.env, k);
    renderer.toneMappingExposure = lerp(0.86, 1.02, k);
    lamps.material.color.setRGB(1, lerp(0.55, 0.95, k), lerp(0.45, 0.86, k)); glow.material.color.copy(lamps.material.color);
    host.style.setProperty('--heat', (1 - k).toFixed(3));
    // the world streams past
    const d = t * V;
    turf.offset.y = -d / TILE; fieldTex.offset.y = -(d / 600) * 90;
    const pd = d % POST;
    for (let i = 0; i < NP; i++) for (let s = 0; s < 2; s++) { m4.makeTranslation((s ? 1 : -1) * 6.1, 0.575, -60 + i * POST - pd + (small ? 30 : 0)); posts.setMatrixAt(i * 2 + s, m4); }
    posts.instanceMatrix.needsUpdate = true;
    const td = d % TOWER;
    for (let i = 0; i < NT; i++) for (let s = 0; s < 2; s++) {
      const z = -120 + i * TOWER - td, x = (s ? 1 : -1) * 19;
      m4.makeTranslation(x, 9, z); poles.setMatrixAt(i * 2 + s, m4);
      m4.compose(v3.set(x - (s ? 1 : -1) * 0.6, 18.2, z), q.identity(), s3.set(1, 1, 1)); lamps.setMatrixAt(i * 2 + s, m4);
      const n = (i * 2 + s) * 3; gpos[n] = x - (s ? 1 : -1) * 0.6; gpos[n + 1] = 18.2; gpos[n + 2] = z + 0.3;
    }
    poles.instanceMatrix.needsUpdate = true; lamps.instanceMatrix.needsUpdate = true; glowGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < NS; i++) { const l = SL[i]; const z = ((l.z - t * V * l.v) % 160 + 160) % 160 - 60; m4.compose(v3.set(l.x, l.y, z), q.identity(), s3.set(1, 1, l.s)); lines.setMatrixAt(i, m4); }
    s3.set(1, 1, 1); lines.instanceMatrix.needsUpdate = true; lines.material.opacity = lerp(0.22, 0.36, k);
    for (let i = 0; i < 4; i++) { const h = horses[i]; h.mixer.setTime(t + h.phase); h.rig.position.set(LANES[i], 0, hz(i, t)); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < ND; j++) {
      const n = i * ND + j, r = DR[n], age = frac(t * 1.7 + j / ND + i * 0.37);
      dpos[n * 3] = LANES[i] + (r[0] - 0.5) * 1.1; dpos[n * 3 + 1] = 0.06 + Math.sin(age * Math.PI) * (0.25 + r[1] * 0.6); dpos[n * 3 + 2] = hz(i, t) - 0.9 - age * 0.62 * V * (0.75 + r[2] * 0.3);
      dcol[n * 4] = lerp(0.9, 0.72, k); dcol[n * 4 + 1] = lerp(0.55, 0.86, k); dcol[n * 4 + 2] = lerp(0.48, 0.74, k); dcol[n * 4 + 3] = RM ? 0 : (1 - age) * (0.22 + r[3] * 0.2);
    }
    dustGeo.attributes.position.needsUpdate = true; dustGeo.attributes.color.needsUpdate = true;
    // camera, nudged by the mouse
    cmx += (mx - cmx) * 0.05; cmy += (my - cmy) * 0.05;
    const c = shot(ts, t); cam.position.set(c.p[0] + cmx * 1.2, c.p[1] - cmy * 0.6, c.p[2]); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.lookAt(c.l[0], c.l[1], c.l[2]);
    // captions
    for (const o of caps) {
      const i = smooth(o.a, o.a + 0.025, p), out = 1 - smooth(o.b - 0.025, o.b, p), op = Math.min(i, out);
      o.el.style.opacity = op.toFixed(3); o.el.style.setProperty('--in', i.toFixed(3)); o.el.style.setProperty('--out', out.toFixed(3));
      o.el.classList.toggle('on', op > 0.5);
    }
    host.style.setProperty('--lb', (1 - smooth(0.26, 0.34, p)).toFixed(3));
    if (bar) bar.style.transform = `scaleX(${p.toFixed(4)})`;
    renderer.render(scene, cam);
  }
  // compile every shader in parallel before the first frame, then draw once so textures are on the GPU: no stall when it scrolls in
  try { if (renderer.compileAsync) await renderer.compileAsync(scene, cam); } catch (e) { /* the first frame compiles instead */ }
  renderer.render(scene, cam);
  requestAnimationFrame(frame);

  // live prices on the four close-ups
  const paint = () => { const L = window.LIVE, C = window.STABLE; if (!L || !C) return; for (const a of C.assets) { const el = host.querySelector(`[data-race-price="${a.key}"]`); const pr = L.prices[a.mint]; if (el && pr && window.FX) window.FX.count(el, pr.usd, (v) => '$' + v.toLocaleString('en-US', { minimumFractionDigits: v >= 1000 ? 0 : 2, maximumFractionDigits: v >= 1000 ? 0 : 2 }) + ' live', 900); } };
  document.addEventListener('stable:data', paint); paint();
}
