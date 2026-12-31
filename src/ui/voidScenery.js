// File: src/ui/voidScenery.js
// マップの外・部屋のあいだの「何も無い所」の景色（2026-12-10）。前は真っ黒だった所に、ステージ・マップに合った上面と飾りを描く。
//   ・描くマス：壁のうち、まだ壁として描いていないもの（奥の岩・見ていない壁）と、マップの外。見た所から R マスまで（遠いほど暗く）
//     見ていない床は描かない（暗いすき間＝通り道のまま。道を明かさない）
//   ・上面：壁の天板と同じ高さ（WH）。テーマごとの絵（岩・苔・水晶の脈・鉄の格子・配管・崩れた本・桃色の大理石 …）
//     配管・梁は、行・列ごとに決めて、となりのマスへ続く
//   ・面（2026-12-28）：まだ見ていない床の側には、ふちから下の面も描く（下ほど闇に沈む）。上面だけだと、板が浮いて、壁とのあいだに穴があるように見えた
//   ・飾り：上面に立つ小さな立体（水晶・石筍・鉄の檻・湯気・本の山・ろうそく …）。灯るものは、明かりの地図にも（voidLights）
//   ・主人公の手前（南）の数マスは、壁と同じく透ける
//   テーマは themeOf（ステージ・地形）で選ぶ。ステージ 2〜5 のテーマは、ほかのファイルから registerVoidTheme で足す
import { tileHash } from './mapRealism.js';
import { glQuad } from './glScene.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { canMake } from '../core/util.js';
import { TILE, DECO } from '../dungeon/tiles.js';

const SC = 2;
const cache = gpuCache(new Map());
/** 絵を 1 度だけ作る（SC 倍の細かさ。w, h は論理の大きさ） */
export function voidArt(key, w, h, paint, sc = SC) {
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = Math.round(w * sc);
    c.height = Math.round(h * sc);
    const g = c.getContext('2d');
    g.scale(sc, sc);
    paint(g);
    c.lw = w;
    c.lh = h;
    cache.set(key, c);
  }
  return c;
}

export function heartPath(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.closePath();
}

// ---------------- テーマの登録 ----------------
const THEMES = new Map();
/**
 * テーマ：{ cap(x, y, T) → 上面の絵（キャンバス）, props: [{ rate, salt, sprite(v) → 絵, w, h（ワールドの量）, light?: { col, i, r, h }, anim?(g, q, s, time, seed) }],
 *   R（描く距離）, glow（遠くの暗さの色）}
 */
export function registerVoidTheme(id, def) { THEMES.set(id, def); }

/** その階の景色のテーマ（null：描かない） */
export function voidThemeOf(map) {
  if (!map) return null;
  const st = map.stageId ?? 'dungeon';
  if (map.voidTheme) return map.voidTheme;
  if (st === 'dungeon' || !map.stageId) {
    if (map.boss || map.terrain === 'boss') return THEMES.has('d_atrium') ? 'd_atrium' : null;
    const t = map.terrain ?? 'stone';
    return THEMES.has(`d_${t}`) ? `d_${t}` : 'd_stone';
  }
  const hook = THEME_PICKERS.get(st);
  return hook ? hook(map) : null;
}
const THEME_PICKERS = new Map();
/** ステージごとのテーマの選び方（ステージ 2〜5 のファイルから） */
export function registerVoidPicker(stageId, fn) { THEME_PICKERS.set(stageId, fn); }

// ---------------- 見た所からの距離 ----------------
const distCache = new WeakMap();
/** 見たことのあるマスからの距離（8 方向。0.4 秒ごとに数え直す） */
function exploredDist(map) {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  let e = distCache.get(map);
  if (e && now - e.t < 400) return e.d;
  const { w, h } = map;
  const d = e?.d?.length === w * h ? e.d : new Uint8Array(w * h);
  d.fill(255);
  for (let i = 0; i < w * h; i++) if (map.explored[i]) d[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    let v = d[i];
    if (!v) continue;
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (y > 0) { v = Math.min(v, d[i - w] + 1); if (x > 0) v = Math.min(v, d[i - w - 1] + 1); if (x < w - 1) v = Math.min(v, d[i - w + 1] + 1); }
    d[i] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    let v = d[i];
    if (!v) continue;
    if (x < w - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + 1); if (x > 0) v = Math.min(v, d[i + w - 1] + 1); }
    d[i] = v;
  }
  distCache.set(map, { t: now, d });
  return d;
}

