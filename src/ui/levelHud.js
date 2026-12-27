// File: src/ui/levelHud.js
// 主人公のレベル表示（高解像度層・画面座標）。
// ハートの宝石のような円ゲージに Lv を出し、経験値を吸われると、
// 削られた分が濃いピンクの残像になって縮み、ハートの粒が吸い出されていく。
// レベルが下がると、ゲージが砕けて「LEVEL DOWN」が刻まれる。
// 2026-12-12：経験値の濃さの管の下に置く（place）。濃くなるたびに、宝石の経験値が吸い上げられて管へ供給される（onFeed）
import { clamp01, rand } from '../core/util.js';
import { expNeeded } from '../battle/damage.js';
import { drawShape, drawShapeAt } from './fxShapes.js';

const easeOut = (t) => 1 - Math.pow(1 - t, 2);

export class LevelHud {
  /**
   * @param {object} o
   * @param {object} o.B balance
   * @param {() => object} o.getSettings
   */
  constructor({ B, getSettings }) {
    this.B = B;
    this.cfg = B.levelHud;
    this.getSettings = getSettings;
    this.time = 0;
    this.ghost = null;        // 吸われた分の残像 { ratio }（今のゲージより上の部分）
    this.shake = 0;
    this.flash = 0;           // ゲージの発光（吸われた直後）
    this.down = null;         // レベルダウンの演出 { age, level }
    this.levelPop = 0;        // 数字の弾み
    this.particles = [];
    this.texts = [];
    this.lastLevel = null;
    this.lastRatio = null;
    this.pos = { x: B.levelHud.x, y: B.levelHud.y, r: B.levelHud.radius, side: false };   // 描く場所（place で変える）
    this.squash = null;   // 2026-12-18：オーブだけの伸び縮み・ずれ { sx, sy, dx, dy }（もみほぐし・おたま肥大・金的・触手。EXP の札は動かさない）
    this.feeds = [];   // 濃さへ吸い上げられるハート（宝石のふち → 上の口）
    this.feedGlow = 0;
    this.pumpT = null;   // 濃さへ送り出す：宝石が、きゅっと縮んで送り出す（2026-12-13）
    this.feedGain = 0;
  }

  /** 描く場所。side：EXP の札・数字を右に出す（濃さの管の下に置くとき）。mouthA：口の向き（2026-12-15：斜め上の口から、濃さの管へ） */
  place(x, y, r, side = true, mouthA = -Math.PI / 2) {
    this.pos = { x, y, r, side, mouthA };
  }

  /** 口（濃さの管へつながる所） */
  mouth() {
    const P = this.pos;
    const a = P.mouthA ?? -Math.PI / 2;
    const q = this.squash;   // ふくらんだ・つぶれたオーブの、ふちの口
    const sx = q?.sx ?? 1;
    const sy = q?.sy ?? 1;
    return { x: P.x + (q?.dx ?? 0) + Math.cos(a) * (P.r * sx + 8), y: P.y + (q?.dy ?? 0) + Math.sin(a) * (P.r * sy + 8) };
  }

  /** 濃さが増えた：宝石の経験値が、上の口から管へ吸い上げられる */
  onFeed(gain) {
    if (!(gain > 0)) return;
    this.feedGlow = Math.min(1, this.feedGlow + 0.5 + Math.min(0.5, gain / 20));
    this.pumpT = 0;
    this.feedGain = Math.min(1, 0.35 + gain / 12);
    const n = Math.min(10, 3 + Math.floor(gain / 3)) * (this.reduced ? 0.5 : 1);
    const ma = this.pos.mouthA ?? -Math.PI / 2;
    for (let i = 0; i < n; i++) this.feeds.push({ a: ma + rand(-2.4, 2.4), t: -rand(0, 0.18), life: rand(0.32, 0.45), s: rand(2.5, 4.5) });
    if (this.feeds.length > 40) this.feeds.splice(0, this.feeds.length - 40);
  }

  get reduced() {
    return this.getSettings().flashback === 'reduced';
  }

