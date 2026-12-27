// File: src/ui/textStamp.js
// 動く字を、いちど絵にしてから貼る（2026-12-19。歩いているときの重さの、いちばんの原因だった）
//   わけ：大きさ・傾きが毎コマ変わる字（弾んで出る数字・揺れる呼びかけ・カメラが動いているあいだのマップの上の字）は、
//     ブラウザが、コマごとに字の形を作り直す。字 1 つで、毎コマ 1〜1.5ms（メインスレッドの Commit。字が 6 つで 7〜10ms）。
//     位置だけが動く字・動かない字は、作り直さない（6 つで 0.15ms）。絵にして貼れば、どう動いても 0.2ms。
//   しくみ：g.fillText・g.strokeText を包む（installTextStamp）。
//     ・同じ字（字・書体・色・線の太さ・影…）が、前のコマと違う大きさ・傾きで描かれたら「動く字」。
//       動く字は、少し大きめの絵（キャンバス）に 1 回描いておき、その絵を、いまの変形のまま貼る。
//     ・動かない字（HUD のほとんど）は、いままでどおり、そのまま描く（見た目は変わらない）。
//     ・動く字も、同じ変形が STILL コマ続いたら、また、そのまま描く（止まった字は、くっきり）。
//   絵の細かさは √2 きざみ（いまの大きさ以上の段）。絵を 1 つ作るのにも 0.4ms ほどかかるので、作り直しは少なく：
//     ・弾んでいる最中（大きさが 1 コマに 2% より速く変わる）は、少し小さい絵を、引きのばして使う（FAST_UP 倍まで。一瞬なので、ぼけは見えない）
//     ・はじめて作るとき・育っている最中は、先を見こして大きめに作る（HEAD 倍）
//     ・落ちついたら（QUIET コマ）、足りないときだけ、ちょうどの細かさで 1 回だけ作り直す
//     同じ字（「罠！」・オノマトペ）の絵は、覚えておいて使い回す。絵は GPU を使わないキャンバス（小さな絵を GPU で作ると、GPU 側が重い）
//   毎コマ、textStampTick を 1 回呼ぶ（app/render.js の render の頭）。
import { onGpuReset } from './gpuReset.js';

const STEP = Math.SQRT2;
const LOG_STEP = Math.log(STEP);
const STILL = 6;             // 同じ変形が、これだけのコマ続いたら「止まった」
const SLOTS = 6;             // 1 つの字で覚える変形の数（同じ字を、同じコマに何か所かへ描くことがある）
const MAX_SIDE = 2048;       // これより大きい絵になる字は、そのまま描く
const MAX_AREA = 1400000;
const MAX_SPRITES = 320;
const MAX_PIXELS = 14000000;
const KEEP = 600;            // 使われなくなって、これだけのコマが経った覚えは捨てる
const SHADOW_K = 1.2;        // 影のぼかしは、絵の細かさの段のまん中に合わせる
const FAST = 0.02;           // 大きさが、1 コマにこれより速く変わる ＝ 弾んでいる最中
const FAST_UP = 1.7;         // 弾んでいる最中に、小さい絵を引きのばしてよい倍率
const STILL_UP = 1.06;       // 落ちついたときに、引きのばしてよい倍率（これを超えたら作り直す）
const HEAD = 1.5;            // 育っている最中に作る絵の、先を見こした大きさ
const QUIET = 3;             // 大きさが、これだけのコマ落ちついたら「落ちついた」
const PER_KEY = 3;           // 1 つの字で覚える絵の数（細かさちがい）
const TRUST = 20;            // 同じ大きさが、これだけのコマ続けて使われていたら、その大きさの字は動いていない

const S = {
  on: true,
  force: false,          // 確かめ用：動いていない字も、ぜんぶ絵で貼る（そのまま描いた字と、見くらべる）
  frame: 1,
  recs: new Map(),      // 字の鍵 → [{ a, b, c, d, frame, still, calm }]
  sprites: new Map(),   // 字の鍵 → { list: [{ cv, ox, oy, res, px, used }], cur, prev, f, quiet, used }
  count: 0,             // 覚えている絵の数
  fails: new Set(),     // 絵にできなかった字（大きすぎる など）：そのまま描く
  scales: new Map(),    // 大きさ → { first, last }（何コマ続けて使われているか。速い道）
  pixels: 0,
  styleIds: new WeakMap(),
  styleSeq: 0,
  makeCanvas: null,
  measure: null,
  stats: { native: 0, stamped: 0, made: 0 }
};

