// File: src/battle/girls/stage4/earLick.js
// 遠隔耳舐め魔法（2026-12-02。生意気なネコメイドの中心のしくみ。リアルタイム。数値は balance.girls.brattyMaid.kit.lick）
//   見えていて range マス以内なら、aimSec 秒の詠唱（予告：口もとの輪・耳への線）のあと、彼女のいる側（画面の左右）の耳に、魔法の舌が届く。
//     詠唱のあいだに、見えないところ・range の外へ逃げると外れる（recastSec 秒で、また詠唱する）
//   なめ続ける（時間の切れは無い。2026-12-02：離れても・見えなくても続く）。途切れるのは：彼女を叩く・倒す・次の階へ行く・拘束やシーンが始まる。
//     途切れても、見えていて range 以内なら、recastSec 秒で、また詠唱する
//   力が抜ける（2026-12-02）：その階でなめられた秒数だけ、主人公の攻撃力が下がる（atkPerSec ずつ。atkMin まで。次の階で戻る）。
//     早く彼女を倒しに行くか、早く次の階を見つけるか
//   なめているあいだ（tickSec ごと）：
//     我慢が削れる（mpRate × (1 + 耳とろけ / earSoft)。両耳なら ×bothMul）。耳とろけ（'brattyMaid.ear'）が earPer たまる
//     weakEvery 秒ごとに、永続デバフ「耳が弱い」+weakPct%（1 つの階で weakFloorMax まで）
//     耳とろけ bothAt から：もう片方の耳にも、魔法の舌（両耳なめ）
//     耳とろけ 100（耳イキ）：限界のあいだ（我慢が尽きて限界に入ったら）、耳だけで果てる（その子のシーン）。それまでは、果てない
//     限界のあいだは、ときどき経験値がこぼれる
//   耳元のキスの録音（口の拘束と同じ）が、なめられている耳から流れる（main.js の updateKissBindStreams が c.bmLick を見る）
//   2026-12-03：何人もが使う（data/earLickers.js。同時になめるのは 1 人）。毎フレーム 1 回だけ、combatGirls.girlRealtime から呼ぶ（earLickRealtime）
//     技を受けているあいだ（拘束・シーン・技の演出）は、魔法は止まる（詠唱も、削るのも）。なめている音は、鳴り続ける
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { webCfg } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick, addMeter } from '../common.js';
import { EAR_LICKERS } from '../../../data/earLickers.js';

const ID = 'brattyMaid';
export const EAR = `${ID}.ear`;
const SYS = STAGE4_DIALOGUE[ID].sys;
const linesOf = (e) => (e?.speciesId && e.speciesId !== ID ? EAR_LICKERS[e.speciesId]?.lines ?? {} : SYS);
const say = (c, e, key) => { const L = linesOf(e)[key]; if (L && c.exp.units.includes(e)) c.speak(e, pick(L)); };
const kitCfg = (c) => webCfg(c.p, ID, c.B)?.kit ?? {};
/** その子の魔法の数値：ネコメイドの kit.lick ＋ data/earLickers.js ＋ その子のスキルウェブの kit.lick */
const lickCfg = (c, sp = c.bmLick?.species ?? ID) => {
  const base = kitCfg(c).lick ?? {};
  if (sp === ID) return base;
  return { ...base, ...(EAR_LICKERS[sp]?.lick ?? {}), ...(webCfg(c.p, sp, c.B)?.kit?.lick ?? {}) };
};
const colOf = (e) => EAR_LICKERS[e?.speciesId]?.color ?? '#ff5fa8';
const sfxOf = (e) => EAR_LICKERS[e?.speciesId]?.sfx ?? LICK_SFX;
const nameOf = (e) => EAR_LICKERS[e?.speciesId]?.name ?? '遠隔耳舐め魔法';
/** 遠隔耳舐めを使う子か */
export const isEarLicker = (e) => Boolean(e?.kind === 'enemy' && EAR_LICKERS[e.speciesId]);
const HOOKS = {};
/** なめるたびの、その子のしくみ（生意気なネコメイド：両耳・ざこ実況） */
export function registerLickHook(sp, fn) { HOOKS[sp] = fn; }
const LICK_SFX = ['ぺろ♡', 'れろ……', 'ちゅぷ♡', 'ぺろぺろ', 'はむっ♡', 'れろれろ……', 'じゅる……♡', 'ちゅぱ♡'];
const COL = '#ff5fa8';
const OTHER = { R: 'L', L: 'R' };

