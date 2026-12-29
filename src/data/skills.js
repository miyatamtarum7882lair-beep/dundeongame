// File: src/data/skills.js
// 敵の技の定義（構造のみ）。数値は balance.js の skills。
// category: attack | bind | special。fx: 演出の種類（台本が無いときの従来演出）。motion: スプライトのタグ
//
// 固有技の追加項目（初期3体から使用）
//   cond      { id, gain }  命中時に主人公の蓄積デバフ（conditioning.js）を増やす
//   status    { id, turns, chance }  命中時に一時状態を付与する
//   resist    選択肢で「断る」側を選んだときの処理。dodge: 回避判定に補正 / guard: 身構える / contest: 力比べ
//   evolve    { type, need }  技ごとの進化条件（skillEvolution.js）
//   combo     命中後、次の行動でこの技を優先して使う
//   advancedFrom  上位技の場合、習得の条件になる拘束技
//
// 作り直し（docs/rework-plan.md）で、子ごとの技はすべて外した。残っているのは共通技と、
// （余韻の囮・分身の技は 2026-11-27 に消した）。新しい子の技は、その子のキャラ設計書を作ってから足す。
import { STAGE1B_SKILL_DEFS } from './stage1Girls.js';
import { STAGE2_SKILL_DEFS } from './stage2Girls.js';
import { STAGE3_SKILL_DEFS } from './stage3Girls.js';
import { STAGE4_SKILL_DEFS } from './stage4Girls.js';
import { STAGE5_SKILL_DEFS } from './stage5Girls.js';
import { SKILL_SE } from './skillSe.js';
import { SKILL_MOTIONS } from './motions.js';

