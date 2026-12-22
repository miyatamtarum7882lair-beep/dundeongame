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
//   2026-12-03：ささやきの双子は、片耳ずつ（甘いほう＝左・意地悪なほう＝右。data/earLickers.js の ear）。相方が片耳をなめていても、
//     もう片方の耳をなめに来る（c.bmLick2。同時に 2 人まで）。二人そろうと「双子の両耳なめ」（TWIN_STEREO：演出が大きく・効果が強く）
//   2026-12-20：ひとりは、片耳だけ（ひとりで両耳になる決まりは、やめた）。なめられているあいだに、ほかの耳舐めの子（だれでも）が、
//     空いているほうの耳をなめに来る（c.bmLick2）。ふたりそろうと「ふたりがかりの両耳なめ」（DUO_STEREO。双子は TWIN_STEREO）：演出も効果も、大きく上がる。
//     耳とろけ bothAt から：近くの耳舐めの子が、すぐに、もう片方の耳へ（1 回だけ呼ぶ）。棒立ちで受けると、もっと強い（balance.shots.self・density）
import { STAGE4_DIALOGUE } from '../../../data/dialogue/stage4.js';
import { webCfg, webArts } from '../../skillTree.js';
import { chebyshev } from '../../../dungeon/gridMath.js';
import { pick, addMeter } from '../common.js';
import { EAR_LICKERS, TWIN_STEREO, DUO_STEREO, LEARNED_LICK_LINES } from '../../../data/earLickers.js';
import { addTrain } from '../stage3/twins.js';

const ID = 'brattyMaid';
export const EAR = `${ID}.ear`;
const SYS = STAGE4_DIALOGUE[ID].sys;
const linesOf = (e) => (e?.speciesId && e.speciesId !== ID ? (EAR_LICKERS[e.speciesId] ? EAR_LICKERS[e.speciesId].lines ?? {} : LEARNED_LICK_LINES) : SYS);   // スキルウェブで習った子は、だれでも言える言葉
const say = (c, e, key) => { const L = linesOf(e)[key]; if (L && c.exp.units.includes(e)) (c.skillSay ? c.skillSay(e, pick(L), 2.4) : c.speak(e, pick(L))); };   // 2026-12-05：画面の下の字幕で
const kitCfg = (c) => webCfg(c.p, ID, c.B)?.kit ?? {};
/** その子の魔法の数値：ネコメイドの kit.lick ＋ data/earLickers.js ＋ その子のスキルウェブの kit.lick */
const lickCfg = (c, sp = c.bmLick?.species ?? ID) => {
  const base = kitCfg(c).lick ?? {};
  const L = sp === ID ? base : { ...base, ...(EAR_LICKERS[sp]?.lick ?? {}), ...(webCfg(c.p, sp, c.B)?.kit?.lick ?? {}) };
  // 2026-12-20：スキルウェブの「耳舐め魔法」の強さ（効き目：我慢の削れ方・手数：詠唱とかけ直しの早さ）
  const art = webArts(c.p, sp, c.B).lick;
  if (art.power === 1 && art.speed === 1) return L;
  return { ...L, mpRate: (L.mpRate ?? 0.02) * art.power, earPer: (L.earPer ?? 2) * art.power, aimSec: (L.aimSec ?? 1.0) / art.speed, recastSec: (L.recastSec ?? 2) / art.speed };
};
const colOf = (e) => EAR_LICKERS[e?.speciesId]?.color ?? '#ff5fa8';
const sfxOf = (e) => EAR_LICKERS[e?.speciesId]?.sfx ?? LICK_SFX;
const nameOf = (e) => EAR_LICKERS[e?.speciesId]?.name ?? '遠隔耳舐め魔法';
/** 遠隔耳舐めを使う子か */
/** 遠隔耳舐めを使う子か（2026-12-20：スキルウェブの縁で、習った子も。c：combat） */
export const isEarLicker = (e, c = null) => Boolean(e?.kind === 'enemy' && (EAR_LICKERS[e.speciesId] || (c && webArts(c.p, e.speciesId, c.B).learned.has('lick'))));
const HOOKS = {};
/** なめるたびの、その子のしくみ（生意気なネコメイド：両耳・ざこ実況） */
export function registerLickHook(sp, fn) { HOOKS[sp] = fn; }
const LICK_SFX = ['ぺろ♡', 'れろ……', 'ちゅぷ♡', 'ぺろぺろ', 'はむっ♡', 'れろれろ……', 'じゅる……♡', 'ちゅぱ♡'];
const COL = '#ff5fa8';
const OTHER = { R: 'L', L: 'R' };
const SLOTS = ['bmLick', 'bmLick2'];
/** その子がなめる耳が、決まっているか（双子） */
const fixedEar = (sp) => EAR_LICKERS[sp]?.ear ?? null;
/** cur（片耳をなめている双子）の相方か */
const partnerOf = (cur, e) => Boolean(cur && e && cur.owner !== e.id && EAR_LICKERS[cur.species]?.twin === e.speciesId);
/** その子の魔法の枠（なめていなければ null） */
const curOf = (c, e) => SLOTS.map((k) => c[k]).find((q) => q && q.owner === e?.id) ?? null;
/** いま、もうひとりのほうの枠 */
const otherCur = (c, cur) => SLOTS.map((k) => c[k]).find((q) => q && q !== cur) ?? null;
/** 双子のふたりか */
const isTwinPair = (c) => Boolean(c.bmLick && c.bmLick2 && EAR_LICKERS[c.bmLick.species]?.twin === c.bmLick2.species);
/** ふたりがかりの数値（双子は、もっと強い） */
const stereoCfg = (c) => (isTwinPair(c) ? TWIN_STEREO : DUO_STEREO);
/** ふたり目が、空いているほうの耳へ来られるか（来られるなら、その耳。耳の決まっている子は、その耳が空いているときだけ） */
function secondSide(c, e) {
  const first = c.bmLick;
  if (!first || c.bmLick2 || first.owner === e?.id) return null;
  const side = OTHER[first.side];
  const fx = fixedEar(e?.speciesId);
  return fx && fx !== side ? null : side;
}
const sayAny = (c, e, keys) => { const k = keys.find((x) => linesOf(e)[x]); if (k) say(c, e, k); };
/** ふたりで、左右の耳をなめているあいだか（双子でなくても） */
export const isStereo = (c) => Boolean(c?.bmLick?.phase === 'lick' && c?.bmLick2?.phase === 'lick');

