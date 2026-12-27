// File: src/ui/padlockFx.js
// 南京錠の地雷メイド（2026-12-18。battle/girls/academy/padlockMaid.js）の HUD の演出：
//   濃さの管の先に、ハートの南京錠が、かちゃん、とかかる（おあずけの札と同じ場所）。つるが、管の先を、ぐるりと抱えている。
//   ・鍵を少し回す：ハートの鍵が、右から鍵穴にさしこまれて、ほんの少し回る。錠のすきまから、とろみが、細い筋になって漏れる
//   ・拘束の中で底についている：錠が、がたがた震える（震えるのは錠だけ。画面は揺らさない）
//   ・誘いを断る：鍵が、ちらっと見えて、引っこむ（ためらい）
//   ・あく：鍵が回りきって、つるが跳ね上がり、ハートが弾ける。錠は、ほどけて消える
//   ・彼女が倒れた：鍵が、ちゃりん、と落ちて、錠は、ひとりでに外れる
//   錠と鍵は、コードで描いた絵。管が約 13cm：錠は 3cm ほど（幅 40）
import { PINK, Bits, easeInOut, easeOut, heartPath, hill, pill, rgba } from './academyParts.js';
import { clamp01 } from '../core/util.js';

const GOLD = '#ffd36b';
const GOLD_DARK = '#b8802a';
const STEEL = '#f4e9f1';
const STEEL_DARK = '#b89fb2';