export const textStampDebug = { onMake: null };   // 確かめ用：絵を作ったときに呼ぶ

const makeCanvas = () => (S.makeCanvas ? S.makeCanvas() : document.createElement('canvas'));

/** 色の代わりの物（グラデーション・模様）の番号。同じ物を使い回していれば、同じ番号 */
function styleKey(st) {
  if (typeof st === 'string') return st;
  if (!st || typeof st !== 'object') return String(st);
  let id = S.styleIds.get(st);
  if (!id) { id = ++S.styleSeq; S.styleIds.set(st, id); }
  return `\u0002${id}`;
}

const near = (p, q) => Math.abs(p - q) <= 1e-5 * Math.max(1, Math.abs(p), Math.abs(q));

function dropSprite(sp) {
  S.pixels -= sp.px;
  S.count -= 1;
  sp.cv.width = 0; sp.cv.height = 0;
}

function clearSprites() {
  for (const set of S.sprites.values()) for (const sp of set.list) { sp.cv.width = 0; sp.cv.height = 0; }
  S.sprites.clear();
  S.fails.clear();
  S.pixels = 0;
  S.count = 0;
}

/** 使っていない絵を捨てる（多すぎるとき） */
function trimSprites() {
  if (S.count <= MAX_SPRITES && S.pixels <= MAX_PIXELS) return;
  const list = [...S.sprites.entries()].sort((p, q) => p[1].used - q[1].used);
  for (const [k, set] of list) {
    if (S.count <= MAX_SPRITES * 0.7 && S.pixels <= MAX_PIXELS * 0.7) break;
    if (set.used >= S.frame) continue;   // いまのコマに使った字は残す
    for (const sp of set.list) dropSprite(sp);
    S.sprites.delete(k);
  }
}

/** 1 コマに 1 回（描きはじめる前に） */
export function textStampTick() {
  S.frame += 1;
  if (S.frame % 60 === 0) { const gone = S.frame - 2; for (const [k, t] of S.scales) if (t.last < gone) S.scales.delete(k); }
  if (S.frame % 240 !== 0) return;
  S.fails.clear();
  const old = S.frame - KEEP;
  for (const [k, list] of S.recs) if (list[0].seen < old) S.recs.delete(k);
  for (const [k, set] of S.sprites) if (set.used < old) { for (const sp of set.list) dropSprite(sp); S.sprites.delete(k); }
}

/** しくみを止める・戻す（確かめるとき用。止めると、ぜんぶ、そのまま描く。'force'：動いていない字も、ぜんぶ絵で貼る） */
export function setTextStampEnabled(on) {
  S.on = Boolean(on);
  S.force = on === 'force';
  if (!S.on) { clearSprites(); S.recs.clear(); S.scales.clear(); }
}

/** 数（確かめるとき用）：そのまま描いた回数・絵で貼った回数・絵を作った回数・いま覚えている絵の数 */
export function textStampStats(reset = false) {
  const out = { ...S.stats, sprites: S.count, pixels: S.pixels, recs: S.recs.size, frame: S.frame };
  if (reset) S.stats = { native: 0, stamped: 0, made: 0 };
  return out;
}

/** 覚えた絵を、ぜんぶ捨てる（書体が読みこまれた・GPU が戻った） */
export function textStampClear() {
  clearSprites();
}

/**
 * 字の絵を作る。作れない（大きすぎる・線が破線）ときは null
 * @param {CanvasRenderingContext2D} g もとの画面（いまの書体・色を読む）
 * @param {0|1} kind 0：塗る・1：線
 */
