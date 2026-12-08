// File: src/ui/webDraw.js
// スキルウェブ 1 人分の形と描き方（全体図・図鑑で共通。canvas に描く）。
//   形はくもの巣：中央から 6 本の糸（ゾーンの糸 3 本・その間の小さなノードの糸 3 本）が出て、4 重の輪で結ばれる。
//   子ごとに少しずつ形を崩す（回転・ノードの位置のゆらぎ。seed で決まる）ので、規則正しく並びすぎない。
//   ノードは種類ごとのアイコン（技・必殺技・パッシブ・デバフ・数値・中央）。文字は描かない（カーソルを合わせたときに出す）。
//   開いた道は赤く光る（中央から、開いたノードどうしの線）
import { ZONES, ZONE_SIZE, BRIDGES } from '../data/skillTrees.js';
import { SKILL_DEFS } from '../data/skills.js';
import { RARE_SKILLS } from '../data/rareSkills.js';

const DIR = { charm: -90, cruel: 30, tease: 150 };
const NEXT = { charm: 'cruel', cruel: 'tease', tease: 'charm' };
const RING = [95, 165, 235, 305];
const BRIDGE_R = 380;
const rad = (d) => (d * Math.PI) / 180;
const at = (deg, r) => ({ x: Math.cos(rad(deg)) * r, y: Math.sin(rad(deg)) * r });

/** 文字列から 0〜1 の決まった乱数（同じ seed・k なら、いつも同じ） */
export function seeded(seed, k) {
  let h = 2166136261;
  const str = `${seed}:${k}`;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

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
  }
  return { nodes, edges };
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
const HERO_BASE = (() => {
  const nodes = [...BASE.nodes];
  const edges = [...BASE.edges];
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
  const rot = (seeded(seed, 'rot') - 0.5) * 30;
  const base = seed === HERO_LAYOUT_SEED ? HERO_BASE : GIRL_BASE;
  const nodes = base.nodes.map((n, k) => {
    if (n.kind === 'center') return { ...n, x: 0, y: 0 };
    const dd = (seeded(seed, `d${k}`) - 0.5) * (n.kind === 'minor' || n.kind === 'outerMinor' ? 16 : n.kind === 'outer' ? 6 : n.kind === 'deep' || n.kind === 'deepMinor' || n.kind === 'deepKey' ? 3 : 10);
    const dr = (seeded(seed, `r${k}`) - 0.5) * (n.kind === 'bridge' || n.kind === 'rare' || n.kind === 'deepBridge' ? 40 : n.kind.startsWith('deep') ? 14 : 26);
    return { ...n, ...at(n.deg + rot + dd, n.r + dr) };
  });
  const out = { nodes, edges: base.edges, byId: Object.fromEntries(nodes.map((n) => [n.id, n])), radius: base === HERO_BASE ? 1250 : 455 };
  cache.set(seed, out);
  return out;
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
export const ICON_LABEL = { rare: 'レアスキル', skill: '技', ult: '必殺技', passive: 'パッシブ', debuff: 'デバフ', stat: '数値', core: '中央', link: '連携技', lineage: '系統の強化', weapon: '武器', item: '道具' };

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
    const list = n.kind === 'major' ? b?.nodes : n.kind === 'outer' ? b?.outers : n.kind === 'outerMinor' ? b?.outerMinors : n.kind === 'deep' || n.kind === 'deepKey' ? b?.deeps : n.kind === 'deepMinor' ? b?.deepMinors : b?.minors;
    const item = list?.[n.i] ?? null;
    const zl = view?.zoneLabels?.[n.zone] ?? ZONES[n.zone].label;   // プレイヤーのウェブは、ゾーンの名前と色が違う
    const zoneName = b?.label ? `${zl}・${b.label}` : zl;
    const head = n.kind === 'major' ? ` ${n.i + 1}` : n.kind === 'outer' ? `・外周 ${n.i + 1}` : n.kind === 'outerMinor' ? '・外周（小）' : n.kind === 'deepKey' ? '・深層の要石' : n.kind === 'deep' ? `・深層 ${n.i + 1}` : n.kind === 'deepMinor' ? '・深層（小）' : '（小）';
    out = { ...n, got: Boolean(item?.got), node: item, color: view?.zoneColors?.[n.zone] ?? ZONES[n.zone].color, head: `${zoneName}${head}` };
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
  } else if (kind === 'lineage') {   // かんむり
    g.moveTo(-0.7 * s, 0.45 * s); g.lineTo(-0.7 * s, -0.35 * s); g.lineTo(-0.35 * s, 0.05 * s); g.lineTo(0, -0.6 * s); g.lineTo(0.35 * s, 0.05 * s); g.lineTo(0.7 * s, -0.35 * s); g.lineTo(0.7 * s, 0.45 * s); g.closePath(); g.fill();
  }
  g.restore();
}

