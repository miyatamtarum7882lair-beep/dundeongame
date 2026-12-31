// File: src/battle/heroWeb.js
// 強化の段と失った相手を、戦闘・拠点・二つのウェブ表示で共有する。
import { HERO_WEB, HERO_ZONES, HERO_CATS } from '../data/heroWeb.js';
import { HERO_IDS, HERO_NODES, HERO_RANKS } from '../data/heroNodes.js';
import { RUN_SKILLS_BY_ID } from '../data/runSkills.js';
import { rareOwned, rareEquipped } from './rareSkill.js';
import { HERO_LAYOUT_SEED } from '../data/webLayout.js';
export { heroRing, restoreHeroWeb } from '../data/heroNodes.js';
export const HERO_SEED = HERO_LAYOUT_SEED;

export function heroNodeDef(id) {
  if (id === 'c') return HERO_WEB.center;
  if (id?.startsWith('s:')) return RUN_SKILLS_BY_ID[id.slice(2)] ?? null;
  return HERO_NODES[id]?.def ?? null;
}

// レリックと負けの証は技能の星に含めない。武器の固有技は最後の 1 段が残る。
export function heroStars(run) {
  const stars = [];
  for (const [id, level] of Object.entries(run?.runSkills ?? {})) {
    const skill = RUN_SKILLS_BY_ID[id];
    if ((skill?.active || skill?.trait) && id !== 'pressSelf' && level > (skill.weapon ? 1 : 0)) stars.push('s:' + id);
  }
  return stars;
}

export function heroNodeOwned(p, id) {
  if (id === 'c') return true;
  if (id.startsWith('r:')) return rareOwned(p, id.slice(2));
  if (p?.heroWebLost?.[id]) return false;
  const ups = HERO_NODES[id]?.ups;
  if (!ups) return false;
  for (const [key, lv] of ups) if (!((p?.baseUpgrades?.[key] ?? 0) >= lv)) return false;
  return true;
}

export const heroOwnedIds = (p) => HERO_IDS.filter((id) => heroNodeOwned(p, id));
export const heroOpenCount = (p) => heroOwnedIds(p).length;
export const heroMissing = (p) => HERO_IDS.length - heroOpenCount(p);

export function heroNodeColor(id) {
  return HERO_CATS[heroNodeDef(id)?.cat]?.color ?? (id?.startsWith('r:') ? '#7ff0ff' : '#ffd36b');
}

// 別の段を先に拾っても、未回収の効果を一緒に返さない。最大の段は残ったノードから引き直す。
function updateRanks(p, keys) {
  for (const key of keys) {
    const ranks = HERO_RANKS[key];
    // 上の段を先に拾っても、下の段を拾うまでは効果を再開しない。
    let value = 0;
    for (const rank of ranks) {
      if (p.heroWebLost[rank.id]) break;
      value = rank.value;
    }
    p.baseUpgrades[key] = value;
  }
}

export function loseHeroNode(p, id, mode, by) {
  if (!HERO_NODES[id] || !heroNodeOwned(p, id)) return null;
  const lost = p.heroWebLost ??= {};
  const who = { mode, by: by?.name ?? null, speciesId: by?.speciesId ?? null };
  if (id.startsWith('r:')) {
    const rid = id.slice(2);
    const equipped = p.rareEquip === rid;
    if (equipped) p.rareEquip = null;
    p.rareSkills[rid] = false;
    lost[id] = who;
    return { id, equipped };
  }
  // 下位の段を直接指定した演出でも上位だけが取り残されないようにする。
  const affected = new Set([id]);
  const keys = new Set();
  for (const node of affected) {
    for (const [key, lv] of HERO_NODES[node].ups) {
      keys.add(key);
      for (const rank of HERO_RANKS[key]) {
        if (rank.value > lv && heroNodeOwned(p, rank.id)) affected.add(rank.id);
      }
    }
  }
  for (const key of keys) for (const rank of HERO_RANKS[key]) {
    if (!heroNodeOwned(p, rank.id) && (p.baseUpgrades[key] ?? 0) < rank.value && !p.heroWebHeld?.[rank.id]) lost[rank.id] ??= { mode: 'missing' };
  }
  for (const node of affected) lost[node] = who;
  updateRanks(p, keys);
  return { id, keys: [...keys], ids: [...affected] };
}

export function regainHeroNode(p, prev) {
  if (!prev?.id || !p.heroWebLost?.[prev.id]) return false;
  if (prev.id.startsWith('r:')) {
    const id = prev.id.slice(2);
    p.rareSkills[id] = true;
    if (prev.equipped && !p.rareEquip) p.rareEquip = id;
  }
  const held = p.heroWebHeld ??= {};
  for (const id of prev.ids ?? [prev.id]) {
    delete p.heroWebLost[id];
    held[id] = true;
  }
  updateRanks(p, prev.keys ?? []);
  for (const id of Object.keys(held)) if (heroNodeOwned(p, id)) delete held[id];
  return true;
}

export function heroWebView(p, { run = null } = {}) {
  const items = {};
  let lostCount = 0;
  for (const id of HERO_IDS) {
    const got = heroNodeOwned(p, id);
    if (!got) lostCount++;
    items[id] = { ...HERO_NODES[id].def, got, lost: !got, color: heroNodeColor(id), effects: [],
      equipped: id.startsWith('r:') && rareEquipped(p) === id.slice(2) };
  }
  const stars = heroStars(run).map((id) => ({ id, level: run.runSkills[id.slice(2)], name: heroNodeDef(id).name }));
  return {
    hero: true, stars, items, lostCount, startCount: HERO_IDS.length, lostRatio: lostCount / HERO_IDS.length,
    complete: lostCount < HERO_IDS.length, completeNode: HERO_WEB.center,
    zoneLabels: Object.fromEntries(Object.entries(HERO_ZONES).map(([k, v]) => [k, v.label])),
    rares: HERO_RARE_IDS.map((id) => ({ ...items[id], id: id.slice(2) }))
  };
}
const HERO_RARE_IDS = HERO_IDS.filter((id) => id.startsWith('r:'));
