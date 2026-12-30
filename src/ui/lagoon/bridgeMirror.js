// File: src/ui/lagoon/bridgeMirror.js
// 橋が、手前の水に映る（2026-12-31）：さかさの橋げた → 板のふち → ハートの手すり。横に細かく切って少しずつずらし、下ほどうすく
//   橋のすぐ手前（南）の水のマスの、覚える絵に 1 回だけ描く（ui/lagoon/shore.js の paintLagoonWater）。上を、さざ波が流れるので、ゆれて見える
import { art } from '../dungeonRealism.js';
import { box } from '../relief/paintKit.js';
import { rail } from './props.js';

const FROM = 21, LEG = 9, EDGE = 7, BAND = 3;   // 映りはじめ（橋げたの足もと）・橋げた・板のふちの高さ、ゆれの 1 すじの太さ（px）
/** さかさの橋（ゆらす前） */
const flip = (T) => art(`lagoon:bridgeFlip:${T}`, T, T - FROM, (g) => {
  for (const x of [5, T - 13]) box(g, '#c9c1dd', x, 0, 8, LEG);
  box(g, '#a79fc6', 0, LEG, T, EDGE); box(g, '#f6f2fd', 0, LEG + EDGE - 1.6, T, 1.6);
  const im = rail(T);
  g.save(); g.translate(0, LEG + EDGE + im.height); g.scale(1, -1); g.drawImage(im, 0, 0); g.restore();
});
const mirror = (T) => art(`lagoon:bridgeMirror:${T}`, T, T - FROM, (g) => {
  const im = flip(T), H = im.height;
  for (let y = 0; y < H; y += BAND) {
    const t = y / H, dx = Math.sin(y * 0.55) * (0.6 + 1.8 * t);
    g.globalAlpha = 0.44 * (1 - 0.62 * t) * (0.82 + 0.18 * Math.sin(y * 0.9 + 1));
    for (const o of [-T, 0, T]) g.drawImage(im, 0, y, T, Math.min(BAND - 0.4, H - y), dx + o, y, T, Math.min(BAND - 0.4, H - y));   // となりのマスと、つながるように
  }
});
/** (px, py)：水のマスの左上 */
export function bridgeMirror(g, T, px, py) { g.drawImage(mirror(T), px, py + FROM); }
