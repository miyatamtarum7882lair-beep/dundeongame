// File: src/ui/perspective.js
// 遠近のある見下ろし（2026-12-02。balance.render.persp）。カメラは主人公の南（手前）の上にあり、北（奥）を見下ろす（向きは変わらない）。
//   座標は「寄っていない画面の座標」（ワールド − カメラ。battleFx.toScreenRaw と同じ）。高さ h は上向き
//   ground(x, y, h) → 画面の点と、その奥行きの大きさ s（近いほど大きい）
//   fromScreen(sx, sy) → 床（h = 0）の点。マウスのマス・絵の位置に使う
//   projectGround：真上から描いた床の絵を、画面の 1 行ずつに引き伸ばして貼る（遠近の床）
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
    this.near = cfg.behind ?? 3;
    this.far = cfg.ahead ?? 12;
  },

  /** 点 → 画面（x, y, 大きさ s, 奥行き z） */
  ground(x, y, h = 0) {
    const vx = x - this.tx;
    const vy = y - this.ty - this.D;
    const vz = h - this.H - (this.th ?? 0);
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
    if (dz >= -1e-6) return null;
    // h：高さ h の面との交点（2026-12-03：台の上のマスを選ぶ）
    const t = -(this.H + (this.th ?? 0) - h) / dz;
    if (t <= 0) return null;
    return { x: this.tx + dx * t, y: this.ty + this.D + dy * t };
  },

  /** その奥行き（床の y）の大きさ */
  scaleAtY(y) {
    return this.ground(this.tx, y).s;
  },

  /** 見る先での「奥へ 1 進むと、画面で上へいくつ」÷「大きさ」：足もとからの高さを、ワールドの北への量に直す倍率 */
  heightK() {
    const p0 = this.ground(this.tx, this.ty);
    const p1 = this.ground(this.tx, this.ty - 1);
    return (p0.y - p1.y) / p0.s;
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
   *   奥の端（far）から手前の端まで、画面の 1 行ずつ
   */
  projectGround(g, src, ox, oy, k, lw, lh, { fade = null } = {}) {
    const top = this.ground(this.tx, this.ty - this.far * this.T).y;
    const yStart = Math.max(0, Math.floor(top));
    for (let sy = yStart; sy < lh; sy++) {
      const p0 = this.fromScreen(this.SX, sy);
      const p1 = this.fromScreen(this.SX, sy + 1);
      if (!p0 || !p1) continue;
      const s = this.scaleAtY((p0.y + p1.y) / 2);
      const rx0 = this.tx + (0 - this.SX) / s;
      const rw = lw / s;
      const sx0 = (rx0 - ox) * k;
      const syy = (p0.y - oy) * k;
      const sh = Math.max(0.5, (p1.y - p0.y) * k);
      if (syy + sh < 0 || syy > src.height) continue;
      g.drawImage(src, sx0, syy, rw * k, sh, 0, sy, lw, 1);
    }
    if (fade) {
      // 奥ほど暗い（遠くの闇）
      const gr = g.createLinearGradient(0, yStart, 0, yStart + (lh - yStart) * 0.55);
      gr.addColorStop(0, fade);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, lw, yStart + (lh - yStart) * 0.55);
      g.fillStyle = fade.replace(/[\d.]+\)$/, '1)');
      g.fillRect(0, 0, lw, yStart);
    }
  },

  /** 画像の一部（sx, sy, sw, sh）を、画面の平行四辺形（左上 p0・右上 p1・左下 p2）に貼る */
  quad(g, img, sx, sy, sw, sh, p0, p1, p2) {
    g.save();
    g.transform((p1.x - p0.x) / sw, (p1.y - p0.y) / sw, (p2.x - p0.x) / sh, (p2.y - p0.y) / sh, p0.x, p0.y);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    g.restore();
  }
};
