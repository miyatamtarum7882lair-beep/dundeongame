// File: src/ui/weaponRackView.js
// 拠点の「武器の棚」：持っていく武器を選ぶ。まだ開放していない武器は、雪辱ポイントでその場で開放できる。
//   Esc か「閉じる」で閉じる。選んだ武器は persistent.selectedWeapon（data/weapons.js）
import { WEAPON_IDS, WEAPON_INFO, weaponUnlocked, selectedWeapon, masteryLevel } from '../data/weapons.js';
import { BASE_UPGRADES } from '../data/shopCatalog.js';
import { el, button, closeButton, helpTip, fitPanel, uiScaleOf, UI } from './uiKit.js';
import { reachArt } from './reachArt.js';

/**
 * @param {{ B: object, save: object, onChange: () => void, onClose: () => void, compareFor?: (id: string, item?: object|null) => (HTMLElement|null),
 *   inRun?: () => { current: string, item: object|null, kept: object|null }, onPick?: (id: string) => (string|null) }} o
 *   compareFor：その武器に持ち替えたら、ステータスがどう変わるか（カードの中の、小さな棒グラフ。ui/statBars.js）
 *   inRun・onPick（2026-12-30。ボス戦の前のセーフティルーム）：この冒険で持つ武器を替える。拾った武器は、その種類のカードに名前が出る。開放は拠点だけ
 */
export function openWeaponRackView({ B, save, onChange, onClose, compareFor = null, inRun = null, onPick = null }) {
  const p = save.persistent;
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.72), rgba(8, 5, 12, 0.9))'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '12px', padding: '18px 22px', overflowY: 'auto', boxSizing: 'border-box', borderRadius: '18px',
    background: 'rgba(28,16,36,.97)', border: `1px solid ${UI.panelLine}`
  });
  root.append(panel);
  fitPanel(panel, { scale: uiScaleOf(save), w: 960, h: 0 });
  panel.style.maxHeight = `calc((100vh - 32px) / ${uiScaleOf(save)})`;
  const head = el('div', '', { display: 'flex', alignItems: 'center', gap: '10px' });
  const rpLabel = el('div', '', { fontSize: '16px', fontWeight: 'bold', color: '#9fe3ff', marginLeft: '8px', flex: '1' });
  head.append(el('div', '武器の棚', { fontSize: '22px', fontWeight: 'bold', color: '#ffd6ec' }),
    helpTip(inRun ? '持つ武器を替える。武器技の上がった分と、砥石の + は残る。' : '冒険に持っていく 1 本を選ぶ。冒険中は、床で拾った武器に替えられる。'), rpLabel, closeButton(() => finish()));
  const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px' });
  const msg = el('div', '', { minHeight: '1.3em', color: '#ff9fd0', fontSize: '13px' });
  panel.append(head, grid, msg);

  const render = () => {
    grid.textContent = '';
    rpLabel.textContent = inRun ? '' : `雪辱ポイント ${p.rp ?? 0}`;
    const rack = inRun?.() ?? null;
    const cur = rack ? rack.current : selectedWeapon(p);
    for (const id of WEAPON_IDS) {
      const info = WEAPON_INFO[id];
      const W = B.weapons[id];
      const found = rack ? [rack.item, rack.kept].find((x) => x?.type === id) ?? null : null;   // この種類の、拾った武器
      const open = weaponUnlocked(p, id) || Boolean(found);
      const on = id === cur;
      const card = el('div', '', {
        display: 'flex', flexDirection: 'column', gap: '6px', padding: '12px 12px', borderRadius: '14px', minHeight: '220px', boxSizing: 'border-box', cursor: open && !on ? 'pointer' : 'default',
        background: on ? `${info.color}26` : 'rgba(255,255,255,.05)', border: `2px solid ${on ? info.color : 'transparent'}`
      });
      const choose = () => {
        if (rack) {
          const name = id === rack.current ? null : onPick?.(id);
          if (!name) return;
          msg.textContent = `${name}に持ちかえた`;
          onChange?.();
          render();
          return;
        }
        if (id === selectedWeapon(p)) return;
        p.selectedWeapon = id;
        msg.textContent = `${W.name}を持っていく`;
        onChange?.();
        render();
      };
      const mv = masteryLevel(p, id);
      card.append(
        el('div', open ? info.glyph : '🔒', { fontSize: '34px', fontWeight: 'bold', textAlign: 'center', color: open ? info.color : '#94879c' }),
        el('div', `${found?.name ?? W.name}${mv ? `　熟練 ${'★'.repeat(mv)}` : ''}`, { fontSize: '17px', fontWeight: 'bold', textAlign: 'center' }),
        reachArt(info),
        compareFor?.(id, found) ?? el('div', `攻撃力 ${W.attack}`, { fontSize: '13px' }),
        el('div', info.trait, { fontSize: '13px', color: '#e6d8ea', lineHeight: '1.45', flex: '1' })
      );
      let btn;
      if (open) {
        btn = on ? el('div', '選択中', { padding: '6px 0', fontSize: '14px', fontWeight: 'bold', textAlign: 'center', color: info.color })
          : button('これにする', (ev) => { ev.stopPropagation(); choose(); }, { small: true });
        card.addEventListener('click', choose);   // 開放した武器は、カードのどこを押しても選べる
        if (!on) card.classList.add('rich-pick');
      } else if (rack) {
        btn = el('div', '拠点で開放', { padding: '6px 0', fontSize: '13px', textAlign: 'center', color: '#94879c' });
      } else {
        const up = BASE_UPGRADES[info.unlock];
        const cost = up?.cost?.(0) ?? 0;
        const can = (p.rp ?? 0) >= cost;
        btn = button(`${cost} ポイントで開放`, () => {   // 払う操作は、ボタンだけ
          if ((p.rp ?? 0) < cost) return;
          p.rp -= cost;
          p.baseUpgrades[info.unlock] = 1;
          p.selectedWeapon = id;
          msg.textContent = `${W.name}を開放した。次の冒険に持っていく`;
          onChange?.();
          render();
        }, { small: true, disabled: !can });
        btn.style.padding = '5px 6px';
      }
      card.append(btn);
      grid.append(card);
    }
  };
  render();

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
  document.body.append(root);
  return { root, close: finish };
}
