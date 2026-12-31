// File: src/ui/sakura3d.js
// 桜の木（狐の社・東洋の町・サキュバス学園の裏庭。2026-12-27 に描き直し）
//   前は、光る丸を 11 個重ねただけで、風船の集まりに見えた。いまは、花の房（小さな花の集まり）・枝・木の皮を、先に絵に焼いておく。
//   1 本につき、貼るのは 4 枚（影・幹・奥の花・手前の花）。奥と手前は、置く奥行きが違うので、歩くと少しずれて見える。
//   舞い落ちる花びらは、これまでどおり
import { artCache } from './drawKit.js';
import { hashRoom } from './cellHash.js';

const art = artCache(1.5);   // 1.5 倍の細かさで焼く（近くの木は、画面で大きくなる）
const KINDS = 4;
const W = 230, H = 130;      // 花の絵の大きさ（px。木の中心が W / 2）
const TW = 120, TH = 132;    // 幹の絵
const SIZE = [0.92, 0.18];   // 木の大きさ（下限・木ごとの差）
const CROWN = 72;            // 奥の花の、下のはしの高さ
const SWAY = [2, 0.8, 9];    // こずえのゆれ（ゆっくり・細かく）と、風のなびき
/** いちばん大きい木の、横の半分と高さ（px。ゆれ・風のなびきもふくむ） */
export const SAKURA_REACH = { half: (W / 2) * (SIZE[0] + SIZE[1]) + SWAY[0] + SWAY[1] + SWAY[2] * 1.14, top: (CROWN + H) * (SIZE[0] + SIZE[1]) };
/** 木の絵の収まる四角（マス。ui/cellBox.js の cellBox に渡す）。2026-12-31：前は、ほかの置き物と同じ 1.25 マスで、大きい木のはしが、人がうしろに立つとまっすぐ切れていた（tools/test-cell-box.mjs） */
export const SAKURA_BOX = { mx: 1.7, back: 1.25, front: 1.25, h1: 230 };
const RND = (seed) => { let k = 0; return () => { k += 1; return hashRoom(seed, k, 31); }; };

/** 小さな花（5 枚の花びら。r：大きさ） */
function flower(g, x, y, r, col, core) {
  g.fillStyle = col;
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = core; g.fillRect(x - 0.7, y - 0.7, 1.4, 1.4);
}
/** 花の房 1 つ：でこぼこのふち・下の影・左上の光・小さな花 */
function clump(g, R, x, y, r, rnd, tone) {
  const [dark, mid, light, white] = tone;
  const lump = (col, dx, dy, s, n) => { g.fillStyle = col; g.beginPath(); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + rnd() * 0.5, q = r * s * (0.66 + 0.16 * rnd()); g.moveTo(x + dx, y + dy); g.arc(x + dx + Math.cos(a) * q, y + dy + Math.sin(a) * q * 0.82, r * s * (0.3 + 0.12 * rnd()), 0, Math.PI * 2); } g.arc(x + dx, y + dy, r * s * 0.72, 0, Math.PI * 2); g.fill(); };
  lump(dark, 0, r * 0.1, 1, 12);
  lump(mid, -r * 0.05, -r * 0.05, 0.86, 11);
  lump(light, -r * 0.2, -r * 0.24, 0.55, 9);
  for (let k = 0; k < Math.round(r * 0.75); k++) {
    const a = rnd() * Math.PI * 2, q = Math.sqrt(rnd()) * r * 0.95, fx = x + Math.cos(a) * q, fy = y + Math.sin(a) * q * 0.86;
    const up = (-Math.cos(a) * 0.4 - Math.sin(a)) * (q / r);   // 上・左ほど明るい花
    flower(g, fx, fy, 2 + 1.5 * rnd(), up > 0.25 ? white : up > -0.3 ? light : mid, up > -0.3 ? '#f07fa8' : '#c65a88');
  }
}
const BACK = ['#b85a86', '#d87fa8', '#eda3c4', '#f8c4da'];
const FRONT = ['#cf6f9b', '#f09bc0', '#ffc6dc', '#fff0f6'];
function canopyArt(v, front) {
  return art(`sakura:${v}:${front ? 'f' : 'b'}`, W, H, (g) => {
    const rnd = RND(v * 7 + (front ? 3 : 1));
    const n = front ? 9 : 10, list = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rnd() * 0.5, ring = k % 3 === 0 ? 0.35 : 0.8 + 0.2 * rnd();
      list.push({ x: W / 2 + Math.cos(a) * ring * (front ? 66 : 80), y: H * (front ? 0.54 : 0.47) + Math.sin(a) * ring * 32, r: (front ? 21 : 25) + 9 * rnd() });
    }
    list.sort((p, q) => q.y - p.y);   // 下の房から（上の房が、手前に重なる）
    for (const c of list) clump(g, 0, Math.max(c.r + 4, Math.min(W - c.r - 4, c.x)), Math.max(c.r + 2, Math.min(H - c.r - 6, c.y)), c.r, rnd, front ? FRONT : BACK);
  });
}
function trunkArt(v) {
  return art(`sakura:t${v}`, TW, TH, (g) => {
    const rnd = RND(v * 13 + 5), cx = TW / 2, lean = (v % 2 ? 1 : -1) * (5 + 4 * rnd());
    const limb = (x0, y0, x1, y1, w0, w1, bend) => {   // 先の細い枝：影 → 本体 → 光
      const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2, at = (t) => [(1 - t) ** 2 * x0 + 2 * t * (1 - t) * mx + t * t * x1, (1 - t) ** 2 * y0 + 2 * t * (1 - t) * my + t * t * y1];
      for (const [col, dx, s] of [['#2b1a16', 1.4, 1.1], ['#5b3b30', 0, 1], ['#7f5747', -0.9, 0.42]]) for (let k = 0; k <= 26; k++) { const [x, y] = at(k / 26), w = (w0 + (w1 - w0) * (k / 26)) * s; g.fillStyle = col; g.beginPath(); g.ellipse(x + dx * (w0 / 9), y, w / 2, w / 2 + 1.6, 0, 0, Math.PI * 2); g.fill(); }
    };
    const top = [cx + lean, 58];
    for (const s of [-1, 1, 0.3]) limb(cx, TH - 14, cx + s * 17, TH - 4 + Math.abs(s) * 2, 10, 3, 0);   // 根
    limb(cx, TH - 6, top[0], top[1], 19, 12, -lean * 0.7);
    limb(top[0], top[1] + 4, cx - 42, 20, 9, 3, -6);
    limb(top[0], top[1] + 2, cx + 40, 14, 9, 3, 7);
    limb(top[0], top[1] + 6, cx + 4, 4, 8, 3, 3);
    limb(cx - 22, 40, cx - 18, 12, 4, 2, 2);
    limb(cx + 22, 34, cx + 18, 8, 4, 2, -2);
    g.fillStyle = 'rgba(30,16,12,0.55)';
    for (let k = 0; k < 9; k++) { const y = 66 + k * 6.4 + rnd() * 3, x = cx + lean * (1 - (y - 58) / 70) - 6 + rnd() * 7; g.fillRect(x, y, 5 + rnd() * 5, 1.2); }   // 木の皮の横すじ
  });
}
const shadowArt = () => art('sakura:s', 160, 52, (g) => {   // 木漏れのある影
  g.fillStyle = 'rgba(20,8,18,0.11)';
  for (let k = 0; k < 22; k++) { const a = k * 2.4, q = Math.sqrt((k + 0.5) / 22); g.beginPath(); g.ellipse(80 + Math.cos(a) * q * 56, 26 + Math.sin(a) * q * 15, 16 + 8 * hashRoom(k, 3, 41), 6 + 3 * hashRoom(k, 5, 41), 0, 0, Math.PI * 2); g.fill(); }
});

