// File: src/battle/rareSkill.js
// レアスキル（data/rareSkills.js）の計算（画面に依存しない）。
//   開いている：persistent.rareSkills[ID] = true（勇者のウェブに残っていると金の宝箱の候補になる）
//   この冒険で持っている：persistent.rareEquip（1 つだけ。金の宝箱で選ぶ。拠点に戻ると消える：core/storage.js の resetRun）
//   効き目は rareOn(save, ID) で見る。数値は balance.js の rareSkills
import { RARE_SKILLS } from '../data/rareSkills.js';

/** 開いているか */
export function rareOwned(p, id) {
  return Boolean(RARE_SKILLS[id] && p?.rareSkills?.[id]);
}

/** この冒険で持っているレアスキル（無ければ null） */
export function rareEquipped(p) {
  const id = p?.rareEquip ?? null;
  return id && rareOwned(p, id) ? id : null;
}

/** この冒険で効いているか（save でも persistent でもよい） */
export function rareOn(saveOrP, id) {
  const p = saveOrP?.persistent ?? saveOrP;
  return rareEquipped(p) === id;
}

/** この冒険で持つレアスキルを決める（金の宝箱で選んだ。null で外す）。開いていなければ false */
export function equipRare(p, id) {
  if (id !== null && !rareOwned(p, id)) return false;
  p.rareEquip = id;
  return true;
}

/** 金の宝箱の候補：開いていて、いま持っていないもの（n 個まで） */
export function rareChestCandidates(p, n = 2, rnd = Math.random) {
  const pool = Object.keys(RARE_SKILLS).filter((id) => rareOwned(p, id) && rareEquipped(p) !== id);
  const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}

/** 雪辱ポイントの倍率（雪辱の誓い） */
export function rareRpMul(p, B) {
  return rareOn(p, 'rareVow') ? B.rareSkills.vowRpMul : 1;
}
