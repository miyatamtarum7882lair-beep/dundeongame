// File: src/data/webLayout.js
// スキルウェブ 1 人分の形（ノードの場所・線）と、ノードの中身（2026-12-29 に ui/webDraw.js から分けた）。描き方は ui/webDraw.js
//   計算だけで、画面には触らない。戦闘（進みの数え方・勇者のウェブの開ける順）からも使う
//   くもの巣の形：中央から 6 本の糸（ゾーンの糸 3 本・その間の小さなノードの糸 3 本）が出て、4 重の輪で結ばれる。
//   子ごとに少しずつ形を崩す（回転・ノードの位置のゆらぎ。seed で決まる）ので、規則正しく並びすぎない
import { ZONES, ZONE_SIZE, BRIDGES } from './skillTrees.js';
import { SKILL_DEFS } from './skills.js';
import { FOCUS_NAMES } from './girlWebRim.js';
import { RARE_SKILLS } from './rareSkills.js';
import { webShapeOf, shapeRadius, shapeRot, shapeOutline, shapeStretch } from './webShapes.js';
import { seeded } from '../core/util.js';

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

// 勇者のウェブだけ：ブリッジの先に、レアスキルのノードが 2 つずつ（data/rareSkills.js）
//   2026-11-29：外周。各ゾーンの線の先に、大きなノード X0〜X3（OUTER_R）と、少し横に小さなノード Y0〜Y3。X3 の先に、外周のレアスキル 2 つ（OUTER_RARE_R）
const RARE_R = 470;
const OUTER_R = [400, 480, 560, 640];
const OUTER_RARE_R = 730;
const DEEP_R = [770, 850, 930, 1010, 1090, 1185];   // 深層（2026-12-07）
const DEEP_OFF = -18;
const DEEP_MINOR_OFF = -31;
const DEEP_BRIDGE_R = 990;
const FIN_R = [140, 208, 276];   // 必殺のノード（2026-12-16）：大きなノード 2 の横から、ゾーンの線と小さなノードの線のあいだに
const FIN_OFF = 30;
// 守りのノード（2026-12-29）：ゾーンの線をはさんで、必殺の反対がわ。G0〜G2 は大きなノード 2 の横から・G3〜G4 は外周（X0・X2）の横・G5〜G6 は深層（Z1・Z3）の内がわ
const GUARD_AT = [[-30, 140], [-30, 208], [-30, 276], [-15, 440], [-15, 600], [-4, 870], [-4, 1040]];
const GUARD_FROM = ['M1', 'G0', 'G1', 'X0', 'X2', 'Z1', 'Z3'];
const HERO_BASE = (() => {
  const nodes = [...BASE.nodes];
  const edges = [...BASE.edges];
  for (const z of Object.keys(DIR)) {
    FIN_R.forEach((r, i) => {
      nodes.push({ id: `${z}F${i}`, kind: 'fin', zone: z, i, deg: DIR[z] + FIN_OFF, r });
      edges.push([i ? `${z}F${i - 1}` : `${z}M1`, `${z}F${i}`]);
    });
    GUARD_AT.forEach(([off, r], i) => {
      nodes.push({ id: `${z}G${i}`, kind: 'guard', zone: z, i, deg: DIR[z] + off, r });
      edges.push([`${z}${GUARD_FROM[i]}`, `${z}G${i}`]);
      if (i === 4 || i === 6) edges.push([`${z}G${i - 1}`, `${z}G${i}`]);
    });
  }
  for (const z of Object.keys(DIR)) {
    for (let i = 0; i < OUTER_R.length; i++) {
      nodes.push({ id: `${z}X${i}`, kind: 'outer', zone: z, i, deg: DIR[z], r: OUTER_R[i] });
      nodes.push({ id: `${z}Y${i}`, kind: 'outerMinor', zone: z, i, deg: DIR[z] + 16, r: OUTER_R[i] + 20 });
      edges.push([i ? `${z}X${i - 1}` : `${z}M${ZONE_SIZE - 1}`, `${z}X${i}`], [`${z}X${i}`, `${z}Y${i}`]);
      if (i) edges.push([`${z}Y${i - 1}`, `${z}Y${i}`]);
    }
    const ids = Object.keys(RARE_SKILLS).filter((id) => RARE_SKILLS[id].outer === z);
    ids.forEach((id, k) => {
      const off = ids.length > 1 ? (k / (ids.length - 1) - 0.5) * 14 : 0;
      nodes.push({ id: `r:${id}`, kind: 'rare', rare: id, outer: z, deg: DIR[z] + off, r: OUTER_RARE_R });
      edges.push([`${z}X${OUTER_R.length - 1}`, `r:${id}`]);
    });
  }
  // 2026-12-07：深層。外周のいちばん外（X3）の先、少し前のゾーン寄り（DEEP_OFF）に大きなノード Z0〜Z5（Z5 は要石）、
  //   さらに外側（DEEP_MINOR_OFF）に小さなノード W0〜W5。隣のゾーンとの間に、深層の橋 V0（z の Y3 と、隣のゾーンの W2 を結ぶ）
  for (const z of Object.keys(DIR)) {
    DEEP_R.forEach((r, i) => {
      nodes.push({ id: `${z}Z${i}`, kind: i === DEEP_R.length - 1 ? 'deepKey' : 'deep', zone: z, i, deg: DIR[z] + DEEP_OFF, r });
      nodes.push({ id: `${z}W${i}`, kind: 'deepMinor', zone: z, i, deg: DIR[z] + DEEP_MINOR_OFF, r: r + 25 });
      edges.push([i ? `${z}Z${i - 1}` : `${z}X${OUTER_R.length - 1}`, `${z}Z${i}`], [`${z}Z${i}`, `${z}W${i}`]);
      if (i) edges.push([`${z}W${i - 1}`, `${z}W${i}`]);
    });
  }
  for (const z of Object.keys(DIR)) {
    nodes.push({ id: `${z}V0`, kind: 'deepBridge', zone: z, a: z, b: NEXT[z], i: 0, deg: DIR[z] + 55, r: DEEP_BRIDGE_R });
    edges.push([`${z}Y${OUTER_R.length - 1}`, `${z}V0`], [`${NEXT[z]}W2`, `${z}V0`]);
  }
  for (const br of BRIDGES) {
    const ids = Object.keys(RARE_SKILLS).filter((id) => RARE_SKILLS[id].bridge === br.id);
    ids.forEach((id, k) => {
      const off = ids.length > 1 ? (k / (ids.length - 1) - 0.5) * 26 : 0;
      nodes.push({ id: `r:${id}`, kind: 'rare', rare: id, bridge: br.id, deg: DIR[br.a] + 60 + off, r: RARE_R });
      edges.push([`b:${br.id}`, `r:${id}`]);
    });
  }
  return { nodes, edges };
})();
export const HERO_LAYOUT_SEED = 'hero';

