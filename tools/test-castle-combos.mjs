// File: tools/test-castle-combos.mjs
// 2026-12-05：淫魔城（最後のステージ）の組み合わせ（data/girlCombos.js の show つきの組のうち、ステージ 5 の子の組・battle/comboShows.js の castleShow）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_COMBOS } from '../src/data/girlCombos.js';
import { COMBO_SHOWS } from '../src/battle/comboShows.js';
import { COMBO_STYLES } from '../src/battle/comboStyles.js';
import { stageRoster } from '../src/data/stages.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  save.currentRun.gold = 1000;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(2);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 6; y < exp.map.h - 6 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const SPOTS = [[1, 0], [-1, 0], [0, 1]];
const FORMER_GUEST = new Set(['maidTraining', 'collarDelivery', 'pastureMilk', 'grassSecret', 'pocketPlead', 'lastTrain', 'shrinkLesson', 'banquetDance']);   // 2026-12-10：子の付け替えで、同じステージの子どうしになった元のゲストとの組
const mine = GIRL_COMBOS.filter((c) => !c.guest && !FORMER_GUEST.has(c.id) && c.members.some((m) => (ENEMIES_BY_ID[m]?.homeStage ?? ENEMIES_BY_ID[m]?.stage) === 5));   // ゲストとの組（2026-12-05）は、test-stage-guests

// ---- データ：いじめっ子のほかの 22 人は、みな組がある。いじめっ子は組に入らない（主人公専門。取り巻きを作らない） ----
assert.equal(mine.length, 13, '2 人組 10・3 人組 3');
for (const id of stageRoster('brothel')) {
  if ((ENEMIES_BY_ID[id]?.homeStage ?? ENEMIES_BY_ID[id]?.stage) !== 5) continue;   // 2026-12-10：城へ移ってきた子（小さくする魔女）は、元のステージの組
  if (id === 'bully') assert.ok(!mine.some((c) => c.members.includes(id)), 'いじめっ子は、組に入らない');
  else assert.ok(mine.some((c) => c.members.includes(id)), `${id} は淫魔城の組がある`);
}
for (const c of mine) {
  const S = COMBO_SHOWS[c.show];
  assert.ok(S?.start && S.hit && S.finish && COMBO_STYLES[S.style], `${c.id}：固有の演出と動きの型`);
}

// ---- どの組も、技が最後まで出る（固有の演出・効果） ----
for (const E of mine) {
  const t = setup();
  const units = E.members.map((m, i) => t.exp.spawnEnemy(m, t.hero.tx + SPOTS[i][0], t.hero.ty + SPOTS[i][1], 20));
  assert.ok(units.every(Boolean), `${E.id}：みんな出た`);
  const combo = t.c.comboOf(units[0], units[1], units[2] ? { entry: E, unit: units[2] } : null);
  assert.equal(t.c.comboEntry(combo)?.id, E.id, `${E.id}：組として選ばれる`);
  t.c.hs.mp = 100000;
  const weak0 = JSON.stringify(t.save.persistent.weak ?? {});
  t.c.comboAttack(units[0], units[1], units[2] ? { third: { entry: E, unit: units[2] } } : {});
  assert.notEqual(JSON.stringify(t.save.persistent.weak ?? {}), weak0, `${E.id}：弱さが進む`);
  const run = t.run;
  const gear = (id) => (run.relics ?? []).some((r) => r.id === id);
  if (E.id === 'crestTongue') assert.ok(gear('lewdCrest'), '淫紋');
  if (E.id === 'bellRush') assert.ok(gear('bellCollar'), '鈴の首輪');
  if (E.id === 'lootTribute') assert.ok(gear('petCollar') && run.gold < 1000, 'ペットの首輪と、お金');
  if (E.id === 'scentQueue') assert.ok(run.bodyUnder, 'お尻の下敷き');
  if (E.id === 'throneFootrest' || E.id === 'castleLords') assert.ok(t.c.meter('clawFiend.tribute') > 0, '献上');
}
// 城の主たちの宴：玉座の主（爪の大悪魔）のそばへ、運ばれる
{
  const t = setup();
  const a = t.exp.spawnEnemy('clawFiend', t.hero.tx - 4, t.hero.ty, 20);
  const b = t.exp.spawnEnemy('queenSucc', t.hero.tx + 1, t.hero.ty, 20);
  const c3 = t.exp.spawnEnemy('violetHorn', t.hero.tx, t.hero.ty + 1, 20);
  const E = mine.find((x) => x.id === 'castleLords');
  t.c.hs.mp = 100000;
  t.c.comboAttack(a, b, { third: { entry: E, unit: c3 } });
  assert.ok(Math.max(Math.abs(t.hero.tx - a.tx), Math.abs(t.hero.ty - a.ty)) <= 1, '爪の大悪魔のそばへ、運ばれた');
}
console.log('castle combos: ok');
