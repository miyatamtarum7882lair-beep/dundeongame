// File: src/ui/spriteLife.js
// 立っているキャラの、まばたきと髪の揺れ（2026-12-25）。
//   新しい絵は要らない。いまのドット絵の 1 コマから、その場で作る：
//     ・まばたき：目の枠（シートの JSON の eyes。tools/sprite-eyes.mjs が探す）の中だけを、まぶたの肌とまつげに塗り替えた小さな絵を、上に重ねる
//     ・髪の揺れ：髪（緑で塗ってある画素。ui/hairTint.js）の、体から離れている側の端だけを、行ごとに左右へ動かした絵を作って、覚えておく。
//       体・顔・服は 1 画素も動かさない。体の側の端は止めるので、すき間もできない
//   上の半分（〜Pixels・hairMaskOf・swayRows）は、画素の並びだけを扱う（ブラウザ無しで確かめられる）。下の半分が、シートごとに覚える所
import { B } from '../data/balance.js';
import { isHairColor } from './hairTint.js';
import { onGpuReset } from './gpuReset.js';

export const SWAY_PHASES = 12;      // 1 周りを何枚で描くか（同じ形になる枚は、1 つを使い回す）
export const LID = { open: 0, half: 1, shut: 2 };

const lumOf = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;

// ---------------- 画素だけの計算 ----------------

/** 髪の画素（1）。rule：髪を緑で塗っていないシート（主人公など）の決まり { hue: [下, 上], sat, maxY }、または { none: true }（髪を見分けない＝揺らさない）（JSON の hair） */
export function hairMaskOf(d, w, h, rule = null) {
  const m = new Uint8Array(w * h);
  const yEnd = rule?.maxY ?? h;
  for (let y = 0; y < yEnd && y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (!d[i + 3]) continue;
    if (rule ? ruleHair(d[i], d[i + 1], d[i + 2], rule) : isHairColor(d[i], d[i + 1], d[i + 2])) m[y * w + x] = 1;
  }
  return rule ? bigOnly(m, w, h) : m;
}

/** 色だけで髪を決めるシート：服の影など、同じ色の小さなかたまりを除く（いちばん大きいかたまりの 1/5 より小さいもの） */
function bigOnly(m, w, h) {
  const list = groups(m, w, h);
  const min = Math.max(0, ...list.map((g) => g.length)) / 5;
  const out = new Uint8Array(w * h);
  for (const g of list) if (g.length >= min) for (const i of g) out[i] = 1;
  return out;
}

/** つながった画素のかたまり（8 方向）の一覧。画素の番号の並び */
function groups(m, W, H) {
  const seen = new Uint8Array(W * H), out = [];
  for (let s = 0; s < W * H; s++) {
    if (!m[s] || seen[s]) continue;
    const list = [s]; seen[s] = 1;
    for (let q = 0; q < list.length; q++) {
      const x = list[q] % W, y = (list[q] / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; const i = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < H && m[i] && !seen[i]) { seen[i] = 1; list.push(i); } }
    }
    out.push(list);
  }
  return out;
}

/**
 * 目のまわりで使う、髪の画素：はっきりした緑か、それに触れている暗い線だけ。灰色のひとみ・まつげの、わずかに緑がかった画素は、目のうち。
 *   髪を緑で塗っていない絵は、空（茶色の髪と、茶色の目が、見分けられないので、枠の中は、ぜんぶ目とみなす）
 */
export function clearHair(d, mask, w, h, rule = null) {
  const out = new Uint8Array(w * h);
  if (rule) return out;
  const green = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (mask[i]) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, g, b); if (mx >= 90 && (mx - Math.min(r, g, b)) / mx > 0.45) green[i] = 1; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (mask[i] && (green[i] || (x && green[i - 1]) || (x < w - 1 && green[i + 1]) || (y && green[i - w]) || (y < h - 1 && green[i + w]))) out[i] = 1; }
  return out;
}

function ruleHair(r, g, b, { none, hue, sat = 0.3, val = [0.1, 0.8] }) {
  if (none) return false;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
  if (!c || c / mx < sat || mx / 255 < val[0] || mx / 255 > val[1]) return false;
  let k = mx === r ? ((g - b) / c) % 6 : mx === g ? (b - r) / c + 2 : (r - g) / c + 4;
  k = (k * 60 + 360) % 360;
  return hue[0] <= hue[1] ? k >= hue[0] && k <= hue[1] : k >= hue[0] || k <= hue[1];
}

