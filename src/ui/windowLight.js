// File: src/ui/windowLight.js
// 窓から差す光（2026-12-24。ui/atmosphere.js の時刻に合わせる）
//   ・北の壁の窓から、日・月の光が、窓の形のまま床に落ちる（格子・アーチの影つき）。向きと長さは、その階の時刻の影の向き（A.dir）で決まる：
//     西日は長くななめ・満月は手前へまっすぐ・夜明け前は短く淡い。礼拝堂は、色ガラスの色のまま
//   ・窓から床への、うすい光の帯（壁のあと・キャラの前。キャラには掛からない）
//   ・部屋の壁の絵に、もともと窓があるところ（玄関・礼拝堂・厨房・洗濯場・研究室・音楽室・城の高窓・学園の教室…）は、その窓から。
//     窓の無い部屋（図書室・舞踏室・大食堂・肖像の間・時計の間・大浴場・お仕置き部屋）には、部屋に合う窓を足す（NEW。絵もここ）
//   光の床への落ち方：窓の高さ h の点は、床の「影の向き × h」の所に落ちる。だから、窓の下は壁ぎわ、窓の上は遠くに映る
import { gpuCache } from './gpuReset.js';
import { canMake } from '../core/util.js';
import { glSceneActive, glQuad } from './glScene.js';
import { wallOfKindAt } from './room3dKit.js';
import { chapelWindowAt, GLASS_COLS } from './chapel3d.js';
import { castleWallStyle } from './castleView.js';
import { castleWindowSpan, CASTLE_WINDOW_W } from './brothelWalls.js';
import { RISE } from './dungeon3d.js';
import { innShojiAt } from './east3d.js';
import { hashRoom } from './cellHash.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { nearHearth } from '../dungeon/hearths.js';
import { outWindow } from './academy/rooms.js';
import { torchAt } from './stone/walls.js';
import { domainCovers } from './domain/cover.js';

const cache = gpuCache(new Map());
function art(key, w, h, paint) {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  paint(c.getContext('2d'), c.width, c.height);
  cache.set(key, c);
  return c;
}

