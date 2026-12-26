// File: tools/test-hero-pose.mjs
// 主人公の姿（2026-12-26）：どのスキルにも姿がある・向いているほうへ手を振る・拘束や倒れの姿が、被弾のあとも続く・歩き出したら攻撃の余韻は終わる・跳ぶ弧
//   data/runSkills.js の SKILL_POSE／battle/combatSkills.js の heroSkillPose・swingPose／battle/combat.js の holdTag／ui/spriteActor.js の hop・actionTail
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { TILE } from '../src/dungeon/generate.js';
import { ACTIVE_SKILLS, SKILL_POSE } from '../src/data/runSkills.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { DungeonView } from '../src/ui/dungeonView.js';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'sprites');
const sheet = { meta: JSON.parse(fs.readFileSync(path.join(DIR, 'hero.a.json'), 'utf8')) };
const T = sheet.meta.tags;

/** 主人公が (5, 5)・dir を向き、敵が at にいる */
function setup(dir = [1, 0], at = [[6, 5]], foe = 'kissDevil') {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 5, ty: 5 });
  const foes = at.map(([tx, ty], i) => new Unit({ id: 2 + i, kind: 'enemy', speciesId: foe, name: '', tx, ty, level: 1, maxHp: 99999 }));
  const units = [hero, ...foes];
  const walk = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30;
  const exp = { hero, units, walk, turnCount: 0, map: { w: 30, h: 30, isWalkable: walk, isVisible: () => true, tileAt: () => TILE.FLOOR }, heroDist: Array.from({ length: 900 }, (_, i) => Math.abs(i % 30 - 5) + Math.abs(Math.floor(i / 30) - 5)), unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null, refresh() {}, removeUnit(u) { units.splice(units.indexOf(u), 1); }, stepToward: () => false,
    enemyDist: (e) => Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty)) };
  hero.dir = { dx: dir[0], dy: dir[1] };
  const combat = new Combat(B, createDefaultSave(), exp), anims = [], hops = [];
  combat.hs.hp = combat.hs.maxHp = 999;
  combat.on('anim', (a) => { if (a.unit === hero) anims.push(a); });
  combat.on('hop', (h) => hops.push(h));
  return { combat, hero, foes, anims, hops, exp };
}

// 1. 表の絵は、主人公のシートにある。武器技でないスキルは、すべて表にある。余りも無い
for (const [id, P] of Object.entries(SKILL_POSE)) {
  assert.ok(ACTIVE_SKILLS.some((s) => s.id === id), `${id} というスキルは無い`);
  assert.ok(P.tag || P.hop > 0, `${id}：姿が無い`);
  if (P.tag) assert.ok(P.tag === 'attack' ? T.attack_side && T.attack_up && T.attack_down : T[P.tag], `${id}：${P.tag} の絵が無い`);
}

// 2. スキルを使うと、姿が出る（使えたものは、1 つ残らず）。向きは、向いているほう
{
  const used = new Set();
  for (const [dir, tag] of [[[1, 0], 'attack_side'], [[-1, 0], 'attack_side'], [[0, 1], 'attack_down'], [[0, -1], 'attack_up']]) for (const s of ACTIVE_SKILLS) for (const near of [1, 2, 3]) {
    const t = setup(dir, [[5 + dir[0] * near, 5 + dir[1] * near]], s.id === 'pressSelf' ? 'hypnoSister' : undefined);   // 押し付けは、清楚なシスターが隣にいるときだけ
    const run = t.combat.save.currentRun;
    run.runSkills = { [s.id]: 1 };
    run.expDensity = 50;
    t.combat.hs.mp = Math.round(t.combat.hs.maxMp / 2);
    if (s.weapon) t.combat.weaponSkillBlocked = ((f) => function (id) { const w = f.call(this, id); return typeof w === 'string' && /武器|装備/.test(w) ? null : w; })(t.combat.weaponSkillBlocked);
    t.combat.hasSkill = () => true;
    if (t.combat.heroSkill(s.id) !== null) continue;
    used.add(s.id);
    const seen = t.anims.filter((a) => a.tag !== 'idle' && a.tag !== 'stop');
    const legs = s.id === 'sprint' && !dir[0];   // 上下へ走るときは、歩きの足
    assert.ok(legs || seen.length || t.hops.length, `${s.name}（${s.id}）：姿が出ない`);
    for (const a of seen.filter((x) => x.tag.startsWith('attack'))) assert.equal(a.tag, tag, `${s.name}：向き ${dir} なのに ${a.tag}`);
  }
  const missed = ACTIVE_SKILLS.filter((s) => !used.has(s.id)).map((s) => s.id);
  assert.deepEqual(missed, [], '1 回も使えなかったスキル（姿を確かめられていない）');
}

