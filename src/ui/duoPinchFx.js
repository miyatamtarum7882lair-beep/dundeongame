// File: src/ui/duoPinchFx.js
// ふたりはさみの管の演出（2026-12-23 復活・作り直し。旧版は 2026-12-21 に消された。しくみは battle/combatGirlCombo.js の duoPinch が生きていて、
//   'duoPinch' イベント（on／rub／off）を出す。ここは、その見た目だけを受け持つ。docs/fx/generic-pinch-prompts.md）
//   濃さの管（ui/densityGauge.js の管）を、組の 2 人のチャームポイントが左右からはさみ、ターンごとに、こする。
//   絵：左右が同じ部位で、寄せた形（_muni）があれば、その 1 枚を管のまん中に。無ければ、単体を左右に（子ごと pinch_<子>_<部位> → 汎用 pinch_any_<部位>）。
//     どちらも無ければ、搾り取りの部位絵（ui/squeezeParts.js のコード絵）で代用する。管の先に回る子（tip）は、口なら tip_<子> の絵か くちびる、
//     足・お尻なら踏みつけの形で、管の先に添える。管そのものは動かさない（動くのは部位だけ。2026-12-23 のユーザーの決め）
import { fxImg, drawFxBox } from './fxImages.js';
import { drawPinchPair, drawFeet, drawLips, drawHandFront, drawStomp } from './squeezeParts.js';
import { clamp01 } from '../core/util.js';

const MUNI_PARTS = new Set(['bust', 'hip']);   // 寄せた形（_muni）がある部位

/** 寄せた形の絵（子ごと → 汎用）。部位が胸・お尻のときだけ */
function muniFor(slot) {
  if (!slot || !MUNI_PARTS.has(slot.part)) return null;
  return fxImg(`pinch_${slot.id}_${slot.part}_muni`) || fxImg(`pinch_any_${slot.part}_muni`);
}

/** 単体の絵（子ごと → 汎用）。足は _side の名前で届いている */
function singleFor(slot) {
  if (!slot) return null;
  return fxImg(`pinch_${slot.id}_${slot.part}`) || fxImg(`pinch_any_${slot.part}`) || (slot.part === 'foot' ? fxImg(`pinch_any_foot_side`) || fxImg(`pinch_${slot.id}_foot_side`) : null);
}

export class DuoPinchFx {
  constructor() {
    this.on = false;
    this.k = 0;            // 出入り 0〜1
    this.left = null;
    this.right = null;
    this.tip = null;
    this.mode = 'alt';
    this.name = '';
    this.turnsLeft = 0;
    this.pressT = 9;       // 最後の rub からの秒（拍の押しこみ）
    this.phase = 0;        // こすりの位相
    this.gain = 0;         // 直近の rub の濃さ（小さな札に出す）
  }

  /** combat の 'duoPinch' イベント */
  event(ev) {
    if (!ev) return;
    if (ev.phase === 'on') {
      this.left = ev.left ?? null;
      this.right = ev.right ?? null;
      this.tip = ev.tip ?? null;
      this.mode = ev.mode ?? 'alt';
      this.name = ev.name ?? '';
      this.turnsLeft = ev.turns ?? 0;
      this.pressT = 0.4;   // 始まりも、軽く押す
      this.on = true;
    } else if (ev.phase === 'rub') {
      this.pressT = 0;
      this.turnsLeft = ev.left ?? this.turnsLeft;
      this.gain = ev.gain ?? 0;
    } else if (ev.phase === 'off') {
      this.on = false;
    }
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.left = this.right = this.tip = null;
  }

  active() { return this.on || this.k > 0.01; }

  update(dt) {
    if (!(dt > 0)) return;
    this.k = Math.max(0, Math.min(1, this.k + (this.on ? dt * 2.4 : -dt * 2.8)));
    if (!this.on && this.k <= 0) { this.left = this.right = this.tip = null; return; }
    this.pressT += dt;
    this.phase += dt * (Math.PI * 2 / 1.3);   // こすりの周期は、胸の演出とおなじ 1.3 秒
  }

