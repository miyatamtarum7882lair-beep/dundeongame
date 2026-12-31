// File: src/ui/atmosphere.js
// 天候・時刻・光（2026-12-24）。表は data/atmosphere.js。dungeonView.drawPersp から、この順に呼ばれる
//   1. drawFloorAtmos：床の絵（真上から）に … 太陽・月の向きの影・雲の影・木漏れの模様・見えていない所の暗さ（なめらかに）
//   2. drawSky・drawHaze：外のマップの空（日・月・星・雲・遠くの景色）と、地平のもや
//   3. drawGroundMist・drawUnitShadows：低くたまる霧と、キャラの影（どちらもキャラの下）
//   4. drawAir：舞うもの（花びら・ほこり・蛍・しずく）。とても小さく、主人公のそばでは薄い
//   5. drawLightField：まわりの明るさ（amb）に灯りを足した「光の絵」を作り、画面に掛け算する。
//      前は「暗い幕に、灯りの形の穴」だったので、どのマップも同じ紫の暗さだった。掛け算だと、灯りの色が物に乗り、色どうしが混ざる
//      光の絵は 1/4 の大きさで作る（ぼけた光なので、拡大しても変わらない。画面いっぱいの放射グラデーションを何十回も塗るより軽い）
import { atmosSpecOf } from '../data/atmosphere.js';
import { tileHash } from './mapRealism.js';
import { gpuCache } from './gpuReset.js';
import { canMake } from '../core/util.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { drawGusts } from './life/gust.js';
import { farShoreAt, farShoreLights } from './east/farShore.js';
import { leavesOver } from './lagoon/shore.js';
import { flowerAt } from './lagoon/flower.js';

const cache = gpuCache(new Map());
function art(key, w, h, paint) {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  cache.set(key, c);
  return c;
}
const wrap = (v, m) => ((v % m) + m) % m;
const hexRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const css = (c, a = 1) => `rgba(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')},${a})`;

// ---------------- その階の景色 ----------------
const specs = new WeakMap();
/** 窓の外の空（屋敷・城の、窓の絵が使う。ui/manor3d.js・brothel3d.js）：その階の時刻の色。on：窓の光は ui/windowLight.js が描く（床の絵の月明かりは描かない） */
export const winSky = { on: false, id: 'night', sky: ['#120e30', '#2a2050', '#4a2a5a'], orb: '#fff6d8', phase: 1, stars: 1, sil: '#140c1e' };
/** このコマの景色（表に無いマップは null）。map.light：窓・天井の光の向きと色（ui/dungeonRealism.js が使う） */
export function atmosFrame(map, floor) {
  if (!map) { winSky.on = false; return null; }
  const key = `${floor}:${map.terrain}:${map.mansionLook ?? ''}:${map.castleLook ?? ''}:${map.look ?? ''}`;
  let e = specs.get(map);
  if (!e || e.key !== key) {
    const A = atmosSpecOf(map, floor);
    e = { key, A };
    specs.set(map, e);
    // 光は、影の反対から差す（影の伸びる向き dir と逆に、光の口がある）
    if (A) map.light = { sun: { x: -Math.sign(A.dir.x || 1) * Math.min(0.75, 0.3 + 0.25 * Math.abs(A.dir.x)), y: -0.95 }, beam: A.beam };
  }
  const A = e.A;
  winSky.on = Boolean(A);
  const id = A && (A.rain ? `${A.time}:rain` : A.time);
  if (A && winSky.id !== id) {   // 雨の日の窓の外は、雲に閉ざされた青灰色（2026-12-31：前は、雨の音がするのに、窓の外が夕焼けや星空だった）
    Object.assign(winSky, { id, rain: A.rain, sky: A.rain ? A.sky.map((c) => `#${lerp3(hexRgb(c), [70, 86, 122], 0.62).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`) : A.sky, orb: A.orb && !A.rain ? A.orb.tint ?? (A.orb.kind === 'sun' ? '#fff0c4' : '#fff6d8') : null, phase: A.orb?.phase ?? 1, stars: A.rain ? 0 : A.stars, sil: A.sil[1] });
  }
  return A;
}

/** 掛け算で暗くなるぶん、空の色を先に明るくしておく（空は、まわりの明るさの影響を受けない） */
function lifted(A, c) {
  const rgb = typeof c === 'string' ? (c[0] === '#' ? hexRgb(c) : c.split(',').map(Number)) : c;
  return rgb.map((v, i) => Math.min(255, (v * (A.skyK ?? 1) * 255) / Math.max(40, A.amb[i])));   // skyK：屋根の上の空を、部屋より明るくしすぎない（屋敷の朝の部屋）
}

// ---------------- 床：影・雲の影・木漏れ・見えていない所 ----------------
/**
 * g：床の絵（ワールドの座標）。o：{ map, xa, xb, ya, yb, T, time, solid(x, y)：影を落とす物（0 無し・1 建物・0.4 くらい 家具・'tree' 木）, fog：まだ見ていない所の色 'r,g,b', outdoor }
 */
export function drawFloorAtmos(g, A, o) {
  if (!canMake() || !A) return;
  if (o.outdoor) {
    const pads = o.map.district?.pads;   // 水の都の睡蓮の葉（2026-12-31）：照り返し → 葉 → 影の順に
    if (pads) { waterLight(g, A, o); leavesOver(g, o.map, o.T, o.xa, o.xb, o.ya, o.yb, (x, y) => flowerAt(o.map, x, y)); }
    castShadows(g, A, o);
    if (!pads) waterLight(g, A, o);
    if (A.cloudShadow) cloudShadows(g, A, o);
    drawGusts(g, o.map, o);   // 草をわたる風の帯（2026-12-31）
    if (A.dapple) dapple(g, A, o);
    const box = A.glassRoof && glassBox(o.map);   // 水の都の温室（2026-12-31）：ガラスの壁の内がわだけに
    if (box) glassRoof(g, A, { ...o, k: 0.4, xa: Math.max(o.xa, box[0]), xb: Math.min(o.xb, box[2]), ya: Math.max(o.ya, box[1]), yb: Math.min(o.yb, box[3]) });
  }
  if (A.glassRoof && !o.outdoor && o.glass !== false) glassRoof(g, A, o);
  fovShade(g, A, o);
}

/**
 * 物の影：太陽・月と反対の向きに、マスの形をのばした影を、まとめて 1 回で塗る（重なっても濃くならない）。ふちは 2 回で少しぼかす
 *   2026-12-27：影の形（道）は、影を落とす物の並びが同じあいだ、使い回す（草原で 1 コマ 3〜5 ms かかっていた）。
 *   見る範囲は 4 マスごとに区切って広めに取るので、歩いても、作り直すのは 4 マスに 1 回と、新しい所が見えたとき
 */
const CAST_STEP = 4;
const CAST_LAYERS = [[1, 0.45], [0.7, 0.55]];   // [影の長さ, 濃さ]
const castNow = { key: '', A: null, paths: [] };
function castShadows(g, A, { map, xa, xb, ya, yb, T, solid }) {
  if (A.shadow < 0.03) return;
  const c = castNow, cells = [];
  const X0 = Math.floor((xa - 3) / CAST_STEP) * CAST_STEP, X1 = Math.ceil((xb + 4) / CAST_STEP) * CAST_STEP;
  const Y0 = Math.floor((ya - 2) / CAST_STEP) * CAST_STEP, Y1 = Math.ceil((yb + 2) / CAST_STEP) * CAST_STEP;
  let sum = 17;
  for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
    const h = solid(x, y);
    if (!h) continue;
    cells.push(x, y, h);
    sum = Math.imul(sum ^ (h === 'tree' ? 4095 : h === 'post' ? 4094 : h === 'deck' ? 4093 : Math.round(h * 1000)), 16777619) ^ Math.imul((x + 512) * 2048 + y + 512, 40503);
  }
  const key = `${X0},${Y0},${X1},${Y1},${T},${cells.length},${sum}`;
  if (c.key !== key || c.A !== A) {
    c.key = key;
    c.A = A;
    c.paths = CAST_LAYERS.map(([len]) => castPath(new Path2D(), cells, A.dir.x * T * len, A.dir.y * T * len, T));
  }
  CAST_LAYERS.forEach(([, a], i) => {
    g.fillStyle = `rgba(18,10,44,${(A.shadow * a).toFixed(3)})`;
    g.fill(c.paths[i]);
  });
}
/** 影の形を、道 p に足す。cells：x・y・高さ（1 建物・0.4 くらい 家具・'tree' 木）の並び、vx・vy：影ののびる量 */
function castPath(p, cells, vx, vy, T) {
  for (let k = 0; k < cells.length; k += 3) {
    const x = cells[k], y = cells[k + 1], h = cells[k + 2];
    if (h === 'tree') {
      // 木：丸い梢の影と、細い幹
      const cx = (x + 0.5) * T, cy = (y + 0.55) * T;
      const r = T * (0.6 + 0.14 * tileHash(x, y, 9811));
      const ex = cx + vx * 1.25, ey = cy + vy * 1.25;
      p.moveTo(ex + r, ey);
      p.ellipse(ex, ey, r, r * 0.72, 0, 0, Math.PI * 2);
      p.moveTo(cx - 5, cy); p.lineTo(cx + 5, cy); p.lineTo(ex + 5, ey); p.lineTo(ex - 5, ey); p.closePath();
      continue;
    }
    if (h === 'post') {
      const cx = (x + 0.5) * T, cy = (y + 0.5) * T, r = T * 0.17, n = Math.hypot(vx, vy) || 1, px = (-vy / n) * r, py = (vx / n) * r;
      p.moveTo(cx + px, cy + py); p.lineTo(cx + vx * 0.95 + px, cy + vy * 0.95 + py); p.lineTo(cx + vx * 0.95 - px, cy + vy * 0.95 - py); p.lineTo(cx - px, cy - py); p.closePath();
      continue;
    }
    if (h === 'deck') { p.rect(x * T + vx * 0.85, y * T + vy * 0.85, T, T); continue; }
    const low = h >= 10 ? h - 10 : -1, q = T * 0.24;   // 低い壁：続く向きの印（solidOf）
    const in0 = h < 0.95 ? T * 0.12 : 0;
    const x0 = x * T + (low < 0 ? in0 : low & 1 ? 0 : q), x1 = (x + 1) * T - (low < 0 ? in0 : low & 2 ? 0 : q), y0 = y * T + (low < 0 ? in0 : low & 4 ? 0 : q), y1 = (y + 1) * T - (low < 0 ? in0 * 0.5 : low & 8 ? 0 : q);
    const sx = vx * (low < 0 ? h : 0.5), sy = vy * (low < 0 ? h : 0.5);
    p.moveTo(x0, y0); p.lineTo(x1, y0);
    if (sx >= 0) { p.lineTo(x1 + sx, y0 + sy); p.lineTo(x1 + sx, y1 + sy); p.lineTo(x0 + sx, y1 + sy); p.lineTo(x0, y1); }
    else { p.lineTo(x1, y1); p.lineTo(x1 + sx, y1 + sy); p.lineTo(x0 + sx, y1 + sy); p.lineTo(x0 + sx, y0 + sy); }
    p.closePath();
  }
  return p;
}

