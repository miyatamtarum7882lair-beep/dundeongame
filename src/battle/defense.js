// File: src/battle/defense.js
// 主人公の防御力の計算（2026-12-29。画面にも戦いにも依存しない。数値は balance.defense、決まりは docs/defense.md）
//   防御力で軽くなるのは、削られる我慢だけ。経験値（レベル）・限界の絶頂ゲージ・絶頂で減る HP には、どこからも使わない
//   レベルは、ここに一度も出てこない（レベルでは上がらない）
import { relicsOf, RELICS } from '../data/relics.js';
import { weaponItemEff, armorDefense } from '../data/equipment.js';
import { STATUSES } from '../data/conditioning.js';
import { BUFFS } from './buffs.js';
import { trainDefense } from './heroTrain.js';
import { lapRewardOf, weaponItemOf } from './heroBonus.js';
import { rareOn } from './rareSkill.js';
import { heroDefUps } from './heroUps.js';

/** 守りくずれの、いまの重なり（{ n, turns } か null） */
export function defBreakOf(save) {
  const b = save?.currentRun?.heroStatus?.defBreak;
  return b && b.n > 0 && b.turns > 0 ? b : null;
}

/** 装身具・武器で足される防御力の内訳（レリックの封印中は、レリックの分が無い） */
function gearParts(save, U) {
  const run = save.currentRun;
  const out = [];
  const fit = (v) => (v < 0 ? v * U.fit : v);   // 着こなし：下がる分だけ半分
  const sealed = (run?.heroStatus?.statuses ?? []).some((s) => s.id === 'relicSealed');
  for (const r of sealed ? [] : relicsOf(run)) {
    const d = RELICS[r.id];
    if (d?.eff?.def) out.push({ id: `relic:${r.id}`, label: d.name, value: Math.round(fit(d.eff.def)) });
  }
  const it = weaponItemOf(save);
  const w = weaponItemEff(it).def ?? 0;
  if (w) out.push({ id: 'weapon', label: it.name, value: Math.round(fit(w)) });
  return out;
}

/**
 * 防御力の内訳 [{ id, label, value }]（0 の分は入れない。はじめの 1 行は、いつも旅の服）
 *   buffs：いまかかっているもの（BuffManager の items か、保存の currentRun.buffs）／guarding：身構えている
 */
export function defenseParts(save, B, { buffs = null, guarding = false } = {}) {
  const D = B.defense;
  const p = save.persistent ?? {};
  const run = save.currentRun ?? {};
  const rs = run.runSkills ?? {};
  const U = heroDefUps(p, B);   // 勇者のウェブの守りの道
  const rows = [{ id: 'base', label: '旅の服', value: D.base }];
  const add = (id, label, value) => { const v = Math.round(value); if (v) rows.push({ id, label, value: v }); };
  const armor = p.equipment?.armor;
  if (armor?.dur > 0) { const v = armorDefense(armor, B, U.keep); add('armor', armor.name, v > 0 ? v * U.gear : v); }
  rows.push(...gearParts(save, U));
  add('web', '勇者のウェブ', U.up);
  if (U.last && run.hero && run.hero.mp < run.hero.maxMp * D.lastAt) add('last', '土壇場の守り', U.last);
  add('lap', '勇者のウェブの周', lapRewardOf(p, B)?.def ?? 0);
  add('train', '鍛錬', trainDefense(p, B));
  add('skill', 'スキル「かたい守り」', (rs.drainGuard ?? 0) * (B.runSkills.values.drainGuard ?? 0));
  if (rareOn(save, 'rareReason')) add('rare', 'レアスキル「鋼の理性」', D.reason);
  for (const b of buffs ?? run.buffs ?? []) {
    if (b.turnsLeft != null && b.turnsLeft <= 0) continue;
    add(`buff:${b.id}`, b.label ?? BUFFS[b.id]?.label ?? b.id, b.mult?.def ?? BUFFS[b.id]?.mult?.def ?? 0);
  }
  if (guarding) add('guard', '身構えている', D.guard + U.guard);
  add('fall', '堕ち度', Math.max(0, Math.min(5, p.runFall ?? 0)) * D.fallPer);
  for (const s of run.heroStatus?.statuses ?? []) add(`status:${s.id}`, STATUSES[s.id]?.name ?? s.id, (STATUSES[s.id]?.def ?? 0) * U.steady);
  const br = defBreakOf(save);
  if (br) add('break', `守りくずれ ×${br.n}`, -D.break.per * br.n);
  return rows;
}

/** 内訳の合計（下限・上限まで） */
export function defenseTotal(rows, B) {
  const D = B.defense;
  return Math.max(D.min, Math.min(D.max, rows.reduce((n, r) => n + r.value, 0)));
}

/** いまの防御力 */
export const defenseOf = (save, B, opt) => defenseTotal(defenseParts(save, B, opt), B);

/**
 * 削られる我慢の倍率。旅の服だけ（base）のとき、どの技でも、ちょうど 1
 *   pierce：防御力が無視される割合（0〜1）。守りが 0 より下がっている分には、かからない
 */
export function defenseMul(def, pierce, B) {
  const D = B.defense;
  const p = Math.max(0, Math.min(D.pierceMax, pierce || 0));
  const top = 100 + D.base * (1 - p);
  return def >= 0 ? top / (100 + def * (1 - p)) : (top / 100) * (1 + -def / 100);
}

/** 防御力 0 とくらべて、どれだけ軽くなるか（画面に出す %。マイナスなら、多く削られる） */
export const defenseCut = (def, pierce, B) => Math.round((1 - defenseMul(def, pierce, B) / defenseMul(0, pierce, B)) * 100);
