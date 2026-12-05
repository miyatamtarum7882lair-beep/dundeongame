// File: src/ui/brothel3d.js
// 最後のステージ「淫魔城」（2026-12-05：大娼館からリワーク）を、遠近の見下ろしで描く（2026-12-02。ui/perspective.js・dungeonView.drawPersp）。
//   壁：黒紫の石積み・桃色の垂れ幕（ハートの紋章）・ステンドグラスの細い窓・金の線の腰帯。上面は暗い紫。ところどころ桃色の灯り
//   鏡張りの壁：壁の手前の面に、金の枠の鏡がはまる（光の筋がゆっくり流れる）。大きな姿見は、壁より背が高く、上にハート
//   寝室の扉（閉じている）：立った両開きの扉（奥ほど小さい）。黒紫の木に、黒い鉄の帯
import { TILE, DECO } from '../dungeon/generate.js';
import { RISE, drawWallPersp, drawWallGL } from './dungeon3d.js';
import { glSceneActive, glSceneFlush } from './glScene.js';
import { tileHash } from './mapRealism.js';

const canMake = () => typeof document !== 'undefined';
const cache = new Map();
function cached(key, w, h, paint) {
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    paint(c.getContext('2d'));
    cache.set(key, c);
  }
  return c;
}

/** 城の壁の手前の面（T × RISE。ステージ 1 の壁と同じ大きさ。2026-12-05：淫魔城の、黒紫の石積み）
 *   v（0〜5）：0・3 は桃色の垂れ幕（ハートの紋章）、5 はステンドグラスの細い窓、ほかは石だけ */
function wallpaper(T, v) {
  return cached(`bWall:${T}:${v}`, T, RISE, (g) => {
    const H = RISE;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#3a2244');
    gr.addColorStop(1, '#1e1026');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, H);
    // 石積み：段ごとに半分ずらした目地
    const rowH = 12;
    for (let r = 0, y = 4; y < H; r++, y += rowH) {
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(0, y, T, 1);
      const off = (r % 2) * (T / 4);
      for (let x = off; x < T; x += T / 2) g.fillRect(Math.round(x), y, 1, rowH);
      g.fillStyle = 'rgba(255,190,230,0.06)';
      g.fillRect(0, y + 1, T, 1);
      for (let k = 0; k < 3; k++) {   // 石のまだら
        g.fillStyle = tileHash(r, k + v * 7, 1911) < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(200,150,220,0.07)';
        g.fillRect(Math.floor(tileHash(r, k, 1912 + v) * (T - 4)), y + 3 + Math.floor(tileHash(k, r, 1913) * (rowH - 5)), 3, 2);
      }
    }
    if (v === 0 || v === 3) {
      // 桃色の垂れ幕：上から下がって、先がとがる。まん中にハートの紋章
      const bw = Math.round(T * 0.42);
      const bx = Math.round((T - bw) / 2);
      const bh = H - 26;
      g.fillStyle = '#b0306e';
      g.fillRect(bx, 8, bw, bh);
      for (let i = 0; i < bw / 2; i++) g.fillRect(bx + i, 8 + bh + Math.floor(i / 2) - Math.floor(bw / 4), bw - 2 * i, 1);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(bx + 2, 8, 2, bh);
      g.fillStyle = '#ffd36b';
      g.fillRect(bx, 10, bw, 2);
      const hx = bx + Math.floor(bw / 2) - 4;
      const hy = 22;
      g.fillStyle = '#ffd6ec';
      g.fillRect(hx, hy, 3, 3); g.fillRect(hx + 5, hy, 3, 3); g.fillRect(hx, hy + 2, 8, 3); g.fillRect(hx + 1, hy + 5, 6, 1); g.fillRect(hx + 2, hy + 6, 4, 1); g.fillRect(hx + 3, hy + 7, 2, 1);
    } else if (v === 5) {
      // ステンドグラスの細い窓（上が尖る）
      const ww = 8;
      const wx = Math.round(T / 2 - ww / 2);
      const cols = ['#ff7ac0', '#c98aff', '#ffd36b', '#8fd0ff'];
      for (let y = 14; y < H - 22; y += 4) for (let x = 0; x < ww; x += 4) {
        g.fillStyle = cols[(x / 4 + y / 4) % cols.length];
        g.globalAlpha = 0.75;
        g.fillRect(wx + x, y, 4, 4);
      }
      g.globalAlpha = 1;
      g.fillStyle = '#1a0a12';
      g.fillRect(wx - 1, 12, ww + 2, 2);
      g.fillRect(wx + ww / 2 - 1, 10, 2, 2);
    }
    // 腰の石の帯（金の線）
    g.fillStyle = '#140a18';
    g.fillRect(0, H - 14, T, 14);
    g.fillStyle = '#c9a24a';
    g.fillRect(0, H - 15, T, 1);
    // 上のふちの影
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(0, 0, T, 4);
  });
}
function capTop(T) {
  return cached(`bCap:${T}`, T, T, (g) => {
    g.fillStyle = '#1e1226';
    g.fillRect(0, 0, T, T);
    for (let i = 0; i < 50; i++) {
      g.fillStyle = tileHash(i, 1, 1901) < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(220,170,255,0.05)';
      g.fillRect(Math.floor(tileHash(i, 2, 1902) * T), Math.floor(tileHash(i, 3, 1903) * T), 2, 2);
    }
  });
}

