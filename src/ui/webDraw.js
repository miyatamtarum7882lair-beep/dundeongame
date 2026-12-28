// File: src/ui/webDraw.js
// スキルウェブ 1 人分の形と描き方（全体図・図鑑で共通。canvas に描く）。
//   形はくもの巣：中央から 6 本の糸（ゾーンの糸 3 本・その間の小さなノードの糸 3 本）が出て、4 重の輪で結ばれる。
//   子ごとに少しずつ形を崩す（回転・ノードの位置のゆらぎ。seed で決まる）ので、規則正しく並びすぎない。
//   ノードは種類ごとのアイコン（技・必殺技・パッシブ・デバフ・数値・中央）。文字は描かない（カーソルを合わせたときに出す）。
//   開いた道は赤く光る（中央から、開いたノードどうしの線）
import { ZONES, ZONE_SIZE, BRIDGES } from '../data/skillTrees.js';
import { SKILL_DEFS } from '../data/skills.js';
import { drawHeroWeb } from './heroWebDraw.js';
import { FOCUS_NAMES } from '../data/girlWebRim.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { webShapeOf, shapeRadius, shapeRot, shapeOutline, shapeStretch } from '../data/webShapes.js';
import { seeded, nowSec } from '../core/util.js';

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

/** アイコンを描く（中心 x, y・大きさ r・色 col） */
export function drawIcon(g, kind, x, y, r, col) {
  g.save();
  g.translate(x, y);
  g.fillStyle = col;
  g.strokeStyle = col;
  g.lineWidth = Math.max(1, r * 0.18);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const s = r;
  g.beginPath();
  if (kind === 'skill') {   // いなずま
    g.moveTo(0.15 * s, -0.75 * s); g.lineTo(-0.4 * s, 0.1 * s); g.lineTo(0.02 * s, 0.1 * s); g.lineTo(-0.15 * s, 0.75 * s); g.lineTo(0.45 * s, -0.12 * s); g.lineTo(0.03 * s, -0.12 * s); g.closePath(); g.fill();
  } else if (kind === 'ult') {   // とげのある星
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 - Math.PI / 2; const rr = i % 2 ? 0.32 * s : 0.8 * s; if (i) g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill();
  } else if (kind === 'passive') {   // 盾
    g.moveTo(0, -0.72 * s); g.lineTo(0.6 * s, -0.45 * s); g.lineTo(0.5 * s, 0.25 * s); g.lineTo(0, 0.75 * s); g.lineTo(-0.5 * s, 0.25 * s); g.lineTo(-0.6 * s, -0.45 * s); g.closePath(); g.fill();
  } else if (kind === 'debuff') {   // しずく
    g.moveTo(0, -0.75 * s); g.quadraticCurveTo(0.65 * s, 0.05 * s, 0.45 * s, 0.38 * s); g.arc(0, 0.28 * s, 0.45 * s, 0.2, Math.PI - 0.2); g.quadraticCurveTo(-0.65 * s, 0.05 * s, 0, -0.75 * s); g.fill();
  } else if (kind === 'stat') {   // ＋
    g.lineWidth = Math.max(1, r * 0.3);
    g.moveTo(-0.5 * s, 0); g.lineTo(0.5 * s, 0); g.moveTo(0, -0.5 * s); g.lineTo(0, 0.5 * s); g.stroke();
  } else if (kind === 'core') {   // ハート
    g.moveTo(0, 0.7 * s); g.bezierCurveTo(-0.9 * s, 0, -0.55 * s, -0.8 * s, 0, -0.35 * s); g.bezierCurveTo(0.55 * s, -0.8 * s, 0.9 * s, 0, 0, 0.7 * s); g.fill();
  } else if (kind === 'link') {   // 結ばれた輪 2 つ
    g.arc(-0.25 * s, 0, 0.42 * s, 0, Math.PI * 2); g.moveTo(0.67 * s, 0); g.arc(0.25 * s, 0, 0.42 * s, 0, Math.PI * 2); g.stroke();
  } else if (kind === 'weapon') {   // 剣
    g.lineWidth = Math.max(1, r * 0.22);
    g.moveTo(-0.55 * s, 0.55 * s); g.lineTo(0.6 * s, -0.6 * s); g.stroke();
    g.beginPath(); g.moveTo(-0.55 * s, 0.1 * s); g.lineTo(-0.1 * s, 0.55 * s); g.stroke();
  } else if (kind === 'item') {   // 小瓶
    g.moveTo(-0.18 * s, -0.7 * s); g.lineTo(0.18 * s, -0.7 * s); g.lineTo(0.18 * s, -0.3 * s); g.lineTo(0.5 * s, 0.1 * s); g.arc(0, 0.25 * s, 0.5 * s, -0.3, Math.PI + 0.3); g.lineTo(-0.18 * s, -0.3 * s); g.closePath(); g.fill();
  } else if (kind === 'rare') {   // 宝石
    g.moveTo(-0.6 * s, -0.2 * s); g.lineTo(-0.3 * s, -0.6 * s); g.lineTo(0.3 * s, -0.6 * s); g.lineTo(0.6 * s, -0.2 * s); g.lineTo(0, 0.7 * s); g.closePath(); g.fill();
  } else if (kind === 'knot') {   // 三つの輪の結び目（2026-12-11）
    for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3; g.moveTo(Math.cos(a) * 0.38 * s + 0.36 * s, Math.sin(a) * 0.38 * s); g.arc(Math.cos(a) * 0.38 * s, Math.sin(a) * 0.38 * s, 0.36 * s, 0, Math.PI * 2); }
    g.stroke();
  } else if (kind === 'edge') {   // 尖り：細い、とがったひし形
    g.moveTo(0, -0.85 * s); g.lineTo(0.3 * s, 0); g.lineTo(0, 0.85 * s); g.lineTo(-0.3 * s, 0); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-0.7 * s, 0); g.lineTo(-0.42 * s, 0); g.moveTo(0.42 * s, 0); g.lineTo(0.7 * s, 0); g.stroke();
  } else if (kind === 'dense') {   // 濃くする：管（中身が、下にたまっている）
    g.lineWidth = Math.max(1, r * 0.16);
    g.moveTo(-0.3 * s, -0.7 * s); g.lineTo(-0.3 * s, 0.4 * s); g.arc(0, 0.4 * s, 0.3 * s, Math.PI, 0, true); g.lineTo(0.3 * s, -0.7 * s); g.stroke();
    g.beginPath(); g.moveTo(-0.3 * s, 0); g.lineTo(-0.3 * s, 0.4 * s); g.arc(0, 0.4 * s, 0.3 * s, Math.PI, 0, true); g.lineTo(0.3 * s, 0); g.closePath(); g.fill();
  } else if (kind === 'lick') {   // 耳舐め魔法：耳と、音の波
    g.lineWidth = Math.max(1, r * 0.2);
    g.arc(-0.1 * s, -0.1 * s, 0.5 * s, -Math.PI * 0.95, Math.PI * 0.35); g.quadraticCurveTo(0.05 * s, 0.75 * s, -0.35 * s, 0.6 * s); g.stroke();
    g.beginPath(); g.arc(-0.1 * s, -0.1 * s, 0.2 * s, -Math.PI * 0.8, Math.PI * 0.3); g.stroke();
    g.beginPath(); g.arc(0.55 * s, -0.1 * s, 0.3 * s, -0.9, 0.9); g.stroke();
  } else if (kind === 'kick') {   // 金的：下から突き上げる山形と、はじける点
    g.lineWidth = Math.max(1, r * 0.24);
    g.moveTo(-0.55 * s, 0.6 * s); g.lineTo(0, 0.05 * s); g.lineTo(0.55 * s, 0.6 * s); g.stroke();
    g.beginPath(); g.arc(0, -0.45 * s, 0.24 * s, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(-0.5 * s, -0.5 * s, 0.1 * s, 0, Math.PI * 2); g.arc(0.5 * s, -0.5 * s, 0.1 * s, 0, Math.PI * 2); g.fill();
  } else if (kind === 'knead') {   // もみほぐし：両がわから、はさむ手（かっこ 2 つ）と、まん中の玉
    g.lineWidth = Math.max(1, r * 0.22);
    g.arc(-0.2 * s, 0, 0.6 * s, Math.PI * 0.62, Math.PI * 1.38); g.stroke();
    g.beginPath(); g.arc(0.2 * s, 0, 0.6 * s, -Math.PI * 0.38, Math.PI * 0.38); g.stroke();
    g.beginPath(); g.arc(0, 0, 0.26 * s, 0, Math.PI * 2); g.fill();
  } else if (kind === 'lineage') {   // かんむり
    g.moveTo(-0.7 * s, 0.45 * s); g.lineTo(-0.7 * s, -0.35 * s); g.lineTo(-0.35 * s, 0.05 * s); g.lineTo(0, -0.6 * s); g.lineTo(0.35 * s, 0.05 * s); g.lineTo(0.7 * s, -0.35 * s); g.lineTo(0.7 * s, 0.45 * s); g.closePath(); g.fill();
  }
  g.restore();
}

