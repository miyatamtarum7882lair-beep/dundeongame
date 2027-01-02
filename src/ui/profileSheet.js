// File: src/ui/profileSheet.js
// 着衣の基本シートとサイズ差分。標準のまま遊ぶときは差分を展開しない。
import { PROFILE, PROFILE_SHEETS, bustSize } from '../data/balance/profile.js';

let current = () => PROFILE.standard;
export function setProfileSizeProvider(provider) {
  current = provider;
}
export const isProfileSheet = (id) => Object.hasOwn(PROFILE_SHEETS, id);

function image(url) {
  const img = new Image();
  img.src = url;
  return img.decode().then(() => img);
}
const invalid = () => { throw new Error('ポーズ集と大きさの表が一致しません'); };
export function validateProfile(meta, base, atlas = null) {
  const { frameW: w, frameH: h, frameCount: count, profile: p } = meta;
  const cols = p?.columns ?? count;
  if (!p || ![w, h, cols, count, p.height].every(n => Number.isInteger(n) && n > 0) ||
      cols > count || base.width !== w * cols || base.height !== h * Math.ceil(count / cols) ||
      !Array.isArray(p.rects) || !p.cycles || !p.cycles.idle || !Number.isFinite(p.idleSec) ||
      !Number.isFinite(p.walkFps) || p.idleSec <= 0 || p.walkFps <= 0) invalid();
  for (const [name, ids] of Object.entries(p.cycles)) {
    if (!Array.isArray(ids) || !ids.length || meta.tags[name]?.from !== ids[0] ||
        ids.some(i => !Number.isInteger(i) || i < 0 || i >= count) ||
        new Set(ids).size !== ids.length || (name.startsWith('walk_') && ids.length % 2)) invalid();
  }
  if (p.release === 'M44' || p.release === 'M45' || p.release === 'M46') {
    if (!p.paint?.offsets || !p.paint.frames || !Array.isArray(p.paint.tile)) invalid();
    const length = Math.max(...Object.values(p.paint.offsets)) + 2;
    for (const [key, eyes] of Object.entries(p.paint.frames)) {
      if (+key < 0 || +key >= count || !Array.isArray(eyes)) invalid();
      for (const [x, y, a, b, ids] of eyes) {
        if (x < 0 || y < 0 || x + a > w || y + b > h || !Array.isArray(ids) || ids.length !== length ||
            ids.some(i => !Number.isInteger(i) || i < 0 || i >= p.paint.tile.length)) invalid();
      }
    }
  }
  if (p.release === 'M46') {
    const veil = p.paint.veil;
    if (!veil || typeof veil !== 'object' || !veil[0]) invalid();
    for (const [key, entry] of Object.entries(veil)) {
      if (!Number.isInteger(+key) || +key < 0 || +key >= count || !Array.isArray(entry) || entry.length !== 5) invalid();
      const [x, y, a, b, code] = entry;
      if (![x, y, a, b].every(Number.isInteger) || x < 0 || y < 0 || a <= 0 || b <= 0 || x + a > w || y + b > h ||
          typeof code !== 'string' || !code.length || code.length > 8 * a * b) invalid();
      const bytes = atob(code);
      if (bytes.length % 4 || bytes.length > a * b * 4) invalid();
      for (let j = 0; j < bytes.length; j += 4) {
        if (bytes.charCodeAt(j) >= a || bytes.charCodeAt(j + 1) >= b ||
            bytes.charCodeAt(j + 2) < 20 || bytes.charCodeAt(j + 2) > 29 || bytes.charCodeAt(j + 3) > 174) invalid();
      }
    }
  }
  if (p.gestures) {
    const claimed = new Set([...Object.values(p.cycles).flat(), ...Object.values(p.landing ?? {}).flat(2)]);
    for (const [key, spans] of Object.entries(p.gestures)) {
      if (!p.cycles[key]) invalid();
      for (const span of Object.values(spans)) {
        if (!Array.isArray(span) || span.length !== 2 || !span.every(Number.isInteger)) invalid();
        const [first, n] = span;
        if (first < 0 || n <= 0 || first + n > count) invalid();
        for (let i = first; i < first + n; i++) {
          if (claimed.has(i)) invalid();
          claimed.add(i);
        }
      }
    }
  }
  if (atlas && atlas.height !== p.height * (PROFILE.max - PROFILE.min + 1)) invalid();
  const byFrame = new Map();
  for (const r of p.rects) {
    if (!Array.isArray(r) || (r.length !== 5 && r.length !== 6) || !r.every(Number.isInteger)) invalid();
    const [x, y, rw, rh, u, v = 0] = r, i = Math.floor(y / h) * cols + Math.floor(x / w);
    if (x < 0 || y < 0 || u < 0 || rw <= 0 || rh <= 0 || x + rw > base.width || y + rh > base.height ||
        x % w + rw > w || y % h + rh > h || v < 0 || v + rh > p.height || i >= count || byFrame.has(i) ||
        (atlas && u + rw > atlas.width)) invalid();
    byFrame.set(i, r);
  }
  return byFrame;
}

