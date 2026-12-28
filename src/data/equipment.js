// File: src/data/equipment.js
// 装備の枠：武器・防具（ステータス画面の装備欄）。どれも、その冒険だけ。装飾品はレリックにまとめた（data/relics.js。2026-11-24）
//   武器   … 武器の種類（data/weapons.js）ごとの、床に落ちている武器。拾ったときだけ持ち替えられる
//             攻撃力 = 種類の攻撃力 + atk（＋砥石）。hero.weaponItem に入る（無ければ、拠点で選んだ種類の素の武器）
//   防具   … 部位ごとの耐性（resists）。拘束されるたびに、責められた部位を覆う防具が溶かされる（dur）
//             mpRate があると、着ている間は最大MPが増える（hero.armorMp。economy.syncArmorMp）
//             拾ったときだけ着け替えられる。persistent.equipment.armor
export const PART_NAMES = { mouth: '口', hand: '手', bust: '胸', hip: '尻', foot: '足' };
export const PARTS = ['mouth', 'bust', 'hand', 'hip', 'foot'];

// ---- 武器（type：武器の種類。tier が高いほど深い階で落ちやすい）----
//   ダンジョンに落ちているのは、いま持っている種類の武器だけ（battle/pickups.js の rollWeaponItem）
//   eff：武器の効果（battle/heroBonus.js の relicEff に合わさる。装飾品と同じ名前の効果は、同じように効く）
//     attackMul 攻撃 ×／comboAdd 連撃率 +／comboMaxAdd 連撃の上限 +／chainAdd 剣：連撃 1 回ごとの上乗せ +
//     firstStrike 無傷の子へ ×／eliteMul エリートへ ×／lowMpAttack MP が 3 割以下のとき ×／killHeal 倒すたび最大MPの + が戻る
//     touchAdd 拳：さわり率 +（マイナスで減る）／touchDamage 拳：触れてしまっても、この割合のダメージ
//     farMulAdd 槍：2 マス先の威力 +／pushAdd 槍：押し返す確率 +／nearMulAdd 弓：隣の子への威力 +／rangeAdd 弓・杖の射程 +
//     splashAdd 杖：まわりへの威力 +／resistAll 全部位の耐性 +／def 防御力 +
//     densityMul 経験値が濃くなる量 ×／expMul 倒したときの経験値 ×／goldMul 拾うお金 ×
export const WEAPON_ITEMS = {
  // 剣：連撃で押し切る
  steelSword: { type: 'sword', name: '鋼の剣', atk: 5, tier: 1, desc: '素直な剣' },
  twinEdge: { type: 'sword', name: '双刃の剣', atk: 3, tier: 1, eff: { comboAdd: 0.05, comboMaxAdd: 1 }, desc: '連撃率 +5%・連撃の上限 +1' },
  roseRapier: { type: 'sword', name: '薔薇の細剣', atk: 9, tier: 2, eff: { comboAdd: 0.08 }, desc: '連撃率 +8%' },
  heartbreaker: { type: 'sword', name: '初恋破りの剣', atk: 7, tier: 2, eff: { firstStrike: 1.4 }, desc: '無傷の子へのダメージ +40%' },
  bloodBlade: { type: 'sword', name: '吸い返しの刃', atk: 11, tier: 2, eff: { killHeal: 0.04, def: -10 }, desc: '倒すたびに我慢の最大値の 4% が戻る／防御力 -10' },
  chainSaber: { type: 'sword', name: '連鎖のサーベル', atk: 10, tier: 3, eff: { chainAdd: 0.1 }, desc: '連撃が続くほど、さらに強くなる（1 回ごとに +10%）' },
  holySword: { type: 'sword', name: '聖騎士の剣', atk: 14, tier: 3, eff: { eliteMul: 1.2 }, desc: 'エリートへのダメージ +20%' },
  // 拳：一撃が重い。触れてしまう危うさ
  leatherKnuckle: { type: 'fist', name: '革のナックル', atk: 7, tier: 1, desc: '素直なナックル' },
  silkGlove: { type: 'fist', name: '絹の手袋', atk: 4, tier: 1, eff: { touchAdd: -0.06 }, desc: 'さわり率 -6%' },
  ironKnuckle: { type: 'fist', name: '鉄の拳鍔', atk: 13, tier: 2, desc: '重い一撃' },
  catPawMitt: { type: 'fist', name: '肉球ミトン', atk: 9, tier: 2, eff: { touchDamage: 0.5 }, desc: '触れてしまっても、半分のダメージは入る' },
  monkWrap: { type: 'fist', name: '修行僧の拳布', atk: 10, tier: 2, eff: { comboAdd: 0.1, touchAdd: -0.03 }, desc: '連撃率 +10%・さわり率 -3%' },
  dragonFist: { type: 'fist', name: '竜鱗の籠手', atk: 20, tier: 3, eff: { touchAdd: 0.04 }, desc: 'とても重いが、さわり率 +4%' },
  sinfulKnuckle: { type: 'fist', name: '罪深いナックル', atk: 26, tier: 3, eff: { touchAdd: 0.12, densityMul: 1.2 }, desc: 'いちばん重いが、さわり率 +12%・経験値が濃くなりやすい' },
  // 槍：間合いを保つ
  steelSpear: { type: 'spear', name: '鋼の槍', atk: 5, tier: 1, desc: '素直な槍' },
  longPike: { type: 'spear', name: '長柄のパイク', atk: 3, tier: 1, eff: { farMulAdd: 0.25 }, desc: '2 マス先の子へ、さらに +25%' },
  silverLance: { type: 'spear', name: '銀の長槍', atk: 9, tier: 2, eff: { pushAdd: 0.15 }, desc: '押し返す確率 +15%' },
  hookSpear: { type: 'spear', name: '鉤槍', atk: 7, tier: 2, eff: { pushAdd: 0.35 }, desc: '押し返す確率 +35%（近寄らせない）' },
  guardHalberd: { type: 'spear', name: '守りの斧槍', atk: 6, tier: 2, eff: { resistAll: 5, def: 15 }, desc: '防御力 +15・すべての部位の耐性 +5' },
  dragoonLance: { type: 'spear', name: '竜騎士の槍', atk: 12, tier: 3, eff: { firstStrike: 1.3, farMulAdd: 0.15 }, desc: '無傷の子へ +30%・2 マス先へ +15%' },
  holyLance: { type: 'spear', name: '聖槍', atk: 14, tier: 3, eff: { eliteMul: 1.2 }, desc: 'エリートへのダメージ +20%' },
  // 弓：遠くから射る
  hunterBow: { type: 'bow', name: '狩人の弓', atk: 5, tier: 1, desc: '素直な弓' },
  shortBow: { type: 'bow', name: '短弓', atk: 3, tier: 1, eff: { nearMulAdd: 0.35 }, desc: '隣の子にも、弱くなりにくい' },
  longBow: { type: 'bow', name: '長弓', atk: 9, tier: 2, eff: { rangeAdd: 1 }, desc: '射程 +1' },
  eagleBow: { type: 'bow', name: '鷹の目の弓', atk: 6, tier: 2, eff: { rangeAdd: 2 }, desc: '射程 +2' },
  rapidBow: { type: 'bow', name: '連弩', atk: 6, tier: 2, eff: { comboAdd: 0.12 }, desc: '連撃率 +12%' },
  heartPiercer: { type: 'bow', name: 'ハート射抜きの弓', atk: 11, tier: 3, eff: { eliteMul: 1.3, expMul: 1.1 }, desc: 'エリートへ +30%・倒したときの経験値 +10%' },
  starBow: { type: 'bow', name: '星読みの弓', atk: 13, tier: 3, eff: { rangeAdd: 1 }, desc: '射程 +1' },
  // 杖：遠くを撃つ（2026-11-27：撃つたびに使っていた MP は、無くした）
  oakStaff: { type: 'staff', name: '樫の杖', atk: 5, tier: 1, desc: '素直な杖' },
  thriftWand: { type: 'staff', name: '節約の小杖', atk: 2, tier: 1, eff: { splashAdd: 0.15 }, desc: 'まわりに弾ける威力 +15%' },
  moonStaff: { type: 'staff', name: '月光の杖', atk: 10, tier: 2, desc: '澄んだ光の杖' },
  burstRod: { type: 'staff', name: '炸裂の杖', atk: 7, tier: 2, eff: { splashAdd: 0.3 }, desc: 'まわりに弾ける威力 +30%' },
  prayerStaff: { type: 'staff', name: '祈りの杖', atk: 6, tier: 2, eff: { killHeal: 0.03 }, desc: '倒すたびに、我慢が最大の 3% 戻る' },
  starStaff: { type: 'staff', name: '星屑の杖', atk: 13, tier: 3, eff: { splashAdd: 0.15 }, desc: 'まわりに弾ける威力 +15%' },
  abyssStaff: { type: 'staff', name: '深淵の杖', atk: 15, tier: 3, eff: { lowMpAttack: 1.5 }, desc: 'とても強い。我慢が 3 割以下だと、さらに ×1.5' }
};

