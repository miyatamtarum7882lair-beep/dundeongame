// File: src/data/shopCatalog.js
// アイテム・装備・拠点の強化の一覧（名前と説明）。数値は balance.js の economy / merchant / baseCamp。
import { ECONOMY } from './balance/economy.js';

// 消耗品。保存先は persistent.consumables[id]（個数）
const honey = ECONOMY.economy.levelHoney;
export const ITEMS = {
  purifyingDrop: { icon: '◍', name: '浄めの雫', price: 50, desc: '一時状態（魅了・油断など）をすべて消す' },
  manaVial: { icon: '⚗', name: '気付けの小瓶', price: 40, desc: '我慢を 40% 回復' },
  dreamMap: { icon: '◈', name: '夢の地図', price: ECONOMY.economy.dreamMapPrice, desc: 'この階の地形・階段・罠がすべて見える' },
  levelHoney: { icon: '⬡', name: '取り戻しの蜜', price: honey.price, max: honey.max, desc: `失ったレベルの ${Math.round(honey.share * 100)}% を戻す。冒険に ${honey.max} 個まで` },
  // 堕ち度を操作する（data/corruption.js の corruptionShift）
  purityWater: { icon: '✧', name: '清めの聖水', price: 140, desc: '堕ち度が 1 段下がる' }
};
export const ITEM_IDS = Object.keys(ITEMS);

// 部位（チャームポイント）。防具は data/equipment.js
export const SLOTS = ['mouth', 'hand', 'bust', 'hip', 'foot'];

/** 拠点の強化の説明（段階によって変わるものは関数）。lv：いまの段階 */
export function upgradeDesc(up, lv, B) {
  return typeof up.desc === 'function' ? up.desc(lv, B) : up.desc;
}