// 3. 拘束されているあいだは、スキルの姿で、拘束の姿を消さない
{
  const t = setup();
  t.combat.bound = { binders: [{ unit: t.foes[0] }] };
  t.combat.heroSkillPose('barrier');
  t.combat.heroSkillPose('vault');
  assert.equal(t.anims.length + t.hops.length, 0);
}

// 4. 続けているはずの姿（holdTag）
{
  const { combat: c, hero, foes: [e], exp } = setup();
  const adv = { id: 9, kind: 'adventurer', tx: 8, ty: 8, adv: { down: 0, binders: [] } };
  for (const u of [hero, e, adv, null]) assert.equal(c.holdTag(u), null, 'ふだんは、無い');
  c.bound = { binders: [{ unit: e }] };
  assert.equal(c.holdTag(hero), 'bound');
  assert.equal(c.holdTag(e), 'bind_side', '捕まえている子は、主人公のほうを向いて抱きつく');
  e.tx = 5; e.ty = 4;
  assert.equal(c.holdTag(e), 'bind_down');
  c.bound = null;
  assert.equal(c.holdTag(hero), null, '放されたら、立ち姿');
  assert.equal(c.holdTag(e), null);
  exp.nurse = { id: e.id };
  assert.equal(c.holdTag(hero), 'down', '看病されているあいだは、寝ている');
  exp.nurse = null;
  adv.adv.binders = [e];
  assert.equal(c.holdTag(adv), 'bound');
  adv.adv.down = 3;
  assert.equal(c.holdTag(adv), 'down');
  e.npcHold = adv;
  assert.match(c.holdTag(e), /^bind_/, '冒険者を捕まえている子');
  c.climax.isClimax = () => true;
  assert.equal(c.holdTag(hero), 'bound', '果てている最中は、うなだれたまま');
  c.climax.isClimax = () => false;
  assert.equal(c.holdTag(hero), null);
  c.heroCarry(5);
  assert.equal(c.holdTag(hero), 'bound', '抱えて運ばれているあいだ');
  c.carryUntil = 0;
  c.defeated = true;
  exp.nurse = { id: e.id };
  assert.equal(c.holdTag(hero), null, '敗北の姿は、敗北の場面が決める');
}

// 4b. 場面に合う姿：転ぶ・足が止まる・封印・果て終わり（前は、ぜんぶ、のけぞる絵）
for (const [name, tag, run] of [
  ['転ぶ', 'down', (c) => { c.conditions.addStatus('footTamed', 3); c.lastFootTameLevel = 99; assert.equal(c.stumbleCheck(), true); }],
  ['足がもつれて止まる', 'bound', (c) => c.limitSlowFx()],
  ['封印', 'guard', (c) => c.sealFx({ turns: 3 })],
  ['果て終わり', 'down', (c) => c.onClimaxEvent('climaxEnd', {})]
]) {
  const t = setup();
  run(t.combat);
  const seen = t.anims.filter((a) => a.tag !== 'stop');
  assert.ok(seen.some((a) => a.tag === tag && a.sec > 0), `${name}：${tag} が出ない（${seen.map((a) => a.tag)}）`);
  assert.ok(!seen.some((a) => a.tag === 'hit'), `${name}：のけぞる絵のまま`);
}

