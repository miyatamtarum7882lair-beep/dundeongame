// File: tools/test-academy-girls.mjs
// 2026-12-18：サキュバス学園の子（1 回目の 6 人・2026-12-19：2 回目・3 回目の 6 人ずつ・4 回目の 5 人（ボスの生徒会長まで）。data/academyGirls.js・battle/combatAcademy.js・battle/girls/academy/）
//   登録・技の表・SE・看板のしくみ（腰振り・淫紋・谷間の夜・吸い口・足指つまみ・愛の南京錠・
//     ハートのお手々・ヒップドロップ・舐めあげ・飴玉・ストッキングでこす・でこぴん・
//     ファンサ・乳圧・ぱふぱふ・太ももではさむ・心音のポンプ・糸引き・
//     胸の天秤・ほぐれ（ほぐし蹴り）・懐のぬくもり・太もも挟み・リフティング）：始まる・1 ターンごとに搾る・かならず終わる（ターン・離れる・見えない・倒す・階・拠点）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ACADEMY_IDS, ACADEMY_GIRL_CFG, ACADEMY_SKILL_OWN, ACADEMY_ENEMY, ACADEMY_BOSS } from '../src/data/academyGirls.js';
import { KNEADERS, KNEAD_CHANCE } from '../src/data/kneadLines.js';
import { ACADEMY_KITS, ACADEMY_MECHS } from '../src/battle/girls/academy/index.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { stage5Skills } from '../src/data/stage5Girls.js';
import { STAGE5_DIALOGUE } from '../src/data/dialogue/stage5.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { ENEMY_SYNTH } from '../src/core/enemySynth.js';
import { ownFxOf } from '../src/data/strikeFx.js';
import { restoreHeroWeb } from '../src/battle/heroWeb.js';
import { GIRL_LOOKS } from '../src/data/girlLooks.js';
import { webCfg } from '../src/battle/skillTree.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';

const CFG = Object.fromEntries(Object.entries(ACADEMY_GIRL_CFG).map(([k, v]) => [k, v.kit]));
/** いまの数値（その子のウェブが育つと変わる：ノードを吸うと、上限が増える など） */
const live = (t, id) => new Proxy({}, { get: (_o, k) => webCfg(t.c.p, id, B).kit[k] });
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup({ web = true } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  save.currentRun.floor = 2;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  if (web) restoreHeroWeb(save.persistent);
  else { save.persistent.baseUpgrades = {}; save.persistent.rareSkills = {}; }
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(2);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  assert.ok(s, '広い所がある');
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const girl = (t, id, dx = 1, dy = 0) => { const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); u.noticed = true; return u; };
const listen = (c, key) => { const a = []; c.on('aca', (ev) => { if (ev.key === key) a.push(ev); }); return a; };
/** 主人公のターンが 1 つ終わる（学園のしくみだけ進める） */
const turn = (t, n = 1) => { for (let i = 0; i < n; i++) { t.exp.turnCount = (t.exp.turnCount ?? 0) + 1; t.c.academyTurn(); } };
const kill = (t, e) => { e.hp = 0; t.exp.units = t.exp.units.filter((u) => u !== e); GIRL_KITS[e.speciesId].killed.call(t.c, e); };
const phases = (ev) => ev.map((x) => x.phase);

// ---- 登録：23 人とも、敵・しくみ・台詞・数値・技の表・看板の技の演出・SE ----
assert.equal(ACADEMY_IDS.length, 23);
const SIG = { hipSwayDancer: 'hdSway', brushSensei: 'brCrest', cleavageWitch: 'cwSink', kissmarkCheer: 'kcMark', toeGymnast: 'tgPick', padlockMaid: 'pkLock',
  heartHandsMaid: 'hhHands', hipDropNurse: 'hdnDrop', lickClerk: 'lcLick', candyBunny: 'cbCandy', stockingHonor: 'shWrap', flickRunner: 'frFlick',
  fanserviceIdol: 'fiCall', pressChemist: 'pcPress', pafuMaid: 'paPafu', thighSensei: 'tsPinch', heartbeatLibrarian: 'hlBeat', stringSensei: 'ssString',
  bustPresident: 'bpScale', kneadKickSwimmer: 'ksKnead', bosomMiko: 'bmkBosom', thighClampAdventurer: 'taClamp', liftGal: 'lgLift' };
const MECH = { hipSwayDancer: 'hipSway', brushSensei: 'crest', cleavageWitch: 'cleavage', kissmarkCheer: 'kissMark', toeGymnast: 'toePick', padlockMaid: 'padlock',
  heartHandsMaid: 'heartHands', hipDropNurse: 'hipDrop', lickClerk: 'lickUp', candyBunny: 'candy', stockingHonor: 'stocking', flickRunner: 'flick',
  fanserviceIdol: 'fanService', pressChemist: 'bustPress', pafuMaid: 'pafu', thighSensei: 'thighPinch', heartbeatLibrarian: 'heartbeat', stringSensei: 'stringPull',
  bustPresident: 'scale', kneadKickSwimmer: 'loosen', bosomMiko: 'bosom', thighClampAdventurer: 'thighClamp', liftGal: 'lift' };
for (const id of ACADEMY_IDS) {
  const def = ENEMIES_BY_ID[id];
  assert.ok(def, `${id} が敵の一覧にいる`);
  assert.equal(def.name, ACADEMY_ENEMY[id][0]);
  assert.ok(ACADEMY_KITS[id] && GIRL_KITS[id] === ACADEMY_KITS[id], `${id} のしくみ`);
  assert.ok(CFG[id], `${id} の数値`);
  assert.ok(GIRL_LOOKS[id], `${id} の見た目`);
  const D = STAGE5_DIALOGUE[id];
  assert.ok(D?.sys?.waver?.length >= 3, `${id} の迷わせる台詞`);
  const sk = stage5Skills(id);
  assert.ok(sk.normalSkill && sk.bindSkills.length && sk.choiceSkill, `${id} の通常・拘束・誘い`);
  assert.ok(sk.skills.some((s) => (s.id ?? s) === SIG[id]) || JSON.stringify(sk.skills).includes(SIG[id]), `${id} の看板の技 ${SIG[id]}`);
  assert.equal(ownFxOf(SIG[id]), 'hud', `${SIG[id]} は、技そのものの演出（HUD）`);
  const mech = ACADEMY_MECHS[MECH[id]];
  assert.ok(mech && mech.girl === id && typeof mech.end === 'function' && typeof mech.turn === 'function' && typeof mech.status === 'function', `${id} の続くしくみ ${MECH[id]}`);
  for (const k of ['skillHit', 'choice', 'killed', 'weights']) assert.equal(typeof ACADEMY_KITS[id][k], 'function', `${id} の ${k}`);
}
for (const id of ['hipSway', 'bangleJingle', 'brushStroke', 'crestPulse', 'inkWash', 'cleavageSink', 'cleavagePop', 'bustSqueeze', 'kissSuck', 'toePinch', 'toePull', 'toePluck', 'padlockClick', 'keyTurn', 'padlockOpen', 'keyDrop',
  'handsCup', 'fingerPoke', 'handsCatch', 'handsGulp', 'hipDrop', 'orbSquish', 'dropSplash', 'lickUp', 'lickCatch', 'candyIn', 'candyRoll', 'candyPop',
  'stockingSlip', 'stockingWring', 'nodeOoze', 'flickDraw', 'flickSnap', 'orbWobble',
  'fanSparkle', 'heartFloat', 'bustLand', 'pafu', 'softSink', 'pipeFlow', 'thighClamp', 'thighSqueeze', 'tightsRub', 'heartThump', 'pulseFlow', 'knitRub', 'stringPinch', 'stringStretch', 'stringSlurp', 'cowbell',
  'scaleSet', 'bustSeize', 'seizeSnap', 'loosenHeart', 'heartBurstPop', 'bosomTuck', 'bosomMelt', 'omamoriBell', 'sockRub', 'tubeSurge', 'liftPon', 'liftPoyon', 'barefootPat']) {
  assert.ok(SE_TABLE[id], `SE ${id}`);
  assert.equal(typeof ENEMY_SYNTH[SE_TABLE[id].synth], 'function', `SE ${id} の合成音`);
}

