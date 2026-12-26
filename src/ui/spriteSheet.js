// File: src/ui/spriteSheet.js
// スプライトシート（assets/sprites/<ID>.png と <ID>.json）の読み込みと描画。
// シートは npm run sprite が出力する PNG（透過・24色）。JPG は透過を持てないため使えない。
// 作り直しの女の子（data/girlLooks.js）は、子のIDで呼ぶと、プレイヤーが選んだ髪型のシートを、選んだ髪の色で返す
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { hasLooks, hairStylesFor, sheetIdFor, isCompanionArt } from '../data/girlLooks.js';
import { tintedSheet, robeTintedSheet } from './hairTint.js';
import { lifeFrame } from './spriteLife.js';
import { leanLine } from './standMove.js';

// ドット絵がまだ無いキャラの、仮の見た目（2026-12-03）：from の絵の、白い服を tint の色に
//   2026-12-04：武闘家ちゃん（僧侶ちゃんの絵を橙に）・堕ちた仲間（僧侶ちゃんの白い服を、黒っぽいピンク・紫に。服が白い絵からでないと染まらない）
const STANDINS = {
  mage: { from: 'priest', tint: '#7d5cd6' }, monk: { from: 'priest', tint: '#ff8a2a' },
  fallenPriest: { from: 'priest', tint: '#6a1848' }, fallenMage: { from: 'priest', tint: '#4a1460' }, fallenMonk: { from: 'priest', tint: '#7a1838' },
  // 2026-12-10：エロ味方（絵が届くまで。堕ちた仲間の絵の、白い所を染める）
  maidAlly: { from: 'fallenPriest', tint: '#ff9fc8' }, gyaruAlly: { from: 'fallenMage', tint: '#ffc85a' }, chinaAlly: { from: 'fallenMonk', tint: '#3a2a5a' }, loverAlly: { from: 'fallenMage', tint: '#1c1a22' }
};

const sheets = new Map();   // シートID → { image, meta } または null（見つからなかった）

// 子のID → 選んだ見た目 { style, hairColor }。main.js がセーブを見て決める（無ければ初期の見た目）
let lookProvider = () => ({ style: null, hairColor: null });
export function setLookProvider(fn) {
  lookProvider = fn;
}

async function readSheet(id, bust = false) {
  const q = bust ? `?v=${Date.now()}` : '';
  const jsonUrl = `assets/sprites/${id}.json${q}`;
  const pngUrl = `assets/sprites/${id}.png${q}`;
  try {
    const res = await fetch(jsonUrl);
    if (!res.ok) {
      console.warn(`[sprite] ${id}: JSON が見つかりません（HTTP ${res.status}）: ${jsonUrl}`);
      return null;
    }
    const type = res.headers.get('content-type') ?? '';
    if (type.includes('text/html')) {
      console.warn(`[sprite] ${id}: JSON の場所に index.html が返されました。assets の置き場所を確認してください: ${jsonUrl}`);
      return null;
    }
    const meta = await res.json();
    if (!meta.tags?.idle) {
      console.warn(`[sprite] ${id}: JSON に idle がありません。npm run sprite -- build ${id} をやり直してください`);
      return null;
    }

    const image = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = pngUrl;
    });
    // 2026-12-14：読みこんだ時点で、絵をほどいておく（はじめて描くコマで、大きなシートをほどいて 30ms ほど止まっていた。
    //   成長のカードの顔など、まだ画面に出ていない子を、はじめて描くとき）
    if (image?.decode) await image.decode().catch(() => {});
    if (!image) {
      console.warn(`[sprite] ${id}: PNG を読めませんでした: ${pngUrl}`);
      return null;
    }
    return { image, meta };
  } catch (error) {
    console.warn(`[sprite] ${id}: 読み込み中にエラーが起きました`, error);
    return null;
  }
}

// 起動時に、使うキャラごとに1回呼ぶ。force: true で読み直す（失敗しても、前に読めた絵は残す）
//   見た目を選べる子は、髪型のシートをぜんぶ読む（設定画面で切り替えてもすぐ出る）
export async function loadSpriteSheet(id, { force = false } = {}) {
  if (STANDINS[id] && STANDINS[id].from !== id) await loadSpriteSheet(STANDINS[id].from, { force });   // 仮の絵の元も読む（2026-12-09：元の子が、この階にいなくても）
  if (hasLooks(id)) {
    await Promise.all(hairStylesFor(id).map((s) => loadSheetById(sheetIdFor(id, s.id), force)));
    if (isCompanionArt(id) && !hairStylesFor(id).some((s) => sheets.get(sheetIdFor(id, s.id)))) await loadSheetById(id, force);   // 髪型の絵がまだ無い仲間：前の絵（髪型なし）
    return getSpriteSheet(id);
  }
  return loadSheetById(sheetIdFor(id), force);   // 主人公・行商ちゃんは、決まった髪型のシート（girlLooks.js の CAST_STYLE）
}

