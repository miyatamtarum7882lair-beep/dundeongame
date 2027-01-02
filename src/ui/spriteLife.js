// File: src/ui/spriteLife.js
// 立っているキャラの、まばたき・視線（2026-12-31。ui/spriteGaze.js）・髪の揺れ（2026-12-25）。
//   新しい絵は要らない。いまのドット絵の 1 コマから、その場で作る：
//     ・まばたき：目の枠（シートの JSON の eyes。tools/sprite-eyes.mjs が探す）の中だけを、まぶたの肌とまつげに塗り替えた小さな絵を、上に重ねる
//     ・髪の揺れ：髪（緑で塗ってある画素。ui/hairTint.js）の、体から離れている側の端だけを、行ごとに左右へ動かした絵を作って、覚えておく。
//       体・顔・服は 1 画素も動かさない。体の側の端は止めるので、すき間もできない
//     ・動きに反応する髪（2026-12-31）：止まった・向きを変えた・当たったときの、流れて揺れる形は ui/hairSwing.js。絵の作り方は、髪の揺れと同じ
//   上の半分（〜Pixels・hairMaskOf・swayRows）は、画素の並びだけを扱う（ブラウザ無しで確かめられる）。下の半分が、シートごとに覚える所
import { B } from '../data/balance.js';
import { isHairColor } from './hairTint.js';
import { onGpuReset } from './gpuReset.js';
import { findEye, groups, isFace, lumOf, skinNear } from './eyeParts.js';
import { HairSwing, swingRows } from './hairSwing.js';
import { profileEyes } from './profileEyes.js';
import { chance, eyePiece, Gazer, spread, turnEyes } from './spriteGaze.js';

export const SWAY_PHASES = 12;      // 1 周りを何枚で描くか（同じ形になる枚は、1 つを使い回す）
// まぶたの段（2026-12-31 に作り直し。利用者の参考の動画「目の動きを自然にする」から）
//   閉じる：half → low → shut。開く：rise → riseHalf → wide → open（開くほうが、ゆっくり）
export const LID = { open: 0, half: 1, shut: 2, low: 3, rise: 4, riseHalf: 5, wide: 6 };
/** 段ごとの形。k：まぶたの下がり（0 開〜1 閉じ）・iris：瞳を上へ（画素。開くときは、瞳が少し上からおりてくる）・lash：まつげを上へ（開ききった勢い）・brow：眉を下へ（目を閉じると、まわりも少し縮む） */
export const LID_POSE = [null, { k: 0.4 }, { k: 1, brow: 1 }, { k: 0.75, brow: 1 }, { k: 0.75, iris: 1, brow: 1 }, { k: 0.4, iris: 1 }, { k: 0, iris: 1, lash: 1 }];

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
 * 髪のかたまり（行ごと）：[左, 右, 左が空いているか, 右が空いているか, 動かしてよい画素（runLimits）, 左へ・右へ流れるときの割合（runShares）]。動かせるもの（どちらかが空いている）だけ
 *   体につながっている髪は、体の側の端を止める。体に挟まれた髪（胸の前の房など）は、動かさない
 */