export const earOf = (c) => c.meter(EAR);
/** 耳とろけを足す（彼女のしくみ・技・拘束からも） */
export function earUp(c, n) {
  return addMeter(c, EAR, n, { max: 100, label: '耳とろけ', color: COL, popupAt: 6 });
}
/** いま、なめられている耳（'L'・'R' の並び。なめていなければ空） */
export function lickedEars(c) {
  const out = new Set();
  for (const k of SLOTS) {
    const cur = c[k];
    if (cur?.phase !== 'lick') continue;
    if (cur.both) { out.add('L'); out.add('R'); } else out.add(cur.side);
  }
  return [...out];
}

function lickable(c, e, extra = 0) {
  const hero = c.exp.hero;
  return Boolean(hero && e && e.hp > 0 && c.exp.units.includes(e) && !e.dormant && !e.seated && !e.caged && !e.bonding &&
    c.exp.map.isVisible(e.tx, e.ty) && chebyshev(e.tx, e.ty, hero.tx, hero.ty) <= (lickCfg(c, e.speciesId).range ?? 6) + extra);
}
/** 彼女のいる側の耳（画面の左右。真上・真下なら、どちらか） */
function earSide(c, e) {
  const fx = fixedEar(e?.speciesId);
  if (fx) return fx;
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
  const side2 = secondSide(c, e);
  const slot = !c.bmLick ? 'bmLick' : side2 ? 'bmLick2' : null;
  if (!slot) return false;
  const L = lickCfg(c, e.speciesId);
  const side = side2 ?? earSide(c, e);
  c[slot] = { slot, owner: e.id, species: e.speciesId, phase: 'aim', t: 0, side, tick: 0, n: 0, sec: 0, both: false, aim: fast ? 0.35 : L.aimSec ?? 1.0 };
  const m = mouthPoint(c, e);
  const ear = earPoint(c, side);
  const aim = c[slot].aim;
  c.fx({ type: 'ring', x: m.x, y: m.y, r: 24, color: colOf(e), width: 3, alpha: 0.9, life: aim });
  c.fx({ type: 'swirl', x: m.x, y: m.y, shapes: ['heart', 'lips'], colors: [colOf(e), '#ffd6ec'], count: 12, r0: 40, r1: 4, turns: 1, life: aim, size: [3, 7], glow: true });
  c.fx({ type: 'telegraph', from: m, to: ear, color: colOf(e), width: 3, alpha: 0.6, life: aim });
  c.fx({ type: 'ring', x: ear.x, y: ear.y, r: 20, color: colOf(e), width: 2, alpha: 0.85, life: aim });
  c.fx({ type: 'callout', x: m.x, y: c.head(e).y - 44, text: `${nameOf(e)}……♡`, color: colOf(e), size: 17, life: aim + 0.3, rise: 4 });
  c.emit('se', { id: 'catBreath', tx: e.tx, ty: e.ty, gain: 0.85 });
  say(c, e, 'lickCast');
  return true;
}
/** その子が、いま詠唱を始められるか（技「耳かして？」などから） */
export function lickFree(c, e) {
  return !curOf(c, e) && (!c.bmLick || Boolean(secondSide(c, e)));
}

