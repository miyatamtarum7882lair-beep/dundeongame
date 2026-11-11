// File: src/data/skillsWave6.js
// 追加キャラ5体（オリジナル・第2弾）の技の定義（構造のみ。数値は balance.js の skills）。skills.js / defeatSkills.js に合流する。
//   とろけ舌のエルフ魔女（口・胸）：舌と呪文で、魔力を「味見」する。魔力漏出しているほど大きく吸う
//   ベールの踊り子（尻・足）：踊りで目を奪い、見とれている間に腰と素足で搾る
//   取り締まり婦警（胸・足）：職務質問で従わせ、服従している相手を「ボディチェック」で吸う
//   ひとなつっこい金髪ギャル（胸）：距離感ゼロで油断させ、油断しているところをぱふぱふで吸う
//   もちもちおしりのお姉さん（尻）：大きくてもちもちのおしりで、壁際へ追い込み、圧迫されているところへおしりで乗る
// どの子も「その子の技でかかる状態」のときに、決め技が大きく吸う（balance の bonusWhen）
export const WAVE6_SKILL_DEFS = {
  // ---- とろけ舌のエルフ魔女（口・胸）----
  witchLick: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'tasteLick',
    cond: { id: 'witchTaste', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  tongueSpellHold: { category: 'bind', attr: 'mouth', fx: 'embrace', se: 'deepDrainKiss', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  tasteTestOffer: { category: 'special', attr: 'mouth', fx: 'pose', se: 'sweetWhisper', motion: 'skill_blowKiss',
    resist: 'dodge', gentle: true, cond: { id: 'witchTaste', gain: 2 }, acceptStatus: { id: 'manaLeak', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  okSignCharm: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'kissAir', motion: 'skill_blowKiss', windupSe: 'sweetWhisper',
    cond: { id: 'witchTaste', gain: 1.2 }, status: { id: 'charmed', turns: 1, chance: 0.4 }, evolve: { type: 'debuff_max', need: 1 } },
  lickSpellBreath: { category: 'special', attr: 'mouth', fx: 'breath', se: 'manaDrip', motion: 'skill_pinkBreath', windupSe: 'sweetWhisper',
    cond: { id: 'witchTaste', gain: 1.5 }, status: { id: 'manaLeak', turns: 3, chance: 0.7 }, evolve: { type: 'exp_absorbed', need: 200 } },
  grandTasteRitual: { category: 'special', attr: 'bust', fx: 'embrace', se: 'succubusSuck', motion: 'skill_sexyPose', windupSe: 'manaDrip',
    cond: { id: 'witchTaste', gain: 3 }, status: { id: 'manaLeak', turns: 3, chance: 1 }, advancedFrom: 'tongueSpellHold' },

  // ---- ベールの踊り子（尻・足）----
  veilHipSway: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipStroke',
    cond: { id: 'danceSpell', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  danceHipHold: { category: 'bind', attr: 'hip', fx: 'embrace', se: 'hipBounce', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  privateDanceOffer: { category: 'special', attr: 'hip', fx: 'pose', se: 'musicBox', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'danceSpell', gain: 2 }, acceptStatus: { id: 'gazeLocked', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  barefootStep: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'skill_sexyPose', windupSe: 'heelStep',
    cond: { id: 'danceSpell', gain: 1.2 }, status: { id: 'slowed', turns: 2, chance: 0.6 }, evolve: { type: 'debuff_max', need: 1 } },
  bellyRollGrind: { category: 'special', attr: 'hip', fx: 'embrace', se: 'hipStroke', motion: 'skill_sexyPose', windupSe: 'musicBox',
    cond: { id: 'danceSpell', gain: 1.5 }, status: { id: 'gazeLocked', turns: 2, chance: 0.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  midnightRondo: { category: 'special', attr: 'hip', fx: 'embrace', se: 'hipBounce', motion: 'skill_sexyPose', windupSe: 'musicBox',
    cond: { id: 'danceSpell', gain: 3 }, status: { id: 'offBalance', turns: 2, chance: 1 }, advancedFrom: 'danceHipHold' },

  // ---- 取り締まり婦警（胸・足）----
  patdownPress: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'bustRub',
    cond: { id: 'custodyHabit', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  arrestHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'lockClick', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  questioningOffer: { category: 'special', attr: 'bust', fx: 'pose', se: 'warning', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'custodyHabit', gain: 2 }, acceptStatus: { id: 'obedient', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  thighCuffLock: { category: 'special', attr: 'foot', fx: 'embrace', se: 'thighSquish', motion: 'skill_sexyPose', windupSe: 'lockClick',
    cond: { id: 'custodyHabit', gain: 1.2 }, status: { id: 'pinned', turns: 1, chance: 0.6 }, evolve: { type: 'debuff_max', need: 1 } },
  bodyCheckPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'muchiPress', motion: 'skill_sexyPose', windupSe: 'warning',
    cond: { id: 'custodyHabit', gain: 1.5 }, status: { id: 'obedient', turns: 2, chance: 0.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  custodyPress: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'lockClick',
    cond: { id: 'custodyHabit', gain: 3 }, status: { id: 'obedient', turns: 3, chance: 1 }, advancedFrom: 'arrestHold' },

  // ---- ひとなつっこい金髪ギャル（胸）----
  galHugTouch: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'bustRub',
    cond: { id: 'galDistance', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  clingyCuddleHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'squeezeHug', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  selfieOffer: { category: 'special', attr: 'bust', fx: 'pose', se: 'idolSparkle', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'galDistance', gain: 2 }, acceptStatus: { id: 'careless', turns: 4 },
    evolve: { type: 'choice_count', need: 3 } },
  friendlyLeanIn: { category: 'special', attr: 'bust', fx: 'blowKiss', se: 'kissAir', motion: 'skill_blowKiss', windupSe: 'idolSparkle',
    cond: { id: 'galDistance', gain: 1.2 }, status: { id: 'careless', turns: 3, chance: 0.7 }, evolve: { type: 'debuff_max', need: 1 } },
  zeroDistancePafu: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuBounce', motion: 'skill_sexyPose', windupSe: 'idolSparkle',
    cond: { id: 'galDistance', gain: 1.5 }, evolve: { type: 'exp_absorbed', need: 200 } },
  bestieMeltdown: { category: 'special', attr: 'bust', fx: 'embrace', se: 'pafuDrain', motion: 'skill_sexyPose', windupSe: 'idolSparkle',
    cond: { id: 'galDistance', gain: 3 }, status: { id: 'dependent', turns: 3, chance: 1 }, advancedFrom: 'clingyCuddleHold' },

  // ---- もちもちおしりのお姉さん（尻）----
  hipBumpDelivery: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipBounce',
    cond: { id: 'hipDelivery', gain: 0.6 }, evolve: { type: 'repeated_use', need: 15 } },
  parcelHipHold: { category: 'bind', attr: 'hip', fx: 'embrace', se: 'hipStroke', bindExpMul: 1.4, evolve: { type: 'finish', need: 1 } },
  signHereOffer: { category: 'special', attr: 'hip', fx: 'pose', se: 'peekWink', motion: 'skill_sexyPose',
    resist: 'dodge', gentle: true, cond: { id: 'hipDelivery', gain: 2 }, acceptStatus: { id: 'exposed', turns: 3 },
    evolve: { type: 'choice_count', need: 3 } },
  wallHipPin: { category: 'special', attr: 'hip', fx: 'embrace', se: 'wallPress', motion: 'skill_sexyPose', windupSe: 'warning',
    cond: { id: 'hipDelivery', gain: 1.2 }, status: { id: 'cornered', turns: 3, chance: 0.7 }, evolve: { type: 'debuff_max', need: 1 } },
  expressHipDrop: { category: 'special', attr: 'hip', fx: 'stomp', se: 'thud', motion: 'skill_sexyPose', windupSe: 'warning',
    cond: { id: 'hipDelivery', gain: 1.5 }, status: { id: 'tripped', turns: 1, chance: 0.4 }, evolve: { type: 'exp_absorbed', need: 200 } },
  cashOnDeliveryHip: { category: 'special', attr: 'hip', fx: 'embrace', se: 'dokkan', motion: 'skill_sexyPose', windupSe: 'wallPress',
    cond: { id: 'hipDelivery', gain: 3 }, status: { id: 'cornered', turns: 3, chance: 1 }, advancedFrom: 'parcelHipHold' }
};

export const WAVE6_SKILL_NAMES = {
  witchLick: { name: 'とろけ舌のひと舐め', kind: 'basic', attr: 'mouth' },
  tongueSpellHold: { name: '舌絡めの呪縛ホールド', kind: 'bind', attr: 'mouth' },
  tasteTestOffer: { name: 'ちょっとだけ、味見させて？', kind: 'special', attr: 'mouth' },
  okSignCharm: { name: '指まるの誘惑', kind: 'special', attr: 'mouth' },
  lickSpellBreath: { name: '味見の吐息呪文', kind: 'special', attr: 'mouth' },
  grandTasteRitual: { name: '大魔女の味見儀式', kind: 'special', attr: 'bust' },

  veilHipSway: { name: 'ベール越しの腰ふり', kind: 'basic', attr: 'hip' },
  danceHipHold: { name: '舞い腰の抱擁ホールド', kind: 'bind', attr: 'hip' },
  privateDanceOffer: { name: '踊り、見ていかれますか？', kind: 'special', attr: 'hip' },
  barefootStep: { name: '素足のステップ', kind: 'special', attr: 'foot' },
  bellyRollGrind: { name: '魅惑のこね腰', kind: 'special', attr: 'hip' },
  midnightRondo: { name: '真夜中の輪舞', kind: 'special', attr: 'hip' },

  patdownPress: { name: '所持品検査（むぎゅ）', kind: 'basic', attr: 'bust' },
  arrestHold: { name: '現行犯・身柄確保', kind: 'bind', attr: 'bust' },
  questioningOffer: { name: '少し、お話よろしいですか？', kind: 'special', attr: 'bust' },
  thighCuffLock: { name: '太もも手錠', kind: 'special', attr: 'foot' },
  bodyCheckPress: { name: '念入りボディチェック', kind: 'special', attr: 'bust' },
  custodyPress: { name: '無期限の取り調べ', kind: 'special', attr: 'bust' },

  galHugTouch: { name: 'いきなりハグ', kind: 'basic', attr: 'bust' },
  clingyCuddleHold: { name: 'べったり密着ホールド', kind: 'bind', attr: 'bust' },
  selfieOffer: { name: 'ねね、いっしょに写真撮ろ？', kind: 'special', attr: 'bust' },
  friendlyLeanIn: { name: 'のぞきこみ上目づかい', kind: 'special', attr: 'bust' },
  zeroDistancePafu: { name: '距離ゼロぱふぱふ', kind: 'special', attr: 'bust' },
  bestieMeltdown: { name: 'ずっと一緒だよ、ぱふぱふ', kind: 'special', attr: 'bust' },

  hipBumpDelivery: { name: 'おしりで、ぽよんっ', kind: 'basic', attr: 'hip' },
  parcelHipHold: { name: 'もちもち尻ホールド', kind: 'bind', attr: 'hip' },
  signHereOffer: { name: '……触ってみます？', kind: 'special', attr: 'hip' },
  wallHipPin: { name: '壁際おしり押さえ', kind: 'special', attr: 'hip' },
  expressHipDrop: { name: 'もちもちヒップドロップ', kind: 'special', attr: 'hip' },
  cashOnDeliveryHip: { name: 'おしりの下で、ぜんぶ', kind: 'special', attr: 'hip' }
};
