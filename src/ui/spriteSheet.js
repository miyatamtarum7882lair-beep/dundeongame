// File: src/ui/spriteSheet.js
// スプライトシート（assets/sprites/<ID>.png と <ID>.json）の読み込みと描画。
// シートは npm run sprite が出力する PNG（透過・24色）。JPG は透過を持てないため使えない。
// 作り直しの女の子（data/girlLooks.js）は、子のIDで呼ぶと、プレイヤーが選んだ髪型のシートを、選んだ髪の色で返す
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { hasLooks, sheetIdFor, isCompanionArt } from '../data/girlLooks.js';
import { mirrorFrames } from '../data/handSide.js';
import { withAliases } from '../data/motions.js';
import { tintedSheet, robeTintedSheet, tintAhead } from './hairTint.js';
import { lifeFrame } from './spriteLife.js';
import { leanLine } from './standMove.js';
import { PROFILE, PROFILE_ACTING, PROFILE_MOOD } from '../data/balance/profile.js';
import { readProfile, isProfileSheet, profileSheet } from './profileSheet.js';
import { rememberBrow, browOf, fringeLayer } from './profileEyes.js';
import { profileLip } from './profileExpression.js';
import { SheetStore } from './spriteStore.js';

// ドット絵がまだ無いキャラの、仮の見た目（2026-12-03）：from の絵の、白い服を tint の色に
//   2026-12-04：武闘家ちゃん（僧侶ちゃんの絵を橙に）・堕ちた仲間（僧侶ちゃんの白い服を、黒っぽいピンク・紫に。服が白い絵からでないと染まらない）
const STANDINS = {
  mage: { from: 'priest', tint: '#7d5cd6' }, monk: { from: 'priest', tint: '#ff8a2a' },
  fallenPriest: { from: 'priest', tint: '#6a1848' }, fallenMage: { from: 'priest', tint: '#4a1460' }, fallenMonk: { from: 'priest', tint: '#7a1838' }
};

// 読んだシートの置き場（2026-12-27。ui/spriteStore.js）：使うときに読み、しばらく使わない物は捨てる
let pinned = () => null;
const sheets = new SheetStore({ pins: () => pinned() });
const loading = new Map();   // シートID → 読んでいる途中の Promise（同じ絵を、二重に読まない）
const lastShown = new Map(); // 子のID → 前に出していたシートID（髪型を替えたとき、新しい絵が読めるまで出しておく）
/** 捨てない子を決める（src/app：いまのステージの子・仲間・その階にいる子）。fn()：子のIDの並び */
export function setSheetPins(fn) {
  pinned = () => new Set([...fn()].filter(Boolean).flatMap((id) => [chosenSheetId(id), lastShown.get(id)]));
}
export const profileSource = id => sheets.get(chosenSheetId(id)) ?? null;
export const spriteSheetDebug = { get size() { return sheets.size; }, get dropped() { return sheets.dropped; }, ids: () => [...sheets.items.keys()], drop: (id) => sheets.items.delete(chosenSheetId(id)) };   // 確かめ用

// 子のID → 選んだ見た目 { style, hairColor }。src/app がセーブを見て決める（無ければ初期の見た目）
let lookProvider = () => ({ style: null, hairColor: null });
export function setLookProvider(fn) {
  lookProvider = fn;
}

/** その子の、いま選んでいる髪型のシートID */
const chosenSheetId = (id) => sheetIdFor(id, hasLooks(id) ? lookProvider(id)?.style : null);
/** その子の、いま選んでいる髪の色（元の色のままなら null） */
const hairOf = (id) => (hasLooks(id) ? lookProvider(id)?.hairColor ?? null : null);

async function readSheet(id, bust = false) {
  const q = bust ? `?v=${Date.now()}` : '';
  if (isProfileSheet(id)) {
    try {
      const profile = await readProfile(id, q);
      const tags = withAliases(id, profile.meta.tags);
      const mirror = mirrorFrames(id, tags);
      // 追加した中間姿勢も、基準コマと同じ利き手・向きにする。
      for (const poses of Object.values(profile.meta.profile.cycles ?? {})) {
        if (mirror?.has(poses[0])) for (const frame of poses) mirror.add(frame);
      }
      for (const [key, steps] of Object.entries(profile.meta.profile.landing ?? {})) {
        if (mirror?.has(profile.meta.profile.cycles[key]?.[0])) {
          for (const leg of steps) for (const frame of leg) mirror.add(frame);
        }
      }
      for (const [key, actions] of Object.entries(profile.meta.profile.gestures ?? {})) {
        if (!mirror?.has(profile.meta.profile.cycles[key]?.[0])) continue;
        for (const [first, count] of Object.values(actions)) {
          for (let i = 0; i < count; i++) mirror.add(first + i);
        }
      }
      profile.meta = { ...profile.meta, tags, mirror };
      return profile;
    } catch (error) {
      console.warn('[sprite] ポーズ集が読めないため、元の絵を使います', error);
    }
  }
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
    const tags = withAliases(id, meta.tags);   // 絵に無い動きを、いまある絵で補う（2026-12-31。data/motions.js の MOTION_ALIAS）
    return { image, meta: { ...meta, tags, mirror: mirrorFrames(id, tags) } };   // mirror：左右反転して見せるコマ（使う手のかたより直し。data/handSide.js）
  } catch (error) {
    console.warn(`[sprite] ${id}: 読み込み中にエラーが起きました`, error);
    return null;
  }
}

