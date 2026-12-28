// File: src/battle/girls/stage4/foxDoom.js
// もみくちゃの狐（bustFox）の即死技「神隠しもみくちゃ」（2026-12-03）
//   長い予告（doom.turns ターン）：主人公の前後左右の床に、狐の印が灯る。ターンごとに数が減り、印が濃くなる。
//   逃げ道：本体（分身ではなく）を breakHits 回叩く／本体から escape マスより遠くへ離れる。
//   数えきったら：前後左右に分身が現れて拘束 → その場で果てさせられる（限界の決まりの外）＋専用の永続デバフ「神隠し癖」と「胸に弱い」。
//   状態は c.foxDoom（ひとつだけ）：{ owner, left, total, hits }。床の絵は ui/gimmickView.js
import { webCfg } from '../../skillTree.js';
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick } from '../common.js';
import { clonesOfFox, isFoxClone, spawnFoxClone, aroundHero } from './foxClones.js';

const BF = 'bustFox';
const COL = '#ff5fae';
const GOLD = '#ffd36b';
export const DOOM_NAME = '神隠しもみくちゃ';
const DOOM_DEF = { turns: 5, range: 5, escape: 8, breakHits: 2, chance: 0.14, cd: 28, minClones: 1, bustPct: 15, firstTurn: 4 };
const doomCfg = (c) => ({ ...DOOM_DEF, ...(webCfg(c.p, BF, c.B)?.fox?.doom ?? {}) });
const sys = () => STAGE4_DIALOGUE[BF]?.sys ?? {};
const ownerOf = (c) => (c.foxDoom ? c.exp.units.find((u) => u.id === c.foxDoom.owner && u.hp > 0) ?? null : null);

/** 予告のあいだか */
export const foxDoomActive = (c) => Boolean(c.foxDoom);

/** 予告を始められるか（本体・近い・分身が出ている・まだ待ちの時間でない） */
function canStart(c, e) {
  const D = doomCfg(c);
  const hero = c.exp.hero;
  if (c.foxDoom || !hero || isFoxClone(e) || e.hp <= 0 || !e.noticed) return false;
  if (c.bound || c.solo || c.defeated || c.climax?.isClimax?.() || c.choice) return false;
  if ((c.exp.turnCount ?? 0) < (e.bfDoomNext ?? D.firstTurn)) return false;
  if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > D.range) return false;
  return clonesOfFox(c, e).length >= D.minClones;
}

/** 予告を始める */
export function foxDoomStart(c, e) {
  const D = doomCfg(c);
  c.foxDoom = { owner: e.id, left: D.turns, total: D.turns, hits: 0 };
  e.bfDoomNext = (c.exp.turnCount ?? 0) + D.cd;
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const b = c.body(e);
  c.fx({ type: 'swirl', x: b.x, y: b.y - 20, shapes: ['heart', 'flame', 'star'], colors: [COL, GOLD, '#ffffff'], count: 40, r0: 20, r1: 150, turns: 1.4, life: 1.4, size: [6, 12], glow: true });
  c.fx({ type: 'telegraph', from: { x: b.x, y: c.head(e).y + 10 }, to: { x: hb.x, y: hb.y - 20 }, color: COL, width: 6, alpha: 0.8, life: 1.4 });
  for (const t of fourSides(c)) {
    const p = c.body({ tx: t.x, ty: t.y });
    c.fx({ type: 'glyph', delay: 0.3, x: p.x, y: p.y + 8, style: 'heart', r: 54, color: COL, sub: GOLD, life: 1.6, spin: 0.6 });
  }
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 150, text: `${e.name}の「${DOOM_NAME}」――あと ${D.turns} ターン`, color: COL, size: 24, life: 2.4, wobble: 0.06 });
  c.fx({ type: 'callout', delay: 0.5, x: hb.x, y: c.head(hero).y - 118, text: `本体を ${D.breakHits} 回叩くか、${D.escape} マスより遠くへ`, color: '#ffd6ec', size: 16, life: 2.4 });
  c.fx({ type: 'wash', color: COL, alpha: 0.22, mode: 'edge', life: 1.4, inSec: 0.2 });
  c.emit('se', { id: 'foxPoof', tx: e.tx, ty: e.ty, gain: 1 });
  c.emit('se', { id: 'sigMark', delay: 0.3, gain: 1 });
  c.speak(e, pick(sys().doomStart ?? ['ほれ']));
  c.emit('log', 'girlNote', { text: `${e.name}が「${DOOM_NAME}」を練りはじめた（${D.turns} ターン後。本体を ${D.breakHits} 回叩くか、${D.escape} マスより遠くへ離れれば、ほどける）` });
  if (c.exp.travel) c.exp.stopTravel?.('予告');
}

