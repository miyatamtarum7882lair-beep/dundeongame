// File: src/ui/heroWebView.js
// 拠点の「雪辱の祭壇」：プレイヤー（勇者）のスキルウェブ（battle/heroWeb.js）。
//   中央の「勇者の力の解放」から、糸をたどって開いていく。開けるノードは金色の輪。押すと、雪辱ポイントを払って開く
//   カーソルを合わせると、名前・効果・値段。ドラッグで動かし、ホイールで拡大縮小
import { el } from './uiKit.js';
import { registerWorldCover } from './worldCover.js';
import { drawWeb, hitWebNode, webNodeInfo, layoutFor, nodeRadius, drawIcon, ICON_LABEL } from './webDraw.js';
import { HERO_SEED, heroWebView, heroNodeCost, heroNodeAvailable, heroNodeOwned, buyHeroNode, heroOpenCount, heroNodeDef, pressRareNode, heroLapNow, heroLapsDone, heroNodeLap, heroLapDesc, heroLapReward, autoBuyHeroWeb } from '../battle/heroWeb.js';
import { RARE_SKILLS } from '../data/rareSkills.js';
import { HERO_CATS } from '../data/heroWeb.js';

export function openHeroWeb({ save, B, onClose, onChange = () => {}, playSE = () => {}, onOldMenu = null }) {
  const p = save.persistent;
  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '1000', display: 'flex', flexDirection: 'column', background: 'radial-gradient(ellipse at center, #141a3a 0%, #07080f 75%)', color: '#fff', fontSize: '14px' });
  const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '14px', padding: '10px 16px', borderBottom: '2px solid #ffcf5a88', background: 'linear-gradient(#2a1e0a, #120c06)', flexWrap: 'wrap' });
  const rpLabel = el('div', '', { fontSize: '18px', fontWeight: 'bold', color: '#9fe3ff' });
  const countLabel = el('div', '', { fontSize: '13px', color: '#d9c4e0' });
  const rareLabel = el('div', '', { fontSize: '13px', color: '#7ff0ff', fontWeight: 'bold' });
  const msg = el('div', '', { color: '#ffd6ec', fontSize: '13px' });
  top.append(el('div', '雪辱の祭壇　勇者のスキルウェブ', { fontSize: '22px', fontWeight: 'bold', color: '#ffd36b', textShadow: '0 0 8px #ffb30066' }), rpLabel, countLabel, rareLabel, msg);
  const legend = el('div', '', { display: 'flex', gap: '10px', fontSize: '12px' });
  // 色分け（2026-12-16）：効き目の種類ごとの宝石の色
  for (const c of Object.values(HERO_CATS)) if (c.label !== '勇者の力') legend.append(el('span', `◆ ${c.label}`, { color: c.color }));
  top.append(legend, el('div', '', { flex: '1' }));
  const mk = (label, fn) => {
    const b = el('button', label, { padding: '6px 12px', borderRadius: '10px', border: '1px solid #6b5a75', background: '#2a2030', color: '#fff', cursor: 'pointer', font: 'inherit' });
    b.addEventListener('click', fn);
    top.append(b);
  };
  root.append(top);
  const wrap = el('div', '', { flex: '1', position: 'relative', overflow: 'hidden' });
  const canvas = el('canvas', '', { position: 'absolute', inset: '0', width: '100%', height: '100%', cursor: 'grab' });
  const tip = el('div', '', { position: 'absolute', pointerEvents: 'none', display: 'none', maxWidth: '320px', padding: '8px 10px', borderRadius: '10px', background: 'rgba(18,12,24,.95)', border: '1px solid #9fe3ff88', color: '#fff0f7', fontSize: '12px', lineHeight: '1.5' });
  wrap.append(canvas, tip);
  root.append(wrap);
  root.append(el('div', '中央の紋章「勇者の力の解放」から、糸をたどって開いていく（開けるノードは金色の輪）。宝石の色は効き目の種類（上の色分け）。五角形は必殺のノード。六角形はレアスキル（冒険に持っていけるのは 1 つ。開いたものを押すと持ち替え）。外周の先は深層：八角形の要石と、隣のゾーンへ渡る深層の橋（ひし形）。押すと開く・カーソルを合わせると説明・ドラッグで動かす・ホイールで拡大縮小', { padding: '6px 16px', color: '#9c8aa3', fontSize: '12px', borderTop: '1px solid #ffffff14' }));
  document.body.append(root);
  registerWorldCover(root);   // 透けない・画面いっぱい：下のマップを描かない（2026-12-19）

  const cam = { x: 0, y: 0, z: 1 };
  let hover = null;
  let drag = null;
  let view = heroWebView(p);
  const fit = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    // 2026-12-07：深層の分、ノードの四角に合わせる（ウェブは縦に長い）
    const ns = layoutFor(HERO_SEED).nodes;
    const x0 = Math.min(...ns.map((n) => n.x)) - 50, x1 = Math.max(...ns.map((n) => n.x)) + 50;
    const y0 = Math.min(...ns.map((n) => n.y)) - 50, y1 = Math.max(...ns.map((n) => n.y)) + 50;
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
    rpLabel.textContent = `雪辱ポイント ${p.rp ?? 0}`;
    const done = heroLapsDone(p);
    const lapMax = B.heroWebLaps?.max ?? 1;
    const rw = heroLapReward(p);
    countLabel.textContent = `${done >= lapMax ? `${lapMax} 周 回り終えた` : `${heroLapNow(p)} 周目`}　開いたノード ${heroOpenCount(p)} / ${layoutFor(HERO_SEED).nodes.length}${rw ? `　ごほうび「${rw.name}」` : ''}`;
    countLabel.style.color = view.lapColor ?? '#d9c4e0';
    const opened = Object.keys(RARE_SKILLS).filter((rid) => p.rareSkills?.[rid]).length;
    rareLabel.textContent = `開いたレアスキル ${opened} / ${Object.keys(RARE_SKILLS).length}（冒険の中の金の宝箱から出る。持てるのは 1 回の冒険で 1 つ）`;
    drawWeb(g, view, { x: cam.x, y: cam.y, scale: cam.z, seed: HERO_SEED, hover });
    const L = layoutFor(HERO_SEED);
    // 黒い粘液の子に吸われた穴（負けの証。2026-11-27）：黒く染まり、紫のふちから粘液が垂れる
    for (const id of new Set(p.gooLost ?? [])) {
      const n = L.byId[id];
      if (!n || heroNodeOwned(p, id)) continue;
      const cx = cam.x + n.x * cam.z;
      const cy = cam.y + n.y * cam.z;
      const r = (nodeRadius(n.kind) + 4) * cam.z;
      g.save();
      const grad = g.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.3);
      grad.addColorStop(0, 'rgba(8,0,12,0.95)');
      grad.addColorStop(0.7, 'rgba(30,8,40,0.85)');
      grad.addColorStop(1, 'rgba(138,106,158,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, r * 1.3, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#8a6a9e';
      g.lineWidth = Math.max(1.5, 2.5 * cam.z);
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = 'rgba(20,6,28,0.9)';
      for (const k of [-0.5, 0.1, 0.6]) {
        g.beginPath();
        g.ellipse(cx + k * r, cy + r * (0.9 + 0.3 * Math.abs(k)), r * 0.12, r * 0.28, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }
    // 開けるノード：金色の輪（雪辱ポイントが足りなければ、うすく）
    for (const n of L.nodes) {
      if (!heroNodeAvailable(p, n.id).ok) continue;
      const enough = (p.rp ?? 0) >= heroNodeCost(p, n.id);
      g.save();
      g.strokeStyle = enough ? '#ffd36b' : '#ffd36b55';
      g.lineWidth = Math.max(1.5, 3 * cam.z);
      g.setLineDash(enough ? [] : [5, 4]);
      g.beginPath();
      g.arc(cam.x + n.x * cam.z, cam.y + n.y * cam.z, (nodeRadius(n.kind) + 9) * cam.z, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
  }

  function tipFor(id) {
    const it = webNodeInfo(view, id, HERO_SEED);
    const def = heroNodeDef(id);
    if (!it || !def) return null;
    const owned = heroNodeOwned(p, id);
    const av = heroNodeAvailable(p, id);
    const cost = heroNodeCost(p, id);
    const rare = id.startsWith('r:');
    const state = rare && owned
      ? '開いている（冒険の中の、金の宝箱から出る）'
      : id === 'c'
      ? (av.ok ? `次の 1 段：${cost} ポイント${(p.rp ?? 0) < cost ? '（足りない）' : '（押すと開く）'}` : av.reason)
      : av.ok ? `${av.lap ? `${av.lap} 周目：` : ''}${cost} ポイントで開ける${(p.rp ?? 0) < cost ? '（足りない）' : '（押すと開く）'}` : owned && !av.lap && heroLapNow(p) < 2 ? '開いている' : av.reason;
    const lost = (p.gooLost ?? []).includes(id) && !owned ? '【黒く染まった穴】黒い粘液の子に吸われた（負けの証）' : null;
    // 周回：2 周目・3 周目で開くと、何が上乗せされるか
    const lapLine = !rare && id !== 'c' && heroLapNow(p) >= 2 ? `　【${Math.max(2, Math.min(heroLapNow(p), heroNodeLap(p, id) + 1))} 周目】${heroLapDesc(id)}` : '';
    const centerLine = id === 'c' ? Object.entries(B.heroWebLaps?.rewards ?? {}).map(([k, r]) => `　【${k} 周 回り終えると】「${r.name}」${r.desc}`).join('') : '';
    const cat = HERO_CATS[def.cat];
    return [`${cat ? `◆${cat.label}　` : ''}${ICON_LABEL[it.icon] ?? ''}「${it.node?.name ?? def.name}」${heroNodeLap(p, id) >= 2 ? `（${heroNodeLap(p, id)} 周目）` : ''}`, it.head, `${def.desc}${lapLine}${centerLine}`, lost ?? state];
  }
  function showTip(id, sx, sy) {
    const lines = id ? tipFor(id) : null;
    if (!lines) { tip.style.display = 'none'; return; }
    const cc = HERO_CATS[heroNodeDef(id)?.cat]?.color ?? '#ffb9dc';
    tip.style.borderColor = `${cc}aa`;
    tip.replaceChildren(...lines.map((t, i) => el('div', t, i === 0 ? { fontWeight: 'bold', color: cc } : i === 3 ? { color: '#9fe3ff', marginTop: '2px' } : { color: '#d9c4e0' })));
    tip.style.display = 'block';
    tip.style.left = `${Math.min(wrap.clientWidth - 330, sx + 14)}px`;
    tip.style.top = `${sy + 14}px`;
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
    const id = hitWebNode(m.x, m.y, { x: cam.x, y: cam.y, scale: cam.z, seed: HERO_SEED });
    if (!id) return;
    const def = heroNodeDef(id);
    const wasOwned = heroNodeOwned(p, id);
    const res = id.startsWith('r:') ? pressRareNode(p, id) : buyHeroNode(p, id);
    msg.textContent = !res.ok ? res.message
      : id.startsWith('r:') && wasOwned ? (res.equipped ? `「${def.name}」を持っていく` : `「${def.name}」を外した`)
        : `「${def.name}」を${res.lap ? `${res.lap} 周目まで` : ''}開いた（−${res.cost}）${res.lapDone ? `　${res.lapDone} 周目を回り終えた！${res.reward ? `ごほうび「${res.reward.name}」：${res.reward.desc}` : ''}` : ''}`;
    playSE(res.ok ? 'holyChime' : 'tick');
    if (res.ok) { view = heroWebView(p); onChange(); }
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
    hover = hitWebNode(m.x, m.y, { x: cam.x, y: cam.y, scale: cam.z, seed: HERO_SEED });
    showTip(hover, m.x, m.y);
    render();
  });
  canvas.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const m = local(ev);
    const nz = Math.max(0.3, Math.min(3, cam.z * (ev.deltaY < 0 ? 1.15 : 1 / 1.15)));
    cam.x = m.x - ((m.x - cam.x) * nz) / cam.z;
    cam.y = m.y - ((m.y - cam.y) * nz) / cam.z;
    cam.z = nz;
    render();
  }, { passive: false });
  // 自動振り分け（2026-11-29）：1 回目の押しで予定を見せ、もう一度押すと開く（ノード → レアスキル → 中央の順。安いものから）
  let autoPlan = null;
  mk('自動で振り分け', () => {
    const plan = autoBuyHeroWeb(p, { dryRun: true });
    if (!plan.ids.length) { autoPlan = null; msg.textContent = '開けるものが無い（雪辱ポイントが足りない）'; playSE('tick'); render(); return; }
    if (!autoPlan || autoPlan.ids.join() !== plan.ids.join()) {
      autoPlan = plan;
      const names = plan.ids.slice(0, 4).map((id) => heroNodeDef(id)?.name ?? id).join('・');
      msg.textContent = `${plan.ids.length} 個を開く（−${plan.cost}）：${names}${plan.ids.length > 4 ? ' ほか' : ''}。もう一度押すと振り分ける`;
      playSE('tick');
      render();
      return;
    }
    const res = autoBuyHeroWeb(p);
    autoPlan = null;
    msg.textContent = `自動で ${res.ids.length} 個を開いた（−${res.cost}）${heroLapsDone(p) >= 1 ? `　いまは ${heroLapNow(p)} 周目` : ''}`;
    playSE('holyChime');
    view = heroWebView(p);
    onChange();
    render();
  });
  if (onOldMenu) mk('強化の一覧（前の画面）', () => { close(); onOldMenu(); });
  mk('閉じる（Esc）', () => { close(); onClose?.(); });
  const onKey = (ev) => {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    close();
    onClose?.();
  };
  const onResize = () => render();
  function close() {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('mouseup', onUp);
    window.removeEventListener('resize', onResize);
    root.remove();
  }
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', onResize);
  requestAnimationFrame(() => { fit(); render(); });
  void drawIcon;
  return { close };
}
