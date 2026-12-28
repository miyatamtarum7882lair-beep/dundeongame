// File: src/battle/spill/common.js
// 同じ組のファイルが、一緒に使う定数と小さな関数
import { treeFlag } from '../skillTree.js';
import { lineageOf } from '../../data/lineages.js';
import { HERO_WEB } from '../../data/heroWeb.js';
import { heroNodeOwned, heroNodeDef } from '../heroWeb.js';

export const ID = 'soleImp';

export const S = (c) => c.B.girls.soleImp.spill;
export const flag = (c, id) => treeFlag(c.p, ID, `sole.${id}`, c.B);
export const SPILL_LOOK = {
  exp: { color: '#ff7ab8', rgb: '255,122,184', label: 'こぼれ経験値' },
  skill: { color: '#ffd36b', rgb: '255,211,107', label: 'こぼれたスキル' },
  node: { color: '#7fd8ff', rgb: '127,216,255', label: 'こぼれたノード' },
  rare: { color: '#7ff0ff', rgb: '127,240,255', label: 'こぼれたレアスキル' },   // 2026-11-29：勇者のウェブのレアスキル（虹色に光る）
  rp: { color: '#b8f5d8', rgb: '184,245,216', label: 'こぼれた雪辱ポイント' },   // 2026-11-29：雪辱ポイント（白く冷たい、ミントの光）
  mpMax: { color: '#c9a0ff', rgb: '201,160,255', label: 'こぼれた我慢の最大値' },   // 2026-11-29：鍛えた我慢の最大値（紫）
  guard: { color: '#ffb38a', rgb: '255,179,138', label: 'こぼれた部位への抵抗' },   // 2026-11-29：鍛えた部位への抵抗（あんず色）
  resist: { color: '#d6dcef', rgb: '214,220,239', label: 'こぼれた耐性' },   // 2026-11-30：耐性（搾り出しだけ。銀）
  npc: { color: '#9fe3ff', rgb: '159,227,255', label: 'こぼれた冒険者の経験値' }   // 2026-11-30：吸われている冒険者からこぼれた（水色。combatSenseShare.js）
};
export const STAT_KINDS = ['rp', 'mpMax', 'guard'];   // ふつうのまき散らしで、こぼれる能力
export const ALL_STAT_KINDS = [...STAT_KINDS, 'resist'];   // 搾り出し（combatHarvest.js）では、耐性も

export const isThief = (u) => lineageOf(u?.speciesId) === 'thief';

/** 主人公のスキルウェブの、持っているノード（中央・まれなスキルは除く） */
export function ownedHeroNodes(p) {
  const out = [];
  for (const zone of ['charm', 'cruel', 'tease']) for (const kind of ['M', 'm', 'F', 'G', 'X', 'Y', 'Z', 'W']) {   // Z・W：深層（2026-12-07）
    const list = kind === 'Z' || kind === 'W' ? HERO_WEB.deep?.[zone]?.[kind === 'Z' ? 'major' : 'minor'] ?? [] : kind === 'X' || kind === 'Y' ? HERO_WEB.outer?.[zone]?.[kind === 'X' ? 'major' : 'minor'] ?? [] : HERO_WEB[zone]?.[kind === 'M' ? 'major' : kind === 'F' ? 'fin' : 'minor'] ?? [];
    for (let i = 0; i < list.length; i++) {
      const id = `${zone}${kind}${i}`;
      if (heroNodeOwned(p, id) && heroNodeDef(id)?.ups) out.push(id);
    }
  }
  return out;
}
