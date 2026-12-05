// File: tools/test-drain-scene.mjs
// 2026-12-05：強いドレインの前の、一枚絵と台詞（battle/combatDrainScene.js・data/drainScenes.js）
//   と、甘い香りの大広間（入ると囲まれる）はステージ 1 だけ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_SCENES, CARRY_SCENES } from '../src/data/drainScenes.js';
import { swapWithHero } from '../src/battle/girls/hipThief.js';

// ---- 甘い香りの大広間（霧・入ると囲まれる）：ステージ 1 だけ（広間の部屋そのものは、城のロビーなどにも使う） ----
{
  const hallsOf = (st) => {
    let n = 0;
    for (let k = 0; k < 12; k++) {
      const save = createDefaultSave();
      save.currentRun.stageId = st;
      save.currentRun.seed = 1000 + k * 37;
      const exp = new Exploration(B, save);
      exp.startFloor(1);
      n += exp.halls.length;
    }
    return n;
  };
  assert.ok(hallsOf('dungeon') > 0, 'ステージ 1 では、霧の大広間がある');
  for (const st of ['meadow', 'district', 'mansion', 'brothel']) assert.equal(hallsOf(st), 0, st + ' では、囲まれない');
}

// ---- 表：台詞は 3 行ずつ ----
for (const S of [...Object.values(SKILL_SCENES), ...Object.values(CARRY_SCENES)]) {
  assert.ok(S.title && S.tag);
  for (const set of S.rounds ? S.rounds.flat() : S.lines) assert.equal(set.length, 3, `${S.title}：3 行`);
}

function setup(stageId = 'meadow') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const banners = [];
  const lines = [];
  exp.combat.on('skillName', (b) => banners.push(b));
  exp.combat.on('skillLine', (l) => lines.push(l));
  return { exp, c: exp.combat, hero: exp.hero, banners, lines };
}
const play = (t) => { for (let i = 0; i < 400 && t.c.director.busy(); i++) t.c.director.update(0.05); };

// ---- お尻シーフ：入れ替えられたあとの壁ぎわの技 → 一枚絵と 3 行 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hipThief', t.hero.tx + 1, t.hero.ty, 20);
  assert.equal(t.c.drainSceneFor(e, 'hthWall'), null, '入れ替えられていなければ、出ない');
  swapWithHero(t.c, e);
  t.banners.length = 0;
  t.lines.length = 0;
  t.c.useSkill(e, 'hthWall', {});
  play(t);
  const b = t.banners.find((x) => x.key === 'hthWall');
  assert.ok(b?.ultimate && b.raceId === 'hipThief' && b.tag === SKILL_SCENES.hthWall.tag, '一枚絵の帯');
  const said = t.lines.filter((l) => l.name === e.name).map((l) => l.line);
  assert.ok(SKILL_SCENES.hthWall.lines.some((set) => set.every((l) => said.includes(l))), '3 行とも、字幕で言う');
}
// ---- ハメハメ：回ごとの台詞 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hipThief', t.hero.tx + 1, t.hero.ty, 20);
  for (const r of [1, 2, 3]) {
    e.hthRound = r;
    const s = t.c.drainSceneFor(e, 'hthHame');
    assert.ok(SKILL_SCENES.hthHame.rounds[r - 1].some((set) => set === s.lines), `${r} 回目の台詞`);
  }
}
// ---- 運ばれた先：一枚絵と台詞のあとで、責めが始まる ----
for (const dest of Object.keys(CARRY_SCENES)) {
  const t = setup();
  const e = t.exp.spawnEnemy('sweetOnee', t.hero.tx + 1, t.hero.ty, 20);
  let arrived = false;
  t.c.carryHeroTo(e, { x: t.hero.tx, y: t.hero.ty + 2 }, { dest, destAt: { x: 0, y: 0 }, arrive: () => { arrived = true; } });
  assert.ok(arrived, `${dest}：着いた`);
  assert.ok(t.banners.some((b) => b.key === `carry:${dest}` && b.raceId === 'sweetOnee'), `${dest}：運んだ子の一枚絵`);
  assert.equal(t.lines.filter((l) => l.name === e.name).length, 3, `${dest}：3 行`);
}
console.log('drain scene: ok');
