// 拠点マップ（dungeon/baseMap.js・exploration.startBase）：野営地（門・置き物・仲間）と面影の間（全キャラの立ち姿）。歩いて、ぶつかる（E）と調べる。魔法陣で行き来する（2026-12-06）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES } from '../src/data/enemies.js';
import { STAGES } from '../src/data/stages.js';
import { BASE_PROPS, CAMP_BUDDY_SPOTS, STATION, FIXTURE_PROPS, RETRY_GATE } from '../src/dungeon/baseMap.js';
import { TILE } from '../src/dungeon/tiles.js';

const save = createDefaultSave();
freshDreamHero(save);
const exp = new Exploration(B, save);
exp.startBase();
const seen = [];
exp.on('baseInteract', (u) => seen.push(u));

assert.ok(exp.base, '拠点モード');
assert.equal(exp.units.filter((u) => u.kind === 'enemy').length, 0, '敵はいない');
const doors = exp.units.filter((u) => u.kind === 'prop' && u.prop.kind === 'door');
assert.equal(doors.length, STAGES.length, '扉はステージの数');
assert.deepEqual(new Set(doors.map((d) => d.prop.stageId)), new Set(STAGES.map((s) => s.id)), 'どのステージの門もある（並びは test-stage-gate.mjs）');
assert.ok(doors.every((d) => exp.units.every((u) => u.ty >= d.ty)), '扉は上側（いちばん上の行）');
// デバッグの一角（立て札・装備棚・浄化の泉）は、開発中（vite・npm run app）だけ。テスト（Node）は配った exe と同じく、置かない（2026-12-09）
const DEBUG_PROPS = new Set(['debugSign', 'debugArmory', 'debuffWipe']);
for (const [k, def] of Object.entries(BASE_PROPS)) {
  if (DEBUG_PROPS.has(k)) assert.ok(!exp.units.some((u) => u.prop?.kind === k), `デバッグの置き物 ${k} は、配った exe には無い`);
  else if (def.room === 'gallery') assert.ok(!exp.units.some((u) => u.prop?.kind === k), `${k} は面影の間（2026-12-11）`);
  else assert.ok(exp.units.some((u) => u.prop?.kind === k), `置き物 ${k}`);
}
// 2026-12-11 拠点の改修：置き物は立体の絵（map.camp.fixtures）。門には、開いているか・色
{
  const fx = exp.map.camp.fixtures;
  assert.ok(fx.length >= 10 && fx.every((f) => FIXTURE_PROPS.has(f.kind) && f.fx3d), '置き物は、立体の絵に渡る');
  const g1 = fx.find((f) => f.kind === 'door' && f.stageId === STAGES[0].id);
  assert.ok(g1.open && g1.color, '最初の門は開いている');
  assert.ok(fx.some((f) => f.kind === 'door' && !f.open), 'まだ開かない門もある');
  assert.equal(fx.find((f) => f.kind === 'weaponRack').sel, save.persistent.selectedWeapon ?? 'sword', '持っていく武器');
  // 祠の前には二つの祭壇だけが並ぶ。
  const where = (k) => exp.units.find((u) => u.prop?.kind === k);
  const sm = createDefaultSave();
  sm.persistent.companions.monk.lost = true;
  freshDreamHero(sm);
  const em = new Exploration(B, sm);
  em.startBase();
  const pillar = em.units.find((u) => u.prop?.kind === 'trainPillar');
  assert.equal(pillar, undefined, '武闘家ちゃんがいなくても柱は出ない');
  const rp = [where('upgradeAltar'), where('webAltar')];
  assert.equal(rp[0].ty, rp[1].ty);
  assert.ok(exp.map.camp.structures.some((st) => st.kind === 'shrine' && st.y === rp[0].ty - 1), '祠の飾りが、すぐ奥に');
  // 2026-12-19 拠点の改修 3：雪辱と支度は、着く場所の左右の 1 列（整えの道）。着く場所から、どれも近い
  const row = where('upgradeAltar').ty;
  for (const k of ['mirror', 'weaponRack', 'board', 'supplyBox', 'levelPotion', 'webAltar']) assert.equal(where(k).ty, row, `${k} は整えの列`);
  assert.equal(exp.map.start.y, row + 1, '着く場所は、整えの道の上');
  for (const k of ['upgradeAltar', 'levelPotion', 'supplyBox', 'weaponRack']) assert.ok(Math.abs(where(k).tx - exp.map.start.x) <= 4, `${k} は、着く場所から 4 マスまで`);
  for (const k of ['upgradeAltar', 'levelPotion', 'webAltar']) assert.ok(where(k).tx < exp.map.start.x, `${k} は西（雪辱）`);
  for (const k of ['mirror', 'weaponRack', 'board', 'supplyBox']) assert.ok(where(k).tx > exp.map.start.x, `${k} は東（支度）`);
  // ちからもどし薬は、いつも（僧侶ちゃんがいても）雪辱の祭壇のとなり
  assert.ok(Math.abs(where('levelPotion').tx - where('upgradeAltar').tx) <= 2, 'ちからもどし薬は、雪辱の祭壇（勇者のウェブ）のとなり');
  assert.ok(exp.map.camp.fixtures.some((f) => f.kind === 'levelPotion'), 'ちからもどし薬も、立体の絵');
  // 門の前は、5 つとも広く空いている（2026-12-11：荷車が、ステージ 5 の門の前をふさいでいた）
  for (const d of doors) for (const [dx, dy] of [[0, 1], [0, 2], [-1, 2], [1, 2]]) {
    const x = d.tx + dx, y = d.ty + dy;
    assert.ok(exp.map.isWalkable(x, y) && !exp.units.some((u) => u.prop && u.tx === x && u.ty === y), `${d.prop.stageId} の門の前 (${x},${y}) が空いている`);
  }
  // 仲間の持ち場：3 人ぶん（いる子）
  assert.deepEqual(exp.map.camp.structures.filter((st) => st.kind === 'station').map((st) => st.id).sort(), ['mage', 'monk', 'priest'], '仲間の持ち場');
}
// 仲間（2026-12-03）：僧侶ちゃん・魔法使いちゃん（案内猫・ちからもどし薬の代わり）。話しかけられる
{
  const buddies = exp.units.filter((u) => u.kind === 'buddy').map((u) => u.speciesId).sort();
  assert.deepEqual(buddies, ['mage', 'monk', 'priest'], '僧侶ちゃん・魔法使いちゃん・武闘家ちゃん（2026-12-04）');
  assert.ok(!exp.units.some((u) => u.prop?.kind === 'guideCat'), '案内猫は、もういない');
  assert.equal(exp.units.filter((u) => u.prop?.kind === 'levelPotion').length, 1, 'ちからもどし薬は、いつも 1 つ（2026-12-19）');
  const s3 = createDefaultSave();
  s3.persistent.companions.mage.lost = true;
  freshDreamHero(s3);
  const e3 = new Exploration(B, s3);
  e3.startBase();
  assert.deepEqual(e3.units.filter((u) => u.kind === 'buddy').map((u) => u.speciesId).sort(), ['monk', 'priest'], 'さらわれて戻らなかった子は、もういない（だれも代わりに来ない。2026-12-31）');
  assert.ok(e3.units.some((u) => u.prop?.kind === 'memento' && u.prop.id === 'mage'), '空いた場所（残していった物）がある（2026-12-04）');
  assert.ok(e3.units.some((u) => u.prop?.kind === 'memento' && u.tx === STATION.mage.x && u.ty === STATION.mage.y), '空いた場所は、その子の持ち場（2026-12-11）');
  assert.ok(!e3.map.camp.structures.some((st) => st.kind === 'station' && st.id === 'mage'), 'いなくなった子の持ち場の飾りは外れる（空いた場所の絵になる）');
  assert.ok(e3.map.camp.fixtures.some((f) => f.kind === 'memento'), '空いた場所も、立体の絵');
  e3.startBase('gallery');
  assert.ok(e3.units.some((u) => u.kind === 'statue' && u.speciesId === 'fallenPriest'), '堕ちる前から、堕ちた子の立ち姿がある（一枚絵を先に設定できる。2026-12-11）');
  const s5 = createDefaultSave();
  Object.assign(s5.persistent.companions.mage, { lost: true, fallen: true });
  freshDreamHero(s5);
  const e5 = new Exploration(B, s5);
  e5.startBase('gallery');
  assert.ok(e5.units.some((u) => u.kind === 'statue' && u.speciesId === 'fallenMage'), '堕ちた子の立ち姿（一枚絵・チャームポイントを設定できる）');
  const s4 = createDefaultSave();
  s4.persistent.companions.priest.lost = true;
  freshDreamHero(s4);
  const e4 = new Exploration(B, s4);
  e4.startBase();
  assert.equal(e4.units.filter((u) => u.prop?.kind === 'levelPotion').length, 1, '僧侶ちゃんがいなくなっても、ちからもどし薬は 1 つ（同じ場所）');
}
// ---- 野営地（2026-12-06） ----
assert.equal(exp.baseRoom, 'camp');
assert.equal(exp.map.look, 'isle', '拠点は、星空の浮島（2026-12-28。描き方は ui/view/isleView.js）');
assert.equal(exp.units.filter((u) => u.kind === 'statue').length, 0, '野営地に、立ち姿は無い（面影の間へ）');
assert.ok(exp.map.camp.structures.filter((s) => s.kind === 'pavilion').length === 4, '東屋が 4 つ（勇者・仲間 3 人）');
assert.ok(exp.map.camp.structures.some((s) => s.kind === 'starfire'), '星の火');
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
// もう一度の門（2026-12-19）：さっき行ったステージの門が、着く場所の 1 歩先に。行ったことが無ければ、道しるべ
{
  assert.ok(!exp.units.some((u) => u.prop?.retry), 'まだ冒険に出ていなければ、もう一度の門は無い');
  assert.ok(exp.map.camp.structures.some((st) => st.kind === 'signpost' && st.x === RETRY_GATE.x && st.y === RETRY_GATE.y), '代わりに、道しるべ');
  const sr = createDefaultSave();
  freshDreamHero(sr);
  sr.persistent.lastStageId = STAGES[0].id;
  const er = new Exploration(B, sr);
  er.startBase();
  const g = er.units.find((u) => u.prop?.retry);
  assert.ok(g && g.prop.kind === 'door' && g.prop.stageId === STAGES[0].id, 'さっきのステージの門');
  assert.match(g.name, /もう一度/);
  assert.equal(er.units.filter((u) => u.prop?.kind === 'door').length, STAGES.length + 1, 'いつもの門は、そのまま');
  assert.ok(g.tx === er.hero.tx && er.hero.ty - g.ty === 2, '着く場所の 1 歩先（1 歩進んで、調べる）');
  assert.ok(!er.map.camp.structures.some((st) => st.kind === 'signpost'), '道しるべは、門に代わる');
  assert.ok(er.map.camp.fixtures.some((f) => f.retry && f.open), '立体の絵（開いている）');
  const seenR = [];
  er.on('baseInteract', (u) => seenR.push(u));
  er.busySec = 0;
  assert.equal(er.doMove(0, -1, false), true);
  er.busySec = 0;
  er.doMove(0, -1, false);
  assert.equal(seenR.at(-1), g, '2 回上を押すと、もう一度の門を調べる');
  sr.persistent.lastStageId = STAGES.at(-1).id;   // まだ開いていないステージ（セーブを書きかえた など）：門は出さない
  er.startBase();
  assert.ok(!er.units.some((u) => u.prop?.retry), '開いていないステージの門は出さない');
}
// 仲間がそろっていても、さらわれて減っていても：重ならない・だれも道をふさがない（どの置き物・仲間のとなりへも、歩いて行ける）
for (const lost of [[], ['mage'], ['mage', 'priest'], ['mage', 'priest', 'monk']]) {
  const sa = createDefaultSave();
  freshDreamHero(sa);
  for (const id of lost) sa.persistent.companions[id].lost = true;
  const ea = new Exploration(B, sa);
  for (let i = 0; i < 25; i++) {
    ea.startBase();
    const m = ea.map;
    const seen = new Set();
    for (const u of ea.units) { const k = `${u.tx},${u.ty}`; assert.ok(!seen.has(k), `${u.name} が重なっていない`); seen.add(k); assert.notEqual(m.tiles[u.ty * m.w + u.tx], TILE.WALL, `${u.name} は床の上`); }
    assert.equal(ea.units.filter((u) => u.kind === 'buddy').length, 3 - lost.length);
    assert.ok(ea.units.filter((u) => u.kind === 'buddy' && CAMP_BUDDY_SPOTS.some((s) => s.tag === 'fire' && s.x === u.tx && s.y === u.ty)).length <= 2, '星の火のそばには、多くて 2 人');
    const dist = new Set([`${ea.hero.tx},${ea.hero.ty}`]);
    const q = [[ea.hero.tx, ea.hero.ty]];
    const free = (x, y) => m.isWalkable(x, y) && !ea.units.some((u) => u !== ea.hero && u.tx === x && u.ty === y);
    while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${x + dx},${y + dy}`; if (!dist.has(k) && free(x + dx, y + dy)) { dist.add(k); q.push([x + dx, y + dy]); } } }
    for (const u of ea.units) if (u !== ea.hero) assert.ok([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => dist.has(`${u.tx + dx},${u.ty + dy}`)), `${u.name} のとなりへ歩いて行ける（いない子 ${lost.join('・') || 'なし'}・くり返し ${i}）`);
  }
}
// 魔法陣に乗ると、面影の間へ。面影の間の魔法陣で、浮島へ戻る（仲間の場所は、そのまま）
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
assert.equal(statues.length, ENEMIES.length, '全キャラの立ち姿（堕ちた仲間も、堕ちる前から）');
assert.ok(!exp.units.some((u) => u.kind === 'buddy'), '面影の間に、仲間はいない');
assert.deepEqual(exp.units.filter((u) => u.prop).map((u) => u.prop.kind).sort(), ['bookshelf', 'memoryCrystal', 'techBasin'], '面影の間：回想の水晶と図鑑の書架（2026-12-11）・技の水盤（2026-12-18）');
{
  const gc = exp.map.camp.circles[0];
  for (const u of exp.units.filter((q) => q.prop)) assert.ok(Math.abs(u.ty - gc.y) <= 1 && Math.abs(u.tx - gc.x) <= 4, `${u.prop.kind} は魔法陣のそば（着いてすぐ目に入る）`);
  assert.ok(exp.map.camp.fixtures.length === 3, '水晶・書架・技の水盤は、立体の絵');
}
// 歩いて行く道に、魔法陣は入らない（2026-12-31）：着いた所から書架・水盤を押すと、魔法陣に乗って、浮島へ戻されていた。魔法陣そのものを押したときは、乗る
{
  const sv = createDefaultSave();
  freshDreamHero(sv);
  const e = new Exploration(B, sv);
  const on = (path) => path.some((t) => e.map.camp.circles.some((c) => c.x === t.x && c.y === t.y));
  const pathTo = (tx, ty) => { const q = e.planWalk(tx, ty, e.unitAt(tx, ty)); assert.ok(q?.path?.length, `(${tx},${ty}) へ行ける`); return q.path; };
  for (const room of ['gallery', 'camp']) {
    e.startBase(room, { arrive: true });
    const c = e.map.camp.circles[0];
    for (const u of e.units.filter((q) => q.kind === 'prop' && Math.max(Math.abs(q.tx - e.hero.tx), Math.abs(q.ty - e.hero.ty)) > 1)) assert.ok(!on(pathTo(u.tx, u.ty)), `${room}：${u.prop.kind} への道`);
    assert.ok(on(pathTo(c.x, c.y)), '魔法陣を押せば、乗る');
  }
}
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
const rack = exp.units.find((u) => u.prop?.kind === 'board');   // 下が空いている置き物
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

// 魔力の器が吸われても、開始レベルの上限は下がらない。
{
  const s2 = createDefaultSave();
  s2.persistent.baseUpgrades = { maxMana: 3 };
  s2.persistent.rareSkills = {};
  freshDreamHero(s2);
  const e2 = new Exploration(B, s2);
  e2.arena = { enemies: [] };
  e2.startFloor(1);
  const foe = e2.spawnEnemy('kissDevil', e2.hero.tx + 1, e2.hero.ty, 5);
  const r = Math.random;
  Math.random = () => 0;
  try { e2.combat.eco.drainBaseUpgrade(foe); } finally { Math.random = r; }
  assert.equal(s2.persistent.baseUpgrades.maxMana, 0);
  assert.equal(freshDreamHero(s2).level, B.battle.heroLevelMax);
}

// できることの印（2026-12-11。battle/baseTodo.js）
{
  const { baseTodo, baseNoticeOf } = await import('../src/battle/baseTodo.js');
  const { heroStartLevel: heroStartLv } = await import('../src/battle/heroBonus.js');
  const s7 = createDefaultSave();
  freshDreamHero(s7);
  s7.persistent.consumables = {};
  s7.persistent.rp = 0;
  const t0 = baseTodo(s7.persistent, B);
  assert.ok(t0.supply.length > 0 && t0.web === 0, 'ポイントが無くても道具は補充できる');
  assert.ok(!('train' in t0));
  assert.equal(baseNoticeOf(t0, { kind: 'prop', prop: { kind: 'supplyBox' } }), '補充できる');
  assert.equal(baseNoticeOf(t0, { kind: 'prop', prop: { kind: 'upgradeAltar' } }), null, 'ポイントが無ければ、祭壇に印は無い');
  // レベルを戻せる印（2026-12-19）
  assert.equal(t0.level, false, '吸われていなければ、印は無い');
  assert.equal(baseNoticeOf(t0, { kind: 'prop', prop: { kind: 'levelPotion' } }), null);
  s7.persistent.heroReturnLevel = B.battle.heroLevelMax - 1;
  const tl = baseTodo(s7.persistent, B);
  assert.equal(tl.level, true, '持ち帰ったレベルが下がっている');
  assert.equal(baseNoticeOf(tl, { kind: 'prop', prop: { kind: 'levelPotion' } }), '力を戻せる');
  s7.persistent.heroReturnLevel = 1;
  assert.equal(baseTodo(s7.persistent, B).level, heroStartLv(s7.persistent, B) > 1, '吸われたまま持ち帰ったレベル');
  delete s7.persistent.heroReturnLevel;
  s7.persistent.rp = 99999;
  const t1 = baseTodo(s7.persistent, B);
  assert.equal(t1.web, 0, 'ポイントがあっても全開放なら印は無い');
  assert.equal(baseNoticeOf(t1, { kind: 'prop', prop: { kind: 'upgradeAltar' } }), null);
  assert.equal(s7.persistent.rp, 99999, '調べるだけ（ポイントは減らない）');
}

console.log('base map: ok');
