// File: src/ui/perspective.js
// 遠近のある見下ろし（2026-12-02。balance.render.persp）。カメラは主人公の南（手前）の上にあり、北（奥）を見下ろす（向きは変わらない）。
//   座標は「寄っていない画面の座標」（ワールド − カメラ。battleFx.toScreenRaw と同じ）。高さ h は上向き
//   ground(x, y, h) → 画面の点と、その奥行きの大きさ s（近いほど大きい）
//   fromScreen(sx, sy) → 床（h = 0）の点。マウスのマス・絵の位置に使う
//   projectGround：真上から描いた床の絵を、画面の 1 行ずつに引き伸ばして貼る（遠近の床）
import { glProjectGround } from './glGround.js';
import { rayLand } from './landProfile.js';

/** 細切れの数：両はしの辺の差 diff（画面のピクセル）を、切れ目 1 つあたり STRIP_PX までに（少なくとも n・多くても STRIP_MAX） */
const STRIP_PX = 1;
const STRIP_MAX = 48;
const STRIP_MIN_PX = 8;
function stripsFor(n, diff) {
  return Math.min(STRIP_MAX, Math.max(n, Math.ceil(Math.abs(diff) / STRIP_PX)));
}

export const persp = {
  on: false,
  tx: 0, ty: 0,        // 見る先（主人公の足もと。寄っていない画面の座標）
  SX: 640, SY: 470,    // 見る先が来る画面の点
  H: 300, D: 380, F: 700,
  a: 0, b: 1, L: 1,
  near: 3, far: 12,    // 描くはば（見る先から、手前 near マス・奥 far マス）
  // 2026-12-03：マスの絵（床・壁・段）を、キャラの足もとの座標から半マス南へずらす量。キャラ（足もと＝マスの南のふち）が、マスの真ん中に立つ
  //   ずらすのは、マスの絵だけ（dungeonView.drawPersp・viewZoom.groundBegin・マウスのマス）。キャラ・演出の座標は、そのまま
  tileShift: 0,

  // 2026-12-30：段々の地面（ui/landProfile.js。水の都）。無ければ null。高さ h は、いつも「その所の地面から」。oy：絵の y ＝ 画面の座標の y ＋ oy
  land: null, oy: 0,
  /** その行の、地面の高さ */
  landAt(y) { return this.land ? this.land.at(y + this.oy) : 0; },

  /** カメラの設定（毎フレーム。cfg は balance.render.persp） */
  setup(cfg, lw, lh, tx, ty, T, th = 0) {
    this.th = th;   // 見る先の高さ（2026-12-02：地下室に下りると、カメラもいっしょに下りる）
    this.H = cfg.height ?? 300;
    this.D = cfg.dist ?? 380;
    this.F = cfg.focal ?? 700;
    this.SX = lw / 2;
    this.SY = lh * (cfg.targetY ?? 0.66);
    this.tx = tx;
    this.ty = ty;
    this.T = T;
    this.L = Math.hypot(this.H, this.D);
    this.a = this.D / this.L;
    this.b = this.H / this.L;
    this.useGL = cfg.webgl !== false && !this.glOff;   // 2026-12-04：床の遠近を GPU で（ui/glGround.js。使えなければ 2D。glOff：その場で切る・比べる）
    this.near = cfg.behind ?? 3;
    this.far = cfg.ahead ?? 12;
  },

  /** 点 → 画面（x, y, 大きさ s, 奥行き z） */
  ground(x, y, h = 0) {
    const vx = x - this.tx;
    const vy = y - this.ty - this.D;
    const vz = (this.land ? h + this.land.at(y + this.oy) : h) - this.H - (this.th ?? 0);
    const z = -this.a * vy - this.b * vz;
    const yc = -this.b * vy + this.a * vz;
    const zz = Math.max(1, z);
    return { x: this.SX + this.F * vx / zz, y: this.SY - this.F * yc / zz, s: this.F / zz, z };
  },

  /** 画面 → 床の点（地平線より上なら null） */
  fromScreen(sx, sy, h = 0) {
    const u = (sx - this.SX) / this.F;
    const w = -(sy - this.SY) / this.F;
    // 向き = f + u·r + w·up（f = (0, -a, -b)、r = (1, 0, 0)、up = (0, -b, a)）
    const dx = u;
    const dy = -this.a - w * this.b;
    const dz = -this.b + w * this.a;
    if (this.land) {
      const hit = rayLand(this.land.ramp, this.ty + this.D + this.oy, this.H + (this.th ?? 0) - h, dy, dz);
      return hit && { x: this.tx + dx * hit.t, y: hit.y - this.oy };
    }
    if (dz >= -1e-6) return null;
    // h：高さ h の面との交点（2026-12-03：台の上のマスを選ぶ）
    const t = -(this.H + (this.th ?? 0) - h) / dz;
    if (t <= 0) return null;
    return { x: this.tx + dx * t, y: this.ty + this.D + dy * t };
  },

  /** 画面の点を通る視線（寄っていない画面の座標）：カメラの点 o と、向き d（点 = o + d·t。2026-12-25：壁を押したかを調べる） */
  ray(sx, sy) {
    const u = (sx - this.SX) / this.F;
    const w = -(sy - this.SY) / this.F;
    return { o: { x: this.tx, y: this.ty + this.D, h: this.H + (this.th ?? 0) }, d: { x: u, y: -this.a - w * this.b, h: -this.b + w * this.a } };
  },

  /** その奥行き（床の y）の大きさ */
  scaleAtY(y) {
    return this.ground(this.tx, y).s;
  },

  /** 見る先での「奥へ 1 進むと、画面で上へいくつ」÷「大きさ」：足もとからの高さを、ワールドの北への量に直す倍率 */
  heightK() {
    const p0 = this.ground(this.tx, this.ty);
    const p1 = this.ground(this.tx, this.ty - 1, this.landAt(this.ty) - this.landAt(this.ty - 1));   // 坂の上でも、平らな床として測る
    return (p0.y - p1.y) / p0.s;
  },

  /**
   * 段々の地面の、画面の 1 行ごとの当たり [奥行き, 絵の y, …]（n 行。scale：1 行の細かさ）。当たらない行は奥行き 0
   *   同じ画面の行は、どこも同じ奥行き・同じ行（高さが行だけで決まるので）。床の絵は、行ごとに 1 本の帯で貼れる
   */
  landRows(n, scale, out = new Float32Array(n * 2)) {
    const { knots } = this.land, y0 = this.ty + this.D + this.oy, z0 = this.H + (this.th ?? 0);
    let k = 0;
    for (let i = n - 1; i >= 0; i--) {   // 手前（画面の下）から奥へ：折れ線も、手前から順にたどる
      const w = -((i + 0.5) / scale - this.SY) / this.F, hit = rayLand(knots, y0, z0, -this.a - w * this.b, -this.b + w * this.a, k);
      if (!hit) { out[i * 2] = 0; continue; }
      k = hit.k;
      out[i * 2] = hit.t; out[i * 2 + 1] = hit.y - this.oy;
    }
    return out;
  },

  /** 描く床のはん囲（寄っていない画面の座標）。奥ほど横に広い */
  bounds(T) {
    const y0 = this.ty - this.far * T;
    const y1 = this.ty + this.near * T;
    const sFar = this.scaleAtY(y0);
    const half = (this.SX + 40) / sFar;
    return { x0: this.tx - half, x1: this.tx + half, y0, y1 };
  },

  /**
   * 真上から描いた床の絵（src：ox, oy が左上の、寄っていない画面の座標。k：絵の 1 ピクセルの細かさ）を、遠近で画面に貼る。
   *   奥の端（far）から手前の端まで、画面の 1 行ずつ。2026-12-04：WebGL2 が使えれば、GPU で 1 回（ui/glGround.js。同じ式を 1 ピクセルごとに）
   */
  projectGround(g, src, ox, oy, k, lw, lh, { fade = null, overlay = false, still = null } = {}) {   // still：変わらない絵の番号（同じ番号なら、GPU へ送り直さない。拠点の浮島の床。2026-12-28）
    const top = this.ground(this.tx, this.ty - this.far * this.T).y;
    const yStart = Math.max(0, Math.floor(top));
    // 2026-12-04：GPU で 1 回（ui/glGround.js）。
    // 2026-12-08：あとから重ねる地面の印（overlay：技の予告・仕掛け など。viewZoom.groundEnd）は、2D で。
    //   GPU へ送ると、そのコマでそれまでに描いたもの全部が描き終わるのを待つ（同期）。演出が重なる場面で 1 回 5〜10ms 止まっていた。
    //   床（コマのはじめ）は、待つものが少ないので GPU のまま
    const onGpu = this.useGL && (!overlay || this.glOverlay) && glProjectGround(this, g, src, ox, oy, k, lw, lh, still);
    // 2D：画面の 1 行ずつ。
    // 重ねる印（overlay）は、帯の幅を変える（2026-12-08）：手前ほど遠近の伸びが小さいので、太い帯で貼っても、ふちのずれは 1 ピクセル以内。
    //   奥は 2 行ずつ、手前は最大 32 行ずつ。貼る回数が 1/5 ほどに
    if (!onGpu && this.land) this.projectLand(g, src, ox, oy, k, lw, lh, yStart);
    const maxErr = this.overlayErr ?? 1;
    for (let sy = onGpu || this.land ? lh : yStart, step = 1; sy < lh; sy += step) {
      const p0 = this.fromScreen(this.SX, sy);
      step = 1;
      if (overlay && p0) {
        const s0 = this.scaleAtY(p0.y);
        step = 2;
        while (step < 32 && sy + step * 2 <= lh) {
          const pn = this.fromScreen(this.SX, sy + step * 2);
          if (!pn || (Math.abs(this.scaleAtY(pn.y) - s0) / s0) * lw * 0.5 > maxErr) break;
          step *= 2;
        }
      }
      const p1 = this.fromScreen(this.SX, sy + step);
      if (!p0 || !p1) continue;
      const s = this.scaleAtY((p0.y + p1.y) / 2);
      const rx0 = this.tx + (0 - this.SX) / s;
      const rw = lw / s;
      const sx0 = (rx0 - ox) * k;
      const syy = (p0.y - oy) * k;
      const sh = Math.max(0.5, (p1.y - p0.y) * k);
      if (syy + sh < 0 || syy > src.height) continue;
      g.drawImage(src, sx0, syy, rw * k, sh, 0, sy, lw, step);
    }
    if (fade) {
      // 奥ほど暗い（遠くの闇）。2026-12-24：床の終わりでは、すっかり闇に（前は 0.9 から始まり、明るい部屋では、そこに線が見えた）
      const gr = g.createLinearGradient(0, yStart, 0, yStart + (lh - yStart) * 0.55);
      const c = fade.replace(/,[\d.]+\)$/, '');
      for (const [s, a] of [[0, 1], [0.05, 0.94], [0.2, 0.68], [0.42, 0.38], [0.7, 0.13], [1, 0]]) gr.addColorStop(s, `${c},${a})`);
      g.fillStyle = gr;
      g.fillRect(0, 0, lw, yStart + (lh - yStart) * 0.55);
      g.fillStyle = fade.replace(/[\d.]+\)$/, '1)');
      g.fillRect(0, 0, lw, yStart);
    }
  },

  /** 段々の地面に、床の絵を貼る（2D。画面の 1 行ずつ。WebGL が使えないとき） */
  projectLand(g, src, ox, oy, k, lw, lh, yStart) {
    const rows = this.landRows(lh, 1), far = this.ty - this.far * this.T;
    for (let sy = yStart; sy < lh; sy++) {
      const t = rows[sy * 2], y = rows[sy * 2 + 1];
      if (!t || y < far) continue;
      const s = this.F / t, up = sy && rows[sy * 2 - 2] ? rows[sy * 2 - 1] : y - 1, sh = Math.max(0.5, (y - up) * k);
      g.drawImage(src, (this.tx - this.SX / s - ox) * k, (y - oy) * k - sh / 2, (lw / s) * k, sh, 0, sy, lw, 1);
    }
  },

  /**
   * 真上から描いた床の絵のうち、parts（絵の画素の四角 [x0, y0, x1, y1]。重ならないこと）だけを、遠近で画面に貼る（2026-12-25）。床の印（viewZoom.groundEnd）用。
   *   前は projectGround（overlay）で、マスを 1 つ描いただけでも、画面の 2 行ずつ、はばいっぱいに 265 本貼っていた。
   *   四角ごとに、帯を「まん中の線」に合わせてかたむけて貼る。ずれるのは、四角のはばの分だけなので、小さな印ほど、太い帯で済む（マス 1 つなら 2〜5 本）。
   *   帯の太さ：横のずれ（帯の上と下で、大きさが変わる）も、縦のずれ（奥ほど縮む）も、画面で半ピクセルまで。
   *     大きさ s は、画面の高さに比例する（s = c × (sy − 地平)）ので、式で決まる。帯の境目は、画面の画素にそろえる（すき間も、二重も出ない）
   *     横：帯の両はしで c × 帯 × はば ÷ 4。縦：帯の真ん中で 帯² ÷ (4 × (sy − 地平))
   */
  projectParts(g, src, ox, oy, k, lw, lh, parts) {
    const base = g.getTransform();
    const up = base.d > 0 && !base.b && !base.c ? base : { d: 1, f: 0 };   // 回っている画面では、画素にそろえない（いまは無い）
    const pxOf = (y) => y * up.d + up.f;
    const rowOf = (p) => (p - up.f) / up.d;
    const hy = this.SY - (this.F * this.b) / this.a;   // 地平の高さ
    const c = this.a / Math.max(1, this.H + (this.th ?? 0));   // s = c × (sy − hy)
    const tail = this.fromScreen(this.SX, lh);
    const yMax = Math.min(tail ? tail.y : Infinity, this.ty + this.near * this.T);
    const yMin = this.ty - this.far * this.T;
    if (this.land) { this.landParts(g, src, ox, oy, k, lh, parts, yMin, yMax); return; }
    for (const [bx0, by0, bx1, by1] of parts) {
      const gy0 = Math.max(yMin, oy + by0 / k), gy1 = Math.min(yMax, oy + by1 / k);
      if (!(gy1 > gy0)) continue;
      const top = this.ground(this.tx, gy0), end = this.ground(this.tx, gy1);
      // 横：見える所だけ（奥のはばが、いちばん広い）
      const seen = this.SX / top.s + 2;
      const gx0 = Math.max(this.tx - seen, ox + bx0 / k), gx1 = Math.min(this.tx + seen, ox + bx1 / k);
      if (!(gx1 > gx0) || end.y <= 0 || top.y >= lh) continue;
      const w = gx1 - gx0;
      const mid = (gx0 + gx1) / 2 - this.tx;
      const p1 = Math.min(pxOf(end.y), pxOf(lh));
      const tolX = Math.min(0.5, 0.25 + w / 1000);
      let sy = Math.max(top.y, 0);
      while (pxOf(sy) < p1 - 1e-6) {
        const r = Math.max(1, sy - hy);
        const wide = Math.min(w, (this.SX * 2) / (c * r));   // 画面に入っているはば
        const most = Math.min((4 * tolX) / (c * wide), 2 * Math.sqrt(0.15 * r)) * up.d;
        // 次の境目：画素にそろえる。残りが少しなら、終わりまで
        let next = Math.floor(pxOf(sy) + Math.max(2 * up.d, most));   // いちばん細くて、2 行（前と同じ）
        if (next >= p1 - 1) next = p1;
        const ny = rowOf(next);
        const a = this.fromScreen(this.SX, sy), b = this.fromScreen(this.SX, ny);
        if (a && b) {
          const sa = this.scaleAtY(a.y), sb = this.scaleAtY(b.y);
          const iw = w * k, ih = (b.y - a.y) * k;   // 絵の画素
          const ax = (sa + sb) / 2 / k;
          const cx = (mid * (sb - sa)) / ih;
          const dy = (ny - sy) / ih;
          const ex = this.SX + mid * sa - (ax * iw) / 2;
          g.setTransform(base);
          g.transform(ax, 0, cx, dy, ex, sy);
          g.drawImage(src, (gx0 - ox) * k, (a.y - oy) * k, iw, ih, 0, 0, iw, ih);
        }
        sy = ny;
      }
    }
    g.setTransform(base);
  },

  /** projectParts の、段々の地面の版（2026-12-30）：平らな所・坂ごとに切って、それぞれを傾いた 1 枚の面（slope）として貼る */
  landParts(g, src, ox, oy, k, lh, parts, yMin, yMax) {
    const cuts = this.land.flights.flatMap((f) => [f.s - this.oy, f.n - this.oy]);
    for (const [bx0, by0, bx1, by1] of parts) {
      const gy0 = Math.max(yMin, oy + by0 / k), gy1 = Math.min(yMax, oy + by1 / k);
      if (!(gy1 > gy0)) continue;
      const ys = [gy1, ...cuts.filter((c) => c > gy0 && c < gy1), gy0];
      for (let i = 0; i + 1 < ys.length; i++) this.slope(g, src, ox + bx0 / k, ox + bx1 / k, ys[i + 1], 0, ys[i], 0, { sx: bx0, sy: (ys[i + 1] - oy) * k, sw: bx1 - bx0, sh: (ys[i] - ys[i + 1]) * k });
    }
  },

  /**
   * 平らな面（高さ h）の [x0, x1]×[y0, y1] に、画像の一部（sx, sy, sw, sh）を貼る（2026-12-04）。
   *   前は細切れの平行四辺形を並べていて、遠近で奥ほど狭くなる辺に、ギザギザの段が出ていた（遠くの壁ほど目立つ）。
   *   いまは面の外形（4 つの角）で切りぬいてから、細切れを「広いほうの辺」に合わせて描く（はみ出しは切りぬきで消える。すき間は出ない）。
   *   save／restore も、面ごとに 1 回（前は細切れごと）
   */
  flat(g, src, sx, sy, sw, sh, x0, y0, x1, y1, h, n = 4, minPx = STRIP_MIN_PX) {
    const A = this.ground(x0, y0, h), B = this.ground(x1, y0, h), C = this.ground(x1, y1, h), D = this.ground(x0, y1, h);
    g.save();
    g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.lineTo(C.x, C.y); g.lineTo(D.x, D.y); g.closePath();
    g.clip();
    const base = g.getTransform();
    // 2026-12-04（軽量化）：画面で小さい面（遠く）は、細切れを減らす（1 本が STRIP_MIN_PX くらいまで）
    n = Math.max(1, Math.min(n, Math.ceil(Math.max(D.y - A.y, C.y - B.y) / minPx)));
    const rh = sh / n;
    let a0 = A, a1 = B;
    for (let k = 0; k < n; k++) {
      const last = k === n - 1;
      const yb = y0 + ((y1 - y0) * (k + 1)) / n;
      const b0 = last ? D : this.ground(x0, yb, h);
      const b1 = last ? C : this.ground(x1, yb, h);
      const w = Math.max(a1.x - a0.x, b1.x - b0.x);
      g.setTransform(base);
      g.transform(w / sw, 0, (b0.x - a0.x) / rh, (b0.y - a0.y + 0.6) / rh, a0.x, a0.y);
      g.drawImage(src, sx, sy + rh * k, sw, rh, 0, 0, sw, rh);
      a0 = b0; a1 = b1;
    }
    g.restore();
  },

  /**
   * 縦の面（x が一定。奥行き ya → yb・高さ hTop → hBot）に、画像を貼る（2026-12-04。flat と同じく、外形で切りぬく）。
   *   画像の横 → 奥行き（n 本の細切れ）・縦 → 高さ（reps 段に繰り返す）
   */
  side(g, src, x, ya, yb, hTop, hBot, { reps = 1, n = 4, sx = 0, sy = 0, sw = src.width, sh = src.height } = {}) {
    if (hTop <= hBot) return;
    const A = this.ground(x, ya, hTop), B = this.ground(x, yb, hTop), C = this.ground(x, yb, hBot), D = this.ground(x, ya, hBot);
    g.save();
    g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.lineTo(C.x, C.y); g.lineTo(D.x, D.y); g.closePath();
    g.clip();
    const base = g.getTransform();
    // 2026-12-04：細切れの数は、切れ目での模様の高さのずれ（奥と手前の縦の辺の長さの差 ÷ 数）が STRIP_PX 以下になるまで増やす（近い壁・左右の壁ほど、ぶつぶつに見えていた）
    // 画面で小さい面（ほぼ真横から見る・遠く）は、細切れを減らす
    n = stripsFor(Math.max(1, Math.min(n, Math.ceil(Math.hypot(B.x - A.x, B.y - A.y) / STRIP_MIN_PX))), Math.hypot(C.x - B.x, C.y - B.y) - Math.hypot(D.x - A.x, D.y - A.y));
    const seg = (hTop - hBot) / reps;
    const cw = sw / n;
    for (let r = 0; r < reps; r++) {
      const ht = hTop - r * seg;
      const hb = ht - seg;
      for (let k = 0; k < n; k++) {
        const y0 = ya + ((yb - ya) * k) / n;
        const y1 = ya + ((yb - ya) * (k + 1)) / n;
        const t0 = this.ground(x, y0, ht), t1 = this.ground(x, y1, ht);
        const b0 = this.ground(x, y0, hb), b1 = this.ground(x, y1, hb);
        const v = b1.y - t1.y >= b0.y - t0.y ? { x: b1.x - t1.x, y: b1.y - t1.y } : { x: b0.x - t0.x, y: b0.y - t0.y };   // 長いほうの縦の辺に合わせる
        g.setTransform(base);
        g.transform((t1.x - t0.x + 0.6) / cw, (t1.y - t0.y) / cw, v.x / sh, (v.y + 0.5) / sh, t0.x, t0.y);
        g.drawImage(src, sx + cw * k, sy, cw, sh, 0, 0, cw, sh);
      }
    }
    g.restore();
  },

  // ---- 正面（カメラの側）を向いた縦の面（世界の y が一定。2026-12-27） ----
  //   高い所ほどカメラに近く、大きく映るので、画面では上が広い台形になる（画面のまん中から離れるほど、外へ傾く）。
  //   左上と右下の 2 点だけで四角を作らないこと：はばが、主人公のいる場所で変わる（tools/test-front-planes.mjs が見張る）
  /** 正面の面の 4 つの角 [左上, 右上, 右下, 左下]。glQuad にも、drawKit の poly にも、そのまま渡せる */
  front(x0, x1, y, hTop, hBot = 0) {
    return [this.ground(x0, y, hTop), this.ground(x1, y, hTop), this.ground(x1, y, hBot), this.ground(x0, y, hBot)];
  },

  /** 立った細い棒（柱・手すり子）の外形。(x, y) 足もとのまん中・w 太さ。上ほど、画面の外へ少し傾く */
  post(x, y, w, hTop, hBot = 0) {
    return this.front(x - w / 2, x + w / 2, y, hTop, hBot);
  },

  /** 正面の面に、画像（の一部）を貼る（2D）。GPU では、glQuad(img, ...P.front(…)) で済む */
  board(g, img, x0, x1, y, hTop, hBot = 0, part) {
    this.slope(g, img, x0, x1, y, hTop, y, hBot, part);
  },

  /**
   * 左右の辺が奥行きの向きに並ぶ面（正面の板・斜めの屋根）に、画像（の一部）を貼る（2D）。上の辺は (yA, hA)、下の辺は (yB, hB)。
   *   横の帯に分けて、帯ごとに「まん中の線」に合わせてかたむける（projectParts と同じ）。ずれは半ピクセルまで。
   *   帯の境目は、画面の画素にそろえる（すき間も、二重も出ない。透ける絵でも、筋が出ない）
   */
  slope(g, img, x0, x1, yA, hA, yB, hB, { sx = 0, sy = 0, sw = img.width, sh = img.height } = {}) {
    const A = this.ground(this.tx, yA, hA), B = this.ground(this.tx, yB, hB);
    if (A.z <= 1 || B.z <= 1 || !(B.y > A.y)) return;
    // 横：画面に入っている所だけ
    const seen = (this.SX + 4) / Math.min(A.s, B.s);
    const l = Math.max(x0, this.tx - seen), r = Math.min(x1, this.tx + seen);
    if (!(r > l)) return;
    const u = sx + ((l - x0) / (x1 - x0)) * sw, uw = ((r - l) / (x1 - x0)) * sw;
    const mid = (l + r) / 2 - this.tx, w = r - l;
    const base = g.getTransform();
    const up = base.d > 0 && !base.b && !base.c ? base : { d: 1, f: 0 };
    const n = Math.min(64, Math.max(1, Math.ceil((w * Math.abs(A.s - B.s)) / 1.6), Math.ceil((B.y - A.y) / 48)));
    // 画面の高さ q の、面の上での位置 t（0 上の辺 〜 1 下の辺）と、大きさ s
    const cA = ((this.SY - A.y) * A.z) / this.F, cB = ((this.SY - B.y) * B.z) / this.F;
    const at = (q) => {
      const k = (this.SY - q) / this.F;
      const t = (k * A.z - cA) / (cB - cA - k * (B.z - A.z));
      return { t, s: this.F / (A.z + (B.z - A.z) * t) };
    };
    const p0 = A.y * up.d + up.f, p1 = B.y * up.d + up.f;
    let q = A.y, a = { t: 0, s: A.s };
    for (let k = 1; k <= n; k++) {
      const nq = k === n ? B.y : (Math.round(p0 + ((p1 - p0) * k) / n) - up.f) / up.d;
      if (!(nq > q)) continue;
      const b = k === n ? { t: 1, s: B.s } : at(nq);
      const vh = (b.t - a.t) * sh;
      if (vh > 0.001) {
        const ax = (w * (a.s + b.s)) / 2 / uw;
        g.setTransform(base);
        g.transform(ax, 0, (mid * (b.s - a.s)) / vh, (nq - q) / vh, this.SX + mid * a.s - (ax * uw) / 2, q);
        g.drawImage(img, u, sy + a.t * sh, uw, vh, 0, 0, uw, vh);
      }
      q = nq; a = b;
    }
    g.setTransform(base);
  },

  /** 画像の一部（sx, sy, sw, sh）を、画面の平行四辺形（左上 p0・右上 p1・左下 p2）に貼る */
  quad(g, img, sx, sy, sw, sh, p0, p1, p2) {
    g.save();
    g.transform((p1.x - p0.x) / sw, (p1.y - p0.y) / sw, (p2.x - p0.x) / sh, (p2.y - p0.y) / sh, p0.x, p0.y);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    g.restore();
  }
};
