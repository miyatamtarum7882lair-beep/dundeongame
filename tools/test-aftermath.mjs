// File: tools/test-aftermath.mjs
// 2026-11-23：絶頂のあと「主人公の力が、女の子に移る」（combatAftermath.js・girls/aftermath.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { AFTERMATHS } from '../src/battle/girls/aftermath.js';
import { AFTER_LINES } from '../src/data/aftermathLines.js';
import { clonesOf } from '../src/battle/girls/princess.js';
import { holdChance } from '../src/battle/girls/thighBunny.js';
import { ENEMIES } from '../src/data/enemies.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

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
  exp.combat.on('log', (k, p) => logs.push(p?.text ?? k));
  const ses = [];
  exp.combat.on('se', (x) => ses.push(x.id));
  return { save, exp, c: exp.combat, hero: exp.hero, logs, ses };
}
const near = (t, dx, dy = 0) => t.exp.freeNear(t.hero.tx + dx, t.hero.ty + dy);
const put = (t, id, dx, dy = 0) => { const p = near(t, dx, dy); return t.exp.spawnEnemy(id, p.x, p.y, 30); };

/** 絶頂した：その子たちが吸って、力が移る（ほんものの絶頂の始まり・終わりの代わり） */
function climaxBy(t, takes, levels = 20) {
  t.c.climaxBinders = () => takes.map(([u]) => ({ unit: u }));
  t.c.aftermathBegin();
  for (const [u, n] of takes) { t.c.aftermathTrack(u, n); }
  for (const [u] of takes) u.level += levels;
  return t.c.aftermathShift();
}

// ---- 台詞・数値：ステージ 2 の 10 人とも ----
for (const e of ENEMIES.filter((x) => (x.homeStage ?? x.stage) === 2)) {   // 2026-12-10：作ったときのステージ（付け替えは homeStage）
  assert.ok(B.girls[e.id].after && AFTERMATHS[e.id] && AFTER_LINES[e.id]?.take && AFTER_LINES[e.id]?.use, `${e.id} の使い道`);
}

// ---- 移る：いちばん多く吸った子へ。Lv の上がりと、勇者の力の印・音 ----
{
  const t = setup();
  const a = put(t, 'nekoMaid', 1);
  const b = put(t, 'soleImp', -1);
  const lead = climaxBy(t, [[a, 50], [b, 200]]);
  assert.equal(lead, b, 'いちばん多く吸った子');
  assert.ok(b.heroPower?.left === B.aftermath.auraTurns, '勇者の力の印');
  assert.ok(t.ses.includes('powerShift'), '力が移る音');
  assert.ok(t.logs.some((x) => String(x).includes('主人公の力が、あしうら小悪魔に移った')), t.logs.at(-1));
  for (let i = 0; i < B.aftermath.auraTurns; i++) t.c.aftermathTurn();
  assert.equal(b.heroPower, null, '印は、ターンがたつと消える');
}

// ---- 使い道：子ごとに ----
function use(id, setupFn = () => {}, levels = 20) {
  const t = setup();
  const e = put(t, id, 1);
  const extra = setupFn(t, e) ?? {};
  climaxBy(t, [[e, 100]], levels);
  const ok = withRandom(0, () => t.c.afterClimaxAct(null));
  return { t, e, ok, ...extra };
}
{
  const r = use('princess', () => {}, 40);
  assert.ok(r.ok);
  assert.equal(clonesOf(r.t.c).length - 1, 2, '強く吸ったら、分身がふたり（ふつうの階では、自分も分身）');
  assert.ok(clonesOf(r.t.c).filter((u) => u !== r.e).every((u) => u.heroPower && u.girlBoost > 1), '生まれた分身にも、勇者の力');
  const r1 = use('princess', () => {}, 3);
  assert.equal(clonesOf(r1.t.c).length - 1, 1, '少しなら、ひとり');
}
{
  const r = use('sexyBunny');
  assert.ok(r.e.afterCharge?.uses === B.girls.sexyBunny.after.uses, '胸元に充填');
  const s = r.t.c.aftermathStrikeBoost(r.e, { mpRate: 0.1, label: '光線' });
  assert.ok(s.mpRate > 0.1 && s.label.includes('充填'), `次の光線は強い（${s.mpRate}）`);
  const acts = [{ skillId: 'bunnyBeam', weight: 1 }, { skillId: 'bunnyBow', weight: 1 }];
  r.t.c.aftermathWeights(r.e, acts);
  assert.ok(acts[0].weight > 1 && acts[1].weight === 1, '光線を狙う');
}
{
  const r = use('thighBunny');
  assert.equal(holdChance(r.t.c, r.e), 1, '次は、必ずつかまえる');
}
{
  const r = use('soleImp');
  assert.ok((r.t.exp.strikes ?? []).filter((k) => k.owner === r.e.id).length >= 1, '光る足あと（予告の床）');
  assert.ok(r.t.exp.strikes.some((k) => String(k.label).includes('足あと')));
}
{
  const r = use('nekoMaid', (t) => ({ mate: put(t, 'hipOnee', -2) }));
  const lv0 = r.mate.level;
  assert.ok(r.mate.level > lv0 || r.mate.exp > 0 || r.t.logs.some((x) => String(x).includes('おすそわけ')), 'おすそわけ');
  const r2 = use('nekoMaid');
  assert.ok(r2.e.girlBoost > 1, 'あげる子がいなければ、ぜんぶ自分のもの');
}
{
  const r = use('nigiIdol', (t) => ({ fan: put(t, 'soleImp', -2) }));
  assert.ok(r.fan.cheerUntil > r.t.exp.turnCount && r.e.cheerUntil > r.t.exp.turnCount, 'ミニライブ：まわりの子も強く');
  assert.ok(r.t.c.girlUnitMul(r.fan) > 1);
}
{
  const r = use('traineeSuccubus');
  assert.ok(r.e.trnPromoted && r.e.name.includes('一人前') && r.e.girlBoost > 1, '一人前に進級');
}
{
  // 地形しだいで二人が並べないこともある：組めなければ、階を作り直す（2026-11-27：たまに落ちていた）
  const paired = (r) => r.t.c.bonds.active.some((p) => [p.a, p.b].includes(r.e) && [p.a, p.b].includes(r.mate));
  let r = null;
  for (let k = 0; k < 8 && !(r && paired(r)); k++) r = use('hipOnee', (t) => ({ mate: put(t, 'hipThief', -2) }));
  assert.ok(paired(r), '弟子と、こすり合わせて分け合う');
}
{
  const r = use('bustOnee', (t) => { const k = put(t, 'soleImp', -2); k.hp = 1; return { kid: k }; });
  assert.equal(r.kid.hp, r.kid.maxHp, '抱き寄せて、元気に');
  assert.ok(cheb(r.kid, r.e) <= 1, '抱き寄せる');
}
{
  // 持ち逃げ：逃げて消える → 次の階で、その力で強く
  const r = use('hipThief');
  assert.ok(r.e.hthLoot, '持ち逃げ');
  const kit = GIRL_KITS.hipThief;
  for (let i = 0; i < 10 && r.t.exp.units.includes(r.e); i++) kit.act.call(r.t.c, r.e);
  assert.ok(!r.t.exp.units.includes(r.e), '逃げきって、消えた');
  const carry = r.t.save.currentRun.hthCarry;
  assert.ok(carry > 0, `次の階へ持ち越す（${carry} レベル）`);
  const e2 = put(r.t, 'hipThief', 2);
  const lv = e2.level;
  kit.act.call(r.t.c, e2);
  assert.equal(e2.level, lv + carry, '次に会ったとき、持ち逃げした力で強い');
  assert.equal(r.t.save.currentRun.hthCarry, 0);
}

