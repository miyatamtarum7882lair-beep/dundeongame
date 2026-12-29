// File: tools/test-stage2-events2.mjs
// 2026-11-21：ステージ 2 の個別イベント（docs/stage2/design.md 14 章）を、本物の技・選択肢・絶頂・時間の流れで通す
//   あしうら小悪魔「お花畑のあしうら按摩屋さん」・セクシーバニー「ショータイム」・見習いサキュバス「実習のお願い」
//   断らない・黙っている → 3 回つづけて（1・2 回目は焦らし、最後で果てる）→ 終わり。断ると、その場で終わる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { choiceFor } from '../src/data/enemyDialogue.js';
import { weakMul } from '../src/battle/weakness.js';
import { masteryOf, masteryMul } from '../src/battle/girls/traineeSuccubus.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

function setup(save = null) {
  save ??= createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.map.isVisible = () => true;
  const c = exp.combat;
  c.hs.hp = c.hs.maxHp = 10 ** 9;
  c.hs.exp = 10 ** 6;
  const t = { save, exp, c, hero: exp.hero, now: 0, timers: [], logs: [], says: [], climax: 0, choices: [] };
  c.on('later', ({ sec, fn }) => t.timers.push({ at: t.now + (sec ?? 0), fn }));
  c.on('log', (kind, p) => { t.logs.push({ kind, p }); if (kind === 'climaxStart') t.climax += 1; });
  c.on('enemyChoiceStart', (info) => t.choices.push(info));
  const speak0 = c.speak.bind(c);
  c.speak = (u, text, ...rest) => { t.says.push(text); return speak0(u, text, ...rest); };
  return t;
}

/** 時間を進める。選択肢が出たら answer で答える */
function run(t, sec, answer = 'timeout', stop = () => false) {
  const dt = 0.05;
  for (let i = 0; i < sec / dt && !stop(); i++) {
    t.now += dt;
    for (const x of t.timers.splice(0).sort((a, b) => a.at - b.at)) { if (x.at <= t.now) x.fn(); else t.timers.push(x); }
    if (t.c.choice && !t.c.choice.prelude) t.c.resolveChoice(answer);
    t.c.director.update(dt);
    t.c.climax.update(dt);
    t.c.girlRealtime(dt);
  }
}
const kit = (id) => GIRL_KITS[id];
const finals = (t) => t.logs.filter((l) => l.kind === 'densityFinalCharge').length;

// 選択肢は 2 択（イベントの誘いに「わざと当たる」は出ない）
for (const [id, sk] of [['hipThief', 'hthHame'], ['soleImp', 'soleSalon'], ['sexyBunny', 'bunnyShow'], ['traineeSuccubus', 'trnLesson']]) {
  const t = setup();
  assert.ok(choiceFor(id, sk), `${sk}：誘いの選択肢`);
  assert.equal(t.c.canDeliberate(sk), false, `${sk}：選択肢は 2 択`);
  assert.ok(B.temptation.choiceSkills.includes(sk), `${sk}：選択肢を出す技`);
}

// ---- あしうら小悪魔「お花畑のあしうら按摩屋さん」 ----
{
  const t = setup();
  const { exp, c, hero } = t;
  const p = exp.freeNear(hero.tx + 3, hero.ty);
  const e = exp.spawnEnemy('soleImp', p.x, p.y, 30);
  withRandom(0, () => kit('soleImp').act.call(c, e));
  assert.ok(e.gev?.phase === 'go' || e.gev?.phase === 'open', 'お店を開きにいく');
  for (let i = 0; i < 30 && e.gev.phase === 'go'; i++) kit('soleImp').act.call(c, e);
  assert.equal(e.gev.phase, 'open', '開店');
  assert.ok(e.eventZone?.tiles?.length && e.eventMark, 'お店の床と、印');
  // お店の床に入る：「寝ころんで？」→ 黙っている
  const z = e.eventZone.tiles.find((q) => !exp.unitAt(q.x, q.y));
  hero.moveTo(z.x, z.y);
  const w0 = weakMul(c.p, 'foot');
  kit('soleImp').act.call(c, e);
  assert.equal(e.gev.phase, 'beg', '誘ってくる');
  run(t, 120, 'timeout', () => e.gev?.phase === 'done');
  assert.equal(e.gev.phase, 'done', '3 つのコースが終わった');
  assert.equal(e.gev.round, 3, '3 つのコース');
  assert.equal(t.climax, 1, `果てるのは、特別コースの 1 回だけ（${t.climax}）`);
  assert.equal(finals(t), 1, '最後のドレインも 1 回');
  assert.ok(weakMul(c.p, 'spillHabit') > 1, '専用デバフ「こぼれ癖」（2026-11-24）');
  assert.ok(!e.eventZone && !e.eventMark, 'お店をしまう');
  run(t, 1);
  assert.ok(t.says.some((s) => String(s).includes('ご来店')), '終わりのあいさつ');
}
{
  // 断ると、閉店（その階ではもう開かない）
  const t = setup();
  const { exp, c, hero } = t;
  const p = exp.freeNear(hero.tx + 1, hero.ty);
  const e = exp.spawnEnemy('soleImp', p.x, p.y, 30);
  withRandom(0, () => kit('soleImp').act.call(c, e));
  for (let i = 0; i < 30 && e.gev.phase === 'go'; i++) kit('soleImp').act.call(c, e);
  const q = exp.freeNear(e.tx, e.ty);
  hero.moveTo(q.x, q.y);
  kit('soleImp').act.call(c, e);
  run(t, 20, 'resist', () => e.gev?.phase === 'done');
  assert.equal(e.gev.phase, 'done', '断ると、閉店');
  assert.equal(t.climax, 0, '果てない');
  e.gev = null;
  e.gevRoll = null;
  withRandom(0, () => kit('soleImp').act.call(c, e));
  assert.ok(!e.gev, '同じ階では、もう開かない');
}