  /** 押しこみ 0〜1：rub の拍（速く入って、ゆっくり戻る）＋ 周期の小さなうねり */
  press() {
    const t = this.pressT;
    const pulse = t < 0.14 ? t / 0.14 : Math.exp(-(t - 0.14) * 2.6);
    const wave = 0.5 + 0.5 * Math.sin(this.phase);
    return clamp01(pulse * 0.85 + wave * 0.18) * this.k;
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{x:number,y:number,w:number,h:number}} tube  densityGauge.tube（管の場所）
   */
  draw(g, tube) {
    if (this.k <= 0.01 || !tube || !this.left) return;
    const cx = tube.x + tube.w / 2;
    const top = tube.y;
    const H = tube.h;
    const k = this.k;
    const p = this.press();
    const slide = Math.sin(this.phase) * H * 0.045 * k;   // こすりの上下（管は動かさず、部位だけが滑る）
    const pairIm = this.left.part === this.right?.part ? (muniFor(this.left) || muniFor(this.right)) : null;
    g.save();
    if (pairIm) {
      // 寄せた形 1 枚：管のまん中に。管の先（頭）は、絵の上のふちから、少しのぞく
      const drawH = H * 1.02 * (0.94 + 0.06 * k);
      const drawW = drawH * (pairIm.w / pairIm.h);
      const cy = top + H * 0.60 + slide;   // 絵の上のふちは、管の先（頭）より下に。先は、谷間の上にのぞく
      g.save();
      g.translate(cx, cy + drawH * 0.30);
      g.scale(1 + 0.03 * p, 1 - 0.025 * p);
      g.translate(-cx, -(cy + drawH * 0.30));
      g.globalAlpha *= k;
      g.drawImage(pairIm.im, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
      g.restore();
    } else {
      this.drawSide(g, this.left, -1, { cx, top, H, tube, k, p, slide });
      if (this.right && this.right !== this.left) this.drawSide(g, this.right, 1, { cx, top, H, tube, k, p, slide: this.mode === 'alt' ? -slide : slide });
    }
    if (this.tip) this.drawTip(g, this.tip, { cx, top, H, tube, k, p });
    g.restore();
  }

  /** 片がわ（単体の絵 → コード絵の順で代用） */
  drawSide(g, slot, side, A) {
    if (!slot) return;
    const { cx, top, H, tube, k, p, slide } = A;
    const im = singleFor(slot);
    const cy = top + H * 0.52 + slide;
    if (im) {
      // 絵の中身（box）の右の端（平らな側）を、管のふちに合わせる。右がわは、裏返して同じ形に描く
      g.save();
      g.globalAlpha *= k;
      g.translate(cx, cy);
      if (side > 0) g.scale(-1, 1);
      drawFxBox(g, im, -tube.w * 0.05 - p * tube.w * 0.3, 0, H * 1.0 * (0.94 + 0.06 * k), 1, 0.5);
      g.restore();
      return;
    }
    // コード絵での代用（搾り取りの部位絵）
    const o = { cx, cy: top + H * 0.5 + slide, H: H * 1.0, gw: tube.w, press: p, k, only: side, color: slot.color ?? '#ff6fb8', t: this.phase / 6 };
    if (slot.part === 'bust' || slot.part === 'hip') drawPinchPair(g, slot.part, o);
    else if (slot.part === 'foot') drawFeet(g, { ...o, H: H * 0.8, only: undefined });
    else if (slot.part === 'hand') drawHandFront(g, { ...o, H: H * 0.8 });
  }

  /** 管の先に回る子 */
  drawTip(g, slot, A) {
    const { cx, top, H, tube, k, p } = A;
    if (slot.part === 'mouth') {
      const im = fxImg(`tip_${slot.id}_suck`) || fxImg(`tip_${slot.id}`);
      if (im) {
        const drawH = tube.w * 2.4 * (0.9 + 0.1 * k);
        const drawW = drawH * (im.w / im.h);
        g.save();
        g.globalAlpha *= k;
        g.drawImage(im.im, cx - drawW / 2, top - drawH * 0.55 + p * 3, drawW, drawH);
        g.restore();
      } else {
        drawLips(g, { cx, top: top + 2, gw: tube.w, press: p, k, H });
      }
    } else if (slot.part === 'foot' || slot.part === 'hip') {
      drawStomp(g, slot.part, { cx, top: top + H * 0.02, H: H * 0.8, press: p, k, t: this.phase / 6 });
    }
  }
}
