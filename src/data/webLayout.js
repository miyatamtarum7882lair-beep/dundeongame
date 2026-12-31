// File: src/data/webLayout.js
// スキルウェブ 1 人分の形（ノードの場所・線）と、ノードの中身（2026-12-29 に ui/webDraw.js から分けた）。描き方は ui/webDraw.js
//   計算だけで、画面には触らない。戦闘（進みの数え方・勇者のウェブの開ける順）からも使う
//   くもの巣の形：中央から 6 本の糸（ゾーンの糸 3 本・その間の小さなノードの糸 3 本）が出て、4 重の輪で結ばれる。
//   子ごとに少しずつ形を崩す（回転・ノードの位置のゆらぎ。seed で決まる）ので、規則正しく並びすぎない
import { ZONES, ZONE_SIZE, BRIDGES } from './skillTrees.js';
import { SKILL_DEFS } from './skills.js';
import { FOCUS_NAMES } from './girlWebRim.js';
import { webShapeOf, shapeRadius, shapeRot, shapeOutline, shapeStretch } from './webShapes.js';
import { seeded } from '../core/util.js';
import { HERO_NODES, HERO_RINGS, HERO_RANKS } from './heroNodes.js';

const DIR = { charm: -90, cruel: 30, tease: 150 };
const NEXT = { charm: 'cruel', cruel: 'tease', tease: 'charm' };
const RING = [95, 165, 235, 305];
const BRIDGE_R = 380;
const rad = (d) => (d * Math.PI) / 180;
const at = (deg, r) => ({ x: Math.cos(rad(deg)) * r, y: Math.sin(rad(deg)) * r });

// 形の骨組み（ID と線）。位置は layoutFor で子ごとにゆらす
const BASE = (() => {
  const nodes = [{ id: 'c', kind: 'center', deg: 0, r: 0 }];
  const edges = [];
  for (const z of Object.keys(DIR)) {
    for (let i = 0; i < ZONE_SIZE; i++) {
      nodes.push({ id: `${z}M${i}`, kind: 'major', zone: z, i, deg: DIR[z], r: RING[i] });
      nodes.push({ id: `${z}m${i}`, kind: 'minor', zone: z, i, deg: DIR[z] + 60, r: RING[i] });
      edges.push([i ? `${z}M${i - 1}` : 'c', `${z}M${i}`]);
      if (i) edges.push([`${z}m${i - 1}`, `${z}m${i}`]);
      edges.push([`${z}M${i}`, `${z}m${i}`], [`${z}m${i}`, `${NEXT[z]}M${i}`]);
    }
  }
  for (const br of BRIDGES) {
    nodes.push({ id: `b:${br.id}`, kind: 'bridge', bridge: br.id, a: br.a, b: br.b, deg: DIR[br.a] + 60, r: BRIDGE_R });
    edges.push([`${br.a}m${ZONE_SIZE - 1}`, `b:${br.id}`], [`${br.a}M${ZONE_SIZE - 1}`, `b:${br.id}`], [`${br.b}M${ZONE_SIZE - 1}`, `b:${br.id}`]);
  }
  return { nodes, edges };
})();

