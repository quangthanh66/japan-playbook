// Hiệu ứng âm thanh tổng hợp bằng WebAudio (không dùng file, không dùng nhạc chuông của chuỗi thật).
// AudioContext chỉ được tạo sau khi người dùng bấm "Bắt đầu" (quy định của trình duyệt).

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  // một nốt ngắn: tần số, độ dài, dạng sóng, âm lượng, thời điểm bắt đầu (giây, tính từ bây giờ)
  tone(freq, dur, { type = 'sine', vol = 0.18, at = 0, decay = true } = {}) {
    const c = this.ctx;
    if (!c || !this.enabled) return;
    const t0 = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
    if (decay) g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    else { g.gain.setValueAtTime(vol, t0 + dur - 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); }
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  // máy quét mã: "ピッ"
  beep() { this.tone(2650, 0.09, { type: 'square', vol: 0.06, decay: false }); }
  // máy quẹt thẻ: "ピピッ"
  card() {
    this.tone(1900, 0.08, { type: 'square', vol: 0.05, decay: false });
    this.tone(2400, 0.12, { type: 'square', vol: 0.05, decay: false, at: 0.11 });
  }
  // lò vi sóng xong: "チン"
  ding() {
    this.tone(2093, 1.1, { vol: 0.2 });
    this.tone(4186, 0.6, { vol: 0.05 });
  }
  // tiếng đồng xu chạm khay
  coin() {
    this.tone(3800, 0.12, { type: 'triangle', vol: 0.08 });
    this.tone(5200, 0.09, { type: 'triangle', vol: 0.05, at: 0.05 });
  }
  // lò vi sóng đang chạy (tiếng ù nhỏ)
  hum(seconds) { this.tone(120, seconds, { type: 'sawtooth', vol: 0.015, decay: false }); }
}
