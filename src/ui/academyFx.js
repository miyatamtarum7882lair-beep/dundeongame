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
import { CleavageDrips, lastBust } from './tubeBust.js';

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
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };

export class AcademyFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.fx = Object.fromEntries(Object.entries(MAKE).map(([k, make]) => [k, make({ font })]));
    this.drips = new CleavageDrips();   // 胸で管をはさんでいるあいだに絶頂した：谷間に、雫が残って、たれる（2026-12-20（12））
    this.wasClimax = false;
    this.dripStamp = -1;
  }

  /** いま、絶頂の最中か（main.js が、毎コマ知らせる）。始まった瞬間に、胸が管をはさんでいれば、谷間に雫を残す */
  climax(on) {
    if (on && !this.wasClimax && this.tubePinched()) this.drips.splash(6);
    this.wasClimax = Boolean(on);
  }

  /** combat の 'aca' */
  event(ev) {
    if (!ev) return;
    if (ev.clear) { this.clear(); return; }
    this.fx[ev.key]?.event(ev);
  }

  clear() {
    for (const f of Object.values(this.fx)) f.clear();
    this.drips.clear();
    this.wasClimax = false;
  }

  update(dt) {
    for (const f of Object.values(this.fx)) f.update(dt);
    this.drips.update(dt);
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