export const earOf = (c) => c.meter(EAR);
/** 耳とろけを足す（彼女のしくみ・技・拘束からも） */
export function earUp(c, n) {
  return addMeter(c, EAR, n, { max: 100, label: '耳とろけ', color: COL, popupAt: 6 });
}
/** いま、なめられている耳（'L'・'R' の並び。なめていなければ空） */
export function lickedEars(c) {
  const cur = c.bmLick;
  if (cur?.phase !== 'lick') return [];
  return cur.both ? ['L', 'R'] : [cur.side];
}

function lickable(c, e, extra = 0) {
  const hero = c.exp.hero;
  return Boolean(hero && e && e.hp > 0 && c.exp.units.includes(e) && !e.dormant && !e.seated && !e.caged && !e.bonding &&
    c.exp.map.isVisible(e.tx, e.ty) && chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= (lickCfg(c, e.speciesId).range ?? 6) + extra);
}
/** 彼女のいる側の耳（画面の左右。真上・真下なら、どちらか） */
function earSide(c, e) {
  const dx = e.tx - c.exp.hero.tx;
  return dx > 0 ? 'R' : dx < 0 ? 'L' : Math.random() < 0.5 ? 'R' : 'L';
}
const earName = (side) => (side === 'R' ? '右' : '左');
function earPoint(c, side) {
  const hero = c.exp.hero;
  return { x: c.body(hero).x + (side === 'R' ? 20 : -20), y: c.head(hero).y + 6 };
}
const mouthPoint = (c, e) => ({ x: c.body(e).x, y: c.head(e).y + 10 });
/** 彼女が見えるか（見えないときは、口からの線を出さない） */
const seenBy = (c, e) => Boolean(c.exp.map.isVisible(e.tx, e.ty));

/** その階でなめられた秒数（次の階で 0 に戻る） */
export function lickSecOf(run) {
  return run.bmAtkFloor === run.floor ? run.bmAtkSec ?? 0 : 0;
}
/** 力が抜ける：主人公の攻撃力の倍率（1 → atkMin） */
export function lickAttackMul(c) {
  const L = lickCfg(c);
  return Math.max(L.atkMin ?? 0.3, 1 - (L.atkPerSec ?? 0.015) * lickSecOf(c.save.currentRun));
}

/** 詠唱を始める（fast：技「耳かして？」など、すぐに届く） */
export function lickAim(c, e, { fast = false } = {}) {
  const L = lickCfg(c, e.speciesId);
  const side = earSide(c, e);
  c.bmLick = { owner: e.id, species: e.speciesId, phase: 'aim', t: 0, side, tick: 0, n: 0, sec: 0, both: false, aim: fast ? 0.35 : L.aimSec ?? 1.0 };
  const m = mouthPoint(c, e);
  const ear = earPoint(c, side);
  const aim = c.bmLick.aim;
  c.fx({ type: 'ring', x: m.x, y: m.y, r: 24, color: colOf(e), width: 3, alpha: 0.9, life: aim });
  c.fx({ type: 'swirl', x: m.x, y: m.y, shapes: ['heart', 'lips'], colors: [colOf(e), '#ffd6ec'], count: 12, r0: 40, r1: 4, turns: 1, life: aim, size: [3, 7], glow: true });
  c.fx({ type: 'telegraph', from: m, to: ear, color: colOf(e), width: 3, alpha: 0.6, life: aim });
  c.fx({ type: 'ring', x: ear.x, y: ear.y, r: 20, color: colOf(e), width: 2, alpha: 0.85, life: aim });
  c.fx({ type: 'callout', x: m.x, y: c.head(e).y - 44, text: `${nameOf(e)}……♡`, color: colOf(e), size: 17, life: aim + 0.3, rise: 4 });
  c.emit('se', { id: 'catBreath', tx: e.tx, ty: e.ty, gain: 0.85 });
  say(c, e, 'lickCast');
}

