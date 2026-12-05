import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PAL, toon, mesh, canvasTexture, sign, fitText, roundRect, JP_FONT } from './toon.js';

// Cửa hàng tiện lợi hư cấu "ひだまりマート" (Hidamari Mart). Không dùng tên/logo chuỗi thật.
export const COUNTER_TOP = 0.97;

const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, r);

export function buildKonbini(scene) {
  const g = new THREE.Group();
  scene.add(g);
  const fx = {};

  // ---------- Sàn, tường, trần ----------
  const floorTex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#ece6da';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e0d8c8';
    ctx.fillRect(0, 0, w / 2, h / 2);
    ctx.fillRect(w / 2, h / 2, w / 2, h / 2);
    ctx.strokeStyle = '#cdc3b0';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo((i * w) / 2, 0); ctx.lineTo((i * w) / 2, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, (i * h) / 2); ctx.lineTo(w, (i * h) / 2); ctx.stroke();
    }
  });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(8, 7);
  const floor = mesh(new THREE.PlaneGeometry(8, 7), toon(0xffffff, { map: floorTex }), { line: 0, cast: false });
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 0.9);
  g.add(floor);

  const wallMat = toon(PAL.cream);
  const back = mesh(new THREE.PlaneGeometry(8, 2.9), wallMat, { line: 0, cast: false });
  back.position.set(0, 1.45, -2.6);
  g.add(back);
  for (const sx of [-1, 1]) {
    const side = mesh(new THREE.PlaneGeometry(7, 2.9), wallMat, { line: 0, cast: false });
    side.rotation.y = -sx * Math.PI / 2;
    side.position.set(sx * 3.4, 1.45, 0.9);
    g.add(side);
  }
  // Dải màu thương hiệu chạy quanh tường
  const band = mesh(new THREE.BoxGeometry(8, 0.14, 0.02), toon(PAL.teal), { line: 0 });
  band.position.set(0, 2.55, -2.59);
  g.add(band);
  const band2 = mesh(new THREE.BoxGeometry(8, 0.05, 0.02), toon(PAL.sun), { line: 0 });
  band2.position.set(0, 2.44, -2.59);
  g.add(band2);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(8, 7), new THREE.MeshBasicMaterial({ color: 0xf7f4ee }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, 2.85, 0.9);
  g.add(ceil);
  const panelMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const z of [-1.7, 0.3]) for (const x of [-1.5, 1.5]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 0.32), panelMat);
    p.position.set(x, 2.83, z);
    g.add(p);
  }

  // ---------- Quầy thanh toán ----------
  const counter = mesh(rbox(3.0, 0.92, 0.62, 0.03), toon(PAL.white));
  counter.position.set(0, 0.46, -0.87);
  g.add(counter);
  const kick = mesh(new THREE.BoxGeometry(2.96, 0.1, 0.6), toon(0x4a4452), { line: 0 });
  kick.position.set(0, 0.05, -0.85);
  g.add(kick);
  const stripe = mesh(new THREE.BoxGeometry(3.01, 0.12, 0.01), toon(PAL.teal), { line: 0 });
  stripe.position.set(0, 0.74, -0.555);
  g.add(stripe);
  const stripe2 = mesh(new THREE.BoxGeometry(3.01, 0.04, 0.01), toon(PAL.sun), { line: 0 });
  stripe2.position.set(0, 0.64, -0.555);
  g.add(stripe2);
  const top = mesh(rbox(3.14, 0.05, 0.74, 0.015), toon(PAL.wood));
  top.position.set(0, COUNTER_TOP - 0.025, -0.88);
  g.add(top);

  // Máy tính tiền (phía khách thấy màn hình tổng tiền)
  const reg = new THREE.Group();
  reg.position.set(0.78, COUNTER_TOP, -1.0);
  g.add(reg);
  const regBase = mesh(rbox(0.44, 0.12, 0.36, 0.02), toon(0x3a3f4a));
  regBase.position.y = 0.06;
  reg.add(regBase);
  const stalk = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22), toon(0x3a3f4a));
  stalk.position.set(-0.1, 0.23, 0.12);
  reg.add(stalk);
  const disp = mesh(rbox(0.26, 0.16, 0.035, 0.012), toon(0x2f333c));
  disp.position.set(-0.1, 0.38, 0.13);
  disp.rotation.x = -0.15;
  reg.add(disp);
  const totalScreen = sign(0.22, 0.12, 128, (ctx, w, h) => drawTotal(ctx, w, h, 498));
  totalScreen.position.set(0, 0, 0.019);
  disp.add(totalScreen);
  fx.setTotal = (yen) => {
    const t = totalScreen.userData.tex;
    drawTotal(t.userData.ctx, t.image.width, t.image.height, yen);
    t.needsUpdate = true;
  };
  const clerkScreen = mesh(rbox(0.3, 0.2, 0.03, 0.01), toon(0x2f333c));
  clerkScreen.position.set(0.05, 0.25, -0.12);
  clerkScreen.rotation.x = -0.5;
  clerkScreen.rotation.y = Math.PI;
  reg.add(clerkScreen);

  // Máy quẹt thẻ
  const term = mesh(rbox(0.1, 0.05, 0.16, 0.012), toon(0x2f333c));
  term.position.set(0.38, COUNTER_TOP + 0.025, -0.7);
  term.rotation.y = -0.2;
  g.add(term);
  const termScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.05), new THREE.MeshBasicMaterial({ color: 0x8be0c7 }));
  termScreen.rotation.x = -Math.PI / 2;
  termScreen.position.set(0, 0.026, -0.03);
  term.add(termScreen);

  // Khay đựng tiền
  const tray = mesh(rbox(0.24, 0.02, 0.16, 0.008), toon(0x6d8fb3));
  tray.position.set(0.12, COUNTER_TOP + 0.01, -0.66);
  g.add(tray);

  // Tủ giữ nóng đồ chiên (karaage)
  const hot = new THREE.Group();
  hot.position.set(-0.9, COUNTER_TOP, -0.95);
  g.add(hot);
  const hotBase = mesh(rbox(0.62, 0.08, 0.42, 0.015), toon(PAL.coral));
  hotBase.position.y = 0.04;
  hot.add(hotBase);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.36, 0.4),
    new THREE.MeshBasicMaterial({ color: 0xfff1c7, transparent: true, opacity: 0.22, depthWrite: false })
  );
  glass.position.y = 0.26;
  hot.add(glass);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(glass.geometry), new THREE.LineBasicMaterial({ color: PAL.ink }));
  edges.position.copy(glass.position);
  hot.add(edges);
  const hotRoof = mesh(rbox(0.64, 0.04, 0.44, 0.012), toon(PAL.coral));
  hotRoof.position.y = 0.46;
  hot.add(hotRoof);
  const nugMat = toon(0xd9932f);
  for (let row = 0; row < 2; row++) {
    const trayIn = mesh(new THREE.BoxGeometry(0.52, 0.012, 0.14), toon(0xbfc5cc), { line: 0.004 });
    trayIn.position.set(0, 0.1 + row * 0.15, -0.06 + row * 0.09);
    hot.add(trayIn);
    for (let i = 0; i < 6; i++) {
      const n = mesh(new THREE.IcosahedronGeometry(0.03, 1), nugMat, { line: 0.004 });
      n.scale.set(1.15, 0.8, 1);
      n.position.set(-0.2 + i * 0.08 + (row ? 0.03 : 0), trayIn.position.y + 0.025, trayIn.position.z + ((i % 2) ? 0.03 : -0.03));
      n.rotation.set(i, i * 2, 0);
      hot.add(n);
    }
  }
  const hotSign = sign(0.5, 0.11, 128, (ctx, w, h) => {
    ctx.fillStyle = '#fff7e0';
    roundRect(ctx, 4, 4, w - 8, h - 8, 18); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = '#2b2233'; ctx.stroke();
    fitText(ctx, 'あつあつ からあげ', w / 2, h / 2 + 2, w - 40, 64, { color: '#d2452f' });
  });
  hotSign.position.set(0, 0.56, 0.12);
  hot.add(hotSign);

  // Biển POP trên quầy: "レジ袋 有料" (túi nilon có tính phí)
  const pop = new THREE.Group();
  pop.position.set(-0.5, COUNTER_TOP, -0.66);
  pop.rotation.y = 0.25;
  g.add(pop);
  const popStand = mesh(new THREE.BoxGeometry(0.03, 0.08, 0.03), toon(0x9aa3ad), { line: 0.004 });
  popStand.position.y = 0.04;
  pop.add(popStand);
  const popCard = sign(0.2, 0.13, 160, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1f9e89';
    ctx.fillRect(0, 0, w, h * 0.38);
    fitText(ctx, 'レジ袋', w / 2, h * 0.2, w - 20, 50, { color: '#ffffff' });
    fitText(ctx, '有料', w / 2, h * 0.66, w - 20, 74, { color: '#d2452f' });
    ctx.lineWidth = 8; ctx.strokeStyle = '#2b2233'; ctx.strokeRect(0, 0, w, h);
  }, { lit: false });
  popCard.position.set(0, 0.14, 0.02);
  popCard.rotation.x = -0.12;
  pop.add(popCard);

  // ---------- Khu phía sau nhân viên ----------
  const backCounter = mesh(rbox(3.4, 0.95, 0.46, 0.02), toon(0xe9e2d4));
  backCounter.position.set(0, 0.475, -2.35);
  g.add(backCounter);
  const backTop = mesh(rbox(3.44, 0.04, 0.5, 0.01), toon(0xb7b0a3));
  backTop.position.set(0, 0.97, -2.35);
  g.add(backTop);

  // Lò vi sóng — dùng cho tình huống "温めますか？"
  const mw = new THREE.Group();
  mw.position.set(1.0, 0.99, -2.33);
  g.add(mw);
  const mwBody = mesh(rbox(0.52, 0.3, 0.38, 0.02), toon(0xf2f2f2));
  mwBody.position.y = 0.15;
  mw.add(mwBody);
  const mwWinMat = new THREE.MeshBasicMaterial({ color: 0x33404d });
  const mwWin = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.2), mwWinMat);
  mwWin.position.set(-0.06, 0.15, 0.192);
  mw.add(mwWin);
  const mwPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.22), new THREE.MeshBasicMaterial({ color: 0x9fb4c2 }));
  mwPanel.position.set(0.18, 0.15, 0.192);
  mw.add(mwPanel);
  fx.microwave = { group: mw, setOn: (on) => mwWinMat.color.set(on ? 0xffb347 : 0x33404d) };

  // Máy pha cà phê
  const cof = new THREE.Group();
  cof.position.set(-1.0, 0.99, -2.33);
  g.add(cof);
  const cofBody = mesh(rbox(0.36, 0.5, 0.34, 0.02), toon(0x3a3f4a));
  cofBody.position.y = 0.25;
  cof.add(cofBody);
  const cofSign = sign(0.3, 0.08, 96, (ctx, w, h) => {
    ctx.fillStyle = '#3a3f4a'; ctx.fillRect(0, 0, w, h);
    fitText(ctx, 'コーヒー', w / 2, h / 2 + 2, w - 16, 60, { color: '#ffc93c' });
  });
  cofSign.position.set(0, 0.42, 0.172);
  cof.add(cofSign);
  const cup = mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.08, 16), toon(0xffffff), { line: 0.004 });
  cup.position.set(0, 0.06, 0.08);
  cof.add(cup);

  // Kệ hàng trên tường sau
  const shelfMat = toon(0xd8cfbd);
  const boxColors = [0xff6f59, 0x1f9e89, 0xffc93c, 0x6d8fb3, 0xb07cc6, 0x7fbf6a, 0xf29fb5, 0xffffff];
  let ci = 0;
  for (const y of [1.36, 1.72]) {
    const shelf = mesh(new THREE.BoxGeometry(3.2, 0.03, 0.26), shelfMat, { line: 0.005 });
    shelf.position.set(0, y, -2.47);
    g.add(shelf);
    for (let x = -1.5; x < 1.5; x += 0.13) {
      const hgt = 0.12 + ((ci * 37) % 5) * 0.012;
      const b = mesh(new THREE.BoxGeometry(0.1, hgt, 0.09), toon(boxColors[ci++ % boxColors.length]), { line: 0.004 });
      b.position.set(x + 0.05, y + 0.015 + hgt / 2, -2.45);
      g.add(b);
    }
  }

  // Bảng tên cửa hàng (hư cấu)
  const storeSign = sign(1.9, 0.34, 200, (ctx, w, h) => {
    ctx.fillStyle = '#ffc93c';
    roundRect(ctx, 0, 0, w, h, 30); ctx.fill();
    ctx.lineWidth = 10; ctx.strokeStyle = '#2b2233'; ctx.stroke();
    // mặt trời nhỏ = biểu tượng "hidamari" (chỗ nắng ấm)
    ctx.fillStyle = '#ff6f59';
    ctx.beginPath(); ctx.arc(h * 0.6, h / 2, h * 0.26, 0, Math.PI * 2); ctx.fill();
    fitText(ctx, 'ひだまりマート', w * 0.56, h * 0.42, w * 0.74, 112, { color: '#147565' });
    fitText(ctx, 'HIDAMARI MART', w * 0.56, h * 0.8, w * 0.5, 36, { color: '#2b2233', weight: 800, family: '"Nunito", sans-serif' });
  });
  storeSign.position.set(0, 2.15, -2.58);
  g.add(storeSign);

  // Poster bên phải
  const poster = sign(0.5, 0.66, 260, (ctx, w, h) => {
    ctx.fillStyle = '#fff7e0'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d2452f'; ctx.fillRect(0, 0, w, h * 0.28);
    fitText(ctx, '期間限定', w / 2, h * 0.14, w - 30, 70, { color: '#fff' });
    fitText(ctx, 'からあげ', w / 2, h * 0.46, w - 30, 96, { color: '#2b2233' });
    fitText(ctx, '1個 80円', w / 2, h * 0.74, w - 30, 80, { color: '#d2452f' });
    ctx.lineWidth = 10; ctx.strokeStyle = '#2b2233'; ctx.strokeRect(0, 0, w, h);
  }, { lit: false });
  poster.position.set(2.0, 1.55, -2.58);
  g.add(poster);

  // ---------- Tủ lạnh đồ uống (trái) ----------
  const fridge = new THREE.Group();
  fridge.position.set(-2.6, 0, -2.25);
  g.add(fridge);
  const fFrame = mesh(rbox(1.4, 2.2, 0.62, 0.03), toon(0x4a4f5a));
  fFrame.position.y = 1.1;
  fridge.add(fFrame);
  const fInside = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.9), new THREE.MeshBasicMaterial({ color: 0xe8f6ff }));
  fInside.position.set(0, 1.12, 0.312);
  fridge.add(fInside);
  const bottleColors = [0x56b4e9, 0xff6f59, 0x7fbf6a, 0xffc93c, 0xf29fb5, 0xffffff];
  for (let r = 0; r < 4; r++) {
    const y = 0.3 + r * 0.46;
    const sh = mesh(new THREE.BoxGeometry(1.22, 0.02, 0.1), toon(0xcfd6de), { line: 0 });
    sh.position.set(0, y, 0.34);
    fridge.add(sh);
    for (let i = 0; i < 8; i++) {
      const b = mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.24, 12), toon(bottleColors[(i + r * 3) % bottleColors.length]), { line: 0.004 });
      b.position.set(-0.53 + i * 0.152, y + 0.13, 0.36);
      fridge.add(b);
      const cap = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.04, 10), toon(0xffffff), { line: 0.003 });
      cap.position.set(b.position.x, y + 0.27, 0.36);
      fridge.add(cap);
    }
  }
  const doorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 2.0),
    new THREE.MeshBasicMaterial({ color: 0xd9f0ff, transparent: true, opacity: 0.18, depthWrite: false })
  );
  doorGlass.position.set(0, 1.12, 0.45);
  fridge.add(doorGlass);
  for (const x of [-0.65, 0, 0.65]) {
    const bar = mesh(new THREE.BoxGeometry(0.03, 2.0, 0.03), toon(0x4a4f5a), { line: 0 });
    bar.position.set(x, 1.12, 0.45);
    fridge.add(bar);
  }

  // ---------- Kệ snack (phải) ----------
  const gond = new THREE.Group();
  gond.position.set(2.65, 0, -1.6);
  gond.rotation.y = -Math.PI / 2;
  g.add(gond);
  const gBack = mesh(new THREE.BoxGeometry(1.6, 1.6, 0.06), toon(0xe0d7c5));
  gBack.position.set(0, 0.8, -0.2);
  gond.add(gBack);
  for (const y of [0.15, 0.55, 0.95, 1.35]) {
    const s = mesh(new THREE.BoxGeometry(1.6, 0.03, 0.4), shelfMat, { line: 0.005 });
    s.position.set(0, y, 0);
    gond.add(s);
    for (let x = -0.7; x < 0.72; x += 0.14) {
      const bag = mesh(rbox(0.12, 0.22, 0.06, 0.02), toon(boxColors[ci++ % boxColors.length]), { line: 0.004 });
      bag.position.set(x, y + 0.13, 0.05);
      bag.rotation.x = -0.12;
      gond.add(bag);
    }
  }

  return { group: g, fx, bentoSpot: new THREE.Vector3(0.0, COUNTER_TOP + 0.03, -0.78) };
}

function drawTotal(ctx, w, h, yen) {
  ctx.fillStyle = '#0f2a2a';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#7dffc8';
  ctx.font = `700 ${Math.round(h * 0.26)}px ${JP_FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('合計', w * 0.08, h * 0.3);
  ctx.textAlign = 'right';
  ctx.font = `900 ${Math.round(h * 0.42)}px ${JP_FONT}`;
  ctx.fillText(`¥${yen}`, w * 0.94, h * 0.66);
}
