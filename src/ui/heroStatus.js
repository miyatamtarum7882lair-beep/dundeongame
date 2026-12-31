// File: src/ui/heroStatus.js
// 主人公のステータス（必要最低限）と、装備を変えたときの「どう変わるか」のグラフ（ui/statBars.js）。
//   ステータス画面（statusView）・床の装備を拾う画面（pickupView）・武器の棚（weaponRackView）で使う
//   snapshot(save, B, env)：いまの値をまとめる。env.resistBaseOf(attr) は「防具を除いた耐性」（無ければ基本値）
//   withChange(save, fn)：save を写して fn で変えたもの（比べる用。元の save は変えない）
import { statBars, statDiffs } from './statBars.js';
import { ARMORS, PARTS, armorText, armorMpRate, WEAPON_ITEMS } from '../data/equipment.js';
import { heldRelics } from '../battle/relicSystem.js';
import { defenseParts, defenseTotal } from '../battle/defense.js';
import { attackBreakdown, comboRateFor, weaponLabel, heroWeapon, fistTouchRate } from '../battle/heroBonus.js';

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
    combo: Math.round(comboRateFor(save, B) * 100),
    touch: Math.round((fistTouchRate(save, B) ?? 0) * 100),
    attack: Math.round(total),
    armor: armor ? { name: armor.name, text: armorText(armor, B), resists: armor.resists, dur: armor.dur, maxDur: armor.maxDur, desc: ARMORS[armor.id]?.desc ?? '' } : null,
    accessories,
    dmgMin: Math.round(total * B.weapons.rollMin),
    dmgMax: Math.round(total),
    mana: hs.mana,
    mp: Math.min(hs.mp, maxMp),
    maxMana: hs.maxMana,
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

/** 装備を変える画面に添える、ステータスの変化のグラフ（ui/statBars.js）。変わらないものは出さない */
export function compareBox(before, after, o = {}) {
  const box = el('div', '', { padding: '12px 14px', borderRadius: '12px', background: 'rgba(0,0,0,.28)' });
  box.append(statBars(statDiffs(before, after), o));
  return box;
}
