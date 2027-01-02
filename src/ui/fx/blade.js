// File: src/ui/fx/blade.js
// 主人公の刃（2026-12-31）：縁取りのある三日月を、ドットで描く。前は、薄い半透明の弧だった（女の子の技の弧は、いまも particles.js の drawSlash）
//   ・sweep 秒で、振りはじめから刃先まで走る → 当たった瞬間（ヒットストップ）に、いちばん大きい形で止まる → fade 秒で、内側と振りはじめから、筋と点に崩れて消える（透かして消さない）
//   ・コマは fps 枚で刻む（ドット絵のコマに合わせる）。絵は、使うときに 1 コマずつ作って、覚えておく
//   色と形は data/bladeLooks.js・時間は data/balance/view.js の render.blade
import { B } from '../../data/balance.js';
import { BLADE_COLORS, BLADE_SHAPES, PIERCE } from '../../data/bladeLooks.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** 決まった乱れ（0〜1）：同じ筋は、どのコマでも同じ所から崩れる */
const noise = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/** 刃の一生の秒 */
export const bladeLife = () => { const T = B.render.blade; return T.sweep + T.hold + T.fade; };

/** その秒の、刃の姿：head どこまで走ったか（0〜1）・gone どれだけ崩れたか（0〜1） */
export function bladeAt(sec) {
  const T = B.render.blade, t = Math.floor(sec * T.fps + 1e-3) / T.fps, run = Math.floor(sec * T.fps * 2 + 1e-3) / (T.fps * 2);   // 走るあいだは、倍の細かさ
  return { head: clamp01(0.42 + (0.58 * run) / T.sweep), gone: clamp01((t - T.sweep - T.hold) / T.fade) };
}

/** 弧の中での場所 → 色の番号（0 は、何も無い）。s 振りはじめ 0〜刃先 1・e 外のふち 0〜内 1・bx, by ドットの場所 */
function ink(s, e, gone, bx, by) {
  const d = BAYER[(by & 3) * 4 + (bx & 3)];
  gone = Math.max(gone, 0.62 * (1 - s / 0.42));   // 振りはじめのほうは、出たときから、筋になっている
  if (gone > 0) {   // 崩れる順：振りはじめ・内側から。筋ごとに早い・遅いがある。外のふちの細い線が、さいごまで残る
    const streak = noise(Math.floor(e * 7), 3), grain = noise(Math.floor(e * 7), Math.floor(s * 26));
    const keep = 0.16 + (1 - e) * 0.42 + s * 0.2 + streak * 0.2 + (grain - 0.5) * 0.24 + (d - 0.5) * 0.16;
    if (keep < gone * 1.12) return 0;
  }
  const tone = e + (d - 0.5) * 0.14 + (1 - s) * 0.14 + (noise(Math.floor(e * 9), Math.floor(s * 5 + e * 3)) - 0.5) * 0.2;   // 刃の流れの筋
  return tone < 0.17 ? 1 : tone < 0.42 ? 2 : tone < 0.76 ? 3 : 4;
}

/**
 * 刃 1 コマの、ドット（色の番号 0〜5。5 は輪郭）。{ w, h, ox, oy, px }：ox, oy は、絵の左上から、中心までのドット
 *   spec：{ shape, face 'side' | 'up' | 'down', tilt 度（斜め）, flip 振る向きが逆か, size, len（突きの長さ） }・dot：1 ドットの大きさ（ワールドの px）
 */