// 勇者のウェブのノードが上げる強化（persistent.baseUpgrades の段）。はじめから全部開いていて、吸われると段が下がる（data/heroNodes.js）
//   数値は balance.js の baseUpgradeValues（効き目は battle/heroBonus.js・heroUps.js・economy.applyBaseStats）
export const BASE_UPGRADES = {
  manaCycle: { name: '魔力の巡り', desc: '毎ターン魔力が戻る', max: 1 },
  finForm: { name: '必殺の型', desc: '必殺技を撃てる', max: 1 },
  itemUse: { name: '道具の心得', desc: 'アイテムを使える', max: 1 },
  mapReading: { name: '地図の心得', desc: 'ミニマップを見られる', max: 1 },
  skillMemory: { name: '技の記憶', desc: '冒険中に技能を選べる', max: 1 },
  maxMp: { name: '我慢の器', desc: '我慢の最大値 +50', max: 30 },
  maxMana: { name: '魔力の器', desc: '最大魔力 +5', max: 30 },
  expBonus: { name: '経験の心得', desc: '敵を倒したときの経験値 +8%', max: 12 },
  // ---- 勇者のウェブの外周（2026-11-29。data/heroWeb.js の outer。効き目は battle/heroUps.js） ----
  attackUp: { name: '攻めの心得', desc: '攻撃のダメージ +6%', max: 9 },
  heartWard: { name: '弱さの壁', desc: '永続デバフ「◯◯に弱い」の溜まり方 -8%', max: 7 },
  goldSense: { name: '金運', desc: '拾うお金 +12%', max: 6 },
  rpBonus: { name: '雪辱の心得', desc: 'お金・レリックから換わる雪辱ポイント +8%', max: 6 },
  startVial: { name: '小瓶の持ち込み', desc: '冒険の始めに、気付けの小瓶 +1', max: 3 },
  startDrop: { name: '雫の持ち込み', desc: '冒険の始めに、浄めの雫 +1', max: 2 },
  merchantDiscount: { name: '常連さん', desc: '行商ちゃんの値段 -5%', max: 6 },
  entryPick: { name: '夢の選び手', desc: '始めのスキルを、候補から選べる（2 つ → 3 つ）', max: 2 },
  battleSense: { name: '戦いの勘', desc: 'スキルを選べるまでの撃破数 -1', max: 2 },
  merchantLuck: { name: '行商ちゃんとの縁', desc: '行商ちゃんが店を開いている確率 +10%', max: 3 },
  pickupLuck: { name: '落とし物の勘', desc: '床に装備が落ちている確率 +12%', max: 3 },
  restoreUp: { name: '呼び戻しの心得', desc: '行商ちゃんが戻してくれるレベル +10%', max: 3 },
  // 探索（勇者のスキルウェブの、道具と探索のゾーン）
  searchSense: { name: '索敵', desc: (lv, B) => `ミニマップに、まわり ${B.explore.searchRadius[Math.min(3, lv + 1)] === Infinity ? '階のすべて' : `${B.explore.searchRadius[Math.min(3, lv + 1)]} マス`}の敵が映る`, max: 3 },
  stairSense: { name: '階段の気配', desc: (lv, B) => `階段の場所が ${B.explore.revealStairsTurns - B.explore.stairSensePer * (lv + 1)} ターンで分かる`, max: 2 },
  refill: { name: '補充の心得', desc: '拠点の「補充の箱」で、補充できる道具が増える', max: 3 },
  chestLuck: { name: '宝探しの勘', desc: '宝箱が置かれている確率 +10%', max: 3 },
  // ---- 勇者のウェブの深層（2026-12-07。data/heroWeb.js の deep・battle/heroUps.js）。値は balance.baseUpgradeValues・heroWebDeep ----
  eliteHunt: { name: '狩りの心得', desc: 'エリート・強敵への攻撃のダメージ +8%', max: 5 },
  skillOffer: { name: 'スキルの目利き', desc: '撃破やお礼で選べるスキルの候補 +1', max: 1 },
  relicOffer: { name: '宝の目利き', desc: '宝箱のレリックの候補 +1', max: 1 },
  statusWard: { name: '惑わされぬ心', desc: '一時状態（魅了・油断など）のターン -1', max: 2 },
  regenUp: { name: '癒しの息吹', desc: '自然に戻る我慢 +25%', max: 4 },
  vialUp: { name: '小瓶の心得', desc: '気付けの小瓶で戻る我慢 +10%', max: 4 },
  dreamDepth: { name: '夢の深み', desc: '最大魔力 +5', max: 6 },
  escapeGrace: { name: '抜け出しの間合い', desc: '拘束から抜け出したあと、捕まらないターン +1', max: 1 },
  floorMend: { name: '階の癒し', desc: '階を降りるたびに、我慢が最大値の 20% 戻る', max: 1 },
  quietStep: { name: '静かな足取り', desc: '階に入ってから 3 ターンのあいだ、捕まらない', max: 1 },
  deepBreath: { name: '深呼吸', desc: 'スキル「深呼吸」は魔力を使って、ターンを進めずに我慢を少し戻す', max: 1 },
  keyBlade: { name: '勇者の覚醒', desc: '攻撃の 15% が会心（ダメージ ×2）になる', max: 1 },
  keyHeart: { name: '鋼の心', desc: '果てたあと、捕まらないターン +1', max: 1 },
  keyRoad: { name: '旅の極意', desc: '階を降りるたびに、我慢が最大値の 20% 戻る', max: 1 },
  // ---- 必殺（2026-12-16。勇者のウェブの fin ノード。効き目は battle/combatHeroFinisher.js。値は balance.baseUpgradeValues） ----
  finPower: { name: '必殺の心得', desc: '必殺の威力 +10%', max: 10 },
  finCharge: { name: '溜めの呼吸', desc: '武器・スキル命中時の必殺ゲージ +5%', max: 6 },
  finRange: { name: '必殺の間合い', desc: '必殺の届く範囲 +1 マス', max: 3 },
  finStart: { name: '備えの構え', desc: '冒険の始めから、必殺ゲージが 20% 溜まっている', max: 4 },
  finKeep: { name: '残り火', desc: '必殺を撃ったあと、ゲージが 25% 残る', max: 2 },
  finResist: { name: '振り切る心', desc: '満タンの誘いを振り切ったとき、次の必殺の上乗せ +25%', max: 2 },
  // ---- 守り（2026-12-29。勇者のウェブの guard ノード。効き目は battle/defense.js・heroUps.js。値は balance.baseUpgradeValues・docs/defense.md） ----
  //   防御力で軽くなるのは、削られる我慢だけ（経験値を吸われる量 は変わらない）
  defUp: { name: '守りの心得', desc: '防御力 +6', max: 10 },
  defFirm: { name: '立てなおし', desc: '守りくずれが 1 つ戻るまで -1 ターン', max: 3 },
  defSteady: { name: '動じない心', desc: '一時状態（見とれ・骨抜きなど）で下がる防御力 -25%', max: 2 },
  defLast: { name: '土壇場の守り', desc: '我慢が最大値の 25% を切っているあいだ、防御力 +40', max: 1 },
  defGuard: { name: '身構えの型', desc: '身構えているあいだの防御力 +20', max: 8 },
  defWin: { name: '勝ちの勢い', desc: '敵を倒すと、6 ターンのあいだ防御力 +20', max: 3 },
  defGear: { name: '防具の手入れ', desc: '着ている防具の防御力 +10%', max: 8 },
  defMend: { name: 'ほころび直し', desc: '防具が傷んでも、防御力が下がりにくい', max: 2 },
  defFit: { name: '着こなし', desc: 'レリック・武器で下がる防御力が半分', max: 1 },
  // ---- 武器（data/weapons.js） ----
  unlockFist: { name: '拳の開放', desc: '正面の 1 マス。一撃が重い', max: 1 },
  unlockSpear: { name: '槍の開放', desc: '前 3 マスと、2 マス先', max: 1 },
  unlockBow: { name: '弓の開放', desc: '直線の遠くまで。寄られると弱い', max: 1 },
  unlockStaff: { name: '杖の開放', desc: '直線の先で弾ける', max: 1 },
  ...Object.fromEntries([['sword', '剣'], ['fist', '拳'], ['spear', '槍'], ['bow', '弓'], ['staff', '杖']].map(([id, name]) => [`mastery_${id}`, {
    name: `${name}の熟練`, max: 2,
    desc: (lv) => lv >= 2 ? `${name}のスキル・能力が、すべて候補に出る（最大）` : `${name}のスキル・能力の候補 +1`
  }]))
};
