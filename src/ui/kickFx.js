// File: src/ui/kickFx.js
// 金的（2026-12-15。battle/combatKick.js）の見た目：濃さの管にぶら下がった、左下のレベルの宝石と勇者のウェブを、下から足で蹴り上げる。
//   ・構え（予告）：画面の下のふちから、女の子の脚のつま先がのぞいて、ゆっくり揺れている。管の上に「金的の構え」の札
//   ・蹴り上げ：脚が下から振り上がり、宝石とウェブのあいだ（ふたつの下）を甲で蹴る。ふたつは上へ跳ね上がって、
//     枝管にぶら下がったまま、ぶらんぶらんと揺れる（ばね。だんだん収まる）。当たった瞬間、ふたつは上下につぶれる
//   ・宝石から、経験値の雫がぽろぽろこぼれ落ちる（ウェブのノードがこぼれる絵は、ui/heroWebHud.js の spill）
//   ・空振り：脚は途中まで上がって、引っこむ（「すかっ」）
//   画像（public/assets/fx/kick_leg.png：つま先を左上へ向けた脚。足の甲の上が、画像の上のふち）があれば、それで描く。無ければコードの脚
//   2026-12-18：コードの脚を描き直し（細い足首・ふくらはぎのまるみ・透ける黒のストッキングと後ろの縫い目・つやのあるローズピンクのパンプスと細いヒール・
//     足首のストラップのハート・太もものレース）。膝も、画像（kick_knee.png）があれば、それで描く。依頼文は docs/fx/knead-and-extra-prompts.md の 3
//   画面は揺らさない（揺れるのは、宝石とウェブだけ）。点滅はしない
//   2026-12-16：4 種類（battle/combatKick.js の type）。PLANS に、当たる時刻・強さ・言葉
//     up   蹴り上げ：下から甲で（いままで）
//     knee 膝ぐりぐり：下から膝が上がって押し当て、そのまま円を描いてぐりぐり。ふたつが小刻みに揺れて、雫がにじみ出る
//     toe  つま先ちょんちょん：つま先が 3 回、軽くつつく（ちょん・ちょんっ・ちょこんっ）。つつくたびに、少しずつこぼれる
//     heel かかとでぎゅむっ：右上から脚が下りてきて、かかとでふたつを上から押しつぶす（しばらく押さえて、離すと弾む）
//   言葉は桃色のオノマトペ（ui/onoma.js）
//   2026-12-18（2）：下から出すのをやめた。蹴り上げ・つま先は、右から振り子のように振りこむ（腰は右上。足の甲／つま先が、ふたつのあいだへ）。
//     膝も右から。かかとは上から（いままでどおり）。脚は大きく（LEG_H）、ふくらはぎから先は薄く消える（fadedImg。画面のまん中で絵が切れない）。
//     当たりは強く：大きな輪・ハートの衝撃の輪・集中線・桃色の光・雫とハートを多めに。当たったあとは、ふたつがじんじん うずく（ache。combatKick.kickAcheStep）
import { fxImg, drawFxBox } from './fxImages.js';
import { drawOnoma, onomaPose } from './onoma.js';
import { KICK_TYPES } from '../data/kickLines.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる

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
fxImg('kick_knee');
// 脚の画像（kick_leg.png・384×1024）の、当たる所の画素（2026-12-18）。靴は足の裏を上にして、つま先は左上・ヒールの先は右上
//   2026-12-18（2）：蹴り上げは、足の甲（つま先から足首へのびる、左のふち）。（3）描き直した絵で測りなおし
const LEG_HIT = { point: [148, 110], toe: [20, 35], heel: [320, 6] };
const LEG_H = 420;      // 脚の絵の高さ（px。2026-12-18（2）：230 → 大きく。ふくらはぎから先は消える）
const KNEE_H = 330;     // 膝の絵の高さ
const LEG_FADE = [0.4, 0.66];   // 脚の絵を、上から何割から何割で消すか（足首・ふくらはぎ）
const KNEE_FADE = [0.5, 0.92];
// 右からの振り子（蹴り上げ・つま先）：腰（支点）は当たる所から右上（SWING.px, SWING.py）。a は真下から測った脚の角度（負：足が腰より左）
const SWING = { px: 120, py: -290, aHit: -0.39, aBack: 1.13 };