/** 壁 1 マス（鏡も） */
export function drawBrothelWallPersp(g, map, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, WH = 120, grand = false } = {}) {
  if (!canMake()) return;
  const v = Math.floor(tileHash(x, y, 31) * 6);
  // 2026-12-04：GPU が使えれば、壁は GPU にためる（ui/glScene.js）。鏡は 2D のまま（ためた壁を貼ってから、上に）
  const opts = { time, alpha, dim, WH, faceImg: wallpaper(T, v), capImg: capTop(T) };
  if (!(glSceneActive() && drawWallGL(map, x, y, T, P, cam, opts))) drawWallPersp(g, map, x, y, T, P, cam, opts);
  const mirror = map.decoAt?.(x, y) === DECO.MIRROR;
  if (!mirror || map.tileAt(x, y + 1) === TILE.WALL) return;
  glSceneFlush(g);
  // 鏡：手前の面に、金の枠。大きな姿見は、壁より背が高い
  const x0 = x * T - cam.x;
  const yF = (y + 1) * T - cam.y + 0.5;
  const top = grand ? WH * 1.35 : WH * 0.86;
  const bot = grand ? 2 : WH * 0.18;
  const a = P.ground(x0 + 6, yF, top);
  const b = P.ground(x0 + T - 6, yF, bot);
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  g.fillStyle = '#ffd36b';
  g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  const ix = a.x + 4 * a.s;
  const iy = a.y + 4 * a.s;
  const iw = b.x - a.x - 8 * a.s;
  const ih = b.y - a.y - 8 * a.s;
  const gr = g.createLinearGradient(ix, iy, ix, iy + ih);
  gr.addColorStop(0, '#ffe6f3');
  gr.addColorStop(0.5, '#c9b8ff');
  gr.addColorStop(1, '#8f7fd8');
  g.fillStyle = gr;
  g.fillRect(ix, iy, iw, ih);
  // 光の筋（ゆっくり流れる）
  const k = ((time * 0.35 + tileHash(x, y, 3)) % 1.6) - 0.3;
  g.save();
  g.beginPath();
  g.rect(ix, iy, iw, ih);
  g.clip();
  g.fillStyle = 'rgba(255,255,255,0.45)';
  const lx = ix + k * iw * 1.4;
  g.beginPath();
  g.moveTo(lx, iy); g.lineTo(lx + 8 * a.s, iy); g.lineTo(lx - 12 * a.s, iy + ih); g.lineTo(lx - 20 * a.s, iy + ih);
  g.closePath();
  g.fill();
  g.restore();
  if (grand) {
    const hx = (a.x + b.x) / 2;
    const s = a.s;
    g.fillStyle = '#ff4f9a';
    g.fillRect(hx - 6 * s, a.y - 10 * s, 5 * s, 5 * s);
    g.fillRect(hx + 1 * s, a.y - 10 * s, 5 * s, 5 * s);
    g.fillRect(hx - 4 * s, a.y - 5 * s, 8 * s, 4 * s);
  }
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); }
  g.restore();
}

/** 寝室の扉（閉じている）：立った両開きの扉。2026-12-05：淫魔城の、黒紫の木に黒い鉄の飾り（上がとがったアーチ） */
function doorSprite(T) {
  return cached(`bDoor2:${T}`, T, 96, (g) => {
    g.fillStyle = '#2a0818';
    g.fillRect(2, 0, T - 4, 96);
    g.fillStyle = '#c9a24a';
    g.fillRect(2, 0, T - 4, 4);
    for (const dx of [6, T / 2 + 1]) {
      const gr = g.createLinearGradient(dx, 0, dx + T / 2 - 7, 0);
      gr.addColorStop(0, '#5a2a5e');
      gr.addColorStop(1, '#3a1a40');
      g.fillStyle = gr;
      g.fillRect(dx, 6, T / 2 - 7, 88);
      g.fillStyle = '#16101a';   // 黒い鉄の帯
      g.fillRect(dx, 24, T / 2 - 7, 3);
      g.fillRect(dx, 70, T / 2 - 7, 3);
      g.fillStyle = '#ff8fc0';
      g.fillRect(dx + 4, 12, T / 2 - 15, 2);
      g.strokeStyle = 'rgba(255,143,192,0.35)';
      g.lineWidth = 1;
      g.strokeRect(dx + 4, 20, T / 2 - 15, 30);
      g.strokeRect(dx + 4, 56, T / 2 - 15, 30);
    }
    g.fillStyle = '#ffd36b';
    g.fillRect(T / 2 - 6, 50, 3, 8);
    g.fillRect(T / 2 + 3, 50, 3, 8);
    // 扉の上のハート
    g.fillStyle = '#ff4f9a';
    g.fillRect(T / 2 - 5, 1, 4, 3); g.fillRect(T / 2 + 1, 1, 4, 3);
  });
}
export function drawRoomDoorPersp(g, x, y, T, P, cam, { alpha = 1, dim = false } = {}) {
  const q = P.ground(x * T + T / 2 - cam.x, y * T + T * 0.55 - cam.y);
  const w = T * q.s;
  const h = 96 * q.s * 1.1;
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  g.drawImage(doorSprite(T), q.x - w / 2, q.y - h, w, h);
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(q.x - w / 2, q.y - h, w, h); }
  g.restore();
}
