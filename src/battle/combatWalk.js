// File: src/battle/combatWalk.js
// Combat のメソッド群：ターンの外で、女の子を「歩いて」寄せる（2026-12-08）
//   前は、席に着いた・仲間を呼んだ・儀式の場所・組み合わせ技などで、離れた子がパッと隣に現れていた（不自然）。
//   道なりに 1 マスずつ歩く見た目（unit.walkAlong）にする。いる場所はすぐ着いたマスになるので、あとの処理はそのまま。
//   戻り値は歩く秒数（その分だけ、あとの演出を遅らせる）
import { bfsDistances } from '../dungeon/gridMath.js';
import { climbOk } from '../dungeon/levels.js';

const D8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];

export const walkMethods = {
  /**
   * u を (x, y) まで歩かせる。道は、ほかの子をよけた最短の道（よけられなければ、子を無視した道）。
   *   stepSec：1 マスの秒数。maxSec：長くても、この秒数で着く（遠いほど、すこし速足）
   */
  walkUnitTo(u, x, y, { stepSec = 0.15, maxSec = 1.4 } = {}) {
    const ex = this.exp;
    if (!u || (u.tx === x && u.ty === y)) return 0;
    // 2026-12-11：段差は、段・梯子から（climb）。段差に沿った道が無いときだけ、前の歩き方
    const path = this.walkPath(u, x, y, true) ?? this.walkPath(u, x, y, false) ?? this.walkPath(u, x, y, true, false) ?? this.walkPath(u, x, y, false, false);
    if (!path) {   // 道が無い（壁の向こう）：その場に置く（まれ）
      u.moveTo(x, y);
      u.fromX = x;
      u.fromY = y;
      ex.refresh?.();
      return 0;
    }
    const n = path.length - 1;
    const step = Math.min(stepSec, maxSec / Math.max(1, n));
    const sec = u.walkAlong(path, step);
    ex.emit?.('unitStep', u);
    ex.refresh?.();
    this.pruneStaleIntents();
    return sec;
  },

  /**
   * (x, y) を空ける：主人公が運ばれてくるマスに、あとから入った子がいたら、となりの空いた床へよける（2026-12-24。同じマスに重ならないように）
   *   空いていれば true。よけられない（置き物・捕まっている冒険者・空いた床が無い）なら false
   */
  makeWay(x, y) {
    const ex = this.exp;
    const u = ex.unitAt(x, y);
    if (!u || u === ex.hero) return true;
    if (!['enemy', 'ally', 'adventurer'].includes(u.kind) || u.adv?.binders?.length) return false;
    const p = ex.freeNear(x, y);
    if (p.x === x && p.y === y) return false;
    this.walkUnitTo(u, p.x, p.y, { maxSec: 0.4 });
    return !ex.unitAt(x, y);
  },

  /**
   * 相方のいる予告（こすり合わせ・その相方）の、相方が離れた・いなくなったものを消す（2026-12-08）。
   *   運び技・引きずり・歩いて寄るなど、ターンの外で子が動いたあとに。前は、運んだ子の頭上に、まわりに誰もいないのに「こすり合わせ」が残っていた
   */
  pruneStaleIntents() {
    const ex = this.exp;
    if (!ex?.units) return 0;
    const reach = (this.B.mockRub?.callDist ?? 2) + 1;
    let n = 0;
    for (const u of ex.units) {
      const it = u.intent;
      if (!it || (it.kind !== 'mockRub' && it.kind !== 'mockRubPartner') || it.partnerId == null) continue;
      const p = ex.units.find((q) => q.id === it.partnerId);
      const ok = p && p.hp > 0 && Math.max(Math.abs(p.tx - u.tx), Math.abs(p.ty - u.ty)) <= reach
        && (it.kind === 'mockRub' ? p.intent?.kind === 'mockRubPartner' || !p.intent : p.intent?.kind === 'mockRub' && p.intent.partnerId === u.id);
      if (ok) continue;
      u.intent = null;
      n += 1;
    }
    return n;
  },

  /** u のいるマスから (x, y) までの道（[いまのマス, …, (x, y)]）。avoid：ほかの子のいるマスを通らない */
  //   climb（2026-12-11）：段差の決まり（dungeon/levels.js の climbOk）を守る
  walkPath(u, x, y, avoid, climb = true) {
    const ex = this.exp;
    const map = ex.map;
    const open = (px, py) => (px === x && py === y) || (px === u.tx && py === u.ty)
      || (ex.walk(px, py) && (!avoid || !ex.unitAt(px, py) || ex.unitAt(px, py) === u));
    const dist = climb && map.height && ex.climbDistances ? ex.climbDistances(open, x, y) : bfsDistances(map.w, map.h, open, x, y);
    const at = (px, py) => (px < 0 || py < 0 || px >= map.w || py >= map.h ? -1 : dist[py * map.w + px]);
    if (at(u.tx, u.ty) < 0) return null;
    const path = [{ x: u.tx, y: u.ty }];
    let cx = u.tx;
    let cy = u.ty;
    for (let guard = 0; guard < 200 && at(cx, cy) > 0; guard++) {
      let best = null;
      for (const [dx, dy] of D8) {
        const d = at(cx + dx, cy + dy);
        if (d < 0 || d >= at(cx, cy)) continue;
        if (climb && map.height && !climbOk(map, cx, cy, cx + dx, cy + dy)) continue;
        if (!best || d < best.d) best = { x: cx + dx, y: cy + dy, d };
      }
      if (!best) return null;
      path.push({ x: best.x, y: best.y });
      cx = best.x;
      cy = best.y;
    }
    return cx === x && cy === y ? path : null;
  }
};
