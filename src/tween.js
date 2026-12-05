// Tween chạy theo đồng hồ của vòng render (dt), không theo giờ thật.
// Nhờ vậy sau này "director mode" có thể bước từng khung hình một cách chính xác.
const active = new Set();

export const ease = {
  linear: (p) => p,
  inOut: (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2),
  out: (p) => 1 - Math.pow(1 - p, 3),
  back: (p) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
  },
};

export function tween(duration, fn, easing = ease.inOut) {
  return new Promise((resolve) => active.add({ t: 0, duration, fn, easing, resolve }));
}

export const wait = (seconds) => tween(seconds, () => {});

export function updateTweens(dt) {
  for (const tw of active) {
    tw.t += dt;
    const p = Math.min(1, tw.t / tw.duration);
    tw.fn(tw.easing(p));
    if (p >= 1) {
      active.delete(tw);
      tw.resolve();
    }
  }
}