const BASE_SKILL_DEFS = {
  normalAttack: { category: 'attack', fx: 'hit', se: 'thud' },
  girlDomain: { category: 'special', fx: 'pose', se: 'warning', motion: 'skill_signature' },   // その子の蜜室（2026-12-30。魔性の子だけ。名前と中身は data/girlDomains.js）
  kissAttack: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'kissAir' },
  pafuAttack: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'bustRub' },
  hipAttack: { category: 'attack', attr: 'hip', fx: 'hit', se: 'thud' },
  footRubAttack: { category: 'attack', attr: 'foot', fx: 'embrace', se: 'footPress' },
  levelDrainKiss: { category: 'bind', attr: 'mouth', fx: 'kiss', se: 'vacuumKiss' },
  onechanPafu: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain' },
  backRub: { category: 'bind', attr: 'hip', fx: 'embrace', se: 'hipStroke' },
  footRub: { category: 'bind', attr: 'foot', fx: 'embrace', se: 'footPress' },
  footStomp: { category: 'bind', attr: 'foot', fx: 'stomp', se: 'footPress' },
  blowKiss: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'kissAir', motion: 'skill_blowKiss' },
  pinkBreath: { category: 'special', attr: 'mouth', fx: 'breath', se: 'breath', motion: 'skill_pinkBreath', resist: 'dodge', gentle: true },
  sexyPose: { category: 'special', attr: 'mouth', fx: 'pose', se: 'warning', motion: 'skill_sexyPose' },
  deepDrainKiss: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'skill_sexyPose', windupSe: 'warning' },
  foxPounce: { category: 'special', attr: 'hip', fx: 'hit', se: 'thud', motion: 'skill_sexyPose', windupSe: 'warning' },
  drainBerochu: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'vacuumKiss', motion: 'skill_sexyPose', windupSe: 'warning' },

  // ---- シーフちゃん（docs/girls/thiefChan.md。しくみは battle/girls/thiefChan.js）----
  thiefPick: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'bustRub' },
  thiefBackHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain', alwaysBack: true },
  thiefSpillHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain', alwaysBack: true },   // こぼれ拘束（背後から。2026-11-29）
  thiefKiss: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'kissAir', motion: 'charm' },
  thiefPeek: { category: 'special', attr: 'bust', fx: 'pose', se: 'warning', motion: 'charm', resist: 'dodge' },
  thiefShadow: { category: 'special', attr: 'bust', fx: 'embrace', se: 'bustRub', motion: 'attack_down', blink: true },
  // 胸の目隠しスリ：隣で、胸に顔をうずめさせて目隠し。見えないうちに、お金か持ち物を抜き取る（離れていればよけられる）
  thiefSig: { category: 'special', attr: 'bust', fx: 'embrace', se: 'bustRub', motion: 'skill_signature', windupSe: 'warning' },
  thiefUltHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain', alwaysBack: true, ultimate: true },
  thiefUltHeart: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning', ultimate: true },

  // ---- キス小悪魔（docs/girls/kissDevil.md。しくみは battle/girls/kissDevil.js）----
  kissPeck: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'kissAir' },
  kissHug: { category: 'bind', attr: 'mouth', fx: 'kiss', se: 'vacuumKiss' },
  kissTriple: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'kissAir', motion: 'charm' },
  kissHoming: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'kissAir', motion: 'charm' },
  kissVacuum: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'attack_down' },
  kissRain: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'ripple', charm: 'mouth', mpRate: 0.14, attr: 'mouth', label: '降りそそぐキスの雨', awake: { mpRate: 0.22 } } },
  kissAsk: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'kissAir', motion: 'charm', resist: 'dodge' },
  kissPrison: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning', ultimate: true },
  kissSoul: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'deepDrainKiss', motion: 'attack_down', ultimate: true },
  kissStorm: { category: 'special', attr: 'mouth', fx: 'blowKiss', se: 'warning', motion: 'skill_signature', windupSe: 'warning', ultimate: true,
    setup: { kind: 'strike', pattern: 'rhythm', mpRate: 0.2, attr: 'mouth', label: 'キスの大嵐', awake: { mpRate: 0.3 } } },
  // ---- ももちゃん（docs/girls/peachGal.md。しくみは battle/girls/peachGal.js）----
  peachRub: { category: 'attack', attr: 'hip', fx: 'embrace', se: 'hipStroke' },
  peachCushion: { category: 'bind', attr: 'hip', fx: 'embrace', se: 'hipStroke' },
  peachSwing: { category: 'special', attr: 'hip', fx: 'pose', se: 'warning', motion: 'charm' },
  peachMist: { category: 'special', attr: 'hip', fx: 'breath', se: 'breath', motion: 'charm',
    setup: { kind: 'terrain', terrain: 'scent', label: '甘い残り香', temptChance: 0.55, attr: 'hip' } },
  peachBeg: { category: 'special', attr: 'hip', fx: 'pose', se: 'warning', motion: 'beg', resist: 'dodge' },
  peachHurricane: { category: 'special', attr: 'hip', fx: 'breath', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'safe', mpRate: 0.15, attr: 'hip', label: 'ももの香りの大旋風', awake: { mpRate: 0.24 } } },
  peachDive: { category: 'special', attr: 'hip', fx: 'embrace', se: 'hipStroke', motion: 'skill_signature', windupSe: 'warning', pull: true, ultimate: true },
  peachTempest: { category: 'special', attr: 'hip', fx: 'breath', se: 'warning', motion: 'skill_signature', windupSe: 'warning', ultimate: true,
    setup: { kind: 'strike', pattern: 'safe', r: 4, mpRate: 0.22, attr: 'hip', label: 'ももの香りの大嵐', awake: { mpRate: 0.32 } } },
  peachTogether: { category: 'special', attr: 'hip', fx: 'pose', se: 'temptAccept', motion: 'beg', windupSe: 'warning', ultimate: true },

  // ---- メイドさん（docs/girls/jitoMaid.md。しくみは battle/girls/jitoMaid.js）----
  maidStepOn: { category: 'attack', attr: 'foot', fx: 'stomp', se: 'footPress' },
  maidKnee: { category: 'bind', attr: 'foot', fx: 'stomp', se: 'footPress' },
  maidReport: { category: 'special', attr: 'bust', fx: 'pose', se: 'warning', motion: 'skill_signature' },
  maidZone: { category: 'special', attr: 'foot', fx: 'pose', se: 'warning', motion: 'charm', resist: 'dodge' },
  maidTrip: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'attack_down', pull: true },
  maidSig: { category: 'special', attr: 'foot', fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'predict', charm: 'foot', mpRate: 0.16, attr: 'foot', label: '本日の弱点', awake: { mpRate: 0.26 } } },
  maidDeclare: { category: 'special', attr: 'foot', fx: 'pose', se: 'warning', motion: 'skill_signature',
    setup: { kind: 'declare', count: 3, label: 'あと 3 回で、ご主人様は果てます' } },
  maidUltLeg: { category: 'special', attr: 'foot', fx: 'pose', se: 'heartBurst', motion: 'charm', windupSe: 'warning', ultimate: true },
  maidUltKnee: { category: 'bind', attr: 'foot', fx: 'stomp', se: 'footPress', ultimate: true },
  maidUltReport: { category: 'special', attr: 'foot', fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning', ultimate: true,
    setup: { kind: 'strike', pattern: 'safe', mpRate: 0.24, attr: 'foot', label: '二重予告の本日の弱点', awake: { mpRate: 0.34 } } },
  // ---- 甘やかしお姉さん（docs/girls/sweetOnee.md。しくみは battle/girls/sweetOnee.js）----
  sweetPat: { category: 'attack', attr: 'hand', fx: 'embrace', se: 'bustRub' },
  sweetHold: { category: 'bind', attr: 'hand', fx: 'embrace', se: 'pafuDrain' },
  sweetBeckon: { category: 'special', attr: 'hand', fx: 'pose', se: 'warning', motion: 'charm' },
  sweetHeart: { category: 'special', attr: 'hand', fx: 'blowKiss', se: 'kissAir', motion: 'charm' },
  sweetDrain: { category: 'special', attr: 'hand', fx: 'embrace', se: 'deepDrainKiss', motion: 'attack_down' },
  sweetRest: { category: 'special', attr: 'hand', fx: 'pose', se: 'temptAccept', motion: 'charm', resist: 'dodge' },
  sweetSig: { category: 'special', attr: 'hand', fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'rhythm', mpRate: 0.12, attr: 'hand', label: 'よしよしの子守唄', awake: { mpRate: 0.2 } } },
  sweetSpot: { category: 'special', attr: 'hand', fx: 'pose', se: 'warning', motion: 'charm',
    setup: { kind: 'terrain', terrain: 'sofa', label: '偽の休憩所', attr: 'hand' } },
  sweetUltPat: { category: 'special', attr: 'hand', fx: 'embrace', se: 'heartBurst', motion: 'skill_signature', windupSe: 'warning', ultimate: true },
  sweetUltHug: { category: 'special', attr: 'hand', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', ultimate: true },
  sweetUltLull: { category: 'special', attr: 'hand', fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning', ultimate: true,
    setup: { kind: 'strike', pattern: 'rhythm', r: 4, waves: 4, mpRate: 0.18, attr: 'hand', label: '二重のよしよし子守唄', awake: { mpRate: 0.28 } } },

  // ---- ステージ 1 の後半の 5 人（data/stage1Girls.js）----
  ...STAGE1B_SKILL_DEFS,

  // ---- ステージ 2 の 10 人（data/stage2Girls.js）----
  ...STAGE2_SKILL_DEFS,
  ...STAGE3_SKILL_DEFS,   // ステージ 3 の 15 人（data/stage3Girls.js）
  ...STAGE4_SKILL_DEFS,   // ステージ 4 の 16 人（data/stage4Girls.js）
  ...STAGE5_SKILL_DEFS    // 最後のステージの 23 人（data/stage5Girls.js）
};

export const SKILL_DEFS = { ...BASE_SKILL_DEFS };
// 技ごとの効果音（data/skillSe.js）
for (const [id, se] of Object.entries(SKILL_SE)) if (SKILL_DEFS[id]) SKILL_DEFS[id] = { ...SKILL_DEFS[id], se };
// 技の種類ごとのコマ（2026-12-08。data/motions.js の SKILL_MOTIONS）。絵がまだ無い子は、前のコマ（motionAlt）で出す
for (const [id, motion] of Object.entries(SKILL_MOTIONS)) {
  const def = SKILL_DEFS[id];
  if (def && def.category === 'special') SKILL_DEFS[id] = { ...def, motion, motionAlt: def.motion ?? 'skill_signature' };
}
