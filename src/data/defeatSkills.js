// File: src/data/defeatSkills.js
// 「最後に負けた技」として記録できる技の一覧（暫定）
import { ULTIMATE_SKILL_NAMES } from './ultimateSkills.js';
import { STAGE1B_SKILL_DEFS } from './stage1Girls.js';
import { STAGE1B_STAGES } from './stages/stage1b.js';
import { STAGE2_SKILL_DEFS } from './stage2Girls.js';
import { STAGE2_STAGES } from './stages/stage2.js';
import { STAGE3_SKILL_DEFS } from './stage3Girls.js';
import { STAGE3_STAGES } from './stages/stage3.js';
import { STAGE4_SKILL_DEFS } from './stage4Girls.js';
import { STAGE4_STAGES } from './stages/stage4.js';
import { STAGE5_SKILL_DEFS } from './stage5Girls.js';
import { STAGE5_STAGES } from './stages/stage5.js';

// ステージ 1 の後半の 5 人：名前は台本、種類は技の定義から（誘いの技は tactic）
const STAGE1B_DEFEAT = Object.fromEntries(Object.entries(STAGE1B_SKILL_DEFS).map(([id, d]) => [id, {
  name: STAGE1B_STAGES[id]?.name ?? id,
  kind: d.category === 'attack' ? 'basic' : d.category === 'bind' ? 'bind' : d.resist ? 'tactic' : 'special',
  attr: d.attr
}]));

// ステージ 2 の 10 人（同じ作り）
const STAGE2_DEFEAT = Object.fromEntries(Object.entries(STAGE2_SKILL_DEFS).map(([id, d]) => [id, {
  name: STAGE2_STAGES[id]?.name ?? id,
  kind: d.category === 'attack' ? 'basic' : d.category === 'bind' ? 'bind' : d.resist ? 'tactic' : 'special',
  attr: d.attr
}]));