// ---------------- どこに、どんな窓があるか ----------------
//   hw：窓の幅の半分・h0・h1：窓の下と上の高さ（壁の高さ 184 のとき）・shape：床に落ちる形
/** 壁の絵に、もともとある窓（屋敷）：at(x, y) は、壁の絵の決め方と同じ式 */
const OLD = {
  chapel: { at: chapelWindowAt, hw: 20, h0: 46, h1: 158, shape: 'stained', k: 0.9 },
  kitchen: { at: (x, y) => (x * 5 + y * 3) % 3 === 2, hw: 20, h0: 114, h1: 162, shape: 'grid', k: 0.95 },
  laundry: { at: (x, y) => (x + y * 2) % 3 === 0, hw: 22, h0: 104, h1: 168, shape: 'grid', k: 0.95 },
  lab: { at: (x, y) => (x + y * 2) % 3 === 2, hw: 14, h0: 78, h1: 150, shape: 'lancet', k: 0.9 },
  music: { at: (x, y) => (x * 5 + y) % 3 === 0, hw: 21, h0: 67, h1: 110, shape: 'round', k: 0.95 }
};
/** 足す窓（屋敷の、窓の無い部屋）：every マスおき・frame 枠の色・drape カーテン */
const NEW = {
  library: { every: 4, hw: 17, h0: 58, h1: 164, shape: 'lancet', frame: '#3a2214', trim: '#c9a24a', k: 1 },
  ballroom: { every: 4, hw: 21, h0: 40, h1: 158, shape: 'arch', frame: '#d9b45a', trim: '#fff0c0', drape: ['#b02858', '#7a1840'], k: 1 },
  dining: { every: 5, hw: 20, h0: 62, h1: 154, shape: 'arch', frame: '#4a2018', trim: '#d9a441', drape: ['#8a1a34', '#5a0e20'], k: 0.9 },
  portrait: { every: 5, hw: 17, h0: 56, h1: 158, shape: 'lancet', frame: '#3a1420', trim: '#d9a441', drape: ['#a8842e', '#6e4a1c'], k: 1.05 },
  clock: { every: 6, hw: 27, h0: 78, h1: 132, shape: 'rose', frame: '#8a6420', trim: '#e0b85a', k: 1 },
  bath: { every: 5, hw: 22, h0: 98, h1: 142, shape: 'round', frame: '#f0dce6', trim: '#d9b45a', k: 0.9 },
  punish: { every: 5, hw: 17, h0: 112, h1: 150, shape: 'bars', frame: '#241a24', trim: '#4a3a48', k: 1.1 }
};
const PLAIN_WALLS = ['garden', 'greenhouse', 'shrine', 'dorm'];   // 高窓の無い壁
const KINDS = [...Object.keys(OLD), ...Object.keys(NEW)];
const lists = new WeakMap();
/** そのマスに、足した窓（NEW）があるか（2026-12-31）：そこの壁の絵は、飾りの無い壁に（額や棚に、窓が重なっていた。ui/mansion3d.js） */
export const addedWindowAt = (map, x, y) => Boolean(lists.get(map)?.rows.get(y)?.some((w) => w.add && w.x === x));
/** そのマップの窓の一覧（1 回だけ作る）：{ all, rows: Map(行 → 窓) } */
export function windowsOf(map, exp, { T, WH, mirrored = null, tallMul = 1.9 } = {}) {   // tallMul：天井の高い広間の、壁の高さの倍率
  let L = lists.get(map);
  if (L) return L;
  L = { all: [], rows: new Map() };
  lists.set(map, L);
  const add = (x, y, S, extra = {}) => {
    const w = { x, y, i: y * map.w + x, k: 1, ...S, ...extra };
    w.cells = null;
    L.all.push(w);
    if (!L.rows.has(y)) L.rows.set(y, []);
    L.rows.get(y).push(w);
  };
  const castle = exp?.brothel?.castle ?? null;
  const decor = exp?.mansion?.decor ?? null;
  const city = map.dcfg?.layout === 'district';
  const wall = (x, y) => x < 0 || y < 0 || x >= map.w || y >= map.h || map.tiles[y * map.w + x] === TILE.WALL;
  const flat = (x, y) => !wall(x, y) && !(map.height && map.height[y * map.w + x]);
  const last = {};
  for (let y = 1; y < map.h - 2; y++) for (let x = 1; x < map.w - 1; x++) {
    const i = y * map.w + x;
    if (!wall(x, y) || map.deco[i] || !flat(x, y + 1)) continue;
    const K = WH / 184;
    if (city) {
      const W = outWindow(map, map.terrain, x, y);   // 学園の窓（壁の絵と同じ決め方・同じ大きさ。となりの部屋に向いた窓からは、光を入れない。2026-12-31）
      const H = (WH) * 0.85;   // 建物の中の壁の高さ（ui/district3d.js と同じ）
      if (W) add(x, y, { hw: W.hw, h0: W.h0, h1: W.h1, shape: 'grid', k: 1 });
      else if (map.terrain === 'inn' && innShojiAt(x, y) && (x + y) % 2 === 0) add(x, y, { hw: T * 0.44, h0: H * 0.36, h1: H * 0.94, shape: 'shoji', k: 0.55 });   // 腰板の上から（2026-12-29）
      continue;
    }
    if (castle) {
      if (castleWallStyle(castle, map, x, y) === 'window' && !torchAt(map, x, y)) {   // 窓の絵（ui/brothelWalls.js）と同じ所から。燭台の掛かるマスには、窓が無い
        const H = WH * (map.tallMask?.[i] ? tallMul : 1), S = castleWindowSpan(Math.max(1, Math.round(H / RISE)));
        add(x, y, { hw: T * CASTLE_WINDOW_W / 2, h0: H * (1 - S.v1), h1: H * (1 - S.v0), shape: 'arch', k: 1.05 });
      }
      continue;
    }
    if (!exp?.mansion) continue;
    const kind = KINDS.find((q) => wallOfKindAt(exp, map, q, x, y));
    if (!kind) {   // 廊下・玄関・客室の高窓（部屋の壁の絵が先に決まる所には、この窓の絵は出ない。ui/mansion3d.js）
      if (decor?.windows?.has(i) && !PLAIN_WALLS.some((q) => wallOfKindAt(exp, map, q, x, y))) add(x, y, { hw: 23, h0: 54 * K, h1: 146 * K, shape: 'arch', k: 1 });
      continue;
    }
    const O = OLD[kind];
    if (O) { if (O.at(x, y) && !torchAt(map, x, y) && map.deco[i + map.w] !== DECO.GCLOCK) add(x, y, O); continue; }   // 燭台・柱時計のあるマスは、窓の無い壁（2026-12-31）
    // 足す窓：両どなりも壁・北の 3 マスも壁（となりの部屋に向いた窓は作らない）・燭台と鏡の無い所
    const S = NEW[kind];
    if (!wall(x - 1, y) || !wall(x + 1, y) || map.deco[i - 1] || map.deco[i + 1] || !flat(x, y + 2) || torchAt(map, x, y) || (S.at && !S.at(x, y))) continue;
    if (!wall(x, y - 1) || !wall(x, y - 2) || !wall(x, y - 3) || mirrored?.(x, y) || nearHearth(map, x, y) || map.deco[i + map.w] === DECO.GCLOCK) continue;
    const key = `${kind}:${y}`;
    if (x - (last[key] ?? -99) < S.every) continue;
    last[key] = x;
    add(x, y, S, { add: true, kind });
  }
  return L;
}

