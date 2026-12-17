// File: src/data/adventurers.js
// 冒険者（味方の NPC）。ダンジョンにときどき居合わせる、ほかの冒険者たち。
//   女の子たちには無力：殴ってもかすり傷しか与えられず、捕まると拘束されて吸われてしまう。
//   吸われるのは、主人公から見えているときだけ（遠くで吸われていても、助けようがないので）。
//   女の子の冒険者は、吸い尽くされると堕ちて、敵（fallenId）として現れる。
// 絵: work/npcMan/<フォルダ>/ ・ work/npcGirl/<フォルダ>/（motions.js の SPRITE_SOURCES）
//
// brave  そばに女の子がいるとき、逃げずに向かっていく確率（毎ターン）
// hit    殴ったときのダメージ（敵の最大HPの割合）。倒すことはできない（HP は 1 残る）
// vigor  吸い尽くされるまでの量の倍率（1 が標準）
// absorb 吸い尽くした子が、その冒険者から得る能力（FALLEN_ABILITIES の ID）
// rank   格（balance.adventurer.ranks）。よく出る common・ときどき skilled・まれな rare。
//        まれなほど強い（殴る力・捕まりにくさ・吸い尽くされるまでの長さ）が、吸い尽くされると、その子もぐんと育つ
export const ADVENTURERS = [
  { id: 'npcMartialArtist', rank: 'skilled', name: '武闘家', sex: 'man', brave: 0.55, hit: 0.07, vigor: 1.1, absorb: 'hunter' },
  { id: 'npcCleric', rank: 'rare', name: '神官', sex: 'man', brave: 0.15, hit: 0.03, vigor: 0.9, absorb: 'blessing' },
  { id: 'npcWarrior', rank: 'skilled', name: '戦士', sex: 'man', brave: 0.5, hit: 0.08, vigor: 1.1, absorb: 'vigorous' },
  { id: 'npcThief', rank: 'common', name: '盗賊', sex: 'man', brave: 0.2, hit: 0.05, vigor: 0.9, absorb: 'evasive' },
  { id: 'npcNoble', rank: 'common', name: '貴族のお坊ちゃん', sex: 'man', brave: 0.1, hit: 0.02, vigor: 0.8, absorb: 'noble' },
  { id: 'npcPerformer', rank: 'common', name: '旅芸人', sex: 'man', brave: 0.2, hit: 0.03, vigor: 0.9, absorb: 'fanService' },
  { id: 'npcTank', rank: 'rare', name: '重騎士', sex: 'man', brave: 0.6, hit: 0.06, vigor: 1.4, absorb: 'ironWall' },
  { id: 'npcArcher', rank: 'skilled', name: '弓使い', sex: 'man', brave: 0.3, hit: 0.05, vigor: 0.9, absorb: 'longReach' },
  { id: 'npcScholar', rank: 'common', name: '学者', sex: 'man', brave: 0.1, hit: 0.02, vigor: 0.8, absorb: 'scholar' }
  // 女の子の冒険者（堕ちると敵になる）は、作り直し（docs/rework-plan.md）で外した
];

/** 格の数値（無ければ common） */
export function advRank(def, B) {
  const R = B.adventurer.ranks ?? {};
  return R[def?.rank] ?? R.common ?? {};
}

/** 出てくる冒険者を選ぶ：格の重みで（よく出る子ほど、選ばれやすい） */
export function pickAdventurer(pool, B) {
  if (!pool.length) return null;
  const w = pool.map((d) => Math.max(0, advRank(d, B).weight ?? 1));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r < 0) return pool[i]; }
  return pool[pool.length - 1];
}

export const ADVENTURERS_BY_ID = Object.fromEntries(ADVENTURERS.map((a) => [a.id, a]));

// 助けたときのお礼（battle/combatAdventurer.js の adventurerRescued）。kind：skill（技能を 1 つ選ぶ）・item（アイテム）・gold（お金）・mp（MP 回復）
export const ADVENTURER_GIFTS = {
  npcMartialArtist: { kind: 'skill', line: '助かった！ 礼に、俺の技をひとつ教えてやる' },
  npcCleric: { kind: 'mp', item: 'purifyingDrop', line: 'おお……あなたに祝福を。心を、落ち着けなさい' },
  npcWarrior: { kind: 'skill', line: '借りができたな。戦い方を少し見せてやろう' },
  npcThief: { kind: 'gold', mul: 1.5, line: 'へへ、恩に着るぜ。こいつは山分けだ' },
  npcNoble: { kind: 'gold', mul: 3, line: 'ぼ、僕を助けたことを光栄に思うがいい！ ……ほら、礼だ' },
  npcPerformer: { kind: 'item', item: 'trapSight', line: 'いやはや助かった！ 舞台の小道具を差し上げよう' },
  npcTank: { kind: 'item', item: 'purifyingDrop', line: '……面目ない。この雫を持っていけ' },
  npcArcher: { kind: 'item', item: 'manaVial', line: '恩に着る。こいつを持っていってくれ' },
  npcScholar: { kind: 'skill', line: 'た、助かりました……お礼に、研究の成果を' },
  angelSister: { kind: 'mp', item: 'purityWater', line: 'ありがとうございます……！ 主のお恵みを' },
  indigoIdol: { kind: 'item', item: 'manaVial', line: 'ありがと！ これ、ファンの子からもらったの♪' },
  pinkCat: { kind: 'gold', mul: 1.5, line: 'にゃっ、助かったにゃ！ お宝、半分あげる！' }
};

