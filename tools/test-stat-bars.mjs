// 装備をくらべる棒グラフ（src/ui/statBars.js）・届く範囲の絵（src/ui/reachArt.js）・耐性の平均
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { statDiffs, resistAvg, resistLine, STAT_ROWS } from '../src/ui/statBars.js';
import { snapshot, withChange } from '../src/ui/heroStatus.js';
import { WEAPON_INFO, WEAPON_IDS } from '../src/data/weapons.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';

const save = createDefaultSave();
freshDreamHero(save);
// 1. 耐性は 5 部位の平均（小数 1 けた）。部位ごとの値は、カーソルを合わせたときの 1 行
assert.equal(resistAvg({ mouth: 10, bust: 0, hip: 0, foot: 0, hand: 0 }), 2);
assert.equal(resistAvg({ mouth: 1, bust: 0, hip: 0, foot: 0, hand: 0 }), 0.2);
assert.equal(resistAvg({}), 0);
{
  const a = { mouth: 0, bust: 0, hip: 0, foot: 0, hand: 0 }, b = { ...a, bust: 5 };
  assert.ok(resistLine(b, a).includes('0→5') && resistLine(b, a).split('　').length === 5);
}
// 2. 変わるものだけが並ぶ。同じ物なら、何も出ない
const now = snapshot(save, B);
assert.deepEqual(statDiffs(now, now), []);
assert.equal(statDiffs(now, now, { all: true }).length, STAT_ROWS.length);
const fist = snapshot(withChange(save, (s) => { s.currentRun.hero.weapon = 'fist'; s.currentRun.hero.weaponItem = null; }), B);
const rows = statDiffs(now, fist);
assert.ok(rows.find((r) => r.id === 'attack').to > rows.find((r) => r.id === 'attack').from, '拳は、一撃が重い');
assert.ok(rows.find((r) => r.id === 'touch')?.low, 'さわり率は、上がると悪い');
assert.ok(!rows.some((r) => r.id === 'resist'), '武器を替えても、耐性は変わらない');
// 3. どの武器にも、届く範囲の絵がある
for (const id of WEAPON_IDS) assert.ok(WEAPON_INFO[id].cells?.near || WEAPON_INFO[id].cells?.line, `${id}：cells`);
console.log('test-stat-bars: ok');
