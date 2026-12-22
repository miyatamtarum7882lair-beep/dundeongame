// File: tools/test-safe-room.mjs
// 2026-12-12：セーフティルーム（dungeon/safeRoom.js）
//   3 の倍数の階に 5×5 の部屋・どのステージでも・女の子は入れない（弾き出される）・主人公が中なら手を出せない・
//   はじめて入ると HP と我慢がいっぱい（1 回だけ）・レベルもどし薬（吸われたレベルを戻す。吸われていなければ置いたまま）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { safeRoomFloor, SAFE_SIZE, placeSafeRoom, movableFor } from '../src/dungeon/safeRoom.js';
import { TILE, DECO } from '../src/dungeon/generate.js';

assert.equal(SAFE_SIZE, 5);
assert.ok(safeRoomFloor(3, B) && safeRoomFloor(6, B) && safeRoomFloor(9, B));
assert.ok(!safeRoomFloor(1, B) && !safeRoomFloor(2, B) && !safeRoomFloor(4, B));
assert.ok(!safeRoomFloor(3, B, { arena: true }) && !safeRoomFloor(6, B, { boss: true }));

function setup(stageId, floor) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.floor = floor;
  if (stageId === 'brothel') save.currentRun.brothelTop = 10;
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.combat.on('later', ({ fn }) => fn());
  exp.startFloor(floor);
  return { save, exp };
}
const warp = (exp, u, x, y) => { u.tx = x; u.ty = y; u.fromX = x; u.fromY = y; };

// ---- どのステージでも：3 の倍数の階に 5×5（ボスの階は除く） ----
let seen = 0;
for (const stageId of ['dungeon', 'meadow', 'district', 'mansion', 'brothel']) {
  for (const floor of [1, 2, 3, 4, 6]) {
    const { exp } = setup(stageId, floor);
    const r = exp.safeRoom;
    if (floor % 3 !== 0 || exp.map.boss) {
      assert.equal(r, null, `${stageId} ${floor} 階：無い`);
      continue;
    }
    assert.ok(r, `${stageId} ${floor} 階：ある`);
    seen++;
    assert.equal(r.w, 5);
    assert.equal(r.h, 5);
    for (let y = r.y; y < r.y + 5; y++) for (let x = r.x; x < r.x + 5; x++) {
      assert.equal(exp.map.tileAt(x, y), TILE.FLOOR, `${stageId} ${floor}：${x},${y} は床`);
      const u = exp.unitAt(x, y);
      assert.ok(!u || u.kind !== 'enemy', `${stageId} ${floor}：中に女の子はいない`);
    }
    const pots = exp.pickups.filter((p) => p.kind === 'levelPotion');
    assert.equal(pots.length, 1, 'レベルもどし薬が 1 本');
    assert.deepEqual([pots[0].x, pots[0].y], [r.cx, r.cy], 'まん中');
    assert.ok(!exp.pickups.some((p) => p !== pots[0] && exp.inSafeRoom(p.x, p.y)), 'ほかの物は無い');
    assert.ok(!(exp.floorTraps ?? []).some((t) => exp.inSafeRoom(t.x, t.y)), '罠も無い');
    // 外から入れる（主人公の階の始まりから歩いて行ける）
    const dist = exp.climbDistances((x, y) => exp.map.isWalkable(x, y), exp.hero.tx, exp.hero.ty);
    assert.ok(dist[r.cy * exp.map.w + r.cx] >= 0, `${stageId} ${floor}：歩いて行ける`);
  }
}
assert.ok(seen >= 8, `部屋のある階を確かめた（${seen}）`);

