// File: src/ui/heroWebView.js
// 拠点で、今の能力と失った相手を調べる。表と盤のどちらを選んでも同じノードを示す。
import { el, button, closeButton, helpTip, fitBar, uiScaleOf } from './uiKit.js';
import { registerWorldCover } from './worldCover.js';
import { drawWeb, hitWebNode, drawIcon } from './webDraw.js';
import { webNodeInfo, heroLayout } from '../data/webLayout.js';
import { HERO_SEED, heroWebView, heroNodeDef, heroNodeColor } from '../battle/heroWeb.js';
import { HERO_IDS, heroRing } from '../data/heroNodes.js';
import { HERO_CATS } from '../data/heroWeb.js';
import { skillEffect } from '../data/runSkills.js';
import { B } from '../data/balance.js';

export function openHeroWeb({ save, onClose, playSE = () => {}, onFall = null }) {
  const p = save.persistent;
  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '1000', display: 'flex', flexDirection: 'column', background: 'radial-gradient(ellipse at center, #141a3a 0%, #07080f 75%)', color: '#fff', fontSize: '14px' });
  // 上に所持数と操作、下に色の見方を固定する。
  const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '18px', padding: '10px 16px', borderBottom: '1px solid #ffcf5a55', background: '#17110a', whiteSpace: 'nowrap' });
  const countLabel = el('div', '', { fontSize: '14px', color: '#e6d8ea' });
  const rareLabel = el('div', '', { fontSize: '14px', color: '#e6d8ea' });
  const tools = el('div', '', { display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto' });
  top.append(el('div', '勇者のウェブ', { fontSize: '22px', fontWeight: 'bold', color: '#ffd36b' }), countLabel, rareLabel, tools);
  const foot = el('div', '', { display: 'flex', alignItems: 'center', gap: '18px', padding: '8px 16px', minHeight: '38px', boxSizing: 'border-box', borderTop: '1px solid #ffffff14' });
  const msg = el('div', '', { flex: '1', minWidth: '0', textAlign: 'right', color: '#ffd6ec', fontSize: '14px' });
  const legend = el('div', '', { display: 'flex', gap: '12px', fontSize: '13px', whiteSpace: 'nowrap' });
  // 色分け（2026-12-16）：効き目の種類ごとの宝石の色
  for (const c of Object.values(HERO_CATS)) if (c.label !== '勇者の力') legend.append(el('span', `◆ ${c.label}`, { color: c.color }));
  foot.append(legend, msg);
  const mk = (label, fn) => { const b = button(label, fn, { small: true }); tools.append(b); return b; };
  root.append(top);
  const wrap = el('div', '', { flex: '1', position: 'relative', overflow: 'hidden' });
  const canvas = el('canvas', '', { position: 'absolute', inset: '0', width: '100%', height: '100%', cursor: 'grab' });
  const tip = el('div', '', { position: 'absolute', pointerEvents: 'none', display: 'none', maxWidth: '320px', padding: '8px 10px', borderRadius: '10px', background: 'rgba(18,12,24,.95)', border: '1px solid #9fe3ff88', color: '#fff0f7', fontSize: '12px', lineHeight: '1.5' });
  wrap.append(canvas, tip);
  const body = el('div', '', { flex: '1', display: 'flex', minHeight: '0' });
  const side = el('div', '', { display: 'flex', flexDirection: 'column', width: 'min(32vw, 346px)', padding: '15px', background: '#1a1527da', borderLeft: '1px solid #ffd36b33' });
  const detail = el('div', '', { minHeight: '105px', lineHeight: '1.55', fontSize: '14px' });
  const tabs = el('div', '', { display: 'flex', gap: '8px', padding: '10px 0' });
  const list = el('div', '', { flex: '1', overflowY: 'auto', scrollbarWidth: 'thin' });
  side.append(detail, tabs, list);
  body.append(wrap, side);
  root.append(body);
  root.append(foot);
  document.body.append(root);
  registerWorldCover(root);   // 透けない・画面いっぱい：下のマップを描かない（2026-12-19）

  const cam = { x: 0, y: 0, z: 1 };
  let hover = null;
  let drag = null;
  const view = heroWebView(p, { run: save.currentRun?.entryHero ? save.currentRun : null });
  const layout = heroLayout(view.stars);
  const ids = [...HERO_IDS, ...view.stars.map((s) => s.id)].sort((a,b) => heroRing(a) - heroRing(b));
  let missing = view.lostCount > 0;
  let selected = null;
  countLabel.textContent = `能力　${HERO_IDS.length - view.lostCount} / ${HERO_IDS.length}`;
  rareLabel.textContent = `レアスキル　${view.rares.filter((x) => x.got).length} / ${view.rares.length}`;
  msg.textContent = '失った力は僧侶ちゃんかちからもどし薬で戻せる';
  const fit = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    // 外の星も含めて、表示領域に収める。
    const ns = layout.nodes;
    const R = layout.radius + 32;   // 外周の金の輪も、切れずに入る（2026-12-24）
    const x0 = Math.min(-R, ...ns.map((n) => n.x - 50)), x1 = Math.max(R, ...ns.map((n) => n.x + 50));
    const y0 = Math.min(-R, ...ns.map((n) => n.y - 50)), y1 = Math.max(R, ...ns.map((n) => n.y + 50));
    cam.z = Math.min(w / (x1 - x0), h / (y1 - y0));
    cam.x = w / 2 - ((x0 + x1) / 2) * cam.z;
    cam.y = h / 2 - ((y0 + y1) / 2) * cam.z;
  };

  function render() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    drawWeb(g, view, { x: cam.x, y: cam.y, scale: cam.z, seed: HERO_SEED, hover: hover ?? selected });
  }

  function stateOf(id) {
    if (id.startsWith('s:')) return heroNodeDef(id).trait ? '常時スキル' : 'Lv' + save.currentRun.runSkills[id.slice(2)];
    if (p.heroWebHeld?.[id]) return '下の段を失っている';
    if (view.items[id]?.got) return '所持';
    const loss = p.heroWebLost?.[id];
    return loss?.by ? loss.by + 'に奪われた' : loss?.mode === 'spill' && save.currentRun?.entryHero ? '床にこぼれた' : '失った';
  }
  function tipFor(id) {
    if (id === 'c') return ['勇者の力', '外の輪から順に失う', '最後まで残るのは芯の 3 つ'];
    const it = webNodeInfo(view, id, HERO_SEED);
    if (!it) return null;
    const def = heroNodeDef(id);
    const desc = id.startsWith('s:') ? skillEffect(def, B, it.node.level) : def.desc;
    return [it.node.name, it.head, desc ?? '', stateOf(id)];
  }
  function showDetail(id) {
    const [title, ring, desc, state] = tipFor(id);
    detail.replaceChildren(el('div', ring + (state ? '　' + state : ''), { color: '#e5c5db', fontSize: '13px' }),
      el('div', title, { color: heroNodeColor(id), fontSize: '20px', fontWeight: 'bold' }), el('div', desc));
  }
  function showList() {
    const visible = ids.filter((id) => Boolean(view.items[id]?.lost) === missing);
    tabs.replaceChildren(...[false, true].map((lost) => button(lost ? `失った力　${view.lostCount}` : '持っている力', () => {
      missing = lost;
      showList();
    }, { small: true, color: missing === lost ? '#ffd36b' : undefined })));
    list.replaceChildren();
    list.scrollTop = 0;
    if (!visible.length) list.append(el('div', missing ? '失った力は無い' : '力が残っていない', { padding: '18px', color: '#d6c7df' }));
    for (const id of visible) {
      const n = layout.byId[id];
      const color = heroNodeColor(id);
      const row = el('button', '', { display: 'flex', alignItems: 'center', gap: '9px', width: '100%', background: 'transparent', border: 'none', borderBottom: '1px solid #ffffff14', cursor: 'pointer', padding: '8px 4px', textAlign: 'left', fontSize: '14px', color: '#fff7fb' });
      const icon = el('canvas', '', { width: '24px', height: '24px' });
      icon.width = icon.height = 48;
      drawIcon(icon.getContext('2d'), heroNodeDef(id).icon ?? 'skill', 24, 24, 20, color);
      const labels = el('div', '');
      labels.append(el('div', heroNodeDef(id).name + (n.kind === 'star' ? '　' + stateOf(id) : '')));
      if (missing) labels.append(el('div', stateOf(id), { color: '#eeaace', fontSize: '12px' }));
      row.append(icon, labels, el('span', n.kind === 'star' ? '★' : n.ring === 1 ? '芯' : `${n.ring} の輪`, { marginLeft: 'auto', color }));
      row.onclick = () => { selected = id; hover = null; showDetail(id); fit(); render(); playSE('tick'); };
      list.append(row);
    }
    selected = visible[0] ?? 'c';
    showDetail(selected);
    render();
  }
  function showTip(id, sx, sy) {
    const lines = id ? tipFor(id) : null;
    if (!lines) { tip.style.display = 'none'; return; }
    const cc = HERO_CATS[heroNodeDef(id)?.cat]?.color ?? '#ffb9dc';
    tip.style.borderColor = `${cc}aa`;
    tip.replaceChildren(...lines.map((t, i) => el('div', t, i === 0 ? { fontWeight: 'bold', color: cc } : i === 3 ? { color: '#9fe3ff', marginTop: '2px' } : { color: '#d9c4e0' })));
    tip.style.display = 'block';
    tip.style.left = `${Math.min(wrap.clientWidth - 330, sx + 14)}px`;
    tip.style.top = `${Math.max(0, Math.min(sy + 14, wrap.clientHeight - tip.offsetHeight - 5))}px`;
  }

  const local = (ev) => { const r = canvas.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top }; };
  canvas.addEventListener('mousedown', (ev) => { const m = local(ev); drag = { x: m.x, y: m.y, cx: cam.x, cy: cam.y, moved: false }; canvas.style.cursor = 'grabbing'; });
  function onUp(ev) {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    canvas.style.cursor = 'grab';
    if (moved || !root.isConnected) return;
    const m = local(ev);
    const id = hitWebNode(m.x, m.y, { x: cam.x, y: cam.y, scale: cam.z, seed: HERO_SEED, layout });
    if (!id) return;
    selected = id;
    showDetail(id);
    playSE('tick');
    render();
    showTip(id, m.x, m.y);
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
    hover = hitWebNode(m.x, m.y, { x: cam.x, y: cam.y, scale: cam.z, seed: HERO_SEED, layout });
    showTip(hover, m.x, m.y);
    render();
  });
  canvas.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const m = local(ev);
    const nz = Math.max(0.09, Math.min(3, cam.z * (ev.deltaY < 0 ? 1.15 : 1 / 1.15)));
    cam.x = m.x - ((m.x - cam.x) * nz) / cam.z;
    cam.y = m.y - ((m.y - cam.y) * nz) / cam.z;
    cam.z = nz;
    render();
  }, { passive: false });
  mk('全体を見る', () => { fit(); render(); });
  if (onFall) mk('堕ち度の効果', () => { close(); onFall(); });
  tools.append(helpTip([
    '外の輪から順に失う。星は今回の冒険で覚えたスキル。',
    '気になる能力を選ぶと、効果と奪った相手が分かる。',
    'ドラッグで移動、ホイールで拡大。'
  ].join('\n\n'), { label: '勇者のウェブの見方', width: 420 }));
  const cb = closeButton(() => { close(); onClose?.(); });
  cb.style.marginLeft = '8px';
  tools.append(cb);
  const onKey = (ev) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();   // ゲームの操作まで届くと、閉じたあとに、ポーズが開いてしまう
    close();
    onClose?.();
  };
  const onResize = () => { fit(); render(); };
  function close() {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('mouseup', onUp);
    window.removeEventListener('resize', onResize);
    root.remove();
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);
  showList();
  fitBar(top, uiScaleOf(save));
  fitBar(foot, uiScaleOf(save));
  requestAnimationFrame(() => { fit(); render(); });
  return { close };
}
