// File: src/ui/webWorld.js
// スキルウェブの世界（全体図と、図鑑の切り抜き表示で共通）。41 人のウェブを 1 枚の絵に並べる（docs/skill-web.md 2 章）
//   ・系統はかたまりで、真ん中に系統全体を強くするノード（かんむり）。子のウェブは、そのまわりに少しずつずれて並ぶ
//   ・隣り合う子のウェブのつなぎ目に、連携技のノード（結ばれた輪）。異なる系統どうしの連携も、隣り合わせて置く
//     （シーフちゃん × キス小悪魔の「前後挟み撃ち」）
//   ・文字はカーソルを合わせたときだけ（ツールチップ）
//   createWebViewer：ドラッグで動かし、ホイールで拡大縮小できる表示。focusId で、その子を真ん中に（図鑑の切り抜き）
import { el } from './uiKit.js';
import { WEB_SLOTS, LINEAGES, LINEAGE_IDS, LINEAGE_CORES, WEB_LINKS } from '../data/lineages.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { treeView, webOpenCount, lineageCoreLevel, WEB_NODE_TOTAL, linkReadyOf } from '../battle/skillTree.js';
import { drawWeb, hitWebNode, webNodeInfo, layoutFor, drawIcon, seeded, ICON_LABEL } from './webDraw.js';

// 系統のかたまりの真ん中（世界の座標）と、最初の子の向き（度）。キス小悪魔（小悪魔の 1 人目）とシーフちゃん（シーフの 1 人目）は向かい合う
const CLUSTERS = {
  maid: { x: -700, y: 0, start: -90 },
  imp: { x: 3000, y: 0, start: 0 },
  thief: { x: 6050, y: 150, start: 180 },
  gal: { x: 200, y: 3250, start: -45 },
  succubus: { x: 3300, y: 3000, start: -60 },
  onee: { x: 6200, y: 3250, start: -100 },
  fallen: { x: -350, y: 6300, start: -30 },
  idol: { x: 2950, y: 6150, start: -80 },
  bunny: { x: 6000, y: 6450, start: -90 }
};
const RADIUS = { 6: 1120, 4: 960, 3: 900 };

