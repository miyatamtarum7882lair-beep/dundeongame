// File: src/data/shopCatalog.js
// アイテム・装備・敵からの贈り物・拠点の強化の一覧（名前と説明）。数値は balance.js の economy / gifts / merchant / baseCamp。
import { ENEMIES_BY_ID } from './enemies.js';

// 消耗品。保存先は persistent.consumables[id]（個数）
export const ITEMS = {
  soothingIncense: { icon: '♨', name: '安らぎの香', price: 60, desc: '蓄積デバフのゲージをすべて 3 下げる' },
  purifyingDrop: { icon: '◍', name: '浄めの雫', price: 50, desc: '一時的な状態異常（魅了・油断など）をすべて消す' },
  manaVial: { icon: '⚗', name: '魔力の小瓶', price: 40, desc: 'MP を最大値の 40% 回復する' },
  charmAmulet: { name: '身代わりのお守り', price: 150, desc: '持っているだけで、絶頂の瞬間の吸い上げを 1 回だけ防ぐ（自動で消費）', passive: true },
  lurePerfume: { icon: '❦', name: '誘惑の香水', price: 80, desc: 'この階の敵をすべて呼び寄せる。20 ターンの間、倒した敵の経験値が 1.5 倍' },
  uncurseCharm: { icon: '✧', name: '解呪の札', price: 120, desc: '着けている呪いの装身具を、すべて外す（祝福の装身具は残る）' },
  // 堕ち度を操作する（data/corruption.js の corruptionShift）
  fallNectar: { icon: '❣', name: '堕落の蜜', price: 60, desc: '堕ち度が 12 点上がる。甘さで MP が最大値の 30% 回復する' },
  purityWater: { icon: '✧', name: '清めの聖水', price: 140, desc: '堕ち度が 12 点下がる（0 より下にはならない）' }
};
export const ITEM_IDS = Object.keys(ITEMS);

// 部位ごとの装備（チャームポイントへの耐性が上がる）。拘束されるたびに溶かされて耐久が減る
export const SLOTS = ['mouth', 'hand', 'bust', 'hip', 'foot'];
export const SLOT_NAMES = { mouth: '口', hand: '手', bust: '胸', hip: '尻', foot: '足' };
export const GEAR = {
  veilMask: { slot: 'mouth', name: '清めのヴェール', resist: 8, dur: 24, price: 90 },
  silverMask: { slot: 'mouth', name: '銀糸の口当て', resist: 15, dur: 40, price: 210 },
  leatherGauntlet: { slot: 'hand', name: '革の手甲', resist: 8, dur: 24, price: 90 },
  holyGauntlet: { slot: 'hand', name: '聖銀のガントレット', resist: 15, dur: 40, price: 210 },
  ironPlate: { slot: 'bust', name: '鉄の胸当て', resist: 8, dur: 24, price: 90 },
  blessedPlate: { slot: 'bust', name: '祝福の胸甲', resist: 15, dur: 40, price: 210 },
  thickTrousers: { slot: 'hip', name: '厚手のズボン', resist: 8, dur: 24, price: 90 },
  chainGirdle: { slot: 'hip', name: '鎖帷子の腰当て', resist: 15, dur: 40, price: 210 },
  sturdyBoots: { slot: 'foot', name: '丈夫なブーツ', resist: 8, dur: 24, price: 90 },
  knightGreaves: { slot: 'foot', name: '聖騎士の脛当て', resist: 15, dur: 40, price: 210 },
  // 触れたがりの手袋：攻撃が強くなる代わりに、攻撃するたびに必ず敵のチャームポイントに触れてしまう（剣でも）
  clingyGloves: {
    slot: 'hand', noDrop: true, name: '触れたがりの手袋', resist: -6, dur: 60, price: 120, touchAlways: true, attackMul: 1.6,
    desc: '攻撃 ×1.6。そのかわり、攻撃するたびに必ず敵のチャームポイントに触れてしまう（剣でも）。手への耐性 -6'
  }
};

// 敵からの贈り物（呪いの装備）。誘惑に乗ったときなどに、無理やり着けさせられる
export const GIFT_NOUN = { mouth: '刻印', hand: '手袋', bust: 'ブラ', hip: 'パンツ', foot: '靴下' };
export const GIFT_LINES = {
  mouth: ['はい、わたしの印♡ ちゅっ……これ、消えないからね？', 'もう一回、上から押してあげる♡ もっと濃くなったね'],
  hand: ['手袋、はめてあげる♡ これで、ずっとわたしの手を思い出すね', 'ほら、ぎゅって♡ 指の間まで、わたしの形になってく'],
  bust: ['このブラ、着けて？♡ わたしの匂い、ついてるでしょ', 'ふふ、まだ着けてくれてるんだ♡ じゃあ、もっと締めてあげる'],
  hip: ['パンツ、穿かせてあげる♡ 脱いじゃだめだよ？', 'わたしのパンツ、気に入ってくれた？♡ もっと食い込ませてあげる'],
  foot: ['靴下、履かせてあげる♡ 一歩ごとに、わたしを思い出すの', 'その靴下で歩くたびに……わたしに踏まれてるみたいでしょ♡']
};
export const GIFT_ACHE = {
  mouth: '唇の刻印が、熱く疼く……',
  hand: '手袋の中で、指先が甘く痺れる……',
  bust: 'ブラが、きゅっと胸を締めつける……',
  hip: 'パンツが食い込んで、腰が勝手に揺れる……',
  foot: '靴下の中で、足の裏がくすぐったく疼く……'
};

export function giftName(raceId, slot) {
  return `${ENEMIES_BY_ID[raceId]?.name ?? raceId}の${GIFT_NOUN[slot] ?? '贈り物'}`;
}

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
