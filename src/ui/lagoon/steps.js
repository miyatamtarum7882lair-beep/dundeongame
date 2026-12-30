// File: src/ui/lagoon/steps.js
// 水の都の石段と、段々の滝（2026-12-30。地面の形は ui/landProfile.js）
//   床の絵は、真上から見た 1 枚の絵。石段の行では、その絵の細い帯（蹴上げ。riserTops から RISER px）が、立った面に引き伸ばされて貼られる
//   だから、ここで描くのは「踏み面」と「立った面の帯」だけ。帯は縦に 2.5 倍ほど伸びるので、縦の線だけで描く
//   陸のマスは石段（下の床の色に合わせる）・水のマスは滝。まだ見ていない所の水も、段々に落ちる（そうしないと、坂に水が張りついて見える）
import { DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { gpuCache } from '../gpuReset.js';
import { decoHeart } from '../drawKit.js';
import { box, fade } from '../relief/paintKit.js';
import { RISER, riserTops, stepRow } from '../landProfile.js';
import { decoOf, floorOf } from './where.js';

export { stepRow };

// ---------------------------------------------------------------- 滝
const SPAN = 2;   // 横に 2 マスでくり返す
/** 横にくり返しても切れ目の出ない、やわらかい縦の帯（はばのある水の筋。細かい縦線を並べると、しま模様に見える） */
const strand = (g, W, cx, w, y, h, rgb, a) => {
  for (const x of [cx - W, cx, cx + W]) {
    if (x + w < 0 || x - w > W) continue;
    const q = g.createLinearGradient(x - w, 0, x + w, 0);
    q.addColorStop(0, `rgba(${rgb},0)`); q.addColorStop(0.5, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = q; g.fillRect(x - w, y, w * 2, h);
  }
};
/** 段々の滝：1 マス分の高さ・2 マス分の幅。踏み面は流れる水、立った面は、絹のような白い水 */
const cascade = (T) => art(`lagoon:cascade:${T}`, T * SPAN, T, (g) => {
  const W = T * SPAN, tops = riserTops(T);
  for (let i = 0; i < 14; i++) strand(g, W, hash(i, 1, 640) * W, 4 + 7 * hash(i, 2, 640), 0, T, i % 4 ? '150,178,244' : '244,190,228', (0.10 + 0.12 * hash(i, 3, 640)).toFixed(2));   // 流れの色むら
  for (const [k, t] of tops.entries()) {
    fade(g, 0, t - 10, W, 10, 'rgba(176,198,250,0)', 'rgba(206,222,255,0.5)');   // 落ちる手前の、ふくらんだ水
    fade(g, 0, t, W, RISER, '#a9bcec', '#7f92d2');
    for (let i = 0; i < 16; i++) strand(g, W, hash(i, k, 641) * W, 3 + 6 * hash(i, k, 642), t, RISER, i % 5 ? '240,246,255' : '255,220,240', (0.18 + 0.34 * hash(i, k, 643)).toFixed(2));
    for (let i = 0; i < 5; i++) strand(g, W, hash(i, k, 644) * W, 2.5 + 3 * hash(i, k, 645), t, RISER, '78,92,168', 0.34);   // 水のうすい所
    fade(g, 0, t + RISER, W, 11, 'rgba(226,236,255,0.5)', 'rgba(200,216,255,0)');   // 落ちた所の泡
    for (let i = 0; i < 22; i++) { g.fillStyle = `rgba(255,255,255,${(0.25 + 0.35 * hash(i, k, 646)).toFixed(2)})`; g.beginPath(); g.ellipse(4 + hash(i, k, 647) * (W - 8), t + RISER + 1 + hash(i, k, 648) * 5, 2 + 3 * hash(i, k, 649), 1.3, 0, 0, Math.PI * 2); g.fill(); }
  }
});
/** 流れ落ちる動き：縦のやわらかい筋（すき間は透明） */
const falling = (T) => art(`lagoon:falling:${T}`, T * SPAN, T, (g) => {
  for (let i = 0; i < 34; i++) { const h = 8 + 12 * hash(i, 6, 650); strand(g, T * SPAN, hash(i, 4, 650) * T * SPAN, 1.6 + 2 * hash(i, 7, 650), hash(i, 5, 650) * (T - h), h, i % 5 ? '255,255,255' : '255,214,236', 0.42); }
});
const pats = gpuCache(new Map());
const pattern = (g, id, src) => { let p = pats.get(id); if (!p) pats.set(id, p = g.createPattern(src, 'repeat')); return p; };

/** まだ見ていない所の滝：石段の行に、横いっぱい（床の紙を塗るとき） */
export function cascadeFog(g, map, T, x0, x1, y0, y1) {
  const L = map?.district?.land;
  if (!L || typeof document === 'undefined') return;
  g.fillStyle = pattern(g, 'cascade', cascade(T));
  for (const s of L) { const a = Math.max(y0, s.y * T), b = Math.min(y1, (s.y + s.rows) * T); if (b > a) g.fillRect(x0, a, x1 - x0, b - a); }
}
/** 水のマス 1 つの滝（覚える絵に描く） */
export function paintCascade(g, T, x, y) {
  const n = ((x % SPAN) + SPAN) % SPAN;
  g.drawImage(cascade(T), n * T, 0, T, T, x * T, y * T, T, T);
}
/** 流れ：見えている滝のマス cells（[x, y, …]）の、立った面と、その下の泡の所だけに */
export function cascadeAnim(g, cells, T, time) {
  if (!cells.length || typeof document === 'undefined') return;
  const p = pattern(g, 'falling', falling(T)), tops = riserTops(T);
  g.save();
  g.beginPath();
  for (let k = 0; k < cells.length; k += 2) {
    const x = cells[k], y = cells[k + 1];
    let x1 = x;
    while (k + 2 < cells.length && cells[k + 2] === x1 + 1 && cells[k + 3] === y) { x1++; k += 2; }
    for (const t of tops) g.rect(x * T, y * T + t - 4, (x1 - x + 1) * T, RISER + 12);
  }
  p.setTransform(new DOMMatrix([1, 0, 0, 1, 0, Math.round(time * 68) % T]));   // 1 秒に 1 マス（2026-12-31：前は半分で、滝が止まって見えた）
  g.fillStyle = p;
  g.fill();
  g.restore();
}
/**
 * 滝の、いちばん上：平らな所（最初の立った面の手前）だけに、上の庭の石垣と、横長の水の口を描く。そこから先は、なめらかな滝のまま
 *   前は、石垣とアーチの絵が立った面にまで掛かって、縦に引き伸ばされ、白いくしの歯に見えた（2026-12-31）。kind：1 石垣・3 橋の下
 */
export function paintSpout(g, T, x, y, kind) {
  const lip = riserTops(T)[0] - 1;
  g.drawImage(art(`lagoon:spout:${kind}:${T}`, T, Math.ceil(lip), (c) => {
    if (kind === 3) { box(c, '#d9d2ea', 0, 0, T, 3); fade(c, 0, 3, T, lip - 3, 'rgba(8,8,40,0.8)', 'rgba(8,8,40,0.12)'); return; }
    box(c, '#aea7c9', 0, 0, T, lip); box(c, '#f1ecfa', 0, 0, T, 2); box(c, 'rgba(70,62,112,0.5)', T - 1.2, 2, 1.2, lip - 2);
    c.fillStyle = '#efe9f8'; c.beginPath(); c.roundRect(4, 3.4, T - 9, lip, 6); c.fill();
    c.save(); c.beginPath(); c.roundRect(6.5, 5.4, T - 14, lip, 5); c.clip();
    box(c, '#262a66', 0, 0, T, lip);
    for (let i = 0; i < 9; i++) strand(c, T * 4, 9 + i * ((T - 18) / 8), 3 + 3 * hash(i, 1, 652), 6 + 2 * hash(i, 2, 652), lip, '214,228,255', (0.35 + 0.4 * hash(i, 3, 652)).toFixed(2));
    fade(c, 0, lip - 4, T, 4, 'rgba(222,234,255,0)', 'rgba(222,234,255,0.7)');
    c.restore();
  }), x * T, y * T);
}

// ---------------------------------------------------------------- 石段
/** 下の床ごとの、[立った面, 立った面の下のほう, 踏み面のふち] */
const STONE = ['#938ab4', '#6d658f', '#fbf8ff'];
const KIND = {
  [DECO.MOSS]: ['#8c86a4', '#5d5a7c', '#7fc0a0'], [DECO.PETALS]: ['#8c86a4', '#5d5a7c', '#ffc6dd'],   // 段々の花壇：石の土留めと、こぼれる草花
  [DECO.PARLOR]: ['#a0708e', '#744c6c', '#fff0f7'], [DECO.REDCARPET]: ['#9c3f6b', '#7a2a54', '#ffd9e8'],
  [DECO.BRIDGE]: ['#a49bc6', '#7a719f', '#ffffff'], [DECO.PLANK]: ['#8a6a78', '#5e4658', '#dcc4c4'], [DECO.BOATDECK]: ['#8f7890', '#6a5570', '#fbeef6']
};
/** 石段 1 マス：床の絵の上に、立った面の帯・踏み面のふちの光・その下の影 */
export function paintSteps(g, m, T, x, y, deco) {
  const px = x * T, py = y * T, [face, low, lip] = KIND[deco] ?? STONE, soft = deco === DECO.MOSS || deco === DECO.PETALS;
  if (!KIND[deco]) {   // 切り石の大階段：踏み面は、広い 1 枚の石
    box(g, '#b4adcf', px, py, T, T);
    for (let k = 0; k < 9; k++) box(g, k % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(96,84,146,0.09)', px + hash(x, y, 660 + k) * (T - 10), py + hash(x, y, 670 + k) * (T - 3), 10, 1.4);
  }
  const wall = (dx) => !floorOf(m, x + dx, y) && decoOf(m, x + dx, y) === DECO.NONE;
  for (const [k, t0] of riserTops(T).entries()) {
    const t = py + t0;
    box(g, face, px, t, T, RISER);
    fade(g, px, t + RISER * 0.3, T, RISER * 0.7, 'rgba(0,0,0,0)', low);
    if (deco === DECO.REDCARPET) { box(g, '#e8c66a', px, t + RISER - 1.2, T, 1.2); if (k) decoHeart(g, px + T / 2, t + RISER / 2, 2, '#ffd9e8'); } else if (!soft) for (const q of (k + y) % 2 ? [0.5] : [0.02, 0.98]) box(g, 'rgba(60,50,104,0.55)', px + q * (T - 1.2), t, 1.2, RISER);   // 石のつぎ目
    if (soft) {   // 草花が、段のふちからこぼれる
      for (let i = 0; i < 9; i++) { const a = px + (i + hash(x * 9 + i, y, 680 + k)) * (T / 9); g.fillStyle = i % 2 ? '#5fa488' : '#7cc0a0'; g.beginPath(); g.ellipse(a, t + 0.6, 4.4, 2.2, 0, 0, Math.PI * 2); g.fill(); if (hash(x * 9 + i, y, 690 + k) < (deco === DECO.PETALS ? 0.8 : 0.28)) { g.fillStyle = ['#ffb0d0', '#fff2f8', '#dcc6ff'][i % 3]; g.beginPath(); g.ellipse(a, t + 1, 2.6, 1.5, 0, 0, Math.PI * 2); g.fill(); } }
    } else { box(g, lip, px, t - 4, T, 4); box(g, 'rgba(120,108,164,0.45)', px, t - 5, T, 1); }
    fade(g, px, t + RISER, T, 11, 'rgba(28,20,66,0.46)', 'rgba(28,20,66,0)');
  }
  for (const s of [-1, 1]) if (wall(s)) { const a = s < 0 ? px : px + T - 5; box(g, 'rgba(30,20,66,0.28)', a, py, 5, T); }
}
