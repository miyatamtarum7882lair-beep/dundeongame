// 拠点マップ（dungeon/baseMap.js・exploration.startBase）：扉 4 つ・置き物・全キャラの立ち姿。歩いて、ぶつかる（E）と調べる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES } from '../src/data/enemies.js';
import { STAGES } from '../src/data/stages.js';
import { BASE_PROPS } from '../src/dungeon/baseMap.js';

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
for (const k of Object.keys(BASE_PROPS)) assert.ok(exp.units.some((u) => u.prop?.kind === k), `置き物 ${k}`);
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
  assert.deepEqual(e3.units.filter((u) => u.kind === 'buddy').map((u) => u.speciesId).sort(), ['monk', 'priest'], 'さらわれて戻らなかった子は、もういない');
  assert.ok(e3.units.some((u) => u.prop?.kind === 'memento' && u.prop.id === 'mage'), '空いた場所（残していった物）がある（2026-12-04）');
  assert.ok(!e3.units.some((u) => u.kind === 'statue' && u.speciesId === 'fallenMage'), '堕ちていなければ、堕ちた子の立ち姿は無い');
  const s5 = createDefaultSave();
  Object.assign(s5.persistent.companions.mage, { lost: true, fallen: true });
  freshDreamHero(s5);
  const e5 = new Exploration(B, s5);
  e5.startBase();
  assert.ok(e5.units.some((u) => u.kind === 'statue' && u.speciesId === 'fallenMage'), '堕ちた子の立ち姿（一枚絵・チャームポイントを設定できる）');
  assert.ok(!e3.units.some((u) => u.prop?.kind === 'levelPotion'), '僧侶ちゃんがいれば、レベルもどし薬は無い');
  const s4 = createDefaultSave();
  s4.persistent.companions.priest.lost = true;
  freshDreamHero(s4);
  const e4 = new Exploration(B, s4);
  e4.startBase();
  assert.ok(e4.units.some((u) => u.prop?.kind === 'levelPotion'), '僧侶ちゃんがいなくなったら、レベルもどし薬が戻ってくる');
}
const statues = exp.units.filter((u) => u.kind === 'statue');
assert.equal(statues.length, ENEMIES.filter((e) => !e.fallenOf).length, '全キャラの立ち姿（堕ちた仲間は、堕ちてから）');
assert.ok(statues.every((s) => s.ty > exp.units.find((u) => u.prop?.kind === 'bookshelf').ty), '立ち姿は下側');
// 5 人ずつのまとまり：まとまりの中は隣り合い、まとまりのあいだは 1 マス空く
{
  const row = statues.filter((s) => s.ty === statues[0].ty).sort((a, b) => a.tx - b.tx);
  const expect = [0, 1, 2, 3, 4, 6].slice(0, Math.min(6, row.length));
  assert.deepEqual(row.slice(0, 6).map((s) => s.tx - row[0].tx), expect, '5 人ずつ');
  assert.ok(exp.map.w <= 20, '拠点はコンパクト');
}
assert.ok(exp.map.explored.every((v) => v === 1), 'はじめから全部見えている');

// 歩ける（ターンは進まない）。置き物にぶつかると調べる
const h = exp.hero;
const t0 = exp.turnCount;
const x0 = h.tx;
assert.equal(exp.doMove(1, 0, false), true);
assert.equal(h.tx, x0 + 1);
assert.equal(exp.turnCount, t0, 'ターンは進まない');
exp.busySec = 0;
const rack = exp.units.find((u) => u.prop?.kind === 'weaponRack');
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
// 立ち姿の前で上を向いて調べる
const st = statues[0];
h.moveTo(st.tx, st.ty + 1);
exp.doMove(0, -1, false);
assert.equal(seen.at(-1), st);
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
