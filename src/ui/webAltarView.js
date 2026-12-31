// File: src/ui/webAltarView.js
// 織り直しの祭壇。選んだ子のウェブを見たまま、初期化する範囲と値段を確かめられる。
import { el, button, closeButton, helpTip, fitBar, uiScaleOf } from './uiKit.js';
import { RIM_MAX } from '../data/webShapes.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { resetGirl, resetGirlPlan, resetGirlEffects } from '../battle/webTrade.js';
import { WEB_NODE_TOTAL } from '../battle/skillTree.js';
import { createWebViewer, placeName } from './webWorld.js';

export function openWebAltar({ save, B, onClose, onChange = () => {}, playSE = () => {} }) {
  const p = save.persistent;
  const root = el('div', '', { position: 'fixed', inset: '0', zIndex: '1000', display: 'flex', flexDirection: 'column', background: 'rgba(12,8,18,0.97)', color: '#fff0f7', fontSize: '14px' });
  const top = el('div', '', { display: 'flex', alignItems: 'center', gap: '16px', padding: '10px 16px', borderBottom: '1px solid #ffffff22', whiteSpace: 'nowrap' });
  const balance = el('strong', '', { fontSize: '18px', color: '#9fe3ff' });
  const message = el('div', '', { flex: '1', minWidth: '0', color: '#ffd6ec' });
  const exit = () => { close(); onClose?.(); };
  top.append(el('strong', '織り直しの祭壇', { fontSize: '22px', color: '#ffb9dc' }), balance, message,
    helpTip('顔を押すと、その子のウェブが見える。図はドラッグで移動、ホイールで拡大・縮小。\n図鑑の記録と髪型、負けた回数は残る。', { label: '織り直しの祭壇の説明' }), closeButton(exit));
  const body = el('div', '', { display: 'flex', minHeight: '0', flex: '1' });
  const area = el('div', '', { position: 'relative', flex: '1', minWidth: '0' });
  const side = el('div', '', { background: '#241529', width: 'min(310px, 36vw)', boxSizing: 'border-box', overflow: 'auto', padding: '20px 16px', lineHeight: '1.6', zoom: String(uiScaleOf(save)) });
  const tools = el('div', '', { position: 'absolute', bottom: '10px', right: '12px', display: 'flex', gap: '6px', zIndex: '3' });
  body.append(area, side);
  root.append(top, body);
  document.body.append(root);
  fitBar(top, uiScaleOf(save));

  let selected = null, confirm = false, page = 0;
  const viewer = createWebViewer({ save, B, container: area, onOpenGirl: (id, place) => choose(id, placeName(place)) });
  viewer.setClickHint('押すと選ぶ');
  const all = () => { viewer.showLayer(0); viewer.fitAll(); };
  tools.append(button('全体', all, { small: true }), button('縮小', () => viewer.zoomBy(1 / 1.3), { small: true }), button('拡大', () => viewer.zoomBy(1.3), { small: true }));
  area.append(tools);

  function choose(id, name) {
    selected = { id, name };
    confirm = false;
    message.textContent = '';
    viewer.setSelected(id);
    const fit = Math.min(area.clientHeight, area.clientWidth) / (2 * (RIM_MAX + 100));
    viewer.flyFocus(id, Math.max(0.28, Math.min(0.55, fit)));
    render();
  }

  function render() {
    balance.textContent = `雪辱ポイント ${(p.rp ?? 0).toLocaleString()}`;
    side.replaceChildren();
    const title = (t) => el('div', t, { color: '#ffb9dc', fontSize: '17px', fontWeight: 'bold', marginBottom: '10px' });
    if (!selected) {
      side.append(title('女の子を選ぶ'));
      const ids = new Set([...Object.keys(p.skillTrees ?? {}), ...Object.keys(p.domainPlans ?? {}), ...Object.keys(p.girlSockets ?? {})]);
      const grown = [...ids].filter((id) => ENEMIES_BY_ID[id] && resetGirlPlan(p, id, B)?.cost);
      if (!grown.length) side.append(el('div', 'まだ育った子はいない。', { color: '#d9c4e0' }));
      const size = 8;
      const pages = Math.ceil(grown.length / size);
      page = Math.max(0, Math.min(page, pages - 1));
      if (pages > 1) {
        const pager = el('div', '', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' });
        pager.append(button('前へ', () => { page--; render(); }, { small: true, disabled: !page }),
          el('span', `${page + 1} / ${pages}`),
          button('次へ', () => { page++; render(); }, { small: true, disabled: page + 1 >= pages }));
        side.append(pager);
      }
      for (const id of grown.slice(page * size, (page + 1) * size)) {
        const name = ENEMIES_BY_ID[id].name;
        const b = button(name, () => choose(id, name), { small: true });
        Object.assign(b.style, { width: '100%', marginBottom: '6px' });
        side.append(b);
      }
      return;
    }
    const { id, name } = selected;
    const plan = resetGirlPlan(p, id, B);
    side.append(title(`${name}のウェブ`));
    if (plan?.cost) {
      const row = (label, value, color = '#fff0f7') => {
        const r = el('div', '', { display: 'flex', justifyContent: 'space-between', padding: '4px 0' });
        r.append(el('span', label, { color: '#d9c4e0' }), el('strong', value, { color }));
        side.append(r);
      };
      row(`ウェブ　${plan.lap} 周目`, `${plan.nodes} / ${WEB_NODE_TOTAL}`);
      if (plan.rooms) row('蜜室の間取り', `${plan.rooms} 部屋`);
      if (plan.sockets) row('奪った力', `${plan.sockets} 枠`);
      const effects = resetGirlEffects(p, id, B);
      if (effects.length) {
        side.append(el('div', '消える力', { color: '#ffb9dc', marginTop: '14px', fontWeight: 'bold' }));
        for (const t of effects) side.append(el('div', t));
      }
      side.append(el('div', '全周のウェブと間取り、奪った力が消える。', { margin: '16px 0 6px', color: '#ffd6ec' }));
      row('必要なポイント', String(plan.cost), '#9fe3ff');
      const short = plan.cost - (p.rp ?? 0);
      side.append(el('div', confirm ? 'この子を、はじめに戻す？' : short > 0 ? `あと ${short} ポイント` : '', { minHeight: '1.6em', color: '#ffb9dc', marginBottom: '6px' }));
      const change = button(confirm ? `${plan.cost} ポイントで戻す` : 'この子を、はじめに戻す', () => {
        if (!confirm) { confirm = true; render(); return; }
        const res = resetGirl(p, id, B);
        confirm = false;
        playSE(res.ok ? 'holyChime' : 'tick');
        message.textContent = res.ok ? `${name}を、はじめに戻した` : res.message;
        if (res.ok) { onChange(); viewer.refresh(); }
        render();
      }, { disabled: short > 0 });
      const keep = button('そのままにする', back);
      change.style.width = keep.style.width = '100%';
      keep.style.marginTop = '8px';
      side.append(change, keep);
    } else {
      side.append(el('div', plan ? '戻す力がない。' : 'このウェブは織り直せない。', { marginBottom: '14px' }), button('女の子を選ぶ', back));
    }
  }

  function back() {
    selected = null;
    confirm = false;
    message.textContent = '';
    viewer.setSelected(null);
    all();
    render();
  }
  function onKey(ev) {
    if (ev.key !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();
    if (confirm) { confirm = false; render(); } else exit();
  }
  function close() {
    window.removeEventListener('keydown', onKey, true);
    viewer.destroy();
    root.remove();
  }
  window.addEventListener('keydown', onKey, true);
  render();
  return { close };
}
