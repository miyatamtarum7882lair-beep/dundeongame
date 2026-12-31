// File: src/ui/eyeParts.js
// ドット絵の目を、画素の並びだけで調べる部品（2026-12-31。spriteLife.js から分けた）。まぶた（spriteLife.js）と、ひとみ（spriteGaze.js）が使う。ブラウザ無しで確かめられる

export const lumOf = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;

/** つながった画素のかたまり（8 方向）の一覧。画素の番号の並び */
export function groups(m, W, H) {
  const seen = new Uint8Array(W * H), out = [];
  for (let s = 0; s < W * H; s++) {
    if (!m[s] || seen[s]) continue;
    const list = [s]; seen[s] = 1;
    for (let q = 0; q < list.length; q++) {
      const x = list[q] % W, y = (list[q] / W) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; const i = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < H && m[i] && !seen[i]) { seen[i] = 1; list.push(i); } }
    }
    out.push(list);
  }
  return out;
}

/**
 * 目の枠の中を調べる。まぶた（spriteLife.js の lidPixels）と、ひとみ（spriteGaze.js）で使う。
 *   d：髪が緑のままの画素（形を見分ける）・dyed：髪の色を替えたあとの画素（色は、こちらから取る）・hair：clearHair の返すもの
 *   返す：X・Y・W・H（枠より 1 まわり大きい所）、data（その所の色）、eye（肌でも髪でもない画素）、main（そのうち、目）、top・bot・lx・rx（目の端）、
 *     lash（まつげの色）・limit（まつげとみなす明るさ）・cols（列ごと：{ x, a 上の端, b 下の端, t 上まつげの厚み, sure }）、isHair。目が小さすぎるときは null
 */
export function findEye(d, w, h, box, face, hair, dyed = null) {
  const hairAt = (x, y) => hair[y * w + x] === 1;
  const [x0, y0, x1, y1] = box;
  const X = Math.max(0, x0 - 1), Y = Math.max(0, y0 - 1), W = Math.min(w, x1 + 2) - X, H = Math.min(h, y1 + 2) - Y;
  const data = new Uint8ClampedArray(W * H * 4);
  const at = (x, y) => (y * w + x) * 4;
  const FL = lumOf(...face);
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[at(x, y) + 3] > 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = at(X + x, Y + y); for (let c = 0; c < 4; c++) data[(y * W + x) * 4 + c] = (dyed ?? d)[i + c]; }
  // 目の画素：肌でも髪でもなく、顔の輪郭（外の空きから 2 画素）でもない所
  const inner = innerHair(X, Y, W, H, hairAt);   // 緑の瞳（髪とつながっていない緑）は、目のうち
  const isHair = (x, y) => hairAt(x, y) && !inner[(y - Y) * W + x - X];
  const eye = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = X + x, py = Y + y;
    if (px < x0 || px > x1 || py < y0 || py > y1 || !solid(px, py) || isHair(px, py)) continue;
    if (!solid(px + 2, py) || !solid(px - 2, py)) continue;
    const i = at(px, py);
    if (!isFace(d[i], d[i + 1], d[i + 2], face, FL)) eye[y * W + x] = 1;
  }
  // まゆ・髪の影など、目とつながっていないものは、残す
  const main = biggest(eye, W, H);
  if (!main) return null;
  let top = H, bot = 0, lx = W, rx = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (main[y * W + x]) { top = Math.min(top, y); bot = Math.max(bot, y); lx = Math.min(lx, x); rx = Math.max(rx, x); }
  // 枠の下の端に、頬の色・手などが入っていることがある：目の高さは、横幅に合う所まで
  const wide = rx - lx + 1, tall = Math.round(wide * (wide >= 11 ? 0.9 : 1.2));
  if (bot - top + 1 > tall) { bot = top + tall - 1; for (let y = bot + 1; y < H; y++) for (let x = 0; x < W; x++) { main[y * W + x] = 0; eye[y * W + x] = 0; } }
  if (bot - top < 3 || rx - lx < 4) return null;
  const lum = (x, y) => lumOf(data[(y * W + x) * 4], data[(y * W + x) * 4 + 1], data[(y * W + x) * 4 + 2]);
  // まつげの色：目のいちばん暗い 1/4 の平均
  const dark = [];
  for (let i = 0; i < W * H; i++) if (main[i]) dark.push([lum(i % W, (i / W) | 0), i]);
  dark.sort((a, b) => a[0] - b[0]);
  const lash = [0, 0, 0]; const n = Math.max(1, dark.length >> 2);
  for (let q = 0; q < n; q++) for (let c = 0; c < 3; c++) lash[c] += data[dark[q][1] * 4 + c] / n;
  // 列ごとの、目の上の端 a・下の端 b・上まつげの厚み t（暗い画素が、上から続く数）
  const limit = lumOf(...lash) + 38, cols = [];
  for (let x = lx; x <= rx; x++) {
    let a = -1, b = -1; for (let y = top; y <= bot; y++) if (main[y * W + x]) { if (a < 0) a = y; b = y; }
    let r = a; while (r >= 0 && r < a + 5 && r <= b && lum(x, r) >= limit) r++;   // まつげの、はじめの濃い画素
    const sure = a >= 0 && r <= b && r < a + 5; if (sure) a = r;
    let t = 0; while (a >= 0 && a + t <= b && t < 4 && lum(x, a + t) < limit) t++;
    cols.push({ x, a, b, t, sure });
  }
  // まつげの上にある前髪の影（赤茶の段）は、目のうちに入れない（残す）。濃い画素の無い列は、となりの列の高さに合わせる
  for (const c of cols) if (!c.sure && c.a >= 0) { const n = cols.filter((q) => q.sure && Math.abs(q.x - c.x) <= 3).sort((p, q) => Math.abs(p.x - c.x) - Math.abs(q.x - c.x))[0]; if (n && n.a > c.a && n.a <= c.b) c.a = n.a; }
  return { X, Y, W, H, data, eye, main, top, bot, lx, rx, lash, limit, cols, isHair, solid };
}

