// File: src/battle/girls/stage4/wetMaid.js
// 濡れたメイド（docs/stage4/design.md 4-3）のしくみ。リアルタイムの投げキッスの名手（弾は data/girlShots.js の wetMaid）
//   濡れた床：投げキッスが落ちたマス（当たっても外れても）が、濡れた床（ぬるぬる床 slick。combatSignature の滑るしくみ）になる。
//     水たまり（wmPuddle）は、主人公のまわりをまとめて濡らす。濡れた床を踏むと、その向きへ滑る（滑った先に女の子がいれば、胸に飛びこむ）
//   濡れ度（girlMeters 'wetMaid.wet'）：投げキッス・技が当たるたびにたまる。絞り（wmSqueeze）の拘束で、濡れ度のぶん強く吸い、
//     絞り終わると、濡れ度に応じて経験値がこぼれる（濡れ度は 0 に）
//   跳ねキッス（wmBounce）：壁で跳ね返って、背中から（背後の技として当たる）
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { pick, addMeter } from '../common.js';

const ID = 'wetMaid';
const SYS = STAGE4_DIALOGUE[ID].sys;
const WET = `${ID}.wet`;
const cfg = (c) => webCfg(c.p, ID, c.B)?.wet ?? {};   // スキルウェブの cfg を重ねた数値
const wetUp = (c, n) => addMeter(c, WET, n, { max: 100, label: '濡れ度', color: '#40b0e0', popupAt: 8 });

/** そのマスを、濡れた床にする（すでに濡れていれば、長く） */
export function wetTile(c, e, x, y, turns = null) {
  if (!c.exp.map.isWalkable(x, y)) return false;
  const list = c.terrain();
  const T = cfg(c);
  const t = turns ?? T.tileTurns ?? 6;
  const cur = list.find((k) => k.kind === 'slick' && k.x === x && k.y === y);
  if (cur) { cur.turns = Math.max(cur.turns, t); cur.born = c.exp.turnCount; return true; }
  list.push({ kind: 'slick', owner: e?.id ?? null, species: ID, x, y, turns: t, born: c.exp.turnCount, label: '濡れた床', color: '#9fdcff', sub: '#ffffff', mpRate: 0 });
  return true;
}

export const wetMaidKit = {
  id: ID,

  /** 投げキッスが落ちた（combatShots から）：そのマスが濡れる */
  shotLand(e, s) {
    if (s?.sp !== ID) return;
    if (wetTile(this, e, s.tx, s.ty)) this.emit('se', { id: 'wetSplash', tx: s.tx, ty: s.ty, gain: 0.8 });
    this.exp.refresh?.();
  },

  /** 投げキッスが当たった：濡れ度がたまる */
  shotHit(e) {
    wetUp(this, cfg(this).shotWet ?? 8);
  },

  skillHit(e, pl) {
    wetUp(this, cfg(this).skillWet ?? 10);
    const hero = this.exp.hero;
    if (pl.skillId === 'wmPuddle') {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) wetTile(this, e, hero.tx + dx, hero.ty + dy);
      this.emit('se', { id: 'wetPuddle', tx: hero.tx, ty: hero.ty });
      this.speak(e, pick(SYS.puddle));
      this.exp.refresh?.();
    }
    if (pl.skillId === 'wmSplash' || pl.skillId === 'wmBig') wetTile(this, e, hero.tx, hero.ty);
  },

  /** 跳ねキッスは、壁で跳ねて背中から当たる：背後からの技と同じ強さ */
  drainMul(e, skillId) {
    return skillId === 'wmBounce' ? this.B.backAttack?.powerMul ?? 1.3 : 1;
  },

  /** 絞り：濡れ度のぶん、強く吸う */
  bindMul(e, b) {
    if (b?.skillId !== 'wmSqueeze') return 1;
    return 1 + this.meter(WET) / 100 * (cfg(this).squeezeMul ?? 1);
  },

  /** 絞り終わった：濡れ度に応じて、こぼれる。濡れ度は 0 に */
  bindEnd(e, b) {
    if (b?.skillId !== 'wmSqueeze') return;
    const wet = this.meter(WET);
    if (wet <= 0) return;
    const n = 1 + Math.floor(wet / (cfg(this).spillPer ?? 35));
    this.setMeter(WET, 0);
    this.spillFrom?.(e, n, { label: `絞られて、こぼれた（${n}）`, log: `${e.name}に絞られて、経験値が ${n} つぶんこぼれた` });
    this.emit('se', { id: 'wringOut', tx: e.tx, ty: e.ty });
    this.speak(e, pick(SYS.wrung));
  },

  weights(e, actions, dist) {
    const wet = this.meter(WET);
    for (const a of actions) {
      if (a.skillId === 'wmSqueeze') a.weight *= 1 + wet / 50;   // 濡れているほど、絞りに来る
      if (a.skillId === 'wmBig') a.weight = wet >= 100 ? a.weight * 4 : a.weight * 0.3;
      if (a.skillId === 'wmPuddle') a.weight *= dist >= 2 ? 1.5 : 0.6;
    }
  }
};