async function loadSheetById(id, force) {
  if (force || !sheets.has(id)) {
    let next = await readSheet(id, force);
    // ドット絵がまだ無い追加キャラは、似た子の絵で代用する（enemies.js の spriteFallback）
    const fallback = ENEMIES_BY_ID[id]?.spriteFallback;
    if (!next && fallback) next = await readSheet(fallback, force);
    if (next || !sheets.has(id)) sheets.set(id, next);
  }
  return sheets.get(id);
}

// 描画側から同期的に使う。null のときはプレースホルダを描く
export function getSpriteSheet(id) {
  if (hasLooks(id)) {
    const look = lookProvider(id) ?? {};
    const styled = sheets.get(sheetIdFor(id, look.style)) ?? null;
    if (styled || !isCompanionArt(id)) return tintedSheet(styled, look.hairColor ?? null);
    // 仲間（2026-12-04）：髪型の絵がまだ無い。前の絵（髪型なし）か、仮の絵
    const own = sheets.get(id) ?? null;
    if (own) return tintedSheet(own, look.hairColor ?? null);
    return STANDINS[id] ? robeTintedSheet(getSpriteSheet(STANDINS[id].from), STANDINS[id].tint) : null;
  }
  const own = sheets.get(sheetIdFor(id)) ?? null;
  if (!own && STANDINS[id]) return robeTintedSheet(sheets.get(STANDINS[id].from) ?? null, STANDINS[id].tint);
  return own;
}

// 繰り返し再生（待機・歩き）。fps を省略すると、JSON のモーションごとの値を使う
export function pickFrame(sheet, tag, timeSec, fps = null) {
  const range = sheet.meta.tags[tag] ?? sheet.meta.tags.idle;
  if (!range) return 0;
  const count = range.to - range.from + 1;
  const rate = fps ?? range.fps ?? 6;
  return range.from + (Math.floor(timeSec * rate) % count);
}

// 1回だけ再生し、最後のコマで止まる（攻撃・特殊攻撃・被弾用）。elapsedSec は開始からの経過秒
export function pickFrameOnce(sheet, tag, elapsedSec, fps = null) {
  const range = sheet.meta.tags[tag] ?? sheet.meta.tags.idle;
  if (!range) return 0;
  const count = range.to - range.from + 1;
  const rate = fps ?? range.fps ?? 8;
  return range.from + Math.min(count - 1, Math.floor(elapsedSec * rate));
}

// 足元の中心 (feetX, feetY) に描く。flip: true で左右反転（左向き）
//   細かいシート（2026-12-07。JSON の scale > 1）は、ワールドでは frameW / scale × frameH / scale（64×96）の大きさで描く。
//   縮めて描くときは補間を入れる（最近傍だと、細い線が抜け落ちる）
export function spriteScale(sheet) {
  return sheet?.meta?.scale ?? 1;
}

//   size（2026-12-08）：身長の倍率（data/spriteBody.js）。足元はそのままで、上へ伸び縮みする
//   padTop（2026-12-08。JSON）：耳・角・羽のために、コマの上に足した余白（シートの画素）。体は、その下の frameH − padTop の中
export function bodyTop(sheet) {
  return sheet?.meta?.padTop ?? 0;
}

/** 折れ線 [[行, 値], …] の、行 y での値 */
const along = (line, y) => {
  for (let i = 1; i < line.length; i++) if (y <= line[i][0]) { const [a, p] = line[i - 1], [b, q] = line[i]; return b > a ? p + ((q - p) * (y - a)) / (b - a) : q; }
  return line[line.length - 1][1];
};

/** 2 本の折れ線の、曲がる行だけ（まっすぐ続く所では切らない。描く回数を減らす） */
function bends(a, b) {
  const rows = [...new Set([...a, ...(b ?? [])].map(([y]) => y))].sort((p, q) => p - q), lines = b ? [a, b] : [a], out = [rows[0]];
  for (let i = 1; i < rows.length - 1; i++) {
    const y = rows[i], p = out[out.length - 1], q = rows[i + 1];
    if (lines.some((l) => Math.abs(along(l, y) - (along(l, p) + ((along(l, q) - along(l, p)) * (y - p)) / (q - p))) > 0.02)) out.push(y);
  }
  return [...out, rows[rows.length - 1]];
}

