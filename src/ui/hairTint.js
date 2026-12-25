// File: src/ui/hairTint.js
// 髪の色の置き換え（docs/rework-plan.md 3-2 案 A）。
// 作り直しの女の子のドット絵は、髪だけを緑の濃淡で描いてある。
// その画素を見つけて、明るさの濃淡を保ったまま、選んだ色に塗り替える。
// 塗り替えたシートは、シートと色の組ごとに覚えておく（毎フレームは計算しない）。

// 髪とみなす色：色相がこの範囲（度）で、鮮やかさ・明るさが下限以上。
// 金色の飾り（色相 60 度未満）と、ほぼ黒の輪郭（緑がわずかに混ざったもの）は外れる
export const HAIR_HUE_MIN = 60;
export const HAIR_HUE_MAX = 140;
const HAIR_SAT_MIN = 0.25;   // HSV の彩度
const HAIR_VAL_MIN = 0.09;   // HSV の明度

// 選べる髪の色の見本（設定画面ができるまでの仮）
export const HAIR_COLOR_PRESETS = [
  { id: 'original', label: '元の色（緑）', hex: null },
  { id: 'pink', label: 'ピンク', hex: '#ff6fb5' },
  { id: 'blonde', label: '金髪', hex: '#f3d36b' },
  { id: 'silver', label: '銀髪', hex: '#c9cbd8' },
  { id: 'black', label: '黒髪', hex: '#2c2833' },
  { id: 'brown', label: '茶髪', hex: '#8a5a3c' },
  { id: 'red', label: '赤', hex: '#d8343f' },
  { id: 'blue', label: '水色', hex: '#5fb8ff' },
  { id: 'purple', label: '紫', hex: '#9b5cff' }
];

function rgbToHsv(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = 60 * (((g - b) / d) % 6);
    else if (max === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: max ? d / max : 0, v: max / 255 };
}

export function isHairColor(r, g, b) {
  const { h, s, v } = rgbToHsv(r, g, b);
  return h >= HAIR_HUE_MIN && h <= HAIR_HUE_MAX && s >= HAIR_SAT_MIN && v >= HAIR_VAL_MIN;
}

function lightness(r, g, b) {
  return (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
}

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  return { h: rgbToHsv(r, g, b).h, s, l };
}

function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb;
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return rgb.map((v) => Math.round(Math.min(1, Math.max(0, v + m)) * 255));
}

// RGBA の画素の並び（ImageData.data や Buffer）の髪を、hex の色に塗り替える（その場で書き換える）。
// 髪の明るさの平均を、選んだ色の明るさに合わせる。平均より暗い所は 0 へ、明るい所は 1 へ、比で伸ばす
// （輪郭の暗さとハイライトの明るさが、どの色でも残る）。塗り替えた画素の数を返す
export function tintPixels(data, hex) {
  const target = rgbToHsl(...hexToRgb(hex));
  const idx = [];
  let sumL = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0 || !isHairColor(data[i], data[i + 1], data[i + 2])) continue;
    idx.push(i);
    sumL += lightness(data[i], data[i + 1], data[i + 2]);
  }
  if (idx.length === 0) return 0;
  const avg = Math.min(0.95, Math.max(0.05, sumL / idx.length));
  const t = Math.min(0.92, Math.max(0.08, target.l));
  for (const i of idx) {
    const l = lightness(data[i], data[i + 1], data[i + 2]);
    const nl = l <= avg ? t * (l / avg) : t + (1 - t) * ((l - avg) / (1 - avg));
    const [r, g, b] = hslToRgb(target.h, target.s, nl);
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
  return idx.length;
}

// ---- ブラウザ用：シートを塗り替えて覚える ----
const cache = new WeakMap();   // sheet → Map(hex → 塗り替えたシート)

// sheet は spriteSheet.js の { image, meta }。hex が null なら元のまま返す
export function tintedSheet(sheet, hex) {
  if (!sheet || !hex) return sheet;
  let byColor = cache.get(sheet);
  if (!byColor) {
    byColor = new Map();
    cache.set(sheet, byColor);
  }
  const key = hex.toLowerCase();
  if (!byColor.has(key)) {
    const { image } = sheet;
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(image, 0, 0);
    const img = g.getImageData(0, 0, canvas.width, canvas.height);
    tintPixels(img.data, key);
    g.putImageData(img, 0, 0);
    byColor.set(key, { image: canvas, meta: sheet.meta, base: sheet.base ?? sheet });   // base：色を替える前の絵（髪の場所が分かる。ui/spriteLife.js）
  }
  return byColor.get(key);
}


/**
 * 服の色の置き換え（2026-12-03）：白っぽい画素（鮮やかさが低く、明るい）を、明るさを保ったまま hex の色に。
 *   ドット絵がまだ無い仲間（魔法使いちゃん）の、仮の見た目（僧侶ちゃんの絵の、白いローブを紫に）に使う
 */
const robeCache = new WeakMap();
export function robeTintedSheet(sheet, hex) {
  if (!sheet || !hex) return sheet;
  let byColor = robeCache.get(sheet);
  if (!byColor) { byColor = new Map(); robeCache.set(sheet, byColor); }
  const key = hex.toLowerCase();
  if (!byColor.has(key)) {
    const { image } = sheet;
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    g.drawImage(image, 0, 0);
    const img = g.getImageData(0, 0, canvas.width, canvas.height);
    const n = parseInt(key.slice(1, 7), 16);
    const tr = (n >> 16) & 255;
    const tg = (n >> 8) & 255;
    const tb = n & 255;
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const { s, v } = rgbToHsv(d[i], d[i + 1], d[i + 2]);
      if (s > 0.18 || v < 0.5) continue;
      const k = 0.55 + 0.5 * v;
      d[i] = Math.min(255, Math.round(tr * k));
      d[i + 1] = Math.min(255, Math.round(tg * k));
      d[i + 2] = Math.min(255, Math.round(tb * k));
    }
    g.putImageData(img, 0, 0);
    byColor.set(key, { image: canvas, meta: sheet.meta, base: sheet.base ?? sheet });
  }
  return byColor.get(key);
}
