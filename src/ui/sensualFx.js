// File: src/ui/sensualFx.js
// 生々しさ・魅了感の小さな演出（2026-12-15。画像は public/assets/fx/。docs/fx/knead-and-extra-prompts.md）。
//   吐息のもや（breath_puff_01〜04）：甘い吐息の技・ささやき。その子の口元から、主人公の耳元へ流れる
//   汗のしずく（sweat_drop_01〜04）：我慢が半分を切ると、主人公の頭のまわりに浮かんで、つうっと垂れる（減るほど多く）
//   つやの光（wet_sparkle_01〜04）：キスマークが付いた所が、一瞬だけ濡れて光る
//   ハートの瞳（charm_eyes）：見とれ・動けない（魅了）のあいだ、主人公の頭の上に
//   画像が無いときは、コードで簡単な形を描く（無くても動く）。点滅・画面の揺れはしない
import { fxImg } from './fxImages.js';

const pickImg = (base, n) => `${base}_${String(1 + Math.floor(Math.random() * n)).padStart(2, '0')}`;
/** 先に読みこんでおく（はじめの 1 回が、コードの形にならないように） */
const PRELOAD = [...[1, 2, 3, 4].flatMap((i) => [`breath_puff_0${i}`, `sweat_drop_0${i}`, `wet_sparkle_0${i}`]), 'charm_eyes'];

/** 画像の絵の範囲（box）を、中心 (x, y)・高さ h で描く（mirror：左右反転） */
function drawBoxCentered(g, img, x, y, h, mirror = false) {
  const { im, box } = img;
  const bw = box.x1 - box.x0;
  const bh = box.y1 - box.y0;
  const w = (bw / bh) * h;
  g.save();
  g.translate(x, y);
  if (mirror) g.scale(-1, 1);
  g.drawImage(im, box.x0, box.y0, bw, bh, -w / 2, -h / 2, w, h);
  g.restore();
}

export class SensualFx {
  constructor() {
    this.puffs = [];     // { x0, y0, x1, y1, t, life, img, h, mirror }
    this.sweats = [];    // { dx, dy, t, life, img, h, side }
    this.sparks = [];    // { x, y, t, life, img, h, rot }
    this.sweatT = 0;
    this.eyes = 0;       // ハートの瞳の出ぐあい
    this.time = 0;
    for (const n of PRELOAD) fxImg(n);
  }

  clear() {
    this.puffs = [];
    this.sweats = [];
    this.sparks = [];
    this.eyes = 0;
  }

  /** 吐息：from（その子の口元・画面）から、to（主人公の耳元・画面）へ。n 吹き */
  breath(from, to, n = 3) {
    for (let i = 0; i < n; i++) {
      const name = pickImg('breath_puff', 4);
      this.puffs.push({
        x0: from.x, y0: from.y + (Math.random() - 0.5) * 10, x1: to.x + (Math.random() - 0.5) * 16, y1: to.y + (Math.random() - 0.5) * 14,
        t: -i * 0.18, life: 1.0 + Math.random() * 0.3, name, h: 40 + Math.random() * 16, mirror: to.x > from.x
      });
    }
    if (this.puffs.length > 12) this.puffs.splice(0, this.puffs.length - 12);
  }

