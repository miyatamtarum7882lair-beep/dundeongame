// File: src/data/heroNodes.js
// 勇者のウェブの持ち物と、輪の並びの一覧（2026-12-31 に並べ直した）。
//   輪は 8 つ。外の輪から順に失い、芯の 3 つが最後まで残る。どの輪も、となりとの間隔がほぼ同じになる数にして、中央に寄せない。
//   ROWS：輪ごと・道ごとの並び（左から時計回り）。同じ系統の強化は、同じ向きに I・II・III と外へ並べる。
//   同じ輪に、同じ強化の上の段と下の段があってもよい（抜かれるのは、いつも上の段から：heroNodeTops）
import { HERO_WEB } from './heroWeb.js';
import { RARE_SKILLS } from './rareSkills.js';

/** 輪 → 道（武器・心・道具）→ ノード。道の数は、どの輪でも同じくらい（円のどの向きも、同じ混み具合になる） */
const ROWS = [
  null,
  { charm: 'finForm', cruel: 'manaCycle', tease: 'itemUse' },
  { charm: 'b:charm skillMemory', cruel: 'cruelG0 cruelm0', tease: 'mapReading teaseM0' },
  { charm: 'charmM0 charmM1 charmM2 charmM3', cruel: 'cruelG2 cruelM0 cruelM1 cruelX1', tease: 'teaseG0 teaseG2 teasem0 teaseM1' },
  { charm: 'charmG0 charmG2 charmX0 charmF0 charmF1', cruel: 'cruelG1 cruelM2 cruelm1 cruelm2 cruelF0', tease: 'teaseG1 teaseM2 teasem2 teaseF0 teaseF1' },
  { charm: 'charmG1 charmm0 charmm1 charmX2 charmm2 charmm3 charmW0', cruel: 'cruelG3 cruelG4 cruelM3 cruelX0 cruelm3 b:cruel cruelF1', tease: 'teaseG4 teaseM3 teaseV0 teasem1 teaseX0 teaseX2 teaseX1' },
  { charm: 'charmG3 charmG4 r:rareEndure r:rareBlade charmZ1 charmF2 r:rareFirst r:rareBreak', cruel: 'cruelG5 r:rareSeal r:rareReason cruelZ1 cruelY0 r:rareSecond r:rareComboBreak cruelF2', tease: 'teaseG3 r:rareGuide teasem3 r:rareSpillLock teaseZ0 teaseF2 r:rareGoldRush r:rareVow' },
  { charm: 'charmG5 charmY0 charmY3 charmZ0 charmX3 charmX1 charmW2 charmY1 charmV0', cruel: 'cruelG6 cruelX2 cruelX3 cruelY1 cruelY3 cruelY2 cruelV0 cruelZ3 cruelW2', tease: 'teaseG5 b:tease teaseZ1 teaseX3 teaseW2 teaseZ2 teaseY0 teaseY2 teaseY1' },
  { charm: 'charmG6 charmY2 charmW1 charmZ3 charmZ4 charmW4 charmZ2 charmZ5 charmW3 charmW5', cruel: 'cruelZ0 cruelZ2 cruelZ5 cruelZ4 cruelW3 cruelW0 cruelW1 cruelW4 cruelW5', tease: 'teaseG6 teaseZ3 teaseZ4 teaseZ5 teaseW0 teaseW3 teaseW1 teaseW4 teaseY3 teaseW5' }
];

const all = {};
const put = (id, def, zone, kind, i) => {
  all[id] = { id, def, ring: 0, zone, kind, i, ups: Object.entries(def.ups ?? {}) };
};
const { basic } = HERO_WEB;
put('manaCycle', basic.manaCycle, 'cruel', 'major');
put('finForm', basic.finForm, 'charm', 'major');
put('itemUse', basic.itemUse, 'tease', 'major');
put('mapReading', basic.mapReading, 'tease', 'major');
put('skillMemory', basic.skillMemory, 'charm', 'major');
for (const z of ['charm', 'cruel', 'tease']) {
  const add = (key, list, kind) => list.forEach((d, i) => put(z + key + i, d, z, kind, i));
  add('M', HERO_WEB[z].major, 'major');
  add('m', HERO_WEB[z].minor, 'minor');
  add('G', HERO_WEB[z].guard, 'guard');
  add('F', HERO_WEB[z].fin, 'fin');
  add('X', HERO_WEB.outer[z].major, 'outer');
  add('Y', HERO_WEB.outer[z].minor, 'outerMinor');
  add('Z', HERO_WEB.deep[z].major, 'deep');
  add('W', HERO_WEB.deep[z].minor, 'deepMinor');
  all[`${z}Z5`].kind = 'deepKey';
  put(`${z}V0`, HERO_WEB.deepBridges[z], z, 'deepBridge');
  put(`b:${z}`, HERO_WEB.bridges[z], z, 'bridge');
}
for (const [rid, d] of Object.entries(RARE_SKILLS)) put(`r:${rid}`, d, d.bridge ?? d.outer, 'rare');

/** 輪ごとのノード（向きの順：武器 → 心 → 道具）。[0] は中央の紋章 */
export const HERO_RINGS = [];
ROWS.forEach((row, ring) => {
  if (!row) return;
  HERO_RINGS[ring] = Object.entries(row).flatMap(([zone, text]) => text.split(' ').map((id) => {
    const n = all[id];
    if (!n || n.ring || n.zone !== zone) throw new Error(`勇者のウェブの並び：${ring} の輪の ${id}`);
    n.ring = ring;
    return id;
  }));
});
export const HERO_NODES = all;
export const HERO_IDS = HERO_RINGS.flat();

export const HERO_RANKS = {};
for (const n of Object.values(all)) {
  if (!n.ring) throw new Error(`勇者のウェブの並びに無いノード：${n.id}`);
  for (const [key, value] of n.ups) (HERO_RANKS[key] ??= []).push({ id: n.id, value });
}
for (const ranks of Object.values(HERO_RANKS)) {
  ranks.sort((a, b) => a.value - b.value);
  for (let i = 1; i < ranks.length; i++) if (all[ranks[i].id].ring < all[ranks[i - 1].id].ring) throw new Error(`勇者のウェブ：${ranks[i].id} が、下の段より内側にある`);
}
export const heroRing = (id) => all[id]?.ring ?? (id?.startsWith('s:') ? HERO_RINGS.length : 0);

/** その中から、いま抜けるもの：同じ強化の上の段が残っているあいだは、下の段は抜けない */
export function heroNodeTops(ids, owned) {
  return ids.filter((id) => all[id].ups.every(([key, lv]) => HERO_RANKS[key].every((r) => r.value <= lv || !owned(r.id))));
}

// 周回の強化を持っていた場合も、各強化の最後の段にそろえる。雪辱ポイントと相手の枠は触らない。
export function restoreHeroWeb(p) {
  const up = (p.baseUpgrades ??= {});
  for (const [key, ranks] of Object.entries(HERO_RANKS)) up[key] = ranks.at(-1).value;
  p.rareSkills = Object.fromEntries(Object.keys(RARE_SKILLS).map((id) => [id, true]));
  p.heroWebLost = {};
  delete p.heroWebHeld;
  delete p.heroWebLap;
  delete p.heroWebLapsDone;
  for (const key of ['spillNodePending', 'spillRarePending', 'escNodeLocks', 'spillWebPending']) delete p[key];
}
