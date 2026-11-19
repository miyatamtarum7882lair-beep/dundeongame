// File: src/battle/rareSkill.js
// レアスキル（data/rareSkills.js）の計算（画面に依存しない）。
//   持っている：persistent.rareSkills[ID] = true（勇者のウェブで開く）
//   持っていく：persistent.rareEquip（1 つだけ。拠点で持ち替える。冒険の中では変えられない）
//   効き目は rareOn(save, ID) で見る。数値は balance.js の rareSkills
import { RARE_SKILLS } from '../data/rareSkills.js';

/** 開いているか */
export function rareOwned(p, id) {
  return Boolean(RARE_SKILLS[id] && p?.rareSkills?.[id]);
}

/** 持っていくレアスキル（無ければ null） */
export function rareEquipped(p) {
  const id = p?.rareEquip ?? null;
  return id && rareOwned(p, id) ? id : null;
}

/** この冒険で効いているか（save でも persistent でもよい） */
export function rareOn(saveOrP, id) {
  const p = saveOrP?.persistent ?? saveOrP;
  return rareEquipped(p) === id;
}

/** 持っていくレアスキルを決める（null で外す）。開いていなければ false */
export function equipRare(p, id) {
  if (id !== null && !rareOwned(p, id)) return false;
  p.rareEquip = id;
  return true;
}

/** レアスキルを開く（値段・条件は呼び出し側：battle/heroWeb.js）。開いたものを、そのまま持っていく（持っていけるのは 1 つだけ） */
export function grantRare(p, id) {
  if (!RARE_SKILLS[id]) return false;
  p.rareSkills ??= {};
  p.rareSkills[id] = true;
  p.rareEquip = id;
  return true;
}

/** 雪辱ポイントの倍率（雪辱の誓い） */
export function rareRpMul(p, B) {
  return rareOn(p, 'rareVow') ? B.rareSkills.vowRpMul : 1;
}
