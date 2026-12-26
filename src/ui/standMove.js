// File: src/ui/standMove.js
// 立っているときの、小さな動き（2026-12-26）：立ち方（data/standPoses.js）ごとに、頭と腰を、左右にだけ動かす。
//   ・背の高さは変えない：上下には動かさない。足首から下は、1 画素も動かない
//   ・絵を、体の節（NODES）で横に切って、行ごとの左右のずれで描く（ui/spriteSheet.js の drawFrame の lean）。新しい絵も、覚えておく絵も要らない
import { B } from '../data/balance.js';
import { STAND_KINDS, STAND_OF } from '../data/standPoses.js';

/** 比べるとき用：画面のコンソールから、動きだけを止める */
export const standMoveDebug = { enabled: true };

/** 体の節。k 絵の高さの割合（上の余白を除く）・head 頭が傾くときのずれ・hip 腰が寄るときのずれ（どちらも、いちばん動く所が 1） */
export const NODES = [
  { k: 0, head: 1.1, hip: 0 },        // 頭のてっぺん
  { k: 0.22, head: 0.58, hip: 0 },    // 顔
  { k: 0.42, head: 0.2, hip: 0.45 },  // 胸の下
  { k: 0.6, head: 0, hip: 1 },        // 腰（ここから足首まで、まっすぐ戻す）
  { k: 0.9, head: 0, hip: 0 },        // 足首
  { k: 1, head: 0, hip: 0 }           // 足の裏
];

/** −1〜1 の波。両端で、ゆっくり止まる */
const rock = (x) => { const s = Math.sin(x * Math.PI * 2); return s * (1.5 - 0.5 * s * s); };
const ease = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
/** うとうと：7 割の時間をかけて傾いて、はっと戻って、少し行きすぎる（0〜1。戻りすぎは少しだけ −） */
const nod = (x) => { x -= Math.floor(x); return x < 0.7 ? ease(x / 0.7) : x < 0.77 ? 1 - 1.15 * ease((x - 0.7) / 0.07) : x < 0.87 ? -0.15 * (1 - ease((x - 0.77) / 0.1)) : 0; };

/**
 * いまの、頭と腰のずれ（シートの画素。右向きの絵で、右が ＋）。
 *   kind：立ち方・dir：'front'｜'side'｜'up'・x：何往復めか（小数）
 *   片脚に体重（one）：腰は、体重を乗せた脚のほうへだけ寄る。横向きは後ろの足、後ろ向きは右の足（tools/sprite-stand.mjs の置き方と同じ）。正面は、どちらの脚か絵によるので、まん中から左右へ
 */
export function standAt(kind, dir, x) {
  const K = STAND_KINDS[kind];
  if (!K) return null;
  if (K.nod) return { head: K.head * nod(x), hip: 0 };
  const w = rock(x);
  if (kind === 'one') return { head: 0, hip: K.hip * (dir === 'front' ? w * 0.6 : (dir === 'side' ? -1 : 1) * (0.5 + 0.5 * w)) };
  if (kind === 'toe') return { head: K.head * (0.8 * w + 0.2 * rock(x * 2 + 0.2)), hip: -K.hip * w };
  return { head: K.head * w, hip: K.hip * w };
}

/** その子の、いまの動き { head, hip }。立ち方の決まっていない子・止める設定なら null。since：立ち止まってからの秒（はじめは、だんだん大きく） */
export function standMove(id, dir, time, since, seed = 0) {
  const S = STAND_OF[id], M = B.render.standMove;
  if (!S || !M?.enabled || !standMoveDebug.enabled) return null;
  const amp = ease(since / M.easeSec), p = amp > 0 ? standAt(S.kind, dir, (time * S.tempo) / STAND_KINDS[S.kind].per + seed) : null;
  return p && { head: p.head * amp, hip: p.hip * amp };
}

/** 行ごとのずれの、折れ線 [[行, ずれ], …]（シートの画素）。pad：上の余白 */
export function leanLine({ head, hip }, frameH, pad = 0) {
  return NODES.map((n) => [n.k ? Math.round(pad + (frameH - pad) * n.k) : 0, n.head * head + n.hip * hip]);
}
