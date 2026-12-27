// File: src/ui/webWorld.js
// スキルウェブの世界（全体図と、図鑑の切り抜き表示で共通）。すべての子のウェブを 1 枚の絵に並べる（docs/skill-web.md 2 章）
//   ・並びは battle/webWorldLayout.js（六角形の格子にすき間なく。系統は扇形にゆるく。召喚の子・堕ちた仲間・エロ仲間は、系統の外の区画）
//   ・2 層（2026-12-12）：
//       1 層目（縮めたとき）：子ごとに、中心のノードにドット絵の上半身。そのまわりに、種族どうしのノード
//                           （結び＝隣り合う 2 人・三つ結び＝3 人のすき間・系統の真ん中＝かんむり）
//       2 層目（広げたとき）：子ごとのウェブ（いままでの絵）。種族どうしのノードは 1 層目にあるので、描かない
//   ・文字はカーソルを合わせたときだけ（ツールチップ）
//   createWebViewer：ドラッグで動かし、ホイールで拡大縮小できる表示。focusId で、その子を真ん中に（図鑑の切り抜き）
import { el } from './uiKit.js';
import { LINEAGES, LINEAGE_IDS, LINEAGE_CORES, formationSize, formationName } from '../data/lineages.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { treeView, webOpenCount, lineageCoreLevel, WEB_NODE_TOTAL, linkReadyOf } from '../battle/skillTree.js';
import { drawWeb, hitWebNode, webNodeInfo, layoutFor, drawIcon, ICON_LABEL } from './webDraw.js';
import { webShapeOf, shapeRadius } from '../data/webShapes.js';
import { buildWorldLayout, WEB_GROUPS, WEB_GROUP_IDS } from '../battle/webWorldLayout.js';
import { getIdleSheet, idleLoading, pickFrame, drawFrame } from './spriteSheet.js';
import { FALLEN_WEBS, FALLEN_WEB_BRANCHES, fallenWebOpen } from '../data/fallenWebs.js';
import { LEWD_WEBS, LEWD_ALLIES, lewdWebOpen } from '../data/lewdAllies.js';
import { seeded } from '../core/util.js';

// 全体図の並べ方（2026-12-11 作り直し。battle/webWorldLayout.js）
//   ・ウェブは六角形の格子にすき間なく敷きつめる。系統は扇形にゆるくまとめる（厳密ではない）
//   ・隣り合う 2 人の間に「結び」（異なる系統どうしでも）。同じ系統なら系統の連携、WEB_LINKS の 2 人はその連携
//   ・3 人のすき間に「三つ結び」。系統の真ん中（かんむり）も、すき間の 1 つ
//   子を足す・消す：data/lineages.js の members（系統の外の子は webWorldLayout.js の WEB_GROUPS）を変えるだけ

// 2 層の切り替え（カメラの倍率）：LAYER_FADE の間で、だんだん 1 層目 → 2 層目に変わる（2026-12-12）。まん中が LAYER2_ZOOM
//   右上の「1 層目を表示」「2 層目を表示」で、拡大しなくても切りかえられる（ホイールで拡大縮小すると、倍率まかせに戻る）
export const LAYER2_ZOOM = 0.2;
const LAYER_FADE = [0.14, 0.27];
const smooth01 = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
// 1 層目の大きさ（世界の単位。ウェブどうしの間はおよそ 1150）
const PORTRAIT_R = 330;
const JUNCTION_R = 95;
const KNOT_R = 72;
const CORE_R = 150;
const NAME_ZOOM = 0.085;   // これより縮めると、1 層目の名前を出さない

/** 区画（系統、または系統の外の区画）：{ name, color } */
export const sectorOf = (lin) => LINEAGES[lin] ?? WEB_GROUPS[lin] ?? { name: '', color: '#ffffff' };

/** 席の子の名前 */
export function placeName(s) {
  if (!s?.id) return '？？？';
  if (s.kind === 'lewdAlly') return LEWD_ALLIES[s.id]?.name ?? s.id;
  return ENEMIES_BY_ID[s.id]?.name ?? s.id;
}
const isGirlPlace = (s) => Boolean(s?.id && (s.kind ?? 'girl') === 'girl' && ENEMIES_BY_ID[s.id]);
const isAllyPlace = (s) => Boolean(s?.id && (s.kind === 'fallenAlly' || s.kind === 'lewdAlly'));

/** 結びの説明（効果は battle/combatLink.js の bondDrainMul・数値は balance.link.bond） */
function bondDesc(j, B) {
  const K = B?.link?.bond ?? {};
  const pct = (v) => Math.round(((v ?? 1) - 1) * 100);
  const same = ENEMIES_BY_ID[j.a.id]?.attr && ENEMIES_BY_ID[j.a.id]?.attr === ENEMIES_BY_ID[j.b.id]?.attr;
  const base = `${ENEMIES_BY_ID[j.a.id]?.name ?? ''}と${ENEMIES_BY_ID[j.b.id]?.name ?? ''}が、2 人とも主人公から ${K.range ?? 2} マス以内にいると、2 人の吸う量 +${pct(same ? K.sameAttrMul : K.mul)}%${same ? '（同じ部位の重ね責め）' : ''}。2 人そろって拘束していると、さらに +${pct(K.bothBindMul)}%`;
  if (j.kind === 'pairLink') return `${base}。主人公をはさんで向かい合うと「${j.pair}」（行動予告の挟み撃ち）`;
  if (j.kind === 'lineageLink') return `${base}。同じ系統：まわり 8 マスに${LINEAGES[j.lineage].name}が 2 人以上いると連携、${formationSize(j.lineage)} 人そろうと陣形`;
  return base;
}