// 使うキャラごとに呼ぶ（読んであれば、すぐ返る）。force: true で読み直す（失敗しても、前に読めた絵は残す）
//   見た目を選べる子は、選んでいる髪型だけを読む（2026-12-27。前は、髪型をぜんぶ）。切り替えたら、そのとき読む（getSpriteSheet）
export async function loadSpriteSheet(id, { force = false } = {}) {
  let own = await loadSheetById(chosenSheetId(id), force, hairOf(id));   // 主人公・行商ちゃんは、決まった髪型のシート（girlLooks.js の CAST_STYLE）
  if (!own && isCompanionArt(id)) own = await loadSheetById(id, force);   // 髪型の絵がまだ無い仲間：前の絵（髪型なし）
  if (!own && STANDINS[id] && STANDINS[id].from !== id) await loadSpriteSheet(STANDINS[id].from, { force });   // 絵がまだ無い子：仮の絵の元（2026-12-09：元の子が、この階にいなくても）
  return getSpriteSheet(id);
}

function loadSheetById(id, force = false, hair = null) {
  if (!force && sheets.has(id)) return Promise.resolve(sheets.get(id));
  if (!force && loading.has(id)) return loading.get(id);
  const job = (async () => {
    let next = await readSheet(id, force);
    // ドット絵がまだ無い追加キャラは、似た子の絵で代用する（enemies.js の spriteFallback）
    const fallback = ENEMIES_BY_ID[id]?.spriteFallback;
    if (!next && fallback) next = await readSheet(fallback, force);
    await tintAhead(profileSheet(next), hair);   // 髪の色は、画面と別の所で、先に塗り替えておく（2026-12-27）
    if (next || !sheets.has(id)) sheets.set(id, next);
    return sheets.get(id) ?? null;
  })().finally(() => { if (loading.get(id) === job) loading.delete(id); });
  loading.set(id, job);
  return job;
}

/** まだ読んでいない絵を、うらで読む（描く側から。1 回だけ） */
function ask(id, sheetId) {
  if (typeof Image === 'undefined' || loading.has(sheetId)) return;
  void loadSpriteSheet(id);
}

/** その子の絵を、いま読んでいる途中か（読めるまで、仮の色の四角を出さない） */
export function spriteLoading(id) {
  return Boolean(id) && loading.has(chosenSheetId(id));
}

// 描画側から同期的に使う。null のときはプレースホルダを描く。まだ読んでいない（捨てた）絵は、ここで読みに行く
export function getSpriteSheet(id) {
  if (!id) return null;
  const sheetId = chosenSheetId(id);
  let own = sheets.get(sheetId);
  if (own === undefined) ask(id, sheetId);
  if (!hasLooks(id)) {
    if (!own && STANDINS[id]) return robeTintedSheet(getSpriteSheet(STANDINS[id].from), STANDINS[id].tint);
    return own ?? null;
  }
  if (own) lastShown.set(id, sheetId);
  else if (own === undefined) own = sheets.get(lastShown.get(id));   // 髪型を替えたところ：前の髪型のまま、読めるのを待つ
  const hair = hairOf(id);
  if (own || !isCompanionArt(id)) return rememberBrow(tintedSheet(profileSheet(own) ?? null, hair), hair);
  // 仲間（2026-12-04）：髪型の絵がまだ無い。前の絵（髪型なし）か、仮の絵
  if (own === undefined) return null;
  const plain = sheets.get(id) ?? null;
  if (plain) return tintedSheet(plain, hair);
  return STANDINS[id] ? robeTintedSheet(getSpriteSheet(STANDINS[id].from), STANDINS[id].tint) : null;
}

// ---- 立ち姿だけの絵（2026-12-27）：全員が並ぶ所（スキルウェブの 1 層目の顔・面影の間の像）で、100 人ぶんのシートを置いておかない ----
const idles = new Map();   // シートID|髪の色 → 立ち姿の 2 コマだけのシート（1 人 0.3MB。drawFrame でそのまま描ける）、null（絵が無い）、または undefined（読んでいる途中）
const idleWait = [];       // 順番を待っている [キー, 子のID]
let idleBusy = 0;
const idleKey = (id) => `${chosenSheetId(id)}|${hairOf(id) ?? ''}`;