/** 見た所から何マスか（マップの中のマス） */
export const seenDist = (map, x, y) => exploredDist(map)[y * map.w + x];

const BRIDGE = 6;   // これより広い抜けは、まだ見ていない所として、暗いまま残す（マス）
const bridgeCache = new WeakMap();
/**
 * 上面のかたまりの、まん中の抜け（2026-12-31）：見た所から R マスまでしか描かないので、R の 2 倍より厚いかたまりは、まん中が細く抜けて、
 *   高い所から見ると、屋根の中に空が見えた。両がわ（東西か南北）を描いているあいだの、狭い抜けは、つづけて描く。
 *   d：見た所からの距離の表。solid(i)：上面のあるマスか（床をまたいでは、つながない。見ていない床の中の柱が、ぽつんと現れるため）
 */
export function bridgeGaps(d, w, h, R, solid, most = BRIDGE) {
  const out = new Uint8Array(w * h);
  const line = (at, n) => {
    let from = -1;   // さいごに描いたマス
    for (let k = 0; k < n; k++) {
      if (!solid(at(k))) { from = -1; continue; }
      if (d[at(k)] > R) continue;
      if (from >= 0 && k - from > 1 && k - from - 1 <= most) for (let q = from + 1; q < k; q++) out[at(q)] = 1;
      from = k;
    }
  };
  for (let y = 0; y < h; y++) line((k) => y * w + k, w);
  for (let x = 0; x < w; x++) line((k) => k * w + x, h);
  return out;
}
function bridged(map, i, R) {
  const d = exploredDist(map), t = distCache.get(map).t;
  let e = bridgeCache.get(map);
  if (!e || e.t !== t || e.R !== R) bridgeCache.set(map, e = { t, R, on: bridgeGaps(d, map.w, map.h, R, (j) => map.tiles[j] === TILE.WALL || Boolean(map.roofed?.[j])) });
  return e.on[i] === 1;
}

/** そのマスに景色を描くか：距離（描かないなら -1） */
function voidCellDist(map, x, y, R, th = null) {
  const { w, h } = map;
  const cx = Math.max(0, Math.min(w - 1, x));
  const cy = Math.max(0, Math.min(h - 1, y));
  const out = Math.max(Math.abs(x - cx), Math.abs(y - cy));
  const i = cy * w + cx;
  if (!out) {
    if (map.tiles[i] !== TILE.WALL && !map.roofed?.[i]) return -1;   // 床：見ていなくても描かない（暗いすき間＝通り道）。地上から見た地下の上は、岩（2026-12-31）
    if (map.explored[i] && (map.edge[i] || th?.skipExplored)) return -1;   // 壁として描く（skipExplored：見た壁は、ステージの描き方で描いてある）
    const dk = map.deco[i];
    if (dk === DECO.VOID) return -1;   // 吹き抜け・奈落（見ていなくても、ふたをしない）
    if (map.explored[i] && (dk === DECO.WATER || dk === DECO.FOUNTAIN)) return -1;
  }
  const d = exploredDist(map)[i] + out;
  return d <= R ? d : !out && bridged(map, i, R) ? R : -1;
}

/** 景色の上面の絵（そのマスの） */
export const voidCapAt = (map, x, y, T) => THEMES.get(voidThemeOf(map)).cap(x, y, T, map);
/** まだ見ていないマスの、地面の明るさ（％。0：描かない＝闇）。上面より、ずっと暗い */
export function voidDeep(map, x, y) {
  const R = THEMES.get(voidThemeOf(map))?.R ?? 4, d = exploredDist(map)[y * map.w + x];
  return Math.round(74 * Math.max(0, 1 - Math.max(0, d - 1) / (R + 1)));
}