/** 水の都：地図の外の水（2026-12-31）。描くはんいは、地図のふちから 3 マスまでなので、その先にも同じ色を続ける（前は、水の上に、まっすぐな明暗の線が出た） */
function beyond(map, xa, xb, ya, yb, [L, U, R, B], N, rect) {
  if (ya < 0) rect(L - N, U - N, R - L + 2 * N, N);
  if (yb >= map.h) rect(L - N, B, R - L + 2 * N, N);
  if (xa < 0) rect(L - N, U, N, B - U);
  if (xb >= map.w) rect(R, U, N, B - U);
}

/**
 * 水面：空の色をうすく映して、日・月の下に、光の道ができる（きらめきが、横長の点で並ぶ）
 *   orb：前のコマの、日・月の画面の位置。scaleAt(y)：その行（ワールドの y）の、画面の大きさ・cx：見る先のワールドの x・sx：画面のまん中
 */
function waterLight(g, A, { map, xa, xb, ya, yb, T, time, orb, scaleAt, cx, sx }) {
  const cells = [];
  for (let y = Math.max(0, ya); y <= Math.min(map.h - 1, yb); y++) for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
    const i = y * map.w + x;
    if (map.explored[i] && (map.tiles[i] === TILE.WALL ? WATERS.has(map.deco[i]) : map.deco[i] === DECO.LILYPAD) && !(map.height && map.height[i] < 0)) cells.push(x, y);   // LILYPAD：丸い葉の、マスの角の水
  }
  if (!cells.length) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = css(hexRgb(A.sky[2]).map((v) => v * 0.5), 0.34);   // 空の照り返し
  g.beginPath();
  for (let k = 0; k < cells.length; k += 2) g.rect(cells[k] * T, cells[k + 1] * T, T, T);
  const shore = map.terrain === 'lakeside' ? map.district?.shore : 0;   // 湖のほとり（2026-12-31）も同じ：岸より北の、まだ見ていない所と地図の外
  if (map.district?.lagoon || shore) for (let y = ya; y <= (shore ? Math.min(yb, shore - 1) : yb); y++) for (let x = xa, x0 = null; x <= xb + 1; x++) {   // 水の都：まだ見ていない所・地図の外も、つづきの水（ここだけ空を映さないと、四角い段に見える）
    const far = x <= xb && (shore ? x < 0 || y < 0 || x >= map.w || !map.explored[y * map.w + x] : x <= 0 || y <= 0 || x >= map.w - 1 || y >= map.h - 1 || !map.explored[y * map.w + x]);   // いちばん外の 1 マスは、何も置いていない水
    if (far) x0 ??= x; else if (x0 !== null) { g.rect(x0 * T, y * T, (x - x0) * T, T); x0 = null; }
  }
  if (shore > ya) { const n = 16, h = Math.min(yb + 1, shore) - ya; g.rect((xa - n) * T, (ya - n) * T, (xb - xa + 1 + 2 * n) * T, n * T); g.rect((xa - n) * T, ya * T, n * T, h * T); g.rect((xb + 1) * T, ya * T, n * T, h * T); }   // さらに外（もやの手前まで）
  if (map.district?.lagoon) beyond(map, xa, xb, ya, yb, [xa * T, ya * T, (xb + 1) * T, (yb + 1) * T], 16 * T, (x, y, w, h) => g.rect(x, y, w, h));
  g.fill();
  g.fillStyle = `rgb(${A.key})`;
  for (let k = 0; k < cells.length; k += 2) {
    const x = cells[k], y = cells[k + 1];
    let road = 0;
    if (orb && scaleAt) { const wx = cx + (orb.x - sx) / Math.max(0.2, scaleAt((y + 0.5) * T)); const dx = Math.abs((x + 0.5) * T - wx) / T; road = Math.max(0, 1 - dx / 1.9) * orb.k; }
    const n = road > 0.05 ? 7 : 2;
    for (let j = 0; j < n; j++) {
      const a = (road > 0.05 ? 0.2 + 0.75 * road : 0.26) * Math.max(0, Math.sin(time * (0.8 + 0.9 * tileHash(x + j, y, 9971)) + j * 2.4 + x * 1.7 + y * 2.9)) ** 2;
      if (a < 0.03) continue;
      const w = 6 + 16 * tileHash(x, y + j, 9972) * (0.5 + road);
      g.globalAlpha = a;
      g.fillRect((x + tileHash(x, y, 9973 + j) * 0.8) * T, (y + (j + 0.3) / n) * T, w, 2);
    }
  }
  g.restore();
}

/** まだ見ていない街（真上から）：屋根の並びと、細い道・ところどころの窓の灯り。512×512 のくり返し。kind：city 街・old 東洋の町・campus 学園 */
export function fogTown(g, kind, x, y, w, h) {
  if (!canMake()) return;
  let pat = cache.get(`town:${kind}`);
  if (!pat) {
    const N = 512;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const cg = c.getContext('2d');
    const [road, roofs, edge] = kind === 'old' ? ['#1c1826', ['#2c3048', '#343650', '#2a2c40'], '#5a5c7a'] : kind === 'campus' ? ['#24283a', ['#3c3a50', '#444058', '#2e4038'], '#6a6684'] : ['#181226', ['#332a4c', '#3a3054', '#2c2442'], '#5e5280'];
    cg.fillStyle = road;
    cg.fillRect(0, 0, N, N);
    for (let gy = 0; gy < 4; gy++) {
      let gx = 0, k = 0;
      while (gx < N - 8) {   // 通りごとの家並み（はしでつながる）
        const bw = Math.min(N - gx, 64 + Math.floor(tileHash(k, gy, 9991) * 3) * 32);
        const x0 = gx + 6, y0 = gy * 128 + 14, ww = bw - 12, hh = 92 + Math.floor(tileHash(gy, k, 9992) * 2) * 14;
        cg.fillStyle = roofs[Math.floor(tileHash(k, gy, 9993) * 3)];
        cg.fillRect(x0, y0, ww, hh);
        cg.fillStyle = edge;
        cg.globalAlpha = 0.5;
        cg.fillRect(x0, y0, ww, 3);
        if (kind === 'old') { cg.fillRect(x0, y0 + hh / 2 - 2, ww, 4); cg.globalAlpha = 0.16; for (let q = 6; q < ww; q += 8) cg.fillRect(x0 + q, y0, 2, hh); } else { cg.fillRect(x0, y0, 3, hh); cg.globalAlpha = 0.25; cg.fillRect(x0 + ww * 0.3, y0 + hh * 0.3, 18, 14); }
        cg.globalAlpha = 1;
        cg.fillStyle = 'rgba(0,0,0,0.45)';   // 軒の影
        cg.fillRect(x0, y0 + hh, ww, 10);
        for (let q = 0; q < ww - 12; q += 20) if (tileHash(k * 9 + q, gy, 9994) < 0.35) { cg.fillStyle = tileHash(q, k, 9995) < 0.3 ? '#ff9ccc' : '#ffcf8a'; cg.fillRect(x0 + 6 + q, y0 + hh + 2, 7, 4); }   // 道にこぼれる窓の灯り
        gx += bw;
        k++;
      }
    }
    pat = g.createPattern(c, 'repeat');
    cache.set(`town:${kind}`, pat);
  }
  g.fillStyle = pat;
  g.fillRect(x, y, w, h);
}

