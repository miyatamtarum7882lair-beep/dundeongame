// File: src/ui/view/vertMotion.js
// DungeonView のメソッド：梯子の上り下り・高い所から落ちる動き（2026-12-28。決まりは dungeon/climbTime.js）
//   いるマスが変わったのを見て、縦の動きを始める（歩いた・押された・落とされた、のどれでも同じ動きになる）。動きの長さは、番の長さとは別
//   途中でまた動いた子は、着いた所から、いまのマスへ追いつく（catchUp）
//   すべり（slip。2026-12-28）：番の外で置き直された子は、マスからマスへ、ぱっと移って見えていた（引き寄せ・入れ替わり・突き飛ばし・
//     隣へ寄るなど、60 か所あまり）。わけのある動き（歩き・滑り・ワープ・登場・落下）でないのに、1 コマで大きく動いたら、短くすべって移る。
//     壁の向こう・遠く（SLIP.most マスより先）へは、すべらない（運ばれる場面・階の移動。それぞれの演出がある）
import { verticalMove, verticalPose, verticalSec } from '../../dungeon/climbTime.js';
import { levelH, liftAt } from '../../dungeon/levels.js';
import { clamp01, lerp, smooth } from '../../core/util.js';
import { persp } from '../perspective.js';
import { SLIP_GHOST } from './rushMotion.js';

const CATCH_SEC = 0.16;
/** すべり：least これより大きく（マス）・speed 秒速これより速く動いたら（マス）・most 遠さの上限・秒＝ base + per × 遠さ（max まで） */
export const SLIP = { least: 0.42, speed: 27, most: 5.5, base: 0.12, per: 0.045, max: 0.34 };

/** 2 点のあいだに、壁（柱も）があるか */
function walled(map, x0, y0, x1, y1) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2);
  for (let i = 1; i < n; i++) if (!map.isWalkable(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n))) return true;
  return false;
}

