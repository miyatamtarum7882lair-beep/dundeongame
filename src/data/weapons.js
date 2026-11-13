// File: src/data/weapons.js
// 武器（5 種）。ステージに入る前に 1 本選んで持っていく（冒険の中では持ち替えない）。
//   剣のほかは、雪辱ポイント（拠点の強化 unlock*）で開放する。数値は balance.js の weapons。
//   武器ごとに、その冒険で選べるスキル（押して使う。枠は runSkills.weaponSlots）と能力（常に効く）がある。
//   拠点の強化「◯の熟練」（mastery_*）の段ごとに、候補に出るものが増える。
export const WEAPON_IDS = ['sword', 'fist', 'spear', 'bow', 'staff'];

export const WEAPON_INFO = {
  sword: {
    glyph: '剣', color: '#fff0b2', unlock: null,
    reach: '正面と斜め前の 3 マス',
    style: '万能。連撃で押し切る',
    trait: '連撃が続くほど、一撃ごとに強くなる'
  },
  fist: {
    glyph: '拳', color: '#ffd7aa', unlock: 'unlockFist',
    reach: '正面の 1 マス',
    style: '一撃が重い。チャームポイントに触れてしまう危うさと隣り合わせ',
    trait: '触れてしまっても、連撃は止まらない（そのときのダメージは無い）'
  },
  spear: {
    glyph: '槍', color: '#bfe6ff', unlock: 'unlockSpear',
    reach: '前 3 マス ＋ 正面 2 マス先',
    style: '間合いを保つ。近寄らせない',
    trait: '2 マス先の子には強く当たり、ときどき 1 マス押し返す'
  },
  bow: {
    glyph: '弓', color: '#c8f7a8', unlock: 'unlockBow',
    reach: '向いている方向の直線（いちばん手前の 1 体）',
    style: '遠くから射る。寄られると弱い',
    trait: '離れているほど強い。隣の子には弱い'
  },
  staff: {
    glyph: '杖', color: '#d9b8ff', unlock: 'unlockStaff',
    reach: '向いている方向の直線（最初の 1 体で弾ける）',
    style: '遠くから撃つ。1 発ごとに MP を使う（MP は命綱）',
    trait: '当たった子のまわりにも弾ける。触れてしまうことが無い'
  }
};

// 武器ごとの、その冒険で選べるもの（data/runSkills.js の id）。並びの前のものから、熟練の段で増える
export const WEAPON_SKILLS = {
  sword: { actives: ['lunge', 'whirl', 'comboStance', 'parry'], passives: ['swordEdge', 'swordCombo', 'swordChain'] },
  fist: { actives: ['seiken', 'hakkei', 'barrage', 'kiai'], passives: ['fistPower', 'fistCombo', 'steadyHand'] },
  spear: { actives: ['sweep', 'thrust', 'vault', 'hedge'], passives: ['spearEdge', 'spearReach', 'spearPush'] },
  bow: { actives: ['pierceShot', 'backstep', 'spreadShot', 'pinShot'], passives: ['bowPower', 'bowRange', 'bowRapid'] },
  staff: { actives: ['flamePillar', 'meditate', 'holyChain', 'purgeLight'], passives: ['staffPower', 'staffThrift', 'staffSplash'] }
};

/** その武器を持っていけるか（剣はいつでも） */
export function weaponUnlocked(persistent, id) {
  const info = WEAPON_INFO[id];
  if (!info) return false;
  return !info.unlock || (persistent?.baseUpgrades?.[info.unlock] ?? 0) > 0;
}

/** 熟練の段（0〜2） */
export function masteryLevel(persistent, id) {
  return persistent?.baseUpgrades?.[`mastery_${id}`] ?? 0;
}

/** 熟練の段で、候補に出る武器のスキル・能力（0 段：スキル 2・能力 2。1 段ごとに、スキル +1・能力 +1） */
export function weaponPoolIds(persistent, id) {
  const W = WEAPON_SKILLS[id] ?? WEAPON_SKILLS.sword;
  const lv = masteryLevel(persistent, id);
  return [...W.actives.slice(0, 2 + lv), ...W.passives.slice(0, 2 + lv)];
}

/** 選んである武器（開放されていなければ剣） */
export function selectedWeapon(persistent) {
  const id = persistent?.selectedWeapon ?? 'sword';
  return weaponUnlocked(persistent, id) ? id : 'sword';
}
