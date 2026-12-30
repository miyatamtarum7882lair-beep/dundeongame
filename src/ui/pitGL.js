// File: src/ui/pitGL.js
// 地面より低い所（地下室・ほら穴・水路）の床・内側の壁・水面を、GPU の面にためる（2026-12-25。ui/glScene.js）。
//   前は levels3d.drawPitPersp が 2D で、面ごとに切りぬいて細い帯で貼っていた。地下では、1 コマにマス 100 個ほど。
//   見た目は 2D と同じにする（GPU が使えないときは、2D のほうで描く。直すときは、両方を直す）：
//     ・壁：色・陰り・石の目地（または土の絵）を、1 枚の絵に焼いておいて貼る（wallTile）。1 面＝四角 1 つ
//     ・床：覚えた絵（tileSlot）の上に、陰りの色を重ねる
//     ・水面：毎コマ絵を描いて送らない。色の四角と、ゆらめきの絵（1 枚を使い回す）を重ねる
//     ・地上から見るとき：手前の床のふち（画面の高さ）より下は描かない（glClipBelow）
import { glQuad, glSnap, glUnder, glClipBelow } from './glScene.js';
import { gpuCache } from './gpuReset.js';
import { tileHash } from './mapRealism.js';
import { artCache, canvasOf } from './drawKit.js';

const art = artCache();

const colors = new Map();
/** 色の文字（#rgb・#rrggbb・rgb()・rgba()）→ [r, g, b, a]（0〜1） */
export function rgba01(text) {
  let c = colors.get(text);
  if (c) return c;
  const m = /^rgba?\(([^)]+)\)$/.exec(text);
  if (m) {
    const v = m[1].split(',').map(Number);
    c = [v[0] / 255, v[1] / 255, v[2] / 255, v[3] ?? 1];
  } else {
    let h = String(text).replace('#', '');
    if (h.length === 3) h = [...h].map((ch) => ch + ch).join('');
    const n = parseInt(h.slice(0, 6), 16) || 0;
    c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
  }
  colors.set(text, c);
  return c;
}
const tint = (c, a = 1) => [c[0], c[1], c[2], (c[3] ?? 1) * a];
/** 色の文字に、濃さ a を掛けた [r, g, b, a] */
export const tint01 = (text, a = 1) => tint(rgba01(text), a);

const ROW = 22;   // 石積みの 1 段の高さ（levels3d.drawPitPersp の courses と同じ）
/**
 * 穴の内側の壁の絵（幅 T・高さ D。上が地面のふち）：地の色か土の絵 → 陰り → 石の目地・下ほど暗く
 *   k：細かさ（1 か 2。目地の線は、いつも絵の 1 点。近い壁は 2 にして、線が太くならないように）
 */
function wallTile(T, D, { color, base = null, shade, masonry, k = 1 }) {
  const H = Math.round(D);
  const paint = (g) => {
    g.imageSmoothingEnabled = false;
    if (base) g.drawImage(base, 0, 0, T * k, H * k);
    else { g.fillStyle = color; g.fillRect(0, 0, T * k, H * k); }
    if (shade > 0) { g.fillStyle = `rgba(10,0,20,${shade})`; g.fillRect(0, 0, T * k, H * k); }
    if (!masonry) return;
    g.fillStyle = 'rgba(20,6,20,0.32)';
    for (let r = 1; r * ROW < D; r++) g.fillRect(0, Math.round(r * ROW * k), T * k, 1);
    for (let r = 0; r * ROW < D; r++) for (const f of r % 2 ? [0.25, 0.75] : [0.5]) {
      const y0 = r ? Math.round(r * ROW * k) + 1 : 0;
      g.fillRect(Math.round(T * f * k), y0, 1, Math.round(Math.min(D, (r + 1) * ROW) * k) - y0);
    }
    g.fillStyle = 'rgba(255,230,240,0.07)';
    for (let r = 1; r * ROW < D; r++) g.fillRect(0, Math.round((r * ROW - 1.5) * k), T * k, 1);
    const gr = g.createLinearGradient(0, 0, 0, H * k);
    gr.addColorStop(0, 'rgba(10,0,16,0)');
    gr.addColorStop(1, 'rgba(10,0,16,0.28)');
    g.fillStyle = gr;
    g.fillRect(0, 0, T * k, H * k);
  };
  if (!base) return art(`pit:${color}:${shade}:${masonry ? 1 : 0}:${T}:${H}:${k}`, T * k, H * k, paint);
  // 土の絵（meadowCave の caveWallArt）は、絵ごとに焼く
  let by = earth.get(base);
  if (!by) earth.set(base, by = new Map());
  const key = `${shade}:${masonry ? 1 : 0}:${T}:${H}:${k}`;
  let c = by.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = T * k; c.height = H * k;
    paint(c.getContext('2d'));
    by.set(key, c);
  }
  return c;
}
const earth = gpuCache(new Map());