/** 目の枠の中だけにある、髪の色の画素（髪とつながっていない。緑の瞳） */
function innerHair(X, Y, W, H, hairAt) {
  const m = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) m[i] = hairAt(X + (i % W), Y + ((i / W) | 0)) ? 1 : 0;
  const list = [];
  for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; if (m[i] && (!x || !y || x === W - 1 || y === H - 1)) { m[i] = 0; list.push(i); } }
  for (let q = 0; q < list.length; q++) { const x = list[q] % W, y = (list[q] / W) | 0; for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const i = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < H && m[i]) { m[i] = 0; list.push(i); } } }
  return m;
}

/** 顔の肌（ほほの赤み・少しの影も）か */
export function isFace(r, g, b, F, FL) {
  const L = lumOf(r, g, b);
  if (Math.abs(r - F[0]) + Math.abs(g - F[1]) + Math.abs(b - F[2]) < 42) return !(Math.min(r, g, b) > 236 && Math.max(r, g, b) - Math.min(r, g, b) < 9 && L > FL + 8);   // まっ白（白目・光）は、白い肌の子でも、目のうち
  return r >= g && r >= b && r - F[0] > -40 && Math.abs((g - b) - (F[1] - F[2])) < 30 && L > FL - 40;
}

/** 目のまわり（枠の外の 3 画素）の、肌の色の平均。取れなければ、顔の色。まわりがほとんど影の肌なら（うしろへ振り返った顔）、影の肌の色で（まぶただけ明るく浮かない。2026-12-30） */
export function skinNear(d, w, h, [x0, y0, x1, y1], face, FL, hairAt) {
  const s = [0, 0, 0], q = [0, 0, 0]; let n = 0, m = 0;
  for (let y = y0 - 3; y <= y1 + 3; y++) for (let x = x0 - 3; x <= x1 + 3; x++) {
    if (x < 0 || y < 0 || x >= w || y >= h || (x >= x0 && x <= x1 && y >= y0 && y <= y1)) continue;
    const i = (y * w + x) * 4;
    if (!d[i + 3] || hairAt(x, y)) continue;
    if (Math.abs(d[i] - face[0]) + Math.abs(d[i + 1] - face[1]) + Math.abs(d[i + 2] - face[2]) <= 34) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
    else if (isFace(d[i], d[i + 1], d[i + 2], face, FL)) { q[0] += d[i]; q[1] += d[i + 1]; q[2] += d[i + 2]; m++; }
  }
  if (m > 5 && m >= n * 3) return q.map((v) => v / m);
  return n > 5 ? s.map((v) => v / n) : [...face];
}

/** いちばん大きいかたまり（8 方向でつながったもの） */
function biggest(m, W, H) {
  const best = groups(m, W, H).reduce((a, g) => (g.length > a.length ? g : a), []);
  if (best.length < 14) return null;
  const out = new Uint8Array(W * H); for (const i of best) out[i] = 1;
  return out;
}