export function hairRuns(d, plain, w, h, top) {
  const rows = [], mask = withRim(d, plain, w, h, top);
  const solid = (x, y) => x >= 0 && x < w && y >= 0 && y < h && d[(y * w + x) * 4 + 3] > 0;
  let free = [];   // 上の行の、両側が空いているかたまり（先に付いた飾りも、いっしょに動かすため）
  for (let y = 0; y < h; y++) {
    const row = [], next = [];
    if (y >= top) for (let x = 0; x < w; x++) {
      if (!solid(x, y)) continue;
      const a = x; let n = 0;
      while (solid(x, y)) { n += mask[y * w + x]; x++; }
      const b = x - 1;
      if (n >= 2 || n === b - a + 1) {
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
  runLimits(rows, solid);
  runShares(rows);
  return rows;
}

/** 毛先のまわりの、暗い輪郭線も、髪のうち（2 画素以内に、髪と、空いている所があって、肌や服は無い。無いと、髪が流れたとき、線や点だけが置いていかれる） */
function withRim(d, mask, w, h, top) {
  const out = mask.slice(), light = (i) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) > 110;
  for (let y = Math.max(2, top); y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x;
    if (mask[i] || !d[i * 4 + 3] || light(i)) continue;
    let hair = 0, open = 0, body = 0;
    for (let q = -2; q <= 2 && !body; q++) for (let p = -2; p <= 2; p++) { const j = i + q * w + p; if (mask[j]) hair++; else if (!d[j * 4 + 3]) open++; else if (light(j)) { body++; break; } }
    if (hair > 1 && open > 2 && !body) out[i] = 1;
  }
  return out;
}

/**
 * 行ごとの、動かしてよい画素（2026-12-31）。体につながった髪は、その幅まで。髪のふちが、そのまま動かない物（しっぽ・服）へ続く所は、1 画素。
 *   上下の行とは、0.5 画素ずつしか変えない：動く所と動かない所の境に、段が付かない・細い毛先がばらけない
 */
function runLimits(rows, solid) {
  for (const row of rows) for (const r of row) r.push(r[2] && r[3] ? 99 : (r[1] - r[0] - 2) * 0.8);
  const pass = (from, to, dir) => {
    for (let y = from; y !== to; y += dir) for (const r of rows[y]) for (const s of [2, 3]) {
      if (!r[s]) continue;
      const near = (rows[y - dir] ?? []).filter((q) => q[0] <= r[1] && q[1] >= r[0]), x = r[s - 2];
      if (near.length) r[4] = Math.min(r[4], Math.max(...near.map((q) => q[4])) + 0.5);
      else if (solid(x, y - dir) || solid(x + (s === 2 ? 1 : -1), y - dir)) r[4] = Math.min(r[4], 1);
    }
  };
  pass(rows.length - 1, -1, -1);
  pass(0, rows.length, 1);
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

/** 揺れる髪から、絵の端までの、空いている画素 [左, 右]（ここまでなら、髪の先が切れない） */
export function hairRoom(runs, w) {
  let left = w, right = w;
  for (const row of runs) for (const [a, b, l, r] of row) { if (l) left = Math.min(left, a); if (r) right = Math.min(right, w - 1 - b); }
  return [left, right];
}

/**
 * 体から離れた毛束が、流れる割合 [5] 左へ・[6] 右へ（2026-12-31）。
 *   体につながった髪は、外へ流れるとき、体の側ほど動かない（伸ばすだけ）。その下で分かれた毛束も、同じ割合から始めて、下へ行くほど、だんだん自由に（ぜんぶ同じだけ動かすと、分かれ目で、横に切れて見える）
 */
function runShares(rows) {
  const at = (q, x, s) => (q[2] && q[3] ? Math.min(1, q[s + 3] + 0.025) : q[s] ? Math.max(0, Math.min(1, (s === 2 ? q[1] - x : x - q[0]) / Math.max(1, q[1] - q[0]))) : 1);
  rows.forEach((row, y) => { for (const r of row) {
    const near = (rows[y - 1] ?? []).filter((q) => q[0] <= r[1] && q[1] >= r[0]), x = (r[0] + r[1]) / 2;
    for (const s of [2, 3]) r.push(r[2] && r[3] && near.length ? Math.min(...near.map((q) => at(q, x, s))) : 1);
  } });
}

/**
 * 髪だけを動かした 1 コマ。d：いまの色の画素、runs・rows：上の 2 つ・out：入れ物（使い回すとき）
 *   体につながった髪：外へは、体の側の端を止めて伸ばす。体のほうへは、そのままずらして、体のうしろへ隠す（縮めると、毛の筋がつぶれる）
 */
export function swayPixels(d, w, h, runs, rows, out = new Uint8ClampedArray(d.length)) {
  out.set(d);
  const src = new Uint32Array(d.buffer, d.byteOffset, w * h);
  const dst = new Uint32Array(out.buffer);
  for (let y = 0; y < h; y++) {
    const dx = rows[y];
    if (!dx || !runs[y].length) continue;
    for (const [a, b] of runs[y]) for (let x = a; x <= b; x++) dst[y * w + x] = 0;
    for (const [a, b, l, r, max, toL, toR] of runs[y]) {
      const by = Math.sign(dx) * Math.min(Math.round(Math.abs(dx) * (dx < 0 ? toL : toR)), Math.max(0, Math.floor(max))), na = l ? a + by : a, nb = r ? b + by : b, hide = l !== r && (l ? by > 0 : by < 0);
      for (let x = Math.max(0, na); x <= nb && x < w; x++) dst[y * w + x] = src[y * w + (hide ? x - by : a + Math.round(((x - na) / (nb - na || 1)) * (b - a)))];
    }
  }
  return out;
}

/**
 * まぶたを下ろした、目の所だけの小さな絵。d：1 コマの画素、box：目の枠 [左, 上, 右, 下]（端を含む）、face：顔の肌の色、lid：段（LID）、hair：clearHair の返すもの、dyed：髪の色を替えたあとの画素（枠に入った髪は、こちらから写す）
 *   outer：目尻の向き（−1 左・1 右・0 分からない）。開ききったとき、目尻のまつげだけが、少し上へはねる
 *   まつげは、もとの絵の色のまま、縦の列ごとに下ろす。閉じたときは、下へふくらんだ弧になる
 *   返す：{ x, y, w, h, data }（枠より 1 まわり大きい。変えない画素も、そのまま入れる＝重ねても、ふちが出ない）
 */
export function lidPixels(d, w, h, box, face, lid, hair, dyed = null, outer = 0) {
  const pose = LID_POSE[lid];
  const E = findEye(d, w, h, box, face, hair, dyed);
  if (!E) return null;
  const { X, Y, W, H, data, eye, main, top, bot, lx, rx, lash, cols, isHair, solid } = E;
  const hairAt = (x, y) => hair[y * w + x] === 1, at = (x, y) => (y * w + x) * 4, FL = lumOf(...face), thin = h <= 100;   // thin：前の小さな絵（まつげは 1 画素）
  const src = data.slice();
  const pick = (x, y) => [src[(y * W + x) * 4], src[(y * W + x) * 4 + 1], src[(y * W + x) * 4 + 2]], lum = (x, y) => lumOf(...pick(x, y));
  const near = skinNear(d, w, h, box, face, FL, hairAt), above = lidSkin(d, w, h, box, face, FL, hairAt) ?? near, off = Math.min(1, 6 / Math.max(1, Math.abs(lumOf(...above) - lumOf(...near))), 20 / Math.max(1, above.reduce((q, v, c) => q + Math.abs(v - near[c]), 0)));
  const skin = near.map((v, c) => v + (above[c] - v) * off);   // 目のすぐ上の肌。前髪の影が濃いときは、まわりの肌へ寄せる（まぶただけ、ちがう色の面に見えないように）
  const shade = [skin[0] * 0.95, skin[1] * 0.86, skin[2] * 0.86];   // 前髪のすぐ下の、影の肌
  const free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && solid(X + x, Y + y) && !isHair(X + x, Y + y);
  const put = (x, y, c, m = 1) => { if (!free(x, y)) return; const i = (y * W + x) * 4; for (let q = 0; q < 3; q++) data[i + q] = Math.round(data[i + q] * (1 - m) + c[q] * m); };
  const live = cols.filter((c) => c.a >= 0), T = thin ? 1 : 2;   // T：下ろすまつげの厚み（虹彩の上の濃い帯まで動かすと、太い棒に見える）
  // 閉じた線：下へふくらんだ弧。もとの目の傾き（首のかしげ・つり目）を、半分だけ残す
  const cx = (lx + rx) / 2, half = (rx - lx) / 2, height = bot - top + 1, third = Math.max(1, Math.round(live.length / 3));
  const mean = (l) => l.reduce((q, c) => q + (c.a + c.b) / 2, 0) / l.length, slant = Math.max(-1.5, Math.min(1.5, (mean(live.slice(-third)) - mean(live.slice(0, third))) / 2));
  const sag = Math.min(2.2, height * 0.24), floor = top + height * 0.8 - (thin ? 0 : 1);
  const shutAt = (x) => { const u = (x - cx) / half; return floor - sag * u * u + slant * u * 0.5; };
  if (pose.iris) for (const { x, a, b } of live) {   // 瞳を上へ：まつげの下から、下の端まで。空いた下の 1 列は、持ち上がった下まぶた
    const from = a + T;
    if (b - from < 3) continue;
    for (let y = from; y < b; y++) put(x, y, pick(x, y + pose.iris));
    put(x, b, skin, 0.8);
  }
  if (pose.k === 0) {   // 開ききった勢い：目尻のまつげを、1 画素上へ
    if (outer) for (const { x, a, t } of live) if (t && a > 0 && ((x - cx) / half) * outer > 0.45 && free(x, a - 1) && !eye[(a - 1) * W + x]) put(x, a - 1, pick(x, a), 0.85);
    return { x: X, y: Y, w: W, h: H, data };
  }
  const shut = pose.k === 1;
  // まつげの線：左右の列と、がたつかないように（3 列のまんなかの値を、くり返し取る）
  const even = (v) => { for (let n = 0; n < 4; n++) v = v.map((q, i) => [v[i - 1] ?? q, q, v[i + 1] ?? q].sort((a, b) => a - b)[1]); return v; };
  const line = even(live.map((c) => c.a)), rows = even(live.map((c, i) => Math.round(line[i] + (shutAt(c.x) - line[i]) * pose.k)));
  const under = (x, y) => { const i = at(X + x, Y + y); return y >= 0 && solid(X + x, Y + y) && (isHair(X + x, Y + y) || !isFace(d[i], d[i + 1], d[i + 2], face, FL)); };   // すぐ上が、前髪など（肌でない）か
  const over = lumOf(...skin) + 7;
  if (pose.k > 0.6) for (const { x, a, b } of live) for (let y = a; y <= Math.min(bot, Math.max(b + 2, Math.round(shutAt(x)) - 1)); y++) if (!main[y * W + x] && lum(x, y) > over) put(x, y, skin);   // 目の下の端の、白い光の残り
  if (pose.k > 0.6) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (eye[y * W + x] && !main[y * W + x] && nearMain(main, W, H, x, y)) put(x, y, skin);   // 目尻の、はなれた毛先
  // まつげのすぐ上に残る、濃いふちは、うすくして、まぶたの折り目に見せる
  for (const { x, a } of live) if (a > 0 && main[(a - 1) * W + x] && lum(x, a - 1) < FL * 0.7) put(x, a - 1, skin, 1 - (FL * 0.3) / Math.max(1, FL - lum(x, a - 1)));
  live.forEach(({ x, a, b, t }, i) => {
    const u = Math.abs(x - cx) / half, y = rows[i], m = shut && u > 0.8 ? 1 : T, dim = !thin && under(x, a - 1);
    for (let q = a; q <= (shut ? b : Math.min(b, y - 1)); q++) put(x, q, dim && q === a ? shade : skin);
    for (let q = 0; q < m; q++) put(x, y + q, shut ? lash : t > q ? pick(x, a + q) : lash, q ? 0.75 : 1);
  });
  return { x: X, y: Y, w: W, h: H, data };
}

/** 目のかたまりから、2 画素以内か */
function nearMain(main, W, H, x, y) {
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < H && main[b * W + a]) return true; }
  return false;
}

/** まぶたの肌の色：目のすぐ上（3 画素）の肌の平均。前髪などで見えなければ null（まわりの肌で塗ると、まぶただけ明るく浮くことがある。2026-12-31） */
function lidSkin(d, w, h, [x0, y0, x1], face, FL, hairAt) {
  const s = [0, 0, 0]; let n = 0;
  for (let y = Math.max(0, y0 - 3); y < y0; y++) for (let x = x0 + 1; x < x1; x++) { const i = (y * w + x) * 4; if (!d[i + 3] || hairAt(x, y) || !isFace(d[i], d[i + 1], d[i + 2], face, FL)) continue; for (let c = 0; c < 3; c++) s[c] += d[i + c]; n++; }
  return n >= 6 ? s.map((v) => v / n) : null;
}

/**
 * 眉を 1 画素下げた、小さな絵（目を閉じるとき）。目の上 13 画素の中で、横に長い、濃いかたまりを、眉とみなす。前髪とつながっている・見つからないときは null（下げない）
 *   前髪の影（肌の少し暗い段）とは、くっついていることが多いので、濃い芯で探してから、となりの淡いふちを足す
 */
export function browPixels(d, w, h, box, face, dyed = null, by = 1) {
  const [x0, y0, x1] = box, X = Math.max(0, x0 - 5), Y = Math.max(0, y0 - 13), W = Math.min(w, x1 + 6) - X, H = y0 - Y, FL = lumOf(...face);
  if (h <= 100 || H < 5) return null;
  const at = (x, y) => ((Y + y) * w + X + x) * 4, L = new Float32Array(W * H), core = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = at(x, y); L[y * W + x] = d[i + 3] ? lumOf(d[i], d[i + 1], d[i + 2]) : 0; core[y * W + x] = L[y * W + x] < FL * 0.6 ? 1 : 0; }
  let brow = null, top = 0;
  for (const g of groups(core, W, H)) {
    const xs = g.map((i) => i % W), ys = g.map((i) => (i / W) | 0), a = Math.min(...xs), b = Math.max(...xs), t = Math.min(...ys), u = Math.max(...ys);
    if (a === 0 || b === W - 1 || t === 0 || u >= H - 2 || b - a < 4 || b - a > 15 || u - t > 4 || (b - a + 1) < (u - t + 1) * 1.5) continue;
    if (!brow || g.length > brow.length) { brow = g; top = t; }
  }
  if (!brow) return null;
  const own = new Set(brow), skin = [0, 0, 0]; let n = 0;
  for (const i of brow) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const x = (i % W) + k, y = ((i / W) | 0) + j, q = y * W + x; if (x > 0 && y >= top && x < W - 1 && y < H && !core[q] && L[q] < FL - 28) own.add(q); }   // 淡いふち
  for (const i of own) for (const q of [i - W, i + W, i - 1, i + 1]) if (q >= top * W && q < W * H && !own.has(q) && L[q] >= FL - 28) { const j = at(q % W, (q / W) | 0); for (let c = 0; c < 3; c++) skin[c] += d[j + c]; n++; }
  if (n < 4) return null;   // まわりが肌でない（前髪の上の線）
  const from = dyed ?? d, data = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = at(x, y); for (let c = 0; c < 4; c++) data[(y * W + x) * 4 + c] = from[i + c]; }
  for (const i of own) for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(skin[c] / n);
  for (const i of own) { const k = i + W * by; if (k >= W * H || (core[k] && !own.has(k))) continue; const j = at(i % W, (i / W) | 0); for (let c = 0; c < 3; c++) data[k * 4 + c] = from[j + c]; }
  return { x: X, y: Y, w: W, h: H, data };
}

