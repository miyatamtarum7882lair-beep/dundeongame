// File: src/battle/girls/academy/common.js
// サキュバス学園の子（2026-12-18。docs/academy/design.md）のしくみで、みんなが使う小さな道具。
//   看板のしくみ（搾り取り）は、1 人 1 つの「続いている状態」（combat.acaStates[key]。battle/combatAcademy.js）として持つ。
//   HUD の演出へは、combat の 'aca' を 1 本だけ出す（{ key, phase, ... }。ui/academyFx.js が、その子の演出へ配る）
import { webCfg } from '../../skillTree.js';
import { STAGE5_DIALOGUE } from '../../../data/dialogue/stage5.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { heroSpillLocked } from '../../heroUps.js';
import { pick } from '../common.js';

export { pick };
export const turnOf = (c) => c.exp?.turnCount ?? 0;
/** その子のしくみの数値（balance の girls[子].kit。ウェブのノードで変わる） */
export const cfg = (c, id) => webCfg(c.p, id, c.B)?.kit ?? {};
export const heroOf = (c) => c.exp.hero;
export const distTo = (c, e) => chebyshev(e.tx, e.ty, heroOf(c).tx, heroOf(c).ty);
export const alive = (c, u) => Boolean(u && u.kind === 'enemy' && u.hp > 0 && c.exp?.units.includes(u));
/** その子が、主人公から見えているか */
export const seen = (c, e) => alive(c, e) && c.exp.map.isVisible(e.tx, e.ty) !== false;
export const say = (c, e, key) => { const l = STAGE5_DIALOGUE[e?.speciesId]?.sys?.[key]; if (l && alive(c, e)) c.speak(e, pick(l)); };
export const note = (c, text, color = '#ff9fd0', { delay = 0, size = 16, dy = 96, life = 1.8 } = {}) => {
  const h = heroOf(c);
  if (h) c.fx({ type: 'callout', delay, x: c.body(h).x, y: c.head(h).y - dy, text, color, size, life });
};
export const log = (c, text) => c.emit('log', 'girlNote', { text });
/** 場面がふさがっている（拘束・シーン・絶頂・選択肢・負け）。模擬戦・技の回想の中でも、続いている搾り取りは進む */
export const busy = (c) => Boolean(c.bound || c.solo || c.defeated || c.choice || c.encore || c.climax?.isClimax?.());
/** 「ためらい」：断られたとき、その子の誘いの迷いを代わりに言う */
export const waver = (c, e) => c.later?.(0.8, () => say(c, e, 'waver'));
export const colorOf = (c, e, fallback = '#ff6fb5') => c.theme(e)?.main ?? fallback;
/** HUD の演出へ（ui/academyFx.js） */
export const hud = (c, key, phase, data = {}) => c.emit('aca', { key, phase, ...data });
/** こぼれの 1 つぶん × k の経験値（最低 1 段ぶん） */
export const unitsExp = (c, k) => c.expForLevels(Math.max(1, Math.round((c.spillLevels?.() ?? 1) * k)));
/** その子へ、経験値を k つぶん（絶頂なしの搾り取り）。失った経験値を返す */
export function siphon(c, e, k, { focus = false } = {}) {
  if (!alive(c, e) || !(k > 0)) return { lost: 0, levelsLost: 0 };
  const res = c.drainHeroExp(0, { exact: unitsExp(c, k), focus, quiet: !focus });
  if (res?.lost > 0) c.gainDrainExperience?.(e, res.units ?? res.lost);
  return res ?? { lost: 0, levelsLost: 0 };
}
/** ウェブのノードが、床にこぼれる（こぼれぬ器・余韻の守りがあれば、こぼれない）。こぼれた数 */
export function spillNodes(c, e, n) {
  if (!(n > 0) || heroSpillLocked(c.save) || c.afterglowShield?.()) return 0;
  let made = 0;
  for (let k = 0; k < n; k++) {
    const t = c.spillTiles(1)[0];
    if (!t) break;
    if (c.spillPiece(e, t, { nodeOnly: true, force: true })) made += 1;
  }
  return made;
}
/**
 * そのオーブ（'level'・'web'）を、ほかのしくみが押さえているか。1 つのオーブを、2 つの演出が同時に持たない
 *   （口にふくんだオーブを、足の指でつまめない。足の指がつまんでいるオーブを、ストッキングで包めない。お尻が乗っているあいだは、どちらも）
 *   2 つとも押さえるもの：お尻（hipDrop）・太もも（thighPinch）・リフティング（lift）と、濃さの管を胸ではさむもの
 *     （乳圧 bustPress・ぱふぱふ pafu・天秤 scale。2026-12-20：オーブには乗せないが、胸が、管の根もと＝ 2 つのオーブの手前をふさぐ。管を、2 人の胸が同時にはさむこともない）
 *   谷間（cleavage）も、管をはさむ。レベルのオーブの側だけ、ふさぐ扱い（前からの決まりを、そのまま）
 */
const BOTH = ['hipDrop', 'bustPress', 'pafu', 'thighPinch', 'scale', 'lift'];
const ORB_HOLD = { level: ['cleavage', 'candy', ...BOTH], web: ['toePick', 'stocking', 'bosom', ...BOTH] };
/** その状態が、オーブを押さえているか（ぱふぱふは、やめたあと、溶けこんだぶんが残っているだけなら、押さえていない） */
const holding = (st) => Boolean(st) && st.active !== false;
//   2026-12-21：組み合わせの「ふたりはさみ」は、管の演出を消したので、ふさがない
export const orbHeld = (c, which, me = null) => (ORB_HOLD[which] ?? []).some((k) => k !== me && holding(c.aca?.(k)));
/** 管を胸でこすられるたびの、我慢の減り（2026-12-23。少しずつ。底（mpFloor）は守り、尽きたら mpSpent で、いつもの限界の流れへ） */
export function rubMp(c, amount) {
  if (!(amount > 0) || c.defeated || !c.hs) return 0;
  const cut = Math.min(c.mpRoom(), Math.round(amount));
  if (cut <= 0) return 0;
  c.hs.mp -= cut;
  c.mpSpent?.();
  return cut;
}
/** いまの濃さの倍率（×1.00 から）。濃いほど、あふれる */
export const densityMul = (c) => 1 + (c.save?.currentRun?.expDensity ?? 0) * (c.B?.expDensity?.expPer ?? 0);
/** その子が、主人公のほうを向いて、見せる動き */
export function face(c, e, tag = 'charm') {
  const h = heroOf(c);
  e.setDir?.(Math.sign(h.tx - e.tx), Math.sign(h.ty - e.ty));
  c.emit('anim', { unit: e, tag });
}
