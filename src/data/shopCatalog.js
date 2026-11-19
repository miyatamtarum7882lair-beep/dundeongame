// File: src/data/shopCatalog.js
// アイテム・装備・拠点の強化の一覧（名前と説明）。数値は balance.js の economy / merchant / baseCamp。
import { ENEMIES_BY_ID } from './enemies.js';

// 消耗品。保存先は persistent.consumables[id]（個数）
export const ITEMS = {
  soothingIncense: { icon: '♨', name: '安らぎの香', price: 60, desc: '蓄積デバフのゲージをすべて 3 下げる' },
  purifyingDrop: { icon: '◍', name: '浄めの雫', price: 50, desc: '一時的な状態異常（魅了・油断など）をすべて消す' },
  manaVial: { icon: '⚗', name: '魔力の小瓶', price: 40, desc: 'MP を最大値の 40% 回復する' },
  charmAmulet: { name: '身代わりのお守り', price: 150, desc: '持っているだけで、絶頂の瞬間の吸い上げを 1 回だけ防ぐ（自動で消費）', passive: true },
  lurePerfume: { icon: '❦', name: '誘惑の香水', price: 80, desc: 'この階の敵をすべて呼び寄せる。20 ターンの間、倒した敵の経験値が 1.5 倍' },
  uncurseCharm: { icon: '✧', name: '解呪の札', price: 120, desc: '着けている呪いの装身具を、すべて外す（祝福の装身具は残る）' },
  trapSight: { icon: '◈', name: '罠見の水晶', price: 70, desc: 'この階に隠れているトラップを、すべて見えるようにする（良い効果は水色、悪い効果はピンク）' },
  // 堕ち度を操作する（data/corruption.js の corruptionShift）
  fallNectar: { icon: '❣', name: '堕落の蜜', price: 60, desc: '堕ち度が 1 段上がる。甘さで MP が最大値の 30% 回復する' },
  purityWater: { icon: '✧', name: '清めの聖水', price: 140, desc: '堕ち度が 1 段下がる（0 より下にはならない）' }
};
export const ITEM_IDS = Object.keys(ITEMS);

// 部位（チャームポイント）。防具は data/equipment.js
export const SLOTS = ['mouth', 'hand', 'bust', 'hip', 'foot'];
export const SLOT_NAMES = { mouth: '口', hand: '手', bust: '胸', hip: '尻', foot: '足' };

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
  maxMp: { name: '魔力の器', desc: '最大 MP +50', max: 10, cost: (lv) => 20 + lv * 15 },
  maxHp: { name: '体力の器', desc: '最大 HP +10（絶頂で倒れにくくなる）', max: 10, cost: (lv) => 20 + lv * 15 },
  resistAll: { name: '心の鎧', desc: 'すべてのチャームポイントへの耐性 +3', max: 8, cost: (lv) => 25 + lv * 20 },
  expBonus: { name: '経験の心得', desc: '敵を倒したときの経験値 +8%', max: 5, cost: (lv) => 30 + lv * 25 },
  startVial: { name: '小瓶の持ち込み', desc: '冒険を始めるとき、魔力の小瓶を 1 つ持っていく', max: 3, cost: (lv) => 30 + lv * 30 },
  amulet: { name: 'お守りの持ち込み', desc: '冒険を始めるとき、身代わりのお守りを 1 つ持っていく', max: 3, cost: (lv) => 40 + lv * 40 },
  merchantDiscount: { name: '常連さん', desc: '行商ちゃんの値段 -5%', max: 6, cost: (lv) => 30 + lv * 25 },
  entryPick: { name: '夢の選び手', desc: 'ダンジョンに入るときのスキルを、候補から選べる（1 段で 2 つから、2 段で 3 つから）', max: 2, cost: (lv) => 60 + lv * 60 },
  battleSense: { name: '戦いの勘', desc: '技能を選べるまでの撃破数 -1（10 体 → 9 体 → 8 体）', max: 2, cost: (lv) => 80 + lv * 70 },
  merchantLuck: { name: '行商ちゃんとの縁', desc: '行商ちゃんが店を開いている確率 +10%', max: 3, cost: (lv) => 30 + lv * 25 },
  pickupLuck: { name: '落とし物の勘', desc: '床に装備が落ちている確率 +12%', max: 3, cost: (lv) => 35 + lv * 30 },
  restoreUp: { name: '呼び戻しの心得', desc: '行商ちゃんの「力を呼び戻す」で戻るレベル +10%（吸われた分の 50% → 60%…）', max: 3, cost: (lv) => 40 + lv * 35 },
  detourPlus: { name: '道しるべ', desc: '階段を降りるときの寄り道の選択肢 +1（3 つ → 4 つ）', max: 1, cost: () => 120 },
  // 探索（勇者のスキルウェブの、道具と探索のゾーン）
  searchSense: { name: '索敵', desc: (lv, B) => `ミニマップに、まわり ${B.explore.searchRadius[Math.min(3, lv + 1)] === Infinity ? '階のすべて' : `${B.explore.searchRadius[Math.min(3, lv + 1)]} マス`}の敵が映る`, max: 3, cost: (lv) => 50 + lv * 45 },
  stairSense: { name: '階段の気配', desc: (lv, B) => `階段の場所が分かるまでのターン -${B.explore.stairSensePer}（${B.explore.revealStairsTurns - B.explore.stairSensePer * (lv + 1)} ターン）`, max: 2, cost: (lv) => 45 + lv * 40 },
  refill: { name: '補充の心得', desc: '拠点の「補充の箱」で、補充できる道具が増える', max: 3, cost: (lv) => 40 + lv * 40 },
  appraise: { name: '呪いの目利き', desc: '床の装身具が呪われているか、見抜けることがある（1 段ごとに +30%）', max: 3, cost: (lv) => 40 + lv * 35 },
  // ---- 武器（data/weapons.js）。開放は吸われない ----
  unlockFist: { name: '拳の開放', group: 'weapon', noDrain: true, desc: '拳を持っていけるようになる（正面の 1 マス。一撃が重い。触れてしまっても連撃は止まらない）', max: 1, cost: () => 80 },
  unlockSpear: { name: '槍の開放', group: 'weapon', noDrain: true, desc: '槍を持っていけるようになる（前 3 マス ＋ 2 マス先。間合いを保つ）', max: 1, cost: () => 120 },
  unlockBow: { name: '弓の開放', group: 'weapon', noDrain: true, desc: '弓を持っていけるようになる（直線の遠くまで。寄られると弱い）', max: 1, cost: () => 150 },
  unlockStaff: { name: '杖の開放', group: 'weapon', noDrain: true, desc: '杖を持っていけるようになる（直線の先で弾ける。1 発ごとに MP）', max: 1, cost: () => 180 },
  ...Object.fromEntries([['sword', '剣', null], ['fist', '拳', 'unlockFist'], ['spear', '槍', 'unlockSpear'], ['bow', '弓', 'unlockBow'], ['staff', '杖', 'unlockStaff']].map(([id, name, unlock]) => [`mastery_${id}`, {
    name: `${name}の熟練`, group: 'weapon', max: 2, cost: (lv) => 60 + lv * 60,
    when: unlock ? (p) => (p.baseUpgrades?.[unlock] ?? 0) > 0 : null,
    desc: (lv) => lv >= 2 ? `${name}のスキル・能力が、すべて候補に出る（最大）` : `${name}のスキル・能力の候補が増える（スキル +1・能力 +1）`
  }]))
};