/** 揺れが始まる高さ：目の下の端。目の無いコマ（後ろ姿）は、髪の上から 45 画素。rule.top：髪を緑で塗っていない絵の、決めた高さ */
export function swayTop(mask, w, h, eyes = null, rule = null) {
  if (rule?.top) return rule.top;
  if (eyes?.length) return Math.max(...eyes.map((e) => e[3])) + 1;
  for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < w; x++) n += mask[y * w + x]; if (n >= 16) return y + 45; }
  return h;
}

/**
 * 行ごとの、髪の先のずれ（画素。整数）。下ほど大きく、少し遅れて動く。top・bottom：揺れる髪の、上と下の端、phase：0〜1、amp：長い髪の先での幅
 *   短い髪（ボブ）は、幅も小さく、先だけが動く
 */
export function swayRows(h, top, bottom, phase, amp) {
  const out = new Int8Array(h);
  const t = phase * Math.PI * 2;
  const len = Math.max(1, Math.min(60, bottom - top));
  const reachK = 0.4 + 0.6 * (len / 60);
  for (let y = Math.max(0, top); y <= bottom && y < h; y++) {
    const u = Math.min(1, (y - top) / len);
    out[y] = Math.round(amp * reachK * Math.pow(u, 1.25) * (Math.sin(t - u * 1.5) * 0.75 + Math.sin(t * 2 - u * 2.4 + 1) * 0.25));
  }
  return out;
}

/** 揺れる髪の、下の端（hairRuns の、いちばん下の行） */
export function swayBottom(runs) {
  for (let y = runs.length - 1; y >= 0; y--) if (runs[y].length) return y;
  return -1;
}

/**
 * 髪のかたまり（行ごと）：[左, 右, 左が空いているか, 右が空いているか]。動かせるもの（どちらかが空いている）だけ
 *   体につながっている髪は、体の側の端を止める。体に挟まれた髪（胸の前の房など）は、動かさない
 */
export function hairRuns(d, mask, w, h, top) {
  const rows = [];
  const solid = (x, y) => x >= 0 && x < w && d[(y * w + x) * 4 + 3] > 0;
  let free = [];   // 上の行の、両側が空いているかたまり（先に付いた飾りも、いっしょに動かすため）
  for (let y = 0; y < h; y++) {
    const row = [], next = [];
    if (y >= top) for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      const a = x; let n = 0;
      while (solid(x, y)) { n += mask[y * w + x]; x++; }
      const b = x - 1;
      if (n >= 2) {
        const L = reach(mask, w, y, a, b, 1), R = reach(mask, w, y, b, a, -1);
        if (L !== null && L >= b - RIM) { row.push([a, b, true, true]); next.push([a, b, 0]); continue; }   // 体から離れた髪（輪郭も、いっしょに）
        if (L !== null && L - a >= 3) row.push([a, L, true, false]);
        if (R !== null && b - R >= 3 && (L === null || R > L)) row.push([R, b, false, true]);
        if (row.length && row[row.length - 1][1] >= a) continue;
      }
      if (b - a >= 16) continue;
      const up = free.find((q) => q[0] <= b && q[1] >= a && q[2] < 9);
      if (up && !skinIn(d, w, a, b, y)) { row.push([a, b, true, true]); next.push([a, b, up[2] + 1]); }   // 髪の先の、リボン・鈴
    }
    rows.push(row); free = next;
  }
  return rows;
}

const RIM = 4;   // 髪の外側の、輪郭の太さ（ここまでは、髪の色でなくても、髪のうち）

/** 端 from から to へ、髪が続いている所の終わり。はじめの輪郭と、途中の 5 画素までの暗い線は、髪のうち */
function reach(mask, w, y, from, to, dir) {
  let last = null, gap = 0;
  for (let x = from; dir > 0 ? x <= to : x >= to; x += dir) {
    if (mask[y * w + x]) { last = x; gap = 0; } else if (++gap > (last === null ? RIM : 5)) break;
  }
  return last;
}

function skinIn(d, w, a, b, y) {
  let n = 0;
  for (let x = a; x <= b; x++) { const i = (y * w + x) * 4; if (d[i] > 170 && d[i + 1] > 110 && d[i] > d[i + 1] && d[i + 1] >= d[i + 2] - 6 && d[i] - d[i + 2] < 110 && d[i] - d[i + 2] > 12) n++; }
  return n > 2;
}

