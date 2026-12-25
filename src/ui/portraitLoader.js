// File: src/ui/portraitLoader.js
import { getImage, putImage, deleteImage, listImages, requestPersistentImageStorage } from '../core/imageStore.js';

const ACCEPT = ['image/png', 'image/jpeg', 'image/webp'];
const EXT_PATTERN = /\.(png|jpe?g|webp)$/i;
const cache = new Map();   // キャラID → { image, source: 'user' | 'asset' | 'none' }
const pending = new Map();
const generations = new Map();
const misses = new Map();   // 探したけれど無かったキャラID → もう一度探してよい時刻（ミリ秒）
let cfg = { maxSide: 4096, jpegQuality: 0.95, exts: ['png', 'jpg', 'jpeg', 'webp'], retrySec: 10 };

/**
 * 同梱の一枚絵のファイル名（2026-12-25）。vite.config.js が、ビルドのときだけ public/assets/portraits/ を見て入れる。
 *   開発サーバーとテストでは null＝たずねてみる（動かしたまま絵を足しても、出るように）
 */
const PORTRAIT_FILES = typeof __PORTRAIT_FILES__ === 'undefined' ? null : __PORTRAIT_FILES__;

/**
 * チャームポイントごとの別の画像（2026-12-01）：<キャラID>~<部位>（例 headMaid~bust）の名前で保存する。
 *   同梱するときは assets/portraits/headMaid~bust.png。無ければ、その子の一枚絵を使う
 */
export const charmVariantId = (id, attr) => `${id}~${attr}`;

/** 保存した画像を消す（チャームポイントの別の画像をやめるとき） */
export async function removePortrait(id) {
  await deleteImage(id);
  generations.set(id, (generations.get(id) ?? 0) + 1);
  cache.get(id)?.image?.close?.();
  cache.delete(id);
  misses.delete(id);
}

// 起動時に1回呼ぶ
export function initPortraitLoader(B) {
  cfg = { ...cfg, ...B.portrait };
}

// 画像を1枚読む。なければ null（quiet：無くてもエラーを出さない。同梱の絵を探すとき）
export function loadImage(url, { quiet = false } = {}) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (event) => {
      if (!quiet) console.error(`[portrait] Image request failed: ${url}`, event);
      resolve(null);
    };
    img.src = url;
  });
}

// 拡張子を順に試して、最初に見つかった画像を返す（例: assets/portraits/kitten.jpg）
async function loadFirstImage(id) {
  const tried = [];
  for (const ext of cfg.exts) {
    if (PORTRAIT_FILES && !PORTRAIT_FILES.includes(`${id}.${ext}`)) continue;   // 無いと分かっているファイルは、たずねない
    const relative = `assets/portraits/${id}.${ext}`;
    // Resolve assets from the deployment root, including when hosted under a subpath.
    // Route-relative fallbacks can hit an SPA index.html response instead of the image.
    const url = new URL(`${import.meta.env.BASE_URL}${relative}`, document.baseURI).href;
    tried.push(url);
    const img = await loadImage(url, { quiet: true });
    if (img) return img;
  }
  // 同梱の一枚絵が無いのは、ふつうのこと（一枚絵はプレイヤーが設定する。docs/rework-plan.md）。tried は調べるとき用
  void tried;
  return null;
}

// ブラウザによっては file.type が空になるため、そのときは拡張子で判定する
function isAccepted(file) {
  if (ACCEPT.includes(file.type)) return true;
  return !file.type && EXT_PATTERN.test(file.name ?? '');
}

// 上限以内なら元のファイルをそのまま保存する（再エンコードしない）。
// 超えたときだけ縮小する。JPEG は JPEG のまま、それ以外は PNG にする
async function prepare(file) {
  const bmp = await createImageBitmap(file);
  const longSide = Math.max(bmp.width, bmp.height);
  if (longSide <= cfg.maxSide) {
    bmp.close();
    // Store a plain Blob, not a File carrying a device-specific file handle/name.
    return file.slice(0, file.size, file.type || 'application/octet-stream');
  }

  const s = cfg.maxSide / longSide;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bmp.width * s));
  canvas.height = Math.max(1, Math.round(bmp.height * s));
  const g = canvas.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();

  const isJpeg = file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name ?? '');
  const type = isJpeg ? 'image/jpeg' : 'image/png';
  const quality = isJpeg ? cfg.jpegQuality : undefined;
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  if (!blob) throw new Error('画像の変換に失敗しました');
  return blob;
}

