// File: src/data/ultimateSkills.js
// 最上位技：敵 1 体に 1 つ。上位技が「改」になり、その子のレベルが B.ultimate.minLevel 以上になると使ってくる。
// ここから skills.js（定義）・defeatSkills.js（名前）・skillStages.js（演出の台本）・balance.js（数値）へ配る。
// 演出は共通の型（ultimateStage）を、部位ごとの形と、その子の掛け声・決め台詞で変える。
import { CONDITIONS } from './conditioning.js';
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

// その子ならではの、最上位技の追加の性質
const ULT_EXTRA = {};

const condOf = (raceId) => Object.keys(CONDITIONS).find((id) => CONDITIONS[id].source === raceId) ?? null;

export const ULTIMATES = LIST.map(([raceId, name, attr, range, windup, finish, cry]) => ({
  raceId, id: `ult_${raceId}`, name, attr, range, windup, finish, cry
}));
export const ULTIMATE_BY_RACE = Object.fromEntries(ULTIMATES.map((u) => [u.raceId, u]));
// 技を借りている子（堕ちた冒険者。enemies.js の kitFrom）は、最上位技も借りる
for (const e of ENEMIES) if (e.kitFrom && !ULTIMATE_BY_RACE[e.id] && ULTIMATE_BY_RACE[e.kitFrom]) ULTIMATE_BY_RACE[e.id] = ULTIMATE_BY_RACE[e.kitFrom];
export const ULTIMATE_IDS = new Set(ULTIMATES.map((u) => u.id));

// skills.js へ
export const ULTIMATE_SKILL_DEFS = Object.fromEntries(ULTIMATES.map((u) => {
  const cond = condOf(u.raceId);
  return [u.id, {
    category: 'special', attr: u.attr, fx: LOOK[u.attr].fx, se: 'ultimateBoom', motion: LOOK[u.attr].motion,
    windupSe: 'ultimateCharge', ultimate: true, ...(cond ? { cond: { id: cond, gain: 4 } } : {}), ...(ULT_EXTRA[u.raceId] ?? {})
  }];
}));

// defeatSkills.js へ（技の名前）
export const ULTIMATE_SKILL_NAMES = Object.fromEntries(ULTIMATES.map((u) => [u.id, { name: u.name, kind: 'special', attr: u.attr }]));

// balance.js の skills へ（数値）
export const ULTIMATE_SKILL_NUMS = Object.fromEntries(ULTIMATES.map((u) => [u.id, {
  mpRate: 1.1, expRate: 0.55, range: u.range, windup: true, evade: 0.01, allyCharm: 60
}]));

