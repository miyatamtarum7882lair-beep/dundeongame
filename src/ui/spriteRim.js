// File: src/ui/spriteRim.js
// 屋内の灯り。原画の輪郭の内側にだけ、原画と灯りの両方にある色を足す。
import { B } from '../data/balance.js';
import { isCopy } from '../battle/unitQuery.js';
import { onGpuReset } from './gpuReset.js';
import { hairMaskOf, hairRuns, swayTop } from './spriteLife.js';

const R = B.render.rimLight;

/** 見えない子と、光の有無で本物を見分けられてしまう子は、型も作らない。 */
export function canLight(u, alpha, units) {
  if (alpha < R.minAlpha || u.kind === 'prop' || u.kind === 'statue' || u.fallK != null || u.adv?.absorb) return false;
  if (u.cloaked || u.hiding || u.lurking || u.baitHide || u.sosHide || u.dormant) return false;
  if (u.clone || isCopy(u) || u.decoyLook || u.masked) return false;
  return u.speciesId !== 'oldFox' || !units?.some(c => c.foxCloneOf === u.id && !c.decoyLook);
}

// 透明な外周を 1 行ずつ置き、絵の端が足の裏に接していても同じ扱いにする。
function distances(d, w, h) {
  const stride = w + 2, D = new Float32Array(stride * (h + 2));
  for (let y = 0; y < h; y++) {
    let i = (y + 1) * stride + 1;
    for (let x = 0; x < w; x++, i++) {
      if (d[(y * w + x) * 4 + 3]) D[i] = Math.min(R.radius, 1 + Math.min(D[i - 1], D[i - stride]),
        Math.SQRT2 + Math.min(D[i - stride - 1], D[i - stride + 1]));
    }
  }
  for (let y = h; y > 0; y--) {
    let i = y * stride + w;
    for (let x = w; x > 0; x--, i--) {
      if (D[i] > 1) D[i] = Math.min(D[i], 1 + Math.min(D[i + 1], D[i + stride]),
        Math.SQRT2 + Math.min(D[i + stride - 1], D[i + stride + 1]));
    }
  }
  return D;
}

// 丸みを付けた高さを縦横に分けてぼかす。細い毛や服の点々を一つの面として扱う。
function rounded(D, w, h) {
  const r = R.blur, span = 2 * r + 1;
  const z = new Float32Array(D.length), tmp = new Float32Array(D.length);
  for (let i = 0; i < D.length; i++) z[i] = Math.sqrt(D[i] * (2 * R.radius - D[i]));
  for (let row = 0; row < z.length; row += w) {
    let v = 0;
    for (let x = -r; x < w; x++) {
      if (x + r < w) v += z[row + x + r];
      if (x > r) v -= z[row + x - r - 1];
      if (x >= 0) tmp[row + x] = v / span;
    }
  }
  for (let x = 0; x < w; x++) {
    let v = 0;
    for (let y = -r; y < h; y++) {
      if (y + r < h) v += tmp[x + (y + r) * w];
      if (y > r) v -= tmp[x + (y - r - 1) * w];
      if (y >= 0) z[x + y * w] = v / span;
    }
  }
  return z;
}

export function faceBounds(eyes) {
  if (!eyes?.length) return null;
  const f = R.face;
  return [Math.min(...eyes.map(e => e[0])) - f.sides, Math.min(...eyes.map(e => e[1])) - f.up,
    Math.max(...eyes.map(e => e[2])) + f.sides, Math.max(...eyes.map(e => e[3])) + f.down];
}

const unit = v => v.map(x => x / Math.hypot(...v));
const [sx, sy, sz] = unit(R.side), [, by, bz] = unit(R.back);