// ---------------- 光の落ちる所 ----------------
/** 影の向きから、光の落ちる向き（高さ 1 あたり） */
const slope = (A) => ({ x: A.dir.x * 0.5 / 58, y: Math.max(0.52, Math.min(1, A.dir.y)) / 58 });
/** 窓の光の落ちる四角（ワールド）：窓の (u, 高さ h) → 床 */
function castAt(w, A, T, u, h) {
  const s = slope(A);
  return { x: (w.x + 0.5) * T + (u - 0.5) * 2 * w.hw * 1.08 + s.x * h * T, y: (w.y + 1) * T + s.y * h * T };
}
/** 光の落ちてよいマス（床で、高さの無い所） */
function cellsOf(w, A, T, map) {
  if (w.cells && w.cellT === A.time) return w.cells;
  w.cellT = A.time;
  const p = [castAt(w, A, T, 0, w.h0), castAt(w, A, T, 1, w.h0), castAt(w, A, T, 0, w.h1), castAt(w, A, T, 1, w.h1)];
  const x0 = Math.floor((Math.min(...p.map((q) => q.x)) - 6) / T), x1 = Math.floor((Math.max(...p.map((q) => q.x)) + 6) / T);
  const y0 = w.y + 1, y1 = Math.floor((Math.max(...p.map((q) => q.y)) + 6) / T);
  const list = [];
  let miss = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * map.w + x;
    const ok = x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[i] !== TILE.WALL && !(map.height && map.height[i]);
    if (ok) list.push(x, y); else miss++;
  }
  w.full = miss === 0;
  w.cells = list;
  return list;
}

