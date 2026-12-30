// File: src/battle/girls/lagoon/common.js
// 花ひらく水の都の子（2026-12-30。docs/new-girls-3/design.md）のしくみで、みんなが使う小さな道具。
//   看板の攻めは、床の予告（signature/strikes.js の pattern 'kit'）に乗る。光るマスは、ここの形（rayTo・halfOf・arcOf・rowOf）で作る。
//     どの形も、主人公が 1 歩で外へ出られる（横へ・うしろへ・ふみこむ）。1 歩で出られない広さのときは、叩けば止まる子だけ
//   光っているあいだ、その子は構えたまま動かない（combatLagoon.js の kitStrikeHold）
import { STAGE5_DIALOGUE } from '../../../data/dialogue/stage5.js';
import { canStep, chebyshev } from '../../../dungeon/gridMath.js';
import { climbOk } from '../../../dungeon/levels.js';
import { DECO } from '../../../dungeon/tiles.js';
import { healShare } from '../../enemyStats.js';
import { sayFrom, turnOf, heroOf, distTo, kitOf, log, note } from '../common.js';

export { turnOf, heroOf, distTo, kitOf, log, note };
export { siphon } from '../academy/common.js';
export const say = sayFrom(STAGE5_DIALOGUE);
/** 場面がふさがっている（拘束・シーン・絶頂・選択肢・負け） */
export const busy = (c) => Boolean(c.bound || c.solo || c.defeated || c.choice || c.encore || c.climax?.isClimax?.());
/** 「ためらい」：断られたとき、その子の誘いの迷いを代わりに言う */
export const waver = (c, e) => c.later?.(0.8, () => say(c, e, 'waver'));
export const colorOf = (c, e) => c.theme(e)?.main ?? '#ff9fd0';
/** その子の頭の上に、ひとこと */
export const over = (c, e, text, { size = 16, delay = 0, life = 1.5 } = {}) => c.fx({ type: 'callout', delay, x: c.body(e).x, y: c.head(e).y - 40, text, color: colorOf(c, e), size, life });
/** 階にいる、その子たち（倒れた子は除く） */
export const those = (c, id) => c.exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0 && u.speciesId === id);
/** まわり r マスの、ほかの女の子 */
export const matesNear = (c, e, r) => c.exp.units.filter((u) => u !== e && u.kind === 'enemy' && u.hp > 0 && !u.cloaked && !u.lurking && chebyshev(u.tx, u.ty, e.tx, e.ty) <= r);
/** ほかのことの途中か：呼ぶ・着がえさせる・舟に乗せる相手には、選ばない */
const ENGAGED = ['caged', 'seated', 'dormant', 'lurking', 'cloaked', 'npcHold', 'npcTarget', 'npcOnly', 'sosHide', 'bait', 'baitHide', 'huntFleeing', 'bonding', 'allyRub', 'charging', 'pendingSkill', 'tactic', 'assisting', 'sigCrouch'];
/** 持ち場・役目のある子 */
const POSTED = ['perch', 'greeter', 'watchPost', 'stairsGuard', 'rescueGuard', 'boss'];
export const engaged = (c, u) => u.kind !== 'enemy' || !(u.hp > 0) || u.stunTurns > 0 || u.sealTurns > 0 || ENGAGED.some((k) => u[k]) || POSTED.some((k) => u[k]) || Boolean(c.huntQuiet?.(u)) || c.kitBusy(u);
/** 島の番号（橋・花・水の上は 0。水の都のほかの地図では、いつも 0） */
export const isleAt = (map, x, y) => map.district?.isleOf?.[y * map.w + x] ?? 0;

/** 治す：最大 HP の rate。治ったら true */
export function healGirl(c, u, rate) {
  const n = Math.min(u.maxHp - u.hp, Math.max(1, Math.round(u.maxHp * rate * healShare(u, c.B))));
  if (!(n > 0)) return false;
  u.hp += n;
  const b = c.body(u);
  c.fx({ type: 'sparkle', x: b.x, y: b.y - 20, color: colorOf(c, u) });
  return true;
}

