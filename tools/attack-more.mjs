// File: tools/attack-more.mjs
// 主人公の横の攻撃を、2 コマから 6 コマに（2026-12-31、利用者の決定）。新しい絵は描いてもらわず、いまある絵を部品に切って、関節で曲げて作る
//   node tools/attack-more.mjs   … work/hero/a/attack_side_more.png（5 コマ）を作る。そのあと npm run sprite -- build hero a --drawn（--drawn：いまのシートは立体から書き出した絵なので、手で描いた絵のシートにもどすときだけ。docs/hero-3d.md）
// 流れ：構え（attack_side の 1 枚目。これは、いまの絵のまま）→ 踏み込み → 腕が半分 → 当たり → 振り抜き → 戻し
//   頭と、腰から下 … attack_side の 2 枚目を、行ごとに左右へずらす。足の裏は動かさない（顔がちらつかない・床の上をすべらない）
//   胴着           … walk_side の 3 コマ目。肩のふちが、袖をぐるっと囲んでいる。どのコマも同じ胴着なので、脇や肩の色が急に変わらない
//   腕             … 姿のいちばん近い絵の腕を曲げる：引いた腕は構えの絵、曲げた腕は歩きの絵、伸ばした腕は 2 枚目の絵
// 色は混ぜない（着いた所で、いちばん多い色を 1 つ選ぶ）。元の絵（work/）を描き直したら、場所の数字も見直す
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { SOURCE_FRAME } from '../src/data/characterDesigns.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MORE = 'attack_side_more', DIR = path.join(ROOT, 'work', 'hero', 'a');
const { w: W, h: H } = SOURCE_FRAME;
/** 2 枚目の絵の行：頭と体の境・腹と帯のはじまり・体と腰から下の境・足首（ここから下は動かさない） */
const HEAD = 112, BELT = 161, HIP = 172, ANKLE = 250;
const LINE = [28, 16, 28, 255], SHADE = [84, 44, 44, 255];   // 輪郭の線・腕が胴着に落とす影