/** まだ見ていない床・吹き抜けに面した側（西・東・南）：上面だけだと、板が宙に浮いて見える（2026-12-28） */
function dropSides(map, x, y) {
  const open = (xx, yy) => { if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) return false; const i = yy * map.w + xx; return !map.roofed?.[i] && (map.tiles[i] !== TILE.WALL || map.deco[i] !== DECO.NONE); };   // 街灯・家具のような低い物の側も（となりが背の高い壁なら、その天板に隠れるので、描いても見えない）
  const w = open(x - 1, y), e = open(x + 1, y), s = open(x, y + 1);
  return w || e || s ? { w, e, s } : null;
}
/** 上面のふちから下の、岩・建物の面。下ほど闇に沈む（底の道は、見るまで分からない）。k：ふちの明るさ */
export function dropFace(P, img, ax, ay, bx, by, WH, T, k, a) {
  const G = (x, y, h) => P.ground(x, y, h), deep = Math.min(WH, T * 2);
  for (let n = 0, h0 = WH; h0 > WH - deep; n++) {
    const h1 = Math.max(WH - deep, h0 - T), t0 = (WH - h0) / deep, t1 = (WH - h1) / deep;
    const dark = (t) => k * (0.12 + 0.88 * (1 - t) ** 1.4), c0 = dark(t0), c1 = dark(t1), p = [c0, c0, c0, a], q = [c1, c1, c1, a];
    glQuad(img, G(ax, ay, h0), G(bx, by, h0), G(bx, by, h1), G(ax, ay, h1), 0, 0, img.width, img.height * ((h0 - h1) / T), [p, p, q, q]);
    h0 = h1;
  }
  if (WH > deep) glQuad(null, G(ax, ay, WH - deep), G(bx, by, WH - deep), G(bx, by, 0), G(ax, ay, 0), 0, 0, 0, 0, [0.02, 0.01, 0.03, a]);
}

// ---------------- 明かり（dungeonView.lightsPersp へ） ----------------
export const voidLights = [];

/**
 * 1 行ぶんの景色（行の壁より先に）。ctx：{ map, y, xa, xb, T, P, cam, WH, time, gl, hero（主人公の行・列。手前を透かす）, fade（遠くの端の薄さ）}
 *   gl：GPU にためる（glQuad）。でなければ 2D
 */
