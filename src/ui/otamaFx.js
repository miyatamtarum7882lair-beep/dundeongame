// File: src/ui/otamaFx.js
// おたま肥大魔法（2026-12-15。battle/combatOtama.js）の見た目：左下の、濃さの管にぶら下がったレベルの宝石と勇者のウェブ（2 つの玉）。
//   ・唱えられた：2 つの玉のまわりに、桃色の魔法陣がまわって、光が吸いこまれ、むくむくっとふくらむ（少し行きすぎて、たぷんと戻る）
//   ・ふくらんでいるあいだ：玉の皮がぴんと張ってつやが出て、下側に、ずっしりした重みの翳り。鼓動に合わせて、わずかにふくらむ。
//     下のふちに、ときどき、とろっとした雫がにじんで垂れる
//   ・歩くたびに、2 つの玉がこすれ合う（ぶつかって、はね返る：ui/kickFx.js のばねを使う）。間で、すりっ♡ と小さな光
//   ・とけた：しゅるる……と、もとの大きさへ
//   2026-12-18：ふくらむのはオーブ（2 つの玉）だけ。濃さの管・枝管・札の置き場所は変えない（main.js は、もとの大きさで並べ、玉だけを swell 倍で描く）。
//     ふくらんだ 2 つの玉は、内側へ寄って押し合い（ふれた側が平たくつぶれる。press）、歩くたびに上下にすれ違って、こすれる
//   画面は揺らさない・点滅しない
import { drawOnoma } from './onoma.js';
const RUB_WORDS = ['すりっ♡', 'こすっ♡', 'たぷんっ♡', 'ぬちっ♡'];