function blobArt(key, w, h, n, seed) {
  return art(key, w, h, (g) => {
    for (let k = 0; k < n; k++) {
      const x = w * (0.22 + 0.56 * tileHash(k, seed, 9821)), y = h * (0.3 + 0.4 * tileHash(seed, k, 9822));
      const r = h * (0.22 + 0.24 * tileHash(k, k + seed, 9823));
      g.save();
      g.translate(x, y);
      g.scale(1.7, 1);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)');
      gr.addColorStop(0.6, 'rgba(255,255,255,0.25)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
    }
  });
}
function tinted(key, src, col) {
  return art(key, src.width, src.height, (g, w, h) => {
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col;
    g.fillRect(0, 0, w, h);
  });
}

/** 雲の影：大きくやわらかい影が、風に乗って、地面をゆっくりわたる */
function cloudShadows(g, A, { xa, xb, ya, yb, T, time }) {
  const sh = tinted('cshade', blobArt('cshadeW', 256, 128, 9, 3), 'rgb(14,12,44)');
  const W = 26 * T, H = 17 * T;
  const cx = (xa + xb) / 2 * T, cy = (ya + yb) / 2 * T;
  g.save();
  g.imageSmoothingEnabled = true;
  g.globalAlpha = 0.62 * A.cloudShadow;
  for (let k = 0; k < 4; k++) {
    const w = T * (9 + 5 * tileHash(k, 1, 9831)), h = w * 0.52;
    const x = wrap(tileHash(k, 2, 9832) * W + time * T * 0.42 * (0.5 + A.wind) - cx, W) - W / 2 + cx;
    const y = wrap(tileHash(k, 3, 9833) * H + time * T * 0.1 - cy, H) - H / 2 + cy;
    g.drawImage(sh, x - w / 2, y - h / 2, w, h);
  }
  g.restore();
}

/** 木漏れ：葉のすき間の光の粒が、ゆれる */
function dapple(g, A, { xa, xb, ya, yb, T, time }) {
  const key = `dapple:${A.key}`;
  let pat = cache.get(key);
  if (!pat) {
    const N = 256;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const cg = c.getContext('2d');
    for (let k = 0; k < 46; k++) {
      // 光の粒は、かたまって落ちる（枝のすき間ごと）
      const m = Math.floor(k / 6);
      const x0 = tileHash(m, 1, 9841) * N + (tileHash(k, 2, 9841) - 0.5) * 74, y0 = tileHash(m, 3, 9841) * N + (tileHash(k, 4, 9841) - 0.5) * 52;
      const r = 4 + 11 * tileHash(k, 5, 9841) ** 2;
      for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
        const x = x0 + ox, y = y0 + oy;
        if (x < -r * 2 || y < -r * 2 || x > N + r * 2 || y > N + r * 2) continue;
        cg.save();
        cg.translate(x, y);
        cg.rotate(tileHash(k, 6, 9841) * 3);
        cg.scale(1.4, 0.8);
        const gr = cg.createRadialGradient(0, 0, 0, 0, 0, r);
        gr.addColorStop(0, `rgba(${A.key},0.95)`);
        gr.addColorStop(0.55, `rgba(${A.key},0.6)`);
        gr.addColorStop(1, `rgba(${A.key},0)`);
        cg.fillStyle = gr;
        cg.fillRect(-r, -r, r * 2, r * 2);
        cg.restore();
      }
    }
    pat = g.createPattern(c, 'repeat');
    cache.set(key, pat);
  }
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = pat;
  for (const [k, a] of [[0, 0.26], [1, 0.18]]) {
    const ox = Math.sin(time * 0.5 + k * 2) * 7 + k * 97, oy = Math.cos(time * 0.37 + k) * 4 + k * 61;
    g.globalAlpha = a * A.dapple * (0.85 + 0.15 * Math.sin(time * 0.8 + k * 3));
    g.translate(ox, oy);
    g.fillRect(xa * T - ox, ya * T - oy, (xb - xa + 1) * T, (yb - ya + 1) * T);
    g.translate(-ox, -oy);
  }
  g.restore();
}

const boxes = new WeakMap();
/** ガラスの壁に囲まれた広さ [左, 上, 右, 下]（マス）。壁が無ければ null */
function glassBox(map) {
  if (boxes.has(map)) return boxes.get(map);
  let b = null;
  for (let i = 0; i < map.tiles.length; i++) {
    if (map.tiles[i] !== TILE.WALL || map.deco[i] !== DECO.NONE) continue;
    const x = i % map.w, y = Math.floor(i / map.w);
    b = b ? [Math.min(b[0], x + 1), Math.min(b[1], y + 1), Math.max(b[2], x - 1), Math.max(b[3], y - 1)] : [x + 1, y + 1, x - 1, y - 1];
  }
  boxes.set(map, b);
  return b;
}

/** 温室：ガラス屋根の桟と、葉の影のあいだから落ちる日の光（ななめの格子）。にわか雨の、ガラスを伝う水の影が、ゆっくり流れる */
function glassRoof(g, A, { xa, xb, ya, yb, T, time, k = 1 }) {
  const key = `glass:${A.key}`;
  let pat = cache.get(key);
  if (!pat) {
    const c = document.createElement('canvas');
    c.width = 384; c.height = 256;
    const cg = c.getContext('2d');
    cg.filter = 'blur(2px)';
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
      cg.fillStyle = `rgba(${A.key},${(0.62 + 0.38 * tileHash(i, j, 9845)).toFixed(2)})`;
      cg.fillRect(i * 128 + 7, j * 128 + 7, 114, 114);
    }
    cg.globalCompositeOperation = 'destination-out';
    cg.fillStyle = 'rgba(0,0,0,0.62)';
    for (let k = 0; k < 7; k++) {   // 椰子の葉の影：細い葉が、軸から左右へ
      const x = tileHash(k, 1, 9846) * 384, y = tileHash(k, 2, 9846) * 256, a = tileHash(k, 3, 9846) * 6.3;
      for (const ox of [-384, 0, 384]) for (const oy of [-256, 0, 256]) {
        cg.save(); cg.translate(x + ox, y + oy); cg.rotate(a);
        for (let q = 0; q < 9; q++) for (const s of [-1, 1]) { cg.save(); cg.translate(q * 7, 0); cg.rotate(s * (0.9 - q * 0.05)); cg.beginPath(); cg.ellipse(15 - q * 0.6, 0, 16 - q, 3, 0, 0, Math.PI * 2); cg.fill(); cg.restore(); }
        cg.restore();
      }
    }
    pat = g.createPattern(c, 'repeat');
    cache.set(key, pat);
  }
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.beginPath(); g.rect(xa * T, ya * T, (xb - xa + 1) * T, (yb - ya + 1) * T); g.clip();
  g.transform(1, 0, A.dir.x * 0.4, 1, 0, 0);
  g.globalAlpha = 0.3 * k * (0.93 + 0.07 * Math.sin(time * 0.35));
  g.fillStyle = pat;
  const pad = Math.abs(A.dir.x) * 0.4 * (yb + 1) * T + T * 2;
  g.fillRect(xa * T - pad, ya * T, (xb - xa + 1) * T + pad * 2, (yb - ya + 1) * T);
  if (A.rain) {   // 水の筋の影
    g.globalAlpha = 0.16;
    g.fillStyle = `rgb(${A.key})`;
    for (let x = xa - 6; x <= xb + 6; x++) {
      const s0 = tileHash(x, 7, 9847);
      if (s0 > 0.55) continue;
      const L = (yb - ya + 6) * T, y = ya * T - 3 * T + wrap(s0 * 900 + time * (26 + 40 * s0), L);
      g.fillRect((x + s0) * T, y, 3, T * (0.6 + s0)); g.fillRect((x + s0) * T - 1, y + T * (0.6 + s0), 5, 6);
    }
  }
  g.restore();
}

/**
 * 見えていない所の暗さ（2026-12-24）：前は、マスごとの四角い暗さで、床に黒い階段の形が出ていた。
 *   マスの角・辺・まん中の明るさを小さな絵にして、なめらかに引きのばす。見えるようになった所は、ふわっと明るくなる
 */