// ---------------- 光るマスの形 ----------------
/** 主人公への向き（8 方向）。同じマスなら、下 */
export function dirTo(e, hero) {
  const dx = Math.sign(hero.tx - e.tx), dy = Math.sign(hero.ty - e.ty);
  return dx || dy ? { dx, dy } : { dx: 0, dy: 1 };
}
/** 壁か（水・低い置き物は、上を越えて先へ届く） */
const wall = (map, x, y) => !map.inBounds(x, y) || (!map.isWalkable(x, y) && map.isOpaque(x, y));
/** その子から主人公へまっすぐ、len マス（主人公のマスを、かならず通る）。壁で止まる */
export function rayTo(map, e, hero, len) {
  const dx = hero.tx - e.tx, dy = hero.ty - e.ty, m = Math.max(1, Math.abs(dx), Math.abs(dy)), out = [];
  for (let t = 1; t <= len; t++) {
    const x = e.tx + Math.round((dx * t) / m), y = e.ty + Math.round((dy * t) / m);
    if (wall(map, x, y)) break;
    out.push({ x, y });
  }
  return out;
}
/** 決まった向きへ、len マス（start：始めのマス） */
export function rayDir(map, x0, y0, d, len) {
  const out = [];
  for (let t = 1; t <= len; t++) {
    const x = x0 + d.dx * t, y = y0 + d.dy * t;
    if (wall(map, x, y)) break;
    out.push({ x, y });
  }
  return out;
}
/** その子の、主人公のいる側の半分（r マスまで）。横と、うしろは空く */
export function halfOf(e, hero, r) {
  const d = { x: hero.tx - e.tx, y: hero.ty - e.ty }, out = [];
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * d.x + y * d.y > 0) out.push({ x: e.tx + x, y: e.ty + y });
  return out;
}
/** その子からの距離が、主人公と同じマスの弧（主人公のいる側だけ）。ふみこんでも、離れても外れる */
export const arcOf = (e, hero) => {
  const r = Math.max(1, chebyshev(e.tx, e.ty, hero.tx, hero.ty));
  return halfOf(e, hero, r).filter((t) => chebyshev(t.x, t.y, e.tx, e.ty) === r);
};
/** その子の前に、横へ half マスずつ・奥へ deep マスの帯 */
export function rowOf(e, hero, half, deep) {
  const ax = hero.tx - e.tx, ay = hero.ty - e.ty, h = Math.abs(ax) >= Math.abs(ay), s = Math.sign(h ? ax : ay) || 1, out = [];
  for (let k = 1; k <= deep; k++) for (let w = -half; w <= half; w++) out.push(h ? { x: e.tx + s * k, y: e.ty + w } : { x: e.tx + w, y: e.ty + s * k });
  return out;
}
/** 主人公の向いている方（1 マス）。向きが無ければ、下 */
export const heroDir = (hero) => { const d = hero.dir ?? {}; return d.dx || d.dy ? { dx: Math.sign(d.dx || 0), dy: Math.sign(d.dy || 0) } : { dx: 0, dy: 1 }; };

/**
 * 主人公が、1 歩で光の外へ出られるか（壁・水・だれかで、まわりがふさがっていないか）。
 *   となりから叩いて止められない子の看板は、これが false の場所では使わない（よけようのない攻めにしない）
 */
export function canDodge(c, tiles) {
  const { hero, map, walk } = c.exp, lit = new Set(tiles.map((t) => `${t.x},${t.y}`));
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = hero.tx + dx, y = hero.ty + dy;
    if ((dx || dy) && !lit.has(`${x},${y}`) && canStep(walk, hero.tx, hero.ty, dx, dy) && climbOk(map, hero.tx, hero.ty, x, y) && !c.exp.unitAt(x, y)) return true;
  }
  return false;
}

