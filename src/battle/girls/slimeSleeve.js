// File: src/battle/girls/slimeSleeve.js
// 遠隔スライム操作魔法（2026-12-20。リアルタイムの遠距離攻撃。docs/slime-sleeve.md。数値は balance.slimeSleeve ＋ data/slimeCasters.js の sleeve）
//   見えていて range マス以内なら、aimSec 秒の詠唱（予告：手もとの輪・主人公への線）のあと、筒のようなスライムが、経験値の濃さの管を包む。
//     詠唱のあいだに、見えないところ・range の外へ逃げると外れる（recastSec 秒で、また詠唱する）
//   包んでいるあいだ（tickSec ごと）：彼女の手の動きどおりに、筒が上下する
//     我慢が削れる（mpRate × (1 + stageMul × 段) × (1 + とろみ / meltSoft)）・濃さが上がる（densityPer × (1 + densityStage × 段)）・とろみ（0〜100）が meltPer たまる
//     包まれ続けた秒数で、段が上がる（stageEvery 秒ごと。stageMax まで）：ぬるぬる → ぬちゅぬちゅ → ぐぽぐぽ → 止まらない。段ほど、速く・強く
//   外れるのは：彼女を叩く・倒す／彼女から見えない・range + lostRange より遠い所に lostSec 秒いる（手もとが見えないと、あやつれない）／次の階へ行く。
//     外れても、見えていて range 以内なら、recastSec 秒で、また詠唱する
//   とろみ 100 で、我慢が尽きた（限界のあいだは、限界ゲージが通常の上限のとき・1 つの階で 1 回）：スライムの筒だけで果てる（その子のシーン。data/slimeCasters.js の climax）
//     シーンのあいだ、筒は、いちばん速く上下し続ける（演出の finish）。果てたら、とろみは少し落ち着いて、筒は外れる
//   同時に包むのは 1 人（先に届いた子）。技を受けているあいだ（拘束・シーン・技の演出）は、魔法は止まる
//   HUD の演出へは、combat の 'slime'（{ phase: aim・on・tick・stage・finish・off }。ui/slimeSleeveFx.js）
import { chebyshev } from '../../dungeon/gridMath.js';
import { pick } from './common.js';
import { SLIME_CASTERS } from '../../data/slimeCasters.js';

const cfgOf = (c, sp) => ({ ...(c.B.slimeSleeve ?? {}), ...(SLIME_CASTERS[sp]?.sleeve ?? {}) });
const colOf = (e) => SLIME_CASTERS[e?.speciesId]?.color ?? '#7fe0c0';
const nameOf = (e) => SLIME_CASTERS[e?.speciesId]?.name ?? '遠隔スライム操作魔法';
const say = (c, e, key) => { const L = SLIME_CASTERS[e?.speciesId]?.lines?.[key]; if (L && c.exp.units.includes(e)) (c.skillSay ? c.skillSay(e, pick(L), 2.4) : c.speak(e, pick(L))); };
const handPoint = (c, e) => ({ x: c.body(e).x, y: c.body(e).y - 24 });
const heroPoint = (c) => ({ x: c.body(c.exp.hero).x, y: c.body(c.exp.hero).y - 6 });
const seenBy = (c, e) => Boolean(c.exp.map.isVisible(e.tx, e.ty));

/** 遠隔スライム操作魔法を使う子か */
export const isSlimeCaster = (e) => Boolean(e?.kind === 'enemy' && SLIME_CASTERS[e.speciesId]);
export const STAGE_NAMES = ['ゆっくり', 'ぬるぬる', 'ぬちゅぬちゅ', 'ぐぽぐぽ', '止まらない'];
/** とろみ（0〜100。冒険のあいだ残る。包まれていないと、ターンごとに戻る） */
export const meltOf = (c) => c.save.currentRun.slimeMelt ?? 0;
export function meltUp(c, n) {
  const run = c.save.currentRun;
  run.slimeMelt = Math.max(0, Math.min(100, (run.slimeMelt ?? 0) + n));
  return run.slimeMelt;
}
/** いま、筒に包まれているか（詠唱のあいだは、まだ） */
export const sleeveOn = (c) => c?.slSleeve?.phase === 'pump' || c?.slSleeve?.phase === 'finish';

function castable(c, e, extra = 0) {
  const hero = c.exp.hero;
  return Boolean(hero && e && e.hp > 0 && c.exp.units.includes(e) && !e.dormant && !e.seated && !e.caged && !e.bonding &&
    c.exp.map.isVisible(e.tx, e.ty) && chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= (cfgOf(c, e.speciesId).range ?? 6) + extra);
}

