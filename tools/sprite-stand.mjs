// File: tools/sprite-stand.mjs
// 立ち方の絵（2026-12-26）：横・後ろの立ち姿（walk_side・walk_up の 1 コマ目。両脚をそろえている）から、足を置き直した絵を作って、シートの後ろに足す。
// 新しい絵は頼まない。立ち方は src/data/standPoses.js（open・one・toe・knees だけ。prim・sleepy・still は、いまの絵のまま）
//   node tools/sprite-stand.mjs                       … 全部のシート
//   node tools/sprite-stand.mjs thiefChan.straight,…   … その絵だけ
//   node tools/sprite-stand.mjs --check               … 書かずに、いまの絵と違うものを言う
//   node tools/sprite-stand.mjs --sheet 出す先.png [ID,…] … 前（上）と、置き直したあと（下）を並べた絵（目で確かめる）
//   npm run sprite -- build も、シートを作ったあとに、これを呼ぶ
//   書くもの：JSON の tags に stand_side・stand_up（1 コマずつ。シートのいちばん後ろ）。無い向きは、前の絵で立つ（ui/spriteActor.js の standingFrame）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { cutFrame, fromModel, readSheet, sheetJson } from './sprite-eyes.mjs';
import { hairMaskOf } from '../src/ui/spriteLife.js';
import { STAND_OF } from '../src/data/standPoses.js';
import { GEOM_MORE } from './sprite-stand-geom.mjs';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');

// 足の置き方（画素）。横向き：a 手前の足・b 奥の足（手前の脚を写して、暗くして、後ろに描く）。後ろ向き：a 画面の左の足・b 右の足
//   ka・kb：ひざの出方・hip：腰の寄り・lift：かかとを上げる角度・up：後ろ向きで、足を上げる量
const PLACE = {
  open: { side: { a: -5, b: 9, ka: 0, kb: 1, hip: 0 }, up: { a: -6, b: 6, ka: 0, kb: 0, hip: 0 } },
  one: { side: { a: -1, b: 10, ka: 0, kb: 3, hip: 0 }, up: { a: -6, b: 1, ka: 3, kb: 0, hip: 3 } },
  toe: { side: { a: -1, b: 11, ka: 0, kb: 3, hip: 0, lift: 20 }, up: { a: 2, b: 0, ka: 2, kb: 0, hip: 2, up: 4 } },
  knees: { side: { a: -2, b: 6, ka: 2, kb: 4, hip: 0 }, up: { a: -4, b: 4, ka: 4, kb: -4, hip: 0 } }
};