export function bladePixels(spec, { head, gone }, dot = B.render.blade.dot) {
  const pierce = spec.shape === 'pierce', S = BLADE_SHAPES[spec.shape], k = (spec.size ?? 1) / dot;
  const flat = spec.face !== 'side';
  const rx = pierce ? 0 : (flat ? S.rxUp : S.rx) * k, ry = pierce ? 0 : (flat ? (spec.face === 'up' ? S.ryUp : S.ryDown) : S.ry) * k;
  const len = pierce ? spec.len / dot : 0, half = Math.ceil(pierce ? len + 4 : Math.max(rx, ry) + 3), w = half * 2 + 1, h = w;
  const px = new Uint8Array(w * h);
  const aim = ((spec.face === 'up' ? -90 : spec.face === 'down' ? 90 : 0) + (spec.tilt ?? 0)) * RAD;
  if (pierce) {
    const T = (PIERCE.thick * k) / 2, c = Math.cos(aim), n = Math.sin(aim);
    for (let y = -half; y <= half; y++) for (let x = -half; x <= half; x++) {
      const u = x * c + y * n, v = Math.abs(y * c - x * n), s = u / len;
      if (s < 0 || s > head) continue;
      const wide = T * Math.min(1, (1 - s) * 3.2, (head - s) * 5 + 0.1) ** 0.8 * (0.25 + 0.75 * s);   // 刃先は、とがる。手もとは細い
      if (v > wide + 0.35) continue;
      px[(y + half) * w + x + half] = ink(s, clamp01(v / Math.max(0.6, wide)) * 0.85, gone, x + half, y + half);
    }
  } else {
    const dir = spec.flip ? -1 : 1, a0 = S.arc[0] * RAD * dir, span = (S.arc[1] - S.arc[0]) * RAD, T = S.thick * k, R = (rx + ry) / 2;
    const c = Math.cos(spec.face === 'side' ? aim : 0), n = Math.sin(spec.face === 'side' ? aim : 0);
    for (let y = -half; y <= half; y++) for (let x = -half; x <= half; x++) {
      const u = (x * c + y * n) / rx, v = (y * c - x * n) / ry, r = Math.hypot(u, v);
      if (r > 1.02 || r < 0.3) continue;
      let q = ((Math.atan2(v, u) - (spec.face === 'side' ? 0 : aim)) - a0) * dir;   // 振りはじめから、どれだけ回ったか
      q = ((q % TAU) + TAU) % TAU;
      const s = q / span;
      if (s > head) continue;
      const p = s < S.peak ? s / S.peak : (1 - s) / (1 - S.peak);   // 太さ：両端が細い
      const tip = clamp01((head - s) * span * R / (T * 0.9));   // 走っている途中の刃先は、とがらせる
      const wide = T * Math.sin((clamp01(p) * Math.PI) / 2) ** 0.85 * tip ** 0.6;
      const deep = (1 - r) * R;
      if (deep > wide || deep < -0.6) continue;
      px[(y + half) * w + x + half] = ink(s, clamp01(deep / Math.max(1, wide)), gone, x + half, y + half);
    }
  }
  if (gone < 0.5) outline(px, w, h);
  return { w, h, ox: half, oy: half, px };
}

/** 輪郭：色のある所の、すぐ外の 1 ドット（ひとりぼっちの点には付けない） */
function outline(px, w, h) {
  const src = px.slice(), solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[y * w + x] > 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (src[y * w + x]) continue;
    const n = solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1);
    if (n && solid(x - 1, y) + solid(x + 1, y) + solid(x, y - 1) + solid(x, y + 1) + solid(x - 1, y - 1) + solid(x + 1, y - 1) + solid(x - 1, y + 1) + solid(x + 1, y + 1) >= 2) px[y * w + x] = 5;
  }
}

const KEEP = 160, cells = new Map();
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** そのコマの絵（作って、覚えておく。古いものから忘れる） */
function cellOf(spec, at, colors) {
  const key = `${spec.shape}|${spec.face}|${spec.tilt ?? 0}|${spec.flip ? 1 : 0}|${spec.size ?? 1}|${spec.len ?? 0}|${colors[2]}|${at.head.toFixed(3)}|${at.gone.toFixed(3)}`;
  let c = cells.get(key);
  if (c) { cells.delete(key); cells.set(key, c); return c; }
  const { w, h, ox, oy, px } = bladePixels(spec, at);
  const img = new ImageData(w, h), d = img.data, tone = colors.map(rgb);
  for (let i = 0; i < px.length; i++) if (px[i]) { const t = tone[px[i] - 1], j = i * 4; d[j] = t[0]; d[j + 1] = t[1]; d[j + 2] = t[2]; d[j + 3] = 255; }
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d').putImageData(img, 0, 0);
  c = { canvas, ox, oy };
  cells.set(key, c);
  if (cells.size > KEEP) cells.delete(cells.keys().next().value);
  return c;
}

