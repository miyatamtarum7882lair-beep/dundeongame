// File: src/ui/academyFx.js
// サキュバス学園の子（2026-12-18。docs/academy/design.md）の HUD の演出の、まとめ役。
//   combat の 'aca'（{ key, phase, ... }。battle/combatAcademy.js）を、その子の演出へ配る。main.js は、ここだけを呼ぶ：
//     event・update・clear／labelKeys（管の上の右に積む札）／tubeSwing（管の揺れ）／squash（オーブの伸び縮み）／
//     drawBack（レベルのオーブの後ろ）・drawOverLevel（レベルのオーブのあと・EXP の札の前）・draw（いちばん前）
//   演出は、どれも、ゲージ・オーブの上に直接描く（別の窓や一枚絵にしない）。画面は揺らさない・点滅させない・主人公は覆わない。
//   新しい子を足すとき：ui/<子>Fx.js を作って、下の MAKE に 1 行足す
//     その演出に drawBack（レベルのオーブの後ろ）・drawFront（レベルのオーブのあと）・squash・drawLabel があれば、ここから呼ばれる
import { HipSwayFx } from './hipSwayFx.js';
import { BrushCrestFx } from './brushCrestFx.js';
import { CleavageFx } from './cleavageFx.js';
import { KissSuckFx } from './kissSuckFx.js';
import { ToePickFx } from './toePickFx.js';
import { PadlockFx } from './padlockFx.js';
import { HeartHandsFx } from './heartHandsFx.js';
import { HipDropFx } from './hipDropFx.js';
import { LickUpFx } from './lickUpFx.js';
import { CandyFx } from './candyFx.js';
import { StockingFx } from './stockingFx.js';
import { FlickFx } from './flickFx.js';
import { FanServiceFx } from './fanServiceFx.js';
import { BustPressFx } from './bustPressFx.js';
import { PafuFx } from './pafuFx.js';
import { ThighPinchFx } from './thighPinchFx.js';
import { HeartbeatFx } from './heartbeatFx.js';
import { StringPullFx } from './stringPullFx.js';
import { BustScaleFx } from './bustScaleFx.js';
import { LoosenFx } from './loosenFx.js';
import { BosomFx } from './bosomFx.js';
import { ThighClampFx } from './thighClampFx.js';
import { LiftFx } from './liftFx.js';
import { CleavageDrips, lastBust, climaxPinch } from './tubeBust.js';

// key（しくみ）→ 演出。並びは、札を積む順
const MAKE = {
  hipSway: (o) => new HipSwayFx(o),
  crest: (o) => new BrushCrestFx(o),
  cleavage: (o) => new CleavageFx(o),
  kissMark: (o) => new KissSuckFx(o),
  toePick: (o) => new ToePickFx(o),
  padlock: (o) => new PadlockFx(o),
  // 2 回目（2026-12-19）
  heartHands: (o) => new HeartHandsFx(o),
  hipDrop: (o) => new HipDropFx(o),
  lickUp: (o) => new LickUpFx(o),
  candy: (o) => new CandyFx(o),
  stocking: (o) => new StockingFx(o),
  flick: (o) => new FlickFx(o),
  // 3 回目（2026-12-19）
  fanService: (o) => new FanServiceFx(o),
  bustPress: (o) => new BustPressFx(o),
  pafu: (o) => new PafuFx(o),
  thighPinch: (o) => new ThighPinchFx(o),
  heartbeat: (o) => new HeartbeatFx(o),
  stringPull: (o) => new StringPullFx(o),
  // 4 回目（2026-12-19）
  scale: (o) => new BustScaleFx(o),
  loosen: (o) => new LoosenFx(o),
  bosom: (o) => new BosomFx(o),
  thighClamp: (o) => new ThighClampFx(o),
  lift: (o) => new LiftFx(o)
};
export const ACADEMY_FX_KEYS = Object.keys(MAKE);
// 管に付く演出（管が揺れたら、いっしょに揺れる）
const ON_TUBE = new Set(['crest', 'padlock', 'heartHands', 'lickUp', 'stringPull', 'thighClamp']);
// 胸で管をはさむ演出（管の弾力の元）
/** 管の先の弾み（2026-12-23：ユーザーの指示でオフ。管は、まっすぐ固定して見せる。計算と、はじく処理は残してある） */
const TUBE_FLEX_ON = false;
const PINCH_KEYS = ['bustPress', 'pafu', 'cleavage', 'scale'];
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };

