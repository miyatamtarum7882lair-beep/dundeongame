// File: src/ui/dungeon3d.js
// ステージ 1（桃色の地下迷宮）と拠点を、立体的に描く（2026-12-02）。
//   壁：上面（天板）を RISE だけ持ち上げ、手前の面（レンガの壁面）を見せる。奥の行のキャラは、壁の後ろに隠れる
//     （キャラが壁のすぐ後ろにいるときは、その壁を半透明にして、見失わないようにする）
//   床：面取りした敷石。石ごとの濃淡・すき間・欠け
//   燭台：手前の面に、ところどころ桃色の炎。床に、ゆらめく光だまり
//   部屋の飾り：湯船（一段低い水面と縁石）・本棚（背の高い棚）・鉄格子（床から立つ）・回廊の手すり（石の欄干）・上がる階段・下り階段（出口）
//   重い絵は、マスごとの決まった模様を何通りか 1 度だけ作って、使い回す
import { TILE, DECO } from '../dungeon/generate.js';
import { tileHash } from './mapRealism.js';
import { glQuad, glSceneActive } from './glScene.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { canMake } from '../core/util.js';

export const RISE = 76;   // 壁の高さ（上面を持ち上げる量・手前の面の高さ。ワールドの量。傾きで画面では約 0.78 倍。2026-12-02：高くした）

function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
const cache = gpuCache(new Map());
function cached(key, w, h, paint) {
  let c = cache.get(key);
  if (!c) {
    c = canvasOf(w, h);
    paint(c.getContext('2d'));
    cache.set(key, c);
  }
  return c;
}
const rgb = (r, g, b, k = 0) => `rgb(${Math.max(0, Math.min(255, Math.round(r + k)))},${Math.max(0, Math.min(255, Math.round(g + k)))},${Math.max(0, Math.min(255, Math.round(b + k * 1.1)))})`;

// 色（桃色がかった紫の石）
const FLOOR = { r: 58, g: 49, b: 80 };
const CAP = { r: 50, g: 40, b: 68 };   // 2026-12-03：上面を真っ黒にしない（石の天板）
const FACE_TOP = { r: 98, g: 80, b: 134 };
const FACE_BOT = { r: 44, g: 35, b: 66 };

/** 壁（見えないもの・水を除く）か */
export function solidAt(map, x, y) {
  if (map.tileAt(x, y) !== TILE.WALL) return false;
  const d = map.decoAt?.(x, y);
  if (map.openDeco?.has(d)) return false;   // 淫魔城の置き物・吹き抜け
  return d !== DECO.WATER && d !== DECO.BARS && d !== DECO.RAIL && d !== DECO.TABLE;
}

// ---------------- 床：面取りした敷石 ----------------
const FLOOR_VARIANTS = 24;
function paintStone(g, x0, y0, w, h, k, r) {
  // 石の面（少し丸い明暗）
  const hue = r();
  const base = hue < 0.2 ? { r: FLOOR.r + 10, g: FLOOR.g, b: FLOOR.b - 2 } : hue > 0.8 ? { r: FLOOR.r - 4, g: FLOOR.g, b: FLOOR.b + 5 } : { r: FLOOR.r, g: FLOOR.g, b: FLOOR.b };
  const t = (r() - 0.5) * 24 + k;
  const grad = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
  grad.addColorStop(0, rgb(base.r, base.g, base.b, t + 7));
  grad.addColorStop(1, rgb(base.r, base.g, base.b, t - 7));
  g.fillStyle = grad;
  g.fillRect(x0, y0, w, h);
  // 面取り：上と左に光、下と右に影
  g.fillStyle = 'rgba(255,235,255,0.13)';
  g.fillRect(x0, y0, w, 1);
  g.fillRect(x0, y0, 1, h);
  g.fillStyle = 'rgba(255,235,255,0.05)';
  g.fillRect(x0 + 1, y0 + 1, w - 2, 1);
  g.fillStyle = 'rgba(0,0,0,0.32)';
  g.fillRect(x0, y0 + h - 1, w, 1);
  g.fillRect(x0 + w - 1, y0, 1, h);
  g.fillStyle = 'rgba(0,0,0,0.14)';
  g.fillRect(x0 + 1, y0 + h - 2, w - 2, 1);
  // ざらつき
  for (let i = 0; i < Math.round(w * h / 60); i++) {
    g.fillStyle = r() < 0.6 ? `rgba(0,0,0,${(0.06 + 0.08 * r()).toFixed(3)})` : `rgba(255,230,255,${(0.03 + 0.05 * r()).toFixed(3)})`;
    g.fillRect(x0 + 1 + Math.floor(r() * (w - 2)), y0 + 1 + Math.floor(r() * (h - 2)), 1, 1);
  }
  // 欠け（角が少し暗い）
  if (r() < 0.35) {
    const cx = r() < 0.5 ? x0 + 1 : x0 + w - 4;
    const cy = r() < 0.5 ? y0 + 1 : y0 + h - 4;
    g.fillStyle = 'rgba(10,4,20,0.45)';
    g.fillRect(cx, cy, 3, 3);
  }
}
function floorTile(T, v) {
  return cached(`floor:${T}:${v}`, T, T, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 401);
    g.fillStyle = '#17121f';   // 目地
    g.fillRect(0, 0, T, T);
    // 2 段の石の列。段ごとに、ずらして割る
    const rowH = [Math.round(T * (0.42 + 0.16 * r())), 0];
    rowH[1] = T - rowH[0];
    let y = 0;
    for (let row = 0; row < 2; row++) {
      const h = rowH[row];
      const cuts = [0];
      let cx = Math.round(T * (0.2 + 0.35 * r()));
      while (cx < T - 10) { cuts.push(cx); cx += Math.round(T * (0.3 + 0.35 * r())); }
      cuts.push(T);
      for (let i = 0; i < cuts.length - 1; i++) {
        const x0 = cuts[i] + (i ? 1 : 0);
        const w = cuts[i + 1] - x0 - 1;
        if (w > 3) paintStone(g, x0, y + (row ? 1 : 0), w, h - (row ? 2 : 1), (row - 0.5) * 2, r);
      }
      y += h;
    }
    // ひび（たまに）
    if (r() < 0.3) {
      g.strokeStyle = 'rgba(10,4,20,0.5)';
      g.lineWidth = 1;
      g.beginPath();
      let px = r() * T;
      let py = r() * T;
      g.moveTo(px, py);
      for (let k = 0; k < 4; k++) { px += (r() - 0.5) * T * 0.35; py += (r() - 0.3) * T * 0.25; g.lineTo(px, py); }
      g.stroke();
    }
    // 桃色の苔のしみ（ほんのり）
    if (r() < 0.18) {
      const sx = r() * T;
      const sy = r() * T;
      const gr = g.createRadialGradient(sx, sy, 1, sx, sy, T * 0.3);
      gr.addColorStop(0, 'rgba(255,120,190,0.10)');
      gr.addColorStop(1, 'rgba(255,120,190,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, T, T);
    }
  });
}

/** 敷石の床 */
/** 壁の足もと（2026-12-24）：手前の壁が溶けたとき（ui/wallMelt.js）に見える、壁の切り口。前は、床を描かず、黒い四角の穴に見えた。床に面したふちだけ、少し明るい */
export const WALL_FOOT = { dungeon: { body: '#1d1426', rim: '#4a3850', lit: 'rgba(214,170,206,0.22)' }, brothel: { body: '#24101e', rim: '#5e3348', lit: 'rgba(255,196,170,0.24)' } };
export function drawWallFoot(g, map, x, y, T, pal = WALL_FOOT.dungeon) {
  const wall = (dx, dy) => { const nx = x + dx, ny = y + dy; return nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || map.tiles[ny * map.w + nx] === TILE.WALL; };
  const X = x * T, Y = y * T, r = 5;
  g.fillStyle = pal.body;
  g.fillRect(X, Y, T, T);
  const n = !wall(0, -1), s = !wall(0, 1), w = !wall(-1, 0), e = !wall(1, 0);
  if (!(n || s || w || e)) return;
  g.fillStyle = pal.rim;
  if (n) g.fillRect(X, Y, T, r);
  if (s) g.fillRect(X, Y + T - r, T, r);
  if (w) g.fillRect(X, Y, r, T);
  if (e) g.fillRect(X + T - r, Y, r, T);
  g.fillStyle = pal.lit;
  if (n) g.fillRect(X, Y, T, 1.5);
  if (s) g.fillRect(X, Y + T - 1.5, T, 1.5);
  if (w) g.fillRect(X, Y, 1.5, T);
  if (e) g.fillRect(X + T - 1.5, Y, 1.5, T);
}
export function drawStoneFloor(g, x, y, T) {
  if (!canMake()) return;
  const v = Math.floor(tileHash(x, y, 9) * FLOOR_VARIANTS);
  g.drawImage(floorTile(T, v), x * T, y * T);
}

/** 床の陰（壁の足もと・壁の右の影）：壁の手前は濃く、左右の壁ぎわはうすく */
export function drawFloorOcclusion(g, map, x, y, T) {
  if (!canMake()) return;
  const sv = (dx, dy) => solidAt(map, x + dx, y + dy);
  const mask = (sv(0, -1) ? 1 : 0) | (sv(-1, 0) ? 2 : 0) | (sv(1, 0) ? 4 : 0) | (sv(-1, -1) ? 8 : 0) | (sv(0, 1) ? 16 : 0);
  if (!mask) return;
  g.save();
  g.globalCompositeOperation = 'multiply';   // 2026-12-03：黒を重ねず、乗算の影
  g.drawImage(cached(`occ2:${T}:${mask}`, T, T, (cg) => paintOcclusion(cg, mask, T)), x * T, y * T);
  g.restore();
}
function paintOcclusion(g, mask, T) {
  const px = 0;
  const py = 0;
  const s = (dx, dy) => Boolean(mask & (dx === 0 && dy === -1 ? 1 : dx === -1 && dy === 0 ? 2 : dx === 1 && dy === 0 ? 4 : dx === -1 && dy === -1 ? 8 : 16));
  // 奥の壁の足もと（手前の面の下）
  if (s(0, -1)) {
    const gr = g.createLinearGradient(0, py, 0, py + T * 0.5);
    gr.addColorStop(0, 'rgba(74,50,104,0.9)');
    gr.addColorStop(0.35, 'rgba(74,50,104,0.38)');
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T, T * 0.5);
  }
  // 左の壁が、右へ影を落とす（光は左上から）
  if (s(-1, 0)) {
    const gr = g.createLinearGradient(px, 0, px + T * 0.45, 0);
    gr.addColorStop(0, 'rgba(74,50,104,0.5)');
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T * 0.45, T);
  }
  if (s(1, 0)) {
    const gr = g.createLinearGradient(px + T, 0, px + T * 0.8, 0);
    gr.addColorStop(0, 'rgba(74,50,104,0.3)');
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(px + T * 0.8, py, T * 0.2, T);
  }
  // 左上の角だけ壁（斜めの影）
  if (!s(0, -1) && !s(-1, 0) && s(-1, -1)) {
    const gr = g.createRadialGradient(px, py, 1, px, py, T * 0.45);
    gr.addColorStop(0, 'rgba(74,50,104,0.4)');
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T * 0.5, T * 0.5);
  }
  // 手前の壁（その上面が、こちらに張り出す）の陰
  if (s(0, 1)) {
    const gr = g.createLinearGradient(0, py + T, 0, py + T - RISE - 10);
    gr.addColorStop(0, 'rgba(74,50,104,0.0)');
    gr.addColorStop(0.75, 'rgba(74,50,104,0.18)');
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(px, py + T - RISE - 10, T, RISE + 10);
  }
}

// ---------------- 下り階段（出口） ----------------
export function drawStairsDown(g, x, y, T, time = 0) {
  const px = x * T;
  const py = y * T;
  // 縁石
  g.fillStyle = '#4a3d66';
  g.fillRect(px, py, T, T);
  g.fillStyle = '#6d5c96';
  g.fillRect(px, py, T, 3);
  g.fillRect(px, py, 3, T);
  g.fillStyle = '#251d36';
  g.fillRect(px + T - 3, py, 3, T);
  g.fillRect(px, py + T - 3, T, 3);
  // 下へ降りていく段（奥ほど暗い）
  const n = 6;
  const ix = px + 6;
  const iw = T - 12;
  for (let i = 0; i < n; i++) {
    const sy = py + 6 + i * ((T - 12) / n);
    const sh = (T - 12) / n;
    const k = 1 - i / n;
    g.fillStyle = rgb(120, 104, 160, -80 * (1 - k));
    g.fillRect(ix + i * 1.5, sy, iw - i * 3, sh * 0.55);
    g.fillStyle = rgb(60, 48, 86, -50 * (1 - k));
    g.fillRect(ix + i * 1.5, sy + sh * 0.55, iw - i * 3, sh * 0.45);
  }
  // 下から昇る桃色の光
  const gl = 0.22 + 0.08 * Math.sin(time * 2.2 + x);
  const gr = g.createRadialGradient(px + T / 2, py + T * 0.85, 2, px + T / 2, py + T * 0.85, T * 0.7);
  gr.addColorStop(0, `rgba(255,140,200,${gl.toFixed(3)})`);
  gr.addColorStop(1, 'rgba(255,140,200,0)');
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = gr;
  g.fillRect(px, py, T, T);
  g.restore();
}