/** もう片方の耳にも（両耳なめ） */
export function lickBoth(c, e) {
  const cur = c.bmLick;
  if (cur?.phase !== 'lick' || cur.both) return false;
  cur.both = true;
  const ear = earPoint(c, OTHER[cur.side]);
  if (seenBy(c, e)) c.fx({ type: 'beam', from: mouthPoint(c, e), to: ear, color: colOf(e), width: 5, life: 0.4 });
  c.fx({ type: 'burst', x: ear.x, y: ear.y, shapes: ['lips', 'heart'], colors: [colOf(e), '#ffd6ec', '#ffffff'], count: 16, speed: [40, 130], size: [5, 9], life: 0.8, gravity: -20, glow: true });
  c.fx({ type: 'wash', color: colOf(e), alpha: 0.26, mode: 'edge', life: 1.2, inSec: 0.05 });
  c.fx({ type: 'callout', x: c.body(c.exp.hero).x, y: c.head(c.exp.hero).y - 124, text: '両耳を、なめられている……♡', color: colOf(e), size: 22, life: 2.0, wobble: 0.08 });
  c.emit('earKissMark', { side: 'L' });
  c.emit('earKissMark', { side: 'R' });
  c.emit('log', 'girlNote', { text: `${e.name}の耳舐め魔法が、両耳に届いた（我慢が多く削られる）` });
  say(c, e, 'lickBoth');
  return true;
}

function lickStart(c, e) {
  const cur = c.bmLick;
  cur.side = earSide(c, e);   // 詠唱のあいだに回りこんだら、そちらの耳
  cur.phase = 'lick';
  cur.t = 0;
  cur.tick = 0;
  const ear = earPoint(c, cur.side);
  const name = earName(cur.side);
  c.fx({ type: 'beam', from: mouthPoint(c, e), to: ear, color: colOf(e), width: 6, life: 0.45 });
  c.fx({ type: 'burst', x: ear.x, y: ear.y, shapes: ['lips', 'heart'], colors: [colOf(e), '#ffd6ec', '#ffffff'], count: 18, speed: [40, 140], size: [5, 10], life: 0.8, gravity: -20, glow: true });
  c.fx({ type: 'ring', x: ear.x, y: ear.y, r: 34, color: colOf(e), width: 4, alpha: 0.9, life: 0.6 });
  c.fx({ type: 'wash', color: colOf(e), alpha: 0.26, mode: cur.side === 'R' ? 'right' : 'left', life: 1.0, inSec: 0.05 });
  c.fx({ type: 'callout', x: c.body(c.exp.hero).x, y: c.head(c.exp.hero).y - 100, text: name + '耳を、遠くからなめられている……', color: colOf(e), size: 19, life: 1.8, wobble: 0.06 });
  c.emit('earKissMark', { side: cur.side });
  c.emit('log', 'girlNote', { text: `${e.name}の遠隔耳舐め魔法：${name}耳をなめられている。ずっと続く（彼女を叩くか、見えないところ・遠くへ離れると途切れる。途切れても、またかけ直してくる）` });
  say(c, e, 'lickHit');
  if (earOf(c) >= (lickCfg(c).bothAt ?? 50)) c.later(0.6, () => { if (c.bmLick === cur) lickBoth(c, e); });
}

/** 魔法が途切れた（how：far 離れた・見えない／hit 叩かれた・倒された／held 拘束・シーン） */
export function lickEnd(c, e, how) {
  const cur = c.bmLick;
  c.bmLick = null;
  if (e) e.bmLickT = 0;   // かけ直しの時計
  if (!cur) return;
  if (cur.phase !== 'lick') {
    if (how === 'far' && e) {
      const m = mouthPoint(c, e);
      c.fx({ type: 'burst', x: m.x, y: m.y, shapes: ['dot', 'heart'], colors: ['#ffd6ec', '#ffffff'], count: 6, speed: [10, 40], size: [2, 5], life: 0.5 });
      say(c, e, 'lickMiss');
    }
    return;
  }
  if (how === 'far' || how === 'hit') {
    const hb = c.body(c.exp.hero);
    c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 80, text: how === 'hit' ? '耳舐めの魔法が、途切れた' : '耳舐めの魔法が、届かなくなった', color: '#9fe3ff', size: 15, life: 1.3 });
    if (e && e.hp > 0) say(c, e, how === 'hit' ? 'lickBreak' : 'lickMiss');
  }
}

