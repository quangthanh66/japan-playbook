import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PAL, toon, mesh, sign, fitText } from './toon.js';

// Tay của người chơi (góc nhìn thứ nhất) đang cầm hộp cơm bento.
// Gắn vào camera nên luôn nằm ở mép dưới màn hình.

export function buildBento() {
  const b = new THREE.Group();
  const base = mesh(new RoundedBoxGeometry(0.26, 0.05, 0.18, 2, 0.012), toon(0x2a2a30), { line: 0.004 });
  base.position.y = 0.025;
  b.add(base);
  const rice = mesh(new RoundedBoxGeometry(0.13, 0.03, 0.15, 2, 0.01), toon(0xffffff), { line: 0.003 });
  rice.position.set(-0.055, 0.055, 0);
  b.add(rice);
  const ume = mesh(new THREE.SphereGeometry(0.014, 10, 8), toon(0xd9364a), { line: 0.002 });
  ume.position.set(-0.055, 0.074, 0);
  b.add(ume);
  for (let i = 0; i < 3; i++) {
    const k = mesh(new THREE.IcosahedronGeometry(0.024, 1), toon(0xd9932f), { line: 0.003 });
    k.scale.set(1.1, 0.8, 1);
    k.position.set(0.06 + (i % 2) * 0.03, 0.065, -0.045 + i * 0.045);
    b.add(k);
  }
  const leaf = mesh(new THREE.BoxGeometry(0.004, 0.035, 0.12), toon(0x4caf50), { line: 0 });
  leaf.position.set(0.012, 0.06, 0);
  b.add(leaf);
  const lid = new THREE.Mesh(
    new RoundedBoxGeometry(0.265, 0.045, 0.185, 2, 0.012),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false })
  );
  lid.position.y = 0.072;
  b.add(lid);
  const band = mesh(new THREE.BoxGeometry(0.03, 0.098, 0.19), toon(PAL.coral), { line: 0 });
  band.position.set(0.0, 0.048, 0);
  b.add(band);
  const label = sign(0.1, 0.045, 64, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffc93c'; ctx.fillRect(0, 0, w, h * 0.3);
    fitText(ctx, 'からあげ弁当', w / 2, h * 0.66, w - 8, 26, { color: '#2b2233' });
  }, { lit: false });
  label.rotation.x = -Math.PI / 2;
  label.position.set(0.07, 0.0952, 0.05);
  b.add(label);
  return b;
}

function makeHand(side) {
  const skin = toon(PAL.skin);
  const sleeveMat = toon(0x5468b8);
  const h = new THREE.Group();
  // lòng bàn tay đỡ phía dưới
  const palm = mesh(new RoundedBoxGeometry(0.085, 0.032, 0.1, 3, 0.014), skin, { line: 0.004 });
  palm.position.set(0, -0.018, 0);
  h.add(palm);
  // 4 ngón cong lên ôm cạnh hộp
  for (let i = 0; i < 4; i++) {
    const f = mesh(new THREE.CapsuleGeometry(0.011, 0.03, 4, 8), skin, { line: 0.003 });
    f.position.set(side * -0.045, 0.004, -0.036 + i * 0.024);
    f.rotation.z = side * 0.25;
    h.add(f);
  }
  // ngón cái đè lên nắp
  const thumb = mesh(new THREE.CapsuleGeometry(0.013, 0.045, 4, 8), skin, { line: 0.003 });
  thumb.position.set(side * 0.005, 0.1, 0.03);
  thumb.rotation.set(Math.PI / 2 - 0.3, side * 0.5, 0);
  h.add(thumb);
  const thumbBase = mesh(new THREE.SphereGeometry(0.022, 10, 8), skin, { line: 0.003 });
  thumbBase.position.set(side * 0.03, 0.03, 0.055);
  h.add(thumbBase);
  // cổ tay + tay áo kéo ra ngoài khung hình
  const sleeve = mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.4, 16), sleeveMat, { line: 0.005 });
  const dir = new THREE.Vector3(side * 0.35, -0.55, 0.75).normalize();
  sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate());
  sleeve.position.copy(dir.clone().multiplyScalar(0.25)).add(new THREE.Vector3(side * 0.01, -0.02, 0.04));
  h.add(sleeve);
  const cuff = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), toon(0xffffff), { line: 0.004 });
  cuff.quaternion.copy(sleeve.quaternion);
  cuff.position.copy(dir.clone().multiplyScalar(0.06)).add(new THREE.Vector3(side * 0.01, -0.02, 0.04));
  h.add(cuff);
  return h;
}

export function buildHands() {
  const root = new THREE.Group();     // gắn vào camera
  const holder = new THREE.Group();   // nghiêng để mặt hộp hướng về mắt người chơi
  holder.rotation.x = 0.55;
  holder.scale.setScalar(0.78);
  root.add(holder);
  const bento = buildBento();
  bento.position.set(0, -0.025, 0);
  holder.add(bento);
  const left = makeHand(-1);
  left.position.set(-0.125, 0, 0.01);
  const right = makeHand(1);
  right.position.set(0.125, 0, 0.01);
  holder.add(left, right);

  const api = {
    root,
    holder,
    bento,
    hands: [left, right],
    baseY: 0,
    // Đặt tay theo góc nhìn: luôn nằm gần mép dưới, cả ở khung ngang lẫn dọc 9:16.
    fit(camera) {
      const dist = 0.62;
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist;
      api.baseY = -halfH * 0.7;
      root.position.set(0, api.baseY + api.offsetY, -dist);
    },
    offsetY: 0,
  };
  return api;
}
