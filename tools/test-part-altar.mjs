// File: tools/test-part-altar.mjs
// 2026-12-03：部位の祭壇（battle/combatPartAltar.js）：置かれ方・運ばれる先・着いた先の儀式・胸と尻の痕は出さない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { weakPct } from '../src/battle/weakness.js';
import { ALTAR_ATTRS } from '../src/battle/combatPartAltar.js';

function setup(stageId = 'district') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.fountain = null;
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}

// ---- 5 つの部位 ----
assert.deepEqual([...ALTAR_ATTRS].sort(), ['bust', 'foot', 'hand', 'hip', 'mouth']);
assert.deepEqual(B.bodyMark.skipAttrs, ['bust', 'hip'], '胸・尻の痕は残さない');

// ---- 置かれ方：歩ける床・段の上でない・祭壇どうしは離れている ----
{
  const seen = new Set();
  let floors = 0;
  for (const st of ['dungeon', 'meadow', 'district', 'brothel']) {
    for (let k = 0; k < 12; k++) {   // 1〜6 階を 2 回ずつ（2026-12-04：名所が場所を取るようになり、24 階では、ときどき線を割った）
      const f = 1 + (k % 6);
      const save = createDefaultSave();
      save.currentRun.stageId = st;
      const exp = new Exploration(B, save);
      exp.startFloor(f);
      for (const a of exp.partAltars ?? []) {
        assert.ok(exp.map.isWalkable(a.x, a.y), `${st} ${f} 祭壇は歩ける床`);
        assert.ok(ALTAR_ATTRS.includes(a.attr));
        seen.add(a.attr);
      }
      const L = exp.partAltars ?? [];
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) assert.ok(Math.max(Math.abs(L[i].x - L[j].x), Math.abs(L[i].y - L[j].y)) > 6, '祭壇どうしは離れている');
      if (L.length) floors += 1;
    }
  }
  assert.ok(floors >= 14, `祭壇のある階（${floors}/48）`);
  assert.ok(seen.size >= 4, `いろいろな部位（${[...seen].join(',')}）`);
}

// ---- 運ばれる先：その部位の子は、運び手でなくても、自分の部位の祭壇へ ----
for (const [sp, attr] of [['bustSuccubus', 'bust'], ['peachGal', 'hip'], ['kissDevil', 'mouth']]) {
  const t = setup();
  t.exp.partAltars = [{ x: t.hero.tx + 4, y: t.hero.ty, attr, offered: 0 }];
  const e = t.exp.spawnEnemy(sp, t.hero.tx - 1, t.hero.ty, 30);
  assert.ok(t.c.altarCarrier(e), `${sp} は ${attr} の祭壇へ運べる`);
  const r = Math.random; Math.random = () => 0;
  let it;
  try { it = t.c.carryDestIntent(e, 1); } finally { Math.random = r; }
  assert.equal(it?.kind, 'carry', `${sp}：運ぶ予告`);
  assert.equal(e.tactic?.dest, 'altar');
  assert.equal(e.tactic?.attr, attr);
  // 実行：運ばれて、祭壇の儀式
  let lostSum = 0;
  const add0 = t.c.altarAdd.bind(t.c);
  t.c.altarAdd = (sp2, lost, o) => { lostSum += lost; return add0(sp2, lost, o); };
  const boost0 = e.girlBoost ?? 1;
  const w0 = weakPct(t.save.persistent, attr);
  e.tactic.at = 0;
  t.c.tacticAct(e, 1);
  const a = t.exp.partAltars[0];
  assert.ok(Math.max(Math.abs(t.hero.tx - a.x), Math.abs(t.hero.ty - a.y)) <= 1, `${attr}：祭壇まで運ばれた`);
  assert.ok(a.offered >= (B.partAltar.beats ?? 3), `${attr}：捧げもの ${a.offered}`);
  assert.ok(weakPct(t.save.persistent, attr) > w0, `${attr}：弱さが刻まれた`);
  assert.ok((e.girlBoost ?? 1) > boost0, `${attr}：その部位の子が強くなった`);
  assert.ok(lostSum > 0, `${attr}：経験値が祭壇に捧げられた（${lostSum}）`);
}