function makeSprite(g, kind, text, x, y, maxWidth, res, style, shadow) {
  if (!S.measure) S.measure = makeCanvas().getContext('2d');
  const mc = S.measure;
  const font = g.font, align = g.textAlign, base = g.textBaseline, dir = g.direction;
  mc.font = font; mc.textAlign = align; mc.textBaseline = base;
  if (dir) mc.direction = dir;
  const tm = mc.measureText(text);
  const left = -(tm.actualBoundingBoxLeft ?? 0), right = tm.actualBoundingBoxRight ?? tm.width;
  const top = -(tm.actualBoundingBoxAscent ?? 0), bottom = tm.actualBoundingBoxDescent ?? 0;
  if (!(right > left) || !(bottom > top)) return null;
  let lw = 0, join = 'miter', miter = 10;
  if (kind === 1) {
    if (g.getLineDash?.().length) return null;
    lw = g.lineWidth; join = g.lineJoin; miter = g.miterLimit;
  }
  // 余白（絵の画素）：線の太さ（とがった角は長く出る）・影のぼかしとずれ
  const sb = shadow ? shadow.blur * SHADOW_K : 0;
  const sx = shadow ? shadow.ox * SHADOW_K : 0, sy = shadow ? shadow.oy * SHADOW_K : 0;
  const pad = Math.ceil(3 + lw * res * (join === 'miter' ? Math.min(5, Math.max(1, miter / 2)) : 0.5) + sb * 2 + Math.max(Math.abs(sx), Math.abs(sy)));
  const W = Math.ceil((right - left) * res) + pad * 2;
  const H = Math.ceil((bottom - top) * res) + pad * 2;
  if (W > MAX_SIDE || H > MAX_SIDE || W * H > MAX_AREA) return null;
  const cv = makeCanvas();
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true });   // GPU を使わない（小さな絵をたくさん GPU で作ると、GPU 側の手間のほうが大きい）
  const ox = pad - left * res, oy = pad - top * res;   // 字の基準の点（絵の画素）
  // 色が、グラデーション・模様のとき：もとの座標のまま描く（色の当たり方が変わらないように）
  const local = typeof style !== 'string';
  if (local) c.setTransform(res, 0, 0, res, ox - x * res, oy - y * res);
  else c.setTransform(res, 0, 0, res, ox, oy);
  c.font = font; c.textAlign = align; c.textBaseline = base;
  if (dir) c.direction = dir;
  if (shadow) { c.shadowColor = shadow.color; c.shadowBlur = sb; c.shadowOffsetX = sx; c.shadowOffsetY = sy; }
  const tx = local ? x : 0, ty = local ? y : 0;
  if (kind === 1) {
    c.lineWidth = lw; c.lineJoin = join; c.miterLimit = miter; c.lineCap = g.lineCap;
    c.strokeStyle = style;
    if (maxWidth === undefined) c.strokeText(text, tx, ty); else c.strokeText(text, tx, ty, maxWidth);
  } else {
    c.fillStyle = style;
    if (maxWidth === undefined) c.fillText(text, tx, ty); else c.fillText(text, tx, ty, maxWidth);
  }
  S.stats.made += 1;
  textStampDebug.onMake?.(text, kind, res, W, H);
  return { cv, ox, oy, res, px: W * H, used: S.frame };
}

/**
 * 字を 1 つ描く（包んだ fillText・strokeText の中身）
 * @returns {boolean} 絵で貼ったら true（false：呼び出し側が、そのまま描く）
 */
