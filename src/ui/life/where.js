// File: src/ui/life/where.js
// マップの「生きている感じ」の表（data/mapLife.js）の引き方と、描く側が使う数：雲のかげり・布のゆれ・床の映りこみ
//   ここは何も描かない（壁の飾り ui/crypt3d.js や、1 コマの準備 view/frame.js からも取り込めるように、軽くしておく）
import { LIFE } from '../../data/mapLife.js';
import { atmosKeyOf } from '../../data/atmosphere.js';
import { tileHash } from '../mapRealism.js';

const NONE = Object.freeze({});
const cache = new WeakMap();
/** そのマップの行（ステージの共通の上に、マップの行）。under：地下にいるとき */
export function lifeOf(map, under = false) {
  const key = atmosKeyOf(map), all = key && LIFE[key[0]];
  if (!all) return NONE;
  const id = `${key[0]}:${key[1]}`;
  let c = cache.get(map);
  if (!c || c.id !== id) {
    const { under: u0, ...base } = all._ ?? NONE, { under: u1, ...own } = all[key[1]] ?? NONE;
    c = { id, top: { ...base, ...own }, low: { lean: base.lean ?? 0.2, sway: base.sway, ...u0, ...u1 } };
    cache.set(map, c);
  }
  return under ? c.low : c.top;
}

/** 雲のかげり：窓・天窓・月の光の強さの倍率（1 〜 1 − 割合）。ゆっくり弱まって、もどる */
export function cloudK(map, time) {
  const s = lifeOf(map).shade;
  if (!s) return 1;
  const [k, per] = s, t = (time / per) * Math.PI * 2 + tileHash(map.w, map.h, 9721) * 6.283;
  const v = 0.5 + 0.5 * Math.sin(t + 0.9 * Math.sin(t * 0.37 + 1));
  return 1 - k * v * v;
}

/** 壁の布・鎖・蔦の、下のはしのずれ（世界の幅。wind：風の強さで変えるとき） */
export function swayAt(map, x, y, time, k = 1) {
  const s = lifeOf(map).sway;
  if (!s) return 0;
  const t = (time / s[1] + tileHash(x, y, 9711)) * Math.PI * 2;
  return s[0] * k * (0.8 * Math.sin(t) + 0.2 * Math.sin(t * 2.3 + x));
}

/**
 * 磨いた床・ぬれた床の、灯りの映りこみ：床に落ちた灯り（たてより横に長い光）から、手前へ、細くのびる光のすじ。from：lights の、どこから見るか
 *   映る物は、床の面でさかさになる。灯りの足もとから、手前へのびて見える
 */
export function addFloorShine(lights, a) {
  if (!a) return;
  const n = lights.length;
  for (let j = 0; j < n; j++) {
    const L = lights[j];
    if (L.own || !L.ry || L.ry > L.r * 0.75 || L.i < 0.3 || !(L.glow > 0.02)) continue;   // 床の光だまりだけ
    lights.push({ x: L.x, y: L.y + L.ry * 0.35, r: L.r * 0.15, ry: L.ry * 1.05, i: 0, col: L.col, glow: a * Math.min(1, L.i) * 0.8 });
    lights.push({ x: L.x, y: L.y + L.ry * 0.2, r: L.r * 0.06, ry: L.ry * 0.7, i: 0, col: '255,244,238', glow: a * Math.min(1, L.i) * 0.5 });
  }
}