/** 世界の上の位置：子のウェブ・系統の真ん中・結び（隣り合う 2 人）・三つ結び（3 人のすき間）・区画の名前の位置 */
export function buildWebWorld() {
  const w = buildWorldLayout();
  const junctions = w.bonds.map((b) => ({
    kind: b.pair ? 'pairLink' : b.sameLineage ? 'lineageLink' : 'bond', lineage: b.sameLineage && LINEAGES[b.a.lineage] ? b.a.lineage : null,
    a: b.a, b: b.b, x: b.x, y: b.y, pair: b.pair, name: b.name,
    color: b.pair ? '#ff9fd0' : b.sameLineage && LINEAGES[b.a.lineage] ? null : '#ffc6e8'
  }));
  // 系統の外の区画は、かんむりが無いので、いちばん上の子の上に名前を出す
  const groupLabels = WEB_GROUP_IDS.map((gid) => {
    const ms = w.places.filter((p) => p.group === gid);
    if (!ms.length) return null;
    const top = ms.reduce((a, b) => (b.y < a.y ? b : a));
    return { gid, x: top.x, y: top.y - PORTRAIT_R - 170 };
  }).filter(Boolean);
  return { places: w.places, cores: w.cores, junctions, knots: w.knots, bounds: w.bounds, groupLabels };
}
export const WEB_WORLD = buildWebWorld();

/** 三つ結びが開いているか：3 人とも、連携に加われる */
export function knotOpen(p, k, B) {
  return k.ids.every((id) => linkReadyOf(p, id, B));
}

/** 連携の接点が開いているか：つなぐ子（いる子だけ）が、みんな連携に加われる。いる子が 1 人もいなければ閉じている */
export function junctionOpen(p, j, B) {
  const ids = [j.a.id, j.b.id].filter(Boolean);
  return ids.length > 0 && ids.every((id) => linkReadyOf(p, id, B));
}

// ---------------- 堕ちた仲間・エロ仲間のウェブ（枝ごとに段が並ぶ、小さなウェブ） ----------------
/** { branches, labels, def }（def[枝] がノードの並び、def.core が中央） */
function allyDef(s) {
  if (s.kind === 'fallenAlly') { const d = FALLEN_WEBS[s.id]; return d ? { branches: FALLEN_WEB_BRANCHES, labels: d.labels, def: d } : null; }
  if (s.kind === 'lewdAlly') { const d = LEWD_WEBS[s.id]; return d ? { branches: d.branches, labels: d.labels, def: d } : null; }
  return null;
}
/** 開いたノードの集まり（'枝:段'。中央は 'core:0'） */
function allyOpen(p, s, B) {
  let list = [];
  if (s.kind === 'fallenAlly') {
    const pc = p.companions?.[ENEMIES_BY_ID[s.id]?.fallenOf];
    list = pc ? fallenWebOpen(pc, s.id, B) : [];
  } else if (s.kind === 'lewdAlly') list = lewdWebOpen(p, s.id, B);
  return new Set(list.map((x) => `${x.branch}:${x.i}`));
}
const allyCache = new Map();
/** 小さなウェブの形：{ nodes:[{ key, branch, i, x, y }], edges } （世界の単位。真ん中が 0,0） */
function allyLayout(s) {
  if (allyCache.has(s.id)) return allyCache.get(s.id);
  const A = allyDef(s);
  const nodes = [{ key: 'core:0', branch: 'core', i: 0, x: 0, y: 0 }];
  const edges = [];
  if (A) {
    const rot = (seeded(s.id, 'rot') - 0.5) * 24;
    A.branches.forEach((b, k) => {
      const deg = -90 + rot + (360 / A.branches.length) * k;
      const list = A.def[b] ?? [];
      list.forEach((_, i) => {
        const r = 120 + i * (300 / Math.max(1, list.length - 1));
        const d = deg + (seeded(s.id, `${b}${i}`) - 0.5) * 10;
        nodes.push({ key: `${b}:${i}`, branch: b, i, x: Math.cos((d * Math.PI) / 180) * r, y: Math.sin((d * Math.PI) / 180) * r });
        edges.push([i ? `${b}:${i - 1}` : 'core:0', `${b}:${i}`]);
      });
    });
    // 隣の枝の同じ段どうしを、細い糸で（くもの巣に見えるように）
    A.branches.forEach((b, k) => {
      const nb = A.branches[(k + 1) % A.branches.length];
      const n = Math.min(A.def[b]?.length ?? 0, A.def[nb]?.length ?? 0);
      for (let i = 1; i < n; i += 2) edges.push([`${b}:${i}`, `${nb}:${i}`, 'thin']);
    });
  }
  const out = { nodes, edges, byKey: Object.fromEntries(nodes.map((n) => [n.key, n])) };
  allyCache.set(s.id, out);
  return out;
}
function allyTotal(s) {
  const A = allyDef(s);
  return A ? A.branches.reduce((n, b) => n + (A.def[b]?.length ?? 0), 0) + 1 : 0;
}
function allyNodeOf(s, key) {
  const A = allyDef(s);
  if (!A) return null;
  const [b, i] = key.split(':');
  return b === 'core' ? A.def.core : A.def[b]?.[Number(i)] ?? null;
}

/**
 * ドラッグ・拡大縮小できるウェブの表示を、container の中に作る
 * @param {{ save, B, container: HTMLElement, focusId?: string, zoom?: number, onOpenGirl?: (id, place, layer) => void, layers?: boolean, selectedId?: string }} o
 *   hide：{ 子のID: Set(ノードID) } まだ光らせないノード（冒険の終わりの演出）。overlay(g, { W2S, z, w, h })：上に重ねて描く
 *   layers：false なら 2 層にしない（いつもウェブと、種族どうしのノードをいっしょに描く。冒険の終わりの演出）
 */