// 脚の場所：cut 服のすそ・手の下（ここから下が脚）・ank 足首・x 脚のある左右の範囲・over 脚の手前にある物（手など）の多角形・legs 脚の多角形（x で分けられないとき）
//   near：横向きで、もともと奥の脚も描いてある絵の、手前の脚の右の端 [[行, 列], …]（これより右＝前からある奥の脚は消して、手前の脚の写しに替える）
//   無い向きは、作らない（長いスカート・しっぽが脚にかぶる絵）
//   size：測ったときの、コマの幅と高さ。新しい絵を足して、コマが広がっても（体は、下の真ん中のまま）、その分だけずらして使う
export const GEOM = {
  'thiefChan.straight': { size: [210, 207], side: { cut: 148, ank: 190, x: [76, 132], over: [[[92, 146], [116, 146], [114, 153], [96, 153]]] }, up: { cut: 148, ank: 191, x: [66, 144] } },
  'thiefChan.twin_tail': { size: [204, 203], side: { cut: 142, ank: 188, x: [74, 126] }, up: { cut: 142, ank: 189, x: [62, 142] } },
  'bustSuccubus.long': { size: [182, 198], side: { cut: 130, ank: 184, x: [66, 120], over: [[[54, 138], [70, 138], [73, 146], [64, 153], [54, 153]]], near: [[130, 109], [140, 108], [146, 105], [150, 102], [156, 98], [172, 96], [184, 97], [187, 104], [191, 107]] }, up: { cut: 148, ank: 187, x: [58, 114] } },
  'bustSuccubus.short': { size: [176, 199], side: { cut: 139, ank: 186, x: [74, 122] } },
  'fallenDancer.bun': { size: [172, 204], side: { cut: 152, ank: 184, x: [71, 114] } },
  'fallenDancer.pony': { size: [158, 202], side: { cut: 147, ank: 183, legs: [[68, 146], [94, 146], [94, 163], [106, 176], [106, 206], [60, 206], [66, 172]] }, up: { cut: 147, ank: 183, x: [61, 101] } },
  'kissDevil.long': { size: [150, 195], side: { cut: 137, ank: 180, x: [58, 102] }, up: { cut: 141, ank: 181, x: [54, 100] } },
  'kissDevil.short': { size: [152, 192], side: { cut: 135, ank: 178, x: [58, 100] }, up: { cut: 138, ank: 178, x: [48, 99] } },
  'peachGal.long': { size: [140, 192], side: { cut: 129, ank: 173, x: [44, 98] }, up: { cut: 130, ank: 175, x: [38, 100] } },
  'peachGal.short': { size: [142, 192], side: { cut: 128, ank: 173, x: [44, 98], near: [[128, 89], [134, 86], [144, 82], [154, 79], [164, 76], [170, 78], [175, 86], [180, 88]] }, up: { cut: 129, ank: 173, x: [38, 104] } },
  'plumpGal.long': { size: [172, 192], side: { cut: 136, ank: 178, x: [56, 118] }, up: { cut: 135, ank: 177, x: [49, 126] } },
  'plumpGal.twin': { size: [162, 192], side: { cut: 137, ank: 178, x: [46, 110] }, up: { cut: 133, ank: 179, x: [42, 120] } },
  ...GEOM_MORE
};
const TAGS = { side: ['walk_side', 'stand_side'], up: ['walk_up', 'stand_up'] };
const FILL = 7;          // 手前の物に隠れた所を、近くの色で埋める幅
const DARK = 60;         // これより暗い：輪郭の線

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const lum = (p) => (p & 255) * 0.3 + ((p >> 8) & 255) * 0.59 + ((p >> 16) & 255) * 0.11;
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [e, f] = poly[j]; if ((b > y) !== (f > y) && x < ((e - a) * (y - b)) / (f - b) + a) c = !c; } return c; };

/** 折れ線の、行 y での列 */
const lineAt = (line, y) => { if (y <= line[0][0]) return line[0][1]; for (let i = 1; i < line.length; i++) if (y <= line[i][0]) { const [a, p] = line[i - 1], [b, q] = line[i]; return Math.round(p + ((q - p) * (y - a)) / (b - a)); } return line[line.length - 1][1]; };

