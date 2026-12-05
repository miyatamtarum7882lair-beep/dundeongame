// File: src/data/forcedGear.js
// 付けられ物（デメリット装備。2026-12-01。docs/stage4/design.md 3-1）：女の子が主人公に付けていく、損しかない装備。
//   レリックの欄に、呪いのレリックと同じく並ぶ（data/relics.js が RELICS に足す。forced：宝箱には出ない・雪辱ポイントにならない）
//   効き目（eff）：レリックと同じ名前のもの（attackMul・drainMul・resistAll・debuffMul・densityMul）は battle/heroBonus.js の relicEff が、
//     stumble（歩くと足がもつれる確率）・leash（付けた子から離れられる距離）・bell（歩くと鈴が鳴る）は battle/combatGear.js が見る
//   付け方・外れ方は battle/combatGear.js（数値は balance.forcedGear）
export const FORCED_GEAR = {
  wetApron: { forced: true, cursed: true, name: '濡れたエプロン', icon: '≈', desc: '濡れたメイドに着せられた', cost: '削られる我慢 +15%・耐性 −6', eff: { drainMul: 1.15, resistAll: -6 } },
  thighGarter: { forced: true, cursed: true, name: '太もものガーター', icon: '∞', desc: 'たくし上げのメイドに巻かれた', cost: '歩くと 2 割で、足がもつれてその場で止まる', eff: { stumble: 0.2 } },
  sinRosary: { forced: true, cursed: true, name: '罪のロザリオ', icon: '✝', desc: 'マスクのシスターに掛けられた', cost: '永続デバフの効果 +25%', eff: { debuffMul: 1.25 } },
  collarLeash: { forced: true, cursed: true, name: '首輪とリード', icon: '◎', desc: 'トレーナーに付けられた', cost: '付けた子から 5 マスより遠くへ行けない', eff: { leash: 5 } },
  bib: { forced: true, cursed: true, name: 'よだれかけ', icon: '◡', desc: 'ミルクのお姉さんに付けられた', cost: '攻撃力 −20%・経験値が濃くなる量 +20%', eff: { attackMul: 0.8, densityMul: 1.2 } },
  foxMask: { forced: true, cursed: true, name: '狐の面', icon: '◇', desc: '千年の狐にかぶせられた', cost: '千年の狐の分身と本体の見分けがつかない（名前も姿も同じに見える）', eff: { foxMask: true } },
  servantCollar: { forced: true, cursed: true, name: '召使いの首輪', icon: '◉', desc: 'メイド長に付けられた', cost: 'メイド長の言いつけが、いつも 1 つ有効（3 ターンに 1 度、歩くとおしかり）', eff: { servant: true } },
  maidDress: { forced: true, cursed: true, name: 'メイド服', icon: '♣', desc: 'メイドの寮で、着せられた', cost: '削られる我慢 +10%・経験値が濃くなる量 +15%（メイドたちに、新人あつかいでお世話される）', eff: { drainMul: 1.1, densityMul: 1.15 } },
  pageCostume: { forced: true, cursed: true, name: '小姓の衣装', icon: '♠', desc: '淫魔城の衣装室で、着せられた', cost: '削られる我慢 +10%・経験値が濃くなる量 +15%（城の淫魔たちに、新しい小姓あつかいされる）', eff: { drainMul: 1.1, densityMul: 1.15 } },
  loserCollar: { forced: true, cursed: true, name: '負け犬の首輪', icon: '◎', desc: '完全体の子に、果てさせられて付けられた', cost: '削られる我慢 +10%・永続デバフの効果 +10%', eff: { drainMul: 1.1, debuffMul: 1.1 } },
  // 最後のステージ（2026-12-05。battle/girls/stage5/）
  lewdCrest: { forced: true, cursed: true, name: '淫紋', icon: '♡', desc: '淫紋ギャルに刻まれた', cost: '経験値が濃くなる量 +30%・削られる我慢 +10%。誰で果てても育つ（拘束のたびに光る）', eff: { densityMul: 1.3, drainMul: 1.1 } },
  bellCollar: { forced: true, cursed: true, name: '金の鈴', icon: '♪', desc: '鈴の子につけられた', cost: '歩くたびに鈴が鳴り、まわりの子に居場所が知られる。階段を降りると、鈴の子が追ってくる', eff: { bell: true } },
  petCollar: { forced: true, cursed: true, name: 'ペットの首輪', icon: '◎', desc: '首輪の小悪魔につけられた', cost: 'ほかの子に吸われるたびに、お金が上納される・削られる我慢 +10%', eff: { drainMul: 1.1 } },
  goldAnklet: { forced: true, cursed: true, name: '金の足輪', icon: '○', desc: 'ヴェールの踊り子にはめられた', cost: '歩くたびに鈴が鳴り、まわりの子に居場所が知られる', eff: { bell: true } }
};

/**
 * 付ける子と、付けるとき（skills：その技が当たった／拘束したとき。climax：その子で果てたあと）
 *   line：付けたときの台詞
 */
export const GEAR_BY_GIRL = {
  wetMaid: { gear: 'wetApron', skills: ['wmSqueeze', 'wmUlt'], climax: true, line: 'びしょびしょのエプロン、似合ってますよ♡' },
  skirtMaid: { gear: 'thighGarter', skills: ['smThigh'], climax: true, line: '太ももに、ガーターを。……もう、うまく歩けませんね' },
  maskedNun: { gear: 'sinRosary', skills: ['mnPunish'], climax: true, line: '……ロザリオを。罪を、忘れないように' },
  tamer: { gear: 'collarLeash', skills: ['tmLap', 'tmAsk'], climax: true, line: 'はい、首輪♡ ……もう、遠くに行っちゃだめだよ' },
  milkMama: { gear: 'bib', skills: ['mmBaby', 'mmHold'], climax: true, line: 'よだれかけ、つけましょうね～' },
  oldFox: { gear: 'foxMask', skills: [], climax: true, line: '面をかぶっておれ。……もう、どれがわらわか、わかるまい' },
  headMaid: { gear: 'servantCollar', skills: [], climax: true, line: '首輪を。……今日から、あなたは館の召使いです' },
  crestGal: { gear: 'lewdCrest', skills: ['cgCarve', 'cgAsk'], climax: true, line: 'はい、刻んだ～♡ もう誰に吸われても、光っちゃうね' },
  bellGirl: { gear: 'bellCollar', skills: ['bgBell'], climax: true, line: 'ちりん♪ ……次の階でも、鳴らしてね？' },
  collarImp: { gear: 'petCollar', skills: ['ckTrain', 'ckAsk'], climax: true, line: '首輪、似合ってる♡ ……今日から、あたしの' },
  veilDancer: { gear: 'goldAnklet', skills: ['vdLegs', 'vdVeil'], climax: true, line: 'この足輪、外しちゃだめよ。……音で、すぐ分かるから' }
};
