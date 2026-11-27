// File: src/battle/enemyMemory.js
// 追加18体の「敵ごとの記憶」。種族ごとに永続保存する（persistent.enemyMemory[raceId]）。
//   escapes  ヤンデレちゃん：拘束から逃げた回数 → 逃げるほど抜けにくく、階に入ると最初から追ってくる
//   learn    キョンシーちゃん：覚えた逃げ方の数 → 同じように抜けにくくなる
//   kamo     白銀の小悪魔：一度でもお願いを聞いた（カモ認定）→ おねだりが増え、吸う量も増える
//   giveUps  無表情サキュバス：抵抗をやめた回数 → 拘束の始まりから身を任せてしまう
import { markTier, getMarkScore } from './learning.js';
import { treeMul } from './skillTree.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

export const MEMORY_LABELS = {
  escapes: (n) => `逃げた回数 ${n}回（逃げるほど、抜け出しにくくなる）`,
  learn: (n) => `覚えた逃げ方 ${n}つ（同じ逃げ方は効きにくい）`,
  kamo: () => 'カモ認定（吸われる量が増える）',
  giveUps: (n) => `抵抗をやめた回数 ${n}回（拘束の始まりから、身を任せてしまう）`,
  confidence: (n) => `自信 ${'★'.repeat(n)}（技が強くなっている）`,
  absorbed: (n) => `削った我慢の累計 ${n}（責め方がうまくなっていく）`,
  weakLearn: (n) => `盗めた弱点 ${n}つ（経験値ドレインが強くなっている）`,
  faceAways: (n) => `顔を逸らした回数 ${n}回（逸らしにくくなっている）`,
  twinBonds: (n) => `双子の共鳴 ${n}段（同じ子どうしで絆を結んだ。吸われる量が増える）`,
  weakShared: (o) => `教え合った弱点：${Object.entries(o).map(([a, n]) => `${({ mouth: '口', bust: '胸', hand: '手', hip: '尻', foot: '足' })[a] ?? a}×${n}`).join('・')}（その部位を責める技が強い）`
};

// どの種族が、どの記憶を持つか
const KEYS = {};

export function memoryOf(p, raceId) {
  p.enemyMemory ??= {};
  p.enemyMemory[raceId] ??= {};
  return p.enemyMemory[raceId];
}

export function hasMemory(raceId, key) {
  return (KEYS[raceId] ?? []).includes(key);
}

/** 記憶を1つ進める。進んだら true */
export function remember(p, raceId, key, B) {
  if (!hasMemory(raceId, key)) return false;
  const m = memoryOf(p, raceId);
  if (key === 'kamo') {
    if (m.kamo) return false;
    m.kamo = true;
    return true;
  }
  const max = B.memory.max;
  if ((m[key] ?? 0) >= max) return false;
  m[key] = (m[key] ?? 0) + 1;
  return true;
}

/** この種族の拘束の、脱出必要数の倍率 */
export function escapeMulFor(p, raceId, B) {
  const m = p.enemyMemory?.[raceId];
  if (!m) return 1;
  const M = B.memory;
  return (1 + M.yandereEscapeMul * (m.escapes ?? 0)) * (1 + M.jiangshiLearnMul * (m.learn ?? 0));
}

/** 教え合った弱点（部位）を責めるときの倍率 */
export function weakShareMulFor(p, raceId, attr, B) {
  const n = p.enemyMemory?.[raceId]?.weakShared?.[attr] ?? 0;
  return 1 + B.pairBond.weakShareMul * n;
}

/** この種族から受ける吸収の倍率 */
export function drainMulFor(p, raceId, B) {
  const m = p.enemyMemory?.[raceId];
  const kamo = m?.kamo ? B.memory.kamoDrainMul : 1;
  const twin = 1 + (B.pairBond?.twinResonancePerBond ?? 0) * Math.min(B.pairBond?.twinResonanceMax ?? 0, m?.twinBonds ?? 0);   // 双子の共鳴
  const iiKamo = markTier(getMarkScore(p, raceId), B) === 'knowing' ? (B.kamo?.drainMul ?? 1) : 1;   // カモ度「いいカモ」：搾り取る
  const unique = ENEMIES_BY_ID[raceId]?.unique ? (B.unique?.drainMul ?? 1) : 1;   // ユニーク：吸う量 ×1.3
  return kamo * twin * iiKamo * unique * treeMul(p, raceId, 'drain', B);   // スキルツリー
}

/** 拘束の始まりの「身を任せ」の上乗せ */
export function startSurrenderFor(p, raceId, B) {
  const n = p.enemyMemory?.[raceId]?.giveUps ?? 0;
  return Math.min(B.memory.giveUpCap, n * B.memory.giveUpSurrender);
}

/** 図鑑に出す、その子が覚えていること */
export function memoryLines(p, raceId) {
  const m = p.enemyMemory?.[raceId];
  if (!m) return [];
  return Object.entries(m).filter(([, v]) => v).map(([k, v]) => MEMORY_LABELS[k]?.(v)).filter(Boolean);
}