/** 立ち姿だけのシート。まだなら、うらで用意して null */
export function getIdleSheet(id) {
  // サイズ別に立ち絵をためず、ゲームと同じポーズ集から先頭の 2 コマを使う。
  if (id === PROFILE.id) return getSpriteSheet(id);
  if (!id) return null;
  const key = idleKey(id);
  if (!idles.has(key) && typeof Image !== 'undefined') {
    idles.set(key, undefined);
    idleWait.push([key, id]);
    if (idleBusy < 4) void serveIdles();   // 4 人ずつ
  }
  return idles.get(key) ?? null;
}
/** 立ち姿だけのシートを、いま読んでいる途中か */
export const idleLoading = (id) => id === PROFILE.id ? spriteLoading(id) : idles.has(idleKey(id)) && idles.get(idleKey(id)) === undefined;

async function serveIdles() {
  idleBusy++;
  while (idleWait.length) {
    const [key, id] = idleWait.shift(), sheetId = chosenSheetId(id);
    const raw = sheets.has(sheetId) ? sheets.get(sheetId) : await readSheet(sheetId);   // 置き場には入れない（使っている子の絵を、押し出さない）
    const hair = hairOf(id);
    await tintAhead(raw, hair);
    idles.set(key, raw ? idleOnly(tintedSheet(raw, hair)) : null);
  }
  idleBusy--;
}

