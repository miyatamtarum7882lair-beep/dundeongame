// File: src/ui/spriteGaze.js
// 立っているキャラの視線（2026-12-31。利用者の参考の動画 2 本から）。新しい絵は要らない。いまのドット絵の目の中で、ひとみだけを 1〜2 画素動かす。
//   ・ひとみ：横へ 2 画素・上下へ 1 画素まで。空いた所は、その目の白目の色で埋める。目の形（まつげ・目じり）は動かない
//   ・まぶたがついていく：下を見ると、まつげも 1 画素下がって、あとに、まぶたが見える。上を見ると、まつげが 1 画素上がって、下に白目が出る
//   上の半分（turnEyes）は、画素の並びだけを扱う（ブラウザ無しで確かめられる）。下の半分（Gazer）が、いつ・どこを見るか
import { findEye, lumOf } from './eyeParts.js';

/** 視線の、いちばん大きい動き（シートの画素）。斜めは、横を 1 画素まで（目の中に収まらない） */
export const GAZE_MAX = { x: 2, y: 1, diag: 1 };

// ---------------- 画素だけの計算 ----------------

/** 画素の種類：'lash' まつげ・'skin' 顔の肌・'white' 白目（まつげの影で、少し暗い所も）・'tint' そのほか（ひとみ・目のふち） */
function kindOf([r, g, b], limit, F, FL) {
  const L = lumOf(r, g, b), mn = Math.min(r, g, b), gap = Math.max(r, g, b) - mn;
  if (L < limit) return 'lash';
  if (mn > 246) return 'white';
  if (L > FL - 45 && r >= g && Math.abs((g - b) - (F[1] - F[2])) < 14 && Math.abs((r - g) - (F[0] - F[1])) < 26) return 'skin';
  if (L > FL - 90 && r > 200 && r - g > 24 && r - g < 130 && Math.abs(g - b) < 30) return 'skin';   // 頬の色
  return mn > 126 && gap < 48 && b >= g - 4 ? 'white' : 'tint';   // 白目の影は、紫がかった灰色。黄色がかった明るい色は、肌か、ひとみの光
}

/**
 * 目の中の、ひとみの場所。返す：null（見分けられない目：動かさない）か、
 *   { E, il, ir ひとみの左右の列, L, R 動ける左右の端の列, rows 列 → [上, 下]（まつげの下から、目の下の端まで）, white(行) その行の白目の色, tall 開いている高さ, px 画素の色 }
 */
