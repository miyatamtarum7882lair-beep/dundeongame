// File: src/ui/profileEyes.js
// 銀髪のメイドは目の位置と髪の境界を保つため、表情差分を顔の上だけに描く。
import { tintPixels } from './hairTint.js';

const cache = new WeakMap();

export function eyeStep(lid, x, y, warm, wide) {
  if (lid === 2) return warm ? 3 : 1;
  if (lid === 3 || lid === 4) return 2;
  if (lid === 1 || lid === 5) return 14 + Math.sign(x);
  if (wide || lid === 6) return 16;
  return x || y ? 8 + Math.sign(x) + 3 * Math.sign(y) : -1;
}

const ramps = Object.freeze({
  dark: ['#a0666d', '#613650'], pink: ['#c1717c', '#91395e']
});

export function expressiveStep(profile, life, gx, gy) {
  if (life.recover && !life.lid) return 17;
  if (!life.wide && !life.lid) {
    const offsets = profile?.paint?.offsets;
    if (life.small) return (gy && offsets ? offsets[gy < 0 ? 'up' : 'down'] : 19) + Math.sign(gx);
    if (!gy && offsets?.[life.mood] != null) return offsets[life.mood] + Math.sign(gx);
  }
  return eyeStep(life.lid, gx, gy, life.warm || life.smile >= 2, life.wide);
}

function tile(profile, key, width, height, tone) {
  const paint = profile.paint;
  if (!cache.has(paint)) cache.set(paint, new Map());
  const store = cache.get(paint);
  const code = tone ? tone + key : key;
  if (!store.has(code)) {
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    const g = image.getContext('2d'), pixels = g.createImageData(width, height);
    const indices = atob(paint.tile[key]);
    for (let j = 0; j < indices.length; j++) {
      const c = indices.charCodeAt(j);
      if (!c) continue;
      if (tone && (c === 122 || c === 123) && j < width * 7) {
        const hex = parseInt(ramps[tone][c - 122].slice(1), 16);
        pixels.data.set([hex >> 16, hex >> 8 & 255, hex & 255], j * 4);
      } else pixels.data.set(profile.greetingColors[c], j * 4);
      pixels.data[j * 4 + 3] = 255;
    }
    g.putImageData(pixels, 0, 0);
    store.set(code, image);
  }
  return store.get(code);
}

// カップの投影位置を起点に、画面が大きいときだけ一筋の湯気を描く。
const vapour = new Map();
function teaMist([x, y, i]) {
  if (!vapour.has(i)) {
    const image = document.createElement('canvas');
    image.width = 5;
    image.height = 9;
    const g = image.getContext('2d');
    for (let n = 0; n < 9; n++) {
      g.globalAlpha = Math.min(i / 3, (9 - i) / 3, 1) * (0.24 + 0.046 * n);
      g.fillStyle = n === 1 || n === 7 ? '#e8bdc6' : '#fff8f1';
      g.fillRect(2 + Math.round(Math.sin(n * 0.64 + i * 0.50)), n, 1, 1);
    }
    vapour.set(i, image);
  }
  return { x, y, w: 5, h: 9, sx: 0, sy: 0, image: vapour.get(i) };
}

export function profileEyes(profile, frame, life, gx, gy) {
  const eyes = profile?.paint?.frames[frame];
  if (!eyes) return undefined;
  const i = expressiveStep(profile, life, gx, gy);
  const brow = tintedBrow(profile, frame, life.brow);
  const layers = i < 0 ? [] : eyes.map(([x, y, w, h, ids]) => ({ x, y, w, h, sx: 0, sy: 0, image: tile(profile, ids[i], w, h, life.brow) }));
  if (brow) layers.unshift(brow);
  if (life.steam && profile.steam?.[frame]) layers.push(teaMist(profile.steam[frame]));
  return layers.length ? layers : null;
}

// 髪を染めても、目の光と輪郭はそのまま。髪に隠れない眉の2色だけをなじませる。
const brows = new WeakMap();
const tones = new WeakMap();

// 細い毛先だけを視線・眉・まばたきの後に合成する。髪色ごとに小さなパッチを共有。
const veils = new WeakMap();
const shadeOf = new WeakMap();

export function fringeLayer(sheet, frame) {
  const profile = sheet.meta?.profile;
  const mask = profile?.paint?.veil?.[frame];
  if (!mask) return null;
  const hex = shadeOf.get(sheet);
  let saved = veils.get(sheet);
  if (!saved || saved.hex !== hex || saved.profile !== profile) {
    // 不透明な髪と同じ色変換を使い、前髪の濃淡をコマごとに変えない。
    const ramp = new Uint8ClampedArray(40);
    for (let j = 0; j < 10; j++) ramp.set([...profile.greetingColors[20 + j], 255], j * 4);
    if (hex) tintPixels(ramp, hex);
    saved = { hex, profile, ramp, tiles: new Map() };
    veils.set(sheet, saved);
  }
  if (!saved.tiles.has(frame)) {
    const [x, y, w, h, code] = mask;
    const image = document.createElement('canvas');
    image.width = w;
    image.height = h;
    const g = image.getContext('2d');
    const patch = g.createImageData(w, h), bytes = atob(code);
    for (let i = 0; i < bytes.length; i += 4) {
      const ofs = (bytes.charCodeAt(i) + w * bytes.charCodeAt(i + 1)) * 4;
      const s = (bytes.charCodeAt(i + 2) - 20) * 4;
      patch.data.set(saved.ramp.subarray(s, s + 3), ofs);
      patch.data[ofs + 3] = bytes.charCodeAt(i + 3);
    }
    g.putImageData(patch, 0, 0);
    saved.tiles.set(frame, { x, y, w, h, sx: 0, sy: 0, image });
  }
  return saved.tiles.get(frame);
}

export function browColor(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return null;
  const value = parseInt(hex.slice(1), 16);
  const r = value >> 16, g = value >> 8 & 255, b = value & 255;
  if ((r + 2 * g + b) < 410) return 'dark';
  if (r - g > 44 && b - g > 12) return 'pink';
  return null;
}
export function rememberBrow(sheet, hex) {
  if (sheet?.meta?.profile?.paint?.veil) shadeOf.set(sheet, hex);
  if (sheet?.meta?.profile?.paint?.brows && sheet.base) tones.set(sheet, browColor(hex));
  return sheet;
}
export function browOf(sheet) {
  return tones.get(sheet);
}

function tintedBrow(p, frame, tone) {
  const entry = tone && p.paint.brows?.[frame];
  if (!entry) return null;
  if (!brows.has(p)) brows.set(p, new Map());
  const memo = brows.get(p), key = tone + frame;
  if (memo.has(key)) return memo.get(key);
  const [x, y, w, h, code] = entry;
  const image = document.createElement('canvas');
  image.width = w;
  image.height = h;
  const g = image.getContext('2d'), dots = atob(code);
  const ramp = ramps[tone];
  for (let i = 0; i < dots.length; i += 3) {
    g.fillStyle = ramp[dots.charCodeAt(i + 2)];
    g.fillRect(dots.charCodeAt(i), dots.charCodeAt(i + 1), 1, 1);
  }
  const result = { x, y, w, h, image, sx: 0, sy: 0 };
  memo.set(key, result);
  return result;
}