/** 絵を分ける：0 なし・1 脚・2 体・3 髪・4 手前の物 */
function parts(src, d, w, h, G, rule) {
  const hair = hairMaskOf(d, w, h, rule), out = new Uint8Array(w * h);
  const isLeg = (x, y) => y >= G.cut && (G.legs ? inside(G.legs, x + 0.5, y + 0.5) : x >= G.x[0] && x <= G.x[1]);
  for (let i = 0; i < w * h; i++) if (src[i] >>> 24) { const x = i % w, y = (i / w) | 0; out[i] = hair[i] ? 3 : (G.over ?? []).some((p) => inside(p, x + 0.5, y + 0.5)) ? 4 : isLeg(x, y) ? 1 : 2; }
  if (G.near) for (let y = G.cut; y < h; y++) for (let x = lineAt(G.near, y) + 1; x < w; x++) if (out[y * w + x] === 1) out[y * w + x] = 0;
  // 脚のすぐ横に残った、細い線（3 画素まで）も、脚の仲間に（残ると、脚が動いたあとに、線だけが立つ）
  for (let y = G.cut; y < h; y++) for (let x = 0; x < w; x++) {
    if (out[y * w + x] !== 2) continue;
    const a = x; while (x < w && out[y * w + x] === 2) x++;
    if (x - a <= 3 && ((a && out[y * w + a - 1] === 1) || out[y * w + x] === 1)) out.fill(1, y * w + a, y * w + x);
  }
  // 髪の、暗い輪郭も、髪の仲間に（2 まわり）
  for (let r = 0; r < 2; r++) {
    const add = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x; if ((out[i] !== 1 && out[i] !== 2) || lum(src[i]) >= DARK) continue;
      let n = 0, air = 0, body = 0; for (const j of [i - 1, i + 1, i - w, i + w]) { if (out[j] === 3) n++; else if (!out[j]) air++; else if (lum(src[j]) >= DARK) body++; }
      if (n && (air || n >= 2) && !body) add.push(i);
    }
    for (const i of add) out[i] = 3;
  }
  return out;
}

/** 層 k の画素だけ。手前の層に隠れた所は、FILL 画素まで、近くの自分の色で埋める */
function layer(src, part, w, h, k) {
  const out = new Uint32Array(w * h); let list = [];
  for (let i = 0; i < w * h; i++) if (part[i] === k) { out[i] = src[i]; list.push(i); }
  for (let r = 0; r < FILL; r++) { const next = []; for (const i of list) { const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < w * h && !out[j] && part[j] > Math.max(2, k)) { out[j] = out[i]; next.push(j); } } list = next; }
  return out;
}

/** 2 倍に広げる（Scale2x：となりの色が同じ所だけ、角をなめらかに）。回すとき、線がちぎれないように */
function twice(im, w, h) {
  const out = new Uint32Array(w * h * 4), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : im[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1), i = y * 2 * w * 2 + x * 2, W = w * 2; out[i] = c === a && c !== d && a !== b ? a : p; out[i + 1] = a === b && a !== c && b !== d ? b : p; out[i + W] = d === c && d !== b && c !== a ? c : p; out[i + W + 1] = b === d && b !== a && d !== c ? d : p; }
  return out;
}

/** 動かしたせいで離れた、小さなゴミ（もとの絵に無い、14 画素までの離れ小島と、肌や服の中の黒い 1 点）を消す。from：この行から下だけ（すその上は、触らない） */
function tidy(im, src, w, h, from) {
  const small = (a) => { const seen = new Uint8Array(w * h), list = []; for (let i = 0; i < w * h; i++) { if (!a[i] || seen[i]) continue; const q = [i]; seen[i] = 1; for (let k = 0; k < q.length; k++) { const x = q[k] % w; for (let dy = -w; dy <= w; dy += w) for (let dx = -1; dx <= 1; dx++) { const j = q[k] + dy + dx; if (j >= 0 && j < w * h && x + dx >= 0 && x + dx < w && a[j] && !seen[j]) { seen[j] = 1; q.push(j); } } } if (q.length <= 14) list.push(q); } return list; };
  const was = new Set(small(src).flat()); for (const q of small(im)) if (q.every((i) => i >= from * w && !was.has(i))) for (const i of q) im[i] = 0;
  const alone = (a, i) => a[i] && lum(a[i]) < DARK && [i - 1, i + 1, i - w, i + w, i - w - 1, i - w + 1, i + w - 1, i + w + 1].every((j) => a[j] && lum(a[j]) >= DARK * 1.6);
  for (let i = Math.max(1, from) * w + 1; i < w * h - w - 1; i++) if (alone(im, i) && !alone(src, i)) im[i] = im[i - 1];
}

/**
 * 1 コマの、足を置き直した絵。d：シートの画素（緑の髪のまま）・kind：立ち方・side：横向きか・palette：使ってよい色（奥の脚の影の色を、ここから選ぶ。肌は、灰色にならないように、赤みを残す）
 *   頭のてっぺん・足の裏の高さは変わらない
 */
