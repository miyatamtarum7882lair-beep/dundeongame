// File: src/battle/softness.js
import { clamp } from '../core/util.js';
import { ENEMIES_BY_ID, ATTRS } from '../data/enemies.js';
import { SOFTNESS } from '../data/softness.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { perkAdd } from './enemyPerks.js';

export const SOFT_TIER_NAMES = { firm: 'しっかり', normal: 'ふつう', soft: 'やわらか', melting: 'とろける' };

// p（persistent）を渡すと、永続能力「蕩ける柔肌」のぶん柔らかくなる
export function getSoftness(raceId, attr, B, p = null) {
  const base = SOFTNESS[raceId]?.[attr] ?? B.softness.default;
  return Math.min(100, base + (p?.enemyPerks ? perkAdd(p, raceId, 'meltSkin') : 0));
}

// クリティカル：柔らかいほど出やすく、威力も大きい
export function softCrit(raceId, attr, B, p = null) {
  const s = Math.max(0, Math.min(100, getSoftness(raceId, attr, B, p))) / 100;
  return { chance: B.softness.critChance * s, chanceMul: 1 + s, power: 1 + B.softness.critPower * s };
}

export function softnessTier(value, B) {
  const t = B.softness.tiers;
  if (value >= t.melting) return 'melting';
  if (value >= t.soft) return 'soft';
  if (value >= t.normal) return 'normal';
  return 'firm';
}

// ⑧ 柔らかさで吸うリズムを変える。P は bindPatternFor の結果。1秒あたりの量は変えない
export function softRhythm(P, value, B) {
  const R = B.softness.rhythm;
  const s = clamp(value, 0, 100) / 100;
  const f = s < 0.5 ? 1 - (1 - R.firmEvery) * (0.5 - s) * 2 : 1 + (R.meltEvery - 1) * (s - 0.5) * 2;
  const everySec = P.everySec * f;
  const trickle = value >= B.softness.tiers.soft && everySec >= R.trickleMinSec;
  return { ...P, everySec, amountMul: (P.amountMul ?? 1) * f, soft: s, trickle };
}

// ⑤ 柔らかさの印（ハートの数）。しっかり 0・ふつう 1・やわらか 2・とろける 3
export function softHearts(value, B) {
  return { firm: 0, normal: 1, soft: 2, melting: 3 }[softnessTier(value, B)];
}

// 1つの値から、3つの影響を求める
export function softnessEffects(value, B) {
  const s = clamp(value, 0, 100) / 100;
  const S = B.softness;
  return {
    drainMul: 1 + S.drainBonus * s,
    escapeMul: 1 + S.escapeBonus * s,
    touchChanceAdd: S.touchBonus * s
  };
}

// 拘束役の平均。binders: [{ raceId, attr }]（attr はそのとき使っている技の属性）
// 戻り値の escapeMul は calcRequiredClicks の ctx.softEscapeMul に、drainMul は吸収倍率に渡す
export function bindersSoftness(binders, B, p = null) {
  if (binders.length === 0) return { drainMul: 1, escapeMul: 1 };
  const list = binders.map((b) => softnessEffects(getSoftness(b.raceId, b.attr, B, p), B));
  const avg = (key) => list.reduce((sum, e) => sum + e[key], 0) / list.length;
  return { drainMul: avg('drainMul'), escapeMul: avg('escapeMul') };
}

// 拳で殴ったときの、柔らかさによる接触率の加算分
export function touchChanceAddFor(raceId, attr, B, p = null) {
  return softnessEffects(getSoftness(raceId, attr, B, p), B).touchChanceAdd;
}

// 図鑑用
export function buildSoftnessList(raceId, B, p = null) {
  const attrs = charmAttrsOf(raceId).filter((a) => a !== 'all');
  return attrs.map((attr) => {
    const value = getSoftness(raceId, attr, B, p);
    const tier = softnessTier(value, B);
    return { attr, label: ATTRS[attr].label, value, tier, tierName: SOFT_TIER_NAMES[tier] };
  });
}