/**
 * もう片方の耳へ、ほかの子を呼ぶ（2026-12-20：ひとりでは、両耳にならない）。近くの耳舐めの子が、すぐに詠唱する
 * @returns {boolean} 呼べたか
 */
export function lickBoth(c, e, cur = curOf(c, e) ?? c.bmLick) {
  if (!cur || c.bmLick2) return false;
  const u = c.exp.units.find((x) => x.id !== cur.owner && isEarLicker(x, c) && lickable(c, x) && secondSide(c, x));
  if (!u) return false;
  u.bmLickT = 0;
  if (!lickAim(c, u, { fast: true })) return false;
  if (e && c.exp.units.includes(e)) c.fx({ type: 'callout', x: c.body(e).x, y: c.head(e).y - 66, text: 'もう片方の耳、あいてるよ♡', color: colOf(e), size: 15, life: 1.4, rise: 6 });
  return true;
}

function lickStart(c, e, cur) {
  const o = otherCur(c, cur);
  cur.side = o ? OTHER[o.side] : earSide(c, e);   // 詠唱のあいだに回りこんだら、そちらの耳（ふたり目は、空いているほうの耳）
  cur.phase = 'lick';
  cur.t = 0;
  cur.tick = 0;
  const ear = earPoint(c, cur.side);
  const name = earName(cur.side);
  c.fx({ type: 'beam', from: mouthPoint(c, e), to: ear, color: colOf(e), width: 6, life: 0.45 });
  c.fx({ type: 'burst', x: ear.x, y: ear.y, shapes: ['lips', 'heart'], colors: [colOf(e), '#ffd6ec', '#ffffff'], count: 18, speed: [40, 140], size: [5, 10], life: 0.8, gravity: -20, glow: true });
  c.fx({ type: 'ring', x: ear.x, y: ear.y, r: 34, color: colOf(e), width: 4, alpha: 0.9, life: 0.6 });
  c.fx({ type: 'wash', color: colOf(e), alpha: 0.26, mode: cur.side === 'R' ? 'right' : 'left', life: 1.0, inSec: 0.05 });
  if (!isStereo(c)) c.fx({ type: 'callout', x: c.body(c.exp.hero).x, y: c.head(c.exp.hero).y - 100, text: name + '耳を、遠くからなめられている……', color: colOf(e), size: 19, life: 1.8, wobble: 0.06 });   // ふたり目のときは、ふたりがかりの札だけ（重なる）
  c.emit('earKissMark', { side: cur.side });
  c.emit('log', 'girlNote', { text: `${e.name}の遠隔耳舐め魔法：${name}耳をなめられている。ずっと続く（彼女を叩くか、見えないところ・遠くへ離れると途切れる。途切れても、またかけ直してくる）` });
  say(c, e, 'lickHit');
  if (isStereo(c)) stereoStart(c);
}

