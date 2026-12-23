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

/** 型紙に入れる子か（隠れている・透明・倒れて消えていくところ・現れるところ・置き物は、入れない。居場所がばれないように） */
export function maskable(unit, nowSec = 0) {
  if (!unit || unit.kind === 'prop' || unit.kind === 'statue') return false;
  if (unit.hiding || unit.cloaked || unit.fallK > 0) return false;
  const moving = (f) => Boolean(f) && nowSec - f.at < f.dur;
  return !moving(unit.appearFx) && !moving(unit.warpFx);
}

export function createSpriteClear({ B, viewZoom, getDrawn }) {
  const C = () => B.render.charMask;
  let layer = null;    // 演出を描く裏の絵
  let shapes = null;   // キャラの形
  let mask = null;     // 型紙（形を、halo だけ太らせたもの）
  let stale = true;
  let count = 0;       // 型紙に入っている数
  let busy = false;
  const api = { enabled: true, frame, pass, under, redraw, debug: () => ({ count, mask: mask?.canvas ?? null }) };   // enabled：確かめ用（スモークで、抜く・抜かないを比べる）

  const make = () => document.createElement('canvas').getContext('2d');

  function reset(x, w, h) {
    if (x.canvas.width !== w || x.canvas.height !== h) { x.canvas.width = w; x.canvas.height = h; }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, w, h);
    return x;
  }

  /** 新しいコマ（マップを描いたあとに呼ぶ）。型紙は、使うときに 1 回だけ作る */
  function frame() { stale = true; }

  /** 型紙を作る（論理の大きさ。ドット層と同じ細かさ） */
  function build() {
    if (!stale) return count;
    stale = false;
    const nowSec = (globalThis.performance?.now?.() ?? Date.now()) / 1000;
    const list = (getDrawn() ?? []).filter((d) => maskable(d.unit, nowSec));
    count = list.length;
    if (!count) return 0;
    const { logicalWidth: w, logicalHeight: h } = B.render;
    shapes = reset(shapes ?? make(), w, h);
    shapes.imageSmoothingEnabled = false;
    shapes.save();
    viewZoom.transform(shapes);
    for (const d of list) {
      const { v, q } = d;
      const k = q.s * (d.k ?? 1);
      const keep = [v.x, v.y, v.noShadow];
      shapes.save();
      if (d.unit.decoyLook === 'ghost') shapes.globalAlpha = 0.55;   // 半透明の分身は、半透明のまま（本物と見分けられるように）
      shapes.translate(q.x, q.y);
      shapes.scale(k, k);
      v.x = 0; v.y = 0; v.noShadow = true;
      try { v.draw(shapes); } finally { [v.x, v.y, v.noShadow] = keep; }
      shapes.restore();
    }
    shapes.restore();
    mask = reset(mask ?? make(), w, h);
    const r = C().halo;
    for (const [dx, dy] of r > 0 ? [[-r, 0], [r, 0], [0, -r], [0, r]] : [[0, 0]]) mask.drawImage(shapes.canvas, dx, dy);
    return count;
  }

  /** f に描いたものを、型紙で k だけ抜く */
  function cutOn(f, k) {
    f.save();
    f.globalCompositeOperation = 'destination-out';
    f.globalAlpha = Math.max(0, Math.min(1, k));
    f.imageSmoothingEnabled = false;
    f.shadowBlur = 0;
    f.drawImage(mask.canvas, 0, 0, B.render.logicalWidth, B.render.logicalHeight);
    f.restore();
  }

  /** 演出を描く。on が偽（演出が無い）・だれもいない・入れ子のときは、裏の絵を使わず、そのまま描く（重くしない） */
  function pass(g, on, draw, strength = C().fx) {
    if (!on || !api.enabled || !C().enabled || busy || !build()) { draw(g, () => {}); return; }
    layer = reset(layer ?? make(), g.canvas.width, g.canvas.height);
    const f = layer;
    f.setTransform(g.getTransform());
    f.imageSmoothingEnabled = g.imageSmoothingEnabled;
    f.imageSmoothingQuality = g.imageSmoothingQuality;
    busy = true;
    try { draw(f, (k = 1) => cutOn(f, k)); } finally { busy = false; }
    cutOn(f, strength);
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.drawImage(f.canvas, 0, 0);
    g.restore();
  }

  /**
   * キャラだけ、もういちど、くっきり描く（alpha）。フラッシュバックのあいだ：ドット層は、まるごとぼける（ui/flashbackFx.js の applyCss）ので、
   *   前は、だれがどこにいるのか分からなくなっていた。ぼけるのは、まわりの景色だけに
   */
  function redraw(g, alpha) {
    if (!(alpha > 0.01) || !api.enabled || !C().enabled || !build()) return;
    g.save();
    g.globalAlpha = Math.min(1, alpha);
    g.imageSmoothingEnabled = false;
    g.drawImage(shapes.canvas, 0, 0, B.render.logicalWidth, B.render.logicalHeight);
    g.restore();
  }

  /** 床のもの：キャラの足の下に見えるように（ui/viewZoom.js の groundEnd が、床の印を貼るときに通す） */
  function under(g, draw) { pass(g, true, draw, C().floor); }

  return api;
}
