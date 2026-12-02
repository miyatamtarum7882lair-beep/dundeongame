// File: tools/test-fountain.mjs
// 2026-12-01：捧げの泉（battle/combatFountain.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { webOpenCount, treeState } from '../src/battle/skillTree.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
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
  exp.fountain = { x: s.x + 4, y: s.y, offered: 0 };   // 泉は、主人公から 4 マス右
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, f: exp.fountain };
}
const webPts = (save, id) => JSON.stringify(treeState(save.persistent, id).pts);

// ---- 吸い寄せ：泉のまわりの雫が這い寄り、泉に入ると、女の子みんなのウェブが進む ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('milkMama', t.hero.tx - 3, t.hero.ty - 3, 30);
  const b = t.exp.spawnEnemy('bustFox', t.hero.tx - 3, t.hero.ty + 3, 30);
  const s = t.c.spillDrop({ x: t.f.x - 2, y: t.f.y }, 100, 1, 1);
  const wa = webPts(t.save, 'milkMama');
  const wb = webPts(t.save, 'bustFox');
  t.c.fountainTurn();
  assert.equal(s.x, t.f.x - 1, '1 ターンで 1 マス這う');
  t.c.fountainTurn();
  assert.ok(!t.c.spills().includes(s), '泉に入った雫は、捧げられて消える');
  assert.ok(t.f.offered > 0, '捧げものが増える');
  assert.notEqual(webPts(t.save, 'milkMama'), wa, '女の子のウェブが進む（1 人目）');
  assert.notEqual(webPts(t.save, 'bustFox'), wb, '女の子のウェブが進む（2 人目）');
  assert.ok(a && b);
}
// ---- 遠くの雫は這わない・主人公は泉に落ちた雫を拾い戻せない ----
{
  const t = setup();
  const far = t.c.spillDrop({ x: t.f.x - 4, y: t.f.y }, 100, 1, 1);   // 主人公の足もと（4 マス離れている）
  t.c.fountainTurn();
  assert.equal(far.x, t.f.x - 4, 'pull より遠い雫は動かない');
  assert.equal(t.c.spillHeroStep(t.f.x, t.f.y), false, '泉のマスでは、拾い戻せない');
}
// ---- 泉のそば（2026-12-02）：となりにいるだけでは、捧げない ----
{
  const t = setup();
  t.exp.spawnEnemy('tamer', t.hero.tx - 3, t.hero.ty, 30);
  t.hero.moveTo(t.f.x - 1, t.f.y);
  const exp0 = t.save.currentRun.hero.exp ?? 0;
  const lv0 = t.save.currentRun.hero.level;
  t.c.fountainTurn();
  assert.equal(t.save.currentRun.hero.level, lv0, 'となりでは、レベルは減らない');
  assert.equal(t.save.currentRun.hero.exp ?? 0, exp0, 'となりでは、経験値も減らない');
  assert.equal(t.f.offered, 0, '捧げものは増えない');
}
// ---- 泉を叩く（2026-12-02）：入れない・ぶつかると叩く・hp 回で壊れる・近くの子が寄ってくる ----
{
  const t = setup();
  const g = t.exp.spawnEnemy('kissDevil', t.hero.tx - 4, t.hero.ty, 30);
  t.f.hp = B.fountain.hp;
  t.hero.moveTo(t.f.x - 1, t.f.y);
  t.exp.doMove(1, 0);
  assert.equal(t.hero.tx, t.f.x - 1, '泉には入れない（叩く）');
  assert.equal(t.f.hp, B.fountain.hp - 1, 'ひびが入る');
  assert.ok(g.lured, '水音で、近くの子が寄ってくる');
  for (let i = 1; i < B.fountain.hp; i++) t.c.hitFountain(t.f);
  assert.equal(t.exp.fountain, null, '壊れた');
}
// ---- 泉の近くでは、運ばれやすい（どの子でも運ぶ） ----
{
  const t = setup();
  t.hero.moveTo(t.f.x - 2, t.f.y);
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx - 1, t.hero.ty, 30);
  assert.ok(t.c.fountainCarrier(e), '泉の近くなら、運び手でない子も運ぶ');
  t.hero.moveTo(t.f.x - (B.fountain.nearCarry.anyGirl + 2), t.f.y);
  assert.ok(!t.c.fountainCarrier(e), '遠ければ、運び手だけ');
  let n = 0;
  const r = Math.random;
  let k = 0;
  Math.random = () => ((k++ * 0.6180339) % 1);
  try {
    for (let i = 0; i < 200; i++) {
      t.hero.moveTo(t.f.x - 2, t.f.y);
      e.moveTo(t.hero.tx - 1, t.hero.ty);
      e.tactic = null;
      if (t.c.fountainCarryIntent(e, 1)) n++;
    }
  } finally { Math.random = r; }
  assert.ok(n / 200 > B.fountain.carryChance + 0.2, `近いと運ばれやすい（${n}/200）`);
}
// ---- 地下室（2026-12-02）：あれば、泉はその中。2 段低い・入口は段 ----
{
  let done = false;
  for (let s2 = 1; s2 <= 40 && !done; s2++) {
    const save = createDefaultSave();
    save.currentRun.seed = s2 * 4243;
    const exp = new Exploration(B, save);
    exp.startFloor(2);
    const bm = exp.map.height && exp.fountain?.basement ? exp.fountain : null;
    if (!bm) continue;
    assert.equal(exp.map.heightAt(bm.x, bm.y), -(B.relief.basement.depth), '泉は地下室の床（2 段低い）');
    done = true;
  }
  assert.ok(done, '地下室のある階が見つかる');
}
// ---- 泉へ運ぶ：運べる子は予告して、次の番に泉の中まで運び、絞る ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx - 1, t.hero.ty, 30);
  const r = Math.random;
  Math.random = () => 0;
  let it;
  try { it = t.c.fountainCarryIntent(e, 1); } finally { Math.random = r; }
  assert.equal(it?.kind, 'carry', '泉へ運ぶ予告');
  assert.ok(e.tactic?.fountain);
  t.exp.turnCount = e.tactic.at;
  const lv0 = t.save.currentRun.hero.level;
  t.c.tacticAct(e, 1);
  assert.ok(Math.max(Math.abs(t.hero.tx - t.f.x), Math.abs(t.hero.ty - t.f.y)) <= 1, '泉まで運ばれた');
  assert.ok(t.save.currentRun.hero.level < lv0, '泉の中で絞られて、レベルが下がる');
  assert.ok(t.f.offered >= (B.fountain.squeeze.pulses ?? 4), '絞られた分は、ぜんぶ泉へ');
  assert.equal(t.f.squeezing, false, '絞り終わる');
}
// ---- 蹴り飛ばし：泉が届けば、泉へ蹴りこむ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.f.x - 2, t.f.y + 1, 30);
  const s = t.c.spillDrop({ x: t.f.x - 2, y: t.f.y }, 100, 1, 1);
  const before = t.f.offered;
  t.c.kickDrop(e, s);
  assert.ok(!t.c.spills().includes(s) && t.f.offered > before, '泉へ蹴りこまれた');
}
// ---- 置き場所：ボスの階・模擬戦には無い。あれば、階段のそばではない ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  const exp = new Exploration(B, save);
  let found = 0;
  const r = Math.random;
  for (let i = 0; i < 6; i++) {
    exp.startFloor(1);
    if (exp.fountain) {
      found += 1;
      const st = exp.map.stairs;
      if (st) assert.ok(Math.max(Math.abs(st.x - exp.fountain.x), Math.abs(st.y - exp.fountain.y)) > 1, '階段のそばには置かない');
      assert.ok(exp.map.isWalkable(exp.fountain.x, exp.fountain.y));
    }
  }
  Math.random = r;
  assert.ok(found > 0, 'ときどき、泉がある');
  assert.ok(typeof webOpenCount === 'function');
}
console.log('fountain: ok');