const spots = { grid: [2, 3], arch: [2, 4], lancet: [2, 5], shoji: [3, 5] };
/** 窓の形の光（64×96。上が窓の上）：格子のすき間ごとの、ふちのぼけた光 */
function castArt(shape, col, seed) {
  return art(`cast:${shape}:${col}:${seed}`, 72, 104, (g) => {
    const X = 4, Y = 4, W = 64, H = 96;
    const outline = () => {
      g.beginPath();
      if (shape === 'round' || shape === 'rose') g.ellipse(X + W / 2, Y + H / 2, W / 2, H / 2, 0, 0, Math.PI * 2);
      else if (shape === 'arch') { g.moveTo(X, Y + H); g.lineTo(X, Y + 26); g.ellipse(X + W / 2, Y + 26, W / 2, 26, 0, Math.PI, 0); g.lineTo(X + W, Y + H); g.closePath(); }
      else if (shape === 'lancet' || shape === 'stained') { g.moveTo(X, Y + H); g.lineTo(X, Y + 34); g.quadraticCurveTo(X, Y + 8, X + W / 2, Y); g.quadraticCurveTo(X + W, Y + 8, X + W, Y + 34); g.lineTo(X + W, Y + H); g.closePath(); }
      else g.rect(X, Y, W, H);
    };
    const paint = () => {
      g.save();
      outline();
      g.clip();
      if (shape === 'stained') {   // 色ガラス：ひし形の色の面と、上の薔薇窓
        for (let j = 0; j < 12; j++) for (let i = 0; i < 6; i++) { g.fillStyle = `rgb(${GLASS_COLS[Math.floor(hashRoom(i * 3 + seed, j, 5) * GLASS_COLS.length)]})`; g.fillRect(X + (i * W) / 6, Y + (j * H) / 12, W / 6 + 0.5, H / 12 + 0.5); }
        g.fillStyle = 'rgb(255,120,180)'; g.beginPath(); g.ellipse(X + W / 2, Y + 24, 20, 16, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgb(255,220,238)'; for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.ellipse(X + W / 2 + Math.cos(a) * 11, Y + 24 + Math.sin(a) * 9, 4.4, 3.6, 0, 0, Math.PI * 2); g.fill(); }
      } else { g.fillStyle = `rgb(${col})`; g.fillRect(X, Y, W, H); }
      g.globalCompositeOperation = 'destination-out';   // 格子・枠の影
      g.fillStyle = shape === 'shoji' ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.88)';
      if (shape === 'bars') for (let k = 1; k < 4; k++) g.fillRect(X + (k * W) / 4 - 4, Y, 8, H);
      else if (shape === 'round') { g.fillRect(X + W / 2 - 2.5, Y, 5, H); g.fillRect(X, Y + H / 2 - 4, W, 8); }
      else if (shape === 'rose') {   // 薔薇窓：放射の桟と、まん中のハート
        g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,0.88)';
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.2; g.beginPath(); g.moveTo(X + W / 2 + Math.cos(a) * 11, Y + H / 2 + Math.sin(a) * 16); g.lineTo(X + W / 2 + Math.cos(a) * 34, Y + H / 2 + Math.sin(a) * 50); g.stroke(); }
        g.beginPath(); g.ellipse(X + W / 2, Y + H / 2, 12, 17, 0, 0, Math.PI * 2); g.stroke();
      } else if (shape === 'stained') { g.fillStyle = 'rgba(0,0,0,0.5)'; for (let k = 1; k < 12; k++) g.fillRect(X, Y + (k * H) / 12 - 0.8, W, 1.6); g.fillRect(X + W / 2 - 1.5, Y + 40, 3, H); }
      else {
        const [nx, ny] = spots[shape] ?? spots.grid;
        const b = shape === 'shoji' ? 3 : 5;
        for (let k = 1; k < nx; k++) g.fillRect(X + (k * W) / nx - b / 2, Y, b, H);
        for (let k = 1; k < ny; k++) g.fillRect(X, Y + (k * H) / ny - b * 0.7, W, b * 1.4);
      }
      g.restore();
    };
    // ふちのぼけ：上（遠くに落ちる所）ほど、ぼける（窓から遠いので）
    const tmp = document.createElement('canvas');
    tmp.width = 72; tmp.height = 104;
    const g0 = g;
    g = tmp.getContext('2d');
    paint();
    g = g0;
    for (const [b, a] of [[4, 0.35], [1.4, 0.75]]) { g.save(); g.filter = `blur(${b}px)`; g.globalAlpha = a; g.drawImage(tmp, 0, 0); g.restore(); }
  });
}
const power = (w, A) => w.k * (0.62 + 0.62 * A.keyK) * (A.cloudK ?? 1);   // cloudK：雲のかげり（ui/life/life.js）
const seen = (map, w) => { const j = w.i + map.w; return domainCovers(map, w.x, w.y) ? 0 : !map.explored[w.i] && !map.explored[j] ? 0 : map.visible[w.i] || map.visible[j] || map.visible[j + map.w] ? 1 : 0.42; };
const near = (w, xa, xb, ya, yb) => w.x >= xa - 3 && w.x <= xb + 3 && w.y >= ya - 4 && w.y <= yb + 1;