// ---- ちがう部位の祭壇しか無ければ、運び手でない子は運ばない ----
{
  const t = setup();
  t.exp.partAltars = [{ x: t.hero.tx + 4, y: t.hero.ty, attr: 'foot', offered: 0 }];
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx - 1, t.hero.ty, 30);
  assert.ok(!t.c.altarCarrier(e));
  const r = Math.random; Math.random = () => 0;
  try { assert.ok(!t.c.carryDestIntent(e, 1), '自分の部位でない祭壇へは運ばない'); } finally { Math.random = r; }
}
// ---- 2026-12-04：はじめて運ばれた祭壇で、刻印「祭壇の寝床癖」。刻印があると、責めが 2 回多く、刻まれる弱さが倍。2 回目からは、捧げる量が増える ----
{
  const t = setup();
  delete t.save.persistent.weak?.altarMark;
  t.exp.partAltars = [{ x: t.hero.tx + 1, y: t.hero.ty, attr: 'bust', offered: 0 }];
  const e = t.exp.spawnEnemy('bustSuccubus', t.hero.tx - 1, t.hero.ty, 30);
  const pours = [];
  const p0 = t.c.altarPour.bind(t.c);
  t.c.altarPour = (u, sp, d, o) => { pours.push(d); return p0(u, sp, d, o); };
  const spot = t.c.altarSpots()[0];
  const w0 = weakPct(t.save.persistent, 'bust');
  t.c.altarRite(e, spot);
  assert.ok(weakPct(t.save.persistent, 'altarMark') > 0, 'はじめての祭壇で、刻印');
  assert.equal(pours.length, B.partAltar.beats + 1, '1 回目：beats 回と、最後');
  assert.equal(weakPct(t.save.persistent, 'bust') - w0, B.partAltar.weakPct, '1 回目の弱さ');
  pours.length = 0;
  const w1 = weakPct(t.save.persistent, 'bust');
  t.c.altarRite(e, spot);
  assert.equal(pours.length, B.partAltar.beats + 3, '刻印：責めが 2 回多い');
  assert.ok(Math.abs(pours[0] - B.partAltar.pourDrops * (1 + B.carryDest.again)) < 1e-9, '2 回目：捧げる量が増える');
  assert.equal(weakPct(t.save.persistent, 'bust') - w1, B.partAltar.weakPct * 2, '刻印：刻まれる弱さが倍');
  assert.equal(t.run.carryVisits.altar, 2);
}
// ---- 刻印があると、その先へ運ばれやすい・祭壇の近くでは運ばれやすい ----
{
  const t = setup();
  t.exp.partAltars = [{ x: t.hero.tx + 1, y: t.hero.ty, attr: 'bust', offered: 0 }];
  const spot = t.c.altarSpots()[0];
  delete t.save.persistent.weak?.altarMark;
  const near = t.c.carryDestChance(spot);
  assert.ok(near > B.partAltar.carryChance, `祭壇のそばでは運ばれやすい（${near}）`);
  t.save.persistent.weak.altarMark = 50;
  assert.ok(t.c.carryDestChance(spot) > near, '刻印で、もっと運ばれやすい');
}
// ---- 2026-12-08：儀式のあとは祭壇の虜・捧げものの入った祭壇のそばで我慢が削れる ----
{
  const t = setup();
  t.exp.partAltars = [{ x: t.hero.tx + 1, y: t.hero.ty, attr: 'bust', offered: 0 }];
  const e = t.exp.spawnEnemy('bustSuccubus', t.hero.tx - 1, t.hero.ty, 30);
  const mp0 = t.c.hs.mp;
  assert.equal(t.c.altarTurn(), 0, '捧げもののない祭壇は、呼ばない');
  assert.equal(t.c.hs.mp, mp0);
  const spot = t.c.altarSpots()[0];
  t.c.altarRite(e, spot);
  assert.ok(t.c.buffs.has('altarThrall'), '儀式のあと、祭壇の虜');
  assert.ok(t.c.buffs.mult('drainTaken') >= B.partAltar.thrallDrainMul - 1e-9, '吸われる量が増える');
  assert.ok(t.exp.partAltars[0].offered > 0);
  t.c.bound = null; t.c.solo = null;
  t.c.hs.mp = t.c.hs.maxMp;
  const cut = t.c.altarTurn();
  assert.ok(cut > 0 && t.c.hs.mp < t.c.hs.maxMp, `祭壇のそばで、我慢が削れる（${cut}）`);
  t.hero.moveTo(t.hero.tx + 5, t.hero.ty);
  if (Math.max(Math.abs(t.exp.partAltars[0].x - t.hero.tx), Math.abs(t.exp.partAltars[0].y - t.hero.ty)) > B.partAltar.aura.range) assert.equal(t.c.altarTurn(), 0, '離れれば、削れない');
}
console.log('part-altar: ok');