const fov = { map: null, k: null, t: 0, c: null, img: null };
function fovShade(g, A, { map, xa, xb, ya, yb, T, time, fog, outdoor, shade, unseen = 1 }) {   // unseen：まだ見ていない所の暗さ（1：真っ暗。暗い地面を描くマップでは、うっすら見せる。2026-12-28）
  const w = map.w, h = map.h;
  const DIM = outdoor ? 0.42 : 0.5;
  const lake = map.terrain === 'lakeside' ? map.district?.shore ?? 0 : 0;   // 湖のほとり（2026-12-31）：岸より北の水は、見えている所と、まだの所で、明るさを分けない（湖のまん中に、四角い段が見えた）
  const val = (i) => (lake && i < lake * w && (!map.explored[i] || map.tiles[i] === TILE.WALL) ? 0 : !map.explored[i] ? unseen : Math.max(map.visible[i] ? 0 : DIM, shade ? shade(i) : 0));   // shade：木の下のように、いつも暗い所
  if (fov.map !== map || !fov.k) { fov.map = map; fov.k = new Float32Array(w * h).fill(-1); fov.t = time; }
  const dt = Math.max(0, Math.min(0.1, time - fov.t));
  fov.t = time;
  const K = fov.k;
  const ease = 1 - Math.exp(-dt * 9);
  const x0 = Math.max(0, xa - 1), x1 = Math.min(w - 1, xb + 1), y0 = Math.max(0, ya - 1), y1 = Math.min(h - 1, yb + 1);
  if (x1 < x0 || y1 < y0) return;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * w + x;
    const want = val(i);
    K[i] = K[i] < 0 || want >= unseen ? want : K[i] + (want - K[i]) * ease;
  }
  const lag = outdoor && map.district?.lagoon;
  const past = (x, y) => { const cx = Math.max(0, Math.min(w - 1, x)), cy = Math.max(0, Math.min(h - 1, y)), k = Math.min(1, Math.max(Math.abs(x - cx), Math.abs(y - cy)) / 3); return Math.max(0, K[cy * w + cx]) * (1 - k) + DIM * k; };   // 水の都の地図の外：ふちのマスの明るさから、3 マスかけて暗く（ふちで、まっすぐに切れて見えた）
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? (lag ? past(x, y) : outdoor ? (y < lake ? 0 : DIM) : unseen) : K[y * w + x]);
  const W = (xb - xa + 1) * 2 + 1, H = (yb - ya + 1) * 2 + 1;
  if (!fov.c) fov.c = document.createElement('canvas');
  if (fov.c.width !== W || fov.c.height !== H || !fov.img) { fov.c.width = W; fov.c.height = H; fov.img = fov.c.getContext('2d').createImageData(W, H); }
  const D = fov.img.data;
  const [fr, fgG, fb] = fog;
  let p = 0;
  for (let j = 0; j < H; j++) {
    const ty = ya + (j >> 1), oy = j & 1;
    for (let i = 0; i < W; i++, p += 4) {
      const tx = xa + (i >> 1), ox = i & 1;
      let a;
      if (ox && oy) a = at(tx, ty);
      else {
        // 角・辺：まだ見ていないマスに接していたら、そこで真っ暗に（黒いマスとのあいだに段差を作らない）。ほかは、まわりの平均
        const q0 = oy ? at(tx - 1, ty) : at(tx, ty - 1);
        const q1 = at(tx, ty);
        if (ox || oy) a = q0 >= 1 || q1 >= 1 ? 1 : (q0 + q1) / 2;
        else { const q2 = at(tx - 1, ty), q3 = at(tx - 1, ty - 1); a = q0 >= 1 || q1 >= 1 || q2 >= 1 || q3 >= 1 ? 1 : (q0 + q1 + q2 + q3) / 4; }
      }
      D[p] = fr; D[p + 1] = fgG; D[p + 2] = fb; D[p + 3] = Math.round(a * 255);
    }
  }
  fov.c.getContext('2d').putImageData(fov.img, 0, 0);
  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'low';
  if (outdoor) g.globalAlpha = 0.7;   // 外は、まだ見ていない地面・街並みも、うっすら見える
  g.drawImage(fov.c, xa * T - T / 4, ya * T - T / 4, W * T / 2, H * T / 2);
  if (map.district?.lagoon && outdoor) { g.fillStyle = `rgba(${fog.join(',')},${DIM})`; const L = xa * T - T / 4, U = ya * T - T / 4; beyond(map, xa, xb, ya, yb, [L, U, L + W * T / 2, U + H * T / 2], 16 * T, (x, y, bw, bh) => g.fillRect(x, y, bw, bh)); }
  g.restore();
}

// ---------------- 空 ----------------
/** 遠くの景色の帯（640×62。2 倍で貼る。左右のはしがつながる）。c0：遠い影・c1：近い影・lit：窓の灯り */
const STW = 640, STH = 62;
const ridge = (g, seed, base, amp, step, col, pow = 1) => {
  const n = STW / step;
  const h = (i) => base + amp * tileHash(wrap(i, n), seed, 9851) ** pow;
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(0, STH);
  for (let x = 0; x <= STW; x += 2) {
    const i = Math.floor(x / step), f = x / step - i;
    const s = f * f * (3 - 2 * f);
    g.lineTo(x, STH - (h(i) * (1 - s) + h(i + 1) * s));
  }
  g.lineTo(STW, STH);
  g.closePath();
  g.fill();
};
const treeline = (g, seed, base, amp, step, col) => {
  g.fillStyle = col;
  const n = STW / step;
  for (let k = 0; k <= n; k++) {
    const hh = base + amp * tileHash(k % n, seed, 9852);
    const x = k * step;
    if (tileHash(k % n, seed, 9853) < 0.3) { g.beginPath(); g.moveTo(x - step * 0.7, STH); g.lineTo(x, STH - hh * 1.35); g.lineTo(x + step * 0.7, STH); g.fill(); }
    else { g.beginPath(); g.ellipse(x, STH - hh * 0.55, step * 0.8, hh * 0.55, 0, 0, Math.PI * 2); g.fill(); }
    g.fillRect(x - step, STH - hh * 0.4, step * 2, hh * 0.4 + 1);
  }
};
const HORIZON = {
  forest(g, c0, c1) { ridge(g, 1, 16, 14, 64, c0); treeline(g, 2, 14, 10, 16, c0); treeline(g, 3, 8, 8, 10, c1); },
  hills(g, c0, c1) { ridge(g, 4, 14, 26, 80, c0); ridge(g, 5, 8, 12, 64, c1); treeline(g, 6, 3, 4, 20, c1); },
  flowers(g, c0, c1, lit) {
    ridge(g, 7, 16, 18, 80, c0); ridge(g, 8, 8, 10, 64, c1);
    for (let k = 0; k < 260; k++) { g.fillStyle = k % 3 ? 'rgba(255,150,200,0.55)' : 'rgba(255,226,240,0.6)'; g.fillRect(Math.floor(tileHash(k, 1, 9861) * STW), STH - 1 - Math.floor(tileHash(k, 2, 9861) * 11), 1, 1); }
    treeline(g, 9, 4, 5, 40, c1);
  },
  mountain(g, c0, c1) {
    ridge(g, 10, 14, 42, 80, c0, 1.6); ridge(g, 11, 10, 18, 40, c1, 1.2);
    treeline(g, 12, 4, 5, 10, c1);
  },
  lake(g, c0, c1) { ridge(g, 13, 14, 22, 80, c0, 1.3); treeline(g, 14, 15, 3, 16, c0); g.clearRect(0, STH - 14, STW, 14); },
  // 水の都（2026-12-30）：水の向こうの、白い塔と丸屋根。窓に、小さな灯り
  lagoon(g, c0, c1, lit) {
    const dome = (x, w, h, col, tip) => { g.fillStyle = col; g.fillRect(x, STH - h, w, h); g.beginPath(); g.ellipse(x + w / 2, STH - h, w / 2 + 1, w * 0.62, 0, Math.PI, Math.PI * 2); g.fill(); g.fillRect(x + w / 2 - 0.5, STH - h - w * 0.62 - tip, 1, tip); };
    const spire = (x, w, h, col) => { g.fillStyle = col; g.fillRect(x, STH - h, w, h); g.beginPath(); g.moveTo(x - 1, STH - h); g.lineTo(x + w / 2, STH - h - w * 1.7); g.lineTo(x + w + 1, STH - h); g.fill(); };
    const row = (seed, col, hmin, hv, gap, winK) => {
      let x = 0, k = 0;
      while (x < STW) {
        const w = Math.round(7 + 13 * tileHash(k, seed, 9861)), h = Math.round(hmin + hv * tileHash(k, seed, 9862) ** 1.8), q = tileHash(k, seed, 9863);
        if (x + w < STW) {
          if (q < 0.34) dome(x, w, h, col, 4); else if (q < 0.62) spire(x, Math.max(5, w * 0.55), h + 5, col); else { g.fillStyle = col; g.fillRect(x, STH - h, w, h); g.fillRect(x + 1, STH - h - 2, w - 2, 2); }
          for (let wy = STH - h + 3; wy < STH - 9; wy += 5) for (let wx = x + 2; wx < x + (q < 0.62 && q >= 0.34 ? w * 0.55 : w) - 2; wx += 4) if (tileHash(wx, wy, 9864 + seed) < winK) { g.fillStyle = lit[tileHash(wy, wx, 9865) < 0.4 ? 1 : 0]; g.fillRect(wx, wy, 1, 2); }
        }
        x += w + Math.round(gap * tileHash(k, seed, 9866) ** 2); k++;
      }
    };
    row(31, c0, 18, 22, 16, 0.14); row(32, c1, 14, 12, 34, 0.26);
    g.clearRect(0, STH - 9, STW, 9);
  },
  sea(g, c0) { ridge(g, 15, 9, 8, 160, c0, 3); g.clearRect(0, STH - 14, STW, 14); },
  town(g, c0, c1, lit) {
    const row = (seed, col, wmin, wv, hmin, hv, winK) => {
      let x = 0, k = 0;
      while (x < STW) {
        const w = Math.min(STW - x, Math.round(wmin + wv * tileHash(k, seed, 9871)));
        const h = Math.round(hmin + hv * tileHash(k, seed, 9872) ** 1.6);
        g.fillStyle = col;
        g.fillRect(x, STH - h, w, h);
        if (tileHash(k, seed, 9873) < 0.3) g.fillRect(x + (w >> 1), STH - h - 6, 1, 6);   // アンテナ
        if (tileHash(k, seed, 9874) < 0.24 && w > 12) { g.fillRect(x + 3, STH - h - 4, 6, 3); g.fillRect(x + 4, STH - h - 1, 1, 1); g.fillRect(x + 7, STH - h - 1, 1, 1); }   // 給水塔
        for (let wy = STH - h + 3; wy < STH - 6; wy += 4) for (let wx = x + 2; wx < x + w - 2; wx += 4) {
          if (tileHash(wx, wy, 9875 + seed) > winK) continue;
          g.fillStyle = tileHash(wy, wx, 9876) < 0.32 ? lit[1] : lit[0];
          g.fillRect(wx, wy, 2, 2);
        }
        if (winK > 0.2 && tileHash(k, seed, 9877) < 0.16 && w > 14) {   // ハートの看板
          const hx = x + (w >> 1), hy = STH - h - 5;
          g.fillStyle = lit[1];
          for (const [dx, dy, ww] of [[-3, 0, 2], [1, 0, 2], [-3, 1, 6], [-2, 2, 4], [-1, 3, 2]]) g.fillRect(hx + dx, hy + dy, ww, 1);
        }
        x += w + (tileHash(k, seed, 9878) < 0.2 ? 2 : 0);
        k++;
      }
    };
    row(21, c0, 14, 22, 20, 36, 0.14);
    row(22, c1, 18, 26, 10, 22, 0.3);
  },
  slum(g, c0, c1, lit) {
    let x = 0, k = 0;
    ridge(g, 23, 12, 16, 40, c0);
    while (x < STW) {
      const w = Math.min(STW - x, Math.round(12 + 18 * tileHash(k, 3, 9881)));
      const h = Math.round(8 + 14 * tileHash(k, 4, 9882));
      const tilt = (tileHash(k, 5, 9883) - 0.5) * 5;
      g.fillStyle = c1;
      g.beginPath(); g.moveTo(x, STH); g.lineTo(x, STH - h - tilt); g.lineTo(x + w, STH - h + tilt); g.lineTo(x + w, STH); g.fill();
      if (tileHash(k, 6, 9884) < 0.4) g.fillRect(x + 3, STH - h - 9, 3, 9);   // 煙突
      if (tileHash(k, 7, 9885) < 0.45) { g.fillStyle = lit[0]; g.fillRect(x + (w >> 1), STH - h + 5, 2, 2); }
      x += w;
      k++;
    }
    g.strokeStyle = c1;   // 渡した電線
    g.lineWidth = 0.7;
    for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 80, STH - 22); g.quadraticCurveTo(i * 80 + 40, STH - 13, i * 80 + 80, STH - 22); g.stroke(); }
  },
  oldtown(g, c0, c1, lit) {
    ridge(g, 24, 18, 24, 80, c0, 1.3);
    const roof = (x, w, h, hr, col) => {
      g.fillStyle = col;
      g.fillRect(x + 3, STH - h, w - 6, h);
      g.beginPath(); g.moveTo(x - 3, STH - h - 1); g.quadraticCurveTo(x + w * 0.25, STH - h - 2, x + w * 0.32, STH - h - hr); g.lineTo(x + w * 0.68, STH - h - hr); g.quadraticCurveTo(x + w * 0.75, STH - h - 2, x + w + 3, STH - h - 1); g.lineTo(x + w, STH - h + 2); g.lineTo(x, STH - h + 2); g.closePath(); g.fill();
    };
    let x = 0, k = 0;
    while (x < STW) {
      const w = Math.min(STW - x, Math.round(20 + 22 * tileHash(k, 8, 9891)));
      const h = Math.round(6 + 9 * tileHash(k, 9, 9892));
      if (w > 12) roof(x, w, h, 7, c1);
      for (let wx = x + 6; wx < x + w - 6; wx += 5) if (tileHash(wx, 3, 9893) < 0.5) { g.fillStyle = lit[0]; g.fillRect(wx, STH - h + 4, 3, 2); }
      if (tileHash(k, 10, 9894) < 0.4) { g.fillStyle = lit[1]; g.fillRect(x + 1, STH - h + 3, 2, 3); }   // 提灯
      x += w + 2;
      k++;
    }
    for (const [px, n] of [[150, 3], [470, 5]]) for (let i = 0; i < n; i++) roof(px + i * 2, 26 - i * 4, 12 + i * 7, 5, c0);   // 塔
  },
  pagoda(g, c0, c1, lit) { ridge(g, 25, 20, 34, 80, c0, 1.5); ridge(g, 26, 10, 14, 40, c0); treeline(g, 27, 8, 7, 10, c1); for (let k = 0; k < 20; k++) { g.fillStyle = lit[1]; g.fillRect(k * 32 + 8, STH - 5, 2, 3); } },
  campus(g, c0, c1, lit) {
    ridge(g, 28, 10, 12, 80, c0);
    const block = (x, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(x, STH - h, w, h);
      for (let wy = STH - h + 4; wy < STH - 6; wy += 7) for (let wx = x + 3; wx < x + w - 4; wx += 6) { g.fillStyle = tileHash(wx, wy, 9901) < 0.42 ? lit[0] : 'rgba(255,255,255,0.07)'; g.fillRect(wx, wy, 4, 3); }
    };
    block(60, 150, 26, c1);
    block(210, 26, 44, c1);   // 時計塔
    g.beginPath(); g.moveTo(206, STH - 44); g.lineTo(223, STH - 57); g.lineTo(240, STH - 44); g.fillStyle = c1; g.fill();
    g.fillStyle = lit[0]; g.beginPath(); g.arc(223, STH - 37, 4, 0, Math.PI * 2); g.fill();
    block(236, 110, 22, c1);
    g.fillStyle = c1;   // 体育館の丸い屋根
    g.beginPath(); g.ellipse(450, STH - 14, 42, 14, 0, Math.PI, Math.PI * 2); g.fill();
    g.fillRect(408, STH - 15, 84, 15);
    treeline(g, 29, 6, 6, 10, c1);
  },
  castle(g, c0, c1) { ridge(g, 30, 14, 20, 80, c0, 1.4); treeline(g, 31, 9, 8, 10, c1); },
  none() {}
};