/** 詠唱を始める（fast：すぐに届く） */
export function sleeveAim(c, e, { fast = false } = {}) {
  if (c.slSleeve || !isSlimeCaster(e)) return false;
  const L = cfgOf(c, e.speciesId);
  const aim = fast ? 0.35 : L.aimSec ?? 1.2;
  c.slSleeve = { owner: e.id, species: e.speciesId, phase: 'aim', t: 0, aim, tick: 0, n: 0, sec: 0, stage: 0, lost: 0 };
  const m = handPoint(c, e);
  const to = heroPoint(c);
  const col = colOf(e);
  c.fx({ type: 'ring', x: m.x, y: m.y, r: 26, color: col, width: 3, alpha: 0.9, life: aim });
  c.fx({ type: 'swirl', x: m.x, y: m.y, shapes: ['bubble', 'heart'], colors: [col, '#ffd6ec', '#ffffff'], count: 12, r0: 42, r1: 4, turns: 1, life: aim, size: [3, 7], glow: true });
  c.fx({ type: 'telegraph', from: m, to, color: col, width: 3, alpha: 0.6, life: aim });
  c.fx({ type: 'ring', x: to.x, y: to.y, r: 20, color: col, width: 2, alpha: 0.85, life: aim });
  c.fx({ type: 'callout', x: m.x, y: c.head(e).y - 44, text: `${nameOf(e)}……♡`, color: col, size: 17, life: aim + 0.3, rise: 4 });
  c.emit('se', { id: 'slimeCrawl', tx: e.tx, ty: e.ty, gain: 0.7 });
  c.emit('slime', { phase: 'aim', color: col, aim, name: nameOf(e) });
  say(c, e, 'cast');
  return true;
}

function sleeveStart(c, e, cur) {
  cur.phase = 'pump';
  cur.t = 0;
  cur.tick = 0;
  cur.lost = 0;
  const col = colOf(e);
  const to = heroPoint(c);
  const hero = c.exp.hero;
  c.fx({ type: 'beam', from: handPoint(c, e), to, color: col, width: 6, life: 0.45 });
  c.fx({ type: 'burst', x: to.x, y: to.y, shapes: ['bubble', 'heart', 'drop'], colors: [col, '#ffd6ec', '#ffffff'], count: 18, speed: [40, 140], size: [4, 9], life: 0.8, gravity: -20, glow: true });
  c.fx({ type: 'ring', x: to.x, y: to.y, r: 34, color: col, width: 4, alpha: 0.9, life: 0.6 });
  c.fx({ type: 'callout', x: c.body(hero).x, y: c.head(hero).y - 100, text: '管が、スライムの筒に包まれた……♡', color: col, size: 19, life: 1.8, wobble: 0.06 });
  c.emit('se', { id: 'slimePlant', gain: 0.85 });
  c.emit('slime', { phase: 'on', color: col, name: nameOf(e), who: e.name, sfx: SLIME_CASTERS[e.speciesId]?.sfx ?? null, melt: meltOf(c) });
  c.emit('log', 'girlNote', { text: `${e.name}の${nameOf(e)}：経験値の濃さの管を、スライムの筒に包まれた。彼女の手の動きどおりに上下して、我慢が削れ、濃くなっていく（彼女を叩くか、彼女から見えない所へしばらく隠れると、外れる。外れても、またかけ直してくる）` });
  say(c, e, 'hit');
}

/** 筒が外れた（how：far 見えない・遠い／hit 叩かれた・倒された／held いない／done 果てた） */
export function sleeveEnd(c, e, how) {
  const cur = c.slSleeve;
  if (!cur) return;
  c.slSleeve = null;
  if (e) e.slSleeveT = 0;   // かけ直しの時計
  c.emit('slime', { phase: 'off', how });
  if (cur.phase === 'aim') {
    if (how === 'far' && e) {
      const m = handPoint(c, e);
      c.fx({ type: 'burst', x: m.x, y: m.y, shapes: ['dot', 'bubble'], colors: ['#ffd6ec', '#ffffff'], count: 6, speed: [10, 40], size: [2, 5], life: 0.5 });
      say(c, e, 'miss');
    }
    return;
  }
  if (how === 'far' || how === 'hit') {
    const hero = c.exp.hero;
    if (hero) c.fx({ type: 'callout', se: 'slipOut', x: c.body(hero).x, y: c.head(hero).y - 80, text: how === 'hit' ? 'スライムの筒が、ほどけた' : 'スライムの筒が、ぬるん、と抜けた', color: '#9fe3ff', size: 15, life: 1.3 });
    if (e && e.hp > 0) say(c, e, how === 'hit' ? 'break' : 'slip');
  }
}

