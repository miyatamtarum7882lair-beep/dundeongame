// File: src/ui/view/rushMotion.js
// DungeonView のメソッド：走ってくる・突進する子の、前のめりと残像（2026-12-29）
//   動きの型と式は data/approach.js、動かすのは battle/combatApproach.js（unit.glide.rush）。わけもなく置き直された子の、短いすべり（vertMotion.js の slip）にも、残像を付ける
import { RUSH, rushPose } from '../../data/approach.js';
import { nowSec } from '../../core/util.js';
import { tileFeet } from '../../dungeon/gridMath.js';
import { persp } from '../perspective.js';
import { glInBox } from '../glScene.js';
import { unitBox } from './unitAuras.js';

/** 残像：それぞれ、何秒前の姿か・濃さ */
const GHOSTS = [[0.035, 0.3], [0.075, 0.2], [0.12, 0.12]];
const KEEP = 0.16;   // 覚えておく秒
const APART = 0.14;  // 体から、これより離れた残像だけ描く（マス）
/** すべり（slip）も、これより遠ければ、残像を付ける（マス） */
export const SLIP_GHOST = 1.35;

export const rushMotionMethods = {
  /** 速く動いている子の、通ったあとを覚える（毎コマ、update から）。at：いまの見た目の場所 */
  trailTick(u, v, at) {
    const n = u.glide?.rush ? RUSH[u.glide.rush]?.ghosts ?? 0 : (v.slip?.far ?? 0) >= SLIP_GHOST && u.kind === 'enemy' ? 2 : 0;
    if (!n && !v.trail) return;
    const now = nowSec();
    if (n && !u.cloaked) { (v.trail ??= []).push({ x: at.x, y: at.y, lift: at.lift ?? null, t: now }); v.ghosts = n; }
    while (v.trail?.length && now - v.trail[0].t > KEEP) v.trail.shift();
    if (!v.trail?.length) v.trail = null;
  },

  /** 残像（体のうしろ。その子の姿を、薄く光らせて） */
  drawTrail(g, d, v, exp, time, camX, camY, lift, alpha) {
    const now = nowSec(), T = this.B.tile.size, x0 = d.feet.x / T - 0.5, y0 = d.feet.y / T - 1;
    for (let i = Math.min(v.ghosts, GHOSTS.length) - 1; i >= 0; i--) {
      const [ago, a] = GHOSTS[i];
      let p = null;
      for (const q of v.trail) if (now - q.t >= ago) p = q; else break;
      if (!p || Math.hypot(p.x - x0, p.y - y0) < APART) continue;
      const f = tileFeet(p.x, p.y, T), q = persp.ground(f.x - camX, f.y - camY, p.lift ?? lift);
      if (!(q.z > 1)) continue;
      glInBox(unitBox(d.unit, q, this.B), () => {
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha *= a * alpha;
        g.translate(q.x, q.y); g.scale(q.s, q.s); g.translate(-v.x, -v.y);
        this.drawUnitBody(g, d, v, exp, time);
        g.restore();
      });
    }
  },

  /** 体の傾き（足もとを軸に）。走っていなければ null */
  rushLean(u) {
    const m = u.glide;
    if (!m?.rush) return null;
    const k = (nowSec() - m.at) / m.dur;
    if (!(k >= 0 && k < 1)) return null;
    const p = m.path, i = Math.max(0, Math.min(p.length - 2, Math.floor(k * (p.length - 1))));
    return rushPose(m.rush, k, Math.sign(p[i + 1].x - p[i].x));
  }
};
