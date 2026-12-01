// File: src/ui/viewZoom.js
// 2026-12-01：画面の寄り（ワールドだけ。HUD は寄らない）。限界（combat.limitOn）のあいだ、主人公を中心に少し寄る。
//   k：倍率（1 で寄っていない）・cx, cy：寄る中心（画面の論理座標）
//   ワールドを描くところ（dungeonView.draw・battleFx.drawWorld）は transform を、ワールド → 画面は apply を、
//   画面 → ワールド（マウスのマス・絵の位置）は invert を通す
export const viewZoom = {
  k: 1,
  cx: 0,
  cy: 0,
  /** 寄っていない画面の座標 → 寄った画面の座標 */
  apply(p) {
    if (this.k === 1) return p;
    return { ...p, x: (p.x - this.cx) * this.k + this.cx, y: (p.y - this.cy) * this.k + this.cy };
  },
  /** 寄った画面の座標 → 寄っていない画面の座標 */
  invert(p) {
    if (this.k === 1) return p;
    return { ...p, x: (p.x - this.cx) / this.k + this.cx, y: (p.y - this.cy) / this.k + this.cy };
  },
  /** 描く前に、寄りを掛ける（g.save() のあと） */
  transform(g) {
    if (this.k === 1) return;
    g.translate(this.cx, this.cy);
    g.scale(this.k, this.k);
    g.translate(-this.cx, -this.cy);
  },
  /** 毎フレーム：目標の倍率へ、なめらかに。center は寄る中心（寄っていない画面の座標） */
  update(target, center, dt) {
    const a = 1 - Math.exp(-3 * Math.max(0, dt));
    this.k += (target - this.k) * a;
    if (Math.abs(this.k - target) < 0.0005) this.k = target;
    if (center) { this.cx += (center.x - this.cx) * (this.k === 1 ? 1 : a); this.cy += (center.y - this.cy) * (this.k === 1 ? 1 : a); }
  }
};