function stamp(g, kind, text, x, y, maxWidth) {
  const m = g.getTransform();
  const sa = Math.hypot(m.a, m.b), sd = Math.hypot(m.c, m.d);
  const s = Math.max(sa, sd);
  if (!(s > 0.02) || !Number.isFinite(s)) return false;
  // 速い道：傾いていない字で、この大きさが、もう何コマも続けて使われている（HUD の字・止まっているマップの字）なら、動いていない。
  //   字の鍵（字・書体・色…をつないだ文字列）を作らずに、そのまま描く（字を描くのは 1 コマに 60〜200 回。鍵を作ると 1 回 5μs ほどかかる）
  const f = S.frame;
  if (!S.force && m.b === 0 && m.c === 0) {
    const sk = sa === sd ? sa : sa * 4099 + sd;
    const t = S.scales.get(sk);
    if (!t) S.scales.set(sk, { first: f, last: f });
    else {
      if (t.last < f - 1) t.first = f;   // とぎれた：数え直し
      t.last = f;
      if (f - t.first >= TRUST) return false;
    }
  }
  const style = kind === 1 ? g.strokeStyle : g.fillStyle;
  const local = typeof style !== 'string';
  const blur = g.shadowBlur, sox = g.shadowOffsetX, soy = g.shadowOffsetY;
  const shadow = blur > 0 || sox !== 0 || soy !== 0 ? { blur, ox: sox, oy: soy, color: g.shadowColor } : null;
  let key = `${kind}\u0001${text}\u0001${g.font}\u0001${styleKey(style)}\u0001${g.textAlign}\u0001${g.textBaseline}`;
  if (kind === 1) key += `\u0001${g.lineWidth}\u0001${g.lineJoin}`;
  if (shadow) key += `\u0001${shadow.color}\u0001${blur}\u0001${sox}\u0001${soy}`;
  if (maxWidth !== undefined) key += `\u0001w${maxWidth}`;
  if (local) key += `\u0001@${x},${y}`;

  // ---- 動いているか：同じ字の、前の変形とくらべる ----
  let list = S.force ? null : S.recs.get(key);
  if (S.force) {
    // 確かめ用：ぜんぶ絵で
  } else if (!list) {
    // はじめて見る字：そのまま描く。ただし、傾いている字は、ほぼ動く字（揺れる呼びかけ）なので、はじめから絵で
    //   （色がグラデーション・模様の字は、はじめは必ずそのまま：呼ぶたびに色を作り直している所だと、毎コマ「はじめて見る字」になる）
    list = [{ a: m.a, b: m.b, c: m.c, d: m.d, seen: f, still: 0, calm: local || (near(m.b, 0) && near(m.c, 0)) }];
    S.recs.set(key, list);
    if (list[0].calm) return false;
  } else {
    let e = null;
    let moved = false;   // 前のコマにあって、このコマにまだ描かれていない変形がある ＝ 動いたらしい
    for (const r of list) {
      if (!e && near(r.a, m.a) && near(r.b, m.b) && near(r.c, m.c) && near(r.d, m.d)) e = r;
      else if (r.seen === f - 1) moved = true;
    }
    if (e) {
      if (e.seen !== f) {
        e.still = e.seen === f - 1 ? e.still + 1 : 0;
        e.seen = f;
        if (!e.calm && e.still >= STILL) e.calm = true;
      }
      if (e !== list[0]) { list.splice(list.indexOf(e), 1); list.unshift(e); }   // いちばん新しいものを先頭に（捨てる判断は先頭の seen）
      if (e.calm) return false;
    } else {
      const rec = { a: m.a, b: m.b, c: m.c, d: m.d, seen: f, still: 0, calm: !moved && near(m.b, 0) && near(m.c, 0) };
      list.unshift(rec);
      if (list.length > SLOTS) {
        let old = 1;
        for (let i = 2; i < list.length; i++) if (list[i].seen < list[old].seen) old = i;
        list.splice(old, 1);
      }
      if (rec.calm) return false;
    }
  }

  // ---- 絵で貼る ----
  if (S.fails.has(key)) return false;   // 作れなかった字は、そのまま描く
  let set = S.sprites.get(key);
  if (!set) { set = { list: [], cur: s, prev: s, f, quiet: 0, used: f }; S.sprites.set(key, set); }
  if (set.f !== f) {
    // 前のコマとくらべて、大きさが落ちついているか（同じ字を何か所かへ描くときは、いちばん大きいもの）
    const still = f - set.f === 1 && Math.abs(set.cur - set.prev) <= FAST * Math.max(set.prev, 1e-6);
    set.quiet = still ? set.quiet + 1 : 0;
    set.prev = set.cur; set.cur = s; set.f = f;
  } else if (s > set.cur) set.cur = s;
  set.used = f;
  const calm = set.quiet >= QUIET;
  // いまの大きさ以上の絵のうち、いちばん小さいもの。無ければ、いちばん大きいもの（引きのばす）
  let sp = null, big = null;
  for (const c of set.list) {
    if (c.res >= s * 0.999) { if (!sp || c.res < sp.res) sp = c; }
    else if (!big || c.res > big.res) big = c;
  }
  if (!sp && big && big.res * (calm ? STILL_UP : FAST_UP) >= s) sp = big;
  if (!sp && big && set.cap && s >= set.cap) sp = big;   // これより細かい絵は作れなかった（大きすぎる）：いちばん細かい絵を引きのばす
  if (!sp) {
    const want = calm ? s : s * HEAD;
    const exact = Math.exp(Math.ceil(Math.log(s) / LOG_STEP - 1e-6) * LOG_STEP);
    const res = Math.exp(Math.ceil(Math.log(want) / LOG_STEP - 1e-6) * LOG_STEP);
    sp = makeSprite(g, kind, text, x, y, maxWidth, res, style, shadow)
      ?? (res > exact * 1.01 ? makeSprite(g, kind, text, x, y, maxWidth, exact, style, shadow) : null);   // 大きすぎたら、ちょうどの細かさで
    if (!sp) {
      if (!big) { S.sprites.delete(key); S.fails.add(key); return false; }
      set.cap = s;
      sp = big;
    } else {
      set.list.push(sp);
      S.pixels += sp.px;
      S.count += 1;
      if (set.list.length > PER_KEY) {   // いちばん粗い絵を捨てる
        let low = 0;
        for (let i = 1; i < set.list.length; i++) if (set.list[i].res < set.list[low].res) low = i;
        dropSprite(set.list[low]);
        set.list.splice(low, 1);
      }
      trimSprites();
    }
  }
  sp.used = f;
  const smooth = g.imageSmoothingEnabled;
  if (!smooth) g.imageSmoothingEnabled = true;
  if (shadow) g.shadowColor = 'rgba(0, 0, 0, 0)';   // 影は絵の中に描いてある
  g.drawImage(sp.cv, x - sp.ox / sp.res, y - sp.oy / sp.res, sp.cv.width / sp.res, sp.cv.height / sp.res);
  if (shadow) g.shadowColor = shadow.color;
  if (!smooth) g.imageSmoothingEnabled = false;
  return true;
}