// ---------------- シートごとに作って、覚える（ブラウザ） ----------------
//   作った絵は、1 枚 ＝ 1 コマの大きさ（およそ 200×200）。はじめて要るときに 1 枚ずつ作る（まとめて作って、止まらないように）。
//   作るまでのあいだは、その子の、ひとつ前の絵（無ければ、もとの絵）を出す

const MAX_FRAMES = 360;       // 覚えておく絵の数の上限（1 枚 160KB ほど）
const KEEP_MS = 4000;         // 使わなくなって、これより経ったものから捨てる
const LID_FIRST_MS = 60;      // まぶたを待っている子がいたら、髪の絵は、これだけ後にする
const BAKE_GAP_MS = 5;        // 1 枚作ったら、次まで、これだけ空ける（1 コマに 1〜2 枚まで）
export const spriteLifeDebug = { enabled: true, gaze: true, hair: true, baked: 0, swings: 0, looks: 0, kept: 0, sec: 0 };   // 確かめ用：enabled = false で、前の描き方（動かない）

let books = new WeakMap();    // シート → Map(コマ → 本)
let shelf = [];               // 覚えた絵の一覧（捨てる順を決めるため）
let lastBake = -1e9;
let lidWait = -1e9;           // まぶたの用意を待っている子が、最後にいた時刻（待っているあいだは、髪の絵を作らない）
let scratch = null;
onGpuReset(() => { books = new WeakMap(); shelf = []; scratch = null; ring = []; inks = []; });

