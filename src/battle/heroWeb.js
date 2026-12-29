// File: src/battle/heroWeb.js
// プレイヤー（勇者）のスキルウェブの計算（画面に依存しない）。中身は data/heroWeb.js
//   持っているか：そのノードが上げる拠点の強化の段が、すべてそろっているか（persistent.baseUpgrades）
//   開けるか：持っているノード（または中央）と糸でつながっている。ブリッジは、両隣のゾーンのいちばん外の大きなノードが要る
//   値段：上げる段の、拠点の強化の値段の合計（data/shopCatalog.js）
import { HERO_WEB, HERO_ZONES, HERO_CATS } from '../data/heroWeb.js';
import { BASE_UPGRADES } from '../data/shopCatalog.js';
import { BRIDGES, ZONE_SIZE } from '../data/skillTrees.js';
import { layoutFor, HERO_LAYOUT_SEED } from '../data/webLayout.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { B } from '../data/balance.js';
import { rareOwned, rareEquipped, grantRare } from './rareSkill.js';
import { LAP_COLORS } from './skillTree.js';
import { lv as lvOf } from './heroUps.js';

export const HERO_SEED = HERO_LAYOUT_SEED;
// レアスキルのノード ID は r:<レアスキルの ID>（data/rareSkills.js）。開く値段は balance.rareSkills.cost
const rareIdOf = (id) => (id.startsWith('r:') ? id.slice(2) : null);

/** ノードの中身（レイアウトの ID → data/heroWeb.js）。ID ごとに覚える（2026-12-19：開けるノードを数えるときに、何万回も呼ばれる） */
const defMemo = new Map();
export function heroNodeDef(id) {
  let d = defMemo.get(id);
  if (d === undefined) { d = heroNodeDefOf(id); defMemo.set(id, d); }
  return d;
}
function heroNodeDefOf(id) {
  if (id === 'c') return HERO_WEB.center;
  if (id.startsWith('r:')) return RARE_SKILLS[id.slice(2)] ?? null;
  if (id.startsWith('b:')) return HERO_WEB.bridges[id.slice(2)] ?? null;
  const m = /^(charm|cruel|tease)(M|m|F|G|X|Y|Z|W|V)(\d)$/.exec(id);
  if (!m) return null;
  if (m[2] === 'F') return HERO_WEB[m[1]]?.fin?.[Number(m[3])] ?? null;   // 必殺（2026-12-16）
  if (m[2] === 'G') return HERO_WEB[m[1]]?.guard?.[Number(m[3])] ?? null;   // 守り（2026-12-29）
  // 深層（2026-12-07）：Z 大きなノード（Z5 は要石）・W 小さなノード・V 深層の橋
  if (m[2] === 'V') return m[3] === '0' ? HERO_WEB.deepBridges?.[m[1]] ?? null : null;
  if (m[2] === 'Z' || m[2] === 'W') return HERO_WEB.deep?.[m[1]]?.[m[2] === 'Z' ? 'major' : 'minor']?.[Number(m[3])] ?? null;
  // 外周（2026-11-29）：X 大きなノード・Y 小さなノード
  if (m[2] === 'X' || m[2] === 'Y') return HERO_WEB.outer?.[m[1]]?.[m[2] === 'X' ? 'major' : 'minor']?.[Number(m[3])] ?? null;
  return HERO_WEB[m[1]]?.[m[2] === 'M' ? 'major' : 'minor']?.[Number(m[3])] ?? null;
}

/** 持っているか（中央は、1 回でも開いていれば） */
export function heroNodeOwned(p, id) {
  const def = heroNodeDef(id);
  if (!def) return false;
  if (id === 'c') return lvOf(p, def.up) > 0;
  if (rareIdOf(id)) return rareOwned(p, rareIdOf(id));
  return Object.entries(def.ups).every(([up, lv]) => lvOf(p, up) >= lv);
}