export function restand(d, w, h, G, kind, side, palette, rule = null) {
  const P = { ...PLACE[kind][side ? 'side' : 'up'] }, src = new Uint32Array(d.buffer, d.byteOffset, w * h), out = new Uint32Array(w * h);
  const part = parts(src, d, w, h, G, rule), { cut, ank } = G;
  if (!side) { const k = clamp((ank - cut) / 36, 0.35, 1); for (const q of ['a', 'b', 'ka', 'kb', 'hip']) P[q] = Math.round(P[q] * k); }   // 長いすそで、脚が少ししか見えない子：動く量も、その分だけ（急に折れて見えない）
  let feet = h - 1; while (feet > ank && !src.subarray(feet * w, feet * w + w).some((p, x) => p && part[feet * w + x] === 1)) feet--;
  let top = 0; while (!src.subarray(top * w, top * w + w).some(Boolean)) top++;
  const put = (x, y, p) => { if (p && x >= 0 && y >= 0 && x < w && y < h) out[y * w + x] = p; };
  const shades = new Map(), shade = (p) => { let q = shades.get(p); if (q === undefined) { const r = p & 255, g = (p >> 8) & 255, b = (p >> 16) & 255, skin = r > 190 && r >= g && g >= b - 6 && r - b > 14, t = skin ? [r * 0.92, g * 0.77, b * 0.76] : [r * 0.76, g * 0.74, b * 0.8]; let best = 1e9; for (const c of palette) { const e = ((c & 255) - t[0]) ** 2 + (((c >> 8) & 255) - t[1]) ** 2 + (((c >> 16) & 255) - t[2]) ** 2; if (e < best) { best = e; q = c; } } shades.set(p, q); } return q; };
  const legs = layer(src, part, w, h, 1);
  // 後ろ向き：左右の脚の境目（脚のまん中あたりの、いちばん暗い列）
  let mid = 0;
  if (!side) { let a = w, b = 0; for (let x = 0; x < w; x++) if (legs[(ank + 4) * w + x]) { a = Math.min(a, x); b = Math.max(b, x); } const c = Math.round((a + b) / 2); let best = 1e9; for (let x = c - 8; x <= c + 8; x++) { let s = 0; for (let y = cut + 4; y < feet - 3; y++) { const p = legs[y * w + x]; s += p ? lum(p) : 25; } if (s + Math.abs(x - c) * 40 < best) { best = s + Math.abs(x - c) * 40; mid = x; } } }
  // 行ごとの境目：脚の間に、すき間があれば、そこ。くっついていれば、まん中の線（両方の脚が持つ）
  const gapAt = new Int16Array(h).fill(-1);
  if (!side) for (let y = 0; y < h; y++) for (let r = 0; r <= 5 && gapAt[y] < 0; r++) for (const x of [mid - r, mid + r]) if (gapAt[y] < 0 && !legs[y * w + x] && legs.subarray(y * w, y * w + x).some(Boolean) && legs.subarray(y * w + x, y * w + w).some(Boolean)) gapAt[y] = x;
  gapAt.fill(gapAt[feet - 2], feet - 1);   // 足の裏の線の、小さな切れ目は、境目ではない
  const own = side ? () => legs : (left) => legs.map((p, i) => { const x = i % w, g = gapAt[(i / w) | 0], line = p && lum(p) < DARK ? 1 : 0; if (g >= 0) return (left ? x < g : x > g) ? p : 0; return left ? (x <= mid + line ? p : 0) : (x >= mid + 1 - line * 2 ? p : 0); });
  /** 1 本の脚。足は形のまま動かし、すそから足首までは、なめらかに寄せる */
  const leg = (im, move, knee, { dark = false, lift = 0, up = 0, root = 0 } = {}) => {
    for (let r = 0; r < 6; r++) for (let x = 0; x < w; x++) { const i = (cut - 1 - r) * w + x; if (!im[i] && (part[i] === 2 || part[i] > 2)) im[i] = im[i + w]; }   // 服の下へ、少しのばす（ずれても、すき間が出ない）
    const paint = dark ? shade : (p) => p;
    let ax = 0, n = 0, toe = 0; for (let x = 0; x < w; x++) { if (im[ank * w + x]) { ax += x; n++; } if (im[(feet - 2) * w + x]) toe = Math.max(toe, x); } ax /= n || 1; toe -= 3;
    const A = (lift * Math.PI) / 180, cs = Math.cos(A), sn = Math.sin(A);
    const ox = lift ? toe + (ax - toe) * cs - (ank - feet) * sn - ax : 0, oy = lift ? feet + (ax - toe) * sn + (ank - feet) * cs - ank : -up;   // 足首が動く量
    const anky = ank + oy;
    for (let y = cut - 6; y <= Math.min(h - 1, Math.round(anky) + (lift ? 1 : 0)); y++) {
      const u = clamp((anky - y) / (anky - cut)), dx = Math.round((P.hip + root) * u + (move + ox) * (1 - u) + knee * Math.sin(Math.PI * Math.pow(u, 0.9))), sy = y < cut ? y : Math.round(ank - u * (ank - cut));
      for (let x = 0; x < w; x++) { const X = x - dx; if (X >= 0 && X < w && im[sy * w + X]) put(x, y, paint(im[sy * w + X])); }
    }
    if (lift) {   // かかとを上げる：足だけを 8 倍に広げてから、つま先を軸に回す
      const y0 = ank - 7, n0 = feet - y0 + 1; let big = im.slice(y0 * w, (feet + 1) * w); for (let k = 0; k < 3; k++) big = twice(big, w << k, n0 << k);
      for (let y = cut; y <= feet; y++) for (let x = 0; x < w; x++) { const rx = x - move - toe, ry = y - feet, sx = toe + rx * cs + ry * sn + 0.5, sy = feet - rx * sn + ry * cs + 0.5; if (sy < ank - 5 || sy >= feet + 1 || sx < 0 || sx >= w) continue; const p = big[Math.floor((sy - y0) * 8) * w * 8 + Math.floor(sx * 8)]; if (p) put(x, y, paint(p)); }
    }
    else for (let y = ank; y <= feet; y++) for (let x = 0; x < w; x++) { const X = x - move; if (X >= 0 && X < w && im[y * w + X]) put(x, y - up, paint(im[y * w + X])); }
  };
  // もともと奥の脚がある絵：写した脚の付け根を、消した奥の脚の右の端に合わせる（段が付かない）
  let root = 0;
  if (side && G.near) { const y = cut + 1, end = (ok) => { let b = -1; for (let x = 0; x < w; x++) if (ok(y * w + x)) b = x; return b; }, wide = G.legs ? (x) => inside(G.legs, x + 0.5, y + 0.5) : (x) => x >= G.x[0] && x <= G.x[1]; const was = end((i) => src[i] >>> 24 && part[i] !== 3 && wide(i % w)), now = end((i) => part[i] === 1); if (was > now && now >= 0) root = Math.min(10, was - now); }
  if (side) { leg(own().slice(), Math.max(P.b, root), P.kb, { dark: true, lift: P.lift, root }); leg(own().slice(), P.a, P.ka); }
  else { const other = own(false); let end = feet; while (P.up && end > ank && !other.subarray(end * w, end * w + w).some(Boolean)) end--; leg(own(true), P.a, P.ka, { up: P.up }); leg(other, P.b, P.kb, { up: end - feet }); }   // 片足を上げる子：立っている足が、もとの絵で 1 画素短くても、床まで届かせる
  // 体（腰が寄るときは、頭へ向かって、だんだん戻す）・髪・手前の物。後ろ向きの髪は、腰までの髪だけ、少しついて行く
  const waist = top + (feet - top) * 0.4;
  for (const k of [2, 3, 4]) { const im = layer(src, part, w, h, k); for (let y = 0; y < h; y++) { const dx = k === 3 ? Math.round(P.hip * 0.5 * smooth((y - waist) / 40)) : Math.round(P.hip * smooth((y - waist) / Math.max(1, cut - waist))); for (let x = 0; x < w; x++) if (im[y * w + x]) put(x + (y >= cut && k === 2 ? Math.round(P.hip * clamp(1 - (y - cut) / (ank - cut))) : dx), y, im[y * w + x]); } }
  tidy(out, src, w, h, cut - 5);
  return new Uint8ClampedArray(out.buffer);
}

