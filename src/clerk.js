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

  // Tay đặt lên quầy
  const counterBackLocal = new THREE.Vector3(0, 0, 0.42);
  for (const sx of [-1, 1]) {
    const shoulder = new THREE.Vector3(sx * 0.27, 0.75, 0);
    const hand = new THREE.Vector3(sx * 0.2, 0.37 + 0.01, counterBackLocal.z);
    const dir = hand.clone().sub(shoulder);
    const len = dir.length();
    const arm = mesh(new THREE.CapsuleGeometry(0.06, Math.max(0.01, len - 0.12), 6, 12), shirt, { line: 0.006 });
    arm.position.copy(shoulder).add(hand).multiplyScalar(0.5);
    arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    upper.add(arm);
    const h = mesh(new THREE.SphereGeometry(0.065, 14, 12), skin, { line: 0.006 });
    h.scale.set(1, 0.7, 1.2);
    h.position.copy(hand);
    upper.add(h);
  }

  // ---------- Trạng thái & hoạt ảnh ----------
  const st = { ...MOODS.neutral, blink: false, talk: false };
  let blinkTimer = 2.5, talkLeft = 0, talkFlip = 0;
  const redraw = () => {
    drawFace(faceTex.userData.ctx, 512, 512, st);
    faceTex.needsUpdate = true;
  };

  const api = {
    root,
    head,
    setMood(name) {
      Object.assign(st, { sweat: false }, MOODS[name] || MOODS.neutral);
      redraw();
    },
    talk(seconds) { talkLeft = seconds; },
    async bow() {
      await tween(0.35, (p) => (upper.rotation.x = p * 0.32), ease.out);
      await tween(0.45, (p) => (upper.rotation.x = 0.32 * (1 - p)), ease.inOut);
    },
    async nod() {
      await tween(0.18, (p) => (head.rotation.x = p * 0.25), ease.out);
      await tween(0.25, (p) => (head.rotation.x = 0.25 * (1 - p)));
    },
    async lookAt(targetY) {
      const from = head.rotation.y;
      await tween(0.35, (p) => (head.rotation.y = from + (targetY - from) * p));
    },
    update(dt, t) {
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
