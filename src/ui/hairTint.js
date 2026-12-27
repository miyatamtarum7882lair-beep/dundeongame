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
//   2026-12-27：同じ色の画素が多い（1 枚 100 万画素ほどに、色は数百）ので、色ごとに 1 回だけ計算する。出来る絵は、前と 1 画素も違わない
export function tintPixels(data, hex) {
  const target = rgbToHsl(...hexToRgb(hex));
  const idx = [];
  const light = new Map();   // 色 → 明るさ（髪でなければ −1）
  let sumL = 0;
  let last = -1;
  let lastL = -1;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const c = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    if (c !== last) {
      last = c;
      lastL = light.get(c);
      if (lastL === undefined) light.set(c, lastL = isHairColor(data[i], data[i + 1], data[i + 2]) ? lightness(data[i], data[i + 1], data[i + 2]) : -1);
    }
    if (lastL < 0) continue;
    idx.push(i);
    sumL += lastL;
  }
  if (idx.length === 0) return 0;
  const avg = Math.min(0.95, Math.max(0.05, sumL / idx.length));
  const t = Math.min(0.92, Math.max(0.08, target.l));
  const dyed = new Map();    // 色 → 塗り替えた色
  last = -1;
  let to = null;
  for (const i of idx) {
    const c = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
    if (c !== last) {
      last = c;
      to = dyed.get(c);
      if (!to) {
        const l = light.get(c);
        dyed.set(c, to = hslToRgb(target.h, target.s, l <= avg ? t * (l / avg) : t + (1 - t) * ((l - avg) / (1 - avg))));
      }
    }
    data[i] = to[0];
    data[i + 1] = to[1];
    data[i + 2] = to[2];
  }
  return idx.length;
}

// ---- ブラウザ用：シートを塗り替えて覚える ----
const cache = new WeakMap();   // sheet → Map(hex → 塗り替えたシート)

/** その色に塗り替えた絵を覚える場所 */
function shelfOf(store, sheet) {
  let byColor = store.get(sheet);
  if (!byColor) store.set(sheet, byColor = new Map());
  return byColor;
}

/** 画素を dye(画素の並び) で塗り替えた絵を作る */
function repaint(image, dye) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0);
  const img = g.getImageData(0, 0, canvas.width, canvas.height);
  dye(img.data);
  g.putImageData(img, 0, 0);
  return canvas;
}

/** 塗り替えたシート。base：色を替える前の絵（髪の場所が分かる。ui/spriteLife.js） */
const dyedSheet = (sheet, image) => ({ image, meta: sheet.meta, base: sheet.base ?? sheet });

// sheet は spriteSheet.js の { image, meta }。hex が null なら元のまま返す
export function tintedSheet(sheet, hex) {
  if (!sheet || !hex) return sheet;
  const byColor = shelfOf(cache, sheet);
  const key = hex.toLowerCase();
  if (!byColor.has(key)) byColor.set(key, dyedSheet(sheet, repaint(sheet.image, (d) => tintPixels(d, key))));
  return byColor.get(key);
}

/**
 * 先に、画面と別の所（ui/hairTintWorker.js）で塗り替えておく（2026-12-27）。出来たら、tintedSheet がすぐ返る。
 *   使えないとき（テスト・古い環境・失敗）は何もしない（tintedSheet が、その場で塗り替える）
 */
let worker = null;
const jobs = new Map();   // 番号 → 出来たら呼ぶ物
let jobNo = 0;
export const tintDebug = { worker: true, ahead: 0 };   // 確かめ用：worker = false で、前のとおり（その場で塗り替える）
export async function tintAhead(sheet, hex) {
  const key = hex?.toLowerCase();
  if (!sheet || !key || worker === false || !tintDebug.worker || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || shelfOf(cache, sheet).has(key)) return;
  const bitmap = await createImageBitmap(sheet.image).catch(() => null);
  if (!bitmap) return;
  const out = await new Promise((done) => {
    if (!worker) {
      try {
        worker = new Worker(new URL('./hairTintWorker.js', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }) => { jobs.get(data.id)?.(data.bitmap ?? null); jobs.delete(data.id); };
        worker.onerror = () => { worker = false; for (const f of jobs.values()) f(null); jobs.clear(); };
      } catch { worker = false; }
    }
    if (!worker) { done(null); return; }
    jobs.set(++jobNo, done);
    worker.postMessage({ id: jobNo, bitmap, hex: key }, [bitmap]);
  });
  if (!out || shelfOf(cache, sheet).has(key)) return;
  shelfOf(cache, sheet).set(key, dyedSheet(sheet, out));
  tintDebug.ahead++;
}

/**
 * 服の色の置き換え（2026-12-03）：白っぽい画素（鮮やかさが低く、明るい）を、明るさを保ったまま hex の色に。
 *   ドット絵がまだ無い仲間（魔法使いちゃん）の、仮の見た目（僧侶ちゃんの絵の、白いローブを紫に）に使う
 */
const robeCache = new WeakMap();
export function robeTintedSheet(sheet, hex) {
  if (!sheet || !hex) return sheet;
  const byColor = shelfOf(robeCache, sheet);
  const key = hex.toLowerCase();
  if (!byColor.has(key)) byColor.set(key, dyedSheet(sheet, repaint(sheet.image, (d) => robePixels(d, key))));
  return byColor.get(key);
}

function robePixels(d, hex) {
  const [tr, tg, tb] = hexToRgb(hex.slice(0, 7));
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const { s, v } = rgbToHsv(d[i], d[i + 1], d[i + 2]);
    if (s > 0.18 || v < 0.5) continue;
    const k = 0.55 + 0.5 * v;
    d[i] = Math.min(255, Math.round(tr * k));
    d[i + 1] = Math.min(255, Math.round(tg * k));
    d[i + 2] = Math.min(255, Math.round(tb * k));
  }
}
