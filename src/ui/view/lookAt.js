// File: src/ui/view/lookAt.js
// だれを見るか（2026-12-31）：立っているキャラの、見る相手と、その向き。目の動き（いつ外すか・ひとみの絵）は ui/spriteGaze.js
//   ・気づいている女の子は、主人公を目で追う。気づいていない子・隠れている子は、あちこちを見る（目の動きが、にせの手がかりにならないように）
//   ・主人公は、見えているいちばん近い女の子を。仲間・ほかの人は、近くの女の子か、主人公を
//   ・背中の側（see 度より後ろ）にいる相手は、見えない
import { readMoods } from '../profileMood.js';
import { B } from '../../data/balance.js';
import { levelH, liftAt } from '../../dungeon/levels.js';

const FACE = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };

/**
 * 相手の向き → 目の向き { x, y }（画面の右・下が ＋。−1〜1）。見えない向きなら null。
 *   dx・dy：相手までのマス（下が、手前）・up：相手の高さ（自分より上が ＋。段の数）・low：相手がしゃがんでいる・倒れているか
 *   まっすぐ前を見ている絵からの、ずれ。横顔の子が、手前の相手を見ると、ひとみは後ろ（目じりの側）・下へ動く。奥の相手は、まっすぐのまま（奥へ向いたひとみは、横顔では見えない）
 */
export function lookTo(facing, diag, dx, dy, { up = 0, low = false } = {}, see = 105) {
  const d = Math.hypot(dx, dy), v = -Math.max(-1, Math.min(1, up / Math.max(1, d))) * 0.9 + (low && d < 1.8 ? 0.6 : 0);
  if (d < 0.2) return { x: 0, y: v };
  let [fx, fy] = FACE[facing] ?? FACE.down;
  if (diag && fx) { fx *= Math.SQRT1_2; fy = diag === 'up' ? -Math.SQRT1_2 : Math.SQRT1_2; }
  const ux = dx / d, uy = dy / d, turn = Math.abs(Math.atan2(fx * uy - fy * ux, fx * ux + fy * uy)) * (180 / Math.PI);
  if (turn > see) return null;
  if (fy > 0 || !fx) return { x: ux - fx, y: v };
  return uy < 0 ? { x: 0, y: v + (up ? 0 : uy * 0.7) } : { x: ux - fx, y: v + uy * 0.7 };
}

const calm = (u) => u.hiding || u.cloaked || u.baitHide || u.dormant || u.fallK != null;   // 隠れている・消えかけ：だれも見ない・見られない
const knows = (u) => u.kind === 'enemy' && u.hp > 0 && (u.noticed || u.lured) && !calm(u);

/** 立っているキャラみんなの、見る相手を決める（毎コマ、DungeonView.update のあと）。view：DungeonView */
export function aimEyes(view, exp) {
  const G = B.render.spriteLife?.gaze, hero = exp.hero, map = exp.map, H = hero && view.views.get(hero.id);
  if (!G || !H?.spot) return;
  const cfg = B.render.persp, RH = levelH(map, cfg) || 1;
  const at = (u, v) => ({ v, u, x: v.spot.x, y: v.spot.y, lift: (v.spot.lift ?? liftAt(map, u.tx, u.ty, cfg)) / RH });
  const me = at(hero, H), low = /^(down|bound)/.test(H.action?.tag ?? ''), all = [];
  for (const u of exp.units) { const v = view.views.get(u.id); if (v?.spot && u !== hero && u.kind !== 'prop' && u.kind !== 'statue') all.push(at(u, v)); }
  const seen = all.filter((p) => p.u.kind === 'enemy' && p.u.hp > 0 && !calm(p.u) && (map?.isVisible?.(p.u.tx, p.u.ty) ?? true));
  const near = (p, list, range) => { let best = null, d0 = range; for (const q of list) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (q !== p && d < d0) { d0 = d; best = q; } } return best; };
  const look = (p, q) => {
    p.v.look = q ? lookTo(p.v.facing, p.v.diag, q.x - p.x, q.y - p.y, { up: q.lift - p.lift, low: q === me && low }, G.see) : null;
    if (p.v.greeting) p.v.profileRange = p.v.look && q ? Math.hypot(q.x - p.x, q.y - p.y) : null;
  };
  if (seen.some(q => q.v.acting)) readMoods(exp, seen, me);
  look(me, near(me, seen, G.range.hero));
  for (const p of all) {
    const girl = p.u.kind === 'enemy';
    look(p, girl ? (knows(p.u) ? near(p, [me], G.range.girl) : null) : near(p, seen, G.range.mate) ?? near(p, [me], G.range.mate));
  }
}
