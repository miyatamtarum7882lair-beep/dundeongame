// File: src/ui/academyParts.js
// サキュバス学園の子の HUD の演出（ui/academyFx.js と、子ごとの ui/*Fx.js）で、みんなが使う小さな部品。
//   体の部分（胸・お尻・足・唇）は、まずコードで描いた仮の絵（docs/academy/design.md の 3）。画像が届いたら、差し替える。
//   大きさの目安：濃さの管が、約 13cm（管の高さ 170 のとき、1cm ≒ 13）。
export const SKIN = { light: '#fff0ea', mid: '#ffd9cf', shade: '#f7b3b0', deep: '#e58a96', line: 'rgba(200, 96, 120, 0.55)' };
export const PINK = { hot: '#ff2d86', main: '#ff6fb5', soft: '#ffb3d9', pale: '#ffe4f2', ink: '#c2185b' };
export const NODE_BLUE = '#7ff0ff';

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const easeOut = (k) => 1 - (1 - clamp01(k)) ** 3;
export const easeInOut = (k) => { const x = clamp01(k); return x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2; };
/** 0 → 1 → 0（山なり） */
export const hill = (k) => Math.sin(Math.PI * clamp01(k));
/** ぷるんと戻る（1 から始まって 0 へ。少し行きすぎる） */
export const wobble = (k, freq = 3) => { const x = clamp01(k); return Math.cos(x * Math.PI * freq) * (1 - x) ** 2; };

/** 色に、透明度を付ける（#rrggbb → rgba） */
export function rgba(hex, a = 1) {
  const h = String(hex ?? '#ff6fb5').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  if (!Number.isFinite(n)) return `rgba(255, 111, 181, ${a})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** ハートの道（塗り・線は、呼ぶ側で） */
export function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.9);
  g.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.15, x, y - s * 0.4);
  g.bezierCurveTo(x + s * 0.8, y - s * 1.15, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
  g.closePath();
}

export function heart(g, x, y, s, color = PINK.main) {
  heartPath(g, x, y, s);
  g.fillStyle = color;
  g.fill();
}

/** 雫（しずく）：ang の向きへ飛んでいる。r：ふくらみの半径 */
export function drop(g, x, y, r, ang = Math.PI / 2, color = '#fff6fb', rim = 'rgba(255, 111, 181, 0.7)') {
  g.save();
  g.translate(x, y);
  g.rotate(ang - Math.PI / 2);
  g.beginPath();
  g.moveTo(0, -r * 2.1);
  g.bezierCurveTo(r * 0.35, -r * 1.1, r, -r * 0.5, r, 0.1 * r);
  g.arc(0, 0.1 * r, r, 0, Math.PI);
  g.bezierCurveTo(-r, -r * 0.5, -r * 0.35, -r * 1.1, 0, -r * 2.1);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = rim;
  g.stroke();
  g.fillStyle = 'rgba(255, 255, 255, 0.9)';
  g.beginPath();
  g.arc(-r * 0.3, -r * 0.1, r * 0.28, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** やわらかい丸み（胸・お尻）：左上から光が当たる、ぷにっとした球 */
export function softBall(g, x, y, r, { light = SKIN.light, mid = SKIN.mid, shade = SKIN.shade, deep = SKIN.deep, rim = null, alpha = 1 } = {}) {
  g.save();
  g.globalAlpha *= alpha;
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.42, r * 0.08, x, y, r * 1.02);
  gr.addColorStop(0, light);
  gr.addColorStop(0.45, mid);
  gr.addColorStop(0.86, shade);
  gr.addColorStop(1, deep);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  if (rim) {
    g.lineWidth = 1.6;
    g.strokeStyle = rim;
    g.stroke();
  }
  // つや
  g.fillStyle = 'rgba(255, 255, 255, 0.5)';
  g.beginPath();
  g.ellipse(x - r * 0.36, y - r * 0.46, r * 0.24, r * 0.13, -0.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/**
 * 管は、体（胸・お尻）の手前に立つ：管と、その口金のところだけ、描かないようにする（濃さのゲージは、乗られていても読める）。
 *   g.save() のあとに呼んで、体を描いたら g.restore()
 */
export function tubeCutout(g, tube, join = null, m = 3) {
  if (!tube) return;
  const tb = tube.y + tube.h + 2;                       // 管の底
  const jb = Math.max(tb, (join?.y ?? tb) + 9);          // 口金と、枝管の合わさる所
  g.beginPath();
  g.rect(-4000, -4000, 8000, 8000);
  g.roundRect(tube.x - m, tube.y - 10, tube.w + m * 2, tb - tube.y + 10, [tube.w / 2 + m, tube.w / 2 + m, 4, 4]);
  if (jb > tb) g.roundRect(tube.x + tube.w / 2 - 10, tb, 20, jb - tb, [0, 0, 8, 8]);
  g.clip('evenodd');
}

/** 2 次ベジェの上の点（k：0〜1） */
export function quadAt(p0, p1, p2, k) {
  const u = 1 - k;
  return { x: u * u * p0.x + 2 * u * k * p1.x + k * k * p2.x, y: u * u * p0.y + 2 * u * k * p1.y + k * k * p2.y };
}

/** 管の上の右に積む札（「腰振り（あと 3）」など）。ほかの札（おあずけの札・もみほぐし）と同じ形 */
export function pill(g, { left, y, text, color = PINK.main, font = 'sans-serif' }) {
  if (left == null || y == null || !text) return;
  g.save();
  g.font = `bold 11px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(text).width + 16;
  g.fillStyle = 'rgba(40, 8, 30, 0.88)';
  g.beginPath();
  g.roundRect(left, y - 9, w, 18, 9);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = '#ffe4f2';
  g.fillText(text, left + w / 2, y + 1);
  g.restore();
}

