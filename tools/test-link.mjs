// 連携（battle/combatLink.js）：主人公のまわり 8 マスの同じ系統の子。ウェブで開いたノードが link.openNeed 以上の子だけ
//   2 人から連携（吸う量が増える）。系統の人数がそろうと陣形。シーフちゃん × キス小悪魔は、主人公をはさむと前後挟み撃ち
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { addTreePoints, webOpenCount } from '../src/battle/skillTree.js';
import { WEB_WORLD, junctionOpen } from '../src/ui/webWorld.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const free = (t) => {
  const out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = t.hero.tx + dx;
    const y = t.hero.ty + dy;
    if (t.exp.map.isWalkable?.(x, y) ?? true) out.push([dx, dy]);
  }
  return out;
};
const put = (t, id, dx, dy) => {
  const e = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
  e.hp = e.maxHp = 1000;
  return e;
};
const ready = (p, id) => {
  addTreePoints(p, id, { charm: 12, cruel: 12, tease: 12 }, B);
  assert.ok(webOpenCount(p, id, B) >= B.link.openNeed, `${id} は連携に加われる`);
};
// 主人公のまわりが空いている階で試す
function room() {
  for (let i = 0; i < 30; i++) {
    const t = setup();
    if (free(t).length === 8) return t;
  }
  throw new Error('まわり 8 マスが空いた場所が無い');
}

// ---- 加われない子は、並んでも連携しない ----
{
  const t = room();
  const a = put(t, 'kissDevil', 1, 0);
  put(t, 'kissDevil', -1, 0);
  assert.equal(t.c.linkNow().groups.length, 0, 'ウェブが育っていない子は、連携しない');
  assert.equal(t.c.linkDrainMul(a), 1);
}

// ---- 系統の連携：2 人から。人数で増える。そろうと陣形 ----
{
  const t = room();
  const p = t.save.persistent;
  ready(p, 'kissDevil');
  const a = put(t, 'kissDevil', 1, 0);
  assert.equal(t.c.linkNow().groups.length, 0, '1 人では連携しない');
  const b = put(t, 'kissDevil', -1, 0);
  const g = t.c.linkNow().groups[0];
  assert.equal(g?.lineage, 'imp');
  assert.ok(Math.abs(t.c.linkDrainMul(a) - (1 + B.link.perMember)) < 1e-9, '2 人：吸う量 +12%');
  t.c.linkTurn();
  assert.ok(t.logs.some((l) => l.kind === 'linkStart'), '組んだら知らせる');
  put(t, 'kissDevil', 0, 1);
  assert.ok(Math.abs(t.c.linkDrainMul(b) - (1 + 2 * B.link.perMember)) < 1e-9, '3 人：+24%');
  put(t, 'kissDevil', 0, -1);
  put(t, 'kissDevil', 1, 1);   // 2026-12-01：小生意気な天使が入って、小悪魔は 5 人
  assert.ok(!t.c.linkNow().groups[0].form, '2026-12-05：小悪魔は 8 人（最後のステージの 3 人）。5 人では、まだ陣形にならない');
  put(t, 'kissDevil', -1, -1);
  put(t, 'kissDevil', 1, -1);
  put(t, 'kissDevil', -1, 1);
  assert.ok(t.c.linkNow().groups[0].form, '小悪魔は 8 人で陣形（大きな輪）');
  assert.equal(t.c.linkDrainMul(a), B.link.formMul);
  t.c.linkTurn();
  assert.ok(t.logs.some((l) => l.kind === 'linkForm'));
  // 2 マス離れた子は数えない
  const far = setup();
  ready(far.save.persistent, 'kissDevil');
  const f1 = put(far, 'kissDevil', 2, 0);
  put(far, 'kissDevil', -1, 0);
  assert.equal(far.c.linkDrainMul(f1), 1, 'まわり 8 マスの外は数えない');
}

// ---- 前後挟み撃ち ----
{
  const t = room();
  const p = t.save.persistent;
  ready(p, 'thiefChan');
  ready(p, 'kissDevil');
  // 2026-12-01：前後挟み撃ちは、行動予告の挟み撃ちにまとめた。連携の吸う量には入らない
  const a = put(t, 'thiefChan', 1, 0);
  const b = put(t, 'kissDevil', -1, 0);
  assert.equal(t.c.linkDrainMul(a), B.link.bond.mul, '系統の違う二人は、連携の吸う量にならない（2026-12-11：全体図でとなりの二人は「結び」の ×1.08 だけ）');
  const { pincerMates } = await import('../src/battle/combatIntents.js');
  assert.ok(pincerMates(a, b), '挟み撃ちの相方');
}

// ---- 全体図の連携の接点 ----
{
  const p = createDefaultSave().persistent;
  const pin = WEB_WORLD.junctions.find((j) => j.kind === 'pairLink');
  assert.ok(pin, '前後挟み撃ちの接点');
  assert.equal(junctionOpen(p, pin, B), false);
  ready(p, 'thiefChan');
  assert.equal(junctionOpen(p, pin, B), false, '2 人とも要る');
  ready(p, 'kissDevil');
  assert.equal(junctionOpen(p, pin, B), true);
  // 2026-12-05：まだいない席（最終ボス）は、桃色の聖女で埋まった。空き席との接点は、もう無い
  assert.ok(!WEB_WORLD.junctions.some((j) => j.kind === 'lineageLink' && [j.a.id, j.b.id].includes(null)), '空き席との接点は無い');
  // 2026-12-12：並びが変わっても通るように、まだ開いていない子どうしの、同じ系統の接点を選ぶ
  const both = WEB_WORLD.junctions.find((j) => j.kind === 'lineageLink' && ![j.a.id, j.b.id].includes('thiefChan') && ![j.a.id, j.b.id].includes('kissDevil'));
  assert.ok(both, '同じ系統の接点がある');
  assert.equal(junctionOpen(p, both, B), false, 'いる子どうしの接点は、2 人とも要る');
  ready(p, both.a.id);
  assert.equal(junctionOpen(p, both, B), false, '片方だけでは開かない');
  ready(p, both.b.id);
  assert.equal(junctionOpen(p, both, B), true);
  // 系統の外の区画（2026-12-12）：堕ちた仲間・エロ仲間は、結びを作らない。召喚の子は作れる
  const { WEB_GROUPS } = await import('../src/battle/webWorldLayout.js');
  const allyIds = [...WEB_GROUPS.fallenAlly.members, ...WEB_GROUPS.lewdAlly.members];
  assert.ok(!WEB_WORLD.junctions.some((j) => allyIds.includes(j.a.id) || allyIds.includes(j.b.id)), '仲間とは結ばない');
  assert.ok(!WEB_WORLD.knots.some((k) => k.ids.some((id) => allyIds.includes(id))), '仲間とは三つ結びにならない');
  for (const id of [...allyIds, ...WEB_GROUPS.summon.members]) assert.ok(WEB_WORLD.places.some((s) => s.id === id), `全体図に席：${id}`);
}

console.log('link: ok');