const clock = () => globalThis.performance?.now?.() ?? 0;

/** シートの 1 コマの画素 */
function grab(image, frame, w, h) {
  if (!scratch) scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (scratch.canvas.width < w || scratch.canvas.height < h) { scratch.canvas.width = Math.max(scratch.canvas.width, w); scratch.canvas.height = Math.max(scratch.canvas.height, h); }
  scratch.clearRect(0, 0, w, h);
  const columns = Math.max(1, Math.floor(image.width / w));
  scratch.drawImage(image, (frame % columns) * w, Math.floor(frame / columns) * h, w, h, 0, 0, w, h);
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
  if (now - lastBake < BAKE_GAP_MS) { lidWait = now; return null; }
  const { frameW: w, frameH: h, eyes, face, hair: rule = null } = sheet.meta;
  const base = sheet.base ?? sheet;   // 髪の色を替える前の絵（緑の髪で、髪の場所が分かる）
  const d = grab(base.image, frame, w, h);
  const mask = hairMaskOf(d, w, h, rule);
  const boxes = eyes?.[frame] ?? null;
  const runs = hairRuns(d, mask, w, h, swayTop(mask, w, h, boxes, rule));
  b = { w, h, runs, top: runs.findIndex((r) => r.length), bottom: swayBottom(runs), room: hairRoom(runs, w), swings: new Map(), swung: null, lids: boxes && face ? null : [], looks: new Map(), look: null, blind: !boxes || !face, poses: new Map(), last: null };
  byFrame.set(frame, b);
  lastBake = clock();
  spriteLifeDebug.sec += (lastBake - now) / 1000;
  return b;
}