/** 点の列（折れ線）の、はじめから k（0〜1）のぶんだけを描く。最後の点（筆先）を返す */
export function strokePartial(g, pts, k) {
  if (!pts?.length) return null;
  const n = Math.max(1, (pts.length - 1) * clamp01(k));
  const full = Math.floor(n);
  const f = n - full;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= full; i++) g.lineTo(pts[i].x, pts[i].y);
  let tip = pts[Math.min(full, pts.length - 1)];
  if (full < pts.length - 1 && f > 0) {
    const a = pts[full];
    const b = pts[full + 1];
    tip = { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) };
    g.lineTo(tip.x, tip.y);
  }
  g.stroke();
  return tip;
}

/** 3 次ベジェを、点の列に */
export function bezierPts(p0, p1, p2, p3, n = 12) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      x: u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      y: u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
    });
  }
  return out;
}

/** 飛ぶ粒（雫・ハート）の入れもの：{ x, y, vx, vy, g（重力）, life, age, kind, size, color } */
export class Bits {
  constructor() {
    this.list = [];
  }

  add(b) {
    this.list.push({ age: 0, life: 1, g: 0, size: 3, kind: 'heart', color: PINK.main, delay: 0, ...b });
  }

  clear() {
    this.list.length = 0;
  }

  get length() {
    return this.list.length;
  }

  update(dt) {
    for (const b of this.list) {
      if (b.delay > 0) { b.delay -= dt; continue; }
      b.age += dt;
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.list = this.list.filter((b) => b.age < b.life);
  }

  draw(g) {
    for (const b of this.list) {
      if (b.delay > 0) continue;
      const k = b.age / b.life;
      g.save();
      g.globalAlpha *= Math.min(1, (1 - k) / 0.35);
      if (b.kind === 'drop') drop(g, b.x, b.y, b.size, Math.atan2(b.vy, b.vx), b.color);
      else if (b.kind === 'dot') { g.fillStyle = b.color; g.shadowColor = b.color; g.shadowBlur = 6; g.beginPath(); g.arc(b.x, b.y, b.size * (1 - 0.4 * k), 0, Math.PI * 2); g.fill(); }
      else heart(g, b.x, b.y, b.size * (1 - 0.3 * k), b.color);
      g.restore();
    }
  }
}

/**
 * 胸のゆれ（2026-12-19。参考の動画から）：体の動きに、少し遅れてついてくる。止まったあとも、たぷん、と 1〜2 回ゆれて落ちつく。
 *   左右で、ばねの固さを少し変える（そろいすぎない）。速く動いているあいだは、進む向きに少しのびて、止まるところで平たくつぶれる。
 *   2026-12-22：重みを足した。重力で常に少し下にぶら下がり、落ちるのは速く・戻るのは遅い（非対称なばね）。下へ沈んだぶんは、強く平たくなる。
 *   使い方：update(dt) で tick(dt)。draw で follow(左の y, 丸みの半径, 右の y) → [左, 右] の { dy, sx, sy }（胸のまん中を中心に、ずらして・のばす）
 *   kick(v)：どん、と乗った・寄せた瞬間（下向きの速さを足す）。同じコマに何度 follow しても、進むのは 1 回だけ
 */
const SAG = 0.04;      // 重力でぶら下がる量（丸みの半径の割合。静止すると、目標より SAG×R だけ下に沈む）
const FALL_C = 0.72;   // 落ちる向きの減衰の倍率（弱い：速く落ちる）
const RISE_C = 1.38;   // 戻る向きの減衰の倍率（強い：ゆっくり持ち直す）
const LOW_K = 0.88;    // 下へ行きすぎた所での、持ち直す力の倍率（弱い：行きすぎは下で大きい）
export class Jiggle {
  constructor({ k = 80, c = 3.6, spread = 0.22 } = {}) {   // 2026-12-22：もっと柔らかく（減衰比 約 0.2。行きすぎが 2〜3 回見える）
    this.k = k;
    this.c = c;
    this.spread = spread;
    this.reset();
  }