// ---------------- 壁 ----------------
const CAP_VARIANTS = 12;
function capTile(T, v) {
  return cached(`cap:${T}:${v}`, T, T, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 503);
    // 天板：荒い岩の上面（暗く、敷石の目地が無い。床と見分けがつく）
    g.fillStyle = rgb(CAP.r, CAP.g, CAP.b);
    g.fillRect(0, 0, T, T);
    // ごつごつした岩のかたまり（明るい面と暗い面）
    for (let i = 0; i < 9; i++) {
      const cx = r() * T;
      const cy = r() * T;
      const rad = T * (0.12 + 0.16 * r());
      const gr = g.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, 1, cx, cy, rad);
      gr.addColorStop(0, 'rgba(120,100,160,0.09)');
      gr.addColorStop(0.7, 'rgba(60,48,84,0.035)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 70; i++) {
      g.fillStyle = r() < 0.55 ? 'rgba(0,0,0,0.25)' : 'rgba(190,170,230,0.07)';
      const s2 = r() < 0.8 ? 1 : 2;
      g.fillRect(Math.floor(r() * T), Math.floor(r() * T), s2, s2);
    }
  });
}
const FACE_VARIANTS = 12;
function faceTile(T, v) {
  return cached(`face:${T}:${v}`, T, RISE, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 611);
    const H = RISE;
    // 下地（目地の色）
    g.fillStyle = '#1a1326';
    g.fillRect(0, 0, T, H);
    const rows = Math.max(3, Math.round(H / 13));
    const rh = (H - 2) / rows;
    for (let row = 0; row < rows; row++) {
      const y0 = Math.round(1 + row * rh);
      const y1 = Math.round(1 + (row + 1) * rh) - 1;
      const k = row / (rows - 1);   // 上ほど明るい
      const off = row % 2 ? Math.round(T * 0.25) : 0;
      const bw = Math.round(T / 2);
      for (let bx = -off; bx < T; bx += bw) {
        const x0 = Math.max(0, bx + 1);
        const x1 = Math.min(T, bx + bw - 1);
        if (x1 - x0 < 3) continue;
        const t = (r() - 0.5) * 18;
        const top = rgb(FACE_TOP.r + (FACE_BOT.r - FACE_TOP.r) * k, FACE_TOP.g + (FACE_BOT.g - FACE_TOP.g) * k, FACE_TOP.b + (FACE_BOT.b - FACE_TOP.b) * k, t + 6);
        const bot = rgb(FACE_TOP.r + (FACE_BOT.r - FACE_TOP.r) * (k + 0.3), FACE_TOP.g + (FACE_BOT.g - FACE_TOP.g) * (k + 0.3), FACE_TOP.b + (FACE_BOT.b - FACE_TOP.b) * (k + 0.3), t - 4);
        const gr = g.createLinearGradient(0, y0, 0, y1);
        gr.addColorStop(0, top);
        gr.addColorStop(1, bot);
        g.fillStyle = gr;
        g.fillRect(x0, y0, x1 - x0, y1 - y0);
        // レンガの面取り
        g.fillStyle = 'rgba(255,235,255,0.18)';
        g.fillRect(x0, y0, x1 - x0, 1);
        g.fillStyle = 'rgba(255,235,255,0.07)';
        g.fillRect(x0, y0, 1, y1 - y0);
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(x0, y1 - 1, x1 - x0, 1);
        g.fillRect(x1 - 1, y0, 1, y1 - y0);
        // ざらつき
        for (let i = 0; i < 6; i++) {
          g.fillStyle = r() < 0.6 ? 'rgba(0,0,0,0.14)' : 'rgba(255,230,255,0.08)';
          g.fillRect(x0 + Math.floor(r() * (x1 - x0)), y0 + Math.floor(r() * (y1 - y0)), 1, 1);
        }
      }
    }
    // 苔・桃色の水晶のすじ（たまに）
    if (r() < 0.25) {
      g.fillStyle = 'rgba(90,150,100,0.28)';
      const mx = Math.floor(r() * (T - 16));
      g.fillRect(mx, H - 6, 12 + Math.floor(r() * 10), 3);
      g.fillRect(mx + 3, H - 9, 5, 3);
    }
    if (r() < 0.12) {
      const cx = 8 + Math.floor(r() * (T - 16));
      g.fillStyle = 'rgba(255,140,200,0.55)';
      g.fillRect(cx, 6, 2, 8);
      g.fillRect(cx + 2, 9, 2, 6);
      g.fillStyle = 'rgba(255,220,240,0.7)';
      g.fillRect(cx, 6, 1, 3);
    }
    // しみ（上から垂れた水のあと）
    if (r() < 0.3) {
      const dx = Math.floor(r() * T);
      const gr = g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, 'rgba(10,4,20,0.35)');
      gr.addColorStop(1, 'rgba(10,4,20,0)');
      g.fillStyle = gr;
      g.fillRect(dx, 0, 3 + Math.floor(r() * 4), H);
    }
    // 足もとの陰
    const ao = g.createLinearGradient(0, H - 8, 0, H);
    ao.addColorStop(0, 'rgba(0,0,0,0)');
    ao.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = ao;
    g.fillRect(0, H - 8, T, 8);
    // 上のふちの影（天板の張り出し）
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 0, T, 2);
  });
}

/** 燭台のある壁か（手前の面が見える壁の、ところどころ。となり合わない） */
export function torchAt(map, x, y) {
  if (map.tileAt(x, y) !== TILE.WALL || map.tileAt(x, y + 1) === TILE.WALL || !solidAt(map, x, y)) return false;
  if (map.decoAt?.(x, y)) return false;
  if (tileHash(x, y, 777) >= 0.16) return false;
  return !(tileHash(x - 1, y, 777) < 0.16 && map.tileAt(x - 1, y) === TILE.WALL && map.tileAt(x - 1, y + 1) !== TILE.WALL);
}

/**
 * 壁を立体で描く。face：手前が床（手前の面を見せる）。alpha：キャラが後ろにいるときの半透明。dim：見えていない（暗く）
 *   shelf：本棚（天板は木・手前の面は本）
 */
export function drawWallBlock(g, map, x, y, T, { time = 0, alpha = 1, dim = false, shelf = false } = {}) {
  if (!canMake()) return;
  const px = x * T;
  const py = y * T;
  const top = py - RISE;
  const face = map.openAt ? map.openAt(x, y + 1) : map.tileAt(x, y + 1) !== TILE.WALL;
  const sideOpen = (dx) => !solidAt(map, x + dx, y);
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  // 天板
  if (shelf) {
    g.fillStyle = '#4a2c1c';
    g.fillRect(px, top, T, T);
    g.fillStyle = '#6b4128';
    g.fillRect(px + 2, top + 2, T - 4, T - 4);
    g.fillStyle = 'rgba(255,220,180,0.12)';
    for (let i = 0; i < 4; i++) g.fillRect(px + 4, top + 8 + i * 14, T - 8, 1);   // 木目
    // 天板の上：寝かせて積んだ本・巻物・ほこり
    const cols = ['#c2446f', '#4f6fc2', '#7fae4f', '#d4a24f', '#9c5fc2', '#e8e0d0'];
    const nStack = 1 + Math.floor(tileHash(x, y, 301) * 2);
    for (let k = 0; k < nStack; k++) {
      const sx = px + 6 + Math.floor(tileHash(x, y, 310 + k) * (T - 30));
      const sy = top + 10 + Math.floor(tileHash(x, y, 320 + k) * (T - 30));
      const nb = 2 + Math.floor(tileHash(x, y, 330 + k) * 3);
      for (let b = 0; b < nb; b++) {
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(sx + 2, sy - b * 4 + 2, 18, 5);
        g.fillStyle = cols[Math.floor(tileHash(x, y, 340 + k * 5 + b) * cols.length)];
        g.fillRect(sx + (b % 2), sy - b * 4, 18, 4);
        g.fillStyle = '#f3e6cf';
        g.fillRect(sx + (b % 2) + 1, sy - b * 4 + 1, 16, 1);
      }
    }
    if (tileHash(x, y, 350) < 0.4) {   // 巻物
      const sx = px + 10 + Math.floor(tileHash(x, y, 351) * (T - 30));
      const sy = top + T - 18;
      g.fillStyle = '#efe0bf';
      g.fillRect(sx, sy, 16, 5);
      g.fillStyle = '#b89a62';
      g.fillRect(sx, sy, 2, 5);
      g.fillRect(sx + 14, sy, 2, 5);
    }
  } else g.drawImage(capTile(T, Math.floor(tileHash(x, y, 21) * CAP_VARIANTS)), px, top);
  // 天板のふち（開いた側は面取りで光る）・闇へのぼかし（まだ描かない奥の岩の側）：マスクごとに 1 度だけ作る
  {
    const deep = (dx, dy) => { const xx = x + dx; const yy = y + dy; return xx < 0 || yy < 0 || xx >= map.w || yy >= map.h || (map.tileAt(xx, yy) === TILE.WALL && !map.edge[yy * map.w + xx]); };
    const m = (!solidAt(map, x, y - 1) ? 1 : 0) | (sideOpen(-1) ? 2 : 0) | (sideOpen(1) ? 4 : 0) | (deep(0, -1) ? 8 : 0) | (deep(-1, 0) ? 16 : 0) | (deep(1, 0) ? 32 : 0) | (!face && deep(0, 1) ? 64 : 0) | (shelf ? 128 : 0);
    if (m & 127) g.drawImage(cached(`capEdge:${T}:${m}`, T, T, (cg) => paintCapEdge(cg, m, T)), px, top);
  }
  // 手前の面
  if (face) {
    const fy = top + T;
    if (shelf) drawShelfFace(g, x, y, px, fy, T);
    else g.drawImage(faceTile(T, Math.floor(tileHash(x, y, 22) * FACE_VARIANTS)), px, fy);
    // 天板の手前のふち（いちばん明るい）
    g.fillStyle = shelf ? '#8a5a38' : '#8f7cc4';
    g.fillRect(px, fy - 3, T, 3);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(px, fy - 3, T, 1);
    // 角：となりに面が続かないところは、縦の暗い角
    if (sideOpen(-1) || map.tileAt(x - 1, y + 1) === TILE.WALL) { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(px, fy, 2, RISE); }
    if (sideOpen(1) || map.tileAt(x + 1, y + 1) === TILE.WALL) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(px + T - 2, fy, 2, RISE); }
    if (!shelf && torchAt(map, x, y)) drawSconce(g, px + T / 2, fy + Math.round(RISE * 0.32), time, x * 31 + y);
  }
  if (dim) {
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(px, top, T, T + (face ? RISE : 0));
  }
  g.restore();
}

function paintCapEdge(g, m, T) {
  const shelf = Boolean(m & 128);
  if (!shelf) {
    const lip = (x0, y0, w, h, horiz) => {
      const gr = horiz ? g.createLinearGradient(0, y0, 0, y0 + h) : g.createLinearGradient(x0, 0, x0 + w, 0);
      gr.addColorStop(0, 'rgba(170,150,220,0.55)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x0, y0, w, h);
    };
    if (m & 1) lip(0, 0, T, 6, true);
    if (m & 2) lip(0, 0, 6, T, false);
    if (m & 4) { const gr = g.createLinearGradient(T, 0, T - 6, 0); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(T - 6, 0, 6, T); }
  } else {
    g.fillStyle = 'rgba(255,220,180,0.25)';
    if (m & 1) g.fillRect(0, 0, T, 2);
    if (m & 2) g.fillRect(0, 0, 2, T);
  }
  const fade = (x0, y0, x1, y1, rx, ry, w, h) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(rx, ry, w, h);
  };
  const F = T * 0.45;
  if (m & 8) fade(0, 0, 0, F, 0, 0, T, F);
  if (m & 16) fade(0, 0, F, 0, 0, 0, F, T);
  if (m & 32) fade(T, 0, T - F, 0, T - F, 0, F, T);
  if (m & 64) fade(0, T, 0, T - F, 0, T - F, T, F);
}