/** 主人公の前後左右（壁の外も含めた 4 マス。絵と、分身の出る所） */
export function fourSides(c) {
  const hero = c.exp.hero;
  if (!hero) return [];
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: hero.tx + dx, y: hero.ty + dy })).filter((t) => c.exp.map.isWalkable(t.x, t.y));
}

/** ほどける（叩かれた・離れた・本体がいない） */
function foxDoomBreak(c, why) {
  const e = ownerOf(c);
  c.foxDoom = null;
  const hero = c.exp.hero;
  if (!hero) return;
  const hb = c.body(hero);
  for (const t of fourSides(c)) {
    const p = c.body({ tx: t.x, ty: t.y });
    c.fx({ type: 'burst', x: p.x, y: p.y - 10, shapes: ['heart', 'dot'], colors: [COL, '#ffffff'], count: 10, speed: [40, 120], size: [3, 7], life: 0.6, gravity: 80 });
  }
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 120, text: why === 'hit' ? `「${DOOM_NAME}」が、ほどけた` : `「${DOOM_NAME}」から、逃げきった`, color: '#ffffff', size: 20, life: 1.8 });
  c.emit('se', { id: 'bodyEscape', gain: 0.8 });
  if (e) c.speak(e, pick((why === 'hit' ? sys().doomBreak : sys().doomEscape) ?? ['……ちっ']));
  c.emit('log', 'girlNote', { text: why === 'hit' ? `${e?.name ?? '狐'}を叩いて、「${DOOM_NAME}」をほどいた` : `離れて、「${DOOM_NAME}」から逃げきった` });
}

/** 本体が叩かれた（kit.damaged から） */
export function foxDoomDamaged(c, e) {
  if (!c.foxDoom || e.id !== c.foxDoom.owner) return;
  const D = doomCfg(c);
  c.foxDoom.hits += 1;
  if (c.foxDoom.hits >= D.breakHits) { foxDoomBreak(c, 'hit'); return; }
  const b = c.body(e);
  c.fx({ type: 'callout', se: ['meterTick', 1, { n: c.foxDoom.hits + 2 }], x: b.x, y: c.head(e).y - 40, text: `ゆらいだ（あと ${D.breakHits - c.foxDoom.hits} 回）`, color: GOLD, size: 16, life: 1.2 });
}

/** ターンの終わり（kit.turnEnd から）：始める・数える・弾ける */
export function foxDoomTurnEnd(c) {
  const D = doomCfg(c);
  if (!c.foxDoom) {
    for (const e of c.exp.units) {
      if (e.kind !== 'enemy' || e.speciesId !== BF || !canStart(c, e)) continue;
      if (Math.random() < D.chance) { foxDoomStart(c, e); break; }
    }
    return;
  }
  const e = ownerOf(c);
  const hero = c.exp.hero;
  if (!e || !hero || c.defeated) { c.foxDoom = null; return; }
  if (c.solo || c.climax?.isClimax?.()) return;   // 果てているあいだは、数えない
  if (chebyshev(e.tx, e.ty, hero.tx, hero.ty) > D.escape) { foxDoomBreak(c, 'escape'); return; }
  if (c.bound && c.foxDoom.left <= 1) return;   // ほかの子に捕まっている：ほどけるまで、最後のひとつを待つ
  c.foxDoom.left -= 1;
  const hb = c.body(hero);
  if (c.foxDoom.left > 0) {
    const n = c.foxDoom.left;
    c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 140, text: `${DOOM_NAME}　あと ${n}`, color: n <= 1 ? '#ffffff' : COL, size: n <= 1 ? 30 : 24, life: 1.6, wobble: 0.05 });
    for (const t of fourSides(c)) {
      const p = c.body({ tx: t.x, ty: t.y });
      c.fx({ type: 'swirl', x: p.x, y: p.y - 14, shapes: ['heart', 'flame'], colors: [COL, GOLD], count: 8 + 4 * (D.turns - n), r0: 30, r1: 6, turns: 1, life: 0.8, size: [4, 8], glow: true });
    }
    c.emit('se', { id: 'sigMark', gain: 0.6 + 0.1 * (D.turns - n) });
    if (n <= 2 || Math.random() < 0.5) c.speak(e, pick((n <= 1 ? sys().doomLast : sys().doomTick) ?? ['ほれ']));
    return;
  }
  foxDoomFire(c, e);
}

