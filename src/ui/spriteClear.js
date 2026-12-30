// File: src/ui/spriteClear.js
// 主人公・女の子・仲間のドット絵を、演出で隠さない
//   ドット絵はドット層（gPixel）、演出は高解像度層（gHires）に描くので、そのままでは、演出がかならず体の上に重なる。
//   2026-12-04：演出を裏の絵に描いてから、女の子の体のところだけ、やわらかく薄く抜いて重ねる（だ円）。
//   2026-12-23：主人公・仲間・冒険者も。だ円ではなく、ドット絵の形そのもので抜く（型紙）。演出の量は減らさない：
//     ・床のもの（予告のマス・魔法陣・攻撃のマス。under）……ぜんぶ抜く。足の下に見える
//     ・体にかかる演出（ハート・粒・煙。pass）……ほとんど抜く。体のうしろ・まわりに見えて、何の演出かは分かる
//     ・画面の色付け（strength を渡す）……少し抜く。色のついた画面の中で、キャラだけが浮いて見える
//   抜かないもの：当たった一瞬の印（衝撃・火花・斬撃）・数字・名札・チャームポイントの絵・わざと見えなくするもの（暗闇・夢の霧・吐息の曇り・その子のシーン）
//   数値は data/balance/view.js の render.charMask
//   使い方：spriteClear.frame()（毎コマ、マップを描いたあと）→ pass(g, on, (f, cut) => { …f に描く… }, strength)・under(g, draw)
//     cut(k)：そこまでに描いたものだけを、k の強さで抜く（床のものを先に描いて、ぜんぶ抜いてから、体にかかる演出を描く）
//   2026-12-25（軽く）：何も描かれなかったら、抜かない・重ねない。型紙は、はじめて抜くときに作り、キャラのいる所だけを写す。
//     描く所が分かっている床の印（under の boxes）は、キャラにかからなければ、そのまま描く。かかるときも、その所だけを重ねる
import { joinBoxes, touches, watchDirty } from './drawnBox.js';
import { nowSec } from '../core/util.js';

/** 型紙に入れる子か（隠れている・透明・倒れて消えていくところ・現れるところ・置き物は、入れない。居場所がばれないように） */
export function maskable(unit, now = 0) {
  if (!unit || unit.kind === 'prop' || unit.kind === 'statue') return false;
  if (unit.hiding || unit.cloaked || unit.fallK > 0) return false;
  const moving = (f) => Boolean(f) && now - f.at < f.dur;
  return !moving(unit.appearFx) && !moving(unit.warpFx);
}

/** あとで last だけ抜かれるとき、合わせて total 抜くには、先にいくつ抜けばよいか */
export const cutTo = (total, last) => 1 - (1 - total) / (1 - last);

/** getK：ドット層の細かさ（論理 1 に何画素か。core/renderScale.js の worldK）。型紙も同じ細かさで作る（粗いままだと、体のふちが階段に抜ける。2026-12-30）
 *  boxOf：キャラの絵が、かならず収まる四角（画面の座標。寄りの前。ui/dungeonView.js の unitBox）。渡さなければ、画面ぜんぶ、とみなす */
