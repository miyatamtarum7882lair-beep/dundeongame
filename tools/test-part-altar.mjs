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
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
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
    for (let f = 1; f <= 6; f++) {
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
  assert.ok(floors >= 8, `祭壇のある階（${floors}/24）`);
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
console.log('part-altar: ok');
