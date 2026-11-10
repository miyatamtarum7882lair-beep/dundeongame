// File: src/battle/edgeMastery.js
// 焦らしの腕前（敵の種族ごと・永続。persistent.edgeMastery[raceId] = { level, xp }）。
//   焦らすほど上手くなる：焦らし役をした秒数・合図で一斉に吸った回数・焦らしのあとの絶頂で経験を積む。
//   いっしょに拘束している子は、焦らし役を見て覚える（自分より上手な子のを見ると、よく覚える）。
//   まわりの子より下手なら、早く追いつく（教え合い）。
//   上手いほど：焦らしが長く／焦らしの間に経験値が早く濃くなる／その子の技で濃くなりやすい／凝縮が早い
//   数値は balance.js の edgeMastery
export function edgeMasteryOf(p, raceId) {
  p.edgeMastery ??= {};
  p.edgeMastery[raceId] ??= { level: 0, xp: 0 };
  return p.edgeMastery[raceId];
}

export function edgeLevelOf(p, raceId) {
  return p.edgeMastery?.[raceId]?.level ?? 0;
}

/** 次のレベルまでに必要な経験 */
export function edgeXpNeed(level, B) {
  const M = B.edgeMastery;
  return M.needBase + M.needPer * level;
}

/** 腕前を積む。上がったレベル数を返す */
export function addEdgeXp(p, raceId, xp, B) {
  const M = B.edgeMastery;
  if (!(xp > 0) || !raceId) return 0;
  const st = edgeMasteryOf(p, raceId);
  if (st.level >= M.max) return 0;
  st.xp += xp;
  let up = 0;
  while (st.level < M.max && st.xp >= edgeXpNeed(st.level, B)) {
    st.xp -= edgeXpNeed(st.level, B);
    st.level += 1;
    up += 1;
  }
  if (st.level >= M.max) st.xp = 0;
  return up;
}

const cap = (per, level, max) => Math.min(max, 1 + per * level);

/** その腕前での倍率 */
export function edgeMasteryMul(level, B) {
  const M = B.edgeMastery;
  return {
    sec: cap(M.secPer, level, M.secMax),                  // 焦らす時間
    density: cap(M.densityPer, level, M.densityMax),      // 焦らしの間に濃くなる速さ
    hitDensity: cap(M.hitDensityPer, level, M.hitDensityMax),   // その子の技で濃くなる量
    condense: cap(M.condensePer, level, M.condenseMax)    // 凝縮の速さ
  };
}

/** 腕前の呼び名 */
export function edgeTitleOf(level, B) {
  let title = B.edgeMastery.titles[0][1];
  for (const [from, name] of B.edgeMastery.titles) if (level >= from) title = name;
  return title;
}

/** 図鑑・調べる画面の1行 */
export function edgeMasteryText(p, raceId, B) {
  const lv = edgeLevelOf(p, raceId);
  const m = edgeMasteryMul(lv, B);
  return `Lv${lv}「${edgeTitleOf(lv, B)}」 焦らす時間 ×${m.sec.toFixed(2)}・濃くなる速さ ×${m.density.toFixed(2)}・技で濃くする ×${m.hitDensity.toFixed(2)}`;
}