/** 目尻の向き：2 つ並んだ目（正面・斜め）の、外の側。片目だけなら 0 */
export const outerSide = (boxes, i) => (boxes.length < 2 ? 0 : boxes[i][0] === Math.min(...boxes.map((b) => b[0])) ? -1 : 1);

/** そのコマの、まばたきの絵（段ごと）。髪の揺れより先に、まとめて作っておく（はじめのまばたきから、段がそろう）。いまは作れないなら null */
function openLids(sheet, frame, b) {
  if (b.lids) return b.lids;
  const now = clock();
  if (now - lastBake < BAKE_GAP_MS) { lidWait = now; return null; }
  const { frameW: w, frameH: h, eyes, face, hair: rule = null } = sheet.meta, base = sheet.base ?? sheet, boxes = eyes[frame];
  const d = grab(base.image, frame, w, h), dyed = sheet === base ? null : grab(sheet.image, frame, w, h), clear = clearHair(d, hairMaskOf(d, w, h, rule), w, h, rule);
  const brows = boxes.map((box) => browPixels(d, w, h, box, face, dyed)).filter(Boolean);
  b.brows = brows.length;
  b.lids = oneSheet(LID_POSE.map((pose, k) => (pose ? [...(pose.brow ? brows : []), ...boxes.map((box, i) => lidPixels(d, w, h, box, face, k, clear, dyed, outerSide(boxes, i))).filter(Boolean)] : null)));
  lastBake = clock();
  spriteLifeDebug.sec += (lastBake - now) / 1000;
  return b.lids;
}

/**
 * 視線を動かした目の絵（まぶたの段ごと）。gx・gy：絵の向きでのずれ（画素）。はじめて見る向きのときに 1 つずつ作る。作るまでは、ひとつ前の向きのまま
 *   閉じる・閉じかけの段は、ひとみがほとんど見えないので、まっすぐ見ている絵（openLids）と同じ物を使う。目が見分けられない絵は null（ひとみは動かない）
 */
