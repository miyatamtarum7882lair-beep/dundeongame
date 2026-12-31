// File: src/data/heroNodes.js
// 持ち物と配置の共通の一覧。強化が同じなら、上の段を必ず一つ外の輪以降へ送る。
import { HERO_WEB } from './heroWeb.js';
import { RARE_SKILLS } from './rareSkills.js';

const all = {};
const put = (id, def, ring, zone, kind, i) => {
  all[id] = { id, def, ring, zone, kind, i, ups: Object.entries(def.ups ?? {}) };
};
const { basic } = HERO_WEB;
put('manaCycle', basic.manaCycle, 1, 'cruel', 'major');
put('finForm', basic.finForm, 1, 'charm', 'major');
put('itemUse', basic.itemUse, 1, 'tease', 'major');
put('mapReading', basic.mapReading, 2, 'tease', 'major');
put('skillMemory', basic.skillMemory, 2, 'charm', 'major');
for (const z of ['charm', 'cruel', 'tease']) {
  const add = (key, list, kind, rings) => list.forEach((d, i) => put(z + key + i, d, rings[i], z, kind, i));
  add('M', HERO_WEB[z].major, 'major', { charm: [3,3,3,3], cruel: [3,3,4,5], tease: [3,4,4,5] }[z]);
  add('m', HERO_WEB[z].minor, 'minor', { charm: [4,4,4,4], cruel: [2,4,3,5], tease: [3,5,4,6] }[z]);
  add('G', HERO_WEB[z].guard, 'guard', [z === 'cruel' ? 2 : 3,4,3,5,4,6,7]);
  add('F', HERO_WEB[z].fin, 'fin', [5,5,6]);
  add('X', HERO_WEB.outer[z].major, 'outer', [5,6,6,7]);
  add('Y', HERO_WEB.outer[z].minor, 'outerMinor', [5,6,7,7]);
  add('Z', HERO_WEB.deep[z].major, 'deep', [8,9,10,11,12,13]);
  add('W', HERO_WEB.deep[z].minor, 'deepMinor', [8,9,10,11,12,13]);
  all[z+'Z5'].kind = 'deepKey';
  all[z+'Z5'].ring = 14;
  if (z === 'tease') all.teaseZ3.ring = 13;
  if (z === 'charm') all.charmW4.ring = 11;
  put(z+'V0', HERO_WEB.deepBridges[z], 15, z, 'deepBridge');
  put('b:'+z, HERO_WEB.bridges[z], z === 'tease' ? 9 : 4, z, 'bridge');
}
for (const [rid, d] of Object.entries(RARE_SKILLS)) put('r:'+rid, d, 4, d.bridge ?? d.outer, 'rare');

export const HERO_NODES = all;
export const HERO_IDS = Object.keys(all);
export const HERO_RANKS = {};
for (const n of Object.values(all)) {
  for (const [key, value] of n.ups) (HERO_RANKS[key] ??= []).push({ id: n.id, value });
}
for (const ranks of Object.values(HERO_RANKS)) ranks.sort((a, b) => a.value - b.value);
for (let pass = 0; pass < HERO_IDS.length; pass++) {
  let changed = false;
  for (const ranks of Object.values(HERO_RANKS)) {
    for (let i = 1; i < ranks.length; i++) {
      const inner = all[ranks[i - 1].id], outer = all[ranks[i].id];
      if (outer.ring > inner.ring) continue;
      outer.ring = inner.ring + 1;
      changed = true;
    }
  }
  if (!changed) break;
  if (pass === HERO_IDS.length - 1) throw new Error('勇者のウェブの段が循環している');
}
export const HERO_RINGS = [];
for (const { id, ring } of Object.values(all)) (HERO_RINGS[ring] ??= []).push(id);
export const heroRing = (id) => all[id]?.ring ?? (id?.startsWith('s:') ? HERO_RINGS.length : 0);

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