  /** つやの光：その場所で一瞬だけ */
  sparkle(x, y, scale = 1) {
    const n = 1 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      this.sparks.push({ x: x + (Math.random() - 0.5) * 50 * scale, y: y + (Math.random() - 0.5) * 34 * scale, t: -0.12 - i * 0.14, life: 0.55, name: pickImg('wet_sparkle', 4), h: (34 + Math.random() * 22) * scale, rot: (Math.random() - 0.5) * 0.6 });
    }
    if (this.sparks.length > 16) this.sparks.splice(0, this.sparks.length - 16);
  }

  /**
   * @param {number} dt
   * @param {{ mpRatio: number, sweat: boolean, charmed: boolean }} o
   */
  update(dt, { mpRatio = 1, sweat = false, charmed = false } = {}) {
    this.time += dt;
    for (const p of this.puffs) p.t += dt;
    this.puffs = this.puffs.filter((p) => p.t < p.life);
    for (const s of this.sparks) s.t += dt;
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    // 汗：我慢が半分を切ると。減るほど、間が短く
    const need = sweat && mpRatio < 0.5;
    if (need) {
      this.sweatT -= dt;
      if (this.sweatT <= 0 && this.sweats.length < 4) {
        const k = Math.max(0, Math.min(1, mpRatio / 0.5));
        this.sweatT = 0.5 + 1.8 * k + Math.random() * 0.4;
        const side = Math.random() < 0.5 ? -1 : 1;
        this.sweats.push({ dx: side * (12 + Math.random() * 10), dy: -6 - Math.random() * 14, t: 0, life: 1.3 + Math.random() * 0.4, name: pickImg('sweat_drop', 4), h: 13 + Math.random() * 6, side });
      }
    } else this.sweatT = Math.min(this.sweatT, 0.3);
    for (const s of this.sweats) s.t += dt;
    this.sweats = this.sweats.filter((s) => s.t < s.life);
    this.eyes = Math.max(0, Math.min(1, this.eyes + (charmed ? 3 : -2) * dt));
  }

  /** 主人公のまわり（汗・ハートの瞳）と、吐息。head：主人公の頭（画面） */
  drawWorld(g, head) {
    for (const p of this.puffs) {
      if (p.t < 0) continue;
      const u = p.t / p.life;
      const e = 1 - (1 - u) * (1 - u);
      const x = p.x0 + (p.x1 - p.x0) * e;
      const y = p.y0 + (p.y1 - p.y0) * e - Math.sin(u * Math.PI) * 10;
      g.save();
      g.globalAlpha *= Math.min(1, u / 0.2) * Math.min(1, (1 - u) / 0.5) * 0.78;   // 顔に着く前に、ほどけて消える（主人公の顔を隠さない）
      const h = p.h * (0.6 + 0.4 * Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5) - 0.25 * Math.max(0, u - 0.6));
      const im = p.name ? fxImg(p.name) : null;
      if (im) drawBoxCentered(g, im, x, y, h, p.mirror);
      else {
        const gr = g.createRadialGradient(x, y, 1, x, y, h * 0.6);
        gr.addColorStop(0, 'rgba(255, 200, 225, 0.7)');
        gr.addColorStop(1, 'rgba(255, 200, 225, 0)');
        g.fillStyle = gr;
        g.beginPath();
        g.arc(x, y, h * 0.6, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    if (!head) return;
    for (const s of this.sweats) {
      const u = s.t / s.life;
      const x = head.x + s.dx;
      const y = head.y + s.dy + 16 * u * u;   // つうっと垂れる
      g.save();
      g.globalAlpha *= Math.min(1, u / 0.15) * Math.min(1, (1 - u) / 0.3);
      const im = s.name ? fxImg(s.name) : null;
      if (im) drawBoxCentered(g, im, x, y, s.h, s.side < 0);
      else {
        g.fillStyle = 'rgba(190, 225, 255, 0.85)';
        g.beginPath();
        g.moveTo(x, y - s.h / 2);
        g.quadraticCurveTo(x + s.h * 0.35, y + s.h * 0.1, x, y + s.h / 2);
        g.quadraticCurveTo(x - s.h * 0.35, y + s.h * 0.1, x, y - s.h / 2);
        g.fill();
      }
      g.restore();
    }
    if (this.eyes > 0.01) {
      const im = fxImg('charm_eyes');
      const y = head.y - 30 + Math.sin(this.time * 2.2) * 2;
      g.save();
      g.globalAlpha *= this.eyes * 0.95;
      if (im) drawBoxCentered(g, im, head.x, y, 16);
      else {
        g.fillStyle = '#ff6fb8';
        for (const sx of [-9, 9]) heart(g, head.x + sx, y, 6);
      }
      g.restore();
    }
  }

  /** 画面に付いたもの（つやの光） */
  drawScreen(g) {
    for (const s of this.sparks) {
      if (s.t < 0) continue;
      const u = s.t / s.life;
      const a = Math.sin(Math.min(1, u) * Math.PI);
      g.save();
      g.globalAlpha *= a;
      g.globalCompositeOperation = 'lighter';
      g.translate(s.x, s.y);
      g.rotate(s.rot + u * 0.3);
      const im = s.name ? fxImg(s.name) : null;
      const h = s.h * (0.7 + 0.5 * a);
      if (im) drawBoxCentered(g, im, 0, 0, h);
      else {
        g.fillStyle = '#ffffff';
        g.fillRect(-h / 2, -1, h, 2);
        g.fillRect(-1, -h / 2, 2, h);
      }
      g.restore();
    }
  }
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}
