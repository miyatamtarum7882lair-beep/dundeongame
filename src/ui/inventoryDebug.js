// File: src/ui/inventoryDebug.js
// デバッグ：所持金・雪辱ポイント・アイテム・装備（武器・防具・装飾品）・盗まれた物を自由に変更する。
// タイトルのデバッグ設定と、設定画面の両方から使う。変更はすぐセーブデータに入る。
import { ENEMIES } from '../data/enemies.js';
import { ITEMS, BASE_UPGRADES, upgradeDesc } from '../data/shopCatalog.js';
import { ensureEconomy } from '../battle/economy.js';
import { WEAPON_ITEMS, ARMORS, ACCESSORY_SLOTS, makeWeaponItem, makeArmor, armorText } from '../data/equipment.js';
import { RELICS } from '../data/relics.js';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

function btn(label, onClick) {
  const b = el('button', label, {
    padding: '4px 9px', cursor: 'pointer', color: '#fff', borderRadius: '7px', font: '600 12px inherit',
    border: '1px solid #65546d', background: '#292230'
  });
  b.type = 'button';
  b.addEventListener('click', onClick);
  return b;
}

function num(value, min, max, onChange, width = '90px') {
  const input = el('input', '', { width, padding: '4px 6px', boxSizing: 'border-box' });
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.step = '1';
  input.value = String(value);
  input.addEventListener('change', () => {
    const v = Math.max(min, Math.min(max, Math.round(Number(input.value) || 0)));
    input.value = String(v);
    onChange(v);
  });
  return input;
}

