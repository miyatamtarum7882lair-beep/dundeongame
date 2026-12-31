// File: tools/test-mansion-combos.mjs
// 2026-12-01：夢見の屋敷（ステージ 4）の組み合わせ（data/girlCombos.js の show つきの組・battle/comboShows.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_COMBOS } from '../src/data/girlCombos.js';
import { COMBO_HOMES } from '../src/data/comboHome.js';
import { COMBO_SHOWS } from '../src/battle/comboShows.js';
import { COMBO_STYLES, comboStyleOf, STYLE_IDS } from '../src/battle/comboStyles.js';
import { stageRoster } from '../src/data/stages.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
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
// 2026-12-10 組み合わせの改革：屋敷の組＝部屋の組（data/comboHome.js）と、メイド長の組。どの組にも屋敷の子がいる
const mine = GIRL_COMBOS.filter((c) => c.show && !c.guest && (COMBO_HOMES[c.id].includes('mansion') || (COMBO_HOMES[c.id].includes('boss') && c.members.some((m) => ENEMIES_BY_ID[m]?.stage === 4))));

// ---- データ：屋敷の 16 人は、みな組がある。組ごとに固有の演出 ----
assert.equal(mine.length, 29);   // 2026-12-31：ご奉仕メイドちゃんの 2 組を足した。2026-12-10 改革：ゲストどうしの組を部屋から外し、経験値の宴・ねこねこご奉仕・宴の余興を足した
for (const c of mine) assert.ok(c.members.some((m) => ENEMIES_BY_ID[m]?.stage === 4), `${c.id}：屋敷の子がいる`);
for (const id of stageRoster('mansion')) assert.ok(mine.some((c) => c.members.includes(id)), `${id} は屋敷の組がある`);
for (const c of mine) {
  const S = COMBO_SHOWS[c.show];
  assert.ok(S?.start && S.hit && S.finish, `${c.id}：固有の演出`);
}

// ---- どの組も、技が最後まで出る（固有の演出・効果） ----
for (const E of mine) {
  const t = setup();
  if (E.id === 'backWash') t.exp.fountain = { x: t.hero.tx + 4, y: t.hero.ty, offered: 0 };
  const units = E.members.map((m, i) => t.exp.spawnEnemy(m, t.hero.tx + SPOTS[i][0], t.hero.ty + SPOTS[i][1], 20));
  assert.ok(units.every(Boolean), `${E.id}：みんな出た`);
  const strikes = [];
  t.c.on('charmStrike', (o) => strikes.push(o));
  const combo = t.c.comboOf(units[0], units[1], units[2] ? { entry: E, unit: units[2] } : null);
  assert.equal(t.c.comboEntry(combo)?.id, E.id, `${E.id}：組として選ばれる`);
  t.c.hs.mp = 100000;
  t.c.comboAttack(units[0], units[1], units[2] ? { third: { entry: E, unit: units[2] } } : {});
  // 2026-12-02：一枚絵を左右から押し当てない。組ごとの動きの型（battle/comboStyles.js）で見せる
  assert.equal(strikes.filter((s) => s.side === 'left' || s.side === 'right').length, 0, `${E.id}：一枚絵を左右から押し当てない`);
  assert.ok(COMBO_STYLES[COMBO_SHOWS[E.show].style], `${E.id}：動きの型がある`);
  // 組ごとの効果
  const run = t.run;
  if (E.id === 'walkiesPaw') assert.ok((run.relics ?? []).some((r) => r.id === 'collarLeash'), '首輪とリード');
  if (E.id === 'cradleFootrest') assert.ok(run.shrinkUntil > 0, '小さくされた');
  if (E.id === 'confessSanctify') assert.ok(t.c.barriers().length > 0 || t.exp.barriers?.length > 0, '告解の檻');
  if (E.id === 'foxPair' || E.id === 'foxWedding') assert.ok(t.exp.units.some((u) => u.decoyOf != null || u.foxCloneOf != null || /分身/.test(u.name ?? '')), '狐の分身');
  if (E.id === 'thousandLullaby') assert.ok(run.bodyUnder, '胸の下敷き');
  if (E.id === 'maidService') assert.ok((run.relics ?? []).some((r) => r.id === 'servantCollar'), '召使いの首輪');
  if (E.id === 'puppetDance') assert.ok((run.relics ?? []).some((r) => r.id === 'goldAnklet'), '金の足輪');
}
// 採点と谷間：爆乳サキュバスのそばへ
{
  const t = setup();
  const a = t.exp.spawnEnemy('smugAngel', t.hero.tx + 1, t.hero.ty, 20);
  const b = t.exp.spawnEnemy('secretarySucc', t.hero.tx - 4, t.hero.ty, 20);
  t.c.hs.mp = 100000;
  t.c.comboAttack(a, b);
  assert.ok(Math.max(Math.abs(t.hero.tx - b.tx), Math.abs(t.hero.ty - b.ty)) <= 1, '爆乳サキュバスのそばへ、運ばれた');
}
// ---- 湧き：片方が出ると、相方を連れてくる ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('tamer', t.hero.tx + 4, t.hero.ty, 20);
  const r = Math.random;
  Math.random = () => 0;
  try { t.c.synergyInvite(); } finally { Math.random = r; }
  assert.ok(t.exp.units.some((u) => u.speciesId === 'brattyMaid' || u.speciesId === 'skirtMaid' || u.companionOf === a.id), '組の相方を連れてきた');
}
console.log('mansion combos: ok');

// ---- 組ごとに、動きの型が分かれる（2026-12-02） ----
{
  const used = new Set(mine.map((E) => COMBO_SHOWS[E.show].style));
  assert.ok(used.size >= 6, '固有の演出の型が、いろいろ');
  const names = ['甘い挟み撃ち', '二重のキス', '足と胸', 'もみくちゃ', 'ごほうび', 'しっぽ', 'おねだり', '囁き'];
  const g = new Set(names.map((name) => comboStyleOf({ def: { name } })));
  assert.ok(g.size >= 4, '汎用の技も、名前で型が分かれる');
  assert.ok(STYLE_IDS.length >= 8);
}
console.log('mansion combo styles ok');
