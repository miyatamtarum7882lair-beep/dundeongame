// File: src/data/equipment.js
// 装備の枠：武器・防具・装飾品 ×2（ステータス画面の装備欄）。どれも、その冒険だけ。
//   武器   … 武器の種類（data/weapons.js）ごとの、床に落ちている武器。拾ったときだけ持ち替えられる
//             攻撃力 = 種類の攻撃力 + atk（＋砥石）。hero.weaponItem に入る（無ければ、拠点で選んだ種類の素の武器）
//   防具   … 部位ごとの耐性（resists）。拘束されるたびに、責められた部位を覆う防具が溶かされる（dur）
//             mpRate があると、着ている間は最大MPが増える（hero.armorMp。economy.syncArmorMp）
//             拾ったときだけ着け替えられる。persistent.equipment.armor
//   装飾品 … data/relics.js（呪いを含む）。2 枠。currentRun.relics（着けている）と relicBag（持っている）。
//             ステータス画面で付け替えられる（呪いは外せない）
export const PART_NAMES = { mouth: '口', hand: '手', bust: '胸', hip: '尻', foot: '足' };
export const PARTS = ['mouth', 'bust', 'hand', 'hip', 'foot'];
export const ACCESSORY_SLOTS = 2;

// ---- 武器（type：武器の種類。tier が高いほど深い階で落ちやすい）----
export const WEAPON_ITEMS = {
  steelSword: { type: 'sword', name: '鋼の剣', atk: 5, tier: 1 },
  roseRapier: { type: 'sword', name: '薔薇の細剣', atk: 9, tier: 2 },
  holySword: { type: 'sword', name: '聖騎士の剣', atk: 14, tier: 3 },
  leatherKnuckle: { type: 'fist', name: '革のナックル', atk: 7, tier: 1 },
  ironKnuckle: { type: 'fist', name: '鉄の拳鍔', atk: 13, tier: 2 },
  dragonFist: { type: 'fist', name: '竜鱗の籠手', atk: 20, tier: 3 },
  steelSpear: { type: 'spear', name: '鋼の槍', atk: 5, tier: 1 },
  silverLance: { type: 'spear', name: '銀の長槍', atk: 9, tier: 2 },
  holyLance: { type: 'spear', name: '聖槍', atk: 14, tier: 3 },
  hunterBow: { type: 'bow', name: '狩人の弓', atk: 5, tier: 1 },
  longBow: { type: 'bow', name: '長弓', atk: 9, tier: 2 },
  starBow: { type: 'bow', name: '星読みの弓', atk: 13, tier: 3 },
  oakStaff: { type: 'staff', name: '樫の杖', atk: 5, tier: 1 },
  moonStaff: { type: 'staff', name: '月光の杖', atk: 9, tier: 2 },
  starStaff: { type: 'staff', name: '星屑の杖', atk: 13, tier: 3 }
};

// ---- 防具（resists：部位ごとの耐性）----
export const ARMORS = {
  veilMask: { name: '清めのヴェール', resists: { mouth: 10 }, dur: 24 },
  leatherGauntlet: { name: '革の手甲', resists: { hand: 10 }, dur: 24 },
  ironPlate: { name: '鉄の胸当て', resists: { bust: 10 }, dur: 24 },
  thickTrousers: { name: '厚手のズボン', resists: { hip: 10 }, dur: 24 },
  sturdyBoots: { name: '丈夫なブーツ', resists: { foot: 10 }, dur: 24 },
  travelCoat: { name: '旅人の外套', resists: { mouth: 4, bust: 4, hand: 4, hip: 4, foot: 4 }, dur: 30, mpRate: 0.05 },
  nunHabit: { name: '修道女の外套', resists: { mouth: 8, bust: 8, hip: 4 }, dur: 32, mpRate: 0.12 },
  chainMail: { name: '鎖帷子', resists: { bust: 10, hip: 10, hand: 4 }, dur: 36 },
  knightArmor: { name: '聖騎士の鎧', resists: { bust: 14, hip: 10, hand: 8, foot: 8 }, dur: 44, mpRate: 0.08 },
  // 守りは薄いが、MP の器が大きくなる
  prayerRobe: { name: '祈りの法衣', resists: { mouth: 5, bust: 5 }, dur: 28, mpRate: 0.25 },
  starCape: { name: '星屑のケープ', resists: { hip: 6, foot: 6 }, dur: 30, mpRate: 0.18 },
  // 触れたがりの手袋：攻撃が強くなる代わりに、攻撃するたびに必ず敵のチャームポイントに触れてしまう（剣でも）。落ちていない
  clingyGloves: {
    name: '触れたがりの手袋', resists: { hand: -6 }, dur: 60, noDrop: true, touchAlways: true, attackMul: 1.6,
    desc: '攻撃 ×1.6。そのかわり、攻撃するたびに必ず敵のチャームポイントに触れてしまう（剣でも）'
  }
};

export function makeWeaponItem(id) {
  const d = WEAPON_ITEMS[id];
  return { kind: 'weapon', id, type: d.type, name: d.name, atk: d.atk };
}

export function makeArmor(id) {
  const d = ARMORS[id];
  const item = { kind: 'armor', id, name: d.name, resists: { ...d.resists }, dur: d.dur, maxDur: d.dur };
  if (d.touchAlways) item.touchAlways = true;
  if (d.attackMul) item.attackMul = d.attackMul;
  if (d.mpRate) item.mpRate = d.mpRate;
  return item;
}

/** 防具で増える最大MPの割合 */
export function armorMpRate(item) {
  return item ? (item.mpRate ?? ARMORS[item.id]?.mpRate ?? 0) : 0;
}

/** 防具の説明（耐性＋最大MP）例：胸+10 尻+10・最大MP +12% */
export function armorText(item) {
  const r = armorMpRate(item);
  return `${resistText(item?.resists)}${r ? `・最大MP +${Math.round(r * 100)}%` : ''}`;
}

/** 防具の耐性の短い説明（例：胸+10 尻+10） */
export function resistText(resists) {
  return PARTS.filter((a) => resists?.[a]).map((a) => `${PART_NAMES[a]}${resists[a] > 0 ? '+' : ''}${resists[a]}`).join(' ');
}
