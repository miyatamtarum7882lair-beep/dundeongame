// File: src/ui/drawnBox.js
// 裏の絵（canvas）に、どこまで描いたかを覚える（2026-12-25）
//   床の印（viewZoom.groundBegin）は、画面 1 枚ぶんの裏の絵に、マスを 1 つか 2 つ描くだけのことが多い。
//   前は、それを画面の 2 行ずつ、はばいっぱいに貼っていた（1 回 265 本。戦闘で 1 コマ 700 本を超えていた）。描いた所だけを貼るための、四角の一覧を作る
//   ・四角は、かならず「描いた所より大きめ」。はっきりしない描き方（字・filter・putImageData・shapePath でない Path2D）は、絵ぜんぶ、とみなす
//   ・追うのは、この ctx の命令だけ（命令を包む）。変形は、変わったときだけ、ブラウザに聞く
const DRAWS = ['fill', 'fillRect', 'stroke', 'strokeRect', 'drawImage', 'fillText', 'strokeText', 'putImageData'];
const MOVES = ['save', 'restore', 'translate', 'scale', 'rotate', 'transform', 'setTransform', 'resetTransform', 'reset'];
const WHOLE = ['fillText', 'strokeText', 'putImageData', 'drawFocusIfNeeded'];

const extents = new WeakMap();   // Path2D → 点の収まる四角
/** 形の決まった Path2D（ハート・くちびるなど。M・L・C・Z の、大文字の命令だけ）。点の収まる四角も覚えるので、床の印に使っても、描いた所が分かる */
export function shapePath(d) {
  if (typeof Path2D === 'undefined') return null;   // 画面の無い所（Node のテスト）でも、この図形を使う描画の部品を読み込めるように
  const p = new Path2D(d);
  const n = d.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
  const xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
  extents.set(p, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
  return p;
}

/** 重なる・gap より近い四角を、1 つにまとめる（まとめた四角どうしは、重ならない） */
export function joinBoxes(list, gap = 0) {
  const out = list.map((b) => [...b]);
  for (let again = true; again;) {   // まとめて大きくなった四角が、ほかの四角にかかることがあるので、変わらなくなるまで
    again = false;
    for (let i = 0; i < out.length; i++) for (let j = out.length - 1; j > i; j--) {
      if (!touches(out[i], out[j], gap)) continue;
      grow(out[i], out[j]);
      out.splice(j, 1);
      again = true;
    }
  }
  return out;
}
export const touches = (a, b, gap = 0) => a[0] - gap < b[2] && a[2] + gap > b[0] && a[1] - gap < b[3] && a[3] + gap > b[1];
function grow(a, b) {
  if (b[0] < a[0]) a[0] = b[0];
  if (b[1] < a[1]) a[1] = b[1];
  if (b[2] > a[2]) a[2] = b[2];
  if (b[3] > a[3]) a[3] = b[3];
}

/** 何か描いたか、だけを覚える（軽い。演出のように、命令の多い絵に）。戻り値：{ dirty, clear() } */
export function watchDirty(ctx) {
  const W = { dirty: true, clear() { W.dirty = false; } };   // 作ったばかりの絵は、消してから使う
  for (const name of DRAWS) {
    const orig = original(ctx, name);
    if (orig) ctx[name] = function (...a) { W.dirty = true; return orig().apply(this, a); };
  }
  return W;
}
/** 包む前の命令。文字の作り置き（ui/textStamp.js）が、あとから prototype を差し替えても、いまのものを呼ぶ */
function original(ctx, name) {
  const proto = Object.getPrototypeOf(ctx);
  if (typeof proto?.[name] === 'function' && !Object.hasOwn(ctx, name)) return () => proto[name];
  const own = ctx[name];
  return typeof own === 'function' ? () => own : null;
}

/**
 * ctx の命令を包んで、描いた所を覚える。max：覚える四角の数（あふれたら、いちばん広がらない四角に足す）
 *   戻り値：{ dirty（何か描いた）, boxes(gap)（絵の画素の四角の一覧。何も無ければ []）, clear() }
 */
export function watchDrawn(ctx, { max = 24 } = {}) {
  let list = [];
  let whole = false;
  let m = null;          // いまの変形（null：聞き直す）
  let last = 0;          // さっき足した四角
  const path = [Infinity, Infinity, -Infinity, -Infinity];
  let pathWhole = false;
  let sharp = false;     // 道に、とがった角があるか（線の角は、太さの何倍も突き出す）
  const W = {
    dirty: true,   // 作ったばかりの絵は、消してから使う
    clear() { list = []; whole = false; W.dirty = false; last = 0; },
    boxes(gap = 0) {
      if (!W.dirty) return [];
      const { width, height } = ctx.canvas;
      if (whole) return [[0, 0, width, height]];
      return joinBoxes(list, gap)
        .map(([x0, y0, x1, y1]) => [Math.max(0, x0), Math.max(0, y0), Math.min(width, x1), Math.min(height, y1)])
        .filter(([x0, y0, x1, y1]) => x1 > x0 && y1 > y0);
    }
  };
  const mat = () => (m ??= ctx.getTransform());
  const point = (b, x, y) => {
    const t = mat();
    const px = t.a * x + t.c * y + t.e, py = t.b * x + t.d * y + t.f;
    if (px < b[0]) b[0] = px;
    if (py < b[1]) b[1] = py;
    if (px > b[2]) b[2] = px;
    if (py > b[3]) b[3] = py;
    if (!(px - px === 0 && py - py === 0)) pathWhole = true;   // 数でない・無限
  };
  const rect = (b, x, y, w, h) => { point(b, x, y); point(b, x + w, y); point(b, x, y + h); point(b, x + w, y + h); };
  const add = (b, pad) => {
    W.dirty = true;
    if (whole) return;
    const f = ctx.filter;
    if (pathWhole || (f && f !== 'none')) { whole = true; return; }
    if (b[0] > b[2]) return;
    const blur = ctx.shadowBlur || 0;
    if (blur || ctx.shadowOffsetX || ctx.shadowOffsetY) pad += blur * 2 + Math.max(Math.abs(ctx.shadowOffsetX || 0), Math.abs(ctx.shadowOffsetY || 0));
    pad += 1;   // ふちのなめらかさ
    const q = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
    if (list.length && touches(list[last], q)) { grow(list[last], q); return; }
    for (let i = 0; i < list.length; i++) if (touches(list[i], q)) { grow(list[i], q); last = i; return; }
    if (list.length < max) { last = list.length; list.push(q); return; }
    let best = 0, least = Infinity;
    list.forEach((o, i) => {
      const more = (Math.max(o[2], q[2]) - Math.min(o[0], q[0])) * (Math.max(o[3], q[3]) - Math.min(o[1], q[1])) - (o[2] - o[0]) * (o[3] - o[1]);
      if (more < least) { least = more; best = i; }
    });
    grow(list[best], q);
    last = best;
  };
  const linePad = (corner) => {
    const t = mat();
    const k = Math.max(Math.hypot(t.a, t.b), Math.hypot(t.c, t.d));
    return (ctx.lineWidth / 2) * k * (corner && ctx.lineJoin === 'miter' ? Math.max(1.5, ctx.miterLimit) : 1.5);
  };
  const box = () => [Infinity, Infinity, -Infinity, -Infinity];
  const wrap = (name, before) => {
    const orig = original(ctx, name);
    if (orig) ctx[name] = function (...a) { before(a); return orig().apply(this, a); };
  };
  for (const name of MOVES) wrap(name, () => { m = null; });
  for (const name of WHOLE) wrap(name, () => { W.dirty = true; whole = true; });
  wrap('beginPath', () => { path[0] = path[1] = Infinity; path[2] = path[3] = -Infinity; pathWhole = false; sharp = false; });
  wrap('moveTo', ([x, y]) => point(path, x, y));
  wrap('lineTo', ([x, y]) => { sharp = true; point(path, x, y); });
  wrap('quadraticCurveTo', ([a, b, c, d]) => { sharp = true; point(path, a, b); point(path, c, d); });
  wrap('bezierCurveTo', ([a, b, c, d, e, f]) => { sharp = true; point(path, a, b); point(path, c, d); point(path, e, f); });
  wrap('arcTo', () => { pathWhole = true; });
  for (const name of ['rect', 'roundRect']) wrap(name, ([x, y, w, h]) => rect(path, x, y, w, h));
  wrap('arc', ([x, y, r]) => { sharp ||= path[0] <= path[2]; rect(path, x - r, y - r, r * 2, r * 2); });
  wrap('ellipse', ([x, y, rx, ry, turn]) => { sharp ||= path[0] <= path[2]; const r = Math.max(rx, ry); const w = turn ? r : rx, h = turn ? r : ry; rect(path, x - w, y - h, w * 2, h * 2); });
  // 四角・絵・Path2D：いまの道とは別に（道の途中でも描ける）
  const once = (pad, ...r) => { const keep = pathWhole; pathWhole = false; const b = box(); rect(b, ...r); add(b, pad); pathWhole = keep; };
  const ink = (a, pad) => {
    if (!a.length || typeof a[0] !== 'object') { add(path, pad(sharp)); return; }
    const e = extents.get(a[0]);
    if (e) once(pad(true), e[0], e[1], e[2] - e[0], e[3] - e[1]);
    else { W.dirty = true; whole = true; }
  };
  wrap('fill', (a) => ink(a, () => 0));
  wrap('stroke', (a) => ink(a, linePad));
  wrap('fillRect', ([x, y, w, h]) => once(0, x, y, w, h));
  wrap('strokeRect', ([x, y, w, h]) => once(linePad(false), x, y, w, h));
  wrap('drawImage', (a) => {
    const [img, ...n] = a;
    if (n.length >= 8) once(0, n[4], n[5], n[6], n[7]);
    else once(0, n[0], n[1], n[2] ?? img.naturalWidth ?? img.videoWidth ?? img.width, n[3] ?? img.naturalHeight ?? img.videoHeight ?? img.height);
  });
  return W;
}