export function createSpriteClear({ B, viewZoom, getDrawn, boxOf = null, getK = () => 1 }) {
  const C = () => B.render.charMask;
  let layer = null;    // 演出を描く裏の絵
  let drawn = null;    // 裏の絵に、何か描いたか
  let shapes = null;   // キャラの形
  let mask = null;     // 型紙（形を、halo だけ太らせたもの）
  let list = null;     // 型紙に入れるキャラ（null：このコマは、まだ集めていない）
  let bodies = [];     // キャラのいる四角（まとめて、重ならないように。画面の座標・型紙の画素の境目）
  let made = 0;        // このコマで作ったもの（1：形・2：型紙）
  let K = 1;           // 形と型紙の細かさ（このコマの）
  let busy = false;
  const slips = [];    // behind の、小さな紙（物・体）
  const api = {
    enabled: true,   // 確かめ用（スモークで、抜く・抜かないを比べる）
    thrift: true,    // 確かめ用：false で、画面ぜんぶを写す・重ねる（はぶかない。絵が同じかを比べる）
    frame, pass, first, under, redraw, hole, behind,
    debug: () => ({ count: gather() ? build(true) : 0, mask: mask?.canvas ?? null, bodies })
  };

  const make = () => document.createElement('canvas').getContext('2d');

  function reset(x, w, h, clean = false) {
    if (x.canvas.width !== w || x.canvas.height !== h) { x.canvas.width = w; x.canvas.height = h; }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    if (!clean) x.clearRect(0, 0, w, h);
    return x;
  }

  /** 論理の座標を、型紙の画素の境目に合わせる（合わせないと、四角のふちに、うすい線が残る） */
  const down = (v) => Math.floor(v * K) / K, up = (v) => Math.ceil(v * K) / K;
  /** 形・型紙の、論理の四角 (x, y, w, h) を、g の (dx, dy) へ写す */
  const put = (g, c, x, y, w, h, dx = x, dy = y) => g.drawImage(c, Math.round(x * K), Math.round(y * K), Math.round(w * K), Math.round(h * K), dx, dy, w, h);

  /** 新しいコマ（マップを描いたあとに呼ぶ）。型紙は、使うときに 1 回だけ作る */
  function frame() { list = null; }

  /** 型紙に入れるキャラと、いる四角を集める（まだ描かない） */
  function gather() {
    if (list) return list.length;
    const now = nowSec();
    list = (getDrawn() ?? []).filter((d) => maskable(d.unit, now));
    made = 0;
    const { logicalWidth: w, logicalHeight: h } = B.render;
    K = getK() || 1;
    const pad = C().halo + 1;
    const whole = !api.thrift || !boxOf || !viewZoom.persp?.on;
    bodies = whole ? (list.length ? [[0, 0, w, h]] : []) : joinBoxes(list.map((d) => {
      const [x0, y0, x1, y1] = boxOf(d.unit, d.q, B);
      const a = viewZoom.zoomOnly({ x: x0, y: y0 }), b = viewZoom.zoomOnly({ x: x1, y: y1 });
      return [Math.max(0, down(a.x - pad)), Math.max(0, down(a.y - pad)), Math.min(w, up(b.x + pad)), Math.min(h, up(b.y + pad))];
    }).filter((b) => b[2] > b[0] && b[3] > b[1]));
    return list.length;
  }

  /** キャラの形を描く（withMask なら、型紙も）。ドット層と同じ細かさ */
  function build(withMask = false) {
    const w = Math.round(B.render.logicalWidth * K), h = Math.round(B.render.logicalHeight * K);
    if (made < 1) { made = 1; drawShapes(w, h); }
    if (!withMask || made > 1) return list.length;
    made = 2;
    mask = reset(mask ?? make(), w, h);
    mask.setTransform(K, 0, 0, K, 0, 0);
    mask.imageSmoothingEnabled = false;
    const r = C().halo;
    for (const [dx, dy] of r > 0 ? [[-r, 0], [r, 0], [0, -r], [0, r]] : [[0, 0]]) {
      for (const [x0, y0, x1, y1] of bodies) put(mask, shapes.canvas, x0, y0, x1 - x0, y1 - y0, x0 + dx, y0 + dy);
    }
    return list.length;
  }

  function drawShapes(w, h) {
    shapes = reset(shapes ?? make(), w, h);
    shapes.imageSmoothingEnabled = false;
    shapes.save();
    shapes.scale(K, K);
    viewZoom.transform(shapes);
    for (const d of list) drawBody(shapes, d);
    shapes.restore();
  }
  /** 1 人の形を x に描く（寄りは、呼ぶ側で掛けておく） */
  function drawBody(x, d) {
    const { v, q } = d;
    const k = q.s * (d.k ?? 1);
    const keep = [v.x, v.y, v.noShadow];
    x.save();
    if (d.unit.decoyLook === 'ghost') x.globalAlpha = 0.55;   // 半透明の分身は、半透明のまま（本物と見分けられるように）
    x.translate(q.x, q.y);
    x.scale(k, k);
    v.x = 0; v.y = 0; v.noShadow = true;
    try { v.draw(x); } finally { [v.x, v.y, v.noShadow] = keep; }
    x.restore();
  }

  /** 四角の一覧を包む、1 つの四角 */
  const around = (boxes) => boxes.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);

  /** f に描いたものを、型紙で k だけ抜く（area：描いたものが収まる四角。分かっているときだけ） */
  function cutOn(f, k, area) {
    if (drawn.dirty) cutOut(f, k, area);   // 何も描いていなければ、抜かない
  }
  function cutOut(f, k, area = null) {
    build(true);
    f.save();
    f.globalCompositeOperation = 'destination-out';
    f.globalAlpha = Math.max(0, Math.min(1, k));
    f.imageSmoothingEnabled = false;
    f.shadowBlur = 0;
    for (const b of bodies) {
      const x0 = area ? Math.max(b[0], down(area[0])) : b[0], y0 = area ? Math.max(b[1], down(area[1])) : b[1];
      const cw = (area ? Math.min(b[2], up(area[2])) : b[2]) - x0, ch = (area ? Math.min(b[3], up(area[3])) : b[3]) - y0;
      if (cw > 0 && ch > 0) put(f, mask.canvas, x0, y0, cw, ch);
    }
    f.restore();
  }

  /**
   * 演出を描く。on が偽（演出が無い）・だれもいない・入れ子のときは、裏の絵を使わず、そのまま描く（重くしない）
   *   boxes：描くものが収まる四角（画面の座標）の一覧。分かっているときだけ。キャラにかからなければ、そのまま描く
   *   2026-12-27：裏の絵に描くと、同じ物でも、じかに描くときの 2 倍ほどかかる（重い戦闘で、1 コマ 5ms）。
   *     体のうしろに見せる演出は、まず first（まとめて、じかに描く）に足せないかを考える。pass は、ほかの物の上に重ねる演出だけ
   */
  function pass(g, on, draw, strength = C().fx, boxes = null) {
    if (!on || !api.enabled || !C().enabled || busy || !gather() || !bodies.length) { draw(g, () => {}); return; }
    if (!api.thrift) boxes = null;
    if (boxes && !boxes.some((b) => bodies.some((q) => touches(b, q)))) { draw(g, () => {}); return; }
    const { width: W, height: H } = g.canvas;
    const area = boxes ? around(boxes) : null;
    if (!layer) { layer = make(); drawn = watchDirty(layer); }
    reset(layer, W, H, !drawn.dirty && layer.canvas.width === W && layer.canvas.height === H);
    drawn.clear();
    const f = layer;
    f.setTransform(g.getTransform());
    f.imageSmoothingEnabled = g.imageSmoothingEnabled;
    f.imageSmoothingQuality = g.imageSmoothingQuality;
    busy = true;
    try { draw(f, (k = 1) => cutOn(f, k, area)); } finally { busy = false; }
    if (!drawn.dirty) return;   // 何も出なかった（光・粒が、いま 1 つも無い など）
    cutOn(f, strength, area);
    let [x0, y0, x1, y1] = [0, 0, W, H];   // 重ねる所（g の画素）
    if (area) {
      const m = g.getTransform();
      [x0, y0, x1, y1] = [Math.max(0, Math.floor(area[0] * m.a + m.e)), Math.max(0, Math.floor(area[1] * m.d + m.f)), Math.min(W, Math.ceil(area[2] * m.a + m.e)), Math.min(H, Math.ceil(area[3] * m.d + m.f))];
      if (!(x1 > x0 && y1 > y0)) return;
    }
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    if (area) g.drawImage(f.canvas, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    else g.drawImage(f.canvas, 0, 0);
    g.restore();
  }

  /**
   * キャラだけ、もういちど、くっきり描く（alpha）。フラッシュバックのあいだ：ドット層は、まるごとぼける（ui/flashbackFx.js の applyCss）ので、
   *   前は、だれがどこにいるのか分からなくなっていた。ぼけるのは、まわりの景色だけに
   */
  function redraw(g, alpha) {
    if (!(alpha > 0.01) || !api.enabled || !C().enabled || !gather()) return;
    build();
    g.save();
    g.globalAlpha = Math.min(1, alpha);
    g.imageSmoothingEnabled = false;
    for (const [x0, y0, x1, y1] of bodies) put(g, shapes.canvas, x0, y0, x1 - x0, y1 - y0);
    g.restore();
  }

  /**
   * まだ何も描いていない絵 g に、体のうしろに見えるものを、まとめて描く（2026-12-27）。じかに描いて、じかに抜くので、裏の絵も、重ねるのも要らない。
   *   draw(g, cut)：cut(k) は、そこまでに描いたもの全部を、キャラの所だけ k 抜く。強さの違う物を続けて描くときは、cutTo で残りの強さを出す
   */
  function first(g, on, draw) {
    const cuts = on && api.enabled && C().enabled && !busy && gather() > 0 && bodies.length > 0;
    draw(g, cuts ? (k) => cutOut(g, k) : () => {});
  }

  /** もう描いてある絵 g から、四角 area（画面の座標）の中の、キャラの形を、すっかり抜く。上の層に描いた大きな置き物（泉）を、手前に立つ子の後ろに見せる（2026-12-27） */
  function hole(g, area) {
    if (api.enabled && C().enabled && gather() && bodies.length) cutOut(g, 1, area);
  }

  /** 小さな紙（大きくなるときだけ、作り直す） */
  function slip(x, w, h) {
    x ??= make();
    if (x.canvas.width < w || x.canvas.height < h) { x.canvas.width = Math.max(x.canvas.width, Math.ceil(w / 64) * 64); x.canvas.height = Math.max(x.canvas.height, Math.ceil(h / 64) * 64); }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, w, h);
    return x;
  }

  /**
   * マスに置いてある物を 1 つ、同じ行と、それより手前の行に立つ子の後ろに描く（2026-12-31）。
   *   前は、拾い物は上の層にそのまま描いていたので、物の前に立つ主人公の体に、金貨や宝箱がかさなっていた。奥に立つ子は、いままでどおり物の後ろ
   *   area：物が収まる四角（画面の座標）・row：物のある行・draw(g)：描く。だれにもかからなければ、そのまま描く
   */
  function behind(g, area, row, draw) {
    const near = !api.enabled || !C().enabled || busy || !gather() ? [] : list.filter((d) => {
      if (Math.max(d.unit.ty, d.unit.fromY ?? d.unit.ty) < row) return false;
      if (!boxOf) return true;
      const [x0, y0, x1, y1] = boxOf(d.unit, d.q, B), a = viewZoom.zoomOnly({ x: x0, y: y0 }), b = viewZoom.zoomOnly({ x: x1, y: y1 });
      return touches([a.x, a.y, b.x, b.y], area);
    });
    if (!near.length) { draw(g); return; }
    const m = g.getTransform();
    const x0 = Math.max(0, Math.floor(area[0] * m.a + m.e)), y0 = Math.max(0, Math.floor(area[1] * m.d + m.f));
    const w = Math.min(g.canvas.width, Math.ceil(area[2] * m.a + m.e)) - x0, h = Math.min(g.canvas.height, Math.ceil(area[3] * m.d + m.f)) - y0;
    if (!(w > 0 && h > 0)) return;
    const thing = slips[0] = slip(slips[0], w, h), body = slips[1] = slip(slips[1], w, h);
    for (const x of [thing, body]) { x.save(); x.setTransform(m.a, 0, 0, m.d, m.e - x0, m.f - y0); }
    thing.imageSmoothingEnabled = g.imageSmoothingEnabled;
    draw(thing);
    body.imageSmoothingEnabled = false;
    viewZoom.transform(body);
    for (const d of near) drawBody(body, d);
    for (const x of [thing, body]) x.restore();
    thing.save();
    thing.setTransform(1, 0, 0, 1, 0, 0);
    thing.globalCompositeOperation = 'destination-out';
    thing.drawImage(body.canvas, 0, 0, w, h, 0, 0, w, h);
    thing.restore();
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(thing.canvas, 0, 0, w, h, x0, y0, w, h);
    g.restore();
  }

  /** 床のもの：キャラの足の下に見えるように（ui/viewZoom.js の groundEnd が、床の印を貼るときに通す） */
  function under(g, draw, boxes = null) { pass(g, true, draw, C().floor, boxes); }

  return api;
}