/** スライムの筒だけで果てる（その子のシーン）。シーンのあいだ、筒は、いちばん速く上下し続ける */
function sleeveClimax(c, e, cur) {
  if (c.bound || c.solo || c.defeated || !c.exp.units.includes(e)) return;
  const hero = c.exp.hero;
  const col = colOf(e);
  // 2026-12-22：札は、0.6 秒後のシーンが始まるころに消す（前は 2.2 秒残って、シーンの題と、同じ文が 2 つ並んでいた。npm run proof -- sleeve）
  c.fx({ type: 'callout', x: c.body(hero).x, y: c.head(hero).y - 140, text: 'スライムの筒だけで……果てさせられる', color: col, size: 26, life: 1.1, wobble: 0.12 });
  c.emit('log', 'girlNote', { text: `${e.name}に、遠くから、スライムの筒をあやつられただけで果てた` });
  say(c, e, 'climax');
  cur.phase = 'finish';
  cur.t = 0;
  c.emit('slime', { phase: 'finish', color: col });
  meltUp(c, -(cfgOf(c, cur.species).climaxCool ?? 60));   // 果てたら、とろみは少し落ち着く（続けて果てないように）
  c.later(0.6, () => {
    if (c.bound || c.solo || c.defeated || !c.exp.units.includes(e)) return;
    c.begging = true;   // 限界の決まりの外（その子が、筒だけで果てさせる）
    try { c.startSoloScene([e], { skillName: nameOf(e), kind: 'skill', lines: SLIME_CASTERS[e.speciesId]?.climax ?? null, caption: 'スライムの筒だけで、果てさせられる' }); } finally { c.begging = false; }
  });
}

function stageUp(c, e, cur, stage) {
  cur.stage = stage;
  const hero = c.exp.hero;
  const col = colOf(e);
  c.fx({ type: 'callout', x: c.body(hero).x, y: c.head(hero).y - 116, text: `スライムの筒が、速くなった……（${STAGE_NAMES[stage] ?? ''}）`, color: col, size: 17 + stage, life: 1.6, wobble: 0.05 });
  c.emit('se', { id: 'heartPop', gain: 0.6 + 0.1 * stage });
  c.emit('slime', { phase: 'stage', stage, color: col });
  c.emit('log', 'girlNote', { text: `${e.name}に、スライムの筒をあやつられ続けている（${stage} 段：${STAGE_NAMES[stage] ?? ''}。我慢の削れと、濃くなる速さが上がる）` });
  if (stage >= 2) say(c, e, 'deep');
}

function sleeveTick(c, e, cur) {
  const L = cfgOf(c, cur.species);
  const every = L.tickSec ?? 0.5;
  cur.n += 1;
  cur.sec += every;
  const stage = Math.min(L.stageMax ?? 4, Math.floor(cur.sec / (L.stageEvery ?? 4)));
  if (stage > cur.stage) stageUp(c, e, cur, stage);
  const melt = meltOf(c);
  const col = colOf(e);
  const rate = (L.mpRate ?? 0.012) * (1 + (L.stageMul ?? 0.35) * cur.stage) * (1 + melt / (L.meltSoft ?? 60));
  const climaxable = melt >= 100;
  c.gimmickDrain(e, rate, c.attrOf?.(e.speciesId, 'hand') ?? 'hand', nameOf(e), { noFinish: true, quiet: true });
  const gain = c.addDensity((L.densityPer ?? 1.5) * (1 + (L.densityStage ?? 0.25) * cur.stage), { noMpCut: true }) ?? 0;
  cur.gain = (cur.gain ?? 0) + gain;
  meltUp(c, (L.meltPer ?? 2.5) * (1 + 0.25 * cur.stage));
  c.emit('slime', { phase: 'tick', n: cur.n, stage: cur.stage, melt: meltOf(c), gain, color: col });
  if (cur.n % 2 === 0) c.emit('se', { id: 'slimeCrawl', gain: 0.35 + 0.08 * cur.stage });
  // 彼女の手もと：指の動きに合わせて、小さな輪。主人公の腰もとに、泡とハート
  if (seenBy(c, e)) {
    const m = handPoint(c, e);
    c.fx({ type: 'ring', x: m.x, y: m.y + (cur.n % 2 ? -6 : 6), r: 12 + 2 * cur.stage, color: col, width: 2, alpha: 0.8, life: every });
    if (cur.n % 2 === 0) c.fx({ type: 'beam', from: m, to: heroPoint(c), color: col, width: 1.5 + 0.5 * cur.stage, life: 0.3 });
  }
  const hp = heroPoint(c);
  c.fx({ type: 'burst', x: hp.x, y: hp.y, shapes: ['bubble', 'heart'], colors: [col, '#ffd6ec', '#ffffff'], count: 3 + 2 * cur.stage, speed: [20, 70 + 15 * cur.stage], size: [3, 6 + cur.stage], life: 0.6, gravity: -30 });
  if (Math.random() < 0.14) say(c, e, melt >= 100 ? 'deep' : 'pump');
  // 果てる：とろみ 100 で、我慢が尽きた（限界のあいだは、限界ゲージが通常の上限のときだけ・1 つの階で 1 回）
  const run = c.save.currentRun;
  const limitReady = c.limitOn?.() && c.limitAtFloor?.() && run.slClimaxFloor !== run.floor;
  if (climaxable && (limitReady || (!c.limitOn?.() && c.hs.mp <= (c.mpFloor?.() ?? 0) && c.mpSpent?.()))) {
    if (c.limitOn?.()) run.slClimaxFloor = run.floor;
    sleeveClimax(c, e, cur);
  }
}