export const vertMotionMethods = {
  /** 1 人ぶん：動いたかを見る・動きを進める（毎コマ、update から） */
  vertTick(u, v, map, dt, p = 1) {
    this.climbTick(u, v, map, dt);
    this.slipTick(u, v, map, dt, p);
  },

  /** わけもなく、1 コマで離れたマスへ移った：短くすべって移る */
  slipTick(u, v, map, dt, p) {
    const r = u.renderTile(p), last = v.seen, s = v.slip;
    if (s) { s.t += dt; if (s.t >= s.sec) v.slip = null; }
    v.seen = { map, x: r.x, y: r.y };
    if (u.warpFx || u.appearFx || v.vert || v.vertEnd) { v.slip = null; return; }
    if (!last || last.map !== map || !map) return;
    const dx = last.x - r.x, dy = last.y - r.y, d = Math.hypot(dx, dy);
    if (d <= Math.max(SLIP.least, SLIP.speed * dt, dt >= 0.045 ? 1.5 : 0)) return;   // コマ落ちのときは、ふつうの 1 歩も 1 コマで進む
    const e = v.slip ? 1 - smooth(clamp01(v.slip.t / v.slip.sec)) : 0;   // すべっている途中なら、いま見えている所から
    const ox = dx + (v.slip?.dx ?? 0) * e, oy = dy + (v.slip?.dy ?? 0) * e, far = Math.hypot(ox, oy);
    const stop = far > SLIP.most || walled(map, r.x + ox, r.y + oy, r.x, r.y);
    if (stop) {
      this.onFar?.(u, r.x + ox, r.y + oy);
      v.slip = null;
      const q = u.renderTile(p);   // 駆けてくることになったら、もう、走りはじめの所にいる（そのままだと、次のコマに、また瞬間移動と数えてしまう）
      v.seen = { map, x: q.x, y: q.y };
      return;
    }   // 遠く・壁の向こうから：駆けてくるか、物の陰から（battle/combatAppear.js の girlArrive）
    v.slip = { dx: ox, dy: oy, t: 0, far, sec: Math.min(SLIP.max, SLIP.base + SLIP.per * far) };
    if (far >= SLIP_GHOST) this.onSlip?.(u, r.x + ox, r.y + oy, v.slip.sec);   // 足もとの土ぼこり（2026-12-29。battle/combatApproach.js の slipFx）
  },

  /** 梯子・高い所から */
  climbTick(u, v, map, dt) {
    const c = v.cell;
    if (!c || c.map !== map || !map?.height) { v.cell = { map, x: u.tx, y: u.ty }; v.vert = null; v.vertEnd = null; return; }
    const q = v.vert;
    if (q) {
      q.t += dt;
      const pose = verticalPose(q.m, q.x0, q.y0, q.x1, q.y1, q.t / q.sec, q.RH);
      if (pose.grip && pose.rung !== q.rung) { q.rung = pose.rung; if (pose.rung % 2 === 0) this.onVert?.(u, 'rung', q.m); }
      if (q.t >= q.sec || u.warpFx) {
        v.vert = null;
        if (q.m.kind === 'drop') { v.hitSquash(Math.min(0.24, 0.07 + 0.035 * (q.m.top - q.m.bot))); this.onVert?.(u, 'land', q.m); }
        if (u.tx !== q.x1 || u.ty !== q.y1) v.vertEnd = { x: pose.x, y: pose.y, lift: pose.lift, t: 0 };
      }
    } else if (v.vertEnd && (v.vertEnd.t += dt) >= CATCH_SEC) v.vertEnd = null;
    if (c.x === u.tx && c.y === u.ty) return;
    const m = v.vert || u.warpFx || u.appearFx || u.glide?.path || u.kind === 'prop' ? null : verticalMove(map, c.x, c.y, u.tx, u.ty);
    if (m) {
      const RH = levelH(map, this.B.render.persp);
      v.vert = { m, x0: c.x, y0: c.y, x1: u.tx, y1: u.ty, t: 0, sec: verticalSec(m, RH), RH, rung: -1 };
      this.onVert?.(u, m.kind, m);
    }
    c.x = u.tx;
    c.y = u.ty;
  },

  /** いま見えている梯子の材料（wood 木・iron 鉄・brass 真鍮）。音に使う */
  ladderKind() { return this._ladderKind ?? 'wood'; },

  /** いまの見た目の場所（マス。小数）。縦の動きの途中なら、高さ（lift）・向き（face）・つかまっているか（grip）・描く行（row）も */
  poseOf(u, p, map) {
    const v = this.views.get(u.id);
    const q = v?.vert;
    if (q && !u.warpFx) return verticalPose(q.m, q.x0, q.y0, q.x1, q.y1, q.t / q.sec, q.RH);
    const r = u.renderTile(p);
    const e = v?.vertEnd;
    const s = v?.slip;
    if (s && !e) {
      const k = 1 - smooth(clamp01(s.t / s.sec)), x = r.x + s.dx * k, y = r.y + s.dy * k;
      if (!map?.height) return { x, y };
      const cfg = this.B.render.persp, l1 = liftAt(map, u.tx, u.ty, cfg), l0 = liftAt(map, Math.round(r.x + s.dx), Math.round(r.y + s.dy), cfg);
      return { x, y, lift: lerp(l1, l0, k), row: null };
    }
    if (!e || !map?.height) return r;
    const k = smooth(clamp01(e.t / CATCH_SEC));
    return { x: lerp(e.x, r.x, k), y: lerp(e.y, r.y, k), lift: lerp(e.lift, liftAt(map, u.tx, u.ty, this.B.render.persp), k), row: null };
  },

  /** 落ちている・梯子の途中の子の影を、下の床に（体の足もとの影は、出さない）。g：画面・q：足もとの点 */
  vertShadow(g, d, camX, camY) {
    const v = this.views.get(d.unit.id), m = v?.vert?.m;
    if (!m) return;
    const lo = m.bot * v.vert.RH, up = Math.max(0, d.pose.lift - lo);
    const s = persp.ground(d.feet.x - camX, d.feet.y - camY, lo);
    if (!(s.z > 1)) return;
    const k = 1 / (1 + up / 90);
    g.save();
    g.fillStyle = `rgba(0,0,0,${(0.34 * k + 0.08).toFixed(3)})`;
    g.beginPath();
    g.ellipse(s.x, s.y - 2 * s.s, 20 * s.s * (0.7 + 0.3 * k), 7 * s.s * (0.7 + 0.3 * k), 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
};
