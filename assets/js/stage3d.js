// STABLE live 3D: the low-poly horse (CC0 Quaternius model) galloping in real time. The camera circles it as you scroll,
// and the horse turns from gold to silver to oil to dollars with the word on screen.
// Loaded only when the section gets close; renders only while it is on screen.
import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

const host = document.getElementById('stage');
const mount = document.getElementById('stageGL');
if (host && mount) {
  let started = false;
  new IntersectionObserver((es) => { if (es[0].isIntersecting && !started) { started = true; init().catch((e) => { console.warn('[stable 3d]', e.message); mount.classList.add('fail'); }); } }, { rootMargin: '900px 0px' }).observe(host);
}

async function init() {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(small ? 1.25 : 1.5, devicePixelRatio || 1));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x041a10, 9, 30);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 80);

  const key = new THREE.DirectionalLight(0xfff0d6, 2.6); key.position.set(5, 9, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 }); key.shadow.bias = -0.0004;
  const rim = new THREE.DirectionalLight(0x96ebbe, 2.4); rim.position.set(-6, 5, -7);
  const hemi = new THREE.HemisphereLight(0x96ebbe, 0x020c08, 0.45);
  scene.add(key, rim, hemi);

  // a running floor: dark green track with mint stripes that slide under the hooves, fading out into the background
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#04150d'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(150,235,190,.28)';
  for (let i = 0; i < 9; i++) g.fillRect(0, Math.random() * 256, 256, 1 + Math.random() * 1.5);
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 14); tex.colorSpace = THREE.SRGBColorSpace;
  const fade = document.createElement('canvas'); fade.width = fade.height = 128; const fg = fade.getContext('2d');
  const rg = fg.createRadialGradient(64, 64, 6, 64, 64, 64); rg.addColorStop(0, '#fff'); rg.addColorStop(0.42, '#fff'); rg.addColorStop(1, '#000');
  fg.fillStyle = rg; fg.fillRect(0, 0, 128, 128);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(26, 72), new THREE.MeshLambertMaterial({ map: tex, alphaMap: new THREE.CanvasTexture(fade), transparent: true }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // speed lines streaming past
  const N = small ? 70 : 150;
  const lines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.018, 1), new THREE.MeshBasicMaterial({ color: 0x96ebbe, transparent: true, opacity: 0.42, fog: true }), N);
  const L = [], m4 = new THREE.Matrix4();
  for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, r = 1.6 + Math.random() * 4.6; L.push({ x: Math.cos(a) * r, y: 0.15 + Math.random() * 4.2, z: (Math.random() - 0.5) * 40, s: 0.6 + Math.random() * 3.2, v: 0.18 + Math.random() * 0.5 }); }
  scene.add(lines);

  // gold dust: round soft points, kept inside the camera's circle so none ever fills the lens
  const DN = small ? 110 : 220; const dpos = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) { dpos[i * 3] = (Math.random() - 0.5) * 7; dpos[i * 3 + 1] = 0.1 + Math.random() * 4.5; dpos[i * 3 + 2] = (Math.random() - 0.5) * 7; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; const dx = dot.getContext('2d');
  const dgr = dx.createRadialGradient(16, 16, 0, 16, 16, 16); dgr.addColorStop(0, 'rgba(255,255,255,1)'); dgr.addColorStop(0.35, 'rgba(255,255,255,.85)'); dgr.addColorStop(1, 'rgba(255,255,255,0)');
  dx.fillStyle = dgr; dx.fillRect(0, 0, 32, 32);
  const dustMat = new THREE.PointsMaterial({ color: 0xe2b454, size: 0.035, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.85, depthWrite: false });
  const dust = new THREE.Points(dg, dustMat); scene.add(dust);

  // the horse
  const gltf = await new GLTFLoader().loadAsync('assets/models/horse.glb');
  const horse = gltf.scene;
  // one body material that morphs between the four assets: gold, silver, oil (black with an oil-slick sheen), dollars (mint metal)
  const LOOK = {
    gold: { color: new THREE.Color(0xf0a83c), metal: 1, rough: 0.26, clear: 0, iri: 0, dust: new THREE.Color(0xe2b454) },
    silver: { color: new THREE.Color(0xdde3e8), metal: 1, rough: 0.2, clear: 0, iri: 0, dust: new THREE.Color(0xdfe6ea) },
    oil: { color: new THREE.Color(0x0b0d0c), metal: 0.35, rough: 0.12, clear: 1, iri: 1, dust: new THREE.Color(0x7fe0ae) },
    usd: { color: new THREE.Color(0x86e3b2), metal: 1, rough: 0.3, clear: 0, iri: 0, dust: new THREE.Color(0x96ebbe) }
  };
  const ORDER = ['gold', 'silver', 'oil', 'usd'];
  const GOLD = new THREE.MeshPhysicalMaterial({ color: 0xf0a83c, metalness: 1, roughness: 0.26, flatShading: true, envMapIntensity: 1.25, clearcoat: 0, clearcoatRoughness: 0.08, iridescence: 0, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 720] });
  const EYE = new THREE.MeshStandardMaterial({ color: 0x050505, metalness: 0, roughness: 0.25 });
  horse.traverse((o) => {
    if (!o.isMesh) return;
    if (!/horse/i.test(o.name) && !/horse/i.test(o.parent && o.parent.name)) { o.visible = false; return; }
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const nm = mats.map((mt) => (/eye/i.test(mt.name) ? EYE : GOLD));
    o.material = Array.isArray(o.material) ? nm : nm[0];
    o.castShadow = true; o.frustumCulled = false;
  });
  const box = new THREE.Box3().setFromObject(horse); const size = box.getSize(new THREE.Vector3());
  const k = 2.3 / size.y; horse.scale.setScalar(k);
  const box2 = new THREE.Box3().setFromObject(horse); const c = box2.getCenter(new THREE.Vector3());
  horse.position.set(-c.x, -box2.min.y, -c.z);
  const rig = new THREE.Group(); rig.add(horse); scene.add(rig);
  const mixer = new THREE.AnimationMixer(horse);
  const clip = gltf.animations.find((a) => /^Gallop$/i.test(a.name)) || gltf.animations.find((a) => /gallop/i.test(a.name) && !/jump/i.test(a.name)) || gltf.animations[0];
  if (clip) { const act = mixer.clipAction(clip); act.timeScale = 1.15; act.play(); }
  // which way does it run? measure the head: it is the far end of the bounding box along z or x
  const fwd = size.z >= size.x ? 'z' : 'x';
  mount.classList.add('ready');

  let W = 0, H = 0;
  const resize = () => { W = mount.clientWidth; H = mount.clientHeight; renderer.setSize(W, H, false); cam.aspect = W / Math.max(1, H); cam.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  let mx = 0, my = 0; addEventListener('mousemove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  let visible = true; new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(mount);

  const clock = new THREE.Clock(); let t = 0;
  const words = [...document.querySelectorAll('#stageWords span')];
  function progress() { const r = host.getBoundingClientRect(); const span = host.offsetHeight - innerHeight; return span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0.5; }
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    if (!visible || document.hidden) return;
    t += dt; mixer.update(RM ? 0 : dt);
    const p = progress();
    // camera: from the side, around the front, to the other side as you scroll; the mouse nudges it
    const th = (fwd === 'z' ? Math.PI / 2 : 0) - 0.35 + p * Math.PI * 1.35 + mx * 0.35 + (RM ? 0 : Math.sin(t * 0.25) * 0.05);
    const R = small ? 9.2 : 7.6, h = 1.35 + p * 0.9 - my * 0.6;
    cam.position.set(Math.cos(th) * R, h, Math.sin(th) * R); cam.lookAt(0, 1.15, 0);
    // the ground and the air move toward the tail
    const sp = RM ? 0 : dt * 6.5;
    if (fwd === 'z') tex.offset.y -= sp * 0.08; else tex.offset.x -= sp * 0.08;
    for (let i = 0; i < N; i++) {
      const l = L[i]; l.z -= l.v * sp * 3; if (l.z < -20) l.z = 20;
      const px = fwd === 'z' ? l.x : l.z, pz = fwd === 'z' ? l.z : l.x;
      m4.makeScale(1, 1, l.s); if (fwd !== 'z') m4.premultiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
      m4.setPosition(px, l.y, pz); lines.setMatrixAt(i, m4);
    }
    lines.instanceMatrix.needsUpdate = true;
    const dp = dg.attributes.position.array;
    for (let i = 0; i < DN; i++) { const ax = fwd === 'z' ? 2 : 0; dp[i * 3 + ax] -= sp * 0.6; if (dp[i * 3 + ax] < -4.5) dp[i * 3 + ax] = 4.5; dp[i * 3 + 1] += Math.sin(t + i) * 0.002; }
    dg.attributes.position.needsUpdate = true;
    const wi = Math.min(words.length - 1, Math.floor(p * words.length));
    words.forEach((w, i) => w.classList.toggle('on', i === wi));
    // ease the body toward the asset on screen
    const L2 = LOOK[ORDER[wi]] || LOOK.gold, e = RM ? 1 : 1 - Math.exp(-dt * 3.2);
    GOLD.color.lerp(L2.color, e); GOLD.metalness += (L2.metal - GOLD.metalness) * e; GOLD.roughness += (L2.rough - GOLD.roughness) * e;
    GOLD.clearcoat += (L2.clear - GOLD.clearcoat) * e; GOLD.iridescence += (L2.iri - GOLD.iridescence) * e; dustMat.color.lerp(L2.dust, e);
    renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);
}