/** 1 枚に左・右・奥の順で横に並べる。動いて位置を変える毛束には固定の光を置かない。 */
export function rimPixels(d, w, h, color, eyes, runs) {
  const D = distances(d, w, h), stride = w + 2;
  const H = rounded(D, stride, h + 2), face = faceBounds(eyes);
  const data = new Uint8ClampedArray(3 * w * h * 4);
  for (let y = 0; y < h; y++) {
    const start = (y + 1) * stride + 1;
    if (runs) for (const [a, b] of runs[y]) D.fill(0, start + a, start + b + 1);
    if (face && y >= face[1] && y <= face[3]) D.fill(0, start + Math.max(0, face[0]), start + Math.min(w, face[2] + 1));
    for (let x = 0; x < w; x++) {
      const i = start + x, depth = D[i], p = (y * w + x) * 4;
      if (!depth || depth > R.limit || d[p + 3] !== 255) continue;
      const nx = H[i - 1] - H[i + 1], ny = H[i - stride] - H[i + stride];
      const min = R.dot * Math.sqrt(nx * nx + ny * ny + 4);
      const side = sy * ny + 2 * sz;
      const line = 0.3 * d[p] + 0.59 * d[p + 1] + 0.11 * d[p + 2] < R.dark;
      const alpha = 255 * R.opacity * (depth <= R.edge ? R.strong : R.soft) * (line ? R.line : 1);
      for (let j = 0; j < 3; j++) {
        const dot = j === 2 ? by * ny + 2 * bz : j === 0 ? side - sx * nx : side + sx * nx;
        if (dot <= min) continue;
        const q = ((3 * y + j) * w + x) * 4;
        data[q] = d[p] * color[0] / 255;
        data[q + 1] = d[p + 1] * color[1] / 255;
        data[q + 2] = d[p + 2] * color[2] / 255;
        data[q + 3] = alpha;
      }
    }
  }
  return data;
}

// 画素を読むのは初回だけ。棚からシート本体を参照せず、着替えや階替わりで解放できるようにする。
let books = new WeakMap(), scratch = null, made = null;
const shelf = new Set();
onGpuReset(() => { books = new WeakMap(); shelf.clear(); scratch = null; made = null; });

function grab(image, frame, w, h) {
  if (!scratch) scratch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (scratch.canvas.width < w) scratch.canvas.width = w;
  if (scratch.canvas.height < h) scratch.canvas.height = h;
  scratch.clearRect(0, 0, w, h);
  const columns = Math.max(1, Math.floor(image.width / w));
  scratch.drawImage(image, (frame % columns) * w, Math.floor(frame / columns) * h, w, h, 0, 0, w, h);
  return scratch.getImageData(0, 0, w, h).data;
}

// 歩きなど、まばたきの無いコマも同じ向きの目を保護する。
function eyesOf({ eyes, tags }, frame) {
  if (!eyes || eyes[frame]) return eyes?.[frame];
  for (const [id, range] of Object.entries(tags)) {
    if (frame < range.from || frame > range.to) continue;
    const dir = id.match(/_(diag_down|diag_up|side|down|up)(?:_more)?$/)?.[1];
    if (dir === 'up' || dir === 'diag_up') return null;
    return eyes[range.from] ?? eyes[tags['walk_' + dir]?.from] ?? eyes[tags.idle?.from];
  }
  return null;
}

function bake(sheet, frame, color) {
  const { frameW: w, frameH: h, hair, eyes } = sheet.meta;
  const d = grab(sheet.image, frame, w, h);
  const base = sheet.base ? grab(sheet.base.image, frame, w, h) : d;
  const mask = hairMaskOf(base, w, h, hair);
  const runs = hairRuns(base, mask, w, h, swayTop(mask, w, h, eyes?.[frame], hair));
  const data = rimPixels(d, w, h, color, eyesOf(sheet.meta, frame), runs);
  const canvas = document.createElement('canvas');
  canvas.width = 3 * w;
  canvas.height = h;
  canvas.getContext('2d').putImageData(new ImageData(data, 3 * w, h), 0, 0);
  return canvas;
}

function get(sheet, book, frame, light) {
  const key = frame * R.colors.length + R.colors.indexOf(light.color);
  let cell = book.get(key);
  if (cell) {
    shelf.delete(cell);
  } else {
    if (made === light.pass) return null;
    made = light.pass;
    if (shelf.size >= R.maxFrames) {
      const old = shelf.values().next().value;
      old.book.delete(old.key);
      shelf.delete(old);
    }
    cell = { image: bake(sheet, frame, light.color), book, key };
    book.set(key, cell);
  }
  shelf.add(cell);
  return cell.image;
}

/** まだないときは、別の姿の型を流用しない。空いた回だけ、次に出す足を先に作っておく。 */
export function rimFrame(sheet, frame, light, walk) {
  let book = books.get(sheet);
  if (!book) books.set(sheet, book = new Map());
  const image = get(sheet, book, frame, light);
  if (!image) return null;
  if (walk && made !== light.pass) {
    for (const delta of [1, 3, 0]) {
      const next = walk.from + delta;
      if (next <= walk.to && frame !== next) get(sheet, book, next, light);
      if (made === light.pass) break;
    }
  }
  return { image, x: light.x, back: light.back };
}
