import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildKonbini } from './konbini.js';
import { buildClerk } from './clerk.js';
import { buildHands, buildPayHand, buildBag, buildCoin } from './hands.js';
import { Sfx } from './sfx.js';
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
clerk.root.position.set(0.05, 0, -1.56);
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
function placePop(obj, text, dy = 0.45) {
  if (obj.isVector3) tmp.copy(obj); else obj.getWorldPosition(tmp);
  tmp.y += dy;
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

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FLAT = new THREE.Quaternion();
const sfx = new Sfx();
const fx = world.fx;
const mw = fx.microwave;

// Vị trí đứng của nhân viên
const CLERK_HOME = V(0.05, 0, -1.56);       // sau quầy, ngay cạnh máy tính tiền
const BENTO_ARM = 0, TOOL_ARM = 1;          // tay cầm hộp cơm / tay cầm máy quét, mở cửa lò
const CARRY_POSE = V(-0.36, 0.5, 0.15);      // hộp cơm cầm sát người, lệch sang bên khi đi
// Lò vi sóng: A = chỗ đứng khi mở/đóng cửa, B = bước lên khi đặt/lấy hộp (cửa đang mở)
const MW = {
  A: V(1.28, 0, -1.66),
  B: V(1.12, 0, -1.66),
  ROT: -Math.PI,                 // quay lưng về phía khách (xoay qua bên phải để hộp không quét qua máy tính tiền)
  B_ROT: -Math.PI + 0.35,
  MID: V(1.4, 1.1, -2.03),       // đưa hộp ra trước người, chưa vào gần lò
  FRONT: V(0.9, 1.05, -2.03),    // ngay trước miệng lò
  INSIDE: V(0.9, 1.02, -2.3),    // trong khoang lò
};
const TRAY = fx.tray.position.clone();
const DRAWER = V(0.5, 1.07, -1.22);         // ngăn kéo tiền (phía nhân viên)

// Tay cầm mép hộp cơm gần người nhân viên
const clerkBack = (d) => V(0, 0, -d).applyQuaternion(clerk.root.quaternion);
const bentoGrip = () => {
  const off = V(0, 0.045, -0.1).applyQuaternion(clerk.root.quaternion);
  return hands.bento.getWorldPosition(new THREE.Vector3()).add(off);
};

const state = { scanned: false, bagged: false };
const payHand = buildPayHand();
const payLayer = new THREE.Group(); // lớp tay trả tiền, gắn theo camera
camera.add(payLayer);
payLayer.add(payHand.root);
let bagMesh = null;
let coins = [];

// Tay người chơi (thẻ / tiền) đi tới một điểm trong cửa hàng
const PAY_OUT = V(0.32, -0.5, -0.55);       // ngoài khung hình (toạ độ theo camera)
async function payHandTo(world, dur = 0.45) {
  const from = payHand.root.position.clone();
  const to = camera.worldToLocal(world.clone());
  await tween(dur, (p) => payHand.root.position.lerpVectors(from, to, p), ease.inOut);
}
async function payHandOut(dur = 0.4) {
  const from = payHand.root.position.clone();
  await tween(dur, (p) => payHand.root.position.lerpVectors(from, PAY_OUT, p), ease.inOut);
  payHand.root.visible = false;
}
function payHandIn() {
  payHand.root.position.copy(PAY_OUT);
  payHand.root.quaternion.set(0, 0, 0, 1);
  payHand.root.rotateX(0.35);
  payHand.root.visible = true;
}

// Mở / đóng cửa lò, bàn tay bám theo tay nắm cửa
async function door(open) {
  await clerk.reach(TOOL_ARM, mw.handle(), 0.3);
  await tween(0.45, (p) => {
    mw.setDoor(open ? p : 1 - p);
    clerk.setHand(TOOL_ARM, mw.handle());
  }, ease.inOut);
  await clerk.rest(TOOL_ARM, 0.25);
}

const actions = {
  async placeBento() {
    scene.attach(hands.bento);
    const handsDrop = tween(0.5, (p) => {
      hands.offsetY = -0.4 * p;
      hands.fit(camera);
    }, ease.inOut);
    await moveBento(world.bentoSpot, FLAT, 0.55, 0.05);
    await handsDrop;
  },

  // Nhân viên quét mã vạch: cầm máy quét → "ピッ" → màn hình hiện tổng tiền
  async scan() {
    if (state.scanned) return;
    state.scanned = true;
    const sc = fx.scanner.obj;
    await clerk.lean(0.15, 0.25);
    await clerk.reach(TOOL_ARM, sc.position.clone().add(V(0, 0.03, -0.06)), 0.35);
    clerk.grab(TOOL_ARM, sc);
    const aim = tween(0.4, (p) => (sc.userData.tilt = 0.9 * p), ease.inOut);
    const above = hands.bento.getWorldPosition(new THREE.Vector3()).add(V(0, 0.2, -0.06));
    await Promise.all([clerk.lean(0.3, 0.4), clerk.carry(TOOL_ARM, sc, above, 0.45), aim]);
    fx.scanner.flash(true);
    sfx.beep();
    placePop(hands.bento, 'ピッ', 0.22);
    fx.setTotal(498);
    await wait(0.25);
    fx.scanner.flash(false);
    await wait(0.2);
    const back = tween(0.4, (p) => (sc.userData.tilt = 0.9 * (1 - p)), ease.inOut);
    await Promise.all([clerk.lean(0.15, 0.4), clerk.carry(TOOL_ARM, sc, fx.scanner.home.pos, 0.45), back]);
    clerk.release(sc);
    sc.position.copy(fx.scanner.home.pos);
    sc.quaternion.copy(fx.scanner.home.quat);
    await Promise.all([clerk.rest(TOOL_ARM, 0.3), clerk.lean(0, 0.3)]);
  },

  // Hâm nóng: cầm hộp → đi tới lò → mở cửa → đặt vào → đóng → chạy → チン → lấy ra → mang về quầy
  async heat() {
    const B = hands.bento;
    await clerk.lean(0.3, 0.3);
    await clerk.reach(BENTO_ARM, bentoGrip(), 0.35);
    clerk.grab(BENTO_ARM, B);
    await clerk.carry(BENTO_ARM, B, world.bentoSpot.clone().add(V(0, 0.08, 0)), 0.25); // nhấc lên
    await clerk.lean(0, 0.3);
    await clerk.reachLocal(BENTO_ARM, CARRY_POSE, 0.35);
    clerk.setRest(TOOL_ARM, 'hang');
    clerk.setRest(BENTO_ARM, 'hang');
    await Promise.all([clerk.rest(TOOL_ARM, 0.4), clerk.walkTo(CLERK_HOME, MW.ROT, 0.55)]); // quay người tại chỗ
    await clerk.walkTo(MW.A, MW.ROT, 0.8);

    // Cửa bản lề trái mở ra phía trước → đứng lùi sang phải khi mở/đóng để cửa không quẹt vào người
    await door(true);
    await clerk.walkTo(MW.B, MW.B_ROT, 0.45);
    await clerk.carry(BENTO_ARM, B, MW.MID, 0.3);
    await clerk.carry(BENTO_ARM, B, MW.FRONT, 0.35);
    await clerk.carry(BENTO_ARM, B, MW.INSIDE, 0.35);
    clerk.release(B);
    await clerk.reach(BENTO_ARM, bentoGrip().add(clerkBack(0.2)), 0.25); // rút tay ra khỏi lò
    await clerk.rest(BENTO_ARM, 0.25);
    await clerk.walkTo(MW.A, MW.ROT, 0.45);
    await door(false);

    mw.setOn(true);
    sfx.hum(1.3);
    await wait(1.3);
    mw.setOn(false);
    sfx.ding();
    placePop(mw.group, 'チン！');
    await wait(0.4);

    await door(true);
    await clerk.walkTo(MW.B, MW.B_ROT, 0.45);
    await clerk.reach(BENTO_ARM, bentoGrip(), 0.35);
    clerk.grab(BENTO_ARM, B);
    await clerk.carry(BENTO_ARM, B, MW.FRONT, 0.35);
    await clerk.carry(BENTO_ARM, B, MW.MID, 0.3);
    await clerk.reachLocal(BENTO_ARM, CARRY_POSE, 0.3);
    await clerk.walkTo(MW.A, MW.ROT, 0.45);
    await door(false);

    await clerk.walkTo(CLERK_HOME, MW.ROT, 0.8);
    await clerk.walkTo(CLERK_HOME, 0, 0.55);
    clerk.setRest(TOOL_ARM, 'counter');
    clerk.setRest(BENTO_ARM, 'counter');
    clerk.rest(TOOL_ARM, 0.35);
    await clerk.lean(0.3, 0.3);
    await clerk.carry(BENTO_ARM, B, world.bentoSpot.clone().add(V(0, 0.08, 0)), 0.4);
    await clerk.carry(BENTO_ARM, B, world.bentoSpot, 0.2);
    clerk.release(B);
    B.position.copy(world.bentoSpot);
    B.quaternion.identity();
    await Promise.all([clerk.rest(BENTO_ARM, 0.3), clerk.lean(0, 0.3)]);
  },

  async bag() {
    state.bagged = true;
    fx.setTotal(501);
    placePop(fx.totalScreen, '+3円', 0.12);
    await wait(0.8);
  },

  // Trả bằng thẻ: chạm thẻ vào máy → "ピピッ"
  async payCard() {
    payHandIn();
    const top = fx.terminal.obj.position.clone().add(V(0, 0.09, 0.02));
    await payHandTo(top, 0.5);
    await payHandTo(top.clone().add(V(0, -0.04, 0)), 0.2);
    fx.terminal.flash(true);
    sfx.card();
    placePop(fx.terminal.obj, 'ピピッ', 0.2);
    await wait(0.45);
    fx.terminal.flash(false);
    await payHandOut();
  },

  // Trả tiền mặt: đặt tiền vào khay → nhân viên lấy → trả tiền thối vào khay
  async payCash() {
    const paid = state.bagged ? [500, 1] : [500];
    payHandIn();
    payHand.card.visible = false;
    coins = paid.map((y, i) => {
      const c = buildCoin(y);
      c.position.set(-0.015 + i * 0.035, 0.002, -0.01);
      payHand.root.add(c);
      return c;
    });
    const over = TRAY.clone().add(V(0, 0.1, 0));
    await payHandTo(over, 0.5);
    await payHandTo(TRAY.clone().add(V(0, 0.03, 0)), 0.2);
    coins.forEach((c) => scene.attach(c));
    coins.forEach((c, i) => c.position.copy(TRAY).add(V(-0.03 + i * 0.05, 0.012, 0)));
    sfx.coin();
    await payHandOut(0.35);
    payHand.card.visible = true;

    // nhân viên lấy tiền trong khay cho vào ngăn kéo
    await clerk.lean(0.35, 0.3);
    await clerk.reach(TOOL_ARM, TRAY.clone().add(V(0, 0.04, -0.03)), 0.4);
    coins.forEach((c) => clerk.grab(TOOL_ARM, c));
    await Promise.all([clerk.reach(TOOL_ARM, DRAWER, 0.4), clerk.lean(0.1, 0.4)]);
    coins.forEach((c) => c.removeFromParent());
    coins = [];
    sfx.coin();
    await wait(0.2);

    if (!state.bagged) {
      // 500 − 498 = 2 yên tiền thối, đặt lại vào khay
      coins = [0, 1].map((i) => {
        const c = buildCoin(1);
        c.position.set(i * 0.035 - 0.017, -0.02, 0.03);
        clerk.arms[TOOL_ARM].grip.add(c);
        return c;
      });
      await Promise.all([clerk.reach(TOOL_ARM, TRAY.clone().add(V(0, 0.04, -0.03)), 0.45), clerk.lean(0.35, 0.45)]);
      coins.forEach((c) => scene.attach(c));
      coins.forEach((c, i) => c.position.copy(TRAY).add(V(-0.02 + i * 0.04, 0.012, 0)));
      sfx.coin();
      placePop(TRAY, 'おつり 2円', 0.18);
    }
    await Promise.all([clerk.rest(TOOL_ARM, 0.35), clerk.lean(0, 0.35)]);

    if (coins.length) {
      // người chơi lấy tiền thối
      await wait(0.3);
      payHandIn();
      payHand.card.visible = false;
      await payHandTo(TRAY.clone().add(V(0, 0.03, 0)), 0.5);
      coins.forEach((c) => payHand.root.attach(c));
      await payHandOut(0.4);
      coins.forEach((c) => c.removeFromParent());
      coins = [];
      payHand.card.visible = true;
    }
  },

  // Đưa hàng: (bỏ vào túi nếu có) → đưa qua quầy → người chơi cầm lấy
  async handOver() {
    const B = hands.bento;
    if (state.bagged && !bagMesh) {
      bagMesh = buildBag();
      bagMesh.scale.setScalar(0.001);
      B.add(bagMesh);
      await tween(0.35, (p) => bagMesh.scale.setScalar(Math.max(0.001, p)), ease.back);
    }
    await clerk.lean(0.3, 0.3);
    await clerk.reach(BENTO_ARM, bentoGrip(), 0.35);
    clerk.grab(BENTO_ARM, B);
    await Promise.all([clerk.carry(BENTO_ARM, B, V(-0.04, 1.05, -0.62), 0.55), clerk.lean(0.4, 0.55)]);
    // tay người chơi vươn ra quầy để nhận
    const fromY = hands.offsetY;
    await tween(0.45, (p) => {
      hands.offsetY = fromY * (1 - p);
      hands.offsetZ = -0.42 * p;
      hands.fit(camera);
    }, ease.out);
    hands.holder.attach(B);
    const p0 = B.position.clone(), q0 = B.quaternion.clone(), s0 = B.scale.clone();
    await tween(0.25, (p) => {
      B.position.lerpVectors(p0, V(0, -0.025, 0), p);
      B.quaternion.slerpQuaternions(q0, FLAT, p);
      B.scale.lerpVectors(s0, V(1, 1, 1), p);
    }, ease.inOut);
    // rút tay về, nhân viên trở lại tư thế nghỉ
    const pull = tween(0.45, (p) => { hands.offsetZ = -0.42 * (1 - p); hands.fit(camera); }, ease.inOut);
    await Promise.all([pull, clerk.rest(BENTO_ARM, 0.4), clerk.lean(0, 0.4)]);
  },

  // Chơi lại: đưa mọi thứ về như lúc đầu
  async restart() {
    const B = hands.bento;
    clerk.reset(CLERK_HOME);
    if (bagMesh) { bagMesh.removeFromParent(); bagMesh = null; }
    coins.forEach((c) => c.removeFromParent());
    coins = [];
    const sc = fx.scanner.obj;
    scene.attach(sc);
    sc.position.copy(fx.scanner.home.pos);
    sc.quaternion.copy(fx.scanner.home.quat);
    fx.scanner.flash(false);
    fx.terminal.flash(false);
    fx.setTotal(null);
    mw.setOn(false);
    mw.setDoor(0);
    payHand.root.visible = false;
    payHand.card.visible = true;
    Object.assign(state, { scanned: false, bagged: false });
    if (B.parent !== hands.holder) {
      hands.holder.add(B);
      B.position.set(0, -0.025, 0);
      B.quaternion.identity();
      B.scale.set(1, 1, 1);
      hands.offsetY = -0.4;
    }
    hands.offsetZ = 0;
    const fromY = hands.offsetY;
    await tween(0.4, (p) => {
      hands.offsetY = fromY * (1 - p);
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
  // tay người chơi gắn vào camera → ẩn khi xoay camera tự do
  hands.root.visible = !controls.enabled;
  payLayer.visible = !controls.enabled;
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
// JP.paused = true → dừng đồng hồ thật (director mode / kiểm thử tự gọi tick).
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!window.JP?.paused) tick(dt);
});

document.documentElement.classList.remove('loading');
// Chạy tay N giây (mỗi bước 1/30s) — dùng để kiểm thử và cho director mode.
const advance = async (seconds, fps = 30) => {
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    tick(1 / fps);
    await Promise.resolve();
  }
};
window.JP = { controls, MW, CARRY_POSE, THREE, scene, camera, clerk, hands, world, dialogue, actions, voice, sfx, state, tick, advance };

// Trình duyệt chỉ cho phát tiếng sau khi người dùng bấm → màn "Bấm để bắt đầu".
const startEl = document.getElementById('start');
startEl.classList.remove('hidden');
startEl.querySelector('button').onclick = () => {
  startEl.classList.add('hidden');
  sfx.unlock();
  dialogue.start();
};
document.getElementById('btn-sound').onclick = (e) => {
  voice.enabled = !voice.enabled;
  if (!voice.enabled) voice.stop();
  sfx.enabled = voice.enabled;
  e.currentTarget.classList.toggle('on', voice.enabled);
  e.currentTarget.textContent = voice.enabled ? 'Âm thanh: bật' : 'Âm thanh: tắt';
};
