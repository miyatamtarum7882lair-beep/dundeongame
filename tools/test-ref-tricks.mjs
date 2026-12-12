// File: tools/test-ref-tricks.mjs
// 2026-12-12：新しい参考資料のしかけ（battle/combatRefTricks.js・data/refTricks.js・docs/girls/ref-tricks.md）
//   A 誓いの契約 ／ C 二人のささやき（台詞だけ） ／ D おあずけ（鍵）：ずっと果てられない、にならないこと ／ F 慣れきった子・搾りの時間・スイッチ・部位ごとに吸うもの
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { weakPct } from '../src/battle/weakness.js';
import { REF_ASKS } from '../src/battle/combatRefTricks.js';
import { TRIBUTE } from '../src/data/refTricks.js';

const R = B.refTricks;
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup({ floor = 2, stageId = 'brothel' } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.floor = floor;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  save.currentRun.gold = 1000;
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(floor);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  exp.combat.summonFloor = { spawned: false, circle: null };
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, p: save.persistent, hs: save.currentRun.hero };
}
const girl = (t, id, dx = 1, dy = 0, lv = 30) => {
  const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, lv);
  u.noticed = true;
  return u;
};

// ================= D おあずけ：ずっと果てられない、を作らない =================
// 1 拘束の中で我慢が底についたまま releaseSec 秒 → その子が開けて、そのまま果てる
{
  const t = setup();
  Object.assign(t.hs, { mp: 800, maxMp: 800 });
  const e = girl(t, 'collarImp');
  t.c.lockStart(e);
  assert.ok(t.c.lockOn(), '鍵がかかった');
  t.c.startBound(e, 'ckTrain', true);
  assert.ok(t.c.bound, '拘束された');
  assert.equal(t.c.mpFloor(), 1, '鍵のあいだは、拘束の中でも我慢は 1 より下がらない');
  t.hs.mp = 1;
  assert.equal(t.c.mpSpent(), false, '鍵のあいだは果てない');
  for (let i = 0; i < R.lock.releaseSec && t.c.lock; i++) t.c.refBindSecond();
  assert.equal(t.c.lock, null, `${R.lock.releaseSec} 秒で、鍵が開けられた`);
  assert.equal(t.hs.mp, 0, '我慢は底');
  assert.equal(t.c.mpFloor(), 0, '鍵が外れると、床は 0');
  assert.ok(t.c.expDensity() > 0, '濃さが溜まった');
  // ふだんの流れ（限界 → 焦らし → 絶頂）へ進み、果てる
  let sec = 0;
  for (; sec < 200 && !t.c.climax.isClimax(); sec += 0.1) t.c.boundUpdate(0.1);
  assert.ok(t.c.climax.isClimax(), `鍵が開いたら、ちゃんと果てる（${sec.toFixed(1)} 秒）`);
}
// 2 決まったターンで切れる（mpFloor は副作用なしの判定）
{
  const t = setup();
  const e = girl(t, 'queenSucc');
  t.c.lockStart(e);
  t.c.startBound(e, 'qsTread', true);
  assert.equal(t.c.mpFloor(), 1);
  t.exp.turnCount = t.c.lock.until + 1;
  assert.equal(t.c.lockOn(), false, '期限を過ぎた');
  assert.equal(t.c.mpFloor(), 0, '片付けの前でも、床は 0 に戻る');
  t.c.lockTurn();
  assert.equal(t.c.lock, null, 'ターンの終わりに片付く');
}
// 3 持ち主が倒れる・いなくなる → 外れる
{
  const t = setup();
  const e = girl(t, 'prefect');
  t.c.lockStart(e);
  e.hp = 0;
  assert.equal(t.c.lockOn(), false, '持ち主が倒れた');
  const e2 = girl(t, 'goldEmpress', 0, 1);
  t.c.lockStart(e2);
  t.exp.removeUnit(e2);
  assert.equal(t.c.lockOn(), false, '持ち主がいなくなった');
}
// 4 負けた・階を移る → 外れる。禁断症状（我慢の最大値）も、階を移ると戻る
{
  const t = setup();
  const e = girl(t, 'collarImp');
  t.c.lockStart(e);
  t.c.defeated = true;
  assert.equal(t.c.lockOn(), false, '負けたら外れる');
  t.c.defeated = false;
  const max0 = t.hs.maxMp;
  t.c.lockAnswer(e, { answer: 'resist' });
  assert.ok(t.hs.maxMp < max0, '断ると、禁断症状');
  assert.ok(t.c.lock, '鍵はそのまま');
  t.run.floor += 1;
  assert.equal(t.c.lockOn(), false, '階が違う');
  t.c.refFloorStart();
  assert.equal(t.c.lock, null, '階の始めに片付く');
  assert.equal(t.hs.maxMp, max0, '我慢の最大値が戻った');
}
// 5 果てたら外れる（鍵の外で果てたとき）
{
  const t = setup();
  const e = girl(t, 'collarImp');
  t.c.lockStart(e);
  t.c.refOnClimax();
  assert.equal(t.c.lock, null);
}
// 6 開けてもらう → 貢ぎ物の約束（次の階で、会いに来る）。お金 → 装備 → 土下座 → レベル
{
  const t = setup();
  const e = girl(t, 'collarImp');
  t.c.lockStart(e);
  t.c.later = () => {};
  t.c.lockAnswer(e, { answer: 'accept' });
  assert.equal(t.c.lock, null, '開いた');
  assert.equal(t.run.lockTribute?.sp, 'collarImp', '貢ぎ物をねだりに来る');
  t.c.later = (_s, fn) => fn();
  t.run.floor += 1;
  t.c.refFloorStart();
  const v = t.c.envoyUnit();
  assert.ok(v?.refEnvoy === 'tribute', '次の階で、会いに来た');
  assert.ok(t.c.refQuiet(v), '弾を撃たない');
  const gold0 = t.run.gold;
  t.c.refAskPending = { skillId: 'lockTribute', tribute: { id: 'gold', gold: 200 }, acceptLine: 'x', timeoutLine: 'x', resistLine: 'x' };
  t.c.envoyAnswer(v, { answer: 'accept' });
  assert.equal(t.run.gold, gold0 - 200, 'お金を差し出した');
  assert.equal(t.run.lockTribute.step, 1, '次は装備');
  assert.equal(t.c.envoy, null, '去っていった');
  assert.equal(TRIBUTE.map((x) => x.id).join(), 'gold,gear,kneel,level');
}

