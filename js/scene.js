// Immersive Three.js background: gold wireframe forms + particle field, reacting to mouse & scroll
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const canvas = document.getElementById('bg3d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = innerWidth < 768;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, alpha: true, powerPreference: 'low-power' });
} catch (e) { canvas.remove(); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x192841, 0.04);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0, 12);

const gold = new THREE.Color(0xf5b81c), blue = new THREE.Color(0x00c6ff), violet = new THREE.Color(0x6fa8ff);

// hero forms
const group = new THREE.Group();
scene.add(group);
const ico = new THREE.Mesh(
  new THREE.IcosahedronGeometry(3.2, 1),
  new THREE.MeshBasicMaterial({ color: gold, wireframe: true, transparent: true, opacity: 0.35 })
);
ico.position.set(mobile ? 0 : 4.5, mobile ? 2.5 : 0.3, -2);
group.add(ico);

const inner = new THREE.Mesh(
  new THREE.OctahedronGeometry(1.4, 0),
  new THREE.MeshBasicMaterial({ color: gold, wireframe: true, transparent: true, opacity: 0.7 })
);
inner.position.copy(ico.position);
group.add(inner);


const ring = new THREE.Mesh(
  new THREE.TorusGeometry(4, 0.02, 8, 120),
  new THREE.MeshBasicMaterial({ color: gold, transparent: true, opacity: 0.5 })
);
ring.position.copy(ico.position);
ring.rotation.x = 1.2;
group.add(ring);

// particles
const N = mobile ? 900 : 2200;
const pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
for (let i = 0; i < N; i++) {
  pos[i * 3] = (Math.random() - 0.5) * 40;
  pos[i * 3 + 1] = (Math.random() - 0.5) * 60 - 10;
  pos[i * 3 + 2] = (Math.random() - 0.5) * 30 - 5;
  const r = Math.random(), c = r < 0.45 ? gold : r < 0.75 ? blue : violet;
  col.set([c.r, c.g, c.b], i * 3);
}
const pg = new THREE.BufferGeometry();
pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
const points = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.06, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false }));
scene.add(points);

// interaction
let mx = 0, my = 0, sy = 0;
addEventListener('pointermove', e => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
addEventListener('scroll', () => { sy = scrollY / innerHeight; }, { passive: true });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

let visible = true;
document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) loop(); });

const clock = new THREE.Clock();
function loop() {
  if (!visible) return;
  const t = clock.getElapsedTime();
  ico.rotation.x = t * 0.08; ico.rotation.y = t * 0.12;
  inner.rotation.x = -t * 0.3; inner.rotation.y = -t * 0.2;
  ring.rotation.z = t * 0.1;
  points.rotation.y = t * 0.015;
  // scroll dolly: camera travels down through the field
  camera.position.y += ((-sy * 2.2) - camera.position.y) * 0.06;
  camera.position.x += (mx * 1.6 - camera.position.x) * 0.05;
  camera.rotation.x += ((-my * 0.15) - camera.rotation.x) * 0.05;
  group.rotation.y = mx * 0.25;
  const fade = Math.max(0, 1 - sy * 1.1);
  ico.material.opacity = 0.35 * fade; inner.material.opacity = 0.7 * fade; ring.material.opacity = 0.5 * fade;
  group.visible = fade > 0.01;
  renderer.render(scene, camera);
  if (!reduce) requestAnimationFrame(loop);
}
loop();