  // 経験値を吸われた（Combat の heroExpDrained）
  // quiet：数字を出さない（見とれている間の、じわじわとした吸い取り。演出だけ）
  onDrain({ amount, levelsLost, quiet = false }, hero) {
    const c = this.cfg;
    const need = expNeeded(hero.level, this.B);
    const nowRatio = clamp01(hero.exp / need);
    // 残像の起点：レベルが下がったなら満タンから、そうでなければ吸われる前の位置から
    const before = levelsLost > 0 ? 1 : clamp01((hero.exp + amount) / need);
    this.ghost = { ratio: Math.max(this.ghost?.ratio ?? 0, before), hold: c.ghostHoldSec };
    const k = clamp01(amount / Math.max(need, this.B.battle.exp.ref ?? need) / c.bigDrainRatio);
    this.shake = Math.max(this.shake, 0.25 + 0.75 * k);
    this.flash = 1;
    const count = Math.round((c.particleMin + (c.particleMax - c.particleMin) * k) * (this.reduced ? 0.4 : 1));
    for (let i = 0; i < count; i++) this.spawnParticle(nowRatio, before);
    if (!quiet || levelsLost > 0) this.texts.push({ text: `-${amount} EXP`, age: 0, life: 1.1, size: 14 + 10 * k, dx: rand(-6, 6) });
    if (levelsLost > 0) {
      this.down = { age: 0, levels: levelsLost };
      this.levelPop = 1;
      for (let i = 0; i < (this.reduced ? 8 : 22); i++) this.spawnShard();
    }
  }

  // ゲージの削られた所から、外へ吸い出されるハート
  spawnParticle(fromRatio, toRatio) {
    const c = this.pos;
    const t = rand(fromRatio, Math.max(fromRatio + 0.02, toRatio));
    const a = -Math.PI / 2 + Math.PI * 2 * t;
    const r = c.r;
    const dir = a + rand(-0.4, 0.4);
    this.particles.push({
      x: c.x + Math.cos(a) * r,
      y: c.y + Math.sin(a) * r,
      vx: Math.cos(dir) * rand(40, 120) + rand(20, 80),
      vy: Math.sin(dir) * rand(40, 120) + rand(20, 60),
      size: rand(4, 8),
      color: Math.random() < 0.5 ? '#ff4fa3' : '#ffb3d9',
      shape: Math.random() < 0.7 ? 'heart' : 'dot',
      age: -rand(0, 0.15),
      life: rand(0.7, 1.1),
      spin: rand(-4, 4)
    });
  }

  // レベルダウンでゲージが砕けた破片
  spawnShard() {
    const c = this.pos;
    const a = rand(0, Math.PI * 2);
    const sp = rand(80, 220);
    this.particles.push({
      x: c.x + Math.cos(a) * c.r,
      y: c.y + Math.sin(a) * c.r,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: rand(5, 11),
      color: Math.random() < 0.5 ? '#ff2d86' : '#ffd6ec',
      shape: Math.random() < 0.6 ? 'heart' : 'heartLine',
      age: 0,
      life: rand(0.8, 1.3),
      spin: rand(-6, 6),
      gravity: 160
    });
  }

