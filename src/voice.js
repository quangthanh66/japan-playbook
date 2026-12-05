// Phát giọng đọc tiếng Nhật đã tạo sẵn (tools/make_voices.py → audio/<scene>/).
// Giọng AI (Microsoft Edge TTS): nhớ ghi "giọng AI" khi đăng.
export class Voice {
  constructor(sceneId) {
    this.base = `audio/${sceneId}/`;
    this.manifest = {};
    this.enabled = true;
    this.current = null;
    this.cache = new Map();
  }

  async load() {
    try {
      this.manifest = await (await fetch(this.base + 'manifest.json')).json();
      for (const name of Object.keys(this.manifest)) {
        const a = new Audio(this.base + name);
        a.preload = 'auto';
        this.cache.set(name, a);
      }
    } catch {
      this.manifest = {}; // chưa tạo giọng → chạy không tiếng
    }
  }

  // Độ dài (giây) của file, dùng để canh nhịp nói / chờ.
  seconds(name) { return this.manifest[name]?.seconds || 0; }

  play(name) {
    const a = this.cache.get(name);
    if (!a || !this.enabled) return this.seconds(name);
    this.stop();
    a.currentTime = 0;
    a.play().catch(() => {});
    this.current = a;
    return this.seconds(name);
  }

  stop() {
    if (this.current) this.current.pause();
    this.current = null;
  }
}