// ================= A 誓いの契約 =================
{
  const t = setup();
  const e = girl(t, 'queenSucc');
  t.c.makeElite?.(e);
  e.hp = Math.floor(e.maxHp * 0.2);
  t.c.stage.canStart = () => true;
  assert.ok(withRandom(0, () => t.c.pactTurn()), '弱ったエリートが、告白してくる');
  assert.ok(t.c.choice && t.c.refAskPending?.skillId === 'pactAsk', '誘いが出た');
  assert.ok(t.c.choiceNotes(e, 'pactAsk').warn, 'いやな予感の一言');
  const ch = t.c.activeChoiceFor('queenSucc', 'pactAsk');
  assert.equal(ch.resistLabel, 'とどめを刺す');
  for (const id of ['pactAsk', 'pactOrder', 'lockAsk', 'lockTribute']) assert.ok(REF_ASKS.has(id));
  // 断る（とどめ）：選択肢で断っても、横へ避けずに答えが返る
  t.c.resolveChoice('resist');
  assert.ok(e.hp <= 0 || !t.exp.units.includes(e), 'とどめを刺した');
}
{
  const t = setup();
  t.c.later = () => {};
  for (const [i, id] of ['queenSucc', 'milkMama', 'collarImp'].entries()) {
    const e = girl(t, id, 1, i - 1);
    t.c.pactAnswer(e, { answer: 'accept' });
  }
  assert.equal(t.run.pacts.length, 3, '契約 3 つ');
  assert.equal(weakPct(t.p, 'pactSlave'), 40, '契約した子の部位に逆らえない');
  assert.deepEqual([...t.p.pactAttrs].sort(), ['bust', 'foot', 'mouth']);
  assert.ok(t.c.weakDrainMul('foot') > t.c.weakDrainMul('hip') * 1.2, '契約した部位で、多く吸われる');
  // 次の階：命令しに来る。断ると契約違反
  t.c.later = (_s, fn) => fn();
  t.run.floor += 1;
  t.c.refFloorStart();
  const v = t.c.envoyUnit();
  assert.ok(v?.refEnvoy === 'pact', '命令しに来た');
  const a = t.run.pacts.find((x) => x.sp === v.speciesId).attr;
  const w0 = weakPct(t.p, a);
  t.c.refAskPending = { skillId: 'pactOrder', order: { id: 'mp', amt: 10, attr: a }, acceptLine: 'x', timeoutLine: 'x', resistLine: 'x' };
  t.c.envoyAnswer(v, { answer: 'resist' });
  assert.ok(weakPct(t.p, a) > w0, '契約違反：その子の部位に弱い');
}

