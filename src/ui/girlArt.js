// File: src/ui/girlArt.js
// 回想・夢の一枚絵（2026-12-08）：一枚絵（portraits）が無い子は、ドット絵の「誘う」コマを大きく描いた絵で代わりにする。
//   一枚絵が無くても、勝った子の姿は必ず見せる（memory：立ち絵が無くても遊べる）。
//   返す canvas には dataset.sprite = '1'（ドット絵）を付ける。受け取る側は、引き伸ばさず・ぼかさずに描く
import { loadSpriteSheet, getSpriteSheet, isMirrored, frameAt } from './spriteSheet.js';

// 勝ち誇った感じのコマ：誘う → 看板の技 → 待機
const POSE_TAGS = ['charm', 'skill_signature', 'beg', 'idle'];

/** ドット絵の 1 コマを、高さ height くらいに整数倍で拡大した canvas（無ければ null） */
export async function spriteStill(id, { height = 600, tags = POSE_TAGS } = {}) {
  try {
    await loadSpriteSheet(id);
  } catch {
    return null;
  }
  const sheet = getSpriteSheet(id);
  if (!sheet?.image || !sheet.meta) return null;
  const { frameW, frameH } = sheet.meta;
  const tag = tags.find((t) => sheet.meta.tags?.[t]);
  const r = tag ? sheet.meta.tags[tag] : null;
  const frame = r ? r.from + Math.floor((r.to - r.from) / 2) : 0;
  const k = Math.max(1, Math.round(height / frameH));
  const c = document.createElement('canvas');
  c.width = frameW * k;
  c.height = frameH * k;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  if (isMirrored(sheet, frame)) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(sheet.image, ...frameAt(sheet, frame), frameW, frameH, 0, 0, c.width, c.height);
  c.dataset.sprite = '1';
  return c;
}

/** loadPortrait（一枚絵）を包む：一枚絵が無ければ、ドット絵で */
export function withSpriteFallback(loadPortrait) {
  return async (id, attr = null) => {
    let img = null;
    try {
      img = await loadPortrait(id, attr);
    } catch {
      img = null;
    }
    return img ?? spriteStill(id);
  };
}

/** ドット絵の代わりの絵か */
export function isSpriteArt(img) {
  return Boolean(img?.dataset?.sprite);
}