export function createWebViewer({ save, B, container, focusId = null, zoom = null, onOpenGirl = null, hide = null, overlay = null, layers = true, selectedId = null }) {
  const p = save.persistent;
  const canvas = el('canvas', '', { position: 'absolute', inset: '0', width: '100%', height: '100%', cursor: 'grab', display: 'block' });
  const tip = el('div', '', { position: 'absolute', pointerEvents: 'none', display: 'none', maxWidth: '300px', padding: '8px 10px', borderRadius: '10px', background: 'rgba(18,12,24,.95)', border: '1px solid #ff6fb588', color: '#fff0f7', fontSize: '12px', lineHeight: '1.5', zIndex: '2', boxShadow: '0 0 12px rgba(255,79,163,.35)' });
  container.style.position = container.style.position || 'relative';
  container.style.overflow = 'hidden';
  container.append(canvas, tip);
  // 左下：層の切りかえ（2026-12-12。2026-12-24：右上だと、せまい図で、その子の名前に重なっていた）
  let forced = 0;   // 0：倍率まかせ・1／2：その層
  const layerBar = el('div', '', { position: 'absolute', left: '8px', bottom: '8px', display: layers ? 'flex' : 'none', gap: '6px', zIndex: '3' });
  const layerBtns = [1, 2].map((n) => {
    const b = el('button', n === 1 ? '顔を表示' : 'ウェブを表示', { padding: '4px 10px', borderRadius: '9px', border: '1px solid #6b5a75', background: '#2a2030dd', color: '#fff', cursor: 'pointer', font: 'inherit', fontSize: '12px' });
    b.addEventListener('click', () => { forced = n; hover = null; tip.style.display = 'none'; render(); });
    layerBar.append(b);
    return b;
  });
  container.append(layerBar);
  let views = {};
  const loadViews = () => {
    views = {};
    for (const s of WEB_WORLD.places) if (isGirlPlace(s)) views[s.id] = treeView(p, s.id, B);
  };
  loadViews();
  const cam = { x: 0, y: 0, z: 0.2 };
  let drag = null;
  let hover = null;
  let selected = selectedId;
  let richShown = 0;   // いま大きく見えているウェブの数（動かすかどうか）
  let lastAnim = 0;    // 最後に描いた時刻（anim が、描いたばかりのコマに重ねて描かないように。2026-12-19）
  const W2S = (x, y) => ({ x: x * cam.z + cam.x, y: y * cam.z + cam.y });
  const S2W = (x, y) => ({ x: (x - cam.x) / cam.z, y: (y - cam.y) / cam.z });
  // 2 層の混ざり具合（0：1 層目・1：2 層目）。目標へ、だんだん近づく
  let blend = null;
  let blendAt = 0;
  const blendTarget = () => (!layers ? 1 : forced ? forced - 1 : smooth01((cam.z - LAYER_FADE[0]) / (LAYER_FADE[1] - LAYER_FADE[0])));
  const layerNow = () => ((blend ?? blendTarget()) >= 0.5 ? 2 : 1);
  const settled = () => blend != null && Math.abs(blend - blendTarget()) < 0.002;
  const layerA = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  const layerB = typeof document !== 'undefined' ? document.createElement('canvas') : null;

  // ドット絵（1 層目の顔）。はじめて 1 層目を描くときに読む
  let spritesAsked = false;
  function askSprites() {
    if (spritesAsked) return;
    spritesAsked = true;
    const ids = WEB_WORLD.places.filter((s) => s.id).map((s) => s.id);
    for (const id of ids) getIdleSheet(id);   // 立ち姿のコマだけを覚える（2026-12-27。前は、100 人ぶんのシートを、そのまま持っていた）
    const fill = () => { if (!alive) return; render(); if (ids.some(idleLoading)) setTimeout(fill, 150); };   // 読めた子から、顔が出る
    setTimeout(fill, 60);
  }

  /** 開いたノードの数：{ open, total } */
  function progressOf(s) {
    if (isGirlPlace(s)) return { open: webOpenCount(p, s.id, B), total: WEB_NODE_TOTAL };
    if (isAllyPlace(s)) return { open: allyOpen(p, s, B).size, total: allyTotal(s) };
    return { open: 0, total: 0 };
  }

  function fitAll() {
    forced = 0;
    const { minX, maxX, minY, maxY } = WEB_WORLD.bounds;
    const w = canvas.clientWidth || 800;
    const h = canvas.clientHeight || 600;
    cam.z = Math.min(w / (maxX - minX), h / (maxY - minY));
    cam.x = w / 2 - ((minX + maxX) / 2) * cam.z;
    cam.y = h / 2 - ((minY + maxY) / 2) * cam.z;
  }
  function focus(id, z = zoom ?? 0.7) {
    const s = WEB_WORLD.places.find((x) => x.id === id);
    if (!s) { fitAll(); return; }
    cam.z = z;
    cam.x = (canvas.clientWidth || 800) / 2 - s.x * z;
    cam.y = (canvas.clientHeight || 600) / 2 - s.y * z;
  }

  function label(g, text, x, y, size, color, alpha = 1) {
    g.save();
    g.globalAlpha *= alpha;
    g.font = `bold ${Math.round(size)}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = Math.max(2, size * 0.18);
    g.strokeStyle = 'rgba(11,8,16,0.9)';
    g.strokeText(text, x, y);
    g.fillStyle = color;
    g.fillText(text, x, y);
    g.restore();
  }
  const line = (g, a, b, color, width) => {
    const qa = W2S(a.x, a.y);
    const qb = W2S(b.x, b.y);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath(); g.moveTo(qa.x, qa.y); g.lineTo(qb.x, qb.y); g.stroke();
  };
  const offscreen = (q, r, w, h) => q.x < -r || q.y < -r || q.x > w + r || q.y > h + r;

  // ---- 種族どうしのノード（結び・三つ結び・かんむり）。r：世界の単位の半径 ----
  function drawJunction(g, j, r) {
    const q = W2S(j.x, j.y);
    const z = cam.z;
    const open = junctionOpen(p, j, B);
    g.save();
    if (open) { g.shadowColor = '#ff2a3d'; g.shadowBlur = Math.max(6, 16 * z * (r / JUNCTION_R)); }
    g.beginPath(); g.arc(q.x, q.y, r * z, 0, Math.PI * 2);
    g.fillStyle = open ? '#3a0d1c' : '#1b1521'; g.fill();
    g.shadowBlur = 0;
    g.lineWidth = Math.max(1, (open ? 3.5 : 2.5) * z * (r / 26));
    g.strokeStyle = hover?.type === 'junction' && hover.j === j ? '#ffffff' : open ? '#ff2a3d' : j.color ?? `${sectorOf(j.lineage).color}aa`;
    g.setLineDash(open ? [] : [5 * z * (r / 26), 4 * z * (r / 26)]);
    g.stroke();
    g.restore();
    if (r * z >= 4) drawIcon(g, 'link', q.x, q.y, r * z * 0.6, j.color ?? sectorOf(j.lineage).color);
  }
  function drawKnot(g, k, r, w, h) {
    const q = W2S(k.x, k.y);
    const z = cam.z;
    if (offscreen(q, r * z, w, h)) return;
    const open = knotOpen(p, k, B);
    g.save();
    if (open) { g.shadowColor = '#ff2a3d'; g.shadowBlur = Math.max(5, 12 * z * (r / KNOT_R)); }
    g.beginPath(); g.arc(q.x, q.y, r * z, 0, Math.PI * 2);
    g.fillStyle = open ? '#3a0d1c' : '#17121d'; g.fill();
    g.shadowBlur = 0;
    g.lineWidth = Math.max(1, (open ? 3 : 2) * z * (r / 20));
    g.strokeStyle = hover?.type === 'knot' && hover.k === k ? '#ffffff' : open ? '#ff2a3d' : 'rgba(255,198,232,0.45)';
    g.setLineDash(open ? [] : [4 * z * (r / 20), 4 * z * (r / 20)]);
    g.stroke();
    g.restore();
    if (r * z >= 4) drawIcon(g, 'knot', q.x, q.y, r * z * 0.62, open ? '#ffd6ec' : '#c9a3c0');
  }
  function drawCore(g, lin, r) {
    const c = WEB_WORLD.cores[lin];
    if (!c) return;
    const q = W2S(c.x, c.y);
    const z = cam.z;
    const lv = lineageCoreLevel(p, lin, B);
    g.save();
    if (lv.level > 0) { g.shadowColor = '#ff2a3d'; g.shadowBlur = Math.max(8, 20 * z * (r / CORE_R)); }
    g.beginPath(); g.arc(q.x, q.y, r * z, 0, Math.PI * 2);
    g.fillStyle = lv.level > 0 ? '#3a0d1c' : '#1b1521'; g.fill();
    g.lineWidth = Math.max(1.5, 4 * z * (r / 46));
    g.strokeStyle = hover?.type === 'core' && hover.lin === lin ? '#ffffff' : lv.level > 0 ? '#ff2a3d' : `${LINEAGES[lin].color}aa`;
    g.stroke();
    g.restore();
    if (r * z >= 4) drawIcon(g, 'lineage', q.x, q.y, r * z * 0.6, lv.level > 0 ? '#ffd36b' : LINEAGES[lin].color);
    label(g, LINEAGES[lin].name, q.x, q.y + r * z + Math.max(10, 30 * z * (r / 46)), Math.max(10, Math.min(26, 60 * z * (r / 46))), LINEAGES[lin].color, 0.8);
  }

  // ---- 1 層目：子の顔（中心のノードにドット絵の上半身） ----
  function drawPortrait(g, s, w, h) {
    const q = W2S(s.x, s.y);
    const z = cam.z;
    const R = PORTRAIT_R * z;
    if (offscreen(q, R + 40, w, h)) return;
    const col = sectorOf(s.lineage).color;
    if (!s.id) {
      g.save();
      g.globalAlpha *= 0.55;
      g.beginPath(); g.arc(q.x, q.y, R * 0.8, 0, Math.PI * 2);
      g.fillStyle = '#17121d'; g.fill();
      g.setLineDash([6, 5]);
      g.lineWidth = Math.max(1, 6 * z);
      g.strokeStyle = `${col}88`; g.stroke();
      g.restore();
      label(g, '？', q.x, q.y, Math.max(10, R * 0.7), '#6f6178', 0.7);
      return;
    }
    const pr = progressOf(s);
    const k = pr.total ? pr.open / pr.total : 0;
    // うしろの光（開いた分だけ強く）
    if (pr.open > 0) {
      const gr = g.createRadialGradient(q.x, q.y, R * 0.7, q.x, q.y, R * (1.25 + 0.35 * k));
      gr.addColorStop(0, `${col}66`);
      gr.addColorStop(1, `${col}00`);
      g.fillStyle = gr;
      g.beginPath(); g.arc(q.x, q.y, R * (1.25 + 0.35 * k), 0, Math.PI * 2); g.fill();
    }
    // 丸い枠の中に、上半身
    g.save();
    g.beginPath(); g.arc(q.x, q.y, R, 0, Math.PI * 2);
    g.clip();
    const bg = g.createLinearGradient(0, q.y - R, 0, q.y + R);
    bg.addColorStop(0, '#2a1426');
    bg.addColorStop(1, `${col}55`);
    g.fillStyle = bg;
    g.fillRect(q.x - R, q.y - R, R * 2, R * 2);
    const sheet = getIdleSheet(s.id);
    if (sheet?.image && sheet.meta) {
      const sc = (R * 2) / 56;
      g.translate(q.x, q.y);
      g.scale(sc, sc);
      g.imageSmoothingEnabled = sc < 1.5;
      drawFrame(g, sheet, pickFrame(sheet, 'idle', 0), 0, 70);   // 足もとを下に置いて、頭と胸が枠に入る
    } else {
      g.fillStyle = col;
      g.font = `bold ${Math.max(8, Math.round(R * 0.9))}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(placeName(s).slice(0, 1), q.x, q.y + 1);
    }
    g.restore();
    // 枠と、開いた分の赤い弧
    const isSel = selected && selected === s.id;
    const isHover = hover?.type === 'web' && hover.place === s;
    g.save();
    g.lineWidth = Math.max(1.5, 16 * z);
    g.strokeStyle = isSel || isHover ? '#ffffff' : col;
    g.beginPath(); g.arc(q.x, q.y, R, 0, Math.PI * 2); g.stroke();
    if (k > 0) {
      g.lineWidth = Math.max(2, 26 * z);
      g.lineCap = 'round';
      g.strokeStyle = '#ff2a3d';
      g.shadowColor = '#ff2a3d';
      g.shadowBlur = Math.max(4, 30 * z);
      g.beginPath(); g.arc(q.x, q.y, R + Math.max(2, 26 * z), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke();
    }
    if (isSel) {
      g.shadowBlur = 0;
      g.setLineDash([8, 6]);
      g.lineWidth = 2;
      g.strokeStyle = '#ffd6ec';
      g.beginPath(); g.arc(q.x, q.y, R + Math.max(8, 70 * z), 0, Math.PI * 2); g.stroke();
    }
    g.restore();
    // 名前
    const v = views[s.id];
    const lap = v?.lapsDone >= 1 ? ` ${Math.min(v.lapsDone + 1, v.lapMax)}周` : '';
    if (z < NAME_ZOOM && !isSel && !isHover) return;   // 縮めすぎると名前が重なる（カーソルを合わせれば出る）
    label(g, `${placeName(s)}${lap}`, q.x, q.y + R + Math.max(12, 80 * z), Math.max(9, Math.min(18, 62 * z)), '#fff0f7', 0.95);
  }

  function drawLayer1(g, w, h) {
    const z = cam.z;
    // 系統の外の区画：うっすら色を敷く
    for (const gid of WEB_GROUP_IDS) {
      g.save();
      g.globalAlpha *= 0.1;
      g.fillStyle = WEB_GROUPS[gid].color;
      g.beginPath();
      for (const s of WEB_WORLD.places) {
        if (s.group !== gid) continue;
        const q = W2S(s.x, s.y);
        g.moveTo(q.x + 640 * z, q.y);
        g.arc(q.x, q.y, 640 * z, 0, Math.PI * 2);
      }
      g.fill();
      g.restore();
    }
    g.save();
    g.lineCap = 'round';
    // 糸：かんむり → 系統の子、三つ結び → 3 人、結び → 2 人
    for (const lin of LINEAGE_IDS) {
      const c = WEB_WORLD.cores[lin];
      if (!c) continue;
      const lv = lineageCoreLevel(p, lin, B);
      for (const s of WEB_WORLD.places.filter((x) => x.lineage === lin && Math.hypot(x.x - c.x, x.y - c.y) < 1900)) line(g, c, s, lv.level > 0 ? '#ff2a3d88' : `${LINEAGES[lin].color}44`, Math.max(1, 10 * z));
    }
    for (const k of WEB_WORLD.knots) for (const s of k.members) line(g, k, s, 'rgba(255,255,255,0.10)', Math.max(0.8, 6 * z));
    for (const j of WEB_WORLD.junctions) {
      const open = junctionOpen(p, j, B);
      for (const s of [j.a, j.b]) line(g, j, s, open ? '#ff2a3daa' : 'rgba(255,198,232,0.22)', Math.max(1, 9 * z));
    }
    g.restore();
    for (const j of WEB_WORLD.junctions) drawJunction(g, j, JUNCTION_R);
    for (const k of WEB_WORLD.knots) drawKnot(g, k, KNOT_R, w, h);
    for (const s of WEB_WORLD.places) drawPortrait(g, s, w, h);
    for (const lin of LINEAGE_IDS) drawCore(g, lin, CORE_R);
    for (const gl of WEB_WORLD.groupLabels) {
      const q = W2S(gl.x, gl.y);
      const G = WEB_GROUPS[gl.gid];
      label(g, `― ${G.name} ―`, q.x, q.y, Math.max(11, Math.min(26, 80 * z)), G.color, 0.9);
    }
  }

  // ---- 2 層目：堕ちた仲間・エロ仲間の小さなウェブ ----
  function drawAllyWeb(g, s, q) {
    const z = cam.z;
    const L = allyLayout(s);
    const open = allyOpen(p, s, B);
    const col = sectorOf(s.lineage).color;
    const P = (n) => ({ x: q.x + n.x * z, y: q.y + n.y * z });
    g.save();
    g.lineCap = 'round';
    for (const [a, b, thin] of L.edges) {
      const na = L.byKey[a];
      const nb = L.byKey[b];
      if (!na || !nb) continue;
      const lit = open.has(b) && (a === 'core:0' || open.has(a));
      const pa = P(na);
      const pb = P(nb);
      g.strokeStyle = lit && !thin ? '#ff2a3d' : thin ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.22)';
      g.lineWidth = Math.max(0.8, (lit && !thin ? 7 : thin ? 2 : 4) * z);
      if (lit && !thin) { g.shadowColor = '#ff2a3d'; g.shadowBlur = 10 * z; } else g.shadowBlur = 0;
      g.beginPath(); g.moveTo(pa.x, pa.y); g.lineTo(pb.x, pb.y); g.stroke();
    }
    g.shadowBlur = 0;
    for (const n of L.nodes) {
      const pn = P(n);
      const core = n.branch === 'core';
      const r = (core ? 44 : 22) * z;
      const got = open.has(n.key);
      const hov = hover?.type === 'allyNode' && hover.place === s && hover.key === n.key;
      if (got) { g.shadowColor = '#ff2a3d'; g.shadowBlur = 14 * z; }
      g.beginPath(); g.arc(pn.x, pn.y, r, 0, Math.PI * 2);
      g.fillStyle = got ? '#3a0d1c' : '#1b1521'; g.fill();
      g.shadowBlur = 0;
      g.lineWidth = Math.max(1, (got ? 4 : 2.5) * z);
      g.strokeStyle = hov ? '#ffffff' : got ? '#ff2a3d' : `${col}aa`;
      g.stroke();
      if (r >= 4) drawIcon(g, core ? 'core' : n.i === 0 ? 'passive' : 'stat', pn.x, pn.y, r * 0.6, got ? '#ffd6ec' : col);
    }
    g.restore();
  }

  function drawLayer2(g, w, h) {
    const z = cam.z;
    if (!layers) drawLinksOld(g);
    richShown = 0;
    for (const s of WEB_WORLD.places) {
      const q = W2S(s.x, s.y);
      const pad = 440 * z + 30;
      if (q.x < -pad || q.y < -pad || q.x > w + pad || q.y > h + pad) continue;
      if (isAllyPlace(s)) drawAllyWeb(g, s, q);
      else {
        if (isGirlPlace(s) && 455 * z >= 70) richShown += 1;
        const girl = isGirlPlace(s);
        drawWeb(g, girl ? views[s.id] : null, { x: q.x, y: q.y, scale: z, ghost: !girl, seed: s.seed, hover: hover?.type === 'node' && hover.place === s ? hover.node : null, hide: s.id ? hide?.[s.id] ?? null : null });
      }
      const has = Boolean(s.id);
      const sel = selected && selected === s.id;
      // 2026-12-25：名前は、外枠の上に（前は、外枠が付く前の位置で、ノードに重なっていた）
      const topR = isGirlPlace(s) ? shapeRadius(webShapeOf(s.id), -90) + 62 : 450;
      label(g, has ? placeName(s) : '？？？', q.x, q.y - topR * z, Math.max(8, Math.min(22, 46 * z)), sel ? '#ffffff' : has ? '#fff0f7' : '#6f6178', has ? 0.95 : 0.6);
      if (sel) {
        g.save();
        g.setLineDash([8, 6]);
        g.lineWidth = 2;
        g.strokeStyle = '#ffd6ec';
        g.beginPath(); g.arc(q.x, q.y, 480 * z, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
    }
    if (!layers) {
      for (const j of WEB_WORLD.junctions) drawJunction(g, j, 26);
      for (const k of WEB_WORLD.knots) drawKnot(g, k, 20, w, h);
      for (const lin of LINEAGE_IDS) drawCore(g, lin, 46);
    }
  }
  /** 2 層にしないとき（冒険の終わり）：かんむり・三つ結び・結びから、ウェブのいちばん近いノードへの糸 */
  function drawLinksOld(g) {
    const z = cam.z;
    g.save();
    g.lineCap = 'round';
    for (const lin of LINEAGE_IDS) {
      const c = WEB_WORLD.cores[lin];
      if (!c) continue;
      const lv = lineageCoreLevel(p, lin, B);
      for (const s of WEB_WORLD.places.filter((x) => x.lineage === lin && Math.hypot(x.x - c.x, x.y - c.y) < 1900)) line(g, c, nearestNode(s, c.x, c.y, false), lv.level > 0 ? '#ff2a3d88' : 'rgba(255,255,255,0.13)', Math.max(1, 3 * z));
    }
    for (const k of WEB_WORLD.knots) for (const s of k.members) line(g, k, nearestNode(s, k.x, k.y), 'rgba(255,255,255,0.08)', Math.max(0.8, 2 * z));
    for (const j of WEB_WORLD.junctions) for (const s of [j.a, j.b]) line(g, j, nearestNode(s, j.x, j.y), 'rgba(255,255,255,0.13)', Math.max(1, 3 * z));
    g.restore();
  }

  function render() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    lastAnim = performance.now();
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0b0810';
    g.fillRect(0, 0, w, h);
    // だんだん変わる：目標（倍率・ボタン）へ、時間で近づく
    const now = performance.now();
    const tg = blendTarget();
    if (blend == null) blend = tg;
    else blend += (tg - blend) * Math.min(1, Math.min(0.05, (now - blendAt) / 1000) * 7);   // しばらく描いていなかったときも、一気に変わらない
    if (Math.abs(tg - blend) < 0.002) blend = tg;
    blendAt = now;
    layerBtns.forEach((b, i) => { const on = layerNow() === i + 1; b.style.background = on ? '#ff4fa3aa' : '#2a2030dd'; b.style.borderColor = on ? '#ffd6ec' : '#6b5a75'; });
    if (blend <= 0.001) { askSprites(); richShown = 0; drawLayer1(g, w, h); }
    else if (blend >= 0.999 || !layerA) drawLayer2(g, w, h);
    else {
      // 2 枚に描いて、重ねる（1 層目は少し大きく・薄く、2 層目は少しずつ濃く）
      askSprites();
      for (const c of [layerA, layerB]) if (c.width !== canvas.width || c.height !== canvas.height) { c.width = canvas.width; c.height = canvas.height; }
      const ga = layerA.getContext('2d');
      const gb = layerB.getContext('2d');
      for (const x of [ga, gb]) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, layerA.width, layerA.height); x.setTransform(dpr, 0, 0, dpr, 0, 0); }
      drawLayer2(gb, w, h);
      drawLayer1(ga, w, h);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = blend;
      g.drawImage(layerB, 0, 0);
      const k = 1 + 0.25 * blend;   // 1 層目は、広がりながら消えていく
      g.globalAlpha = 1 - blend;
      g.drawImage(layerA, canvas.width / 2 * (1 - k), canvas.height / 2 * (1 - k), canvas.width * k, canvas.height * k);
      g.globalAlpha = 1;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    overlay?.(g, { W2S, z: cam.z, w, h });
  }

  // ---- カーソルの下にあるもの ----
  function hitAt(sx, sy) {
    const z = cam.z;
    const near = (x, y, r) => { const q = W2S(x, y); return Math.hypot(sx - q.x, sy - q.y) <= r * z + 4; };
    const wpt = S2W(sx, sy);
    if (layerNow() === 1) {
      for (const lin of LINEAGE_IDS) { const c = WEB_WORLD.cores[lin]; if (c && near(c.x, c.y, CORE_R)) return { type: 'core', lin }; }
      for (const j of WEB_WORLD.junctions) if (near(j.x, j.y, JUNCTION_R)) return { type: 'junction', j };
      for (const k of WEB_WORLD.knots) if (near(k.x, k.y, KNOT_R)) return { type: 'knot', k };
      const place = WEB_WORLD.places.find((s) => Math.hypot(wpt.x - s.x, wpt.y - s.y) <= PORTRAIT_R + 30) ?? null;
      return place ? { type: 'web', place } : null;
    }
    if (!layers) {
      for (const j of WEB_WORLD.junctions) if (near(j.x, j.y, 32)) return { type: 'junction', j };
      for (const k of WEB_WORLD.knots) if (near(k.x, k.y, 24)) return { type: 'knot', k };
      for (const lin of LINEAGE_IDS) { const c = WEB_WORLD.cores[lin]; if (c && near(c.x, c.y, 52)) return { type: 'core', lin }; }
    }
    const place = WEB_WORLD.places.find((s) => Math.hypot(wpt.x - s.x, wpt.y - s.y) <= 700) ?? null;
    if (!place) return null;
    const q = W2S(place.x, place.y);
    if (isAllyPlace(place)) {
      const L = allyLayout(place);
      const n = L.nodes.find((x) => Math.hypot(sx - (q.x + x.x * z), sy - (q.y + x.y * z)) <= Math.max(6, (x.branch === 'core' ? 48 : 26) * z));
      return n ? { type: 'allyNode', place, key: n.key } : { type: 'web', place };
    }
    const node = hitWebNode(sx, sy, { x: q.x, y: q.y, scale: z, seed: place.seed });
    return node ? { type: 'node', place, node } : { type: 'web', place };
  }
  function tipLines(h) {
    if (!h) return null;
    if (h.type === 'junction') {
      const names = [h.j.a, h.j.b].filter((s) => s.id).map((s) => `${ENEMIES_BY_ID[s.id]?.name ?? s.id} ${webOpenCount(p, s.id, B)} / ${B.link.openNeed}`);
      return [`${ICON_LABEL.link}：${h.j.name}`, bondDesc(h.j, B),
        junctionOpen(p, h.j, B) ? '開いている（戦闘で発動する）' : `2 人とも、開いたノードが ${B.link.openNeed} 以上で開く（${names.join('・') || 'まだいない子'}）`];
    }
    if (h.type === 'knot') {
      const names = h.k.ids.map((id) => `${ENEMIES_BY_ID[id]?.name ?? id} ${webOpenCount(p, id, B)} / ${B.link.openNeed}`);
      return [`${ICON_LABEL.knot}：${h.k.ids.map((id) => ENEMIES_BY_ID[id]?.name ?? id).join('・')}`, `3 人とも開くと、3 人の吸う量 +${Math.round((B.link.knot?.drainPer ?? 0) * 100)}%（いつでも）`,
        knotOpen(p, h.k, B) ? '開いている' : `3 人とも、開いたノードが ${B.link.openNeed} 以上で開く（${names.join('・')}）`];
    }
    if (h.type === 'core') {
      const core = LINEAGE_CORES[h.lin];
      const lv = lineageCoreLevel(p, h.lin, B);
      const form = { name: formationName(h.lin) };
      return [`${ICON_LABEL.lineage}：${core.name}（${lv.level} / ${lv.max} 段）`, `${core.desc}（1 段ごとに +${Math.round(core.drainPer * 100)}%）`,
        lv.next ? `${LINEAGES[h.lin].name}の開いたノード ${lv.total}・次の段まで ${lv.next - lv.total}` : '最後の段まで開いた', ...(form ? [`${form.name}：まわり 8 マスに${LINEAGES[h.lin].name}が全員そろうと陣形`] : [])];
    }
    const sec = sectorOf(h.place.lineage);
    if (!h.place.id) return [`${sec.name}の、まだいない子${h.place.role === 'final' ? '（最終ボス）' : h.place.role === 'boss' ? `（${h.place.label ?? 'ボス'}）` : ''}`];
    const zoomHint = layerNow() === 1 ? '広げると、その子のウェブ' : null;
    if (isAllyPlace(h.place)) {
      const pr = progressOf(h.place);
      if (h.type === 'allyNode') {
        const node = allyNodeOf(h.place, h.key);
        const [b, i] = h.key.split(':');
        const A = allyDef(h.place);
        const got = allyOpen(p, h.place, B).has(h.key);
        return [`${placeName(h.place)}：「${node?.name ?? '？'}」${got ? '（開いた）' : ''}`, b === 'core' ? '中央（枝がぜんぶ伸びきると開く）' : `${A?.labels?.[b] ?? b}の ${Number(i) + 1} 段目`, node?.desc ?? ''];
      }
      return [`${placeName(h.place)}（${sec.name}）`, `開いたノード ${pr.open} / ${pr.total}`,
        h.place.kind === 'fallenAlly' ? 'さらわれた仲間が堕ちた姿。サキュバスに献上するたびに伸びる（祭壇では織り直せない）' : '誘惑に乗るたび・目の前で果てるたびに伸びる（祭壇では織り直せない）', zoomHint];
    }
    if (!isGirlPlace(h.place)) return [placeName(h.place)];
    if (h.type === 'web') {
      const v = views[h.place.id];
      const lapText = v?.lapsDone >= 1 ? (v.lapsDone >= v.lapMax ? `${v.lapMax} 周 回り終えた（極み）` : `${v.lap} 周目`) : null;
      return [`${placeName(h.place)}（${sec.name}）`, `開いたノード ${webOpenCount(p, h.place.id, B)} / ${WEB_NODE_TOTAL}`, lapText, zoomHint, ...(onOpenGirl ? [onOpenGirlHint] : [])];
    }
    const it = webNodeInfo(views[h.place.id], h.node, h.place.seed);
    return [`${placeName(h.place)}：${ICON_LABEL[it.icon]}「${it.node?.name ?? '？'}」${it.got ? '（開いた）' : ''}`, it.head, it.node?.desc ?? ''];
  }
  let onOpenGirlHint = '押すと図鑑を開く';
  function showTip(h, sx, sy) {
    const lines = tipLines(h);
    if (!lines) { tip.style.display = 'none'; return; }
    tip.replaceChildren(...lines.filter(Boolean).map((t, i) => el('div', t, i ? { color: '#d9c4e0' } : { fontWeight: 'bold', color: '#ffb9dc' })));
    tip.style.display = 'block';
    const w = container.clientWidth;
    tip.style.left = `${Math.max(0, Math.min(w - 310, sx + 14))}px`;
    tip.style.top = `${sy + 14}px`;
  }

  const local = (ev) => {   // 拡大した画面（zoom）の中でも、押した所と絵が合うように、絵の座標へ直す
    const r = canvas.getBoundingClientRect();
    const k = r.width / (canvas.clientWidth || r.width) || 1;
    return { x: (ev.clientX - r.left) / k, y: (ev.clientY - r.top) / k };
  };
  canvas.addEventListener('mousedown', (ev) => { const m = local(ev); drag = { x: m.x, y: m.y, cx: cam.x, cy: cam.y, moved: false }; canvas.style.cursor = 'grabbing'; });
  function onUp(ev) {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    canvas.style.cursor = 'grab';
    if (moved || !canvas.isConnected) return;
    const m = local(ev);
    const h = hitAt(m.x, m.y);
    if ((h?.type === 'web' || h?.type === 'node' || h?.type === 'allyNode') && h.place.id && onOpenGirl) onOpenGirl(h.place.id, h.place, layerNow());
  }
  window.addEventListener('mouseup', onUp);
  canvas.addEventListener('mousemove', (ev) => {
    const m = local(ev);
    if (drag) {
      if (Math.hypot(m.x - drag.x, m.y - drag.y) > 4) drag.moved = true;
      cam.x = drag.cx + (m.x - drag.x);
      cam.y = drag.cy + (m.y - drag.y);
      tip.style.display = 'none';
      render();
      return;
    }
    hover = hitAt(m.x, m.y);
    showTip(hover, m.x, m.y);
    render();
  });
  canvas.addEventListener('mouseleave', () => { hover = null; tip.style.display = 'none'; render(); });
  function zoomAt(sx, sy, k) {
    const nz = Math.max(0.03, Math.min(3, cam.z * k));
    cam.x = sx - ((sx - cam.x) * nz) / cam.z;
    cam.y = sy - ((sy - cam.y) * nz) / cam.z;
    cam.z = nz;
    hover = null;
    tip.style.display = 'none';
    render();
  }
  canvas.addEventListener('wheel', (ev) => { ev.preventDefault(); forced = 0; const m = local(ev); zoomAt(m.x, m.y, ev.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => render()) : null;
  ro?.observe(container);
  requestAnimationFrame(() => { if (focusId) focus(focusId); else fitAll(); render(); });
  // なめらかに寄る（1 層目で子を押したとき など）
  let flyTo = null;
  function flyFocus(id, z = 0.45) {
    forced = 0;
    const s = WEB_WORLD.places.find((x) => x.id === id);
    if (!s) return;
    const w = canvas.clientWidth || 800;
    const h = canvas.clientHeight || 600;
    flyTo = { from: { ...cam }, to: { z, x: w / 2 - s.x * z, y: h / 2 - s.y * z }, t0: performance.now() };
  }
  // 2026-12-11：大きく見えているウェブが少ないあいだは、動かす（糸を流れる光・ノードの脈・中央の紋。webDraw.js）。多いときは、止まった絵のまま
  let alive = true;
  let seen = false;
  const bornAt = performance.now();
  const anim = (now) => {
    if (!alive) return;
    if (canvas.isConnected) seen = true;
    else if (seen || now - bornAt > 5000) return;   // 画面から外された・5 秒たっても付かない（destroy が呼ばれなくても止まる）
    if (flyTo) {
      const u = Math.min(1, (now - flyTo.t0) / 450);
      const e = 1 - (1 - u) ** 3;
      // 倍率は掛け算でなめらかに、位置は画面の真ん中が子へ向かうように
      const z = flyTo.from.z * (flyTo.to.z / flyTo.from.z) ** e;
      const w = canvas.clientWidth || 800;
      const h = canvas.clientHeight || 600;
      const c0 = { x: (w / 2 - flyTo.from.x) / flyTo.from.z, y: (h / 2 - flyTo.from.y) / flyTo.from.z };
      const c1 = { x: (w / 2 - flyTo.to.x) / flyTo.to.z, y: (h / 2 - flyTo.to.y) / flyTo.to.z };
      const cx = c0.x + (c1.x - c0.x) * e;
      const cy = c0.y + (c1.y - c0.y) * e;
      cam.z = z; cam.x = w / 2 - cx * z; cam.y = h / 2 - cy * z;
      if (u >= 1) flyTo = null;
      render();
    } else if (!settled() && blend != null) render();   // 層が、だんだん変わっているあいだ
    else if (richShown > 0 && richShown <= 6 && !drag && performance.now() - lastAnim > 33) render();
    requestAnimationFrame(anim);
  };
  requestAnimationFrame(anim);
  return {
    render, fitAll: () => { flyTo = null; fitAll(); render(); }, focus: (id, z) => { flyTo = null; focus(id, z); render(); },
    flyFocus, layer: layerNow, showLayer: (n) => { forced = n; render(); },
    zoomBy: (k) => { forced = 0; zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, k); },
    setSelected: (id) => { selected = id; render(); },
    setClickHint: (t) => { onOpenGirlHint = t; },
    refresh: () => { loadViews(); render(); },
    destroy: () => { alive = false; window.removeEventListener('mouseup', onUp); ro?.disconnect(); },
    cam, W2S, canvas
  };
}

/** そのウェブの中で、点（世界の座標）にいちばん近いノード（外側のノードから選ぶ） */
function nearestNode(place, wx, wy, outerOnly = true) {
  const L = layoutFor(place.seed);
  let best = null;
  let bd = Infinity;
  for (const n of L.nodes) {
    if (outerOnly && !(n.kind === 'bridge' || n.i === 3)) continue;
    const d = Math.hypot(place.x + n.x - wx, place.y + n.y - wy);
    if (d < bd) { bd = d; best = n; }
  }
  return best ? { x: place.x + best.x, y: place.y + best.y } : { x: place.x, y: place.y };
}