// 演出の台本（skillStages.js へ）：暗転 → 魔法陣 → 吸い上げ 16 連 → 決め
function ultimateStage(u) {
  const sh = LOOK[u.attr].shapes;
  const hitFx = {
    mouth: [{ at: 'hit', id: 'kissMark', every: 3 }, { at: 'hit', id: 'kissStream', every: 2 }],
    bust: [{ at: 'hit', id: 'ring', every: 3, r: 70, color: '$main' }, { at: 'hit', id: 'hearts', every: 2, count: 4, size: 0.7 }],
    hip: [{ at: 'hit', id: 'impact', every: 3, size: 48 }, { at: 'hit', id: 'shake', every: 3, power: 0.6 }],
    foot: [{ at: 'hit', id: 'impact', every: 4, size: 40 }, { at: 'hit', id: 'ring', every: 2, r: 56, color: '$glow' }],
    hand: [{ at: 'hit', id: 'sparks', every: 2, color: '$glow', count: 8 }, { at: 'hit', id: 'hearts', every: 3, count: 3, size: 0.6 }]
  }[u.attr];
  return {
    name: u.name,
    banner: true,
    flashSec: 0.6,
    durationSec: 6.6,
    hits: { count: 16, startSec: 1.1, endSec: 5.6 },
    perHit: { mp: 1 / 16, exp: 1 / 16 },
    hitNumbers: false,
    se: [
      { at: 'start', id: 'ultimateBoom' },
      { at: 'hit', id: 'temptSuck', gain: 0.5, gainEnd: 1.1 },
      { at: 'end', id: 'climaxPulse', gain: 1.2 }
    ],
    windup: [
      { at: 'start', id: 'wash', color: '#12000c', alpha: 0.35, mode: 'full', life: 1.4, inSec: 0.2 },
      { at: 'start', id: 'glyph', anchor: 'enemyFeet', style: 'heart', mark: 'heart', color: '$main', sub: '#ffd36b', r: 74, life: 1.6, spin: 3 },
      { at: 'start', id: 'swirl', anchor: 'enemy', shapes: ['star', ...sh], colors: ['#ffd36b', '$main', '$glow'], count: 26, r0: 130, r1: 10, turns: 2, life: 1.2, size: [5, 10], glow: true },
      { at: 'start', id: 'callout', anchor: 'enemyHead', oy: -50, text: '最上位技の気配……', color: '#ffd36b', size: 22, life: 1.4 }
    ],
    fx: [
      { at: 'start', id: 'flash', color: '#ffffff', alpha: 0.6 },
      { at: 'start', id: 'wash', color: '#1a000f', alpha: 0.45, mode: 'full', life: 6.6, inSec: 0.3 },
      { at: 'start', id: 'wash', color: '$main', alpha: 0.22, mode: 'edge', life: 6.6, inSec: 0.6 },
      { at: 'start', id: 'glyph', anchor: 'heroFeet', style: 'heart', mark: 'heart', color: '$main', sub: '#ffd36b', r: 150, life: 6.6, spin: 3 },
      { at: 'start', id: 'glyph', anchor: 'enemyFeet', style: 'heart', color: '#ffd36b', sub: '$main', r: 90, life: 6.4, spin: -2 },
      { at: 'start', id: 'speedLines', color: '#ffd36b', count: 80, alpha: 0.6, life: 0.9 },
      { at: 'start', id: 'shake', power: 1.4 },
      { at: 'start', id: 'callout', anchor: 'enemyHead', oy: -40, text: u.windup, color: '$main', size: 22, life: 2.4 },
      { at: 'hit', id: 'drainStream', count: 5 },
      { at: 'hit', id: 'flow', from: 'heroHead', to: 'enemyHead', shapes: sh, colors: ['$main', '#ffd36b', '$glow'], count: 8, life: 0.55, spanSec: 0.3, arc: 40, size: [5, 10], glow: true },
      { at: 'hit', id: 'burst', anchor: 'hero', every: 2, shapes: sh, colors: ['$main', '$glow', '#ffd36b'], count: 10, speed: [80, 220], size: [6, 11], life: 0.8, glow: true },
      ...hitFx,
      { at: 'hit', id: 'speedLines', every: 5, color: '$main', count: 40, alpha: 0.45 },
      { at: 'hit', id: 'callout', every: 4, text: u.cry, color: '$main', size: 34, oy: -40 },
      { at: 'end', id: 'flash', color: '#ffd36b', alpha: 0.55 },
      { at: 'end', id: 'shake', power: 1.8 },
      { at: 'end', id: 'burst', anchor: 'hero', shapes: ['star', ...sh], colors: ['#ffd36b', '$main', '$glow', '#ffffff'], count: 70, speed: [180, 460], size: [8, 16], life: 1.4, glow: true },
      { at: 'end', id: 'ring', r: 140, color: '#ffd36b' },
      { at: 'end', id: 'callout', text: u.finish, color: '$main', size: 40, wobble: 0.1, life: 2.0 }
    ]
  };
}
export const ULTIMATE_STAGES = Object.fromEntries(ULTIMATES.map((u) => [u.id, ultimateStage(u)]));
