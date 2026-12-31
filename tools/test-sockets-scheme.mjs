// 2026-11-29：奪った力の枠（battle/girlSockets.js）・意地悪な作戦（battle/combatScheme.js）・背後からのこぼれ拘束
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { socketsOf, socketTake, socketZoneOf } from '../src/battle/girlSockets.js';
import { restoreHeroWeb } from '../src/battle/heroWeb.js';
import { treeMul, treeView, webPickMul } from '../src/battle/skillTree.js';
import { layoutFor } from '../src/data/webLayout.js';
import { isSpillBind, isSpillSkill } from '../src/data/spillSkills.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';

function setup(stageId = 'meadow') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const put = (t, id, dx, dy = 0) => { const p = t.exp.freeNear(t.hero.tx + dx, t.hero.ty + dy); return t.exp.spawnEnemy(id, p.x, p.y, 30); };

// ---- 奪った力の枠：形・宿る・段・入れかわり・効き目・取り返す ----
{
  const L = layoutFor('kissDevil');
  assert.equal(L.nodes.filter((n) => n.kind === 'socket').length, 3, '1 人 3 つの枠');
  assert.equal(socketZoneOf('node', 'cruelM2'), 'cruel');
  assert.equal(socketZoneOf('rare', 'rareBlade'), 'charm');
  assert.equal(socketZoneOf('skill', 'thunder'), 'tease');
  const t = setup();
  const p = t.save.persistent;
  const u = put(t, 'nekoMaid', 2);
  const d0 = treeMul(p, 'nekoMaid', 'climaxDrain', B);
  // 女の子が、こぼれたノードを拾う → 枠に宿る
  t.c.spills().push({ x: u.tx, y: u.ty, kind: 'node', id: 'cruelM1', name: '心の鎧', prev: {}, born: 0, seed: 1 });
  t.c.spillPick(u, t.c.spills()[0]);
  const s1 = socketsOf(p, 'nekoMaid');
  assert.equal(s1[1]?.name, '心の鎧', '心のノード → 系統の枠');
  assert.ok(treeMul(p, 'nekoMaid', 'climaxDrain', B) > d0, '絶頂の瞬間が強くなる');
  assert.ok(treeView(p, 'nekoMaid', B).sockets[1].got, '画面にも');
  // 同じ力：段が上がる
  socketTake(p, 'nekoMaid', { kind: 'node', id: 'cruelM1', name: '心の鎧' });
  assert.equal(socketsOf(p, 'nekoMaid')[1].lv, 2, '同じ力で 2 段');
  // 枠が埋まっていれば、空いた枠へ
  socketTake(p, 'nekoMaid', { kind: 'node', id: 'cruelM2', name: '魔力の器 II' });
  assert.ok(socketsOf(p, 'nekoMaid').filter(Boolean).length === 2, '空いた枠へ');
  // 固有の枠：拾うと育つ
  socketTake(p, 'nekoMaid', { kind: 'skill', id: 'thunder', name: '雷鳴' });
  socketTake(p, 'nekoMaid', { kind: 'node', id: 'charmM0', name: '拳の開放' });
  assert.equal(socketsOf(p, 'nekoMaid').filter(Boolean).length, 3, '3 つとも埋まる（あふれたら上書き）');
  // 取り返す
  p.rp = 9999;
  const before = structuredClone(socketsOf(p, 'nekoMaid'));
  restoreHeroWeb(p);
  assert.deepEqual(socketsOf(p, 'nekoMaid'), before);
  assert.equal(p.rp, 9999);
  assert.ok(webPickMul(p, 'nekoMaid', B) >= 1);
}

// ---- 意地悪な作戦 ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  const acts = () => [{ skillId: 'soleTap', category: 'attack', weight: 1 }, { skillId: 'soleTrip', category: 'special', weight: 1 }, { skillId: 'soleClamp', category: 'bind', weight: 1 }];
  // 3. こぼし続ける（我慢 20%）
  t.c.hs.mp = Math.round(t.c.hs.maxMp * 0.2);
  let a = acts();
  t.c.schemeWeights(e, a, 1);
  assert.ok(isSpillSkill('soleTap') && a[0].weight > 1, 'こぼし続ける：こぼれ技を選びやすい');
  // 1. こぼれのとどめ（我慢 1%）
  t.c.hs.mp = Math.round(t.c.hs.maxMp * 0.01);
  a = acts();
  t.c.schemeWeights(e, a, 1);
  assert.ok(a[0].weight >= B.scheme.finishMul && a[2].weight < 1, 'こぼれのとどめ：こぼれ技だけを狙う');
  // 2. 濃さを育てる（ウィッチ：薄いうちは、果てさせる技を控える）
  const t2 = setup();
  const w = put(t2, 'bustOnee', 1);
  t2.c.hs.mp = Math.round(t2.c.hs.maxMp * 0.05);
  t2.save.currentRun.expDensity = 0;
  const b1 = [{ skillId: 'boHug', category: 'special', weight: 1 }];
  t2.c.schemeWeights(w, b1, 1);
  t2.save.currentRun.expDensity = B.scheme.growUntil + 10;
  const b2 = [{ skillId: 'boHug', category: 'special', weight: 1 }];
  t2.c.schemeWeights(w, b2, 1);
  assert.ok(b2[0].weight > b1[0].weight, `濃くなるまで果てさせない（薄い ${b1[0].weight.toFixed(2)} → 濃い ${b2[0].weight.toFixed(2)}）`);
}

// ---- 背後からの攻撃が得意な子に、こぼれ技 ----
{
  assert.ok(isSpillSkill('thiefShadow') && isSpillSkill('thiefPick'), 'シーフちゃん：忍び足の背後取り・すれ違いのスリ');
  assert.ok(isSpillBind('thiefSpillHold') && SKILL_DEFS.thiefSpillHold.alwaysBack, 'シーフちゃん：背後から抜き取る（こぼれ拘束）');
  assert.ok(isSpillBind('bkSpillBind') && SKILL_DEFS.bkSpillBind.alwaysBack, '背後のバニー：うしろから搾りこぼし');
  assert.ok(ENEMIES_BY_ID.thiefChan.bindSkills.includes('thiefSpillHold') && ENEMIES_BY_ID.backBunny.bindSkills.includes('bkSpillBind'));
  const t = setup();
  const e = put(t, 'thiefChan', 1);
  t.c.bindReachOk = () => true;   // 種によっては、高台の上に出て、体が届かない（ここでは、高さは見ない）
  t.c.startBound(e, 'thiefSpillHold', true, { answer: 'charge', drainMul: 1 });
  assert.ok(t.c.bound?.spill && t.c.bound.isBackBind, '背後からの、こぼれ拘束');
  const n0 = t.c.spills().length;
  for (let i = 0; i < 4 && t.c.bound; i++) { t.c.boundUpdate(1); t.c.boundSecond(); }
  assert.ok(t.c.spills().length > n0, 'こぼれる');
}
console.log('sockets / scheme: ok');