export function findIris(d, w, h, box, face, hair) {
  const E = h > 100 ? findEye(d, w, h, box, face, hair) : null;   // 冒険者の小さな絵は、目が 4 画素ほどしか無い：動かさない
  if (!E) return null;
  const { X, Y, W, data, cols, isHair, limit, bot } = E, FL = lumOf(...face);
  const px = (x, y) => { const i = (y * W + x) * 4; return isHair(X + x, Y + y) ? null : [data[i], data[i + 1], data[i + 2], (Y + y) * w + X + x]; };   // 4 つめ：元の画素の場所（髪の色を替えた絵では、同じ場所から色を取る）
  const kind = (x, y) => { const p = px(x, y); return p ? kindOf(p, limit, face, FL) : 'hair'; };
  const live = cols.filter((c) => c.a >= 0).map((c) => ({ ...c }));
  // 前髪の影の線を、まつげと取りちがえている列：となりの列のまつげと同じ高さに、もう 1 本あれば、そちら
  const low = (c, n) => { if (!n || n.a - c.a < 2) return; for (let y = n.a - 1; y <= n.a + 1; y++) if (y > c.a + 1 && kind(c.x, y) === 'lash' && kind(c.x, y - 1) !== 'lash') { c.a = y; return; } };
  for (let i = 1; i < live.length; i++) low(live[i], live[i - 1]);
  for (let i = live.length - 2; i >= 0; i--) low(live[i], live[i + 1]);
  for (const c of live) {
    c.t = 0; while (c.a + c.t <= c.b && c.t < 4 && kind(c.x, c.a + c.t) === 'lash') c.t++;
    while (c.b < bot && kind(c.x, c.b + 1) === 'white') c.b++;   // 肌に近い明るさの白目は、findEye では肌あつかい
    for (let y = c.a + c.t; y <= c.b; y++) if (kind(c.x, y) === 'skin' && (y === c.b || kind(c.x, y + 1) === 'skin')) c.b = y - 1;   // 下の、頬の色まで続いている列は、肌の手前まで
    c.white = 0; c.tint = 0; c.bare = c.t > 0 && kind(c.x, c.a + c.t) === 'skin';
    for (let y = c.a + c.t; y <= c.b; y++) { const k = kind(c.x, y); if (k === 'white') c.white++; else if (k === 'tint') c.tint++; }
  }
  // ひとみ：白目でない列の、いちばん太い並び。白い列の先は、ひとみの外（目じりのまつげ・顔の影）
  const runs = []; let run = null;
  for (const c of live) if (c.tint > c.white) { if (!run) runs.push(run = []); run.push(c); } else run = null;
  // 光の筋（1〜2 列）で分かれたひとみ：両側の色が近ければ、1 つにつなぐ
  const color = (l) => { const n = [0, 0, 0, 0]; for (const c of l) for (let y = c.a + c.t; y <= c.b; y++) if (kind(c.x, y) === 'tint') { const p = px(c.x, y); for (let q = 0; q < 3; q++) n[q] += p[q]; n[3]++; } return n.slice(0, 3).map((v) => v / n[3]); };
  for (let i = 1; i < runs.length; i++) {
    const p = runs[i - 1], q = runs[i], a = p[p.length - 1].x, b = q[0].x, m = color(p), k = color(q);
    if (b - a > 3 || q[q.length - 1].x - p[0].x > (live[live.length - 1].x - live[0].x) * 0.8 || Math.abs(m[0] - k[0]) + Math.abs(m[1] - k[1]) + Math.abs(m[2] - k[2]) > 110) continue;
    runs.splice(i - 1, 2, live.filter((c) => c.x >= p[0].x && c.x <= q[q.length - 1].x)); i--;
  }
  const long = runs.reduce((p, q) => (!p || q.reduce((n, c) => n + c.tint, 0) > p.reduce((n, c) => n + c.tint, 0) ? q : p), null);
  if (!long || long.length < 3) return null;
  // そのうち、色の濃い所だけ（目の幅の 6 割・8 列まで。縦に大きく開いた目は、その高さより少し広いくらいまで）：目じりの暗い列・まつげの毛先まで動かすと、空いた所が、縦の白い線に見える
  const rich = long.map((c) => { let n = 0; for (let y = c.a + c.t; y <= c.b; y++) if (kind(c.x, y) === 'tint') { const p = px(c.x, y); n += Math.max(...p) - Math.min(...p); } return n; }), peak = Math.max(1, ...rich);
  const median = (v) => [...v].sort((p, q) => p - q)[v.length >> 1], high = median(long.map((c) => c.b - c.a - c.t + 1));
  const most = Math.max(4, Math.min(8, Math.round((live[live.length - 1].x - live[0].x + 1) * 0.62)), Math.round(high * 1.3));
  let best = null, top = -Infinity;
  for (let i = 0; i < long.length; i++) for (let j = i + 2; j < long.length && j - i < most; j++) { let n = 0; for (let k = i; k <= j; k++) n += rich[k] / peak - 0.3; if (n > top) { top = n; best = long.slice(i, j + 1); } }
  const more = new Set(long.filter((c, i) => !best.includes(c) && rich[i] > peak * 0.3).map((c) => c.x));   // 目いっぱいのひとみの、はみ出した列
  // 枠の下に入った手・頬：ひとみの下の端より下は、見ない
  const foot = median(best.map((c) => c.b));
  for (const c of live) c.b = Math.min(c.b, foot + (best.includes(c) ? 1 : 0));
  const il = best[0].x, ir = best[best.length - 1].x, side = live.filter((c) => c.white && (c.x < il || c.x > ir) && Math.min(Math.abs(c.x - il), Math.abs(c.x - ir)) <= 4);
  const L = Math.min(il, ...side.map((c) => c.x)), R = Math.max(ir, ...side.map((c) => c.x));
  // まつげの厚み：白目の上では、はっきり分かる。ひとみの上では、暗いひとみと続いて見えるので、白目の上の厚みに合わせる
  const lash = Math.max(1, side.length ? median(side.map((c) => c.t)) : Math.min(2, ...best.map((c) => c.t)));
  const start = (c) => c.a + (c.x >= il && c.x <= ir ? Math.min(c.t, lash) : c.t), brim = median(best.map(start));
  const rows = new Map(live.filter((c) => c.x >= L && c.x <= R).map((c) => [c.x, [Math.max(start(c), brim - 2), c.b]]));   // まつげの上の影まで拾った列は、ひとみの高さに合わせる
  // 白目の色：行ごと（まつげのすぐ下は、影で暗い）。白目の無い目は、影の入った白
  const byRow = new Map(), all = [];
  for (const c of side) for (let y = c.a + c.t; y <= c.b; y++) { if (kind(c.x, y) !== 'white') continue; const p = px(c.x, y), k = y - rows.get(c.x)[0]; all.push(p); byRow.set(k, [...(byRow.get(k) ?? []), p]); }
  const avg = (l) => [0, 1, 2].map((q) => l.reduce((n, p) => n + p[q], 0) / l.length);
  const base = all.length ? avg(all) : [226, 214, 220];
  const white = (k) => (byRow.has(k) ? avg(byRow.get(k)) : k <= 0 ? base.map((v) => v * 0.86) : base);
  return { E, il, ir, L, R, rows, white, px, more, cols: live, tall: median(best.map((c) => { const [o, b] = rows.get(c.x); return b - o + 1; })) };
}