function drawShelfFace(g, x, y, px, fy, T) {
  g.fillStyle = '#3a2214';
  g.fillRect(px, fy, T, RISE);
  const cols = ['#c2446f', '#4f6fc2', '#7fae4f', '#d4a24f', '#9c5fc2', '#e8e0d0', '#ff7ab8'];
  const rows = Math.max(2, Math.round(RISE / 18));
  for (let r = 0; r < rows; r++) {
    const ry = fy + 3 + r * ((RISE - 4) / rows);
    const rh = (RISE - 4) / rows - 3;
    let bx = px + 3;
    let i = 0;
    while (bx < px + T - 5) {
      const bw = 3 + Math.floor(tileHash(x, y, 140 + r * 10 + i) * 4);
      const lean = tileHash(x, y, 180 + i + r * 7) < 0.15;
      const c = cols[Math.floor(tileHash(x, y, 160 + r * 10 + i) * cols.length)];
      g.fillStyle = c;
      g.fillRect(bx, ry + (lean ? 2 : 0), bw, rh - (lean ? 2 : 0));
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(bx, ry + (lean ? 2 : 0), 1, rh - (lean ? 2 : 0));
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(bx + bw - 1, ry, 1, rh);
      bx += bw + 1;
      i += 1;
    }
    g.fillStyle = '#5a3620';
    g.fillRect(px + 1, ry + rh, T - 2, 2);
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(px + 1, ry - 1, T - 2, 1);
  }
  // 側板
  g.fillStyle = '#5a3620';
  g.fillRect(px, fy, 2, RISE);
  g.fillRect(px + T - 2, fy, 2, RISE);
  const ao = g.createLinearGradient(0, fy + RISE - 6, 0, fy + RISE);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(1, 'rgba(0,0,0,0.45)');
  g.fillStyle = ao;
  g.fillRect(px, fy + RISE - 6, T, 6);
}

// ---------------- 影（2026-12-03）：黒を重ねず、乗算で（下の色を残したまま暗く。紫がかった影） ----------------
const SHADE_RGB = [74, 50, 104];
/** 乗算の影の色。k：0（影なし）〜 1（いちばん濃い） */
export function shadeColor(k) {
  const m = (c) => Math.round(255 - (255 - c) * Math.max(0, Math.min(1, k)));
  return `rgb(${m(SHADE_RGB[0])},${m(SHADE_RGB[1])},${m(SHADE_RGB[2])})`;
}
export function shadeQuad(g, pts, k) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = shadeColor(k);
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.fill();
  g.restore();
}
export function shadeRect(g, x, y, w, h, k) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = shadeColor(k);
  g.fillRect(x, y, w, h);
  g.restore();
}
/** 手前の面の光：上（天井の明かり）ほど明るく、足もと（床と接するところ）は乗算で陰る */
/**
 * 手前の面（2026-12-03）：上から見下ろすので、壁の上ほど外へ広がる（台形）。
 *   前は「左上〜右下」の四角で描いていて、画面の右の壁は、面の右に床の黒が細く透けていた（壁が高いほど太く）。
 *   いまは横に細切れにして、その高さの幅で描く。tl/tr：上の左右、bl/br：下の左右。reps：模様の段の数
 */
//   2026-12-04：台形で切りぬいてから描く（細切れの四角の角が、斜めの辺にギザギザに出ていた）
export function drawFaceTrap(g, img, tl, tr, bl, br, reps = 1) {
  g.save();
  g.beginPath(); g.moveTo(tl.x, tl.y); g.lineTo(tr.x, tr.y); g.lineTo(br.x, br.y); g.lineTo(bl.x, bl.y); g.closePath();
  g.clip();
  drawFaceSlices(g, img, tl, tr, bl, br, reps);
  g.restore();
}
// 2026-12-04（軽量化）：細切れを、斜めの辺に沿った平行四辺形で描く（前は画面にまっすぐな四角で、斜めの辺に沿わせるために細かく刻んでいた）。
//   左の辺はぴったり合い、右の辺のずれは「上と下の幅の差 ÷ 数」だけ（切りぬきで、はみ出しは消える）。数は、そのずれが 1 ピクセル以内になるまで
function drawFaceSlices(g, img, tl, tr, bl, br, reps) {
  const H = img.height;
  const sh = H * reps;
  const dw = Math.abs((tr.x - tl.x) - (br.x - bl.x));
  const n = Math.min(64, Math.max(2, Math.ceil(Math.abs(bl.y - tl.y) / 12), Math.ceil(dw)));   // 縦は 12 ピクセルに 1 本・右の辺のずれは 1 ピクセルまで
  const base = g.getTransform();
  const at = (t) => ({ lx: tl.x + (bl.x - tl.x) * t, rx: tr.x + (br.x - tr.x) * t, y: tl.y + (bl.y - tl.y) * t });
  // 画像の s0〜s1（模様の段をまたがない）を、面の t0〜t1 に
  const piece = (t0, t1, s0, s1) => {
    const p0 = at(t0);
    const p1 = at(t1);
    const w = Math.max(p0.rx - p0.lx, p1.rx - p1.lx);
    const hs = s1 - s0;
    if (hs <= 0.001) return;
    const r = Math.floor(s0 / H + 1e-9);
    g.setTransform(base);
    g.transform(w / img.width, 0, (p1.lx - p0.lx) / hs, (p1.y - p0.y + 0.6) / hs, p0.lx, p0.y);
    g.drawImage(img, 0, s0 - r * H, img.width, hs, 0, 0, img.width, hs);
  };
  for (let k = 0; k < n; k++) {
    const t0 = k / n;
    const t1 = (k + 1) / n;
    const s0 = sh * t0;
    const s1 = sh * t1;
    const cut = (Math.floor(s0 / H + 1e-9) + 1) * H;
    if (s1 > cut + 0.01) {
      const tm = t0 + (t1 - t0) * ((cut - s0) / (s1 - s0));
      piece(t0, tm, s0, cut);
      piece(tm, t1, cut, s1);
    } else piece(t0, t1, s0, s1);
  }
  g.setTransform(base);
}
/** 台形の手前の面に、上ほど明るい光（faceLight を、台形の中だけに） */
export function faceLightTrap(g, tl, tr, bl, br, s = 1) {
  g.save();
  g.beginPath();
  g.moveTo(tl.x, tl.y);
  g.lineTo(tr.x, tr.y);
  g.lineTo(br.x, br.y);
  g.lineTo(bl.x, bl.y);
  g.closePath();
  g.clip();
  const x0 = Math.min(tl.x, bl.x);
  faceLight(g, x0, tl.y, Math.max(tr.x, br.x) - x0, bl.y - tl.y, s);
  g.restore();
}

export function faceLight(g, x, y, w, h, s = 1) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, shadeColor(0));
  gr.addColorStop(0.55, shadeColor(0.12));
  gr.addColorStop(0.88, shadeColor(0.32));
  gr.addColorStop(1, shadeColor(0.55));
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(255,225,245,0.10)';
  g.fillRect(x, y, w, Math.max(1, 4 * s));
  g.restore();
}

/** 燭台：金具と、桃色の炎（ゆらめく）。fancy：屋敷・娼館の、三本の枝の燭台 */
export function drawSconce(g, cx, cy, time, seed, fancy = false) {
  if (fancy) { drawCandelabra(g, cx, cy, time, seed); return; }
  const f = 1 + 0.12 * Math.sin(time * 9 + seed) + 0.08 * Math.sin(time * 15.3 + seed * 2);
  // 金具
  g.fillStyle = '#2a2030';
  g.fillRect(cx - 5, cy + 6, 10, 3);
  g.fillRect(cx - 1, cy + 9, 2, 6);
  g.fillStyle = '#c9a25f';
  g.fillRect(cx - 4, cy + 4, 8, 3);
  g.fillStyle = '#ffe6a8';
  g.fillRect(cx - 4, cy + 4, 8, 1);
  // 炎
  g.save();
  g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(cx, cy, 1, cx, cy, 22 * f);
  glow.addColorStop(0, 'rgba(255,150,210,0.55)');
  glow.addColorStop(1, 'rgba(255,120,190,0)');
  g.fillStyle = glow;
  g.fillRect(cx - 24, cy - 24, 48, 48);
  g.restore();
  const h = 9 * f;
  g.fillStyle = '#ff5fae';
  g.beginPath();
  g.moveTo(cx, cy - h);
  g.quadraticCurveTo(cx + 5, cy - 1, cx, cy + 4);
  g.quadraticCurveTo(cx - 5, cy - 1, cx, cy - h);
  g.fill();
  g.fillStyle = '#ffd6ec';
  g.beginPath();
  g.moveTo(cx, cy - h * 0.55);
  g.quadraticCurveTo(cx + 2.5, cy, cx, cy + 3);
  g.quadraticCurveTo(cx - 2.5, cy, cx, cy - h * 0.55);
  g.fill();
}

/** 三本の枝の燭台（2026-12-03）：金の腕と、三本のろうそく・桃色の炎 */
function drawCandelabra(g, cx, cy, time, seed) {
  g.fillStyle = '#7a5a26';
  g.fillRect(cx - 2, cy + 2, 4, 14);
  g.fillStyle = '#e0b85a';
  g.fillRect(cx - 6, cy + 14, 12, 3);
  g.strokeStyle = '#e0b85a';
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(cx - 12, cy - 2); g.quadraticCurveTo(cx - 12, cy + 8, cx, cy + 8); g.quadraticCurveTo(cx + 12, cy + 8, cx + 12, cy - 2);
  g.stroke();
  for (const [dx, dy] of [[-12, -2], [0, -6], [12, -2]]) {
    const x = cx + dx;
    const y = cy + dy;
    g.fillStyle = '#c9a24a';
    g.fillRect(x - 3, y, 6, 2);
    g.fillStyle = '#fff0f6';
    g.fillRect(x - 1.5, y - 7, 3, 7);
    const f = 1 + 0.14 * Math.sin(time * 9 + seed + dx) + 0.08 * Math.sin(time * 15.3 + seed * 2 + dy);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gl = g.createRadialGradient(x, y - 10, 1, x, y - 10, 16 * f);
    gl.addColorStop(0, 'rgba(255,170,215,0.6)');
    gl.addColorStop(1, 'rgba(255,120,190,0)');
    g.fillStyle = gl;
    g.fillRect(x - 17, y - 27, 34, 34);
    g.restore();
    const h = 7 * f;
    g.fillStyle = '#ff5fae';
    g.beginPath();
    g.moveTo(x, y - 8 - h); g.quadraticCurveTo(x + 3.5, y - 9, x, y - 6); g.quadraticCurveTo(x - 3.5, y - 9, x, y - 8 - h);
    g.fill();
    g.fillStyle = '#fff3c8';
    g.fillRect(x - 0.8, y - 11, 1.6, 3);
  }
}

