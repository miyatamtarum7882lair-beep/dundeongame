// File: src/battle/heroWeb.js
// プレイヤー（勇者）のスキルウェブの計算（画面に依存しない）。中身は data/heroWeb.js
//   持っているか：そのノードが上げる拠点の強化の段が、すべてそろっているか（persistent.baseUpgrades）
//   開けるか：持っているノード（または中央）と糸でつながっている。ブリッジは、両隣のゾーンのいちばん外の大きなノードが要る
//   値段：上げる段の、拠点の強化の値段の合計（data/shopCatalog.js）
import { HERO_WEB, HERO_ZONES } from '../data/heroWeb.js';
import { BASE_UPGRADES } from '../data/shopCatalog.js';
import { BRIDGES, ZONE_SIZE } from '../data/skillTrees.js';
import { layoutFor, HERO_LAYOUT_SEED } from '../ui/webDraw.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { B } from '../data/balance.js';
import { rareOwned, rareEquipped, grantRare } from './rareSkill.js';

export const HERO_SEED = HERO_LAYOUT_SEED;
// レアスキルのノード ID は r:<レアスキルの ID>（data/rareSkills.js）。開く値段は balance.rareSkills.cost
const rareIdOf = (id) => (id.startsWith('r:') ? id.slice(2) : null);

/** ノードの中身（レイアウトの ID → data/heroWeb.js） */
export function heroNodeDef(id) {
  if (id === 'c') return HERO_WEB.center;
  if (id.startsWith('r:')) return RARE_SKILLS[id.slice(2)] ?? null;
  if (id.startsWith('b:')) return HERO_WEB.bridges[id.slice(2)] ?? null;
  const m = /^(charm|cruel|tease)(M|m|X|Y)(\d)$/.exec(id);
  if (!m) return null;
  // 外周（2026-11-29）：X 大きなノード・Y 小さなノード
  if (m[2] === 'X' || m[2] === 'Y') return HERO_WEB.outer?.[m[1]]?.[m[2] === 'X' ? 'major' : 'minor']?.[Number(m[3])] ?? null;
  return HERO_WEB[m[1]]?.[m[2] === 'M' ? 'major' : 'minor']?.[Number(m[3])] ?? null;
}

const lvOf = (p, id) => p?.baseUpgrades?.[id] ?? 0;

/** 持っているか（中央は、1 回でも開いていれば） */
export function heroNodeOwned(p, id) {
  const def = heroNodeDef(id);
  if (!def) return false;
  if (id === 'c') return lvOf(p, def.up) > 0;
  if (rareIdOf(id)) return rareOwned(p, rareIdOf(id));
  return Object.entries(def.ups).every(([up, lv]) => lvOf(p, up) >= lv);
}

/** 開ける値段（もう持っていれば 0。中央は次の 1 段） */
export function heroNodeCost(p, id) {
  const def = heroNodeDef(id);
  if (!def) return Infinity;
  if (id === 'c') {
    const up = BASE_UPGRADES[def.up];
    const lv = lvOf(p, def.up);
    return lv >= up.max ? Infinity : up.cost(lv);
  }
  if (rareIdOf(id)) return rareOwned(p, rareIdOf(id)) ? 0 : B.rareSkills.cost;
  let sum = 0;
  for (const [upId, target] of Object.entries(def.ups)) {
    const up = BASE_UPGRADES[upId];
    for (let l = lvOf(p, upId); l < Math.min(target, up?.max ?? target); l++) sum += up.cost(l);
  }
  return sum;
}

/** 開けるか（{ ok, reason }）。持っている・つながっていない・ブリッジの条件・中央の上限 */
export function heroNodeAvailable(p, id) {
  const def = heroNodeDef(id);
  if (!def) return { ok: false, reason: 'ノードが無い' };
  if (id === 'c') {
    const up = BASE_UPGRADES[def.up];
    return lvOf(p, def.up) >= up.max ? { ok: false, reason: 'もう上限まで開いた' } : { ok: true };
  }
  if (heroNodeOwned(p, id)) return { ok: false, reason: 'もう開いている' };
  if (rareIdOf(id)) {
    // 外周のレアスキル：そのゾーンの外周のいちばん外（X3）が要る
    const br = def.outer ? `${def.outer}X3` : `b:${def.bridge}`;
    return heroNodeOwned(p, br) ? { ok: true } : { ok: false, reason: `「${heroNodeDef(br).name}」が要る` };
  }
  if (id.startsWith('b:')) {
    const br = BRIDGES.find((b) => b.id === id.slice(2));
    const need = [`${br.a}M${ZONE_SIZE - 1}`, `${br.b}M${ZONE_SIZE - 1}`];
    return need.every((n) => heroNodeOwned(p, n)) ? { ok: true } : { ok: false, reason: `「${heroNodeDef(need[0]).name}」と「${heroNodeDef(need[1]).name}」の両方が要る` };
  }
  const L = layoutFor(HERO_SEED);
  const linked = L.edges.some(([a, b]) => (a === id && (b === 'c' || heroNodeOwned(p, b))) || (b === id && (a === 'c' || heroNodeOwned(p, a))));
  return linked ? { ok: true } : { ok: false, reason: '開いたノードと糸でつながっていない' };
}