/** 髪だけを動かした 1 コマ。d：いまの色の画素、runs・rows：上の 2 つ */
export function swayPixels(d, w, h, runs, rows) {
  const out = new Uint8ClampedArray(d);
  const src = new Uint32Array(d.buffer, d.byteOffset, w * h);
  const dst = new Uint32Array(out.buffer);
  for (let y = 0; y < h; y++) {
    const dx = rows[y];
    if (!dx || !runs[y].length) continue;
    const list = runs[y].filter((r) => r[1] - r[0] >= Math.abs(dx) * 2 + 2 || (r[2] && r[3]));
    for (const [a, b] of list) for (let x = a; x <= b; x++) dst[y * w + x] = 0;
    for (const [a, b, l, r] of list) {
      const na = l ? a + dx : a, nb = r ? b + dx : b;
      for (let x = Math.max(0, na); x <= nb && x < w; x++) dst[y * w + x] = src[y * w + a + Math.round(((x - na) / (nb - na || 1)) * (b - a))];
    }
  }
  return out;
}

/**
 * まぶたを下ろした、目の所だけの小さな絵。d：1 コマの画素、box：目の枠 [左, 上, 右, 下]（端を含む）、face：顔の肌の色、k：1 半分・2 閉じ、hair：clearHair の返すもの、dyed：髪の色を替えたあとの画素（枠に入った髪は、こちらから写す）
 *   返す：{ x, y, w, h, data }（枠より 1 まわり大きい。変えない画素も、そのまま入れる＝重ねても、ふちが出ない）
 */
export function lidPixels(d, w, h, box, face, k, hair, dyed = null) {
  const hairAt = (x, y) => hair[y * w + x] === 1;
  const [x0, y0, x1, y1] = box;
  const X = Math.max(0, x0 - 1), Y = Math.max(0, y0 - 1), W = Math.min(w, x1 + 2) - X, H = Math.min(h, y1 + 2) - Y;
  const data = new Uint8ClampedArray(W * H * 4);
  const at = (x, y) => (y * w + x) * 4;
  const FL = lumOf(...face);
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[at(x, y) + 3] > 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = at(X + x, Y + y); for (let c = 0; c < 4; c++) data[(y * W + x) * 4 + c] = (dyed ?? d)[i + c]; }
  // 目の画素：肌でも髪でもなく、顔の輪郭（外の空きから 2 画素）でもない所
  const inner = innerHair(X, Y, W, H, hairAt);   // 緑の瞳（髪とつながっていない緑）は、目のうち
  const isHair = (x, y) => hairAt(x, y) && !inner[(y - Y) * W + x - X];
  const thin = h <= 100;   // 前の小さな絵：まつげは 1 画素
  const eye = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = X + x, py = Y + y;
    if (px < x0 || px > x1 || py < y0 || py > y1 || !solid(px, py) || isHair(px, py)) continue;
    if (!solid(px + 2, py) || !solid(px - 2, py)) continue;
    const i = at(px, py);
    if (!isFace(d[i], d[i + 1], d[i + 2], face, FL)) eye[y * W + x] = 1;
  }
  // まゆ・髪の影など、目とつながっていないものは、残す
  const main = biggest(eye, W, H);
  if (!main) return null;
  let top = H, bot = 0, lx = W, rx = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (main[y * W + x]) { top = Math.min(top, y); bot = Math.max(bot, y); lx = Math.min(lx, x); rx = Math.max(rx, x); }
  if (bot - top < 3 || rx - lx < 4) return null;
  // まつげの色：目のいちばん暗い 1/4 の平均
  const dark = [];
  for (let i = 0; i < W * H; i++) if (main[i]) dark.push([lumOf(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]), i]);
  dark.sort((a, b) => a[0] - b[0]);
  const lash = [0, 0, 0]; const n = Math.max(1, dark.length >> 2);
  for (let q = 0; q < n; q++) for (let c = 0; c < 3; c++) lash[c] += data[dark[q][1] * 4 + c] / n;
  const skin = skinNear(d, w, h, box, face, FL, hairAt);
  const put = (x, y, c, m = 1) => { const px = X + x, py = Y + y; if (x < 0 || y < 0 || x >= W || y >= H || !solid(px, py) || isHair(px, py)) return; const i = (y * W + x) * 4; for (let q = 0; q < 3; q++) data[i + q] = Math.round(data[i + q] * (1 - m) + c[q] * m); };
  const cx = (lx + rx) / 2, half = (rx - lx) / 2, height = bot - top + 1;
  if (k === LID.shut) {
    const base = top + Math.round(height * 0.62);
    // 目の中（白目・ひとみ・その中の光）を、肌で埋める。かたまりの中の、光（白い点）も
    for (let y = top; y <= bot; y++) { let a = -1, b = -1; for (let x = lx; x <= rx; x++) if (main[y * W + x]) { if (a < 0) a = x; b = x; } if (a >= 0) for (let x = a; x <= b; x++) put(x, y, skin); }
    // 下へふくらんだ、閉じたまつげ（まん中 2 画素・はし 1 画素）
    for (let x = lx; x <= rx; x++) { const u = (x - cx) / half; const yy = base + Math.round((1 - u * u) * Math.min(2.4, height * 0.2)); put(x, yy, lash); if (!thin && Math.abs(u) < 0.72) put(x, yy - 1, lash, 0.75); }
  } else {
    const cut = Math.round(height * 0.42);
    for (let x = lx; x <= rx; x++) {
      let a = -1, b = -1; for (let y = top; y <= bot; y++) if (main[y * W + x]) { if (a < 0) a = y; b = y; }
      if (a < 0) continue;
      const line = Math.min(b, Math.max(a, top + cut + (x === lx || x === rx ? -1 : 0)));
      for (let y = a; y < line; y++) put(x, y, skin);
      put(x, line, lash); if (!thin && x > lx && x < rx && line + 1 <= b) put(x, line + 1, lash, 0.7);
    }
  }
  return { x: X, y: Y, w: W, h: H, data };
}

