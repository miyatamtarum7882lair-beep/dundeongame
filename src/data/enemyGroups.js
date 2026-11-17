// File: src/data/enemyGroups.js
// 関連のある敵のまとまり。一緒に湧きやすく（generate.js）、連携攻撃（ユナイト攻撃）の種類にもなる（pairBond.js）。
// 1体が複数のまとまりに入ってもよい。
export const ENEMY_GROUPS = {};

const GROUPS_OF = {};
for (const [id, g] of Object.entries(ENEMY_GROUPS)) for (const m of g.members) (GROUPS_OF[m] ??= []).push(id);

export function groupsOf(raceId) {
  return GROUPS_OF[raceId] ?? [];
}

/** 二人が共通で入っているまとまり（最初の1つ）。無ければ null */
export function sharedGroup(a, b) {
  const ga = groupsOf(a);
  return groupsOf(b).find((g) => ga.includes(g)) ?? null;
}

/** 関連のある種族の一覧（同じまとまりの仲間） */
export function relatedSpecies(raceId) {
  const out = new Set();
  for (const g of groupsOf(raceId)) for (const m of ENEMY_GROUPS[g].members) if (m !== raceId) out.add(m);
  return [...out];
}