/** ふたりがかりの両耳なめが始まった：大きく知らせる（双子でなくても。2026-12-20：演出を大きく） */
function stereoStart(c) {
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const twin = isTwinPair(c);
  const T = stereoCfg(c);
  const pair = SLOTS.map((k) => c[k]).map((q) => ({ q, u: c.exp.units.find((x) => x.id === q.owner) })).filter((x) => x.u);
  for (const { q, u } of pair) {
    const side = q.side;
    const ear = earPoint(c, side);
    const col = colOf(u);
    if (seenBy(c, u)) c.fx({ type: 'beam', from: mouthPoint(c, u), to: ear, color: col, width: 10, life: 0.7 });
    c.fx({ type: 'burst', x: ear.x, y: ear.y, shapes: ['heart', 'lips', 'heartLine'], colors: [col, '#ffd6ec', '#ffffff'], count: 40, speed: [60, 220], size: [5, 13], life: 1.2, gravity: -30, glow: true });
    c.fx({ type: 'swirl', x: ear.x, y: ear.y, shapes: ['heart', 'lips'], colors: [col, '#ffffff'], count: 24, r0: 64, r1: 6, turns: 1.8, life: 1.6, size: [4, 9], glow: true });
    c.fx({ type: 'wash', color: col, alpha: 0.36, mode: side === 'R' ? 'right' : 'left', life: 1.8, inSec: 0.05 });
    // 左右の耳から、輪が 4 つ、つぎつぎに広がる
    for (let i = 0; i < 4; i++) c.fx({ type: 'ring', delay: 0.22 * i, x: ear.x, y: ear.y, r: 40 + 18 * i, color: i % 2 ? '#ffffff' : col, width: 5 - i, alpha: 0.95 - 0.15 * i, life: 0.8 });
    c.fx({ type: 'callout', delay: 0.15, x: ear.x + (side === 'R' ? 46 : -46), y: ear.y - 26, text: side === 'R' ? '右も♡' : '左も♡', color: col, size: 24, life: 1.6, rise: 14, wobble: 0.08 });
  }
  c.fx({ type: 'wash', delay: 0.3, color: '#ff9fd0', alpha: 0.3, mode: 'edge', life: 2.2, inSec: 0.2 });
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 158, text: twin ? '双子に、左右から耳をなめられている……♡' : 'ふたりに、左右から耳をなめられている……♡', color: '#ffd6ec', size: 30, life: 3.0, wobble: 0.12 });
  c.fx({ type: 'callout', delay: 0.5, x: hb.x, y: c.head(hero).y - 122, text: twin ? '――双子の両耳なめ' : '――ふたりがかりの両耳なめ', color: '#ff9fd0', size: 21, life: 2.6 });
  c.fx({ type: 'callout', delay: 1.0, x: hb.x, y: c.head(hero).y - 98, text: `我慢の削れ ×${T.mpMul}・耳とろけ ×${T.earMul}`, color: '#ffe08a', size: 15, life: 2.2 });
  c.emit('se', { id: 'heartPop', gain: 1 });
  c.later(0.35, () => c.emit('se', { id: 'heartPop', gain: 0.9 }));
  c.emit('earKissMark', { side: 'L' });
  c.emit('earKissMark', { side: 'R' });
  const names = pair.map((x) => x.u.name).join('と');
  c.emit('log', 'girlNote', { text: `${twin ? 'ささやきの双子' : names}に、左右の耳を同時になめられている（${twin ? '双子の両耳なめ' : 'ふたりがかりの両耳なめ'}：我慢の削れ ×${T.mpMul}・耳とろけ ×${T.earMul}・経験値の濃くなり方 ×${T.denMul ?? 1}・「耳が弱い」が早くたまる${T.train ? '・しつけが進む' : ''}。どちらかを叩くか、離れると、片耳に戻る）` });
  pair.forEach(({ q, u }, i) => c.later(0.4 + 0.9 * i, () => sayAny(c, u, q.slot === 'bmLick2' ? ['lickStereo', 'lickBoth'] : ['lickStereo', 'lickDeep', 'lick'])));
}

/** 魔法が途切れた（how：far 離れた・見えない／hit 叩かれた・倒された／held 拘束・シーン） */
export function lickEnd(c, e, how) {
  const cur = curOf(c, e) ?? (e ? null : c.bmLick);
  const stereo = isStereo(c);
  const twin = isTwinPair(c);
  if (cur) c[cur.slot ?? 'bmLick'] = null;
  if (!c.bmLick && c.bmLick2) { c.bmLick = c.bmLick2; c.bmLick.slot = 'bmLick'; c.bmLick2 = null; }   // 残ったほうが、1 つめの枠へ
  if (e) e.bmLickT = 0;   // かけ直しの時計
  if (!cur) return;
  if (stereo && !isStereo(c)) {
    const hb = c.body(c.exp.hero);
    c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 104, text: twin ? '双子の両耳なめが、ほどけた……（片耳に戻った）' : 'ふたりがかりの両耳なめが、ほどけた……（片耳に戻った）', color: '#9fd0ff', size: 15, life: 1.4 });
  }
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
  c.bmLick2 = null;
  earUp(c, -60);   // 果てたら、耳とろけは少し落ち着く（2026-12-02：続けて耳で果てないように）
  // 2026-12-21：すぐに、その子のシーンへ（前は 0.6 秒あけていて、そのあいだに、ほかの子の技・演出が始まって、重なった）
  c.begging = true;   // 限界の決まりの外（耳イキ：その子が、耳だけで果てさせる）
  try { c.startSoloScene([e], { skillName: nameOf(e), kind: 'skill', caption: '耳だけで、果てさせられる' }); } finally { c.begging = false; }
}