/** 雲：下の平らな、もこもこの雲（2 倍で貼る） */
function cloudArt(v, body, lit) {
  return art(`cloud:${v}:${body}:${lit}`, 150, 46, (g) => {
    const n = 7 + v;
    const puffs = [];
    for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; puffs.push([18 + u * 114, 36 - 15 * Math.sin(u * Math.PI) * (0.5 + 0.5 * tileHash(k, v, 9911)), 8 + 9 * Math.sin(u * Math.PI) * (0.6 + 0.6 * tileHash(v, k, 9912))]); }
    const blob = (dx, dy, col, kk = 1) => { g.fillStyle = col; g.beginPath(); for (const [x, y, r] of puffs) { g.moveTo(x + dx + r * kk, y + dy); g.arc(x + dx, y + dy, r * kk, 0, Math.PI * 2); } g.fill(); };
    const up = g.createLinearGradient(0, 10, 0, 40);   // 上は光を受けて、下は空の色に沈む
    up.addColorStop(0, lit);
    up.addColorStop(1, body);
    blob(0, 0, up);
    g.globalCompositeOperation = 'source-atop';
    g.globalAlpha = 0.4;
    for (const [x, y, r] of puffs) { const s = g.createLinearGradient(0, y - r, 0, y + r); s.addColorStop(0, lit); s.addColorStop(0.55, body); g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }   // ふくらみごとの陰影
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';
    const fg = g.createLinearGradient(0, 33, 0, 42);
    fg.addColorStop(0, 'rgba(0,0,0,0)');
    fg.addColorStop(1, 'rgba(0,0,0,1)');
    g.fillStyle = fg;
    g.fillRect(0, 33, 150, 13);
  });
}