/** ノードの大きさ（ウェブの座標） */
export function nodeRadius(kind) {
  return kind === 'center' ? 32 : kind === 'deepKey' ? 31 : kind === 'bridge' || kind === 'rare' || kind === 'deepBridge' ? 27 : kind === 'major' || kind === 'outer' || kind === 'deep' ? 23 : kind === 'rimKey' ? 25 : kind === 'socket' ? 19 : kind === 'fin' || kind === 'guard' || kind === 'rim' ? 18 : kind === 'edge' ? 16 : 14;
}

/** 画面でこの半径より小さいウェブは、軽い描き方（動かない）。動かないので、絵にして使い回せる（ui/densityFeedFx.js の窓） */
export const RICH_R = 70;
/** うしろ：桃色のもやと、地の糸 */
function drawBack({ g, x, y, scale, ghost, seed, L, RED, screenR, rich, lw }) {
  // ---- うしろ：桃色のもや・螺旋の捕らえ糸 ----
  if (rich) {
    const hazeR = screenR * (L.silk ? 1.4 : 1.05);
    const haze = g.createRadialGradient(x, y, 0, x, y, hazeR);
    haze.addColorStop(0, `${RED}2e`);
    haze.addColorStop(0.45, 'rgba(255,79,163,0.07)');
    haze.addColorStop(1, 'rgba(255,79,163,0)');
    g.fillStyle = haze;
    g.beginPath();
    g.arc(x, y, hazeR, 0, Math.PI * 2);
    g.fill();
  }
  if (L.silk && !ghost && screenR >= 40) {   // 地の糸：外枠まで張る（2026-12-25。前は、内がわだけの、まるい螺旋）
    g.beginPath();
    for (const [p, q] of L.silk.spokes) { g.moveTo(x + p.x * scale, y + p.y * scale); g.lineTo(x + q.x * scale, y + q.y * scale); }
    for (const [p, c, q] of L.silk.rings) { g.moveTo(x + p.x * scale, y + p.y * scale); g.quadraticCurveTo(x + c.x * scale, y + c.y * scale, x + q.x * scale, y + q.y * scale); }
    g.strokeStyle = 'rgba(255,206,230,0.13)';
    g.lineWidth = lw(1.4);
    g.stroke();
  } else if (rich) {
    g.strokeStyle = 'rgba(255,214,236,0.07)';
    g.lineWidth = lw(1.2);
    const turns = 5;
    const steps = 140;
    g.beginPath();
    for (let k = 0; k <= steps; k++) {
      const u = k / steps;
      const ang = u * turns * Math.PI * 2 + seeded(seed, 'spi') * 6;
      const rr = screenR * (0.12 + 0.8 * u) * (1 + 0.04 * Math.sin(ang * 6));   // 6 本の糸のあいだで、少しずつたわむ
      const px = x + Math.cos(ang) * rr;
      const py = y + Math.sin(ang) * rr;
      if (k) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.stroke();
  }
}

/** 外枠：その子の形 */
function drawOutline({ g, x, y, scale, ghost, L, info, RED, rich, lw }) {
  // ---- 外枠（2026-12-20）：その子の形（ハート・星・花……）。縁のノードが、ぜんぶ開くと、金色に光る ----
  if (L.outline) {
    const rimIds = L.nodes.filter((n) => n.onRim).map((n) => n.id);
    const gotN = ghost ? 0 : rimIds.filter((id) => info[id]?.got).length;
    const full = gotN === rimIds.length;
    g.save();
    g.lineJoin = 'round';
    g.beginPath();
    L.outline.forEach((q, k) => { const px = x + q.x * scale; const py = y + q.y * scale; if (k) g.lineTo(px, py); else g.moveTo(px, py); });
    g.closePath();
    if (rich && !ghost) {
      g.fillStyle = full ? 'rgba(255,211,107,0.05)' : `${RED}0a`;
      g.fill();
      g.strokeStyle = full ? 'rgba(255,211,107,0.3)' : `${RED}22`;
      g.lineWidth = lw(full ? 16 : 10);
      g.stroke();
    }
    g.strokeStyle = ghost ? 'rgba(255,255,255,0.05)' : full ? '#ffd36b' : 'rgba(255,214,236,0.22)';
    g.lineWidth = lw(full ? 3 : 2);
    g.stroke();
    // となり合う縁のノードが、両方開いていれば、そのあいだの外枠が、光る
    if (!ghost && gotN && !full) {
      const ring = L.nodes.filter((n) => n.onRim).map((n) => ({ id: n.id, a: (Math.atan2(n.y, n.x) * 180) / Math.PI })).sort((p, q) => p.a - q.a);
      g.beginPath();
      ring.forEach((p, k) => {
        const q = ring[(k + 1) % ring.length];
        if (!info[p.id]?.got || !info[q.id]?.got) return;
        const end = q.a > p.a ? q.a : q.a + 360;
        for (let d = p.a; d <= end + 0.01; d += Math.min(2, Math.max(0.5, end - d) || 2)) {
          const rr = shapeRadius(L.shape, d) * scale;
          const px = x + Math.cos(rad(d)) * rr;
          const py = y + Math.sin(rad(d)) * rr;
          if (d === p.a) g.moveTo(px, py); else g.lineTo(px, py);
          if (d >= end) break;
        }
      });
      g.globalCompositeOperation = 'lighter';
      g.strokeStyle = RED; g.globalAlpha = 0.3; g.lineWidth = lw(9); g.stroke();
      g.globalAlpha = 0.95; g.strokeStyle = '#ffd0dc'; g.lineWidth = lw(2); g.stroke();
    }
    g.restore();
  }
}

/** 糸：たわんだ曲線・光の帯 */
function drawThreads({ g, x, y, scale, ghost, seed, L, T, P, open, RED, PREV, rich, lw }) {
  // ---- 糸：たわんだ曲線（中央へ少したるむ） ----
  const curve = (pa, pb, sag) => {
    const mx = (pa.x + pb.x) / 2;
    const my = (pa.y + pb.y) / 2;
    const dx = x - mx;
    const dy = y - my;
    const d = Math.hypot(dx, dy) || 1;
    const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    return { x: mx + (dx / d) * len * sag, y: my + (dy / d) * len * sag };
  };
  const qp = (pa, c, pb, u) => ({ x: (1 - u) * (1 - u) * pa.x + 2 * (1 - u) * u * c.x + u * u * pb.x, y: (1 - u) * (1 - u) * pa.y + 2 * (1 - u) * u * c.y + u * u * pb.y });
  const lits = [];
  L.edges.forEach(([a, b], k) => {
    const pa = P(L.byId[a]);
    const pb = P(L.byId[b]);
    const lit = !ghost && open(a) && open(b);
    const sag = 0.04 + 0.05 * seeded(seed, `sag${k}`);
    const c = curve(pa, pb, sag);
    if (lit) { lits.push({ pa, pb, c, k, a }); return; }
    g.strokeStyle = ghost ? 'rgba(255,255,255,0.06)' : PREV ? `${PREV}55` : 'rgba(255,255,255,0.15)';
    g.lineWidth = lw(1.8);
    g.beginPath();
    g.moveTo(pa.x, pa.y);
    g.quadraticCurveTo(c.x, c.y, pb.x, pb.y);
    g.stroke();
    if (rich) {
      // 2 本目の細い糸（少しずれて）と、露の粒
      g.strokeStyle = 'rgba(255,255,255,0.06)';
      g.lineWidth = lw(1);
      g.beginPath();
      g.moveTo(pa.x, pa.y);
      g.quadraticCurveTo(c.x + 3 * scale, c.y + 3 * scale, pb.x, pb.y);
      g.stroke();
      const dews = 1 + Math.floor(seeded(seed, `dw${k}`) * 2);
      for (let j = 0; j < dews; j++) {
        const u = 0.25 + 0.5 * seeded(seed, `du${k}_${j}`);
        const q = qp(pa, c, pb, u);
        const tw = 0.5 + 0.5 * Math.sin(T * 1.3 + k * 1.7 + j);
        g.fillStyle = `rgba(220,235,255,${(0.18 + 0.22 * tw).toFixed(3)})`;
        g.beginPath();
        g.arc(q.x, q.y + 1.5 * scale, lw(2.2), 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  // 開いた糸：光の帯（重ねて明るく）→ 芯 → 流れる光の粒
  if (lits.length) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const pass of rich ? [[12, 0.16], [6, 0.32]] : [[7, 0.3]]) {
      g.strokeStyle = RED;
      g.globalAlpha = pass[1];
      g.lineWidth = lw(pass[0]);
      g.beginPath();
      for (const e of lits) { g.moveTo(e.pa.x, e.pa.y); g.quadraticCurveTo(e.c.x, e.c.y, e.pb.x, e.pb.y); }
      g.stroke();
    }
    g.globalAlpha = 0.95;
    g.strokeStyle = '#ffd0dc';
    g.lineWidth = lw(1.8);
    g.beginPath();
    for (const e of lits) { g.moveTo(e.pa.x, e.pa.y); g.quadraticCurveTo(e.c.x, e.c.y, e.pb.x, e.pb.y); }
    g.stroke();
    if (rich) {
      // 中央から外へ流れる光の粒（糸ごとに、ずらして）
      for (const e of lits) {
        const inward = Math.hypot(e.pa.x - x, e.pa.y - y) <= Math.hypot(e.pb.x - x, e.pb.y - y);
        const u0 = (T * 0.45 + seeded(seed, `fl${e.k}`)) % 1;
        const u = inward ? u0 : 1 - u0;
        const q = qp(e.pa, e.c, e.pb, u);
        const fade = Math.sin(u0 * Math.PI);
        g.globalAlpha = 0.85 * fade;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(q.x, q.y, lw(3), 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = 0.35 * fade;
        g.fillStyle = RED;
        g.beginPath();
        g.arc(q.x, q.y, lw(8), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }
}

/** ノード：宝石 */
function drawNodes({ g, scale, ghost, seed, hover, L, info, T, P, RED, PREV, rich, lw }) {
  // ---- ノード：宝石 ----
  const shapePath = (n, p, r) => {
    g.beginPath();
    if (n.kind === 'bridge' || n.kind === 'deepBridge') { g.moveTo(p.x, p.y - r); g.lineTo(p.x + r, p.y); g.lineTo(p.x, p.y + r); g.lineTo(p.x - r, p.y); g.closePath(); } else if (n.kind === 'deepKey') { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + Math.PI / 8; if (k) g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); else g.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g.closePath(); } else if (n.kind === 'rare' || n.kind === 'socket') { for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 - Math.PI / 2; if (k) g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); else g.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g.closePath(); } else g.arc(p.x, p.y, r, 0, Math.PI * 2);
  };
  for (const n of L.nodes) {
    const it = info[n.id];
    const p = P(n);
    const got = !ghost && it.got;
    const r = nodeRadius(n.kind) * scale;
    const ring = got ? (n.kind === 'socket' ? '#7ff0ff' : RED) : null;
    g.save();
    if (got && rich) {
      // 脈打つ光の輪（ノードごとに、ずらして）
      const beat = 0.5 + 0.5 * Math.sin(T * 2.2 + seeded(seed, `bt${n.id}`) * 6.28);
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.18 + 0.14 * beat;
      g.fillStyle = ring;
      g.beginPath();
      g.arc(p.x, p.y, r * (1.55 + 0.2 * beat), 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 0.3;
      g.beginPath();
      g.arc(p.x, p.y, r * 1.22, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    } else if (got) { g.shadowColor = ring; g.shadowBlur = 10 * scale; }
    // 地の色：暗い縁 → 色の層 → 内側の明るい層
    shapePath(n, p, r);
    g.fillStyle = ghost ? 'rgba(40,32,48,0.45)' : got ? '#3a0d1c' : '#17111d';
    g.fill();
    g.shadowBlur = 0;
    if (!ghost && rich) {
      shapePath(n, { x: p.x, y: p.y + r * 0.08 }, r * 0.74);
      g.fillStyle = got ? `${ring}55` : `${it.color}14`;
      g.fill();
      if (got) {
        shapePath(n, { x: p.x, y: p.y - r * 0.12 }, r * 0.42);
        g.fillStyle = `${ring}40`;
        g.fill();
      }
    }
    shapePath(n, p, r);
    g.lineWidth = lw(got ? 3.2 : 1.8);
    g.strokeStyle = ghost ? 'rgba(255,255,255,0.07)' : got ? ring : PREV ? `${PREV}aa` : `${it.color}66`;   // 奪った力の枠は、水色に光る
    if (n.kind === 'socket' && !got && !ghost) g.setLineDash([4 * scale, 3 * scale]);
    g.stroke();
    g.setLineDash([]);
    if (got && rich) {   // 縁の内側の、細い明るい線
      shapePath(n, p, r * 0.86);
      g.lineWidth = lw(1);
      g.strokeStyle = 'rgba(255,230,240,0.45)';
      g.stroke();
    }
    if (it.equipped) {   // 持っていくレアスキル：金の二重の輪
      g.lineWidth = Math.max(1.5, 3 * scale);
      g.strokeStyle = '#ffd36b';
      g.beginPath();
      g.arc(p.x, p.y, r + 11 * scale, 0, Math.PI * 2);
      g.stroke();
    }
    if (hover === n.id) {
      g.lineWidth = Math.max(1.5, 3 * scale);
      g.strokeStyle = '#ffffff';
      g.beginPath();
      g.arc(p.x, p.y, r + 6 * scale, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
    if (!ghost && r >= 5) drawIcon(g, it.icon, p.x, p.y, r * 0.62, got ? it.color : `${it.color}88`);
    if (got && rich && r >= 6) {   // 上のつや
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.ellipse(p.x - r * 0.38, p.y - r * 0.45, r * 0.26, r * 0.13, -0.6, 0, Math.PI * 2);
      g.fill();
    }
  }
}

/**
 * 1 人分のウェブを描く（文字は描かない）。o.x, o.y：中央の位置（画面）。o.scale：大きさ。o.ghost：まだいない子（暗い影）
 * o.seed：形のゆらぎ（子の ID）。o.hover：カーソルの下のノードの ID
 * o.hide：まだ光らせないノードの ID（Set。進んだ演出で、1 つずつ光らせるため）
 * o.time：動き（糸を流れる光・ノードの脈・中央の紋）の時刻（秒。無ければ、いまの時刻）
 * 2026-12-11：絵を凝らした。くもの糸はたわみ（中央へ少したるむ）、開いた糸は、やわらかな光の帯 ＋ 芯 ＋ 中央から外へ流れる光の粒。
 *   開いていない糸は、細い 2 本の糸と、露の粒。ノードは宝石（暗い縁・色の層・上のつや）で、開いたノードは、ゆっくり脈打つ光の輪。
 *   中央は、ゆっくり回る点の紋。うしろに、桃色のもやと、うすい螺旋の糸（捕らえ糸）。
 *   画面の上で小さいウェブ（半径 70px 未満）は、軽い描き方（もや・露・流れる光・つやを省く）
 */
export function drawWeb(g, view, { x, y, scale = 1, ghost = false, seed = '', hover = null, hide = null, time = null } = {}) {
  // 勇者のウェブ（2026-12-16）：金の額縁・紋章・色分けの宝石・吸われた跡（ui/heroWebDraw.js）
  if (view?.hero && seed === HERO_LAYOUT_SEED && !ghost) { drawHeroWeb(g, view, { x, y, scale, seed, hover, hide, time }); return; }
  const L = layoutFor(seed);
  const info = Object.fromEntries(L.nodes.map((n) => [n.id, webNodeInfo(view, n.id, seed)]));
  if (hide?.size) for (const id of hide) if (info[id]) info[id] = { ...info[id], got: false };
  const T = time ?? nowSec();
  const P = (n) => ({ x: x + n.x * scale, y: y + n.y * scale });
  const open = (id) => (id === 'c' ? true : info[id]?.got);
  const RED = view?.lapColor ?? '#ff2a3d';   // 開いたノードの色（周回：1 周目 赤・2 周目 桃色・3 周目 金）
  const PREV = view?.lapPrevColor ?? null;    // 回り終えた周の色（まだ開いていないノードの縁に、うっすら）
  const screenR = L.radius * scale;
  const rich = !ghost && screenR >= RICH_R;       // 大きく見えているときだけ、凝った描き方
  const lw = (v) => Math.max(0.8, v * scale);
  g.save();
  g.lineCap = 'round';
  drawBack({ g, x, y, scale, ghost, seed, L, RED, screenR, rich, lw });
  drawOutline({ g, x, y, scale, ghost, L, info, RED, rich, lw });
  drawThreads({ g, x, y, scale, ghost, seed, L, T, P, open, RED, PREV, rich, lw });
  drawNodes({ g, scale, ghost, seed, hover, L, info, T, P, RED, PREV, rich, lw });
  // ---- 中央の紋：ゆっくり回る点の輪（開いていれば金、閉じていれば、うすく） ----
  if (rich) {
    const c = P(L.byId.c);
    const rc = nodeRadius('center') * scale;
    const gotC = info.c?.got;
    g.save();
    g.translate(c.x, c.y);
    for (const [rr, n, dir, col] of [[rc * 1.6, 16, 1, gotC ? '#ffd36b' : 'rgba(255,214,236,0.35)'], [rc * 2.05, 24, -1, gotC ? 'rgba(255,211,107,0.55)' : 'rgba(255,214,236,0.18)']]) {
      g.fillStyle = col;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + T * 0.25 * dir;
        g.beginPath();
        g.arc(Math.cos(a) * rr, Math.sin(a) * rr, lw(k % 4 === 0 ? 2.6 : 1.4), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }
  g.restore();
}

/**
 * とても小さなウェブ（半径 30px まで。2026-12-25）：外枠の形・開いた糸・開いたノードの点だけ。細かい絵（drawWeb）を縮めると、何も見えなくなるので
 *   R：半径・hide：まだ光らせないノード（Set）
 */
export function drawWebTiny(g, view, { x, y, R, seed = '', hide = null }) {
  const L = layoutFor(seed);
  const s = R / Math.max(...L.nodes.map((n) => Math.hypot(n.x, n.y)));
  const got = new Set(L.nodes.filter((n) => (n.kind === 'center' || webNodeInfo(view, n.id, seed)?.got) && !hide?.has(n.id)).map((n) => n.id));
  const col = view?.lapColor ?? '#ff2a3d';
  const line = (a, b) => { g.moveTo(x + a.x * s, y + a.y * s); g.lineTo(x + b.x * s, y + b.y * s); };
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (L.outline) {
    g.beginPath();
    L.outline.forEach((q, k) => { if (k) g.lineTo(x + q.x * s, y + q.y * s); else g.moveTo(x + q.x * s, y + q.y * s); });
    g.closePath();
    g.fillStyle = `${col}1c`;
    g.fill();
    g.strokeStyle = 'rgba(255,190,222,0.75)';
    g.lineWidth = R * 0.05;
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,214,236,0.2)';
  g.lineWidth = R * 0.03;
  g.beginPath();
  for (const [a, b] of L.edges) if (!(got.has(a) && got.has(b))) line(L.byId[a], L.byId[b]);
  g.stroke();
  g.strokeStyle = col;
  g.lineWidth = R * 0.085;
  g.beginPath();
  for (const [a, b] of L.edges) if (got.has(a) && got.has(b)) line(L.byId[a], L.byId[b]);
  g.stroke();
  g.fillStyle = '#ffd9e8';
  g.beginPath();
  for (const id of got) { const n = L.byId[id]; const r = R * (id === 'c' ? 0.1 : 0.06); g.moveTo(x + n.x * s + r, y + n.y * s); g.arc(x + n.x * s, y + n.y * s, r, 0, Math.PI * 2); }
  g.fill();
  g.restore();
}

/** 糸のたわみ（drawWeb と同じ形）：a→b の糸の制御点。演出で、糸の上を動かすのに使う */
export function edgeCurve(seed, a, b, { x, y, scale = 1 }) {
  const L = layoutFor(seed);
  const k = L.edges.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a));
  const na = L.byId[a];
  const nb = L.byId[b];
  if (!na || !nb) return null;
  const pa = { x: x + na.x * scale, y: y + na.y * scale };
  const pb = { x: x + nb.x * scale, y: y + nb.y * scale };
  const sag = k >= 0 ? 0.04 + 0.05 * seeded(seed, `sag${k}`) : 0.05;
  const mx = (pa.x + pb.x) / 2;
  const my = (pa.y + pb.y) / 2;
  const d = Math.hypot(x - mx, y - my) || 1;
  const len = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  const c = { x: mx + ((x - mx) / d) * len * sag, y: my + ((y - my) / d) * len * sag };
  return { pa, pb, c, at: (u) => ({ x: (1 - u) * (1 - u) * pa.x + 2 * (1 - u) * u * c.x + u * u * pb.x, y: (1 - u) * (1 - u) * pa.y + 2 * (1 - u) * u * c.y + u * u * pb.y }) };
}

/** そのノードにつながる糸の、相手のノード ID */
export function edgeNeighbors(seed, id) {
  const out = [];
  for (const [a, b] of layoutFor(seed).edges) { if (a === id) out.push(b); else if (b === id) out.push(a); }
  return out;
}

/** 画面の点が、どのノードに当たっているか（無ければ null） */
export function hitWebNode(px, py, { x, y, scale = 1, seed = '' }) {
  const L = layoutFor(seed);
  let best = null;
  let bestD = Infinity;
  for (const n of L.nodes) {
    const d = Math.hypot(px - (x + n.x * scale), py - (y + n.y * scale));
    const r = (nodeRadius(n.kind) + 6) * scale;
    if (d <= r && d < bestD) { best = n.id; bestD = d; }
  }
  return best;
}