export class AcademyFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.fx = Object.fromEntries(Object.entries(MAKE).map(([k, make]) => [k, make({ font })]));
    this.drips = new CleavageDrips();   // 胸で管をはさんでいるあいだに絶頂した：谷間に、雫が残って、たれる（2026-12-20（12））
    this.wasClimax = false;
    this.dripStamp = -1;
    this.flex = { x: 0, vx: 0, tip: 0, vtip: 0 };   // 管の弾力（2026-12-22）：先端の横ずれ・縦ずれと、その速さ
  }

  /** いま、絶頂の最中か（main.js が、毎コマ知らせる）。始まった瞬間に、胸が管をはさんでいれば、谷間に雫を残す */
  climax(on) {
    if (on && !this.wasClimax && this.tubePinched()) this.drips.splash(9, true);   // 絶頂の拍は、筋を長く・多く（2026-12-23）
    this.climaxOn = on;   // 絶頂のあいだ、はさむ力の上乗せ（tubeBust の climaxPinch。update で出し入れ）
    this.wasClimax = Boolean(on);
  }

  /** combat の 'aca' */
  event(ev) {
    if (!ev) return;
    if (ev.clear) { this.clear(); return; }
    this.fx[ev.key]?.event(ev);
    if (TUBE_FLEX_ON && PINCH_KEYS.includes(ev.key)) {   // こすられる拍：管の先を、はじく（2026-12-22）
      this.flex.vtip += 9;
      if (ev.which === 'web') this.flex.vx += 14;
      else if (ev.which === 'level') this.flex.vx -= 14;
    }
  }

  clear() {
    for (const f of Object.values(this.fx)) f.clear();
    this.drips.clear();
    this.wasClimax = false;
    this.flex.x = 0; this.flex.vx = 0; this.flex.tip = 0; this.flex.vtip = 0;
  }

  update(dt) {
    for (const f of Object.values(this.fx)) f.update(dt);
    this.drips.update(dt);
    // 2026-12-23：絶頂のあいだ、はさむ力が一段強まる（入りは速く、戻りは 1 秒ほどかけて）
    const target = this.climaxOn && this.tubePinched() ? 1 : 0;
    climaxPinch.v += (target - climaxPinch.v) * (1 - Math.exp(-dt * (target ? 5 : 1.1)));
    if (Math.abs(climaxPinch.v) < 0.002 && !target) climaxPinch.v = 0;
    this.updateFlex(dt);
  }

  /**
   * 管の弾力（2026-12-22）：胸が管をはさんでいるあいだ、各演出の ChestSway の遅れ（Jiggle の lag）と波から、
   *   管の先の目標のずれを合成し、ばね（k 120・c は横 4.2／縦 5.0。減衰比 約 0.2）で追う。拍ごとに行きすぎて、2〜3 回ゆれて静まる。
   *   演出が終われば目標は 0 に戻り、ゆれながら静まる。横ずれは最大 ±10px・縦ずれは最大 ±6px に抑える
   */
  updateFlex(dt) {
    if (!(dt > 0)) return;
    const F = this.flex;
    let gx = 0, gy = 0, any = false;
    for (const key of PINCH_KEYS) {
      const f = this.fx[key];
      if (!f?.pinching?.() || !f.sway) continue;
      any = true;
      const env = f.sway.stroke?.a ?? 1;
      const lagL = f.sway.jig.out[0]?.dy ?? 0;
      const lagR = f.sway.jig.out[1]?.dy ?? 0;
      gx += ((f.sway.wave(1) - f.sway.wave(-1)) * 1.1 + (lagR - lagL) * 0.12) * env;
      gy += ((lagL + lagR) / 2) * env;
    }
    const tx = any ? Math.max(-10, Math.min(10, gx)) : 0;
    const ty = any ? Math.max(-5, Math.min(5, gy * 0.18)) : 0;   // 胸の遅れのうち、管へ伝わるのは一部だけ
    const n = Math.max(1, Math.ceil(dt / 0.012));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      F.vx += (120 * (tx - F.x) - 4.2 * F.vx) * h;
      F.x += F.vx * h;
      F.vtip += (120 * (ty - F.tip) - 5.0 * F.vtip) * h;   // 縦は、横より少しだけ早く静まる
      F.tip += F.vtip * h;
    }
    if (!Number.isFinite(F.x) || !Number.isFinite(F.tip)) { F.x = 0; F.vx = 0; F.tip = 0; F.vtip = 0; return; }
    F.x = Math.max(-12, Math.min(12, F.x));
    F.tip = Math.max(-8, Math.min(8, F.tip));
  }

  /** 管の先の弾み（main.js が densityGauge.draw へ渡す）。{ x：先端の横ずれ px・tip：先端の縦ずれ px（＋で下） } */
  tubeFlex() {
    return TUBE_FLEX_ON ? { x: this.flex.x, tip: this.flex.tip } : { x: 0, tip: 0 };
  }

  active() {
    return Object.values(this.fx).some((f) => f.active());
  }

  /** 札を出している演出（main.js が、管の上の右に、上から順に積む） */
  labelKeys() {
    return ACADEMY_FX_KEYS.filter((k) => this.fx[k].labelOn?.());
  }

  /** 管の揺れ（腰振りの舞姫。ラジアン。底が支点） */
  tubeSwing() {
    return this.fx.hipSway.tubeSwing();
  }

  /** 胸が、濃さの管をはさんでいる（乳圧・ぱふぱふ・谷間・天秤）。main.js が、そのあいだ、管を小さくする */
  tubePinched() {
    return Object.values(this.fx).some((f) => f.pinching?.());
  }

  /** いま管をはさんでいる子の、絵の名前（press・pafu・cleavage・scale。いなければ null）。包みこみの深さ（PINCH_SHOW_BY_NAME）に使う */
  pinchArtName() {
    for (const [key, f] of Object.entries(this.fx)) if (f.pinching?.()) return key === 'bustPress' ? 'press' : key;
    return null;
  }

  /** オーブの伸び縮み・ずれ（which：'level'・'web'）：演出ぜんぶを掛け合わせる */
  squash(which) {
    const out = { ...ONE };
    for (const f of Object.values(this.fx)) {
      const q = f.squash?.(which);
      if (!q) continue;
      out.sx *= q.sx ?? 1;
      out.sy *= q.sy ?? 1;
      out.dx += q.dx ?? 0;
      out.dy += q.dy ?? 0;
    }
    return out;
  }

  /** レベルのオーブの後ろ（オーブを描く前に）：谷間の肌・口のまわりの肌 */
  drawBack(g, A) {
    for (const f of Object.values(this.fx)) f.drawBack?.(g, A);
  }

  /** レベルのオーブのあと・EXP の札の前（ui/levelHud.js の afterOrb から）：谷間の胸・オーブをくわえた くちびる */
  drawOverLevel(g, A) {
    for (const f of Object.values(this.fx)) f.drawFront?.(g, A);
  }

  /**
   * いちばん前。
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: object, surfY?: number, level: object, web: object, join?: object, exp?: { x: number, y: number }, fall?: { hearts: object[], level: number }, labelLeft?: number, labelYs?: Record<string, number> }} A
   *   exp：EXP の札のまん中（ファンサ・心音）。fall：堕ち度のハートの場所と、いまの段（心音）
   */
  draw(g, A) {
    const swing = this.tubeSwing();
    for (const key of ACADEMY_FX_KEYS) {
      const f = this.fx[key];
      if (!f.active() && !f.labelOn?.()) continue;
      const o = { ...A, labelY: A.labelYs?.[`aca_${key}`] ?? null };
      if (ON_TUBE.has(key) && swing && A.tube) {
        // 管といっしょに揺れる（札は、揺らさない）
        const px = A.tube.x + A.tube.w / 2;
        const py = A.tube.y + A.tube.h;
        g.save();
        g.translate(px, py);
        g.rotate(swing);
        g.translate(-px, -py);
        f.draw(g, { ...o, labelLeft: null, labelY: null });
        g.restore();
        f.drawLabel?.(g, o);
      } else f.draw(g, o);
    }
    // 谷間に残った雫：このコマに、胸が描かれたときだけ（胸が帰ったら、いっしょに消える）
    if (this.drips.length) {
      if (lastBust.stamp !== this.dripStamp && lastBust.shut > 0.5) this.drips.draw(g);
      else if (lastBust.stamp === this.dripStamp) this.drips.clear();
      this.dripStamp = lastBust.stamp;
    }
  }
}
