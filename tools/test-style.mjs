// 敵の戦い方（data/enemyStyles.js・battle/enemyStyle.js）と、必殺技のとどめ・技で果てたときの吸われ方・暴発の短さ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES } from '../src/data/enemies.js';
import { STYLE_OF, ENEMY_STYLES, styleOf } from '../src/data/enemyStyles.js';
import { toughMulOf as damageTakenMul } from '../src/battle/combatElite.js';   // 硬さ（いまは HP に置き換わる）
import { chebyshev } from '../src/dungeon/gridMath.js';
import { climaxDurationSec } from '../src/battle/climaxController.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  save.currentRun.expDensity = 999;   // 濃さは十分（経験値の味の好みで焦らされない。好みの焦らしは test-afterglow-decoy.mjs）
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const finishStage = (c) => { for (let i = 0; i < 400 && c.director.busy(); i++) c.director.update(0.1); };
const runClimax = (c) => { for (let i = 0; i < 600 && c.climax.isClimax(); i++) c.climax.update(0.1); };
const freeTile = (t, dx, dy) => {
  const x = t.hero.tx + dx;
  const y = t.hero.ty + dy;
  assert.ok(t.exp.walk(x, y) && !t.exp.unitAt(x, y), `空きマス ${dx},${dy}`);
  return [x, y];
};

// 全員に戦い方がある。どの戦い方にも数値がある
{
  for (const e of ENEMIES) assert.ok(STYLE_OF[e.id] && ENEMY_STYLES[STYLE_OF[e.id]], `${e.id} の戦い方`);
  for (const id of Object.keys(ENEMY_STYLES)) assert.ok(B.enemyStyle[id], `${id} の数値`);
  const used = new Set(Object.values(STYLE_OF));
  assert.equal(used.size, Object.keys(ENEMY_STYLES).length, 'どの戦い方も、誰かが使っている');
  assert.equal(styleOf('blondeBunny').id, 'tank');
}

// 打たれ強さ：どっしりは硬く、せっかちは脆い。群れたがりは、仲間が隣にいると硬い
{
  const t = setup();
  const tank = t.exp.spawnEnemy('blondeBunny', ...freeTile(t, 3, 0), 10);
  const rush = t.exp.spawnEnemy('pinkFox', ...freeTile(t, -3, 0), 10);
  assert.equal(damageTakenMul(t.c, tank), B.enemyStyle.tank.tough);
  assert.equal(damageTakenMul(t.c, rush), B.enemyStyle.rush.tough);
  const pack = t.exp.spawnEnemy('blondeMaid', ...freeTile(t, 0, 4), 10);
  assert.equal(damageTakenMul(t.c, pack), 1, 'ひとりのときは、ふつう');
  t.exp.spawnEnemy('kitten', pack.tx + 1, pack.ty, 10);
  assert.equal(damageTakenMul(t.c, pack), B.enemyStyle.pack.allyTough, '仲間が隣にいると硬い');
}

// 技の選び方：術師は技が多く、間合い取りは隣で下がる。誘い上手は誘いの技が多い
{
  const t = setup();
  const sum = (acts, cat) => acts.filter((a) => a.category === cat).reduce((s, a) => s + a.weight, 0);
  const caster = t.exp.spawnEnemy('angelGirl', ...freeTile(t, 1, 0), 10);
  const plain = { ...caster, speciesId: 'nobody' };
  const a1 = t.c.enemyActions(caster, 1, true).actions;
  assert.ok(sum(a1, 'special') > 0 && sum(a1, 'bind') < B.battle.baseWeights.bind, '術師：拘束は少なめ');
  const keep = t.exp.spawnEnemy('blackRibbon', ...freeTile(t, -1, 0), 10);
  const ak = t.c.enemyActions(keep, 1, true).actions;
  assert.ok(ak.some((a) => a.retreat), '間合い取り：隣だと、下がる');
  // 下がると決めたら、本当に離れる
  const intent = { kind: 'move', retreat: true };
  keep.intent = intent;
  const before = chebyshev(keep.tx, keep.ty, t.hero.tx, t.hero.ty);
  const act = withRandom(0.5, () => t.c.enemyDecide(keep, { dist: 1, sees: true }));
  assert.equal(act, 'retreat');
  t.exp.fleeStep(keep, [t.hero]);
  assert.ok(chebyshev(keep.tx, keep.ty, t.hero.tx, t.hero.ty) > before, '下がった');
  void plain;
  t.c.p.awakened = { sig_kitten: true };   // 目覚めたがり（看板の攻めを多めに選ぶ）を外して、誘い上手だけを見る
  const tempter = t.exp.spawnEnemy('kitten', ...freeTile(t, 0, 2), 10);
  const at = t.c.enemyActions(tempter, 2, true).actions;
  const choice = at.find((a) => a.skillId === 'kittenDare');
  const other = at.find((a) => a.category === 'special' && a.skillId !== 'kittenDare');
  assert.ok(choice && other && choice.weight > other.weight * 2, '誘い上手：誘いの技をしつこく');
}

