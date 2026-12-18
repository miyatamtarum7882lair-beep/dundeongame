// File: src/ui/mapRealism.js
// マップを、少しリアルに見せる重ね描き（2026-11-29）。どのステージの床・壁の上にも、うすく重ねる。
//   ・床の質感：粒・石のすき間・ひび・しみ（地形ごとに 12 通りを 1 度だけ作って、使い回す）
//   ・壁ぎわの影：壁に接した床が、壁の側から暗くなる（奥行き）
//   ・明かり：主人公のまわりがほんのり暖かく明るく、遠くほど暗い（地形ごとの空気の色）
import { TILE } from '../dungeon/generate.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる

/** マスごとの決まった乱数（0〜1） */
export function tileHash(x, y, k = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(k | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const canMake = () => typeof document !== 'undefined';
function canvasOf(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// 地形ごとの質感の色
const KIND = {
  stone: { dark: '0,0,0', light: '255,240,255', seams: true, cracks: 0.35, stains: 0.35, grain: 46 },
  carpet: { dark: '30,0,10', light: '255,200,220', seams: false, cracks: 0, stains: 0.25, grain: 60 },
  grass: { dark: '10,30,5', light: '230,255,200', seams: false, cracks: 0, stains: 0.3, grain: 54 },
  city: { dark: '0,0,10', light: '220,220,255', seams: true, cracks: 0.25, stains: 0.45, grain: 50 },
  dream: { dark: '20,0,30', light: '255,220,255', seams: false, cracks: 0, stains: 0.15, grain: 30 }
};

const texCache = gpuCache(new Map());
function floorTex(kind, v, T) {
  const key = `${kind}:${v}:${T}`;
  if (texCache.has(key)) return texCache.get(key);
  const K = KIND[kind] ?? KIND.stone;
  const c = canvasOf(T, T);
  const g = c.getContext('2d');
  const r = (k) => tileHash(v, k, 77);
  // 粒（暗い粒と、明るい粒）
  for (let k = 0; k < K.grain; k++) {
    const dark = r(k * 3) < 0.6;
    g.fillStyle = `rgba(${dark ? K.dark : K.light},${(dark ? 0.06 + 0.08 * r(k * 3 + 1) : 0.03 + 0.04 * r(k * 3 + 1)).toFixed(3)})`;
    const s = r(k * 3 + 2) < 0.8 ? 1 : 2;
    g.fillRect(Math.floor(r(k * 5 + 7) * T), Math.floor(r(k * 7 + 11) * T), s, s);
  }
  // しみ（ぼんやり暗い）
  if (r(901) < K.stains) {
    const cx = r(902) * T;
    const cy = r(903) * T;
    const rad = T * (0.18 + 0.3 * r(904));
    const grad = g.createRadialGradient(cx, cy, 1, cx, cy, rad);
    grad.addColorStop(0, `rgba(${K.dark},0.16)`);
    grad.addColorStop(1, `rgba(${K.dark},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, T, T);
  }
  // 石のすき間（不ぞろいな敷石）：暗い線と、その下にうすい光
  if (K.seams) {
    const sx = Math.floor(T * (0.3 + 0.4 * r(950)));
    const sy = Math.floor(T * (0.3 + 0.4 * r(951)));
    g.fillStyle = `rgba(${K.dark},0.22)`;
    g.fillRect(0, sy, T, 1);
    g.fillRect(sx, 0, 1, sy);
    g.fillRect(Math.floor(T * (0.15 + 0.7 * r(952))), sy, 1, T - sy);
    g.fillStyle = `rgba(${K.light},0.05)`;
    g.fillRect(0, sy + 1, T, 1);
    g.fillRect(sx + 1, 0, 1, sy);
  }
  // ひび（細い折れ線）
  if (r(960) < K.cracks) {
    g.strokeStyle = `rgba(${K.dark},0.3)`;
    g.lineWidth = 1;
    g.beginPath();
    let x = r(961) * T;
    let y = r(962) * T;
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (r(963 + k) - 0.5) * T * 0.4;
      y += (r(970 + k) - 0.3) * T * 0.3;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  texCache.set(key, c);
  return c;
}

/** 床の質感（kind：stone・carpet・grass・city・dream） */
export function drawFloorTexture(g, kind, x, y, T) {
  if (!canMake()) return;
  const v = Math.floor(tileHash(x, y, 3) * 12);
  g.drawImage(floorTex(kind, v, T), x * T, y * T);
}

// 壁ぎわの影（上・左・右・下）。強さごとに 1 度だけ作る
const shadowCache = gpuCache(new Map());
function shadowTex(side, T, a) {
  const key = `${side}:${T}:${a}`;
  if (shadowCache.has(key)) return shadowCache.get(key);   // 色は乗算の影（drawWallShadow で multiply）
  const c = canvasOf(T, T);
  const g = c.getContext('2d');
  const len = side === 'top' ? T * 0.42 : side === 'bottom' ? T * 0.14 : T * 0.24;
  const grad = side === 'top' ? g.createLinearGradient(0, 0, 0, len)
    : side === 'bottom' ? g.createLinearGradient(0, T, 0, T - len)
      : side === 'left' ? g.createLinearGradient(0, 0, len, 0) : g.createLinearGradient(T, 0, T - len, 0);
  const k = side === 'top' ? 1 : side === 'bottom' ? 0.45 : 0.7;
  grad.addColorStop(0, `rgba(74,50,104,${Math.min(1, a * k * 1.5).toFixed(3)})`);   // 2026-12-03：乗算の影（黒くしない）
  grad.addColorStop(1, 'rgba(74,50,104,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, T, T);
  shadowCache.set(key, c);
  return c;
}

/** 壁に接した床の影（a：強さ。草原はうすく） */
export function drawWallShadow(g, map, x, y, T, a = 0.5) {
  if (!canMake()) return;
  const wall = (dx, dy) => map.tileAt(x + dx, y + dy) === TILE.WALL;
  const px = x * T;
  const py = y * T;
  g.save();
  g.globalCompositeOperation = 'multiply';
  if (wall(0, -1)) g.drawImage(shadowTex('top', T, a), px, py);
  if (wall(-1, 0)) g.drawImage(shadowTex('left', T, a), px, py);
  if (wall(1, 0)) g.drawImage(shadowTex('right', T, a), px, py);
  if (wall(0, 1)) g.drawImage(shadowTex('bottom', T, a), px, py);
  g.restore();
}

// 地形ごとの明かり：dark（遠くの暗さの色）・a（いちばん暗いところ）・warm（主人公のまわりの暖かい光の色と強さ）
const MOOD = {
  dungeon: { dark: '8,4,20', a: 0.42, warm: '255,190,150', w: 0.08 },
  meadow: { dark: '12,22,8', a: 0.18, warm: '255,240,190', w: 0.05 },
  city: { dark: '10,0,22', a: 0.22, warm: '255,170,210', w: 0.09 },   // 繁華街は、もともと夜で暗いので、うすく
  dream: { dark: '20,0,30', a: 0.3, warm: '255,190,240', w: 0.07 },
  brothel: { dark: '20,0,10', a: 0.4, warm: '255,180,150', w: 0.1 }
};

/** 明かり（画面の座標で。主人公のまわりは明るく、遠くほど暗い・ふちはさらに暗い） */
export function drawLighting(g, mood, hx, hy, lw, lh, T, time = 0) {
  const M = MOOD[mood] ?? MOOD.dungeon;
  const flick = 1 + 0.03 * Math.sin(time * 7.3) + 0.02 * Math.sin(time * 13.1);   // たいまつのような、ゆらぎ
  const inner = T * 3.2 * flick;
  const outer = Math.max(lw, lh) * 0.78;
  g.save();
  const dark = g.createRadialGradient(hx, hy, inner, hx, hy, outer);
  dark.addColorStop(0, `rgba(${M.dark},0)`);
  dark.addColorStop(0.55, `rgba(${M.dark},${(M.a * 0.55).toFixed(3)})`);
  dark.addColorStop(1, `rgba(${M.dark},${M.a.toFixed(3)})`);
  g.fillStyle = dark;
  g.fillRect(0, 0, lw, lh);
  // 主人公のまわりの暖かい光（足し合わせ）
  g.globalCompositeOperation = 'lighter';
  const warm = g.createRadialGradient(hx, hy, 4, hx, hy, inner * 1.15);
  warm.addColorStop(0, `rgba(${M.warm},${(M.w * flick).toFixed(3)})`);
  warm.addColorStop(1, `rgba(${M.warm},0)`);
  g.fillStyle = warm;
  g.fillRect(hx - inner * 1.2, hy - inner * 1.2, inner * 2.4, inner * 2.4);
  g.restore();
}

// ---------------- 明かりの地図（2026-12-03）：部屋は暗く、燭台・シャンデリア・主人公の手もとだけが明るい ----------------
//   lights：画面の座標の明かり { x, y, r（半径）, ry（縦の半径。床に落ちる光は横長）, i（強さ 0〜1）, col（色 'r,g,b'）, glow（色の足し合わせの強さ） }
//   暗さは黒ではなく、その場所の色の夜（DARK）。明かりのところだけ、くり抜く
const DARK = {
  dungeon: { dark: '14,6,30', a: 0.66 },
  brothel: { dark: '26,4,22', a: 0.6 },
  mansion: { dark: '22,6,28', a: 0.62 }
};
let lightCanvas = null;
export function drawLightMap(g, mood, lights, lw, lh, time = 0) {
  if (typeof document === 'undefined') return;
  const M = DARK[mood] ?? DARK.dungeon;
  lightCanvas ??= document.createElement('canvas');
  const c = lightCanvas;
  if (c.width !== lw || c.height !== lh) { c.width = lw; c.height = lh; }
  const lg = c.getContext('2d');
  lg.setTransform(1, 0, 0, 1, 0, 0);
  lg.globalCompositeOperation = 'source-over';
  lg.clearRect(0, 0, lw, lh);
  lg.fillStyle = `rgba(${M.dark},${M.a})`;
  lg.fillRect(0, 0, lw, lh);
  // 明かりのところを、くり抜く（重なるほど明るい）
  lg.globalCompositeOperation = 'destination-out';
  for (const L of lights) {
    if (L.x < -L.r || L.y < -L.r || L.x > lw + L.r || L.y > lh + L.r) continue;
    const ry = L.ry ?? L.r;
    lg.save();
    lg.translate(L.x, L.y);
    lg.scale(1, ry / L.r);
    const gr = lg.createRadialGradient(0, 0, 0, 0, 0, L.r);
    gr.addColorStop(0, `rgba(0,0,0,${Math.min(1, L.i).toFixed(3)})`);
    gr.addColorStop(0.45, `rgba(0,0,0,${(Math.min(1, L.i) * 0.62).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    lg.fillStyle = gr;
    lg.fillRect(-L.r, -L.r, L.r * 2, L.r * 2);
    lg.restore();
  }
  g.save();
  g.drawImage(c, 0, 0);
  // 明かりの色（桃色・暖色）を、足し合わせで
  g.globalCompositeOperation = 'lighter';
  for (const L of lights) {
    if (!L.glow || L.x < -L.r || L.y < -L.r || L.x > lw + L.r || L.y > lh + L.r) continue;
    const f = 1 + 0.05 * Math.sin(time * 8 + L.x * 0.01) + 0.03 * Math.sin(time * 13.7 + L.y * 0.02);
    const r = L.r * 0.8 * f;
    const ry = (L.ry ?? L.r) * 0.8 * f;
    g.save();
    g.translate(L.x, L.y);
    g.scale(1, ry / r);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, `rgba(${L.col ?? '255,150,200'},${L.glow.toFixed(3)})`);
    gr.addColorStop(1, `rgba(${L.col ?? '255,150,200'},0)`);
    g.fillStyle = gr;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }
  // 画面のふち：少しだけ暗く（目の焦点）
  g.globalCompositeOperation = 'source-over';
  const v = g.createRadialGradient(lw / 2, lh * 0.6, Math.min(lw, lh) * 0.45, lw / 2, lh * 0.6, Math.max(lw, lh) * 0.8);
  v.addColorStop(0, `rgba(${M.dark},0)`);
  v.addColorStop(1, `rgba(${M.dark},0.35)`);
  g.fillStyle = v;
  g.fillRect(0, 0, lw, lh);
  g.restore();
}
