// File: src/ui/heroStatus.js
// 主人公のステータス（必要最低限）と、装備を変えたときの「どう変わるか」の比べ表。
//   ステータス画面（statusView）・床の装備を拾う画面（pickupView）・武器の棚（weaponRackView）で使う
//   snapshot(save, B, env)：いまの値をまとめる。env.resistBaseOf(attr) は「防具を除いた耐性」（無ければ基本値）
//   withChange(save, fn)：save を写して fn で変えたもの（比べる用。元の save は変えない）
import { ATTRS } from '../data/enemies.js';
import { ARMORS, PARTS, armorText, armorMpRate, WEAPON_ITEMS } from '../data/equipment.js';
import { heldRelics } from '../battle/relicSystem.js';
import { defenseParts, defenseTotal } from '../battle/defense.js';
import { attackBreakdown, weaponLabel, heroWeapon, fistTouchRate, fistTouchRange } from '../battle/heroBonus.js';

function el(tag, text = '', style = {}) {
  const node = document.createElement(tag);
  if (text !== '') node.textContent = text;
  Object.assign(node.style, style);
  return node;
}

/** 着ている防具（溶かされていなければ） */
export function armorOf(save) {
  const a = save.persistent.equipment?.armor;
  return a?.kind === 'armor' && a.dur > 0 ? a : null;
}

/** 防具の耐性 */
export function gearResist(save, attr) {
  return armorOf(save)?.resists?.[attr] ?? 0;
}

function gearAttackMul(save) {
  const a = armorOf(save);
  return a ? (a.attackMul ?? ARMORS[a.id]?.attackMul ?? 1) : 1;
}

/** 次の技能まで、あと何体（拠点の強化「戦いの勘」で短くなる） */
export function skillInterval(save, B) {
  return Math.max(3, B.runSkills.everyKills - B.baseUpgradeValues.battleSense * (save.persistent.baseUpgrades?.battleSense ?? 0));
}
export function killsToNextSkill(save, B) {
  const every = skillInterval(save, B);
  return every - ((save.currentRun.kills ?? 0) % every);
}

export function snapshot(save, B, env = {}) {
  const hs = save.currentRun.hero;
  const total = attackBreakdown(save, B).total * gearAttackMul(save);
  const resist = {};
  for (const a of PARTS) {
    const base = env.resistBaseOf ? env.resistBaseOf(a) : (save.persistent.resistances?.[a] ?? 0);
    resist[a] = Math.round(base + gearResist(save, a));
  }
  const armor = armorOf(save);
  // 最大MP：防具で足している分を、いま着ている防具に合わせて数え直す（比べる表でも正しく）
  const bareMp = Math.max(1, hs.maxMp - (hs.armorMp ?? 0));
  const maxMp = bareMp + Math.round(bareMp * armorMpRate(armor));
  const accessories = heldRelics(save.currentRun, B).map((h) => ({ id: h.id, name: h.n > 1 ? `${h.def.name}×${h.n}` : h.def.name, cursed: h.def.cursed }));   // レリック（同じ物はまとめて）
  const defRows = env.defenseRows?.() ?? defenseParts(save, B);   // 防御力（2026-12-29）
  return {
    defense: defenseTotal(defRows, B),
    defenseRows: defRows,
    weaponType: heroWeapon(save),
    weapon: weaponLabel(save, B),
    weaponDesc: WEAPON_ITEMS[save.currentRun.hero?.weaponItem?.id]?.desc ?? '',
    touchRate: fistTouchRate(save, B),
    touchRange: fistTouchRange(save, B),
    attack: Math.round(total),
    armor: armor ? { name: armor.name, text: armorText(armor, B), resists: armor.resists, dur: armor.dur, maxDur: armor.maxDur, desc: ARMORS[armor.id]?.desc ?? '' } : null,
    accessories,
    dmgMin: Math.round(total * B.weapons.rollMin),
    dmgMax: Math.round(total),
    hp: hs.hp,
    mp: Math.min(hs.mp, maxMp),
    maxHp: hs.maxHp,
    maxMp,
    kills: save.currentRun.kills ?? 0,
    interval: skillInterval(save, B),
    nextSkill: killsToNextSkill(save, B),
    resist
  };
}