function row(parent, label, ...controls) {
  const r = el('div', '', { display: 'grid', gridTemplateColumns: 'minmax(120px, 160px) 1fr', gap: '10px', alignItems: 'center', margin: '4px 0' });
  const right = el('div', '', { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' });
  right.append(...controls);
  r.append(el('span', label, { color: '#d9b3ce' }), right);
  parent.append(r);
  return r;
}

const heading = (text) => el('div', text, { color: '#ffb9dc', fontWeight: 'bold', margin: '10px 0 4px' });

/**
 * 持ち物を変更する欄を作る。
 * @param {object} save
 * @param {object} B
 * @param {() => void} onChange 変更のたびに呼ぶ（保存など）
 * @returns {HTMLElement}
 */
export function buildInventoryDebug(save, B, onChange) {
  const root = el('div', '', { fontSize: '13px', color: '#fff' });
  const p = ensureEconomy(save.persistent);
  const run = save.currentRun;
  const changed = () => { onChange?.(); render(); };

  function render() {
    root.replaceChildren();

    // ---- お金 ----
    root.append(heading('お金'));
    const gold = num(run.gold ?? 0, 0, 9999999, (v) => { run.gold = v; onChange?.(); });
    row(root, '所持金（G）', gold,
      btn('+100', () => { run.gold = (run.gold ?? 0) + 100; changed(); }),
      btn('+1000', () => { run.gold = (run.gold ?? 0) + 1000; changed(); }),
      btn('0 にする', () => { run.gold = 0; changed(); }));
    row(root, '雪辱ポイント', num(p.rp ?? 0, 0, 999999, (v) => { p.rp = v; onChange?.(); }),
      btn('+100', () => { p.rp = (p.rp ?? 0) + 100; changed(); }),
      btn('+1000', () => { p.rp = (p.rp ?? 0) + 1000; changed(); }),
      btn('-100', () => { p.rp = Math.max(0, (p.rp ?? 0) - 100); changed(); }),
      btn('0 にする', () => { p.rp = 0; changed(); }));

    // ---- 拠点の強化（雪辱ポイントで得た永続能力）----
    root.append(heading('拠点の強化（雪辱ポイントで得た永続能力）'));
    for (const [id, up] of Object.entries(BASE_UPGRADES)) {
      row(root, up.name, num(p.baseUpgrades[id] ?? 0, 0, up.max, (v) => { p.baseUpgrades[id] = v; onChange?.(); }, '64px'),
        el('span', `/ ${up.max}　${upgradeDesc(up, p.baseUpgrades[id] ?? 0, B)}`, { color: '#cbbbd0', fontSize: '12px' }));
    }
    row(root, 'まとめて', btn('全部最大', () => { for (const [id, up] of Object.entries(BASE_UPGRADES)) p.baseUpgrades[id] = up.max; changed(); }),
      btn('全部 0', () => { for (const id of Object.keys(BASE_UPGRADES)) p.baseUpgrades[id] = 0; changed(); }));

    // ---- アイテム ----
    root.append(heading('アイテム'));
    for (const [id, it] of Object.entries(ITEMS)) {
      row(root, it.name, num(p.consumables[id] ?? 0, 0, 99, (v) => { p.consumables[id] = v; onChange?.(); }, '70px'),
        btn('+5', () => { p.consumables[id] = Math.min(99, (p.consumables[id] ?? 0) + 5); changed(); }));
    }
    row(root, 'まとめて', btn('全部 10 個', () => { for (const id of Object.keys(ITEMS)) p.consumables[id] = 10; changed(); }),
      btn('全部 0 個', () => { for (const id of Object.keys(ITEMS)) p.consumables[id] = 0; changed(); }));

    // ---- 装備：武器・防具・装飾品（data/equipment.js）----
    root.append(heading('装備'));
    const pick = (opts, value, onPick) => {
      const sel = el('select', '', { padding: '4px', maxWidth: '260px' });
      for (const [v, label] of opts) {
        const o = el('option', label);
        o.value = v;
        sel.append(o);
      }
      sel.value = value;
      sel.addEventListener('change', () => { onPick(sel.value); changed(); });
      return sel;
    };
    const relicOpts = Object.entries(RELICS).map(([id, r]) => [id, `${r.icon} ${r.name}${r.cursed ? '（呪い）' : ''}`]);
    const hero = run.hero;
    row(root, '武器', pick([['', `素の武器（${B.weapons[hero.weapon]?.name ?? ''}）`], ...Object.entries(WEAPON_ITEMS).map(([id, w]) => [id, `${B.weapons[w.type]?.name}：${w.name}（+${w.atk}）`])],
      hero.weaponItem?.id ?? '', (v) => {
        if (!v) hero.weaponItem = null;
        else {
          const it = makeWeaponItem(v);
          hero.weaponItem = it;
          hero.weapon = it.type;
        }
      }));
    const arm = p.equipment.armor;
    const extra = arm ? [el('span', '耐久', { color: '#cbbbd0' }), num(arm.dur, 0, arm.maxDur, (v) => { arm.dur = v; onChange?.(); }, '64px'), btn('直す', () => { arm.dur = arm.maxDur; changed(); })] : [];
    row(root, '防具', pick([['', 'なし'], ...Object.entries(ARMORS).map(([id, a]) => [id, `${a.name}（${armorText({ id, resists: a.resists })}）`])],
      arm?.id ?? '', (v) => { p.equipment.armor = v ? makeArmor(v) : null; }), ...extra);
    run.relics ??= [];
    for (let k = 0; k < ACCESSORY_SLOTS; k++) {
      row(root, `装飾品 ${k + 1}`, pick([['', 'なし'], ...relicOpts], run.relics[k]?.id ?? '', (v) => {
        const list = run.relics.slice(0, ACCESSORY_SLOTS);
        if (v) list[k] = { id: v };
        else list.splice(k, 1);
        run.relics = list.filter(Boolean);
      }));
    }
    run.relicBag ??= [];
    row(root, `持ち物の装飾品（${run.relicBag.length}）`, pick([['', '足す…'], ...relicOpts], '', (v) => { if (v) run.relicBag.push({ id: v, known: true }); }),
      btn('空にする', () => { run.relicBag.length = 0; changed(); }));

    // ---- 盗まれた物 ----
    root.append(heading('盗まれた物'));
    const stolen = p.stolenItems.map((s) => ITEMS[s.id]?.name ?? s.id).join('・') || 'なし';
    row(root, `${p.stolenItems.length} 個`, el('span', stolen, { color: '#cbbbd0' }),
      btn('取り返す（持ち物に戻す）', () => {
        for (const s of p.stolenItems) p.consumables[s.id] = (p.consumables[s.id] ?? 0) + 1;
        p.stolenItems.length = 0;
        changed();
      }),
      btn('消す', () => { p.stolenItems.length = 0; changed(); }));
  }

  render();
  return root;
}