const LOOK_LIDS = [LID.half, LID.rise, LID.riseHalf, LID.wide];
function openLook(sheet, frame, b, gx, gy) {
  if (b.blind || !b.lids?.length) return null;
  const key = `${gx},${gy}`, kept = b.looks.get(key), now = clock();
  if (kept !== undefined) return (b.look = kept);
  if (now - lastBake < BAKE_GAP_MS || now - lidWait < LID_FIRST_MS / 4) return b.look;
  const { frameW: w, frameH: h, eyes, face, hair: rule = null } = sheet.meta, base = sheet.base ?? sheet, boxes = eyes[frame];
  const d = grab(base.image, frame, w, h), dyed = sheet === base ? null : grab(sheet.image, frame, w, h), clear = clearHair(d, hairMaskOf(d, w, h, rule), w, h, rule);
  const fixed = sheet.meta.profile?.fixedLids === true;
  const t = turnEyes(d, w, h, boxes, face, clear, dyed, gx, gy, fixed), u = !fixed && gy < 0 ? turnEyes(d, w, h, boxes, face, clear, dyed, gx, 0) ?? { d, dyed } : t;   // 上を見ているときのまばたきは、まつげを上げる前の絵から
  let look = null;
  if (t) {
    const lid = (T, k) => boxes.map((box, i) => lidPixels(T.d, w, h, box, face, k, clear, T.dyed, outerSide(boxes, i)));
    const steps = oneSheet([boxes.map((box) => eyePiece(t.dyed ?? t.d, w, h, box)), ...LOOK_LIDS.map((k) => lid(u, k).filter(Boolean))]);
    look = [...b.lids]; look[LID.open] = steps[0];
    LOOK_LIDS.forEach((k, i) => { look[k] = [...(LID_POSE[k].brow ? b.lids[k].slice(0, b.brows) : []), ...steps[i + 1]]; });
  } else if (gx && !gy && !turnEyes(d, w, h, boxes, face, clear, dyed, -gx, 0)) b.blind = true;   // 左右どちらへも動かない
  b.looks.set(key, look);
  lastBake = clock();
  spriteLifeDebug.looks++;
  spriteLifeDebug.sec += (lastBake - now) / 1000;
  return (b.look = look);
}

/** 段ごとの小さな絵を、1 枚に並べる（小さな絵をたくさん持たない）。返す：段 → [{ image, sx, sy, x, y, w, h }]（sx・sy：1 枚の中の場所） */
function oneSheet(steps) {
  const all = [...new Set(steps.flat().filter(Boolean))], at = new Map();
  if (!all.length) return [];
  let W = 0; for (const p of all) { at.set(p, W); W += p.w; }
  const image = document.createElement('canvas'), g = image.getContext('2d');
  image.width = W; image.height = Math.max(...all.map((p) => p.h));
  for (const p of all) g.putImageData(new ImageData(p.data, p.w, p.h), at.get(p), 0);
  return steps.map((list) => list?.map((p) => ({ image, sx: at.get(p), sy: 0, x: p.x, y: p.y, w: p.w, h: p.h })) ?? null);
}

/** 目のところに重ねる絵（視線と、まぶたの段）。無ければ null */
function eyesNow(sheet, frame, b, life, gx, gy) {
  const steps = openLids(sheet, frame, b), look = gx || gy ? openLook(sheet, frame, b, gx, gy) : (b.look = null);
  return (look ? look[life.lid ?? 0] : life.lid ? steps?.[life.lid] : null) ?? null;
}

/**
 * 息と歩きのコマは、頭が 1〜2 画素動くだけで、目のまわりの絵が同じ（シートの profile.sameEyes。本当に同じかは、tools/test-eye-share.mjs が画素で見る）：
 *   並びのはじめのコマで作った目の絵を、ずらして使う。返す：{ lead はじめのコマ, dx, dy ずらす画素, next 次のコマ }。並びに無いコマは null
 *   コマごとに作っていたときは、用意が間に合わない 1〜4 コマだけ視線が正面へ戻り、立ち止まったあとの 3 秒ほど、目がちらついた（2027-01-02）
 */
const loops = new WeakMap(), moved = new WeakMap();   // シートの情報 → Map(コマ → ずらし方)・目の絵の並び → Map(ずらす量 → ずらした並び)
function loopOf(meta, frame) {
  if (!meta.profile?.sameEyes) return null;
  let map = loops.get(meta);
  if (!map) {
    loops.set(meta, map = new Map());
    for (const poses of Object.values(meta.profile.cycles)) poses.forEach((f, i) => {
      const a = meta.eyes?.[poses[0]]?.[0], e = meta.eyes?.[f]?.[0];   // 後ろ姿は、目が無い
      map.set(f, { lead: a && e ? poses[0] : f, dx: a && e ? e[0] - a[0] : 0, dy: a && e ? e[1] - a[1] : 0, next: [...poses.slice(i + 1), ...poses].find((n) => n !== f) ?? f });
    });
  }
  return map.get(frame) ?? null;
}
function shifted(list, { dx, dy }) {
  if (!list?.length || (!dx && !dy)) return list;
  let by = moved.get(list);
  if (!by) moved.set(list, by = new Map());
  const key = `${dx},${dy}`;
  if (!by.has(key)) by.set(key, list.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })));
  return by.get(key);
}