/** 耳イキ：耳とろけ 100 で、我慢が尽きた。耳だけで果てる（その子のシーン） */
function earClimax(c, e) {
  if (c.bound || c.solo || c.defeated || !c.exp.units.includes(e)) return;
  const hb = c.body(c.exp.hero);
  c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 140, text: '耳だけで……果てさせられる', color: colOf(e), size: 26, life: 2.2, wobble: 0.12 });
  c.emit('log', 'girlNote', { text: `${e.name}に、耳をなめられただけで果てた（耳イキ）` });
  say(c, e, 'earClimax');
  c.bmLick = null;
  earUp(c, -60);   // 果てたら、耳とろけは少し落ち着く（2026-12-02：続けて耳で果てないように）
  c.later(0.6, () => {
    if (c.bound || c.solo || c.defeated || !c.exp.units.includes(e)) return;
    c.begging = true;   // 限界の決まりの外（耳イキ：その子が、耳だけで果てさせる）
    try { c.startSoloScene([e], { skillName: nameOf(e), kind: 'skill', caption: '耳だけで、果てさせられる' }); } finally { c.begging = false; }
  });
}

// 継続の深さ（2026-12-03）：途切れずになめられ続けた秒数で、段が上がる（deepEvery 秒ごと。deepMax まで）。
//   段が上がるほど：舌のビーム・ハート・擬音・画面のふちが濃く大きく／耳のまわりに、ハートが渦を巻く／音に「くちゅくちゅ」が重なる（main.js）／
//   永続デバフ「耳が弱い」が、早く（間隔 ÷(1 + deepFaster×段)）・多く（量 ×(1 + deepWeakMul×段)）・1 つの階で多くまで（+deepFloorAdd×段）たまる
export const DEEP_NAMES = ['', 'ぺろぺろ', 'とろとろ', 'ぐちゅぐちゅ', '耳の奥まで', '脳まで、とろける'];
export function lickDeep(c) {
  const cur = c?.bmLick;
  if (!cur || cur.phase !== 'lick') return 0;
  const L = lickCfg(c);
  return Math.min(L.deepMax ?? 5, Math.floor((cur.sec ?? 0) / (L.deepEvery ?? 6)));
}

/** 段が上がった：大きく知らせる */
function deepUp(c, e, d) {
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const col = colOf(e);
  const L = lickCfg(c);
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 120 - 6 * d, text: `耳舐め 継続 ${d} 段――${DEEP_NAMES[d] ?? ''}`, color: d >= (L.deepMax ?? 5) ? '#ffffff' : col, size: 18 + 2 * d, life: 2.0, wobble: 0.04 + 0.02 * d });
  c.fx({ type: 'swirl', x: hb.x, y: c.head(hero).y + 4, shapes: ['lips', 'heart', 'heartLine'], colors: [col, '#ffd6ec', '#ffffff'], count: 14 + 8 * d, r0: 30 + 10 * d, r1: 6, turns: 1 + 0.3 * d, life: 1.1, size: [4, 7 + d], glow: true });
  c.fx({ type: 'wash', color: col, alpha: 0.12 + 0.05 * d, mode: 'edge', life: 1.2, inSec: 0.1 });
  c.emit('se', { id: 'heartPop', gain: 0.6 + 0.1 * d });
  const rate = (1 + (L.deepFaster ?? 0.25) * d);
  c.emit('log', 'girlNote', { text: `${e.name}に、耳をなめ続けられている（継続 ${d} 段：${DEEP_NAMES[d] ?? ''}。「耳が弱い」のたまり方 ×${round2((1 + (L.deepWeakMul ?? 0.5) * d) * rate)}）` });
  if (d >= 3) say(c, e, 'lickDeep');
}
const round2 = (x) => Math.round(x * 100) / 100;