export function drawVoidRow(g, ctx) {
  if (!canMake()) return;
  const { map, y, T, P, cam, WH, time, gl } = ctx;
  const id = ctx.theme ?? voidThemeOf(map);
  const th = id ? THEMES.get(id) : null;
  if (!th) return;
  const R = th.R ?? 4;
  const cells = [];
  for (let x = ctx.xa; x <= ctx.xb; x++) {
    const d = th.cellOk ? (th.cellOk(map, x, y) ? 0 : -1) : voidCellDist(map, x, y, R, th);   // cellOk：描くマスを、テーマが決める（街の屋上の飾り）
    if (d >= 0) cells.push([x, d]);
  }
  if (!cells.length) return;
  const camCol = (P.tx + cam.x) / T - 0.5;
  cells.sort((a, b) => Math.abs(b[0] - camCol) - Math.abs(a[0] - camCol));
  const hp = ctx.hero;
  const alphaOf = (x) => {
    let a = ctx.fade ?? 1;
    if (hp) {
      const dy = y - hp.y;
      const dx = Math.abs(x - hp.x);
      if (!gl && dy > 0.2 && dy < 5.2 && dx < 2.8) a *= dx <= 1.7 ? 0.22 : 0.22 + (dx - 1.7) * 0.7;   // GPU では、点ごとに溶ける（ui/wallMelt.js。行と種類は、呼ぶ側が glFx で決める）
    }
    return a;
  };
  const props = [];
  const front = hp ? 1 - 0.5 * Math.max(0, Math.min(1, y - hp.y)) : 1;   // 主人公より手前の上面は、暗く（明るいままだと、床に見える。2026-12-31）
  for (const [x, d] of cells) {
    const a = alphaOf(x);
    if (a <= 0.01) continue;
    const k = Math.max(0.18, 1 - Math.max(0, d - 1) / R * 0.85) * front;
    const x0 = x * T - cam.x, y0 = y * T - cam.y;
    if (!th.propsOnly) {
    const img = th.cap(x, y, T, map);
    const A = P.ground(x0, y0, WH), B = P.ground(x0 + T, y0, WH), C = P.ground(x0 + T, y0 + T, WH), D = P.ground(x0, y0 + T, WH);
    const drop = th.cellOk ? null : dropSides(map, x, y);
    if (gl) {
      if (drop) {
        if (drop.w && P.tx < x0) dropFace(P, img, x0, y0, x0, y0 + T, WH, T, k * 0.42, a);
        if (drop.e && P.tx > x0 + T) dropFace(P, img, x0 + T, y0, x0 + T, y0 + T, WH, T, k * 0.5, a);
      }
      glQuad(img, A, B, C, D, 0, 0, img.width, img.height, [k, k, k, a]);
      if (drop?.s) dropFace(P, img, x0, y0 + T, x0 + T, y0 + T, WH, T, k * 0.62, a);
    } else {
      g.save();
      g.globalAlpha *= a;
      P.flat(g, img, 0, 0, img.width, img.height, x0, y0, x0 + T, y0 + T, WH, 2);
      if (k < 0.99) { g.fillStyle = `rgba(0,0,0,${(1 - k).toFixed(3)})`; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.lineTo(C.x, C.y); g.lineTo(D.x, D.y); g.closePath(); g.fill(); }
      g.restore();
    }
    }
    // 飾り（そのマスに 1 つまで）。主人公より手前（カメラの近く）の行には置かない（大きく映って、画面をふさぐ）
    //   2026-12-24：1 行ぶんで、なめらかに消える（前は、行をまたいだとたんに消えた）
    const pa = hp ? a * Math.max(0, Math.min(1, hp.y + 1 - y)) : a;
    if (pa <= 0.01) continue;
    for (const pr of th.props ?? []) {
      if (tileHash(x, y, pr.salt) >= pr.rate) continue;
      if (pr.need && !pr.need(map, x, y)) continue;
      props.push({ x, d, k, a: pa, pr });
      break;
    }
  }
  for (const it of props) drawProp(g, ctx, it, th);
}

function drawProp(g, ctx, { x, k, a, pr }, th) {
  const { y, T, P, cam, WH, time, gl } = ctx;
  const ox = (tileHash(x, y, pr.salt + 1) - 0.5) * T * 0.4;
  const oy = (tileHash(x, y, pr.salt + 2) - 0.5) * T * 0.4;
  const q = P.ground(x * T - cam.x + T / 2 + ox, y * T - cam.y + T / 2 + oy, WH);
  if (q.z <= 1) return;
  const v = Math.floor(tileHash(x, y, pr.salt + 3) * (pr.variants ?? 1));
  const img = pr.sprite(v);
  const s = q.s;
  const w = pr.w * s, h = pr.h * s;
  const left = q.x - w / 2, top = q.y - h + (pr.sink ?? 4) * s;
  if (gl) {
    glQuad(img, { x: left, y: top }, { x: left + w, y: top }, { x: left + w, y: top + h }, { x: left, y: top + h }, 0, 0, img.width, img.height, [k, k, k, a]);
  } else {
    g.save();
    g.globalAlpha *= a * (0.35 + 0.65 * k);
    g.drawImage(img, left, top, w, h);
    g.restore();
  }
  if (pr.anim) pr.anim({ g, gl, q, s, time, seed: x * 31 + y * 17, v, k, a, w, h, left, top });
  if (pr.light && a > 0.3) {
    const L = pr.light;
    const lq = P.ground(x * T - cam.x + T / 2 + ox, y * T - cam.y + T / 2 + oy, WH + (L.h ?? pr.h * 0.5));
    const fl = L.flick ? 1 + 0.08 * Math.sin(time * 8 + x * 13 + y) : 1;
    voidLights.push({ x: lq.x, y: lq.y, r: T * (L.r ?? 1.2) * lq.s * fl, i: (L.i ?? 0.6) * k, col: L.col, glow: (L.glow ?? 0.12) * k });
  }
}