  reset() {
    this.s = [{ f: null, v: 0 }, { f: null, v: 0 }];
    this.dt = 0;
    this.out = [{ dy: 0, sx: 1, sy: 1 }, { dy: 0, sx: 1, sy: 1 }];
  }

  tick(dt) {
    if (dt > 0) this.dt = Math.min(0.1, this.dt + dt);
  }

  kick(v, side = 0) {
    for (let i = 0; i < 2; i++) if (!side || (side < 0 ? i === 0 : i === 1)) this.s[i].v += v * (i ? 1.08 : 0.94);
  }

  follow(yL, R = 40, yR = yL) {
    const ys = [yL, yR];
    const dt = this.dt;
    this.dt = 0;
    for (let i = 0; i < 2; i++) {
      const s = this.s[i];
      const y = ys[i];
      if (s.f == null || !Number.isFinite(s.f) || Math.abs(y - s.f) > R * 1.6) { s.f = y; s.v = 0; }   // はじめ・急に場所が変わった：その場から
      if (dt > 0) {
        const k = this.k * (1 + (i ? this.spread : -this.spread));
        const grav = SAG * R * k;   // 2026-12-22：重力（下向きの加速度）。静止すると、目標より少し下にぶら下がる
        const n = Math.max(1, Math.ceil(dt / 0.012));
        const h = dt / n;
        for (let j = 0; j < n; j++) {
          // 2026-12-22：非対称なばね。落ちるほうは減衰を弱く（速く落ちて、下で大きく行きすぎる）、戻るほうは強く（ゆっくり持ち直す）
          const cc = this.c * (s.v > 0 ? FALL_C : RISE_C);
          const kk = s.f > y ? k * LOW_K : k;
          s.v += (kk * (y - s.f) - cc * s.v + grav) * h;
          s.f += s.v * h;
        }
      }
      const lim = R * 0.30;
      const dy = Math.max(-lim, Math.min(lim, s.f - y));
      const stretch = Math.max(-0.13, Math.min(0.13, s.v / (R * 6.5)));   // 速さで、縦にのびる（2026-12-22：強く）
      const sq = dy / R;
      const squash = sq > 0 ? Math.min(0.16, sq * 1.1) : Math.max(-0.08, sq * 0.8);   // 2026-12-22：下へ沈んだぶんは、強く平たく（体積が下に集まる）。上は今までどおり
      this.out[i] = { dy, sx: 1 - Math.abs(stretch) * 0.6 + squash, sy: 1 + Math.abs(stretch) - squash };
    }
    return this.out;
  }
}

/**
 * くり返しの波（2026-12-20。参考motion の GIF を、コマごとに測った形）。u：何往復目か（小数）。
 *   返す値：-1（持ち上げた）〜 +1（押しつけた）。サインの波ではなく、ゆっくり押しつけて、下で止まり、すっと持ち上げて、上で止まる
 *   （測った 1 往復 30 コマ：押しつけ 11・下で止まる 6・持ち上げ 8・上で止まる 5）
 */
export function strokeWave(u, shape = null) {
  u -= Math.floor(u);
  const ss = (x) => x * x * (3 - 2 * x);
  if (shape) {
    // 2026-12-20（13）：参考用です の動画 8 本を、1 秒 30 コマ・ます目ごとに測った形（STROKE_SHAPES）
    const S = STROKE_SHAPES[shape] ?? STROKE_SHAPES.ref;
    const a = S.down, b = a + S.bottom, c = b + S.up;
    if (u < a) { const x = u / a; return -1 + 2 * S.land * (S.drop ? x * x * x * (x * (x * 6 - 15) + 10) : ss(x)); }          // 下ろす（drop：だんだん速く、すとん。2026-12-23：x^2 は底への角（速度の段差）でカクつくので、両端なめらかな5次へ）
    if (u < b) return 2 * (S.land + (1 - S.land) * ss((u - a) / S.bottom)) - 1;                  // 下で止まる（そのあいだ、じわっと、もう少し沈む）
    if (u < c) return 1 - 2 * ss((u - b) / S.up);                                                // 持ち上げる
    return -1;                                                                                   // 上で止まる
  }
  if (u < 0.37) return -1 + 2 * ss(u / 0.37);
  if (u < 0.57) return 1;
  if (u < 0.83) return 1 - 2 * ss((u - 0.57) / 0.26);
  return -1;
}

/**
 * 胸のリズムの形（2026-12-20（13）。参考用です の動画 8 本・24 場面を測った。docs/fx/drain-cue-prompts.md の 1）。1 往復を 1 として、
 *   down：下ろす・bottom：下で止まる（押しつけている。管の先が、谷間の上にのぞく）・up：持ち上げる・残り：上で止まる（先は、谷間に沈む）
 *   land：下ろしきった瞬間の深さ（1 より小さいと、止まっているあいだに、じわっと、残りを沈む）・drop：下ろすとき、だんだん速く（すとん、と落とす）
 *   測った形は、どれも、動いている時間（下ろす ＋ 持ち上げる）が 4 割ほどで、止まっている時間のほうが長い。型は 2 つ：
 *     press（押しつける型。ふたりの組・吸う場面）：すとんと下ろして、下で長く押しつける
 *     lift（持ち上げる型。ひとりで、こすり上げる場面）：上で長く止まって、下は短い
 *     ref：ぜんぶの、まん中
 */
export const STROKE_SHAPES = {
  // 2026-12-23（再読）：参考の本編は、止まっている時間のほうが、ずっと長い。下で止まる（press・ref は bottom、lift は上の残り）を広げた
  ref: { down: 0.18, bottom: 0.36, up: 0.2, land: 0.9, drop: false },
  press: { down: 0.12, bottom: 0.46, up: 0.2, land: 0.84, drop: true },
  lift: { down: 0.18, bottom: 0.14, up: 0.2, land: 1, drop: false }
};

/**
 * 胸の、ずっと続くリズム（参考の動きは、どれも 1 往復 0.8〜1.2 秒の、一定のくり返し。右は、左より 1〜2 割おくれる）。
 *   tick(dt, on, speed)：on のあいだ、ふり幅が 1 へ（やめると 0 へ、なめらかに）。at(side)：-1 左・1 右の、いまの波（-1〜1 × ふり幅）
 */
export class Stroke {
  constructor({ period = 1.0, lag = 0.14, shape = null, ampLag = 1 } = {}) {
    this.period = period;
    this.lag = lag;
    this.ampLag = ampLag;   // 2026-12-23：遅れる側（右）の振れ幅の倍率。参考の「かわりばんこ」は、相方が 6〜7 割で追随する（完全交互にしない）
    this.shape = shape;   // 波の形（STROKE_SHAPES の名前。無ければ、参考motion の GIF から測った、もとの形）
    this.ph = 0;
    this.a = 0;
  }

