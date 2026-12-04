// File: src/ui/brothel3d.js
// ステージ 5「大娼館 桃源楼」を、遠近の見下ろしで描く（2026-12-02。ui/perspective.js・dungeonView.drawPersp）。
//   壁：深紅の壁紙（金の縦縞と小さなハート）・金の長押・黒漆の腰板。上面は暗い葡萄色。ところどころ桃色の灯り（ステージ 1 の燭台と同じ光）
//   鏡張りの壁：壁の手前の面に、金の枠の鏡がはまる（光の筋がゆっくり流れる）。大きな姿見は、壁より背が高く、上にハート
//   個室の扉（閉じている）：立った両開きの扉（奥ほど小さい）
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

/** 壁紙の手前の面（T × RISE。ステージ 1 の壁と同じ大きさ） */
function wallpaper(T, v) {
  return cached(`bWall:${T}:${v}`, T, RISE, (g) => {
    const H = RISE;
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#7a1838');
    gr.addColorStop(1, '#4a0c22');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, H);
    // 金の縦縞と、小さなハートの模様
    for (let sx = 4; sx < T; sx += 16) {
      g.fillStyle = 'rgba(255,211,107,0.22)';
      g.fillRect(sx, 10, 1, H - 26);
    }
    for (let k = 0; k < 4; k++) {
      const hx = 10 + ((k * 16 + v * 5) % (T - 16));
      const hy = 18 + (k % 2) * 18;
      g.fillStyle = 'rgba(255,143,192,0.28)';
      g.fillRect(hx, hy, 2, 2); g.fillRect(hx + 3, hy, 2, 2); g.fillRect(hx, hy + 2, 5, 2); g.fillRect(hx + 1, hy + 4, 3, 1); g.fillRect(hx + 2, hy + 5, 1, 1);
    }
    // 金の長押（上）と、黒漆の腰板（下）
    g.fillStyle = '#c9a24a';
    g.fillRect(0, 6, T, 3);
    g.fillStyle = '#ffe6a0';
    g.fillRect(0, 6, T, 1);
    g.fillStyle = '#1a0a12';
    g.fillRect(0, H - 16, T, 16);
    g.fillStyle = '#c9a24a';
    g.fillRect(0, H - 17, T, 2);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(4, H - 12, T - 8, 1);
    // 上のふちの影
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(0, 0, T, 4);
  });
}
function capTop(T) {
  return cached(`bCap:${T}`, T, T, (g) => {
    g.fillStyle = '#2a0a1a';
    g.fillRect(0, 0, T, T);
    for (let i = 0; i < 50; i++) {
      g.fillStyle = tileHash(i, 1, 1901) < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,180,210,0.05)';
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

/** 個室の扉（閉じている）：立った両開きの扉 */
function doorSprite(T) {
  return cached(`bDoor:${T}`, T, 96, (g) => {
    g.fillStyle = '#2a0818';
    g.fillRect(2, 0, T - 4, 96);
    g.fillStyle = '#c9a24a';
    g.fillRect(2, 0, T - 4, 4);
    for (const dx of [6, T / 2 + 1]) {
      const gr = g.createLinearGradient(dx, 0, dx + T / 2 - 7, 0);
      gr.addColorStop(0, '#d0487f');
      gr.addColorStop(1, '#9a2458');
      g.fillStyle = gr;
      g.fillRect(dx, 6, T / 2 - 7, 88);
      g.fillStyle = '#ff8fc0';
      g.fillRect(dx + 4, 12, T / 2 - 15, 3);
      g.strokeStyle = 'rgba(255,211,107,0.6)';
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