/** 光る輪（GPU なら足し合わせの面で） */
export function glowDot(ctx, x, y, r, rgb, alpha) {
  const { g, gl } = ctx;
  const img = glowImg(rgb);
  if (gl) { glQuad(img, { x: x - r, y: y - r }, { x: x + r, y: y - r }, { x: x + r, y: y + r }, { x: x - r, y: y + r }, 0, 0, img.width, img.height, [1, 1, 1, alpha], 'add'); return; }
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha *= alpha;
  g.drawImage(img, x - r, y - r, r * 2, r * 2);
  g.restore();
}
function glowImg(rgb) {
  return voidArt(`vglow:${rgb}`, 32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 1, 16, 16, 16);
    gr.addColorStop(0, `rgba(${rgb},0.9)`);
    gr.addColorStop(0.4, `rgba(${rgb},0.35)`);
    gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
  });
}

/** 絵（スプライト）を、画面の四角に（GPU か 2D） */
export function blit(ctx, img, left, top, w, h, alpha = 1, mode = 'normal') {
  const { g, gl } = ctx;
  if (gl) { glQuad(img, { x: left, y: top }, { x: left + w, y: top }, { x: left + w, y: top + h }, { x: left, y: top + h }, 0, 0, img.width, img.height, [1, 1, 1, alpha], mode); return; }
  g.save();
  if (mode === 'add') g.globalCompositeOperation = 'lighter';
  g.globalAlpha *= alpha;
  g.drawImage(img, left, top, w, h);
  g.restore();
}

// ---------------- 共通の絵の部品 ----------------
/** ごつごつした岩の上面。pal：{ base: [r,g,b], hi, lo } */
export function paintRock(g, T, v, salt, pal) {
  let n = 0;
  const r = () => tileHash(v, n++, salt);
  const [R0, G0, B0] = pal.base;
  g.fillStyle = `rgb(${R0},${G0},${B0})`;
  g.fillRect(0, 0, T, T);
  // 岩のかたまり（輪郭の暗い線と、左上の光）
  for (let i = 0; i < 6; i++) {
    const cx = r() * T, cy = r() * T, rx = T * (0.14 + 0.16 * r()), ry = rx * (0.6 + 0.4 * r());
    const gr = g.createRadialGradient(cx - rx * 0.35, cy - ry * 0.35, 1, cx, cy, rx);
    gr.addColorStop(0, pal.hi);
    gr.addColorStop(0.75, 'rgba(0,0,0,0)');
    gr.addColorStop(1, pal.lo);
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(cx, cy, rx, ry, r() * Math.PI, 0, Math.PI * 2); g.fill();
  }
  // ひび
  g.strokeStyle = pal.lo;
  g.lineWidth = 1;
  for (let k = 0; k < 2; k++) {
    let px = r() * T, py = r() * T;
    g.beginPath(); g.moveTo(px, py);
    for (let j = 0; j < 4; j++) { px += (r() - 0.5) * T * 0.4; py += (r() - 0.5) * T * 0.4; g.lineTo(px, py); }
    g.stroke();
  }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = r() < 0.55 ? 'rgba(0,0,0,0.22)' : 'rgba(220,200,255,0.06)';
    g.fillRect(Math.floor(r() * T), Math.floor(r() * T), 1, 1);
  }
}

/** 光る脈（ひびの中の桃色の光） */
export function paintVein(g, T, v, salt, col = '255,110,190') {
  let n = 0;
  const r = () => tileHash(v, n++, salt);
  const pts = [];
  let px = r() < 0.5 ? 0 : T, py = r() * T;
  pts.push([px, py]);
  for (let j = 0; j < 6; j++) { px += (pts[0][0] === 0 ? 1 : -1) * T / 6; py += (r() - 0.5) * T * 0.3; pts.push([px, Math.max(4, Math.min(T - 4, py))]); }
  const line = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.stroke(); };
  line(4, 'rgba(10,0,16,0.8)');
  line(3, `rgba(${col},0.25)`);
  line(1.4, `rgba(${col},0.9)`);
  line(0.6, 'rgba(255,240,250,0.9)');
}