/**
 * 今の階に出る敵や、設定部屋で選んだキャラについて呼ぶ。描く側が毎フレーム呼んでもよい。
 *   無かった子は、cfg.retrySec のあいだ、探し直さない（2026-12-25。前は、一枚絵の無い子がいるあいだ、毎フレーム、保存領域とファイル 4 種類をたずね続けていた）。
 *   ずっと覚えておかないのは、開発サーバーの起動中などに、たまたま読めないことがあるため
 */
export async function preloadPortrait(id) {
  if (cache.has(id)) return;
  if (performance.now() < (misses.get(id) ?? -Infinity)) return;
  const generation = generations.get(id) ?? 0;
  const active = pending.get(id);
  if (active?.generation === generation) return active.promise;
  const task = (async () => {
    let result;
    try {
      const stored = await getImage(id);
      if (stored) {
        // Normalize older File records to portable Blob records while migrating them.
        const blob = stored.slice(0, stored.size, stored.type || 'application/octet-stream');
        if (stored.constructor?.name === 'File') await putImage(id, blob);
        result = { image: await createImageBitmap(blob), source: 'user' };
      }
    } catch (error) {
      console.warn('差し替え画像の読み込みに失敗したため、標準の絵を使います', error);
    }
    if (!result) {
      const image = await loadFirstImage(id);
      result = image ? { image, source: 'asset' } : { image: null, source: 'none' };
    }
    if ((generations.get(id) ?? 0) !== generation) result.image?.close?.();   // 探しているあいだに、設定された・消された
    else if (result.image) { cache.set(id, result); misses.delete(id); }
    else misses.set(id, performance.now() + cfg.retrySec * 1000);
  })();
  pending.set(id, { generation, promise: task });
  try {
    await task;
  } finally {
    if (pending.get(id)?.promise === task) pending.delete(id);
  }
}

// 描画側から同期的に使う。null のときはプレースホルダを表示する
export function getPortrait(id) {
  return cache.get(id)?.image ?? null;
}

// 戻り値: { ok: true } または { ok: false, message }
export async function importPortrait(id, file) {
  if (!isAccepted(file)) {
    return { ok: false, message: 'PNG・JPEG・WebP の画像を選んでください' };
  }
  try {
    const blob = await prepare(file);
    await putImage(id, blob);
    const stored = await getImage(id);
    if (!stored || stored.size !== blob.size) throw new Error('画像をブラウザー保存領域から確認できませんでした');
    // Request persistent quota after the image is safely written and read back.
    void requestPersistentImageStorage();
    const image = await createImageBitmap(stored);
    generations.set(id, (generations.get(id) ?? 0) + 1);   // 探している最中のものは、捨てる
    cache.get(id)?.image?.close?.();
    cache.set(id, { image, source: 'user' });
    misses.delete(id);
    return { ok: true };
  } catch (error) {
    console.warn('画像の取り込みに失敗しました', error);
    return { ok: false, message: '画像を取り込めませんでした' };
  }
}


// ---- 設定した一枚絵を、まとめてファイルに書き出す（2026-12-08） ----
//   ファイル名は <キャラID>.<拡張子>（部位ごとの別の画像は <キャラID>~<部位>.<拡張子>）。
//   フォルダを選べるブラウザ（Chrome・Edge）は、選んだフォルダへまとめて書く。選べなければ 1 枚ずつダウンロードする
const EXT_OF = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

/** 戻り値：{ count, mode: 'folder' | 'download' | 'none', cancelled? } */
export async function exportPortraits() {
  const items = await listImages();
  if (!items.length) return { count: 0, mode: 'none' };
  const named = items.map(({ id, blob }) => ({ name: `${id.replace(/[\\/:*?"<>|]/g, '_')}.${EXT_OF[blob.type] ?? 'png'}`, blob }));
  if (window.showDirectoryPicker) {
    let dir;
    try {
      dir = await window.showDirectoryPicker({ id: 'portraitExport', mode: 'readwrite' });
    } catch (error) {
      if (error?.name === 'AbortError') return { count: 0, mode: 'folder', cancelled: true };
      dir = null;   // 使えないときは、ダウンロードで
    }
    if (dir) {
      for (const { name, blob } of named) {
        const file = await dir.getFileHandle(name, { create: true });
        const w = await file.createWritable();
        await w.write(blob);
        await w.close();
      }
      return { count: named.length, mode: 'folder' };
    }
  }
  for (const { name, blob } of named) {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    await new Promise((r) => setTimeout(r, 250));   // まとめて押すと、ブラウザが止めることがある
  }
  return { count: named.length, mode: 'download' };
}