/** もうすぐ見せるコマの、まぶたを、先に作っておく（替わったとたんに、目の開いた絵が 1 コマだけ出ないように）。1 回に 1 段ずつなので、見せるまで毎コマ呼ぶ */
export function readyLids(sheet, frame) {
  if (sheet.meta?.profile?.paint?.frames[frame]) return true;
  const b = spriteLifeDebug.enabled ? openBook(sheet, frame) : null;
  return Boolean(b && openLids(sheet, frame, b));
}

/**
 * 立っているコマの、いまの絵。life：{ swing：動きに反応した髪のずれ { a, b }（ui/hairSwing.js。画面の右が ＋。あるあいだは、sway は見ない）、sway：0〜1（揺れの位置）か null、amp：揺れ幅（画素）、lid：まぶたの段（LID）、gaze：視線 { x, y } }・flip：左右を逆に描くか（視線は画面の向きなので、絵の向きに直す）
 *   返す：{ image（髪を動かした絵。null なら、もとの絵）, lids（上に重ねる、目とまぶたの絵 [{ image, sx, sy, x, y, w, h }]） } か null（何もしない）
 */
export function lifeFrame(sheet, frame, life, flip = false) {
  const gx = (spriteLifeDebug.gaze && life?.gaze?.x * (flip ? -1 : 1)) || 0, gy = (spriteLifeDebug.gaze && life?.gaze?.y) || 0;
  if (!spriteLifeDebug.enabled || !life || (life.sway == null && !life.swing && !life.lid && !life.wide && !life.small && !life.recover && !life.mood && !life.steam && !gx && !gy)) return null;
  let lids = profileEyes(sheet.meta.profile, frame, life, gx, gy);
  if (lids !== undefined && !life.swing && !life.amp) return lids?.length ? { image: null, lids } : null;
  const loop = lids === undefined ? loopOf(sheet.meta, frame) : null;
  if (loop && loop.lead !== frame) { const a = openBook(sheet, loop.lead); lids = a ? shifted(eyesNow(sheet, loop.lead, a, life, gx, gy), loop) : null; }
  const b = openBook(sheet, frame);
  if (!b) return lids?.length ? { image: null, lids } : null;
  if (lids === undefined) lids = eyesNow(sheet, frame, b, life, gx, gy);
  let image = null;
  if (life.swing && spriteLifeDebug.hair) image = b.bottom >= 0 ? swingImage(sheet, frame, b, life.swing.a * (flip ? -1 : 1), life.swing.b * (flip ? -1 : 1)) : null;
  else if (life.sway != null && life.amp && b.bottom >= 0) {
    const n = Math.floor((((life.sway % 1) + 1) % 1) * SWAY_PHASES);
    const key = `${life.amp}:${n}`;
    let pose = b.poses.get(key);
    if (pose === undefined) pose = bakePose(sheet, frame, b, key, n / SWAY_PHASES, life.amp);
    if (pose === undefined) pose = b.last;   // まだ作れない：ひとつ前の絵のまま
    if (pose) { pose.at = clock(); image = pose.image; }
    b.last = pose ?? null;
  }
  if (loop && clock() - lastBake >= BAKE_GAP_MS) openBook(sheet, loop.next);   // 手が空いていれば、次のコマの髪の場所も調べておく（替わったとたんに、髪の揺れが 1 回だけ抜けないように）
  return image || lids?.length ? { image, lids } : null;
}