// 女の子のウェブの外周（2026-11-29）：各ゾーンの線の先（大きなノード 4 の外）に、X0・X1
const GIRL_OUTER_R = [368, 432];
const RIM_OFF = [-24, 24, -48, 48];   // 縁のノードの向き（ゾーンの線から。度）：縁 1・2 は、外周 2 のすぐ横。縁 3・4（習得）は、その先
const GIRL_BASE = (() => {
  const nodes = [...BASE.nodes];
  const edges = [...BASE.edges];
  for (const z of Object.keys(DIR)) {
    GIRL_OUTER_R.forEach((r, i) => {
      nodes.push({ id: `${z}X${i}`, kind: 'outer', zone: z, i, deg: DIR[z], r });
      edges.push([i ? `${z}X${i - 1}` : `${z}M${ZONE_SIZE - 1}`, `${z}X${i}`]);
    });
    // 奪った力の枠（2026-11-29。battle/girlSockets.js）：ゾーンの線の少し横。大きなノード 3 につながる
    nodes.push({ id: `${z}S0`, kind: 'socket', zone: z, i: 0, deg: DIR[z] - 30, r: 235 });
    edges.push([`${z}M2`, `${z}S0`]);
    // 尖り（2026-12-20。data/girlWebRim.js）：輪の糸の上（大きなノード 2・3・4 と、小さなノード 2・3・4 のあいだ）。その糸を、2 本に分ける
    for (let i = 0; i < 3; i++) {
      const a = `${z}M${i + 1}`;
      const b = `${z}m${i + 1}`;
      const k = edges.findIndex((e) => e[0] === a && e[1] === b);
      if (k >= 0) edges.splice(k, 1);
      nodes.push({ id: `${z}E${i}`, kind: 'edge', zone: z, i, deg: DIR[z] + 30, r: RING[i + 1] * 0.84 });
      edges.push([a, `${z}E${i}`], [`${z}E${i}`, b]);
    }
    // 縁（2026-12-20）：外枠（data/webShapes.js の形）の線の上。外周 2 の左右に 2 つずつ（遠さは layoutFor が、形から決める）。4 つ目が「習得」
    RIM_OFF.forEach((off, i) => nodes.push({ id: `${z}R${i}`, kind: i === 3 ? 'rimKey' : 'rim', zone: z, i, deg: DIR[z] + off, r: 0, onRim: true }));
    //   糸は、外周 1 から、縁 1・2 へ。縁どうしは、外枠の線そのものが、つなぐ（となり合う 2 つが開くと、そのあいだの外枠が光る。drawWeb）
    edges.push([`${z}X0`, `${z}R0`], [`${z}X0`, `${z}R1`]);
  }
  // 2026-12-25：縁 3・4 は、すぐ内がわのブリッジへ（前は、内がわと、つながっていなかった）
  for (const br of BRIDGES) edges.push([`b:${br.id}`, `${br.a}R3`], [`b:${br.id}`, `${br.b}R2`]);
  for (const n of nodes) if (n.kind === 'outer' && n.i === GIRL_OUTER_R.length - 1) n.onRim = true;   // 外周 2 は、外枠の線の上へ
  return { nodes: nodes.map((n) => ({ ...n })), edges };
})();

// 勇者のウェブは、実際に失う輪をそのまま描く。中心の紋章は能力ではない。
//   2026-12-31：輪の間（HERO_GAP）と、輪の中の間（輪の数が外ほど多い。data/heroNodes.js）を、どこでもほぼ同じに。武器の道が真上に来る
const HERO_GAP = 100;
const HERO_STAR_R = HERO_RINGS.length * HERO_GAP;   // 冒険のあいだだけの星は、いちばん外の輪のすぐ外
const HERO_BASE = (() => {
  const nodes = [{ id: 'c', kind: 'center', deg: 0, r: 0, x: 0, y: 0 }];
  const edges = [];
  const byId = {};
  const near = (a, b) => Math.cos(rad(a.deg - b.deg));
  let inner = nodes.slice();
  for (let ring = 1; ring < HERO_RINGS.length; ring++) {
    const ids = HERO_RINGS[ring];
    const step = 360 / ids.length;
    const top = ids.filter((id) => HERO_NODES[id].zone === 'charm').length;
    const row = ids.map((id, i) => {
      const { zone, kind } = HERO_NODES[id];
      const deg = -90 + (i - (top - 1) / 2) * step;
      const r = ring * HERO_GAP;
      return (byId[id] = { id, ring, kind, zone, deg, r, ...at(deg, r) });
    });
    row.forEach((n, i) => {
      // 内側へ 1 本：同じ強化の下の段が、すぐ内側のそばにあれば、そこへ。無ければ、いちばん近いノードへ
      const below = HERO_NODES[n.id].ups.map(([key, lv]) => byId[HERO_RANKS[key].filter((x) => x.value < lv).at(-1)?.id]).find((x) => x && x.ring === ring - 1 && near(x, n) > 0.9);
      edges.push([(below ?? inner.reduce((a, b) => (near(a, n) >= near(b, n) ? a : b))).id, n.id], [n.id, row[(i + 1) % row.length].id]);
    });
    nodes.push(...row);
    inner = row;
  }
  return { nodes, edges, byId: { ...byId, c: nodes[0] }, radius: HERO_STAR_R + 45 };
})();

