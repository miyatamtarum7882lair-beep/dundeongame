// 2026-11 の手直し：
//   ・経験値の濃さは ×40 を超えると、濃くなりにくい
//   ・遠くからの技で果てたら、その子がそばまで寄ってくる（寄れなければ、触れられないまま果てた描き方）
//   ・絶頂の最中は、言葉責めが入れ替わる（拘束の絶頂・その子のシーン）
//   ・味方の冒険者の格（test-adventurer.mjs にも）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { drainLinesFor, ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { ENEMIES } from '../src/data/enemies.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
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

// ---- 濃さ ×40 からは、濃くなりにくい ----
{
  const t = setup();
  const D = B.expDensity;
  const cap = (D.softCapMul - 1) / D.expPer;
  t.c.hs.mp = 1;
  t.save.currentRun.expDensity = cap - 10;
  const g = t.c.addDensity(110, { full: true });
  assert.ok(Math.abs(g - (10 + 100 * D.softCapGainMul)) < 1e-6, `またぐときは、超えた分だけ ×${D.softCapGainMul}（${g}）`);
  const g2 = t.c.addDensity(100, { full: true });
  assert.ok(Math.abs(g2 - 100 * D.softCapGainMul) < 1e-6, '超えたあとは、ずっと濃くなりにくい');
  t.save.currentRun.expDensity = 0;
  assert.equal(t.c.addDensity(50, { full: true }), 50, '×40 までは、そのまま');
}

// ---- 遠くからの技で果てた：そばへ寄ってくる ----
{
  const t = setup();
  const h = t.hero;
  const e = t.exp.spawnEnemy('kissDevil', h.tx + 3, h.ty, 10);
  const shown = [];
  t.c.on('soloScene', (info) => shown.push(info));
  assert.ok(t.c.startSoloScene([e], { skillId: 'kissTriple', kind: 'skill' }));
  assert.ok(Math.max(Math.abs(e.tx - h.tx), Math.abs(e.ty - h.ty)) <= 1, 'そばまで寄ってきた');
  assert.ok(shown[0].lines.tease || shown[0].lines.see, '体で責める台詞のまま（2026-11-23：キス小悪魔にも、その子の流れ）');
  assert.ok(!shown[0].caption);
  assert.ok(shown[0].lines.drain?.length >= 3, '絶頂の最中の言葉責めがある');
}
{
  // 寄れる場所が無い：触れられないまま果てた（暴発と同じ描き方）
  const t = setup();
  const h = t.hero;
  const e = t.exp.spawnEnemy('kissDevil', h.tx + 3, h.ty, 10);
  t.c.defeatJoinSpot = () => null;
  const shown = [];
  t.c.on('soloScene', (info) => shown.push(info));
  assert.ok(t.c.startSoloScene([e], { skillId: 'kissTriple', kind: 'skill' }));
  assert.equal(Math.max(Math.abs(e.tx - h.tx), Math.abs(e.ty - h.ty)), 3, '動かない');
  assert.ok(!shown[0].lines.tease, '責めの段は無く、いきなり果てる');
  assert.ok(shown[0].caption?.includes('遠く'), '遠くから果てたと分かる');
}

// ---- 言葉責め：5 人とも持っていて、拘束の絶頂の最中に入れ替わる ----
for (const { id } of ENEMIES) assert.ok(ENEMY_DIALOGUE[id]?.lines?.drain?.length >= 4, `${id} の言葉責め`);
assert.ok(drainLinesFor('nobody').length >= 3, '台詞の無い子は、決まり文句');
{
  const t = setup();
  const e = t.exp.spawnEnemy('jitoMaid', t.hero.tx + 1, t.hero.ty, 10);
  const said = [];
  const sp = t.c.speak.bind(t.c);
  t.c.speak = (u, line, o) => { said.push(line); return sp(u, line, o); };
  t.c.startBound(e, 'maidKnee', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  assert.ok(t.c.climax.tryStart({ bound: true, mp: 0 }));
  said.length = 0;
  for (let s = 1; s <= 12; s++) t.c.climaxSecond({ drainMult: 1, progress: s / 20, second: s });
  const drainSaid = said.filter((l) => ENEMY_DIALOGUE.jitoMaid.lines.drain.includes(l));
  assert.ok(drainSaid.length >= 3, `数秒ごとに言葉責め（${drainSaid.length} 回）`);
  assert.ok(new Set(drainSaid).size === drainSaid.length, '同じ台詞をくり返さない');
}

console.log('defeat / scene fixes: ok');