// ---------------- 引き寄せる・抱きつく ----------------
/** 離れていれば、となりまで引き寄せる */
export const drawNear = (c, e, max = 3) => { const n = distTo(c, e) - 1; if (n > 0) c.pullHeroToward(e, Math.min(max, n)); };
/** 少しおいて、抱きついて捕まえる。となりにいて、抜け出した直後の「捕まらないターン」でもないときだけ */
export const catchSoon = (c, e, skillId, sec) => c.later(sec, () => {
  if (e.hp > 0 && c.exp.units.includes(e) && !busy(c) && c.exp.enemyDist(e) <= 1 && !(c.escapeInvulnTurns > 0) && !e.bindImmune) c.startBound(e, skillId);
});

// ---------------- 看板の構え ----------------
/** いま光っている、その子の予告 */
export const pendingOf = (c, e) => c.strikes().filter((k) => k.owner === e.id && k.pattern === 'kit');
/** 叩かれて、看板が止まる：予告が消えて、1 ターンの隙。止まったら true */
export function breakSig(c, e) {
  if (c.duetBreak(e)) return true;   // 重ね看板の 1 人：みんなの光が消える（combatLagoonDuo.js）
  if (!pendingOf(c, e).length) return false;
  c.exp.strikes = c.strikes().filter((k) => k.owner !== e.id);
  e.dressing = null;   // 着せかえの令嬢：着がえも、やめる
  if (e.hp <= 0) return true;   // 倒した一撃：札も、せりふも出さない
  e.stunTurns = Math.max(e.stunTurns ?? 0, 1);
  over(c, e, '止まった！', { size: 20 });
  c.emit('se', { id: 'senseBreak', tx: e.tx, ty: e.ty, gain: 0.8 });
  say(c, e, 'broken');
  return true;
}
/** 光が弾けたあとの、1 ターンの隙 */
export const restAfter = (e, n = 1) => { if (n > 0) e.stunTurns = Math.max(e.stunTurns ?? 0, n); };
/** 看板を、使いやすくする（届く所にいて、まだ光っていないとき） */
export function preferSig(actions, sigId, k = 3) {
  for (const a of actions) if (a.skillId === sigId) a.weight *= k;
}
/** 空いているマスか（その子が入ってよい・だれもいない） */
export const openFor = (c, e, x, y) => c.sigFree(x, y) && !(c.exp.hero.tx === x && c.exp.hero.ty === y) && !c.exp.leashBlocked(e, x, y);
/** 物の上・水の上を越えて、マス (x, y) へ跳ぶ */
export function leapTo(c, e, x, y, sec = 0.4) {
  const x0 = e.tx, y0 = e.ty, h = heroOf(c);
  if (x === x0 && y === y0) return;
  e.moveTo(x, y);
  c.girlLeap(e, x0, y0, { sec });
  e.setDir?.(h.tx - x, h.ty - y);
  c.exp.refresh?.();
}
/** 主人公のとなりの、空いたマス（from に近い順） */
export function besideHero(c, e, from = e) {
  const h = heroOf(c), out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && openFor(c, e, h.tx + dx, h.ty + dy)) out.push({ x: h.tx + dx, y: h.ty + dy });
  return out.sort((a, b) => Math.hypot(a.x - from.tx, a.y - from.ty) - Math.hypot(b.x - from.tx, b.y - from.ty));
}
/** 上を歩ける橋・花・舟（下を、くぐれる） */
export const OVER_WATER = new Set([DECO.BRIDGE, DECO.PETALBR, DECO.BOATDECK, DECO.LILYPAD]);
/** 主人公が、床に残った物（kind）の上にいるか */
export const markUnder = (c, kind, x = heroOf(c).tx, y = heroOf(c).ty) => c.terrain().find((t) => t.kind === kind && t.x === x && t.y === y) ?? null;