/** 世界の上の位置：子のウェブ・系統の真ん中・連携技のノード */
export const WEB_WORLD = (() => {
  const places = WEB_SLOTS.map((s) => {
    const c = CLUSTERS[s.lineage];
    const n = LINEAGES[s.lineage].count;
    const seed = s.id ?? `${s.lineage}${s.n}`;
    const a = ((c.start + (360 / n) * s.n + (seeded(seed, 'ang') - 0.5) * 18) * Math.PI) / 180;
    const r = RADIUS[n] + (seeded(seed, 'rad') - 0.5) * 140;
    return { ...s, seed, x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
  });
  const cores = Object.fromEntries(LINEAGE_IDS.map((lin) => [lin, { lineage: lin, x: CLUSTERS[lin].x, y: CLUSTERS[lin].y }]));
  // 連携技のノード：同じ系統の隣り合う子どうし（輪になる）と、異なる系統の 2 人
  const junctions = [];
  for (const lin of LINEAGE_IDS) {
    const ms = places.filter((p) => p.lineage === lin);
    for (let k = 0; k < ms.length; k++) {
      const a = ms[k];
      const b = ms[(k + 1) % ms.length];
      if (ms.length < 3 && k) break;
      const form = Math.min(8, LINEAGES[lin].count);
      junctions.push({ kind: 'lineageLink', lineage: lin, a, b, name: `${LINEAGES[lin].name}の連携`, desc: `主人公のまわり 8 マスに${LINEAGES[lin].name}が 2 人以上いると連携（吸う量が増える）。${form} 人そろうと陣形` });
    }
  }
  for (const link of WEB_LINKS.filter((l) => l.kind === 'pair')) {
    const a = places.find((p) => p.id === link.a);
    const b = places.find((p) => p.id === link.b);
    if (a && b) junctions.push({ kind: 'pairLink', a, b, name: `「${link.name}」`, desc: `${ENEMIES_BY_ID[a.id]?.name ?? ''}と${ENEMIES_BY_ID[b.id]?.name ?? ''}が、主人公をはさんで向かい合うと発動（2 人の吸う量が増え、拘束しやすくなる）`, color: '#ff9fd0' });
  }
  for (const j of junctions) {
    const jit = (seeded(`${j.a.seed}|${j.b.seed}`, 'j') - 0.5) * 120;
    j.x = (j.a.x + j.b.x) / 2 + jit;
    j.y = (j.a.y + j.b.y) / 2 - jit * 0.6;
  }
  const xs = places.map((p) => p.x);
  const ys = places.map((p) => p.y);
  const bounds = { minX: Math.min(...xs) - 600, maxX: Math.max(...xs) + 600, minY: Math.min(...ys) - 650, maxY: Math.max(...ys) + 600 };
  return { places, cores, junctions, bounds };
})();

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
 */
export function createWebViewer({ save, B, container, focusId = null, zoom = null, onOpenGirl = null }) {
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
      for (const s of WEB_WORLD.places.filter((x) => x.lineage === lin)) {
        const tgt = nearestNode(s, c.x, c.y, false);
        const qa = W2S(c.x, c.y);
        const qb = W2S(tgt.x, tgt.y);
        g.strokeStyle = lv.level > 0 ? '#ff2a3d88' : 'rgba(255,255,255,0.13)';
        g.lineWidth = Math.max(1, 3 * z);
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
    for (const s of WEB_WORLD.places) {
      const q = W2S(s.x, s.y);
      const pad = 440 * z + 30;
      if (q.x < -pad || q.y < -pad || q.x > w + pad || q.y > h + pad) continue;
      const def = s.id ? ENEMIES_BY_ID[s.id] : null;
      drawWeb(g, def ? views[s.id] : null, { x: q.x, y: q.y, scale: z, ghost: !def, seed: s.seed, hover: hover?.type === 'node' && hover.place === s ? hover.node : null });
      const name = def ? def.name : '？？？';
      label(g, name, q.x, q.y - 450 * z, Math.max(10, Math.min(22, 46 * z)), def ? '#fff0f7' : '#6f6178', def ? 0.95 : 0.6);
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
  }

  // ---- カーソルの下にあるもの ----
  function hitAt(sx, sy) {
    const z = cam.z;
    for (const j of WEB_WORLD.junctions) { const q = W2S(j.x, j.y); if (Math.hypot(sx - q.x, sy - q.y) <= 32 * z + 4) return { type: 'junction', j }; }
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
      return [`${ICON_LABEL.link}：${h.j.name}`, h.j.desc,
        junctionOpen(p, h.j, B) ? '開いている（戦闘で発動する）' : `開いたノードが ${B.link.openNeed} 以上の子だけ加われる（${names.join('・') || 'まだいない子'}）`];
    }
    if (h.type === 'core') {
      const core = LINEAGE_CORES[h.lin];
      const lv = lineageCoreLevel(p, h.lin, B);
      const form = WEB_LINKS.find((l) => l.lineage === h.lin);
      return [`${ICON_LABEL.lineage}：${core.name}（${lv.level} / ${lv.max} 段）`, `${core.desc}（1 段ごとに +${Math.round(core.drainPer * 100)}%）`,
        lv.next ? `${LINEAGES[h.lin].name}の開いたノード ${lv.total}・次の段まで ${lv.next - lv.total}` : '最後の段まで開いた', ...(form ? [`${form.name}：まわり 8 マスに${LINEAGES[h.lin].name}が全員そろうと陣形`] : [])];
    }
    const def = h.place.id ? ENEMIES_BY_ID[h.place.id] : null;
    if (!def) return [`${LINEAGES[h.place.lineage].name}の、まだいない子${h.place.role === 'final' ? '（最終ボス）' : h.place.role === 'boss' ? `（${LINEAGES[h.place.lineage].boss}）` : ''}`];
    if (h.type === 'web') return [`${def.name}（${LINEAGES[h.place.lineage].name}）`, `開いたノード ${webOpenCount(p, h.place.id, B)} / ${WEB_NODE_TOTAL}`, ...(onOpenGirl ? ['押すと図鑑を開く'] : [])];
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
  return {
    render, fitAll: () => { fitAll(); render(); }, focus: (id, z) => { focus(id, z); render(); },
    zoomBy: (k) => zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, k),
    destroy: () => { window.removeEventListener('mouseup', onUp); ro?.disconnect(); },
    cam
  };
}
