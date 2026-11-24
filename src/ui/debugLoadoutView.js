// File: src/ui/debugLoadoutView.js
// 拠点の「デバッグの装備棚」：武器・防具・装飾品 2 枠を、自由に選ぶ（拾わなくても試せる）。
//   選んだ物は persistent.debugSettings.loadout に残り、ステージに入るたびに着けて始まる（main.js の applyDebugLoadout）。
//   拠点でもすぐに着けるので、下の表（とステータス画面）でどう変わるか見られる。Esc で閉じる
import { WEAPON_ITEMS, ARMORS, armorText } from '../data/equipment.js';
const ACCESSORY_SLOTS = 4;   // デバッグの装備棚で選べるレリックの数
import { RELICS } from '../data/relics.js';
import { PINK, el, button } from './uiKit.js';

/**
 * @param {object} o
 * @param {object} o.B
 * @param {object} o.save
 * @param {() => void} o.apply 選んだ装備を、いまの主人公に着ける
 * @param {() => HTMLElement} o.status いまのステータスの表
 * @param {() => void} o.onClose
 */
export function openDebugLoadoutView({ B, save, apply, status, onClose }) {
  const ds = save.persistent.debugSettings ??= {};
  const lo = ds.loadout ??= { weapon: null, armor: null, relics: [] };
  lo.relics ??= [];

  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.45), rgba(8, 5, 12, 0.75))', backdropFilter: 'blur(3px)'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '12px', padding: '18px 22px', width: 'min(760px, 94vw)', maxHeight: '92vh', overflowY: 'auto', boxSizing: 'border-box',
    borderRadius: '18px', background: 'linear-gradient(160deg, rgba(60,30,70,.96), rgba(20,10,26,.98))', border: '2px solid #c9a46a', boxShadow: '0 0 26px #c9a46a55'
  });
  root.append(panel);

  const select = (opts, value, onPick) => {
    const sel = el('select', '', { padding: '6px', fontSize: '14px', width: '100%', borderRadius: '8px' });
    for (const [v, label] of opts) {
      const o = el('option', label);
      o.value = v;
      sel.append(o);
    }
    sel.value = value ?? '';
    sel.addEventListener('change', () => { onPick(sel.value || null); changed(); });
    return sel;
  };

  function changed() {
    lo.relics = lo.relics.filter(Boolean).slice(0, ACCESSORY_SLOTS);
    apply();
    render();
  }

  function render() {
    panel.textContent = '';
    const head = el('div', '', { display: 'flex', alignItems: 'center', gap: '10px' });
    head.append(el('div', '🛠 デバッグの装備棚', { fontSize: '22px', fontWeight: 'bold', color: '#ffd36b' }), el('div', '', { flex: '1' }),
      button('全部外す', () => { lo.weapon = null; lo.armor = null; lo.relics = []; changed(); }, { small: true }),
      button('閉じる（Esc）', finish, { small: true }));
    panel.append(head, el('div', '選んだ装備は、ステージに入るたびに着けて始まる（拾わなくても試せる）。「全部外す」で、ふだんどおりに戻る', { fontSize: '13px', color: '#cbbbd0' }));

    const grid = el('div', '', { display: 'grid', gridTemplateColumns: '90px 1fr', gap: '8px 12px', alignItems: 'center' });
    const row = (label, node) => grid.append(el('div', label, { color: '#ffd6ec', fontWeight: 'bold' }), node);
    row('武器', select([['', '拠点で選んだ武器（素）'], ...Object.entries(WEAPON_ITEMS).map(([id, w]) => [id, `${B.weapons[w.type]?.name}：${w.name}（攻撃力 +${w.atk}・★${w.tier}）`])],
      lo.weapon, (v) => { lo.weapon = v; }));
    row('防具', select([['', 'なし'], ...Object.entries(ARMORS).map(([id, a]) => [id, `${a.name}（${armorText({ id, resists: a.resists })}）`])],
      lo.armor, (v) => { lo.armor = v; }));
    const relicOpts = [['', 'なし'], ...Object.entries(RELICS).map(([id, r]) => [id, `${r.icon} ${r.name}${r.cursed ? '（呪い）' : ''}：${r.desc}`])];
    for (let i = 0; i < ACCESSORY_SLOTS; i++) {
      row(`レリック ${i + 1}`, select(relicOpts, lo.relics[i], (v) => { const list = lo.relics.slice(); list[i] = v; lo.relics = list; }));
    }
    panel.append(grid);
    const st = el('div', '', { padding: '10px 14px', borderRadius: '12px', background: 'rgba(0,0,0,.28)', border: '1px solid rgba(255,190,225,.25)' });
    st.append(el('div', 'いまのステータス', { fontSize: '13px', fontWeight: 'bold', color: '#ffd6ec', marginBottom: '6px' }), status());
    panel.append(st);
    const using = lo.weapon || lo.armor || lo.relics.length;
    panel.append(el('div', using ? '♥ 次にステージに入るとき、この装備で始まる' : 'ふだんどおり（装備は床で拾う）', { fontSize: '13px', color: using ? PINK : '#cbbbd0' }));
  }

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey, true);
    root.remove();
    onClose?.();
  };
  const onKey = (ev) => {
    if (ev.code !== 'Escape') return;
    ev.preventDefault();
    ev.stopPropagation();
    finish();
  };
  root.addEventListener('pointerdown', (ev) => { if (ev.target === root) finish(); });
  window.addEventListener('keydown', onKey, true);
  render();
  document.body.append(root);
  return { root, close: finish };
}