// 継続の深さ（2026-12-03）：途切れずになめられ続けた秒数で、段が上がる（deepEvery 秒ごと。deepMax まで）。
//   段が上がるほど：舌のビーム・ハート・擬音・画面のふちが濃く大きく／耳のまわりに、ハートが渦を巻く／音に「くちゅくちゅ」が重なる（main.js）／
//   永続デバフ「耳が弱い」が、早く（間隔 ÷(1 + deepFaster×段)）・多く（量 ×(1 + deepWeakMul×段)）・1 つの階で多くまで（+deepFloorAdd×段）たまる
export const DEEP_NAMES = ['', 'ぺろぺろ', 'とろとろ', 'ぐちゅぐちゅ', '耳の奥まで', '脳まで、とろける'];
export function lickDeep(c, cur = [c?.bmLick, c?.bmLick2].filter((q) => q?.phase === 'lick').sort((a, b) => (b.sec ?? 0) - (a.sec ?? 0))[0]) {
  if (!cur || cur.phase !== 'lick') return 0;
  const L = lickCfg(c, cur.species);
  return Math.min(L.deepMax ?? 5, Math.floor((cur.sec ?? 0) / (L.deepEvery ?? 6)));
}

/** 段が上がった：大きく知らせる */
function deepUp(c, e, d) {
  const hero = c.exp.hero;
  const hb = c.body(hero);
  const col = colOf(e);
  const L = lickCfg(c, e.speciesId);
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 120 - 6 * d, text: `耳舐め 継続 ${d} 段――${DEEP_NAMES[d] ?? ''}`, color: d >= (L.deepMax ?? 5) ? '#ffffff' : col, size: 18 + 2 * d, life: 2.0, wobble: 0.04 + 0.02 * d });
  c.fx({ type: 'swirl', x: hb.x, y: c.head(hero).y + 4, shapes: ['lips', 'heart', 'heartLine'], colors: [col, '#ffd6ec', '#ffffff'], count: 14 + 8 * d, r0: 30 + 10 * d, r1: 6, turns: 1 + 0.3 * d, life: 1.1, size: [4, 7 + d], glow: true });
  c.fx({ type: 'wash', color: col, alpha: 0.12 + 0.05 * d, mode: 'edge', life: 1.2, inSec: 0.1 });
  c.emit('se', { id: 'heartPop', gain: 0.6 + 0.1 * d });
  const rate = (1 + (L.deepFaster ?? 0.25) * d);
  c.emit('log', 'girlNote', { text: `${e.name}に、耳をなめ続けられている（継続 ${d} 段：${DEEP_NAMES[d] ?? ''}。「耳が弱い」のたまり方 ×${round2((1 + (L.deepWeakMul ?? 0.5) * d) * rate)}）` });
  if (d >= 3) say(c, e, 'lickDeep');
}
const round2 = (x) => Math.round(x * 100) / 100;