// 星はその冒険だけ。共通の配置に書き込むと回想や次の冒険にも残ってしまう。
export function heroLayout(stars) {
  if (!stars?.length) return HERO_BASE;
  const r = HERO_STAR_R;
  const extra = stars.map(({ id }, i) => {
    const deg = -90 + 360 * i / stars.length;
    return { id, deg, r, kind: 'star', ...at(deg, r) };
  });
  const nodes = [...HERO_BASE.nodes, ...extra];
  const rim = HERO_RINGS.at(-1).map((id) => HERO_BASE.byId[id]);
  const edges = [...HERO_BASE.edges, ...extra.map((n) => [rim.reduce((a, b) => (Math.cos(rad(a.deg - n.deg)) >= Math.cos(rad(b.deg - n.deg)) ? a : b)).id, n.id])];
  return { ...HERO_BASE, nodes, edges, byId: Object.fromEntries(nodes.map((n) => [n.id, n])) };
}
export const HERO_LAYOUT_SEED = 'hero';

const cache = new Map();
/** その子のウェブの形（seed：子の ID など）。{ nodes:[{id, kind, x, y, ...}], edges, byId, radius } */
export function layoutFor(seed = '') {
  if (cache.has(seed)) return cache.get(seed);
  if (seed === HERO_LAYOUT_SEED) return HERO_BASE;
  const base = GIRL_BASE;
  // 2026-12-20：女の子のウェブは、外枠が、その子の形（ハート・星・花……）。縁のノードが、とがった先に乗る向きに回す（形の決まっていない子は、前のとおり、ばらばらに）
  const shape = base === GIRL_BASE ? webShapeOf(seed) : null;
  const rot = shape && shape !== 'round' ? shapeRot(shape) : (seeded(seed, 'rot') - 0.5) * 30;
  // 2026-12-25：内がわのノードも、外枠の形に合わせて、外へ広げる（外枠とのあいだが、どの形でも、同じくらいになる）
  //   倍率は、ゆらす前の向きで決める（同じ道のノードは、同じ倍率。となりどうしが、近づきすぎない）
  const inner = (n, dd, dr) => at(n.deg + rot + dd, (n.r + dr) * (shape ? shapeStretch(shape, n.deg + rot) : 1));
  const nodes = base.nodes.map((n, k) => {
    if (n.kind === 'center') return { ...n, x: 0, y: 0 };
    if (n.onRim && shape) return { ...n, ...at(n.deg + rot, shapeRadius(shape, n.deg + rot)) };   // 外枠の線の上（ゆらさない）
    if (n.kind === 'edge') return { ...n, ...inner(n, (seeded(seed, `d${k}`) - 0.5) * 5, (seeded(seed, `r${k}`) - 0.5) * 8) };
    const dd = (seeded(seed, `d${k}`) - 0.5) * (n.kind === 'minor' || n.kind === 'outerMinor' ? 16 : n.kind === 'outer' || n.kind === 'fin' ? 6 : n.kind === 'guard' ? 4 : n.kind === 'deep' || n.kind === 'deepMinor' || n.kind === 'deepKey' ? 3 : 10);
    const dr = (seeded(seed, `r${k}`) - 0.5) * (n.kind === 'bridge' || n.kind === 'rare' || n.kind === 'deepBridge' ? 40 : n.kind.startsWith('deep') ? 14 : 26);
    return { ...n, ...inner(n, dd, dr) };
  });
  const out = { nodes, edges: base.edges, byId: Object.fromEntries(nodes.map((n) => [n.id, n])), radius: 455, shape, outline: shape ? shapeOutline(shape) : null, silk: shape ? silkOf(nodes) : null };
  cache.set(seed, out);
  return out;
}

