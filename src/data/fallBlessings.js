// File: src/data/fallBlessings.js
// 堕ちるほど得るもの。堕ち度（corruption.js の段階 0〜5）に応じて、
//   ・拠点の報酬（雪辱ポイント）が増える
//   ・堕ち度でひらく専用の交換所（雪辱ポイントで交換）
//   ・段階ごとの特別な能力（恩恵）
// 恩恵は「与えるダメージ」「脱出に必要なクリック数」には触れない。
import { corruptionState, CORRUPTION } from './corruption.js';
import { ITEMS } from './shopCatalog.js';

export function fallLevel(persistent) {
  return corruptionState(persistent).level;
}

// 段階ごとの恩恵（その段階以上で、ずっと効く）
export const FALL_BLESSINGS = [
  { level: 1, id: 'sweetBreath', name: '甘い呼吸', desc: '誘いに自分から乗ると、MP が少し戻る（最大MPの 5%）' },
  { level: 2, id: 'meltSkin', name: 'とろけ肌', desc: '絶頂で減る HP が 15% 少なくなる' },
  { level: 3, id: 'drownJoy', name: '溺れる悦び', desc: '吸われた経験値の一部が、所持金になって戻ってくる' },
  { level: 4, id: 'thrallNectar', name: '虜の甘露', desc: '行商ちゃんへの経験値払いが 20% 安くなる' },
  { level: 5, id: 'fallenGrace', name: '堕落の祝福', desc: 'ダンジョンに入るたび、アイテムを1つもらえる' }
];

export function hasBlessing(persistent, id) {
  const b = FALL_BLESSINGS.find((x) => x.id === id);
  return Boolean(b) && fallLevel(persistent) >= b.level;
}

// 雪辱ポイントの倍率
export function fallRpMul(persistent, B) {
  return 1 + B.fall.rpPerLevel * fallLevel(persistent);
}

// 堕ち度でひらく交換所（雪辱ポイントで交換）
export const FALL_EXCHANGE = [
  { id: 'sweetVials', level: 1, cost: 30, name: '甘い小瓶の詰め合わせ', give: { items: { manaVial: 3 } } },
  { id: 'calmSet', level: 2, cost: 45, name: '鎮めの香りセット', give: { items: { soothingIncense: 2, purifyingDrop: 1 } } },
  { id: 'thrallCharm', level: 3, cost: 60, name: '虜のお守り', give: { items: { charmAmulet: 1 } } },
  { id: 'nectarPouch', level: 4, cost: 40, name: '甘露の財布', give: { gold: 300 } },
  { id: 'fallenKit', level: 5, cost: 90, name: '堕ちた者の宝箱', give: { items: { manaVial: 2, soothingIncense: 2, purifyingDrop: 2, lurePerfume: 1, charmAmulet: 1 } } }
];

export function exchangeText(entry) {
  const parts = Object.entries(entry.give.items ?? {}).map(([id, n]) => `${ITEMS[id]?.name ?? id}×${n}`);
  if (entry.give.gold) parts.push(`${entry.give.gold} G`);
  return parts.join('、');
}

/** 交換する。足りなければ理由の文字列、できたら null */
export function doExchange(save, entry) {
  const p = save.persistent;
  if (fallLevel(p) < entry.level) return `堕ち度「${CORRUPTION.names[entry.level]}」でひらく`;
  if ((p.rp ?? 0) < entry.cost) return '雪辱ポイントが足りない';
  p.rp -= entry.cost;
  for (const [id, n] of Object.entries(entry.give.items ?? {})) p.consumables[id] = (p.consumables[id] ?? 0) + n;
  if (entry.give.gold) save.currentRun.gold = (save.currentRun.gold ?? 0) + entry.give.gold;
  return null;
}
