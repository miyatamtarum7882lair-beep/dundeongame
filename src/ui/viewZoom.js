// File: src/ui/viewZoom.js
// 2026-12-01：画面の寄り（ワールドだけ。HUD は寄らない）。限界（combat.limitOn）のあいだ、主人公を中心に少し寄る。
//   k：倍率（1 で寄っていない）・cx, cy：寄る中心（画面の論理座標）
// 2026-12-02：傾き（半 3D）。少し手前から見下ろすように、ワールドの縦を ky 倍に縮める（py：縮める中心の高さ。画面のまん中）。
//   床・影・地面の演出は縮み、キャラ・文字・壁の高さは、縮みを打ち消して立ったまま描く（dungeonView・battleFx の upright）
// 2026-12-02：遠近（ui/perspective.js。persp.on のとき）。傾きのかわりに、カメラの遠近で写す。transform は使えない（床は projectGround、
//   立つものは persp.ground で）。地面に描く重ね描きは groundBegin / groundEnd、文字は textAt を通す
//   ワールドを描くところ（dungeonView.draw・battleFx.drawWorld）は transform を、ワールド → 画面は apply を、
//   画面 → ワールド（マウスのマス・絵の位置）は invert を通す
import { persp } from './perspective.js';
import { watchDrawn } from './drawnBox.js';

/** 地面の重ね描きの裏の絵。drawn：どこに描いたか（2026-12-25。空なら貼らない・描いた所だけ貼る） */
const groundCanvas = { c: null, drawn: null };