  tick(dt, on = true, speed = 1) {
    if (!(dt > 0)) return;
    this.ph = (this.ph + (dt * speed) / this.period) % 1000;
    this.a = clamp01(this.a + (on ? 1.6 : -3) * dt);
  }

  at(side = -1) {
    return strokeWave(this.ph - (side > 0 ? this.lag : 0), this.shape) * (side > 0 ? this.ampLag : 1) * this.a * this.a * (3 - 2 * this.a);
  }

  /** delaySec 秒だけ遅れた波（2026-12-25：一枚絵の帯変形で、中心から離れた肌が遅れてついてくるのを、位相をずらして評価する） */
  atDelayed(side = -1, delaySec = 0) {
    const dPh = this.period > 0 ? delaySec / this.period : 0;
    return strokeWave(this.ph - (side > 0 ? this.lag : 0) - dPh, this.shape) * (side > 0 ? this.ampLag : 1) * this.a * this.a * (3 - 2 * this.a);
  }

  /** 下で止まっているあいだの、沈みぐあい 0〜1（2026-12-20（14））：下ろしきった瞬間 0 → 止まりの終わり 1 → 持ち上げはじめると、すぐ 0 へ。形（shape）が無ければ 0 */
  deep(side = -1) {
    const S = this.shape ? STROKE_SHAPES[this.shape] ?? STROKE_SHAPES.ref : null;
    if (!S) return 0;
    let u = this.ph - (side > 0 ? this.lag : 0);
    u -= Math.floor(u);
    const a = S.down, b = a + S.bottom;
    const k = u < a ? 0 : u < b ? (u - a) / S.bottom : Math.max(0, 1 - (u - b) / (S.up * 0.4));
    return k * k * (3 - 2 * k) * this.a;
  }