/** 数えきった：前後左右に分身 → 拘束 → その場で果てさせる。永続デバフ */
export function foxDoomFire(c, e) {
  const D = doomCfg(c);
  c.foxDoom = null;
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const cfgF = webCfg(c.p, BF, c.B)?.fox ?? {};
  // 前後左右：空いていなければ、そこの子をどかさずに、空いている所だけ
  const spots = aroundHero(c);
  const clones = [];
  for (const t of spots) {
    const u = spawnFoxClone(c, e, { at: t, hpMul: cfgF.hpMul ?? 0.3, max: 8 });
    if (u) clones.push(u);
  }
  for (const u of clonesOfFox(c, e)) if (chebyshev(u.tx, u.ty, hero.tx, hero.ty) <= 1 && !clones.includes(u)) clones.push(u);
  for (const u of clones) {
    u.setDir?.(Math.sign(hero.tx - u.tx), Math.sign(hero.ty - u.ty));
    const b = c.body(u);
    c.fx({ type: 'flow', from: { x: b.x, y: b.y - 20 }, to: { x: hb.x, y: hb.y - 24 }, shapes: ['heart', 'heartLine'], colors: [COL, '#ffffff'], count: 14, size: [6, 11], life: 0.4, glow: true });
  }
  c.fx({ type: 'ring', x: hb.x, y: hb.y + 16, r: 120, squash: 0.45, color: COL, width: 10, alpha: 0.95, life: 0.9 });
  c.fx({ type: 'ring', delay: 0.15, x: hb.x, y: hb.y + 16, r: 70, squash: 0.45, color: GOLD, width: 6, alpha: 0.9, life: 0.8 });
  c.fx({ type: 'burst', delay: 0.2, x: hb.x, y: hb.y - 30, shapes: ['heart', 'flame', 'star'], colors: [COL, GOLD, '#ffffff'], count: 46, speed: [80, 260], size: [6, 13], life: 1.1, glow: true });
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 160, text: `「${DOOM_NAME}」――前も、後ろも、横も、胸`, color: COL, size: 28, life: 2.6, wobble: 0.08 });
  c.fx({ type: 'wash', color: COL, alpha: 0.35, mode: 'edge', life: 1.8, inSec: 0.1 });
  c.emit('se', { id: 'foxPoof', gain: 1.1 });
  c.emit('se', { id: 'pafuDrain', delay: 0.3, gain: 1.1 });
  c.speak(e, pick(sys().doomFire ?? ['ほれ']));
  c.emit('log', 'girlNote', { text: `${e.name}の「${DOOM_NAME}」：前後左右を分身にふさがれて、四方から胸に埋められた` });
  const was = c.begging;
  let ok = false;
  c.begging = true;   // 限界の決まりの外（四方の胸が、果てさせる）
  try {
    ok = c.startSoloScene([e, ...clones], { kind: 'skill', skillName: DOOM_NAME, caption: '四方を、狐の胸にふさがれて……' });
  } finally { c.begging = was; }
  c.gainWeakness?.('foxHidden', undefined, { delay: 1.2 });
  c.gainWeakness?.('bust', D.bustPct, { delay: 3.2 });   // 専用デバフの札と重ならないように、あとから
  return ok;
}

/** 床の絵のための情報（ui/gimmickView.js） */
export function foxDoomView(c) {
  if (!c?.foxDoom) return null;
  const e = ownerOf(c);
  if (!e) return null;
  return { ...c.foxDoom, tiles: fourSides(c), owner: e, breakHits: doomCfg(c).breakHits, escape: doomCfg(c).escape };
}