// 5. 見た目：被弾が終わったら、拘束の姿へ戻る（同じコマのうちに。立ち姿が挟まらない）
const actor = () => { const v = new SpriteActor({ id: 'hero', x: 0, y: 0, speed: 1 }); Object.defineProperty(v, 'sheet', { get: () => sheet }); return v; };
{
  const u = new Unit({ id: 1, kind: 'hero', speciesId: null, name: '', spriteId: 'hero', tx: 2, ty: 2 });
  const v = actor();
  const view = Object.assign(Object.create(DungeonView.prototype), { views: new Map([[1, v]]), fallen: [], drawnUnits: () => [u], updateFallen() {}, kegareOf: null, viewFor: () => v });
  let held = true;
  view.holdPose = (_, w) => { if (w.action || !held) return; w.play('hit', { once: false }); w.action.loop = true; w.action.back = true; };
  v.play('hit', { once: true });
  for (let i = 0; i < 90; i++) { view.update(1 / 60, { map: null, progress: () => 1 }); assert.ok(v.action, `${i} コマ目に、立ち姿が見えた`); }
  assert.ok(v.action.back, '続く姿へ戻った');
  held = false;
  v.action = null;
  view.update(1 / 60, { map: null, progress: () => 1 });
  assert.equal(v.action, null, '放されたら、戻さない');
}

// 6. 歩き出したら、攻撃・構え・座る姿の余韻は終わる。振っている途中と、のけぞり・逃げる姿は、そのまま
for (const [tag, wait, cut] of [['attack_side', 0.3, true], ['guard', 0.2, true], ['down', 0.3, true], ['attack_side', 0.05, false], ['bound', 0.3, true], ['hit', 0.2, false], ['flee', 0.2, false]]) {
  const v = actor();
  v.gaitStep(0, 0, 0.016);
  v.play(tag, { once: true });
  v.update(wait);
  assert.ok(v.action, `${tag}：${wait} 秒では、まだ続いている`);
  v.gaitStep(0.1, 0, 0.016);
  assert.equal(v.action === null, cut, `${tag}：${wait} 秒で歩き出したとき`);
}

// 7. 跳ぶ：足を開いたまま、体だけが上がって、元の高さへ戻る
{
  const v = actor(), ys = [];
  const g = new Proxy({}, { get: (_, k) => (k === 'getTransform' ? () => ({ a: 1, b: 0 }) : k === 'drawImage' ? (...a) => ys.push(a.at(-3)) : () => {}), set: () => true });
  v.sheet.img = {};
  v.still = true;   // まばたきは、ここでは見ない
  v.x = 100; v.y = 100;
  v.face(1, 0);
  v.gaitStep(0, 0, 0.016);
  const y = () => { ys.length = 0; v.draw(g); return ys[0]; };
  const floor = y();
  v.hop(20, 0.2);
  let top = 0;
  for (let i = 1; i <= 11; i++) { v.gaitStep(i * 0.19, 0, 0.02); if (v.leap) assert.notEqual(v.walkFrame(sheet), T.walk_side.from, '跳んでいるあいだは、足を開いたまま'); top = Math.max(top, floor - y()); v.update(0.02); }
  assert.ok(top >= 19 && top <= 21, `いちばん高いところが ${top} px`);
  assert.equal(v.leap, null);
  v.moving = false; v.gait = null;
  assert.equal(y(), floor, '着いたら、元の高さ');
  v.hop(0, 0.2);
  assert.ok(!v.leap, '高さ 0 は、跳ばない');
}

console.log(`test-hero-pose：OK（スキル ${ACTIVE_SKILLS.length} 個）`);
process.exit();