  update(dt, hero) {
    this.time += dt;
    const need = expNeeded(hero.level, this.B);
    const ratio = clamp01(hero.exp / need);
    if (this.lastLevel !== null && hero.level > this.lastLevel) this.levelPop = 1;
    this.lastLevel = hero.level;
    this.lastRatio = ratio;
    if (this.ghost) {
      if (this.ghost.hold > 0) this.ghost.hold -= dt;
      else this.ghost.ratio -= dt * this.cfg.ghostShrinkPerSec;
      if (this.ghost.ratio <= ratio + 0.002) this.ghost = null;
    }
    this.shake = Math.max(0, this.shake - dt * 2.5);
    this.flash = Math.max(0, this.flash - dt * 2.2);
    this.levelPop = Math.max(0, this.levelPop - dt * 2.5);
    if (this.down) {
      this.down.age += dt;
      if (this.down.age > this.cfg.downSec) this.down = null;
    }
    for (const p of this.particles) {
      p.age += dt;
      if (p.age < 0) continue;
      p.vx *= Math.exp(-1.5 * dt);
      p.vy = p.vy * Math.exp(-1.5 * dt) + (p.gravity ?? 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    this.feedGlow = Math.max(0, this.feedGlow - dt * 2.4);
    if (this.pumpT != null && (this.pumpT += dt) > 0.9) this.pumpT = null;
    for (const p of this.feeds) p.t += dt;
    this.feeds = this.feeds.filter((p) => p.t < p.life);
    for (const t of this.texts) t.age += dt;
    this.texts = this.texts.filter((t) => t.age < t.life);
  }

  /** 外側の光輪と、宝石の円盤 */
  drawOrb({ g, side, cx, cy, r, breath }) {
    // 外側の光輪（吸われた直後は強く光る）
    const hr = !side && r > 40 ? r + 28 : r * 1.75;   // 大きく置くときは、光輪を控えめに
    const halo = g.createRadialGradient(cx, cy, r * 0.6, cx, cy, hr);
    halo.addColorStop(0, `rgba(255, 79, 163, ${0.25 + 0.1 * breath + 0.45 * this.flash + 0.3 * this.feedGlow})`);
    halo.addColorStop(1, 'rgba(255, 79, 163, 0)');
    g.fillStyle = halo;
    g.beginPath();
    g.arc(cx, cy, hr, 0, Math.PI * 2);
    g.fill();

    // 本体の円盤（濃い紅の宝石）
    const disc = g.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * 1.05);
    disc.addColorStop(0, '#6b1a4a');
    disc.addColorStop(0.6, '#3a0d2a');
    disc.addColorStop(1, '#1c0615');
    g.fillStyle = disc;
    g.beginPath();
    g.arc(cx, cy, r + 9, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(255, 179, 217, 0.85)';
    g.stroke();
  }

  /** 宝石の中の、経験値の液 */
  drawLiquid({ g, ratio, cx, cy, r, pump }) {
    // 宝石の中の、経験値の液（2026-12-13）：経験値の割合の高さまで。送り出すときは、上へ吸われて少し減る
    {
      const ir = r - 2;
      const lvl = clamp01(ratio - 0.18 * pump * this.feedGain);
      const surf = cy + ir - 2 * ir * lvl;
      const wv = 1.6 * Math.sin(this.time * 3.1) + 3 * pump;
      g.save();
      g.beginPath();
      g.arc(cx, cy, ir, 0, Math.PI * 2);
      g.clip();
      const lq = g.createLinearGradient(0, cy + ir, 0, cy - ir);
      lq.addColorStop(0, 'rgba(255, 79, 163, 0.9)');
      lq.addColorStop(1, 'rgba(255, 214, 150, 0.85)');
      g.fillStyle = lq;
      g.beginPath();
      g.moveTo(cx - ir, cy + ir);
      g.lineTo(cx - ir, surf + wv);
      g.quadraticCurveTo(cx, surf - wv * 1.4, cx + ir, surf + wv);
      g.lineTo(cx + ir, cy + ir);
      g.closePath();
      g.fill();
      // 液の中を、ゆっくり上る泡
      g.fillStyle = 'rgba(255, 246, 251, 0.55)';
      for (let i = 0; i < 4; i++) {
        const u = (this.time * 0.35 + i / 4) % 1;
        const by = cy + ir - u * 2 * ir;
        if (by < surf) continue;
        g.beginPath();
        g.arc(cx + Math.sin(i * 2.3 + this.time) * ir * 0.5, by, 1.6, 0, Math.PI * 2);
        g.fill();
      }
      // 面（カットの光）：左上に、ななめの照り
      g.globalAlpha = 0.22;
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(cx - ir * 0.35, cy - ir * 0.45, ir * 0.55, ir * 0.22, -0.6, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 0.12;
      g.strokeStyle = '#ffe0f0';
      g.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * ir * 0.45, cy + Math.sin(a) * ir * 0.45);
        g.lineTo(cx + Math.cos(a) * ir, cy + Math.sin(a) * ir);
        g.stroke();
      }
      g.restore();
    }
  }

  /** 濃さの管への口（金の留め具） */
  drawMouth({ g, P, cx, cy, r }) {
    // 口：金の留め具（濃さの管への首が、ここにつながる）。口の向きに回す
    {
      const ma = P.mouthA ?? -Math.PI / 2;
      const my = cy - r - 8;
      g.save();
      if (ma !== -Math.PI / 2) { g.translate(cx, cy); g.rotate(ma + Math.PI / 2); g.translate(-cx, -cy); }
      g.fillStyle = '#e8b85a';
      g.strokeStyle = '#7a4a10';
      g.lineWidth = 1;
      g.beginPath();
      g.roundRect(cx - 9, my - 3, 18, 8, 3);
      g.fill();
      g.stroke();
      if (this.feedGlow > 0.02) {
        g.globalAlpha = this.feedGlow;
        g.shadowColor = '#ff4fa3';
        g.shadowBlur = 14;
        g.fillStyle = '#fff6fb';
        g.beginPath();
        g.ellipse(cx, my + 1, 6, 3, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
  }

  /** 経験値の輪：溝・吸われた分の残像・今の経験値 */
  drawRing({ g, ratio, cx, cy, r }) {

    // ゲージの溝と目盛り
    // 2026-12-13：輪は細く、外側へ（中の液が見えるように）。目盛りは 10 本
    const rr = r + 4;
    g.lineCap = 'butt';
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(0, 0, 0, 0.65)';
    g.beginPath();
    g.arc(cx, cy, rr, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(255, 214, 236, 0.22)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * (rr - 3.5), cy + Math.sin(a) * (rr - 3.5));
      g.lineTo(cx + Math.cos(a) * (rr + 3.5), cy + Math.sin(a) * (rr + 3.5));
      g.stroke();
    }

    const start = -Math.PI / 2;
    // 吸われた分の残像（濃いピンクのまま縮む。点滅はさせない）
    if (this.ghost && this.ghost.ratio > ratio) {
      g.lineWidth = 7;
      g.strokeStyle = 'rgba(255, 45, 134, 0.9)';
      g.beginPath();
      g.arc(cx, cy, rr, start + Math.PI * 2 * ratio, start + Math.PI * 2 * this.ghost.ratio);
      g.stroke();
    }
    // 今の経験値（金から桃色へ）
    if (ratio > 0) {
      const grad = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      grad.addColorStop(0, '#ffe8a3');
      grad.addColorStop(0.5, '#ffb3d9');
      grad.addColorStop(1, '#ff4fa3');
      g.shadowColor = 'rgba(255, 120, 190, 0.9)';
      g.shadowBlur = 10;
      g.lineWidth = 5.5;
      g.strokeStyle = grad;
      g.beginPath();
      g.arc(cx, cy, rr, start, start + Math.PI * 2 * ratio);
      g.stroke();
      g.shadowBlur = 0;
      // ゲージの先端のハート
      const a = start + Math.PI * 2 * ratio;
      g.save();
      g.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      const beat = 1 + 0.12 * Math.sin(this.time * 7);
      g.scale(beat, beat);
      g.shadowColor = '#ff4fa3';
      g.shadowBlur = 8;
      drawShape(g, 'heart', 7, '#fff0f7');
      g.restore();
    }
  }

  /** 濃さへ吸い上げられるハート */
  drawFeeds({ g, P, cx, cy, r }) {

    // 濃さへ吸い上げられるハート：ふちから、上の口へ（2026-12-12）
    if (this.feeds.length) {
      const ma = P.mouthA ?? -Math.PI / 2;
      const mx = cx + Math.cos(ma) * (r + 8);
      const my = cy + Math.sin(ma) * (r + 8);
      for (const p of this.feeds) {
        if (p.t < 0) continue;
        const k = easeOut(Math.min(1, p.t / p.life));
        const x0 = cx + Math.cos(p.a) * r;
        const y0 = cy + Math.sin(p.a) * r;
        const x = x0 + (mx - x0) * k;
        const y = y0 + (my - y0) * k - Math.sin(k * Math.PI) * 6;
        g.globalAlpha = 0.95 * (1 - 0.3 * k);
        g.save();
        g.translate(x, y);
        drawShape(g, 'heart', p.s * (1 - 0.35 * k), k < 0.5 ? '#ffe8a3' : '#ff8fc6');
        g.restore();
      }
      g.globalAlpha = 1;
    }
  }

  draw(g, hero, fontFamily) {
    const c = this.cfg;
    const P = this.pos;
    const side = P.side;
    const need = expNeeded(hero.level, this.B);
    const ratio = clamp01(hero.exp / need);
    const sx = this.shake > 0 ? Math.sin(this.time * 70) * 4 * this.shake : 0;
    const sy = this.shake > 0 ? Math.cos(this.time * 53) * 3 * this.shake : 0;
    const cx = P.x + sx;
    const cy = P.y + sy;
    const r = P.r;
    const breath = 0.5 + 0.5 * Math.sin(this.time * 2.2);

    g.save();
    g.save();   // 2026-12-18：ここから EXP の札の前までが、オーブ（squash で伸び縮み）
    { const q = this.squash; if (q && (q.sx !== 1 || q.sy !== 1 || q.dx || q.dy)) { g.translate(cx + (q.dx ?? 0), cy + (q.dy ?? 0)); g.scale(q.sx, q.sy); g.translate(-cx, -cy); } }
    // 送り出す（2026-12-13）：きゅっと縮んで（0〜0.16 秒）、ぽんと戻る。中の液が、上へ吸われて少し減る
    const pt = this.pumpT;
    const pump = pt == null ? 0 : pt < 0.16 ? pt / 0.16 : Math.max(0, 1 - (pt - 0.16) / 0.5);
    const kick = pt == null || pt < 0.16 ? 0 : Math.sin(Math.min(1, (pt - 0.16) / 0.5) * Math.PI) * 0.05;
    const sc = 1 - 0.09 * pump * this.feedGain + kick;
    if (sc !== 1) { g.translate(cx, cy); g.scale(sc, sc); g.translate(-cx, -cy); }
    this.drawOrb({ g, side, cx, cy, r, breath });
    this.drawLiquid({ g, ratio, cx, cy, r, pump });
    this.drawMouth({ g, P, cx, cy, r });
    this.drawRing({ g, ratio, cx, cy, r });
    this.drawFeeds({ g, P, cx, cy, r });

    // Lv の数字
    const pop = 1 + 0.35 * easeOut(this.levelPop);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const big = !side && r > 40;   // 2026-12-15：勇者のウェブと同じ大きさで置くとき
    g.font = `bold ${big ? Math.round(r * 0.22) : 11}px ${fontFamily}`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(30, 0, 20, 0.9)';
    g.fillStyle = '#ffd6ec';
    const ly0 = side || big ? cy - r * 0.42 : cy - 15;
    g.strokeText('Lv', cx, ly0);
    g.fillText('Lv', cx, ly0);
    g.save();
    g.translate(cx, cy + (side ? 4 : 4));
    g.scale(pop, pop);
    const num = String(hero.level);
    const nsz = side ? Math.min(22, Math.floor((r * 1.7) / Math.max(1, num.length * 0.62)))
      : big ? Math.min(Math.round(r * 0.7), Math.floor((r * 1.6) / Math.max(1, num.length * 0.62))) : 27;
    g.font = `900 ${nsz}px ${fontFamily}`;
    const hurt = this.down ? 1 - this.down.age / this.cfg.downSec : 0;
    // 数字の色（上から下への色の移り）は、大きさと色ごとに覚える（2026-12-19。前は毎コマ作り直していたので、
    //   数字がはずむあいだ、字を絵にして貼るしくみ（ui/textStamp.js）が「毎回ちがう塗り」と見て、字を作り直しつづけていた）
    const gkey = nsz * 2 + (hurt > 0 ? 1 : 0);
    let numGrad = this._numGrads?.get(gkey);
    if (!numGrad) {
      numGrad = g.createLinearGradient(0, -nsz / 2, 0, nsz / 2);
      numGrad.addColorStop(0, hurt > 0 ? '#ffd0e6' : '#fffaf0');
      numGrad.addColorStop(1, hurt > 0 ? '#ff2d86' : '#ffc6e2');
      (this._numGrads ??= new Map()).set(gkey, numGrad);
      if (this._numGrads.size > 64) this._numGrads.delete(this._numGrads.keys().next().value);
    }
    g.lineWidth = 5;
    g.strokeStyle = 'rgba(40, 0, 25, 0.95)';
    g.strokeText(num, 0, 0);
    g.fillStyle = numGrad;
    g.fillText(num, 0, 0);
    g.restore();
    g.restore();   // オーブ（squash）ここまで
    this.afterOrb?.(g);   // 2026-12-18：オーブの前・EXP の札の後ろに描くもの（谷間の魔女の胸。ui/academyFx.js の drawOverLevel）

    // EXP の札（字のそろえ方は、オーブの中で決めたものが restore で消えるので、ここで決め直す。2026-12-19：札の字が右へずれて、ウェブの札にかかっていた）
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const label = big ? `EXP  ${hero.exp} / ${need}` : `${hero.exp} / ${need}`;   // 大きく置くとき：EXP の字は札の中に
    g.font = `bold 12px ${fontFamily}`;
    let w = Math.max(84, g.measureText(label).width + 22);
    if (big && w > 2 * r + 34) {   // 桁が多いときは、字を小さくして、となりのウェブの札にかからない幅に（2026-12-15）
      const fs = Math.max(8, Math.floor((12 * (2 * r + 12)) / (w - 22)));
      g.font = `bold ${fs}px ${fontFamily}`;
      w = Math.max(84, g.measureText(label).width + 22);
    }
    const ly = side ? cy + r - 2 : cy + r + 18;
    const lx = side ? cx + r + 14 + w / 2 : big ? Math.max(cx, 16 + w / 2) : cx;   // 横に置くときは、宝石の右下。大きく置くときは、画面の左はしからはみ出さない
    g.fillStyle = 'rgba(28, 6, 21, 0.88)';
    g.beginPath();
    g.roundRect(lx - w / 2, ly - 9, w, 18, 9);
    g.fill();
    g.lineWidth = 1;
    g.strokeStyle = this.flash > 0 ? `rgba(255, 79, 163, ${0.5 + 0.5 * this.flash})` : 'rgba(255, 179, 217, 0.6)';
    g.stroke();
    g.fillStyle = '#fff0f7';
    g.fillText(label, lx, ly + 1);
    g.font = `bold 9px ${fontFamily}`;
    g.fillStyle = '#ff9fcf';
    if (side) g.fillText('EXP', lx, ly - 15);
    else if (!big) g.fillText('EXP', cx - w / 2 - 14, ly + 1);

    // 吸い出されていくハート
    if (this.particles.length) {
      g.save();
      const m = g.getTransform();
      for (const p of this.particles) {
        if (p.age < 0) continue;
        const k = p.age / p.life;
        g.globalAlpha = Math.max(0, 1 - k);
        drawShapeAt(g, m, p.shape, p.x, p.y, p.spin * p.age, p.size * (1 - 0.3 * k), p.color);
      }
      g.restore();
    }
    // -EXP の数字
    for (const t of this.texts) {
      const k = t.age / t.life;
      g.save();
      g.globalAlpha = Math.max(0, Math.min(1, (1 - k) / 0.4));
      g.font = `900 ${Math.round(t.size)}px ${fontFamily}`;
      g.textAlign = 'left';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(40, 0, 25, 0.95)';
      g.fillStyle = '#b77cff';   // 吸われた経験値は紫
      if (big) g.textAlign = 'center';
      const tx = big ? cx + t.dx * 0.4 : cx + r + 14 + t.dx;
      const ty = side ? cy - r * 0.6 - easeOut(k) * 12 : big ? cy + r + 40 + easeOut(k) * 16 : cy - 6 + easeOut(k) * 26;   // 横に置くとき：宝石の右上へ、ふわっと上がる
      g.strokeText(t.text, tx, ty);
      g.fillText(t.text, tx, ty);
      g.restore();
    }
    // LEVEL DOWN の刻印
    if (this.down) {
      const k = this.down.age / this.cfg.downSec;
      const stamp = this.down.age < 0.12 ? 1.8 - (this.down.age / 0.12) * 0.8 : 1;
      g.save();
      if (side) { g.translate(cx + r + 12, cy + 2); g.textAlign = 'left'; }   // 宝石の右に、左寄せで（宝石の数字・濃さの管に重ならないように）
      else if (big) g.translate(cx, cy - r - 30);   // 大きく置くとき：宝石の上（濃さの管の左）
      else g.translate(cx, cy + r + 44);
      g.scale(stamp, stamp);
      g.rotate(-0.08);
      g.globalAlpha = Math.max(0, Math.min(1, (1 - k) / 0.3));
      g.font = `900 20px ${fontFamily}`;
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(40, 0, 25, 0.95)';
      g.shadowColor = '#ff2d86';
      g.shadowBlur = 16;
      g.fillStyle = '#ff2d86';
      const text = this.down.levels > 1 ? `LEVEL DOWN ×${this.down.levels}` : 'LEVEL DOWN';
      g.strokeText(text, 0, 0);
      g.fillText(text, 0, 0);
      g.restore();
    }
    g.restore();
  }
}