// ---- 防具（resists：部位ごとの耐性・def：防御力。どちらも着ているあいだだけ。def は、傷むほど薄くなる）----
export const ARMORS = {
  veilMask: { name: '清めのヴェール', def: 6, resists: { mouth: 10 }, dur: 24 },
  leatherGauntlet: { name: '革の手甲', def: 10, resists: { hand: 10 }, dur: 24 },
  ironPlate: { name: '鉄の胸当て', def: 20, resists: { bust: 10 }, dur: 24 },
  thickTrousers: { name: '厚手のズボン', def: 10, resists: { hip: 10 }, dur: 24 },
  sturdyBoots: { name: '丈夫なブーツ', def: 10, resists: { foot: 10 }, dur: 24 },
  travelCoat: { name: '旅人の外套', def: 12, resists: { mouth: 4, bust: 4, hand: 4, hip: 4, foot: 4 }, dur: 30, mpRate: 0.05 },
  nunHabit: { name: '修道女の外套', def: 10, resists: { mouth: 8, bust: 8, hip: 4 }, dur: 32, mpRate: 0.12 },
  chainMail: { name: '鎖帷子', def: 30, resists: { bust: 10, hip: 10, hand: 4 }, dur: 36 },
  knightArmor: { name: '聖騎士の鎧', def: 45, resists: { bust: 14, hip: 10, hand: 8, foot: 8 }, dur: 44, mpRate: 0.08 },
  // 守りは薄いが、MP の器が大きくなる
  prayerRobe: { name: '祈りの法衣', def: 6, resists: { mouth: 5, bust: 5 }, dur: 28, mpRate: 0.25 },
  starCape: { name: '星屑のケープ', def: 8, resists: { hip: 6, foot: 6 }, dur: 30, mpRate: 0.18 },
  // 触れたがりの手袋：攻撃が強くなる代わりに、攻撃するたびに必ず敵のチャームポイントに触れてしまう（剣でも）。落ちていない
  clingyGloves: {
    name: '触れたがりの手袋', def: -10, resists: { hand: -6 }, dur: 60, noDrop: true, touchAlways: true, attackMul: 1.6,
    desc: '攻撃 ×1.6。そのかわり、攻撃するたびに必ず敵のチャームポイントに触れてしまう（剣でも）'
  }
};

