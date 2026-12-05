import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildKonbini } from './konbini.js';
import { buildClerk } from './clerk.js';
import { buildHands } from './hands.js';
import { Dialogue } from './dialogue.js';
import { Voice } from './voice.js';
import { tween, wait, ease, updateTweens } from './tween.js';

// Chờ font Nhật tải xong rồi mới vẽ biển hiệu (tránh chữ bị font dự phòng).
try {
  await Promise.race([
    Promise.all([
      document.fonts.load('900 64px "Noto Sans JP"'),
      document.fonts.load('700 64px "Noto Sans JP"'),
      document.fonts.load('800 32px "Nunito"'),
    ]),
    new Promise((r) => setTimeout(r, 4000)),
  ]);
} catch { /* offline: dùng font hệ thống */ }

const stage = document.getElementById('stage');
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf6efe2);

scene.add(new THREE.HemisphereLight(0xfffaf0, 0xc9c0b0, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(1.4, 4.2, 2.2);
sun.target.position.set(0, 0.9, -1.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 3, bottom: -3, near: 0.5, far: 10 });
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const camera = new THREE.PerspectiveCamera(50, 1, 0.03, 40);
const CAM_POS = new THREE.Vector3(0, 1.55, 0.6);
const CAM_TARGET = new THREE.Vector3(0, 1.2, -1.5);
camera.position.copy(CAM_POS);
camera.lookAt(CAM_TARGET);
scene.add(camera);

const world = buildKonbini(scene);
const clerk = buildClerk();
clerk.root.position.set(-0.05, 0, -1.55);
scene.add(clerk.root);
const hands = buildHands();
camera.add(hands.root);

// ---------- Kích thước khung (ngang 16:9 hoặc dọc 9:16) ----------
function resize() {
  const r = stage.getBoundingClientRect();
  renderer.setSize(r.width, r.height, false);
  camera.aspect = r.width / r.height;
  camera.fov = camera.aspect < 1 ? 64 : 50;
  camera.updateProjectionMatrix();
  hands.fit(camera);
}
new ResizeObserver(resize).observe(stage);
resize();

// ---------- Hành động trong kịch bản ----------
const popEl = document.getElementById('pop');
const tmp = new THREE.Vector3();
function placePop(obj, text) {
  obj.getWorldPosition(tmp);
  tmp.y += 0.45;
  tmp.project(camera);
  const r = stage.getBoundingClientRect();
  popEl.textContent = text;
  popEl.style.left = `${(tmp.x * 0.5 + 0.5) * r.width}px`;
  popEl.style.top = `${(-tmp.y * 0.5 + 0.5) * r.height}px`;
  popEl.className = 'pop';
  void popEl.offsetWidth;
  popEl.classList.add('show');
}

async function moveBento(to, toQuat, dur, arc = 0) {
  const b = hands.bento;
  const from = b.position.clone();
  const fromQ = b.quaternion.clone();
  await tween(dur, (p) => {
    b.position.lerpVectors(from, to, p);
    b.position.y += Math.sin(p * Math.PI) * arc;
    b.quaternion.slerpQuaternions(fromQ, toQuat, p);
  }, ease.inOut);
}

const FLAT = new THREE.Quaternion();
const actions = {
  async placeBento() {
    scene.attach(hands.bento);
    const handsDrop = tween(0.5, (p) => {
      hands.offsetY = -0.4 * p;
      hands.fit(camera);
    }, ease.inOut);
    await moveBento(world.bentoSpot, FLAT, 0.55, 0.05);
    await handsDrop;
    hands.holder.visible = true;
  },
  async heat() {
    const mwPos = new THREE.Vector3(0.95, 1.03, -2.3);
    clerk.lookAt(1.1);
    await moveBento(mwPos, FLAT, 0.7, 0.35);
    world.fx.microwave.setOn(true);
    await wait(1.3);
    world.fx.microwave.setOn(false);
    placePop(world.fx.microwave.group, 'チン！');
    await wait(0.5);
    await moveBento(world.bentoSpot, FLAT, 0.7, 0.35);
    clerk.lookAt(0);
  },
  async bag() {
    world.fx.setTotal(501);
    placePop(clerk.head, '+3円');
    await wait(0.6);
  },
  async restart() {
    world.fx.setTotal(498);
    world.fx.microwave.setOn(false);
    hands.holder.add(hands.bento);
    hands.bento.position.set(0, -0.025, 0);
    hands.bento.quaternion.identity();
    await tween(0.4, (p) => {
      hands.offsetY = -0.4 * (1 - p);
      hands.fit(camera);
    }, ease.out);
  },
};

const script = await (await fetch('scenes/konbini-01.json')).json();
// Ngôn ngữ người xem: mặc định tiếng Việt; thêm ?lang=en để xem bản tiếng Anh.
const lang = new URLSearchParams(location.search).get('lang') || 'vi';
document.documentElement.lang = lang;
const voice = new Voice(script.id);
await voice.load();
const dialogue = new Dialogue({ script, clerk, actions, stage, camera, voice, lang });
document.querySelector('.loc').textContent = `ひだまりマート · ${lang === 'vi' ? 'Cửa hàng tiện lợi' : 'Konbini'}`;

// ---------- Thanh công cụ xem thử ----------
const controls = new OrbitControls(camera, canvas);
controls.enabled = false;
controls.target.copy(CAM_TARGET);
const pointer = new THREE.Vector2();
stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
});

