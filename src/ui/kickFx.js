// File: src/ui/kickFx.js
// 金的（2026-12-15。battle/combatKick.js）の見た目：濃さの管にぶら下がった、左下のレベルの宝石と勇者のウェブを、下から足で蹴り上げる。
//   ・構え（予告）：画面の下のふちから、女の子の脚のつま先がのぞいて、ゆっくり揺れている。管の上に「金的の構え」の札
//   ・蹴り上げ：脚が下から振り上がり、宝石とウェブのあいだ（ふたつの下）を甲で蹴る。ふたつは上へ跳ね上がって、
//     枝管にぶら下がったまま、ぶらんぶらんと揺れる（ばね。だんだん収まる）。当たった瞬間、ふたつは上下につぶれる
//   ・宝石から、経験値の雫がぽろぽろこぼれ落ちる（ウェブのノードがこぼれる絵は、ui/heroWebHud.js の spill）
//   ・空振り：脚は途中まで上がって、引っこむ（「すかっ」）
//   画像（public/assets/fx/kick_leg.png：つま先を左上へ向けた脚。足の甲の上が、画像の上のふち）があれば、それで描く。無ければコードの脚
//   画面は揺らさない（揺れるのは、宝石とウェブだけ）。点滅はしない
//   2026-12-16：4 種類（battle/combatKick.js の type）。PLANS に、当たる時刻・強さ・言葉
//     up   蹴り上げ：下から甲で（いままで）
//     knee 膝ぐりぐり：下から膝が上がって押し当て、そのまま円を描いてぐりぐり。ふたつが小刻みに揺れて、雫がにじみ出る
//     toe  つま先ちょんちょん：つま先が 3 回、軽くつつく（ちょん・ちょんっ・ちょこんっ）。つつくたびに、少しずつこぼれる
//     heel かかとでぎゅむっ：右上から脚が下りてきて、かかとでふたつを上から押しつぶす（しばらく押さえて、離すと弾む）
//   言葉は桃色のオノマトペ（ui/onoma.js）
import { fxImg, drawFxBox } from './fxImages.js';
import { drawOnoma, onomaPose } from './onoma.js';
import { KICK_TYPES } from '../data/kickLines.js';

const PLANS = {
  up: { end: 0.95, hits: [{ at: 0.13, power: 1, words: ['ドスッ♡'] }] },
  knee: { end: 1.3, hits: [{ at: 0.2, power: 0.85, words: ['ゴリッ♡'] }], grind: [0.3, 1.0] },
  toe: { end: 1.15, hits: [{ at: 0.12, power: 0.35, words: ['ちょん♡'] }, { at: 0.44, power: 0.4, words: ['ちょんっ♡'] }, { at: 0.76, power: 0.6, words: ['ちょこんっ♡'] }] },
  heel: { end: 1.2, hits: [{ at: 0.22, power: 0.9, words: ['ぎゅむっ♡'], down: true }], hold: [0.22, 0.75] }
};

const LIFT = 0.13;      // 振り上げにかかる秒（ここで当たる）
const HOLD = 0.3;       // 蹴り上げたまま
const BACK = 0.78;      // 引っこめ終わる
const END = 0.95;
const SPRING = 150;     // ぶら下がったものを戻す強さ
const DAMP = 4.6;       // 揺れの収まり
const easeIn = (u) => u * u * u;
const easeOut = (u) => 1 - (1 - u) * (1 - u);

fxImg('kick_leg');   // 先に読みこむ