// ---- セクシーバニー「ショータイム」 ----
{
  const t = setup();
  const { exp, c, hero } = t;
  const p = exp.freeNear(hero.tx + 4, hero.ty);
  const e = exp.spawnEnemy('sexyBunny', p.x, p.y, 30);
  withRandom(0, () => kit('sexyBunny').act.call(c, e));
  assert.equal(e.gev?.phase, 'open', '開演（舞台と客席）');
  assert.ok(e.eventZone.tiles.length >= 4, '客席が光る');
  // 客席の外では、誘ってこない
  // 客席の外へ（湧いた場所によっては、はじめから客席の中にいることがある）
  //   床の全部から探す（2026-12-30。前は、決まった 1 か所の近くだけを見ていたので、床の形によっては、客席に立ったままだった）
  {
    const away = (q) => Math.max(Math.abs(q.x - e.tx), Math.abs(q.y - e.ty)), seats = new Set(e.eventZone.tiles.map((q) => `${q.x},${q.y}`)), out = [];
    for (let y = 0; y < exp.map.h; y++) for (let x = 0; x < exp.map.w; x++) if (exp.map.isWalkable(x, y) && !exp.unitAt(x, y) && !seats.has(`${x},${y}`) && away({ x, y }) > 3) out.push({ x, y });
    const far = out.sort((a, b) => away(a) - away(b))[0];
    assert.ok(far, '客席の外のマスがある');
    hero.moveTo(far.x, far.y);
  }
  kit('sexyBunny').act.call(c, e);
  assert.equal(e.gev.phase, 'open', `客席の外（${e.gev.phase}・距離 ${Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty))}）`);
  const seat = e.eventZone.tiles.filter((q) => !exp.unitAt(q.x, q.y)).sort((a, b) => Math.max(Math.abs(b.x - e.tx), Math.abs(b.y - e.ty)) - Math.max(Math.abs(a.x - e.tx), Math.abs(a.y - e.ty)))[0];
  hero.moveTo(seat.x, seat.y);
  const w0 = weakMul(c.p, 'bust');
  const beams = [];
  c.on('fx', (f) => { if (f.type === 'beam') beams.push(f); });
  kit('sexyBunny').act.call(c, e);
  assert.equal(e.gev.phase, 'beg', '「お席へどうぞ」');
  run(t, 140, 'accept', () => e.gev?.phase === 'done');
  assert.equal(e.gev.phase, 'done', '終演');
  assert.equal(e.gev.round, 3, '3 つの幕');
  assert.equal(t.climax, 1, `果てるのは、フィナーレの 1 回だけ（${t.climax}）`);
  assert.ok(beams.length >= 20, `幕ごとに光線（${beams.length}）`);
  assert.ok(Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty)) <= 1, 'フィナーレは、ゼロ距離');
  assert.ok(weakMul(c.p, 'showBeam') > 1, '専用デバフ「セクシービームに弱い」（2026-11-24）');
}

// ---- 見習いサキュバス「実習のお願い」 ----
{
  const t = setup();
  const { exp, c, hero } = t;
  const p = exp.freeNear(hero.tx + 3, hero.ty);
  const e = exp.spawnEnemy('traineeSuccubus', p.x, p.y, 30);
  withRandom(0, () => kit('traineeSuccubus').act.call(c, e));
  assert.equal(e.gev?.phase, 'come', '寄ってくる');
  const skill = e.gev.skill;
  assert.ok(B.girls.traineeSuccubus.event.practice.includes(skill), `もともと持っている技で練習（${skill}）`);
  for (let i = 0; i < 20 && e.gev.phase === 'come'; i++) kit('traineeSuccubus').act.call(c, e);
  assert.equal(e.gev.phase, 'beg', '隣で「練習させてください」');
  const used = [];
  const use0 = c.useSkill.bind(c);
  c.useSkill = (u, id, ctx) => { if (u === e) used.push(id); return use0(u, id, ctx); };
  const m0 = masteryMul(c, skill);
  run(t, 120, 'timeout', () => e.gev?.phase === 'done');
  assert.equal(e.gev.phase, 'done', '実習が終わった');
  assert.deepEqual(used.filter((id) => id === skill).length, 3, `同じ技で 3 回練習（${used.join(',')}）`);
  assert.equal(t.climax, 1, `果てるのは、本番の 1 回だけ（${t.climax}）`);
  assert.equal(masteryOf(c, skill), 1, 'その技を、ものにした（永続）');
  assert.ok(masteryMul(c, skill) > m0 * 1.5, `その技が、大幅に強くなる（×${masteryMul(c, skill)}）`);
  assert.ok(c.skillLabel(skill, e).includes('実習済み'), `技の名前に印（${c.skillLabel(skill, e)}）`);
  // 次の冒険でも残る：同じ保存データで、もう一度
  const t2 = setup(t.save);
  assert.equal(masteryOf(t2.c, skill), 1, '次の冒険でも、強いまま');
  // 次は、まだ練習していない技を選ぶ
  const p2 = t2.exp.freeNear(t2.hero.tx + 2, t2.hero.ty);
  const e2 = t2.exp.spawnEnemy('traineeSuccubus', p2.x, p2.y, 30);
  withRandom(0, () => kit('traineeSuccubus').act.call(t2.c, e2));
  assert.notEqual(e2.gev?.skill, skill, '次は、まだ練習していない技');
}

console.log('stage2 events (sole / bunny / trainee): ok');