// ================= C 二人のささやき（台詞だけ） =================
{
  const t = setup();
  const said = [];
  t.c.speak = (u, line) => said.push([u.speciesId, line]);
  const a = girl(t, 'milkMama', 0, -1);
  const b = girl(t, 'collarImp', 0, 1);
  t.c.startBound(a, 'mmHold', true);
  t.c.addBoundBinder(b, 'ckTrain');
  assert.equal(t.c.bound.binders.length, 2);
  const mp0 = t.hs.mp;
  for (let i = 0; i < R.cheer.everySec * 2; i++) t.c.cheerSecond(t.c.bound);
  assert.ok(t.c.bound.cheer?.said, 'ささやいた');
  const who = new Set(said.map((x) => x[0]));
  assert.equal(who.size, 2, '二人が交互に');
  assert.equal(t.hs.mp, mp0, '台詞だけ（我慢は変わらない）');
}

// ================= F =================
// 慣れきった子：抜け出しにくい
{
  const t = setup();
  const e = girl(t, 'milkMama');
  t.c.startBound(e, 'mmHold', true);
  const n0 = t.c.getRequiredClicks();
  t.c.escapeBound?.('test');
  t.p.climaxBySp = { milkMama: R.veteran.at };
  const e2 = girl(t, 'milkMama', -1, 0);
  t.c.escapeInvulnTurns = 0;
  t.c.startBound(e2, 'mmHold', true);
  assert.equal(t.c.bound.vetEscapeMul, R.veteran.escapeMul);
  assert.ok(t.c.getRequiredClicks() >= n0, '脱出が少しだけ重い');
}
// 搾りの時間：予告のあと ×1.5
{
  const t = setup();
  const e = girl(t, 'milkMama', 2, 0);
  for (let i = 0; i < R.milkTime.every; i++) { t.exp.turnCount = i; t.c.milkTimeTurn(); }
  assert.ok(e.milkUntil >= t.exp.turnCount, '搾りの時間');
  assert.equal(t.c.refDrainMul(e), R.milkTime.mul);
  t.exp.turnCount = e.milkUntil + 1;
  assert.equal(t.c.refDrainMul(e), 1, '時間が過ぎると戻る');
}
// スイッチ：同じ部位で at 回果てると、触れられただけで我慢がもれる
{
  const t = setup();
  const e = girl(t, 'milkMama');
  t.c.climaxBinders = () => [{ unit: e, attr: 'bust' }];
  for (let i = 0; i < R.switch.at; i++) t.c.refOnClimax();
  assert.ok(t.p.partSwitch?.bust, '胸のスイッチ');
  assert.equal(t.p.climaxBySp.milkMama, R.switch.at, '果てた回数を数える');
  const mp0 = t.hs.mp;
  t.c.switchLeak(e, 'bust');
  assert.ok(t.hs.mp < mp0, '我慢がもれた');
}
// キスで技の封印
{
  const t = setup();
  const e = girl(t, 'collarImp');
  withRandom(0, () => t.c.refSkillHit(e, { skillId: 'ckTrain' }));
  assert.ok(t.c.heroSealed(), 'キスで、技が封じられた');
}
// 会いに来た子：ほかの子の拘束には加わらない。誘いを出せない（すねている）ときは、待たずに去る
{
  const t = setup();
  t.run.pacts = [{ sp: 'queenSucc', name: 'x', attr: 'foot', level: 30 }];
  t.run.floor += 1;
  t.c.refFloorStart();
  const v = t.c.envoyUnit();
  assert.ok(v);
  assert.equal(t.c.refAct(v, true), true, '拘束の番は、何もしない');
  v.moveTo(t.hero.tx + 1, t.hero.ty);
  t.c.temptMemory('queenSucc').sulk = true;
  t.c.refAct(v);
  assert.equal(t.c.envoy, null, '誘いを出せないので、去った');
}
console.log('ref tricks: ok');
