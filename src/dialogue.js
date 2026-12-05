import * as THREE from 'three';
import { wait } from './tween.js';

// Chạy một tình huống từ file JSON (scenes/*.json).
// Cùng file JSON này sau này sẽ dùng cho "director mode" để xuất video.

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ruby = (segs) => segs.map(([t, r]) => (r ? `<ruby>${esc(t)}<rt>${esc(r)}</rt></ruby>` : esc(t))).join('');

// Chữ giao diện theo ngôn ngữ người xem. Hiện tại: Việt – Nhật.
export const UI = {
  vi: { tip: 'Mẹo', why: 'Vì sao?', next: 'Tiếp →', ok: 'TỐT', miss: 'SUÝT ĐÚNG' },
  en: { tip: 'Tip', why: 'Why?', next: 'Next →', ok: 'GOOD', miss: 'SO CLOSE' },
};

export class Dialogue {
  constructor({ script, clerk, actions, stage, camera, voice, lang = 'vi' }) {
    this.voice = voice;
    this.lang = lang;
    this.ui = UI[lang] || UI.en;
    // lấy bản dịch theo ngôn ngữ; nếu thiếu thì dùng tiếng Anh
    this.t = (x) => (x == null ? '' : typeof x === 'string' ? x : x[lang] ?? x.en ?? '');
    this.script = script;
    this.clerk = clerk;
    this.actions = actions;
    this.stage = stage;
    this.camera = camera;
    const $ = (id) => document.getElementById(id);
    this.el = {
      bubble: $('bubble-clerk'),
      player: $('bubble-player'),
      choices: $('choices'),
      hanko: $('hanko'),
      note: $('note'),
    };
    this._v = new THREE.Vector3();
  }

  start() { return this.play(this.script.start); }

  bubbleHTML(line, tip) {
    return `<button class="replay" title="Nghe lại" aria-label="Nghe lại">🔊</button>
      <div class="jp">${ruby(line.jp)}</div>
      <div class="romaji">${esc(line.romaji || '')}</div>
      <div class="en">${esc(this.t(line.tr))}</div>
      ${tip ? `<div class="tip"><b>${this.ui.tip}</b> ${esc(this.t(tip))}</div>` : ''}`;
  }

  async play(id) {
    const step = this.script.steps[id];
    const { el, clerk } = this;
    el.choices.innerHTML = '';
    el.choices.classList.add('hidden');
    // hành động trước câu thoại (vd: quét mã vạch trước khi hỏi hâm nóng)
    if (step.before && this.actions[step.before]) await this.actions[step.before]();
    clerk.setMood(step.mood || 'neutral');
    el.bubble.innerHTML = this.bubbleHTML(step, step.tip);
    el.bubble.classList.remove('hidden');
    el.bubble.classList.remove('pop-in');
    void el.bubble.offsetWidth;
    el.bubble.classList.add('pop-in');
    const file = `${id}.mp3`;
    el.bubble.querySelector('.replay').onclick = () => {
      const s = this.voice?.play(file);
      if (s) clerk.talk(s * 0.8);
    };
    if (step.anim === 'bow') clerk.bow();
    const sec = this.voice?.play(file) || 0;
    clerk.talk(sec ? sec * 0.8 : 0.35 + (step.romaji || '').length * 0.045);
    // Nghe trước, chọn sau: hiện lựa chọn khi nhân viên gần nói xong
    await wait(Math.max(0.6, sec * 0.75));
    this.showChoices(id, step);
  }

  showChoices(id, step) {
    const { el } = this;
    el.choices.innerHTML = '';
    for (const [i, c] of step.choices.entries()) {
      c._voice = c.say ? `${id}-say${i}.mp3` : null;
      const b = document.createElement('button');
      b.className = 'choice' + (c.say ? '' : ' action');
      b.innerHTML = c.say
        ? `<span class="jp">${ruby(c.say.jp)}</span><span class="romaji">${esc(c.say.romaji)}</span><span class="en">${esc(this.t(c.say.tr))}</span>`
        : `<span class="en">${esc(this.t(c.label))}</span>`;
      b.onclick = () => this.choose(step, c);
      el.choices.appendChild(b);
    }
    el.choices.classList.remove('hidden');
  }

