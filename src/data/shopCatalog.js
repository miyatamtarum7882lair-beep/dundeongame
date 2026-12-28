// File: src/data/shopCatalog.js
// アイテム・装備・拠点の強化の一覧（名前と説明）。数値は balance.js の economy / merchant / baseCamp。

// 消耗品。保存先は persistent.consumables[id]（個数）
//   2026-11-24：安らぎの香・誘惑の香水・身代わりのお守り・解呪の札・堕落の蜜を削除（4 つに絞った）
export const ITEMS = {
  purifyingDrop: { icon: '◍', name: '浄めの雫', price: 50, desc: '一時的な状態異常（魅了・油断など）をすべて消す' },
  manaVial: { icon: '⚗', name: '気付けの小瓶', price: 40, desc: '我慢を最大値の 40% 回復する' },
  trapSight: { icon: '◈', name: '罠見の水晶', price: 70, desc: 'この階に隠れているトラップを、すべて見えるようにする（良い効果は水色、悪い効果はピンク）' },
  // 堕ち度を操作する（data/corruption.js の corruptionShift）
  purityWater: { icon: '✧', name: '清めの聖水', price: 140, desc: '堕ち度が 1 段下がる（0 より下にはならない）' }
};
export const ITEM_IDS = Object.keys(ITEMS);

// 部位（チャームポイント）。防具は data/equipment.js
export const SLOTS = ['mouth', 'hand', 'bust', 'hip', 'foot'];

/** 拠点の強化の説明（段階によって変わるものは関数）。lv：いまの段階 */
export function upgradeDesc(up, lv, B) {
  return typeof up.desc === 'function' ? up.desc(lv, B) : up.desc;
}