// ---------------- 周回（2026-11-29。balance.heroWebLaps） ----------------
//   persistent.heroWebLapsDone：回り終えた周の数（0〜max）。persistent.heroWebLap[id]：そのノードを何周目まで開いたか（1 周目は、ふつうに持っているか）
//   いまの周 = 回り終えた数 + 1（max まで）。周のノードを開けるのは、その周で開いたノード（または中央）と糸でつながったとき
const LW = () => B.heroWebLaps;
// 周で伸ばす強化（段の数がそのまま効き目になるもの）。心の鎧は脱出のクリック数にも効くので、伸ばさない（「脱出のクリック数は変えない」）
const LAP_SCALE = new Set(['maxMp', 'maxHp', 'expBonus', 'attackUp', 'heartWard', 'goldSense', 'rpBonus', 'merchantDiscount', 'merchantLuck', 'pickupLuck', 'chestLuck', 'restoreUp',
  'eliteHunt', 'regenUp', 'vialUp', 'dreamDepth',   // 深層（2026-12-07）
  'finPower', 'finCharge',   // 必殺（2026-12-16）
  'defUp', 'defGuard', 'defGear']);   // 守り（2026-12-29）
let lapIdsMemo = null;   // 2026-12-19：1 回だけ作る（レイアウトは決まっている。前は、周を調べるたびに作り直していた）
const lapNodeIds = () => (lapIdsMemo ??= layoutFor(HERO_SEED).nodes.map((n) => n.id).filter((id) => id !== 'c' && !id.startsWith('r:')));
const zoneOf = (id) => (id.startsWith('b:') ? id.slice(2) : /^(charm|cruel|tease)/.exec(id)?.[1] ?? null);

/** 回り終えた周の数（0〜max）。ぜんぶ開いていれば、ここで進める */
export function heroLapsDone(p) {
  if (!p) return 0;
  const max = LW()?.max ?? 1;
  let done = Math.max(0, Math.min(max, p.heroWebLapsDone ?? 0));
  const ids = lapNodeIds();
  while (done < max && ids.every((id) => heroNodeLap(p, id) >= done + 1)) done += 1;
  if (done !== (p.heroWebLapsDone ?? 0)) p.heroWebLapsDone = done;
  return done;
}
/** いまの周（1〜max） */
export function heroLapNow(p) {
  return Math.min(LW()?.max ?? 1, heroLapsDone(p) + 1);
}
/** そのノードを何周目まで開いたか（持っていなければ 0） */
export function heroNodeLap(p, id) {
  if (!heroNodeOwned(p, id)) return 0;
  return Math.max(1, p.heroWebLap?.[id] ?? 1);
}
/** 周のごほうび（回り終えた周のうち、いちばん上） */
export function heroLapReward(p) {
  const done = Math.max(0, Math.min(LW()?.max ?? 1, p?.heroWebLapsDone ?? 0));
  for (let k = done; k >= 2; k--) if (LW()?.rewards?.[k]) return LW().rewards[k];
  return null;
}