export function makeWeaponItem(id) {
  const d = WEAPON_ITEMS[id];
  return { kind: 'weapon', id, type: d.type, name: d.name, atk: d.atk, desc: d.desc ?? '' };
}

/** 武器の効果（拾った武器。素の武器は無し） */
export function weaponItemEff(item) {
  return item ? WEAPON_ITEMS[item.id]?.eff ?? {} : {};
}

export function makeArmor(id) {
  const d = ARMORS[id];
  const item = { kind: 'armor', id, name: d.name, resists: { ...d.resists }, dur: d.dur, maxDur: d.dur };
  if (d.def) item.def = d.def;
  if (d.touchAlways) item.touchAlways = true;
  if (d.attackMul) item.attackMul = d.attackMul;
  if (d.mpRate) item.mpRate = d.mpRate;
  return item;
}

/** 防具の、いまの防御力（傷むほど薄くなる。溶けきる前でも balance.defense.wornKeep ぶんは残る） */
export function armorDefense(item, B, keep = B.defense.wornKeep) {
  const def = item ? item.def ?? ARMORS[item.id]?.def ?? 0 : 0;
  if (!(def > 0)) return def;
  const left = item.maxDur > 0 ? Math.max(0, Math.min(1, item.dur / item.maxDur)) : 1;
  return Math.ceil(def * (keep + (1 - keep) * left));
}

/** 防具で増える最大MPの割合 */
export function armorMpRate(item) {
  return item ? (item.mpRate ?? ARMORS[item.id]?.mpRate ?? 0) : 0;
}

/** 防具の説明（防御力＋耐性＋最大MP）例：防御力 +30・耐性 胸+10 尻+10・我慢の最大値 +12%。B があれば、傷んだぶんを引いた、いまの防御力 */
export function armorText(item, B = null) {
  const r = armorMpRate(item);
  const def = B ? armorDefense(item, B) : item?.def ?? ARMORS[item?.id]?.def ?? 0;
  const res = resistText(item?.resists);
  return [def ? `防御力 ${def > 0 ? '+' : ''}${def}` : '', res ? `耐性 ${res}` : '', r ? `我慢の最大値 +${Math.round(r * 100)}%` : ''].filter(Boolean).join('・');
}

/** 防具の耐性の短い説明（例：胸+10 尻+10） */
export function resistText(resists) {
  return PARTS.filter((a) => resists?.[a]).map((a) => `${PART_NAMES[a]}${resists[a] > 0 ? '+' : ''}${resists[a]}`).join(' ');
}