/**
 * 地の糸（2026-12-25）：外枠と、内がわのくもの巣のあいだを埋める、うすい糸。縁のノードへ伸びる縦糸と、外枠を縮めた形の横糸（中央へ少したるむ）。
 *   ノードをつなぐ糸ではないので、光らない。{ spokes: [[外の点, 内の点] …], rings: [[点, たるみの点, 点] …] }（ウェブの座標）
 */
const SILK_RINGS = [0.9, 0.79, 0.67, 0.54, 0.4];
function silkOf(nodes) {
  const rim = nodes.filter((n) => n.onRim).sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
  const mul = (p, f) => ({ x: p.x * f, y: p.y * f });
  const rings = [];
  for (const f of SILK_RINGS) {
    rim.forEach((p, k) => {
      const q = rim[(k + 1) % rim.length];
      rings.push([mul(p, f), mul({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, f * 0.93), mul(q, f)]);
    });
  }
  return { spokes: rim.map((p) => [p, mul(p, 0.3)]), rings };
}

/** ノードのアイコンの種類：skill 技・ult 必殺技・talent 素質（1 文字。node.mark）・passive パッシブ・debuff デバフ関係・stat 数値・core 中央 */
export function iconKindOf(n, node) {
  if (node?.icon) return node.icon;   // ノードの中身で決めてある（プレイヤーのウェブなど）
  if (n.kind === 'center') return 'core';
  if (n.kind === 'minor' || n.kind === 'outerMinor' || n.kind === 'deepMinor') return 'stat';
  const eff = node?.effects ?? [];
  const sk = eff.find((e) => e.kind === 'skill');
  if (sk) return SKILL_DEFS[sk.id]?.ultimate ? 'ult' : 'skill';
  if (/弱|魅了|散漫|状態|印|デバフ|油断|依存|焦ら|見とれ/.test(node?.desc ?? '')) return 'debuff';
  if (eff.some((e) => e.kind === 'flag')) return 'passive';
  return 'stat';
}
export const ICON_LABEL = { edge: '尖り', dense: '濃くする', lick: '耳舐め魔法', kick: '金的', knead: 'もみほぐし', rare: 'レアスキル', skill: '技', ult: '必殺技', talent: '素質', passive: 'パッシブ', debuff: 'デバフ', stat: '数値', core: '中央', link: '結び', knot: '三つ結び', lineage: '系統の強化', weapon: '武器', item: '道具' };

/** 各ノードの中身と、開いているか（view：battle/skillTree.js の treeView。無ければ影＝まだいない子） */
export function webNodeInfo(view, id, seed = '') {
  if (view?.hero && id.startsWith('s:')) {
    const star = view.stars?.find((s) => s.id === id);
    return star ? { id, kind: 'star', got: true, node: star, icon: 'skill', color: '#ffe083', head: '今回の冒険' } : null;
  }
  if (view?.hero && view.items?.[id]) {
    const n = HERO_BASE.byId[id];
    const node = view.items[id];
    return { ...n, got: node.got, lost: node.lost, color: node.color, equipped: node.equipped,
      icon: node.icon, node, head: n.ring === 1 ? '芯' : '第 ' + n.ring + ' の輪' };
  }
  const n = layoutFor(seed).byId[id];
  if (!n) return null;
  let out;
  if (n.kind === 'center') out = { ...n, got: Boolean(view?.centerGot ?? view?.complete), node: view?.centerNode ?? view?.completeNode ?? null, color: '#ffd36b', head: view?.centerNode ? `中央（${view.lap} 周目のごほうび）` : '中央' };
  else if (n.kind === 'rare') {
    const r = view?.rares?.find((x) => x.id === n.rare);
    out = { ...n, got: Boolean(r?.got), equipped: Boolean(r?.equipped), node: r ?? null, color: '#7ff0ff', head: 'レアスキル（冒険に持っていけるのは 1 つだけ）' };
  }
  else if (n.kind === 'socket') {
    const s = view?.sockets?.[['charm', 'cruel', 'tease'].indexOf(n.zone)] ?? null;
    out = { ...n, got: Boolean(s?.got), node: s ?? { name: '空いた枠', desc: '主人公からこぼれた能力を、この子が拾うと、ここに宿る', icon: 'stat' }, color: '#7ff0ff', head: '奪った力の枠' };
  } else if (n.kind === 'deepBridge') {
    const br = view?.deepBridges?.find((x) => x.id === n.zone);
    const la = view?.zoneLabels?.[n.a] ?? ZONES[n.a].label;
    const lb = view?.zoneLabels?.[n.b] ?? ZONES[n.b].label;
    out = { ...n, got: Boolean(br?.got), node: br?.node ?? null, color: '#ffd36b', head: `深層の橋（${la} × ${lb}）` };
  } else if (n.kind === 'bridge') {
    const br = view?.bridges?.find((x) => x.id === n.bridge);
    const la = view?.zoneLabels?.[n.a] ?? ZONES[n.a].label;
    const lb = view?.zoneLabels?.[n.b] ?? ZONES[n.b].label;
    out = { ...n, got: Boolean(br?.open), node: br?.node ?? null, color: '#ffd36b', head: `ブリッジ（${la} × ${lb}）` };
  } else {
    const b = view?.branches?.find((x) => x.id === n.zone);
    const list = n.kind === 'edge' ? b?.edges : n.kind === 'rim' || n.kind === 'rimKey' ? b?.rims : n.kind === 'major' ? b?.nodes : n.kind === 'outer' ? b?.outers : n.kind === 'outerMinor' ? b?.outerMinors : n.kind === 'deep' || n.kind === 'deepKey' ? b?.deeps : n.kind === 'deepMinor' ? b?.deepMinors : n.kind === 'fin' ? b?.fins : n.kind === 'guard' ? b?.guards : b?.minors;
    const item = list?.[n.i] ?? null;
    const zl = view?.zoneLabels?.[n.zone] ?? ZONES[n.zone].label;   // プレイヤーのウェブは、ゾーンの名前と色が違う
    const zoneName = b?.label ? `${zl}・${b.label}` : zl;
    const head = n.kind === 'edge' ? `・尖り ${n.i + 1}（${FOCUS_NAMES[item?.focus] ?? '持ち味'}）` : n.kind === 'rimKey' ? '・縁の果て' : n.kind === 'rim' ? `・縁 ${n.i + 1}` : n.kind === 'major' ? ` ${n.i + 1}` : n.kind === 'outer' ? `・外周 ${n.i + 1}` : n.kind === 'outerMinor' ? '・外周（小）' : n.kind === 'deepKey' ? '・深層の要石' : n.kind === 'deep' ? `・深層 ${n.i + 1}` : n.kind === 'deepMinor' ? '・深層（小）' : n.kind === 'fin' ? `・必殺 ${n.i + 1}` : n.kind === 'guard' ? `・守り ${n.i + 1}` : '（小）';
    const extra = item?.extra ? '・★その子のしくみ' : '';   // あとから足したしくみのノード（data/girlWebExtras.js）
    out = { ...n, got: Boolean(item?.got), lost: Boolean(item?.lost), node: item, color: item?.color ?? view?.zoneColors?.[n.zone] ?? ZONES[n.zone].color, head: `${zoneName}${head}${extra}` };
  }
  out.icon = iconKindOf(n, out.node);
  out.mark = out.node?.mark ?? null;   // 素質の 1 文字（2026-12-31。data/girlTalents.js）
  return out;
}