/** 棒立ちでなめられている（2026-12-13）：はじめに一言と堕ち度、そのあいだ熱がたまる（当たりすぎで果てる）。経験値は、いつも少しずつ濃くなる */
function lickSelf(c, e, cur, selfLick, every, stereo = false) {
  const G = c.B.shots?.density ?? {};
  // 濃さは、2 秒ぶんずつまとめて入れる（毎回入れると、宝石からの雫と音が、ずっと続いてしまう）
  if (G.gain && G.lickPerSec) {
    cur.denAcc = (cur.denAcc ?? 0) + ((G.lickPerSec * every) / G.gain) * (selfLick ? G.lickSelfMul ?? G.selfMul ?? 1 : 1) * (stereo ? stereoCfg(c).denMul ?? 1 : 1);
    cur.denSec = (cur.denSec ?? 0) + every;
    if (cur.denSec >= 2) { c.shotDensity?.(cur.denAcc, true); cur.denAcc = 0; cur.denSec = 0; }
  }
  if (!selfLick) { cur.selfShown = false; cur.selfN = 0; return; }
  const SS = c.B.shots?.self ?? {};
  c.shotHeatAdd?.(e, (SS.lickHeatPerSec ?? 0) * every, nameOf(e), { quiet: true });
  const hero = c.exp.hero;
  const hb = c.body(hero);
  cur.selfN = (cur.selfN ?? 0) + 1;
  // 棒立ちのあいだ、3 秒ごとに：耳のまわりに濃いハート・ひとこと（2026-12-20）
  if (cur.selfShown && cur.selfN % Math.max(1, Math.round(3 / every)) === 0) {
    const ear = earPoint(c, cur.side);
    c.fx({ type: 'burst', x: ear.x, y: ear.y, shapes: ['heart', 'heartLine', 'drop'], colors: ['#ff4f9a', '#ffd6ec', '#ffffff'], count: 16, speed: [30, 120], size: [4, 10], life: 0.9, gravity: -30, glow: true });
    c.fx({ type: 'ring', x: ear.x, y: ear.y, r: 38, color: '#ff4f9a', width: 4, alpha: 0.85, life: 0.6 });
    c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 70, text: pick(['じっと、なめられている……♡', '逃げないまま、耳を差し出している……', '動けるのに、動かない……♡']), color: '#ff4f9a', size: 16, life: 1.5, wobble: 0.05 });
  }
  if (cur.selfShown) return;
  cur.selfShown = true;
  c.fx({ type: 'callout', x: hb.x, y: c.head(hero).y - 70, text: '動かないまま、なめられている……♡', color: '#ff4f9a', size: 19, life: 1.8, wobble: 0.06 });
  c.fx({ type: 'wash', color: '#ff4f9a', alpha: 0.24, mode: cur.side === 'R' ? 'right' : 'left', life: 1.4, inSec: 0.05 });
  c.emit('log', 'girlNote', { text: `${e.name}の耳舐めを、棒立ちのまま受けている（我慢の削れ ×${SS.lickMul ?? 1}・耳とろけ ×${SS.lickEarMul ?? 1}・経験値が濃くなりやすい・当たりすぎで果てる）` });
  c.fallSting?.(SS.fall ?? 0.25, 'selfHit');
}

