// File: src/battle/webWorldLayout.js
// スキルウェブの全体図の並び（2026-12-11 作り直し。docs/skill-web.md「全体図の並び（2026-12-11）」）
//   画面に依存しない（戦闘の「結び」の効果も、ここの隣り合いを使う）。描くのは ui/webWorld.js
//
//   ・ウェブは六角形の格子に、すき間なく敷きつめる（いる子＋まだいない席。人数から自動で、横長の楕円に近い形）
//   ・系統は、真ん中から外へ向かう扇形にゆるくまとめる（厳密ではない。連携の 2 人・向かい合わせの 2 人は、隣どうしにする）
//   ・隣り合う 2 人のウェブの間には、必ず「結び」のノード（異なる系統どうしでも）。同じ系統なら、系統の連携も兼ねる
//   ・3 人のウェブが寄り合うすき間には「三つ結び」のノード。系統の真ん中（かんむり）も、すき間の 1 つに置く
//   子を足す・消す：data/lineages.js の members を変えるだけで、並びも結びも作り直される
import { WEB_SLOTS, LINEAGES, LINEAGE_IDS, WEB_LINKS, WEB_NEIGHBORS, lineageOf } from '../data/lineages.js';
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { SUMMON_IDS } from '../data/summonGirls.js';
import { LEWD_ALLY_IDS } from '../data/lewdAllies.js';

// 系統の外の区画（2026-12-12）：召喚の子・堕ちた仲間・エロ仲間も、全体図に席を持つ（系統の連携・陣形・かんむりには入らない）
//   kind：girl＝ふつうのウェブ（data/skillTrees.js。隣の子と結び・三つ結びを作る）・fallenAlly／lewdAlly＝自分のウェブ（data/fallenWebs.js・data/lewdAllies.js。結びは作らない）
export const WEB_GROUPS = {
  //   at：全体図のふちの、どの向きに、ひとかたまりで置くか（度。0 が右、90 が下）
  summon: { name: '召喚の子', color: '#ff5fd2', kind: 'girl', members: SUMMON_IDS, at: 180 },
  fallenAlly: { name: '堕ちた仲間', color: '#c070ff', kind: 'fallenAlly', members: ['fallenPriest', 'fallenMage', 'fallenMonk'], at: -60 },
  lewdAlly: { name: 'エロ仲間', color: '#ff9fd0', kind: 'lewdAlly', members: LEWD_ALLY_IDS, at: 0 }
};
export const WEB_GROUP_IDS = Object.keys(WEB_GROUPS);
const SECTORS = () => [...LINEAGE_IDS, ...WEB_GROUP_IDS];

/** 全体図の席：系統の席（WEB_SLOTS）＋ 系統の外の区画の席 */
export function worldSlots() {
  const out = WEB_SLOTS.map((s) => ({ ...s, kind: 'girl' }));
  for (const gid of WEB_GROUP_IDS) {
    const G = WEB_GROUPS[gid];
    G.members.forEach((id, n) => out.push({ lineage: gid, group: gid, kind: G.kind, n, id, role: null }));
  }
  return out;
}
const bondable = (p) => p.id && (p.kind ?? 'girl') === 'girl';

export const WORLD_SPACING = 1150;   // 隣り合うウェブの真ん中どうしの間（ウェブの半径はおよそ 455。間の結びのノードが、両方のウェブから離れる）
const ASPECT = 1.45;                 // 横長に敷く（画面に合わせる）
const JITTER = 55;                   // 規則正しく並びすぎないよう、少しずらす

