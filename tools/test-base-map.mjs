// 拠点マップ（dungeon/baseMap.js・exploration.startBase）：野営地（門・置き物・仲間）と面影の間（全キャラの立ち姿）。歩いて、ぶつかる（E）と調べる。魔法陣で行き来する（2026-12-06）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES } from '../src/data/enemies.js';
import { STAGES } from '../src/data/stages.js';
import { BASE_PROPS, CAMP_BUDDY_SPOTS } from '../src/dungeon/baseMap.js';
import { TILE } from '../src/dungeon/generate.js';

const save = createDefaultSave();
freshDreamHero(save);
const exp = new Exploration(B, save);
exp.startBase();
const seen = [];
exp.on('baseInteract', (u) => seen.push(u));

assert.ok(exp.base, '拠点モード');
assert.equal(exp.units.filter((u) => u.kind === 'enemy').length, 0, '敵はいない');
const doors = exp.units.filter((u) => u.kind === 'prop' && u.prop.kind === 'door');
assert.equal(doors.length, 5, '扉は 5 つ');
assert.deepEqual(doors.map((d) => d.prop.stageId), STAGES.slice(0, 5).map((s) => s.id), 'ステージの順');
assert.ok(doors.every((d) => exp.units.every((u) => u.ty >= d.ty)), '扉は上側（いちばん上の行）');
// デバッグの一角（立て札・装備棚・浄化の泉）は、開発中（vite・npm run app）だけ。テスト（Node）は配った exe と同じく、置かない（2026-12-09）
const DEBUG_PROPS = new Set(['debugSign', 'debugArmory', 'debuffWipe']);
for (const k of Object.keys(BASE_PROPS)) {
  if (DEBUG_PROPS.has(k)) assert.ok(!exp.units.some((u) => u.prop?.kind === k), `デバッグの置き物 ${k} は、配った exe には無い`);
  else assert.ok(exp.units.some((u) => u.prop?.kind === k), `置き物 ${k}`);
}
// 仲間（2026-12-03）：僧侶ちゃん・魔法使いちゃん（案内猫・レベルもどし薬の代わり）。話しかけられる
{
  const buddies = exp.units.filter((u) => u.kind === 'buddy').map((u) => u.speciesId).sort();
  assert.deepEqual(buddies, ['mage', 'monk', 'priest'], '僧侶ちゃん・魔法使いちゃん・武闘家ちゃん（2026-12-04）');
  assert.ok(!exp.units.some((u) => u.prop?.kind === 'guideCat' || u.prop?.kind === 'levelPotion'), '案内猫・レベルもどし薬は、もういない');
  const s3 = createDefaultSave();
  s3.persistent.companions.mage.lost = true;
  freshDreamHero(s3);
  const e3 = new Exploration(B, s3);
  e3.startBase();
  assert.deepEqual(e3.units.filter((u) => u.kind === 'buddy').map((u) => u.speciesId).sort(), ['gyaruAlly', 'monk', 'priest'], 'さらわれて戻らなかった子は、もういない（その場所に、エロ味方が来る。2026-12-10）');
  assert.ok(e3.units.some((u) => u.prop?.kind === 'memento' && u.prop.id === 'mage'), '空いた場所（残していった物）がある（2026-12-04）');
  assert.ok(e3.units.some((u) => u.prop?.kind === 'memento' && u.tx === 18 && u.ty === 10), '空いた場所は、その子のテントの前（2026-12-06）');
  e3.startBase('gallery');
  assert.ok(!e3.units.some((u) => u.kind === 'statue' && u.speciesId === 'fallenMage'), '堕ちていなければ、堕ちた子の立ち姿は無い');
  const s5 = createDefaultSave();
  Object.assign(s5.persistent.companions.mage, { lost: true, fallen: true });
  freshDreamHero(s5);
  const e5 = new Exploration(B, s5);
  e5.startBase('gallery');
  assert.ok(e5.units.some((u) => u.kind === 'statue' && u.speciesId === 'fallenMage'), '堕ちた子の立ち姿（一枚絵・チャームポイントを設定できる）');
  assert.ok(!e3.units.some((u) => u.prop?.kind === 'levelPotion'), '僧侶ちゃんがいれば、レベルもどし薬は無い');
  const s4 = createDefaultSave();
  s4.persistent.companions.priest.lost = true;
  freshDreamHero(s4);
  const e4 = new Exploration(B, s4);
  e4.startBase();
  assert.ok(e4.units.some((u) => u.prop?.kind === 'levelPotion'), '僧侶ちゃんがいなくなったら、レベルもどし薬が戻ってくる');
}
// ---- 野営地（2026-12-06） ----
assert.equal(exp.baseRoom, 'camp');
assert.equal(exp.map.look, 'camp', '野営地は、草原と同じ描き方');
assert.equal(exp.units.filter((u) => u.kind === 'statue').length, 0, '野営地に、立ち姿は無い（面影の間へ）');
assert.ok(exp.map.camp.structures.filter((s) => s.kind === 'tent').length === 4, 'テントが 4 つ（勇者・仲間 3 人）');
assert.ok(exp.map.camp.structures.some((s) => s.kind === 'campfire'), '焚き火');
// 置き物・仲間・はじめの場所は、歩ける床の上で、だれとも重ならない。どこからでも歩いて行ける
{
  const m = exp.map;
  const seen = new Set();
  for (const u of exp.units) {
    assert.notEqual(m.tiles[u.ty * m.w + u.tx], TILE.WALL, `${u.name} は床の上`);
    const k = `${u.tx},${u.ty}`;
    assert.ok(!seen.has(k), `${u.name} が重なっていない`);
    seen.add(k);
  }
  // 主人公から、置き物・仲間のとなりのどこかへ、歩いて着ける
  const dist = new Map([[`${exp.hero.tx},${exp.hero.ty}`, 0]]);
  const q = [[exp.hero.tx, exp.hero.ty]];
  const free = (x, y) => m.isWalkable(x, y) && !exp.units.some((u) => u !== exp.hero && u.tx === x && u.ty === y);
  while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (!dist.has(k) && free(x + dx, y + dy)) { dist.set(k, 1); q.push([x + dx, y + dy]); } } }
  for (const u of exp.units) if (u !== exp.hero) assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => dist.has(`${u.tx + dx},${u.ty + dy}`)), `${u.name} のとなりへ歩いて行ける`);
  const c = m.camp.circles[0];
  assert.ok(dist.has(`${c.x},${c.y}`), '魔法陣へ歩いて行ける');
}
// 仲間の場所は、いくつかの候補からランダム
{
  const where = new Set();
  for (let i = 0; i < 30; i++) { exp.startBase(); for (const u of exp.units) if (u.kind === 'buddy') { where.add(`${u.speciesId}@${u.tx},${u.ty}`); assert.ok(CAMP_BUDDY_SPOTS.some((s) => s.x === u.tx && s.y === u.ty), '候補の場所'); } }
  assert.ok(where.size >= 9, `入るたびに、場所が変わる（${where.size} 通り）`);
}
// 魔法陣に乗ると、面影の間へ。面影の間の魔法陣で、野営地へ戻る（仲間の場所は、そのまま）
{
  exp.startBase();
  const buddies0 = exp.units.filter((u) => u.kind === 'buddy').map((u) => `${u.speciesId}@${u.tx},${u.ty}`).sort();
  const warps = [];
  exp.on('baseWarp', (w) => warps.push(w));
  const c = exp.map.camp.circles[0];
  exp.hero.moveTo(c.x + 1, c.y);
  exp.busySec = 0;
  exp.doMove(-1, 0, false);
  assert.deepEqual(warps.at(-1), { to: 'gallery', from: 'camp' }, '魔法陣に乗った');
  exp.startBase('gallery', { arrive: true });
  assert.equal(exp.baseRoom, 'gallery');
  const gc = exp.map.camp.circles[0];
  assert.ok(Math.abs(exp.hero.tx - gc.x) + Math.abs(exp.hero.ty - gc.y) === 1, '面影の間の魔法陣のとなりに着く');
  exp.busySec = 0;
  exp.doMove(gc.x - exp.hero.tx, gc.y - exp.hero.ty, false);
  assert.deepEqual(warps.at(-1), { to: 'camp', from: 'gallery' }, '面影の間の魔法陣で、野営地へ');
  exp.startBase('camp', { arrive: true });
  const buddies1 = exp.units.filter((u) => u.kind === 'buddy').map((u) => `${u.speciesId}@${u.tx},${u.ty}`).sort();
  assert.deepEqual(buddies1, buddies0, '面影の間から戻っても、仲間はさっきの場所');
  assert.equal(Math.abs(exp.hero.tx - c.x) + Math.abs(exp.hero.ty - c.y), 1, '野営地の魔法陣のとなりに着く');
  exp.startBase();
}
// ---- 面影の間 ----
exp.startBase('gallery');
const statues = exp.units.filter((u) => u.kind === 'statue');
assert.equal(statues.length, ENEMIES.filter((e) => !e.fallenOf).length, '全キャラの立ち姿（堕ちた仲間は、堕ちてから）');
assert.ok(!exp.units.some((u) => u.kind === 'buddy' || u.prop), '面影の間には、立ち姿だけ');
// 5 人ずつのまとまり：まとまりの中は隣り合い、まとまりのあいだは 1 マス空く
{
  const row = statues.filter((s) => s.ty === statues[0].ty).sort((a, b) => a.tx - b.tx);
  const expect = [0, 1, 2, 3, 4, 6].slice(0, Math.min(6, row.length));
  assert.deepEqual(row.slice(0, 6).map((s) => s.tx - row[0].tx), expect, '5 人ずつ');
  assert.ok(exp.map.w <= 20, '面影の間はコンパクト');
}
// 立ち姿の前で上を向いて調べる
{
  const seenG = [];
  exp.on('baseInteract', (u) => seenG.push(u));
  const st = statues[0];
  exp.hero.moveTo(st.tx, st.ty + 1);
  exp.busySec = 0;
  exp.doMove(0, -1, false);
  assert.equal(seenG.at(-1), st);
}
exp.startBase();
assert.ok(exp.map.explored.every((v) => v === 1), 'はじめから全部見えている');