/** 絵の下のほうを、だんだん透明に（画面のまん中で、脚の絵が切れないように）。ブラウザでだけ作る */
const faded = gpuCache(new Map());
function fadedImg(name, img, [f0, f1]) {
  const key = `${name}:${f0}:${f1}`;
  if (faded.has(key)) return faded.get(key);
  let out = img.im;
  try {
    if (typeof document !== 'undefined') {
      const cv = document.createElement('canvas');
      cv.width = img.w;
      cv.height = img.h;
      const c = cv.getContext('2d');
      c.drawImage(img.im, 0, 0);
      c.globalCompositeOperation = 'destination-out';
      const y0 = img.box.y0 + (img.box.y1 - img.box.y0) * f0;
      const y1 = img.box.y0 + (img.box.y1 - img.box.y0) * f1;
      const gr = c.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, 'rgba(0, 0, 0, 0)');
      gr.addColorStop(1, 'rgba(0, 0, 0, 1)');
      c.fillStyle = gr;
      c.fillRect(0, y0, img.w, img.h - y0);
      out = cv;
    }
  } catch { out = img.im; }
  faded.set(key, out);
  return out;
}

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
    this.lines = [];       // 集中線 { x, y, t, a: [角度…] }
    this.glows = [];       // 当たった所の桃色の光 { x, y, t, p }
    this.ache = null;      // じんじん（2026-12-18）：{ steps, color, t }
    this.geo = null;
  }

  /** combat の 'kickAche'：{ start, steps, color } ／ { end } */
  acheEvent(ev = {}) {
    if (ev.end) { if (this.ache) this.ache.out = true; return; }
    if (ev.color) this.color = ev.color;
    this.ache = { steps: ev.steps ?? 0, t: this.ache?.t ?? 0, out: false, k: this.ache?.k ?? 0 };
    if (!ev.start && this.geo) {
      // 1 歩ぶん：ふたつが、ずきん、とうずいて、少し震える
      this.nudge(0.22);
      const G = this.geo;
      this.pops.push({ x: G.tx + 6, y: G.y + G.r + 4, t: 0, text: Math.random() < 0.5 ? 'じんじん♡' : 'ずきん……♡', size: 17 });
      this.glows.push({ x: G.lx, y: G.y, t: 0, p: 0.5, r: G.r });
      this.glows.push({ x: G.wx, y: G.y, t: 0, p: 0.5, r: G.wr });
    }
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
    this.lines = [];
    this.glows = [];
    this.ache = null;
  }

  /** 描くものがある（構え・蹴り・揺れ・雫） */
  active() {
    const sw = Object.values(this.springs).some((s) => Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.vx) + Math.abs(s.vy) > 0.3 || s.imp > 0.01);
    return this.ready > 0.01 || this.kickT != null || this.whiffT != null || sw || this.drops.length > 0 || this.pops.length > 0 || this.sparks.length > 0 || this.glows.length > 0 || Boolean(this.ache);
  }

  /** ぶら下がったものの、ずれとつぶれ（which：level / web） */
  offset(which) {
    const s = this.springs[which];
    if (!s) return { dx: 0, dy: 0, sx: 1, sy: 1 };
    return { dx: s.x, dy: s.y, sx: 1 + 0.16 * s.imp, sy: 1 - 0.27 * s.imp };   // 2026-12-18（2）：つぶれを強く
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
    for (const l of this.lines) l.t += dt;
    this.lines = this.lines.filter((l) => l.t < 0.32);
    for (const w of this.glows) w.t += dt;
    this.glows = this.glows.filter((w) => w.t < 0.6);
    if (this.ache) {
      this.ache.t += dt;
      this.ache.k = Math.max(0, Math.min(1, this.ache.k + (this.ache.out ? -2 : 2) * dt));
      if (this.ache.out && this.ache.k <= 0) this.ache = null;
    }
  }

  /** 当たった：ふたつが跳ね上がって、宝石から雫がこぼれる */
  impact(hit = { power: 1, words: ['ドスッ♡'] }, last = true) {
    const G = this.geo;
    const pw = hit.power ?? 1;
    const dn = hit.down ? -1 : 1;   // かかと：上から押しつぶす（下へ）
    const side = hit.down ? 1 : 1.15;   // 2026-12-18（2）：強く。右から振りこむので、少し左へも
    this.springs.level.vx += -120 * pw * side;
    this.springs.level.vy += -640 * pw * dn * (hit.down ? 0.55 : 1);
    this.springs.level.imp = Math.max(this.springs.level.imp, Math.min(1, 0.5 + pw));
    this.springs.web.vx += 80 * pw;
    this.springs.web.vy += -620 * pw * dn * (hit.down ? 0.55 : 1);
    this.springs.web.imp = Math.max(this.springs.web.imp, Math.min(1, 0.5 + pw));
    if (!G) return;
    const c = this.contact();
    this.rings.push({ x: c.x, y: c.y, t: 0, p: pw });
    this.glows.push({ x: c.x, y: c.y, t: 0, p: pw, r: G.r * 1.3 });
    // 集中線（当たった所から、外へ。0.3 秒）
    const nl = Math.round(8 + 6 * pw);
    this.lines.push({ x: c.x, y: c.y, t: 0, p: pw, a: Array.from({ length: nl }, (_, i) => (i / nl) * Math.PI * 2 + Math.random() * 0.2) });
    // ウェブからも、白い雫（ノードのかけら）が散る
    for (let i = 0; i < Math.round(7 * pw); i++) {
      const a = Math.PI * (0.1 + 0.8 * Math.random());
      this.drops.push({ x: G.wx + Math.cos(a) * G.wr * 0.7, y: G.y + Math.sin(a) * G.wr * 0.7, vx: (Math.random() - 0.3) * 140, vy: -140 - Math.random() * 150, t: -0.08 - i * 0.04, life: 1.1 + Math.random() * 0.4, s: 2.6 + Math.random() * 3, pink: false });
    }
    for (let i = 0; i < Math.round(24 * pw); i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = 90 + Math.random() * 150;
      this.sparks.push({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.5 + Math.random() * 0.4, s: 3 + Math.random() * 4, heart: Math.random() < 0.55 });
    }
    // 宝石から、経験値の雫が、ぽろぽろ（揺れに合わせて、少しずつ遅れて）
    for (let i = 0; i < Math.round(18 * pw); i++) {
      const a = Math.PI * (0.15 + 0.7 * Math.random());   // 下向き
      this.drops.push({
        x: G.lx + Math.cos(a) * G.r * 0.7, y: G.y + Math.sin(a) * G.r * 0.7,
        vx: (Math.random() - 0.5) * 120, vy: -120 - Math.random() * 160, t: -0.05 - i * 0.04, life: 1.1 + Math.random() * 0.4,
        s: 3 + Math.random() * 3.5, pink: Math.random() < 0.7
      });
    }
    const w = hit.words?.[0] ?? 'ドスッ♡';
    this.pops.push({ x: c.x + (this.hitN % 2 ? 50 : -30), y: c.y + 14 - this.hitN * 26, t: 0, text: w, size: 22 + 12 * pw });
    if (last) {
      this.pops.push({ x: G.wx + G.wr * 0.6, y: G.y - G.wr - 20, t: -0.25, text: hit.down ? 'むぎゅっ♡' : 'ぶるるんっ♡', size: 20 });
      this.pops.push({ x: G.lx - G.r * 0.3, y: G.y - G.r - 20, t: -0.5, text: 'ぽろぽろっ……♡', size: 18 });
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
      return t > back ? u * (1 - easeOut(Math.min(1, (t - back) / 0.25))) : t < 0.07 ? 0.55 * easeOut(t / 0.07) : u;   // 右から寄ってくる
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
    // じんじん：ふたつが、桃色に うずく（ゆっくり脈打つ。点滅はしない）
    if (this.ache) this.drawAche(g, G);
    // 当たった所の、桃色の光（ふたつの奥から）
    for (const w of this.glows) {
      const u = w.t / 0.6;
      g.save();
      g.globalAlpha *= (1 - u) * (1 - u) * Math.min(1, 0.5 + w.p * 0.6);
      const gl = g.createRadialGradient(w.x, w.y, 2, w.x, w.y, w.r * (1 + 0.5 * u));
      gl.addColorStop(0, 'rgba(255, 240, 250, 0.9)');
      gl.addColorStop(0.35, 'rgba(255, 120, 190, 0.55)');
      gl.addColorStop(1, 'rgba(255, 90, 170, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(w.x, w.y, w.r * (1 + 0.5 * u), 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // 脚（2026-12-18（2）：下からは出さない。蹴り上げ・つま先は右から振りこむ・膝も右から・かかとは上から）
    if (this.ready > 0.01) {
      const type = this.type ?? 'up';
      const swinging = this.kickT != null || this.whiffT != null;
      const peek = swinging ? 0 : ({ heel: 0.4, knee: 0.22 }[type] ?? 0.1) + 0.04 * Math.sin(this.t * 2.6);   // 構え：ゆっくり揺れて、狙っている
      const u = Math.max(peek, this.lift());
      const p = this.pose(type, u);
      const P = PLANS[type];
      if (P?.grind && this.kickT != null && this.kickT >= P.grind[0] && this.kickT < P.grind[1]) { p.x += Math.cos(this.kickT * 18) * 6; p.y += Math.sin(this.kickT * 18) * 4.5; }   // ぐりぐり（小さく円を描く）
      g.save();
      g.globalAlpha *= this.ready;
      g.translate(p.x, p.y);
      g.rotate(p.ang);
      if (p.mirror) g.scale(-1, 1);
      if (type === 'knee') this.drawKnee(g); else this.drawLeg(g, type === 'heel' ? 'heel' : type === 'toe' ? 'toe' : 'point');
      g.restore();
    }
    // 集中線（当たった瞬間だけ。外から内へ、細く）
    for (const l of this.lines) {
      const u = l.t / 0.32;
      g.save();
      g.globalAlpha *= (1 - u) * 0.6;
      for (let i = 0; i < l.a.length; i++) {
        const a = l.a[i];
        const r0 = 40 + 30 * u + (i % 3) * 6;
        const r1 = r0 + 30 + 24 * l.p + (i % 2) * 12;
        const w = (i % 2 ? 1.4 : 2.4) * (1 - u * 0.5);
        g.fillStyle = i % 3 ? '#ffffff' : this.color;
        g.beginPath();
        g.moveTo(l.x + Math.cos(a) * r0, l.y + Math.sin(a) * r0);
        g.lineTo(l.x + Math.cos(a + 0.05) * r1 + Math.cos(a + Math.PI / 2) * w, l.y + Math.sin(a + 0.05) * r1 + Math.sin(a + Math.PI / 2) * w);
        g.lineTo(l.x + Math.cos(a - 0.05) * r1 - Math.cos(a + Math.PI / 2) * w, l.y + Math.sin(a - 0.05) * r1 - Math.sin(a + Math.PI / 2) * w);
        g.closePath();
        g.fill();
      }
      g.restore();
    }
    // 当たった所の輪
    for (const r of this.rings) {
      const u = r.t / 0.5;
      const e = 1 - (1 - u) * (1 - u);
      const k = 0.7 + 0.5 * (r.p ?? 1);
      g.save();
      g.globalAlpha *= 0.95 * (1 - u);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 4.5 * (1 - u) + 1;
      g.beginPath();
      g.ellipse(r.x, r.y, (18 + 78 * e) * k, (8 + 30 * e) * k, 0, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = this.color;
      g.lineWidth = 3;
      g.beginPath();
      g.ellipse(r.x, r.y, (10 + 46 * e) * k, (5 + 18 * e) * k, 0, 0, Math.PI * 2);
      g.stroke();
      // ハートの形の、衝撃の輪
      g.lineWidth = 2.4 * (1 - u) + 0.8;
      g.strokeStyle = '#ff9fd0';
      heartPath(g, r.x, r.y - 6, (12 + 60 * e) * k);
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
    // 札：金的の構え（構えているあいだだけ）・じんじん（あと N 歩）
    if (this.readyOn || (this.ache && !this.ache.out && G.labelY != null)) {
      const text = this.readyOn ? `${KICK_TYPES[this.type ?? 'up']?.name ?? '金的'}の構え……（次の番）` : `じんじん……（あと ${this.ache.steps} 歩）`;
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

  /**
   * 脚の置き場所と傾き（u：0 = 構え・1 = 当たった所）。2026-12-18（2）：下からは出さない
   *   蹴り上げ・つま先：右上の腰を支点に、振り子のように右から振りこむ（足の甲／つま先が、ふたつのあいだへ。絵は鏡写し）
   *   膝：右から、膝頭を押し当てる。かかと：右上から下ろす
   */
  pose(type, u) {
    const G = this.geo;
    const c = this.contact();
    if (type === 'heel') {
      const low = { x: G.tx + 190, y: G.y - 300 };
      return { x: low.x + (c.x - low.x) * u, y: low.y + (c.y - low.y) * u, ang: Math.PI - 0.55 + 0.25 * (1 - u), mirror: false };
    }
    if (type === 'knee') {
      const low = { x: c.x + 330, y: c.y - 150 };
      return { x: low.x + (c.x - low.x) * u, y: low.y + (c.y - low.y) * u, ang: -1.12 - 0.3 * (1 - u), mirror: false };
    }
    const L = Math.hypot(SWING.px, SWING.py);
    const aHit = Math.atan2(-SWING.px, -SWING.py);
    let a;
    if (type === 'toe') a = u <= 0.55 ? SWING.aBack + (aHit + 0.16 - SWING.aBack) * (u / 0.55) : aHit + 0.16 * ((1 - u) / 0.45);   // つつくあいだは、少しだけ引く
    else a = SWING.aBack + (aHit - SWING.aBack) * u;
    const x = c.x + SWING.px + Math.sin(a) * L;
    const y = c.y + SWING.py + Math.cos(a) * L;
    return { x, y, ang: Math.PI - a + (type === 'toe' ? 0.75 : 0), mirror: true };   // つま先は、つま先が先に来るように傾ける
  }

  /** じんじん：ふたつが、ずきん、ずきんと桃色にうずく（ゆっくり。点滅はしない） */
  drawAche(g, G) {
    const k = this.ache.k;
    if (k <= 0.01) return;
    const ph = (this.ache.t % 0.95) / 0.95;
    const beat = Math.exp(-ph * 4.5);
    for (const [sp, x0, r] of [[this.springs.level, G.lx, G.r], [this.springs.web, G.wx, G.wr]]) {
      const x = x0 + sp.x;
      const y = G.y + sp.y;
      g.save();
      g.globalAlpha *= k * (0.3 + 0.5 * beat);
      const gl = g.createRadialGradient(x, y + r * 0.3, r * 0.2, x, y + r * 0.15, r * (1.08 + 0.1 * beat));
      gl.addColorStop(0, 'rgba(255, 110, 180, 0)');
      gl.addColorStop(0.72, 'rgba(255, 110, 180, 0.32)');
      gl.addColorStop(1, 'rgba(255, 110, 180, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(x, y, r * (1.08 + 0.1 * beat), 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = Math.min(1, g.globalAlpha) * (1 - ph);
      g.strokeStyle = this.color;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, r * (1.02 + 0.22 * ph), Math.PI * 0.15, Math.PI * 0.85);   // 下がわ（蹴られた所）から
      g.stroke();
      g.restore();
    }
  }

  /** 膝（2026-12-16。2026-12-18 描き直し）：原点がひざ頭（当たる所）。曲げた脚の「へ」の字：太ももは右下へ、すねは左下へ（太ももの後ろ）。
   *   画像（public/assets/fx/kick_knee.png：ひざ頭が画像の上のふち、太ももは右下・すねは左下）があれば、それで描く */
  drawKnee(g) {
    const im = fxImg('kick_knee');
    if (im) {
      drawFxBox(g, { ...im, im: fadedImg('kick_knee', im, KNEE_FADE) }, 0, -4, KNEE_H, 0.5, 0);   // 太もも・すねの先は消える
      return;
    }
    // すね（奥。太ももの後ろから、左下へ）
    const shin = pathRec();
    shin.moveTo(-16, -4);
    shin.bezierCurveTo(-34, 50, -40, 90, -50, 140);   // ふくらはぎのまるみ
    shin.bezierCurveTo(-56, 180, -60, 210, -62, 240);
    shin.lineTo(-44, 244);
    shin.bezierCurveTo(-38, 180, -14, 90, 4, 14);
    shin.closePath();
    g.save();
    g.save();
    shin.on(g); g.clip();
    g.rotate(0.22);
    g.fillStyle = stockingGrad(g, -50, 8);
    g.fillRect(-120, -40, 200, 320);
    g.restore();
    g.fillStyle = 'rgba(20, 4, 16, 0.35)';   // 奥なので、少し暗く
    shin.on(g); g.fill();
    g.strokeStyle = 'rgba(255, 196, 228, 0.6)';
    g.lineWidth = 1.1;
    shin.on(g); g.stroke();
    g.restore();
    // 太もも（手前。右下へ、ふっくら）
    const thigh = pathRec();
    thigh.moveTo(-20, 2);
    thigh.bezierCurveTo(-24, -16, -6, -27, 8, -24);    // ひざ頭のまるみ
    thigh.bezierCurveTo(22, -21, 29, -8, 27, 6);
    thigh.bezierCurveTo(44, 60, 66, 140, 84, 262);     // 太ももの上がわ
    thigh.lineTo(-4, 270);
    thigh.bezierCurveTo(-6, 180, -20, 80, -20, 2);     // 太ももの下がわ
    thigh.closePath();
    g.save();
    g.shadowColor = this.color;
    g.shadowBlur = 12;
    g.fillStyle = '#1c0a1a';
    thigh.on(g); g.fill();
    g.restore();
    g.save();
    thigh.on(g); g.clip();
    g.save();
    g.rotate(-0.3);   // 太ももの向きに、透けのぐあいをそろえる
    g.fillStyle = stockingGrad(g, -24, 52);
    g.fillRect(-80, -40, 200, 340);
    g.restore();
    drawLaceTop(g, (y) => [-8 + (y - 180) * 0.02, 64 + (y - 180) * 0.15], 196, this.color);
    // ひざ頭の、張ったつや
    const hi = g.createRadialGradient(0, -10, 1, 0, -10, 18);
    hi.addColorStop(0, 'rgba(255, 238, 247, 0.95)');
    hi.addColorStop(0.45, 'rgba(255, 190, 220, 0.4)');
    hi.addColorStop(1, 'rgba(255, 190, 220, 0)');
    g.fillStyle = hi;
    g.beginPath();
    g.ellipse(0, -10, 19, 12, -0.3, 0, Math.PI * 2);
    g.fill();
    shine(g, [[12, 6], [22, 60], [34, 120], [46, 178]], 2.4, 0.6);
    g.restore();
    g.save();
    g.strokeStyle = 'rgba(255, 196, 228, 0.85)';
    g.lineWidth = 1.3;
    thigh.on(g); g.stroke();
    g.restore();
  }

  /**
   * 脚（2026-12-18 描き直し）：原点が当たる所。脚は下へのびる（ひざから下が、画面の下から）。
   *   mode：point（蹴り上げ）＝足の甲を上に、つま先を左へのばした足。当たるのは、甲
   *         toe（つま先ちょんちょん）＝同じ足で、当たるのは、とがったつま先
   *         heel（かかとでぎゅむっ）＝上から下ろす足。当たるのは、細いヒールの先
   *   すっと細い足首・ふくらはぎのまるみ・透ける黒のストッキング（後ろの縫い目・つやの筋）・つやのあるローズピンクのパンプス・
   *   足首のストラップに小さなハート・太もものレース。画像（public/assets/fx/kick_leg.png）があれば、それで描く
   */
  drawLeg(g, mode = 'point') {
    const im = fxImg('kick_leg');
    if (im) {
      // 当たる所（画像の画素。2026-12-18 届いた絵で測った）：蹴り上げは靴の上のふち（足の裏）・つま先はとがった先・かかとはヒールの先
      const [hx, hy] = LEG_HIT[mode] ?? LEG_HIT.point;
      const s = LEG_H / (im.box.y1 - im.box.y0);
      g.drawImage(fadedImg('kick_leg', im, LEG_FADE), -hx * s, -hy * s, im.w * s, im.h * s);   // ふくらはぎから先は消える
      return;
    }
    g.save();
    g.scale(LEG_H / 270, LEG_H / 270);   // コードの脚も大きく（2026-12-18（2））
    this.drawCodeLeg(g, mode);
    g.restore();
  }

  /** コードの脚（画像が無いとき） */
  drawCodeLeg(g, mode) {
    const heelMode = mode === 'heel';
    // 足の向き（足首 → つま先。脚の座標で）。heel は、kickFx.draw の傾き π−0.55 で、足の裏が真下を向く角度。
    // point・toe は、つま先を右へ（少し上へ）のばして描き、左右を裏返す（つま先が左・甲が上）
    const fA = heelMode ? -2.59 : -0.22;
    const toFoot = (x, y) => ({ x: Math.cos(fA) * x - Math.sin(fA) * y, y: Math.sin(fA) * x + Math.cos(fA) * y });
    const hit = heelMode ? toFoot(-8.5, 47) : mode === 'toe' ? toFoot(57, 3) : toFoot(24, -8);   // 当たる所（ヒールの先・つま先・甲）
    g.save();
    if (!heelMode) g.scale(-1, 1);
    g.translate(-hit.x, -hit.y);   // ここから、足首が原点
    // ---- 脚（足首から下へ）----
    const leg = pathRec();
    leg.moveTo(-7, -2);
    leg.bezierCurveTo(-8, 30, -10, 70, -10, 100);    // すね
    leg.bezierCurveTo(-11, 120, -11, 136, -12, 150); // ひざの表
    leg.bezierCurveTo(-14, 190, -20, 230, -24, 272); // 太もも
    leg.lineTo(40, 272);
    leg.bezierCurveTo(36, 226, 24, 186, 20, 154);    // ひざの裏
    leg.bezierCurveTo(17, 130, 25, 104, 24, 76);     // ふくらはぎのまるみ
    leg.bezierCurveTo(23, 46, 12, 26, 8, -2);        // アキレス腱
    leg.quadraticCurveTo(0, -10, -7, -2);            // 足首の上（足の下に隠れる）
    leg.closePath();
    g.save();
    g.shadowColor = this.color;
    g.shadowBlur = 12;
    g.fillStyle = '#1c0a1a';
    leg.on(g); g.fill();
    g.restore();
    g.save();
    leg.on(g); g.clip();
    g.fillStyle = stockingGrad(g, -14, 30);
    leg.on(g); g.fill();
    const cg = g.createRadialGradient(17, 76, 2, 17, 76, 24);   // ふくらはぎの、まるい照り
    cg.addColorStop(0, 'rgba(255, 200, 226, 0.4)');
    cg.addColorStop(1, 'rgba(255, 200, 226, 0)');
    g.fillStyle = cg;
    g.fillRect(-10, 40, 44, 80);
    g.strokeStyle = 'rgba(20, 4, 16, 0.75)';   // 後ろの縫い目
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(6, 8);
    g.bezierCurveTo(18, 60, 15, 130, 22, 272);
    g.stroke();
    shine(g, [[-3, 8], [-4, 50], [-5, 96], [-6, 140]], 2.4, 0.7);   // すねの、つやの筋
    drawLaceTop(g, (y) => [-18 + (y - 220) * -0.1, 34 + (y - 220) * 0.12], 222, this.color);
    g.restore();
    g.save();
    g.strokeStyle = 'rgba(255, 196, 228, 0.85)';   // 縁の光
    g.lineWidth = 1.3;
    leg.on(g); g.stroke();
    g.restore();

    // ---- 足（足の座標：つま先が +x、足の裏が +y）----
    g.save();
    g.rotate(fA);
    const foot = pathRec();
    foot.moveTo(-8, -7);
    foot.quadraticCurveTo(-14, 2, -10, 13);
    foot.quadraticCurveTo(10, 10, 34, 13);
    foot.quadraticCurveTo(50, 11, 57, 5);
    foot.quadraticCurveTo(48, -3, 34, -6);
    foot.quadraticCurveTo(18, -10, 3, -9);
    foot.closePath();
    g.fillStyle = stockingGrad(g, -12, 16, true, true);   // 甲の、上下の透け
    foot.on(g); g.fill();
    // 甲の、しなったつや
    shine(g, [[4, -8.5], [16, -9.2], [28, -6.5], [38, -4.5]], 2.2, 0.85);
    // パンプス
    const shoe = pathRec();
    shoe.moveTo(58, 5);                              // つま先
    shoe.quadraticCurveTo(50, -3, 38, -6);           // つま先の上
    shoe.quadraticCurveTo(33, 2, 24, 4);             // 履き口（甲は見せる）
    shoe.quadraticCurveTo(8, 6, -7, -2);             // 横の、低い縁
    shoe.quadraticCurveTo(-15, 2, -12, 12);          // かかとのまるみ
    shoe.quadraticCurveTo(-11, 16, -6, 16);
    shoe.quadraticCurveTo(14, 12, 34, 15);           // 底（土踏まず）
    shoe.quadraticCurveTo(51, 13, 58, 5);
    shoe.closePath();
    const sg = g.createLinearGradient(0, -8, 0, 16);
    sg.addColorStop(0, '#ffc6e0');
    sg.addColorStop(0.3, '#ff69ae');
    sg.addColorStop(0.75, '#d8287a');
    sg.addColorStop(1, '#7c0f45');
    g.save();
    g.shadowColor = 'rgba(255, 120, 190, 0.8)';
    g.shadowBlur = 8;
    g.fillStyle = sg;
    shoe.on(g); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255, 175, 212, 0.95)';   // ピンクの靴底
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-8, 15.6);
    g.quadraticCurveTo(14, 12.4, 34, 15.2);
    g.quadraticCurveTo(50, 13.4, 57, 6);
    g.stroke();
    g.save();   // エナメルのつや
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(53, 1.5);
    g.quadraticCurveTo(46, -3.2, 39, -4.2);
    g.stroke();
    g.lineWidth = 1.4;
    g.globalAlpha *= 0.65;
    g.beginPath();
    g.moveTo(-11, 4);
    g.quadraticCurveTo(-11.5, 9, -8, 12.5);
    g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(120, 10, 60, 0.9)';
    g.lineWidth = 1;
    shoe.on(g); g.stroke();
    // 細いヒール（足の裏の向きへ）
    const hg = g.createLinearGradient(-12, 0, -3, 0);
    hg.addColorStop(0, '#b01a62');
    hg.addColorStop(0.5, '#ffd8ea');
    hg.addColorStop(1, '#ff7fbd');
    g.fillStyle = hg;
    g.beginPath();
    g.moveTo(-12, 15);
    g.lineTo(-3.5, 15);
    g.quadraticCurveTo(-6, 30, -7.4, 46);
    g.lineTo(-9.6, 46);
    g.quadraticCurveTo(-10.5, 30, -12, 15);
    g.closePath();
    g.fill();
    g.fillStyle = '#5a0a32';
    g.fillRect(-10, 45.5, 3, 2.4);
    g.restore();
    // 足首のストラップと、小さなハートの飾り（脚の座標）
    g.strokeStyle = '#ff5fa8';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(-7.6, 4);
    g.quadraticCurveTo(0, 7.5, 8.6, 2.5);
    g.stroke();
    g.strokeStyle = 'rgba(255, 230, 242, 0.8)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(-7.4, 3.1);
    g.quadraticCurveTo(0, 6.6, 8.4, 1.6);
    g.stroke();
    g.fillStyle = '#ffd6ea';
    heart(g, -8.4, 9.5, 3.6);
    g.fillStyle = '#ff3d93';
    heart(g, -8.4, 9.2, 2.5);
    g.restore();
  }
}

/** 透ける黒のストッキング：ふちは濃く、まんなかは肌がうっすら透ける（x0〜x1 を横切る） */
function stockingGrad(g, x0, x1, light = false, vertical = false) {
  const gr = vertical ? g.createLinearGradient(0, x0, 0, x1) : g.createLinearGradient(x0, 0, x1, 0);
  gr.addColorStop(0, '#16070f');
  gr.addColorStop(0.18, '#3d1630');
  gr.addColorStop(0.38, light ? '#b8788f' : '#9c5a76');   // 透けた肌
  gr.addColorStop(0.5, light ? '#d99db2' : '#b9768f');
  gr.addColorStop(0.68, '#6a2c4d');
  gr.addColorStop(0.88, '#2c0d22');
  gr.addColorStop(1, '#12050d');
  return gr;
}

/** つやの筋（点をなめらかにつなぐ。両はしは細く消える） */
function shine(g, pts, w, a) {
  g.save();
  g.lineCap = 'round';
  for (let i = 0; i < pts.length - 1; i++) {
    const u = (i + 0.5) / (pts.length - 1);
    g.strokeStyle = `rgba(255, 236, 246, ${(a * Math.sin(Math.PI * u)).toFixed(3)})`;
    g.lineWidth = w * (0.5 + 0.5 * Math.sin(Math.PI * u));
    g.beginPath();
    g.moveTo(pts[i][0], pts[i][1]);
    g.lineTo(pts[i + 1][0], pts[i + 1][1]);
    g.stroke();
  }
  g.restore();
}

/** ストッキングのふちのレース（y0 から下：レースの帯 → 小さなリボン → 素肌）。span(y)：その高さの脚の左右 */
function drawLaceTop(g, span, y0, color) {
  const [a0, b0] = span(y0);
  const bandH = 16;
  // 素肌（帯より下）
  const sk = g.createLinearGradient(a0, 0, b0, 0);
  sk.addColorStop(0, '#e9a6a6');
  sk.addColorStop(0.45, '#ffe3d6');
  sk.addColorStop(1, '#d98f98');
  g.fillStyle = sk;
  g.fillRect(a0 - 30, y0 + bandH, b0 - a0 + 60, 200);
  // レースの帯
  g.fillStyle = '#1a0714';
  g.fillRect(a0 - 30, y0, b0 - a0 + 60, bandH);
  g.fillStyle = 'rgba(255, 170, 215, 0.35)';
  for (let x = a0 - 6; x < b0 + 6; x += 6) {
    g.beginPath();
    g.arc(x, y0 + 6, 1.4, 0, Math.PI * 2);
    g.fill();
  }
  // 素肌がわの、ほたての縁
  g.fillStyle = '#1a0714';
  for (let x = a0 - 6; x < b0 + 8; x += 7) {
    g.beginPath();
    g.arc(x, y0 + bandH, 3.6, 0, Math.PI);
    g.fill();
  }
  g.strokeStyle = 'rgba(255, 180, 220, 0.55)';
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(a0 - 30, y0 + 0.5);
  g.lineTo(b0 + 30, y0 + 0.5);
  g.stroke();
  // 小さなリボン（表の側）
  const rx = a0 + 10;
  const ry = y0 + 7;
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(rx - 4.5, ry, 4.5, 2.8, -0.3, 0, Math.PI * 2);
  g.ellipse(rx + 4.5, ry, 4.5, 2.8, 0.3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fff0f8';
  g.beginPath();
  g.arc(rx, ry, 1.8, 0, Math.PI * 2);
  g.fill();
}

/** 形を覚えておいて、あとで何度でも描く（Path2D の代わり。node のテストでも動く） */
function pathRec() {
  const cmds = [];
  const rec = {};
  for (const k of ['moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'closePath']) rec[k] = (...a) => { cmds.push([k, a]); };
  rec.on = (g) => { g.beginPath(); for (const [k, a] of cmds) g[k](...a); };
  return rec;
}

/** ハートの形（なぞるだけ。stroke・fill は呼ぶ側） */
function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.closePath();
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