// 特別な能力。堕ちた子（enemies.js の fallenAbility）と、冒険者を吸い尽くした子（ADVENTURERS の absorb）が持つ。
// 堕ちた子は、どの子も「元・冒険者」も持つ。absorbName は、冒険者から吸い取ったときの呼び名
export const FALLEN_ABILITIES = {
  common: { name: '元・冒険者', desc: 'かつての仲間（冒険者）をまっさきに狙い、速く吸い尽くす' },
  blessing: { name: '堕天の祝福', absorbName: '癒しの祈り', desc: '数ターンごとに、まわりの女の子の傷を癒やす' },
  fanService: { name: 'ファンサービス', absorbName: '魅せる芸', desc: '男の冒険者は見とれて寄っていく。見つめると、すぐに目が離せなくなる' },
  hunter: { name: '狩猟本能', absorbName: '疾風の足さばき', desc: '獲物を追うときは、1 ターンに 2 歩動く' },
  vigorous: { name: '戦士の体力', desc: 'HP が多い' },
  evasive: { name: '盗賊の身のこなし', desc: '主人公の攻撃を、ときどきひらりとかわす' },
  noble: { name: '高貴な血', desc: 'レベルが大きく上がる' },
  ironWall: { name: '鉄壁', desc: 'HP が 2 倍' },
  longReach: { name: '遠間の狙い', desc: '離れたところから使う技が、さらに遠くまで届く' },
  scholar: { name: '叡智', desc: '上位技をすぐに覚え、レベルも上がる' }
};

// 見とれた男の冒険者の声（ファンサービス）
export const ADVENTURER_FAN_LINES = ['か、かわいい……', 'あ、あの子……どこかで……', '目が……離せない……'];

// 捕まったときの声（冒険者の。主人公ではない）
export const ADVENTURER_CAUGHT = {
  man: ['う、うわっ……！ は、離せ……っ', 'なんだ、この力……抜けて……', 'た、助けてくれ……！'],
  girl: ['きゃっ……！ や、やめて……っ', 'ち、力が……入らない……', 'た、助けて……！']
};

// 吸っている子の声。主人公に見せつける（心情代弁：見ている主人公の気持ちを、女の子が言い当てる）
export const ADVENTURER_DRAIN_LINES = [
  'ほら、見てて？ この人、こんなに簡単に吸われちゃうんだよ♡',
  'ちゅー……♡ ふふ、次はあなたの番だからね',
  '助けないの？ ……それとも、見ていたいのかな♡',
  'うらやましそうな顔……♡ 代わってあげよっか？',
  'こっちの経験値も、なかなか美味しい……♡',
  'ほら、この人の顔……あなたも、すぐ、こうなるよ♡'
];

// 見入っているときに、吸っている子が言う（主人公の目線に気づいて）
export const ADVENTURER_WATCH_LINES = [
  'じーっと見てる……♡ 本当は、自分がされたいんでしょ？',
  'ふふ、目が離せないね♡ ……ゆっくり、見せてあげる',
  '見てるだけで、そんなに濃くなっちゃうんだ……♡',
  '止めないんだ？ ……悪い人♡',
  '見てるあいだに、どんどん吸われてくよ？ ……いいの？♡',
  'その顔……自分がされるところ、想像してるでしょ♡'
];

// 吸い尽くされた男の冒険者：吸った子の一言
export const ADVENTURER_EMPTY_LINES = [
  'ごちそうさま♡ ……空っぽになっちゃった',
  'もう一滴も出ないね♡ ……次は、あなた',
  'ふぅ……♡ 美味しかった。おかわりは、あなたからもらおっかな',
  'からっぽ♡ ……この人のぶん、あなたで埋めてもらおっかな',
  'はい、おしまい♡ ……ねえ、最後まで見てただけ？'
];

// 女の子の冒険者が堕ちたとき
export const ADVENTURER_FALL_LINES = {};
