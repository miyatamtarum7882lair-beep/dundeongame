// File: src/data/ultimateSkills.js
// 最上位技：敵 1 体に 1 つ。上位技が「改」になり、その子のレベルが B.ultimate.minLevel 以上になると使ってくる。
// ここから skills.js（定義）・defeatSkills.js（名前）・skillStages.js（演出の台本）・balance.js（数値）へ配る。
// 演出は共通の型（ultimateStage）を、部位ごとの形と、その子の掛け声・決め台詞で変える。
import { ENEMIES } from './enemies.js';

// [敵ID, 技名, 部位, 射程, 構えの台詞, 決め台詞, 掛け声]
const LIST = [];

// 部位ごとの見せ方
const LOOK = {
  mouth: { fx: 'kiss', motion: 'skill_blowKiss', shapes: ['lips', 'heart', 'heartLine'] },
  bust: { fx: 'embrace', motion: 'skill_sexyPose', shapes: ['heart', 'bubble', 'heartLine'] },
  hip: { fx: 'hit', motion: 'skill_sexyPose', shapes: ['heart', 'petal', 'heartLine'] },
  foot: { fx: 'stomp', motion: 'skill_sexyPose', shapes: ['heart', 'ribbon', 'heartLine'] },
  hand: { fx: 'kiss', motion: 'skill_sexyPose', shapes: ['heart', 'star', 'heartLine'] }
};

export const ULTIMATES = LIST.map(([raceId, name, attr, range, windup, finish, cry]) => ({
  raceId, id: `ult_${raceId}`, name, attr, range, windup, finish, cry
}));
export const ULTIMATE_BY_RACE = Object.fromEntries(ULTIMATES.map((u) => [u.raceId, u]));
// 技を借りている子（堕ちた冒険者。enemies.js の kitFrom）は、最上位技も借りる
for (const e of ENEMIES) if (e.kitFrom && !ULTIMATE_BY_RACE[e.id] && ULTIMATE_BY_RACE[e.kitFrom]) ULTIMATE_BY_RACE[e.id] = ULTIMATE_BY_RACE[e.kitFrom];

// defeatSkills.js へ（技の名前）
export const ULTIMATE_SKILL_NAMES = Object.fromEntries(ULTIMATES.map((u) => [u.id, { name: u.name, kind: 'special', attr: u.attr }]));