function idleOnly(sheet) {
  const { frameW: w, frameH: h, tags } = sheet.meta, { from, to } = tags.idle, n = to - from + 1;
  const { profile: _rows, ...meta } = sheet.meta;   // 取り出したあとは 1 段なので、段の数は持っていかない
  const c = document.createElement('canvas');
  c.width = w * n;
  c.height = h;
  const g = c.getContext('2d');
  for (let i = 0; i < n; i++) g.drawImage(sheet.image, ...frameAt(sheet, from + i), w, h, i * w, 0, w, h);
  return { image: c, meta: { ...meta, mirror: sheet.meta.mirror && new Set(Array.from({ length: n }, (_, i) => i)), tags: { idle: { ...tags.idle, from: 0, to: n - 1 } } } };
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

/** そのコマの左上（シートの画素）。段に分けたシート（立体から書き出した絵。profile.columns）も、1 段のシートも。drawFrame を通さずに切り出す所は、これを使う */
export function frameAt(sheet, frame) {
  const { frameW, frameH, profile } = sheet.meta, columns = profile?.columns ?? Infinity;
  return [(frame % columns) * frameW, Math.floor(frame / columns) * frameH];
}

/** そのコマを、左右反転して見せるか（使う手のかたより直し。シートの絵を、drawFrame を通さずに描く所は、これを見る） */
export const isMirrored = (sheet, frame) => Boolean(sheet?.meta?.mirror?.has(frame));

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

//   life（2026-12-25）：立っているときの、まばたき・視線・髪の揺れ { sway, amp, lid, gaze, turn }（ui/spriteLife.js）。gaze（ひとみのずれ）・turn（頭のずれ。シートの画素）は、画面の右が ＋
//   lean（2026-12-26）：立ち方の、頭と腰の左右のずれ { head, hip }（シートの画素。ui/standMove.js）
export function drawFrame(g, sheet, frame, feetX, feetY, { flip = false, jiggle = null, size = 1, life = null, lean = null, rim = null } = {}) {
  const { frameW, frameH } = sheet.meta;
  if (isMirrored(sheet, frame)) flip = !flip;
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
  if (life?.gaze && g.globalAlpha < 0.98) life = { ...life, gaze: null };   // うすく描くとき（分身・現れる途中・鏡の中）：目を重ねると、そこだけ濃くなる
  if (life?.turn) lean = { head: (lean?.head ?? 0) + (flip ? -life.turn : life.turn), hip: lean?.hip ?? 0 };   // 見ているほうへ、頭も少し
  if (life && sheet.meta.profile?.paint?.frames[frame]) {
    if (g.globalAlpha < 0.98) life = { ...life, lid: 0, wide: false, recover: false, mood: null };
    else {
      const pixels = H * Math.abs(g.getTransform?.().d ?? 1);
      life = { ...life, small: pixels < PROFILE_ACTING.small, brow: browOf(sheet),
        steam: !!sheet.meta.profile.steam?.[frame] && pixels >= PROFILE_MOOD.steam };
    }
  }
  const alive = life ? lifeFrame(sheet, frame, life, flip) : null;
  const image = alive?.image ?? sheet.image;
  const columns = sheet.meta.profile?.columns;
  const sx = alive?.image ? 0 : (columns ? frame % columns : frame) * frameW;
  const sy = alive?.image || !columns ? 0 : Math.floor(frame / columns) * frameH;
  // 揺れ（2026-11-30）：jiggle = { d（px）, band: [上, 真ん中, 下]（絵の高さの割合） }。帯の真ん中の線を d だけ上下させて、上下の帯を伸び縮みさせる（すき間はできない）
  let down = null;   // 行 → 描く行（揺れの帯の折れ線）
  if (jiggle && Math.abs(jiggle.d) > 0.05) {
    const [a, m, b] = jiggle.band.map((k) => Math.round(pad + (frameH - pad) * k));   // 帯は、体の高さの割合（上の余白を除く）
    const d = Math.max(-(m - a) + 1, Math.min(b - m - 1, jiggle.d * s));   // シートの画素で
    down = [[0, 0], [a, a], [m, m + d], [b, b], [frameH, frameH]];
  }
  const side = lean && Math.abs(lean.head) + Math.abs(lean.hip) > 0.05 ? leanLine(lean, frameH, pad) : null;   // 行 → 左右のずれ
  const cut = side && bends(side, down);
  const paint = (image, sx, more, rowY = 0) => {
    if (side) {
      // 立ち方の動き：体の節で切って、行ごとに少しずつ、左右へずらす（斜めの変形。段が付かない）。下から描いて、上の帯を 1 行だけ下へ重ねる（つなぎ目が透けない）。
      //   うすく描くとき（透明化・分身）は、重ねると、そこだけ濃くなるので、重ねない
      for (let i = cut.length - 2; i >= 0; i--) {
        const ya = cut[i], yb = cut[i + 1], da = down ? along(down, ya) : ya, db = down ? along(down, yb) : yb;
        if (yb <= ya || db <= da) continue;
        const xa = along(side, ya), slope = (along(side, yb) - xa) / (db - da), extra = yb < frameH ? more : 0, Y = top + da / s;
        g.save();
        g.transform(1, 0, slope, 1, xa / s - slope * Y, 0);
        g.drawImage(image, sx, rowY + ya, frameW, yb - ya + extra, x0, Y, W, ((db - da) * (yb - ya + extra)) / (yb - ya) / s);
        g.restore();
      }
    } else if (down) {
      for (let i = 1; i < down.length; i++) { const [ya, da] = down[i - 1], [yb, db] = down[i]; if (yb > ya && db > da) g.drawImage(image, sx, rowY + ya, frameW, yb - ya, x0, top + da / s, W, (db - da) / s); }
    } else {
      g.drawImage(image, sx, rowY, frameW, frameH, x0, top, W, H);
    }
  };
  paint(image, sx, g.globalAlpha < 1 ? 0 : 1, sy);
  if (rim) {
    // 絵と同じ帯で光を足す。重なる 1 行を二重に光らせず、反転時も灯りの側を保つ。
    g.save();
    const alpha = g.globalAlpha;
    g.globalCompositeOperation = 'lighter';
    if (rim.x) {
      g.globalAlpha = alpha * Math.abs(rim.x);
      paint(rim.image, (rim.x > 0) !== flip ? frameW : 0, 0);
    }
    if (rim.back) {
      g.globalAlpha = alpha * rim.back;
      paint(rim.image, 2 * frameW, 0);
    }
    g.restore();
  }
  // 口角も目と同じ傾き・左右反転を使用。半透明の分身には重ねない。
  const mouth = life?.smile != null && g.globalAlpha >= 0.98 ? profileLip(sheet.meta.profile, frame, life.smile) : null;
  const fringe = g.globalAlpha >= 0.98 && sheet.meta.profile?.paint?.veil ? fringeLayer(sheet, frame) : null;
  const parts = mouth || fringe ? [...(alive?.lids ?? [])] : alive?.lids;
  if (mouth) parts.push(mouth);
  if (fringe) parts.push(fringe);
  if (parts) for (const l of parts) {
    if (!side) { g.drawImage(l.image, l.sx, l.sy, l.w, l.h, x0 + l.x / s, top + l.y / s, l.w / s, l.h / s); continue; }
    const xa = along(side, l.y), slope = (along(side, l.y + l.h) - xa) / l.h, Y = top + l.y / s;   // まぶたも、顔といっしょに
    g.save();
    g.transform(1, 0, slope, 1, xa / s - slope * Y, 0);
    g.drawImage(l.image, l.sx, l.sy, l.w, l.h, x0 + l.x / s, Y, l.w / s, l.h / s);
    g.restore();
  }
  g.restore();
}