// ---- 起きなかったら：拘束なら、こすり合わせ ----
{
  const t = setup();
  const e = put(t, 'princess', 1);
  climaxBy(t, [[e, 100]]);
  let rub = 0;
  t.c.startAfterRub = () => { rub += 1; return [e]; };
  withRandom(0.999, () => t.c.afterClimaxAct({ binders: [] }));
  // おひめさまは必ず（chance 1）
  assert.equal(rub, 0);
  const t2 = setup();
  const n = put(t2, 'nekoMaid', 1);
  climaxBy(t2, [[n, 100]]);
  let rub2 = 0;
  t2.c.startAfterRub = () => { rub2 += 1; return [n]; };
  withRandom(0.999, () => t2.c.afterClimaxAct({ binders: [] }));
  assert.equal(rub2, 1, '使い道が起きなければ、いままでどおりこすり合わせ');
}
{
  // ステージ 1 の子にも、使い道（2026-11-23。キス小悪魔：唇の印を残す）
  const t = setup();
  const e = put(t, 'kissDevil', 1);
  climaxBy(t, [[e, 100]]);
  withRandom(0, () => t.c.afterClimaxAct({ binders: [] }));
  assert.ok(t.c.meter('kissDevil.mark') >= B.girls.kissDevil.after.marks, '唇の印が残る');
  t.c.setMeter('kissDevil.mark', 0);
  assert.equal(t.c.meter('kissDevil.mark'), B.girls.kissDevil.after.marks, 'その階のあいだ、印は減らない');
}

// ---- 技で果てた：シーンが閉じたところで、使い道（ほんものの流れ） ----
{
  const t = setup();
  const e = put(t, 'traineeSuccubus', 1);
  const timers = [];
  let now = 0;
  t.c.handlers.get('later')?.clear?.();
  t.c.on('later', ({ sec, fn }) => timers.push({ at: now + (sec ?? 0), fn }));
  t.c.hs.hp = t.c.hs.maxHp = 1e9;
  withRandom(0, () => assert.ok(t.c.startSoloScene([e], { skillId: null, kind: 'skill' })));
  for (let i = 0; i < 80 / 0.05 && (t.c.solo || timers.length); i++) {
    now += 0.05;
    for (const x of timers.splice(0).sort((a, b) => a.at - b.at)) { if (x.at <= now) withRandom(0, () => x.fn()); else timers.push(x); }
    t.c.climax.update(0.05);
  }
  assert.ok(!t.c.solo, 'シーンが閉じた');
  assert.ok(e.trnPromoted, '技で果てたあとも、その子の使い道（一人前に進級）');
}

// ---- 暴発では、力は移らない（あっけない） ----
{
  const t = setup();
  const e = put(t, 'nigiIdol', 1);
  t.c.on('soloScene', () => {});
  t.save.currentRun.expDensity = 2000;
  withRandom(0, () => t.c.tryBurst(e, 'idolHold'));
  assert.equal(t.c.solo?.kind, 'burst');
  t.c.soloPeak();
  assert.equal(t.c.afterState, null, '暴発は、力が移らない');
}
console.log('aftermath: ok');