/** 脚の場所を、いまのコマの大きさに合わせてずらす */
function shifted(G, w, h) {
  const dx = Math.round((w - G.size[0]) / 2), dy = h - G.size[1], xy = (p) => p.map(([x, y]) => [x + dx, y + dy]);
  const one = (g) => g && { ...g, cut: g.cut + dy, ank: g.ank + dy, ...(g.x && { x: g.x.map((x) => x + dx) }), ...(g.legs && { legs: xy(g.legs) }), ...(g.over && { over: g.over.map(xy) }), ...(g.near && { near: g.near.map(([y, x]) => [y + dy, x + dx]) }) };
  return dx || dy ? { side: one(G.side), up: one(G.up) } : G;
}

/** その髪型のシートの、立ち方。無ければ null（w・h：シートのコマの大きさ） */
export function standOf(id, w = GEOM[id]?.size[0], h = GEOM[id]?.size[1]) {
  const girl = id.split('.')[0], kind = STAND_OF[girl]?.kind;
  return kind && PLACE[kind] && GEOM[id] ? { kind, geom: shifted(GEOM[id], w, h) } : null;
}

/** 足した絵を外したシートと、足すコマ */
function plan(sheet) {
  const { meta, id } = sheet, { frameW: w, frameH: h } = meta, tags = { ...meta.tags }, TODO = Object.entries(TAGS).filter(([, [, t]]) => !tags[t]?.made);   // made：頼んで描いてもらった立ち姿（tools/build-sprite.mjs）。そちらを使い、ここでは作らない
  const first = Math.min(...TODO.map(([, [, t]]) => tags[t]?.from ?? Infinity), Infinity);
  for (const [, [, t]] of TODO) delete tags[t];
  const count = Math.max(...Object.values(tags).map((t) => t.to)) + 1, S = standOf(id, w, h), add = [];
  if (first < count) throw new Error(`${id}：足した絵が、シートの後ろに無い`);
  if (S) {
    const seen = new Set(), px = new Uint32Array(sheet.data.buffer, sheet.data.byteOffset, sheet.data.byteLength >> 2);
    for (let i = 0; i < px.length; i++) if (px[i] >>> 24 && i % sheet.W < count * w) seen.add(px[i]);
    const palette = [...seen].filter((p) => { const r = p & 255, g = (p >> 8) & 255, b = (p >> 16) & 255; return !(g > r + 12 && g > b + 12); });   // 髪の緑は、使わない（髪の色に染まる）
    for (const [dir, [from, tag]] of TODO) if (S.geom[dir] && tags[from]) add.push([tag, restand(cutFrame(sheet, tags[from].from).d, w, h, S.geom[dir], S.kind, dir === 'side', palette, meta.hair ?? null)]);
  }
  add.forEach(([tag], i) => { tags[tag] = { from: count + i, to: count + i, fps: 1, loop: true }; });
  return { count, add, tags };
}