export class KickFx {
  /** @param {{ font?: string }} o */
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.color = '#ff6fb5';
    this.ready = 0;        // 構えの出ぐあい 0〜1
    this.readyOn = false;
    this.t = 0;
    this.kickT = null;     // 蹴り上げの経過（null：蹴っていない）
    this.whiffT = null;    // 空振りの経過
    this.hit = false;      // この蹴りで、もう当たった
    this.springs = { level: spring(), web: spring() };
    this.drops = [];       // こぼれ落ちる経験値の雫 { x, y, vx, vy, t, life, s, pink }
    this.rings = [];       // 当たった所の輪 { x, y, t }
    this.sparks = [];      // 当たった所のハート・星 { x, y, vx, vy, t, life, s, heart }
    this.pops = [];        // 「ドスッ♡」{ x, y, t, text, size }
    this.geo = null;
  }

  /** 構えた（次の番に蹴る） */
  windup(color = null, type = 'up') {
    if (color) this.color = color;
    this.type = PLANS[type] ? type : 'up';
    this.readyOn = true;
  }

  /** 構えをやめた */
  cancel() {
    this.readyOn = false;
  }

  /** 蹴り上げる */
  kick(color = null, type = null) {
    if (color) this.color = color;
    if (type && PLANS[type]) this.type = type;
    this.type ??= 'up';
    this.readyOn = false;
    this.ready = Math.max(this.ready, 0.4);
    this.kickT = 0;
    this.whiffT = null;
    this.hit = false;
    this.hitN = 0;
    this.grindNext = 0;
  }

  /** 歩いてこすれた：2 つの玉が寄ってぶつかり、はね返る（おたま肥大。ui/otamaFx.js） */
  nudge(power = 1) {
    if (!this.springs) return;
    this.springs.level.vx += 46 * power;
    this.springs.level.vy -= 10 * power;
    this.springs.web.vx -= 46 * power;
    this.springs.web.vy -= 10 * power;
    this.springs.level.imp = Math.max(this.springs.level.imp, 0.35 * power);
    this.springs.web.imp = Math.max(this.springs.web.imp, 0.35 * power);
  }

  /** 空振り */
  whiff(type = null) {
    if (type && PLANS[type]) this.type = type;
    this.readyOn = false;
    this.whiffT = 0;
  }

  clear() {
    this.readyOn = false;
    this.ready = 0;
    this.kickT = null;
    this.whiffT = null;
    this.springs = { level: spring(), web: spring() };
    this.drops = [];
    this.rings = [];
    this.sparks = [];
    this.pops = [];
  }

  /** 描くものがある（構え・蹴り・揺れ・雫） */
  active() {
    const sw = Object.values(this.springs).some((s) => Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.vx) + Math.abs(s.vy) > 0.3 || s.imp > 0.01);
    return this.ready > 0.01 || this.kickT != null || this.whiffT != null || sw || this.drops.length > 0 || this.pops.length > 0 || this.sparks.length > 0;
  }

  /** ぶら下がったものの、ずれとつぶれ（which：level / web） */
  offset(which) {
    const s = this.springs[which];
    if (!s) return { dx: 0, dy: 0, sx: 1, sy: 1 };
    return { dx: s.x, dy: s.y, sx: 1 + 0.12 * s.imp, sy: 1 - 0.2 * s.imp };
  }

  /**
   * @param {number} dt
   * @param {{ lx: number, wx: number, y: number, r: number, wr: number, tx: number, oy: number }} geo  宝石・ウェブ・管の位置（揺れる前）
   */
  update(dt, geo) {
    this.geo = geo;
    this.t += dt;
    this.ready = Math.max(0, Math.min(1, this.ready + (this.readyOn || this.kickT != null || this.whiffT != null ? 3 : -2.2) * dt));
    if (this.kickT != null) {
      this.kickT += dt;
      const P = PLANS[this.type] ?? PLANS.up;
      while (this.hitN < P.hits.length && this.kickT >= P.hits[this.hitN].at) { this.impact(P.hits[this.hitN], this.hitN === P.hits.length - 1); this.hitN += 1; }
      this.hit = this.hitN > 0;
      // 膝ぐりぐり：押し当てたまま、小刻みに揺らして、雫をにじませる
      if (P.grind && this.kickT >= P.grind[0] && this.kickT < P.grind[1] && this.kickT >= this.grindNext) {
        this.grindNext = this.kickT + 0.11;
        const ph = this.kickT * 18;
        for (const [k, sg] of [['level', -1], ['web', 1]]) { const sp = this.springs[k]; sp.vx += Math.cos(ph) * 40 * sg; sp.vy += Math.sin(ph) * 30 - 18; sp.imp = Math.max(sp.imp, 0.45); }
        if (this.geo) { const c = this.contact(); for (let i = 0; i < 2; i++) this.drops.push({ x: c.x + (Math.random() - 0.5) * 30, y: c.y - 6, vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 80, t: 0, life: 0.8 + Math.random() * 0.3, s: 2.5 + Math.random() * 2.5, pink: true }); }
        if (this.kickT - P.grind[0] < 0.12 && this.geo) this.pops.push({ x: this.geo.tx + 46, y: this.geo.y + this.geo.r * 0.2, t: 0, text: 'ぐりぐり♡', size: 17 });
      }
      // かかと：上から押さえたまま（ふたつは下へ沈んで、つぶれる）
      if (P.hold && this.kickT >= P.hold[0] && this.kickT < P.hold[1]) {
        for (const sp of Object.values(this.springs)) { sp.y += (14 - sp.y) * Math.min(1, dt * 18); sp.vy = 0; sp.imp = Math.max(sp.imp, 0.85); }
        if (!this.holdSaid && this.kickT > (P.hold[0] + P.hold[1]) / 2 && this.geo) { this.holdSaid = true; this.pops.push({ x: this.geo.tx + 74, y: this.geo.y - this.geo.r - 64, t: 0, text: 'ぎゅむううっ♡', size: 18 }); }
      }
      if (this.kickT >= P.end) { this.kickT = null; this.holdSaid = false; }
    }
    if (this.whiffT != null) {
      this.whiffT += dt;
      if (this.whiffT >= 0.7) this.whiffT = null;
    }
    // ばね：枝管にぶら下がったまま、揺れて戻る
    for (const s of Object.values(this.springs)) {
      let left = Math.min(dt, 0.5);   // 重いコマでも、経過した時間ぶん（細かく刻んで）進める
      while (left > 1e-6) {
        const h = Math.min(left, 1 / 120);
        s.vx += (-SPRING * s.x - DAMP * s.vx) * h;
        s.vy += (-SPRING * s.y - DAMP * s.vy) * h;
        s.x += s.vx * h;
        s.y += s.vy * h;
        left -= h;
      }
      s.imp = Math.max(0, s.imp - dt * 5);
    }
    for (const d of this.drops) { d.t += dt; d.vy += 520 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    this.drops = this.drops.filter((d) => d.t < d.life);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 0.5);
    for (const p of this.sparks) { p.t += dt; p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.sparks = this.sparks.filter((p) => p.t < p.life);
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 1.1);
  }

  /** 当たった：ふたつが跳ね上がって、宝石から雫がこぼれる */
  impact(hit = { power: 1, words: ['ドスッ♡'] }, last = true) {
    const G = this.geo;
    const pw = hit.power ?? 1;
    const dn = hit.down ? -1 : 1;   // かかと：上から押しつぶす（下へ）
    this.springs.level.vx += -95 * pw;
    this.springs.level.vy += -560 * pw * dn * (hit.down ? 0.55 : 1);
    this.springs.level.imp = Math.max(this.springs.level.imp, Math.min(1, 0.4 + pw));
    this.springs.web.vx += 95 * pw;
    this.springs.web.vy += -540 * pw * dn * (hit.down ? 0.55 : 1);
    this.springs.web.imp = Math.max(this.springs.web.imp, Math.min(1, 0.4 + pw));
    if (!G) return;
    const c = this.contact();
    this.rings.push({ x: c.x, y: c.y, t: 0 });
    for (let i = 0; i < Math.round(14 * pw); i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = 90 + Math.random() * 150;
      this.sparks.push({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.5 + Math.random() * 0.4, s: 3 + Math.random() * 4, heart: Math.random() < 0.55 });
    }
    // 宝石から、経験値の雫が、ぽろぽろ（揺れに合わせて、少しずつ遅れて）
    for (let i = 0; i < Math.round(12 * pw); i++) {
      const a = Math.PI * (0.15 + 0.7 * Math.random());   // 下向き
      this.drops.push({
        x: G.lx + Math.cos(a) * G.r * 0.7, y: G.y + Math.sin(a) * G.r * 0.7,
        vx: (Math.random() - 0.5) * 120, vy: -120 - Math.random() * 160, t: -0.05 - i * 0.04, life: 1.1 + Math.random() * 0.4,
        s: 3 + Math.random() * 3.5, pink: Math.random() < 0.7
      });
    }
    const w = hit.words?.[0] ?? 'ドスッ♡';
    this.pops.push({ x: c.x + (this.hitN % 2 ? 46 : -24), y: c.y + 20 - this.hitN * 24, t: 0, text: w, size: 16 + 8 * pw });
    if (last) {
      this.pops.push({ x: G.wx + G.wr * 0.6, y: G.y - G.wr - 20, t: -0.3, text: hit.down ? 'むぎゅっ♡' : 'ぶるんっ♡', size: 16 });
      this.pops.push({ x: G.lx - G.r * 0.3, y: G.y - G.r - 20, t: -0.55, text: 'ぽろっ……♡', size: 15 });
    }
  }

  /** 足の甲が当たる所：宝石とウェブのあいだ、ふたつの中心より少し下 */
  contact() {
    const G = this.geo;
    if (this.type === 'heel') return { x: G.tx + 4, y: G.y - G.r * 0.55 };   // 上から、ふたつのあいだの上
    return { x: G.tx, y: G.y + G.r * 0.42 };
  }

  /** 脚の上がりぐあい 0〜1（1：当たった所）と、傾き */
  lift() {
    if (this.kickT != null && this.type && this.type !== 'up') return this.liftType(this.kickT);
    if (this.kickT != null) {
      const t = this.kickT;
      if (t < LIFT) return easeIn(t / LIFT);
      if (t < HOLD) return 1 + 0.04 * Math.sin(((t - LIFT) / (HOLD - LIFT)) * Math.PI);
      if (t < BACK) return 1 - easeOut((t - HOLD) / (BACK - HOLD));
      return 0;
    }
    if (this.whiffT != null) {
      const t = this.whiffT;
      return t < 0.12 ? 0.55 * easeIn(t / 0.12) : Math.max(0, 0.55 * (1 - easeOut((t - 0.12) / 0.45)));
    }
    return 0;
  }

  /** 種類ごとの脚の出ぐあい（2026-12-16） */
  liftType(t) {
    const P = PLANS[this.type];
    if (this.type === 'toe') {
      // つつく：ちょん、ちょん、ちょこんっ（あいだは、少し引いて狙う）
      let u = 0.55;
      for (const h of P.hits) {
        if (t >= h.at - 0.1 && t < h.at) u = Math.max(u, 0.55 + 0.45 * easeIn((t - (h.at - 0.1)) / 0.1));
        else if (t >= h.at && t < h.at + 0.2) u = Math.max(u, 1 - 0.45 * easeOut((t - h.at) / 0.2));
      }
      const back = P.end - 0.25;
      return t > back ? u * (1 - easeOut(Math.min(1, (t - back) / 0.25))) : t < 0.02 ? 0.55 * (t / 0.02) : u;
    }
    const at = P.hits[0].at;
    const holdEnd = (P.grind ?? P.hold ?? [at, at + 0.15])[1];
    if (t < at) return easeIn(t / at);
    if (t < holdEnd) return 1;
    return Math.max(0, 1 - easeOut((t - holdEnd) / Math.max(0.05, P.end - holdEnd)));
  }

  /** @param {CanvasRenderingContext2D} g */
  draw(g) {
    const G = this.geo;
    if (!G || !this.active()) return;
    // 脚（構えのあいだは、下のふちから、つま先だけがのぞく）
    if (this.ready > 0.01) {
      const c = this.contact();
      const type = this.type ?? 'up';
      const heel = type === 'heel';
      const low = heel ? { x: G.tx + 150, y: G.y - 230 } : type === 'knee' ? { x: G.tx + 50, y: G.oy + 70 } : { x: G.tx + 30, y: G.oy + 26 };   // 構え：画面の下（かかとは右上）に沈めて、先だけ
      const peek = this.kickT == null && this.whiffT == null ? 0.4 + 0.05 * Math.sin(this.t * 2.6) : 0;   // ゆっくり揺れて、狙っている
      const u = Math.max(peek, this.lift());
      let x = low.x + (c.x - low.x) * u;
      let y = low.y + (c.y - low.y) * u;
      const P = PLANS[type];
      if (P?.grind && this.kickT != null && this.kickT >= P.grind[0] && this.kickT < P.grind[1]) { x += Math.cos(this.kickT * 18) * 5; y += Math.sin(this.kickT * 18) * 3.5; }   // ぐりぐり（小さく円を描く）
      const ang = heel ? Math.PI - 0.55 + 0.25 * (1 - u) : type === 'knee' ? 0.2 * (1 - u) : 0.38 * (1 - u) + (this.kickT != null && this.kickT < LIFT ? -0.12 : 0);   // 構えは右へ傾けて引く。振り上げで、まっすぐ
      g.save();
      g.globalAlpha *= this.ready;
      g.translate(x, y);
      g.rotate(ang);
      if (type === 'knee') this.drawKnee(g); else this.drawLeg(g);
      g.restore();
    }
    // 当たった所の輪
    for (const r of this.rings) {
      const u = r.t / 0.5;
      g.save();
      g.globalAlpha *= 0.9 * (1 - u);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 3 * (1 - u) + 1;
      g.beginPath();
      g.ellipse(r.x, r.y, 14 + 40 * u, 6 + 16 * u, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = this.color;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(r.x, r.y, 8 + 26 * u, 4 + 10 * u, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    for (const p of this.sparks) {
      g.save();
      g.globalAlpha *= Math.max(0, 1 - p.t / p.life);
      g.fillStyle = p.heart ? this.color : '#fff4fa';
      if (p.heart) heart(g, p.x, p.y, p.s);
      else star(g, p.x, p.y, p.s);
      g.restore();
    }
    // こぼれ落ちる経験値の雫
    for (const d of this.drops) {
      if (d.t < 0) continue;
      g.save();
      g.globalAlpha *= Math.max(0, Math.min(1, (d.life - d.t) / 0.35));
      g.translate(d.x, d.y);
      g.rotate(Math.atan2(d.vy, d.vx) - Math.PI / 2);
      g.fillStyle = d.pink ? '#ff8fc8' : '#fff4fa';
      g.beginPath();
      g.moveTo(0, -d.s * 1.6);
      g.quadraticCurveTo(d.s, -d.s * 0.2, d.s * 0.9, d.s * 0.35);
      g.arc(0, d.s * 0.35, d.s * 0.9, 0, Math.PI);
      g.quadraticCurveTo(-d.s, -d.s * 0.2, 0, -d.s * 1.6);
      g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.75)';
      g.beginPath();
      g.arc(-d.s * 0.3, d.s * 0.1, d.s * 0.25, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // 「ドスッ♡」
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const p of this.pops) {
      if (p.t < 0) continue;
      const q = onomaPose(p.t, 1.1, 12);   // 桃色のオノマトペ（2026-12-16）
      drawOnoma(g, p.text, p.x, p.y + q.dy, { size: p.size, alpha: q.alpha, scale: q.scale, rot: p.rot ?? (p.rot = (Math.random() - 0.5) * 0.3) });
    }
    // 札：金的の構え（構えているあいだだけ）
    if (this.readyOn) {
      const text = `${KICK_TYPES[this.type ?? 'up']?.name ?? '金的'}の構え……（次の番）`;
      g.save();
      g.font = `bold 11px ${this.font}`;
      const w = g.measureText(text).width + 16;
      const lx = G.labelLeft != null ? G.labelLeft + w / 2 : G.tx;   // 管の右に、左のふちで合わせる
      const ly = G.labelY;
      g.fillStyle = 'rgba(40, 8, 30, 0.9)';
      g.beginPath();
      g.roundRect(lx - w / 2, ly - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = this.color;
      g.lineWidth = 1.4;
      g.stroke();
      g.fillStyle = '#ffe4f2';
      g.fillText(text, lx, ly + 1);
      g.restore();
    }
  }

  /** 膝（2026-12-16）：原点がひざ頭（当たる所）。太ももは右下へのびる。黒いストッキングの透けと、ひざ頭のつや */
  drawKnee(g) {
    const col = this.color;
    const leg = g.createLinearGradient(-20, 0, 40, 0);
    leg.addColorStop(0, '#4a2040');
    leg.addColorStop(0.35, '#a86a84');
    leg.addColorStop(0.55, '#ecbcc8');
    leg.addColorStop(0.85, '#8a4a68');
    leg.addColorStop(1, '#3e1a36');
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 10;
    g.fillStyle = leg;
    g.beginPath();
    g.moveTo(-20, 4);
    g.bezierCurveTo(-22, -16, 18, -24, 24, -2);
    g.bezierCurveTo(34, 50, 50, 130, 66, 240);
    g.lineTo(-8, 250);
    g.bezierCurveTo(-14, 160, -24, 70, -20, 4);
    g.closePath();
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255, 214, 236, 0.85)';
    g.lineWidth = 1.4;
    g.stroke();
    // ひざ頭のつや
    const hi = g.createRadialGradient(0, -6, 1, 0, -6, 16);
    hi.addColorStop(0, 'rgba(255, 236, 244, 0.85)');
    hi.addColorStop(1, 'rgba(255, 236, 244, 0)');
    g.fillStyle = hi;
    g.beginPath();
    g.ellipse(0, -6, 16, 11, -0.2, 0, Math.PI * 2);
    g.fill();
    // ストッキングのふちのレース（太ももの上のほう）
    g.fillStyle = col;
    for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(-10 + i * 10.5, 168 + i * 1.6, 4.2, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = 'rgba(255, 240, 248, 0.55)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(10, 8);
    g.bezierCurveTo(20, 60, 30, 110, 40, 160);
    g.stroke();
  }

  /** 脚：原点が足の甲の上（当たる所）。つま先は左上、脚は下へのびる */
  drawLeg(g) {
    const im = fxImg('kick_leg');
    if (im) {
      drawFxBox(g, im, 0, 0, 230, 0.5, 0);
      return;
    }
    const col = this.color;
    // 脚（黒いストッキング。ふくらはぎのふくらみ、つやの線）
    const leg = g.createLinearGradient(-18, 0, 20, 0);
    leg.addColorStop(0, '#5a2a4a');
    leg.addColorStop(0.35, '#b07088');
    leg.addColorStop(0.55, '#e7b2bf');   // 透けた肌のつや
    leg.addColorStop(0.8, '#9a5a76');
    leg.addColorStop(1, '#4a2040');
    g.fillStyle = leg;
    g.save();
    g.shadowColor = col;
    g.shadowBlur = 10;
    g.beginPath();
    g.moveTo(-7, 10);
    g.bezierCurveTo(-11, 50, -17, 80, -15, 120);
    g.bezierCurveTo(-14, 160, -19, 200, -22, 240);
    g.lineTo(22, 240);
    g.bezierCurveTo(20, 200, 19, 150, 17, 110);
    g.bezierCurveTo(16, 70, 10, 40, 9, 10);
    g.closePath();
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255, 214, 236, 0.85)';   // 縁の光
    g.lineWidth = 1.4;
    g.stroke();
    g.strokeStyle = 'rgba(255, 240, 248, 0.6)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(4, 16);
    g.bezierCurveTo(7, 60, 10, 100, 9, 150);
    g.stroke();
    // 足首のリボン
    g.fillStyle = col;
    g.beginPath();
    g.roundRect(-9, 9, 19, 5, 2.5);
    g.fill();
    // 足（甲が上。つま先は左上へ、とがった靴）
    const shoe = g.createLinearGradient(-30, -14, 10, 10);
    shoe.addColorStop(0, '#ffffff');
    shoe.addColorStop(0.25, col);
    shoe.addColorStop(1, 'rgba(60, 10, 40, 1)');
    g.fillStyle = shoe;
    g.beginPath();
    g.moveTo(-34, -16);                 // つま先
    g.quadraticCurveTo(-20, -8, -4, -4);
    g.quadraticCurveTo(8, -2, 10, 8);   // かかと側
    g.lineTo(-6, 10);
    g.quadraticCurveTo(-22, 4, -34, -16);
    g.fill();
    g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-28, -12);
    g.quadraticCurveTo(-16, -6, -4, -3);
    g.stroke();
    // ヒール
    g.fillStyle = 'rgba(60, 10, 40, 1)';
    g.beginPath();
    g.moveTo(6, 7);
    g.lineTo(10, 7);
    g.lineTo(16, 26);
    g.lineTo(14, 27);
    g.closePath();
    g.fill();
  }
}

function spring() {
  return { x: 0, y: 0, vx: 0, vy: 0, imp: 0 };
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
