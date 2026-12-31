// File: src/battle/girls/stage4/foxClones.js
// 狐の 3 人（もみくちゃの狐・牡丹の狐・千年の狐）の分身（2026-12-01。docs/stage4/design.md 3-3）。
//   分身：同じ子の、少し透けた姿（decoyLook 'ghost'）。HP は本体の hpMul。分身は分身を出さない。本体が倒れると、分身も消える。
//   分身は、こぼれた雫を拾う（手の届く reach マス以内）。拾った雫は、本体の育ち（大きな胸・お尻の育つ・千年の狐のしっぽ）になる
import { chebyshev } from '../../../dungeon/gridMath.js';
import { reachOk } from '../../../dungeon/levels.js';

/** その子の分身（生きているもの） */
export const clonesOfFox = (c, e) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.foxCloneOf === e.id);
/** 分身か */
export const isFoxClone = (u) => u?.foxCloneOf != null;
/** 分身の本体 */
export const foxMain = (c, u) => (isFoxClone(u) ? c.exp.units.find((x) => x.id === u.foxCloneOf && x.hp > 0) ?? null : u);

/**
 * 分身を 1 体出す。at があればそのマス（空いていなければ近く）、無ければ本体の隣
 * @returns {object|null} 出た分身
 */
export function spawnFoxClone(c, e, { at = null, hpMul = 0.3, max = 3 } = {}) {
  if (isFoxClone(e) || clonesOfFox(c, e).length >= max) return null;
  const base = at ?? { x: e.tx, y: e.ty };
  const spot = at && c.exp.map.isWalkable(at.x, at.y) && !c.exp.unitAt(at.x, at.y) ? at : c.exp.freeNear(base.x, base.y);
  if (!spot || c.exp.unitAt(spot.x, spot.y) || !c.exp.map.isWalkable(spot.x, spot.y)) return null;   // 空きが無いと、freeNear は、たずねた場所をそのまま返す（2026-12-31）
  const u = c.exp.spawnEnemy(e.speciesId, spot.x, spot.y, e.level);
  if (!u) return null;
  u.elite = null;   // 分身は、★ を持たない（2026-12-31：淫魔城の子は全員が生まれつきのエリートなので、分身まで、エリートの経験値・お金・置き土産を持っていた）
  u.foxCloneOf = e.id;
  u.decoyLook = 'ghost';
  u.name = `${e.name}の分身`;
  u.maxHp = Math.max(1, Math.round(e.maxHp * hpMul));
  u.hp = u.maxHp;
  u.noticed = true;
  u.lured = true;
  const th = c.theme(e);
  c.fx({ type: 'flow', from: c.body(e), to: c.body(u), shapes: ['heart', 'star'], colors: [th.main, '#ffd36b', '#ffffff'], count: 12, size: [4, 8], life: 0.45, glow: true });
  //   2026-12-17：「分身♡」の札・登場の音は、battle/combatAppear.js（2 秒かけて現れる）
  c.emit('se', { id: 'foxPoof', tx: u.tx, ty: u.ty, gain: 0.7, delay: 0.72 });   // 2026-12-17：本体から分かれ出て、着地したときに、ぽふん
  c.exp.refresh?.();
  return u;
}

/** 主人公のまわり（前後左右）の空いたマス：分身で囲むときに */
export function aroundHero(c) {
  const hero = c.exp.hero;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy }))
    .filter((t) => c.exp.map.isWalkable(t.x, t.y) && !c.exp.unitAt(t.x, t.y) && reachOk(c.exp.map, hero.tx, hero.ty, t.x, t.y));   // 2026-12-12：高台の上と下は、囲みに入れない
}

/** 分身が、手の届く雫を拾う（本体の育ちになる）。拾った数 */
export function clonesPick(c, e, reach = 1) {
  let n = 0;
  for (const u of clonesOfFox(c, e)) {
    for (const s of [...(c.spills?.() ?? [])]) {
      if (c.spillLocked?.(s) || chebyshev(s.x, s.y, u.tx, u.ty) > reach || !reachOk(c.exp.map, u.tx, u.ty, s.x, s.y)) continue;   // 2026-12-12：高台の上と下の雫には、手が届かない
      c.spillPick(u, s);
      c.bodyOnPick?.(e);
      n += 1;
    }
  }
  return n;
}

/** 本体が倒れた：分身も消える */
export function vanishClones(c, e) {
  const list = clonesOfFox(c, e);
  for (const u of list) {
    const b = c.body(u);
    c.fx({ type: 'burst', x: b.x, y: b.y - 20, shapes: ['heart', 'dot'], colors: [c.theme(e).main, '#ffffff'], count: 10, speed: [30, 90], size: [3, 6], life: 0.6 });
    u.hp = 0;
    c.exp.removeUnit(u);
  }
  if (list.length) {
    c.emit('log', 'girlNote', { text: `${e.name}の分身が、${list.length} 体とも消えた` });
    c.exp.refresh?.();
  }
  return list.length;
}
