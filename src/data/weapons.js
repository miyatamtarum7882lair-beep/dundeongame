// File: src/data/weapons.js
// 武器（5 種）。ステージに入る前に 1 本選んで持っていく（冒険の中では持ち替えない）。
//   剣のほかは、雪辱ポイント（拠点の強化 unlock*）で開放する。数値は balance.js の weapons。
//   武器ごとに、武器技 2 つ（固有技・範囲技。冒険のはじめから持っていて、冒険中にレベルが上がる）と、能力（常に効く）がある。
//   拠点の強化「◯の熟練」（mastery_*）の段ごとに、武器技をはじめから高いレベルで持つ（2026-11-24）。
export const WEAPON_IDS = ['sword', 'fist', 'spear', 'bow', 'staff'];

//   cells：届くマスの図（ui/reachArt.js）。[横, 手前から奥へ]。far：2 マス先・line：まっすぐ先まで（splash：当たった子のまわりにも）
export const WEAPON_INFO = {
  sword: {
    glyph: '剣', color: '#fff0b2', unlock: null,
    reach: '前の 3 マス', cells: { near: 3 },
    trait: '連撃が続くほど強い'
  },
  fist: {
    glyph: '拳', color: '#ffd7aa', unlock: 'unlockFist',
    reach: '正面の 1 マス', cells: { near: 1 },
    trait: '一撃が重い。ときどき、胸などに触れてしまう'
  },
  spear: {
    glyph: '槍', color: '#bfe6ff', unlock: 'unlockSpear',
    reach: '前の 3 マスと、2 マス先', cells: { near: 3, far: true },
    trait: '2 マス先に強い。ときどき押し返す'
  },
  bow: {
    glyph: '弓', color: '#c8f7a8', unlock: 'unlockBow',
    reach: 'まっすぐ先の 1 体', cells: { line: true },
    trait: '遠いほど強い。隣には弱い'
  },
  staff: {
    glyph: '杖', color: '#d9b8ff', unlock: 'unlockStaff',
    reach: 'まっすぐ先の 1 体と、そのまわり', cells: { line: true, splash: true },
    trait: '触れてしまわない'
  }
};

// 武器ごとの武器技（data/runSkills.js の id。actives：[固有技, 範囲技]）と能力
export const WEAPON_SKILLS = {
  sword: { actives: ['lunge', 'whirl'], passives: ['swordEdge', 'swordCombo', 'swordChain'] },
  fist: { actives: ['seiken', 'hakkei'], passives: ['fistPower', 'fistCombo', 'steadyHand'] },
  spear: { actives: ['thrust', 'sweep'], passives: ['spearEdge', 'spearReach', 'spearPush'] },
  bow: { actives: ['pierceShot', 'spreadShot'], passives: ['bowPower', 'bowRange', 'bowRapid'] },
  staff: { actives: ['flamePillar', 'purgeLight'], passives: ['staffPower', 'staffThrift', 'staffSplash'] }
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

/** 候補に出る武器技・能力（武器技 2 つと、能力すべて） */
export function weaponPoolIds(persistent, id) {
  const W = WEAPON_SKILLS[id] ?? WEAPON_SKILLS.sword;
  return [...W.actives, ...W.passives];
}

/** 武器技を、はじめから何レベルで持つか（熟練の段 +1） */
export function techStartLevel(persistent, id) {
  return 1 + masteryLevel(persistent, id);
}

/** 選んである武器（開放されていなければ剣） */
export function selectedWeapon(persistent) {
  const id = persistent?.selectedWeapon ?? 'sword';
  return weaponUnlocked(persistent, id) ? id : 'sword';
}