  async choose(step, c) {
    const { el, clerk } = this;
    el.choices.classList.add('hidden');
    if (c.say) {
      el.player.innerHTML = `<div class="jp">${ruby(c.say.jp)}</div><div class="romaji">${esc(c.say.romaji)}</div><div class="en">${esc(this.t(c.say.tr))}</div>`;
      el.player.classList.remove('hidden');
      el.bubble.classList.add('hidden');
      const sec = this.voice?.play(c._voice) || 0;
      await wait(Math.max(0.9, sec * 0.8));
    } else {
      el.bubble.classList.add('hidden');
    }
    // Đóng dấu ngay sau câu trả lời, rồi mới tới hành động (hâm, trả tiền…)
    if (c.verdict) {
      clerk.setMood(c.verdict === 'ok' ? 'happy' : 'awkward');
      if (c.verdict === 'ok') clerk.nod();
      this.stamp(c.verdict);
      await wait(c.action ? 1.0 : 0.6);
    }
    if (c.action && this.actions[c.action]) {
      el.player.classList.add('hidden');
      el.hanko.className = 'hanko hidden';
      await this.actions[c.action]();
    }
    if (c.note) await this.showNote(this.t(c.note), c.verdict);
    el.player.classList.add('hidden');
    el.hanko.className = 'hanko hidden';
    this.play(c.next);
  }

  stamp(kind) {
    const h = this.el.hanko;
    h.innerHTML = kind === 'ok'
      ? `<span class="main">良</span><span class="sub">${this.ui.ok}</span>`
      : `<span class="main v">惜しい</span><span class="sub">${this.ui.miss}</span>`;
    h.className = 'hanko ' + kind;
    void h.offsetWidth;
    h.classList.add('stamp');
  }

  showNote(text, verdict) {
    const n = this.el.note;
    n.className = 'note ' + (verdict || '');
    n.innerHTML = `<div class="why">${this.ui.why}</div><p>${esc(text)}</p><button class="next">${this.ui.next}</button>`;
    return new Promise((res) => {
      n.querySelector('button').onclick = () => {
        n.classList.add('hidden');
        res();
      };
    });
  }

  // Đặt bong bóng thoại phía trên đầu nhân viên (chiếu toạ độ 3D → 2D).
  update() {
    const b = this.el.bubble;
    if (b.classList.contains('hidden')) return;
    const r = this.stage.getBoundingClientRect();
    const toPx = (v) => [(v.x * 0.5 + 0.5) * r.width, (-v.y * 0.5 + 0.5) * r.height];
    this.clerk.head.getWorldPosition(this._v);
    const top3 = this._v.clone().add(new THREE.Vector3(0, 0.26, 0));
    const [x, y] = toPx(this._v.project(this.camera));
    const [, yTop] = toPx(top3.project(this.camera));
    const rad = Math.abs(y - yTop);
    const w = b.offsetWidth, h = b.offsetHeight;
    let left, top, side;
    if (r.width >= r.height) {
      // Khung ngang: bong bóng nằm cạnh đầu để không che mặt nhân viên
      side = 'left';
      left = x + rad * 1.25;
      if (left + w > r.width - 12) { side = 'right'; left = x - rad * 1.25 - w; }
      top = Math.min(Math.max(y - h * 0.55, r.height * 0.1), r.height - h - 12);
      b.style.setProperty('--tail-y', `${Math.min(Math.max(y - top, 22), h - 22)}px`);
    } else {
      // Khung dọc 9:16: bong bóng phía trên đầu
      side = 'top';
      left = Math.min(Math.max(x - w / 2, 12), r.width - w - 12);
      top = Math.max(yTop - h - 22, r.height * 0.08);
      b.style.setProperty('--tail', `${Math.min(Math.max(x - left, 24), w - 24)}px`);
    }
    b.dataset.tail = side;
    b.style.left = `${left}px`;
    b.style.top = `${top}px`;
  }
}