function lickTick(c, e, onTick, cur) {
  const L = lickCfg(c, cur.species);
  const K = kitCfg(c);
  const every = L.tickSec ?? 0.5;
  const stereo = isStereo(c);
  const ST = stereoCfg(c);
  cur.n += 1;
  cur.sec += every * (stereo ? ST.deepMul : 1);
  const deep = lickDeep(c, cur);
  if (deep > (cur.deep ?? 0)) { cur.deep = deep; deepUp(c, e, deep); }
  const dk = 1 + 0.35 * deep;   // 演出の濃さ
  const ears = [cur.side];   // ひとりは、片耳だけ
  const soft = earOf(c);
  // 2026-12-13：なめられているのは、ずっと「当たっている」。自分からかどうかは、棒立ちの秒で見る（balance.shots.self.lickStillSec）
  const SS = c.B.shots?.self ?? {};
  const selfLick = SS.lickStillSec != null && (c.heroStill ?? 0) >= SS.lickStillSec;
  const rate = (L.mpRate ?? 0.02) * (1 + soft / (L.earSoft ?? 50)) * (stereo ? ST.mpMul : 1) * (selfLick ? SS.lickMul ?? 1 : 1);
  const climaxable = soft >= 100;
  c.gimmickDrain(e, rate, 'mouth', nameOf(e), { noFinish: true, quiet: true });
  lickSelf(c, e, cur, selfLick, every, stereo);
  for (const side of ears) {
    const ear = earPoint(c, side);
    if (seenBy(c, e)) c.fx({ type: 'beam', from: mouthPoint(c, e), to: ear, color: deep >= 3 ? '#ff6fb5' : '#ff9fd0', width: (2 + soft / 40) * dk * (stereo ? 1.7 : 1), life: 0.35 });
    c.fx({ type: 'burst', x: ear.x, y: ear.y, shapes: ['lips', 'heart', 'bubble', ...(deep >= 2 ? ['drop'] : [])], colors: [colOf(e), '#ffd6ec', '#ffffff'], count: Math.round((6 + soft / 15) * dk * (stereo ? 1.7 : 1)), speed: [20, 80 + 15 * deep + (stereo ? 30 : 0)], size: [3, 7 + deep], life: 0.6 + 0.08 * deep, gravity: -30, glow: deep >= 3 });
    if (stereo || Math.random() < 0.6 + 0.08 * deep) c.fx({ type: 'callout', x: ear.x + (side === 'R' ? 28 : -28), y: ear.y - 12 - Math.random() * 16, text: pick(sfxOf(e)), color: colOf(e), size: 14 + Math.round(soft / 20) + 2 * deep + (stereo ? 5 : 0), life: 0.8 + 0.1 * deep, rise: 12, wobble: deep >= 4 ? 0.06 : 0 });
    //   双子の両耳なめ：画面のふちの色は、1 人ぶんだけ（二人ぶん重ねると、濃くなりすぎる）
    if (cur.n % 2 === 0 && !(stereo && cur.slot === 'bmLick2')) c.fx({ type: 'wash', color: colOf(e), alpha: Math.min(0.42, (0.06 + 0.14 * (soft / 100)) * dk), mode: stereo ? 'edge' : side === 'R' ? 'right' : 'left', life: every * 2, inSec: 0.05 });
    // 段 2 から：耳のまわりに、ハートが渦を巻く（段ほど多く）
    if (deep >= 2 && cur.n % 2 === 1) c.fx({ type: 'swirl', x: ear.x, y: ear.y, shapes: ['heart', 'lips'], colors: [colOf(e), '#ffffff'], count: 3 + 2 * deep, r0: 14 + 4 * deep, r1: 4, turns: 0.8, life: every * 2, size: [3, 5 + deep], glow: true });
  }
  if (cur.n % 3 === 0) for (const side of ears) c.emit('earKissMark', { side });
  // 双子の両耳なめ：左右の耳のまわりに、ハートの渦・ときどき「左右から同時に」・しつけが進む
  if (stereo) {
    const ear = earPoint(c, cur.side);
    c.fx({ type: 'swirl', x: ear.x, y: ear.y, shapes: ['heart', 'lips', 'heartLine'], colors: [colOf(e), '#ffffff'], count: 10 + 3 * deep, r0: 34 + 5 * deep, r1: 4, turns: 1.2, life: every * 2, size: [4, 8 + deep], glow: true });
    c.fx({ type: 'ring', x: ear.x, y: ear.y, r: 30 + 5 * deep, color: cur.n % 2 ? '#ffffff' : colOf(e), width: 3, alpha: 0.7, life: every * 1.4 });
    if (cur.slot === 'bmLick' && cur.n % 4 === 0) {
      const hb = c.body(c.exp.hero);
      c.fx({ type: 'callout', x: hb.x, y: c.head(c.exp.hero).y - 132, text: pick(['左右から、同時に……♡', '両耳が、とけていく……', '右も、左も……逃げ場がない']), color: '#ffd6ec', size: 17 + deep, life: 1.3, wobble: 0.06 });
    }
    if (ST.train) addTrain(c, ST.train);
  }
  earUp(c, (L.earPer ?? 2) * (stereo ? ST.earMul : 1) * (selfLick ? SS.lickEarMul ?? 1 : 1));
  {
    const run0 = c.save.currentRun;
    const before = lickAttackMul(c);   // （双子の両耳なめでは、二人ぶん進む）
    if (run0.bmAtkFloor !== run0.floor) { run0.bmAtkFloor = run0.floor; run0.bmAtkSec = 0; }
    run0.bmAtkSec = (run0.bmAtkSec ?? 0) + every;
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
  const wEvery = (L.weakEvery ?? 4) / (1 + (L.deepFaster ?? 0.25) * deep) * (stereo ? ST.weakEveryMul : 1);
  const wMax = (L.weakFloorMax ?? 8) + (L.deepFloorAdd ?? 2) * deep;
  if (cur.sec >= (cur.weakAt ?? (cur.weakAt = L.weakEvery ?? 4)) && (run.bmWeakN ?? 0) < wMax) {
    cur.weakAt += wEvery;
    run.bmWeakN = (run.bmWeakN ?? 0) + 1;
    c.gainWeakness?.('ear', round2((L.weakPct ?? 1) * (1 + (L.deepWeakMul ?? 0.5) * deep)), { delay: 0.2 });
  }
  // 耳とろけ fuzzAt から：骨抜き（拘束から抜けにくい）
  if (soft >= (K.limpAt ?? 30) && cur.n % 4 === 0) c.handleEvents?.(c.conditions.addStatus('limp', 1), e, null);
  // 耳とろけ bothAt から：近くの耳舐めの子が、すぐに、もう片方の耳へ（その魔法のあいだに 1 回だけ。叩いて追いはらえば、ふつうのかけ直しを待つ）
  if (!cur.called && cur.slot === 'bmLick' && !c.bmLick2 && soft >= (L.bothAt ?? 50) && lickBoth(c, e, cur)) cur.called = true;
  onTick?.(c, e, L);
  if (Math.random() < 0.14) say(c, e, soft >= 100 ? 'lickDeep' : 'lick');
  // 耳イキ：耳とろけ 100 で、我慢が尽きた（尽きると、まず限界に入る）。
  //   2026-12-02：限界のあいだは、絶頂ゲージが底まで来たときだけ・1 つの階で 1 回まで（前は限界に入ると、すぐ耳で果てて、多すぎた）
  const runE = c.save.currentRun;
  const limitReady = c.limitOn?.() && c.limitAtFloor?.() && runE.bmEarClimaxFloor !== runE.floor;
  if (climaxable && (limitReady || (!c.limitOn?.() && c.hs.mp <= (c.mpFloor?.() ?? 0) && c.mpSpent?.()))) {
    if (c.limitOn?.()) runE.bmEarClimaxFloor = runE.floor;
    earClimax(c, e);
    return;   // 2026-12-21：シーンが始まったら、その回のこぼれは無し（シーンの頭に、こぼれの演出が重なっていた）
  }
  // こぼれは、耳イキの判定のあと（2026-12-04：こぼれると我慢の最大値が下がって底も下がり、その回の耳イキが飛ばされていた）
  if (c.limitOn?.() && Math.random() < (L.limitSpill ?? 0.2)) c.spillFrom?.(e, 1, { noCallout: true, log: '耳をなめられて、経験値がこぼれた' });
}

/**
 * リアルタイム（combatGirls.girlRealtime から、毎フレーム 1 回）
 *   paused：技を受けているあいだ（拘束・シーン・技の演出・選択）。魔法は止まるが、なめている状態（と音）は残る
 */
function stepSlot(c, cur, dt, paused, hero) {
  const e = c.exp.units.find((u) => u.id === cur.owner && u.hp > 0) ?? null;
  if (!e || !hero || c.defeated) {
    if (e) lickEnd(c, e, 'held');
    else { c[cur.slot ?? 'bmLick'] = null; if (!c.bmLick && c.bmLick2) { c.bmLick = c.bmLick2; c.bmLick.slot = 'bmLick'; c.bmLick2 = null; } }
    return;
  }
  if (paused) return;   // 止まって待つ（音は main.js が鳴らし続ける）
  const L = lickCfg(c, cur.species ?? e.speciesId);
  cur.t += dt;
  if (cur.phase === 'aim') {
    if (cur.t < cur.aim) return;
    if (lickable(c, e)) lickStart(c, e, cur); else lickEnd(c, e, 'far');
    return;
  }
  cur.tick += dt;
  const every = L.tickSec ?? 0.5;
  while (cur.tick >= every && c[cur.slot ?? 'bmLick'] === cur) { cur.tick -= every; lickTick(c, e, HOOKS[e.speciesId] ?? null, cur); }
}

export function earLickRealtime(c, dt, paused = false) {
  if (!(dt > 0)) return;
  const hero = c.exp?.hero;
  for (const k of SLOTS) { const cur = c[k]; if (cur) { cur.slot = k; stepSlot(c, cur, dt, paused, hero); } }
  if (paused || !hero || c.bmLick2) return;
  // かけ直し：途切れてから recastSec 秒（はじめて見えたときも同じ）。いちばん先に溜まった子が詠唱する
  //   2026-12-20：1 人がなめていれば、ほかの子（だれでも）が、空いているほうの耳へ来られる（前は、双子の相方だけ）
  for (const e of c.exp.units) {
    if (!isEarLicker(e, c) || curOf(c, e) || !lickable(c, e)) continue;
    if (c.bmLick && !secondSide(c, e)) continue;
    e.bmLickT = (e.bmLickT ?? 0) + dt;
    if (e.bmLickT < (lickCfg(c, e.speciesId).recastSec ?? 2)) continue;
    e.bmLickT = 0;
    lickAim(c, e);
    break;
  }
}

/** 主人公のターンの終わり（combat.js から。2026-12-03：前はネコメイドの turnEnd）：なめられていないと、耳とろけが戻る（耳舐めの子が見えないところにいれば、もっと早く） */
export function earLickTurnEnd(c) {
  if (c.bmLick?.phase === 'lick' || c.bmLick2?.phase === 'lick' || earOf(c) <= 0) return;
  const seen = c.exp.units.some((u) => isEarLicker(u, c) && u.hp > 0 && c.exp.map.isVisible(u.tx, u.ty));
  earUp(c, -(kitCfg(c).decay ?? 3) * (seen ? 1 : 2));
}

/** 叩かれた（combat.onEnemyDamaged から）：なめている子・詠唱している子なら、途切れる */
export function earLickDamaged(c, e) {
  if (curOf(c, e)) lickEnd(c, e, 'hit');
}
