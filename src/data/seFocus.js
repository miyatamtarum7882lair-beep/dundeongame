// File: src/data/seFocus.js
// 音の主役の表（2026-12-31）。大事な音が鳴っているあいだ、ほかの音がよける（数は balance/audio.js の focus、しくみは core/seFocus.js）
//   なぜ：1 回の吸い取りのまわり 1.5 秒に、30〜50 の音が重なっていて、吸われた音がうもれていた（docs/se-master.md「ドレイン：3 つの役」）
//   主役（SE_LEAD）… 自分は小さくならず、ほかの音をよけさせる。数は、よけさせる強さ（0〜3）
//   小さな音（SE_SMALL）… 主役が鳴っているあいだは、うんと小さく・同時に少しだけ
//   かかわらない音 … キス（録音のまま）・画面の音・合図。どんなときも、そのまま
//   どれにも書いていない音は「ふつう」：主役が鳴っているあいだだけ、少し下がる
import { KISS_SE } from './kissSounds.js';

export const SE_LEAD = {
  // ドレインの 3 つの役（強さは、鳴らすときに吸われた大きさで決まる。ここは、ほかの所から直に鳴らしたとき）
  drainPull: 1, drainTake: 1, drainLose: 1, drainLast: 3, manaPull: 1,
  // 「ぐにっ」だけのとき（②③の最中に吸われた分）・絶頂の拍の吸い上げ（部位ごと）：0 … ほかは少しだけよける。自分は下がらない（射精音の録音と、並んで鳴る。録音の高さは、合成のほうであけてある）
  expSquish: 0, climaxDrainSuck: 0, climaxDrainSmother: 0, climaxDrainPound: 0, climaxDrainGrind: 0, climaxDrainMilk: 0,
  // こぼれた物を飲まれる「ゴクッ」（小さなしずくでも鳴るので、よけさせるのは少しだけ）
  spillGulp: 0,
  // 絶頂・レベルが下がる・勇者のウェブ
  climaxBurst: 2, climaxStart: 2, climaxLevelDown: 2, levelDown: 2, webFeast: 2, webWither: 2
};

export const SE_SMALL = new Set([
  // 歩く・そばの気配
  'footstep', 'barefootPat', 'catBreath', 'tasteLick', 'enemyWebStep', 'enemyWebBloom', 'webMelt',
  // 札・印・ゲージの刻み
  'tick', 'meterTick', 'growTick', 'girlGrowTick', 'enemyLvMilestone', 'statusAfflict', 'statusLift', 'debuffDeepen', 'debuffDown', 'critCharm',
  'densityThicken', 'densityTier', 'patienceMelt', 'webShatter',
  // こぼれた物・もれる音・当たりの細かい音
  'spillSplat', 'spillDrop', 'spillSkill', 'spillChain', 'spillRegain', 'expLeak', 'expSoak', 'heroFlinch',
  // 吸う技のうねり：①の吸い上げと同じ帯なので、うしろへ下がる
  'suctionSwell', 'bindSuck', 'drainPulse', 'drainGulp', 'statVacuumGulp', 'demonAbsorb', 'handDrain', 'succubusSuck', 'temptSuck',
  // 絶頂に重ねていた飾り
  'impactBoom', 'heartBurst', 'sparkleFall', 'descendSweep', 'climaxPulse', 'lowMpHeartbeat'
]);

/** よけない音：キス・画面の音・聞き逃させない合図 */
const FREE = new Set(['girlClaim', 'companionPeril', 'noticeSting', 'warning', 'sigDeclareFire', 'stageClear']);
export const seFree = (id) => KISS_SE.has(id) || FREE.has(id) || id.startsWith('ui');

/** 3 主役／2 ふつう／1 小さな音／0 かかわらない */
export const seRank = (id) => (SE_LEAD[id] != null ? 3 : SE_SMALL.has(id) ? 1 : seFree(id) ? 0 : 2);
