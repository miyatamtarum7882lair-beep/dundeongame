// File: src/battle/enemyMemory.js
// 子ごとの記憶。種族ごとに永続保存する（persistent.enemyMemory[raceId]）。
//   weakShared  こすり合わせで教え合った弱点（pairBond.js）→ その部位を責めるとき、吸う量が増える
//   twinBonds   同じ子どうしで絆を結んだ回数（双子の共鳴。pairBond.js）→ その子に吸われる量が増える
//   （2026-12-01：前の 18 体の記憶――逃げた回数・覚えた逃げ方・カモ認定・抵抗をやめた回数――は、今の子に無いので消した）
import { markTier, getMarkScore } from './learning.js';
import { treeMul } from './skillTree.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

export const MEMORY_LABELS = {
  twinBonds: (n) => `双子の共鳴 ${n}段（同じ子どうしで絆を結んだ。吸われる量が増える）`,
  weakShared: (o) => `教え合った弱点：${Object.entries(o).map(([a, n]) => `${({ mouth: '口', bust: '胸', hand: '手', hip: '尻', foot: '足' })[a] ?? a}×${n}`).join('・')}（その部位を責める技が強い）`
};

export function memoryOf(p, raceId) {
  p.enemyMemory ??= {};
  p.enemyMemory[raceId] ??= {};
  return p.enemyMemory[raceId];
}

/** 教え合った弱点（部位）を責めるときの倍率 */
export function weakShareMulFor(p, raceId, attr, B) {
  const n = p.enemyMemory?.[raceId]?.weakShared?.[attr] ?? 0;
  return 1 + B.pairBond.weakShareMul * n;
}

/** この種族から受ける吸収の倍率 */
export function drainMulFor(p, raceId, B) {
  const m = p.enemyMemory?.[raceId];
  const twin = 1 + (B.pairBond?.twinResonancePerBond ?? 0) * Math.min(B.pairBond?.twinResonanceMax ?? 0, m?.twinBonds ?? 0);   // 双子の共鳴
  const iiKamo = markTier(getMarkScore(p, raceId), B) === 'knowing' ? (B.kamo?.drainMul ?? 1) : 1;   // カモ度「いいカモ」：搾り取る
  const unique = ENEMIES_BY_ID[raceId]?.unique ? (B.unique?.drainMul ?? 1) : 1;   // ユニーク：吸う量 ×1.3
  return twin * iiKamo * unique * treeMul(p, raceId, 'drain', B);   // スキルツリー
}

/** 図鑑に出す、その子が覚えていること */
export function memoryLines(p, raceId) {
  const m = p.enemyMemory?.[raceId];
  if (!m) return [];
  return Object.entries(m).filter(([, v]) => v).map(([k, v]) => MEMORY_LABELS[k]?.(v)).filter(Boolean);
}
