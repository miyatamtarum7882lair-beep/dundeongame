// File: src/data/conditioning.js
// 主人公の「蓄積デバフ」（v4）と「一時状態」の定義。数値は balance.js の conditioning。
//
// 蓄積デバフ（CONDITIONS）
//   敵の技を受けるたびにゲージが増える。warnAt で前兆、onsetAt で発症（onsetStatus を付与）、
//   dangerAt 以上が危険域。異なる階で permanentOnsets 回発症すると、永続段階（I〜IV）が1つ進む。
//   boost: ゲージが発症域にある間、source の敵から受けるドレインと脱出必要数が増える。
//
// 一時状態（STATUSES）
//   mult: 倍率（evade 回避率 / escapeNeed 脱出必要数 / drainTaken 受けるドレイン）
//   stun: 付与時に主人公の行動を失わせるターン数
//   graceTurns: 解除後、同じ状態にかからない猶予（無限拘束の防止）
//   backBind: 拘束が背面拘束になる（attrs の属性の拘束だけ）
//   consumeOnBind: 次の拘束で使い切る
// 子ごとの蓄積デバフは、作り直し（docs/rework-plan.md）で外した。新しい子は、ひとり 1 つここに足す
export const CONDITIONS = {
  // 新しい子（docs/girls/<子のID>.md）。その子の通常攻撃が当たると溜まる
  thiefCarefree: {
    name: 'カモ癖',
    source: 'thiefChan',
    color: '#ffd36b',
    onsetStatus: 'careless',
    onsetTurns: 3,
    boost: { drain: 0.06, escape: 0 },
    hint: 'シーフちゃんに、背中を見せないと防げる'
  },
  kissLinger: {
    name: 'キスの余韻',
    source: 'kissDevil',
    color: '#ff4f9a',
    onsetStatus: 'charmed',
    onsetTurns: 1,
    boost: { drain: 0.07, escape: 0 },
    hint: 'キス小悪魔のキスを避けると防げる'
  },
  peachScent: {
    name: '桃の残り香',
    source: 'peachGal',
    color: '#ff9fc8',
    onsetStatus: 'inattentive',
    onsetTurns: 3,
    boost: { drain: 0.06, escape: 0 },
    hint: 'ももちゃんのもやから離れると防げる'
  },
  maidRecorded: {
    name: '記録された癖',
    source: 'jitoMaid',
    color: '#8fa3c8',
    onsetStatus: 'weakExposed',
    onsetTurns: 2,
    boost: { drain: 0.06, escape: 0 },
    hint: 'メイドさんの前で、同じ動きをくり返さないと防げる'
  },
  sweetDepend: {
    name: '甘えぐせ',
    source: 'sweetOnee',
    color: '#ffc6dc',
    onsetStatus: 'dependent',
    onsetTurns: 3,
    boost: { drain: 0.07, escape: 0 },
    hint: '甘やかしお姉さんに、なでられないと防げる'
  }
};