document.getElementById('btn-portrait').onclick = (e) => {
  document.body.classList.toggle('portrait');
  e.currentTarget.classList.toggle('on');
};
document.getElementById('btn-romaji').onclick = (e) => {
  document.body.classList.toggle('show-romaji');
  e.currentTarget.classList.toggle('on');
};
document.getElementById('btn-free').onclick = (e) => {
  controls.enabled = !controls.enabled;
  e.currentTarget.classList.toggle('on', controls.enabled);
  if (!controls.enabled) {
    camera.position.copy(CAM_POS);
    camera.lookAt(CAM_TARGET);
    controls.target.copy(CAM_TARGET);
  }
};
document.getElementById('btn-restart').onclick = () => location.reload();

// ---------- Vòng lặp ----------
const clock = new THREE.Clock();
let t = 0;
const look = new THREE.Vector3().copy(CAM_TARGET);
function tick(dt) {
  t += dt;
  updateTweens(dt);
  clerk.update(dt, t);
  if (controls.enabled) {
    controls.update();
  } else {
    // nhìn theo chuột một chút + đầu lắc nhẹ cho có cảm giác "người thật"
    look.lerp(tmp.set(CAM_TARGET.x + pointer.x * 0.25, CAM_TARGET.y - pointer.y * 0.12, CAM_TARGET.z), 0.06);
    camera.position.set(CAM_POS.x + Math.sin(t * 0.7) * 0.006, CAM_POS.y + Math.sin(t * 1.3) * 0.004, CAM_POS.z);
    camera.lookAt(look);
  }
  dialogue.update();
  renderer.render(scene, camera);
}
// Đồng hồ thật khi chơi; "director mode" sau này sẽ gọi tick(1/30) từng khung hình.
renderer.setAnimationLoop(() => tick(Math.min(clock.getDelta(), 0.05)));

document.documentElement.classList.remove('loading');
// Chạy tay N giây (mỗi bước 1/30s) — dùng để kiểm thử và cho director mode.
const advance = async (seconds, fps = 30) => {
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    tick(1 / fps);
    await Promise.resolve();
  }
};
window.JP = { THREE, scene, camera, clerk, hands, world, dialogue, actions, voice, tick, advance };

// Trình duyệt chỉ cho phát tiếng sau khi người dùng bấm → màn "Bấm để bắt đầu".
const startEl = document.getElementById('start');
startEl.classList.remove('hidden');
startEl.querySelector('button').onclick = () => {
  startEl.classList.add('hidden');
  dialogue.start();
};
document.getElementById('btn-sound').onclick = (e) => {
  voice.enabled = !voice.enabled;
  if (!voice.enabled) voice.stop();
  e.currentTarget.classList.toggle('on', voice.enabled);
  e.currentTarget.textContent = voice.enabled ? 'Âm thanh: bật' : 'Âm thanh: tắt';
};