/** 月・日の丸（2 倍で貼る）。月の海は、ハートの形 */
function orbArt(A) {
  const O = A.orb;
  const tint = O.tint ?? (O.kind === 'sun' ? '#fff0c4' : '#f4f2ff');
  return art(`orb:${O.kind}:${O.r}:${O.phase ?? 1}:${tint}`, O.r + 4, O.r + 4, (g, w) => {
    const c = w / 2, R = O.r / 2;
    g.fillStyle = tint;
    g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fill();
    if (O.kind === 'sun') return;
    g.save();
    g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.clip();
    g.fillStyle = 'rgba(150,140,210,0.32)';
    if (R > 6) {
      const s = R * 0.42, x = c - R * 0.15, y = c - R * 0.05;
      g.beginPath(); g.moveTo(x, y + s * 0.9); g.bezierCurveTo(x - s * 1.3, y, x - s * 0.8, y - s, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.8, y - s, x + s * 1.3, y, x, y + s * 0.9); g.fill();
      g.beginPath(); g.arc(c + R * 0.5, c + R * 0.42, R * 0.16, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(c - R * 0.55, c + R * 0.5, R * 0.1, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    if ((O.phase ?? 1) < 1) {   // 欠けた所を抜く
      g.globalCompositeOperation = 'destination-out';
      g.beginPath(); g.arc(c - R * 2 * (O.phase ?? 1) * 0.98, c - R * 0.12, R * 1.02, 0, Math.PI * 2); g.fill();
    }
  });
}

/** 空。hz：地平の高さ（画面の y）。返り値：日・月の画面の位置（光の場に使う） */
export function drawSky(g, A, lw, hz, camX, time, { silhouette = true } = {}) {
  if (!canMake() || hz <= 0) return null;
  const L = (c) => css(lifted(A, c));
  const H = hz + 6;
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, L(A.sky[0]));
  sky.addColorStop(0.55, L(A.sky[1]));
  sky.addColorStop(1, L(A.sky[2]));
  g.fillStyle = sky;
  g.fillRect(0, 0, lw, H);
  // 星
  const nS = Math.round(90 * A.stars);
  for (let k = 0; k < nS; k++) {
    const sx = wrap(tileHash(k, 1, 2101) * (lw + 200) - camX * 0.02, lw + 200) - 100;
    const sy = tileHash(k, 2, 2102) ** 1.4 * hz * 0.86;
    const a = (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * (0.7 + tileHash(k, 3, 2103) * 1.4) + k))) * A.stars * (1 - (sy / hz) * 0.6);
    g.fillStyle = k % 9 === 0 ? `rgba(255,190,220,${a.toFixed(2)})` : `rgba(255,255,255,${a.toFixed(2)})`;
    const s = k % 8 === 0 ? 2 : 1;
    g.fillRect(Math.round(sx), Math.round(sy), s, s);
  }
  // 日・月
  let orb = null;
  if (A.orb) {
    const ox = Math.max(60, Math.min(lw - 60, A.orb.x * lw - camX * 0.012)), oy = A.orb.y * hz;
    const im = orbArt(A);
    const veil = 1 - 0.6 * Math.max(0, A.clouds - 0.6) / 0.4;   // 曇りの日は、かすむ
    g.save();
    g.globalCompositeOperation = 'lighter';
    const R = A.orb.r * (A.orb.kind === 'sun' ? 9 : 6);
    g.globalAlpha = (A.orb.kind === 'sun' ? 0.6 : 0.42) * veil;
    g.drawImage(lightSprite(A.key, 0), ox - R, oy - R, R * 2, R * 2);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = veil;
    g.imageSmoothingEnabled = false;
    g.drawImage(im, Math.round(ox - im.width), Math.round(oy - im.height), im.width * 2, im.height * 2);
    g.restore();
    orb = { x: ox, y: oy, r: A.orb.r, k: veil };
  }
  // 雲
  const nC = Math.round(8 * A.clouds);
  g.save();
  g.imageSmoothingEnabled = false;
  for (let k = 0; k < nC; k++) {
    const im = cloudArt(k % 4, L(A.cloud), L(A.cloudLit));
    const z = 0.7 + 0.9 * tileHash(k, 1, 9921);
    const w = im.width * 2 * z, h = im.height * 2 * z * 0.8;
    const span = lw + 400;
    const x = wrap(tileHash(k, 2, 9921) * span + time * (2 + 5 * A.wind) * z - camX * 0.03 * z, span) - 300;
    const y = hz * (0.12 + 0.62 * tileHash(k, 3, 9921)) - h * 0.55;
    g.globalAlpha = 0.5 + 0.35 * A.clouds;
    g.drawImage(im, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  g.restore();
  // 遠くの景色
  if (silhouette && HORIZON[A.horizon] && A.horizon !== 'none') {
    const water = A.horizon === 'lake' || A.horizon === 'sea' || A.horizon === 'lagoon';
    if (water) {   // 水平線：空の色を映す水と、日・月の光の道
      const wy = hz - 28;
      const wg = g.createLinearGradient(0, wy, 0, hz + 6);
      wg.addColorStop(0, L(lerp3(hexRgb(A.sky[2]), hexRgb(A.sky[1]), 0.35)));
      wg.addColorStop(1, L(lerp3(hexRgb(A.sky[1]), hexRgb(A.sky[0]), 0.4)));
      g.fillStyle = wg;
      g.fillRect(0, wy, lw, 34);
      for (let k = 0; k < 70; k++) {
        const near = orb && k < 34;
        const y = wy + 2 + Math.floor((near ? k / 34 : tileHash(k, 1, 9931)) * 28);
        const spread = 8 + (y - wy) * 1.6;
        const x = near ? orb.x + (tileHash(k, 2, 9931) - 0.5) * spread * 2 + Math.sin(time * 1.6 + k) * 3 : wrap(tileHash(k, 3, 9931) * lw - camX * 0.05, lw);
        const a = (near ? 0.75 : 0.22) * (0.45 + 0.55 * Math.sin(time * (0.9 + tileHash(k, 4, 9931)) + k * 2) ** 2);
        g.fillStyle = `rgba(${A.key},${a.toFixed(2)})`;
        g.fillRect(Math.round(x - 5), y, 6 + Math.round(8 * tileHash(k, 5, 9931)), 2);
      }
    }
    const c0 = L(A.sil[0]), c1 = L(A.sil[1]);
    const lit = [L('#ffd890'), L('#ff8cc6')];
    const im = art(`hz:${A.horizon}:${c0}:${c1}`, STW, STH, (cg) => HORIZON[A.horizon](cg, c0, c1, lit));
    const W2 = STW * 2;
    const off = wrap(camX * 0.06, W2);
    g.save();
    g.imageSmoothingEnabled = false;
    for (let x = -off; x < lw; x += W2) g.drawImage(im, Math.round(x), Math.round(hz + 4 - STH * 2), W2, STH * 2);
    g.restore();
    if (A.farLights) farShoreAt(A, lw, hz, W2, off, time);   // 湖の向こう岸の灯り（2026-12-31。ui/east/farShore.js）。描くのは、もやのあと
  }
  return orb;
}

/** 地平のもや：遠い地面を、空の色へ溶かす */
//   2026-12-24：帯は、地平の少し上から始まる。床の終わりと、遠くの景色のすそが、どちらも同じ色のもやに消える
//     （前は、床の側だけにかけていて、床がそこで切れ、すぐうしろから背景が始まって見えた）
export function drawHaze(g, A, lw, lh, hz, k = 1) {
  const c = hazeRgb(A).join(',');
  const y0 = Math.max(0, hz);
  const up = Math.max(30, y0 * 0.42), len = (lh - y0) * (0.34 + 0.26 * A.fog);
  const H = up + len;
  const m = g.createLinearGradient(0, y0 - up, 0, y0 + len);
  const stop = (dy, a) => m.addColorStop(Math.max(0, Math.min(1, (up + dy) / H)), `rgba(${c},${(a * k).toFixed(3)})`);
  stop(-up, 0);
  stop(-up * 0.45, 0.24 + 0.2 * A.fog);
  stop(-up * 0.12, 0.8);
  stop(0, 0.97);
  stop(len * 0.07, 0.86);
  stop(len * 0.24, 0.5 + 0.2 * A.fog);
  stop(len * 0.52, 0.18 + 0.16 * A.fog);
  stop(len, 0);
  g.fillStyle = m;
  g.fillRect(0, y0 - up, lw, H);
  if (A.farLights) farShoreLights(g, A);
}
/** 空の色 k（0 高い所・1 まん中・2 地平）を [r, g, b] で。水に映す色（ui/realism/puddles.js） */
export const skyRgb = (A, k) => hexRgb(A.sky[k]);
/** もやの色（[r, g, b] 0〜255）。奥の数行の壁・木・建物も、この色へ溶ける（dungeonView の farRgb） */
export function hazeRgb(A, c = A.haze) {
  return lifted(A, c).slice(0, 3).map(Math.round);
}

// ---------------- 低い霧・キャラの影 ----------------
/** 低くたまる霧・湯気（床の上・キャラの下）。ゆっくり流れる */
export function drawGroundMist(g, A, { P, hero, camX, camY, T, time, k = 1, col = null }) {
  const d = Math.max(A.fog, A.mist) * k;
  if (!canMake() || d < 0.05) return;
  const c = col ?? (A.mist ? '255,226,240' : A.haze);
  const im = tinted(`mist:${c}`, blobArt('mistW', 200, 70, 11, 7), `rgb(${c})`);
  const SX = 22, SY = 13;
  g.save();
  g.imageSmoothingEnabled = true;
  for (let n = 0; n < 12; n++) {
    const bx = tileHash(n, 1, 9941) * SX + time * (0.1 + 0.16 * A.wind) * (0.6 + 0.8 * tileHash(n, 4, 9941));
    const by = tileHash(n, 2, 9941) * SY + Math.sin(time * 0.13 + n) * 0.3;
    const wx = (wrap(bx - hero.x, SX) - SX / 2 + hero.x) * T, wy = (wrap(by - hero.y, SY) - SY * 0.72 + hero.y) * T;
    const q = P.ground(wx - camX, wy - camY, 6);
    if (q.z <= 60) continue;
    const w = T * (5 + 3 * tileHash(n, 3, 9941)) * q.s, h = w * 0.2;
    const u = wrap(bx - hero.x, SX) / SX, v = wrap(by - hero.y, SY) / SY;   // はしで消える（急に現れない）
    const e = Math.min(1, u * 6, (1 - u) * 6, v * 5, (1 - v) * 5);
    g.globalAlpha = 0.34 * d * Math.max(0, e) * (0.8 + 0.2 * Math.sin(time * 0.3 + n * 2));
    g.drawImage(im, q.x - w / 2, q.y - h * 0.7, w, h);
  }
  g.restore();
}

/** キャラの長い影（日・月の向き）。units：[{ fx, fy（足もと。カメラからの座標）, h（床の高さ）, k, dir・a（屋内：その子だけの向きと濃さ。ui/life/lean.js） }] */
export function drawUnitShadows(g, A, units, P, T) {
  if (!canMake() || (A.shadow < 0.03 && !units[0]?.dir)) return;
  const im = art('ushade', 24, 64, (c) => {
    c.filter = 'none';
    for (let y = 0; y < 64; y++) {
      const v = y / 63;
      const w = v < 0.62 ? 7 + 2 * Math.sin(v * 5) : 9 * Math.sqrt(Math.max(0, 1 - ((v - 0.8) / 0.2) ** 2));   // 体と、頭の丸
      const a = (1 - v * 0.65) * Math.min(1, y / 4);
      const gr = c.createLinearGradient(12 - w - 2, 0, 12 + w + 2, 0);
      gr.addColorStop(0, 'rgba(14,8,40,0)');
      gr.addColorStop(0.22, `rgba(14,8,40,${a.toFixed(3)})`);
      gr.addColorStop(0.78, `rgba(14,8,40,${a.toFixed(3)})`);
      gr.addColorStop(1, 'rgba(14,8,40,0)');
      c.fillStyle = gr;
      c.fillRect(0, y, 24, 1);
    }
  });
  g.save();
  g.imageSmoothingEnabled = true;
  const base = g.getTransform();
  for (const u of units) {
    const dir = u.dir ?? A.dir, p0 = P.ground(u.fx, u.fy - 4, u.h), p1 = P.ground(u.fx + dir.x * T * 0.95, u.fy + dir.y * T * 0.95, u.h);
    if (p0.z <= 1 || p1.z <= 1) continue;
    const w = T * 0.62 * p0.s;
    g.setTransform(base);
    g.transform(w / 24, 0, (p1.x - p0.x) / 64, (p1.y - p0.y) / 64, p0.x - w / 2, p0.y);
    g.globalAlpha = u.a ?? Math.min(0.75, A.shadow * 1.5) * (u.k ?? 1);
    g.drawImage(im, 0, 0);
  }
  g.restore();
}

// ---------------- 舞うもの ----------------
//   glow：明かりのあと（光るもの）。h：高さ [下, 上]・fall：落ちる速さ（負なら上る）・wind：風に流れる速さ（マス/秒）
const AIR = {
  petal: { h: [4, 150], fall: 15, wind: 0.75, sway: 0.5, size: 4.2, cols: ['#ffc4de', '#ff9cc8', '#ffe2ee'], a: 0.92, shape: 'petal' },
  leaf: { h: [2, 130], fall: 19, wind: 0.6, sway: 0.6, size: 4.6, cols: ['#e88a4a', '#d85a4e', '#f0b85a', '#9ab85a'], a: 0.9, shape: 'petal' },
  dust: { h: [10, 130], fall: -2, wind: 0.12, sway: 0.35, size: 1.5, cols: ['key'], a: 0.55, shape: 'dot', glow: true },
  pollen: { h: [6, 110], fall: -4, wind: 0.4, sway: 0.7, size: 1.8, cols: ['#ffe6a8', '#ffd0e4', '#fff6d8'], a: 0.65, shape: 'dot', glow: true },
  firefly: { h: [16, 66], fall: 0, wind: 0.02, sway: 1.5, size: 2.6, cols: ['#dcff96', '#ffb4dc', '#f4ffc0'], a: 1, shape: 'fly', glow: true },
  stardust: { h: [6, 170], fall: -7, wind: 0.1, sway: 0.6, size: 1.5, cols: ['#fff2c0', '#dfe6ff', '#ffd0ea'], a: 0.8, shape: 'dot', glow: true },   // 拠点の浮島：ゆっくり舞いあがる星の粉（2026-12-28）
  ember: { h: [4, 140], fall: -26, wind: 0.25, sway: 0.5, size: 1.8, cols: ['#ffb060', '#ff7a5a', '#ffd890'], a: 0.9, shape: 'dot', glow: true },
  heart: { h: [8, 130], fall: -9, wind: 0.08, sway: 0.7, size: 5, cols: ['#ff9ccc', '#ffc4e0'], a: 0.6, shape: 'heart', glow: true },
  steam: { h: [4, 120], fall: -12, wind: 0.1, sway: 0.5, size: 44, cols: ['#fff0f6'], a: 0.13, shape: 'puff' },
  paper: { h: [3, 120], fall: 25, wind: 0.04, sway: 0.7, size: 6.5, cols: ['#f2e4c2', '#e6d6ae', '#faf0d6'], a: 0.95, shape: 'paper', every: 3 }   // 書庫：棚の上から、ときどき 1 枚（2026-12-31）。しずくは ui/life/drips.js
};
const airSprite = (shape, col, S) => art(`air:${shape}:${col}`, S, S, (g) => {
  const c = S / 2;
  if (shape === 'petal') { g.translate(c, c); g.fillStyle = col; g.beginPath(); g.moveTo(-c * 0.9, 0); g.quadraticCurveTo(0, -c * 0.95, c * 0.9, -c * 0.1); g.quadraticCurveTo(0, c * 0.75, -c * 0.9, 0); g.fill(); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-c * 0.4, -c * 0.3, c * 0.7, 1); return; }
  if (shape === 'paper') { g.fillStyle = col; g.fillRect(c * 0.32, c * 0.12, c * 1.36, c * 1.76); g.fillStyle = 'rgba(90,60,40,0.45)'; for (let k = 0; k < 4; k++) g.fillRect(c * 0.55, c * (0.42 + 0.32 * k), c * (k === 3 ? 0.5 : 0.9), 0.8); return; }
  if (shape === 'heart') { g.fillStyle = col; const s = c * 0.8; g.beginPath(); g.moveTo(c, c + s * 0.9); g.bezierCurveTo(c - s * 1.3, c + s * 0.1, c - s * 0.8, c - s * 0.9, c, c - s * 0.35); g.bezierCurveTo(c + s * 0.8, c - s * 0.9, c + s * 1.3, c + s * 0.1, c, c + s * 0.9); g.fill(); return; }
  const gr = g.createRadialGradient(c, c, 0, c, c, c);
  const [r, gg, b] = hexRgb(col);
  gr.addColorStop(0, `rgba(${r},${gg},${b},1)`);
  gr.addColorStop(shape === 'fly' ? 0.16 : 0.4, `rgba(${r},${gg},${b},${shape === 'fly' ? 0.5 : 0.6})`);
  gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
});
const keyHex = (A) => `#${A.beam.split(',').map((v) => Math.min(255, Math.round((Number(v) + 255) / 2)).toString(16).padStart(2, '0')).join('')}`;

/** 舞うもの。glow：true なら、光るもの（明かりのあとに描く） */
export function drawAir(g, A, { P, hero, camX, camY, T, time, glow = false, k = 1 }) {
  if (!canMake() || !A.air.length || k < 0.05) return;
  const SX = 20, SY = 13;   // この広さのくり返し（主人公のまわり。世界に留まって見える）
  g.save();
  if (glow) g.globalCompositeOperation = 'lighter';
  let id = 0;
  for (const [kind, n] of A.air) {
    const D = AIR[kind];
    id += 1;
    if (Boolean(D.glow) !== glow) continue;
    const Hs = D.h[1] - D.h[0];
    for (let i = 0; i < n; i++) {
      const s0 = id * 100 + i;
      const bx = tileHash(s0, 1, 9951) * SX + time * D.wind * (kind === 'petal' || kind === 'leaf' ? 0.4 + 1.2 * A.wind : 1) * (0.7 + 0.6 * tileHash(s0, 5, 9951)) + D.sway * Math.sin(time * (0.5 + 0.6 * tileHash(s0, 6, 9951)) + i * 1.7);
      const by = tileHash(s0, 2, 9951) * SY + D.sway * 0.7 * Math.cos(time * (0.4 + 0.5 * tileHash(s0, 7, 9951)) + i * 2.3);
      const u = wrap(bx - hero.x, SX) / SX, v = wrap(by - hero.y, SY) / SY;
      const tx = (u - 0.5) * SX + hero.x, ty = (v - 0.72) * SY + hero.y;
      const ph = tileHash(s0, 3, 9951) + (time * D.fall) / Hs * (0.8 + 0.4 * tileHash(s0, 8, 9951));
      const life = wrap(ph, 1);
      if (D.every && wrap(Math.floor(ph), D.every) !== Math.floor(tileHash(s0, 11, 9951) * D.every)) continue;   // 何回かに 1 回だけ
      const h = D.fall ? D.h[1] - life * Hs : D.h[0] + Hs * tileHash(s0, 4, 9951) + Math.sin(time * 1.1 + i) * 9;
      const q = P.ground(tx * T - camX, ty * T - camY, h);
      if (q.z <= 60) continue;
      let a = D.a * k * Math.min(1, u * 8, (1 - u) * 8, v * 6, (1 - v) * 6);
      if (D.fall) a *= Math.min(1, life * 6, (1 - life) * 6);
      if (kind === 'firefly') a *= 0.2 + 0.8 * Math.max(0, Math.sin(time * (0.9 + tileHash(s0, 9, 9951)) + i * 3));
      if (kind === 'dust') a *= 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + i));
      const dh = Math.hypot(tx - hero.x - 0.5, ty - hero.y - 0.3);   // 主人公のそばは、うすく（姿を隠さない）
      if (dh < 1.5) a *= Math.max(0.08, (dh - 0.3) / 1.2);
      if (a <= 0.02) continue;
      const col = D.cols[i % D.cols.length] === 'key' ? keyHex(A) : D.cols[i % D.cols.length];
      g.globalAlpha = a;
      const sz = D.size * q.s;
      const S = D.shape === 'fly' ? 32 : D.shape === 'puff' ? 64 : D.shape === 'dot' ? 12 : 14;
      const im = airSprite(D.shape, col, S);
      const r = D.shape === 'fly' ? sz * 5 : D.shape === 'dot' ? sz * 1.6 : sz;
      if (D.shape === 'petal' || D.shape === 'paper') {
        const rot = time * (D.shape === 'paper' ? 0.8 : 1) * (1 + tileHash(s0, 10, 9951)) + i;
        const m = g.getTransform();
        g.translate(q.x, q.y);
        g.rotate(rot);
        g.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(rot * 1.3)));
        g.drawImage(im, -r, -r, r * 2, r * 2);
        g.setTransform(m);
      } else g.drawImage(im, q.x - r, q.y - r, r * 2, r * 2);
    }
  }
  g.restore();
}