/** 目の枠の中だけにある、髪の色の画素（髪とつながっていない。緑の瞳） */
function innerHair(X, Y, W, H, hairAt) {
  const m = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) m[i] = hairAt(X + (i % W), Y + ((i / W) | 0)) ? 1 : 0;
  const list = [];
  for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; if (m[i] && (!x || !y || x === W - 1 || y === H - 1)) { m[i] = 0; list.push(i); } }
  for (let q = 0; q < list.length; q++) { const x = list[q] % W, y = (list[q] / W) | 0; for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const i = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < H && m[i]) { m[i] = 0; list.push(i); } } }
  return m;
}

/** 顔の肌（ほほの赤み・少しの影も）か */
function isFace(r, g, b, F, FL) {
  const L = lumOf(r, g, b);
  if (Math.abs(r - F[0]) + Math.abs(g - F[1]) + Math.abs(b - F[2]) < 42) return !(Math.min(r, g, b) > 236 && Math.max(r, g, b) - Math.min(r, g, b) < 9 && L > FL + 8);   // まっ白（白目・光）は、白い肌の子でも、目のうち
  return r >= g && r >= b && r - F[0] > -40 && Math.abs((g - b) - (F[1] - F[2])) < 30 && L > FL - 40;
}

/** 目のまわり（枠の外の 3 画素）の、肌の色の平均。取れなければ、顔の色。まわりがほとんど影の肌なら（うしろへ振り返った顔）、影の肌の色で（まぶただけ明るく浮かない。2026-12-30） */
function skinNear(d, w, h, [x0, y0, x1, y1], face, FL, hairAt) {
  const s = [0, 0, 0], q = [0, 0, 0]; let n = 0, m = 0;
  for (let y = y0 - 3; y <= y1 + 3; y++) for (let x = x0 - 3; x <= x1 + 3; x++) {
    if (x < 0 || y < 0 || x >= w || y >= h || (x >= x0 && x <= x1 && y >= y0 && y <= y1)) continue;
    const i = (y * w + x) * 4;
    if (!d[i + 3] || hairAt(x, y)) continue;
    if (Math.abs(d[i] - face[0]) + Math.abs(d[i + 1] - face[1]) + Math.abs(d[i + 2] - face[2]) <= 34) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
    else if (isFace(d[i], d[i + 1], d[i + 2], face, FL)) { q[0] += d[i]; q[1] += d[i + 1]; q[2] += d[i + 2]; m++; }
  }
  if (m > 5 && m >= n * 3) return q.map((v) => v / m);
  return n > 5 ? s.map((v) => v / n) : [...face];
}