/** 床に落ちた光（床の絵に。足し合わせ） */
export function drawWindowPools(g, map, A, L, { T, xa, xb, ya, yb, time }) {
  if (!canMake() || !L.all.length) return;
  g.save();
  g.imageSmoothingEnabled = true;
  g.globalCompositeOperation = 'screen';
  for (const w of L.all) {
    if (!near(w, xa, xb, ya, yb)) continue;
    const vis = seen(map, w);
    if (!vis) continue;
    const cells = cellsOf(w, A, T, map);
    if (cells.length < 4) continue;
    const a = 0.95 * power(w, A) * vis * (0.94 + 0.06 * Math.sin(time * 0.3 + w.x));
    g.save();
    if (!w.full) { g.beginPath(); for (let k = 0; k < cells.length; k += 2) g.rect(cells[k] * T, cells[k + 1] * T, T, T); g.clip(); }
    const p1 = castAt(w, A, T, 0, w.h1), p0 = castAt(w, A, T, 0, w.h0);   // 窓の上（遠く）・下（壁ぎわ）
    g.transform((w.hw * 2.16) / 64, 0, (p0.x - p1.x) / 96, (p0.y - p1.y) / 96, p1.x, p1.y);
    g.globalAlpha = Math.min(1, a);
    g.drawImage(castArt(w.shape, A.beam, w.shape === 'stained' ? (w.x * 5 + w.y) % 4 : 0), -4, -4);
    g.restore();
  }
  g.restore();
}