function lickTick(c, e, onTick) {
  const L = lickCfg(c);
  const K = kitCfg(c);
  const cur = c.bmLick;
  const every = L.tickSec ?? 0.5;
  cur.n += 1;
  cur.sec += every;
  const deep = lickDeep(c);
  if (deep > (cur.deep ?? 0)) { cur.deep = deep; deepUp(c, e, deep); }
  const dk = 1 + 0.35 * deep;   // 演出の濃さ
  const ears = cur.both ? ['L', 'R'] : [cur.side];
  const soft = earOf(c);
  const rate = (L.mpRate ?? 0.02) * (1 + soft / (L.earSoft ?? 50)) * (cur.both ? L.bothMul ?? 1.6 : 1);
  const climaxable = soft >= 100;
  c.gimmickDrain(e, rate, 'mouth', nameOf(e), { noFinish: true, quiet: true });
  for (const side of ears) {
    const ear = earPoint(c, side);
    if (seenBy(c, e)) c.fx({ type: 'beam', from: mouthPoint(c, e), to: ear, color: deep >= 3 ? '#ff6fb5' : '#ff9fd0', width: (2 + soft / 40) * dk, life: 0.35 });
    c.fx({ type: 'burst', x: ear.x, y: ear.y, shapes: ['lips', 'heart', 'bubble', ...(deep >= 2 ? ['drop'] : [])], colors: [colOf(e), '#ffd6ec', '#ffffff'], count: Math.round((6 + soft / 15) * dk), speed: [20, 80 + 15 * deep], size: [3, 7 + deep], life: 0.6 + 0.08 * deep, gravity: -30, glow: deep >= 3 });
    if (Math.random() < 0.6 + 0.08 * deep) c.fx({ type: 'callout', x: ear.x + (side === 'R' ? 28 : -28), y: ear.y - 12 - Math.random() * 16, text: pick(sfxOf(e)), color: colOf(e), size: 14 + Math.round(soft / 20) + 2 * deep, life: 0.8 + 0.1 * deep, rise: 12, wobble: deep >= 4 ? 0.06 : 0 });
    if (cur.n % 2 === 0) c.fx({ type: 'wash', color: colOf(e), alpha: Math.min(0.42, (0.06 + 0.14 * (soft / 100)) * dk), mode: side === 'R' ? 'right' : 'left', life: every * 2, inSec: 0.05 });
    // 段 2 から：耳のまわりに、ハートが渦を巻く（段ほど多く）
    if (deep >= 2 && cur.n % 2 === 1) c.fx({ type: 'swirl', x: ear.x, y: ear.y, shapes: ['heart', 'lips'], colors: [colOf(e), '#ffffff'], count: 3 + 2 * deep, r0: 14 + 4 * deep, r1: 4, turns: 0.8, life: every * 2, size: [3, 5 + deep], glow: true });
  }
  if (cur.n % 3 === 0) for (const side of ears) c.emit('earKissMark', { side });
  earUp(c, (L.earPer ?? 2) * (cur.both ? 1.5 : 1));
  {
    const run0 = c.save.currentRun;
    const before = lickAttackMul(c);
    if (run0.bmAtkFloor !== run0.floor) { run0.bmAtkFloor = run0.floor; run0.bmAtkSec = 0; }
    run0.bmAtkSec = (run0.bmAtkSec ?? 0) + every * (cur.both ? 1.5 : 1);
    const after = lickAttackMul(c);
    if (Math.floor((1 - after) * 10) > Math.floor((1 - before) * 10)) {
      const hb = c.body(c.exp.hero);
      const pct = Math.round((1 - after) * 100);
      c.fx({ type: 'callout', x: hb.x - 60, y: c.head(c.exp.hero).y - 60, text: `力が抜けていく……（攻撃 −${pct}%）`, color: '#ffb36b', size: 16, life: 1.6, rise: 10 });
      c.emit('log', 'girlNote', { text: `耳をなめられ続けて、力が抜けていく（攻撃 −${pct}%。この階のあいだ。彼女を倒すか、次の階へ行くと戻る）` });
      if (after <= (L.atkMin ?? 0.3) + 1e-9) say(c, e, 'lickWeak');
    }
  }
  // 永続デバフ「耳が弱い」：weakEvery 秒ごと（1 つの階で weakFloorMax まで）
  const run = c.save.currentRun;
  if (run.bmWeakFloor !== run.floor) { run.bmWeakFloor = run.floor; run.bmWeakN = 0; }
  //   2026-12-03：継続の段ほど、早く・多く・階の上限も高く
  const wEvery = (L.weakEvery ?? 4) / (1 + (L.deepFaster ?? 0.25) * deep);
  const wMax = (L.weakFloorMax ?? 8) + (L.deepFloorAdd ?? 2) * deep;
  if (cur.sec >= (cur.weakAt ?? (cur.weakAt = L.weakEvery ?? 4)) && (run.bmWeakN ?? 0) < wMax) {
    cur.weakAt += wEvery;
    run.bmWeakN = (run.bmWeakN ?? 0) + 1;
    c.gainWeakness?.('ear', round2((L.weakPct ?? 1) * (1 + (L.deepWeakMul ?? 0.5) * deep)), { delay: 0.2 });
  }
  // 耳とろけ fuzzAt から：骨抜き（拘束から抜けにくい）
  if (soft >= (K.limpAt ?? 30) && cur.n % 4 === 0) c.handleEvents?.(c.conditions.addStatus('limp', 1), e, null);
  if (!cur.both && soft >= (L.bothAt ?? 50)) lickBoth(c, e);
  onTick?.(c, e, L);
  if (c.limitOn?.() && Math.random() < (L.limitSpill ?? 0.2)) c.spillFrom?.(e, 1, { noCallout: true, log: '耳をなめられて、経験値がこぼれた' });
  if (Math.random() < 0.14) say(c, e, soft >= 100 ? 'lickDeep' : 'lick');
  // 耳イキ：耳とろけ 100 で、我慢が尽きた（尽きると、まず限界に入る）。
  //   2026-12-02：限界のあいだは、絶頂ゲージが底まで来たときだけ・1 つの階で 1 回まで（前は限界に入ると、すぐ耳で果てて、多すぎた）
  const runE = c.save.currentRun;
  const limitReady = c.limitOn?.() && c.limitAtFloor?.() && runE.bmEarClimaxFloor !== runE.floor;
  if (climaxable && (limitReady || (!c.limitOn?.() && c.hs.mp <= (c.mpFloor?.() ?? 0) && c.mpSpent?.()))) {
    if (c.limitOn?.()) runE.bmEarClimaxFloor = runE.floor;
    earClimax(c, e);
  }
}