  /** この tick で、下ろしきった（+1）・上がりきった（-1）・どちらでもない（0）。形（shape）が無ければ 0。prev：tick の前の ph */
  landed(side, prev) {
    const S = this.shape ? STROKE_SHAPES[this.shape] ?? STROKE_SHAPES.ref : null;
    if (!S || this.a < 0.5) return 0;
    const off = side > 0 ? this.lag : 0;
    const f = (x) => x - Math.floor(x);
    const u0 = f(prev - off), u1 = f(this.ph - off);
    const cross = (t) => (u0 <= u1 ? u0 < t && u1 >= t : u0 < t || u1 >= t);
    if (cross(S.down)) return 1;
    if (cross(S.down + S.bottom + S.up)) return -1;
    return 0;
  }
}

/**
 * 胸の動き、ひとまとめ（2026-12-20）：続くリズム（Stroke）と、遅れてついてくるゆれ（Jiggle）。胸の演出は、これを 1 つ持つ。
 *   tick(dt, on, speed)：毎コマ。on のあいだ、リズムが続く／kick(v, side)：当たった瞬間の、はずみ／wave(side)：いまの波 -1〜1
 *   follow(yL, R, yR, ampL, ampR)：左右の胸の、目ざす高さ（リズムを足す前）と、リズムの幅 → 左右それぞれ
 *     { dy：目ざす高さに足す量（リズム ＋ 遅れ）・lag：そのうち、遅れのぶん（つやを遅らせるのに使う）・sx・sy：伸び縮み・wave：いまの波 }
 */
const LAND_KICK = 6;   // 下ろしきった瞬間のはずみ（リズムの幅 1px あたりの速さ px/秒）
const LIFT_KICK = 3;   // 上がりきった瞬間
const SINK_KICK = 46;        // 止めた瞬間の沈み（速さ px/秒。すとんと沈んで、小さく弾んで静まる）
const SWELL_PERIOD = 2.4;    // 待機中の、重いうねりの周期（秒）
const SWELL_AMP = 0.02;      // うねりの振幅（丸みの半径の割合）
const SWELL_LAG = 0.7;       // うねりで、右が左に遅れる量（秒）
export class ChestSway {
  constructor({ period = 1.0, lag = 0.14, k = 80, c = 3.6, spread = 0.22, shape = null, ampLag = 1 } = {}) {
    this.stroke = new Stroke({ period, lag, shape, ampLag });
    this.jig = new Jiggle({ k, c, spread });
    this.swellT = 0;     // うねりの時計（秒）
    this.swellA = 0;     // うねりの強さ 0〜1（挟んでいるあいだに、じわっと出る）
    this.wasOn = false;  // 前のコマの on（止めた瞬間の沈みに使う）
  }

  tick(dt, on = true, speed = 1) {
    this.jig.tick(dt);
    // 2026-12-22：止めた瞬間に、すとんと沈む（重み）。待機中のうねりも、ここで進める（挟んでいるあいだだけ、じわっと出る）
    if (dt > 0) {
      if (this.wasOn && !on) this.jig.kick(SINK_KICK);
      this.wasOn = on;
      this.swellA = Math.max(0, Math.min(1, this.swellA + (on ? dt * 1.4 : -dt * 2.2)));
      if (on || this.swellA > 0.001) this.swellT += dt;
    }
    const prev = this.stroke.ph;
    this.stroke.tick(dt, on, speed);
    // 2026-12-20（14）：すとん、と下ろしきった瞬間に、たぷん（下へ、はずむ）。上がりきった瞬間に、小さく、ふるん（測った動きは、止まっているあいだも、少し揺れている）
    if (dt > 0 && this.amp) {
      for (const side of [-1, 1]) {
        const hit = this.stroke.landed(side, prev);
        if (hit) this.jig.kick((hit > 0 ? LAND_KICK : -LIFT_KICK) * this.amp[side > 0 ? 1 : 0], side);
      }
    }
  }

