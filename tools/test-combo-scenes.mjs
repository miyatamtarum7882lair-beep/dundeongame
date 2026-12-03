// File: tools/test-combo-scenes.mjs
// 2026-12-04：組み合わせ技の場面（data/comboScenes.js・battle/combatComboScene.js）
//   屋敷のゲストとの組 12 組：技の最中の数と掛け合い・技のあとの余韻のイベント（床・ターンごとの効果・終わり）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { COMBO_BY_ID2 } from '../src/data/girlCombos.js';
import { COMBO_SCENES } from '../src/data/comboScenes.js';
import { STATUSES, STATUS_ALIAS } from '../src/data/conditioning.js';
import { WEAKNESSES } from '../src/data/weaknesses.js';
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

// ---- データ ----
const IDS = Object.keys(COMBO_SCENES);
assert.equal(IDS.length, 12, 'ゲストとの組 12 組に、場面');
const EACH = ['drain', 'atom', 'approach', 'lureNear', 'swallowZone', 'obey'];
const checkFx = (id, f) => {
  assert.ok(EACH.includes(f.do), `${id}：余韻の効果 ${f.do}`);
  if (f.do === 'atom') {
    if (f.f.do === 'status') assert.ok(STATUSES[f.f.id] || STATUS_ALIAS[f.f.id], `${id}：状態 ${f.f.id}`);
    if (f.f.do === 'weak') assert.ok(WEAKNESSES[f.f.id], `${id}：弱さ ${f.f.id}`);
    if (f.f.do === 'meter') assert.ok(ENEMIES_BY_ID[f.f.key.split('.')[0]], `${id}：値 ${f.f.key}`);
  }
  if (f.do === 'obey') for (const g of [...f.good, ...f.bad]) checkFx(id, g);
};
for (const id of IDS) {
  const S = COMBO_SCENES[id];
  const E = COMBO_BY_ID2[id];
  assert.ok(E, `組 ${id}`);
  assert.ok(S.counter?.text && S.lines.length >= E.texts.length, `${id}：数と、一撃ごとの掛け合い`);
  for (const [w] of S.lines) assert.ok(w < E.members.length, `${id}：台詞の子`);
  const A = S.after;
  assert.ok(A.name && A.turns >= 3 && A.color && A.start && A.end && A.lines.length && A.each.length, `${id}：余韻のイベント`);
  for (const f of A.each) checkFx(id, f);
}

// ---- どの組も：技の最中に数が増え、決めのあと余韻が始まり、ターンが過ぎると終わる ----
for (const id of IDS) {
  const E = COMBO_BY_ID2[id];
  const A = COMBO_SCENES[id].after;
  const t = setup();
  const [a, b] = E.members.map((m, i) => t.exp.spawnEnemy(m, t.hero.tx + (i ? -1 : 1), t.hero.ty, 20));
  const calls = [];
  t.c.on('fx', (o) => { if (o?.type === 'callout') calls.push(o.text); });
  t.c.hs.mp = 100000;
  t.c.comboAttack(a, b);
  t.c.bound = null;
  t.c.solo = null;
  const af = t.exp.comboAfters.find((q) => q.id === id);
  assert.ok(af, `${id}：余韻「${A.name}」が始まった`);
  assert.equal(af.left, A.turns);
  if (A.r != null) assert.ok(af.tiles.length >= 1 && af.tiles.some((q) => q.x === t.hero.tx && q.y === t.hero.ty), `${id}：足もとに床`);
  for (let k = 0; k < A.turns; k++) { t.c.bound = null; t.c.solo = null; t.c.comboAfterTurn(); }
  assert.ok(!t.exp.comboAfters.some((q) => q.id === id), `${id}：余韻は ${A.turns} ターンで終わる`);
}

// ---- 子猫のしつけ：待てば「いい子」、動けば「お仕置き」 ----
{
  const t = setup();
  const [a, b] = ['tamer', 'nekoMaid'].map((m, i) => t.exp.spawnEnemy(m, t.hero.tx + (i ? -1 : 1), t.hero.ty, 20));
  t.c.comboSceneFinish({ entry: COMBO_BY_ID2.kittenTraining, def: { name: 'x' }, a, b });
  t.c.bound = null;
  t.exp.lastWaitTurn = t.exp.turnCount;
  const tame0 = t.c.meter('tamer.tame');
  t.c.comboAfterTurn();
  assert.ok(t.c.meter('tamer.tame') > tame0, '待てた：なつき度が上がる');
  t.exp.lastWaitTurn = -99;
  const mp0 = t.c.hs.mp;
  t.c.comboAfterTurn();
  assert.ok(t.c.hs.mp < mp0, '動いた：お仕置きで削られる');
}
// ---- 粘液の苗床：床の範囲のこぼれは、飲み込まれる ----
{
  const t = setup();
  const [a, b] = ['glassSaint', 'gooGirl'].map((m, i) => t.exp.spawnEnemy(m, t.hero.tx + (i ? -1 : 1), t.hero.ty, 20));
  t.c.comboSceneFinish({ entry: COMBO_BY_ID2.slimeBed, def: { name: 'x' }, a, b });
  t.c.bound = null;
  t.c.spillFrom(null, 3, { near: true, label: 'test' });
  const zone = t.exp.comboAfters[0].tiles;
  const inZone = () => t.c.spills().filter((s) => zone.some((q) => q.x === s.x && q.y === s.y)).length;
  if (inZone() > 0) {
    t.c.comboAfterTurn();
    assert.equal(inZone(), 0, '床のこぼれは、黒い粘液の子に飲み込まれた');
  }
}
// ---- ふたりのママ：交代で寄ってくる（主人公は動かない） ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('milkMama', t.hero.tx + 4, t.hero.ty, 20);
  const b = t.exp.spawnEnemy('pamperOnee', t.hero.tx - 4, t.hero.ty, 20);
  const hx = t.hero.tx;
  const hy = t.hero.ty;
  t.c.comboSceneFinish({ entry: COMBO_BY_ID2.twoMamas, def: { name: 'x' }, a, b });
  t.c.bound = null;
  t.c.comboAfterTurn();
  t.c.comboAfterTurn();
  assert.equal(t.hero.tx, hx);
  assert.equal(t.hero.ty, hy, '主人公は、勝手に歩かない');
  assert.ok(Math.max(Math.abs(a.tx - hx), Math.abs(a.ty - hy)) <= 1 || Math.max(Math.abs(b.tx - hx), Math.abs(b.ty - hy)) <= 1, 'ママが、そばへ寄ってきた');
}
console.log('test-combo-scenes: ok');