/** いちばん大きいかたまり（8 方向でつながったもの） */
function biggest(m, W, H) {
  const best = groups(m, W, H).reduce((a, g) => (g.length > a.length ? g : a), []);
  if (best.length < 14) return null;
  const out = new Uint8Array(W * H); for (const i of best) out[i] = 1;
  return out;
}

// ---------------- シートごとに作って、覚える（ブラウザ） ----------------
//   作った絵は、1 枚 ＝ 1 コマの大きさ（およそ 200×200）。はじめて要るときに 1 枚ずつ作る（まとめて作って、止まらないように）。
//   作るまでのあいだは、その子の、ひとつ前の絵（無ければ、もとの絵）を出す

const MAX_FRAMES = 360;       // 覚えておく絵の数の上限（1 枚 160KB ほど）
const KEEP_MS = 4000;         // 使わなくなって、これより経ったものから捨てる
const BAKE_GAP_MS = 5;        // 1 枚作ったら、次まで、これだけ空ける（1 コマに 1〜2 枚まで）
export const spriteLifeDebug = { enabled: true, baked: 0, kept: 0, sec: 0 };   // 確かめ用：enabled = false で、前の描き方（動かない）

let books = new WeakMap();    // シート → Map(コマ → 本)
let shelf = [];               // 覚えた絵の一覧（捨てる順を決めるため）
let lastBake = -1e9;
let scratch = null;
onGpuReset(() => { books = new WeakMap(); shelf = []; scratch = null; });

const clock = () => globalThis.performance?.now?.() ?? 0;

/** シートの 1 コマの画素 */
function grab(image, frame, w, h) {
  if (!scratch) scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (scratch.canvas.width < w || scratch.canvas.height < h) { scratch.canvas.width = Math.max(scratch.canvas.width, w); scratch.canvas.height = Math.max(scratch.canvas.height, h); }
  scratch.clearRect(0, 0, w, h);
  scratch.drawImage(image, frame * w, 0, w, h, 0, 0, w, h);
  return scratch.getImageData(0, 0, w, h).data;
}

function picture(data, w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
  return c;
}

/** そのコマの下ごしらえ（髪の場所・揺れる所・まぶた）。1 コマ 1 回 */
function openBook(sheet, frame) {
  let byFrame = books.get(sheet);
  if (!byFrame) books.set(sheet, byFrame = new Map());
  let b = byFrame.get(frame);
  if (b) return b;
  const now = clock();
  if (now - lastBake < BAKE_GAP_MS) return null;
  const { frameW: w, frameH: h, eyes, face, hair: rule = null } = sheet.meta;
  const base = sheet.base ?? sheet;   // 髪の色を替える前の絵（緑の髪で、髪の場所が分かる）
  const d = grab(base.image, frame, w, h);
  const mask = hairMaskOf(d, w, h, rule);
  const boxes = eyes?.[frame] ?? null;
  const runs = hairRuns(d, mask, w, h, swayTop(mask, w, h, boxes, rule));
  const lids = [null, [], []];
  if (boxes && face) {
    const clear = clearHair(d, mask, w, h, rule);
    for (const k of [LID.half, LID.shut]) for (const box of boxes) { const p = lidPixels(d, w, h, box, face, k, clear, sheet === base ? null : grab(sheet.image, frame, w, h)); if (p) lids[k].push({ ...p, data: null, image: picture(p.data, p.w, p.h) }); }
  }
  b = { w, h, runs, top: runs.findIndex((r) => r.length), bottom: swayBottom(runs), lids, poses: new Map(), last: null };
  byFrame.set(frame, b);
  lastBake = clock();
  spriteLifeDebug.sec += (lastBake - now) / 1000;
  return b;
}

/**
 * 立っているコマの、いまの絵。life：{ sway：0〜1（揺れの位置）か null、amp：揺れ幅（画素）、lid：0 開・1 半分・2 閉じ }
 *   返す：{ image（髪を動かした絵。null なら、もとの絵）, lids（上に重ねる、まぶたの絵 [{ image, x, y, w, h }]） } か null（何もしない）
 */
export function lifeFrame(sheet, frame, life) {
  if (!spriteLifeDebug.enabled || !life || (life.sway == null && !life.lid)) return null;
  const b = openBook(sheet, frame);
  if (!b) return null;
  const lids = life.lid ? b.lids[life.lid] : null;
  let image = null;
  if (life.sway != null && b.bottom >= 0) {
    const n = Math.floor((((life.sway % 1) + 1) % 1) * SWAY_PHASES);
    const key = `${life.amp}:${n}`;
    let pose = b.poses.get(key);
    if (pose === undefined) pose = bakePose(sheet, frame, b, key, n / SWAY_PHASES, life.amp);
    if (pose === undefined) pose = b.last;   // まだ作れない：ひとつ前の絵のまま
    if (pose) { pose.at = clock(); image = pose.image; }
    b.last = pose ?? null;
  }
  return image || lids?.length ? { image, lids } : null;
}

