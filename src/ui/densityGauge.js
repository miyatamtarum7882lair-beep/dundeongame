// File: src/ui/densityGauge.js
// 経験値の濃さのゲージ（画面の左側。上限なし）。
//   1本（balance.expDensity.layer）を超えると、色が深くなって次の層に入る。濃くなった瞬間は、ハートの泡が立ちのぼる。
//   2026-12-12：管の下にレベルの宝石（ui/levelHud.js）。細い首でつながっていて、濃くなるたびに、宝石の経験値が雫になって管へ上っていく（供給）。
//     絶頂で濃さが使われると、管の上の口から「ぴゅっ」と噴き出す（使った量に合わせて、間をおいて何度も。最後は「どぴゅっ」）

import { branchCurve, branchPoint, drawGlassBranch } from './hudBranch.js';
import { drawMeltNode } from './meltNode.js';
import { fxImg } from './fxImages.js';

for (const n of [1, 2, 3]) fxImg(`gauge_drip_0${n}`);   // 先に読みこむ

/**
 * 垂れる雫の画像（gauge_drip_0N：上が細い糸・下がふくらんだ雫）を、管の横の top から bottom まで。
 *   上の糸の部分だけを縦にのばし、下のふくらみは、元の形のまま（のびても雫がつぶれない）
 */
function drawDripImage(g, img, x, top, bottom, w) {
  const b = img.box;
  const bw = b.x1 - b.x0;
  const bh = b.y1 - b.y0;
  if (bw <= 0 || bh <= 0) return false;
  const cut = 0.55;                       // 画像の上から 55% が糸、残りがふくらみ
  const bulbH = (bh * (1 - cut)) * (w / bw);
  const len = Math.max(0, bottom - top);
  const strH = Math.max(0, len - bulbH);
  const x0 = x - w / 2;
  if (strH > 0.5) g.drawImage(img.im, b.x0, b.y0, bw, bh * cut, x0, top, w, strH);
  g.drawImage(img.im, b.x0, b.y0 + bh * cut, bw, bh * (1 - cut), x0, top + strH, w, bulbH);
  return true;
}
import { drawPinchPair, drawFeet, drawLips, drawHandBack, drawHandFront } from './squeezeParts.js';
import { drawTailSuck, tailSuckPulse, tailSuckUpdate } from './statSqueezeFx.js';

// 層ごとの色（浅い → 深い）。それより先は、いちばん深い色のまま輝きが増す
const LAYERS = [
  ['#ffe9a8', '#ffc85a'],
  ['#ffc06b', '#ff8a3d'],
  ['#ff9fd0', '#ff4fa3'],
  ['#ff5fa8', '#e0156e'],
  ['#e0388f', '#a10d5e'],
  ['#b4247c', '#6e0a52'],
  ['#8d1a7a', '#4a0745']
];
const layerColor = (i) => LAYERS[Math.min(LAYERS.length - 1, Math.max(0, i))];
// 2026-12-15：中の液は、白が基調のとろとろ。層が深いほど、桃色のクリームへ（[上, 下]）
const MILK = [   // 白が基調：層が重なるほど、ほんのりクリームがかった桃色へ（白さは保つ）
  ['#fffefb', '#f1ebe7'],
  ['#fffbf9', '#f2e3e5'],
  ['#fff8f8', '#f1dce2'],
  ['#fff5f8', '#eed4dd'],
  ['#fff1f6', '#ebcbd8'],
  ['#ffedf4', '#e7c2d2'],
  ['#ffe9f2', '#e2b9cc']
];
const milkColor = (i) => MILK[Math.min(MILK.length - 1, Math.max(0, i))];
/** 濃さの管の体積の上限（倍率 ×VOL_MAX で、体積が VOL_MAX 倍。2026-12-15） */
export const VOL_MAX = 10;
/** 体積 v 倍の管の、太さ・長さの倍率（いちばん大きいとき：太さ ×1.74・長さ ×1.26。見た目の体積は、4 倍ほど） */
export function tubeScale(v) {
  const k = Math.max(1, Math.min(VOL_MAX, v));
  // 2026-12-20：いちばん太いときを、細く（太さ ×2.66 → ×2.40 → ×2.29）。
  // 2026-12-20（8）：いちばん大きいときの長さを、低く（×1.91 → ×1.35）。太さは、そのまま。見た目の体積は、10 倍 → 7 倍ほどに減る（濃さの数字は、変わらない）
  // 2026-12-20（9）：濃さがたまったときの、ふくれ具合を落とす（太さ ×2.29 → ×1.74・長さ ×1.35 → ×1.26）。もとの太さも、細く（main.js：30 → 26）
  return { w: Math.pow(k, 0.24), h: Math.pow(k, 0.10) };
}
// 2026-12-13：濃くなる順番。宝石のハートが上の口へ集まる（GATHER 秒）→ 光のかたまりが首を上る（RISE 秒）→ 管の底に届いて、液面が下から上がる
const GATHER = 0.28;
const RISE = 0.4;
export const FEED_ARRIVE = GATHER + RISE;
const PART_HOLD = 1.4;   // 最後に使われてから、部位が残る秒（2026-12-13）
const PART_IN = 0.25;    // 部位が出てくる秒

export class DensityGauge {
  constructor(B) {
    this.B = B;
    this.shown = null;      // 表示している値（なめらかに追いつく）
    this.flash = 0;
    this.bubbles = [];
    this.pops = [];
    this.surge = 0;        // 濃くなった瞬間：管がふくらみ、外側に光の輪（2026-12-11）
    this.band = null;      // 増えた分：液の、前の高さから今の高さまでが光る { from, to, t }
    this.sparks = [];      // 液面から、管の外へはじけるハート
    this.drops = [];       // 宝石から首を通って、管へ上っていく雫 { t, life }
    this.spurts = [];      // 管の口から噴き出した雫 { x, y, vx, vy, t, life, s }（口からの位置）
    this.spentAcc = 0;     // まだ噴き出していない、使われた濃さ
    this.spurtCd = 0;
    // 絶頂のあいだ（2026-12-21）：ぴゅっは、射精音の拍に合わせる（cumBeat）。使われた分は、拍までためておく
    this.cumSync = false;  // main.js が、毎コマ入れる（絶頂の最中か）
    this.cumWait = 0;      // ためたまま、拍を待っている秒
    this.cumCalled = false; // 自分で射精音を頼んで、その拍を待っている
    this.onCumCall = null; // 拍が来ないので、射精音を頼む（main.js が鳴らして、拍で cumBeat を呼ぶ）
    this.squeeze = 0;      // 噴き出す瞬間：管が、きゅっと細くなる
    this.jet = 0;          // 口から立つ白い筋
    this.jetBig = false;   // どぴゅっ：筋が太く、高い（2026-12-12）
    this.rings = [];       // 口ではじける輪（2026-12-12）
    this.drips = [];       // 管の外を伝って垂れる雫（2026-12-12）
    this.tube = null;      // いま描いた管の場所（描く座標）
    this.incoming = [];    // 首を上っている途中の濃さ { t, gain, total }（届くまで、液面は上がらない）
    this.inflow = 0;       // 管の底に届いた瞬間：底が光って、液が流れこむ
    this.film = [];        // 2026-12-15：管の内壁に残って、ゆっくり垂れていく液の筋 { side, y, len, v, w, t, life }（y：管の底からの割合）
    this.filmT = 0;
    this.lastLevel = 0;    // 前のフレームの液面（底からの割合。層を数えた値）
    this.webMix = 0;       // 次の絶頂で吸われるウェブの数（main.js が毎フレーム入れる）
    this.frags = [];       // 液に溶けたノード { x, y, ph, t, out, color }（x・y：0〜1）
    this.fragColors = [];  // 次に溶けこむノードの色（2026-12-16。勇者のウェブの色分け。main.js が、窓から届いたときに入れる）
  }