/** 髪を動かした 1 枚を作る。動かない位置なら null（もとの絵）。いまは作れないなら undefined */
function bakePose(sheet, frame, b, key, phase, amp) {
  const rows = swayRows(b.h, b.top, b.bottom, phase, amp);
  const shape = rows.slice(b.top, b.bottom + 1).join();
  let pose = /[1-9]/.test(shape) ? b.poses.get(shape) : null;   // 同じ形になる位置は、同じ絵
  if (pose === undefined) {
    const now = clock();
    if (now - lastBake < BAKE_GAP_MS || now - lidWait < LID_FIRST_MS || !makeRoom(now)) return undefined;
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

// 動きに反応する髪の絵：形が次々に替わるので、覚えずに、RING 枚の入れ物を使い回す（いちばん長く使っていない 1 枚に描き直す）。
//   作るのに使う時間は、全部の子を合わせて、経った時間の SWING_SHARE まで（貯められるのは SWING_BURST ミリ秒）。足りないときは、その子のひとつ前の形のまま
const RING = 96, INKS = 64, SWING_SHARE = 0.12, SWING_BURST = 3;
let ring = [], inks = [];     // 入れ物・もとの画素（髪の色を替えたあとの絵から取り出すのは重いので、最近使った INKS コマぶんを覚える）
let paid = 0, paidAt = 0, sheetOut = null;

/** 髪が流れた形の 1 枚。まっすぐなら null（もとの絵） */
function swingImage(sheet, frame, b, a, tip) {
  const k = Math.min(1, b.room[tip < 0 ? 0 : 1] / Math.max(1, Math.abs(tip))), key = `${a},${tip}`, now = clock();
  let pose = b.swings.get(key);
  if (pose === undefined) {
    const rows = swingRows(b.h, b.top, b.bottom, a * k, tip * k);
    if (!rows.some(Boolean)) b.swings.set(key, pose = null);
    else {
      paid = Math.max(0, paid - (now - paidAt) * SWING_SHARE); paidAt = now;
      if (paid >= SWING_BURST) return b.swung?.book === b ? b.swung.image : null;
      pose = swingCell(now, b, key);
      const S = b.w * b.h * 4;
      if (sheetOut?.length !== S) sheetOut = new Uint8ClampedArray(S);
      pose.g.putImageData(new ImageData(swayPixels(inkOf(sheet, frame, b), b.w, b.h, b.runs, rows, sheetOut), b.w, b.h), 0, 0);
      const took = clock() - now;
      paid += took;
      spriteLifeDebug.swings++; spriteLifeDebug.sec += took / 1000;
    }
  }
  if (pose) pose.at = now;
  b.swung = pose;
  return pose?.image ?? null;
}

/** 入れ物を 1 つ：まだ少なければ新しく、いっぱいなら、いちばん長く使っていないものを空ける */
function swingCell(now, b, key) {
  let c = null;
  if (ring.length < RING) { const image = document.createElement('canvas'); ring.push(c = { image, g: image.getContext('2d') }); }
  else { for (const q of ring) if (!c || q.at < c.at) c = q; c.book.swings.delete(c.key); }
  if (c.image.width !== b.w || c.image.height !== b.h) { c.image.width = b.w; c.image.height = b.h; }
  b.swings.set(key, Object.assign(c, { at: now, book: b, key }));
  return c;
}

/** そのコマの、いまの色の画素（最近使ったものは、覚えておく） */
function inkOf(sheet, frame, b) {
  const i = inks.findIndex((q) => q.b === b);
  if (i >= 0) { const [q] = inks.splice(i, 1); inks.push(q); return q.d; }
  if (inks.length >= INKS) inks.shift();
  const d = grab(sheet.image, frame, b.w, b.h);
  inks.push({ b, d });
  return d;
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

/** まばたきの時計。1 体に 1 つ。L：B.render.spriteLife */
export class Blinker {
  constructor(seed) { this.seed = seed; this.n = 0; this.next = null; this.last = -9; }

  /** 大きく見る所を変えた：いっしょに、まばたき（したばかりなら、しない） */
  soon(time) { if (this.next > time + 0.2 && time - this.last > 1) this.next = time; }

  /** いまのまぶた（LID）。time：その子の時計（秒） */
  lid(time, L) {
    if (this.next === null) this.next = time + chance(this.seed, 0) * L.blinkGap[1] * 2;
    let e = time - this.next;
    if (e < 0) return LID.open;
    const S = L.blinkSec, long = chance(this.seed, this.n + 0.25) < L.blinkLong;   // ときどき、長めに閉じる
    for (const [k, sec] of [[LID.half, S.half], [LID.low, S.low], [LID.shut, long ? S.shutLong : S.shut], [LID.rise, S.rise], [LID.riseHalf, S.riseHalf], [LID.wide, S.wide]]) { if (e < sec) return k; e -= sec; }
    this.n++; this.last = time;
    const twice = chance(this.seed, this.n + 0.5) < L.blinkTwice && this.n % 2 === 1;   // ときどき、続けて 2 回
    this.next = time + (twice ? 0.1 : spread(chance(this.seed, this.n), L.blinkGap));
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
/** 1 体の、まばたき・視線・揺れの調子（子ごとに、ずれる）。drawFrame の life に渡す物を、at(その子の時計, 見る相手の向き) で作る。look は ui/spriteGaze.js の Gazer と同じ。止める設定なら null */
export class Life {
  constructor() {
    this.seed = (++born * 0.618034) % 1;
    this.blinker = new Blinker(this.seed * 97);
    this.gazer = new Gazer(this.seed * 61);
    this.hair = new HairSwing();
  }

  at(time, look = null) {
    const L = B.render.spriteLife;
    if (!L?.enabled) return null;
    const gaze = this.gazer.at(time, look, L.gaze);
    if (gaze.jump) this.blinker.soon(time);
    const sway = swayOf(time, this.seed, L);
    sway.amp = Math.round(sway.amp * this.hair.calm(time) * 2) / 2;   // 髪が流れたあとは、止まってから、また風に揺れはじめる
    return { ...sway, swing: this.hair.at(time), lid: this.blinker.lid(time, L), gaze, turn: gaze.turn };
  }

  /** 髪だけ（のけぞった絵のあいだ）。揺れていなければ null */
  hairOnly(time) {
    const swing = B.render.spriteLife?.enabled ? this.hair.at(time) : null;
    return swing && { swing, lid: LID.open };
  }
}
