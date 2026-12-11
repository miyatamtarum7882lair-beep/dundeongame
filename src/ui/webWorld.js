// File: src/ui/webWorld.js
// スキルウェブの世界（全体図と、図鑑の切り抜き表示で共通）。すべての子のウェブを 1 枚の絵に並べる（docs/skill-web.md 2 章）
//   ・並びは battle/webWorldLayout.js（六角形の格子にすき間なく。系統は扇形にゆるく）
//   ・隣り合う子のウェブの間に「結び」（結ばれた輪）、3 人のすき間に「三つ結び」（三角）。系統の真ん中（かんむり）もすき間に
//   ・文字はカーソルを合わせたときだけ（ツールチップ）
//   createWebViewer：ドラッグで動かし、ホイールで拡大縮小できる表示。focusId で、その子を真ん中に（図鑑の切り抜き）
import { el } from './uiKit.js';
import { LINEAGES, LINEAGE_IDS, LINEAGE_CORES, formationSize, formationName } from '../data/lineages.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { treeView, webOpenCount, lineageCoreLevel, WEB_NODE_TOTAL, linkReadyOf } from '../battle/skillTree.js';
import { drawWeb, hitWebNode, webNodeInfo, layoutFor, drawIcon, ICON_LABEL } from './webDraw.js';
import { buildWorldLayout } from '../battle/webWorldLayout.js';

// 全体図の並べ方（2026-12-11 作り直し。battle/webWorldLayout.js）
//   ・ウェブは六角形の格子にすき間なく敷きつめる。系統は扇形にゆるくまとめる（厳密ではない）
//   ・隣り合う 2 人の間に「結び」（異なる系統どうしでも）。同じ系統なら系統の連携、WEB_LINKS の 2 人はその連携
//   ・3 人のすき間に「三つ結び」。系統の真ん中（かんむり）も、すき間の 1 つ
//   子を足す・消す：data/lineages.js の members を変えるだけ（並びも結びも、作り直される）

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