/** gust：木をわたる風（ui/east/breeze.js の breezeAt）。風で散る花びらは、四角の外まで飛ぶので、呼ぶ側が別に描く（breezePetals） */
export function drawSakuraPersp(g, P, x0, y0, T, time, alpha = 1, seed = 0, gust = null) {
  if (typeof document === 'undefined') return;
  const cx = x0 + T / 2, cy = y0 + T / 2;
  const v = Math.floor(hashRoom(seed, 1, 29) * KINDS), size = SIZE[0] + SIZE[1] * hashRoom(seed, 2, 29);
  g.save();
  g.globalAlpha *= alpha;
  g.imageSmoothingEnabled = true;
  const b = P.ground(cx, cy, 0), sh = shadowArt();
  g.drawImage(sh, b.x - 80 * b.s * size, b.y - 24 * b.s * (P.b ?? 0.6) * size, 160 * b.s * size, 52 * b.s * (P.b ?? 0.6) * size);
  // 立てた板：下のはしの高さ hBottom から、上へ h。2026-12-27：まん中の線を、上は hi・下は lo に通す
  //   （前は上も下も lo.x で、画面の端の木ほど、幹と梢が左右にずれていた）
  //   sway：こずえの、横のゆれ（2026-12-31：木ごとに 2〜3 px・4〜5 秒。幹は動かない）
  const sway = SWAY[0] * Math.sin((time * Math.PI * 2) / (4.3 + 0.9 * hashRoom(seed, 4, 29)) + seed) + SWAY[1] * Math.sin((time * Math.PI * 2) / 3.1 + seed * 1.7) + SWAY[2] * (gust?.k ?? 0);
  const put = (img, w, h, y, hBottom, flip, sw = 0) => {
    const lo = P.ground(cx + sw * 0.45, y, hBottom), hi = P.ground(cx + sw, y, hBottom + h * size), ww = w * size * (lo.s + hi.s) / 2, f = flip ? -1 : 1;
    g.save();
    g.transform((f * ww) / img.width, 0, (lo.x - hi.x) / img.height, (lo.y - hi.y) / img.height, hi.x - (f * ww) / 2, hi.y);
    g.drawImage(img, 0, 0);
    g.restore();
  };
  const flip = hashRoom(seed, 3, 29) < 0.5;
  put(canopyArt(v, false), W, H, cy - 16, CROWN * size, flip, sway * 0.7);
  put(trunkArt(v), TW, TH, cy, -4, flip);
  put(canopyArt((v + 1) % KINDS, true), W * 0.94, H * 0.94, cy + 18, 66 * size, !flip, sway);
  // 舞い落ちる花びら
  for (let i = 0; i < 10; i++) {
    const ph = (time * 0.18 + hashRoom(seed, i, 11)) % 1;
    const px = cx + (hashRoom(seed, i, 13) - 0.5) * 130 + Math.sin(time * 1.3 + i) * 10;
    const py = cy + (hashRoom(seed, i, 17) - 0.5) * 60;
    const q = P.ground(px, py, 140 * (1 - ph));
    g.fillStyle = `rgba(255,200,222,${(0.9 * Math.min(1, (1 - ph) * 4)).toFixed(3)})`;
    g.beginPath(); g.ellipse(q.x, q.y, 3 * q.s, 1.8 * q.s, time * 2 + i, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