//   life（2026-12-25）：立っているときの、まばたきと髪の揺れ { sway, amp, lid }（ui/spriteLife.js）
//   lean（2026-12-26）：立ち方の、頭と腰の左右のずれ { head, hip }（シートの画素。ui/standMove.js）
export function drawFrame(g, sheet, frame, feetX, feetY, { flip = false, jiggle = null, size = 1, life = null, lean = null } = {}) {
  const { frameW, frameH } = sheet.meta;
  const s = spriteScale(sheet) / size;
  const W = frameW / s;
  const H = frameH / s;
  const pad = bodyTop(sheet);
  const top = feetY - H;
  g.save();
  if (s !== 1) {
    const m = g.getTransform();
    const screen = Math.hypot(m.a, m.b) / s;   // シート 1 画素が画面で何画素になるか
    if (screen < 1) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; }
  }
  if (flip) { g.translate(feetX, 0); g.scale(-1, 1); }
  const x0 = flip ? -W / 2 : feetX - W / 2;
  const alive = life ? lifeFrame(sheet, frame, life) : null;
  const image = alive?.image ?? sheet.image;
  const sx = alive?.image ? 0 : frame * frameW;
  // 揺れ（2026-11-30）：jiggle = { d（px）, band: [上, 真ん中, 下]（絵の高さの割合） }。帯の真ん中の線を d だけ上下させて、上下の帯を伸び縮みさせる（すき間はできない）
  let down = null;   // 行 → 描く行（揺れの帯の折れ線）
  if (jiggle && Math.abs(jiggle.d) > 0.05) {
    const [a, m, b] = jiggle.band.map((k) => Math.round(pad + (frameH - pad) * k));   // 帯は、体の高さの割合（上の余白を除く）
    const d = Math.max(-(m - a) + 1, Math.min(b - m - 1, jiggle.d * s));   // シートの画素で
    down = [[0, 0], [a, a], [m, m + d], [b, b], [frameH, frameH]];
  }
  const side = lean && Math.abs(lean.head) + Math.abs(lean.hip) > 0.05 ? leanLine(lean, frameH, pad) : null;   // 行 → 左右のずれ
  if (side) {
    // 立ち方の動き：体の節で切って、行ごとに少しずつ、左右へずらす（斜めの変形。段が付かない）。下から描いて、上の帯を 1 行だけ下へ重ねる（つなぎ目が透けない）。
    //   うすく描くとき（透明化・分身）は、重ねると、そこだけ濃くなるので、重ねない
    const cut = bends(side, down), more = g.globalAlpha < 1 ? 0 : 1;
    for (let i = cut.length - 2; i >= 0; i--) {
      const ya = cut[i], yb = cut[i + 1], da = down ? along(down, ya) : ya, db = down ? along(down, yb) : yb;
      if (yb <= ya || db <= da) continue;
      const xa = along(side, ya), slope = (along(side, yb) - xa) / (db - da), extra = yb < frameH ? more : 0, Y = top + da / s;
      g.save();
      g.transform(1, 0, slope, 1, xa / s - slope * Y, 0);
      g.drawImage(image, sx, ya, frameW, yb - ya + extra, x0, Y, W, ((db - da) * (yb - ya + extra)) / (yb - ya) / s);
      g.restore();
    }
  } else if (down) {
    for (let i = 1; i < down.length; i++) { const [ya, da] = down[i - 1], [yb, db] = down[i]; if (yb > ya && db > da) g.drawImage(image, sx, ya, frameW, yb - ya, x0, top + da / s, W, (db - da) / s); }
  } else {
    g.drawImage(image, sx, 0, frameW, frameH, x0, top, W, H);
  }
  if (alive?.lids) for (const l of alive.lids) {
    if (!side) { g.drawImage(l.image, x0 + l.x / s, top + l.y / s, l.w / s, l.h / s); continue; }
    const xa = along(side, l.y), slope = (along(side, l.y + l.h) - xa) / l.h, Y = top + l.y / s;   // まぶたも、顔といっしょに
    g.save();
    g.transform(1, 0, slope, 1, xa / s - slope * Y, 0);
    g.drawImage(l.image, x0 + l.x / s, Y, l.w / s, l.h / s);
    g.restore();
  }
  g.restore();
}