/** 髪を動かした 1 枚を作る。動かない位置なら null（もとの絵）。いまは作れないなら undefined */
function bakePose(sheet, frame, b, key, phase, amp) {
  const rows = swayRows(b.h, b.top, b.bottom, phase, amp);
  const shape = rows.slice(b.top, b.bottom + 1).join();
  let pose = /[1-9]/.test(shape) ? b.poses.get(shape) : null;   // 同じ形になる位置は、同じ絵
  if (pose === undefined) {
    const now = clock();
    if (now - lastBake < BAKE_GAP_MS || !makeRoom(now)) return undefined;
    pose = { image: picture(swayPixels(grab(sheet.image, frame, b.w, b.h), b.w, b.h, b.runs, rows), b.w, b.h), at: now, book: b, keys: [shape] };
    b.poses.set(shape, pose);
    shelf.push(pose);
    lastBake = clock();
    spriteLifeDebug.baked++;
    spriteLifeDebug.sec += (lastBake - now) / 1000;
  }
  b.poses.set(key, pose);
  pose?.keys.push(key);
  return pose;
}

/** 覚えた絵がいっぱいなら、しばらく使っていないものを捨てる。捨てられなければ false（作らない） */
function makeRoom(now) {
  spriteLifeDebug.kept = shelf.length;
  if (shelf.length < MAX_FRAMES) return true;
  shelf = shelf.filter((p) => {
    if (now - p.at < KEEP_MS) return true;
    for (const k of p.keys) p.book.poses.delete(k);
    if (p.book.last === p) p.book.last = null;
    return false;
  });
  return shelf.length < MAX_FRAMES;
}

// ---------------- いつ、まばたきするか ----------------

/** 0〜1 の、決まった乱数（ゲームの乱数を使わない。同じ子・同じ回なら、同じ値） */
const chance = (seed, n) => { const v = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };

/** まばたきの時計。1 体に 1 つ。L：B.render.spriteLife */
export class Blinker {
  constructor(seed) { this.seed = seed; this.n = 0; this.next = null; }

  /** いまのまぶた（LID）。time：その子の時計（秒） */
  lid(time, L) {
    if (this.next === null) this.next = time + chance(this.seed, 0) * L.blinkEvery[1];
    const e = time - this.next;
    if (e < 0) return LID.open;
    const [down, shut, up] = L.blinkSec;
    if (e < down) return LID.half;
    if (e < down + shut) return LID.shut;
    if (e < down + shut + up) return LID.half;
    this.n++;
    const twice = chance(this.seed, this.n + 0.5) < L.blinkTwice && this.n % 2 === 1;   // ときどき、続けて 2 回
    this.next = time + (twice ? 0.1 : L.blinkEvery[0] + chance(this.seed, this.n) * (L.blinkEvery[1] - L.blinkEvery[0]));
    return LID.open;
  }
}

/** 地図の風（0〜1。data/atmosphere.js の wind）から、揺れ幅（画素。0.5 きざみ）と、1 周りの秒 */
let breeze = 0.35;
export function setBreeze(wind) { breeze = Math.max(0, Math.min(1, wind ?? 0.35)); }
function swayOf(time, seed, L) {
  const k = breeze;
  return { sway: time / (L.swaySec[0] + (L.swaySec[1] - L.swaySec[0]) * k) + seed, amp: Math.round((L.swayPx[0] + (L.swayPx[1] - L.swayPx[0]) * k) * 2) / 2 };
}

let born = 0;
/** 1 体の、まばたきと揺れの調子（子ごとに、ずれる）。drawFrame の life に渡す物を、at(その子の時計) で作る。止める設定なら null */
export class Life {
  constructor() {
    this.seed = (++born * 0.618034) % 1;
    this.blinker = new Blinker(this.seed * 97);
  }

  at(time) {
    const L = B.render.spriteLife;
    return L?.enabled ? { ...swayOf(time, this.seed, L), lid: this.blinker.lid(time, L) } : null;
  }
}