/**
 * ノードを開く（雪辱ポイントを払って、拠点の強化の段を上げる）
 * @returns {{ ok: boolean, message?: string, cost?: number }}
 */
export function buyHeroNode(p, id) {
  const av = heroNodeAvailable(p, id);
  if (!av.ok) return { ok: false, message: av.reason };
  const cost = heroNodeCost(p, id);
  if ((p.rp ?? 0) < cost) return { ok: false, message: `雪辱ポイントが足りない（${cost} 必要）` };
  const def = heroNodeDef(id);
  p.rp -= cost;
  if (rareIdOf(id)) { grantRare(p, rareIdOf(id)); return { ok: true, cost }; }
  p.baseUpgrades ??= {};
  if (id === 'c') p.baseUpgrades[def.up] = lvOf(p, def.up) + 1;
  else for (const [up, lv] of Object.entries(def.ups)) p.baseUpgrades[up] = Math.max(lvOf(p, up), lv);
  return { ok: true, cost };
}

/**
 * レアスキルのノードを押した：まだなら開く（開くと、冒険の中の金の宝箱から出るようになる）
 * @returns {{ ok: boolean, message?: string, cost?: number }}
 */
export function pressRareNode(p, id) {
  const rid = rareIdOf(id);
  if (!rid) return { ok: false, message: 'レアスキルではない' };
  if (!rareOwned(p, rid)) return buyHeroNode(p, id);
  return { ok: false, message: 'もう開いている（冒険の中の、金の宝箱から出る）' };
}

/**
 * 画面用：敵のウェブと同じ形の view（ui/webDraw.js がそのまま描ける）。
 * branches の nodes・minors に got（持っている）。zoneLabels・zoneColors で、ゾーンの名前と色を変える
 */
export function heroWebView(p) {
  const branches = ['charm', 'cruel', 'tease'].map((z) => {
    const nodes = HERO_WEB[z].major.map((n, i) => ({ ...n, effects: [], got: heroNodeOwned(p, `${z}M${i}`) }));
    const minors = HERO_WEB[z].minor.map((n, i) => ({ ...n, effects: [], got: heroNodeOwned(p, `${z}m${i}`) }));
    const outers = (HERO_WEB.outer?.[z]?.major ?? []).map((n, i) => ({ ...n, effects: [], got: heroNodeOwned(p, `${z}X${i}`) }));
    const outerMinors = (HERO_WEB.outer?.[z]?.minor ?? []).map((n, i) => ({ ...n, effects: [], got: heroNodeOwned(p, `${z}Y${i}`) }));
    return { id: z, label: null, nodes, minors, outers, outerMinors, zoneStage: nodes.filter((n) => n.got).length };
  });
  const bridges = BRIDGES.map((br) => ({ ...br, node: { ...HERO_WEB.bridges[br.id], effects: [] }, open: heroNodeOwned(p, `b:${br.id}`) }));
  const lv = lvOf(p, HERO_WEB.center.up);
  return {
    branches, bridges,
    complete: lv > 0,
    completeNode: { ...HERO_WEB.center, name: `${HERO_WEB.center.name}（${lv} / ${BASE_UPGRADES[HERO_WEB.center.up].max}）`, effects: [] },
    zoneLabels: Object.fromEntries(Object.entries(HERO_ZONES).map(([k, v]) => [k, v.label])),
    zoneColors: Object.fromEntries(Object.entries(HERO_ZONES).map(([k, v]) => [k, v.color])),
    favorite: [],
    rares: Object.entries(RARE_SKILLS).map(([rid, r]) => ({ id: rid, ...r, effects: [], got: rareOwned(p, rid), equipped: rareEquipped(p) === rid }))
  };
}

/** 開いたノードの数（中央は 1 つと数える） */
export function heroOpenCount(p) {
  const L = layoutFor(HERO_SEED);
  return L.nodes.filter((n) => heroNodeOwned(p, n.id)).length;
}