/** 見える画素が違う数（透明な画素の色は、見ない） */
function differ(a, b) { let n = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] !== b[i + 3] || (a[i + 3] && (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]))) n++; return n; }

/** シートの後ろに、立ち方の絵を足す（前に足した絵は、作り直す）。変わったら true */
export async function writeStand(id, { dir = DIR, dry = false } = {}) {
  const sheet = await readSheet(id, dir), { meta } = sheet; if (fromModel(meta)) return false;
  const { frameW: w, frameH: h } = meta, { count, add, tags } = plan(sheet), total = count + add.length, W = total * w;
  const data = Buffer.alloc(W * h * 4);
  for (let y = 0; y < h; y++) sheet.data.copy(data, y * W * 4, y * sheet.W * 4, (y * sheet.W + count * w) * 4);
  add.forEach(([, d], i) => { for (let y = 0; y < h; y++) data.set(d.subarray(y * w * 4, (y + 1) * w * 4), (y * W + (count + i) * w) * 4); });
  const eyes = Object.fromEntries(Object.entries(meta.eyes ?? {}).filter(([f]) => f < count));
  if (tags.stand_side && !tags.stand_side.made && eyes[tags.walk_side.from]) eyes[tags.stand_side.from] = eyes[tags.walk_side.from];   // 頭は動かないので、目の場所も同じ
  const json = sheetJson({ ...meta, frameCount: total, tags, eyes }), file = path.join(dir, `${id}.json`);
  if (W === sheet.W && !differ(data, sheet.data) && json === fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')) return false;
  if (dry) return true;
  const raw = () => sharp(data, { raw: { width: W, height: h, channels: 4 } }), small = await raw().png({ palette: true, colours: 256, quality: 100, dither: 0 }).toBuffer(), back = await sharp(small).ensureAlpha().raw().toBuffer();
  fs.writeFileSync(path.join(dir, `${id}.png`), differ(back, data) ? await raw().png({ compressionLevel: 9 }).toBuffer() : small);   // 色が変わるなら、減色しないで書く
  fs.writeFileSync(file, json);
  return true;
}

/** 前（上）と、置き直したあと（下）を並べる */
async function contactSheet(out, ids, K = 2) {
  const cells = [];
  for (const id of ids) { const sheet = await readSheet(id), { add } = plan(sheet), { frameW: w, frameH: h, tags } = sheet.meta; for (const [tag, d] of add) { const was = cutFrame(sheet, tags[tag === 'stand_up' ? 'walk_up' : 'walk_side'].from).d; cells.push(await Promise.all([was, d].map((p) => sharp(Buffer.from(p.buffer, p.byteOffset, p.byteLength), { raw: { width: w, height: h, channels: 4 } }).extract({ left: (w - Math.min(w, 150)) >> 1, top: 0, width: Math.min(w, 150), height: h }).resize({ width: Math.min(w, 150) * K, kernel: 'nearest' }).png().toBuffer()))); } }
  const cols = Math.min(10, cells.length), cw = 154 * K, ch = 212 * K; if (!cells.length) return;
  await sharp({ create: { width: cols * cw, height: Math.ceil(cells.length / cols) * ch * 2, channels: 4, background: '#96cdb4' } }).composite(cells.flatMap((c, i) => c.map((input, r) => ({ input, left: (i % cols) * cw, top: Math.floor(i / cols) * ch * 2 + r * ch })))).png().toFile(out);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), at = args.indexOf('--sheet'), out = at >= 0 ? args.splice(at, 2)[1] : null, dry = args.includes('--check');
  const ids = args.find((a) => !a.startsWith('--'))?.split(',') ?? (out ? Object.keys(GEOM) : fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)));
  if (out) await contactSheet(out, ids);
  else {
    const changed = []; for (const id of ids) if (await writeStand(id, { dry })) changed.push(id);
    console.log(`立ち方の絵：${ids.length} 枚を見て、${changed.length} 枚を${dry ? '書き直す必要があります' : '書きました'}${changed.length ? `：${changed.join('・')}` : ''}`);
    if (dry && changed.length) process.exitCode = 1;
  }
}
