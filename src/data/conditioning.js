// File: src/data/conditioning.js
// 主人公の「一時状態」（一時的なバフ・デバフ）の定義。右下の状態の欄に出る。
//
// 一時状態（STATUSES）。2026-11 の整理で、型ごとの予備に絞った（docs/debuffs.md）
//   mult: 倍率（evade 回避率 / escapeNeed 脱出必要数 / drainTaken 吸われる経験値）
//   def: 防御力の増減（2026-12-29。削られる我慢だけに効く。battle/defense.js）
//   stun: 付与時に主人公の行動を失わせるターン数
//   graceTurns: 解除後、同じ状態にかからない猶予（無限拘束の防止）
//   backBind: 拘束が背面拘束になる（attrs の属性の拘束だけ）
//   consumeOnBind: 次の拘束で使い切る
// 子ごとの蓄積デバフ（ゲージ → 発症 → 永続段階）は、2026-11 の作り直しで外した（docs/debuffs.md）。
// 永続デバフは「◯◯に弱い」（data/weaknesses.js）が、果てる・負けるたびに直接付く。ここは空のまま（ゲージの仕組みは何もしない）
export const CONDITIONS = {};

// 一時状態（2026-11-24 の作り直し）：分かりやすく、10 種類に絞った。効き目の似ていたものは、ひとつにまとめた（STATUS_ALIAS）
//   動き     charmed 動けない（行動できない）・footTamed 足どめ（歩くと足がもつれる・避けにくい・お尻の拘束が背中から）
//   回避     gazeLocked 見とれ（避けにくい・防御力と、吸われる経験値も少し）
//   視界     dreamFog 夢の霧（見える範囲が狭い）
//   拘束     limp 骨抜き（抜け出しにくい・防御力が下がる）
//   ドレイン weakExposed 吸われやすい（防御力が下がる・経験値を多く吸われる）
//   MP       manaLeak 魔力漏れ（毎ターン MP が漏れる）
//   攻撃力   handLed 脱力（攻撃力が下がる・ときどき触れてしまう）
//   技       （封印：combat.heroSealed。状態の欄には、ここと同じ形で出す）
//   防御力   （守りくずれ：combatDefense.js。重なって、少しずつ戻る。状態の欄には、ここと同じ形で出す）
//   しくみ   condensed 暴発寸前（combatSolo.js）
//   上限：攻撃力は 50% より下がらない（attackFloor）／抜け出すのに要る回数は +50% まで（combatBind の escape.maxMul）
export const STATUSES = {
  charmed: { name: '動けない', color: '#ff4fa3', stun: 1, mult: { evade: 0 }, graceTurns: 3 },
  footTamed: { name: '足どめ', color: '#c58bff', mult: { evade: 0.6 }, backBind: true, attrs: ['hip'] },
  gazeLocked: { name: '見とれ', color: '#ff6fb8', def: -10, mult: { evade: 0.6, drainTaken: 1.1 } },
  dreamFog: { name: '夢の霧', color: '#ffb3e0', mult: { evade: 0.85 } },
  limp: { name: '骨抜き', color: '#ff5c9d', def: -15, mult: { escapeNeed: 1.3, struggle: 0.8 } },
  weakExposed: { name: '吸われやすい', color: '#ff3fa0', def: -25, mult: { drainTaken: 1.25, expTaken: 1.4 } },
  manaLeak: { name: '我慢のゆるみ', color: '#c9a6ff', mpLeak: 0.03 },
  handLed: { name: '脱力', color: '#ffb36b', mult: { attack: 0.7 }, touchChance: 0.3 },
  condensed: { name: '暴発寸前', color: '#ff2d86' },
  aphro: { name: '媚薬', color: '#ff5fb0', def: -15, mult: { drainTaken: 1.15, expTaken: 1.1 } }   // ウィッチサキュバスの媚薬（重なりは run.aphro。combatSpill.aphroGain）
};
/** 攻撃力の下がり方の下限（状態異常をいくつ重ねても、これより下がらない） */
export const ATTACK_FLOOR = 0.5;

// まとめた一時状態 → まとめ先（今もその名前で付けているしくみのために）。null は付かない
export const STATUS_ALIAS = {
  asleep: 'charmed', pinned: 'charmed', tripped: 'charmed', shadowSewn: 'charmed',
  offBalance: 'footTamed', slowed: 'footTamed', cowed: 'footTamed',
  charmBurn: 'gazeLocked', inattentive: 'gazeLocked', careless: 'gazeLocked', feinted: 'gazeLocked', flustered: 'gazeLocked',
  dazzled: 'dreamFog', fairyDust: 'dreamFog',
  unfocused: 'limp', obedient: 'limp', cornered: 'limp', exhausted: 'limp',
  dependent: 'weakExposed', tempted: 'weakExposed', doubleSoaked: 'weakExposed',
  weakened: 'handLed',
  fretful: null, leashed: null, pointSealed: null, relicSealed: null
};

/** 一時状態の ID を、いまある予備に直す（無ければ null） */
export function statusIdOf(id) {
  if (STATUSES[id]) return id;
  return Object.prototype.hasOwnProperty.call(STATUS_ALIAS, id) ? STATUS_ALIAS[id] : null;
}

export const PERMANENT_STAGE_NAMES = ['', 'I', 'II', 'III', 'IV', 'V'];

// 永続段階 V（最終段階）の、その子ならではの名前
export const STAGE5_NAMES = {};

// 永続段階 V の効果（虜の刻印）。数値は balance.js の conditioning.stage5
export const STAGE5_EFFECT = 'その子が見えている間、毎ターン我慢が削れていく・その子の見せつけが来やすい';

/** 永続段階の表示：I〜IV は「名前 段階」、V は特別な名前 */
export function condStageLabel(id, stage) {
  const name = CONDITIONS[id]?.name ?? id;
  if (stage >= 5) return `${STAGE5_NAMES[id] ?? name}（${name} V）`;
  return stage > 0 ? `${name} ${PERMANENT_STAGE_NAMES[stage]}` : name;
}
