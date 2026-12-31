// File: src/battle/spill/common.js
// 同じ組のファイルが、一緒に使う定数と小さな関数
import { treeFlag } from '../skillTree.js';
import { lineageOf } from '../../data/lineages.js';
import { HERO_RINGS, heroNodeTops } from '../../data/heroNodes.js';
import { heroNodeOwned, heroOwnedIds, heroStars } from '../heroWeb.js';
import { pick } from '../../core/util.js';

export const ID = 'soleImp';

export const S = (c) => c.B.girls.soleImp.spill;
export const flag = (c, id) => treeFlag(c.p, ID, `sole.${id}`, c.B);
export const SPILL_LOOK = {
  exp: { color: '#ff7ab8', rgb: '255,122,184', label: 'こぼれ経験値' },
  skill: { color: '#ffd36b', rgb: '255,211,107', label: 'こぼれたスキル' },
  node: { color: '#7fd8ff', rgb: '127,216,255', label: 'こぼれたノード' },
  rare: { color: '#7ff0ff', rgb: '127,240,255', label: 'こぼれたレアスキル' },   // 2026-11-29：勇者のウェブのレアスキル（虹色に光る）
  mana: { color: '#bd9aff', rgb: '160,116,255', label: 'こぼれた魔力' },
  resist: { color: '#d6dcef', rgb: '214,220,239', label: 'こぼれた耐性' },   // 2026-11-30：耐性（搾り出しだけ。銀）
  npc: { color: '#9fe3ff', rgb: '159,227,255', label: 'こぼれた冒険者の経験値' }   // 2026-11-30：吸われている冒険者からこぼれた（水色。combatSenseShare.js）
};
export const STAT_KINDS = ['mana'];   // ふつうのまき散らしで、こぼれる能力
export const ALL_STAT_KINDS = [...STAT_KINDS, 'resist'];   // 搾り出し（combatHarvest.js）では、耐性も

export const isThief = (u) => lineageOf(u?.speciesId) === 'thief';

// 数を数える場所と実際に失う場所を分ける。星が消えるまで永続の能力には触れない。
export const ownedHeroNodes = (p, run) => [...heroOwnedIds(p), ...heroStars(run)];

export function heroNodePick(p, run) {
  const stars = heroStars(run);
  if (stars.length) return pick(stars);
  for (let ring = HERO_RINGS.length - 1; ring > 0; ring--) {
    const own = (id) => heroNodeOwned(p, id);
    const pool = heroNodeTops(HERO_RINGS[ring].filter(own), own);
    if (pool.length) return pick(pool);
  }
  return null;
}