const cache = new Map();
/** その子のウェブの形（seed：子の ID など）。{ nodes:[{id, kind, x, y, ...}], edges, byId, radius } */
export function layoutFor(seed = '') {
  if (cache.has(seed)) return cache.get(seed);
  const base = seed === HERO_LAYOUT_SEED ? HERO_BASE : GIRL_BASE;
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
  const out = { nodes, edges: base.edges, byId: Object.fromEntries(nodes.map((n) => [n.id, n])), radius: base === HERO_BASE ? 1250 : 455, shape, outline: shape ? shapeOutline(shape) : null, silk: shape ? silkOf(nodes) : null };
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

/** ノードのアイコンの種類：skill 技・ult 必殺技・passive パッシブ・debuff デバフ関係・stat 数値・core 中央 */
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
export const ICON_LABEL = { edge: '尖り', dense: '濃くする', lick: '耳舐め魔法', kick: '金的', knead: 'もみほぐし', rare: 'レアスキル', skill: '技', ult: '必殺技', passive: 'パッシブ', debuff: 'デバフ', stat: '数値', core: '中央', link: '結び', knot: '三つ結び', lineage: '系統の強化', weapon: '武器', item: '道具' };

/** 各ノードの中身と、開いているか（view：battle/skillTree.js の treeView。無ければ影＝まだいない子） */
export function webNodeInfo(view, id, seed = '') {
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
  return out;
}