/**
 * リアルタイム（combatGirls.girlRealtime から、毎フレーム 1 回）
 *   paused：技を受けているあいだ（拘束・シーン・技の演出・選択）。魔法は止まる（筒は、包んだまま）
 */
export function slimeSleeveRealtime(c, dt, paused = false) {
  if (!(dt > 0)) return;
  const hero = c.exp?.hero;
  const cur = c.slSleeve;
  if (cur) {
    const e = c.exp.units.find((u) => u.id === cur.owner && u.hp > 0) ?? null;
    if (!e || !hero || c.defeated) { sleeveEnd(c, e, 'held'); return; }
    if (cur.phase === 'finish') {   // 果てるシーンのあいだ：筒は動き続ける。シーンが終わったら（始まらなかったときも）、外れる
      cur.t += dt;
      if (!c.solo && cur.t > 1.5) sleeveEnd(c, e, 'done');
      return;
    }
    if (paused) return;
    const L = cfgOf(c, cur.species);
    cur.t += dt;
    if (cur.phase === 'aim') {
      if (cur.t < cur.aim) return;
      if (castable(c, e)) sleeveStart(c, e, cur); else sleeveEnd(c, e, 'far');
      return;
    }
    // 手もとが見えない・遠い：lostSec 秒で、抜ける
    if (castable(c, e, L.lostRange ?? 2)) cur.lost = 0;
    else { cur.lost += dt; if (cur.lost >= (L.lostSec ?? 2.5)) { sleeveEnd(c, e, 'far'); return; } }
    cur.tick += dt;
    const every = L.tickSec ?? 0.5;
    while (cur.tick >= every && c.slSleeve === cur && cur.phase === 'pump') { cur.tick -= every; sleeveTick(c, e, cur); }
    return;
  }
  if (paused || !hero) return;
  // かけ直し：外れてから recastSec 秒（はじめて見えたときも同じ）。いちばん先に溜まった子が詠唱する
  for (const e of c.exp.units) {
    if (!isSlimeCaster(e) || !castable(c, e)) continue;
    e.slSleeveT = (e.slSleeveT ?? 0) + dt;
    if (e.slSleeveT < (cfgOf(c, e.speciesId).recastSec ?? 3)) continue;
    e.slSleeveT = 0;
    sleeveAim(c, e);
    break;
  }
}

/** 主人公のターンの終わり（combat.js から）：包まれていないと、とろみが戻る */
export function slimeSleeveTurnEnd(c) {
  if (sleeveOn(c) || meltOf(c) <= 0) return;
  meltUp(c, -(c.B.slimeSleeve?.decay ?? 4));
}

/** 叩かれた（combat.onEnemyDamaged から）：あやつっている子・詠唱している子なら、ほどける */
export function slimeSleeveDamaged(c, e) {
  if (c.slSleeve?.owner === e?.id && c.slSleeve.phase !== 'finish') sleeveEnd(c, e, 'hit');
}