/**
 * 一段低い床 1 マス（引数は levels3d.drawPitPersp と同じ）。ためられたら true
 *   water：水面にする（{ look, x, y, time }。cap の代わり）・over(h, alpha)：床の絵の上に重ねる、動く光（裂け目の底）・alpha：濃さ
 *   rim：手前のふちが、このマスの南のふちから、どれだけ先か（ワールドの量。view/pitRim.js）
 */
export function drawPitGL(P, x0, y0, T, D, { cap = null, water = null, over = null, walls = {}, dim = false, wallCol = '#8a5a78', northCol = '#b0789a', lipCol = 'rgba(255,240,248,0.6)', noClip = false, rim = 0, wallsAlpha = 1, masonry = false, wallArt = null } = {}, alpha = 1) {
  if (!glUnder()) return false;
  const h = -D;
  const x1 = x0 + T, y1 = y0 + T;
  const img = cap ? (cap.img ? cap : glSnap(cap)) : null;
  if (cap && !img) return false;
  const A = P.ground(x0, y0, h), B = P.ground(x1, y0, h), C = P.ground(x1, y1, h), E = P.ground(x0, y1, h);
  if (!noClip) glClipBelow(P.ground(x0, y1 + rim, 0).y);
  if (img) {
    const src = cap.img ?? img, sx = cap.sx ?? 0, sy = cap.sy ?? 0;
    glQuad(src, A, B, C, E, sx, sy, sx + T, sy + T, [1, 1, 1, alpha]);
  }
  if (water) waterGL(P, x0, y0, T, h, water, alpha);
  over?.(h, alpha);
  glQuad(null, A, B, C, E, 0, 0, 0, 0, dim ? [0, 0, 0, 0.55 * alpha] : [20 / 255, 10 / 255, 40 / 255, 0.28 * alpha]);   // 沈んだ床の陰り
  const al = alpha * wallsAlpha;
  const white = [1, 1, 1, al];
  const side = (x) => {
    const a = P.ground(x, y0, 0), b = P.ground(x, y1, 0);
    const w = wallTile(T, D, { color: wallCol, base: wallArt, shade: wallArt ? 0.42 : 0.35, masonry, k: b.s > FINE ? 2 : 1 });
    glQuad(w, a, b, P.ground(x, y1, h), P.ground(x, y0, h), 0, 0, w.width, w.height, white);
  };
  if (walls.w && P.tx > x0) side(x0);
  if (walls.e && P.tx < x1) side(x1);
  if (walls.n) {
    const a = P.ground(x0, y0, 0), b = P.ground(x1, y0, 0);
    const w = wallTile(T, D, { color: northCol, base: wallArt, shade: wallArt ? 0.12 : 0, masonry, k: a.s > FINE ? 2 : 1 });
    glQuad(w, a, b, B, A, 0, 0, w.width, w.height, white);
    const y = a.y + Math.max(1, 1.5 * a.s);
    glQuad(null, { x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y }, { x: a.x, y }, 0, 0, 0, 0, tint(rgba01(lipCol), al));   // ふちの線
  }
  if (!noClip) glClipBelow();
  return true;
}
const FINE = 1.7;   // これより大きく映る壁は、2 倍の細かさの絵で

/**
 * 地下の水面 1 マス（2026-12-31）：濃淡も、光の網も、ワールドの座標で決める。前は、マスごとに同じぼかしと丸い光で、青い敷石が並んで見えた
 *   光の網は、2 枚が別の向きに、ゆっくり流れる
 */