  /** いまの体積（倍率。1〜VOL_MAX）：表示している濃さから */
  volume() {
    return Math.max(1, Math.min(VOL_MAX, 1 + Math.max(0, this.shown ?? 0) * (this.B.expDensity.expPer ?? 0.01)));
  }

  /** combat の 'expDensity' イベント */
  /** 拠点へ戻った：濃さ 0。管はすぐ細く、中の液・溶けたノード・筋も消す（2026-12-15） */
  resetLevel() {
    this.shown = 0;
    this.lastLevel = 0;
    this.incoming = [];
    this.drops = [];
    this.film = [];
    this.frags = [];
    this.fragColors = [];
    this.webMix = 0;
  }

  onChange({ gain, total, spent, cooled, part = null, partColor = null, tail = null }) {
    if (cooled) {
      this.pops.push({ text: `階段で頭が冷えた ${Math.round(gain)}`, t: 0, color: '#9fe3ff' });
      return;
    }
    if (spent) {
      this.flash = 1;
      this.spentAcc += Math.max(0, -gain);
      // 2026-12-13：相手のチャームポイントが、管を搾る（ぴゅっぴゅが続くあいだ、出ている）
      // 2026-12-15：しっぽのある子は、しっぽで管の口を咥えて吸う（ui/statSqueezeFx.js の drawTailSuck）
      const same = this.part?.part === part && this.part?.tail === tail;
      if (part) this.part = { part, tail, color: partColor ?? '#ff6fb8', t: same ? this.part.t : 0, left: PART_HOLD, tj: same ? this.part.tj : (part === 'tail' ? { tail, color: partColor ?? '#ff6fb8', t: 0, sucks: [], phase: 'squeeze' } : null) };
      else if (this.part) this.part.left = PART_HOLD;
      if (total != null && total <= 0.01) this.finalSpurt = true;   // 出しきった：最後は大きく
      return;
    }
    if (!(gain > 0)) return;
    if (total != null && this.shown == null) this.shown = total - gain;
    // 宝石から、首を通って上ってくる光のかたまり（大きさは、濃くなった量で）。届いてから、管の液面が上がる
    this.drops.push({ t: -GATHER, life: RISE, s: 4.2 + Math.min(3.5, gain / 3) });
    for (let i = 1; i <= Math.min(3, Math.floor(gain / 3)); i++) this.drops.push({ t: -GATHER - i * 0.06, life: RISE, s: 2.6 });
    if (this.drops.length > 16) this.drops.splice(0, this.drops.length - 16);
    this.incoming.push({ t: 0, gain, total });
  }

  /** 内壁の液の筋：液面が下がると、その高さに残る。液面の少し上にも、ときどき（とろみがまとわりつく） */
  updateFilm(dt) {
    const D = this.B.expDensity;
    const v = Math.max(0, this.shown ?? 0);
    const level = v / D.layer;   // 層を数えた液面
    const frac = Math.floor(level) > 0 ? 1 : level % 1;
    const nowFrac = Math.floor(level) > 0 && level % 1 < 0.02 ? 1 : (level % 1);
    if (level < this.lastLevel - 0.004 && this.film.length < 14) {   // 下がった：前の高さに筋が残る
      const old = Math.min(1, this.lastLevel % 1 || 1);
      for (let i = 0; i < 2; i++) this.film.push({ side: Math.random(), y: old - Math.random() * 0.05, len: 0.05 + Math.random() * 0.1, v: 0.025 + Math.random() * 0.03, w: 1.6 + Math.random() * 2, t: 0, life: 3 + Math.random() * 2 });
    }
    this.lastLevel = level;
    this.filmT -= dt;
    if (v > 0 && this.filmT <= 0 && this.film.length < 14) {
      this.filmT = 0.9 + Math.random() * 1.2;
      const top = Math.floor(level) > 0 ? 1 : frac;
      if (top < 0.97) this.film.push({ side: Math.random(), y: Math.min(1, top + 0.03 + Math.random() * 0.06), len: 0.03 + Math.random() * 0.05, v: 0.015 + Math.random() * 0.02, w: 1.4 + Math.random() * 1.6, t: 0, life: 2.6 + Math.random() * 2 });
    }
    for (const f of this.film) { f.t += dt; f.y -= f.v * dt; }
    this.film = this.film.filter((f) => f.t < f.life && f.y - f.len > -0.05 && !(f.y < nowFrac - 0.01 && nowFrac < 1));
  }

  /** 溶けたノード：webMix の数に合わせて、増やす（底から溶けこむ）・減らす（上へ抜けていく） */
  updateFrags(dt) {
    const want = Math.max(0, Math.round(this.webMix || 0));
    const live = this.frags.filter((f) => !f.out);
    if (live.length < want) {
      for (let i = live.length; i < want; i++) this.frags.push({ x: 0.5 + (Math.random() - 0.5) * 0.3, y: 0.02, tx: 0.2 + Math.random() * 0.6, ty: 0.15 + Math.random() * 0.7, ph: Math.random() * 6.28, t: -i * 0.25, out: false, seed: Math.floor(Math.random() * 97), color: this.fragColors.shift() ?? null });
    } else if (live.length > want) {
      for (const f of live.slice(want)) { f.out = true; f.ot = 0; }
    }
    for (const f of this.frags) {
      f.t += dt;
      if (f.t < 0) continue;
      if (f.out) { f.ot += dt; continue; }
      // とろみの中を、ゆっくり漂う
      f.ph += dt * 0.7;
      const gx = f.tx + 0.08 * Math.sin(f.ph);
      const gy = f.ty + 0.05 * Math.cos(f.ph * 0.8);
      f.x += (gx - f.x) * Math.min(1, dt * 0.8);
      f.y += (gy - f.y) * Math.min(1, dt * 0.6);
    }
    this.frags = this.frags.filter((f) => !f.out || f.ot < 1.2);
  }