export async function readProfile(id, query = '') {
  const path = 'assets/profile/' + id;
  const [base, meta] = await Promise.all([
    image(path + '.png' + query),
    fetch(path + '.json' + query).then(r => r.json())
  ]);
  const rects = validateProfile(meta, base);
  const raw = { image: base, sizes: null, meta, id, rects, atlasUrl: path + '.sizes.png' + query };
  // 保存された体型では、先に標準体型を1枚描かない。
  if (bustSize(current()) !== PROFILE.standard) await prepareSizes(raw);
  return raw;
}

const pending = new WeakMap();
export function prepareSizes(raw) {
  if (!raw?.atlasUrl || raw.sizes) return Promise.resolve(raw);
  if (pending.has(raw)) return pending.get(raw);
  const job = image(raw.atlasUrl).then(atlas => {
    validateProfile(raw.meta, raw.image, atlas);
    raw.sizes = atlas;
    return raw;
  }).finally(() => pending.delete(raw));
  pending.set(raw, job);
  return job;
}

// 設定見本は必要なコマだけを合成する。透明になる部分を先に消す。
export function drawProfileRegion(g, raw, frame, sx, sy, size) {
  const { frameW: w, frameH: h, profile } = raw.meta;
  g.drawImage(raw.image, sx, sy, w, h, 0, 0, w, h);
  const r = raw.rects?.get(frame);
  if (size === PROFILE.standard || !r || !raw.sizes) return;
  const [x, y, rw, rh, u, v = 0] = r;
  g.clearRect(x - sx, y - sy, rw, rh);
  g.drawImage(raw.sizes, u, (size - PROFILE.min) * profile.height + v, rw, rh, x - sx, y - sy, rw, rh);
}

// 冒険中は直近の合成1枚だけを保持する。
const cache = new WeakMap();
const failed = new WeakSet();
export function profileSheet(raw) {
  if (!raw?.meta?.profile) return raw;
  const size = bustSize(current());
  if (size === PROFILE.standard) return raw;
  if (!raw.sizes) {
    if (raw.atlasUrl && !failed.has(raw) && !pending.has(raw)) {
      void prepareSizes(raw).catch(error => {
        failed.add(raw);
        console.warn('[sprite] 体型の差分を読めませんでした', error);
      });
    }
    return raw;
  }
  const last = cache.get(raw);
  if (last?.size === size) return last.sheet;
  const canvas = document.createElement('canvas');
  canvas.width = raw.image.width;
  canvas.height = raw.image.height;
  const g = canvas.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(raw.image, 0, 0);
  const { height, rects } = raw.meta.profile;
  const row = (size - PROFILE.min) * height;
  for (const [x, y, w, h, u, v = 0] of rects) {
    g.clearRect(x, y, w, h);
    g.drawImage(raw.sizes, u, row + v, w, h, x, y, w, h);
  }
  const sheet = { image: canvas, meta: raw.meta };
  cache.set(raw, { size, sheet });
  return sheet;
}
