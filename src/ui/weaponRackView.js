// File: src/ui/weaponRackView.js
// 拠点の「武器の棚」：持っていく武器を選ぶ。まだ開放していない武器は、雪辱ポイントでその場で開放できる。
//   Esc か「閉じる」で閉じる。選んだ武器は persistent.selectedWeapon（data/weapons.js）
import { WEAPON_IDS, WEAPON_INFO, weaponUnlocked, selectedWeapon, masteryLevel } from '../data/weapons.js';
import { BASE_UPGRADES } from '../data/shopCatalog.js';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/**
 * @param {{ B: object, save: object, onChange: () => void, onClose: () => void, compareFor?: (id: string) => (HTMLElement|null) }} o
 *   compareFor：その武器に持ち替えたら、ステータスがどう変わるか（ui/heroStatus.js の compareBox）
 */
export function openWeaponRackView({ B, save, onChange, onClose, compareFor = null }) {
  const p = save.persistent;
  const root = el('div', '', {
    position: 'fixed', inset: '0', zIndex: '940', display: 'grid', placeItems: 'center', fontFamily: B.ui.fontFamily, color: '#fff',
    background: 'radial-gradient(ellipse at center, rgba(40, 20, 50, 0.72), rgba(8, 5, 12, 0.9))'
  });
  const panel = el('div', '', {
    display: 'flex', flexDirection: 'column', gap: '12px', padding: '20px 24px', width: 'min(880px, 94vw)', borderRadius: '18px',
    background: 'linear-gradient(160deg, rgba(60,30,70,.96), rgba(20,10,26,.98))', border: '2px solid #ffd36b', boxShadow: '0 0 26px #ffd36b55'
  });
  root.append(panel);
  const head = el('div', '', { display: 'flex', alignItems: 'baseline', gap: '12px' });
  const rpLabel = el('div', '', { fontSize: '15px', color: '#9fe3ff', marginLeft: 'auto' });
  head.append(el('div', '⚔ 武器の棚', { fontSize: '24px', fontWeight: 'bold', color: '#ffd36b' }),
    el('div', '次の冒険に持っていく武器を 1 本選ぶ（冒険の中では持ち替えない）', { fontSize: '13px', color: '#cbbbd0' }), rpLabel);
  const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px' });
  const msg = el('div', '', { minHeight: '1.3em', color: '#ff9fd0', fontSize: '13px' });
  const close = el('button', '閉じる（Esc）', {
    alignSelf: 'flex-end', padding: '8px 18px', borderRadius: '12px', cursor: 'pointer', font: 'inherit', fontWeight: 'bold',
    color: '#eee', background: 'rgba(255,255,255,.08)', border: '1px solid rgba(255,255,255,.3)'
  });
  close.type = 'button';
  // 武器にカーソルを合わせると、持ち替えたときのステータスの変化が出る
  const cmp = el('div', '', { minHeight: compareFor ? '150px' : '0' });
  const showCompare = (id) => {
    if (!compareFor) return;
    cmp.textContent = '';
    const box = id && id !== selectedWeapon(p) ? compareFor(id) : null;
    if (box) cmp.append(box);
    else cmp.append(el('div', '武器にカーソルを合わせると、持ち替えたときのステータスの変化が出る', { fontSize: '13px', color: '#cbbbd0', padding: '8px 2px' }));
  };
  panel.append(head, grid, cmp, msg, close);

  const render = () => {
    grid.textContent = '';
    rpLabel.textContent = `雪辱ポイント ${p.rp ?? 0}`;
    const cur = selectedWeapon(p);
    for (const id of WEAPON_IDS) {
      const info = WEAPON_INFO[id];
      const W = B.weapons[id];
      const open = weaponUnlocked(p, id);
      const on = id === cur;
      const card = el('div', '', {
        display: 'flex', flexDirection: 'column', gap: '6px', padding: '12px 10px', borderRadius: '14px', minHeight: '210px',
        background: on ? `linear-gradient(160deg, ${info.color}44, rgba(40,20,50,.9))` : 'rgba(255,255,255,.05)',
        border: `2px solid ${on ? info.color : open ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.08)'}`, opacity: open ? '1' : '0.75'
      });
      const mv = masteryLevel(p, id);
      card.append(
        el('div', open ? info.glyph : '🔒', { fontSize: '34px', fontWeight: 'bold', textAlign: 'center', color: open ? info.color : '#887' }),
        el('div', `${W.name}${mv ? `　熟練 ${'★'.repeat(mv)}` : ''}`, { fontSize: '17px', fontWeight: 'bold', textAlign: 'center' }),
        el('div', `攻撃力 ${W.attack}`, { fontSize: '13px', color: '#ffe066', textAlign: 'center' }),
        el('div', info.reach, { fontSize: '12px', color: '#ffeedd', lineHeight: '1.45' }),
        el('div', info.trait, { fontSize: '12px', color: '#cbbbd0', lineHeight: '1.45', flex: '1' })
      );
      const btn = el('button', '', {
        padding: '8px 6px', borderRadius: '10px', cursor: 'pointer', font: 'inherit', fontWeight: 'bold', fontSize: '13px'
      });
      btn.type = 'button';
      if (open) {
        btn.textContent = on ? '持っていく ✓' : 'これにする';
        Object.assign(btn.style, { color: on ? '#2a1020' : '#fff', background: on ? info.color : 'rgba(255,255,255,.1)', border: `1px solid ${info.color}` });
        btn.addEventListener('click', () => {
          p.selectedWeapon = id;
          msg.textContent = `${W.name}を持っていく`;
          onChange?.();
          render();
          showCompare(null);
        });
      } else {
        const up = BASE_UPGRADES[info.unlock];
        const cost = up?.cost?.(0) ?? 0;
        btn.textContent = `${cost} pt で開放`;
        const can = (p.rp ?? 0) >= cost;
        Object.assign(btn.style, { color: can ? '#2a1020' : '#bbb', background: can ? '#9fe3ff' : 'rgba(255,255,255,.06)', border: '1px solid #9fe3ff' });
        btn.addEventListener('click', () => {
          if ((p.rp ?? 0) < cost) { msg.textContent = '雪辱ポイントが足りない'; return; }
          p.rp -= cost;
          p.baseUpgrades[info.unlock] = 1;
          p.selectedWeapon = id;
          msg.textContent = `${W.name}を開放した。次の冒険に持っていく`;
          onChange?.();
          render();
        });
      }
      card.append(btn);
      card.addEventListener('mouseenter', () => showCompare(id));
      grid.append(card);
    }
  };
  render();
  showCompare(null);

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
  close.addEventListener('click', finish);
  root.addEventListener('pointerdown', (ev) => { if (ev.target === root) finish(); });
  window.addEventListener('keydown', onKey, true);
  document.body.append(root);
  return { root, close: finish };
}