/** その目で、横へ何画素動かすか：白目のぶんと、目の端に少し隠れるぶん（太いひとみほど、隠れてよい）まで */
const reachX = ({ il, ir, L, R }, gx) => { const wide = ir - il + 1, hide = wide >= 6 ? 2 : 1; return gx < 0 ? -Math.min(-gx, il - L + hide) : Math.min(gx, R - ir + hide); };

/**
 * 視線を動かした 1 コマぶんの画素。gx −2〜2（右が ＋）・gy −1〜1（下が ＋）。絵の向きのまま（反転は、描くとき）
 *   上下を見るときはまつげも 1 画素動く。まぶたの開きをコマごとに描いた fixedLids の絵では、ひとみの中だけを動かす
 *   返す：{ d, dyed, boxes（動いた目の枠） } か null（動かせる目が無い）。dyed：髪の色を替えたあとの画素（同じ所を、同じに動かす）
 */
export function turnEyes(d, w, h, boxes, face, hair, dyed, gx, gy, fixedLids = false) {
  const out = new Uint8ClampedArray(d), tint = dyed ? new Uint8ClampedArray(dyed) : null, moved = [];
  const irises = boxes.map((box) => findIris(d, w, h, box, face, hair));
  if (irises.includes(null)) return null;   // 片目だけが動くと、寄り目に見える
  for (const [n, box] of boxes.entries()) {
    const I = irises[n], now = shift(I, gx, gy, fixedLids);
    if (!now.size) continue;
    const { X, Y, W } = I.E;
    for (const [k, c] of now) { const i = ((Y + ((k / W) | 0)) * w + X + (k % W)) * 4; for (let q = 0; q < 3; q++) { out[i + q] = Math.round(c[q]); if (tint) tint[i + q] = c[3] == null ? out[i + q] : dyed[c[3] * 4 + q]; } }
    moved.push(box);
  }
  return moved.length ? { d: out, dyed: tint, boxes: moved } : null;
}