/** 世界の上の位置：子のウェブ・系統の真ん中・結び（隣り合う 2 人）・三つ結び（3 人のすき間） */
export function buildWebWorld() {
  const w = buildWorldLayout();
  const junctions = w.bonds.map((b) => ({
    kind: b.pair ? 'pairLink' : b.sameLineage ? 'lineageLink' : 'bond', lineage: b.sameLineage ? b.a.lineage : null,
    a: b.a, b: b.b, x: b.x, y: b.y, pair: b.pair, name: b.name,
    color: b.pair ? '#ff9fd0' : b.sameLineage ? null : '#ffc6e8'
  }));
  return { places: w.places, cores: w.cores, junctions, knots: w.knots, bounds: w.bounds };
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

/**
 * ドラッグ・拡大縮小できるウェブの表示を、container の中に作る
 * @param {{ save, B, container: HTMLElement, focusId?: string, zoom?: number, onOpenGirl?: (id) => void, footer?: HTMLElement }} o
 *   hide：{ 子のID: Set(ノードID) } まだ光らせないノード（冒険の終わりの演出）。overlay(g, { W2S, z, w, h })：上に重ねて描く
 */
export function createWebViewer({ save, B, container, focusId = null, zoom = null, onOpenGirl = null, hide = null, overlay = null }) {
  const p = save.persistent;
  const canvas = el('canvas', '', { position: 'absolute', inset: '0', width: '100%', height: '100%', cursor: 'grab', display: 'block' });
  const tip = el('div', '', { position: 'absolute', pointerEvents: 'none', display: 'none', maxWidth: '300px', padding: '8px 10px', borderRadius: '10px', background: 'rgba(18,12,24,.95)', border: '1px solid #ff6fb588', color: '#fff0f7', fontSize: '12px', lineHeight: '1.5', zIndex: '2', boxShadow: '0 0 12px rgba(255,79,163,.35)' });
  container.style.position = container.style.position || 'relative';
  container.style.overflow = 'hidden';
  container.append(canvas, tip);
  const views = {};
  for (const s of WEB_WORLD.places) if (s.id && ENEMIES_BY_ID[s.id]) views[s.id] = treeView(p, s.id, B);
  const cam = { x: 0, y: 0, z: 0.2 };
  let drag = null;
  let hover = null;
  let richShown = 0;   // いま大きく見えているウェブの数（動かすかどうか）
  const W2S = (x, y) => ({ x: x * cam.z + cam.x, y: y * cam.z + cam.y });
  const S2W = (x, y) => ({ x: (x - cam.x) / cam.z, y: (y - cam.y) / cam.z });

  function fitAll() {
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
    g.globalAlpha = alpha;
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

  function render() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#0b0810';
    g.fillRect(0, 0, w, h);
    const z = cam.z;
    // 系統の真ん中 → 子のウェブ、連携技 → 2 人のウェブ（細い糸）
    g.save();
    g.lineCap = 'round';
    for (const lin of LINEAGE_IDS) {
      const c = WEB_WORLD.cores[lin];
      const lv = lineageCoreLevel(p, lin, B);
      for (const s of WEB_WORLD.places.filter((x) => x.lineage === lin && Math.hypot(x.x - c.x, x.y - c.y) < 1900)) {   // 近くの子だけ（遠い子まで線を引くと、図を横切る）
        const tgt = nearestNode(s, c.x, c.y, false);
        const qa = W2S(c.x, c.y);
        const qb = W2S(tgt.x, tgt.y);
        g.strokeStyle = lv.level > 0 ? '#ff2a3d88' : 'rgba(255,255,255,0.13)';
        g.lineWidth = Math.max(1, 3 * z);
        g.beginPath(); g.moveTo(qa.x, qa.y); g.lineTo(qb.x, qb.y); g.stroke();
      }
    }
    for (const k of WEB_WORLD.knots) {
      for (const s of k.members) {
        const tgt = nearestNode(s, k.x, k.y);
        const qa = W2S(k.x, k.y);
        const qb = W2S(tgt.x, tgt.y);
        g.strokeStyle = 'rgba(255,255,255,0.08)';
        g.lineWidth = Math.max(0.8, 2 * z);
        g.beginPath(); g.moveTo(qa.x, qa.y); g.lineTo(qb.x, qb.y); g.stroke();
      }
    }
    for (const j of WEB_WORLD.junctions) {
      for (const s of [j.a, j.b]) {
        const tgt = nearestNode(s, j.x, j.y);
        const qa = W2S(j.x, j.y);
        const qb = W2S(tgt.x, tgt.y);
        g.strokeStyle = 'rgba(255,255,255,0.13)';
        g.lineWidth = Math.max(1, 3 * z);
        g.beginPath(); g.moveTo(qa.x, qa.y); g.lineTo(qb.x, qb.y); g.stroke();
      }
    }
    g.restore();
    // ウェブ
    richShown = 0;
    for (const s of WEB_WORLD.places) {
      const q = W2S(s.x, s.y);
      const pad = 440 * z + 30;
      if (q.x < -pad || q.y < -pad || q.x > w + pad || q.y > h + pad) continue;
      if (s.id && 455 * z >= 70) richShown += 1;
      const def = s.id ? ENEMIES_BY_ID[s.id] : null;
      drawWeb(g, def ? views[s.id] : null, { x: q.x, y: q.y, scale: z, ghost: !def, seed: s.seed, hover: hover?.type === 'node' && hover.place === s ? hover.node : null, hide: s.id ? hide?.[s.id] ?? null : null });
      const name = def ? def.name : '？？？';
      label(g, name, q.x, q.y - 450 * z, Math.max(8, Math.min(22, 46 * z)), def ? '#fff0f7' : '#6f6178', def ? 0.95 : 0.6);
    }
    // 連携技のノード（つなぎ目）
    for (const j of WEB_WORLD.junctions) {
      const q = W2S(j.x, j.y);
      const r = 26 * z;
      const open = junctionOpen(p, j, B);
      g.save();
      if (open) { g.shadowColor = '#ff2a3d'; g.shadowBlur = 16 * z; }
      g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2);
      g.fillStyle = open ? '#3a0d1c' : '#1b1521'; g.fill();
      g.shadowBlur = 0;
      g.lineWidth = Math.max(1, (open ? 3.5 : 2.5) * z);
      g.strokeStyle = hover?.type === 'junction' && hover.j === j ? '#ffffff' : open ? '#ff2a3d' : j.color ?? `${LINEAGES[j.lineage].color}aa`;
      g.setLineDash(open ? [] : [5 * z, 4 * z]);
      g.stroke();
      g.restore();
      if (r >= 4) drawIcon(g, 'link', q.x, q.y, r * 0.6, j.color ?? LINEAGES[j.lineage].color);
    }
    // 三つ結び（3 人のすき間）
    for (const k of WEB_WORLD.knots) {
      const q = W2S(k.x, k.y);
      const r = 20 * z;
      if (q.x < -r || q.y < -r || q.x > w + r || q.y > h + r) continue;
      const open = knotOpen(p, k, B);
      g.save();
      if (open) { g.shadowColor = '#ff2a3d'; g.shadowBlur = 12 * z; }
      g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2);
      g.fillStyle = open ? '#3a0d1c' : '#17121d'; g.fill();
      g.shadowBlur = 0;
      g.lineWidth = Math.max(1, (open ? 3 : 2) * z);
      g.strokeStyle = hover?.type === 'knot' && hover.k === k ? '#ffffff' : open ? '#ff2a3d' : 'rgba(255,198,232,0.45)';
      g.setLineDash(open ? [] : [4 * z, 4 * z]);
      g.stroke();
      g.restore();
      if (r >= 4) drawIcon(g, 'knot', q.x, q.y, r * 0.62, open ? '#ffd6ec' : '#c9a3c0');
    }
    // 系統の真ん中（かんむり）
    for (const lin of LINEAGE_IDS) {
      const c = WEB_WORLD.cores[lin];
      const q = W2S(c.x, c.y);
      const lv = lineageCoreLevel(p, lin, B);
      const r = 46 * z;
      g.save();
      if (lv.level > 0) { g.shadowColor = '#ff2a3d'; g.shadowBlur = 20 * z; }
      g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2);
      g.fillStyle = lv.level > 0 ? '#3a0d1c' : '#1b1521'; g.fill();
      g.lineWidth = Math.max(1.5, 4 * z);
      g.strokeStyle = hover?.type === 'core' && hover.lin === lin ? '#ffffff' : lv.level > 0 ? '#ff2a3d' : `${LINEAGES[lin].color}aa`;
      g.stroke();
      g.restore();
      if (r >= 4) drawIcon(g, 'lineage', q.x, q.y, r * 0.6, lv.level > 0 ? '#ffd36b' : LINEAGES[lin].color);
      label(g, LINEAGES[lin].name, q.x, q.y + r + Math.max(10, 30 * z), Math.max(10, Math.min(26, 60 * z)), LINEAGES[lin].color, 0.75);
    }
    overlay?.(g, { W2S, z, w, h });
  }

  // ---- カーソルの下にあるもの ----
  function hitAt(sx, sy) {
    const z = cam.z;
    for (const j of WEB_WORLD.junctions) { const q = W2S(j.x, j.y); if (Math.hypot(sx - q.x, sy - q.y) <= 32 * z + 4) return { type: 'junction', j }; }
    for (const k of WEB_WORLD.knots) { const q = W2S(k.x, k.y); if (Math.hypot(sx - q.x, sy - q.y) <= 24 * z + 4) return { type: 'knot', k }; }
    for (const lin of LINEAGE_IDS) { const c = WEB_WORLD.cores[lin]; const q = W2S(c.x, c.y); if (Math.hypot(sx - q.x, sy - q.y) <= 52 * z + 4) return { type: 'core', lin }; }
    const wpt = S2W(sx, sy);
    const place = WEB_WORLD.places.find((s) => Math.hypot(wpt.x - s.x, wpt.y - s.y) <= 430) ?? null;
    if (!place) return null;
    const q = W2S(place.x, place.y);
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
    const def = h.place.id ? ENEMIES_BY_ID[h.place.id] : null;
    if (!def) return [`${LINEAGES[h.place.lineage].name}の、まだいない子${h.place.role === 'final' ? '（最終ボス）' : h.place.role === 'boss' ? `（${h.place.label ?? 'ボス'}）` : ''}`];
    if (h.type === 'web') {
      const v = views[h.place.id];
      const lapText = v?.lapsDone >= 1 ? (v.lapsDone >= v.lapMax ? `${v.lapMax} 周 回り終えた（極み）` : `${v.lap} 周目`) : null;
      return [`${def.name}（${LINEAGES[h.place.lineage].name}）`, `開いたノード ${webOpenCount(p, h.place.id, B)} / ${WEB_NODE_TOTAL}`, lapText, ...(onOpenGirl ? ['押すと図鑑を開く'] : [])];
    }
    const it = webNodeInfo(views[h.place.id], h.node, h.place.seed);
    return [`${def.name}：${ICON_LABEL[it.icon]}「${it.node?.name ?? '？'}」${it.got ? '（開いた）' : ''}`, it.head, it.node?.desc ?? ''];
  }
  function showTip(h, sx, sy) {
    const lines = tipLines(h);
    if (!lines) { tip.style.display = 'none'; return; }
    tip.replaceChildren(...lines.filter(Boolean).map((t, i) => el('div', t, i ? { color: '#d9c4e0' } : { fontWeight: 'bold', color: '#ffb9dc' })));
    tip.style.display = 'block';
    const w = container.clientWidth;
    tip.style.left = `${Math.min(w - 310, sx + 14)}px`;
    tip.style.top = `${sy + 14}px`;
  }

  const local = (ev) => { const r = canvas.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  canvas.addEventListener('mousedown', (ev) => { const m = local(ev); drag = { x: m.x, y: m.y, cx: cam.x, cy: cam.y, moved: false }; canvas.style.cursor = 'grabbing'; });
  function onUp(ev) {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    canvas.style.cursor = 'grab';
    if (moved || !canvas.isConnected) return;
    const m = local(ev);
    const h = hitAt(m.x, m.y);
    if ((h?.type === 'web' || h?.type === 'node') && h.place.id && ENEMIES_BY_ID[h.place.id] && onOpenGirl) onOpenGirl(h.place.id);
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
    const nz = Math.max(0.05, Math.min(3, cam.z * k));
    cam.x = sx - ((sx - cam.x) * nz) / cam.z;
    cam.y = sy - ((sy - cam.y) * nz) / cam.z;
    cam.z = nz;
    render();
  }
  canvas.addEventListener('wheel', (ev) => { ev.preventDefault(); const m = local(ev); zoomAt(m.x, m.y, ev.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => render()) : null;
  ro?.observe(container);
  requestAnimationFrame(() => { if (focusId) focus(focusId); else fitAll(); render(); });
  // 2026-12-11：大きく見えているウェブが少ないあいだは、動かす（糸を流れる光・ノードの脈・中央の紋。webDraw.js）。多いときは、止まった絵のまま
  let alive = true;
  let lastAnim = 0;
  let seen = false;
  const bornAt = performance.now();
  const anim = (now) => {
    if (!alive) return;
    if (canvas.isConnected) seen = true;
    else if (seen || now - bornAt > 5000) return;   // 画面から外された・5 秒たっても付かない（destroy が呼ばれなくても止まる）
    if (richShown > 0 && richShown <= 6 && !drag && now - lastAnim > 33) { lastAnim = now; render(); }
    requestAnimationFrame(anim);
  };
  requestAnimationFrame(anim);
  return {
    render, fitAll: () => { fitAll(); render(); }, focus: (id, z) => { focus(id, z); render(); },
    zoomBy: (k) => zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, k),
    destroy: () => { alive = false; window.removeEventListener('mouseup', onUp); ro?.disconnect(); },
    cam, W2S, canvas
  };
}