export const viewZoom = {
  persp,
  /** 床の印を、キャラの足の下に見せる（src/app が、ui/spriteClear.js の under を入れる）。無ければ、そのまま描く */
  under: null,
  /**
   * 床のものを g に描く（under があれば、キャラの形で抜いて）。高い床のマスのように、groundBegin を通さないものは、これを通す
   *   boxes（2026-12-25）：これから描くものが収まる四角（画面の座標）の一覧。分かっているときだけ渡す（キャラに重ならなければ、抜く手間をはぶく）
   */
  drawUnder(g, draw, boxes = null) { if (this.under) this.under(g, draw, boxes); else draw(g); },
  parts: true,   // 確かめ用：false で、前のとおり、画面のはばいっぱいに貼る
  k: 1,
  cx: 0,
  cy: 0,
  base: 0,      // カメラの高さ（主人公の立つ床。地下はマイナス。view/frame.js の followHero。2026-12-29）
  underK: 0,    // 地下にいる度合い（0〜1）
  ky: 1,    // 傾き（縦の縮み。1 で真上から）
  py: 0,    // 縮める中心の高さ（画面の論理座標）
  /** 寄っていない画面の座標 → 寄った画面の座標（傾き → 寄り） */
  apply(p) {
    if (persp.on) {
      const q = persp.ground(p.x, p.y);
      if (this.k === 1) return { ...p, x: q.x, y: q.y };
      return { ...p, x: (q.x - this.cx) * this.k + this.cx, y: (q.y - this.cy) * this.k + this.cy };
    }
    if (this.k === 1 && this.ky === 1) return p;
    const y0 = this.ky === 1 ? p.y : (p.y - this.py) * this.ky + this.py;
    if (this.k === 1) return { ...p, y: y0 };
    return { ...p, x: (p.x - this.cx) * this.k + this.cx, y: (y0 - this.cy) * this.k + this.cy };
  },
  /** 寄った画面の座標 → 寄っていない画面の座標 */
  invert(p) {
    if (persp.on) {
      const x0 = this.k === 1 ? p.x : (p.x - this.cx) / this.k + this.cx;
      const y1 = this.k === 1 ? p.y : (p.y - this.cy) / this.k + this.cy;
      const q = persp.fromScreen(x0, y1) ?? { x: persp.tx, y: persp.ty - 9999 };
      return { ...p, x: q.x, y: q.y };
    }
    if (this.k === 1 && this.ky === 1) return p;
    const x = this.k === 1 ? p.x : (p.x - this.cx) / this.k + this.cx;
    const y0 = this.k === 1 ? p.y : (p.y - this.cy) / this.k + this.cy;
    return { ...p, x, y: this.ky === 1 ? y0 : (y0 - this.py) / this.ky + this.py };
  },
  /** 描く前に、寄りと傾きを掛ける（g.save() のあと） */
  transform(g) {
    if (this.k !== 1) {
      g.translate(this.cx, this.cy);
      g.scale(this.k, this.k);
      g.translate(-this.cx, -this.cy);
    }
    if (this.ky !== 1 && !persp.on) {
      g.translate(0, this.py);
      g.scale(1, this.ky);
      g.translate(0, -this.py);
    }
  },
  /** 立っているもの（キャラ・文字・壁の面など）を、傾きの縮みを打ち消して描く：足もと (x, y) を中心に、縦を 1/ky 倍 */
  upright(g, x, y) {
    if (this.ky === 1 || persp.on) return;
    g.translate(x, y);
    g.scale(1, 1 / this.ky);
    g.translate(-x, -y);
  },
  /** 寄りだけ掛ける（すでに遠近で写した点 → 画面） */
  zoomOnly(p) {
    if (this.k === 1) return p;
    return { ...p, x: (p.x - this.cx) * this.k + this.cx, y: (p.y - this.cy) * this.k + this.cy };
  },
  /** 遠近で、そのマスが手前の壁に隠れているか（dungeonView が決める。無ければ隠れない） */
  hiddenAt: null,
  /** そのマスに置いた背の高い物（祭壇・泉）が、手前の高い台の陰になる、画面の高さ（そこより下は隠れる）。隠れないなら null（view/finishLayers.js） */
  hideLine: null,
  /** 手前の台の陰になる分を切って、背の高い物を描く */
  drawBehind(g, tx, ty, draw) {
    const line = this.hideLine?.(tx, ty) ?? null;
    if (line == null) { draw(g); return; }
    g.save();
    g.beginPath(); g.rect(-4000, -4000, 12000, 4000 + line); g.clip();
    try { draw(g); } finally { g.restore(); }
  },
  /**
   * 立っているものの大きさ（遠近：その点の奥行きの大きさ。傾きなら 1）。p は、画面でその所に重なる、高さ 0 の床の点
   *   2026-12-29：主人公の立つ床の高さ（base）で測り直す（高さ 0 で測ると、地下では大きすぎ、塔の上では小さすぎた）
   */
  scaleAt(p) {
    return persp.on ? this.onBase(p.x, p.y).s : 1;
  },
  /** 高さ 0 の床の点 (x, y) に、画面で重なる、主人公の立つ床の点（画面の点・大きさ s・奥へ 1 進んだ点の画面の高さ up） */
  onBase(x, y) {
    const h = this.base, a = persp.ground(x, y);
    const gp = h ? persp.fromScreen(a.x, a.y, h) : null;
    return gp ? { ...persp.ground(gp.x, gp.y, h), up: persp.ground(gp.x, gp.y - 1, h).y } : { ...a, up: persp.ground(x, y - 1).y };
  },
  /** 足もとからの高さ → ワールドの北への量の倍率（combat.body / head） */
  heightK() {
    return persp.on ? persp.heightK() : this.ky;
  },

  /**
   * 地面に描く重ね描き（予告のマス など）を始める。寄っていない画面の座標で描ける ctx を返す。
   *   傾き：g に寄り・傾きを掛けて返す／遠近：裏の床の絵を返す（groundEnd で、遠近で g に貼る）
   */
  groundBegin(g, lw, lh) {
    if (!persp.on) { g.save(); this.transform(g); return g; }
    const T = persp.T ?? 64;
    const b0 = persp.bounds(T);
    const bd = { x0: Math.floor(b0.x0), y0: Math.floor(b0.y0), x1: Math.ceil(b0.x1), y1: Math.ceil(b0.y1) };
    const k = 1;
    const w = Math.ceil((bd.x1 - bd.x0) * k);
    const h = Math.ceil((bd.y1 - bd.y0) * k);
    if (!groundCanvas.c) { groundCanvas.c = document.createElement('canvas'); groundCanvas.drawn = watchDrawn(groundCanvas.c.getContext('2d')); }
    const c = groundCanvas.c;
    if (c.width < w || c.height < h) { c.width = Math.max(c.width, Math.ceil(w / 128) * 128); c.height = Math.max(c.height, Math.ceil(h / 128) * 128); }   // 2026-12-14：128 px きざみで広げる（引いていくあいだ、毎コマ作り直さない）
    const gg = c.getContext('2d');
    gg.setTransform(1, 0, 0, 1, 0, 0);
    if (groundCanvas.drawn.dirty) gg.clearRect(0, 0, c.width, c.height);   // 2026-12-04：何も描かれていなければ、消さない
    groundCanvas.drawn.clear();
    const sh = persp.tileShift ?? 0;   // 2026-12-03：マスの絵は半マス南（キャラはマスの真ん中に立つ。dungeonView.drawPersp）
    gg.setTransform(k, 0, 0, k, -bd.x0 * k, (sh - bd.y0) * k);
    gg.__ground = { g, ox: bd.x0, oy: bd.y0, k, lw, lh, texts: [], low: [], sh };
    return gg;
  },
  /** 地面の重ね描きを終える（遠近なら、床の絵を g に貼って、あとから文字） */
  groundEnd(g, gg) {
    if (!gg.__ground) { g.restore(); return; }
    const G = gg.__ground;
    gg.__ground = null;
    // 2026-12-04：何も描かれていなければ、貼らない（前は、空の床の絵でも、画面の 1 行ずつ貼っていた。重かった）
    const drawn = groundCanvas.drawn;
    if (drawn?.dirty || G.low.length) {
      const parts = drawn?.dirty && this.parts ? drawn.boxes(6) : null;   // 6：四角どうしのあいだに、貼るときのふちの分を残す
      const boxes = parts && !G.low.length ? parts.map((b) => this.partBox(b, G)) : null;
      this.drawUnder(g, (f) => {   // 2026-12-23：キャラの形で抜く（予告のマスは床の絵。前は、立っている子の上に、マスが重なっていた）
        f.save();
        if (this.k !== 1) { f.translate(this.cx, this.cy); f.scale(this.k, this.k); f.translate(-this.cx, -this.cy); }
        // 2D で（GPU の同期を避ける。2026-12-08）。描いた所だけ（2026-12-25）
        if (parts) persp.projectParts(f, gg.canvas, G.ox, G.oy, G.k, G.lw, G.lh, parts);
        else if (drawn?.dirty) persp.projectGround(f, gg.canvas, G.ox, G.oy, G.k, G.lw, G.lh, { overlay: true });
        f.restore();
        for (const fn of G.low) fn(f);
      }, boxes);
    }
    for (const fn of G.texts) fn(g);
  },
  /** 床の絵の四角 → 画面で収まる四角（寄りまで。奥の辺がせまい台形を、包む） */
  partBox([x0, y0, x1, y1], G) {
    const p = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => this.zoomOnly(persp.ground(G.ox + x / G.k, G.oy + y / G.k)));
    return [Math.min(...p.map((q) => q.x)) - 2, Math.min(...p.map((q) => q.y)) - 2, Math.max(...p.map((q) => q.x)) + 2, Math.max(...p.map((q) => q.y)) + 2];
  },
  /**
   * 遠近：高さ lift の床（高い床・段・地下）の上の点 → 画面（寄りまで。x, y は groundBegin の ctx と同じ、寄っていない画面の座標）。
   *   2026-12-03：床の重ね描き（groundBegin）は高さ 0 に貼るので、台の上のマスの印が、下の床に出ていた。台の上は、これで直接描く
   */
  liftedAt(x, y, lift) {
    return this.zoomOnly(persp.ground(x, y + (persp.tileShift ?? 0), lift));
  },
  /** 高さ lift の床の上の四角の道（g に、画面の座標で） */
  liftedRectPath(g, x, y, w, h, lift) {
    g.beginPath();
    [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].forEach(([a, b], i) => {
      const p = this.liftedAt(a, b, lift);
      if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
    });
    g.closePath();
  },
  /**
   * 地面の重ね描きの中の文字：まっすぐ（傾きは縮みを打ち消す。遠近は画面に、あとから）
   *   low（2026-12-23）：床に書いた文字（マスの数字など）。キャラの体のうしろに見える
   */
  textAt(g, x, y, fn, { low = false } = {}) {
    if (g.__ground) {
      const G = g.__ground;
      (low ? G.low : G.texts).push((to) => { const p = this.apply({ x, y: y + (G.sh ?? 0) }); to.save(); fn(to, p.x, p.y); to.restore(); });
      return;
    }
    g.save();
    this.upright(g, x, y);
    fn(g, x, y);
    g.restore();
  },

  /** 毎フレーム：目標の倍率へ、なめらかに。center は寄る中心（寄っていない画面の座標） */
  update(target, center, dt) {
    const a = 1 - Math.exp(-3 * Math.max(0, dt));
    this.k += (target - this.k) * a;
    if (Math.abs(this.k - target) < 0.0005) this.k = target;
    if (center) {
      const c = persp.on ? (({ x, y }) => ({ x, y }))(persp.ground(center.x, center.y)) : this.ky === 1 ? center : { x: center.x, y: (center.y - this.py) * this.ky + this.py };   // 寄る中心も、傾いた画面で
      this.cx += (c.x - this.cx) * (this.k === 1 ? 1 : a);
      this.cy += (c.y - this.cy) * (this.k === 1 ? 1 : a);
    }
  }
};
