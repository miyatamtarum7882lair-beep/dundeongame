// File: src/battle/enemyStyle.js
// 敵の戦い方（data/enemyStyles.js）の、技の選び方と打たれ強さ。動き方は dungeon/exploration.js の actEnemy。
import { styleIdOf } from '../data/enemyStyles.js';
import { chebyshev } from '../dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

export { styleIdOf };

/** その子の戦い方の数値（balance.js の enemyStyle） */
export function styleCfg(B, e) {
  const id = styleIdOf(e?.speciesId);
  return id ? { id, ...(B.enemyStyle?.[id] ?? {}) } : null;
}

/** 待ち伏せの子が、まだ飛び出していない（主人公が近くに来るまで動かない） */
export function ambushWaiting(B, e, dist) {
  const S = styleCfg(B, e);
  if (S?.id !== 'ambush' || e.ambushSprung) return false;
  if (e.lured || e.hp < e.maxHp) return false;   // 匂いを知っている・叩かれた：もう隠れない
  return dist > S.triggerDist;
}

/** 弱った恥ずかしがりの子：距離をとる */
export function shyFleeing(B, e) {
  const S = styleCfg(B, e);
  return S?.id === 'shy' && e.hp > 0 && e.hp / e.maxHp < S.fleeHp;
}

/**
 * 行動の重みに、戦い方のくせを乗せる（予告と実際の行動で同じものを使う）
 *   隣で下がる子（間合い取り・弱った恥ずかしがり）は、「下がる」行動（category 'move'・retreat）を足す
 */
export function applyStyleWeights(c, e, actions, dist) {
  const { B } = c;
  const S = styleCfg(B, e);
  if (!S) return actions;
  const W = S.weights ?? {};
  for (const a of actions) {
    const m = W[a.category];
    if (m != null) a.weight *= m;
  }
  if (S.temptMul) {
    const choiceSkill = ENEMIES_BY_ID[e.speciesId]?.choiceSkill;
    for (const a of actions) if (a.skillId && a.skillId === choiceSkill) a.weight *= S.temptMul;
  }
  // 突進が当たった次の一手：捕まえにくる
  if (S.id === 'rush' && e.rushPrimed) {
    for (const a of actions) if (a.category === 'bind') a.weight *= S.primedBindMul;
  }
  // 飛びついた直後の一手：まず捕まえにくる
  if (S.id === 'ambush' && e.ambushPounce) {
    for (const a of actions) if (a.category === 'bind') a.weight *= S.pounceBindMul;
  }
  const ranged = actions.some((a) => a.category === 'special' && (B.skills[a.skillId]?.range ?? 1) >= 2);
  const base = B.battle.baseWeights.move;
  if (S.id === 'keep' && ranged) {
    if (dist <= 1) actions.push({ id: 'retreat', category: 'move', retreat: true, weight: base * S.retreat });
    else for (const a of actions) if (a.category === 'move') a.weight *= S.holdMoveMul;
  }
  if (S.id === 'shy' && shyFleeing(B, e) && dist <= 3) {
    for (const a of actions) if (a.category === 'move' || a.category === 'bind') a.weight *= S.moveMul;
    actions.push({ id: 'retreat', category: 'move', retreat: true, weight: base * S.retreat });
  }
  return actions;
}

/** 見せつけの起こりやすさ */
export function styleShowOffMul(B, e) {
  return styleCfg(B, e)?.showOffMul ?? 1;
}

/** 受けるダメージの倍率（どっしり・せっかち・群れたがり など） */
export function styleToughMul(c, u) {
  const S = styleCfg(c.B, u);
  if (!S) return 1;
  let mul = S.tough ?? 1;
  if (S.id === 'pack') {
    const ally = c.exp.units.some((o) => o !== u && o.kind === 'enemy' && o.hp > 0 && chebyshev(o.tx, o.ty, u.tx, u.ty) <= 1);
    if (ally) mul *= S.allyTough;
  }
  return mul;
}
