// File: src/ui/sealTagFx.js
// おあずけの札（2026-12-15。battle/combatEast.js・東洋の町の仙女）の見た目：経験値の濃さの管の「先端」に、「禁」の札がふたのようにかぶさる。
//   ・液面が札の下まで上がってくると、札のふちが内側から押し上げられて、ふるふる震える（拘束の中で底についていると、もっと強く）
//   ・誘いを断ると、札の字が一瞬「欲」に変わって戻る（ためらい）
//   ・はがれると、まん中から破れて、左右へ舞う（びりっ）。彼女が倒れると、灰になって崩れる
//   2026-12-18（2）：札は小さめに（box）
//   画面は揺らさない・点滅させない（震えるのは札のふちだけ）。管の座標は main.js（densityGauge の tube・surfY）
const PAPER = '#fff4e6';
const PAPER_EDGE = '#f2c8d8';
const INK = '#d0103a';

export class SealTagFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.on = false;
    this.k = 0;          // 出ている度合い
    this.t = 0;
    this.color = '#ff8fd8';
    this.turns = 0;
    this.strain = 0;     // 拘束の中で、底についている度合い 0〜1
    this.slap = 0;       // 貼られた瞬間の、ぺたっ
    this.waverT = 0;     // 「欲」に変わっている残り
    this.tear = null;    // { t }
    this.ash = null;     // { t, bits }
    this.geo = null;
  }

  active() {
    return this.k > 0.01 || Boolean(this.tear) || Boolean(this.ash);
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.tear = null;
    this.ash = null;
    this.strain = 0;
  }

  /** combat の 'sealTag'（phase：on・extend・tick・strain・waver・tear・ash・off） */
  event({ phase, color = null, turns = null, k = 0 }) {
    if (color) this.color = color;
    if (turns != null) this.turns = turns;
    if (phase === 'on') { this.on = true; this.k = Math.max(this.k, 0.2); this.slap = 1; this.strain = 0; this.tear = null; this.ash = null; }
    else if (phase === 'extend') this.slap = 0.7;
    else if (phase === 'strain') this.strain = Math.max(this.strain, k);
    else if (phase === 'waver') this.waverT = 0.8;
    else if (phase === 'tear') { if (this.on) this.tear = { t: 0 }; this.on = false; this.k = 0; }
    else if (phase === 'ash') { if (this.on) this.ash = { t: 0, bits: Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 20, vy: 10 + Math.random() * 30 })) }; this.on = false; this.k = 0; }
    else if (phase === 'off') { this.on = false; this.k = 0; this.strain = 0; }
  }

  update(dt) {
    this.t += dt;
    this.k = Math.max(0, Math.min(1, this.k + (this.on ? 4 : -4) * dt));
    this.slap = Math.max(0, this.slap - dt * 2.5);
    this.waverT = Math.max(0, this.waverT - dt);
    if (!this.on) this.strain = 0;
    else this.strain = Math.max(0, this.strain - dt * 0.08);
    if (this.tear && (this.tear.t += dt) > 1.0) this.tear = null;
    if (this.ash && (this.ash.t += dt) > 1.4) this.ash = null;
  }

  /** 札の箱（管の先端にかぶさる） */
  box(tube) {   // 2026-12-18（2）：小さめに（前は 管の幅 +14・高さ 46 以上）
    const w = Math.max(20, tube.w * 0.72 + 4);
    const h = Math.max(30, w * 1.4);
    return { x: tube.x + tube.w / 2 - w / 2, y: tube.y - 10, w, h };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number }, surfY?: number, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { tube, surfY = null, labelLeft = null, labelY = null }) {
    if (!tube || !this.active()) return;
    const b = this.box(tube);
    if (this.tear) { this.drawTear(g, b); return; }
    if (this.ash) { this.drawAsh(g, b); return; }
    // 液面が札の下まで来ている：押し上げられる（0〜1）
    const near = surfY == null ? 0 : Math.max(0, Math.min(1, 1 - (surfY - (b.y + b.h)) / 40));
    const press = Math.min(1, near * 0.7 + this.strain);
    const shiver = press > 0.05 ? Math.sin(this.t * 38) * 0.6 * press + Math.sin(this.t * 23) * 0.4 * press : 0;
    g.save();
    g.globalAlpha *= this.k;
    const cx = b.x + b.w / 2;
    g.translate(cx, b.y);
    g.rotate(0.03 * shiver);
    g.scale(1 + 0.06 * this.slap, 1 - 0.05 * this.slap);
    g.translate(-cx, -b.y);
    // 札：下のふちは、内側から押し上げられて弓なり
    const bow = 6 * press;
    const lift = 2 * press;
    g.beginPath();
    g.moveTo(b.x, b.y);
    g.lineTo(b.x + b.w, b.y);
    g.lineTo(b.x + b.w + shiver * 1.2, b.y + b.h - lift);
    g.quadraticCurveTo(cx, b.y + b.h - lift - bow, b.x - shiver * 1.2, b.y + b.h - lift);
    g.closePath();
    const pg = g.createLinearGradient(b.x, 0, b.x + b.w, 0);
    pg.addColorStop(0, PAPER_EDGE);
    pg.addColorStop(0.5, PAPER);
    pg.addColorStop(1, PAPER_EDGE);
    g.fillStyle = pg;
    g.shadowColor = 'rgba(255, 80, 160, 0.55)';
    g.shadowBlur = 8 + 8 * press;
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = this.color;
    g.lineWidth = 1.6;
    g.stroke();
    // 桃色の内枠
    g.strokeStyle = 'rgba(255, 110, 170, 0.75)';
    g.lineWidth = 1;
    g.strokeRect(b.x + 2.5, b.y + 2.5, b.w - 5, b.h - 6 - lift - bow * 0.5);
    // 字：「禁」（ためらいで、一瞬「欲」）
    const ch = this.waverT > 0 ? '欲' : '禁';
    const fs = Math.min(b.w - 6, 18);
    g.font = `900 ${fs}px ${this.font}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = this.waverT > 0 ? '#ff2d86' : INK;
    g.fillText(ch, cx, b.y + b.h * 0.4 - lift * 0.5);
    // 小さな文字の帯（おあずけ）：札が小さいときは出さない（右の札に「おあずけの札」と出ている）
    if (b.w >= 34) {
      g.font = `bold 7px ${this.font}`;
      g.fillStyle = 'rgba(200, 20, 70, 0.8)';
      g.fillText('おあずけ', cx, b.y + b.h - 8 - lift - bow * 0.6);
    }
    // 下に垂れる鈴（札が震えると、揺れる）
    const sw = Math.sin(this.t * 3 + shiver) * 0.25 + shiver * 0.08;
    const by = b.y + b.h - lift - bow * 0.4;
    g.strokeStyle = '#d0103a';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(cx, by);
    g.lineTo(cx + Math.sin(sw) * 7, by + 7);
    g.stroke();
    g.fillStyle = '#ffd36b';
    g.beginPath();
    g.arc(cx + Math.sin(sw) * 7, by + 9.5, 2.8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#7a4a10';
    g.stroke();
    // 押し上げられている：札の下から、白いとろみがにじむ
    if (press > 0.2) {
      const gl = g.createRadialGradient(cx, by, 1, cx, by, b.w * 0.7);
      gl.addColorStop(0, `rgba(255, 248, 240, ${0.55 * press})`);
      gl.addColorStop(1, 'rgba(255, 248, 240, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(cx, by, b.w * 0.7, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // 札：あと N（管の上の右の札の並び）
    if (labelLeft != null && labelY != null && this.on) {
      const text = `おあずけの札（あと ${this.turns}）`;
      g.save();
      g.font = `bold 11px ${this.font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const w = g.measureText(text).width + 16;
      g.fillStyle = 'rgba(40, 8, 30, 0.88)';
      g.beginPath();
      g.roundRect(labelLeft, labelY - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = this.color;
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = '#ffe4f2';
      g.fillText(text, labelLeft + w / 2, labelY + 1);
      g.restore();
    }
  }

  /** 破れて、左右へ舞う */
  drawTear(g, b) {
    const t = this.tear.t;
    const a = Math.max(0, 1 - t / 1.0);
    g.save();
    g.globalAlpha *= a;
    for (const side of [-1, 1]) {
      g.save();
      const ox = side * (4 + 46 * t);
      const oy = -20 * t + 50 * t * t;
      g.translate(b.x + b.w / 2 + ox, b.y + b.h / 2 + oy);
      g.rotate(side * (0.3 + 2.2 * t));
      g.beginPath();
      g.moveTo(0, -b.h / 2);
      g.lineTo(side * b.w / 2, -b.h / 2);
      g.lineTo(side * b.w / 2, b.h / 2);
      g.lineTo(0, b.h / 2);
      for (let i = 1; i < 6; i++) g.lineTo(side * (i % 2 ? 3 : -1), b.h / 2 - (b.h * i) / 6);   // ぎざぎざの裂け目
      g.closePath();
      g.fillStyle = PAPER;
      g.fill();
      g.strokeStyle = this.color;
      g.lineWidth = 1.2;
      g.stroke();
      g.restore();
    }
    // 舞うハート
    g.fillStyle = '#ff6fb5';
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI / 2 + (i - 2.5) * 0.35;
      const r = 20 + 70 * t;
      heart(g, b.x + b.w / 2 + Math.cos(ang) * r, b.y + 8 + Math.sin(ang) * r, 3.4);
    }
    g.restore();
  }

  /** 灰になって、崩れる */
  drawAsh(g, b) {
    const t = this.ash.t;
    g.save();
    if (t < 0.4) {
      g.globalAlpha *= 1 - t / 0.4;
      g.fillStyle = '#6a5a58';
      g.fillRect(b.x, b.y, b.w, b.h);
    }
    g.globalAlpha = Math.max(0, 1 - t / 1.4);
    g.fillStyle = '#9a8a86';
    for (const p of this.ash.bits) g.fillRect(b.x + p.x * b.w + p.vx * t, b.y + p.y * b.h + p.vy * t + 20 * t * t, 2, 2);
    g.restore();
  }
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}