/** 1 つの目：変わる画素の一覧（目の所の中の番号 → 色） */
function shift(I, gx, gy, fixedLids) {
  const { E, il, ir, L, R, rows, white, px, tall, cols, more } = I, { X, Y, W, H, isHair, solid } = E;
  const now = new Map(), key = (x, y) => y * W + x, get = (x, y) => now.get(key(x, y)) ?? px(x, y);
  const can = (x, y) => x >= 0 && y >= 0 && x < W && y < H && solid(X + x, Y + y) && !isHair(X + x, Y + y);
  const put = (x, y, c) => { if (c && can(x, y)) now.set(key(x, y), c); };
  const dx = reachX(I, gx), at = (x, y) => { const [o, b] = rows.get(x); return b < o ? null : px(x, Math.max(o, Math.min(b, y))); };   // 目の傾きで、上下がずれる列は、いちばん近い行から
  const edge = dx > 0 ? il - 1 : ir + 1, rest = [...more].some((x) => (dx > 0 ? x <= edge : x >= edge));   // 空いた所の、すぐ外もひとみなら、その色で埋める（白で埋めると、ひとみの途中に、縦の白い線が入る）
  // 空いた所の色：白目。目の端の列は、少し影に。すぐ外が暗いとき（目じり・大きなひとみのふち）は、その色と半分ずつ
  const bare = (x, y, k) => {
    const n = px(edge, y), c = white(k), end = x === (dx > 0 ? L : R);
    return rest && n ? n : n && lumOf(...n) < 150 ? c.map((v, q) => (v + n[q]) / 2) : end ? c.map((v) => v * 0.84) : c;
  };
  if (dx) for (let x = L; x <= R; x++) {
    const r = rows.get(x), s = x - dx, inside = s >= il && s <= ir && rows.has(s);
    if (!r || (!inside && (x < il || x > ir))) continue;   // もとから白目で、いまも白目
    for (let y = r[0]; y <= r[1]; y++) put(x, y, inside ? at(s, y) : bare(x, y, y - r[0]));
  }
  if (!gy || tall < 3) return now;
  // 上下のまぶたは元のコマにある。横に動かしたあとの虹彩だけを、列ごとの白目の内側でずらす。
  if (fixedLids) {
    for (const [x, [top, bottom]] of rows) {
      if (x < il + dx || x > ir + dx || bottom <= top) continue;
      const start = gy > 0 ? bottom : top, end = gy > 0 ? top : bottom, toward = Math.sign(gy);
      for (let y = start; y !== end; y -= toward) put(x, y, get(x, y - toward));
    }
    return now;
  }
  const live = cols.filter((c) => rows.has(c.x)), was = new Map(); for (const { x, a, b } of live) for (let y = a; y <= b; y++) was.set(key(x, y), get(x, y));
  if (gy > 0) {
    for (const { x } of live) { const [o, b] = rows.get(x); for (let y = b; y > o; y--) put(x, y, was.get(key(x, y - 1))); }
    if (cols.filter((c) => c.bare).length > cols.length * 0.4) return now;   // まつげのはずの線の、すぐ下が肌：前髪の線と取りちがえている。まぶたは下げない
    for (const { x, a, t, bare } of cols) {
      if (!t || bare) continue;
      for (let y = a + Math.min(t, 2); y > a; y--) put(x, y, px(x, y - 1));
      const lash = px(x, a), over = a > 0 && can(x, a - 1) ? px(x, a - 1) : null;   // まつげのあったところ：すぐ上の色（まぶたの肌・前髪の影）へ寄せる。前髪がかかっている列は、そのまま
      if (lash && over) put(x, a, lash.slice(0, 3).map((v, q) => v * 0.3 + over[q] * 0.7));
    }
    return now;
  }
  const lift = cols, up = lift.filter((c) => can(c.x, c.a - 1)).length >= lift.length * 0.8;   // 前髪がかかっている目は、まつげは上げない
  if (up) for (const { x, a, t } of lift) if (t) { put(x, a - 1, px(x, a)); for (let y = a; y < a + t; y++) put(x, y, was.get(key(x, y + 1)) ?? (y + 1 < a + t ? px(x, y + 1) : null)); }
  for (const { x } of live) { const [o, b] = rows.get(x); if (b <= o) continue; for (let y = o; y < b; y++) put(x, y, was.get(key(x, y + 1))); put(x, b, x >= il + dx && x <= ir + dx ? white(b - o) : was.get(key(x, b))); }
  return now;
}

/** 動いた目の所だけの、小さな絵（目の枠より 2 画素大きい）。まぶたの絵と同じ形 { x, y, w, h, data } */
export function eyePiece(d, w, h, [x0, y0, x1, y1]) {
  const x = Math.max(0, x0 - 2), y = Math.max(0, y0 - 2), W = Math.min(w, x1 + 3) - x, H = Math.min(h, y1 + 3) - y, data = new Uint8ClampedArray(W * H * 4);
  for (let r = 0; r < H; r++) data.set(d.subarray(((y + r) * w + x) * 4, ((y + r) * w + x + W) * 4), r * W * 4);
  return { x, y, w: W, h: H, data };
}

// ---------------- いつ・どこを見るか ----------------

/** 0〜1 の、決まった乱数（ゲームの乱数を使わない。同じ子・同じ回なら、同じ値） */
export const chance = (seed, n) => { const v = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };

