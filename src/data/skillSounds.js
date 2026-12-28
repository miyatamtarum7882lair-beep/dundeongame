// File: src/data/skillSounds.js
// 技の「魅了・ドレインの音」の設計図（docs/se-master.md「技に重ねる音」）。音の中身は core/synth/charm.js、鳴らす所は battle/skillVoice.js
//   いまの音（当たった手ざわり）の上に、からだの音（息・吸い上げ・衣ずれ・鼓動）を 1 つ重ねる
//     ・気分（mood）は、技の種類から。魅了・吸い取り・拘束・予告・からかい・術・ふつうの一撃・奥義 → 何をされたかが、耳で分かる
//     ・息づかい（girlBreathOf）は、女の子ごと。鼻にかかった長い息・ふつう・口をひらいた短い息
//   技を足しても、ここに書きたす必要はない（種類と名前から、自動で決まる）。合わないときだけ MOOD_OF に書く
//   2026-12-29：女の子ごとの「ふし」（音の高さの並び）と、技の名前から選ぶ 22 の音色をやめた（電子音に聞こえるため）
import { DEFEAT_SKILLS } from './defeatSkills.js';
import { SKILL_STAGES } from './skillStages.js';
import { skillKindOf } from './skillKinds.js';

export const MOOD_OF = {};

const NAME_DRAIN = /吸|搾|絞|ドレイン|どれいん|飲み|ごくごく|ごっくん|献上|奪|いただ|ちょうだい|貪|平らげ|抜き取|搾乳|すす/;
const KIND_MOOD = {
  attack: 'hit', bind: 'hold', special: 'charm', drain: 'drain', ranged: 'charm', tempt: 'charm', move: 'trick', strike: 'omen',
  field: 'spell', declare: 'omen', barrier: 'spell', domain: 'spell', seal: 'spell', ultimate: 'ult'
};
const NAME_TRICK = /分身|変わり身|すり替え|背後|忍び|先回り|フェイント|だまし|偽|入れ替|かくれんぼ|いたずら|化か|めくら/;

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const skillNameOf = (id) => DEFEAT_SKILLS[id]?.name ?? SKILL_STAGES[id]?.name ?? '';

const cache = new Map();
/**
 * 技の音：{ mood 気分, sucks 吸う技か }
 *   mood：charm 魅了／drain 吸い取り／hold 拘束／omen 予告・宣言／trick からかい・動く／spell 術／hit ふつうの一撃／ult 奥義
 */
export function skillSoundOf(skillId) {
  const hit = cache.get(skillId);
  if (hit) return hit;
  const name = skillNameOf(skillId);
  const kind = skillKindOf(skillId).id;
  let mood = MOOD_OF[skillId] ?? KIND_MOOD[kind] ?? 'charm';
  const sucks = mood === 'drain' || NAME_DRAIN.test(name);
  if (mood === 'charm' && sucks) mood = 'drain';
  else if (mood === 'charm' && NAME_TRICK.test(name)) mood = 'trick';
  const out = { mood, sucks };
  cache.set(skillId, out);
  return out;
}

/** その子の息づかい：0 鼻にかかった、長い息／1 ふつう／2 口をひらいた、短い息。種族の ID から決まる（いつも同じ） */
export const girlBreathOf = (speciesId) => (hash(String(speciesId ?? 'girl')) >>> 5) % 3;

// 「予告の音（warning）」を、そのまま当たりの音に使っていた技（212）のうち、ポーズの技は見せる音（charmPose）。同じ手ざわりの音が続かないように、技ごとに振り分ける
//   どれも前からある、特定の場面の合図には使っていない音だけ（合図の音を混ぜると、合図の意味がにごる）
export const HIT_POOLS = {
  hipStroke: ['hipStroke', 'foxBackRub', 'hipStroke'],
  hipBounce: ['hipBounce', 'pafuBounce', 'hipBounce'],
  bustRub: ['bustRub', 'softSink', 'bustRub', 'squeezeHug'],
  pafuDrain: ['pafuDrain', 'bustSqueeze', 'pafuDrain'],
  pamperPat: ['pamperPat', 'stroke', 'handDrain', 'pamperPat'],
  footPress: ['footPress', 'collectStomp', 'footPress', 'dokkan'],
  kissAir: ['kissAir', 'homingHeart', 'kissAir', 'hunterKiss'],
  deepDrainKiss: ['deepDrainKiss', 'vacuumKiss', 'succubusSuck', 'deepDrainKiss']
};
/** 技が当たったときの音（手ざわり）。使い回しの多い音は、技ごとに振り分ける（いつも同じ） */
export function hitSoundOf(skillId, se) {
  const pool = HIT_POOLS[se];
  return pool ? pool[(hash(skillId) >>> 3) % pool.length] : se;
}
