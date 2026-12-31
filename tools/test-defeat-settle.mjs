// File: tools/test-defeat-settle.mjs
// 負けのあとの精算：ウェブを空にする場面と、ポイント・女の子の育ち・「失った能力」の台帳が食い違わないか
import assert from 'node:assert/strict';
import { plainFloor } from './testFixtures.mjs';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { createDefaultSave, newRunHero } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';
import { treeLap } from '../src/battle/skillTree.js';
import { socketsOf } from '../src/battle/girlSockets.js';
import { restoreHeroWeb } from '../src/data/heroNodes.js';
import { heroOpenCount } from '../src/battle/heroWeb.js';

performance.now = () => 1000;

function setup(save = createDefaultSave()) {
  const run = save.currentRun;
  run.stageId = 'dungeon';
  run.hero = newRunHero(save.persistent, B.battle.levelUp, 9999);
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  plainFloor(exp);
  exp.arena = null;
  const m = exp.map, x = Math.floor(m.w / 2), y = Math.floor(m.h / 2);
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
    const n = (y + j) * m.w + x + i;
    m.tiles[n] = TILE.FLOOR; m.deco[n] = 0;
    if (m.height) m.height[n] = 0;
  }
  Object.assign(m, { columns: null, posts: null, columnLinks: null, stairMeta: null, arches: null, bridges: null, skyBridges: null });
  m.isVisible = () => true;
  exp.traps = []; exp.units = [exp.hero];
  exp.hero.moveTo(x, y); exp.hero.beginTurn();
  const e = exp.spawnEnemy('kissDevil', x + 1, y, 30);
  e.appearFx = null;
  exp.refresh();
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  return { save, run, p: save.persistent, h: c.hs, c, exp, e };
}

function lose(s) {
  const { c, h, e, exp } = s;
  c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  h.level = 1; h.exp = 2; h.mp = 0;
  c.climax.tryStart({ bound: true, mp: 0 });
  c.loseMatchedExp(2, e);
  c.climax.update(100);
  let time = 0;
  const queue = [];
  c.later = (sec, fn) => queue.push({ at: time + sec, fn });
  let recap = null;
  c.on('defeatRecap', (i) => { recap = i; });
  exp.handleDefeat();
  for (let n = 0; n < 1200 && exp.defeatSeq; n++) {
    time += 0.1;
    queue.sort((a, b) => a.at - b.at);
    while (queue[0]?.at <= time) queue.shift().fn();
    if (!exp.defeatSeq) break;
    c.boundUpdate(0.1);
    c.climax.update(0.1);
  }
  assert.equal(Boolean(exp.defeatSeq), false, '負けの場面が終わる');
  return recap;
}

// 1 回の負けで、勝った子のウェブが何周も育たない。奪った力の枠は、空いた所にだけ宿る
{
  const save = createDefaultSave();
  let first = null;
  for (let i = 1; i <= 3; i++) {
    const s = setup(save);
    const at = s.save.persistent.skillTrees?.kissDevil?.pts;
    const before = Object.values(at ?? {}).reduce((a, b) => a + b, 0);
    lose(s);
    assert.equal(heroOpenCount(s.p), 0, '勇者のウェブは空になる');
    const gain = Object.values(s.p.skillTrees.kissDevil.pts).reduce((a, b) => a + b, 0) - before;
    const cap = B.giveUp.webDrain.growMax * Object.values(B.giveUp.webDrain.points).reduce((a, b) => a + b, 0);
    assert.ok(gain > 0 && gain < cap * 2.5, `${i} 敗めの育ち ${gain}（ノードの分の上限は ${cap}）`);
    const got = socketsOf(s.p, 'kissDevil').map((x) => x?.id);
    assert.ok(got.every(Boolean), '枠が埋まる');
    first ??= got;
    assert.deepEqual(got, first, '次に負けても、宿った力は上書きされない（段だけ上がる）');
    restoreHeroWeb(s.p);
  }
  assert.ok(treeLap(save.persistent, 'kissDevil', B) <= 3, '3 敗で 3 周まで');
}

// レアスキル「雪辱の誓い」と、レアスキルの換金・雪辱の心得は、負けでも効く
{
  const rnd = Math.random;
  const rp = (vow) => {
    let x = 20261231;   // 2 回とも同じ出目で比べる（負けの途中で入る点は、出目で 50 ほど変わる）
    Math.random = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
    const s = setup();
    if (vow) s.p.rareEquip = 'rareVow';
    s.run.gold = 1000;
    const rare = [];
    s.exp.on('relicCashOut', (i) => { if (i.rare) rare.push(i.rp); });
    lose(s);
    Math.random = rnd;
    return { rp: s.p.rp, rare };
  };
  const plain = rp(false);
  const vow = rp(true);
  assert.ok(vow.rp >= plain.rp + B.rareSkills.rpOnReturn, `誓いを着けた負け ${vow.rp} > 着けない負け ${plain.rp}`);
  assert.deepEqual(vow.rare, [B.rareSkills.rpOnReturn], '着けていたレアスキルも換わる');
}

// 「失った能力（戻らない）」に、拠点で戻る物が並ばない（耐性は並ぶ）
{
  const s = setup();
  s.p.resistances.mouth = 40;
  s.c.harvestTake(s.e, 'mana', null, 20);
  s.c.harvestTake(s.e, 'resist', 'mouth', 5);
  const recap = lose(s);
  const labels = recap.ledger.stats.map((x) => x.label);
  assert.ok(labels.some((l) => l.includes('耐性')), '耐性は並ぶ');
  for (const l of ['我慢の最大値', '最大魔力', '魔力']) assert.ok(!labels.includes(l), `「${l}」は拠点で戻る`);
  assert.ok(recap.ledger.girls.some((g) => g.stats.some((x) => x.label === '魔力')), '吸った子の札には、魔力も出る');
}

// 相手のいない負けでも、回想のあとに拠点へ戻る（raceId が無いときだけ旗を立てない、という作りに戻さない）
{
  const src = fs.readFileSync(new URL('../src/app/runFlow.js', import.meta.url), 'utf8');
  assert.match(src, /if \(!exploration\.arena && combat\.defeated\) pendingAfterDefeat/);
}

console.log('test-defeat-settle: ok');