/**
 * リアルタイム（combatGirls.girlRealtime から、毎フレーム 1 回）
 *   paused：技を受けているあいだ（拘束・シーン・技の演出・選択）。魔法は止まるが、なめている状態（と音）は残る
 */
export function earLickRealtime(c, dt, paused = false) {
  if (!(dt > 0)) return;
  const hero = c.exp?.hero;
  const cur = c.bmLick;
  if (cur) {
    const e = c.exp.units.find((u) => u.id === cur.owner && u.hp > 0) ?? null;
    if (!e || !hero || c.defeated) { lickEnd(c, e, 'held'); return; }
    if (paused) return;   // 止まって待つ（音は main.js が鳴らし続ける）
    const L = lickCfg(c, cur.species ?? e.speciesId);
    cur.t += dt;
    if (cur.phase === 'aim') {
      if (cur.t < cur.aim) return;
      if (lickable(c, e)) lickStart(c, e); else lickEnd(c, e, 'far');
      return;
    }
    cur.tick += dt;
    const every = L.tickSec ?? 0.5;
    while (cur.tick >= every && c.bmLick === cur) { cur.tick -= every; lickTick(c, e, HOOKS[e.speciesId] ?? null); }
    return;
  }
  if (paused || !hero) return;
  // かけ直し：途切れてから recastSec 秒（はじめて見えたときも同じ）。いちばん先に溜まった子が詠唱する
  for (const e of c.exp.units) {
    if (!isEarLicker(e) || !lickable(c, e)) continue;
    e.bmLickT = (e.bmLickT ?? 0) + dt;
    if (e.bmLickT < (lickCfg(c, e.speciesId).recastSec ?? 2)) continue;
    e.bmLickT = 0;
    lickAim(c, e);
    break;
  }
}

/** 主人公のターンの終わり（combat.js から。2026-12-03：前はネコメイドの turnEnd）：なめられていないと、耳とろけが戻る（耳舐めの子が見えないところにいれば、もっと早く） */
export function earLickTurnEnd(c) {
  if (c.bmLick?.phase === 'lick' || earOf(c) <= 0) return;
  const seen = c.exp.units.some((u) => isEarLicker(u) && u.hp > 0 && c.exp.map.isVisible(u.tx, u.ty));
  earUp(c, -(kitCfg(c).decay ?? 3) * (seen ? 1 : 2));
}

/** 叩かれた（combat.onEnemyDamaged から）：なめている子・詠唱している子なら、途切れる */
export function earLickDamaged(c, e) {
  if (c.bmLick?.owner === e?.id) lickEnd(c, e, 'hit');
}
