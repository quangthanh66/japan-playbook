import * as THREE from 'three';

// Bảng màu riêng của Japan Playbook (không dùng màu của kênh khác).
export const PAL = {
  ink: 0x2b2233,
  cream: 0xf6efe2,
  white: 0xfbf8f2,
  teal: 0x1f9e89,
  tealDark: 0x147565,
  sun: 0xffc93c,
  coral: 0xff6f59,
  wood: 0xc98f5a,
  skin: 0xffd9bf,
  hair: 0x3b2a26,
};

let gradient;
function toonGradient() {
  if (gradient) return gradient;
  const data = new Uint8Array([110, 185, 255]); // 3 bậc sáng → kiểu hoạt hình
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

export function toon(color, opts = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...opts });
}

const outlineMat = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide });

// Viền đen kiểu "inverted hull": bản sao hơi to hơn, chỉ vẽ mặt sau.
export function outline(mesh, t = 0.01) {
  const g = mesh.geometry;
  g.computeBoundingBox();
  const s = new THREE.Vector3(), c = new THREE.Vector3();
  g.boundingBox.getSize(s);
  g.boundingBox.getCenter(c);
  const o = new THREE.Mesh(g, outlineMat);
  const k = (v) => (v < 1e-4 ? 1 : (v + 2 * t) / v);
  o.scale.set(k(s.x), k(s.y), k(s.z));
  o.position.set(c.x * (1 - o.scale.x), c.y * (1 - o.scale.y), c.z * (1 - o.scale.z));
  o.raycast = () => {};
  mesh.add(o);
  return mesh;
}

export function mesh(geo, mat, { line = 0.01, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (line) outline(m, line);
  return m;
}

export function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData = { canvas: cv, ctx, draw };
  return tex;
}

export const JP_FONT = '"Noto Sans JP", "Yu Gothic", "Meiryo", sans-serif';

// Vẽ chữ vừa khít bề ngang (chữ Nhật luôn do code vẽ, không để AI vẽ).
export function fitText(ctx, text, x, y, maxW, size, { weight = 900, color = '#1d2b36', family = JP_FONT, align = 'center' } = {}) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > 8) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Biển hiệu phẳng: tự phát sáng nhẹ (MeshBasic) giống biển có đèn.
export function sign(width, height, px, draw, { lit = true } = {}) {
  const ratio = width / height;
  const tex = canvasTexture(Math.round(px * ratio), px, draw);
  const mat = lit
    ? new THREE.MeshBasicMaterial({ map: tex })
    : toon(0xffffff, { map: tex });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  m.userData.tex = tex;
  return m;
}