/**
 * 'blade' の知らせ → 描くもの（BattleFx.items）。view：画面での場所を知るもの（toScreen・scaleAt）
 *   奥へ振る刃と、ぐるりと回る刃の奥の半分は、体のうしろに（behind）
 */
export function bladeItems(e, view) {
  const S = BLADE_SHAPES[e.shape], pierce = e.shape === 'pierce', mirror = e.dx < 0, life = bladeLife();
  const base = { kind: 'blade', look: e.look, mirror, age: 0, life };
  if (pierce) {   // 手もとから、当たる所まで：画面で見た向きと長さ
    const a = view.toScreen(e.from.x, e.from.y), b = view.toScreen(e.x, e.y), k = view.scaleAt(e.from.x, e.from.y), { fist, pull, grip, from, tip } = PIERCE[e.dx ? 'side' : e.dy < 0 ? 'up' : 'down'];
    const x = Math.abs(b.x - a.x) / k + tip[0] - from[0], y = (b.y - a.y) / k + tip[1] - from[1], tilt = Math.round((Math.atan2(y, x) / RAD) / 5) * 5, c = Math.cos(tilt * RAD), n = Math.sin(tilt * RAD), hold = grip * Math.max(0.3, 1 - Math.abs(n) * 1.4);
    const len = Math.hypot(x, y) - Math.hypot(fist[0] - from[0], fist[1] - from[1]) + hold + PIERCE.over;
    return [{ ...base, cx: e.from.x, cy: e.from.y, shift: [fist[0] - c * hold, fist[1] - n * hold], pull, spec: { shape: 'pierce', face: 'side', tilt, size: e.size, len: Math.round(len / 8) * 8 } }];
  }
  const face = e.shape === 'whirl' || e.dx ? 'side' : e.dy < 0 ? 'up' : 'down';
  const at = { cx: e.from.x + (e.x - e.from.x) * S.at, cy: e.from.y + (e.y - e.from.y) * S.at };
  const spec = { shape: e.shape, face, tilt: face === 'side' && e.shape !== 'whirl' ? (e.dy * 90 * S.lean) | 0 : 0, flip: e.flip, size: e.size };
  if (e.shape === 'whirl' || (e.shape === 'great' && face === 'side')) {
    const split = Math.round(((S.split ?? 0) * S.ry * e.size) / B.render.blade.dot);
    return [{ ...base, ...at, spec, split, half: 'back', behind: true }, { ...base, ...at, spec, split, half: 'front' }];
  }
  return [{ ...base, ...at, spec, behind: face === 'up' }];
}

/** it：{ cx, cy, spec, look, mirror 左へ振るか, half 'back' | 'front' | null（ぐるりと回る刃の、体のうしろ・前。境目は、中心から split ドット下）, shift 出どころのずれ・pull 当たるまでの、出どころの引き } */
export function drawBlade(g, it) {
  const dot = B.render.blade.dot, at = bladeAt(it.age), c = cellOf(it.spec, at, BLADE_COLORS[it.look] ?? BLADE_COLORS.sword), back = 1 - Math.min(1, it.age / (B.heroSwing.hit - B.heroSwing.wind));
  const { canvas } = c, cut = c.oy + (it.split ?? 0), top = it.half === 'front' ? cut : 0, rows = it.half === 'back' ? cut : canvas.height - top;
  g.save();
  g.imageSmoothingEnabled = false;
  g.translate(it.cx, it.cy);
  if (it.mirror) g.scale(-1, 1);
  if (it.shift) g.translate(it.shift[0] + it.pull[0] * back, it.shift[1] + it.pull[1] * back);
  g.drawImage(canvas, 0, top, canvas.width, rows, -(c.ox + 0.5) * dot, (top - c.oy - 0.5) * dot, canvas.width * dot, rows * dot);
  g.restore();
}