function waterGL(P, x0, y0, T, h, { look, x, y, time }, alpha) {
  const wc = (look.waterCap ?? ['#2c3a6e', '#33306a', '#241c4c']).map((v) => tint(rgba01(v), alpha));
  const deep = (X, Y) => {   // その角の色（明るい → 暗い）
    const v = Math.max(0, Math.min(1, 0.5 + 0.28 * Math.sin(X * 0.53 + Y * 0.31 + time * 0.22) + 0.22 * Math.sin(Y * 0.71 - X * 0.19 - time * 0.17))) * 2;
    const k = v < 1 ? 0 : 1, f = v - k;
    return wc[k].map((c, i) => c + (wc[k + 1][i] - c) * f);
  };
  const A = P.ground(x0, y0, h), B = P.ground(x0 + T, y0, h), C = P.ground(x0 + T, y0 + T, h), E = P.ground(x0, y0 + T, h);
  glQuad(null, A, B, C, E, 0, 0, 0, 0, [deep(x, y), deep(x + 1, y), deep(x + 1, y + 1), deep(x, y + 1)]);
  const web = causticWeb(look);
  for (const [sx, sy, a] of [[5.4, 2.6, 0.3], [-3.6, 3.4, 0.2]]) {
    const u = wrap(x * CELL + time * sx, WEB), v = wrap(y * CELL + time * sy, WEB);
    glQuad(web, A, B, C, E, u, v, u + CELL, v + CELL, [1, 1, 1, a * alpha]);
  }
}
const CELL = 64, WEB = 256;   // 光の網：1 マスのドット・1 回りの長さ（4 マス）
const wrap = (v, n) => ((v % n) + n) % n;
/** 水底の光の網：細胞のような、明るい線の網目（くり返しの絵。はしの 1 マスぶんは、はじめの所のつづき） */
function causticWeb(look) {
  const col = (look.caustic ?? '170,200,255').split(',').map(Number);
  return art(`web:${col}`, WEB + CELL, WEB + CELL, (g) => {
    const S = (WEB + CELL) / 2, N = 7, step = WEB / 2 / N, c = canvasOf(S, S), cg = c.getContext('2d'), im = cg.createImageData(S, S);
    const seeds = Array.from({ length: N * N }, (_, i) => ({ x: ((i % N) + 0.15 + 0.7 * tileHash(i, 3, 9241)) * step, y: (Math.floor(i / N) + 0.15 + 0.7 * tileHash(3, i, 9242)) * step }));
    const Q = (Math.PI * 2 * 2) / WEB;   // くり返しに合う波
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      // 線を、まっすぐな多角形ではなく、ゆらいだ曲線に（まっすぐだと、割れたガラスに見える）
      const px = x + 4.5 * Math.sin(y * Q * 2 + 1.3) + 2.6 * Math.sin((x + y) * Q * 3), py = y + 4.5 * Math.cos(x * Q * 2 + 0.4) + 2.6 * Math.sin((2 * x - y) * Q * 2 + 2);
      const gx = Math.floor(px / step), gy = Math.floor(py / step);
      let a = 1e9, b = 1e9;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const s = seeds[wrap(gy + dy, N) * N + wrap(gx + dx, N)];
        const d = Math.hypot(s.x + (gx + dx - wrap(gx + dx, N)) * step - px, s.y + (gy + dy - wrap(gy + dy, N)) * step - py);
        if (d < a) { b = a; a = d; } else if (d < b) b = d;
      }
      const soft = Math.max(0, 1 - (b - a) / 9), thin = Math.max(0, 1 - (b - a) / 3), o = (y * S + x) * 4;
      const patch = 0.62 + 0.38 * Math.sin(x * Q + 0.8) * Math.sin(y * Q + 2.1);   // 濃い所と、うすい所
      im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = Math.round(255 * patch * (0.4 * soft * soft + 0.6 * thin * thin));
    }
    cg.putImageData(im, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(c, 0, 0, WEB + CELL, WEB + CELL);
  });
}