  /** 首を上ってきた濃さが、管の底に届いた */
  arrive({ gain, total }) {
    this.inflow = 1;
    this.flash = Math.min(1, this.flash + Math.min(1, gain / 8));
    this.surge = Math.min(1, this.surge + 0.65 + Math.min(0.35, gain / 10));   // 小さく濃くなっても、はっきり分かるように
    if (total != null) this.band = { from: this.band && this.band.t < 0.6 ? Math.min(this.band.from, total - gain) : total - gain, to: total, t: 0 };
    const ns = Math.min(10, 3 + Math.floor(gain / 1.5));
    for (let i = 0; i < ns; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = 50 + Math.random() * 70;
      this.sparks.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.7 + Math.random() * 0.5, s: 3 + Math.random() * 3, gold: Math.random() < 0.35 });
    }
    if (this.sparks.length > 40) this.sparks.splice(0, this.sparks.length - 40);
    const n = Math.min(6, 1 + Math.floor(gain / 2));
    for (let i = 0; i < n; i++) this.bubbles.push({ x: Math.random(), y: 1, v: 0.35 + Math.random() * 0.4, s: 3 + Math.random() * 3, t: 0 });
    if (gain >= 1) this.pops.push({ text: `+${Math.round(gain)}`, t: 0, color: '#ffd36b' });
  }

  /** ぴゅっ：使われた濃さの量で、雫の数・勢いを決める */
  spurt(amount, big) {
    const D = this.B.expDensity;
    const k = Math.min(1, amount / Math.max(1, D.spurtRef ?? 50));   // 2026-12-16：1 周が 10 倍になっても、ぴゅっの勢いは前と同じ量で決める
    const n = Math.round((big ? 18 : 7) + 10 * k);   // 2026-12-17：噴き上がる筋は素材の絵（ui/densityFeedFx.js）。ここは口のまわりのしぶきだけ
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * (big ? 0.7 : 0.45);   // 真上へ（ウェブへ、まっすぐ）
      const v = (big ? 170 : 120) + Math.random() * (big ? 110 : 70) * (0.6 + k);   // 口のまわりのしぶき（ウェブより高くは飛ばさない）
      this.spurts.push({ x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: -Math.random() * 0.08, life: 0.6 + Math.random() * 0.4, s: (big ? 4 : 2.8) + Math.random() * 2.6, pink: Math.random() < 0.45, heart: Math.random() < 0.12 });
    }
    if (this.part?.tj) { tailSuckPulse(this.part.tj, big); this.spurts.splice(Math.max(0, this.spurts.length - n), n); }   // しっぽ：外へは飛ばない（咥えた口に、吸いこまれる）
    if (this.spurts.length > 140) this.spurts.splice(0, this.spurts.length - 140);
    this.squeeze = 1;
    this.jet = 1;
    this.jetBig = big;
    this.rings.push({ t: 0, big });
    if (this.rings.length > 4) this.rings.shift();
    const nd = big ? 3 : 1 + (Math.random() < 0.5 ? 1 : 0);
    for (let i = 0; i < nd; i++) this.drips.push({ side: Math.random() < 0.5 ? -1 : 1, y: 0, v: 0, t: -i * 0.12, life: 1.6 + Math.random() * 0.6, s: 2.5 + Math.random() * 2, n: 1 + Math.floor(Math.random() * 3) });
    if (this.drips.length > 8) this.drips.splice(0, this.drips.length - 8);
    this.pops.push({ text: big ? 'どぴゅっ♡' : Math.random() < 0.5 ? 'ぴゅっ♡' : 'ぴゅるっ♡', t: 0, color: big ? '#ffffff' : '#ffd6ec', spurt: true, big });
    this.onSpurt?.(k, big);   // 2026-12-14：相手（ウェブ・一枚絵のチャームポイント）へ雫を飛ばす（ui/densityFeedFx.js）
  }

  /**
   * 射精音の拍（2026-12-21）：音の山に合わせて、ぴゅっ。ためていた分を、いちどに出す（ためが無くても、小さく出る）
   */
  cumBeat() {
    const D = this.B.expDensity;
    const now = typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000;
    if (now - (this.cumBeatAt ?? -9) < 0.15) return;   // 射精音が重なって鳴った：ぴゅっは 1 回
    this.cumBeatAt = now;
    const big = Boolean(this.finalSpurt);
    this.spurt(Math.max(this.spentAcc, (D.spurtRef ?? 50) * (D.cumBeatMin ?? 0.5)), big);
    this.spentAcc = 0;
    this.finalSpurt = false;
    this.cumWait = 0;
    this.cumCalled = false;
    this.spurtCd = big ? 0.5 : 0.32;
  }

  update(dt, value) {
    for (const q of this.incoming) q.t += dt;
    for (const q of this.incoming.filter((x) => x.t >= GATHER + RISE)) this.arrive(q);
    this.incoming = this.incoming.filter((x) => x.t < GATHER + RISE);
    this.inflow = Math.max(0, this.inflow - dt * 1.8);
    // 首を上っている分は、まだ液面に入れない（届いてから、下から上がる）
    const target = Math.max(0, value - this.incoming.reduce((n, q) => n + q.gain, 0));
    if (this.shown == null) this.shown = target;
    this.shown += (target - this.shown) * Math.min(1, dt * 6);
    if (Math.abs(target - this.shown) < 0.05) this.shown = target;
    this.flash = Math.max(0, this.flash - dt * 1.6);
    for (const b of this.bubbles) { b.t += dt; b.y -= b.v * dt * 0.4; b.x += Math.sin(b.t * 2 + b.s) * dt * 0.03; }   // とろみ：ゆっくり上る
    this.bubbles = this.bubbles.filter((b) => b.y > 0 && b.t < 6);
    this.updateFilm(dt);
    this.updateFrags(dt);
    this.surge = Math.max(0, this.surge - dt * 1.0);
    if (this.band) { this.band.t += dt; if (this.band.t > 1.4) this.band = null; }
    for (const s of this.sparks) { s.t += dt; s.vy += 120 * dt; }
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    for (const d of this.drops) d.t += dt;
    this.drops = this.drops.filter((d) => d.t < d.life);
    // ぴゅっ：使われた分を、間をおいて噴き出す（細かく何度も使われても、ぴゅっ、ぴゅっ、と区切って）
    this.spurtCd = Math.max(0, this.spurtCd - dt);
    if (this.cumSync) {
      // 絶頂の最中：だらだら出さない。射精音の拍（cumBeat）で、ぴゅっ。拍が cumSyncWaitSec 来なければ、射精音を頼む
      if (this.spentAcc > 0.05) {
        this.cumWait += dt;
        if (!this.cumCalled && this.cumWait >= (this.B.expDensity.cumSyncWaitSec ?? 0.6)) { this.cumCalled = true; this.onCumCall?.(); }
        if (this.cumWait > 2) this.cumBeat();   // 音が鳴らせなかったとき：ためこまない
      }
    } else if (this.spentAcc > 0.05 && this.spurtCd <= 0) {
      const big = Boolean(this.finalSpurt);
      this.spurt(this.spentAcc, big);
      this.spentAcc = 0;
      this.finalSpurt = false;
      this.spurtCd = big ? 0.5 : 0.32;
    }
    this.squeeze = Math.max(0, this.squeeze - dt * 4);
    if (this.part?.tj) tailSuckUpdate(this.part.tj, dt);
    if (this.part) { this.part.t += dt; if (this.spentAcc <= 0.05) this.part.left -= dt; if (this.part.left <= -0.3) this.part = null; }
    this.jet = Math.max(0, this.jet - dt * (this.jetBig ? 3 : 4.2));
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 0.45);
    for (const d of this.drips) { d.t += dt; if (d.t > 0) { d.v = Math.min(60, d.v + 90 * dt); d.y += d.v * dt; } }
    this.drips = this.drips.filter((d) => d.t < d.life);
    for (const p of this.spurts) {
      p.t += dt;
      if (p.t < 0) continue;
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.spurts = this.spurts.filter((p) => p.t < p.life);
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 1.2).slice(-4);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ x: number, y: number, mpRatio: number, time: number, font: string }} o
   */
  /** いまの倍率を、(x, y) を下のまん中にして描く（胸が管をはさんでいるあいだ。管の先の上に） */
  drawMulAt(g, x, y, font, alpha = 1) {
    if (!(alpha > 0.01)) return;
    const D = this.B.expDensity;
    const v = Math.max(0, this.shown);
    g.save();
    g.globalAlpha *= alpha;
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.lineJoin = 'round';
    g.font = `bold 17px ${font}`;
    g.lineWidth = 3.5;
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    const t = `×${(1 + v * D.expPer).toFixed(2)}`;
    g.strokeText(t, x, y);
    g.fillStyle = layerColor(Math.floor(v / D.layer))[0];
    g.fillText(t, x, y);
    g.restore();
  }

  draw(g0, { x, y, mpRatio, time, font, tubeH: tubeH0 = 132, tubeX = null, source = null, branch = null, tubeW: tubeW0 = 22, swing = 0, flex = null }) {
    let g = g0;   // 管の弾力で曲げるときだけ、途中で描く先を差し替える（tubeBody の中）
    const D = this.B.expDensity;
    const v = Math.max(0, this.shown ?? 0);
    const layer = Math.floor(v / D.layer);
    const frac = (v % D.layer) / D.layer;
    // 枠は出さない：管（ゲージ）と倍率だけ
    const tubeW = tubeW0;   // 2026-12-15：太くできる
    const tubeH = tubeH0;
    const tx = tubeX ?? x + 4;
    const ty = y;
    const mul = 1 + v * D.expPer;
    const charging = mpRatio <= D.mpAt;
    // 管の弾力（2026-12-22。ui/academyFx.js の tubeFlex）：根もと（下）は固定で、先端（上）ほど大きくたわむ。flex が無ければ、まっすぐなまま
    const flexX = flex && Number.isFinite(flex.x) ? Math.max(-10, Math.min(10, flex.x)) : 0;
    const flexTip = flex && Number.isFinite(flex.tip) ? Math.max(-6, Math.min(6, flex.tip)) : 0;
    const flexing = (Math.abs(flexX) > 0.3 || Math.abs(flexTip) > 0.3) && typeof document !== 'undefined';
    g.save();
    // 2026-12-16：管の先端は、少しふくらんだ丸い頭（tubePath）。bulge：片側のふくらみ
    const bulge = tubeBulge(tubeW);
    this.tube = { x: tx, y: ty, w: tubeW, h: tubeH, bulge, halfAt: (yy) => tubeHalfAt(tx, ty, tubeW, tubeH, bulge, yy) };
    // 2026-12-15：左右対称の枝（Y の字）。管の底から短い首が下りて、継ぎ目（join）で、左のレベルの宝石・右の勇者のウェブからの枝と合わさる。
    //   ここで描くのは、首と、左（レベル）の枝。右の枝は ui/heroWebHud.js が同じ形で描く（ui/hudBranch.js）
    if (branch) {
      const nx = tx + tubeW / 2;
      const top = ty + tubeH - 4;
      const J = branch.join;
      const P = branchCurve(branch.from, J);
      const [la] = layerColor(layer);
      const busy = this.drops.some((d) => d.t >= 0) ? 1 : 0;
      const glow = Math.max(busy, this.inflow);
      drawGlassBranch(g, P, glow);
      // 首（継ぎ目 → 管の底）
      g.fillStyle = 'rgba(0,0,0,0.6)';
      g.beginPath();
      g.roundRect(nx - 6, top, 12, J.y - top + 4, 5);
      g.fill();
      const flow = g.createLinearGradient(0, J.y, 0, top);
      flow.addColorStop(0, '#fff6f0');
      flow.addColorStop(1, milkColor(layer)[1]);
      g.fillStyle = flow;
      g.globalAlpha = 0.5 + 0.4 * Math.min(1, this.surge + busy * 0.8);
      g.fillRect(nx - 3, top, 6, J.y - top);
      g.globalAlpha = 1;
      g.strokeStyle = glow > 0.02 ? `rgba(255, 150, 205, ${0.6 + 0.4 * glow})` : 'rgba(255, 190, 225, 0.7)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.roundRect(nx - 6, top, 12, J.y - top + 4, 5);
      g.stroke();
      // 金の輪：管の底と、継ぎ目
      g.fillStyle = '#e8b85a';
      g.beginPath();
      g.roundRect(nx - 8, top - 1, 16, 5, 2.5);
      g.fill();
      g.beginPath();
      g.arc(J.x, J.y, 6.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#7a4a10';
      g.lineWidth = 1;
      g.stroke();
      // 宝石から上ってくる光のかたまり：枝を通って、首を上がる
      const along = (e) => {
        if (e < 0.72) return branchPoint(P, e / 0.72);
        const k = (e - 0.72) / 0.28;
        return { x: J.x, y: J.y - (J.y - top + 8) * k };
      };
      for (const d of this.drops) {
        if (d.t < 0) continue;
        const k = Math.min(1, d.t / d.life);
        const e = k * k * (3 - 2 * k);
        g.save();
        g.shadowColor = '#ff4fa3';
        g.shadowBlur = 12;
        for (let i = 3; i >= 0; i--) {   // 尾
          const q = along(Math.max(0, e - i * 0.035));
          g.globalAlpha = i ? 0.35 / i : 1;
          g.fillStyle = i ? '#ffb0d6' : '#fff6fb';
          g.beginPath();
          g.arc(q.x, q.y, d.s * 0.75 * (1 - i * 0.15), 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
    }
    // レベルの宝石とつながる首（2026-12-12）：管の底から、宝石の上の口まで。中を、経験値の色の液が上っていく
    if (source && !branch) {
      const nx = tx + tubeW / 2;
      const top = ty + tubeH - 4;
      const bot = source.y + 2;
      if (bot > top) {
        const [la] = layerColor(layer);
        const busy = this.drops.some((d) => d.t >= 0) ? 1 : 0;
        // ガラスの首（2026-12-13：太く。上っているあいだは、首ごと光る）
        g.fillStyle = 'rgba(0,0,0,0.6)';
        g.beginPath();
        g.roundRect(nx - 6, top, 12, bot - top, 5);
        g.fill();
        if (busy || this.inflow > 0) {
          g.save();
          g.shadowColor = '#ff7ab8';
          g.shadowBlur = 12;
          g.strokeStyle = `rgba(255, 150, 205, ${0.5 * Math.max(busy, this.inflow)})`;
          g.lineWidth = 3;
          g.beginPath();
          g.roundRect(nx - 6, top, 12, bot - top, 5);
          g.stroke();
          g.restore();
        }
        const flow = g.createLinearGradient(0, bot, 0, top);
        flow.addColorStop(0, '#fff6f0');
        flow.addColorStop(1, milkColor(layer)[1]);
        g.fillStyle = flow;
        g.globalAlpha = 0.5 + 0.4 * Math.min(1, this.surge + busy * 0.8);
        g.fillRect(nx - 3, top, 6, bot - top);
        // 上っていく筋（ゆっくり流れる）
        g.globalAlpha = 0.5;
        g.fillStyle = '#fff6fb';
        const span = bot - top;
        for (let i = 0; i < 2; i++) {
          const yy = bot - ((time * 14 + i * span / 2) % span);
          g.fillRect(nx - 1, yy - 2, 2, 3);
        }
        g.globalAlpha = 1;
        g.strokeStyle = 'rgba(255, 190, 225, 0.7)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.roundRect(nx - 6, top, 12, bot - top, 5);
        g.stroke();
        // 首のつけ根（管の底）の金の輪
        g.fillStyle = '#e8b85a';
        g.beginPath();
        g.roundRect(nx - 8, top - 1, 16, 5, 2.5);
        g.fill();
        // 宝石から上ってくる光のかたまり（尾を引く）
        for (const d of this.drops) {
          if (d.t < 0) continue;
          const k = Math.min(1, d.t / d.life);
          const e = k * k * (3 - 2 * k);
          const yy = bot - (bot - top + 8) * e;
          g.save();
          g.shadowColor = '#ff4fa3';
          g.shadowBlur = 12;
          for (let i = 3; i >= 0; i--) {   // 尾
            g.globalAlpha = i ? 0.35 / i : 1;
            g.fillStyle = i ? '#ffb0d6' : '#fff6fb';
            g.beginPath();
            g.ellipse(nx, yy + i * d.s * 0.9, d.s * 0.62 * (1 - i * 0.15), d.s * (1.15 - i * 0.1), 0, 0, Math.PI * 2);
            g.fill();
          }
          g.restore();
        }
      }
    }
    // 管の本体（細くなる・ふくらむ・揺れる変形ごと）。弾力で曲げるときは、別紙に描いてから帯ごとにずらして貼る（下の tubeBody の呼び出し）
    let inner = null;
    let fh = 0;
    const tubeBody = () => {
    // 噴き出す瞬間：管が、きゅっと細くなる
    if (this.squeeze > 0.01) {
      const q = 1 - 0.14 * Math.sin(Math.PI * this.squeeze);
      g.translate(tx + tubeW / 2, ty + tubeH);
      g.scale(q, 1 + (1 - q) * 0.5);
      g.translate(-(tx + tubeW / 2), -(ty + tubeH));
    }
    // 濃くなった瞬間：管が、ぷくっとふくらむ（中心を支点に。すぐ戻る）
    const swell = 1 + 0.12 * this.surge * this.surge;
    if (swell > 1.001) {
      g.translate(tx + tubeW / 2, ty + tubeH / 2);
      g.scale(swell, 1 + (swell - 1) * 0.4);
      g.translate(-(tx + tubeW / 2), -(ty + tubeH / 2));
    }
    // 2026-12-18：腰振りの舞姫（ui/hipSwayFx.js）：管が、底を支点に、振り子のように揺れる（枝管は揺れない。this.tube は、揺れる前の場所）
    if (swing) {
      g.translate(tx + tubeW / 2, ty + tubeH);
      g.rotate(swing);
      g.translate(-(tx + tubeW / 2), -(ty + tubeH));
    }
    // 管（先端は、少しふくらんだ丸い頭）
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath();
    tubePath(g, tx, ty, tubeW, tubeH, 10, bulge);
    g.fill();
    g.save();
    g.beginPath();
    tubePath(g, tx + 2.5, ty + 2.5, tubeW - 5, tubeH - 5, 8, bulge);
    g.clip();
    inner = { x: tx + 2.5, y: ty + 2.5, w: tubeW - 5, h: tubeH - 5 };
    const wide = { x: inner.x - bulge, w: inner.w + bulge * 2 };   // ふくらんだ頭まで塗る（はみ出しは clip で切れる）
    // 2026-12-15：中の液は、白が基調のとろとろ（層が深いほど、桃色のクリームへ）。
    //   円柱らしく、左右のふちは少し翳り、真ん中が明るい。液面は重たく、ゆっくり波打ち、壁ぎわは上へ吸いつく。
    //   内壁には、まとわりついた液の筋が残って、ゆっくり垂れる。泡は、とろみの中をゆっくり上る
    const cyl = (y0, h) => {   // 円柱の陰影（左右のふちを翳らせ、真ん中にやわらかい光）
      const gc = g.createLinearGradient(inner.x, 0, inner.x + inner.w, 0);
      gc.addColorStop(0, 'rgba(120, 60, 90, 0.28)');
      gc.addColorStop(0.18, 'rgba(255, 255, 255, 0.0)');
      gc.addColorStop(0.32, 'rgba(255, 255, 255, 0.35)');
      gc.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
      gc.addColorStop(0.85, 'rgba(120, 60, 90, 0.12)');
      gc.addColorStop(1, 'rgba(120, 60, 90, 0.32)');
      g.fillStyle = gc;
      g.fillRect(inner.x, y0, inner.w, h);
    };
    const marble = (y0, h, alpha) => {   // ゆっくり流れる、桃色のマーブル（クリームのうねり）
      g.save();
      g.globalAlpha *= alpha;
      g.strokeStyle = '#ffb6d5';
      g.lineWidth = Math.max(1.2, inner.w * 0.09);
      g.lineCap = 'round';
      for (let k = 0; k < 2; k++) {
        g.beginPath();
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          const yy = y0 + h * u;
          const xx = inner.x + inner.w * (0.5 + 0.28 * Math.sin(u * 5 + time * 0.45 + k * 2.4));
          if (i === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
        }
        g.stroke();
      }
      g.restore();
    };
    // ひとつ前の層は、管いっぱいに（少し桃色の濃いクリーム）
    if (layer > 0) {
      const [a, b] = milkColor(layer - 1);
      const gr0 = g.createLinearGradient(0, inner.y + inner.h, 0, inner.y);
      gr0.addColorStop(0, b);
      gr0.addColorStop(1, a);
      g.fillStyle = gr0;
      g.globalAlpha = 0.92;
      g.fillRect(wide.x, inner.y, wide.w, inner.h);
      g.globalAlpha = 1;
      marble(inner.y, inner.h, 0.22);
      cyl(inner.y, inner.h);
    }
    // いまの層：重たい液面（壁ぎわは上へ吸いつく）
    fh = inner.h * frac;
    const surf = inner.y + inner.h - fh;
    this.surfY = surf;   // 液面の高さ（HUD の演出が使う。2026-12-15：おあずけの札・先っぽカリカリ・指わっか）
    if (fh > 0.5) {
      const wave = 1.4 * Math.sin(time * 1.2);
      const cling = Math.min(fh, Math.min(6, 2 + inner.w * 0.08));
      const [ca, cb] = milkColor(layer);
      const gr = g.createLinearGradient(0, inner.y + inner.h, 0, surf);
      gr.addColorStop(0, cb);
      gr.addColorStop(0.7, ca);
      gr.addColorStop(1, '#ffffff');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(wide.x, inner.y + inner.h);
      g.lineTo(wide.x, surf - cling);
      g.lineTo(inner.x, surf - cling);
      g.quadraticCurveTo(inner.x + inner.w * 0.12, surf + wave * 0.3, inner.x + inner.w * 0.3, surf + 1 + wave * 0.6);
      g.quadraticCurveTo(inner.x + inner.w * 0.5, surf + 2 - wave, inner.x + inner.w * 0.7, surf + 1 + wave * 0.4);
      g.quadraticCurveTo(inner.x + inner.w * 0.88, surf - wave * 0.3, inner.x + inner.w, surf - cling);
      g.lineTo(wide.x + wide.w, surf - cling);
      g.lineTo(wide.x + wide.w, inner.y + inner.h);
      g.closePath();
      g.fill();
      g.save();
      g.clip();
      marble(surf, fh, 0.16);
      cyl(surf - cling, fh + cling);
      // つや：縦に長い光の帯（とろみの照り）
      const gl = g.createLinearGradient(0, surf, 0, inner.y + inner.h);
      gl.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      gl.addColorStop(1, 'rgba(255, 255, 255, 0.15)');
      g.fillStyle = gl;
      g.beginPath();
      g.roundRect(inner.x + inner.w * 0.2, surf + 3, Math.max(1.5, inner.w * 0.1), Math.max(0, fh - 6), 3);
      g.fill();
      g.restore();
      // 液面のふち：白く光る、ぷるんとした縁
      g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(inner.x, surf - cling);
      g.quadraticCurveTo(inner.x + inner.w * 0.12, surf + wave * 0.3, inner.x + inner.w * 0.3, surf + 1 + wave * 0.6);
      g.quadraticCurveTo(inner.x + inner.w * 0.5, surf + 2 - wave, inner.x + inner.w * 0.7, surf + 1 + wave * 0.4);
      g.quadraticCurveTo(inner.x + inner.w * 0.88, surf - wave * 0.3, inner.x + inner.w, surf - cling);
      g.stroke();
    }
    // 先端の頭の中にも、濃さを見せる（2026-12-23：ユーザーの希望）。胸にはさんでいるとき、見えるのは先端だけなので、
    //   頭の中で、いまの層の液が、その分だけ満ちていく。層をまたいでいれば、下の層の色で頭まで満ちている（上の塗りで、その状態）
    {
      const headH = Math.min(inner.h, tubeW * 1.05);
      const fillH = headH * frac;
      if (fillH > 0.5) {
        const [ha, hb] = milkColor(layer);
        const hg = g.createLinearGradient(0, inner.y + headH, 0, inner.y);
        hg.addColorStop(0, hb);
        hg.addColorStop(1, '#ffffff');
        g.fillStyle = hg;
        g.globalAlpha = 0.92;
        g.fillRect(wide.x, inner.y + headH - fillH, wide.w, fillH);
        g.globalAlpha = 1;
        cyl(inner.y, headH);
      }
    }
    // 内壁にまとわりついて、垂れていく液の筋（先に、ぷくっとした雫）
    for (const f of this.film) {
      const a = Math.min(1, f.t / 0.3) * Math.min(1, (f.life - f.t) / 0.8);
      if (a <= 0) continue;
      const sx = inner.x + 1.5 + (f.side < 0.5 ? f.side * 0.5 : 0.75 + (f.side - 0.5) * 0.5) * (inner.w - 3);
      const yb = inner.y + inner.h * (1 - f.y);
      const yt = yb - inner.h * f.len;
      g.save();
      g.globalAlpha *= 0.55 * a;
      g.fillStyle = '#fffaf6';
      g.beginPath();
      g.roundRect(sx - f.w / 2, yt, f.w, Math.max(1, yb - yt), f.w / 2);
      g.fill();
      g.beginPath();
      g.ellipse(sx, yb, f.w * 0.8, f.w * 1.1, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // 増えた分：前の液面から、いまの液面までが白く光って、ゆっくり液の色に戻る
    if (this.band) {
      const bl = (val) => (Math.floor(val / D.layer) < layer ? 0 : (val % D.layer) / D.layer);
      const f0 = bl(Math.max(0, this.band.from));
      const f1 = Math.floor(this.band.to / D.layer) > layer ? 1 : bl(this.band.to);
      const top = Math.min(f1, frac);
      if (top > f0) {
        const u = this.band.t / 1.4;
        g.globalAlpha = (1 - u) * 0.7;
        const gb = g.createLinearGradient(inner.x, 0, inner.x + inner.w, 0);
        gb.addColorStop(0, '#ffe3f0');
        gb.addColorStop(0.5, '#ffffff');
        gb.addColorStop(1, '#ffd0e6');
        g.fillStyle = gb;
        g.fillRect(wide.x, inner.y + inner.h * (1 - top), wide.w, inner.h * (top - f0));
        g.globalAlpha = 1;
      }
    }
    // 届いた瞬間：管の底から、光が流れこむ
    if (this.inflow > 0.01) {
      const u = 1 - this.inflow;
      const gi = g.createRadialGradient(inner.x + inner.w / 2, inner.y + inner.h, 1, inner.x + inner.w / 2, inner.y + inner.h, inner.h * (0.25 + 0.5 * u));
      gi.addColorStop(0, `rgba(255, 255, 255, ${0.9 * this.inflow})`);
      gi.addColorStop(0.5, `rgba(255, 220, 236, ${0.6 * this.inflow})`);
      gi.addColorStop(1, 'rgba(255, 160, 205, 0)');
      g.fillStyle = gi;
      g.fillRect(inner.x, inner.y, inner.w, inner.h);
    }
    // 泡：とろみの中を、ゆっくり上る（白いふちの、透けた粒。ときどきハート）
    for (const b of this.bubbles) {
      const bx = inner.x + 3 + b.x * (inner.w - 6);
      const by = inner.y + inner.h * b.y;
      if (by < surf && layer === 0) continue;   // 液の上には出ない
      g.globalAlpha = Math.max(0, 1 - b.t / 5) * 0.8;
      if (b.s > 4.5) {
        g.fillStyle = 'rgba(255, 214, 236, 0.9)';
        heart(g, bx, by, b.s * 0.7);
      } else {
        g.fillStyle = 'rgba(255, 255, 255, 0.35)';
        g.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(bx, by, b.s * 0.55, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
    }
    g.globalAlpha = 1;
    // 溶けたウェブ（2026-12-15）：次の絶頂で、いっしょに吸われるノード。とろみの中を漂い、細い糸でつながる
    if (this.frags.length) {
      const fillTop = layer > 0 ? 0 : frac;
      const pos = (f) => {
        const yy = (layer > 0 ? f.y : 0.03 + f.y * Math.max(0, fillTop - 0.06)) + (f.out ? f.ot * 0.8 : 0);   // 液の中だけを漂う。吸われる分は、上へ抜けていく
        return { x: inner.x + 4 + f.x * (inner.w - 8), y: inner.y + inner.h * (1 - Math.min(1, yy)) };
      };
      const live = this.frags.filter((f) => f.t >= 0);
      g.save();
      g.strokeStyle = 'rgba(127, 220, 255, 0.45)';
      g.lineWidth = 0.9;
      g.beginPath();
      live.forEach((f, i) => { const q = pos(f); if (i === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y); });
      g.stroke();
      const nr = Math.max(4, Math.min(8, inner.w * 0.17));   // 2026-12-16：とろけた形が見えるように、少し大きく
      for (const f of live) {
        const q = pos(f);
        const a = f.out ? Math.max(0, 1 - f.ot / 1.2) : Math.min(1, f.t / 0.5);
        // 2026-12-16：とろけかけたノード（輪郭が揺れて、下へ垂れる。ui/meltNode.js）。溶けこんだばかりは、とろけが強い
        g.globalAlpha = 1;
        drawMeltNode(g, q.x, q.y, nr, { t: time + f.seed, melt: 0.45 + 0.4 * Math.max(0, 1 - f.t / 3), seed: f.seed ?? 0, alpha: a, color: f.color });
        g.globalAlpha = a;
        g.strokeStyle = '#4fb8e8';
        g.lineWidth = 1.3;
        if (f.t < 0.6 && !f.out) {   // 溶けこんだ瞬間の輪
          g.globalAlpha = 1 - f.t / 0.6;
          g.strokeStyle = '#ffffff';
          g.beginPath();
          g.arc(q.x, q.y, nr * (1.2 + 2 * f.t), 0, Math.PI * 2);
          g.stroke();
        }
      }
      g.restore();
    }
    g.globalAlpha = 1;
    g.restore();
    // 管のふち（濃くなった瞬間は光る・MP が少ないときは金色に脈打つ）
    g.lineWidth = 1.5 + 2 * this.flash;
    g.strokeStyle = this.flash > 0.05 ? `rgba(255, 79, 163, ${0.5 + 0.5 * this.flash})` : charging ? `rgba(255, 211, 107, ${0.55 + 0.35 * Math.sin(time * 5)})` : 'rgba(255, 190, 225, 0.6)';
    if (this.flash > 0.05 || layer >= 3) { g.shadowColor = '#ff4fa3'; g.shadowBlur = 6 + 8 * this.flash + Math.min(10, layer * 2); }
    g.beginPath();
    tubePath(g, tx, ty, tubeW, tubeH, 10, bulge);
    g.stroke();
    g.shadowBlur = 0;
    if (this.surge > 0.02) {
      const k = this.surge;
      const pad = 3 + 9 * (1 - k);
      g.globalAlpha = k;
      g.strokeStyle = '#ff6fb5';
      g.lineWidth = 2;
      g.shadowColor = '#ff4fa3';
      g.shadowBlur = 14;
      g.beginPath();
      tubePath(g, tx - pad, ty - pad, tubeW + pad * 2, tubeH + pad * 2, 10 + pad, bulge);
      g.stroke();
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }
    {
      const sy = inner.y + inner.h - fh;
      for (const s of this.sparks) {
        const u = s.t / s.life;
        g.globalAlpha = Math.max(0, 1 - u);
        g.fillStyle = s.gold ? '#ffd36b' : '#ff6fb5';
        heart(g, tx + tubeW / 2 + s.vx * s.t, sy + s.vy * s.t, s.s * (1 + 0.4 * (1 - u)));
      }
      g.globalAlpha = 1;
    }
    // ぴゅっ：管の上の口から噴き出す雫と、白い筋
    {
      const ox = tx + tubeW / 2;
      const oy = ty + 1;
      if (this.jet > 0.02) {
        // 2026-12-12：太い筋が 3 本（どぴゅっは 4 本・高く）
        const H = this.jetBig ? 92 : 62;
        const strands = this.jetBig ? [[0, 7], [9, 4], [-7, 3.5], [16, 2.5]] : [[0, 5], [8, 3], [-6, 2.5]];
        g.lineCap = 'round';
        for (const [bend, w] of strands) {
          g.globalAlpha = this.jet * (w >= 5 ? 1 : 0.75);
          const jg = g.createLinearGradient(ox, oy, ox + bend, oy - H);
          jg.addColorStop(0, '#ffffff');
          jg.addColorStop(0.6, 'rgba(255, 230, 244, 0.85)');
          jg.addColorStop(1, 'rgba(255, 196, 225, 0)');
          g.strokeStyle = jg;
          g.lineWidth = w * (0.6 + 0.4 * this.jet);
          g.beginPath();
          g.moveTo(ox, oy);
          g.quadraticCurveTo(ox + bend * 0.3 + 4, oy - H * 0.55, ox + bend + 12, oy - H * (0.55 + 0.45 * this.jet));
          g.stroke();
        }
        g.globalAlpha = 1;
      }
      for (const r of this.rings) {   // 口ではじける輪
        const u = r.t / 0.45;
        g.globalAlpha = 0.85 * (1 - u);
        g.strokeStyle = r.big ? '#ffffff' : '#ffd6ec';
        g.lineWidth = (r.big ? 3.5 : 2.5) * (1 - u) + 0.8;
        g.beginPath();
        g.ellipse(ox, oy, (r.big ? 26 : 18) * (0.35 + u), (r.big ? 9 : 6) * (0.35 + u), 0, 0, Math.PI * 2);
        g.stroke();
      }
      for (const d of this.drips) {   // 管の外を伝って、とろりと垂れる
        if (d.t < 0) continue;
        const u = d.t / d.life;
        g.globalAlpha = Math.max(0, 0.9 * (1 - u * u));
        g.fillStyle = '#fff4fa';
        const dx = ox + d.side * (tubeW / 2 + 1);
        const dy = oy + 2 + Math.min(tubeH - 6, d.y);
        const im = fxImg(`gauge_drip_0${d.n ?? 1}`);
        if (im && drawDripImage(g, im, dx, oy + 2, dy + d.s * 1.4, d.s * 3.4)) continue;
        g.beginPath();
        g.ellipse(dx, dy, d.s * 0.8, d.s * 1.4, 0, 0, Math.PI * 2);
        g.fill();
        g.fillRect(dx - d.s * 0.35, oy + 2, d.s * 0.7, Math.max(0, dy - oy - 2));   // 伝ってきた筋
      }
      g.globalAlpha = 1;
      for (const p of this.spurts) {
        if (p.t < 0) continue;
        const u = p.t / p.life;
        g.globalAlpha = Math.max(0, 1 - u * u);
        g.fillStyle = p.pink ? '#ffc4e1' : '#fffaf6';
        const sp = Math.hypot(p.vx, p.vy);
        const ang = Math.atan2(p.vy, p.vx);
        if (p.heart) { heart(g, ox + p.x, oy + p.y, p.s * 2.2); continue; }
        g.save();
        g.translate(ox + p.x, oy + p.y);
        g.rotate(ang);
        g.beginPath();
        g.ellipse(0, 0, p.s * (1 + Math.min(1.6, sp / 220)), p.s * 0.8, 0, 0, Math.PI * 2);   // 勢いがあるほど、細長い雫
        g.fill();
        g.restore();
      }
      g.globalAlpha = 1;
    }
    // 2026-12-13：ぴゅっぴゅしているあいだ、相手のチャームポイントが管を搾る（胸・お尻は左右から挟む・口は吸い上げる・足は挟む・手は握る）
    if (this.part) this.drawPart(g, tx, ty, tubeW, tubeH);
    if (swing) {   // 名前・倍率の字は、揺らさない（上の回転を戻す）
      g.translate(tx + tubeW / 2, ty + tubeH);
      g.rotate(-swing);
      g.translate(-(tx + tubeW / 2), -(ty + tubeH));
    }
    };
    if (!flexing) tubeBody();
    else {
      // 弾力で曲げる（2026-12-22）：本体を別紙（この実寸のキャンバス）に描いて、縦の帯に分けて貼る。
      //   帯ごとのずれは、高さ比 u（根もと 0・先端 1）の 2 乗に比例（先端ほど大きくたわむ）。枝管・首は根もとなので、曲げない（上の方で描き済み）
      const rx = tx - 210, ry = ty - 180, rw = tubeW + 420, rh = tubeH + 200;
      const cv = this.flexCv ?? (this.flexCv = document.createElement('canvas'));
      if (cv.width !== Math.ceil(rw) || cv.height !== Math.ceil(rh)) { cv.width = Math.ceil(rw); cv.height = Math.ceil(rh); }
      const oc = cv.getContext('2d');
      oc.setTransform(1, 0, 0, 1, 0, 0);
      oc.clearRect(0, 0, cv.width, cv.height);
      oc.translate(-rx, -ry);
      g = oc;
      tubeBody();
      g = g0;
      const N = 24;
      for (let i = 0; i < N; i++) {
        const y0 = ry + (rh * i) / N;
        const y1 = ry + (rh * (i + 1)) / N + 0.75;
        const u = Math.max(0, Math.min(1, (ty + tubeH - (y0 + y1) / 2) / tubeH));
        g.save();
        g.beginPath();
        g.rect(rx - 24, y0, rw + 48, y1 - y0);
        g.clip();
        g.drawImage(cv, rx + flexX * u * u, ry + flexTip * u * u);
        g.restore();
      }
    }
    // 胸が管をはさんでいるあいだ（this.pinchK。main.js が入れる）：名前と倍率は、胸に隠れるので薄くして、倍率は、演出のあとに drawMulAt で、谷間の上に描く
    g.globalAlpha *= Math.max(0, 1 - (this.pinchK || 0) * 1.5);
    // 名前（2026-12-09）：何のゲージか分かるように、管の上に小さく
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.lineJoin = 'round';
    g.font = `bold 12px ${font}`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    g.strokeText('経験値の濃さ', tx - 2, ty - 4);
    g.fillStyle = '#f3d6e6';
    g.fillText('経験値の濃さ', tx - 2, ty - 4);
    // 倍率（管の右、液面の高さに）
    const nx = tx + tubeW + 8;
    const ny = Math.max(ty + 10, Math.min(ty + tubeH - 10, inner.y + inner.h - fh));
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = `bold 17px ${font}`;
    g.lineWidth = 3.5;
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    const t = `×${mul.toFixed(2)}`;
    g.strokeText(t, nx, ny);
    g.fillStyle = layerColor(layer)[0];
    g.fillText(t, nx, ny);
    // 溶けたウェブの数（2026-12-15）：次の絶頂で、いっしょに吸われる
    const wn = Math.round(this.webMix || 0);
    if (wn > 0) {
      g.font = `bold 12px ${font}`;
      g.lineWidth = 3;
      const wt = `ウェブ −${wn}`;
      const wy = ny + 17;
      g.strokeText(wt, nx + 12, wy);
      g.fillStyle = '#9fe3ff';
      g.fillText(wt, nx + 12, wy);
      g.fillStyle = '#e9fbff';
      g.strokeStyle = '#4fb8e8';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(nx + 4, wy, 3.6, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.strokeStyle = 'rgba(0,0,0,0.85)';
    }
    // 「+N」
    g.font = `bold 13px ${font}`;
    g.lineWidth = 3;
    for (const p of this.pops) {
      g.globalAlpha = Math.max(0, 1 - p.t / 1.2);
      if (p.spurt) {   // ぴゅっ：管の口の右上
        g.save();
        g.font = `900 ${p.big ? 26 : 18}px ${font}`;
        const px = tx + tubeW + 10 + p.t * 12;   // 管の口の右（名前に重ならないように）
        const py = ty + 14 - p.t * 18;
        g.strokeText(p.text, px, py);
        g.fillStyle = p.color;
        g.fillText(p.text, px, py);
        g.restore();
        continue;
      }
      const py = ny - 18 - p.t * 26;
      g.strokeText(p.text, nx, py);
      g.fillStyle = p.color;
      g.fillText(p.text, nx, py);
    }
    g.restore();
  }
}

/** 濃さの管を搾る部位（ui/squeezeParts.js の絵。press：噴き出す瞬間に、ぎゅっ） */
DensityGauge.prototype.drawPart = function drawPart(g, tx, ty, tubeW, tubeH) {
  const P = this.part;
  const k = Math.max(0, Math.min(1, P.t / PART_IN, 1 + P.left / 0.3));
  if (k <= 0) return;
  const H = tubeH * 0.8;
  const o = { cx: tx + tubeW / 2, cy: ty + tubeH / 2 + tubeH * 0.06, top: ty + tubeH * 0.1, H, gw: tubeW, press: Math.min(1, 0.3 + 0.7 * this.squeeze), k, color: P.color, t: P.t };
  g.save();
  g.globalAlpha = k;
  if (P.part === 'tail' && P.tj) { drawTailSuck(g, P.tj, { cx: tx + tubeW / 2, top: ty, w: tubeW, h: tubeH, low: true, surf: ty + 3, suckCol: '#fff0f7' }, o.press, k); g.restore(); return; }   // 2026-12-17：管の口から、白い中身を吸い上げる
  if (P.part === 'bust' || P.part === 'hip') drawPinchPair(g, P.part, o);
  else if (P.part === 'mouth') drawLips(g, o);
  else if (P.part === 'foot') drawFeet(g, o);
  else { drawHandBack(g, o); drawHandFront(g, o); }
  g.restore();
};

/** 先端のふくらみ（片側。管の太さに比例して、少しだけ） */
export function tubeBulge(w) {
  return Math.max(2, w * 0.13);
}

/** 先端のふくらみの高さ。2026-12-17：管が太くなっても、頭の形（太さとの比）は変えない（前は長さの 2 割で頭打ちになり、太い管で頭がつぶれていた） */
function bulbH(w, h, b) {
  return Math.min(h * 0.42, (w / 2 + b) * 1.75);
}

/**
 * 管の形（2026-12-16）：まっすぐな胴の上に、少しふくらんだ丸い頭。頭の下は、なめらかにすぼまって胴へ（b：片側のふくらみ）
 */
export function tubePath(g, x, y, w, h, r, b) {
  const bot = y + h;
  const cx = x + w / 2;
  const bh = bulbH(w, h, b);
  const L = x - b;
  const R = x + w + b;
  const hw = w / 2 + b;
  const mid = y + bh * 0.52;   // いちばん太いところ（ここまでは、丸い頭）
  const neck = y + bh;          // 胴へもどるところ
  const k = hw * 0.56;
  const ky = (mid - y) * 0.56;
  g.moveTo(x, bot - r);
  g.lineTo(x, neck + bh * 0.25);
  g.bezierCurveTo(x, neck - bh * 0.12, L, neck - bh * 0.22, L, mid);
  g.bezierCurveTo(L, mid - ky, cx - k, y, cx, y);
  g.bezierCurveTo(cx + k, y, R, mid - ky, R, mid);
  g.bezierCurveTo(R, neck - bh * 0.22, x + w, neck - bh * 0.12, x + w, neck + bh * 0.25);
  g.lineTo(x + w, bot - r);
  g.quadraticCurveTo(x + w, bot, x + w - r, bot);
  g.lineTo(x + r, bot);
  g.quadraticCurveTo(x, bot, x, bot - r);
  g.closePath();
}

/** その高さでの、管の半分の太さ（先端のふくらみ込み。指わっかなどが使う） */
export function tubeHalfAt(x, y, w, h, b, yy) {
  const bh = bulbH(w, h, b);
  const u = (yy - (y + bh * 0.52)) / (bh * 0.6);
  return w / 2 + b * Math.max(0, 1 - u * u);
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}