/** 指数分布の長さ：短いことが多く、ときどき長い。u：0〜1 の乱数・[最短, 平均, 最長] */
export const spread = (u, [min, mean, max]) => Math.min(max, min - (mean - min) * Math.log(1 - Math.min(u, 0.999)));

/** 相手がいないときに見る所 [ここまでの割合, 横, 縦] */
const WANDER = [[0.46, 0, 0], [0.62, 1, 0], [0.8, 2, 0], [0.88, 0, 1], [0.95, 1, 1], [1, 1, -1]];
/** 相手から、ちらっと外すとき */
const GLANCE = [[0.4, 1, 0], [0.7, 2, 0], [0.9, 1, 1], [1, 0, 1]];

/** 続いている値 v（−1〜1）を、画素の段（0・1・2）に。いまの段 was から、少し余分に動かないと替わらない（境目で、ちらつかない） */
function stepOf(v, was, [one, two], keep) {
  const a = Math.abs(v), s = Math.sign(v), n = Math.sign(was) === s ? Math.abs(was) : 0;
  return s * (a > two - (n > 1 ? keep : 0) ? 2 : a > one - (n > 0 ? keep : 0) ? 1 : 0) || 0;
}

/**
 * 1 体の、視線の時計。目はすぐ動き、頭は、少し遅れてついていく（一次遅れ）。数値は B.render.spriteLife.gaze
 *   at(その子の時計, look)：look は { x, y }（見る相手の向き。−1〜1。画面の右・下が ＋）・null（相手なし：あちこちを見る）・false（目を動かさない：抱きつき）
 *   返す：{ x, y（ひとみのずれ。シートの画素）, turn（頭のずれ。画素）, jump（大きく見る所を変えた：まばたきのきっかけ） }
 */
export class Gazer {
  constructor(seed) { this.seed = seed; this.n = 0; this.t = null; this.x = this.y = this.turn = 0; }

  at(time, look, G) {
    if (look === false) { this.t = null; this.x = this.y = this.turn = 0; return { x: 0, y: 0, turn: 0, jump: false }; }
    const dt = this.t === null ? -1 : time - this.t, want = look ?? null;
    if (dt === 0) return { x: this.x, y: this.y, turn: this.turn, jump: false };
    const fresh = dt < 0 || dt > 1;   // はじめ・しばらく歩いていたあと
    if (fresh) { this.until = time; this.aim = null; this.wait = 0; this.saw = null; }
    this.t = time;
    if (this.saw !== Boolean(want)) { this.saw = Boolean(want); this.met = true; if (!fresh) this.until = Math.min(this.until, time + G.react); }   // 相手に気づいた・見失った：ひと呼吸おいて
    while (time >= this.until) this.next(want, G);
    const jump = this.move(this.aim ?? (want && this.follow ? want : null), time, G);
    this.turn = fresh ? this.x * G.head : this.turn + (this.x * G.head - this.turn) * (1 - Math.exp(-dt / G.headSec));
    return { x: this.x, y: this.y, turn: this.turn, jump };
  }

  /** 次に見る所と、見ている長さ */
  next(want, G) {
    const r = (k) => chance(this.seed, ++this.n + k), away = want && !this.met && this.follow && r(0.1) < G.glance;
    this.follow = Boolean(want) && !away;
    this.met = false;
    if (this.follow) { this.aim = null; this.until += spread(r(0.3), G.hold); return; }
    const p = r(0.5), [, x, y] = (want ? GLANCE : WANDER).find(([k]) => p < k), s = r(0.7) < 0.5 ? -1 : 1;
    this.aim = { x: x * s, y, px: true };
    this.until += spread(r(0.9), want ? G.away : G.wander);
  }

  /** ひとみを、見る所へ。右の端から左の端へは、まん中を 1 回通る */
  move(goal, time, G) {
    if (!goal || time < this.wait) return false;
    let y = goal.px ? goal.y : stepOf(goal.y, this.y, [G.down, 9], G.keep), x = goal.px ? goal.x : stepOf(goal.x, this.x, G.side, G.keep);
    if (y) x = Math.max(-GAZE_MAX.diag, Math.min(GAZE_MAX.diag, x));
    const far = Math.abs(x - this.x);
    if (far > 2) { x = 0; y = 0; this.wait = time + G.passSec; }
    this.x = x; this.y = y;
    return far >= 2 && chance(this.seed, this.n + 0.6) < G.blink;
  }
}