export const STATUSES = {
  careless: { name: '油断', color: '#ff8fc8', mult: { evade: 0.6, escapeNeed: 1.2 } },
  charmed: { name: '魅了', color: '#ff4fa3', stun: 1, mult: { evade: 0 }, graceTurns: 3 },
  // 焦らされたまま拘束から逃げた：溜まったものが残っていて、何かが当たると暴発する（battle/combatSolo.js）
  condensed: { name: '凝縮（暴発寸前）', color: '#ff2d86' },
  inattentive: { name: '注意散漫', color: '#ff9fd6', mult: { evade: 0.6 } },
  offBalance: { name: '体勢崩し', color: '#ff7fb0', mult: { evade: 0.5 }, backBind: true, attrs: ['hip'] },
  feinted: { name: '目移り', color: '#ffb3d9', mult: { evade: 0.5 } },
  // マウスで敵を見つめ続けた（gaze.js）。見つめている間は切れない
  gazeLocked: { name: '目が離せない', color: '#ff6fb8', mult: { evade: 0.7, drainTaken: 1.1 } },
  // 同じ部位を何人もに責められた余韻（二重責めなど）
  doubleSoaked: { name: '重ね責めの余韻', color: '#ff2d86', mult: { evade: 0.7, drainTaken: 1.15 } },
  handLed: { name: '指絡めの契り', color: '#ffb36b', mult: {} },     // 攻撃のたびに、チャームポイントへ触れてしまう
  footTamed: { name: '踏みしだきの躾け', color: '#c58bff', mult: {} }, // 歩くたびに、足がもつれる
  tempted: { name: '誘惑受容', color: '#ff4fa3', mult: { drainTaken: 1.3, escapeNeed: 1.25 }, consumeOnBind: true },

  // ---- 前半9体 ----
  exposed: { name: '隙だらけ', color: '#ff7ab8', mult: { evade: 0.6 }, backBind: true, attrs: ['hip'] },
  hesitant: { name: 'ためらい', color: '#ff8fc4', mult: { evade: 0.5 } },
  // 回復に見せかけて、ターンごとに MP が漏れる（mpLeak は最大MPに対する割合）
  falseBlessing: { name: '偽りの祝福', color: '#ffc6e2', mult: { drainTaken: 1.2 }, mpLeak: 0.02 },
  slowed: { name: '鈍足', color: '#ffb3d9', mult: { evade: 0.7, escapeNeed: 1.15 } },
  limp: { name: '骨抜き', color: '#ff5c9d', mult: { evade: 0.6, escapeNeed: 1.3 } },
  weakened: { name: '脱力', color: '#ff9fd0', mult: { evade: 0.7, escapeNeed: 1.25 } },
  pinned: { name: '移動不能', color: '#ff4fa3', stun: 1, mult: { evade: 0.3 }, graceTurns: 2 },
  obedient: { name: '服従', color: '#e0479a', mult: { evade: 0.7, escapeNeed: 1.3 } },
  asleep: { name: '睡眠', color: '#ffa6cf', stun: 2, mult: { evade: 0, escapeNeed: 1.2 }, graceTurns: 4 },
  // 印を付けた敵が、どこにいても追ってくる
  marked: { name: 'マーキング', color: '#ff4f9a', mult: { evade: 0.5 }, lure: true },

  // ---- 後半9体 ----
  // mult.struggle: 拘束中のもがき1回で進む量 / mult.expTaken: 吸われる経験値の倍率
  // condTick: 付いている間、ターンごとに蓄積デバフが増える
  dependent: { name: '依存', color: '#ff9ccb', mult: { escapeNeed: 1.3, drainTaken: 1.1 } },
  flinch: { name: '身構えすぎ', color: '#ff6f9f', mult: { evade: 0.6 } },
  manaLeak: { name: '魔力漏出', color: '#c9a6ff', mpLeak: 0.03 },
  cornered: { name: '圧迫', color: '#ff3f8e', mult: { evade: 0.6, escapeNeed: 1.3 } },
  cowed: { name: '萎縮', color: '#ff8cc0', mult: { evade: 0.6, escapeNeed: 1.15 } },
  unfocused: { name: '集中力低下', color: '#ff8fbf', mult: { struggle: 0.65, escapeNeed: 1.1 } },
  weakExposed: { name: '弱点看破', color: '#ff3fa0', mult: { expTaken: 1.6 } },
  corrupted: { name: '堕落', color: '#c070ff', mult: { drainTaken: 1.25, escapeNeed: 1.2 } },
  // ---- 追加18体 ----
  // 背中ががら空き：胸と手の拘束が背面からになる（白銀バニー）
  backExposed: { name: '背中がら空き', color: '#d6e2f0', mult: { evade: 0.6 }, backBind: true, attrs: ['bust', 'hand'] },
  exhausted: { name: '疲弊', color: '#ffd36b', mult: { evade: 0.6, escapeNeed: 1.15, struggle: 0.85 } },
  // ---- 追加キャラ ----
  // 挑発されてイライラしている：避けにくく、吸われやすい。わるい猫コスプレイヤーの「解消」の技で大きく吸われる
  fretful: { name: 'イライラ', color: '#ff5a6e', mult: { evade: 0.6, drainTaken: 1.2 } },
  flowerMark: { name: '後ろ姿の残像', color: '#ff9fc6', condTick: { id: 'sakuraFall', gain: 0.6 } },   // まぶたの裏に焼き付いて、毎ターン後追い癖が溜まる
  dazzled: { name: '目がくらむ', color: '#fff3c0', mult: { evade: 0.85 } },   // 写真のフラッシュ（ひとなつっこい金髪ギャル）：視界が白くかすむ
  dreamFog: { name: '夢の霧', color: '#ffb3e0', mult: { evade: 0.85 } },   // 視界を奪う（夢見のお姉さん）：画面が桃色の霧で狭まる
  charmBurn: { name: '焼き付き', color: '#ff6fb8', mult: { evade: 0.85 } },   // 見せつけ返し：その子への攻撃にためらいが残る（combatCounter.js）
  tripped: { name: '転倒', color: '#ff2f8f', stun: 1, mult: { evade: 0.3 }, graceTurns: 2 },
  // ---- 追加キャラ・第3弾 ----
  bitten: { name: '吸血の印', color: '#d0304a', mult: { drainTaken: 1.15, escapeNeed: 1.1 } },
  whipped: { name: '鞭の跡', color: '#8a2dbe', mult: { evade: 0.7, escapeNeed: 1.2 } },
  flustered: { name: 'ドキドキ', color: '#ff4f8a', mult: { evade: 0.6, drainTaken: 1.1 } },
  treated: { name: '診察済み', color: '#4fd0e0', mult: { drainTaken: 1.2, escapeNeed: 1.15 } },
  // ---- 堕ちた冒険者（第4弾）----
  vowed: { name: '堕落の誓い', color: '#e8c36a', mult: { drainTaken: 1.15, escapeNeed: 1.15 } },
  oshi: { name: '推し', color: '#5a4fd0', mult: { evade: 0.6, drainTaken: 1.1 } },
  preyMarked: { name: '獲物の印', color: '#c0207a', mult: { evade: 0.7, escapeNeed: 1.2 } },
  // 強敵・第5弾：ニヤけ顔の淫魔の「背後の結界」。装飾品の効き目が止まる（battle/heroBonus.js の relicEff）
  relicSealed: { name: '装飾品の封印', color: '#c9a6ff', mult: {} },
  // 強敵・第6弾（battle/combatWave10.js）
  leashed: { name: 'おさんぽリード', color: '#ff8fc8', mult: { escapeNeed: 1.1 } },          // りーどから 2 マスより遠くへ行けない
  shadowSewn: { name: '影縫い', color: '#ff9f6b', mult: { evade: 0.7 }, graceTurns: 2 },       // 歩けない（攻撃はできる）
  fairyDust: { name: '妖精の粉', color: '#e6c8ff', mult: { evade: 0.85 } },                   // 歩くと、横へ流されることがある
  pointSealed: { name: '点穴', color: '#ff6f8f', mult: {} }                                   // 攻撃・移動・道具のどれかを封じられている
};

export const PERMANENT_STAGE_NAMES = ['', 'I', 'II', 'III', 'IV', 'V'];

// 永続段階 V（最終段階）の、その子ならではの名前
export const STAGE5_NAMES = {
  thiefChan: '専属のカモ', kissDevil: 'くちびるの虜', peachGal: 'ずっとなかよし', jitoMaid: '記録済みのご主人様', sweetOnee: 'ゆりかごの子'
};

// 永続段階 V の効果（虜の刻印）。数値は balance.js の conditioning.stage5
export const STAGE5_EFFECT = 'その子が見えている間、毎ターン MP がその子へ流れ込む・その子の見せつけが来やすい';

/** 永続段階の表示：I〜IV は「名前 段階」、V は特別な名前 */
export function condStageLabel(id, stage) {
  const name = CONDITIONS[id]?.name ?? id;
  if (stage >= 5) return `${STAGE5_NAMES[id] ?? name}（${name} V）`;
  return stage > 0 ? `${name} ${PERMANENT_STAGE_NAMES[stage]}` : name;
}