/** 雨：細い線（うすく。キャラを隠さない）と、地面の小さな輪 */
export function drawRain(g, A, { P, hero, camX, camY, T, time, lw, lh, k = 1 }) {
  if (!canMake() || A.rain < 0.05 || k < 0.05 || A.indoor) return;
  g.save();
  // 地面の輪
  g.strokeStyle = `rgba(${A.key},1)`;
  g.lineWidth = 1;
  const nR = Math.round(46 * A.rain);
  for (let i = 0; i < nR; i++) {
    const per = 0.8 + 0.5 * tileHash(i, 1, 9961);
    const c = Math.floor(time / per + tileHash(i, 2, 9961));
    const u = wrap(time / per + tileHash(i, 2, 9961), 1);
    const q = P.ground((hero.x + (tileHash(i, c, 9962) - 0.5) * 18) * T - camX, (hero.y + (tileHash(c, i, 9963) - 0.7) * 11) * T - camY, 0);
    if (q.z <= 60) continue;
    g.globalAlpha = 0.34 * (1 - u) * k;
    g.beginPath(); g.ellipse(q.x, q.y, (2 + 9 * u) * q.s, (1 + 4 * u) * q.s, 0, 0, Math.PI * 2); g.stroke();
  }
  // 雨の線
  g.globalAlpha = (0.1 + 0.1 * A.rain) * k;
  g.strokeStyle = `rgb(${lerp3([210, 222, 255], A.key.split(',').map(Number), 0.4).map(Math.round).join(',')})`;
  g.beginPath();
  const n = Math.round(110 * A.rain);
  for (let i = 0; i < n; i++) {
    const sp = 620 + 260 * tileHash(i, 3, 9961);
    const y = wrap(tileHash(i, 4, 9961) * (lh + 80) + time * sp, lh + 80) - 40;
    const x = wrap(tileHash(i, 5, 9961) * (lw + 80) - y * 0.16 - camX * 0.4, lw + 80) - 40;
    const len = 12 + 14 * tileHash(i, 6, 9961);
    g.moveTo(x, y);
    g.lineTo(x - len * 0.16, y + len);
  }
  g.stroke();
  g.restore();
}