/** 光の帯の絵（48×96）：上（窓）が濃く、下（床）へ消える・左右のふちはぼける */
const rayArt = (col, v) => art(`ray:${col}:${v}`, 48, 96, (g) => {
  for (let x = 0; x < 48; x++) {
    const u = (x + 0.5) / 48;
    const e = Math.min(1, u / 0.22, (1 - u) / 0.22);
    const a = e * e * (3 - 2 * e) * (0.7 + 0.2 * Math.sin(u * 15 + v * 2) + 0.12 * Math.sin(u * 37 + v * 5));
    const gr = g.createLinearGradient(0, 0, 0, 96);
    gr.addColorStop(0, `rgba(${col},${(a * 0.55).toFixed(3)})`);
    gr.addColorStop(0.12, `rgba(${col},${(a * 0.8).toFixed(3)})`);
    gr.addColorStop(0.6, `rgba(${col},${(a * 0.34).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(x, 0, 1, 96);
  }
});

/** 1 行ぶん（壁のあと・キャラの前）：足した窓の絵と、窓から床への光の帯 */
export function drawWindowRow(g, map, A, L, y, { T, P, camX, camY, time, alphaOf = () => 1 }) {
  const row = L.rows.get(y);
  if (!canMake() || !row) return;
  for (const w of row) {
    if (!map.explored[w.i]) continue;
    const al = alphaOf(w.i);
    const vis = seen(map, w);
    if (al <= 0.02 || !vis) continue;
    const yW = (y + 1) * T + 0.6 - camY;
    const cx = (w.x + 0.5) * T - camX;
    if (w.add) {
      const pad = 10;
      const tl = P.ground(cx - w.hw - pad, yW, w.h1 + pad), tr = P.ground(cx + w.hw + pad, yW, w.h1 + pad), br = P.ground(cx + w.hw + pad, yW, w.h0 - pad), bl = P.ground(cx - w.hw - pad, yW, w.h0 - pad);
      if (tl.z > 40) {
        const im = frameArt(w, A);
        const d = map.visible[w.i] ? 1 : 0.55;
        if (glSceneActive()) glQuad(im, tl, tr, br, bl, 0, 0, im.width, im.height, [d, d, d, al]);
        else { g.save(); g.globalAlpha *= al * d; P.board(g, im, cx - w.hw - pad, cx + w.hw + pad, yW, w.h1 + pad, w.h0 - pad); g.restore(); }
      }
    }
    // 光の帯：窓の中ほどから、床の光のまん中へ
    if (w.shape === 'shoji' || (w.shape === 'stained' && w.x % 2)) continue;
    const cells = cellsOf(w, A, T, map);
    if (cells.length < 4) continue;
    const hm = w.h0 + (w.h1 - w.h0) * 0.72;
    const f0 = castAt(w, A, T, 0, hm), f1 = castAt(w, A, T, 1, hm);
    const q0 = P.ground(cx - w.hw, yW, hm), q1 = P.ground(cx + w.hw, yW, hm);
    const q2 = P.ground(f1.x - camX, f1.y - camY, 0), q3 = P.ground(f0.x - camX, f0.y - camY, 0);
    if (q0.z <= 40 || q2.z <= 40) continue;
    const col = w.shape === 'stained' ? GLASS_COLS[(w.x * 7 + y) % GLASS_COLS.length] : A.beam;
    const a = 0.6 * power(w, A) * vis * al * (0.88 + 0.12 * Math.sin(time * 0.4 + w.x * 2));
    const im = rayArt(col, w.x % 3);
    if (glSceneActive()) glQuad(im, q0, q1, q2, q3, 0, 0, 48, 96, [1, 1, 1, a]);
    else { g.save(); g.globalAlpha *= a; g.imageSmoothingEnabled = true; g.transform((q1.x - q0.x) / 48, 0, (q3.x - q0.x) / 96, (q3.y - q0.y) / 96, q0.x, q0.y); g.drawImage(im, 0, 0); g.restore(); }
  }
}

/** 光の場に足す光：床の光・窓のまわりの壁。at(wx, wy, h)：画面の点 */
//   cover(wx, wy, h, y)：その点が、手前の壁に隠れる度合い（0〜1。view/lights.js。2026-12-31：手前の壁の面に、窓の光が丸く写っていた）
export function windowLights(map, A, L, { T, xa, xb, ya, yb, at, k, cover = () => 0 }) {
  const out = [];
  for (const w of L.all) {
    if (!near(w, xa, xb, ya, yb)) continue;
    const vis = seen(map, w);
    if (!vis) continue;
    const p = power(w, A) * vis;
    const m0 = castAt(w, A, T, 0.5, (w.h0 + w.h1) / 2);
    const f = at(m0.x, m0.y, 0);
    const stained = w.shape === 'stained';
    const col = stained ? GLASS_COLS[(w.x * 7 + w.y) % GLASS_COLS.length] : A.beam;
    const cells = cellsOf(w, A, T, map), kf = 1 - cover(m0.x, m0.y, 0), kw = 1 - cover((w.x + 0.5) * T, (w.y + 1) * T, (w.h0 + w.h1) / 2);
    if (cells.length >= 4 && kf > 0.02) out.push({ x: f.x, y: f.y, r: T * 2 * f.s * k, ry: T * 1.35 * f.s * k, i: Math.min(1, 1.25 * p) * (stained ? 0.75 : 1) * kf, col, glow: 0.09 * p * kf });
    if (kw <= 0.02) continue;
    const g = at((w.x + 0.5) * T, (w.y + 1) * T, (w.h0 + w.h1) / 2);
    out.push({ x: g.x, y: g.y, r: Math.max(T * 1.1, (w.h1 - w.h0) * 0.95) * g.s * k, i: Math.min(1, 1.15 * p) * kw, col, glow: 0.1 * p * kw });
  }
  return out;
}

// ---------------- 足した窓の絵 ----------------
/** 外の景色（その階の時刻の空・月・星・庭の木立）と、部屋に合う枠・カーテン */
function frameArt(w, A) {
  const pad = 10, W = (w.hw + pad) * 2, H = w.h1 - w.h0 + pad * 2;
  return art(`win:${w.kind}:${A.time}:${W}:${H}`, W, H, (g) => {
    const x0 = pad, x1 = W - pad, y0 = pad, y1 = H - pad, cw = x1 - x0, ch = y1 - y0, cx = W / 2, cy = H / 2;
    const shape = (e) => {
      g.beginPath();
      if (w.shape === 'round' || w.shape === 'rose') g.ellipse(cx, cy, cw / 2 + e, ch / 2 + e, 0, 0, Math.PI * 2);
      else if (w.shape === 'bars') g.rect(x0 - e, y0 - e, cw + e * 2, ch + e * 2);
      else if (w.shape === 'arch') { g.moveTo(x0 - e, y1 + e); g.lineTo(x0 - e, y0 + cw / 2); g.arc(cx, y0 + cw / 2, cw / 2 + e, Math.PI, 0); g.lineTo(x1 + e, y1 + e); g.closePath(); }
      else { g.moveTo(x0 - e, y1 + e); g.lineTo(x0 - e, y0 + cw * 0.8); g.quadraticCurveTo(x0 - e, y0 + cw * 0.2, cx, y0 - e * 1.4); g.quadraticCurveTo(x1 + e, y0 + cw * 0.2, x1 + e, y0 + cw * 0.8); g.lineTo(x1 + e, y1 + e); g.closePath(); }
    };
    g.fillStyle = 'rgba(0,0,0,0.35)'; shape(6.5); g.fill();
    g.fillStyle = w.frame; shape(5); g.fill();
    g.fillStyle = w.trim; shape(2); g.fill();
    g.save();
    shape(0);
    g.clip();
    const sky = g.createLinearGradient(0, y0, 0, y1);
    sky.addColorStop(0, A.sky[0]); sky.addColorStop(0.5, A.sky[1]); sky.addColorStop(1, A.sky[2]);
    g.fillStyle = sky; g.fillRect(x0, y0, cw, ch);
    g.fillStyle = '#ffffff'; for (let k = 0; k < 14 * A.stars; k++) g.fillRect(x0 + hashRoom(k, 1, 3) * cw, y0 + hashRoom(k, 2, 3) * ch * 0.7, 1.2, 1.2);
    if (A.orb) {
      const r = Math.min(9, cw * 0.17), mx = cx + cw * 0.14, my = y0 + ch * (A.orb.kind === 'sun' ? 0.62 : 0.34);
      const gl = g.createRadialGradient(mx, my, 0, mx, my, r * 3.4);
      gl.addColorStop(0, `rgba(${A.key},0.75)`); gl.addColorStop(1, `rgba(${A.key},0)`);
      g.fillStyle = gl; g.fillRect(x0, y0, cw, ch);
      g.fillStyle = A.orb.tint ?? (A.orb.kind === 'sun' ? '#fff0c4' : '#f8f4ff'); g.beginPath(); g.arc(mx, my, r, 0, Math.PI * 2); g.fill();
      if ((A.orb.phase ?? 1) < 0.9) { g.fillStyle = A.sky[1]; g.beginPath(); g.arc(mx - r * 0.7, my - r * 0.3, r * 0.92, 0, Math.PI * 2); g.fill(); }
    }
    g.fillStyle = A.sil[1];   // 庭の木立
    g.beginPath(); g.moveTo(x0, y1); for (let k = 0; k <= 7; k++) g.lineTo(x0 + (cw * k) / 7, y1 - ch * (0.1 + 0.13 * hashRoom(k, 8))); g.lineTo(x1, y1); g.closePath(); g.fill();
    if (A.rain) { g.strokeStyle = 'rgba(200,214,255,0.4)'; g.lineWidth = 1; for (let k = 0; k < 16; k++) { const rx = x0 + hashRoom(k, 4) * cw, ry = y0 + hashRoom(k, 5) * ch; g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 1.5, ry + 9); g.stroke(); } }
    g.fillStyle = 'rgba(255,255,255,0.16)';   // ガラスの照り
    g.beginPath(); g.moveTo(x0 + 2, y1); g.lineTo(x0 + cw * 0.5, y0); g.lineTo(x0 + cw * 0.72, y0); g.lineTo(x0 + cw * 0.22, y1); g.closePath(); g.fill();
    g.fillStyle = w.frame; g.strokeStyle = w.frame;   // 桟
    if (w.shape === 'bars') for (let k = 1; k < 4; k++) g.fillRect(x0 + (k * cw) / 4 - 1.5, y0, 3, ch);
    else if (w.shape === 'rose') {
      g.lineWidth = 2;
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + 0.2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); g.lineTo(cx + Math.cos(a) * cw * 0.55, cy + Math.sin(a) * cw * 0.55); g.stroke(); }
      g.fillStyle = '#ff8fc0'; g.strokeStyle = w.trim; g.beginPath(); g.moveTo(cx, cy + 8); g.bezierCurveTo(cx - 12, cy, cx - 7, cy - 9, cx, cy - 3); g.bezierCurveTo(cx + 7, cy - 9, cx + 12, cy, cx, cy + 8); g.fill(); g.stroke();
    } else if (w.shape === 'round') { g.fillRect(cx - 1.2, y0, 2.4, ch); g.fillRect(x0, cy - 1.2, cw, 2.4); }
    else { g.fillRect(cx - 1.2, y0, 2.4, ch); const n = Math.max(3, Math.round(ch / 24)); for (let k = 1; k < n; k++) g.fillRect(x0, y0 + (k * ch) / n - 1, cw, 2); }
    g.restore();
    if (w.shape !== 'round' && w.shape !== 'rose') { g.fillStyle = w.frame; g.fillRect(x0 - 8, y1 + 3, cw + 16, 5); g.fillStyle = w.trim; g.fillRect(x0 - 8, y1 + 3, cw + 16, 1.4); }   // 窓台
    if (w.drape) for (const s of [-1, 1]) {   // 左右に寄せたカーテン
      const ex = s < 0 ? x0 - 7 : x1 + 7, inn = s < 0 ? x0 + cw * 0.2 : x1 - cw * 0.2;
      g.fillStyle = w.drape[0];
      g.beginPath(); g.moveTo(ex, y0 - 6); g.lineTo(cx + s * cw * 0.16, y0 - 6); g.quadraticCurveTo(inn, y0 + ch * 0.4, inn - s * -3, y0 + ch * 0.6); g.quadraticCurveTo(inn, y0 + ch * 0.75, s < 0 ? x0 : x1, y1 + 2); g.lineTo(ex, y1 + 2); g.closePath(); g.fill();
      g.strokeStyle = w.drape[1]; g.lineWidth = 1.3;
      for (let k = 1; k < 3; k++) { g.beginPath(); g.moveTo(ex - s * k * 4, y0 - 4); g.quadraticCurveTo(inn, y0 + ch * 0.45, ex - s * k * 3, y1); g.stroke(); }
      g.fillStyle = w.trim; g.fillRect(Math.min(ex, inn), y0 + ch * 0.6, Math.abs(ex - inn), 2);
    }
    if (w.drape) { g.fillStyle = w.trim; g.fillRect(x0 - 9, y0 - 8, cw + 18, 2.4); }
  });
}