// 待ち伏せ：近くに来るまで動かない。来たら飛び出して、まず捕まえにくる
{
  const t = setup();
  const [x, y] = freeTile(t, 6, 0);
  const e = t.exp.spawnEnemy('tricksterDevil', x, y, 10);
  t.exp.refresh();
  withRandom(0.0, () => t.exp.actEnemy(e, false));
  assert.equal(e.tx, x, '遠いうちは動かない');
  t.c.planIntents();
  assert.equal(e.intent?.kind, 'idle', '予告は様子見');
  e.moveTo(t.hero.tx + 3, t.hero.ty);
  t.exp.refresh();
  withRandom(0.99, () => t.exp.actEnemy(e, false));
  assert.ok(e.ambushSprung, '飛び出した');
  assert.ok(t.logs.some((l) => l.kind === 'ambushSprung'));
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) < 3, '飛びついて、近づいた');
  // 叩かれたら、もう隠れない
  const f = t.exp.spawnEnemy('tricksterDevil', ...freeTile(t, 6, -5), 10);
  f.hp -= 1;
  t.exp.refresh();
  withRandom(0.0, () => t.exp.actEnemy(f, false));
  assert.ok(f.ambushSprung, '叩かれると飛び出す');
}

// 背後取り：近づくと、背中側へ回り込む／どっしり：ときどき歩くのを休む／せっかち：2 歩
{
  const t = setup();
  t.hero.dir = { dx: 0, dy: 1 };   // 下を向いている：背中は上
  const s = t.exp.spawnEnemy('silverBunny', ...freeTile(t, 2, 2), 10);
  const back = { x: t.hero.tx, y: t.hero.ty - 1 };
  const d0 = chebyshev(s.tx, s.ty, back.x, back.y);
  t.exp.styleMove(s);
  assert.ok(chebyshev(s.tx, s.ty, back.x, back.y) < d0, '背中側へ寄った');

  const tank = t.exp.spawnEnemy('blondeBunny', ...freeTile(t, 9, 4), 10);
  const moves = [];
  for (let i = 0; i < B.enemyStyle.tank.restEvery; i++) { const p = tank.tx; t.exp.styleMove(tank); moves.push(tank.tx !== p); }
  assert.ok(moves.includes(false), 'どっしり：ひと休みする');

  const rush = t.exp.spawnEnemy('pinkFox', ...freeTile(t, 10, 0), 10);
  const r0 = chebyshev(rush.tx, rush.ty, t.hero.tx, t.hero.ty);
  t.exp.styleMove(rush);
  assert.equal(chebyshev(rush.tx, rush.ty, t.hero.tx, t.hero.ty), r0 - 2, 'せっかち：2 歩');
}

// 必殺技のとどめ：MP が残りわずかなら、焦らさずに最後まで（その子のシーンへ）
{
  const t = setup();
  const e = t.exp.spawnEnemy('kitten', ...freeTile(t, 1, 0), 10);
  t.c.hs.mp = Math.round(t.c.hs.maxMp * B.solo.finish.below * 0.9);
  let scene = null;
  t.c.on('soloScene', (info) => { scene = info; });
  withRandom(0.99, () => t.c.useSkill(e, 'kittenTease', {}));
  finishStage(t.c);
  assert.ok(t.logs.some((l) => l.kind === 'skillFinish'), 'とどめ');
  assert.ok(scene && scene.units[0] === e, 'その子のシーンになる');
  // MP がたっぷりあれば、とどめは無い（焦らし）
  const u = setup();
  const f = u.exp.spawnEnemy('kitten', ...freeTile(u, 1, 0), 10);
  u.c.hs.mp = u.c.hs.maxMp;
  withRandom(0.99, () => u.c.useSkill(f, 'kittenTease', {}));
  finishStage(u.c);
  assert.ok(!u.logs.some((l) => l.kind === 'skillFinish'));
  // 予告：とどめの線を下回るなら、焦らしの印は付かない
  u.c.hs.mp = Math.round(u.c.hs.maxMp * B.solo.finish.below * 0.9);
  f.intent = { kind: 'special', skillId: 'kittenTease' };
  u.c.markIntentEdge(f);
  assert.equal(f.intent.edge, false, 'とどめの予告');
}

// 技で果てさせた子は、永続技能を覚え、上位技がひらく（レベルのおまけは無い）
{
  const t = setup();
  const e = t.exp.spawnEnemy('kitten', ...freeTile(t, 1, 0), 10);
  t.c.hs.mp = 1;
  assert.ok(t.c.startSoloScene([e], { skillId: 'kittenTease' }));
  runClimax(t.c);
  const st = t.save.persistent.enemyPerks?.kitten;
  assert.ok((st?.bonusSlots?.length ?? 0) + (st?.slots?.length ?? 0) >= 1, '永続技能を覚えた');
  t.c.soloEnd();
}

// 暴発：絶頂が短い
{
  const t = setup();
  const e = t.exp.spawnEnemy('kitten', ...freeTile(t, 1, 0), 10);
  const before = t.save.currentRun.climaxCount ?? 0;
  t.c.hs.mp = 1;
  assert.ok(t.c.startSoloScene([e], { kind: 'burst' }));
  assert.equal(t.c.climax.duration, Math.max(1, Math.round(climaxDurationSec(before) * B.solo.burstSecMul)), '暴発は短い');
  runClimax(t.c);
  t.c.soloEnd();
}

console.log('enemy styles / skill finish / solo growth / short burst: ok');