export class PadlockFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#ff7ab8';
    this.turns = 0;
    this.snapT = 0;        // かかった瞬間（1 → 0）
    this.strain = 0;       // 底についている度合い 0〜1
    this.key = null;       // { t, kind: 'leak' | 'open' | 'waver' }
    this.leaks = [];       // 漏れる筋：{ t }
    this.opening = null;   // { t }：あいて、ほどける
    this.dropping = null;  // { t }：鍵が落ちて、外れる
    this.bits = new Bits();
  }

  active() {
    return this.k > 0.01 || Boolean(this.opening) || Boolean(this.dropping) || this.bits.length > 0 || this.leaks.length > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: padlock。phase：on・tick・leak・strain・waver・open・drop・off） */
  event({ phase, color = null, turns = null, k = 0 }) {
    if (color) this.color = color;
    if (turns != null) this.turns = turns;
    if (phase === 'on') { this.on = true; this.snapT = 1; this.strain = 0; this.opening = null; this.dropping = null; this.key = null; }
    else if (phase === 'leak') { this.key = { t: 0, kind: 'leak' }; }
    else if (phase === 'strain') this.strain = Math.max(this.strain, clamp01(k));
    else if (phase === 'waver') this.key = { t: 0, kind: 'waver' };
    else if (phase === 'open') { if (this.on || this.k > 0.01) { this.opening = { t: 0 }; this.key = { t: 0, kind: 'open' }; } this.on = false; }
    else if (phase === 'drop') { if (this.on || this.k > 0.01) this.dropping = { t: 0 }; this.on = false; this.key = null; }
    else if (phase === 'off') { this.on = false; this.strain = 0; this.key = null; }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    const hold = this.on || (this.opening && this.opening.t < 0.7) || (this.dropping && this.dropping.t < 0.6);
    this.k = clamp01(this.k + (hold ? 5 : -3) * dt);
    this.snapT = Math.max(0, this.snapT - dt * 3);
    this.strain = this.on ? Math.max(0, this.strain - dt * 0.08) : 0;
    if (this.key) {
      const was = this.key.t;
      this.key.t += dt;
      const len = this.key.kind === 'leak' ? 1.3 : this.key.kind === 'open' ? 0.9 : 0.9;
      if (this.key.kind === 'leak' && was < 0.55 && this.key.t >= 0.55) this.leaks.push({ t: 0 });
      if (this.key.t >= len) this.key = null;
    }
    for (const l of this.leaks) l.t += dt;
    this.leaks = this.leaks.filter((l) => l.t < 1.4);
    if (this.opening) {
      const was = this.opening.t;
      this.opening.t += dt;
      if (was < 0.45 && this.opening.t >= 0.45) this.burst();
      if (this.opening.t > 1.5) this.opening = null;
    }
    if (this.dropping && (this.dropping.t += dt) > 1.5) this.dropping = null;
    this.bits.update(dt);
  }

  burst() {
    const c = this.center;
    if (!c) return;
    for (let i = 0; i < 16; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
      const sp = 60 + Math.random() * 130;
      this.bits.add({ kind: i % 4 === 0 ? 'drop' : 'heart', x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 220, life: 0.9 + Math.random() * 0.4, size: 3 + Math.random() * 2.6, color: i % 2 ? this.color : PINK.pale });
    }
  }

  /** 錠の置き場所（管の先に、ぶら下がる。つるは、管の先のまるみに沿って抱える：上の「経験値の濃さ」の字に かぶせない） */
  geo(tube) {
    const w = Math.max(34, tube.w * 1.3);
    const s = w * 0.36;
    return { x: tube.x + tube.w / 2, y: tube.y + tube.w / 2 + 3 + s * 0.55, w, s };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number }, surfY?: number, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { tube, surfY = null, labelLeft = null, labelY = null }) {
    if (!tube) return;
    const G = this.geo(tube);
    this.center = { x: G.x, y: G.y };
    // 漏れる筋：錠の下から、管の外側を、細く伝って落ちる
    for (const l of this.leaks) this.drawLeak(g, tube, G, l.t / 1.4);
    if (this.k > 0.01) {
      const near = surfY == null ? 0 : clamp01(1 - (surfY - (G.y + G.s * 1.4)) / 40);
      const press = Math.min(1, near * 0.5 + this.strain);
      const shiver = press > 0.05 ? (Math.sin(this.t * 41) * 0.6 + Math.sin(this.t * 27) * 0.4) * press : 0;
      const op = this.opening ? this.opening.t : null;
      const dr = this.dropping ? this.dropping.t : null;
      // あいた・外れた：つるが跳ね上がって、錠は、下へ落ちながら消える
      const fall = op != null ? Math.max(0, op - 0.55) : dr != null ? Math.max(0, dr - 0.45) : 0;
      const shackleOpen = op != null ? easeOut((op - 0.3) / 0.25) : dr != null ? easeOut((dr - 0.25) / 0.25) : 0;
      g.save();
      g.globalAlpha *= this.k * clamp01(1 - fall / 0.7);
      g.translate(G.x + fall * 30, G.y - 26 * this.snapT * this.snapT + 150 * fall * fall);
      g.rotate(0.05 * shiver + fall * 1.6);
      g.scale(1 + 0.12 * hill(1 - this.snapT) * (this.snapT > 0 ? 1 : 0), 1 - 0.1 * hill(1 - this.snapT) * (this.snapT > 0 ? 1 : 0));
      this.drawLock(g, G, tube, shackleOpen, press);
      g.restore();
      if (this.key) this.drawKeyAct(g, G);
    }
    // 落ちる鍵（彼女が倒れた）
    if (this.dropping) this.drawKeyDrop(g, G, tube, this.dropping.t);
    this.bits.draw(g);
    this.drawLabel(g, { labelLeft, labelY });
  }

  /** 札（管が揺れているときは、まとめ役が、揺らさずに描く） */
  drawLabel(g, { labelLeft = null, labelY = null }) {
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `愛の南京錠（あと ${this.turns}）`, color: this.color, font: this.font });
  }

  /** ハートの南京錠（まん中が 0,0）。open：つるの開きぐあい 0〜1 */
  drawLock(g, G, tube, open, press) {
    const s = G.s;
    // つる（管の先を抱えて、後ろを回る）：左の足は錠に刺さったまま、右の足が抜けて跳ね上がる
    const sr = Math.max(tube.w * 0.5 + 3.5, s * 0.9);
    g.save();
    g.translate(-sr, -s * 0.5);
    g.rotate(-open * 0.9);
    g.lineCap = 'round';
    for (const [w, col] of [[6.5, STEEL_DARK], [4, STEEL]]) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(0, s * 0.3);
      g.lineTo(0, -s * 0.55);
      g.arc(sr, -s * 0.55, sr, Math.PI, 0);
      g.lineTo(sr * 2, s * 0.3 - open * s * 0.5);
      g.stroke();
    }
    g.restore();
    // 本体：桃色のハート（金のふち）
    heartPath(g, 0, s * 0.35, s);
    const body = g.createLinearGradient(-s, -s * 0.6, s, s * 1.2);
    body.addColorStop(0, '#ffc2de');
    body.addColorStop(0.45, this.color);
    body.addColorStop(1, '#d83a80');
    g.fillStyle = body;
    g.shadowColor = rgba(PINK.hot, 0.7);
    g.shadowBlur = 8 + 10 * press;
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = GOLD;
    g.lineWidth = 1.8;
    g.stroke();
    // つや
    g.fillStyle = 'rgba(255, 255, 255, 0.6)';
    g.beginPath();
    g.ellipse(-s * 0.5, -s * 0.12, s * 0.22, s * 0.11, -0.7, 0, Math.PI * 2);
    g.fill();
    // 鍵穴
    g.fillStyle = '#5a1436';
    g.beginPath();
    g.arc(0, s * 0.22, s * 0.17, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(-s * 0.09, s * 0.3);
    g.lineTo(s * 0.09, s * 0.3);
    g.lineTo(s * 0.14, s * 0.66);
    g.lineTo(-s * 0.14, s * 0.66);
    g.closePath();
    g.fill();
    // 押し上げられている：錠の下から、白いとろみがにじむ
    if (press > 0.2) {
      const gl = g.createRadialGradient(0, s * 1.25, 1, 0, s * 1.25, s * 1.1);
      gl.addColorStop(0, `rgba(255, 248, 240, ${0.55 * press})`);
      gl.addColorStop(1, 'rgba(255, 248, 240, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(0, s * 1.25, s * 1.1, 0, Math.PI * 2);
      g.fill();
    }
  }

  /** ハートの鍵（先が 0,0 で、左を向く。持ち手は右）。turn：回りぐあい（ラジアン） */
  drawKey(g, turn) {
    g.save();
    g.scale(1, Math.cos(turn));   // 軸のまわりに回る（歯が、つぶれて見える）
    g.strokeStyle = GOLD_DARK;
    g.fillStyle = GOLD;
    g.lineWidth = 1;
    // 軸と、歯
    g.beginPath();
    g.roundRect(0, -1.8, 30, 3.6, 1.8);
    g.fill();
    g.stroke();
    g.beginPath();
    g.rect(3, 1.8, 3.5, 5);
    g.rect(9, 1.8, 3, 3.6);
    g.fill();
    g.stroke();
    g.restore();
    // 持ち手：ハート（金。まん中は抜けている）
    heartPath(g, 37, -1, 7.5);
    g.fillStyle = GOLD;
    g.shadowColor = 'rgba(255, 211, 107, 0.9)';
    g.shadowBlur = 6;
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = GOLD_DARK;
    g.lineWidth = 1;
    g.stroke();
    heartPath(g, 37, -1, 3.4);
    g.fillStyle = rgba(PINK.hot, 0.9);
    g.fill();
  }

  /** 鍵が、右から鍵穴へ：さしこむ → 回す（少しだけ／回しきる）→ 抜く。ためらい：ちらっと見えて、引っこむ */
  drawKeyAct(g, G) {
    const { t, kind } = this.key;
    const hole = { x: G.x + 2, y: G.y + G.s * 0.22 };
    let dx;
    let turn = 0;
    let a = 1;
    if (kind === 'waver') {
      const u = t / 0.9;
      dx = 44 - 16 * hill(u);
      a = hill(u);
    } else if (kind === 'leak') {
      const u = t / 1.3;
      dx = u < 0.3 ? 46 * (1 - easeOut(u / 0.3)) : u > 0.8 ? 46 * easeInOut((u - 0.8) / 0.2) : 0;
      turn = u < 0.3 ? 0 : u < 0.5 ? 0.5 * easeOut((u - 0.3) / 0.2) : u < 0.7 ? 0.5 : 0.5 * (1 - easeOut((u - 0.7) / 0.1));   // ほんの少しだけ
      a = u > 0.8 ? 1 - (u - 0.8) / 0.2 : clamp01(u / 0.12);
    } else {
      const u = t / 0.9;
      dx = u < 0.3 ? 46 * (1 - easeOut(u / 0.3)) : 0;
      turn = u < 0.3 ? 0 : (Math.PI / 2) * easeOut((u - 0.3) / 0.25);   // 回しきる
      a = u > 0.7 ? 1 - (u - 0.7) / 0.3 : clamp01(u / 0.12);
    }
    g.save();
    g.globalAlpha *= clamp01(a) * this.k;
    g.translate(hole.x + dx, hole.y);
    this.drawKey(g, turn);
    g.restore();
  }

  /** 錠のすきまから、細い筋になって漏れる（管の外側を、右へ伝って落ちる） */
  drawLeak(g, tube, G, u) {
    const x0 = G.x + tube.w * 0.36;
    const y0 = G.y + G.s * 1.2;
    const len = 46;
    const head = easeOut(clamp01(u / 0.6)) * len;
    const tail = easeOut(clamp01((u - 0.35) / 0.65)) * len;
    if (head - tail < 0.5) return;
    g.save();
    g.globalAlpha *= clamp01((1 - u) / 0.3);
    g.lineCap = 'round';
    for (const [w, col] of [[3.6, rgba(PINK.soft, 0.6)], [1.6, 'rgba(255, 255, 255, 0.95)']]) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x0 + Math.sin(tail * 0.2) * 1.2, y0 + tail);
      for (let y = tail + 3; y <= head; y += 3) g.lineTo(x0 + Math.sin(y * 0.2) * 1.2, y0 + y);
      g.stroke();
    }
    // 先の玉
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x0 + Math.sin(head * 0.2) * 1.2, y0 + head, 2.6, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** 鍵が、ちゃりん、と落ちる（右の上から、回りながら。2 回はねて消える） */
  drawKeyDrop(g, G, tube, t) {
    const u = clamp01(t / 1.2);
    const floor = tube.y + tube.h * 0.55;
    const x = G.x + 60 - 14 * u;
    let y;
    if (u < 0.5) y = lerpY(G.y - 10, floor, (u / 0.5) ** 2);
    else if (u < 0.78) y = floor - 26 * hill((u - 0.5) / 0.28);
    else y = floor - 9 * hill((u - 0.78) / 0.22);
    g.save();
    g.globalAlpha *= clamp01((1.5 - t) / 0.4);
    g.translate(x, y);
    g.rotate(1.2 + u * 5);
    g.translate(-20, 0);
    this.drawKey(g, 0);
    g.restore();
  }
}

const lerpY = (a, b, k) => a + (b - a) * k;