/** save を写して、変えたあとのもの（元は変えない） */
export function withChange(save, fn) {
  const copy = { persistent: structuredClone(save.persistent), currentRun: structuredClone(save.currentRun), settings: save.settings };
  fn(copy);
  return copy;
}

export const UP = '#9fffb0';
export const DOWN = '#ff7aa8';

/** 耐性の 5 つの札（before を渡すと、変わったところを → で） */
export function resistChips(now, before = null) {
  const wrap = el('div', '', { display: 'flex', flexWrap: 'wrap', gap: '4px 12px' });
  for (const a of PARTS) {
    const v = now[a];
    const b = before?.[a];
    const changed = b !== undefined && b !== v;
    const chip = el('span', '', { whiteSpace: 'nowrap', fontWeight: 'bold' });
    chip.append(el('span', ATTRS[a].label, { color: ATTRS[a].color, marginRight: '3px' }));
    if (changed) chip.append(el('span', `${b}→`, { color: '#cbbbd0' }));
    chip.append(el('span', String(v), { color: changed ? (v > b ? UP : DOWN) : v < 0 ? '#ff9fd0' : '#fff0f7' }));
    wrap.append(chip);
  }
  return wrap;
}

const armorLabel = (s) => (s.armor ? `${s.armor.name}（${s.armor.text}）` : 'なし');
const accLabel = (s) => s.accessories.filter(Boolean).map((r) => r.name).join('・') || 'なし';

/** 比べ表（before → now。変わったところに色）。changedOnly：変わる行だけ出す */
export function statusTable(now, before = null, { changedOnly = false } = {}) {
  const grid = el('div', '', { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '7px 16px', fontSize: '15px', alignItems: 'center' });
  const row = (label, text, { num = null, prev = null, color = '#fff0f7' } = {}) => {
    if (changedOnly && (prev === null || prev === text)) return;
    grid.append(el('div', label, { color: '#cbbbd0' }));
    const v = el('div', '', { fontWeight: 'bold', color });
    if (before && prev !== null && prev !== text) {
      const better = num ? num.now > num.before : null;
      v.append(el('span', `${prev}　→　`, { color: '#cbbbd0', fontWeight: 'normal' }),
        el('span', text, { color: better === null ? '#ffe066' : better ? UP : DOWN }));
    } else v.textContent = text;
    grid.append(v);
  };
  const dmg = (s) => `${s.dmgMin}〜${s.dmgMax}`;
  row('武器', now.weapon, { prev: before?.weapon ?? null });
  row('防具', armorLabel(now), { prev: before ? armorLabel(before) : null });
  row('レリック', accLabel(now), { prev: before ? accLabel(before) : null });
  row('与えるダメージ', dmg(now), { prev: before ? dmg(before) : null, num: before ? { now: now.dmgMax, before: before.dmgMax } : null, color: '#ffe066' });
  row('防御力', String(now.defense), { prev: before ? String(before.defense) : null, num: before ? { now: now.defense, before: before.defense } : null });
  row('最大HP', String(now.maxHp), { prev: before ? String(before.maxHp) : null, num: before ? { now: now.maxHp, before: before.maxHp } : null });
  row('我慢の最大値', String(now.maxMp), { prev: before ? String(before.maxMp) : null, num: before ? { now: now.maxMp, before: before.maxMp } : null });
  if (!changedOnly || PARTS.some((a) => now.resist[a] !== before?.resist?.[a])) grid.append(el('div', '耐性', { color: '#cbbbd0' }), resistChips(now.resist, before?.resist ?? null));
  return grid;
}

/** 装備を変える画面に添える「ステータスの変化」 */
export function compareBox(before, after, { title = 'ステータスの変化' } = {}) {
  const box = el('div', '', { padding: '10px 14px', borderRadius: '12px', background: 'rgba(0,0,0,.28)' });
  box.append(el('div', title, { fontSize: '13px', fontWeight: 'bold', color: '#ffd6ec', marginBottom: '6px' }));
  const table = statusTable(after, before, { changedOnly: true });   // 変わらない行は、出さない（何が変わるかだけを見せる）
  box.append(table.childElementCount ? table : el('div', 'いまと同じ', { fontSize: '14px', color: '#cbbbd0' }));
  return box;
}