/** ノードの大きさ（ウェブの座標） */
export function nodeRadius(kind) {
  return kind === 'center' ? 32 : kind === 'deepKey' ? 31 : kind === 'bridge' || kind === 'rare' || kind === 'deepBridge' ? 27 : kind === 'major' || kind === 'outer' || kind === 'deep' ? 23 : kind === 'socket' ? 19 : 14;
}

/**
 * 1 人分のウェブを描く（文字は描かない）。o.x, o.y：中央の位置（画面）。o.scale：大きさ。o.ghost：まだいない子（暗い影）
 * o.seed：形のゆらぎ（子の ID）。o.hover：カーソルの下のノードの ID
 * o.hide：まだ光らせないノードの ID（Set。進んだ演出で、1 つずつ光らせるため）
 */
export function drawWeb(g, view, { x, y, scale = 1, ghost = false, seed = '', hover = null, hide = null } = {}) {
  const L = layoutFor(seed);
  const info = Object.fromEntries(L.nodes.map((n) => [n.id, webNodeInfo(view, n.id, seed)]));
  if (hide?.size) for (const id of hide) if (info[id]) info[id] = { ...info[id], got: false };
  const P = (n) => ({ x: x + n.x * scale, y: y + n.y * scale });
  const open = (id) => (id === 'c' ? true : info[id]?.got);
  const RED = view?.lapColor ?? '#ff2a3d';   // 開いたノードの色（周回：1 周目 赤・2 周目 桃色・3 周目 金）
  const PREV = view?.lapPrevColor ?? null;    // 回り終えた周の色（まだ開いていないノードの縁に、うっすら）
  g.save();
  g.lineCap = 'round';
  for (const [a, b] of L.edges) {
    const pa = P(L.byId[a]);
    const pb = P(L.byId[b]);
    const lit = !ghost && open(a) && open(b);
    g.strokeStyle = lit ? RED : ghost ? 'rgba(255,255,255,0.06)' : PREV ? `${PREV}55` : 'rgba(255,255,255,0.16)';
    g.lineWidth = Math.max(1, (lit ? 5 : 2.2) * scale);
    if (lit) { g.shadowColor = RED; g.shadowBlur = 10 * scale; } else g.shadowBlur = 0;
    g.beginPath();
    g.moveTo(pa.x, pa.y);
    g.lineTo(pb.x, pb.y);
    g.stroke();
  }
  g.shadowBlur = 0;
  for (const n of L.nodes) {
    const it = info[n.id];
    const p = P(n);
    const got = !ghost && it.got;
    const r = nodeRadius(n.kind) * scale;
    g.save();
    if (got) { g.shadowColor = RED; g.shadowBlur = 14 * scale; }
    g.beginPath();
    if (n.kind === 'bridge' || n.kind === 'deepBridge') { g.moveTo(p.x, p.y - r); g.lineTo(p.x + r, p.y); g.lineTo(p.x, p.y + r); g.lineTo(p.x - r, p.y); g.closePath(); } else if (n.kind === 'deepKey') { for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + Math.PI / 8; if (k) g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); else g.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g.closePath(); } else if (n.kind === 'rare' || n.kind === 'socket') { for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3 - Math.PI / 2; if (k) g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); else g.moveTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r); } g.closePath(); } else g.arc(p.x, p.y, r, 0, Math.PI * 2);
    g.fillStyle = ghost ? 'rgba(40,32,48,0.45)' : got ? '#3a0d1c' : '#1b1521';
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = Math.max(1, (got ? 3.5 : 2) * scale);
    g.strokeStyle = ghost ? 'rgba(255,255,255,0.07)' : got ? (n.kind === 'socket' ? '#7ff0ff' : RED) : PREV ? `${PREV}aa` : `${it.color}66`;   // 奪った力の枠は、水色に光る
    if (n.kind === 'socket' && !got && !ghost) g.setLineDash([4 * scale, 3 * scale]);
    g.stroke();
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
  }
  g.restore();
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
