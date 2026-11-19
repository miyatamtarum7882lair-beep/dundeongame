// File: src/data/conditioning.js
// 主人公の「一時状態」（一時的なバフ・デバフ）の定義。右下の状態の欄に出る。
//
// 一時状態（STATUSES）。2026-11 の整理で、型ごとの予備に絞った（docs/debuffs.md）
//   mult: 倍率（evade 回避率 / escapeNeed 脱出必要数 / drainTaken 受けるドレイン）
//   stun: 付与時に主人公の行動を失わせるターン数
//   graceTurns: 解除後、同じ状態にかからない猶予（無限拘束の防止）
//   backBind: 拘束が背面拘束になる（attrs の属性の拘束だけ）
//   consumeOnBind: 次の拘束で使い切る
// 子ごとの蓄積デバフ（ゲージ → 発症 → 永続段階）は、2026-11 の作り直しで外した（docs/debuffs.md）。
// 永続デバフは「◯◯に弱い」（data/weaknesses.js）が、果てる・負けるたびに直接付く。ここは空のまま（ゲージの仕組みは何もしない）
export const CONDITIONS = {};

// 一時状態は、型ごとに 1 つずつの「予備」に絞った（2026-11。昔の敵の名残は外した）。新しい子は、ここから使い回す。
//   動けない     charmed 魅了（1T）・asleep 睡眠（2T）・pinned 移動不能（歩けない）
//   避けにくい   inattentive 注意散漫・careless 油断（＋抜け出しにくい）
//   抜け出しにくい limp 骨抜き・unfocused 集中力低下（もがきが弱い）・dependent 依存（＋吸われやすい）
//   吸われやすい weakExposed 弱点看破（経験値）・tempted 誘惑受容（次の拘束で使い切る）
//   拘束の向き   offBalance 体勢崩し（お尻の拘束が背面に）
//   見る         gazeLocked 目が離せない（見つめ続けた）・charmBurn 焼き付き（見せつけ返し）・dreamFog 夢の霧（視界が狭まる）
//   部位の癖     handLed 指絡めの契り（攻撃のたびに触れてしまう）・footTamed 踏みしだきの躾け（歩くと足がもつれる）
//   漏れる       manaLeak 魔力漏出（毎ターン MP が漏れる）
//   しくみ       condensed 凝縮（暴発寸前。combatSolo.js）
export const STATUSES = {
  charmed: { name: '魅了', color: '#ff4fa3', stun: 1, mult: { evade: 0 }, graceTurns: 3 },
  asleep: { name: '睡眠', color: '#ffa6cf', stun: 2, mult: { evade: 0, escapeNeed: 1.2 }, graceTurns: 4 },
  pinned: { name: '移動不能', color: '#ff4fa3', stun: 1, mult: { evade: 0.3 }, graceTurns: 2 },
  inattentive: { name: '注意散漫', color: '#ff9fd6', mult: { evade: 0.6 } },
  careless: { name: '油断', color: '#ff8fc8', mult: { evade: 0.6, escapeNeed: 1.2 } },
  limp: { name: '骨抜き', color: '#ff5c9d', mult: { evade: 0.6, escapeNeed: 1.3 } },
  unfocused: { name: '集中力低下', color: '#ff8fbf', mult: { struggle: 0.65, escapeNeed: 1.1 } },
  dependent: { name: '依存', color: '#ff9ccb', mult: { escapeNeed: 1.3, drainTaken: 1.1 } },
  weakExposed: { name: '弱点看破', color: '#ff3fa0', mult: { expTaken: 1.6 } },
  tempted: { name: '誘惑受容', color: '#ff4fa3', mult: { drainTaken: 1.3, escapeNeed: 1.25 }, consumeOnBind: true },
  offBalance: { name: '体勢崩し', color: '#ff7fb0', mult: { evade: 0.5 }, backBind: true, attrs: ['hip'] },
  gazeLocked: { name: '目が離せない', color: '#ff6fb8', mult: { evade: 0.7, drainTaken: 1.1 } },
  charmBurn: { name: '焼き付き', color: '#ff6fb8', mult: { evade: 0.85 } },
  dreamFog: { name: '夢の霧', color: '#ffb3e0', mult: { evade: 0.85 } },
  handLed: { name: '指絡めの契り', color: '#ffb36b', mult: {} },
  footTamed: { name: '踏みしだきの躾け', color: '#c58bff', mult: {} },
  manaLeak: { name: '魔力漏出', color: '#c9a6ff', mpLeak: 0.03 },
  condensed: { name: '凝縮（暴発寸前）', color: '#ff2d86' }
};

// 外した一時状態 → いちばん近い予備（まだその名前で付けているしくみ：こすり合わせ・連携・組み合わせ技など）。null は付かない
export const STATUS_ALIAS = {
  feinted: 'inattentive', flustered: 'inattentive', dazzled: 'dreamFog', fairyDust: 'dreamFog',
  doubleSoaked: 'dependent', slowed: 'careless', cowed: 'careless',
  weakened: 'limp', obedient: 'limp', cornered: 'limp',
  exhausted: 'unfocused', tripped: 'pinned', shadowSewn: 'pinned',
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
export const STAGE5_EFFECT = 'その子が見えている間、毎ターン MP がその子へ流れ込む・その子の見せつけが来やすい';

/** 永続段階の表示：I〜IV は「名前 段階」、V は特別な名前 */
export function condStageLabel(id, stage) {
  const name = CONDITIONS[id]?.name ?? id;
  if (stage >= 5) return `${STAGE5_NAMES[id] ?? name}（${name} V）`;
  return stage > 0 ? `${name} ${PERMANENT_STAGE_NAMES[stage]}` : name;
}