// ---- 画素の道具。1 コマ＝ W×H の RGBA。マゼンタ（と、その混ざった色）は透明 ----
const blank = () => Buffer.alloc(W * H * 4);
const at = (c, x, y) => (x < 0 || y < 0 || x >= W || y >= H ? null : c.subarray((y * W + x) * 4, (y * W + x) * 4 + 4));
const put = (o, x, y, p) => { if (p?.[3] && x >= 0 && y >= 0 && x < W && y < H) o.set(p, (y * W + x) * 4); };
const over = (o, c) => { for (let i = 0; i < c.length; i += 4) if (c[i + 3]) c.copy(o, i, i, i + 4); };
const sum = (p) => p[0] + p[1] + p[2], blue = (p) => p[2] > p[0] + 25, brown = (p) => !blue(p) && sum(p) >= 135 && p[0] < 235;
const near = (o, x, y, list) => list.map(([i, j]) => at(o, x + i, y + j)).filter((p) => p?.[3]);
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N8 = [...N4, [1, 1], [-1, -1], [1, -1], [-1, 1]];
const isKey = (r, g, b) => r > 170 && b > 170 && g < 110;
export async function readCells(file, n) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== W * n || info.height !== H) throw new Error(`${path.basename(file)} は ${info.width}×${info.height} です（決まりは ${W * n}×${H}）`);
  return Array.from({ length: n }, (_, k) => { const o = blank(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = (y * info.width + k * W + x) * 4; if (data[s + 3] > 128 && !isKey(data[s], data[s + 1], data[s + 2])) put(o, x, y, [data[s], data[s + 1], data[s + 2], 255]); } return o; });
}
const shifted = (from, dx) => { const o = blank(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(o, x + dx, y, at(from, x, y)); return o; };
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if ((b > y) !== (e > y) && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
const cut = (c, poly, want) => { const o = blank(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inside(poly, x, y) && at(c, x, y)[3] && want(at(c, x, y), x, y)) put(o, x, y, at(c, x, y)); return o; };

// ---- 元の絵の中の場所（足の場所をそろえて並べたとき） ----
const WALK_ARM = [[59, 120.6], [69, 120.6], [73, 125], [75, 131], [77, 137], [78.6, 144], [82, 148.4], [88, 149], [92, 153.5], [95, 158], [101, 159], [109, 166], [109, 176], [105, 183], [96, 185], [88, 178], [88, 175], [84, 172.5], [77, 171.5], [71, 168], [67, 163], [64.5, 157], [62.5, 151], [60.5, 146], [57, 142], [54.6, 138], [54.6, 129], [56, 124]];
const READY_ARM = [[53, 112.6], [57, 113.6], [60.5, 115.6], [63, 119], [65, 124], [65.6, 132], [64.4, 138], [60, 142], [49, 142.6], [46, 144], [47, 148], [48.6, 153], [49, 157], [56, 156.6], [61, 161], [61.6, 168], [59, 174], [56, 179], [50, 182], [43, 181], [39, 173], [38, 169], [32, 166], [26, 158], [21, 148], [21, 139], [25, 131], [36, 122], [46, 115]];
const FIST = [[133.6, 112], [160, 112], [160, 142], [133.6, 142]], FIST_AT = [146, 127];
/** 関節：[肩, ひじ, こぶし] */
const WALK_JOINT = [[64, 131], [74, 154], [99, 170]], READY_JOINT = [[55, 126], [33, 143], [50, 168]];
const REACH = { shoulder: 64, fist: 146, middle: 127.4, from: 86 };   // 伸ばした腕：肩・こぶしの列、袖の中心の行、袖だけが描かれているはじめの列

// ---- 胴 ----
/** 胴着：歩きの 3 コマ目。腕の下にかくれた所は、2 コマ目の胴着で埋める */
function makeVest({ walk, walkB, base }) {
  const count = new Map(), o = blank();
  for (let y = 140; y < 157; y++) for (let x = 62; x < 80; x++) { const p = at(walkB, x, y); if (brown(p)) { const k = [...p].join(); count.set(k, (count.get(k) ?? 0) + 1); } }
  const plain = [...count].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
  for (let y = HEAD + 1; y < BELT; y++) for (let x = 50; x < 88; x++) {
    if (!inside(WALK_ARM, x, y)) { put(o, x, y, at(walk, x, y)); continue; }
    if (x > 82) continue;
    const q = at(walkB, x, y); put(o, x, y, y > 141 && x > 61 && q[3] && !blue(q) ? q : plain);
  }
  for (let y = 126; y < BELT; y++) put(o, 50, y, LINE);   // 背中の線：奥の腕が重なっていた所
  for (let k = 0; k < 6; k++) {   // 腕の輪郭の残りを、となりの胴着の色で消す
    const add = []; for (let y = 139; y < 157; y++) for (let x = 55; x < 78; x++) { if (brown(at(o, x, y))) continue; const n = near(o, x, y, [...N4, [2, 0], [-2, 0]]).filter(brown); if (n.length) add.push([x, y, [...n[0]]]); }
    for (const a of add) put(o, ...a);
  }
  for (let x = 51; x < 83; x++) {   // すそ
    const side = x < 53 || x > 80; put(o, x, 158, side ? LINE : brown(at(o, x, 158)) ? null : at(o, x, 157)); put(o, x, 159, LINE); put(o, x, 160, side ? LINE : at(base, x, BELT));
  }
  return o;
}
/** 構えの胴着（引いた腕のとき）：腕の下は、上の胴着で埋める */
function makeReadyVest(ready, vest) {
  const o = blank();
  for (let y = 109; y < BELT; y++) for (let x = 48; x < 90; x++) if (!inside(READY_ARM, x, y)) put(o, x, y, at(ready, x, y)); else if (x > 50 && y > HEAD) put(o, x, y, y < 116 && x > 56 ? at(vest, x, y + 3) : at(vest, x, y));
  return o;
}
/** 胴は、頭のずれから腰のずれへ、行ごとに少しずつ */
const lean = ({ hip, drop, head: [hx, hy] }, y) => { const t = (y - 109) / 63; return [hx + (hip - hx) * t, hy + (drop - hy) * t]; };
function torso(vest, base, step) {
  const o = blank();
  for (let y = HIP - 1; y >= 109; y--) { const [dx, dy] = lean(step, y).map(Math.round); for (let x = 30; x < 100; x++) put(o, x + dx + (y < BELT ? step.vestAt : 0), y + dy, y < BELT ? at(vest, x, y) : x < 88 ? at(base, x, y) : null); }
  return o;
}

// ---- 腕 ----
const turn = (a, [x, y]) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y], unit = ([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]];
/** 画素を 6×6 に分けて動かし、着いた所で、いちばん多い色を選ぶ */
function moved(part, to) {
  const N = 6, vote = new Map(), o = blank();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = at(part, x, y); if (!p[3]) continue; const key = (p[0] << 16) | (p[1] << 8) | p[2];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const [X, Y] = to([x - 0.5 + (i + 0.5) / N, y - 0.5 + (j + 0.5) / N]), id = Math.round(Y) * W + Math.round(X), m = vote.get(id) ?? vote.set(id, new Map()).get(id); m.set(key, (m.get(key) ?? 0) + 1); }
  }
  for (const [id, m] of vote) { let n = 0; for (const c of m.values()) n += c; if (n < N * N * 0.45) continue; const [k] = [...m].sort((p, q) => q[1] - p[1])[0]; put(o, id % W, (id / W) | 0, [k >> 16, (k >> 8) & 255, k & 255, 255]); }
  return o;
}
/** 部品の、でこぼこを times 回ならして、まわりに 1 本の線を引く */
function trimmed(part, times = 2) {
  let on = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) on[i] = part[i * 4 + 3] ? 1 : 0;
  for (let k = 0; k < times; k++) { const next = new Uint8Array(W * H); for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { let n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) < 4) n += on[(y + j) * W + x + i]; next[y * W + x] = n >= 11 ? 1 : 0; } on = next; }
  const o = blank();
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (on[y * W + x]) put(o, x, y, N4.some(([i, j]) => !on[(y + j) * W + x + i]) ? LINE : at(part, x, y)[3] ? at(part, x, y) : near(part, x, y, N8)[0] ?? LINE);
  return o;
}
/** 曲げる：肩から upper 度、ひじから先は fore 度まわす。ひじの所は、なめらかに混ぜるので、服のしわと影が残る。fist：こぶしを、2 枚目の絵の物に替える（ひじからの長さ） */
function bent(part, [s, e, f], S, { upper, fore, fist }, hand) {
  const a = (upper * Math.PI) / 180, b = (fore * Math.PI) / 180, E = add(S, turn(a, sub(e, s))), way = unit(add(unit(sub(e, s)), unit(sub(f, e)))), SOFT = 8;
  const o = trimmed(moved(part, (p) => { const v = sub(p, e), t = Math.max(0, Math.min(1, ((v[0] * way[0] + v[1] * way[1]) / SOFT + 1) / 2)); return add(E, turn(a + (b - a) * t * t * (3 - 2 * t), v)); }));
  if (fist) { const g = Math.atan2(f[1] - e[1], f[0] - e[0]) + b, F = add(E, turn(g, [fist, 0])); over(o, trimmed(moved(hand, (p) => add(F, turn(g, sub(p, FIST_AT)))))); }
  return o;
}
/** 伸ばす：2 枚目の袖を、縦の列ごとに上下へずらして傾ける。脇の布は使わず、肩は丸くすぼめる。こぶしと袖口は、そのまま */
function stretched(base, S, tip, glow) {
  const o = blank(), { shoulder, fist, middle, from } = REACH, CAP = 10.5, CUFF = 24, L = tip[0] - S[0], reach = fist - shoulder;
  for (let X = Math.ceil(S[0] - CAP); X < tip[0] + 14; X++) {
    const d = X - S[0], x = d > L - CUFF ? fist + X - tip[0] : d > 0 ? shoulder + (d * (reach - CUFF)) / (L - CUFF) : shoulder + d, col = Math.round(x < from ? 2 * from - x : x);
    const thick = 0.84 + 0.16 * Math.min(1, Math.max(0, (x - 127) / 7)), round = d < 0 ? Math.sqrt(Math.max(0, 1 - (d / (CAP + 0.5)) ** 2)) : 1, yc = S[1] + ((tip[1] - S[1]) * d) / L;
    for (let y = Math.round(yc - 16); y <= yc + 16; y++) {
      const n = (y - yc) / thick / round; if (Math.abs(n) > 14.5) continue;
      const p = at(base, col, Math.round(middle + n)), lit = d > -5 && d < 9 && y - yc > (d > 5 ? -6.4 : -7.4) && y - yc < -4.4; if (p?.[3]) put(o, X, y, lit && blue(p) ? glow : p);
    }
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (at(o, x, y)[3] && near(o, x, y, N8).length <= 2) at(o, x, y)[3] = 0;   // 線から飛び出した点
  return trimmed(o, 0);
}

// ---- 1 コマに仕上げる ----
/** 頭と、腰から下：腰は hip だけ前へ、足首から下は動かさない。間は、行ごとに少しずつ。沈むぶん（drop）は、もも・ひざ・すねから 1 行ずつ抜く */
function headAndLegs(base, { hip, drop, head: [hx, hy] }) {
  const o = blank(), skip = new Set([204, 221, 237].slice(0, drop));
  for (let y = H - 1, sy = H - 1; sy >= HIP; sy--) { if (skip.has(sy)) continue; const dx = Math.round(hip * Math.max(0, Math.min(1, (ANKLE - sy) / (ANKLE - 198)))); for (let x = 0; x < W; x++) put(o, x + dx, y, at(base, x, sy)); y--; }
  for (let y = 0; y <= HEAD; y++) for (let x = 0; x < W; x++) put(o, x + hx, y + hy, at(base, x, y));
  return o;
}
/** hip 腰が前へ出る画素・drop 腰が沈む画素・head 頭のずれ [前, 下]・vestAt 胴着の横の位置合わせ・arm 腕の作りかた */
export const STEPS = [
  { name: '踏み込み', hip: 3, drop: 0, head: [3, 1], vestAt: 0, arm: { from: 'ready', upper: -18, fore: -40 } },
  { name: '腕が半分', hip: 5, drop: 0, head: [5, 1], vestAt: -1, arm: { from: 'walk', upper: -6, fore: -48, fist: 32 } },
  { name: '当たり', hip: 6, drop: 0, head: [6, 0], vestAt: -1, arm: { tip: [152, 127] } },
  { name: '振り抜き', hip: 8, drop: 3, head: [12, 4], vestAt: -1, arm: { tip: [155, 146] } },
  { name: '戻し', hip: 4, drop: 1, head: [5, 2], vestAt: -1, arm: { from: 'walk', upper: 14, fore: -20, fist: 32 } }
];
export async function makeCells(dir = DIR) {
  const [ready, base] = (await readCells(path.join(dir, 'attack_side.png'), 2)).map((c, i) => shifted(c, [-39, 0][i]));   // 足の場所を、2 枚目にそろえる
  const steps = await readCells(path.join(dir, 'walk_side.png'), 3), walk = shifted(steps[2], -45), walkB = shifted(steps[1], -38);
  const vest = makeVest({ walk, walkB, base }), dark = (p) => blue(p) || sum(p) < 105, hand = cut(base, FIST, () => true);
  const FROM = {
    ready: { vest: makeReadyVest(ready, vest), joint: READY_JOINT, part: cut(ready, READY_ARM, (p, x, y) => dark(p) || (y > 157 && x > 39)) },
    walk: { vest, joint: WALK_JOINT, part: cut(walk, WALK_ARM, (p, x, y) => dark(p) && x + y * 0.5 < 176.5) }   // こぶしは切り落とす
  };
  const cells = STEPS.map((step) => {
    const src = FROM[step.arm.from] ?? { vest, joint: [[REACH.shoulder, 131.5]] }, [sx, sy] = src.joint[0], [dx, dy] = lean(step, sy), S = [sx + step.vestAt + dx, sy + dy];
    const arm = step.arm.tip ? stretched(base, S, step.arm.tip, [...at(walk, 64, 127)]) : bent(src.part, src.joint, S, step.arm, hand), body = torso(src.vest, base, step);
    for (let x = 40; x < 100; x++) for (let y = 125; y < 165; y++) if (at(arm, x, y)[3] && !at(arm, x, y + 1)[3]) for (const Y of [y + 1, y + 2]) if (brown(at(body, x, Y)) && Y < BELT - 1 + step.drop) put(body, x, Y, SHADE);
    const o = blank(), ends = headAndLegs(base, step), top = HEAD + step.head[1], low = HIP + step.drop;
    for (let y = top + 1; y < low; y++) for (let x = 0; x < W; x++) put(o, x, y, at(body, x, y));
    over(o, ends); for (let y = top + 1; y < H; y++) for (let x = 0; x < W; x++) put(o, x, y, at(arm, x, y));
    return o;
  });
  return { ready, base, cells };
}
export const strip = async (cells, file, bg = '#ff00ff') => sharp({ create: { width: W * cells.length, height: H, channels: 4, background: bg } }).composite(cells.map((c, i) => ({ input: c, raw: { width: W, height: H, channels: 4 }, left: i * W, top: 0 }))).removeAlpha().png().toFile(file);

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { cells } = await makeCells(); await strip(cells, path.join(DIR, `${MORE}.png`));
  console.log(`できました：work/hero/a/${MORE}.png（${cells.length} コマ）。次は npm run sprite -- build hero a --drawn（立体から書き出したシートを、手で描いた絵のシートにもどす）`);
}
