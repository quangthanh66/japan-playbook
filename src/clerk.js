import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PAL, toon, mesh, canvasTexture, sign, fitText } from './toon.js';
import { tween, ease } from './tween.js';

// Nhân viên cửa hàng — nhân vật riêng của Japan Playbook.
// Khuôn mặt là "sprite" vẽ bằng canvas: đổi mắt/miệng để thể hiện cảm xúc.

const MOODS = {
  neutral: { eyes: 'open', mouth: 'smile' },
  happy: { eyes: 'happy', mouth: 'open' },
  awkward: { eyes: 'side', mouth: 'wavy', sweat: true },
};

function drawFace(ctx, W, H, st) {
  ctx.clearRect(0, 0, W, H);
  const ink = '#2b2233';
  // má hồng
  ctx.fillStyle = 'rgba(255,120,120,0.42)';
  for (const x of [150, 362]) {
    ctx.beginPath(); ctx.ellipse(x, 334, 38, 20, 0, 0, Math.PI * 2); ctx.fill();
  }
  // mắt
  const ey = 272;
  for (const ex of [196, 316]) {
    ctx.fillStyle = ink; ctx.strokeStyle = ink; ctx.lineWidth = 11; ctx.lineCap = 'round';
    if (st.blink || st.eyes === 'closed') {
      ctx.beginPath(); ctx.moveTo(ex - 20, ey + 4); ctx.quadraticCurveTo(ex, ey + 14, ex + 20, ey + 4); ctx.stroke();
    } else if (st.eyes === 'happy') {
      ctx.beginPath(); ctx.moveTo(ex - 22, ey + 8); ctx.quadraticCurveTo(ex, ey - 22, ex + 22, ey + 8); ctx.stroke();
    } else {
      const dx = st.eyes === 'side' ? 9 : 0;
      ctx.beginPath(); ctx.ellipse(ex + dx, ey, 17, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ex + dx - 5, ey - 10, 6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // miệng
  const mx = 256, my = 356;
  ctx.strokeStyle = ink; ctx.lineWidth = 9; ctx.lineCap = 'round';
  const mouth = st.talk ? 'open' : st.mouth;
  if (mouth === 'open') {
    ctx.fillStyle = '#8c2f39';
    ctx.beginPath(); ctx.moveTo(mx - 26, my - 6); ctx.quadraticCurveTo(mx, my + 40, mx + 26, my - 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff8a8a';
    ctx.beginPath(); ctx.ellipse(mx, my + 14, 11, 6, 0, 0, Math.PI * 2); ctx.fill();
  } else if (mouth === 'wavy') {
    ctx.beginPath(); ctx.moveTo(mx - 26, my);
    for (let i = 1; i <= 4; i++) ctx.lineTo(mx - 26 + i * 13, my + (i % 2 ? -7 : 5));
    ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(mx - 20, my - 4); ctx.quadraticCurveTo(mx, my + 14, mx + 20, my - 4); ctx.stroke();
  }
  // giọt mồ hôi (ngượng)
  if (st.sweat) {
    ctx.fillStyle = '#7cc7ff'; ctx.strokeStyle = ink; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(398, 150);
    ctx.quadraticCurveTo(372, 196, 398, 206); ctx.quadraticCurveTo(424, 196, 398, 150);
    ctx.fill(); ctx.stroke();
  }
}

export function buildClerk() {
  const root = new THREE.Group();
  const upper = new THREE.Group(); // xoay quanh hông để cúi chào
  upper.position.y = 0.62;
  root.add(upper);

  const shirt = toon(0x3d7fb0);
  const apron = toon(PAL.sun);
  const skin = toon(PAL.skin);

  const body = mesh(new THREE.CapsuleGeometry(0.25, 0.5, 6, 18), shirt);
  body.scale.set(1.05, 1, 0.78);
  body.position.y = 0.4;
  upper.add(body);

  const apronM = mesh(new RoundedBoxGeometry(0.42, 0.52, 0.05, 2, 0.02), apron, { line: 0.006 });
  apronM.position.set(0, 0.3, 0.19);
  upper.add(apronM);
  const apronStripe = mesh(new THREE.BoxGeometry(0.42, 0.04, 0.052), toon(PAL.teal), { line: 0 });
  apronStripe.position.set(0, 0.5, 0.19);
  upper.add(apronStripe);
  const tag = sign(0.11, 0.05, 64, (ctx, w, h) => {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 6; ctx.strokeStyle = '#2b2233'; ctx.strokeRect(0, 0, w, h);
    fitText(ctx, 'たなか', w / 2, h / 2 + 2, w - 12, 40, { color: '#2b2233' });
  }, { lit: false });
  tag.position.set(-0.1, 0.42, 0.218);
  upper.add(tag);

  // Đầu
  const head = new THREE.Group();
  head.position.y = 0.98;
  upper.add(head);
  const R = 0.22;
  const skull = mesh(new THREE.SphereGeometry(R, 32, 20), skin, { line: 0.008 });
  head.add(skull);
  for (const sx of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.05, 12, 10), skin, { line: 0.005 });
    ear.position.set(sx * R * 0.98, -0.01, 0);
    ear.scale.set(0.6, 1, 0.8);
    head.add(ear);
  }

  const faceTex = canvasTexture(512, 512, (ctx, w, h) => drawFace(ctx, w, h, { ...MOODS.neutral }));
  const face = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.006, 32, 16, Math.PI / 2 - 0.8, 1.6, Math.PI / 2 - 0.75, 1.5),
    new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false })
  );
  head.add(face);

  // Tóc + mũ đồng phục
  const hairMat = toon(PAL.hair);
  const hairBack = mesh(new THREE.SphereGeometry(R * 1.03, 28, 16, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.62), hairMat, { line: 0.006 });
  head.add(hairBack);
  const cap = mesh(new THREE.SphereGeometry(R * 1.07, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.4), toon(PAL.teal), { line: 0.008 });
  cap.rotation.x = -0.12;
  head.add(cap);
  const visor = mesh(new RoundedBoxGeometry(0.27, 0.022, 0.13, 2, 0.01), toon(PAL.tealDark), { line: 0.006 });
  visor.position.set(0, 0.105, 0.2);
  visor.rotation.x = 0.18;
  head.add(visor);
  const capLogo = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), new THREE.MeshBasicMaterial({ color: PAL.sun }));
  capLogo.position.set(0, 0.155, 0.17);
  capLogo.rotation.x = -0.75;
  head.add(capLogo);

  // Chân (nằm sau quầy nên người chơi không thấy, nhưng phải có để góc máy khác không bị lộ)
  const pants = toon(0x2f3550);
  const shoeMat = toon(0x24242a);
  const legs = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group(); // khớp hông
    pivot.position.set(sx * 0.1, 0.62, 0);
    root.add(pivot);
    const leg = mesh(new THREE.CapsuleGeometry(0.085, 0.42, 6, 12), pants, { line: 0.006 });
    leg.position.y = -0.3;
    pivot.add(leg);
    const shoe = mesh(new RoundedBoxGeometry(0.12, 0.06, 0.2, 2, 0.025), shoeMat, { line: 0.005 });
    shoe.position.set(0, -0.59, 0.035);
    pivot.add(shoe);
    legs.push(pivot);
  }

  // Tay: vai cố định, bàn tay di chuyển được (để cầm đồ, quét mã, đưa hàng)
  const UP = new THREE.Vector3(0, 1, 0);
  const arms = [-1, 1].map((sx) => {
    const shoulder = new THREE.Vector3(sx * 0.27, 0.75, 0);
    const rest = new THREE.Vector3(sx * 0.2, 0.38, 0.42); // đặt nhẹ lên quầy
    const L0 = rest.distanceTo(shoulder) - 0.12;
    const arm = mesh(new THREE.CapsuleGeometry(0.06, L0, 6, 12), shirt, { line: 0.006 });
    upper.add(arm);
    const hand = mesh(new THREE.SphereGeometry(0.065, 14, 12), skin, { line: 0.006 });
    hand.scale.set(1, 0.7, 1.2);
    upper.add(hand);
    const grip = new THREE.Group(); // điểm cầm (không bị co giãn như bàn tay)
    upper.add(grip);
    const hang = new THREE.Vector3(sx * 0.3, 0.22, 0.1);
    return { sx, shoulder, rest, counter: rest.clone(), hang, L0, arm, hand, grip, pos: rest.clone() };
  });
  const layoutArm = (a) => {
    const dir = a.pos.clone().sub(a.shoulder);
    const len = dir.length();
    a.arm.position.copy(a.shoulder).add(a.pos).multiplyScalar(0.5);
    a.arm.quaternion.setFromUnitVectors(UP, dir.normalize());
    a.arm.scale.y = Math.max(0.3, (len - 0.12) / a.L0);
    a.hand.position.copy(a.pos);
    a.grip.position.copy(a.pos);
  };
  arms.forEach(layoutArm);

  // Giữ đồ đang cầm luôn thăng bằng theo hướng người nhân viên
  const held = new Set();
  const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qt = new THREE.Quaternion();
  const _X = new THREE.Vector3(1, 0, 0);
  const keepLevel = () => {
    if (!held.size) return;
    root.updateWorldMatrix(true, true);
    for (const obj of held) {
      // đồ đã bị bỏ đi / chuyển chỗ khác → thôi giữ
      if (!arms.some((a) => a.grip === obj.parent)) { held.delete(obj); continue; }
      _qt.setFromAxisAngle(_X, obj.userData.tilt || 0);
      _q.copy(root.quaternion).multiply(obj.userData.relQ).multiply(_qt); // hướng mong muốn (thế giới)
      obj.parent.getWorldQuaternion(_qp);
      obj.quaternion.copy(_qp.invert().multiply(_q));
    }
  };

  // ---------- Trạng thái & hoạt ảnh ----------
  const st = { ...MOODS.neutral, blink: false, talk: false };
  let blinkTimer = 2.5, talkLeft = 0, talkFlip = 0;
  const redraw = () => {
    drawFace(faceTex.userData.ctx, 512, 512, st);
    faceTex.needsUpdate = true;
  };

  // Cúi người: gập ở hông, hông lùi ra sau một chút (người thật cũng vậy → bụng không chạm quầy)
  const bend = (a) => { upper.rotation.x = a; upper.position.z = -0.3 * a; };

  const api = {
    root,
    head,
    setMood(name) {
      Object.assign(st, { sweat: false }, MOODS[name] || MOODS.neutral);
      redraw();
    },
    talk(seconds) { talkLeft = seconds; },
    async bow() {
      await tween(0.35, (p) => bend(p * 0.32), ease.out);
      await tween(0.45, (p) => bend(0.32 * (1 - p)), ease.inOut);
    },
    async nod() {
      await tween(0.18, (p) => (head.rotation.x = p * 0.25), ease.out);
      await tween(0.25, (p) => (head.rotation.x = 0.25 * (1 - p)));
    },
    arms,
    // Chọn tay gần mục tiêu hơn (theo toạ độ của nhân viên)
    armFor(world) {
      upper.updateWorldMatrix(true, false);
      return upper.worldToLocal(world.clone()).x < 0 ? 0 : 1;
    },
    // Đưa bàn tay tới một điểm (toạ độ thế giới). Điểm đích được tính lại mỗi khung hình
    // nên vẫn đúng khi nhân viên đang cúi người hoặc đang đi.
    async reach(i, world, dur = 0.35) {
      const a = arms[i];
      const from = a.pos.clone();
      const target = world.clone();
      await tween(dur, (p) => {
        upper.updateWorldMatrix(true, false);
        a.pos.lerpVectors(from, upper.worldToLocal(target.clone()), p);
        layoutArm(a);
      }, ease.inOut);
    },
    async reachLocal(i, target, dur = 0.35) {
      const a = arms[i];
      const from = a.pos.clone();
      await tween(dur, (p) => { a.pos.lerpVectors(from, target, p); layoutArm(a); }, ease.inOut);
    },
    // Đặt bàn tay ngay lập tức (dùng khi tay bám theo cửa lò đang mở)
    setHand(i, world) {
      upper.updateWorldMatrix(true, false);
      arms[i].pos.copy(upper.worldToLocal(world.clone()));
      layoutArm(arms[i]);
    },
    rest(i, dur = 0.3) { return api.reachLocal(i, arms[i].rest.clone(), dur); },
    // Cúi người về phía trước (với tới đồ ở xa trên quầy)
    lean(angle, dur = 0.3) {
      const from = upper.rotation.x;
      return tween(dur, (p) => bend(from + (angle - from) * p), ease.inOut);
    },
    // Cầm đồ: đồ vật đi theo bàn tay cho tới khi thả. Đồ luôn giữ thăng bằng
    // (không nghiêng theo khi nhân viên cúi người); userData.tilt = nghiêng có chủ ý (máy quét).
    grab(i, obj) {
      root.updateWorldMatrix(true, false);
      obj.updateWorldMatrix(true, false);
      const q = new THREE.Quaternion();
      obj.getWorldQuaternion(q);
      obj.userData.relQ = root.quaternion.clone().invert().multiply(q);
      obj.userData.tilt = 0;
      arms[i].grip.attach(obj);
      held.add(obj);
    },
    release(obj) { held.delete(obj); root.parent.attach(obj); },
    // Tư thế "nghỉ" của tay: 'counter' = đặt lên quầy, 'hang' = buông thõng (khi đi lại, đứng ở lò)
    setRest(i, mode) { arms[i].rest.copy(mode === 'hang' ? arms[i].hang : arms[i].counter); },
    // Di chuyển bàn tay sao cho đồ đang cầm tới đúng điểm đích
    async carry(i, obj, worldTarget, dur = 0.4) {
      const gripW = new THREE.Vector3(), objW = new THREE.Vector3();
      arms[i].grip.getWorldPosition(gripW);
      obj.getWorldPosition(objW);
      return api.reach(i, worldTarget.clone().add(gripW.sub(objW)), dur);
    },
    // Đi tới vị trí mới + xoay người, chân bước theo
    async walkTo(pos, rotY, dur = 0.7) {
      const fromP = root.position.clone();
      const fromR = root.rotation.y;
      await tween(dur, (p) => {
        root.position.lerpVectors(fromP, pos, p);
        root.rotation.y = fromR + (rotY - fromR) * p;
        const swing = Math.sin(p * Math.PI * 4) * 0.45 * Math.sin(p * Math.PI);
        legs[0].rotation.x = swing;
        legs[1].rotation.x = -swing;
        upper.position.y = 0.62 + Math.abs(Math.sin(p * Math.PI * 4)) * 0.015;
      }, ease.inOut);
      legs.forEach((l) => (l.rotation.x = 0));
      upper.position.y = 0.62;
    },
    // Đưa nhân viên về trạng thái ban đầu (dùng khi chơi lại)
    reset(pos) {
      root.position.copy(pos);
      root.rotation.set(0, 0, 0);
      upper.rotation.set(0, 0, 0);
      upper.position.z = 0;
      head.rotation.set(0, 0, 0);
      held.clear();
      arms.forEach((a) => { a.rest.copy(a.counter); a.pos.copy(a.rest); layoutArm(a); });
    },
    update(dt, t) {
      keepLevel();
      body.scale.y = 1 + Math.sin(t * 2.1) * 0.012; // thở
      head.position.y = 0.98 + Math.sin(t * 2.1) * 0.004;
      blinkTimer -= dt;
      let dirty = false;
      if (blinkTimer <= 0 && !st.blink) { st.blink = true; blinkTimer = 0.12; dirty = true; }
      else if (blinkTimer <= 0 && st.blink) { st.blink = false; blinkTimer = 2 + Math.random() * 2.5; dirty = true; }
      if (talkLeft > 0) {
        talkLeft -= dt;
        talkFlip -= dt;
        if (talkFlip <= 0) { st.talk = !st.talk; talkFlip = 0.11; dirty = true; }
        if (talkLeft <= 0) { st.talk = false; dirty = true; }
      }
      if (dirty) redraw();
    },
  };
  return api;
}
