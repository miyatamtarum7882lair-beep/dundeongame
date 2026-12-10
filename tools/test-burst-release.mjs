// File: tools/test-burst-release.mjs
// 2026-11-22：暴発のつくり直し（combatRelease.js）
//   ・暴発させる子（にぎにぎアイドル・ねこみみメイド・見習いサキュバス）：軽い技で、低い濃さから暴発。濃いと、その技を狙う（合図つき）
//   ・負けぐせ（永続）：暴発させられるたびに +1。その子の前では、暴発しやすく・吸われやすい
//   ・出しきりの誘い：暴発のあと、濃さが残っていれば、その子が寄ってきて誘う。断らなければ 3 回焦らし直して、最後のドレインは特大
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { BURST_AIM, RELEASE_LINES } from '../src/data/burstRelease.js';
import { ENEMIES } from '../src/data/enemies.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const D = B.expDensity;
const densityFor = (mul) => (mul - 1) / D.expPer;

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (k, p) => logs.push({ k, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}

// ---- 台詞：ステージ 2 の 10 人とも、出しきりの誘いを持つ ----
for (const e of ENEMIES.filter((x) => (x.homeStage ?? x.stage) === 2)) {   // 2026-12-10：作ったときのステージ（付け替えは homeStage）
  const L = RELEASE_LINES[e.id];
  assert.ok(L && L.intro && L.beats.length === 3 && L.peak && L.after && L.resistLine, `${e.id} の出しきりの誘い`);
}
for (const id of Object.keys(BURST_AIM)) assert.ok(B.girls[id].burstAim, `${id} は暴発させる子`);

// ---- 暴発の起きやすさ：暴発させる子の軽い技は、低い濃さから ----
{
  const t = setup();
  const idol = t.exp.spawnEnemy('nigiIdol', t.hero.tx + 1, t.hero.ty, 30);
  const ho = t.exp.spawnEnemy('hipOnee', t.hero.tx - 1, t.hero.ty, 30);
  const a = t.c.burstOddsOf(idol, 'idolHold');
  assert.equal(a.aim, true);
  assert.ok(a.minMul < B.burst.minMul / 2 && a.chance > B.burst.chance, `握手：×${a.minMul}・${a.chance}`);
  const n = t.c.burstOddsOf(ho, 'hoBump');
  assert.deepEqual([n.minMul, n.chance, n.aim], [B.burst.minMul, B.burst.chance, false], 'ふつうの攻撃は、いままでどおり');
  assert.equal(t.c.burstOddsOf(ho, 'hoPunish'), null, '必殺技では、暴発しない');
  // 負けぐせが増えるほど、起きやすい（下限・上限つき）
  t.save.persistent.burstHabit = { nigiIdol: 3 };
  const a3 = t.c.burstOddsOf(idol, 'idolHold');
  assert.ok(a3.minMul < a.minMul && a3.chance > a.chance, `負けぐせ 3：×${a3.minMul.toFixed(2)}・${a3.chance.toFixed(2)}`);
  t.save.persistent.burstHabit = { nigiIdol: 99 };
  const aMax = t.c.burstOddsOf(idol, 'idolHold');
  assert.ok(aMax.minMul >= B.burst.habit.floorMul && aMax.chance <= B.burst.habit.chanceMax);
  t.save.persistent.burstHabit = { nigiIdol: 2 };
  assert.ok(Math.abs(t.c.girlDrainMul(idol, 'idolShake', {}) / (t.c.girlHook('drainMul', idol, 'idolShake', {}) ?? 1) - (1 + 2 * B.burst.habit.drainPer)) < 1e-9, '負けぐせのぶん、吸われやすい');
}

// ---- 濃いと、軽い技を狙ってくる（はじめに一度、合図） ----
{
  const t = setup();
  const idol = t.exp.spawnEnemy('nigiIdol', t.hero.tx + 1, t.hero.ty, 30);
  t.save.currentRun.expDensity = densityFor(5);
  const said = [];
  t.c.on('speak', (x) => said.push(x));
  const acts = [{ skillId: 'idolHold', weight: 1 }, { skillId: 'idolShake', weight: 1 }];
  t.c.burstAimWeights(idol, acts, 1);
  assert.equal(acts[0].weight, B.girls.nigiIdol.burstAim.weightMul, '握手を狙う');
  assert.equal(acts[1].weight, 1);
  assert.ok(t.logs.some((l) => l.p?.text?.includes('暴発させよう')), '狙っていると分かる');
  const n = t.logs.length;
  t.c.burstAimWeights(idol, [{ skillId: 'idolHold', weight: 1 }], 1);
  assert.equal(t.logs.length, n, '合図は、その階で一度');
  t.save.currentRun.expDensity = densityFor(2);
  const low = [{ skillId: 'idolHold', weight: 1 }];
  t.c.burstAimWeights(idol, low, 1);
  assert.equal(low[0].weight, 1, '薄いうちは、狙わない');
}

// ---- 暴発 → 負けぐせ +1 → 出しきりの誘いの予約 ----
{
  const t = setup();
  const idol = t.exp.spawnEnemy('nigiIdol', t.hero.tx + 1, t.hero.ty, 30);
  t.save.currentRun.expDensity = densityFor(5);
  t.c.on('soloScene', () => {});   // 画面あり（すぐには絶頂しない）
  assert.ok(withRandom(0, () => t.c.tryBurst(idol, 'idolHold')), '×5 でも、握手で暴発');
  assert.equal(t.c.solo.kind, 'burst');
  assert.equal(t.save.persistent.burstHabit.nigiIdol, 1, '負けぐせ +1');
  assert.ok(t.save.currentRun.releaseInvite?.host === idol.id, '出しきりの誘いの予約');
}
{
  // お試し（サンドボックス）では、負けぐせはつかない
  const t = setup();
  t.save.sandboxBackup = {};
  const idol = t.exp.spawnEnemy('nigiIdol', t.hero.tx + 1, t.hero.ty, 30);
  t.c.addBurstHabit(idol);
  assert.equal(t.c.burstHabitOf('nigiIdol'), 0);
}

// ---- 出しきりの誘い：寄ってきて、誘う → 断らなければ、出しきり ----
function invited({ answer }) {
  const t = setup();
  const idol = t.exp.spawnEnemy('nigiIdol', t.hero.tx + 4, t.hero.ty, 30);
  t.save.currentRun.expDensity = 800;
  t.save.currentRun.releaseInvite = { host: idol.id, left: B.burst.release.inviteTurns };
  const shown = [];
  t.c.on('soloScene', (info) => shown.push(info));
  t.c.releaseTurn();
  assert.ok(t.c.choice, '誘いの選択肢');
  assert.equal(t.c.choice.info.choice.intro, RELEASE_LINES.nigiIdol.intro);
  assert.ok(Math.max(Math.abs(idol.tx - t.hero.tx), Math.abs(idol.ty - t.hero.ty)) <= 1, '寄ってきた');
  assert.equal(t.save.currentRun.releaseInvite, null, '誘いは一度だけ');
  t.c.resolveChoice(answer);
  return { t, idol, shown };
}
{
  const { t, shown } = invited({ answer: 'resist' });
  assert.ok(!t.c.solo, 'こらえた：シーンにならない');
  assert.ok(t.c.expDensity() >= 800 - 1e-6, '濃さは、残ったまま');
  assert.equal(shown.length, 0);
}
for (const answer of ['accept', 'timeout']) {
  const { t, shown } = invited({ answer });
  assert.equal(t.c.solo?.kind, 'release', `${answer}：出しきりのシーン`);
  const info = shown[0];
  assert.equal(info.caption, '出しきりの誘い');
  assert.equal(info.steps.length, 3, '3 回焦らし直す');
  const before = t.c.expDensity();
  t.c.soloPeak();
  assert.ok(t.c.climaxPool.start > before * 1.6, `残りに上乗せ（${Math.round(before)} → ${Math.round(t.c.climaxPool.start)}）`);
  assert.ok(t.c.climax.duration >= B.climax.drainSec, '出しきりは、絶頂を短くしない');
  // 最後のドレインは特大
  const lv0 = t.c.hs.level;
  const res = t.c.climaxFinalDrain();
  const want = Math.round(3000 * D.finalLevelRate * B.burst.release.finalMul);
  assert.ok(res.levelsLost >= want * 0.9, `最後のドレイン：${res.levelsLost} 段（ふつうの ${B.burst.release.finalMul} 倍）`);
  assert.ok(t.c.hs.level < lv0);
}
{
  // 濃さが残っていなければ、誘いは消える／余韻のあいだは、待つ
  const t = setup();
  const idol = t.exp.spawnEnemy('nigiIdol', t.hero.tx + 2, t.hero.ty, 30);
  t.save.currentRun.releaseInvite = { host: idol.id, left: 3 };
  t.save.currentRun.expDensity = 800;
  t.save.currentRun.afterglowTurns = 1;
  t.c.releaseTurn();
  assert.ok(!t.c.choice && t.save.currentRun.releaseInvite, '余韻のあいだは、待つ');
  t.save.currentRun.afterglowTurns = 0;
  t.save.currentRun.expDensity = 10;
  t.c.releaseTurn();
  assert.equal(t.save.currentRun.releaseInvite, null, '濃さが残っていない：誘いは消える');
}
{
  // 暴発させた子がいなければ、近くの子が誘う
  const t = setup();
  const bo = t.exp.spawnEnemy('bustOnee', t.hero.tx + 3, t.hero.ty, 30);
  t.save.currentRun.releaseInvite = { host: -1, left: 3 };
  t.save.currentRun.expDensity = 800;
  t.c.releaseTurn();
  assert.equal(t.c.choice?.enemy, bo, '近くの子が、誘う');
}
{
  // 負けぐせのある子に見つかると「また握手しよ？」
  const t = setup();
  t.save.persistent.burstHabit = { nigiIdol: 2 };
  const said = [];
  const sp = t.c.speak.bind(t.c);
  t.c.speak = (u, line) => { said.push(line); return sp(u, line); };
  t.exp.spawnEnemy('nigiIdol', t.hero.tx + 3, t.hero.ty, 30);
  t.c.releaseTurn();
  assert.ok(said.some((x) => BURST_AIM.nigiIdol.again.includes(x)), '負けぐせを、覚えている');
}
console.log('burst release: ok');
