// File: src/data/corruption.js
// 堕ち度：誘惑に負けてきた積み重ね。ハートの刻印（画面左のハート5つ）で見せ、
// 段階が上がるほど BGM が甘く変わり、画面の縁がうっすら桃色に染まる。
// 主人公の永続的な記録から毎回計算する（保存する値は stats の回数だけ）。
// 点数と段階の境目はすべて仮。
import { CONDITIONS } from './conditioning.js';

export const CORRUPTION = {
  // 1回あたりの点数
  points: {
    defeat: 3,           // 敗北
    climax: 2,           // 絶頂させられた
    acceptChoice: 2,     // 選択肢で自分から受け入れた
    timeoutChoice: 2,    // 見とれて時間切れ
    acceptRequest: 1,    // 拘束中に、自分からチャームポイントへ触れた
    loseHabitStage: 1,   // 負け癖の段階（敵ごと）
    conditionStage: 5    // 蓄積デバフの永続段階
  },
  thresholds: [0, 8, 20, 36, 56, 80],   // 段階 0〜5 になる点数
  names: ['', '揺らぎ', '甘え', '溺れ', '虜', '堕落'],
  colors: ['#ffd6ec', '#ffb3d9', '#ff7ac0', '#ff4fa3', '#e0207f', '#b0005a']
};

/**
 * 点数の内訳（どこから何点か）。アイテム（堕落の蜜・清めの聖水）での増減は persistent.corruptionShift
 * @returns {{ label: string, count: number, per: number, pts: number }[]}
 */
export function corruptionBreakdown(persistent) {
  const P = CORRUPTION.points;
  const s = persistent.stats ?? {};
  const lose = Object.values(persistent.debuffs?.loseHabit?.byRace ?? {}).reduce((a, v) => a + (v ?? 0), 0);
  let cond = 0;
  for (const [id, st] of Object.entries(persistent.conditioning ?? {})) if (CONDITIONS[id]) cond += st?.stage ?? 0;
  const rows = [
    { label: '敗北した', count: s.defeatCount ?? 0, per: P.defeat },
    { label: '絶頂させられた', count: s.climaxCount ?? 0, per: P.climax },
    { label: '誘いを自分から受け入れた', count: s.acceptCount ?? 0, per: P.acceptChoice },
    { label: '見とれて時間切れ', count: s.timeoutCount ?? 0, per: P.timeoutChoice },
    { label: '拘束中に自分から触れた', count: s.requestAcceptCount ?? 0, per: P.acceptRequest },
    { label: '負け癖の段階（敵ごとの合計）', count: lose, per: P.loseHabitStage },
    { label: '蓄積デバフの永続段階（合計）', count: cond, per: P.conditionStage }
  ].map((r) => ({ ...r, pts: r.count * r.per }));
  const shift = persistent.corruptionShift ?? 0;
  if (shift) rows.push({ label: shift > 0 ? '堕落の蜜' : '清めの聖水', count: 1, per: shift, pts: shift });
  return rows;
}

export function corruptionPoints(persistent) {
  return Math.max(0, corruptionBreakdown(persistent).reduce((a, r) => a + r.pts, 0));
}

/**
 * 堕ち度を 1 段階下げる（段階の中での進み具合はそのまま）。段階 0 なら 0 点まで。下がった点数を返す
 * 堕ち度は「上下する値」：負けると上がり、次の階へ進む・クリア・拠点に戻るたびに少し醒める
 */
export function decayCorruption(persistent) {
  const t = CORRUPTION.thresholds;
  const st = corruptionState(persistent);
  if (st.points <= 0) return 0;
  const L = st.level;
  const target = L > 0 ? Math.floor(t[L - 1] + (t[L] - t[L - 1]) * Math.min(st.fill, 0.99)) : 0;
  return shiftCorruption(persistent, target - st.points);
}

/** アイテムで堕ち度の点数を増減する（合計がマイナスにはならない）。変わった点数を返す */
export function shiftCorruption(persistent, delta) {
  const before = corruptionPoints(persistent);
  persistent.corruptionShift = (persistent.corruptionShift ?? 0) + delta;
  // 下げすぎた分は持ち越さない（記録が増えたら、すぐ戻るように）
  const raw = corruptionBreakdown(persistent).reduce((a, r) => a + r.pts, 0);
  if (raw < 0) persistent.corruptionShift -= raw;
  return corruptionPoints(persistent) - before;
}

// { level 0〜5, fill 今の段階の中での進み 0〜1, mood 全体の深さ 0〜1 }
export function corruptionState(persistent) {
  const t = CORRUPTION.thresholds;
  const pts = corruptionPoints(persistent);
  let level = 0;
  while (level < t.length - 1 && pts >= t[level + 1]) level += 1;
  const next = t[level + 1];
  const fill = next === undefined ? 1 : (pts - t[level]) / (next - t[level]);
  return { points: pts, level, fill, mood: Math.min(1, (level + fill) / (t.length - 1)) };
}