/** 周のノードで上乗せされる段（{ 強化: 段 }） */
export function heroLapGain(id) {
  const def = heroNodeDef(id);
  const out = {};
  if (!def?.ups) return out;
  const boost = LW()?.boost ?? 0.5;
  for (const [up, t] of Object.entries(def.ups)) {
    if (!LAP_SCALE.has(up)) continue;
    // このノードの上げ幅：同じ強化を、もっと低い段まで上げるノードとの差
    let prev = 0;
    for (const o of lapNodeIds()) { const v = heroNodeDef(o)?.ups?.[up]; if (o !== id && v != null && v < t) prev = Math.max(prev, v); }
    out[up] = (out[up] ?? 0) + Math.max(1, Math.round((t - prev) * boost));
  }
  if (!Object.keys(out).length) {
    const k = id.startsWith('b:') ? 2 : 1;
    for (const [up, n] of Object.entries(LW()?.alt?.[zoneOf(id)] ?? {})) out[up] = n * k;
  }
  return out;
}
/** 周のノードの説明（「最大 HP +40」のような一文） */
export function heroLapDesc(id) {
  const V = B.baseUpgradeValues ?? {};
  const pct = (x) => `${Math.round(x * 100)}%`;
  const words = { maxMp: (n) => `我慢の最大値 +${V.maxMp * n}`, maxHp: (n) => `最大 HP +${V.maxHp * n}`, expBonus: (n) => `倒したときの経験値 +${pct(V.expBonus * n)}`,
    attackUp: (n) => `攻撃のダメージ +${pct(V.attackUp * n)}`, bindGuard: (n) => `拘束中に吸われる経験値 -${pct(V.bindGuard * n)}`, climaxGuard: (n) => `絶頂で失う HP -${pct(V.climaxGuard * n)}`,
    heartWard: (n) => `永続デバフの溜まり方 -${pct(V.heartWard * n)}`, densityCool: (n) => `濃くなり方 -${pct(V.densityCool * n)}`, spillGuard: (n) => `こぼれない確率 +${pct(V.spillGuard * n)}`,
    goldSense: (n) => `拾うお金 +${pct(V.goldSense * n)}`, rpBonus: (n) => `雪辱ポイント +${pct(V.rpBonus * n)}`,
    eliteHunt: (n) => `エリート・強敵へのダメージ +${pct(V.eliteHunt * n)}`, regenUp: (n) => `自然に戻る HP・我慢 +${pct(V.regenUp * n)}`,
    vialUp: (n) => `小瓶で戻る我慢 +${pct(V.vialUp * n)}`, dreamDepth: (n) => `入るときのレベル +${V.dreamDepth * n}`,
    finPower: (n) => `必殺の威力 +${pct(V.finPower * n)}`, finCharge: (n) => `必殺の溜まるターン -${pct(V.finCharge * n)}`,
    defUp: (n) => `防御力 +${V.defUp * n}`, defGuard: (n) => `身構えているあいだの防御力 +${V.defGuard * n}`, defGear: (n) => `着ている防具の防御力 +${pct(V.defGear * n)}` };
  return Object.entries(heroLapGain(id)).map(([up, n]) => words[up]?.(n) ?? `${BASE_UPGRADES[up]?.name ?? up} +${n} 段`).join('・');
}
function heroLapBase(id) {
  const def = heroNodeDef(id);
  let sum = 0;
  for (const [upId, t] of Object.entries(def?.ups ?? {})) {
    const up = BASE_UPGRADES[upId];
    if (!up) continue;
    let prev = 0;
    for (const o of lapNodeIds()) { const v = heroNodeDef(o)?.ups?.[upId]; if (o !== id && v != null && v < t) prev = Math.max(prev, v); }
    for (let l = prev; l < Math.min(t, up.max); l++) sum += up.cost(l);
  }
  return Math.max(LW()?.minCost ?? 60, sum);
}
/** 周のノードとして開けるか（持っていて、いまの周がまだ） */
function lapState(p, id) {
  const lap = heroLapNow(p);
  if (lap < 2 || id === 'c' || id.startsWith('r:') || !heroNodeOwned(p, id)) return null;
  if (heroNodeLap(p, id) >= lap) return { lap, ok: false, reason: heroLapsDone(p) >= (LW()?.max ?? 1) ? `${LW().max} 周 回り終えた` : `${lap} 周目まで開いている` };
  if (id.startsWith('b:')) {
    const br = BRIDGES.find((b) => b.id === id.slice(2));
    const need = [`${br.a}M${ZONE_SIZE - 1}`, `${br.b}M${ZONE_SIZE - 1}`];
    return need.every((n) => heroNodeLap(p, n) >= lap) ? { lap, ok: true } : { lap, ok: false, reason: `${lap} 周目の「${heroNodeDef(need[0]).name}」と「${heroNodeDef(need[1]).name}」が要る` };
  }
  const L = layoutFor(HERO_SEED);
  const on = (x) => x === 'c' || heroNodeLap(p, x) >= lap;
  const linked = L.edges.some(([a, b]) => (a === id && on(b)) || (b === id && on(a)));
  return linked ? { lap, ok: true } : { lap, ok: false, reason: `${lap} 周目で開いたノードと、糸でつながっていない` };
}