// 拠点の強化。雪辱ポイント（敗北・クリアでもらえる）で買う。cost は次の段階の値段
//   数値は balance.js の baseUpgradeValues（効き目は battle/heroBonus.js・economy.applyBaseStats）
export const BASE_UPGRADES = {
  heroPower: {
    // 1 段 +100。90 段で上限の Lv9999（battle.heroLevelMax）
    name: '勇者の力の解放', max: 90, cost: (lv) => 30 + lv * 25,
    // 説明：いまの開始レベル → 次の段での開始レベル（最大まで上げたときのレベル）。数値は balance.heroDream
    desc: (lv, B) => {
      const D = B.heroDream;
      const at = (n) => Math.min(B.battle.heroLevelMax ?? 9999, D.startLevel + D.levelPerUnlock * n);
      const max = 90;
      return lv >= max
        ? `ダンジョンに入るときのレベル Lv${at(lv)}（最大）`
        : `ダンジョンに入るときのレベル Lv${at(lv)} → Lv${at(lv + 1)}（最大まで上げると Lv${at(max)}）`;
    }
  },
  // 2026-11-29：勇者のウェブの外周で、上限を広げた（我慢・体力 10 → 20 段・心の鎧 8 → 14 段・経験 5 → 8 段）
  maxMp: { name: '我慢の器', desc: '我慢の最大値 +50', max: 30, cost: (lv) => 20 + lv * 15 },
  maxHp: { name: '体力の器', desc: '最大 HP +10（絶頂で倒れにくくなる）', max: 30, cost: (lv) => 20 + lv * 15 },
  resistAll: { name: '心の鎧', retired: true, noDrain: true, desc: '（効果なし。2026-12-16 から、吸われる量を減らすノードはない）', max: 20, cost: (lv) => 25 + lv * 20 },
  expBonus: { name: '経験の心得', desc: '敵を倒したときの経験値 +8%', max: 12, cost: (lv) => 30 + lv * 25 },
  // ---- 勇者のウェブの外周（2026-11-29。data/heroWeb.js の outer。効き目は battle/heroUps.js） ----
  attackUp: { name: '攻めの心得', desc: '攻撃のダメージ +6%', max: 9, cost: (lv) => 40 + lv * 30 },
  bindGuard: { name: '拘束の耐え', retired: true, noDrain: true, desc: '（効果なし。2026-12-16 から、吸われる量を減らすノードはない）', max: 8, cost: (lv) => 45 + lv * 35 },
  climaxGuard: { name: '果ての耐え', retired: true, noDrain: true, desc: '（効果なし。2026-12-16 から、吸われる量を減らすノードはない）', max: 7, cost: (lv) => 50 + lv * 40 },
  heartWard: { name: '弱さの壁', desc: '永続デバフ「◯◯に弱い」の溜まり方 -8%', max: 7, cost: (lv) => 50 + lv * 40 },
  densityCool: { name: '濃さの手綱', retired: true, noDrain: true, desc: '（効果なし。2026-12-16 から、吸われる量を減らすノードはない）', max: 7, cost: (lv) => 40 + lv * 35 },
  spillGuard: { name: 'こぼれ止め', retired: true, noDrain: true, desc: '（効果なし。2026-12-16 から、吸われる量を減らすノードはない）', max: 4, cost: (lv) => 45 + lv * 40 },
  reclaim: { name: '拾い戻しの手', retired: true, noDrain: true, desc: '（効果なし。拾い戻せるのは、こぼれたマスに乗ったときだけ）', max: 1, cost: () => 160 },
  goldSense: { name: '金運', desc: '拾うお金 +12%', max: 6, cost: (lv) => 35 + lv * 30 },
  rpBonus: { name: '雪辱の心得', desc: '持ち帰ったお金・レリックから換わる雪辱ポイント +8%', max: 6, cost: (lv) => 60 + lv * 45 },
  startVial: { name: '小瓶の持ち込み', desc: '冒険を始めるとき、気付けの小瓶を 1 つ持っていく', max: 3, cost: (lv) => 30 + lv * 30 },
  startDrop: { name: '雫の持ち込み', desc: '冒険を始めるとき、浄めの雫を 1 つ持っていく', max: 2, cost: (lv) => 40 + lv * 40 },
  merchantDiscount: { name: '常連さん', desc: '行商ちゃんの値段 -5%', max: 6, cost: (lv) => 30 + lv * 25 },
  entryPick: { name: '夢の選び手', desc: 'ダンジョンに入るときのスキルを、候補から選べる（1 段で 2 つから、2 段で 3 つから）', max: 2, cost: (lv) => 60 + lv * 60 },
  battleSense: { name: '戦いの勘', desc: 'スキルを選べるまでの撃破数 -1（15 体 → 14 体 → 13 体）', max: 2, cost: (lv) => 80 + lv * 70 },
  merchantLuck: { name: '行商ちゃんとの縁', desc: '行商ちゃんが店を開いている確率 +10%', max: 3, cost: (lv) => 30 + lv * 25 },
  pickupLuck: { name: '落とし物の勘', desc: '床に装備が落ちている確率 +12%', max: 3, cost: (lv) => 35 + lv * 30 },
  restoreUp: { name: '呼び戻しの心得', desc: '行商ちゃんが戻してくれるレベル +10%（吸われた分の 50% → 60%…）', max: 3, cost: (lv) => 40 + lv * 35 },
  // 探索（勇者のスキルウェブの、道具と探索のゾーン）
  searchSense: { name: '索敵', desc: (lv, B) => `ミニマップに、まわり ${B.explore.searchRadius[Math.min(3, lv + 1)] === Infinity ? '階のすべて' : `${B.explore.searchRadius[Math.min(3, lv + 1)]} マス`}の敵が映る`, max: 3, cost: (lv) => 50 + lv * 45 },
  stairSense: { name: '階段の気配', desc: (lv, B) => `階段の場所が分かるまでのターン -${B.explore.stairSensePer}（${B.explore.revealStairsTurns - B.explore.stairSensePer * (lv + 1)} ターン）`, max: 2, cost: (lv) => 45 + lv * 40 },
  refill: { name: '補充の心得', desc: '拠点の「補充の箱」で、補充できる道具が増える', max: 3, cost: (lv) => 40 + lv * 40 },
  chestLuck: { name: '宝探しの勘', desc: '宝箱が置かれている確率 +10%', max: 3, cost: (lv) => 40 + lv * 35 },
  // ---- 勇者のウェブの深層（2026-12-07。data/heroWeb.js の deep・battle/heroUps.js）。値は balance.baseUpgradeValues・heroWebDeep ----
  eliteHunt: { name: '狩りの心得', desc: 'エリート・強敵への攻撃のダメージ +8%', max: 5, cost: (lv) => 60 + lv * 45 },
  skillOffer: { name: 'スキルの目利き', desc: 'スキルを選ぶときの候補 +1', max: 1, cost: () => 260 },
  relicOffer: { name: '宝の目利き', desc: '宝箱のレリックの候補 +1', max: 1, cost: () => 240 },
  statusWard: { name: '惑わされぬ心', desc: '一時状態（魅了・油断など）のターン -1（1 ターンより短くはならない）', max: 2, cost: (lv) => 120 + lv * 110 },
  patienceWard: { name: '我慢の耐え', retired: true, noDrain: true, desc: '（効果なし。2026-12-16 から、吸われる量を減らすノードはない）', max: 5, cost: (lv) => 60 + lv * 45 },
  regenUp: { name: '癒しの息吹', desc: '自然に戻る HP・我慢 +25%', max: 4, cost: (lv) => 50 + lv * 40 },
  vialUp: { name: '小瓶の心得', desc: '気付けの小瓶で戻る我慢 +10%', max: 4, cost: (lv) => 45 + lv * 35 },
  dreamDepth: { name: '夢の深み', desc: 'ダンジョンに入るときのレベル +50', max: 6, cost: (lv) => 80 + lv * 60 },
  escapeGrace: { name: '抜け出しの間合い', desc: '拘束から抜け出したあと、捕まらないターン +1', max: 1, cost: () => 300 },
  floorMend: { name: '階の癒し', desc: '階を降りるたびに、HP が最大値の 20% 戻る', max: 1, cost: () => 300 },
  quietStep: { name: '静かな足取り', desc: '階に入ってから 3 ターンのあいだ、捕まらない', max: 1, cost: () => 300 },
  deepBreath: { name: '深呼吸', desc: 'スキル「深呼吸」を覚える（ターンを使わずに、我慢が少し戻る）', max: 1, cost: () => 120 },
  keyBlade: { name: '勇者の覚醒', desc: '攻撃の 15% が会心（ダメージ ×2）になる', max: 1, cost: () => 420 },
  keyHeart: { name: '鋼の心', desc: '果て終わったあとの余韻 +1 ターン（余韻のあいだは捕まらない）', max: 1, cost: () => 420 },
  keyRoad: { name: '旅の極意', desc: '階を降りるたびに、我慢が最大値の 20% 戻る', max: 1, cost: () => 420 },
  // ---- 必殺（2026-12-16。勇者のウェブの fin ノード。効き目は battle/combatHeroFinisher.js。値は balance.baseUpgradeValues） ----
  finPower: { name: '必殺の心得', desc: '必殺の威力 +10%', max: 10, cost: (lv) => 40 + lv * 30 },
  finCharge: { name: '溜めの呼吸', desc: '必殺ゲージが満タンになるまでのターン -5%', max: 6, cost: (lv) => 50 + lv * 40 },
  finRange: { name: '必殺の間合い', desc: '必殺の届く範囲 +1 マス', max: 3, cost: (lv) => 70 + lv * 60 },
  finStart: { name: '備えの構え', desc: '冒険の始めから、必殺ゲージが 20% 溜まっている', max: 4, cost: (lv) => 45 + lv * 40 },
  finKeep: { name: '残り火', desc: '必殺を撃ったあと、ゲージが 25% 残る', max: 2, cost: (lv) => 90 + lv * 80 },
  finResist: { name: '振り切る心', desc: '満タンの誘いを振り切ったとき、次の必殺の上乗せ +25%', max: 2, cost: (lv) => 80 + lv * 70 },
  // ---- 守り（2026-12-29。勇者のウェブの guard ノード。効き目は battle/defense.js・heroUps.js。値は balance.baseUpgradeValues・docs/defense.md） ----
  //   防御力で軽くなるのは、削られる我慢だけ（経験値を吸われる量・絶頂で減る HP は変わらない）
  defUp: { name: '守りの心得', desc: '防御力 +6', max: 10, cost: (lv) => 40 + lv * 30 },
  defFirm: { name: '立てなおし', desc: '守りくずれが 1 つ戻るまで -1 ターン', max: 3, cost: (lv) => 60 + lv * 50 },
  defSteady: { name: '動じない心', desc: '一時状態（見とれ・骨抜きなど）で下がる防御力 -25%', max: 2, cost: (lv) => 70 + lv * 60 },
  defLast: { name: '土壇場の守り', desc: '我慢が最大値の 25% を切っているあいだ、防御力 +40', max: 1, cost: () => 320 },
  defGuard: { name: '身構えの型', desc: '身構えているあいだの防御力 +20', max: 8, cost: (lv) => 35 + lv * 28 },
  defWin: { name: '勝ちの勢い', desc: '敵を倒すと、6 ターンのあいだ防御力 +20', max: 3, cost: (lv) => 80 + lv * 70 },
  defGear: { name: '防具の手入れ', desc: '着ている防具の防御力 +10%', max: 8, cost: (lv) => 35 + lv * 28 },
  defMend: { name: 'ほころび直し', desc: '防具が傷んでも、防御力が下がりにくい', max: 2, cost: (lv) => 70 + lv * 60 },
  defFit: { name: '着こなし', desc: 'レリック・武器で下がる防御力が半分', max: 1, cost: () => 180 },
  // ---- 武器（data/weapons.js）。開放は吸われない ----
  unlockFist: { name: '拳の開放', group: 'weapon', noDrain: true, desc: '拳を持っていけるようになる（正面の 1 マス。一撃が重い。触れてしまっても連撃は止まらない）', max: 1, cost: () => 80 },
  unlockSpear: { name: '槍の開放', group: 'weapon', noDrain: true, desc: '槍を持っていけるようになる（前 3 マス ＋ 2 マス先。間合いを保つ）', max: 1, cost: () => 120 },
  unlockBow: { name: '弓の開放', group: 'weapon', noDrain: true, desc: '弓を持っていけるようになる（直線の遠くまで。寄られると弱い）', max: 1, cost: () => 150 },
  unlockStaff: { name: '杖の開放', group: 'weapon', noDrain: true, desc: '杖を持っていけるようになる（直線の先で弾ける）', max: 1, cost: () => 180 },
  ...Object.fromEntries([['sword', '剣', null], ['fist', '拳', 'unlockFist'], ['spear', '槍', 'unlockSpear'], ['bow', '弓', 'unlockBow'], ['staff', '杖', 'unlockStaff']].map(([id, name, unlock]) => [`mastery_${id}`, {
    name: `${name}の熟練`, group: 'weapon', max: 2, cost: (lv) => 60 + lv * 60,
    when: unlock ? (p) => (p.baseUpgrades?.[unlock] ?? 0) > 0 : null,
    desc: (lv) => lv >= 2 ? `${name}のスキル・能力が、すべて候補に出る（最大）` : `${name}のスキル・能力の候補が増える（スキル +1・能力 +1）`
  }]))
};