/** 燭台の光だまり（床の上に、足し合わせで）。見えている範囲の燭台ぶん */
export function drawTorchPools(g, map, x0, x1, y0, y1, T, time) {
  if (!canMake()) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let y = y0 - 3; y <= y1 + 1; y++) {
    for (let x = x0 - 3; x <= x1 + 3; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      if (!map.explored[y * map.w + x] || !torchAt(map, x, y)) continue;
      const seed = x * 31 + y;
      const f = 1 + 0.06 * Math.sin(time * 9 + seed) + 0.04 * Math.sin(time * 15.3 + seed * 2);
      const cx = x * T + T / 2;
      const cy = (y + 1) * T + T * 0.25;
      const R = T * 2.6 * f;
      const vis = map.visible[y * map.w + x] ? 1 : 0.4;
      const gr = g.createRadialGradient(cx, cy, 4, cx, cy, R);
      gr.addColorStop(0, `rgba(255,140,190,${(0.2 * vis).toFixed(3)})`);
      gr.addColorStop(0.45, `rgba(200,90,170,${(0.08 * vis).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(160,60,150,0)');
      g.fillStyle = gr;
      g.fillRect(cx - R, cy - R * 0.7, R * 2, R * 1.4);
    }
  }
  g.restore();
}

// ---------------- 部屋の飾り ----------------
/** 鉄格子：床から立つ鉄の棒（向こうが見える）。床は先に描いておく */
export function drawBarsBlock(g, map, x, y, T, { dim = false } = {}) {
  const px = x * T;
  const base = y * T + T * 0.72;
  const topY = base - T * 0.62 - RISE * 0.4;
  g.save();
  // 床の溝
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(px, base - 2, T, 5);
  // 上の横木・下の横木
  const rail = (yy) => {
    g.fillStyle = '#24202c';
    g.fillRect(px, yy, T, 5);
    g.fillStyle = '#6f6585';
    g.fillRect(px, yy, T, 1);
  };
  for (let i = 0; i < 5; i++) {
    const bx = px + 5 + i * ((T - 10) / 4) - 2;
    const gr = g.createLinearGradient(bx, 0, bx + 5, 0);
    gr.addColorStop(0, '#3a3346');
    gr.addColorStop(0.35, '#9a90b4');
    gr.addColorStop(1, '#221d2b');
    g.fillStyle = gr;
    g.fillRect(bx, topY, 5, base - topY);
    // 錆
    if (tileHash(x * 5 + i, y, 91) < 0.35) { g.fillStyle = 'rgba(150,70,50,0.4)'; g.fillRect(bx, base - 10 - Math.floor(tileHash(x, y + i, 92) * 20), 5, 4); }
    // 床の影（右下へ）
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(bx + 5, base - 2, 4, 3);
  }
  rail(topY);
  rail(base - 14);
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(px, topY, T, base - topY + 4); }
  g.restore();
}

/** 回廊の手すり：石の欄干（柱が並び、上に笠石）。床は先に描いておく */
export function drawRailBlock(g, map, x, y, T, { dim = false } = {}) {
  const rail = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.RAIL;
  if ((rail(0, -1) || rail(0, 1)) && !rail(-1, 0) && !rail(1, 0)) return drawRailSide(g, map, x, y, T, dim);
  const px = x * T;
  const base = y * T + T * 0.7;
  const h = T * 0.42;
  g.save();
  g.fillStyle = 'rgba(30,8,24,0.35)';
  g.fillRect(px, base, T, T * 0.3);   // 手すりの影（手前の 1 階へ）
  for (let i = 0; i < 4; i++) {
    const bx = px + 4 + i * ((T - 8) / 3) - 4;
    const gr = g.createLinearGradient(bx, 0, bx + 8, 0);
    gr.addColorStop(0, '#d79bb8');
    gr.addColorStop(0.4, '#f6d2e2');
    gr.addColorStop(1, '#a8668a');
    g.fillStyle = gr;
    // 欄干の柱（ふくらんだ形）
    g.beginPath();
    g.moveTo(bx + 2, base);
    g.quadraticCurveTo(bx - 1, base - h * 0.5, bx + 2, base - h);
    g.lineTo(bx + 6, base - h);
    g.quadraticCurveTo(bx + 9, base - h * 0.5, bx + 6, base);
    g.closePath();
    g.fill();
  }
  // 笠石
  g.fillStyle = '#b77596';
  g.fillRect(px, base - h - 7, T, 8);
  g.fillStyle = '#f9dbe8';
  g.fillRect(px, base - h - 7, T, 2);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(px, base - h, T, 1);
  // 台座
  g.fillStyle = '#a8668a';
  g.fillRect(px, base - 3, T, 4);
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(px, base - h - 8, T, h + 12); }
  g.restore();
}

/** 縦に続く手すり（横から見た欄干）：笠石が縦に続き、柱が手前に並ぶ。回廊の側（左か右）に寄せる */
function drawRailSide(g, map, x, y, T, dim) {
  const bal = (dx) => map.decoAt?.(x + dx, y) === DECO.BALCONY;
  const side = bal(-1) ? -1 : bal(1) ? 1 : 0;
  const px = x * T;
  const py = y * T;
  const cx = px + T / 2 + side * T * 0.28;
  const h = T * 0.42;
  g.save();
  // 柱（2 本）
  for (let k = 0; k < 2; k++) {
    const by = py + T * (0.35 + 0.5 * k);
    const gr = g.createLinearGradient(cx - 4, 0, cx + 4, 0);
    gr.addColorStop(0, '#d79bb8');
    gr.addColorStop(0.4, '#f6d2e2');
    gr.addColorStop(1, '#a8668a');
    g.fillStyle = gr;
    g.fillRect(cx - 4, by - h, 8, h);
    g.fillStyle = 'rgba(30,8,24,0.3)';
    g.fillRect(cx + 4, by - 3, 10, 4);
  }
  // 笠石（縦に続く）
  g.fillStyle = '#b77596';
  g.fillRect(cx - 6, py - h * 0.4, 12, T);
  g.fillStyle = '#f9dbe8';
  g.fillRect(cx - 6, py - h * 0.4, 3, T);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(cx + 5, py - h * 0.4, 1, T);
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(cx - 8, py - h, 20, T + h); }
  g.restore();
}

/** 回廊の下（1 階の床）：上の回廊の縁が、段（大理石の面）になり、影を落とす。床を描いたあとに */
export function drawBalconyDrop(g, map, x, y, T) {
  const up = (dx, dy) => { const d = map.decoAt?.(x + dx, y + dy); return d === DECO.BALCONY || d === DECO.RAIL; };
  if (map.decoAt?.(x, y) === DECO.BALCONY || map.decoAt?.(x, y) === DECO.RAIL || map.decoAt?.(x, y) === DECO.STEPS) return;
  const px = x * T;
  const py = y * T;
  if (up(0, -1)) {
    const H = Math.round(RISE * 0.7);
    const gr = g.createLinearGradient(0, py, 0, py + H);
    gr.addColorStop(0, '#c88aa9');
    gr.addColorStop(1, '#8a5374');
    g.fillStyle = gr;
    g.fillRect(px, py, T, H);
    g.fillStyle = 'rgba(255,240,248,0.5)';
    g.fillRect(px, py, T, 2);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    for (let k = 0; k < 2; k++) g.fillRect(px + (k ? T * 0.5 : 0), py + H * 0.5, 1, H * 0.5);
    const sh = g.createLinearGradient(0, py + H, 0, py + H + T * 0.45);
    sh.addColorStop(0, 'rgba(20,4,16,0.55)');
    sh.addColorStop(1, 'rgba(20,4,16,0)');
    g.fillStyle = sh;
    g.fillRect(px, py + H, T, T * 0.45);
  }
  if (up(-1, 0)) {
    const sh = g.createLinearGradient(px, 0, px + T * 0.5, 0);
    sh.addColorStop(0, 'rgba(20,4,16,0.5)');
    sh.addColorStop(1, 'rgba(20,4,16,0)');
    g.fillStyle = sh;
    g.fillRect(px, py, T * 0.5, T);
  }
  if (up(1, 0)) {
    const sh = g.createLinearGradient(px + T, 0, px + T * 0.7, 0);
    sh.addColorStop(0, 'rgba(20,4,16,0.35)');
    sh.addColorStop(1, 'rgba(20,4,16,0)');
    g.fillStyle = sh;
    g.fillRect(px + T * 0.7, py, T * 0.3, T);
  }
}

/** 湯船：床より一段低い水面。まわりは縁石。湯がゆらめき、光の網が揺れる */
export function drawPoolTile(g, map, x, y, T, time, { dim = false } = {}) {
  const px = x * T;
  const py = y * T;
  const water = (dx, dy) => map.tileAt(x + dx, y + dy) === TILE.WALL && map.decoAt?.(x + dx, y + dy) === DECO.WATER;
  g.save();
  // 水：つながった水面（縁に近いほど明るく浅い・真ん中は深く濃い）
  g.fillStyle = '#9c4f80';
  g.fillRect(px, py, T, T);
  const edgeGlow = (x0, y0, x1, y1) => {
    const gr = g.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(240,150,200,0.45)');
    gr.addColorStop(1, 'rgba(240,150,200,0)');
    g.fillStyle = gr;
    g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.max(Math.abs(x1 - x0), T), Math.max(Math.abs(y1 - y0), T));
  };
  if (!water(0, -1)) edgeGlow(px, py, px, py + T * 0.6);
  if (!water(0, 1)) edgeGlow(px, py + T, px, py + T * 0.4);
  if (!water(-1, 0)) edgeGlow(px, py, px + T * 0.5, py);
  if (!water(1, 0)) edgeGlow(px + T, py, px + T * 0.5, py);
  // 水底の光の模様（世界の座標なので、マスの境目でつながる）
  g.save();
  g.beginPath();
  g.rect(px, py, T, T);
  g.clip();
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 5; k++) {
    const yy = py + k * 14 + ((y * 37) % 14);
    g.strokeStyle = 'rgba(255,200,230,0.12)';
    g.lineWidth = 1.2;
    g.beginPath();
    for (let j = 0; j <= 8; j++) {
      const xx = px + (j / 8) * T;
      const w = (x * T + (j / 8) * T);
      const yv = yy + Math.sin(time * 1.3 + w * 0.07 + k * 2.1) * 4 + Math.sin(time * 0.8 + w * 0.031 + k) * 3;
      if (j) g.lineTo(xx, yv); else g.moveTo(xx, yv);
    }
    g.stroke();
  }
  g.restore();
  // さざ波の光
  for (let i = 0; i < 2; i++) {
    const sx = px + Math.floor(tileHash(x, y, 60 + i) * (T - 14)) + Math.round(Math.sin(time * 1.6 + x * 0.7 + i) * 3);
    const sy = py + 12 + i * 22 + Math.floor(tileHash(x, y, 62 + i) * 6);
    g.globalAlpha = 0.45 + 0.25 * Math.sin(time * 2 + y + i);
    g.fillStyle = '#ffe6f2';
    g.fillRect(sx, sy, 10, 2);
    g.globalAlpha = 1;
  }
  // 2026-12-08：浮かぶ薔薇の花びら（その場で、ゆっくり回る）と、花の灯籠（ろうそくの小さな炎と、水面の映りこみ）
  {
    const inner = water(0, -1) && water(-1, 0) && water(1, 0) && water(0, 1);
    for (let k = 0; k < 3; k++) {
      if (tileHash(x, y, 70 + k) > 0.55) continue;
      const a = time * 0.35 + k * 2.1 + x;
      const cx = px + 10 + tileHash(x, y, 73 + k) * (T - 20) + Math.cos(a) * 3;
      const cy = py + 12 + tileHash(x, y, 76 + k) * (T - 22) + Math.sin(a) * 2;
      g.fillStyle = 'rgba(60,10,40,0.3)';
      g.beginPath(); g.ellipse(cx + 1, cy + 1.5, 3.4, 2, a * 0.6, 0, Math.PI * 2); g.fill();
      g.fillStyle = k % 2 ? '#ff4f94' : '#e0306e';
      g.beginPath(); g.ellipse(cx, cy, 3.4, 2, a * 0.6, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,200,225,0.5)'; g.fillRect(cx - 1, cy - 1, 1.5, 1);
    }
    if (inner && tileHash(x, y, 80) < 0.22) {
      const bob = Math.sin(time * 1.1 + x * 1.7 + y) * 1.2;
      const cx = px + T / 2 + (tileHash(x, y, 81) - 0.5) * 18;
      const cy = py + T / 2 + (tileHash(x, y, 82) - 0.5) * 14 + bob;
      const fl = 0.85 + 0.15 * Math.sin(time * 9 + x * 3) + 0.08 * Math.sin(time * 14 + y);
      g.save();
      g.globalCompositeOperation = 'lighter';
      const halo = g.createRadialGradient(cx, cy + 6, 1, cx, cy + 6, 20 * fl);
      halo.addColorStop(0, 'rgba(255,190,150,0.35)'); halo.addColorStop(1, 'rgba(255,120,180,0)');
      g.fillStyle = halo; g.fillRect(cx - 22, cy - 16, 44, 44);
      g.fillStyle = `rgba(255,220,170,${(0.35 * fl).toFixed(3)})`;   // 炎の映りこみ（下へ、ゆれる）
      g.fillRect(cx - 1, cy + 8, 2, 7 + 2 * Math.sin(time * 4 + x));
      g.restore();
      // 花の台（桃色の蓮）
      for (let p = 0; p < 8; p++) {
        const ang = (p / 8) * Math.PI * 2;
        g.fillStyle = p % 2 ? '#ffb6d6' : '#ff86b8';
        g.beginPath(); g.ellipse(cx + Math.cos(ang) * 5, cy + Math.sin(ang) * 3, 4, 2.2, ang, 0, Math.PI * 2); g.fill();
      }
      g.fillStyle = '#fff0f6'; g.beginPath(); g.ellipse(cx, cy - 1, 3.5, 2.4, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffe9a0'; g.beginPath(); g.ellipse(cx, cy - 4 - fl, 1.6, 3 * fl, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fffbe8'; g.fillRect(cx - 0.5, cy - 4, 1, 1.6);
    }
  }
  // 縁石と、縁が水面に落とす影（奥の縁は影が深い）
  const rim = '#d8b4c8';
  const rimDark = '#8a6278';
  if (!water(0, -1)) {
    g.fillStyle = 'rgba(40,10,30,0.45)';
    g.fillRect(px, py, T, 12);
    g.fillStyle = rimDark;
    g.fillRect(px, py, T, 6);
    g.fillStyle = rim;
    g.fillRect(px, py, T, 3);
  }
  if (!water(-1, 0)) {
    g.fillStyle = 'rgba(40,10,30,0.3)';
    g.fillRect(px, py, 8, T);
    g.fillStyle = rim;
    g.fillRect(px, py, 4, T);
  }
  if (!water(1, 0)) {
    g.fillStyle = rimDark;
    g.fillRect(px + T - 4, py, 4, T);
  }
  if (!water(0, 1)) {
    // 手前の縁：縁石の上面と、内側の壁（水面より上の段）
    g.fillStyle = '#6e4a60';
    g.fillRect(px, py + T - 10, T, 4);
    g.fillStyle = rim;
    g.fillRect(px, py + T - 6, T, 6);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(px, py + T - 6, T, 1);
  }
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(px, py, T, T); }
  g.restore();
}

/** 回廊（2 階の床）：桃色の大理石。手前の縁は、一段高い */
export function drawBalconyTile(g, map, x, y, T) {
  const px = x * T;
  const py = y * T;
  const v = tileHash(x, y, 41);
  const gr = g.createLinearGradient(px, py, px + T, py + T);
  gr.addColorStop(0, v < 0.5 ? '#efd2e1' : '#ead0dd');
  gr.addColorStop(1, '#d9b3c7');
  g.fillStyle = gr;
  g.fillRect(px, py, T, T);
  // 大理石の筋
  g.strokeStyle = 'rgba(170,110,140,0.25)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(px + v * T, py);
  g.bezierCurveTo(px + T * 0.3, py + T * 0.4, px + T * 0.7, py + T * 0.5, px + T * (1 - v), py + T);
  g.stroke();
  // 目地
  g.fillStyle = 'rgba(150,90,120,0.35)';
  g.fillRect(px, py, T, 1);
  g.fillRect(px, py, 1, T);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(px + 1, py + 1, T - 1, 1);
  if (tileHash(x, y, 200) < 0.15) {   // 桃色の石の象嵌（ハート）
    g.fillStyle = '#ff9dcc';
    const cx = px + T / 2;
    const cy = py + T / 2;
    g.beginPath();
    g.moveTo(cx, cy + 5);
    g.bezierCurveTo(cx - 8, cy - 1, cx - 4, cy - 7, cx, cy - 3);
    g.bezierCurveTo(cx + 4, cy - 7, cx + 8, cy - 1, cx, cy + 5);
    g.fill();
  }
}

/** 上がる階段：段ごとに、踏み面（明るい）と蹴上げ（暗い） */
export function drawStepsTile(g, x, y, T) {
  const px = x * T;
  const py = y * T;
  const n = 5;
  const sh = T / n;
  for (let i = 0; i < n; i++) {
    const sy = py + i * sh;
    const k = i / n;
    g.fillStyle = rgb(236, 206, 222, -40 * k);   // 踏み面
    g.fillRect(px + 2, sy, T - 4, sh * 0.6);
    g.fillStyle = rgb(170, 120, 150, -40 * k);   // 蹴上げ
    g.fillRect(px + 2, sy + sh * 0.6, T - 4, sh * 0.4);
    g.fillStyle = 'rgba(255,255,255,0.4)';
    g.fillRect(px + 2, sy, T - 4, 1);
  }
  g.fillStyle = '#8a5a76';
  g.fillRect(px, py, 2, T);
  g.fillRect(px + T - 2, py, 2, T);
  g.fillStyle = '#ffd36b';
  g.font = 'bold 13px sans-serif';
  g.textAlign = 'center';
  g.fillText('▲', px + T / 2, py + T / 2 + 5);
}

/** 見えていない壁の暗がり（立体の高さぶん） */
export function dimRaised(g, x, y, T, face) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(x * T, y * T - RISE, T, T + (face ? RISE : 0));
}

/**
 * 燭台のまわりの明かり（壁とキャラを描いたあと、足し合わせで）：壁の面・近くのキャラが、桃色に照らされる。
 *   光の中を、小さな桃色の粒がゆっくり昇る
 */
export function drawTorchGlow(g, map, x0, x1, y0, y1, T, time) {
  if (!canMake()) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let y = y0 - 1; y <= y1 + 1; y++) {
    for (let x = x0 - 2; x <= x1 + 2; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      const i = y * map.w + x;
      if (!map.explored[i] || !map.visible[i] || !torchAt(map, x, y) || skip?.(x, y)) continue;
      const seed = x * 31 + y;
      const f = 1 + 0.07 * Math.sin(time * 9 + seed) + 0.05 * Math.sin(time * 15.3 + seed * 2);
      const cx = x * T + T / 2;
      const cy = y * T + T - RISE + Math.round(RISE * 0.32);
      const R = T * 1.7 * f;
      const gr = g.createRadialGradient(cx, cy, 2, cx, cy, R);
      gr.addColorStop(0, 'rgba(255,150,205,0.16)');
      gr.addColorStop(1, 'rgba(255,150,205,0)');
      g.fillStyle = gr;
      g.fillRect(cx - R, cy - R, R * 2, R * 2);
      // 昇る粒
      for (let k = 0; k < 4; k++) {
        const life = 3.2;
        const t = (time + tileHash(x, y, 900 + k) * life) % life;
        const u = t / life;
        const sx = cx + (tileHash(x, y, 910 + k) - 0.5) * T * 1.2 + Math.sin(time * 1.3 + k * 2) * 6;
        const sy = cy + T * 0.6 - u * T * 1.4;
        const a = Math.sin(u * Math.PI) * 0.55;
        g.fillStyle = `rgba(255,190,225,${a.toFixed(3)})`;
        g.fillRect(Math.round(sx), Math.round(sy), 2, 2);
      }
    }
  }
  g.restore();
}

// ================= 遠近（2026-12-02。ui/perspective.js） =================
//   P：persp（カメラ）。座標は寄っていない画面の座標（ワールド − カメラ）。cam：{ x, y }（カメラ）
//   壁は、高さ WH の箱：上面（天板）・手前の面（南）・横の面（カメラの側に向いているときだけ）
const SL = 4;   // 遠近で貼るときの、細切れの数（ゆがみを小さく）

function shelfCapTile(T, x, y) {
  return cached(`shelfcap:${T}:${x},${y}`, T, T, (g) => {
    g.fillStyle = '#4a2c1c';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#6b4128';
    g.fillRect(2, 2, T - 4, T - 4);
    g.fillStyle = 'rgba(255,220,180,0.12)';
    for (let i = 0; i < 4; i++) g.fillRect(4, 8 + i * 14, T - 8, 1);
    const cols = ['#c2446f', '#4f6fc2', '#7fae4f', '#d4a24f', '#9c5fc2', '#e8e0d0'];
    const nStack = 1 + Math.floor(tileHash(x, y, 301) * 2);
    for (let k = 0; k < nStack; k++) {
      const sx = 6 + Math.floor(tileHash(x, y, 310 + k) * (T - 30));
      const sy = 10 + Math.floor(tileHash(x, y, 320 + k) * (T - 30));
      const nb = 2 + Math.floor(tileHash(x, y, 330 + k) * 3);
      for (let b = 0; b < nb; b++) {
        g.fillStyle = cols[Math.floor(tileHash(x, y, 340 + k * 5 + b) * cols.length)];
        g.fillRect(sx + (b % 2), sy - b * 4, 18, 4);
        g.fillStyle = '#f3e6cf';
        g.fillRect(sx + (b % 2) + 1, sy - b * 4 + 1, 16, 1);
      }
    }
  });
}
function shelfFaceTile(T, x, y) {
  return cached(`shelfface:${T}:${x},${y}`, T, RISE, (g) => drawShelfFace(g, x, y, 0, 0, T));
}

/** 平らな面（高さ h）を、細切れの平行四辺形で貼る：src の (0..T, 0..T) を、[x0, x0+T]×[y0, y0+T] へ */
//   2026-12-04：外形で切りぬいて貼る（perspective.flat。遠くの壁の上面のギザギザを無くした）
function paintFlat(g, P, src, x0, y0, T, h) {
  P.flat(g, src, 0, 0, T, T, x0, y0, x0 + T, y0 + T, h, SL);
}

/** 遠近の壁（WH：高さ。ワールドの量） */
//   faceImg / capImg（2026-12-02）：手前の面・上面の絵を差しかえる（大娼館の壁紙 など）
export function drawWallPersp(g, map, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, shelf = false, WH = 110, faceImg: faceOver = null, capImg = null, torch = true } = {}) {
  if (!canMake()) return;
  const x0 = x * T - cam.x;
  const x1 = x0 + T;
  const y0 = y * T - cam.y;
  const y1 = y0 + T;
  const face = map.openAt ? map.openAt(x, y + 1) : map.tileAt(x, y + 1) !== TILE.WALL;
  const westOpen = !solidAt(map, x - 1, y);
  const eastOpen = !solidAt(map, x + 1, y);
  const showW = westOpen && P.tx < x0;
  const showE = eastOpen && P.tx > x1;
  const faceImg = faceOver ?? (shelf ? shelfFaceTile(T, x, y) : faceTile(T, Math.floor(tileHash(x, y, 22) * FACE_VARIANTS)));
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  // 横の面（奥から手前へ、細切れ）。手前の面より暗い
  // 2026-12-03：壁が高くなったので、模様は縦に繰り返す（引き伸ばさない）。段の数
  const reps = Math.max(1, Math.round(WH / RISE));
  const seg = WH / reps;
  const side = (sx, shade) => {
    P.side(g, faceImg, sx, y0, y1, WH, 0, { reps, n: SL, sw: T, sh: RISE });   // 2026-12-04：外形で切りぬいて（下の辺のギザギザを無くした）
    // 横の面の影：黒を重ねず、乗算で（壁の色を残したまま暗く）
    shadeQuad(g, [P.ground(sx, y0, WH), P.ground(sx, y1, WH), P.ground(sx, y1, 0), P.ground(sx, y0, 0)], shade);
  };
  if (showW) side(x0, 0.4);
  if (showE) side(x1, 0.35);
  // 上面（天板）
  paintFlat(g, P, capImg ?? (shelf ? shelfCapTile(T, x, y) : capTile(T, Math.floor(tileHash(x, y, 21) * CAP_VARIANTS))), x0, y0, T, WH);
  {
    const deep = (dx, dy) => { const xx = x + dx; const yy = y + dy; return xx < 0 || yy < 0 || xx >= map.w || yy >= map.h || (map.tileAt(xx, yy) === TILE.WALL && !map.edge[yy * map.w + xx]); };
    const m = (!solidAt(map, x, y - 1) ? 1 : 0) | (westOpen ? 2 : 0) | (eastOpen ? 4 : 0) | (deep(0, -1) ? 8 : 0) | (deep(-1, 0) ? 16 : 0) | (deep(1, 0) ? 32 : 0) | (!face && deep(0, 1) ? 64 : 0) | (shelf ? 128 : 0);
    if (m & 127) paintFlat(g, P, cached(`capEdge:${T}:${m}`, T, T, (cg) => paintCapEdge(cg, m, T)), x0, y0, T, WH);
  }
  // 手前の面（南。同じ奥行きなので、ただの四角）
  if (face) {
    const tl = P.ground(x0, y1, WH);
    const tr = P.ground(x1, y1, WH);
    const bl = P.ground(x0, y1, 0);
    const br = P.ground(x1, y1, 0);
    drawFaceTrap(g, faceImg, tl, tr, bl, br, reps);
    faceLightTrap(g, tl, tr, bl, br, tl.s);
    g.fillStyle = shelf ? '#8a5a38' : '#8f7cc4';
    g.fillRect(tl.x, tl.y - 2 * tl.s, tr.x - tl.x, 3 * tl.s);
    const ew = 3 * tl.s;
    const ewb = 3 * bl.s;
    if (westOpen || map.tileAt(x - 1, y + 1) === TILE.WALL) shadeQuad(g, [tl, { x: tl.x + ew, y: tl.y }, { x: bl.x + ewb, y: bl.y }, bl], 0.7);
    if (eastOpen || map.tileAt(x + 1, y + 1) === TILE.WALL) shadeQuad(g, [{ x: tr.x - ew, y: tr.y }, tr, br, { x: br.x - ewb, y: br.y }], 0.7);
    if (!shelf && torch && torchAt(map, x, y)) {
      const f = P.ground(x0 + T / 2, y1, Math.min(WH * 0.62, 112));
      g.save();
      g.translate(f.x, f.y);
      g.scale(f.s, f.s);
      drawSconce(g, 0, 0, time, x * 31 + y, faceOver != null);
      g.restore();
    }
  }
  // 見えていない壁は暗く（2026-12-03：前は、手前の面が無い壁でも「手前の面のぶん」まで黒く塗っていて、
  //   すぐ前の壁に黒い縦の帯が出ていた。いまは、描いた面だけを、黒ではなく影の色で）
  if (dim) {
    const D = 0.55;
    shadeQuad(g, [P.ground(x0, y0, WH), P.ground(x1, y0, WH), P.ground(x1, y1, WH), P.ground(x0, y1, WH)], D);
    if (face) shadeQuad(g, [P.ground(x0, y1, WH), P.ground(x1, y1, WH), P.ground(x1, y1, 0), P.ground(x0, y1, 0)], D);
    if (showW) shadeQuad(g, [P.ground(x0, y0, WH), P.ground(x0, y1, WH), P.ground(x0, y1, 0), P.ground(x0, y0, 0)], D);
    if (showE) shadeQuad(g, [P.ground(x1, y0, WH), P.ground(x1, y1, WH), P.ground(x1, y1, 0), P.ground(x1, y0, 0)], D);
  }
  g.restore();
}

/** 遠近の鉄格子：タイルの中ほどの横一列に、鉄の棒が立つ */
export function drawBarsPersp(g, map, x, y, T, P, cam, { dim = false, base = 0, h = null } = {}) {
  if (base) { const P0 = P; P = { ...P0, ground: (wx, wy, hh = 0) => P0.ground(wx, wy, hh + base) }; }   // 地下室の格子（2026-12-02）
  // 2026-12-15：牢の鉄格子らしく、人より高く（前は腰の高さで、柵に見えた）。太い角の格子・上下と中ほどの横木・鋲・錆の筋・床の影
  const x0 = x * T - cam.x;
  const yb = y * T - cam.y + T * 0.72;
  const hb = h ?? T * 3.05;   // 約 195（主人公は約 170）。壁の低いステージは h で
  g.save();
  // 床に落ちる格子の影（奥へ、ななめに）
  {
    const a = P.ground(x0, yb, 0); const b = P.ground(x0 + T, yb, 0);
    const c = P.ground(x0 + T + 6, yb - T * 0.55, 0); const d = P.ground(x0 + 6, yb - T * 0.55, 0);
    g.fillStyle = 'rgba(8,2,14,0.22)';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill();
  }
  const rail = (h, w) => {
    const a = P.ground(x0, yb, h);
    const b = P.ground(x0 + T, yb, h);
    g.fillStyle = '#211c29';
    g.fillRect(a.x, a.y - w * a.s, b.x - a.x, w * a.s);
    g.fillStyle = '#7a7092';
    g.fillRect(a.x, a.y - w * a.s, b.x - a.x, Math.max(1, a.s * 1.2));
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(a.x, a.y, b.x - a.x, Math.max(1, a.s * 1.5));
    // 鋲
    g.fillStyle = '#a79cc0';
    for (let i = 0; i < 6; i++) { const q = P.ground(x0 + 4 + i * ((T - 8) / 5), yb, h - w / 2); g.fillRect(q.x - 1.2 * q.s, q.y - 1.2 * q.s, 2.4 * q.s, 2.4 * q.s); }
  };
  const n = 6;
  for (let i = 0; i < n; i++) {
    const bx = x0 + 4 + i * ((T - 8) / (n - 1)) - 3;
    const top = P.ground(bx, yb, hb);
    const bot = P.ground(bx, yb, 0);
    const w = 6 * bot.s;
    const gr = g.createLinearGradient(top.x, 0, top.x + w, 0);
    gr.addColorStop(0, '#2c2638');
    gr.addColorStop(0.3, '#b4aad0');
    gr.addColorStop(0.55, '#6c6286');
    gr.addColorStop(1, '#1a1622');
    g.fillStyle = gr;
    g.fillRect(top.x, top.y, w, bot.y - top.y);
    // 錆の筋（格子ごとに決まった位置）：下ほど濃い
    const rh = tileHash(x * 7 + i, y, 1501);
    const ry0 = top.y + (bot.y - top.y) * (0.35 + 0.4 * rh);
    const rg = g.createLinearGradient(0, ry0, 0, bot.y);
    rg.addColorStop(0, 'rgba(150,70,50,0)');
    rg.addColorStop(1, 'rgba(150,70,50,0.55)');
    g.fillStyle = rg;
    g.fillRect(top.x + w * 0.25, ry0, w * 0.5, bot.y - ry0);
    // 根もとの台座（床に埋めた鉄）
    g.fillStyle = '#16121c';
    g.fillRect(bot.x - w * 0.3, bot.y - 4 * bot.s, w * 1.6, 4 * bot.s);
  }
  rail(hb, 8);
  rail(hb * 0.52, 6);
  rail(16, 7);
  if (dim) {
    const a = P.ground(x0, yb, hb);
    const b = P.ground(x0 + T, yb, 0);
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(a.x, a.y - 8 * a.s, b.x - a.x, b.y - a.y + 8 * a.s);
  }
  g.restore();
}

/** 遠近の手すり（石の欄干）。横に続く手すりと、縦に続く手すり */
export function drawRailPersp(g, map, x, y, T, P, cam, { dim = false, base = 0 } = {}) {
  const rail = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.RAIL;
  if (base) { const P0 = P; P = { ...P0, ground: (wx, wy, hh = 0) => P0.ground(wx, wy, hh + base) }; }   // 台の上（回廊の高さ）に立つ
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const h = T * 0.55;
  g.save();
  const post = (wx, wy) => {
    const top = P.ground(wx, wy, h);
    const bot = P.ground(wx, wy, 0);
    const w = 7 * bot.s;
    const gr = g.createLinearGradient(top.x - w / 2, 0, top.x + w / 2, 0);
    gr.addColorStop(0, '#d79bb8');
    gr.addColorStop(0.4, '#f6d2e2');
    gr.addColorStop(1, '#a8668a');
    g.fillStyle = gr;
    g.fillRect(top.x - w / 2, top.y, w, bot.y - top.y);
  };
  const coping = (ax, ay, bx, by) => {
    const a = P.ground(ax, ay, h);
    const b = P.ground(bx, by, h);
    g.strokeStyle = '#b77596';
    g.lineWidth = 8 * a.s;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    g.strokeStyle = '#f9dbe8';
    g.lineWidth = 2 * a.s;
    g.beginPath(); g.moveTo(a.x, a.y - 3 * a.s); g.lineTo(b.x, b.y - 3 * b.s); g.stroke();
  };
  if ((rail(0, -1) || rail(0, 1)) && !rail(-1, 0) && !rail(1, 0)) {
    const bal = (dx) => map.decoAt?.(x + dx, y) === DECO.BALCONY;
    const cx = x0 + T / 2 + (bal(-1) ? -1 : bal(1) ? 1 : 0) * T * 0.28;
    post(cx, y0 + T * 0.3);
    post(cx, y0 + T * 0.8);
    coping(cx, y0, cx, y0 + T);
  } else {
    const yb = y0 + T * 0.7;
    for (let i = 0; i < 4; i++) post(x0 + 4 + i * ((T - 8) / 3), yb);
    coping(x0, yb, x0 + T, yb);
  }
  if (dim) {
    const a = P.ground(x0, y0 + T * 0.7, h);
    const b = P.ground(x0 + T, y0 + T * 0.7, 0);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(a.x, a.y - 6, b.x - a.x, b.y - a.y + 6);
  }
  g.restore();
}

/** 遠近の燭台の明かり（画面の座標で、足し合わせ）と昇る粒 */
export function drawTorchGlowPersp(g, map, xa, xb, ya, yb, T, P, cam, time, WH = 110, alphaOf = () => 1) {
  if (!canMake()) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let y = ya; y <= yb; y++) {
    for (let x = xa; x <= xb; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      const i = y * map.w + x;
      if (!map.explored[i] || !map.visible[i] || !torchAt(map, x, y)) continue;
      const al = alphaOf(x, y);   // 手前で溶けている壁・遠くの端の燭台は、光も弱く（2026-12-24）
      if (al <= 0.02) continue;
      g.globalAlpha = al;
      const seed = x * 31 + y;
      const f = 1 + 0.07 * Math.sin(time * 9 + seed) + 0.05 * Math.sin(time * 15.3 + seed * 2);
      const c = P.ground(x * T - cam.x + T / 2, (y + 1) * T - cam.y, Math.min(WH * 0.62, 112));   // 燭台と同じ高さ（2026-12-15：壁を高くしたので）
      const R = T * 1.8 * f * c.s;
      const gr = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, R);
      gr.addColorStop(0, 'rgba(255,150,205,0.18)');
      gr.addColorStop(1, 'rgba(255,150,205,0)');
      g.fillStyle = gr;
      g.fillRect(c.x - R, c.y - R, R * 2, R * 2);
      for (let k = 0; k < 4; k++) {
        const life = 3.2;
        const t = (time + tileHash(x, y, 900 + k) * life) % life;
        const u = t / life;
        const sx = c.x + ((tileHash(x, y, 910 + k) - 0.5) * T * 1.2 + Math.sin(time * 1.3 + k * 2) * 6) * c.s;
        const sy = c.y + (T * 0.5 - u * T * 1.6) * c.s;
        g.fillStyle = `rgba(255,190,225,${(Math.sin(u * Math.PI) * 0.55).toFixed(3)})`;
        g.fillRect(Math.round(sx), Math.round(sy), 2, 2);
      }
    }
  }
  g.restore();
}

// ---------------- GPU で描く壁（2026-12-04。ui/glScene.js。docs/webgl-plan.md） ----------------
//   drawWallPersp と同じ絵を、GPU にためる面として出す。影（乗算）は、面の色に影の色を掛けて表す（2D の乗算と同じ色になる）。
//   面の光（上ほど明るい）は、面を高さで 3 段に分けて、角ごとの色で。角の暗いすじ（幅 3）は、面を横に分けて
export const SHADE01 = (k) => { const m = (c) => (255 - (255 - c) * Math.max(0, Math.min(1, k))) / 255; return [m(SHADE_RGB[0]), m(SHADE_RGB[1]), m(SHADE_RGB[2])]; };
export const mulC = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
export const LIGHT_STOPS = [[0, 0], [0.55, 0.12], [0.88, 0.32], [1, 0.55]];
const SCONCE_LV = 12;
/** 燭台の絵（炎のゆらぎを SCONCE_LV 段に。body：金具と炎・glow：足し合わせる光）。2 倍の細かさで、64×64（論理） */
function sconceSprite(lv, part) {
  const f = 0.8 + (0.4 * lv) / (SCONCE_LV - 1);
  return cached(`sconceGL:${part}:${lv}`, 128, 128, (g) => {
    g.scale(2, 2);
    const cx = 32, cy = 32;
    if (part === 'fancy') { drawCandelabra(g, cx, cy, Math.asin(Math.max(-1, Math.min(1, (f - 1) / 0.14))) / 9, 0); return; }   // 三本の枝の燭台（屋敷・娼館）：光もいっしょに
    if (part === 'glow') {
      const glow = g.createRadialGradient(cx, cy, 1, cx, cy, 22 * f);
      glow.addColorStop(0, 'rgba(255,150,210,0.55)');
      glow.addColorStop(1, 'rgba(255,120,190,0)');
      g.fillStyle = glow;
      g.fillRect(cx - 24, cy - 24, 48, 48);
      return;
    }
    g.fillStyle = '#2a2030';
    g.fillRect(cx - 5, cy + 6, 10, 3);
    g.fillRect(cx - 1, cy + 9, 2, 6);
    g.fillStyle = '#c9a25f';
    g.fillRect(cx - 4, cy + 4, 8, 3);
    g.fillStyle = '#ffe6a8';
    g.fillRect(cx - 4, cy + 4, 8, 1);
    const h = 9 * f;
    g.fillStyle = '#ff5fae';
    g.beginPath(); g.moveTo(cx, cy - h); g.quadraticCurveTo(cx + 5, cy - 1, cx, cy + 4); g.quadraticCurveTo(cx - 5, cy - 1, cx, cy - h); g.fill();
    g.fillStyle = '#ffd6ec';
    g.beginPath(); g.moveTo(cx, cy - h * 0.55); g.quadraticCurveTo(cx + 2.5, cy, cx, cy + 3); g.quadraticCurveTo(cx - 2.5, cy, cx, cy - h * 0.55); g.fill();
  });
}

/** GPU で壁を描く（glScene が使えるときだけ。描けたら true）。引数は drawWallPersp と同じ */
export function drawWallGL(map, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, shelf = false, WH = 110, faceImg: faceOver = null, capImg: capOver = null, torch = true } = {}) {
  if (!canMake() || !glSceneActive()) return false;
  const x0 = x * T - cam.x;
  const x1 = x0 + T;
  const y0 = y * T - cam.y;
  const y1 = y0 + T;
  const face = map.openAt ? map.openAt(x, y + 1) : map.tileAt(x, y + 1) !== TILE.WALL;
  const westOpen = !solidAt(map, x - 1, y);
  const eastOpen = !solidAt(map, x + 1, y);
  const showW = westOpen && P.tx < x0;
  const showE = eastOpen && P.tx > x1;
  const faceImg = faceOver ?? (shelf ? shelfFaceTile(T, x, y) : faceTile(T, Math.floor(tileHash(x, y, 22) * FACE_VARIANTS)));
  const reps = Math.max(1, Math.round(WH / RISE));
  const fw = faceImg.width;
  const fh = faceImg.height * reps;
  const dimC = dim ? SHADE01(0.55) : [1, 1, 1];
  const col = (c) => [c[0], c[1], c[2], alpha];
  const G = (wx, wy, h) => P.ground(wx, wy, h);
  // 横の面
  const side = (sx, shade) => {
    const c = col(mulC(SHADE01(shade), dimC));
    glQuad(faceImg, G(sx, y0, WH), G(sx, y1, WH), G(sx, y1, 0), G(sx, y0, 0), 0, 0, fw, fh, c);
  };
  if (showW) side(x0, 0.4);
  if (showE) side(x1, 0.35);
  // 上面
  const capImg = capOver ?? (shelf ? shelfCapTile(T, x, y) : capTile(T, Math.floor(tileHash(x, y, 21) * CAP_VARIANTS)));
  const cA = G(x0, y0, WH), cB = G(x1, y0, WH), cC = G(x1, y1, WH), cD = G(x0, y1, WH);
  glQuad(capImg, cA, cB, cC, cD, 0, 0, capImg.width, capImg.height, col(dimC));
  {
    const deep = (dx, dy) => { const xx = x + dx; const yy = y + dy; return xx < 0 || yy < 0 || xx >= map.w || yy >= map.h || (map.tileAt(xx, yy) === TILE.WALL && !map.edge[yy * map.w + xx]); };
    const m = (!solidAt(map, x, y - 1) ? 1 : 0) | (westOpen ? 2 : 0) | (eastOpen ? 4 : 0) | (deep(0, -1) ? 8 : 0) | (deep(-1, 0) ? 16 : 0) | (deep(1, 0) ? 32 : 0) | (!face && deep(0, 1) ? 64 : 0) | (shelf ? 128 : 0);
    if (m & 127) glQuad(cached(`capEdge:${T}:${m}`, T, T, (cg) => paintCapEdge(cg, m, T)), cA, cB, cC, cD, 0, 0, T, T, col(dimC));
  }
  if (face) {
    // 横の分け目：角の暗いすじ（幅 3。ワールドの量）
    const edgeK = SHADE01(0.7);
    const wEdge = westOpen || map.tileAt(x - 1, y + 1) === TILE.WALL;
    const eEdge = eastOpen || map.tileAt(x + 1, y + 1) === TILE.WALL;
    const xs = [[x0, x0 + 3, wEdge], [x0 + 3, x1 - 3, false], [x1 - 3, x1, eEdge]];
    for (let b = 0; b < LIGHT_STOPS.length - 1; b++) {
      const [t0, k0] = LIGHT_STOPS[b];
      const [t1, k1] = LIGHT_STOPS[b + 1];
      const h0 = WH * (1 - t0), h1 = WH * (1 - t1);
      const v0 = fh * t0, v1 = fh * t1;
      const l0 = mulC(SHADE01(k0), dimC), l1 = mulC(SHADE01(k1), dimC);
      for (const [a, bx, edge] of xs) {
        const u0 = ((a - x0) / T) * fw, u1 = ((bx - x0) / T) * fw;
        const e = edge ? edgeK : [1, 1, 1];
        const top = col(mulC(l0, e)), bot = col(mulC(l1, e));
        glQuad(faceImg, G(a, y1, h0), G(bx, y1, h0), G(bx, y1, h1), G(a, y1, h1), u0, v0, u1, v1, [top, top, bot, bot]);
      }
    }
    const tl = G(x0, y1, WH), tr = G(x1, y1, WH);
    // 上のふちの光（faceLight の白いすじ）
    const hl = [1, 0.882, 0.961, 0.10 * alpha];
    glQuad(null, tl, tr, G(x1, y1, WH - 4), G(x0, y1, WH - 4), 0, 0, 0, 0, hl);
    // 天板の手前のふち（画面にまっすぐな帯）
    const rimC = shelf ? [0x8a / 255, 0x5a / 255, 0x38 / 255] : [0x8f / 255, 0x7c / 255, 0xc4 / 255];
    const s = tl.s;
    glQuad(null, { x: tl.x, y: tl.y - 2 * s }, { x: tr.x, y: tl.y - 2 * s }, { x: tr.x, y: tl.y + s }, { x: tl.x, y: tl.y + s }, 0, 0, 0, 0, col(mulC(rimC, dimC)));
    if (!shelf && torch && torchAt(map, x, y)) glSconce(G(x0 + T / 2, y1, Math.min(WH * 0.62, 112)), time, x * 31 + y, faceOver != null, col(dimC));
  }
  return true;
}

/** GPU で燭台（fp：画面の点 persp.ground。fancy：三本の枝。c：色） */
export function glSconce(fp, time, seed, fancy, c) {
  const f = 1 + 0.12 * Math.sin(time * 9 + seed) + 0.08 * Math.sin(time * 15.3 + seed * 2);
  const lv = Math.max(0, Math.min(SCONCE_LV - 1, Math.round(((f - 0.8) / 0.4) * (SCONCE_LV - 1))));
  const r = 32 * fp.s;
  const q = [{ x: fp.x - r, y: fp.y - r }, { x: fp.x + r, y: fp.y - r }, { x: fp.x + r, y: fp.y + r }, { x: fp.x - r, y: fp.y + r }];
  if (fancy) { glQuad(sconceSprite(lv, 'fancy'), ...q, 0, 0, 128, 128, c); return; }
  glQuad(sconceSprite(lv, 'body'), ...q, 0, 0, 128, 128, c);
  glQuad(sconceSprite(lv, 'glow'), ...q, 0, 0, 128, 128, c, 'add');
}

/**
 * 遠近の下り階段（出口。2026-12-15）：床に開いた口から、奥へ石の段が下りていく。
 *   前は床に平らな絵で、遠近の画面では床の模様に見えた。口の四角で切りぬき、その中に
 *   奥の壁・横の壁・段（深いほど暗い）と、下から昇る桃色の光。口のまわりは縁石。
 *   x0, y0：マスの左上（カメラを引いた座標）
 */
/** 下り階段の口の色（石の地下迷宮・草原の土と木） */
export const STAIRWELL_PAL = {
  stone: { rim: '#4c3f68', wallW: '#3a2d54', wallE: '#30254a', wallN: '#2a2040', riser: [70, 52, 98], tread: [150, 128, 190], capTop: '#8a78b4', capFront: '#4e3f70', capSide: '#3e3160', postTop: '#a898d0', postFront: '#5a4a80', postSide: '#45386a', lip: '#6d5c96' },
  city: { rim: '#3c3850', wallW: '#4a4560', wallE: '#3e3a54', wallN: '#34304a', riser: [84, 78, 104], tread: [150, 146, 172], capTop: '#5a5670', capFront: '#2c2a3a', capSide: '#24222e', postTop: '#ff7ac0', postFront: '#3a2a44', postSide: '#2e2238', lip: '#c8b850' },   // 地下へ下りる口（地下鉄の入り口のような）。段鼻は黄色の滑り止め
  mansion: { rim: '#5a2a3a', wallW: '#4a2232', wallE: '#3e1c2a', wallN: '#341622', riser: [120, 40, 64], tread: [214, 120, 150], capTop: '#f2dce6', capFront: '#a8788e', capSide: '#8a5a70', postTop: '#f0c860', postFront: '#a8803a', postSide: '#806028', lip: '#e8c060' },   // 屋敷：深紅の絨毯の段・白い大理石の手すり・金の親柱
  meadow: { rim: '#5a4024', wallW: '#4a321e', wallE: '#3e2a18', wallN: '#34230f', riser: [92, 62, 36], tread: [168, 128, 84], capTop: '#a07448', capFront: '#5e3e22', capSide: '#4a3019', postTop: '#b8885a', postFront: '#6a4626', postSide: '#52361c', lip: '#8a6038' },
};

export function drawStairwellPersp(g, P, x0, y0, T, time = 0, { dim = false, seed = 0, pal = null } = {}) {
  const C = { ...STAIRWELL_PAL.stone, ...(pal ?? {}) };
  const G = (x, y, h = 0) => P.ground(x, y, h);
  const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); g.closePath(); g.fill(); };
  const m = 7;                       // 縁石の幅
  const ax = x0 + m, bx = x0 + T - m, ay = y0 + m, by = y0 + T - m;
  const D = 150;                     // 穴の深さ（奥の段の下は闇）
  const N = 7;
  g.save();
  // 縁石：口のまわりの敷石（少し明るい・角に目地）
  poly([G(x0, y0), G(x0 + T, y0), G(x0 + T, y0 + T), G(x0, y0 + T)], C.rim);
  for (const [p, q] of [[[x0, y0], [x0 + T, y0]], [[x0, y0 + T * 0.5], [ax, y0 + T * 0.5]], [[bx, y0 + T * 0.5], [x0 + T, y0 + T * 0.5]], [[x0 + T * 0.5, y0], [x0 + T * 0.5, ay]]]) {
    const a = G(p[0], p[1]); const b = G(q[0], q[1]);
    g.strokeStyle = 'rgba(20,10,34,0.55)'; g.lineWidth = Math.max(1, a.s);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  // 口の中だけに描く
  g.save();
  g.beginPath();
  { const c = [G(ax, ay), G(bx, ay), G(bx, by), G(ax, by)]; g.moveTo(c[0].x, c[0].y); for (const q of c.slice(1)) g.lineTo(q.x, q.y); g.closePath(); }
  g.clip();
  // 奥の闇
  poly([G(ax, ay, 0), G(bx, ay, 0), G(bx, by, -D), G(ax, by, -D)], '#0c0614');
  // 横の壁（内側の面）：カメラから見える側だけ。石積みの目地
  const sideWall = (wx, face) => {
    poly([G(wx, ay, 0), G(wx, by, 0), G(wx, by, -D), G(wx, ay, -D)], face);
    g.strokeStyle = 'rgba(10,4,20,0.5)'; g.lineWidth = 1;
    for (let r = 1; r < 6; r++) { const hh = -r * 24; const p = G(wx, ay, hh); const q = G(wx, by, hh); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
    // 深いほど闇に沈む
    const t = G(wx, ay, 0); const u = G(wx, ay, -D);
    const gr = g.createLinearGradient(0, t.y, 0, u.y);
    gr.addColorStop(0, 'rgba(8,2,16,0)'); gr.addColorStop(1, 'rgba(8,2,16,0.85)');
    poly([G(wx, ay, 0), G(wx, by, 0), G(wx, by, -D), G(wx, ay, -D)], gr);
  };
  if (P.tx > ax + 2) sideWall(ax, C.wallW);
  if (P.tx < bx - 2) sideWall(bx, C.wallE);
  // 奥の壁（こちらを向く面）
  {
    const pts = [G(ax, ay, 0), G(bx, ay, 0), G(bx, ay, -D), G(ax, ay, -D)];
    poly(pts, C.wallN);
    g.strokeStyle = 'rgba(10,4,20,0.55)'; g.lineWidth = 1;
    for (let r = 1; r < 6; r++) { const p = G(ax, ay, -r * 22); const q = G(bx, ay, -r * 22); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
  }
  // 段：奥（口のふちのすぐ下）から手前へ下りていく。蹴上げがこちらを向く（手前の深い段は、手前のふちに隠れる）
  const step = (by - ay) / N;
  const rise = step * 1.05;
  for (let k = 0; k < N; k++) {
    const h = -(k + 1) * rise;
    const ty0 = ay + k * step;
    const ty1 = ty0 + step;
    const kk = k / (N - 1);
    // 蹴上げ（奥の段との段差。こちらを向く面）
    poly([G(ax, ty0, h + rise), G(bx, ty0, h + rise), G(bx, ty0, h), G(ax, ty0, h)], rgb(...C.riser, -44 * kk));
    // 踏み面
    poly([G(ax, ty0, h), G(bx, ty0, h), G(bx, ty1, h), G(ax, ty1, h)], rgb(...C.tread, -96 * kk));
    // 段の鼻の光・すり減った真ん中
    const a = G(ax, ty0, h + rise); const b = G(bx, ty0, h + rise);
    g.fillStyle = `rgba(240,220,255,${(0.7 * (1 - kk * 0.7)).toFixed(3)})`;
    g.fillRect(a.x, a.y, b.x - a.x, Math.max(1, 1.4 * a.s));
    const c0 = G(ax + (bx - ax) * 0.3, ty0, h); const c1 = G(ax + (bx - ax) * 0.7, ty1, h);
    g.fillStyle = `rgba(0,0,0,${(0.08 + 0.05 * tileHash(seed, k, 1601)).toFixed(3)})`;
    g.fillRect(c0.x, c0.y, c1.x - c0.x, c1.y - c0.y);
  }
  // 段の下の闇：手前ほど深く沈む
  {
    const t = G(ax, ay, 0); const u = G(ax, by, -N * rise);
    const gr = g.createLinearGradient(0, t.y, 0, u.y);
    gr.addColorStop(0, 'rgba(8,2,16,0)'); gr.addColorStop(1, 'rgba(8,2,16,0.75)');
    poly([G(ax, ay, 0), G(bx, ay, 0), G(bx, by, -N * rise), G(ax, by, -N * rise)], gr);
  }
  // 下から昇る桃色の光（脈打つ）
  {
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.1 + seed);
    const c = G((ax + bx) / 2, ay + (by - ay) * 0.45, -D * 0.35);
    const r = (bx - ax) * c.s * 1.1;
    const gr = g.createRadialGradient(c.x, c.y, 1, c.x, c.y, r);
    gr.addColorStop(0, `rgba(255,120,190,${(0.55 + 0.18 * pulse).toFixed(3)})`);
    gr.addColorStop(0.5, `rgba(220,80,160,${(0.16 + 0.06 * pulse).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(160,40,120,0)');
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = gr;
    g.fillRect(c.x - r, c.y - r * 1.6, r * 2, r * 2.6);
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
  // 口のふち：奥のふちは光り、手前のふちは厚い石の段鼻
  {
    const a = G(ax, ay); const b = G(bx, ay);
    g.fillStyle = 'rgba(230,200,255,0.35)';
    g.fillRect(a.x, a.y - Math.max(1, a.s), b.x - a.x, Math.max(1, 1.5 * a.s));
    const c = G(ax, by); const d = G(bx, by);
    g.fillStyle = C.lip;
    g.fillRect(c.x, c.y - 2 * c.s, d.x - c.x, Math.max(1, 2 * c.s));
    g.fillStyle = 'rgba(255,170,220,0.28)';
    g.fillRect(c.x, c.y, d.x - c.x, Math.max(1, 1.5 * c.s));
  }
  // 低い石の囲い（西・東・奥。手前は入り口）：角に柱、上に笠石
  {
    const H = 20, Hp = 30, t = 5;
    const box = (x0b, y0b, x1b, y1b, hh, top, front, side) => {
      if (P.tx > x1b) poly([G(x1b, y0b, hh), G(x1b, y1b, hh), G(x1b, y1b, 0), G(x1b, y0b, 0)], side);
      if (P.tx < x0b) poly([G(x0b, y0b, hh), G(x0b, y1b, hh), G(x0b, y1b, 0), G(x0b, y0b, 0)], side);
      poly([G(x0b, y1b, hh), G(x1b, y1b, hh), G(x1b, y1b, 0), G(x0b, y1b, 0)], front);
      poly([G(x0b, y0b, hh), G(x1b, y0b, hh), G(x1b, y1b, hh), G(x0b, y1b, hh)], top);
    };
    box(ax - t, ay - t, bx + t, ay, H, C.capTop, C.capFront, C.capSide);            // 奥
    box(ax - t, ay, ax, by, H, C.capTop, C.capFront, C.capSide);                    // 西
    box(bx, ay, bx + t, by, H, C.capTop, C.capFront, C.capSide);                    // 東
    for (const [px, py] of [[ax - t - 1, ay - t - 1], [bx - 1, ay - t - 1], [ax - t - 1, by - t], [bx - 1, by - t]]) box(px, py, px + t + 2, py + t + 1, Hp, C.postTop, C.postFront, C.postSide);
    // 手前の柱の上に、小さな桃色の灯
    const fl = 0.6 + 0.4 * Math.sin(time * 6 + seed);
    for (const px of [ax - t / 2, bx + t / 2]) {
      const q = G(px, by - t / 2, Hp + 4);
      const r = 9 * q.s;
      const gr = g.createRadialGradient(q.x, q.y, 0.5, q.x, q.y, r * 2.4);
      gr.addColorStop(0, `rgba(255,220,240,${(0.9 * fl).toFixed(3)})`); gr.addColorStop(0.3, `rgba(255,120,200,${(0.45 * fl).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,90,180,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(q.x - r * 2.4, q.y - r * 2.4, r * 4.8, r * 4.8); g.globalCompositeOperation = 'source-over';
    }
  }
  // 口から立ちのぼる淡い靄と、小さなハート
  {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const ph = (time * 0.35 + i / 3 + tileHash(seed, i, 1607)) % 1;
      const p = G(ax + (bx - ax) * (0.25 + 0.5 * tileHash(seed, i, 1609)), ay + (by - ay) * 0.5, ph * 70);
      const al = Math.sin(ph * Math.PI) * 0.5;
      const s = 3.2 * p.s;
      g.fillStyle = `rgba(255,150,210,${al.toFixed(3)})`;
      g.beginPath();
      g.moveTo(p.x, p.y + s * 0.9);
      g.bezierCurveTo(p.x - s * 1.4, p.y - s * 0.1, p.x - s * 0.6, p.y - s * 1.2, p.x, p.y - s * 0.4);
      g.bezierCurveTo(p.x + s * 0.6, p.y - s * 1.2, p.x + s * 1.4, p.y - s * 0.1, p.x, p.y + s * 0.9);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }
  if (dim) poly([G(x0, y0), G(x0 + T, y0), G(x0 + T, y0 + T), G(x0, y0 + T)], 'rgba(0,0,0,0.5)');
  g.restore();
}

/**
 * 遠近の上り階段（淫魔城の出口。2026-12-15）：前は床に平らな絵。奥へ上がる深紅の絨毯の段と、
 *   いちばん上に金のアーチ（中は桃色の光の帳。上の階へ続く）。x0, y0：マスの左上（カメラを引いた座標）
 */
export function drawStairsUpPersp(g, P, x0, y0, T, time = 0, { dim = false, seed = 0, base = 0 } = {}) {
  const G = (x, y, h = 0) => P.ground(x, y, h + base);
  const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); g.closePath(); g.fill(); };
  const m = 6;
  const ax = x0 + m, bx = x0 + T - m, ay = y0 + 4, by = y0 + T - 2;
  const N = 5;
  const step = (by - ay) / N;
  const rise = 9;
  g.save();
  // 床に落ちる影
  poly([G(ax - 2, ay), G(bx + 4, ay), G(bx + 8, by + 3), G(ax + 2, by + 3)], 'rgba(10,0,8,0.3)');
  // 段：奥（高い）から手前へ。箱を重ねる（手前の箱が、奥の箱の下を隠す）
  for (let k = N - 1; k >= 0; k--) {
    const h = (k + 1) * rise;
    const ya = by - (k + 1) * step;
    const yb = by - k * step;
    if (P.tx < ax) poly([G(ax, ya, h), G(ax, yb, h), G(ax, yb, 0), G(ax, ya, 0)], '#4a1024');
    if (P.tx > bx) poly([G(bx, ya, h), G(bx, yb, h), G(bx, yb, 0), G(bx, ya, 0)], '#4a1024');
    poly([G(ax, yb, h), G(bx, yb, h), G(bx, yb, 0), G(ax, yb, 0)], '#7a1838');                 // 蹴上げ
    poly([G(ax, ya, h), G(bx, ya, h), G(bx, yb, h), G(ax, yb, h)], '#c0305a');                 // 踏み面（絨毯）
    poly([G(ax + 4, ya, h), G(bx - 4, ya, h), G(bx - 4, yb, h), G(ax + 4, yb, h)], 'rgba(255,120,170,0.18)');
    const a = G(ax, yb, h); const b = G(bx, yb, h);
    g.fillStyle = '#ffd36b';                                                                       // 金の段鼻
    g.fillRect(a.x, a.y - Math.max(1, a.s), b.x - a.x, Math.max(1, 1.6 * a.s));
    // 絨毯押さえの金の棒
    const c = G(ax + 3, yb, h + 0.5); const d = G(bx - 3, yb, h + 0.5);
    g.fillStyle = 'rgba(255,220,140,0.7)';
    g.fillRect(c.x, c.y, d.x - c.x, Math.max(1, a.s));
  }
  // いちばん上の金のアーチと、光の帳
  {
    const top = N * rise;
    const H = 132;
    const pw = 5;
    const yA = ay + 2;
    const veil = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const wx = ax + pw + (bx - ax - 2 * pw) * t;
      const hh = top + H - 18 + Math.sin(Math.PI * t) * 18;
      veil.push(G(wx, yA, hh));
    }
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.8 + seed);
    const lo = [G(bx - pw, yA, top), G(ax + pw, yA, top)];
    const gTop = veil[Math.floor(n / 2)];
    const gr = g.createLinearGradient(0, gTop.y, 0, lo[0].y);
    gr.addColorStop(0, `rgba(255,190,225,${(0.55 + 0.15 * pulse).toFixed(3)})`);
    gr.addColorStop(0.6, `rgba(255,110,180,${(0.35 + 0.1 * pulse).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(255,90,170,0.12)');
    g.globalCompositeOperation = 'lighter';
    poly([...veil, ...lo], gr);
    // 昇っていく小さなハート
    for (let i = 0; i < 3; i++) {
      const ph = (time * 0.4 + i / 3 + tileHash(seed, i, 1701)) % 1;
      const p = G(ax + (bx - ax) * (0.3 + 0.4 * tileHash(seed, i, 1703)), yA, top + 10 + ph * (H - 30));
      const s = 3 * p.s;
      g.fillStyle = `rgba(255,220,240,${(Math.sin(ph * Math.PI) * 0.8).toFixed(3)})`;
      g.beginPath();
      g.moveTo(p.x, p.y + s * 0.9);
      g.bezierCurveTo(p.x - s * 1.4, p.y - s * 0.1, p.x - s * 0.6, p.y - s * 1.2, p.x, p.y - s * 0.4);
      g.bezierCurveTo(p.x + s * 0.6, p.y - s * 1.2, p.x + s * 1.4, p.y - s * 0.1, p.x, p.y + s * 0.9);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    // 柱（金）とアーチの縁
    for (const px of [ax, bx - pw]) {
      poly([G(px, yA, top + H - 18), G(px + pw, yA, top + H - 18), G(px + pw, yA, top), G(px, yA, top)], '#c9a24a');
      poly([G(px + 1, yA, top + H - 18), G(px + 2.2, yA, top + H - 18), G(px + 2.2, yA, top), G(px + 1, yA, top)], 'rgba(255,240,190,0.7)');
    }
    g.strokeStyle = '#ffd36b';
    g.lineWidth = Math.max(1.5, 4 * gTop.s);
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = G(ax + (bx - ax) * t, yA, top + H - 18 + Math.sin(Math.PI * t) * 22);
      if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
    }
    g.stroke();
    // かなめ石のハート
    const k = G((ax + bx) / 2, yA, top + H + 6);
    const s = 5 * k.s;
    g.fillStyle = '#ff4f9a';
    g.beginPath();
    g.moveTo(k.x, k.y + s * 0.9);
    g.bezierCurveTo(k.x - s * 1.4, k.y - s * 0.1, k.x - s * 0.6, k.y - s * 1.2, k.x, k.y - s * 0.4);
    g.bezierCurveTo(k.x + s * 0.6, k.y - s * 1.2, k.x + s * 1.4, k.y - s * 0.1, k.x, k.y + s * 0.9);
    g.fill();
  }
  if (dim) poly([G(x0, y0, 0), G(x0 + T, y0, 0), G(x0 + T, y0 + T, 0), G(x0, y0 + T, 0)], 'rgba(0,0,0,0.45)');
  g.restore();
}