/** 開ける値段（もう持っていれば 0。中央は次の 1 段。周のノードは、1 周目の値段 × costMul） */
export function heroNodeCost(p, id) {
  const def = heroNodeDef(id);
  if (!def) return Infinity;
  const ls = lapState(p, id);
  if (ls) return ls.ok ? Math.round(heroLapBase(id) * (LW().costMul[ls.lap - 1] ?? 2)) : 0;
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
  const ls = lapState(p, id);
  if (ls) return ls.ok ? { ok: true, lap: ls.lap } : { ok: false, reason: ls.reason };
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
  if (av.lap >= 2) {
    // 周のノード：段を上乗せ（上限を越える）
    p.baseUpgrades ??= {};
    for (const [up, n] of Object.entries(heroLapGain(id))) p.baseUpgrades[up] = lvOf(p, up) + n;
    (p.heroWebLap ??= {})[id] = av.lap;
    const before = p.heroWebLapsDone ?? 0;
    const done = heroLapsDone(p);
    return { ok: true, cost, lap: av.lap, lapDone: done > before ? done : null, reward: done > before ? LW().rewards?.[done] ?? null : null };
  }
  p.baseUpgrades ??= {};
  if (id === 'c') p.baseUpgrades[def.up] = lvOf(p, def.up) + 1;
  else for (const [up, lv] of Object.entries(def.ups)) p.baseUpgrades[up] = Math.max(lvOf(p, up), lv);
  const before = p.heroWebLapsDone ?? 0;
  const done = heroLapsDone(p);
  return { ok: true, cost, lapDone: done > before ? done : null };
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

/** ノードの色（色分け。2026-12-16。data/heroWeb.js の HERO_CATS）。分からなければ桃色 */
export function heroNodeColor(id) {
  const def = id ? heroNodeDef(id) : null;
  return HERO_CATS[def?.cat]?.color ?? (id?.startsWith('r:') ? '#7ff0ff' : '#ff8fd0');
}

/** いま持っているノードの ID（冒険の始めの写し heroWebStart と比べて、吸われたノードを出すため） */
export function heroOwnedIds(p) {
  return layoutFor(HERO_SEED).nodes.map((n) => n.id).filter((id) => id !== 'c' && !id.startsWith('r:') && heroNodeOwned(p, id));
}

/**
 * 画面用：敵のウェブと同じ形の view（ui/webDraw.js がそのまま描ける）。
 * branches の nodes・minors に got（持っている）。zoneLabels・zoneColors で、ゾーンの名前と色を変える
 */
export function heroWebView(p, { start = null } = {}) {
  // 周回：いまの周で開いたノードが got（周の色で光る）。回り終えた周は lapPrevColor でうっすら
  const done = heroLapsDone(p);
  const lap = heroLapNow(p);
  const need = done >= (LW()?.max ?? 1) ? done : lap;
  const got = (id) => (done >= 1 ? heroNodeLap(p, id) >= need : heroNodeOwned(p, id));
  // 吸われた（2026-12-16）：冒険の始めには持っていたのに、いまは無い（start：冒険の始めに持っていたノードの ID の Set）
  const startSet = start ? new Set(start) : null;
  const lost = (id) => Boolean(startSet?.has(id) && !heroNodeOwned(p, id));
  let lostN = 0;
  const item = (n, id) => { const l = lost(id); if (l) lostN += 1; return { ...n, effects: [], got: got(id), lost: l, color: HERO_CATS[n.cat]?.color }; };
  const branches = ['charm', 'cruel', 'tease'].map((z) => {
    const nodes = HERO_WEB[z].major.map((n, i) => item(n, `${z}M${i}`));
    const minors = HERO_WEB[z].minor.map((n, i) => item(n, `${z}m${i}`));
    const fins = (HERO_WEB[z].fin ?? []).map((n, i) => item(n, `${z}F${i}`));   // 必殺（2026-12-16）
    const guards = (HERO_WEB[z].guard ?? []).map((n, i) => item(n, `${z}G${i}`));   // 守り（2026-12-29）
    const outers = (HERO_WEB.outer?.[z]?.major ?? []).map((n, i) => item(n, `${z}X${i}`));
    const outerMinors = (HERO_WEB.outer?.[z]?.minor ?? []).map((n, i) => item(n, `${z}Y${i}`));
    const deeps = (HERO_WEB.deep?.[z]?.major ?? []).map((n, i) => item(n, `${z}Z${i}`));   // 深層（2026-12-07）
    const deepMinors = (HERO_WEB.deep?.[z]?.minor ?? []).map((n, i) => item(n, `${z}W${i}`));
    return { id: z, label: null, nodes, minors, fins, guards, outers, outerMinors, deeps, deepMinors, zoneStage: nodes.filter((n) => n.got).length };
  });
  const deepBridges = ['charm', 'cruel', 'tease'].map((z) => ({ id: z, node: { ...HERO_WEB.deepBridges[z], effects: [] }, got: got(`${z}V0`) }));
  const bridges = BRIDGES.map((br) => ({ ...br, node: { ...HERO_WEB.bridges[br.id], effects: [] }, open: got(`b:${br.id}`) }));
  const lv = lvOf(p, HERO_WEB.center.up);
  const max = LW()?.max ?? 1;
  return {
    hero: true,
    lostCount: lostN, startCount: startSet?.size ?? 0, lostRatio: startSet?.size ? lostN / startSet.size : 0,
    branches, bridges, deepBridges,
    lap, lapsDone: done, lapMax: max,
    ...(done >= 1 ? { lapColor: LAP_COLORS[Math.min(done, LAP_COLORS.length - 1)], lapPrevColor: LAP_COLORS[Math.min(done - 1, LAP_COLORS.length - 1)] } : {}),
    complete: lv > 0,
    completeNode: { ...HERO_WEB.center, name: `${HERO_WEB.center.name}（${lv} / ${BASE_UPGRADES[HERO_WEB.center.up].max}）`, effects: [] },
    zoneLabels: Object.fromEntries(Object.entries(HERO_ZONES).map(([k, v]) => [k, v.label])),
    zoneColors: Object.fromEntries(Object.entries(HERO_ZONES).map(([k, v]) => [k, v.color])),
    favorite: [],
    rares: Object.entries(RARE_SKILLS).map(([rid, r]) => ({ id: rid, ...r, effects: [], got: rareOwned(p, rid), equipped: rareEquipped(p) === rid }))
  };
}

/**
 * 自動振り分け（2026-11-29）：雪辱ポイントで開けるものを、順に開いていく。
 *   順番：ふつうのノード（周のノードも。安いものから）→ レアスキル → 中央（勇者の力の解放）。reserve ポイントは残す
 *   dryRun：開かずに、開く予定だけ返す（画面の「確認」用）
 * @returns {{ ids: string[], cost: number }}
 */
export function autoBuyHeroWeb(p, { reserve = 0, dryRun = false, center = true } = {}) {
  // 確認だけのとき：書きかえる所（雪辱ポイント・強化の段・周の記録・レアスキル）だけ写す（2026-12-19。前は、セーブをまるごと写していた）
  const work = dryRun ? { ...p, baseUpgrades: { ...(p.baseUpgrades ?? {}) }, heroWebLap: { ...(p.heroWebLap ?? {}) }, rareSkills: { ...(p.rareSkills ?? {}) } } : p;
  const ids = layoutFor(HERO_SEED).nodes.map((n) => n.id);
  const rank = (id) => (id === 'c' ? 2 : id.startsWith('r:') ? 1 : 0);
  const out = [];
  let cost = 0;
  for (let guard = 0; guard < 2000; guard++) {
    const room = (work.rp ?? 0) - reserve;
    const cands = ids.filter((id) => (center || id !== 'c') && heroNodeAvailable(work, id).ok)
      .map((id) => ({ id, c: heroNodeCost(work, id) }))
      .filter((x) => x.c <= room)
      .sort((a, b) => rank(a.id) - rank(b.id) || a.c - b.c);
    if (!cands.length) break;
    const r = buyHeroNode(work, cands[0].id);
    if (!r.ok) break;
    out.push(cands[0].id);
    cost += r.cost ?? 0;
  }
  return { ids: out, cost };
}

/** 開いたノードの数（中央は 1 つと数える）。2 周目からは、いまの周で開いた数 */
export function heroOpenCount(p) {
  const L = layoutFor(HERO_SEED);
  const done = heroLapsDone(p);
  if (done < 1) return L.nodes.filter((n) => heroNodeOwned(p, n.id)).length;
  const lap = done >= (LW()?.max ?? 1) ? done : heroLapNow(p);
  return L.nodes.filter((n) => (n.id === 'c' || n.id.startsWith('r:') ? heroNodeOwned(p, n.id) : heroNodeLap(p, n.id) >= lap)).length;
}