/** 0〜1 の決まった乱数（ui/webDraw.js の seeded と同じ計算） */
export function seeded(seed, k) {
  let h = 2166136261;
  const str = `${seed}:${k}`;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

// ---- 六角形の格子（軸座標 q, r） ----
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const keyOf = (q, r) => `${q},${r}`;
const toXY = (q, r) => ({ x: WORLD_SPACING * (q + r / 2), y: WORLD_SPACING * (Math.sqrt(3) / 2) * r });

/** 真ん中に近い順に n マス（横長の楕円の距離で。同じ距離なら角度の順） */
function cellsFor(n) {
  const R = Math.ceil(Math.sqrt(n)) + 3;
  const cells = [];
  for (let q = -R * 2; q <= R * 2; q++) for (let r = -R; r <= R; r++) {
    const { x, y } = toXY(q, r);
    cells.push({ q, r, x, y, d: Math.hypot(x / ASPECT, y), a: Math.atan2(y, x) });
  }
  cells.sort((a, b) => a.d - b.d || a.a - b.a);
  return cells.slice(0, n);
}

/**
 * 席を格子に置く：系統ごとに、真ん中から外への扇形（角度の順に、系統の人数ぶん）。扇の中では、内側から
 *   ボスは、その扇のいちばん外。連携・向かい合わせの 2 人は、隣どうしになるよう入れかえる
 */
function assign(allSlots) {
  const slots = allSlots.filter((s) => !s.group);
  const cells = cellsFor(slots.length);
  const byAngle = [...cells].sort((a, b) => a.a - b.a || a.d - b.d);
  // 系統の順に、角度の幅を人数で分ける（扇）。扇の中は、内側から
  const order = SECTORS().flatMap((lin) => {
    const ms = slots.filter((s) => s.lineage === lin);
    return [...ms.filter((s) => s.role !== 'boss' && s.role !== 'final'), ...ms.filter((s) => s.role === 'boss' || s.role === 'final')];
  });
  const out = new Map();
  let k = 0;
  for (const lin of SECTORS()) {
    const ms = order.filter((s) => s.lineage === lin);
    if (!ms.length) continue;
    const fan = byAngle.slice(k, k + ms.length).sort((a, b) => a.d - b.d);
    k += ms.length;
    ms.forEach((s, i) => out.set(s, fan[i]));
  }
  // 連携・向かい合わせの 2 人を、隣どうしに（b を、a の隣のマスの子と入れかえる。入れかえる相手は、b と同じ系統を優先）
  const cellOf = (id) => [...out.entries()].find(([s]) => s.id === id);
  const near = (c1, c2) => DIRS.some(([dq, dr]) => c1.q + dq === c2.q && c1.r + dr === c2.r);
  const pinned = new Set();
  for (const [ia, ib] of [...WEB_LINKS.filter((l) => l.kind === 'pair').map((l) => [l.a, l.b]), ...WEB_NEIGHBORS]) {
    const A = cellOf(ia);
    const Bc = cellOf(ib);
    if (!A || !Bc) continue;
    pinned.add(A[0]);
    if (near(A[1], Bc[1])) { pinned.add(Bc[0]); continue; }
    const cands = [...out.entries()].filter(([s, c]) => near(A[1], c) && !pinned.has(s));
    cands.sort(([s1], [s2]) => Number(s2.lineage === Bc[0].lineage) - Number(s1.lineage === Bc[0].lineage));
    const sw = cands[0];
    if (!sw) continue;
    const tmp = Bc[1];
    out.set(Bc[0], sw[1]);
    out.set(sw[0], tmp);
    pinned.add(Bc[0]);
  }
  // 系統の外の区画（2026-12-12）：ふちの外側に、区画ごとにひとかたまりで足す
  const taken = new Set([...out.values()].map((c) => keyOf(c.q, c.r)));
  const free = (q, r) => !taken.has(keyOf(q, r));
  const touching = (q, r) => DIRS.filter(([dq, dr]) => taken.has(keyOf(q + dq, r + dr))).length;
  const R = Math.ceil(Math.sqrt(allSlots.length)) + 8;
  for (const gid of WEB_GROUP_IDS) {
    const ms = allSlots.filter((s) => s.group === gid);
    if (!ms.length) continue;
    const want = ((WEB_GROUPS[gid].at ?? 0) * Math.PI) / 180;
    // 種：空いていて、いまの絵に触れるマスのうち、向きがいちばん近いもの
    let seed = null;
    let best = Infinity;
    for (let q = -R * 2; q <= R * 2; q++) for (let r = -R; r <= R; r++) {
      if (!free(q, r) || !touching(q, r)) continue;
      const { x, y } = toXY(q, r);
      const da = Math.abs(Math.atan2(Math.sin(Math.atan2(y, x) - want), Math.cos(Math.atan2(y, x) - want)));
      const score = da * 10 - Math.hypot(x / ASPECT, y) / 100000;
      if (score < best) { best = score; seed = { q, r }; }
    }
    if (!seed) continue;
    const mine = [];
    const put = (q, r) => { const c = { q, r, ...toXY(q, r) }; mine.push(c); taken.add(keyOf(q, r)); };
    put(seed.q, seed.r);
    // 育てる：かたまりに触れる空きマスのうち、まわりの埋まったマスが多い（まとまる）・種に近い順
    while (mine.length < ms.length) {
      let pick = null;
      let ps = -Infinity;
      for (const c of mine) for (const [dq, dr] of DIRS) {
        const q = c.q + dq;
        const r = c.r + dr;
        if (!free(q, r)) continue;
        const near = DIRS.filter(([a, b]) => mine.some((m) => m.q === q + a && m.r === r + b)).length;
        const d = Math.hypot(toXY(q, r).x - toXY(seed.q, seed.r).x, toXY(q, r).y - toXY(seed.q, seed.r).y);
        const sc = near * 3 + touching(q, r) - d / WORLD_SPACING;
        if (sc > ps) { ps = sc; pick = { q, r }; }
      }
      if (!pick) break;
      put(pick.q, pick.r);
    }
    ms.forEach((s, i) => { if (mine[i]) out.set(s, mine[i]); });
  }
  return out;
}

const ATTR_OF = (id) => ENEMIES_BY_ID[id]?.attr ?? null;
// 結びの名前（部位の組み合わせから。子を足しても、名前は自動で決まる）
const SAME_NAMES = { mouth: '唇の重ね責め', bust: '谷間のはさみ合い', hip: 'お尻の挟み撃ち', foot: '脚のからめ合い', hand: '指のからめ合い', all: '全身の重ね責め' };
const PAIR_NAMES = {
  'bust|mouth': '唇と胸の二か所責め', 'hip|mouth': 'キスとお尻の上下責め', 'foot|mouth': '唇と足の上下責め', 'hand|mouth': '唇と指のなぞり責め',
  'bust|hip': '胸とお尻のサンドイッチ', 'bust|foot': '胸と足の上下ばさみ', 'bust|hand': '胸と手のもみくちゃ',
  'foot|hip': 'お尻と脚の下半身責め', 'hand|hip': 'お尻と指のなでまわし', 'foot|hand': '手と足の四肢からめ'
};
/** 結びの名前（2 人の部位から） */
export function bondName(idA, idB) {
  const a = ATTR_OF(idA);
  const b = ATTR_OF(idB);
  if (!a || !b) return 'ふたりの結び';
  if (a === b) return SAME_NAMES[a] ?? 'ふたりの重ね責め';
  if (a === 'all' || b === 'all') return `${ATTRS[a === 'all' ? b : a]?.label ?? ''}と全身の包みこみ`;
  return PAIR_NAMES[[a, b].sort().join('|')] ?? 'ふたりの二か所責め';
}

/**
 * 全体図：{ places:[席＋x,y,q,r], bonds:[{a,b,x,y,name,sameLineage,pair}], knots:[{ids,x,y}], cores:{系統:{x,y}}, bounds }
 *   bonds：隣り合う 2 人の間（いる子どうし）。knots：3 人のすき間（3 人ともいる子）。cores：系統の真ん中を置いたすき間
 */
export function buildWorldLayout(slots = worldSlots()) {
  const at = assign(slots);
  const places = slots.map((s) => {
    const c = at.get(s);
    const seed = s.id ?? `${s.lineage}${s.n}`;
    return { ...s, seed, q: c.q, r: c.r, x: c.x + (seeded(seed, 'jx') - 0.5) * 2 * JITTER, y: c.y + (seeded(seed, 'jy') - 0.5) * 2 * JITTER };
  });
  const byCell = new Map(places.map((p) => [keyOf(p.q, p.r), p]));
  // 隣り合う 2 人の結び（いる子どうしだけ。まだいない席とは結ばない）
  const pairKind = (a, b) => WEB_LINKS.find((l) => l.kind === 'pair' && ((l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id))) ?? null;
  const bonds = [];
  for (const p of places) {
    for (const [dq, dr] of DIRS.slice(0, 3)) {   // 半分の向きだけ見る（重ならない）
      const o = byCell.get(keyOf(p.q + dq, p.r + dr));
      if (!o || !bondable(p) || !bondable(o)) continue;
      const pair = pairKind(p, o);
      const jit = (seeded(`${p.seed}|${o.seed}`, 'b') - 0.5) * 90;
      const mx = (p.x + o.x) / 2;
      const my = (p.y + o.y) / 2;
      const nx = -(o.y - p.y);
      const ny = o.x - p.x;
      const nl = Math.hypot(nx, ny) || 1;
      bonds.push({ a: p, b: o, x: mx + (nx / nl) * jit, y: my + (ny / nl) * jit, sameLineage: p.lineage === o.lineage, pair: pair?.name ?? null, name: pair ? `「${pair.name}」` : bondName(p.id, o.id) });
    }
  }
  // 3 人のすき間（上向き・下向きの三角）
  const holes = [];
  for (const p of places) {
    for (const [[q1, r1], [q2, r2]] of [[[1, 0], [0, 1]], [[1, -1], [1, 0]]]) {
      const b = byCell.get(keyOf(p.q + q1, p.r + r1));
      const c = byCell.get(keyOf(p.q + q2, p.r + r2));
      if (!b || !c) continue;
      holes.push({ members: [p, b, c], x: (p.x + b.x + c.x) / 3, y: (p.y + b.y + c.y) / 3 });
    }
  }
  // 系統の真ん中：その系統の子がいちばん多く寄り合うすき間（同じなら、系統の重心に近い方）。1 人だけの系統は、その子のそばのすき間
  const cores = {};
  const used = new Set();
  for (const lin of LINEAGE_IDS) {
    const ms = places.filter((p) => p.lineage === lin);
    if (!ms.length) continue;
    const cx = ms.reduce((s, p) => s + p.x, 0) / ms.length;
    const cy = ms.reduce((s, p) => s + p.y, 0) / ms.length;
    let best = null;
    let bestScore = -Infinity;
    for (const h of holes) {
      if (used.has(h)) continue;
      const n = h.members.filter((m) => m.lineage === lin).length;
      if (!n) continue;
      const score = n * 10000 - Math.hypot(h.x - cx, h.y - cy);
      if (score > bestScore) { bestScore = score; best = h; }
    }
    if (best) { used.add(best); cores[lin] = { lineage: lin, x: best.x, y: best.y }; }
    else cores[lin] = { lineage: lin, x: ms[0].x, y: ms[0].y - 600 };
  }
  // 残りのすき間は、三つ結び（3 人ともいる子のとき）
  const knots = holes.filter((h) => !used.has(h) && h.members.every(bondable)).map((h) => ({ ids: h.members.map((m) => m.id), members: h.members, x: h.x, y: h.y }));
  const xs = places.map((p) => p.x);
  const ys = places.map((p) => p.y);
  const bounds = { minX: Math.min(...xs) - 600, maxX: Math.max(...xs) + 600, minY: Math.min(...ys) - 650, maxY: Math.max(...ys) + 600 };
  return { places, bonds, knots, cores, bounds };
}

let cache = null;
let cacheKey = '';
/** いまの席の全体図（席が変われば作り直す） */
export function worldLayout() {
  const slots = worldSlots();
  const key = slots.map((s) => s.id ?? `${s.lineage}${s.n}`).join(',');
  if (!cache || key !== cacheKey) { cache = buildWorldLayout(slots); cacheKey = key; }
  return cache;
}

// 子ごとの結び・三つ結び（戦闘で毎回引くので、全体図ごとに覚えておく）
const perId = new WeakMap();
function indexOf(w) {
  let ix = perId.get(w);
  if (ix) return ix;
  ix = { bonds: new Map(), knots: new Map() };
  for (const b of w.bonds) for (const [me, other] of [[b.a.id, b.b.id], [b.b.id, b.a.id]]) {
    if (!ix.bonds.has(me)) ix.bonds.set(me, []);
    ix.bonds.get(me).push({ partner: other, bond: b });
  }
  for (const k of w.knots) for (const id of k.ids) {
    if (!ix.knots.has(id)) ix.knots.set(id, []);
    ix.knots.get(id).push(k);
  }
  perId.set(w, ix);
  return ix;
}
/** その子の結び（隣り合う子）：[{ partner, bond }] */
export function bondsOf(id) {
  return indexOf(worldLayout()).bonds.get(id) ?? [];
}

/** その子が入っている三つ結び */
export function knotsOf(id) {
  return indexOf(worldLayout()).knots.get(id) ?? [];
}

export { lineageOf, LINEAGES };