// 歩ける（ターンは進まない）。置き物にぶつかると調べる
const h = exp.hero;
const t0 = exp.turnCount;
const x0 = h.tx;
assert.equal(exp.doMove(1, 0, false), true);
assert.equal(h.tx, x0 + 1);
assert.equal(exp.turnCount, t0, 'ターンは進まない');
exp.busySec = 0;
const rack = exp.units.find((u) => u.prop?.kind === 'memoryCrystal');   // 下が空いている置き物
h.moveTo(rack.tx, rack.ty + 1);
exp.doMove(0, -1, false);
assert.equal(seen.at(-1), rack, 'ぶつかると調べる');
assert.equal(h.ty, rack.ty + 1, '置き物の上には乗らない');
{
  const pr = exp.units.find((u) => u.kind === 'buddy' && u.speciesId === 'priest');
  h.moveTo(pr.tx, pr.ty + 1);
  exp.busySec = 0;
  exp.doMove(0, -1, false);
  assert.equal(seen.at(-1), pr, '僧侶ちゃんに話しかける');
  h.moveTo(rack.tx, rack.ty + 1);
}
// E：向いている先を調べる
seen.length = 0;
h.setDir(0, -1);
exp.doInteract();
assert.equal(seen.at(-1), rack, 'E で調べる');
// 拠点では、攻撃・足踏み・スキル・アイテムは使わない
assert.equal(exp.doWait(), false);
assert.equal(exp.doAttack(0, -1), false);
assert.equal(exp.doItem('manaVial'), false);

// ステージに入ると、拠点モードを抜ける
exp.startFloor(1);
assert.ok(!exp.base);
assert.ok(!exp.units.some((u) => (u.kind === 'prop' && !u.prop?.kissStatue) || u.kind === 'statue'));   // 口づけの像（2026-12-01）は、ステージの置き物

// 勇者の力の解放を吸われると、僧侶ちゃんに戻してもらえるよう覚えておく
{
  const s2 = createDefaultSave();
  s2.persistent.baseUpgrades = { heroPower: 3 };
  freshDreamHero(s2);
  const e2 = new Exploration(B, s2);
  e2.arena = { enemies: [] };
  e2.startFloor(1);
  const foe = e2.spawnEnemy('kissDevil', e2.hero.tx + 1, e2.hero.ty, 5);
  const r = Math.random;
  Math.random = () => 0;   // 持っている強化のうち、最初のもの（勇者の力の解放）
  try { e2.combat.eco.drainBaseUpgrade(foe); } finally { Math.random = r; }
  assert.equal(s2.persistent.baseUpgrades.heroPower, 2);
  assert.equal(s2.persistent.heroPowerDrained, 1, '吸われた段を覚えている');
}

console.log('base map: ok');