export const DEFEAT_SKILLS = {
  normalAttack: { name: '通常攻撃', kind: 'basic' },
  kissAttack: { name: 'キス', kind: 'basic', attr: 'mouth' },
  pafuAttack: { name: 'ぱふぱふ', kind: 'basic', attr: 'bust' },
  hipAttack: { name: 'ヒップアタック', kind: 'basic', attr: 'hip' },
  footRubAttack: { name: 'すりすり', kind: 'basic', attr: 'foot' },
  levelDrainKiss: { name: 'レベルドレインべろちゅー♡', kind: 'bind', attr: 'mouth' },
  onechanPafu: { name: 'おねえちゃんのぱふぱふ', kind: 'bind', attr: 'bust' },
  backRub: { name: '背面すりすり', kind: 'bind', attr: 'hip' },
  footStomp: { name: '踏みつけ', kind: 'bind', attr: 'foot' },
  blowKiss: { name: '投げキッス', kind: 'special' },
  pinkBreath: { name: '桃色の吐息', kind: 'special' },
  deepDrainKiss: { name: '深く吸い上げるべろちゅー', kind: 'special', attr: 'mouth' },
  foxPounce: { name: 'きつねの飛びかかり', kind: 'special', attr: 'hip' },
  sexyPose: { name: 'セクシーポーズ', kind: 'tactic' },
  beggingTrap: { name: '命乞い', kind: 'tactic' },
  charmAlly: { name: '味方への魅了', kind: 'tactic' },
  drainBerochu: { name: 'どれいんべろちゅー♡', kind: 'special', attr: 'mouth' },
  // 子ごとの技の名前は、作り直し（docs/rework-plan.md）で外した。新しい子の技の名前は、ここに足す
  // ---- シーフちゃん ----
  thiefPick: { name: 'スリ', kind: 'basic', attr: 'bust' },
  thiefBackHold: { name: '背面ホールド', kind: 'bind', attr: 'bust' },
  thiefSpillHold: { name: '背後から抜き取る', kind: 'bind', attr: 'bust' },   // こぼれ拘束（2026-11-29）
  thiefKiss: { name: '心盗みの投げキッス', kind: 'special', attr: 'mouth' },
  thiefPeek: { name: '谷間のお宝ちらり見せ', kind: 'tactic', attr: 'bust' },
  thiefShadow: { name: '忍び足の背後取り', kind: 'special', attr: 'bust' },
  thiefSig: { name: '胸の目隠しスリ', kind: 'special', attr: 'bust' },
  thiefUltHold: { name: '全搾りの背面ホールド', kind: 'bind', attr: 'bust' },
  thiefUltHeart: { name: '大怪盗のハート泥棒', kind: 'special', attr: 'mouth' },
  // ---- キス小悪魔 ----
  kissPeck: { name: 'ちゅっ', kind: 'basic', attr: 'mouth' },
  kissHug: { name: '抱きしめキス', kind: 'bind', attr: 'mouth' },
  kissTriple: { name: '投げキッス三連射', kind: 'special', attr: 'mouth' },
  kissHoming: { name: 'どこまでも追いかけキス', kind: 'special', attr: 'mouth' },
  kissVacuum: { name: '深吸いバキュームキス', kind: 'special', attr: 'mouth' },
  kissRain: { name: '降りそそぐキスの雨', kind: 'special', attr: 'mouth' },
  kissAsk: { name: 'キスしてほしい？', kind: 'tactic', attr: 'mouth' },
  kissPrison: { name: '閉じこめる、くちびるの檻', kind: 'special', attr: 'mouth' },
  kissSoul: { name: '魂まで吸うバキュームキス', kind: 'special', attr: 'mouth' },
  kissStorm: { name: 'キスの大嵐', kind: 'special', attr: 'mouth' },
  // ---- ももちゃん ----
  peachRub: { name: 'すりすり', kind: 'basic', attr: 'hip' },
  peachCushion: { name: 'ももクッション', kind: 'bind', attr: 'hip' },
  peachSwing: { name: 'ももふりふりアピール', kind: 'special', attr: 'hip' },
  peachMist: { name: '甘い残り香ばらまき', kind: 'special', attr: 'hip' },
  peachBeg: { name: '負けちゃお♡のおねだり', kind: 'tactic', attr: 'hip' },
  peachHurricane: { name: 'ももの香りの大旋風', kind: 'special', attr: 'hip' },
  peachDive: { name: 'だいすき全力ダイブ', kind: 'special', attr: 'hip' },
  peachTempest: { name: 'ももの香りの大嵐', kind: 'special', attr: 'hip' },
  peachTogether: { name: 'ふたりで負けよ♡のおねだり', kind: 'special', attr: 'hip' },
  // ---- メイドさん ----
  maidStepOn: { name: 'お足元の確認', kind: 'basic', attr: 'foot' },
  maidKnee: { name: '膝ぐりぐり', kind: 'bind', attr: 'foot' },
  maidReport: { name: '弱点の観察記録、読み上げ', kind: 'special', attr: 'bust' },
  maidZone: { name: 'ちらり絶対領域', kind: 'tactic', attr: 'foot' },
  maidTrip: { name: '先回りの足払い', kind: 'special', attr: 'foot' },
  maidSig: { name: '本日の弱点', kind: 'special', attr: 'foot' },
  maidDeclare: { name: '果てる宣言', kind: 'special', attr: 'foot' },
  maidUltLeg: { name: '脚組みかえの見せつけ', kind: 'special', attr: 'foot' },
  maidUltKnee: { name: '全力の膝ぐりぐりご奉仕', kind: 'bind', attr: 'foot' },
  maidUltReport: { name: '二重予告の本日の弱点', kind: 'special', attr: 'foot' },
  // ---- 甘やかしお姉さん ----
  sweetPat: { name: 'なでなで', kind: 'basic', attr: 'hand' },
  sweetHold: { name: '恋人つなぎ', kind: 'bind', attr: 'hand' },
  sweetBeckon: { name: 'おいでおいでの手招き', kind: 'special', attr: 'hand' },
  sweetHeart: { name: '指先ハートの贈りもの', kind: 'special', attr: 'hand' },
  sweetDrain: { name: 'とろとろ甘やかしドレイン', kind: 'special', attr: 'hand' },
  sweetRest: { name: 'もう、休みましょう？', kind: 'tactic', attr: 'hand' },
  sweetSig: { name: 'よしよしの子守唄', kind: 'special', attr: 'hand' },
  sweetSpot: { name: '偽の休憩所', kind: 'special', attr: 'hand' },
  sweetUltPat: { name: '極上の手のなでなで', kind: 'special', attr: 'hand' },
  sweetUltHug: { name: 'ぜんぶ受けとめる抱擁', kind: 'special', attr: 'hand' },
  sweetUltLull: { name: '二重のよしよし子守唄', kind: 'special', attr: 'hand' },
  ...STAGE1B_DEFEAT,
  ...STAGE2_DEFEAT,
  ...Object.fromEntries(Object.entries(STAGE3_SKILL_DEFS).map(([id, d]) => [id, {
    name: STAGE3_STAGES[id]?.name ?? id,
    kind: d.category === 'attack' ? 'basic' : d.category === 'bind' ? 'bind' : d.resist ? 'tactic' : 'special',
    attr: d.attr
  }])),
  ...Object.fromEntries(Object.entries(STAGE4_SKILL_DEFS).map(([id, d]) => [id, {
    name: STAGE4_STAGES[id]?.name ?? id,
    kind: d.category === 'attack' ? 'basic' : d.category === 'bind' ? 'bind' : d.resist ? 'tactic' : 'special',
    attr: d.attr
  }])),
  ...Object.fromEntries(Object.entries(STAGE5_SKILL_DEFS).map(([id, d]) => [id, {
    name: STAGE5_STAGES[id]?.name ?? id,
    kind: d.category === 'attack' ? 'basic' : d.category === 'bind' ? 'bind' : d.resist ? 'tactic' : 'special',
    attr: d.attr
  }])),
  ...ULTIMATE_SKILL_NAMES
};