// ---------------- 光の場 ----------------
/** 光の玉（64×64。白：真ん中が濃く、ふちへなめらかに消える） */
function lightSprite(col, white) {
  const key = `L:${col}:${white}`;
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const [r, gg, b] = col.split(',').map((v) => Math.round(Number(v) + (255 - Number(v)) * white));
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [s, a] of [[0, 1], [0.2, 0.86], [0.4, 0.58], [0.6, 0.31], [0.8, 0.1], [1, 0]]) gr.addColorStop(s, `rgba(${r},${gg},${b},${a})`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  cache.set(key, c);
  return c;
}
const Q = 4;   // 光の絵の細かさ（画面の 1/4）
const small = (o, w, h) => { o.c ??= document.createElement('canvas'); if (o.c.width !== w || o.c.height !== h) { o.c.width = w; o.c.height = h; } return o.c.getContext('2d'); };
const fA = {}, fB = {};
/**
 * 光の場：まわりの明るさ ＋ 灯り → 画面に掛け算。そのあと、灯りのにじみ（glow）を足す
 *   lights：{ x, y, r, ry, i（強さ）, col, glow }。amb：まわりの明るさ [r, g, b]。hz：外のマップの地平（空は、先に明るくしてある）
 */
export function drawLightField(g, A, lights, lw, lh, time, { amb = A.amb, orb = null, hz = 0, lift = 0, vig = 1 } = {}) {   // vig：画面のふちの暗さ（0〜1）
  if (!canMake()) return;
  const W = Math.ceil(lw / Q), H = Math.ceil(lh / Q);
  const f = small(fA, W, H);
  f.globalCompositeOperation = 'source-over';
  f.globalAlpha = 1;
  const a = lift ? amb.map((v) => v + (255 - v) * lift) : amb;
  f.fillStyle = css(a);
  f.fillRect(0, 0, W, H);
  f.globalCompositeOperation = 'lighter';
  f.imageSmoothingEnabled = true;
  if (orb) {   // 日・月の側から、広く明るむ
    const R = lw * 0.62;
    f.globalAlpha = 0.42 * A.keyK * orb.k;
    f.drawImage(lightSprite(A.key, 0.1), (orb.x - R) / Q, (orb.y - R * 0.7) / Q, (R * 2) / Q, (R * 1.4) / Q);
    f.globalAlpha = 0.9 * orb.k;
    const r2 = orb.r * 3.4;
    f.drawImage(lightSprite(A.key, 0.5), (orb.x - r2) / Q, (orb.y - r2) / Q, (r2 * 2) / Q, (r2 * 2) / Q);
  }
  const b = small(fB, W, H);
  b.globalCompositeOperation = 'source-over';
  b.globalAlpha = 1;
  b.fillStyle = '#000';
  b.fillRect(0, 0, W, H);
  b.globalCompositeOperation = 'screen';   // 2026-12-31：前は足し算で、灯りが重なる所（燭台のそば・読書机）が、色を失って白く飛んでいた
  b.imageSmoothingEnabled = true;
  let glows = 0;
  for (const L of lights) {
    const ry = L.ry ?? L.r;
    if (!(L.r > 0.5) || L.x < -L.r || L.y < -ry || L.x > lw + L.r || L.y > lh + ry) continue;
    const col = L.col ?? '255,190,215';
    if (L.i > 0.01) {
      f.globalAlpha = Math.min(1, L.i);
      f.drawImage(lightSprite(col, 0.3), (L.x - L.r) / Q, (L.y - ry) / Q, (L.r * 2) / Q, (ry * 2) / Q);
    }
    if (L.glow > 0.004) {
      const w = 1 + 0.035 * Math.sin(time * 2.7 + L.x * 0.01) + 0.02 * Math.sin(time * 4.3 + L.y * 0.02);
      const r = L.r * 0.85 * w, r2 = ry * 0.85 * w;
      b.globalAlpha = Math.min(1, L.glow);
      b.drawImage(lightSprite(col, 0), (L.x - r) / Q, (L.y - r2) / Q, (r * 2) / Q, (r2 * 2) / Q);
      glows++;
    }
  }
  // ふち：少しだけ暗く（目の焦点）
  f.globalCompositeOperation = 'multiply';
  f.globalAlpha = vig;
  f.drawImage(art('vig', 80, 45, (v) => {
    const gr = v.createRadialGradient(40, 27, 18, 40, 27, 56);
    gr.addColorStop(0, 'rgb(255,255,255)');
    gr.addColorStop(1, 'rgb(186,178,200)');
    v.fillStyle = gr;
    v.fillRect(0, 0, 80, 45);
  }), 0, 0, W, H);
  f.globalAlpha = 1;
  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'medium';
  g.globalCompositeOperation = 'multiply';
  g.drawImage(fA.c, 0, 0, W * Q, H * Q);
  if (glows) {
    g.globalCompositeOperation = 'screen';
    g.drawImage(fB.c, 0, 0, W * Q, H * Q);
  }
  g.restore();
}

/** 影を落とす物の高さ（外のマップの共通の決め方）：地図の外・床は 0 */
export function solidOf(map, { treeAt = null, furnOf = null, propK = 0.42 } = {}) {
  return (x, y) => {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return treeAt?.(map, x, y) ? 'tree' : 0;
    const i = y * map.w + x;
    const col = map.columns?.get(i);
    if (col) {   // 柱：細い影（2026-12-28）。低い壁（風車の丘・苔むした遺跡。2026-12-31）：となりへ続く側（西 1・東 2・北 4・南 8）は、すき間なく。風車は丘の上なので、地面には落とさない
      const wall = (dx, dy) => { const o = map.columns.get((y + dy) * map.w + x + dx); return o?.post === 'wall' || o?.post === 'tall'; };
      return !map.explored[i] || col.post === 'mill' ? 0 : wall(0, 0) ? 10 + (wall(-1, 0) ? 1 : 0) + (wall(1, 0) ? 2 : 0) + (wall(0, -1) ? 4 : 0) + (wall(0, 1) ? 8 : 0) : 'post';
    }
    if (map.tiles[i] !== TILE.WALL) return map.frames?.has(i) && map.explored[i] ? 'deck' : 0;   // やぐら：床板の影が、離れた所に
    if (treeAt?.(map, x, y)) return 'tree';
    if (map.height && map.height[i] < 0) return 0;
    if (!map.explored[i]) return 0;
    const d = map.deco[i];
    if (!d) return 1;
    if (WATERS.has(d) || d === DECO.VOID) return 0;   // 水面・吹き抜けは、影を落とさない
    if (d === DECO.SAKURA) return 'tree';
    const F = furnOf?.(d);
    if (F) return F.flat ? 0 : F.prop ? 0.5 : Math.min(1, F.h * 0.62);
    return propK;
  };
}
/** 水面のマス（水面の光・影） */
export const WATERS = new Set([DECO.WATER, DECO.LAKE, DECO.ONSEN, DECO.POOLW, DECO.FLOATLAMP, DECO.BOAT]);   // 灯籠・舟（水の都）の下も水