/**
 * 画面（2D）の fillText・strokeText を包む。同じ画面に何度呼んでも 1 回だけ。
 * @param {CanvasRenderingContext2D} g
 * @param {{ makeCanvas?: () => HTMLCanvasElement }} [o] makeCanvas：テスト用（node にはキャンバスが無い）
 */
export function installTextStamp(g, { makeCanvas: mk = null } = {}) {
  if (!g || g.__textStamp) return g;
  if (mk) S.makeCanvas = mk;
  const fill = g.fillText, stroke = g.strokeText;
  if (typeof fill !== 'function' || typeof stroke !== 'function' || typeof g.getTransform !== 'function') return g;
  g.fillText = function fillTextStamp(text, x, y, maxWidth) {
    if (S.on && stamp(this, 0, String(text), x, y, maxWidth)) { S.stats.stamped += 1; return; }
    S.stats.native += 1;
    if (maxWidth === undefined) fill.call(this, text, x, y); else fill.call(this, text, x, y, maxWidth);
  };
  g.strokeText = function strokeTextStamp(text, x, y, maxWidth) {
    if (S.on && stamp(this, 1, String(text), x, y, maxWidth)) { S.stats.stamped += 1; return; }
    S.stats.native += 1;
    if (maxWidth === undefined) stroke.call(this, text, x, y); else stroke.call(this, text, x, y, maxWidth);
  };
  g.__textStamp = true;
  return g;
}

// GPU が戻ったら、絵は空になっている。書体が読みこまれたら、前の書体で描いた絵は古い
onGpuReset(clearSprites);
if (typeof document !== 'undefined' && document.fonts?.addEventListener) document.fonts.addEventListener('loadingdone', clearSprites);
