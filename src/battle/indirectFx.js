// File: src/battle/indirectFx.js
// 直接は攻めない技の演出の部品（2026-12-29。combatIndirect.js・combatDomain.js・combatGimmick.js・signature/ground.js が使う）
//   決まり：光は、床と体のまわりだけ（体は覆わない）。揺らさない・点滅させない。床に寝かせる輪は、つぶして（squash）描く
export const PALE = '#ffd6ec', WHITE = '#ffffff';

/** 見えているマスか */
export const seenAt = (c, x, y) => c.exp?.map?.isVisible?.(x, y) !== false;
export const seen = (c, u) => seenAt(c, u.tx, u.ty);

/** 床から立ちのぼる、光の柱（体の後ろに見えるよう、細く・淡く） */
export function pillar(c, tx, ty, color, delay = 0, life = 0.7, { up = 130, width = 44 } = {}) {
  const foot = c.spot(tx, ty);
  c.fx({ type: 'shaft', delay, from: foot, up, color, width, alpha: 0.75, life: life * 1.4 });
  c.fx({ type: 'ring', delay, x: foot.x, y: foot.y, r: 48, squash: 0.45, color, width: 4, alpha: 0.85, life: life * 0.8 });
  c.fx({ type: 'burst', delay, x: foot.x, y: foot.y, shapes: ['dot', 'heart'], colors: [color, WHITE], count: 9, speed: [10, 40], size: [2, 5], life: life + 0.2, gravity: -240, glow: true });
}

/** a から b へ、細い光の糸と、流れるハート */
export function thread(c, a, b, color, delay = 0, life = 0.9) {
  c.fx({ type: 'shaft', delay, from: a, to: b, color, width: 10, alpha: 0.8, fade: 'none', life });
  c.fx({ type: 'flow', delay, from: a, to: b, shapes: ['heart', 'dot'], colors: [color, WHITE, PALE], count: 9, size: [3, 6], life: Math.min(0.6, life), spanSec: 0.25, arc: 14, glow: true });
}

/** 足もとの輪を、外へ順に（squash で床に寝かせる） */
export function ripples(c, at, color, { n = 3, r = 44, step = 34, delay = 0, gap = 0.14, life = 0.7, width = 4 } = {}) {
  for (let i = 0; i < n; i++) c.fx({ type: 'ring', delay: delay + gap * i, x: at.x, y: at.y, r: r + step * i, squash: 0.45, color: i % 2 ? PALE : color, width: Math.max(2, width - i), alpha: Math.max(0.3, 0.8 - 0.14 * i), life });
}

/** 床の一点から、上へ舞い上がる粒（領域の花びら など） */
export function rise(c, tx, ty, color, { delay = 0, shapes = ['petal', 'heart', 'dot'], count = 5, life = 1.2 } = {}) {
  const p = c.spot(tx, ty);
  c.fx({ type: 'burst', delay, x: p.x, y: p.y, shapes, colors: [color, WHITE, PALE], count, speed: [12, 44], size: [3, 7], life, gravity: -90, glow: true });
}