// ---- 腰振りの舞姫：揺れの端ごとに、雫が床へ。最後は決めの一振り。離れる・倒すで止まる ----
{
  const t = setup();
  const e = girl(t, 'hipSwayDancer', 2, 0);
  const C = live(t, 'hipSwayDancer');
  const ev = listen(t.c, 'hipSway');
  const spills0 = t.exp.spills?.length ?? 0;
  ACADEMY_KITS.hipSwayDancer.skillHit.call(t.c, e, { skillId: 'hdSway' });
  const st = t.c.aca('hipSway');
  assert.ok(st && st.by === e.id && st.left === C.swayTurns, '腰振りが始まる');
  assert.equal(ev[0].phase, 'on');
  turn(t, 1);
  assert.ok(ev.some((x) => x.phase === 'swing' && !x.final), '1 ターンに 1 回、振る');
  assert.ok((t.exp.spills?.length ?? 0) > spills0, '経験値の雫が、床に振り出される');
  turn(t, C.swayTurns - 1);
  assert.equal(t.c.aca('hipSway'), null, 'ターンで終わる');
  assert.ok(ev.some((x) => x.phase === 'swing' && x.final), '最後は、決めの一振り');
  assert.equal(ev.at(-1).phase, 'off');
  // 左右に、交互に振れる
  const sides = ev.filter((x) => x.phase === 'swing').map((x) => x.side);
  for (let i = 1; i < sides.length; i++) assert.equal(sides[i], -sides[i - 1], '左右に交互');

  // 離れると止まる
  t.c.hipSwayStart(e);
  e.moveTo(t.hero.tx + C.swayR + 1, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('hipSway'), null, '離れると、揺れが止まる');
  assert.equal(ev.at(-1).why, 'away');
  // 倒すと止まる
  e.moveTo(t.hero.tx + 2, t.hero.ty);
  t.c.hipSwayStart(e);
  kill(t, e);
  assert.equal(t.c.aca('hipSway'), null, '倒すと止まる');
  assert.equal(ev.at(-1).why, 'killed');
  // その場かぎりの ひと振り（揺れていなくても、こぼれる）
  const e2 = girl(t, 'hipSwayDancer', 1, 1);
  const r = t.c.hipSwaySwing(e2);
  assert.ok(r.made >= 1 && ev.at(-1).solo === true);
  // 誘い：受けると始まって、すぐ振る。断ると、止めるだけ
  ACADEMY_KITS.hipSwayDancer.choice.call(t.c, e2, 'hdAsk', 'accept');
  assert.equal(t.c.aca('hipSway')?.left, C.swayTurns + C.askTurns);
  ACADEMY_KITS.hipSwayDancer.choice.call(t.c, e2, 'hdAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'pause');
  assert.ok(t.c.aca('hipSway'), '断っても、何も失わない（揺れは、そのまま）');
}

// ---- 淫紋の書道教師：一画ずつ濃くなる・完成した紋の上で果てると、吸われる量が増えて、溶けたウェブは彼女へ ----
{
  const t = setup();
  const e = girl(t, 'brushSensei', 3, 0);
  const C = live(t, 'brushSensei');
  const ev = listen(t.c, 'crest');
  t.run.expDensity = 0;
  ACADEMY_KITS.brushSensei.skillHit.call(t.c, e, { skillId: 'brCrest' });
  const st = t.c.aca('crest');
  assert.equal(st.strokes, 1);
  assert.ok(t.run.expDensity > 0, '一画ごとに、濃くなる');
  assert.equal(ev[0].phase, 'stroke');
  // 見えていれば、strokeEvery ターンに 1 画
  turn(t, C.strokeEvery);
  assert.equal(st.strokes, 2, `${C.strokeEvery} ターンで、もう一画`);
  assert.equal(t.c.academyWebMelt(), Math.floor(2 / C.nodeEvery), '画数ぶん、溶けこむノードが増える');
  // 見えない所では、書けない
  t.exp.map.isVisible = () => false;
  turn(t, C.strokeEvery * 2);
  assert.equal(st.strokes, 2, '見えない所では、書けない');
  t.exp.map.isVisible = () => true;
  // 得意技：2 画
  ACADEMY_KITS.brushSensei.skillHit.call(t.c, e, { skillId: 'brBig' });
  assert.equal(st.strokes, 2 + C.bigStrokes);
  // 誘い：受けると、すぐ一画。完成
  ACADEMY_KITS.brushSensei.choice.call(t.c, e, 'brAsk', 'accept');
  assert.equal(st.strokes, C.strokes);
  assert.equal(st.done, true, `${C.strokes} 画で完成`);
  assert.ok(phases(ev).includes('done'));
  // 完成した紋は、乾かない（果てるか、倒すまで）
  turn(t, C.dryTurns + 3);
  assert.equal(t.c.aca('crest'), st);
  // 果てる：倍率と、ノードの行き先
  const pool = { start: 10, mul: 2, webN: 1 };
  t.c.climaxPool = pool;
  t.c.academyClimaxOpen(pool);
  assert.ok(Math.abs(pool.mul - 2 * C.harvestMul) < 1e-9, `吸われる量 ×${C.harvestMul}`);
  assert.equal(pool.nodeTaker, e, '溶けたウェブは、彼女へ');
  assert.ok(phases(ev).includes('harvest'));
  t.c.academyClimaxEnd();
  assert.equal(t.c.aca('crest'), null, '果てると、流れて消える');
  assert.equal(ev.at(-1).why, 'wash');
  t.c.climaxPool = null;

  // 書きかけは、乾く
  t.c.crestStroke(e, 1);
  t.exp.map.isVisible = () => false;
  turn(t, C.dryTurns + 1);
  assert.equal(t.c.aca('crest'), null, '書きかけの紋は、書き足されないと乾く');
  assert.equal(ev.at(-1).why, 'dry');
  t.exp.map.isVisible = () => true;
  // 書きかけの紋の上で果てても、倍率は付かない
  t.c.crestStroke(e, 1);
  const pool2 = { start: 10, mul: 2, webN: 0 };
  t.c.academyClimaxOpen(pool2);
  assert.equal(pool2.mul, 2);
  assert.equal(pool2.nodeTaker, undefined);
  // 倒すと消える
  kill(t, e);
  assert.equal(t.c.aca('crest'), null);
  assert.equal(ev.at(-1).why, 'killed');
  // 断る：宙に「ざこ」
  const e2 = girl(t, 'brushSensei', 2, 1);
  ACADEMY_KITS.brushSensei.choice.call(t.c, e2, 'brAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'air');
  assert.equal(t.c.aca('crest'), null, '断っても、何も失わない');
}

// ---- 谷間の魔女：濃さの管が谷間に沈んでいるあいだ、毎ターン、こすられて濃くなる（深いほど多い）。レベルは取られない。見えない所・倒す・ターンで出る ----
{
  const t = setup();
  const e = girl(t, 'cleavageWitch', 2, 0);
  const C = live(t, 'cleavageWitch');
  const ev = listen(t.c, 'cleavage');
  const lv0 = t.c.hs.level;
  t.run.expDensity = 0;
  ACADEMY_KITS.cleavageWitch.skillHit.call(t.c, e, { skillId: 'cwSink' });
  const st = t.c.aca('cleavage');
  assert.ok(st && st.depth === 1 && st.left === C.sinkTurns);
  assert.equal(ev[0].phase, 'on');
  assert.equal(t.run.expDensity, 0, '沈めただけでは、濃くならない');
  turn(t, 1);
  const g1 = t.run.expDensity;
  assert.ok(g1 > 0, `谷間でこすられて、濃くなる（+${g1}）`);
  assert.equal(t.c.hs.level, lv0, 'レベルは、取られない（2026-12-20：管をこする技に）');
  assert.ok(ev.at(-1).phase === 'squeeze' && ev.at(-1).gain > 0);
  turn(t, C.deepEvery);
  assert.ok(st.depth >= 2, 'ターンがたつほど、深く');
  const dA = t.run.expDensity;
  turn(t, 1);
  assert.ok(t.run.expDensity - dA > g1, '深いほど、濃くなる');
  turn(t, C.sinkTurns);
  assert.equal(t.c.aca('cleavage'), null, 'ターンで、谷間から出る');
  assert.equal(ev.at(-1).phase, 'off');
  assert.equal(t.c.hs.level, lv0);

  // 見えない所へ行けば、浮かぶ
  t.c.cleavageSink(e, 1);
  t.exp.map.isVisible = () => false;
  const dB = t.run.expDensity;
  turn(t, 1);
  assert.equal(t.c.aca('cleavage'), null, '見えない所では、谷間から出る');
  assert.equal(t.run.expDensity, dB, '見えない所では、濃くならない');
  t.exp.map.isVisible = () => true;
  // 誘い：受けると、いちばん深く
  t.c.cleavageSink(e, 1);
  ACADEMY_KITS.cleavageWitch.choice.call(t.c, e, 'cwAsk', 'accept');
  assert.equal(t.c.aca('cleavage').depth, 3);
  kill(t, e);
  assert.equal(t.c.aca('cleavage'), null, '倒すと、すぐ浮かぶ');
}

// ---- キスマークの応援団長：オーブの跡が、毎ターン吸う。ターンで薄れる ----
{
  const t = setup();
  const e = girl(t, 'kissmarkCheer', 1, 0);
  const C = live(t, 'kissmarkCheer');
  const ev = listen(t.c, 'kissMark');
  ACADEMY_KITS.kissmarkCheer.skillHit.call(t.c, e, { skillId: 'kcMark' });
  const st = t.c.aca('kissMark');
  assert.equal(st.marks.length, 1);
  assert.equal(st.marks[0].which, 'level', 'はじめは、レベルのオーブ');
  assert.equal(ev[0].phase, 'kiss');
  t.c.kissMarkAdd(e, 1);
  assert.equal(st.marks[1].which, 'web', '2 つ目は、ウェブのオーブ');
  // 上限：2 つのオーブに markMax つ（1 つのオーブに、半分まで）
  t.c.kissMarkAdd(e, 10);
  assert.equal(st.marks.length, C.markMax);
  assert.equal(st.marks.filter((m) => m.which === 'level').length, Math.ceil(C.markMax / 2));
  assert.equal(new Set(st.marks.map((m) => `${m.which}${m.slot}`)).size, C.markMax, '跡の場所は、重ならない');
  // 毎ターン吸う：経験値が彼女へ・ウェブの跡は nodeEvery ターンに 1 つ
  const nodes0 = ownedHeroNodes(t.save.persistent).length;
  assert.ok(nodes0 > 0);
  const ex0 = t.c.hs.exp + t.c.hs.level * 1e12;
  turn(t, 1);
  assert.ok(t.c.hs.exp + t.c.hs.level * 1e12 < ex0, '跡が吸う：経験値が減る');
  assert.ok(ev.some((x) => x.phase === 'suck' && x.ids.length === C.markMax));
  turn(t, C.nodeEvery);
  assert.ok(ownedHeroNodes(t.save.persistent).length < nodes0, 'ウェブのオーブの跡は、ノードを吸い上げる');
  // ターンで薄れて消える
  turn(t, C.fadeTurns);
  assert.equal(t.c.aca('kissMark'), null, 'ターンで、ぜんぶ薄れる');
  assert.ok(ev.filter((x) => x.phase === 'fade').length >= C.markMax);
  // 倒すと、ぜんぶ消える
  t.c.kissMarkAdd(e, 2);
  kill(t, e);
  assert.equal(t.c.aca('kissMark'), null);
  assert.equal(ev.at(-1).why, 'killed');
}

// ---- 足指の新体操部：つまんで、pullTurns ターンで 1 つ抜く。pickMax つまで。離れると戻る ----
{
  const t = setup();
  const e = girl(t, 'toeGymnast', 1, 0);
  const C = live(t, 'toeGymnast');
  const ev = listen(t.c, 'toePick');
  const n0 = ownedHeroNodes(t.save.persistent).length;
  assert.ok(n0 >= C.pickMax + 6, `ノードを持っている（${n0}）`);
  ACADEMY_KITS.toeGymnast.skillHit.call(t.c, e, { skillId: 'tgPick' });
  const st = t.c.aca('toePick');
  assert.ok(st && st.taken === 0);
  assert.equal(ev[0].phase, 'pinch');
  assert.equal(ownedHeroNodes(t.save.persistent).length, n0, 'つまんだだけでは、抜けない');
  turn(t, C.pullTurns - 1);
  assert.equal(ev.at(-1).phase, 'pull');
  assert.equal(ownedHeroNodes(t.save.persistent).length, n0);
  turn(t, 1);
  assert.equal(st.taken, 1, `${C.pullTurns} ターンで、1 つ抜ける`);
  const n1a = ownedHeroNodes(t.save.persistent).length;
  assert.ok(n1a <= n0 - 1, 'ノードが 1 つ抜けた（その先のノードも、いっしょに閉じる）');
  assert.ok(phases(ev).includes('pluck'));
  // 引っぱり出しているあいだに離れると、戻る
  turn(t, C.pullTurns - 1);
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('toePick'), null, '離れると、ノードは戻る');
  assert.equal(ownedHeroNodes(t.save.persistent).length, n1a, '戻ったノードは、抜かれていない');
  assert.ok(phases(ev).includes('snap'));
  // pickMax つで終わる
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  const st2 = t.c.toePickStart(e);
  const max = st2.max;
  assert.ok(max >= CFG.toeGymnast.pickMax);
  turn(t, C.pullTurns * max);
  assert.equal(t.c.aca('toePick'), null, `${max} つ抜いたら終わる`);
  assert.equal(st2.taken, max);
  assert.ok(ownedHeroNodes(t.save.persistent).length <= n1a - max);
  // 得意技・誘い：すぐ 1 つ
  const n1 = ownedHeroNodes(t.save.persistent).length;
  ACADEMY_KITS.toeGymnast.skillHit.call(t.c, e, { skillId: 'tgBig' });
  const n2 = ownedHeroNodes(t.save.persistent).length;
  assert.ok(n2 <= n1 - 1, '得意技：すぐ 1 つ');
  ACADEMY_KITS.toeGymnast.choice.call(t.c, e, 'tgAsk', 'accept');
  const n3 = ownedHeroNodes(t.save.persistent).length;
  assert.ok(n3 <= n2 - 1, '誘いを受ける：すぐ 1 つ');
  ACADEMY_KITS.toeGymnast.choice.call(t.c, e, 'tgAsk', 'resist');
  assert.equal(ownedHeroNodes(t.save.persistent).length, n3, '断っても、何も失わない');
  kill(t, e);
  assert.equal(t.c.aca('toePick'), null);
}
// ノードが無ければ、つまめない
{
  const t = setup({ web: false });
  const e = girl(t, 'toeGymnast', 1, 0);
  if (!ownedHeroNodes(t.save.persistent).length) {
    assert.equal(t.c.toePickStart(e), null);
    assert.equal(t.c.aca('toePick'), null);
  }
}

// ---- 南京錠の地雷メイド：果てられない・濃さは下がらない・鍵を少し回して漏れを吸う・かならず外れる ----
{
  const t = setup();
  const e = girl(t, 'padlockMaid', 2, 0);
  const C = live(t, 'padlockMaid');
  const ev = listen(t.c, 'padlock');
  ACADEMY_KITS.padlockMaid.skillHit.call(t.c, e, { skillId: 'pkLock' });
  assert.ok(t.c.padlockOn(), '錠がかかる');
  assert.equal(t.c.padlockLeft(), C.lockTurns);
  assert.equal(ev[0].phase, 'on');
  // 拘束の外：我慢が尽きれば、いつもどおり限界へ。技のとどめでも果てない
  t.c.hs.mp = 1;
  t.c.mpSpent();
  if (B.limit?.enabled) assert.ok(t.c.limitOn?.(), '錠のあいだも、我慢 0 で限界に入る');
  assert.equal(t.c.canSoloScene(), false, '錠のあいだは、技のとどめでも果てない');
  t.c.exitLimit?.();
  t.c.hs.mp = t.c.hs.maxMp;
  // 拘束の中：底は 1（果てない）
  t.c.bound = { binders: [], skillId: 'pkSleeve' };
  assert.equal(t.c.mpFloor(), 1, '拘束の中でも、錠があれば果てない');
  t.c.hs.mp = 1;
  assert.equal(t.c.mpSpent(), false);
  t.c.bound = null;
  t.c.hs.mp = t.c.hs.maxMp;
  // 濃さは、歩いても下がらない
  t.run.expDensity = 50;
  t.c.densityAction('move');
  assert.equal(t.run.expDensity, 50, '濃さは下がらない');
  // 鍵を少し回す：leakEvery ターンに 1 回、経験値が彼女へ・濃さが上がる
  const ex0 = t.c.hs.exp + t.c.hs.level * 1e12;
  const g0 = e.exp + e.level * 1e9;
  turn(t, C.leakEvery);
  assert.ok(phases(ev).includes('leak'), '近くにいると、鍵を少し回す');
  assert.ok(t.c.hs.exp + t.c.hs.level * 1e12 < ex0 && e.exp + e.level * 1e9 > g0, '漏れたぶんの経験値は、彼女へ');
  assert.ok(t.run.expDensity > 50);
  // 離れていると、回せない
  const leaks = ev.filter((x) => x.phase === 'leak').length;
  e.moveTo(t.hero.tx + C.leakR + 2, t.hero.ty);
  turn(t, C.leakEvery * 2);
  assert.equal(ev.filter((x) => x.phase === 'leak').length, leaks, '離れていると、鍵は回せない');
  // 札とは重ならない
  assert.equal(t.c.padlockStart(girl(t, 'padlockMaid', 0, 2)), null, '錠は、1 つだけ');
  // ターンがたつと、彼女があける（我慢が残っていれば、どっと削れる）。かならず外れる
  const mp0 = t.c.hs.mp;
  turn(t, C.lockTurns);
  assert.equal(t.c.padlockOn(), false, '決まったターンで、あく');
  assert.ok(phases(ev).includes('open'));
  assert.ok(t.c.hs.mp < mp0, 'あいた瞬間、我慢がどっと削れる');
  turn(t, 3);
  assert.equal(t.c.aca('padlock'), null, 'あいた錠は、外れる');
}
// 拘束の中で、底についたまま heldSec 秒：彼女があけにくる。そのまま果てて、収穫は、ぜんぶ彼女へ
{
  const t = setup();
  const e = girl(t, 'padlockMaid', 3, 0);
  const other = girl(t, 'sweetOnee', 1, 0);
  const C = live(t, 'padlockMaid');
  const ev = listen(t.c, 'padlock');
  t.c.padlockStart(e, 50);
  t.c.bound = { binders: [{ unit: other }], skillId: 'x' };
  t.c.hs.mp = 1;
  for (let i = 0; i < C.heldSec; i++) t.c.padlockBindSecond();
  assert.ok(phases(ev).includes('strain') && phases(ev).includes('open'), `底についたまま ${C.heldSec} 秒で、あく`);
  assert.equal(t.c.hs.mp, 0, 'あいたら、拘束の中ならそのまま果てる');
  assert.equal(t.c.padlockOn(), false);
  // 果てた：収穫は、鍵の彼女へ
  const pool = { start: 30, mul: 2, webN: 1 };
  t.c.climaxPool = pool;
  t.c.academyClimaxOpen(pool);
  assert.equal(pool.harvester, e, '収穫の行き先は、鍵の彼女');
  assert.equal(pool.nodeTaker, e);
  assert.equal(t.c.academyHarvester(other), e);
  const g0 = e.exp + e.level * 1e9;
  const o0 = other.exp + other.level * 1e9;
  t.c.gainDrainExperience(other, 50);
  assert.ok(e.exp + e.level * 1e9 > g0, '拘束している子が吸ったぶんも、彼女へ');
  assert.equal(other.exp + other.level * 1e9, o0, 'ほかの子には、渡らない');
  t.c.academyClimaxEnd();
  assert.equal(t.c.aca('padlock'), null, '果て終わると、錠は外れる');
  t.c.climaxPool = null;
  assert.equal(t.c.academyHarvester(other), null, 'ふだんは、行き先を変えない');
  t.c.bound = null;
}
// 倒すと、鍵が落ちて外れる（果てない）。階・拠点でも外れる。札が貼られているあいだは、かけない。ほかで果てると、外れる
{
  const t = setup();
  const e = girl(t, 'padlockMaid', 2, 0);
  const ev = listen(t.c, 'padlock');
  t.c.padlockStart(e);
  const mp0 = t.c.hs.mp;
  kill(t, e);
  assert.equal(t.c.padlockOn(), false);
  assert.equal(t.c.aca('padlock'), null, '倒すと、錠は外れる');
  assert.equal(ev.at(-1).phase, 'drop', '鍵が落ちる');
  assert.equal(t.c.hs.mp, mp0, '果てずに済む（我慢も削れない）');

  const e2 = girl(t, 'padlockMaid', 2, 1);
  t.c.padlockStart(e2);
  t.c.academyFloorStart();
  assert.equal(t.c.aca('padlock'), null, '階を移ると外れる');
  t.c.padlockStart(e2);
  t.c.baseReset?.();
  assert.equal(t.c.padlockOn(), false, '拠点で外れる');

  const t2 = setup();
  const m = girl(t2, 'padlockMaid', 2, 0);
  const s = girl(t2, 'sealNymph', 1, 1);
  t2.c.sealStart(s, 5);
  assert.equal(t2.c.padlockStart(m), null, '札が貼られているあいだは、錠をかけない');
  t2.c.sealClear('floor');
  t2.c.padlockStart(m);
  const pool = { start: 0, mul: 1, webN: 0 };
  t2.c.academyClimaxOpen(pool);
  assert.equal(t2.c.aca('padlock'), null, 'あけてもらわずに果てたら（イベントなど）、錠は外れる');
  assert.equal(pool.harvester, undefined);
  // 誘い：錠があるとき受けると、その場であく。断ると、何も起きない
  t2.c.padlockStart(m);
  const ev2 = listen(t2.c, 'padlock');
  ACADEMY_KITS.padlockMaid.choice.call(t2.c, m, 'pkAsk', 'resist');
  assert.ok(t2.c.padlockOn());
  assert.equal(ev2.at(-1).phase, 'waver');
  ACADEMY_KITS.padlockMaid.choice.call(t2.c, m, 'pkAsk', 'accept');
  assert.equal(t2.c.padlockOn(), false, '受けると、その場であく');
  assert.ok(phases(ev2).includes('open'));
}

// =====================================================================
// 2 回目の 6 人（2026-12-19）
// =====================================================================
const levelOf = (t) => t.c.hs.level;
const spillsOf = (t) => t.exp.spills?.length ?? 0;
/** 主人公の経験値の量（レベルごと）。雫の粒は、同じマスに落ちるとまとまるので、「こぼれた」は粒の数ではなく、この量で確かめる */
const heroExp = (t) => t.c.hs.exp + levelOf(t) * 1e12;
const girlExp = (e) => e.exp + e.level * 1e9;

// ---- ハートのお手々のメイド：毎ターンつつかれて濃くなる。手の中で果てると ×catchMul・ぜんぶ彼女へ。果てずにいれば、ほどける ----
{
  const t = setup();
  const e = girl(t, 'heartHandsMaid', 3, 0);
  const other = girl(t, 'hipSwayDancer', 0, 2);
  const C = live(t, 'heartHandsMaid');
  const ev = listen(t.c, 'heartHands');
  t.run.expDensity = 0;
  ACADEMY_KITS.heartHandsMaid.skillHit.call(t.c, e, { skillId: 'hhHands' });
  const st = t.c.aca('heartHands');
  assert.ok(st && st.by === e.id && st.left === C.handsTurns, 'ハートのお手々が、管の先を包む');
  assert.equal(ev[0].phase, 'on');
  turn(t, 1);
  assert.ok(phases(ev).includes('poke'), '毎ターン、つつく');
  assert.ok(t.run.expDensity > 0, 'つつかれると、濃くなる');
  assert.equal(st.pokes, 1);
  // 拘束のあいだは、手は数えずに待つ
  const left = st.left;
  t.c.bound = { binders: [], edge: false };
  turn(t, 3);
  assert.equal(st.left, left, '拘束のあいだは、ターンを数えない（手は待つ）');
  // そこで果てた：×catchMul・収穫も溶けたウェブも、ぜんぶ彼女へ
  const pool = { start: 30, mul: 2, webN: 1 };
  t.c.climaxPool = pool;
  t.c.academyClimaxOpen(pool);
  assert.ok(Math.abs(pool.mul - 2 * C.catchMul) < 1e-9, `吸われる量 ×${C.catchMul}`);
  assert.equal(pool.harvester, e, '収穫の行き先は、お手々の彼女');
  assert.equal(pool.nodeTaker, e);
  assert.ok(phases(ev).includes('catch'));
  const g0 = e.exp + e.level * 1e9;
  const o0 = other.exp + other.level * 1e9;
  t.c.gainDrainExperience(other, 50);
  assert.ok(e.exp + e.level * 1e9 > g0, 'ほかの子が吸ったぶんも、彼女の手のひらへ');
  assert.equal(other.exp + other.level * 1e9, o0);
  t.c.academyClimaxEnd();
  assert.equal(t.c.aca('heartHands'), null, '飲みほしたら、手は消える');
  assert.ok(phases(ev).includes('drink') && ev.at(-1).phase === 'off');
  t.c.climaxPool = null;
  t.c.bound = null;
  // 果てずにいれば、ほどける
  t.c.heartHandsStart(e);
  turn(t, C.handsTurns);
  assert.equal(t.c.aca('heartHands'), null, `${C.handsTurns} ターン果てずにいれば、ほどける`);
  assert.equal(ev.at(-1).why, 'done');
  // 倒すと、ほどける
  t.c.heartHandsStart(e);
  // 誘い：受けると、のびて、濃さが大きく上がる。断ると、何も失わない
  const d0 = t.run.expDensity;
  ACADEMY_KITS.heartHandsMaid.choice.call(t.c, e, 'hhAsk', 'accept');
  assert.equal(t.c.aca('heartHands').left, C.handsTurns + C.askTurns);
  assert.ok(t.run.expDensity > d0);
  const d1 = t.run.expDensity;
  ACADEMY_KITS.heartHandsMaid.choice.call(t.c, e, 'hhAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'sad');
  assert.equal(t.run.expDensity, d1, '断っても、何も失わない');
  kill(t, e);
  assert.equal(t.c.aca('heartHands'), null, '倒すと、ほどける');
  assert.equal(ev.at(-1).why, 'killed');
  // 手が無ければ、果てても何も変えない
  const pool2 = { start: 30, mul: 2, webN: 0 };
  t.c.academyClimaxOpen(pool2);
  assert.equal(pool2.mul, 2);
  assert.equal(pool2.harvester, undefined);
}

// ---- ヒップドロップの保健の先生（2026-12-20：管にこすりつけて濃くする）：どすんで濃くなり、押しつけたまま ぐりぐり。雫はこぼれない。離れれば抜ける・予告のあいだに離れれば空振り ----
{
  const t = setup();
  const e = girl(t, 'hipDropNurse', 1, 0);
  const C = live(t, 'hipDropNurse');
  const ev = listen(t.c, 'hipDrop');
  const s0 = spillsOf(t);
  const hx0 = heroExp(t);
  const n0 = ownedHeroNodes(t.c.p).length;
  t.run.expDensity = 0;
  ACADEMY_KITS.hipDropNurse.skillHit.call(t.c, e, { skillId: 'hdnDrop' });
  const st = t.c.aca('hipDrop');
  assert.ok(st && st.by === e.id && st.left === C.sitTurns, 'どすん、と押しつけて、居すわる');
  assert.equal(ev[0].phase, 'drop');
  assert.ok(ev[0].sit === true);
  const d1 = t.run.expDensity;
  assert.ok(d1 > 0, `どすんで、濃くなる（+${d1}）`);
  // 押しつけているあいだ、ぐりぐり（そのたびに濃くなる）
  turn(t, 1);
  assert.equal(ev.at(-1).phase, 'grind');
  assert.ok(t.run.expDensity > d1 && ev.at(-1).gain > 0, 'ぐりぐりで、濃くなる');
  assert.ok(spillsOf(t) === s0 && heroExp(t) === hx0 && ownedHeroNodes(t.c.p).length === n0, '雫もノードも、こぼれない・経験値は減らない');
  turn(t, C.sitTurns - 1);
  assert.equal(st.n, C.sitTurns);
  turn(t, 1);
  assert.equal(t.c.aca('hipDrop'), null, '座り終えたら、立つ');
  assert.equal(ev.at(-1).why, 'done');
  // 次のどすんまで、間がある
  const acts = () => { const a = [{ skillId: 'hdnDrop', weight: 1 }]; ACADEMY_KITS.hipDropNurse.weights.call(t.c, e, a, 1); return a[0].weight; };
  assert.equal(acts(), 0, '続けては、座らない');
  t.exp.turnCount += C.dropEvery;
  assert.ok(acts() > 1, '間があいたら、また どすん');
  // 座られているあいだに離れると、抜け出せる
  t.c.hipDropLand(e);
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('hipDrop'), null, '離れると、お尻の下から抜ける');
  assert.equal(ev.at(-1).why, 'away');
  // 空振り：予告のあいだに離れられた
  ACADEMY_KITS.hipDropNurse.skillMiss.call(t.c, e, 'hdnDrop', 3);
  assert.equal(ev.at(-1).phase, 'miss');
  assert.ok(e.stunTurns >= 1, 'しりもちで、1 ターン動けない');
  assert.equal(t.c.aca('hipDrop'), null);
  // 倒すと、どく
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  t.c.hipDropLand(e);
  kill(t, e);
  assert.equal(t.c.aca('hipDrop'), null);
  assert.equal(ev.at(-1).why, 'killed');
  // オーブを、ほかの子が押さえているときは、居すわらない（濃くはなる）
  const w = girl(t, 'cleavageWitch', 0, 2);
  const e2 = girl(t, 'hipDropNurse', 1, 1);
  t.c.cleavageSink(w, 1);
  const r = t.c.hipDropLand(e2);
  assert.ok(r.gain > 0 && r.sat === false, '谷間に沈んでいるあいだは、居すわらない');
  assert.equal(t.c.aca('hipDrop'), null);
  // 座っているあいだは、ほかの子は、オーブを持っていけない
  t.c.acaEnd('cleavage', 'done');
  assert.ok(t.c.hipDropLand(e2).sat);
  assert.equal(t.c.cleavageSink(w, 1), null, 'お尻の下のオーブは、谷間に沈められない');
}

// ---- 舐めあげの購買部：となりで、何ターンかに 1 回。経験値が、その場で彼女へ（濃いほど多い）。3 段まで速くなる。おなかいっぱいで終わる ----
{
  const t = setup();
  const e = girl(t, 'lickClerk', 1, 0);
  const C = live(t, 'lickClerk');
  const ev = listen(t.c, 'lickUp');
  t.run.expDensity = 0;
  const x0 = t.c.hs.exp + levelOf(t) * 1e12;
  const g0 = e.exp + e.level * 1e9;
  ACADEMY_KITS.lickClerk.skillHit.call(t.c, e, { skillId: 'lcLick' });
  const st = t.c.aca('lickUp');
  assert.ok(st && st.by === e.id && st.stage === 1 && st.licks === 1, '始めに、ひと舐め');
  assert.deepEqual(phases(ev).slice(0, 2), ['on', 'lick']);
  assert.ok(t.c.hs.exp + levelOf(t) * 1e12 < x0, '経験値を、舐めとられる');
  assert.ok(e.exp + e.level * 1e9 > g0, 'その場で、彼女へ');
  assert.ok(st.total > 0);
  // lickEvery ターンに 1 回
  turn(t, C.lickEvery[0] - 1);
  assert.equal(st.licks, 1, 'まだ舐めない');
  turn(t, 1);
  assert.equal(st.licks, 2);
  assert.ok(st.stage >= 2 || C.stageEvery > 2, '舐めるほど、速くなる');
  assert.ok(phases(ev).includes('stage'));
  // 濃いほど、多い
  const one = (density) => { const u = setup(); const g = girl(u, 'lickClerk', 1, 0); u.run.expDensity = density; u.c.lickUpStart(g); return u.c.aca('lickUp').total; };
  assert.ok(one(400) > one(0), '濃いほど、あふれる');
  // となりにいないと、舐められない。waitTurns ターンで、あきらめる
  const n = st.licks;
  e.moveTo(t.hero.tx + 2, t.hero.ty);
  turn(t, C.waitTurns);
  assert.equal(st.licks, n, '離れていると、舐められない');
  assert.ok(t.c.aca('lickUp'), 'しばらくは、舌を出したまま待つ');
  turn(t, 1);
  assert.equal(t.c.aca('lickUp'), null, '離れたままなら、あきらめる');
  assert.equal(ev.at(-1).why, 'away');
  // おなかいっぱいで、終わる
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  t.c.lickUpStart(e);
  for (let i = 0; i < 40 && t.c.aca('lickUp'); i++) turn(t, 1);
  assert.equal(t.c.aca('lickUp'), null, 'かならず終わる（おなかいっぱい）');
  assert.equal(ev.at(-1).why, 'done');
  assert.equal(Math.max(...ev.filter((x) => x.phase === 'lick').map((x) => x.stage)), 3, '3 段まで');
  const a = [{ skillId: 'lcLick', weight: 1 }];
  ACADEMY_KITS.lickClerk.weights.call(t.c, e, a, 1);
  assert.equal(a[0].weight, 0, 'おなかいっぱいのあとは、すぐには舐めない');
  // 倒すと、止まる
  t.exp.turnCount += 10;
  t.c.lickUpStart(e);
  kill(t, e);
  assert.equal(t.c.aca('lickUp'), null);
  // 誘い：受けると、続けて舐める。断ると、何も失わない
  const e2 = girl(t, 'lickClerk', 0, 1);
  ACADEMY_KITS.lickClerk.choice.call(t.c, e2, 'lcAsk', 'accept');
  assert.equal(t.c.aca('lickUp')?.licks, C.askLicks);
  const tot = t.c.aca('lickUp').total;
  ACADEMY_KITS.lickClerk.choice.call(t.c, e2, 'lcAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'tilt');
  assert.equal(t.c.aca('lickUp').total, tot);
}

// ---- 飴玉うさぎの飼育委員：口の中で、毎ターン、レベルが溶ける。ターン・離れる・倒すで、口から出る ----
{
  const t = setup();
  const e = girl(t, 'candyBunny', 1, 0);
  const C = live(t, 'candyBunny');
  const ev = listen(t.c, 'candy');
  const lv0 = levelOf(t);
  ACADEMY_KITS.candyBunny.skillHit.call(t.c, e, { skillId: 'cbCandy' });
  const st = t.c.aca('candy');
  assert.ok(st && st.by === e.id && st.left === C.candyTurns, 'レベルのオーブを、口にふくむ');
  assert.equal(ev[0].phase, 'in');
  assert.equal(levelOf(t), lv0, 'ふくんだだけでは、溶けない');
  turn(t, 1);
  assert.equal(ev.at(-1).phase, 'roll');
  assert.ok(levelOf(t) < lv0, '転がすたびに、レベルが溶ける');
  assert.ok(st.total >= 1);
  const sides = [];
  turn(t, C.candyTurns - 1);
  for (const x of ev) if (x.phase === 'roll') sides.push(x.side);
  for (let i = 1; i < sides.length; i++) assert.equal(sides[i], -sides[i - 1], 'ほっぺの左右へ、交互に転がす');
  assert.equal(t.c.aca('candy'), null, 'ターンで、口から出る');
  assert.equal(ev.at(-1).phase, 'off');
  assert.ok(ev.at(-1).small > 0, '出たあと、しばらく小さい（見た目だけ）');
  // 小さいのは、smallTurns ターンで戻る
  turn(t, C.smallTurns + 1);
  assert.equal(ev.at(-1).phase, 'restore');
  // 離れると、出る
  t.c.candyStart(e);
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  const lv1 = levelOf(t);
  turn(t, 1);
  assert.equal(t.c.aca('candy'), null, '離れると、口から出る');
  assert.equal(ev.at(-1).why, 'away');
  assert.equal(levelOf(t), lv1, '離れたターンは、溶けない');
  // 誘い：受けると、のびる。断ると、何も失わない
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  t.c.candyStart(e);
  ACADEMY_KITS.candyBunny.choice.call(t.c, e, 'cbAsk', 'accept');
  assert.equal(t.c.aca('candy').left, C.candyTurns + C.askTurns);
  const lv2 = levelOf(t);
  ACADEMY_KITS.candyBunny.choice.call(t.c, e, 'cbAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'tease');
  assert.equal(levelOf(t), lv2);
  // 谷間に沈んだオーブは、ふくめない（その逆も）
  const w = girl(t, 'cleavageWitch', 0, 2);
  assert.equal(t.c.cleavageSink(w, 1), null, '口の中のオーブは、谷間に沈められない');
  kill(t, e);
  assert.equal(t.c.aca('candy'), null, '倒すと、口から出る');
  assert.equal(ev.at(-1).why, 'killed');
  t.c.cleavageSink(w, 1);
  const e2 = girl(t, 'candyBunny', 1, 1);
  assert.equal(t.c.candyStart(e2), null, '谷間に沈んだオーブは、ふくめない');
}

// ---- ストッキングの優等生：包んで、wringEvery ターンに 1 回絞る。1 回でノード 1 つ。wringMax 回まで。離れると、ほどける ----
{
  const t = setup();
  const e = girl(t, 'stockingHonor', 3, 0);
  const C = live(t, 'stockingHonor');
  const ev = listen(t.c, 'stocking');
  const n0 = ownedHeroNodes(t.save.persistent).length;
  ACADEMY_KITS.stockingHonor.skillHit.call(t.c, e, { skillId: 'shWrap' });
  const st = t.c.aca('stocking');
  assert.ok(st && st.taken === 0 && st.max === C.wringMax, 'ウェブのオーブを、ストッキングで包む');
  assert.equal(ev[0].phase, 'wrap');
  assert.equal(ownedHeroNodes(t.save.persistent).length, n0, '包んだだけでは、こし出されない');
  turn(t, st.every - 1);
  if (st.every > 1) assert.equal(ev.at(-1).phase, 'twist');
  turn(t, 1);
  assert.equal(st.taken, 1, `${st.every} ターンで、1 回絞る`);
  assert.ok(ownedHeroNodes(t.save.persistent).length <= n0 - 1, 'ノードが 1 つ、こし出された');
  assert.ok(phases(ev).includes('wring'));
  // 離れると、ほどける
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('stocking'), null, '離れると、ほどける');
  assert.equal(ev.at(-1).why, 'away');
  // wringMax 回で、はきなおす
  e.moveTo(t.hero.tx + 2, t.hero.ty);
  t.c.stockingStart(e);
  const st2 = t.c.aca('stocking');
  for (let i = 0; i < 40 && t.c.aca('stocking'); i++) turn(t, 1);
  assert.equal(t.c.aca('stocking'), null, 'かならず終わる');
  assert.equal(st2.taken, st2.max);
  assert.equal(ev.at(-1).why, 'done');
  // 足の指がつまんでいるオーブは、包めない（その逆も）
  const toe = girl(t, 'toeGymnast', 1, 0);
  t.c.toePickStart(toe);
  assert.equal(t.c.stockingStart(e), null, '足の指がつまんでいるオーブは、包めない');
  t.c.acaEnd('toePick', 'snap');
  t.c.stockingStart(e);
  assert.equal(t.c.toePickStart(toe), null, 'ストッキングの中のオーブは、つまめない');
  // 誘い：受けると、すぐ 1 回絞る。断ると、何も失わない
  const k0 = t.c.aca('stocking').taken;
  ACADEMY_KITS.stockingHonor.choice.call(t.c, e, 'shAsk', 'accept');
  assert.equal(t.c.aca('stocking').taken, k0 + 1);
  const n1 = ownedHeroNodes(t.save.persistent).length;
  ACADEMY_KITS.stockingHonor.choice.call(t.c, e, 'shAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'twirl');
  assert.equal(ownedHeroNodes(t.save.persistent).length, n1);
  kill(t, e);
  assert.equal(t.c.aca('stocking'), null, '倒すと、ほどける');
  // ノードが無ければ、包めない
  const u = setup({ web: false });
  const g = girl(u, 'stockingHonor', 2, 0);
  assert.equal(ownedHeroNodes(u.save.persistent).length, 0);
  assert.equal(u.c.stockingStart(g), null);
}

// ---- でこぴんの陸上部：となりで、1 ターンに 1 回。レベルとウェブを交互に。bigEvery 回目は本気（ノードの雫も）。flickMax 回で終わる ----
{
  const t = setup();
  const e = girl(t, 'flickRunner', 1, 0);
  const C = live(t, 'flickRunner');
  const ev = listen(t.c, 'flick');
  const s0 = spillsOf(t);
  ACADEMY_KITS.flickRunner.skillHit.call(t.c, e, { skillId: 'frFlick' });
  const st = t.c.aca('flick');
  assert.ok(st && st.by === e.id && st.n === 1, '指を引きしぼって、すぐ 1 回');
  assert.deepEqual(phases(ev).slice(0, 2), ['aim', 'flick']);
  assert.ok(spillsOf(t) > s0, '弾かれて、雫が飛ぶ');
  turn(t, 1);
  assert.equal(st.n, 2, '1 ターンに 1 回');
  const flicks = () => ev.filter((x) => x.phase === 'flick');
  assert.notEqual(flicks()[0].which, flicks()[1].which, 'レベルとウェブを、交互に');
  turn(t, 1);
  assert.equal(flicks()[C.bigEvery - 1].big, true, `${C.bigEvery} 回目は、本気のでこぴん`);
  assert.equal(flicks()[0].big, false);
  // となりにいないと、届かない。waitTurns ターンで、あきらめる
  const n = st.n;
  e.moveTo(t.hero.tx + 2, t.hero.ty);
  turn(t, C.waitTurns);
  assert.equal(st.n, n, '離れていると、弾かれない');
  assert.ok(t.c.aca('flick'));
  turn(t, 1);
  assert.equal(t.c.aca('flick'), null, '離れたままなら、あきらめる');
  assert.equal(ev.at(-1).why, 'away');
  // flickMax 回で終わる。しなりは 3 段まで
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  t.c.flickStart(e);
  const st2 = t.c.aca('flick');
  for (let i = 0; i < 40 && t.c.aca('flick'); i++) turn(t, 1);
  assert.equal(t.c.aca('flick'), null, 'かならず終わる');
  assert.equal(st2.n, st2.max);
  assert.equal(st2.stage, 3);
  assert.equal(ev.at(-1).why, 'done');
  // その場かぎりの でこぴん（ねらっていなくても、こぼれる）・誘い
  t.exp.turnCount += 10;
  const fx1 = heroExp(t);
  const r = t.c.flickOnce(e);
  assert.ok(r.made >= 1 && ev.at(-1).solo === true);
  assert.ok(heroExp(t) < fx1);
  assert.equal(t.c.aca('flick'), null);
  ACADEMY_KITS.flickRunner.choice.call(t.c, e, 'frAsk', 'accept');
  assert.equal(ev.at(-1).big, true, '受けると、本気のでこぴん');
  ACADEMY_KITS.flickRunner.choice.call(t.c, e, 'frAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'open');
  // ほかの子が押さえているオーブは、弾かない
  const w = girl(t, 'cleavageWitch', 0, 2);
  t.c.cleavageSink(w, 1);
  t.c.flickStart(e);
  for (let i = 0; i < 3; i++) turn(t, 1);
  assert.ok(ev.filter((x) => x.phase === 'flick').slice(-3).every((x) => x.which === 'web'), '谷間に沈んだレベルのオーブは、弾かない（ウェブだけ）');
  kill(t, e);
  assert.equal(t.c.aca('flick'), null, '倒すと、止まる');
}

// ================= 3 回目の 6 人（2026-12-19） =================

// ---- ファンサの軽音部アイドル：見えていれば fanEvery ターンに 1 回。経験値が、その場で彼女へ。推し度がたまるほど多い。見えなければ、冷めて終わる ----
{
  const t = setup();
  const e = girl(t, 'fanserviceIdol', 3, 0);
  const C = live(t, 'fanserviceIdol');
  const ev = listen(t.c, 'fanService');
  const x0 = heroExp(t);
  const g0 = girlExp(e);
  ACADEMY_KITS.fanserviceIdol.skillHit.call(t.c, e, { skillId: 'fiCall' });
  const st = t.c.aca('fanService');
  assert.ok(st && st.by === e.id && st.oshi === 1 && st.n === 1, '始めに、ファンサを 1 回（推し度 1）');
  assert.deepEqual(phases(ev).slice(0, 2), ['on', 'fan']);
  assert.ok(heroExp(t) < x0, '経験値が、ハートになって吸い寄せられる');
  assert.ok(girlExp(e) > g0, 'その場で、彼女へ');
  // fanEvery ターンに 1 回。ハートの手 → 手招き → 指さし
  turn(t, C.fanEvery - 1);
  assert.equal(st.n, 1, 'まだ');
  turn(t, 1);
  assert.equal(st.n, 2, `${C.fanEvery} ターンに 1 回`);
  turn(t, C.fanEvery);
  assert.deepEqual(ev.filter((x) => x.phase === 'fan').slice(0, 3).map((x) => x.kind), ['heart', 'beckon', 'point']);
  assert.equal(st.oshi, 3, 'ファンサのたびに、推し度 +1');
  // 推し度がたまるほど、多い
  const amount = (oshi) => { const u = setup(); const g = girl(u, 'fanserviceIdol', 3, 0); u.c.fanServiceStart(g); u.c.aca('fanService').oshi = oshi; return u.c.fanService(g, { kind: 'heart' }); };
  assert.ok(amount(4) > amount(0), '推し度が高いほど、吸い寄せる量が多い');
  // ガチ恋：手招きで、ハートが 2 列
  st.oshi = st.max;
  t.c.fanService(e, { kind: 'beckon' });
  assert.equal(ev.at(-1).rows, 2, 'ガチ恋の手招きは、2 列');
  t.c.fanService(e, { kind: 'heart' });
  assert.equal(ev.at(-1).rows, 1);
  // 拘束のあいだは、ファンサしない
  const n = st.n;
  t.c.bound = { binders: [], edge: false };
  turn(t, C.fanEvery * 2);
  assert.equal(st.n, n, '拘束のあいだは、ファンサしない');
  t.c.bound = null;
  // 見えない所：届かない。冷めていって、0 で終わる
  t.exp.map.isVisible = () => false;
  const x1 = heroExp(t);
  for (let i = 0; i < 120 && t.c.aca('fanService'); i++) turn(t, 1);
  assert.equal(t.c.aca('fanService'), null, '見えない所にいれば、冷めきって終わる');
  assert.equal(st.n, n, '見えなければ、ファンサは届かない');
  assert.equal(heroExp(t), x1);
  assert.ok(phases(ev).includes('cool'));
  assert.equal(ev.at(-1).why, 'unseen');
  t.exp.map.isVisible = () => true;
  // 誘い：受けると、推し度 +askOshi。断ると、何も失わない
  t.c.fanServiceStart(e);
  const o0 = t.c.aca('fanService').oshi;
  ACADEMY_KITS.fanserviceIdol.choice.call(t.c, e, 'fiAsk', 'accept');
  assert.equal(t.c.aca('fanService').oshi, Math.min(C.oshiMax, o0 + C.askOshi));
  const x2 = heroExp(t);
  ACADEMY_KITS.fanserviceIdol.choice.call(t.c, e, 'fiAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'wink');
  assert.equal(heroExp(t), x2, '断っても、何も失わない');
  // アンコール：すぐ bigFans 回
  const n1 = t.c.aca('fanService').n;
  ACADEMY_KITS.fanserviceIdol.skillHit.call(t.c, e, { skillId: 'fiBig' });
  assert.equal(t.c.aca('fanService').n, n1 + C.bigFans);
  // ほかのアイドルは、重ねない
  const e2 = girl(t, 'fanserviceIdol', 0, 3);
  assert.equal(t.c.fanServiceStart(e2), null);
  const a = [{ skillId: 'fiCall', weight: 1 }];
  ACADEMY_KITS.fanserviceIdol.weights.call(t.c, e2, a, 3);
  assert.equal(a[0].weight, 0);
  kill(t, e);
  assert.equal(t.c.aca('fanService'), null, '倒すと、ぜんぶ冷める');
  assert.equal(ev.at(-1).why, 'killed');
}

// ---- のしかかりの化学部長：濃さの管をはさんで、ターンごとに 1 段。段が進むほど、強くこすられて濃くなる。雫はこぼれない。離れれば、抜け出せる ----
{
  const t = setup();
  const e = girl(t, 'pressChemist', 1, 0);
  const C = live(t, 'pressChemist');
  const ev = listen(t.c, 'bustPress');
  const s0 = spillsOf(t);
  const px0 = heroExp(t);
  t.run.expDensity = 0;
  ACADEMY_KITS.pressChemist.skillHit.call(t.c, e, { skillId: 'pcPress' });
  const st = t.c.aca('bustPress');
  assert.ok(st && st.by === e.id && st.stage === 0 && st.max === C.stages, '胸が、濃さの管をはさむ');
  assert.equal(ev[0].phase, 'on');
  assert.equal(t.run.expDensity, 0, 'はさんだだけでは、濃くならない');
  turn(t, 1);
  assert.equal(st.stage, 1, 'ターンごとに、1 段');
  const d1 = t.run.expDensity;
  assert.ok(d1 > 0, 'こすられて、濃くなる');
  turn(t, 1);
  assert.ok(t.run.expDensity - d1 > d1, '段が進むほど、濃くなる');
  assert.equal(spillsOf(t), s0, '雫は、こぼれない（2026-12-20：管をこする技に）');
  assert.equal(heroExp(t), px0, '経験値は、減らない');
  // 離れると、持ち上がる
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('bustPress'), null, '離れると、抜け出せる');
  assert.equal(ev.at(-1).why, 'away');
  // stages 段で、しごききって、持ち上がる
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  t.c.bustPressStart(e);
  const st2 = t.c.aca('bustPress');
  for (let i = 0; i < 20 && t.c.aca('bustPress'); i++) turn(t, 1);
  assert.equal(t.c.aca('bustPress'), null, 'かならず終わる');
  assert.equal(st2.stage, st2.max);
  const last = ev.filter((x) => x.phase === 'stage').at(-1);
  assert.ok(last.final && last.gain > C.pressDensity * st2.max, '最後の段は、しごききる（濃さ ×finalMul）');
  assert.equal(ev.at(-1).why, 'done');
  // 押しきったあとは、しばらく乗せない
  const a = [{ skillId: 'pcPress', weight: 1 }];
  ACADEMY_KITS.pressChemist.weights.call(t.c, e, a, 1);
  assert.equal(a[0].weight, 0, '押しきったあとは、すぐには乗せない');
  t.exp.turnCount += C.pressEvery;
  a[0].weight = 1;
  ACADEMY_KITS.pressChemist.weights.call(t.c, e, a, 1);
  assert.ok(a[0].weight > 1, '間があけば、また乗せる');
  // 最大荷重：すぐ bigStages 段。誘い：受けると 1 段、断ると、何も失わない
  ACADEMY_KITS.pressChemist.skillHit.call(t.c, e, { skillId: 'pcBig' });
  assert.equal(t.c.aca('bustPress').stage, C.bigStages);
  const u = setup();
  const g = girl(u, 'pressChemist', 1, 0);
  const uev = listen(u.c, 'bustPress');
  ACADEMY_KITS.pressChemist.choice.call(u.c, g, 'pcAsk', 'accept');
  assert.equal(u.c.aca('bustPress').stage, 1, '受けると、すぐ 1 段');
  const ud = u.run.expDensity;
  ACADEMY_KITS.pressChemist.choice.call(u.c, g, 'pcAsk', 'resist');
  assert.equal(uev.at(-1).phase, 'tease');
  assert.equal(u.run.expDensity, ud, '断っても、濃くならない');
  // オーブを、ほかの子が押さえているときは、乗せられない（その逆も）
  kill(u, g);
  assert.equal(u.c.aca('bustPress'), null, '倒すと、どく');
  const w = girl(u, 'cleavageWitch', 0, 2);
  u.c.cleavageSink(w, 1);
  const g2 = girl(u, 'pressChemist', 1, 1);
  assert.equal(u.c.bustPressStart(g2), null, '谷間に沈んだオーブの上には、乗せられない');
  u.c.acaEnd('cleavage', 'done');
  assert.ok(u.c.bustPressStart(g2));
  assert.equal(u.c.cleavageSink(w, 1), null, '胸が乗っているオーブは、沈められない');
  const toe = girl(u, 'toeGymnast', -1, 0);
  assert.equal(u.c.toePickStart(toe), null, '胸が乗っているオーブは、つまめない');
}

// ---- ぱふぱふのメイド喫茶：1 ターンに perTurn 回、左右交互。濃くなって、果てたときの吸われる量が増える。nodeEvery 回に 1 つ、ノードも溶けこむ ----
{
  const t = setup();
  const e = girl(t, 'pafuMaid', 1, 0);
  const other = girl(t, 'hipSwayDancer', 0, 3);
  const C = live(t, 'pafuMaid');
  const ev = listen(t.c, 'pafu');
  t.run.expDensity = 0;
  const web0 = t.c.climaxWebCount();
  ACADEMY_KITS.pafuMaid.skillHit.call(t.c, e, { skillId: 'paPafu' });
  const st = t.c.aca('pafu');
  assert.ok(st && st.by === e.id && st.active && st.left === C.pafuTurns && st.n === 0, 'ぱふぱふが始まる');
  assert.equal(ev[0].phase, 'on');
  turn(t, 1);
  assert.equal(st.n, C.perTurn, `1 ターンに ${C.perTurn} 回`);
  const pf = () => ev.filter((x) => x.phase === 'pafu');
  assert.notEqual(pf()[0].which, pf()[1].which, '左右交互');
  assert.equal(t.run.expDensity, C.perTurn * C.pafuDensity, 'そのたびに、濃くなる');
  turn(t, Math.ceil(C.nodeEvery / C.perTurn) - 1);
  assert.equal(st.melt, 1, `${C.nodeEvery} 回で、ノードが 1 つ溶けこむ`);
  assert.equal(t.c.climaxWebCount(), web0 + 1, '溶けこんだノードは、絶頂で吸われるぶんに上乗せ');
  assert.ok(phases(ev).includes('fast'), '続けるほど、速くなる');
  // 果てた：×（1 + 回数 × pafuMul）・収穫も溶けたウェブも、ぜんぶ彼女へ（離れていても）
  const pool = { start: 30, mul: 2, webN: 1 };
  t.c.climaxPool = pool;
  t.c.academyClimaxOpen(pool);
  const want = 1 + Math.min(C.mulCap, st.n * C.pafuMul);
  assert.ok(Math.abs(pool.mul - 2 * want) < 1e-9, `吸われる量 ×${want.toFixed(2)}`);
  assert.equal(pool.harvester, e);
  assert.equal(pool.nodeTaker, e);
  assert.ok(phases(ev).includes('harvest'));
  const g0 = girlExp(e);
  t.c.gainDrainExperience(other, 50);
  assert.ok(girlExp(e) > g0, 'ほかの子が吸ったぶんも、彼女へ');
  t.c.academyClimaxEnd();
  assert.equal(t.c.aca('pafu'), null, '果てたら、溶けこんだぶんは空になる');
  assert.equal(ev.at(-1).why, 'harvest');
  assert.equal(t.c.climaxWebCount(), web0);
  t.c.climaxPool = null;
  // pafuTurns ターンで、やめる。溶けこんだぶんは、keepTurns ターン残って、元に戻る
  t.c.pafuStart(e);
  const st2 = t.c.aca('pafu');
  turn(t, C.pafuTurns);
  assert.equal(st2.n, C.pafuTurns * C.perTurn);
  assert.ok(st2.melt <= C.nodeMax && st2.melt >= 1);
  turn(t, 1);
  assert.equal(st2.active, false, `${C.pafuTurns} ターンで、やめる`);
  assert.equal(ev.at(-1).phase, 'stop');
  assert.ok(t.c.aca('pafu'), 'やめても、溶けこんだぶんは残る');
  const mulKeep = ACADEMY_MECHS.pafu.climaxMul.call(t.c, st2);
  assert.ok(mulKeep > 1 && mulKeep <= 1 + C.mulCap + 1e-9, '上限まで');
  // やめたあとは、オーブを押さえていない（ほかの子が、さわれる）
  const w = girl(t, 'cleavageWitch', 0, 2);
  assert.ok(t.c.cleavageSink(w, 1), 'やめたあとは、谷間に沈められる');
  assert.equal(t.c.pafuStart(e), null, '谷間に沈んでいるあいだは、ぱふぱふを始めなおせない');
  t.c.acaEnd('cleavage', 'done');
  const n2 = st2.n;
  turn(t, C.keepTurns - 1);
  assert.ok(t.c.aca('pafu'));
  turn(t, 1);
  assert.equal(t.c.aca('pafu'), null, `${C.keepTurns} ターン果てずにいれば、元に戻る`);
  assert.equal(ev.at(-1).why, 'fade');
  assert.equal(st2.n, n2, 'やめたあとは、ぱふぱふしない');
  // 離れると、やめる
  t.c.pafuStart(e);
  turn(t, 1);
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('pafu').active, false, '離れると、やめる');
  // 戻ってきて、また始めると、続きから
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  const n3 = t.c.aca('pafu').n;
  assert.equal(t.c.pafuStart(e), t.c.aca('pafu'));
  assert.equal(t.c.aca('pafu').active, true);
  assert.equal(t.c.aca('pafu').n, n3, '続きから（回数は、そのまま）');
  // 誘い：受けると、すぐ askPafu 回。断ると、何も失わない。特製ぱふぱふ：bigPafu 回
  ACADEMY_KITS.pafuMaid.choice.call(t.c, e, 'paAsk', 'accept');
  assert.equal(t.c.aca('pafu').n, n3 + C.askPafu);
  const d1 = t.run.expDensity;
  ACADEMY_KITS.pafuMaid.choice.call(t.c, e, 'paAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'pout');
  assert.equal(t.run.expDensity, d1);
  ACADEMY_KITS.pafuMaid.skillHit.call(t.c, e, { skillId: 'paBig' });
  assert.equal(t.c.aca('pafu').n, n3 + C.askPafu + C.bigPafu);
  kill(t, e);
  assert.equal(t.c.aca('pafu'), null, '倒すと、元に戻る');
  assert.equal(ev.at(-1).why, 'killed');
}

// ---- 太ももの古文教師：はさんで、pinchEvery ターンに 1 回、きゅっ。ノード 1 つと、経験値。pinchMax 回で開く。離れれば、抜け出せる ----
{
  const t = setup();
  const e = girl(t, 'thighSensei', 1, 0);
  const C = live(t, 'thighSensei');
  const ev = listen(t.c, 'thighPinch');
  const n0 = ownedHeroNodes(t.save.persistent).length;
  const x0 = heroExp(t);
  ACADEMY_KITS.thighSensei.skillHit.call(t.c, e, { skillId: 'tsPinch' });
  const st = t.c.aca('thighPinch');
  assert.ok(st && st.by === e.id && st.n === 0 && st.max === C.pinchMax, '2 つのオーブを、太もものあいだに');
  assert.equal(ev[0].phase, 'on');
  assert.equal(ownedHeroNodes(t.save.persistent).length, n0, 'はさんだだけでは、取られない');
  turn(t, C.pinchEvery - 1);
  if (C.pinchEvery > 1) assert.equal(ev.at(-1).phase, 'hold');
  const g0 = girlExp(e);
  turn(t, 1);
  assert.equal(st.n, 1, `${C.pinchEvery} ターンに 1 回、きゅっ`);
  assert.ok(ownedHeroNodes(t.save.persistent).length <= n0 - 1, 'ノードが 1 つ、彼女のものに（その先のノードも、いっしょに閉じる）');
  assert.equal(st.nodes, 1);
  assert.ok(heroExp(t) < x0, '経験値が、ひとすじ');
  assert.ok(girlExp(e) > g0, 'その場で、彼女へ');
  assert.ok(ev.some((x) => x.phase === 'squeeze' && x.node && x.lost > 0));
  // 離れると、ひざを開く
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('thighPinch'), null, '離れると、抜け出せる');
  assert.equal(ev.at(-1).why, 'away');
  // pinchMax 回で、開く
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  t.c.thighPinchStart(e);
  const st2 = t.c.aca('thighPinch');
  for (let i = 0; i < 30 && t.c.aca('thighPinch'); i++) turn(t, 1);
  assert.equal(t.c.aca('thighPinch'), null, 'かならず終わる');
  assert.equal(st2.n, st2.max);
  assert.equal(ev.at(-1).why, 'done');
  // 誘い：受けると、すぐ 1 回閉じて、もう askExtra 回ぶんのびる。断ると、何も失わない
  t.c.thighPinchStart(e);
  ACADEMY_KITS.thighSensei.choice.call(t.c, e, 'tsAsk', 'accept');
  const st3 = t.c.aca('thighPinch');
  assert.equal(st3.n, 1);
  assert.equal(st3.max, C.pinchMax + C.askExtra);
  const n1 = ownedHeroNodes(t.save.persistent).length;
  const x1 = heroExp(t);
  ACADEMY_KITS.thighSensei.choice.call(t.c, e, 'tsAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'tease');
  assert.equal(ownedHeroNodes(t.save.persistent).length, n1);
  assert.equal(heroExp(t), x1, '断っても、何も失わない');
  // 太ももの手習い：すぐ 1 回
  ACADEMY_KITS.thighSensei.skillHit.call(t.c, e, { skillId: 'tsBig' });
  assert.equal(st3.n, 2);
  // ほかの子が押さえているオーブは、はさめない（その逆も）
  const p = girl(t, 'pressChemist', 0, 1);
  assert.equal(t.c.bustPressStart(p), null, '太もものあいだのオーブには、乗せられない');
  kill(t, e);
  assert.equal(t.c.aca('thighPinch'), null, '倒すと、ひざが開く');
  assert.ok(t.c.bustPressStart(p));
  const e2 = girl(t, 'thighSensei', -1, 0);
  assert.equal(t.c.thighPinchStart(e2), null, '胸が乗っているオーブは、はさめない');
  // ノードが無くても、はさめる（経験値だけ）
  const u = setup({ web: false });
  const g = girl(u, 'thighSensei', 1, 0);
  u.c.thighPinchStart(g);
  const r = u.c.thighPinchSqueeze(g);
  assert.equal(r.node, false);
  assert.ok(r.lost > 0);
}

// ---- 心音の図書委員：syncTurns ターンで重なる。重なっているあいだ、ひと打ちごとに経験値。堕ち度が高いほど多い。見えなければ、外れる ----
{
  const t = setup();
  const e = girl(t, 'heartbeatLibrarian', 3, 0);
  const C = live(t, 'heartbeatLibrarian');
  const ev = listen(t.c, 'heartbeat');
  const x0 = heroExp(t);
  ACADEMY_KITS.heartbeatLibrarian.skillHit.call(t.c, e, { skillId: 'hlBeat' });
  const st = t.c.aca('heartbeat');
  assert.ok(st && st.by === e.id && !st.synced && st.left === C.beatTurns, '彼女の鼓動が、聴こえはじめる');
  assert.equal(ev[0].phase, 'on');
  turn(t, C.syncTurns - 1);
  assert.equal(st.synced, false, 'まだ重ならない');
  assert.equal(heroExp(t), x0, '重なるまでは、くみ出されない');
  turn(t, 1);
  assert.equal(st.synced, true, `${C.syncTurns} ターンで、重なる`);
  assert.ok(phases(ev).includes('synced'));
  const g0 = girlExp(e);
  turn(t, 1);
  assert.equal(st.beats, 1, '重なっているあいだ、1 ターンに ひと打ち');
  assert.ok(heroExp(t) < x0, 'ひと打ちで、経験値がくみ出される');
  assert.ok(girlExp(e) > g0, 'その場で、彼女の胸へ');
  // 見えない所：ずれていく。driftTurns ターンで外れる。戻れば、また重なる
  t.exp.map.isVisible = () => false;
  const b = st.beats;
  turn(t, C.driftTurns - 1);
  assert.ok(t.c.aca('heartbeat'), 'まだ外れない');
  assert.equal(ev.at(-1).phase, 'drift');
  assert.equal(st.beats, b, 'ずれているあいだは、くみ出されない');
  t.exp.map.isVisible = () => true;
  turn(t, 1);
  assert.equal(st.drift, 0, '見える所へ戻れば、ずれは戻る');
  assert.ok(phases(ev).includes('back'));
  t.exp.map.isVisible = () => false;
  turn(t, C.driftTurns);
  assert.equal(t.c.aca('heartbeat'), null, `見えない所に ${C.driftTurns} ターンいれば、外れる`);
  assert.equal(ev.at(-1).why, 'unseen');
  t.exp.map.isVisible = () => true;
  // beatTurns ターンで、離れる
  t.c.heartbeatStart(e, { instant: true });
  const st2 = t.c.aca('heartbeat');
  assert.equal(st2.synced, true);
  for (let i = 0; i < 30 && t.c.aca('heartbeat'); i++) turn(t, 1);
  assert.equal(t.c.aca('heartbeat'), null, 'かならず終わる');
  assert.equal(st2.beats, C.beatTurns);
  assert.equal(ev.at(-1).why, 'done');
  // 堕ち度が高いほど、ひと打ちが多い
  const beat = (fall) => {
    const u = setup();
    u.save.persistent.runFall = fall;
    const g = girl(u, 'heartbeatLibrarian', 2, 0);
    return u.c.heartbeatBeat(g);
  };
  assert.ok(beat(5) > beat(0), '堕ち度が高いほど、くむ量が多い');
  // 誘い：受けると、すぐ重なって、askTurns ターンのびる。断ると、何も失わない
  ACADEMY_KITS.heartbeatLibrarian.choice.call(t.c, e, 'hlAsk', 'accept');
  const st3 = t.c.aca('heartbeat');
  assert.ok(st3.synced && st3.left === C.beatTurns + C.askTurns);
  const x1 = heroExp(t);
  ACADEMY_KITS.heartbeatLibrarian.choice.call(t.c, e, 'hlAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'hide');
  assert.equal(heroExp(t), x1);
  // 閉館まで：ふた打ちぶん。ニットの抱きしめ：すぐ重なる
  const b3 = st3.beats;
  ACADEMY_KITS.heartbeatLibrarian.skillHit.call(t.c, e, { skillId: 'hlBig' });
  assert.equal(st3.beats, b3 + C.bigBeats);
  kill(t, e);
  assert.equal(t.c.aca('heartbeat'), null, '倒すと、すぐ外れる');
  assert.equal(ev.at(-1).why, 'killed');
  const e2 = girl(t, 'heartbeatLibrarian', 1, 0);
  ACADEMY_KITS.heartbeatLibrarian.skillHit.call(t.c, e2, { skillId: 'hlKnit' });
  assert.equal(t.c.aca('heartbeat').synced, true, 'ニットの抱きしめ：鼓動が、すぐ重なる');
  // 拘束のあいだは、くみ出さない（重なったまま、待つ）
  const b4 = t.c.aca('heartbeat').beats;
  t.c.bound = { binders: [], edge: false };
  turn(t, 3);
  assert.equal(t.c.aca('heartbeat').beats, b4);
  t.c.bound = null;
}

// ---- 糸引きの数学教師：つまんで、stringEvery ターンで のびきって、すする。濃いほど多い。snapR マス離れると、切れる ----
{
  const t = setup();
  const e = girl(t, 'stringSensei', 1, 0);
  const C = live(t, 'stringSensei');
  const ev = listen(t.c, 'stringPull');
  t.run.expDensity = 0;
  const x0 = heroExp(t);
  ACADEMY_KITS.stringSensei.skillHit.call(t.c, e, { skillId: 'ssString' });
  const st = t.c.aca('stringPull');
  assert.ok(st && st.by === e.id && st.left === C.pullTurns && st.n === 0, '指先が、管の先をつまむ');
  assert.equal(ev[0].phase, 'pinch');
  assert.equal(t.run.expDensity, C.slurpDensity, 'つままれて、濃くなる');
  assert.equal(heroExp(t), x0, 'つまんだだけでは、取られない');
  turn(t, C.stringEvery - 1);
  if (C.stringEvery > 1) assert.equal(ev.at(-1).phase, 'stretch');
  assert.equal(st.n, 0);
  const g0 = girlExp(e);
  turn(t, 1);
  assert.equal(st.n, 1, `${C.stringEvery} ターンで のびきって、すする`);
  assert.ok(heroExp(t) < x0, '経験値を、すすられる');
  assert.ok(girlExp(e) > g0, 'その場で、彼女へ');
  const sl = () => ev.filter((x) => x.phase === 'slurp');
  assert.ok(sl()[0].len > 0 && sl()[0].longer === false, '糸の長さ（cm）');
  // 2 マスなら、まだ のびる。snapR マス離れると、切れる（のびていたぶんは、取られない）
  e.moveTo(t.hero.tx + C.snapR - 1, t.hero.ty);
  turn(t, 1);
  assert.ok(t.c.aca('stringPull') && st.t === 1, '少し離れても、糸は のびる');
  const x1 = heroExp(t);
  e.moveTo(t.hero.tx + C.snapR, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('stringPull'), null, `${C.snapR} マス離れると、切れる`);
  assert.equal(heroExp(t), x1, 'のびていたぶんは、取られない');
  assert.ok(phases(ev).includes('snap'));
  assert.equal(ev.at(-1).why, 'snap');
  // pullTurns ターンで、手袋をはめなおす。3 本目からは、前より長い
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  t.c.stringPullStart(e);
  const st2 = t.c.aca('stringPull');
  const k0 = sl().length;
  for (let i = 0; i < 40 && t.c.aca('stringPull'); i++) turn(t, 1);
  assert.equal(t.c.aca('stringPull'), null, 'かならず終わる');
  assert.equal(st2.n, Math.floor(C.pullTurns / C.stringEvery));
  assert.equal(ev.at(-1).why, 'done');
  const mine = sl().slice(k0);
  for (let i = 2; i < mine.length; i++) { assert.equal(mine[i].longer, true); assert.ok(mine[i].len > mine[i - 1].len, '3 本目からは、前より長い'); }
  // 濃いほど、多い
  const one = (density) => { const u = setup(); const g = girl(u, 'stringSensei', 1, 0); u.c.stringPullStart(g); u.run.expDensity = density; return u.c.stringPullSlurp(g); };
  assert.ok(one(400) > one(0), '濃いほど、糸が太くて多い');
  // 誘い：受けると、太い糸を 1 本。断ると、何も失わない。特別授業：すぐ 1 本
  const thin = withRandom(0.5, () => { const u = setup(); const g = girl(u, 'stringSensei', 1, 0); u.run.expDensity = 0; return u.c.stringPullSlurp(g); });
  const thick = withRandom(0.5, () => { const u = setup(); const g = girl(u, 'stringSensei', 1, 0); u.run.expDensity = 0; const x = heroExp(u); ACADEMY_KITS.stringSensei.choice.call(u.c, g, 'ssAsk', 'accept'); return x - heroExp(u); });
  assert.ok(thick > thin, `受けると、太い糸（${thin} → ${thick}）`);
  const x2 = heroExp(t);
  ACADEMY_KITS.stringSensei.choice.call(t.c, e, 'ssAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'shh');
  assert.equal(heroExp(t), x2);
  assert.equal(t.c.aca('stringPull'), null, '断っても、つままれない');
  ACADEMY_KITS.stringSensei.skillHit.call(t.c, e, { skillId: 'ssBig' });
  assert.equal(t.c.aca('stringPull').n, 1, '特別授業：すぐ 1 本');
  kill(t, e);
  assert.equal(t.c.aca('stringPull'), null, '倒すと、手袋をはめなおす');
  assert.equal(ev.at(-1).why, 'killed');
}

// =====================================================================
// 4 回目の 5 人（2026-12-19）
// =====================================================================
// ---- 胸の天秤の生徒会長【ボス】（2026-12-20：レベルが重ければ、管をしごき上げられて濃くなる。レベルは取られない）：seizeEvery ターンごとに、重いほうを没収。締めつけが強くなる。seizeMax 回でおろす。見えなければ量れない。ボスは、体力が半分で本気 ----
{
  assert.equal(ACADEMY_BOSS, 'bustPresident');
  assert.equal(ENEMIES_BY_ID.bustPresident.boss, true, '生徒会長は、ボス');
  const t = setup();
  const e = girl(t, 'bustPresident', 3, 0);
  const C = live(t, 'bustPresident');
  const ev = listen(t.c, 'scale');
  ACADEMY_KITS.bustPresident.skillHit.call(t.c, e, { skillId: 'bpScale' });
  const st = t.c.aca('scale');
  assert.ok(st && st.by === e.id && st.n === 0 && st.max === C.seizeMax && st.every === C.seizeEvery, '天秤に乗る');
  assert.equal(ev[0].phase, 'on');
  assert.ok(['level', 'web', 'even'].includes(ev[0].heavy));
  // レベルのほうが重い（ノードを半分にして量る）
  st.lv0 = t.c.hs.level;
  st.web0 = ownedHeroNodes(t.c.p).length * 2;
  turn(t, 1);
  assert.equal(ev.at(-1).phase, 'weigh');
  assert.equal(ev.at(-1).heavy, 'level', 'レベルのほうが重い');
  assert.ok(ev.at(-1).tilt > 0);
  const x0 = heroExp(t);
  const d0 = t.run.expDensity;
  const n0 = ownedHeroNodes(t.c.p).length;
  turn(t, C.seizeEvery - 1);
  assert.equal(st.n, 1, `${C.seizeEvery} ターンで、没収`);
  const s1 = ev.filter((x) => x.phase === 'seize').at(-1);
  assert.equal(s1.heavy, 'level');
  assert.ok(t.run.expDensity > d0 && s1.gain > 0, 'レベルが重い：管をしごき上げられて、濃くなる');
  assert.equal(heroExp(t), x0, 'レベルは、取られない');
  assert.equal(ownedHeroNodes(t.c.p).length, n0, 'ウェブは、取られない');
  assert.equal(st.tight, 1, '没収のたびに、締めつけが強くなる');
  // ウェブのほうが重い
  st.lv0 = t.c.hs.level * 2;
  st.web0 = ownedHeroNodes(t.c.p).length;
  const x1 = heroExp(t);
  const d1 = t.run.expDensity;
  turn(t, C.seizeEvery);
  const s2 = ev.filter((x) => x.phase === 'seize').at(-1);
  assert.equal(s2.heavy, 'web');
  assert.equal(s2.node, true, '重いほうのウェブから、ノードが彼女へ');
  assert.ok(ownedHeroNodes(t.c.p).length < n0);
  assert.equal(heroExp(t), x1, 'レベルは、取られない');
  assert.equal(t.run.expDensity, d1, 'ウェブが重いときは、濃くならない');
  // 釣り合っている：両方から、少しずつ
  st.lv0 = t.c.hs.level;
  st.web0 = ownedHeroNodes(t.c.p).length;
  const x2 = t.run.expDensity;
  const n2 = ownedHeroNodes(t.c.p).length;
  turn(t, C.seizeEvery);
  const s3 = ev.filter((x) => x.phase === 'seize').at(-1);
  assert.equal(s3.heavy, 'even');
  assert.ok(t.run.expDensity > x2 && ownedHeroNodes(t.c.p).length < n2, '釣り合っていれば、両方から（少し濃くなって、ノードも）');
  // seizeMax 回で、おろす
  assert.equal(st.n, st.max);   // 上限は、乗せたときの数（ノードを吸って彼女のウェブが育つと、次からの上限が増える）
  assert.equal(t.c.aca('scale'), null, `${st.max} 回で、おろす`);
  assert.equal(ev.at(-1).why, 'done');
  // 締めつけが強いほど、濃くなる
  {
    const a = setup();
    const ea = girl(a, 'bustPresident', 2, 0);
    const sa = a.c.scaleStart(ea);
    const r0 = a.c.scaleSeize(ea, { force: 'level', extra: true });
    sa.tight = C.tightMax;
    const r1 = a.c.scaleSeize(ea, { force: 'level', extra: true });
    assert.ok(r1.gain > r0.gain, '締めつけが強いほど、多い');
    assert.equal(sa.n, 0, '誘いの没収は、回数に数えない');
  }
  // 見えない所では、量れない。unseenTurns ターンで、おろす
  t.c.scaleStart(e);
  const st2 = t.c.aca('scale');
  const vis = t.exp.map.isVisible;
  t.exp.map.isVisible = () => false;
  const x3 = t.run.expDensity;
  turn(t, 1);
  assert.equal(ev.at(-1).phase, 'pause', '見えないと、量れない');
  turn(t, C.unseenTurns - 2);
  assert.ok(t.c.aca('scale'));
  assert.equal(st2.n, 0);
  assert.equal(t.run.expDensity, x3, '見えないあいだは、没収されない');
  turn(t, 1);
  assert.equal(t.c.aca('scale'), null, `${C.unseenTurns} ターン見えなければ、おろす`);
  assert.equal(ev.at(-1).why, 'unseen');
  t.exp.map.isVisible = vis;
  // ボス：体力が半分を切ると本気（間隔が短い・おろさない）。見えない所へ行くか、倒せば終わる
  e.boss = true;
  t.c.scaleStart(e);
  const st3 = t.c.aca('scale');
  e.hp = Math.floor(e.maxHp / 2) - 1;
  turn(t, 1);
  assert.equal(st3.rage, true, '体力が半分を切ると、本気');
  assert.equal(st3.every, C.rageEvery);
  assert.ok(phases(ev).includes('rage'));
  turn(t, C.rageEvery * (C.seizeMax + 2));
  assert.ok(t.c.aca('scale') === st3 && st3.n > C.seizeMax, '本気のあいだは、おろさない');
  kill(t, e);
  assert.equal(t.c.aca('scale'), null, '倒すと、天秤は消える');
  assert.equal(ev.at(-1).why, 'killed');
  // ほかの子がオーブを押さえているあいだは、乗せられない。天秤のあいだは、ほかの子がさわれない
  const e2 = girl(t, 'bustPresident', 2, 1);
  const w = girl(t, 'cleavageWitch', 0, 2);
  assert.ok(t.c.cleavageSink(w, 1));
  assert.equal(t.c.scaleStart(e2), null, '谷間に沈んでいるあいだは、乗せられない');
  t.c.acaEnd('cleavage', 'done');
  assert.ok(t.c.scaleStart(e2));
  assert.ok(!t.c.cleavageSink(w, 1), '天秤に乗っているあいだは、谷間に沈められない');
  // 誘い：受けると、両方を 1 回ずつ。断ると、何も失わない。生徒会の決定：すぐ没収
  const x4 = t.run.expDensity;
  const n4 = ownedHeroNodes(t.c.p).length;
  ACADEMY_KITS.bustPresident.choice.call(t.c, e2, 'bpAsk', 'accept');
  assert.ok(t.run.expDensity > x4 && ownedHeroNodes(t.c.p).length < n4, '受けると、レベルのぶん（濃くなる）もウェブも');
  assert.equal(t.c.aca('scale').n, 0);
  const x5 = t.run.expDensity;
  const n5 = ownedHeroNodes(t.c.p).length;
  ACADEMY_KITS.bustPresident.choice.call(t.c, e2, 'bpAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'tease');
  assert.ok(t.run.expDensity === x5 && ownedHeroNodes(t.c.p).length === n5, '断っても、何も失わない');
  ACADEMY_KITS.bustPresident.skillHit.call(t.c, e2, { skillId: 'bpBig' });
  assert.equal(t.c.aca('scale').n, 1, '生徒会の決定で、すぐ没収');
  assert.ok(t.c.scaleTighten(e2));
  assert.equal(ev.at(-1).phase, 'tight');
}

// ---- ほぐし蹴りの水泳部：もまれるたびにハートが灯る。蹴られると、ぜんぶはじけて、そのぶん多くこぼれる。ハートは、ターンで消える ----
{
  const t = setup();
  const e = girl(t, 'kneadKickSwimmer', 1, 0);
  const C = live(t, 'kneadKickSwimmer');
  const ev = listen(t.c, 'loosen');
  assert.ok(t.c.kicker(e), '金的の使い手');
  assert.equal(KNEADERS.kneadKickSwimmer, 'swim');
  assert.ok(KNEAD_CHANCE.kneadKickSwimmer > B.knead.chance, 'もみほぐしが、出やすい');
  assert.ok(C.kickEvery < B.kick.cooldown, '金的の間隔が、短い');
  assert.equal(GIRL_KITS.kneadKickSwimmer.kickCooldown.call(t.c, e), C.kickEvery);
  // もみほぐし（技として）：いまのもみほぐしが始まって、ハートが 1 つ
  ACADEMY_KITS.kneadKickSwimmer.skillHit.call(t.c, e, { skillId: 'ksKnead' });
  assert.ok(t.c.knead && t.c.knead.by === e.id && t.c.knead.stacks === 1, 'もみほぐしが始まる');
  const st = t.c.aca('loosen');
  assert.ok(st && st.hearts === 1 && st.left === C.heartTurns, 'ほぐれのハートが、1 つ灯る');
  assert.equal(ev.at(-1).phase, 'add');
  // 重ねられる数が、ふつうより多い。ハートは heartMax まで
  for (let i = 0; i < B.knead.maxStacks + 3; i++) t.c.swimKnead(e);
  assert.equal(t.c.knead.stacks, B.knead.maxStacks + C.stackAdd, `もみほぐしを、${C.stackAdd} つ多く重ねられる`);
  assert.equal(st.hearts, C.heartMax, `ハートは ${C.heartMax} つまで`);
  // ほかの子のもみほぐしでは、灯らない
  {
    const a = setup();
    const o = a.exp.spawnEnemy(Object.keys(KNEADERS).find((id) => id !== 'kneadKickSwimmer' && ENEMIES_BY_ID[id]), a.hero.tx + 1, a.hero.ty, 30);
    a.c.kneadStart(o);
    assert.equal(a.c.aca('loosen'), null, 'ほかの子のもみほぐしでは、ハートは灯らない');
    assert.ok(a.c.knead.stacks <= B.knead.maxStacks);
  }
  // 蹴られる：ハートがぜんぶはじけて、そのぶん多くこぼれる。じんじんが長い。すぐまた、もみほぐしへ
  const plain = (() => {   // ハートなしの蹴り
    const a = setup();
    const ea = girl(a, 'kneadKickSwimmer', 1, 0);
    const x = heroExp(a);
    const r = a.c.swimKick(ea, 'up');
    return { lost: x - heroExp(a), nodes: r.nodes, ache: a.run.kickAche?.steps ?? 0 };
  })();
  const x0 = heroExp(t);
  const r = t.c.swimKick(e, 'up');
  assert.equal(t.c.aca('loosen'), null, '蹴られると、ハートは、ぜんぶはじける');
  assert.ok(phases(ev).includes('burst'));
  assert.equal(ev.filter((x) => x.phase === 'burst').at(-1).hearts, C.heartMax);
  assert.equal(ev.at(-1).why, 'burst');
  assert.ok(x0 - heroExp(t) > plain.lost, 'ハートのぶん、多くこぼれる');
  assert.ok(r.nodes >= plain.nodes, 'ノードの雫も、多い');
  assert.equal(t.run.kickAche?.steps ?? 0, plain.ache + C.acheAdd, `じんじんが、${C.acheAdd} 歩長い`);
  assert.equal(e.kneadAt, -Infinity, '蹴ったあとは、すぐまた、もみほぐしにもどる');
  // ハートは、heartTurns ターンで消える（もまれるたびに、数え直し）
  t.c.swimKnead(e);
  turn(t, C.heartTurns - 1);
  assert.ok(t.c.aca('loosen'));
  t.c.swimKnead(e);
  assert.equal(t.c.aca('loosen').left, C.heartTurns, 'もまれるたびに、数え直し');
  turn(t, C.heartTurns);
  assert.equal(t.c.aca('loosen'), null, `${C.heartTurns} ターンで、消える`);
  assert.equal(ev.at(-1).why, 'fade');
  // 倒すと消える
  t.c.swimKnead(e);
  kill(t, e);
  assert.equal(t.c.aca('loosen'), null, '倒すと、ハートは消える');
  assert.equal(ev.at(-1).why, 'killed');
  // 蹴り上げを、よけた：空振り
  const e2 = girl(t, 'kneadKickSwimmer', 1, 1);
  const whiff = [];
  t.c.on('kickWhiff', (x) => whiff.push(x));
  const x1 = heroExp(t);
  ACADEMY_KITS.kneadKickSwimmer.skillMiss.call(t.c, e2, 'ksKick', 3);
  assert.equal(whiff.length, 1);
  assert.equal(heroExp(t), x1, 'よければ、何もこぼれない');
  // ほぐし蹴り（得意技）：もんで、すぐ蹴る。誘い：受けると、ほぐし蹴り（堕ち度）。断ると、何も失わない
  const x2 = heroExp(t);
  ACADEMY_KITS.kneadKickSwimmer.skillHit.call(t.c, e2, { skillId: 'ksBig' });
  assert.ok(heroExp(t) < x2);
  assert.ok(ev.filter((x) => x.phase === 'burst').length >= 2, 'もんで灯ったハートが、すぐ、はじける');
  const x3 = heroExp(t);
  ACADEMY_KITS.kneadKickSwimmer.choice.call(t.c, e2, 'ksAsk', 'accept');
  assert.ok(heroExp(t) < x3, '受けると、ほぐし蹴り');
  const x4 = heroExp(t);
  ACADEMY_KITS.kneadKickSwimmer.choice.call(t.c, e2, 'ksAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'tease');
  assert.equal(heroExp(t), x4, '断っても、何も失わない');
}

// ---- 懐であたためる狐巫女：meltEvery ターンに 1 つ、ノードが溶ける（その場では取られない）。果てると、ぜんぶ彼女へ。離れれば、出る ----
{
  const t = setup();
  const e = girl(t, 'bosomMiko', 1, 0);
  const C = live(t, 'bosomMiko');
  const ev = listen(t.c, 'bosom');
  const web0 = t.c.climaxWebCount();
  const n0 = ownedHeroNodes(t.c.p).length;
  ACADEMY_KITS.bosomMiko.skillHit.call(t.c, e, { skillId: 'bmkBosom' });
  const st = t.c.aca('bosom');
  assert.ok(st && st.by === e.id && st.active && st.left === C.bosomTurns && st.melt === 0, '懐に入る');
  assert.equal(ev[0].phase, 'on');
  turn(t, C.meltEvery - 1);
  assert.equal(st.melt, 0);
  assert.ok(phases(ev).includes('warm') || C.meltEvery === 1);
  turn(t, 1);
  assert.equal(st.melt, 1, `${C.meltEvery} ターンで、ノードが 1 つ溶ける`);
  assert.ok(phases(ev).includes('melt'));
  assert.equal(ownedHeroNodes(t.c.p).length, n0, 'その場では、取られない');
  assert.equal(t.c.climaxWebCount(), web0 + 1, '溶けたノードは、絶頂で吸われるぶんに上乗せ');
  // 抱いているあいだは、ほかの子が、ウェブのオーブをさわれない（レベルのオーブは、さわれる）
  const s = girl(t, 'stockingHonor', 0, 1);
  assert.equal(t.c.stockingStart(s), null, '懐の中のオーブは、ストッキングで包めない');
  // meltMax まで
  turn(t, C.bosomTurns - C.meltEvery);
  assert.ok(st.melt <= C.meltMax && st.melt >= 2);
  const meltAll = st.melt;
  // bosomTurns ターンで、懐から出る。溶けたぶんは keepTurns ターン残る
  turn(t, 1);
  assert.equal(st.active, false, `${C.bosomTurns} ターンで、懐から出る`);
  assert.equal(ev.at(-1).phase, 'stop');
  assert.equal(t.c.climaxWebCount(), web0 + meltAll, '出ても、溶けたぶんは残る');
  assert.ok(t.c.stockingStart(s), '出たあとは、ほかの子がさわれる');
  t.c.acaEnd('stocking', 'done');
  // 果てた：×harvestMul・溶けたノードは、ぜんぶ彼女へ（収穫そのものは、取らない）
  const pool = { start: 30, mul: 2, webN: 1 };
  t.c.climaxPool = pool;
  t.c.academyClimaxOpen(pool);
  assert.ok(Math.abs(pool.mul - 2 * C.harvestMul) < 1e-9, `吸われる量 ×${C.harvestMul}`);
  assert.equal(pool.nodeTaker, e, '溶けたノードは、彼女へ');
  assert.equal(pool.harvester ?? null, null, '収穫は、ふつうどおり');
  assert.ok(phases(ev).includes('harvest'));
  t.c.academyClimaxEnd();
  assert.equal(t.c.aca('bosom'), null, '果てたら、懐から出る');
  assert.equal(ev.at(-1).why, 'harvest');
  assert.equal(t.c.climaxWebCount(), web0);
  t.c.climaxPool = null;
  // 果てずにいれば、keepTurns ターンで元に戻る
  t.c.bosomStart(e);
  t.c.bosomMelt(e, 1);
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('bosom').active, false, `${C.leaveR} マスより離れると、懐から出る`);
  assert.ok(ev.at(-1).phase === 'stop' && ev.at(-1).why === 'away');
  turn(t, C.keepTurns - 1);
  assert.ok(t.c.aca('bosom'));
  turn(t, 1);
  assert.equal(t.c.aca('bosom'), null, `${C.keepTurns} ターン果てずにいれば、元に戻る`);
  assert.equal(ev.at(-1).why, 'fade');
  // 溶けていなければ、出たら、そのまま終わる
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  t.c.bosomStart(e);
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('bosom'), null, '溶けていなければ、何も残らない');
  // 誘い・ありがたい抱擁・倒す
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  ACADEMY_KITS.bosomMiko.choice.call(t.c, e, 'bmkAsk', 'accept');
  assert.equal(t.c.aca('bosom').melt, Math.min(C.meltMax, C.askMelt), `受けると、すぐ ${C.askMelt} つ溶ける`);
  const m1 = t.c.aca('bosom').melt;
  ACADEMY_KITS.bosomMiko.choice.call(t.c, e, 'bmkAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'close');
  assert.equal(t.c.aca('bosom').melt, m1, '断っても、何も失わない');
  ACADEMY_KITS.bosomMiko.skillHit.call(t.c, e, { skillId: 'bmkBig' });
  assert.equal(t.c.aca('bosom').melt, Math.min(C.meltMax, m1 + C.bigMelt));
  const n1 = ownedHeroNodes(t.c.p).length;
  kill(t, e);
  assert.equal(t.c.aca('bosom'), null, '倒すと、すぐ戻る');
  assert.equal(ev.at(-1).why, 'killed');
  assert.equal(ownedHeroNodes(t.c.p).length, n1, '果てなければ、ノードは 1 つも取られない');
  assert.equal(t.c.climaxWebCount(), web0);
}

// ---- 太もも挟みの冒険部：となりで、1 ターンに 1 回締めて、濃くなる。段が進むほど濃い。はさまれたまま果てると、上乗せのぶんが彼女へ ----
{
  const t = setup();
  const e = girl(t, 'thighClampAdventurer', 1, 0);
  const C = live(t, 'thighClampAdventurer');
  const ev = listen(t.c, 'thighClamp');
  t.run.expDensity = 0;
  ACADEMY_KITS.thighClampAdventurer.skillHit.call(t.c, e, { skillId: 'taClamp' });
  const st = t.c.aca('thighClamp');
  assert.ok(st && st.by === e.id && st.left === C.clampTurns && st.n === 0 && st.stage === 1, '太ももが、管をはさむ');
  assert.equal(ev[0].phase, 'on');
  const x0 = heroExp(t);
  const n0 = ownedHeroNodes(t.c.p).length;
  turn(t, 1);
  assert.equal(st.n, 1, '1 ターンに 1 回、きゅっ');
  assert.equal(ev.at(-1).phase, 'squeeze');
  const d1 = t.run.expDensity;
  assert.ok(Math.abs(d1 - C.clampDensity) < 1e-6, `濃さ +${C.clampDensity}`);
  assert.ok(heroExp(t) === x0 && ownedHeroNodes(t.c.p).length === n0, 'その場では、何も取られない');
  // stageEvery 回で、1 段強くなる（濃さも増える）
  turn(t, C.stageEvery - 1);
  assert.equal(st.stage, 2, `${C.stageEvery} 回で、2 段目`);
  assert.ok(ev.some((x) => x.phase === 'squeeze' && x.up));
  const d2 = t.run.expDensity;
  turn(t, 1);
  assert.ok(Math.abs((t.run.expDensity - d2) - C.clampDensity * C.stageMul) < 1e-6, '段が進むほど、濃くなる');
  // 果てた：上乗せ（×(1 + 回数 × clampMul)）のぶんが、彼女へ
  const mul = 1 + Math.min(C.mulCap, st.n * C.clampMul);
  assert.ok(Math.abs(ev.at(-1).mul - mul) < 1e-9);
  const pool = { start: 30, mul: 2, webN: 1 };
  t.c.climaxPool = pool;
  t.c.academyClimaxOpen(pool);
  assert.equal(pool.mul, 2, '絶頂そのものの倍率は、変えない');
  assert.ok(phases(ev).includes('harvest'));
  const lost = t.c.drainHeroExp(0, { exact: 100000, quiet: true }).lost;   // この絶頂で、吸われた
  const x1 = heroExp(t);
  const g1 = girlExp(e);
  const rs1 = t.c.runStats().expLost;
  t.c.academyClimaxEnd();
  const extra = t.c.runStats().expLost - rs1;
  assert.ok(Math.abs(extra - Math.round(lost * (mul - 1))) <= 1, `上乗せのぶん（×${(mul - 1).toFixed(2)}）が、さらに吸われる`);
  assert.ok(heroExp(t) < x1 && girlExp(e) > g1, '上乗せのぶんは、彼女へ');
  assert.equal(t.c.aca('thighClamp'), null, '果てたら、ひらく');
  assert.equal(ev.at(-1).why, 'harvest');
  t.c.climaxPool = null;
  // 上乗せは mulCap まで
  t.c.thighClampStart(e);
  const st2 = t.c.aca('thighClamp');
  st2.n = 1000;
  assert.ok(ACADEMY_MECHS.thighClamp.status.call(t.c, st2).detail.includes(`×${(1 + C.mulCap).toFixed(2)}`), `上乗せは ×${(1 + C.mulCap).toFixed(2)} まで`);
  st2.n = 0;
  // clampTurns ターンで、ひらく
  turn(t, C.clampTurns);
  assert.equal(st2.n, C.clampTurns);
  assert.equal(st2.stage, Math.min(C.stageMax, 1 + Math.floor(C.clampTurns / C.stageEvery)), `段は ${C.stageMax} まで`);
  turn(t, 1);
  assert.equal(t.c.aca('thighClamp'), null, `${C.clampTurns} ターンで、ひらく`);
  assert.equal(ev.at(-1).why, 'done');
  // 離れると、抜け出せる（濃さは、そのまま）
  t.c.thighClampStart(e);
  turn(t, 1);
  const d3 = t.run.expDensity;
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  turn(t, 1);
  assert.equal(t.c.aca('thighClamp'), null, '離れると、抜け出せる');
  assert.equal(ev.at(-1).why, 'away');
  assert.equal(t.run.expDensity, d3, '上がった濃さは、そのまま');
  // 太ももの古文教師（オーブをはさむ）とは、別のもの：同時に続けられる
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  const ts = girl(t, 'thighSensei', 0, 1);
  assert.ok(t.c.thighClampStart(e));
  assert.ok(t.c.thighPinchStart(ts), '管をはさむ太ももと、オーブをはさむ太ももは、同時に続く');
  t.c.acaEnd('thighPinch', 'done');
  // 締めつけ・誘い・倒す
  const st3 = t.c.aca('thighClamp');
  ACADEMY_KITS.thighClampAdventurer.skillHit.call(t.c, e, { skillId: 'taBig' });
  assert.equal(st3.n, C.bigClamps, `締めつけ：すぐ ${C.bigClamps} 回`);
  const stage3 = st3.stage;
  ACADEMY_KITS.thighClampAdventurer.choice.call(t.c, e, 'taAsk', 'accept');
  assert.ok(st3.stage >= Math.min(C.stageMax, stage3 + 1), '受けると、1 段強く');
  assert.equal(st3.n, C.bigClamps + C.askClamps);
  assert.ok(phases(ev).includes('tight'));
  const d4 = t.run.expDensity;
  ACADEMY_KITS.thighClampAdventurer.choice.call(t.c, e, 'taAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'tease');
  assert.equal(t.run.expDensity, d4, '断っても、何も失わない');
  kill(t, e);
  assert.equal(t.c.aca('thighClamp'), null, '倒すと、ひらく');
  assert.equal(ev.at(-1).why, 'killed');
}

// ---- リフティングの臨海ギャル：1 ターンに perTurn 回、交互にはずませて、雫が飛ぶ。高くなって、胸でトラップ（ノードも）。ターン・離れる・倒すで、返す ----
{
  const t = setup();
  const e = girl(t, 'liftGal', 1, 0);
  const C = live(t, 'liftGal');
  const ev = listen(t.c, 'lift');
  const d0 = t.run.expDensity;
  ACADEMY_KITS.liftGal.skillHit.call(t.c, e, { skillId: 'lgLift' });
  const st = t.c.aca('lift');
  assert.ok(st && st.by === e.id && st.left === C.liftTurns && st.n === 0 && st.stage === 1, 'リフティングが始まる');
  assert.equal(ev[0].phase, 'on');
  const x0 = heroExp(t);
  turn(t, 1);
  assert.equal(st.n, C.perTurn, `1 ターンに ${C.perTurn} 回`);
  const bs = () => ev.filter((x) => x.phase === 'bounce');
  assert.notEqual(bs()[0].which, bs()[1].which, 'レベルとウェブを、交互に');
  assert.equal(bs()[0].part, 'foot', '1 段目は、足の甲');
  assert.ok(heroExp(t) < x0, 'はずむたびに、雫が飛ぶ');
  assert.equal(t.run.expDensity, d0, '濃さは、上がらない');
  // stageEvery 回で、ひざ。その次は、胸でトラップ（ノードの雫も 1 回だけ）
  turn(t, Math.ceil(C.stageEvery / C.perTurn) - 1);
  assert.equal(st.stage, 2, `${C.stageEvery} 回で、ひざ`);
  assert.equal(bs().at(-1).part, 'knee');
  assert.ok(!bs().some((x) => x.node), '2 段目までは、ノードはこぼれない');
  const own0 = ownedHeroNodes(t.c.p).length;
  turn(t, Math.ceil(C.stageEvery / C.perTurn));
  assert.equal(st.stage, 3, 'その次は、胸でトラップ');
  assert.equal(bs().at(-1).part, 'chest');
  assert.equal(bs().filter((x) => x.node).length, 1, 'はじめて胸でトラップしたときだけ、ノードの雫');
  assert.ok(ownedHeroNodes(t.c.p).length <= own0 - C.trapNodes, 'ノードが、床にこぼれる');
  // liftTurns ターンで、返す
  turn(t, Math.max(0, st.left));
  assert.ok(t.c.aca('lift'));
  turn(t, 1);
  assert.equal(t.c.aca('lift'), null, `${C.liftTurns} ターンで、返す`);
  assert.equal(ev.at(-1).why, 'done');
  // 離れると、返す
  t.c.liftStart(e);
  e.moveTo(t.hero.tx + C.leaveR + 1, t.hero.ty);
  const x1 = heroExp(t);
  turn(t, 1);
  assert.equal(t.c.aca('lift'), null, '離れると、返ってくる');
  assert.equal(ev.at(-1).why, 'away');
  assert.equal(heroExp(t), x1);
  // オーブを、ほかの子が押さえているあいだは、はずませられない。はずませているあいだは、ほかの子がさわれない
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  const w = girl(t, 'cleavageWitch', 0, 2);
  assert.ok(t.c.cleavageSink(w, 1));
  assert.equal(t.c.liftStart(e), null, '谷間に沈んでいるあいだは、はずませられない');
  t.c.acaEnd('cleavage', 'done');
  assert.ok(t.c.liftStart(e));
  assert.ok(!t.c.cleavageSink(w, 1), 'はずませているあいだは、谷間に沈められない');
  const m = girl(t, 'bosomMiko', 0, -1);
  assert.equal(t.c.bosomStart(m), null, 'はずませているあいだは、懐に入れられない');
  // ビーチリフティング：bigBounces 回。誘い：受けると、いっきに胸でトラップまで。断ると、何も失わない
  const st2 = t.c.aca('lift');
  ACADEMY_KITS.liftGal.skillHit.call(t.c, e, { skillId: 'lgBig' });
  assert.equal(st2.n, C.bigBounces);
  const e3 = (() => { const a = setup(); const g = girl(a, 'liftGal', 1, 0); const evA = listen(a.c, 'lift'); ACADEMY_KITS.liftGal.choice.call(a.c, g, 'lgAsk', 'accept'); return { st: a.c.aca('lift'), ev: evA }; })();
  assert.equal(e3.st.stage, 3, '受けると、いっきに、胸でトラップの高さまで');
  assert.ok(e3.ev.some((x) => x.phase === 'bounce' && x.part === 'chest' && x.node));
  const x2 = heroExp(t);
  ACADEMY_KITS.liftGal.choice.call(t.c, e, 'lgAsk', 'resist');
  assert.equal(ev.at(-1).phase, 'tease');
  assert.equal(heroExp(t), x2, '断っても、何も失わない');
  kill(t, e);
  assert.equal(t.c.aca('lift'), null, '倒すと、オーブが戻る');
  assert.equal(ev.at(-1).why, 'killed');
}

// ---- まとめ役：階・拠点で、ぜんぶ終わる。状態の一覧 ----
{
  const t = setup();
  const a = girl(t, 'hipSwayDancer', 2, 0);
  const b = girl(t, 'cleavageWitch', 0, 2);
  const k = girl(t, 'kissmarkCheer', -1, 0);
  t.c.hipSwayStart(a);
  t.c.cleavageSink(b, 1);
  t.c.kissMarkAdd(k, 2);
  const m = girl(t, 'heartHandsMaid', -2, 0);
  const f = girl(t, 'flickRunner', 1, 0);
  const s = girl(t, 'stockingHonor', 0, -2);
  const l = girl(t, 'lickClerk', 0, 1);
  t.c.heartHandsStart(m);
  t.c.flickStart(f);
  t.c.stockingStart(s);
  t.c.lickUpStart(l);
  const rows = t.c.academyStatus();
  assert.equal(rows.length, 7);
  for (const r of rows) assert.ok(r.key && r.label && r.color, '状態の一覧の行');
  const all = [];
  t.c.on('aca', (ev) => all.push(ev));
  t.c.academyFloorStart();
  assert.equal(t.c.acaList().length, 0, '階を移ると、ぜんぶ終わる');
  assert.equal(all.filter((x) => x.phase === 'off').length, 7);
  t.c.hipSwayStart(a);
  t.c.academyBaseReset();
  assert.equal(t.c.acaList().length, 0);
  assert.ok(all.at(-1).clear);
  // 階が変わっていたら、次のターンで終わる
  t.c.hipSwayStart(a);
  t.run.floor += 1;
  turn(t, 1);
  assert.equal(t.c.aca('hipSway'), null);
}

console.log('academy girls ok');