export class OtamaFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.s = 1;          // いまの大きさ（半径の倍率）
    this.v = 0;
    this.target = 1;
    this.color = '#ff6fb5';
    this.t = 0;
    this.castT = null;   // 魔法陣の経過
    this.endT = null;
    this.stacks = 0;
    this.turns = 0;
    this.sparks = [];    // { x, y, vx, vy, t, life, s, heart }
    this.pops = [];      // { x, y, t, text, size }
    this.drips = [];     // 玉の下からにじむ雫 { which, a, t, life, s }
    this.dripT = 1;
    this.rubSide = 1;
    this.rubT = null;    // こすれた（上下にすれ違う）経過
    this.geo = null;
    this.touch = null;   // 押し合っている所（press が決める）
  }

  /** 唱えられた（重ねも） */
  cast({ color = null, stacks = 1 } = {}) {
    if (color) this.color = color;
    this.stacks = stacks;
    this.castT = 0;
    this.endT = null;
  }

  /** とけた */
  end() {
    this.endT = 0;
    this.stacks = 0;
  }

  clear() {
    this.s = 1;
    this.v = 0;
    this.target = 1;
    this.castT = null;
    this.endT = null;
    this.stacks = 0;
    this.sparks = [];
    this.pops = [];
    this.drips = [];
    this.rubT = null;
    this.touch = null;
  }

  /** いまの大きさ（main.js の置き場所の計算に） */
  swell() {
    return this.s;
  }

  /** 鼓動に合わせた、わずかなふくらみ（ふくらんでいるときだけ） */
  throb() {
    const k = Math.max(0, this.s - 1);
    if (k < 0.01) return 1;
    const beat = Math.pow(Math.max(0, Math.sin(this.t * 2.4)), 6);
    return 1 + 0.025 * beat * Math.min(1, k * 3);
  }

  /**
   * 歩いて、こすれた
   * @param {{ x: number, y: number } | null} at  2 つの玉のあいだ（描く座標）
   */
  rub(at = null) {
    const c = at ?? this.contact();
    if (!c) return;
    this.rubSide = -this.rubSide;
    this.rubT = 0;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const v = 40 + Math.random() * 70;
      this.sparks.push({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.5 + Math.random() * 0.3, s: 2.2 + Math.random() * 2.4, heart: Math.random() < 0.5 });
    }
    if (this.sparks.length > 40) this.sparks.splice(0, this.sparks.length - 40);
    const G = this.geo;   // 2 つの玉の下のすきま（レベルの数字に重ねない）
    this.pops.push({ x: c.x + 6 * this.rubSide, y: c.y + (G ? Math.min(G.lr, G.wr) * 0.75 : 20), t: 0, text: RUB_WORDS[Math.floor(Math.random() * RUB_WORDS.length)], size: 12 });
    if (this.pops.length > 4) this.pops.shift();
  }

  /** 2 つの玉が、いちばん近づく所 */
  contact() {
    if (this.touch) return { ...this.touch };
    const G = this.geo;
    if (!G) return null;
    return { x: (G.lx + G.lr + G.wx - G.wr) / 2, y: (G.ly + G.wy) / 2 + Math.min(G.lr, G.wr) * 0.25 };
  }

  /**
   * 2026-12-18：ふくらんだ 2 つの玉の、押し合いと、こすれ。
   *   ・少しふくらんだだけでも、内側へ寄って、ふれ合う（ふくらむほど、深く押し合う）
   *   ・ふれた側が平たくつぶれ（外側のふちは動かさない）、そのぶん縦にむにっと張る
   *   ・こすれた（rub）：左の玉が上へ・右の玉が下へ（次は逆）、すれ違って戻る。ふくらんでいるあいだは、ゆっくり揺れて、こすれ続ける
   * @param {{ lx: number, ly: number, lr: number, wx: number, wy: number, wr: number }} geo  玉の真ん中と、ふくらんだ半径
   * @returns {{ level: { dx: number, dy: number, sx: number, sy: number }, web: { dx: number, dy: number, sx: number, sy: number } }}
   *   sx・sy は玉の真ん中を中心にした伸び縮み、dx・dy はずれ
   */
  press(geo) {
    const k = Math.max(0, Math.min(1, (this.s - 1) / 0.4));
    if (k < 0.01) { this.touch = null; return { level: { dx: 0, dy: 0, sx: 1, sy: 1 }, web: { dx: 0, dy: 0, sx: 1, sy: 1 } }; }
    const D = geo.wx - geo.lx;
    const ov0 = geo.lr + geo.wr - D;           // そのままでの重なり（負なら、すきま）
    const want = 4 + 16 * k;                    // 押し合う深さ
    const lean = Math.max(0, Math.min(16 * Math.min(1, k * 4), (want - ov0) / 2));   // 内側へ寄る
    const ov = Math.max(0, ov0 + 2 * lean);
    const sxL = 1 - ov / (4 * geo.lr);
    const sxW = 1 - ov / (4 * geo.wr);
    // こすれ：上下にすれ違う
    const u = this.rubT == null ? 1 : Math.min(1, this.rubT / 0.55);
    const slide = k * (5 * Math.sin(Math.PI * u) * this.rubSide * (this.rubT == null ? 0 : 1) + 1.6 * Math.sin(this.t * 1.7));
    const level = { dx: lean - geo.lr * (1 - sxL), dy: -slide, sx: sxL, sy: 1 + 0.55 * (1 - sxL) };
    const web = { dx: -lean + geo.wr * (1 - sxW), dy: slide, sx: sxW, sy: 1 + 0.55 * (1 - sxW) };
    this.touch = ov > 0
      ? { x: geo.lx + lean + geo.lr - ov / 2, y: (geo.ly + geo.wy) / 2 + Math.min(geo.lr, geo.wr) * 0.22, ov }
      : null;
    return { level, web };
  }

  /**
   * @param {number} dt
   * @param {number} target  なってほしい大きさ（combat.otamaSwell()）
   */
  update(dt, target = 1) {
    this.t += dt;
    this.target = target;
    // ばね：むくむくっと、少し行きすぎて、たぷんと戻る
    let left = Math.min(dt, 0.5);
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 120);
      this.v += ((this.target - this.s) * 60 - this.v * 7) * h;
      this.s += this.v * h;
      left -= h;
    }
    if (Math.abs(this.s - this.target) < 0.0005 && Math.abs(this.v) < 0.001) { this.s = this.target; this.v = 0; }
    if (this.castT != null) { this.castT += dt; if (this.castT > 1.6) this.castT = null; }
    if (this.endT != null) { this.endT += dt; if (this.endT > 1.2) this.endT = null; }
    if (this.rubT != null) { this.rubT += dt; if (this.rubT > 0.55) this.rubT = null; }
    for (const p of this.sparks) { p.t += dt; p.vy += 140 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.sparks = this.sparks.filter((p) => p.t < p.life);
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 1.0);
    // ふくらんでいるあいだ、下のふちに、とろっとした雫がにじむ
    if (this.s > 1.05) {
      this.dripT -= dt;
      if (this.dripT <= 0 && this.drips.length < 4) {
        this.dripT = 1.4 + Math.random() * 1.6 / Math.max(1, this.s * 2 - 1);
        this.drips.push({ which: Math.random() < 0.5 ? 'level' : 'web', a: Math.PI / 2 + (Math.random() - 0.5) * 1.1, t: 0, life: 1.8 + Math.random() * 0.8, s: 2.4 + Math.random() * 1.6 });
      }
    }
    for (const d of this.drips) d.t += dt;
    this.drips = this.drips.filter((d) => d.t < d.life);
  }

  /** 描くものがある */
  active() {
    return this.s > 1.005 || this.castT != null || this.endT != null || this.sparks.length > 0 || this.pops.length > 0 || this.drips.length > 0;
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ lx: number, ly: number, lr: number, wx: number, wy: number, wr: number, lsq?: { sx: number, sy: number }, wsq?: { sx: number, sy: number }, labelLeft?: number, labelY?: number, turns?: number }} geo
   *   いまの玉の位置（揺れ・ふくらみ・押し合い込み。lsq・wsq：押し合いのつぶれ）
   */
  draw(g, geo) {
    this.geo = geo;
    if (!this.active()) return;
    const k = Math.max(0, Math.min(1, (this.s - 1) / 0.4));   // ふくらみぐあい 0〜1
    const circles = [{ which: 'level', x: geo.lx, y: geo.ly, r: geo.lr, sq: geo.lsq }, { which: 'web', x: geo.wx, y: geo.wy, r: geo.wr, sq: geo.wsq }];
    const squashAt = (c) => { if (c.sq && (c.sq.sx !== 1 || c.sq.sy !== 1)) { g.translate(c.x, c.y); g.scale(c.sq.sx, c.sq.sy); g.translate(-c.x, -c.y); } };
    // ふくらんだ玉：ぴんと張った皮のつや・下側の重みの翳り・鼓動のふち
    if (k > 0.01) {
      for (const c of circles) {
        g.save();
        squashAt(c);
        g.beginPath();
        g.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        g.clip();
        const sh = g.createLinearGradient(0, c.y - c.r, 0, c.y + c.r);
        sh.addColorStop(0, 'rgba(255, 255, 255, 0)');
        sh.addColorStop(0.6, 'rgba(255, 255, 255, 0)');
        sh.addColorStop(1, `rgba(90, 10, 60, ${0.4 * k})`);
        g.fillStyle = sh;
        g.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
        const gl = g.createRadialGradient(c.x - c.r * 0.38, c.y - c.r * 0.42, 1, c.x - c.r * 0.38, c.y - c.r * 0.42, c.r * 0.55);
        gl.addColorStop(0, `rgba(255, 255, 255, ${0.55 * k})`);
        gl.addColorStop(1, 'rgba(255, 255, 255, 0)');
        g.fillStyle = gl;
        g.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
        // 張りつめた皮の、うっすらした筋
        g.strokeStyle = `rgba(255, 120, 180, ${0.22 * k})`;
        g.lineWidth = 1.2;
        for (let i = 0; i < 3; i++) {
          const a0 = Math.PI * (0.25 + 0.22 * i);
          g.beginPath();
          g.moveTo(c.x + Math.cos(a0) * c.r * 0.95, c.y + Math.sin(a0) * c.r * 0.95);
          g.quadraticCurveTo(c.x + Math.cos(a0 - 0.5) * c.r * 0.55, c.y + Math.sin(a0 - 0.5) * c.r * 0.55, c.x + Math.cos(a0 - 0.9) * c.r * 0.3, c.y + Math.sin(a0 - 0.9) * c.r * 0.3 + c.r * 0.1);
          g.stroke();
        }
        g.restore();
        // ふちの、桃色の熱（鼓動でわずかに広がる。明るさは変えない）
        g.save();
        squashAt(c);
        g.strokeStyle = this.color;
        g.globalAlpha *= 0.55 * k;
        g.lineWidth = 2.5;
        g.shadowColor = this.color;
        g.shadowBlur = 12;
        g.beginPath();
        g.arc(c.x, c.y, c.r * (1.02 + 0.03 * (this.throb() - 1) / 0.025), 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }
    // 押し合っている所：ふれた縁が、桃色に熱をもつ（こすれた直後は強く）
    if (this.touch && k > 0.01) {
      const T = this.touch;
      const rub = this.rubT == null ? 0 : Math.sin(Math.PI * Math.min(1, this.rubT / 0.55));
      const hh = Math.min(geo.lr, geo.wr) * (0.35 + 0.5 * Math.min(1, T.ov / 30));
      g.save();
      const gl = g.createRadialGradient(T.x, T.y - hh * 0.3, 1, T.x, T.y - hh * 0.3, hh);
      gl.addColorStop(0, `rgba(255, 150, 205, ${(0.35 + 0.4 * rub) * k})`);
      gl.addColorStop(1, 'rgba(255, 79, 163, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.ellipse(T.x, T.y - hh * 0.3, hh * 0.45, hh, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // 下のふちに、にじんで垂れる雫
    for (const d of this.drips) {
      const c = circles.find((q) => q.which === d.which);
      const u = d.t / d.life;
      const bx = c.x + Math.cos(d.a) * c.r * (c.sq?.sx ?? 1);
      const by = c.y + Math.sin(d.a) * c.r * (c.sq?.sy ?? 1);
      const fall = u < 0.45 ? 0 : (u - 0.45) * (u - 0.45) * 140;
      const swellD = Math.min(1, u / 0.45);
      g.save();
      g.globalAlpha *= Math.min(1, (1 - u) / 0.25);
      g.fillStyle = '#fff6fa';
      g.strokeStyle = 'rgba(255, 150, 200, 0.7)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.ellipse(bx, by + 1 + fall + d.s * swellD, d.s * (0.6 + 0.4 * swellD), d.s * (0.8 + 0.6 * swellD), 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      if (fall > 0 && fall < 18) {   // 糸を引く
        g.fillRect(bx - 0.6, by, 1.2, fall + d.s);
      }
      g.restore();
    }
    // 魔法陣：2 つの玉のまわりを、桃色の輪と記号がまわって、光が吸いこまれる
    if (this.castT != null) {
      const u = this.castT / 1.6;
      const fade = Math.min(1, this.castT / 0.25) * Math.min(1, (1.6 - this.castT) / 0.4);
      for (const c of circles) {
        g.save();
        g.translate(c.x, c.y);
        g.rotate(this.castT * 1.8 * (c.which === 'level' ? 1 : -1));
        g.globalAlpha *= 0.85 * fade;
        g.strokeStyle = this.color;
        g.shadowColor = this.color;
        g.shadowBlur = 10;
        g.lineWidth = 2;
        const rr = c.r * (1.45 - 0.3 * u);
        g.beginPath();
        g.arc(0, 0, rr, 0, Math.PI * 2);
        g.stroke();
        g.lineWidth = 1;
        g.beginPath();
        g.arc(0, 0, rr * 0.86, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = '#ffe4f2';
        for (let i = 0; i < 8; i++) {   // 記号（小さなハートと星）
          const a = (i / 8) * Math.PI * 2;
          const x = Math.cos(a) * rr * 0.93;
          const y = Math.sin(a) * rr * 0.93;
          if (i % 2) heart(g, x, y, 3.2);
          else star(g, x, y, 3);
        }
        g.restore();
        // 吸いこまれていく光
        g.save();
        g.globalAlpha *= fade;
        g.fillStyle = '#fff0f8';
        for (let i = 0; i < 10; i++) {
          const a = i * 0.63 + this.castT * 2;
          const d = c.r * (1.6 - 1.4 * ((u * 2 + i * 0.1) % 1));
          g.beginPath();
          g.arc(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d, 1.6, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      if (this.castT > 0.45 && this.castT < 1.45) {
        const p = (this.castT - 0.45) / 1.0;
        const tx = (geo.lx + geo.wx) / 2;
        const ty = Math.min(geo.ly - geo.lr, geo.wy - geo.wr) - 16 - p * 10;
        drawOnoma(g, 'むくむくっ♡', tx, ty, { size: 24, alpha: Math.min(1, (1 - p) / 0.3), scale: 0.75 + 0.25 * Math.min(1, p * 4) });
      }
    }
    // とけた：しゅるる……
    if (this.endT != null) {
      const p = this.endT / 1.2;
      g.save();
      g.globalAlpha *= 1 - p;
      g.font = `bold 13px ${this.font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
      const tx = (geo.lx + geo.wx) / 2;
      const ty = Math.min(geo.ly - geo.lr, geo.wy - geo.wr) - 12 - p * 8;
      g.strokeText('しゅるる……', tx, ty);
      g.fillStyle = '#e8d8f0';
      g.fillText('しゅるる……', tx, ty);
      g.restore();
    }
    // こすれた光と言葉
    for (const p of this.sparks) {
      g.save();
      g.globalAlpha *= Math.max(0, 1 - p.t / p.life);
      g.fillStyle = p.heart ? this.color : '#fff4fa';
      if (p.heart) heart(g, p.x, p.y, p.s);
      else star(g, p.x, p.y, p.s);
      g.restore();
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const p of this.pops) {
      drawOnoma(g, p.text, p.x, p.y - p.t * 14, { size: Math.round(p.size * 1.3), alpha: Math.max(0, Math.min(1, (1 - p.t) / 0.35)) });
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // 札：おたま肥大 ×N（あと M）
    if (this.stacks > 0 && geo.labelY != null) {
      const text = `おたま肥大${this.stacks > 1 ? ` ×${this.stacks}` : ''}（あと ${geo.turns ?? 0}）`;
      g.save();
      g.font = `bold 11px ${this.font}`;
      const w = g.measureText(text).width + 16;
      const lx = (geo.labelLeft ?? 0) + w / 2;
      g.fillStyle = 'rgba(40, 8, 30, 0.9)';
      g.beginPath();
      g.roundRect(lx - w / 2, geo.labelY - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = this.color;
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = '#ffe4f2';
      g.fillText(text, lx, geo.labelY + 1);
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

function star(g, x, y, s) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? s * 0.35 : s;
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
}