  kick(v, side = 0) {
    this.jig.kick(v, side);
  }

  wave(side = -1) {
    return this.stroke.at(side);
  }

  /** delaySec 秒だけ遅れた波（帯変形の摩擦遅れ用。Stroke.atDelayed への素通し） */
  waveLag(side = -1, delaySec = 0) {
    return this.stroke.atDelayed(side, delaySec);
  }

  follow(yL, R = 40, yR = yL, ampL = 0, ampR = ampL) {
    const w = [this.stroke.at(-1), this.stroke.at(1)];
    const s = [w[0] * ampL, w[1] * ampR];
    this.amp = [Math.abs(ampL), Math.abs(ampR)];   // はずみの大きさ（tick が使う）
    const dp = [ampL ? this.stroke.deep(-1) : 0, ampR ? this.stroke.deep(1) : 0];
    const J = this.jig.follow(yL + s[0], R, yR + s[1]);
    // 2026-12-22：待機中の、重いうねり（低周波・左右で位相ずれ）。dy と lag の両方に同量を足す（dy ＝ リズム ＋ 遅れ、の関係を保つ）
    const uw = (Math.PI * 2) / SWELL_PERIOD;
    const sw = (i) => (this.swellA > 0.001 ? this.swellA * R * SWELL_AMP * Math.sin(this.swellT * uw - i * SWELL_LAG * uw) : 0);
    // 2026-12-20（13）：押しつけた拍で、横に広がって、少し平たく・持ち上げた拍で、細く、縦に（測った幅の変わり方：±1.5〜4%）。リズムの幅が 0 なら、変えない
    return [0, 1].map((i) => { const q = s[i] ? w[i] : 0; const u = sw(i); return { dy: J[i].dy + s[i] + u, lag: J[i].dy + u, sx: J[i].sx * (1 + 0.05 * q), sy: J[i].sy * (1 - 0.04 * q), wave: w[i], deep: dp[i] }; });   // 2026-12-22：幅・高さの変わり方を倍に（縦に伸びたら横に細く、潰れたら横に広がる）
  }
}

/**
 * 肌のつや、2 つめ（参考の動画から）：大きいつやの下に、小さく強い点と、下のふちの、やわらかい照り返し。
 *   いまある大きいつや（左上の楕円）に重ねて描く。side：-1 左・1 右
 */
export function skinGloss(g, bx, by, R, { side = -1, alpha = 1, tint = '#ffffff' } = {}) {
  g.save();
  g.globalAlpha *= alpha;
  // 小さく強い点（大きいつやの、すぐ右下）
  g.fillStyle = rgba(tint, 0.9);
  g.beginPath();
  g.ellipse(bx - R * 0.12, by - R * 0.3, R * 0.07, R * 0.045, -0.5, 0, Math.PI * 2);
  g.fill();
  // 広く、うすい光（丸みの上半分。張りのある肌）
  const gr = g.createRadialGradient(bx - R * 0.28, by - R * 0.46, R * 0.04, bx - R * 0.28, by - R * 0.46, R * 0.62);
  gr.addColorStop(0, rgba(tint, 0.26));
  gr.addColorStop(1, rgba(tint, 0));
  g.fillStyle = gr;
  g.beginPath();
  g.arc(bx - R * 0.28, by - R * 0.46, R * 0.62, 0, Math.PI * 2);
  g.fill();
  // 下のふちの照り返し（外がわ寄り）
  g.strokeStyle = rgba(tint, 0.2);
  g.lineWidth = Math.max(1.2, R * 0.05);
  g.lineCap = 'round';
  g.beginPath();
  g.arc(bx, by, R * 0.86, side < 0 ? Math.PI * 0.55 : Math.PI * 0.18, side < 0 ? Math.PI * 0.82 : Math.PI * 0.45);
  g.stroke();
  g.restore();
}