// ---- カジノの館：テーブルの列で、開けた 5×5 が無くても、テーブルを片づけて作る（2026-12-22） ----
{
  const w = 30;
  const h = 20;
  const gen = { w, h, tiles: new Array(w * h).fill(TILE.WALL), deco: new Array(w * h).fill(0), rooms: [], start: { x: 3, y: 10 }, stairs: { x: 27, y: 10 } };
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const table = y % 4 === 0 && x > 3 && x < w - 4;
    gen.tiles[y * w + x] = table ? TILE.WALL : TILE.FLOOR;
    if (table) gen.deco[y * w + x] = DECO.CTABLE;
  }
  // 両はしの通路も、5 マスより狭い。岩は 2 マスぶんしか無いので、掘れない
  assert.equal(placeSafeRoom(structuredClone(gen), Math.random, null), null, '片づけなければ、置けない');
  const r = placeSafeRoom(gen, Math.random, movableFor('casino'));
  assert.ok(r?.tidied, 'テーブルを片づけて作った');
  for (let y = r.y; y < r.y + 5; y++) for (let x = r.x; x < r.x + 5; x++) assert.equal(gen.tiles[y * w + x], TILE.FLOOR, '中は、ぜんぶ床');
  assert.equal(movableFor('plaza'), null, 'ほかの街区では、置き物をどけない');
}

// ---- 結界・回復・薬 ----
{
  const { exp, save } = setup('dungeon', 3);
  const r = exp.safeRoom;
  const c = exp.combat;
  const hs = c.hs;
  exp.map.isVisible = () => true;
  // 女の子は入れない：中にいたら弾き出される
  const girl = exp.units.find((u) => u.kind === 'enemy');
  assert.ok(girl, '女の子がいる');
  warp(exp, girl, r.cx, r.cy - 1);
  assert.ok(exp.safeRoomBounce(girl), '弾いた');
  assert.ok(!exp.inSafeRoom(girl.tx, girl.ty), '外へ');
  assert.ok(exp.safeBlocked(girl, r.cx, r.cy) && !exp.safeBlocked(exp.hero, r.cx, r.cy), '女の子だけ入れない');

  // 主人公が入る：HP と我慢が戻る（1 回だけ）
  hs.hp = Math.max(1, Math.floor(hs.maxHp / 3));
  hs.mp = 10;
  warp(exp, exp.hero, r.x, r.y);
  assert.ok(exp.heroSafe());
  assert.ok(exp.safeRoomStep(), '回復した');
  assert.equal(hs.hp, hs.maxHp);
  assert.equal(hs.mp, hs.maxMp);
  hs.mp = 5;
  assert.ok(!exp.safeRoomStep(), '2 回目は回復しない');
  assert.equal(hs.mp, 5);

  // 主人公が中にいるあいだ、女の子は手を出せない（番を使う・中へは入らない）
  warp(exp, girl, r.x - 1, r.y);
  for (let i = 0; i < 20; i++) {
    assert.ok(exp.safeRoomEnemyTurn(girl, false), '待つ');
    assert.ok(!exp.inSafeRoom(girl.tx, girl.ty), '中へは入らない');
  }
  for (let i = 0; i < 10; i++) {
    exp.stepToward(girl);
    assert.ok(!exp.inSafeRoom(girl.tx, girl.ty), '追いかけても、入れない');
  }

  // レベルもどし薬：吸われていなければ、置いたまま
  save.currentRun.entryHero = { ...(save.currentRun.entryHero ?? {}), level: hs.level };
  const pot = exp.pickups.find((p) => p.kind === 'levelPotion');
  const lost0 = c.eco.levelsLostThisRun();
  if (lost0 <= 0) {
    warp(exp, exp.hero, r.cx, r.cy);
    exp.checkPickup(r.cx, r.cy);
    assert.ok(exp.pickups.includes(pot), '吸われていなければ、置いたまま');
  }
  // 吸われた：飲むと戻る
  const before = hs.level;
  hs.level = before - 40;
  const mp0 = hs.maxMp;
  assert.equal(c.eco.levelsLostThisRun(), 40 + Math.max(0, lost0));
  exp.checkPickup(r.cx, r.cy);
  assert.ok(!exp.pickups.includes(pot), '飲んだ');
  assert.equal(hs.level, before + Math.max(0, lost0));
  assert.ok(hs.maxMp >= mp0, '最大の我慢も');
  assert.equal(r.potion, false);
}

// ---- 拠点には無い ----
{
  const save = createDefaultSave();
  const exp = new Exploration(B, save);
  exp.startBase('camp');
  assert.equal(exp.safeRoom, null);
}

console.log('test-safe-room: ok');
