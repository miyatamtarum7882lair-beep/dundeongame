// File: tools/test-combo-reform.mjs
// 組み合わせの改革（2026-12-10。docs/combo-reform.md）
//   ・どの組も、どこかのステージでそろう（data/comboHome.js）。屋敷の組には屋敷の子・城の組には城の子がいる
//   ・相方を連れてくるのは、そのステージでそろう組だけ
//   ・新しい動き方（鎖・つけ回し・取り囲み・押しくら）と、新しい効果（鎖・匂いの跡）
//   ・書き直した組・新しい組は、どれも技が最後まで出る
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_COMBOS, COMBO_BY_ID2 } from '../src/data/girlCombos.js';
import { COMBO_HOMES, comboFormsIn } from '../src/data/comboHome.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { MANSION_COMBOS, MANSION_GUESTS } from '../src/data/mansionRooms.js';
import { CASTLE_CAST } from '../src/data/castleCast.js';
import { COMBO_SHOWS } from '../src/battle/comboShows.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

function setup(stageId = 'dungeon') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 1000, mp: 800, maxMp: 800 });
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
  assert.ok(s, '開けた所がある');
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir?.(0, 1);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const at = (t, id, dx, dy) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 10);

// ---- データ：どの組も、どこかでそろう ----
{
  const count = { dungeon: 0, meadow: 0, district: 0, mansion: 0, brothel: 0, academy: 0, lagoon: 0 };   // 2026-12-20：サキュバス学園・2026-12-30：水の都
  for (const E of GIRL_COMBOS) {
    const at2 = COMBO_HOMES[E.id];
    assert.ok(at2.length, `${E.id}：そろうステージがある（${E.members.join('・')}）`);
    for (const s of at2) if (count[s] != null) count[s] += 1;
  }
  for (const [s, n] of Object.entries(count)) assert.ok(n >= 15, `${s}：組が 15 以上（${n}）`);
  // 屋敷の部屋の組：屋敷の子がいて、ほかの子はその部屋のゲスト
  for (const [room, list] of Object.entries(MANSION_COMBOS)) {
    for (const id of list) {
      const E = COMBO_BY_ID2[id];
      assert.ok(E, `${room}：${id}`);
      assert.ok(E.members.some((m) => ENEMIES_BY_ID[m].stage === 4), `${room}：${id} に屋敷の子がいる`);
      for (const m of E.members) if (ENEMIES_BY_ID[m].stage !== 4) assert.ok(MANSION_GUESTS[room]?.includes(m), `${room}：${id} の ${m} は、その部屋のゲスト`);
    }
  }
  // 城の地図の組：城の子がいて、みな、その地図に出る子
  for (const [map, C] of Object.entries(CASTLE_CAST)) {
    for (const id of C.combos ?? []) {
      const E = COMBO_BY_ID2[id];
      assert.ok(E, `${map}：${id}`);
      assert.ok(E.members.some((m) => ENEMIES_BY_ID[m].stage === 5), `${map}：${id} に城の子がいる`);
      for (const m of E.members) assert.ok((C.residents?.[m] ?? 0) > 0 || (C.guests ?? []).includes(m), `${map}：${id} の ${m} は、その地図に出る`);
    }
  }
  // いじめっ子は、組に入らない（主人公専門）
  assert.ok(!GIRL_COMBOS.some((E) => E.members.includes('bully')), 'いじめっ子は組に入らない');
  // 改革で触った組は、固有の演出がある
  for (const id of ['bustPrison', 'blindBreath', 'lipRain', 'sleepEar', 'tripSit', 'secretHands', 'stompPotion', 'peachRain', 'bustSea', 'hipWall', 'spillParade', 'watchedCling', 'deadEndHips', 'gooSwallow', 'pafuBottle', 'expFeast', 'tinyPillow', 'tinyToy',
    'prisonKeepers', 'bathLick', 'bookWhisper', 'flowerHide', 'pastureShow', 'catMaids', 'disciplineCopy', 'dragonClaw', 'crestSeal']) {
    const E = COMBO_BY_ID2[id];
    assert.ok(E, `組 ${id}`);
    const S = COMBO_SHOWS[E.show];
    assert.ok(S?.start && S.hit && S.finish, `${id}：固有の演出`);
  }
  // 新しい動き方は、どれも使われている
  for (const ai of ['leash', 'stalk', 'surround', 'crowd']) assert.ok(GIRL_COMBOS.filter((E) => E.ai === ai).length >= 3, `動き方 ${ai}`);
  assert.equal(comboFormsIn(COMBO_BY_ID2.prisonKeepers, 'dungeon'), true);
  assert.equal(comboFormsIn(COMBO_BY_ID2.prisonKeepers, 'meadow'), false);
  assert.equal(comboFormsIn(COMBO_BY_ID2.prisonKeepers, undefined), true, 'ステージの無いとき（試合場など）は、どれでも');
}

// ---- 相方を連れてくる：そのステージでそろう組だけ ----
{
  // お尻シーフの組は、どれも迷宮ではそろわない：迷宮では、だれも連れてこない
  for (let i = 0; i < 5; i++) {
    const t = setup('dungeon');
    at(t, 'hipThief', 4, 0);
    withRandom(0.01, () => t.c.synergyInvite());
    assert.ok(!t.exp.units.some((u) => u.comboInvited), '迷宮では、草原の組の相方は来ない');
  }
  // 草原なら、来る
  let came = 0;
  for (let i = 0; i < 10 && !came; i++) {
    const t = setup('meadow');
    at(t, 'hipThief', 4, 0);
    withRandom(0.01, () => t.c.synergyInvite());
    const inv = t.exp.units.filter((u) => u.comboInvited);
    for (const u of inv) assert.ok(comboFormsIn(COMBO_BY_ID2[u.comboInvited], 'meadow'), `${u.comboInvited}：草原でそろう組`);
    came += inv.length;
  }
  assert.ok(came > 0, '草原では、相方が来る');
}

// ---- 動き方：鎖（1 番は、0 番のとなりにくっついて歩く） ----
{
  const t = setup('dungeon');
  const lead = at(t, 'kissDevil', 4, 0);   // 首輪の配達：0 番がキス小悪魔
  const tail = at(t, 'collarImp', 4, -4);
  assert.equal(COMBO_BY_ID2.collarDelivery.ai, 'leash');
  const d0 = chebyshev(tail.tx, tail.ty, lead.tx, lead.ty);
  withRandom(0, () => t.c.comboTactic(tail));
  assert.ok(chebyshev(tail.tx, tail.ty, lead.tx, lead.ty) < d0, '先導の子へ寄った');
  void lead;
}

// ---- 動き方：つけ回し（正面にいると、背中側へ回りこむ） ----
{
  const t = setup('meadow');
  t.hero.setDir?.(0, 1);
  t.hero.dir = { dx: 0, dy: 1 };
  const a = at(t, 'scentBunny', 0, 4);   // 花畑のかくれんぼ：主人公の正面
  at(t, 'hushCat', 3, -3);
  const back = { x: t.hero.tx, y: t.hero.ty - 2 };
  const d0 = chebyshev(a.tx, a.ty, back.x, back.y);
  const moved = withRandom(0, () => t.c.comboTactic(a));
  assert.ok(moved, '動いた');
  assert.ok(chebyshev(a.tx, a.ty, back.x, back.y) < d0, '背中側へ回りこむ');
  // 背中側にいれば、いつもの判断（組の位置取りはしない）
  const t2 = setup('meadow');
  t2.hero.dir = { dx: 0, dy: 1 };
  const b = at(t2, 'scentBunny', 0, -3);
  at(t2, 'hushCat', 3, -3);
  assert.equal(withRandom(0, () => t2.c.comboTactic(b)), false, '背中側からは、そのまま詰める');
}

// ---- 動き方：取り囲み（3 人組は、ばらばらの方向へ） ----
{
  const t = setup('dungeon');
  t.hero.dir = { dx: 0, dy: 1 };
  const us = [at(t, 'collarImp', 4, 4), at(t, 'thiefChan', -4, 4), at(t, 'kissDevil', 0, 5)];   // 牢番の三人
  for (let k = 0; k < 4; k++) for (const u of us) withRandom(0, () => t.c.comboTactic(u));
  const dirs = new Set(us.map((u) => `${Math.sign(u.tx - t.hero.tx)},${Math.sign(u.ty - t.hero.ty)}`));
  assert.ok(dirs.size >= 2, `ちがう方向から囲む（${[...dirs].join(' ')}）`);
}

// ---- 動き方：押しくら（相方がとなりにいれば、相方と並んで、主人公のとなりへ） ----
{
  const t = setup('district');
  const mate = at(t, 'bigHipBunny', 1, 0);
  const e = at(t, 'crowdOnee', 4, 1);   // 行き止まりのお尻
  for (let k = 0; k < 4 && chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) > 1; k++) withRandom(0, () => t.c.comboTactic(e));
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) <= 1, '主人公のとなりへ');
  assert.ok(chebyshev(e.tx, e.ty, mate.tx, mate.ty) <= 1, '相方と並ぶ');
}

// ---- 効果：鎖（離れると、毎ターン我慢が減る。つないだ子を倒すと、ほどける） ----
{
  const t = setup('dungeon');
  const a = at(t, 'kissDevil', 1, 0);
  const b = at(t, 'collarImp', -1, 0);
  const combo = t.c.comboOf(a, b);
  assert.equal(t.c.comboEntry(combo)?.id, 'collarDelivery');
  t.c.comboAtom(combo, { do: 'leash', who: 1, turns: 5, range: 2, drain: 0.05 });
  assert.equal(t.exp.comboLeash?.owner, b.id, '首輪の小悪魔と、つながった');
  const mp0 = t.c.hs.mp;
  t.c.comboTurn();
  assert.equal(t.c.hs.mp, mp0, 'そばにいれば、引っぱられない');
  b.moveTo(t.hero.tx - 4, t.hero.ty);
  t.c.comboTurn();
  assert.ok(t.c.hs.mp < mp0, '離れると、引っぱられて我慢が減る');
  b.hp = 0;
  t.c.comboTurn();
  assert.equal(t.exp.comboLeash, null, '倒すと、ほどける');
}

// ---- 効果：匂いの跡（毎ターン、近くの子に居場所を知られる） ----
{
  const t = setup('meadow');
  const a = at(t, 'scentBunny', 1, 0);
  const b = at(t, 'hushCat', -1, 0);
  const far = at(t, 'soleImp', 4, 4);
  far.lured = false;
  const combo = t.c.comboOf(a, b);
  assert.equal(t.c.comboEntry(combo)?.id, 'flowerHide');
  t.c.comboAtom(combo, { do: 'trail', turns: 2, n: 3 });
  t.c.comboTurn();
  assert.ok(far.lured, '居場所を知られた');
  t.c.comboTurn();
  assert.equal(t.exp.comboTrail, null, '匂いが消えた');
}

// ---- 書き直した組・新しい組：どれも、技が最後まで出る ----
const STAGE_OF = (E) => (COMBO_HOMES[E.id].find((s) => ['dungeon', 'meadow', 'district'].includes(s)) ?? 'dungeon');
for (const id of ['bustPrison', 'blindBreath', 'lipRain', 'sleepEar', 'tripSit', 'secretHands', 'stompPotion', 'bustSea', 'spillParade', 'deadEndHips', 'gooSwallow', 'pafuBottle', 'expFeast', 'tinyPillow', 'tinyToy',
  'prisonKeepers', 'bathLick', 'bookWhisper', 'flowerHide', 'pastureShow', 'catMaids', 'disciplineCopy', 'dragonClaw', 'crestSeal']) {
  const E = COMBO_BY_ID2[id];
  const t = setup(STAGE_OF(E));
  t.c.hs.mp = 100000;
  t.save.currentRun.gold = 1000;
  const SP = [[1, 0], [-1, 0], [0, 1]];
  const units = E.members.map((m, i) => at(t, m, SP[i][0], SP[i][1]));
  assert.ok(units.every(Boolean), `${id}：みんな出た`);
  const third = units[2] ? { entry: E, unit: units[2] } : null;
  const combo = t.c.comboOf(units[0], units[1], third);
  assert.equal(t.c.comboEntry(combo)?.id, id, `${id}：組として選ばれる`);
  const weak0 = JSON.stringify(t.save.persistent.weak ?? {});
  t.c.comboAttack(units[0], units[1], { third });
  assert.notEqual(JSON.stringify(t.save.persistent.weak ?? {}), weak0, `${id}：弱さが進む`);
  if (E.fx.some((f) => f.do === 'leash')) assert.ok(t.exp.comboLeash, `${id}：鎖でつながれた`);
  if (E.fx.some((f) => f.do === 'trail')) assert.ok(t.exp.comboTrail, `${id}：匂いが残った`);
}

// ---- 予告（2026-12-10）：組の位置取りは、予告の札にその動きが出て、そのとおりに動く。札が「接近」のままなら、組の位置取りはしない ----
{
  // 札を、組の動き方にする（ほかの予告に負けないよう、予告は「接近」に固定して試す）
  const planMove = (t, e) => {
    e.planned = true;
    e.intent = { kind: 'move' };
    withRandom(0, () => t.c.comboMovePlan());
    return e.intent;
  };
  // 待ち伏せ：札は「待ち伏せ」、その番は動かない
  {
    const t = setup('district');
    at(t, 'gooGirl', 2, 2);   // こぼれを飲み込む：0 番が粘液の子・1 番が女海賊
    const p = at(t, 'pirate', 6, 0);
    const it = planMove(t, p);
    assert.equal(it.label, '待ち伏せ', `待ち伏せの札（${JSON.stringify(it)}）`);
    assert.ok(it.showMove, '「接近」の札でも、画面に出す（ただ近づくだけの札は出さない設定でも）');
    const x0 = p.tx; const y0 = p.ty;
    assert.equal(t.c.comboTactic(p), true, '予告どおり、組の動き');
    assert.ok(p.tx === x0 && p.ty === y0, '待ち伏せ：動かない');
  }
  // つけ回し：札は「背中へ回りこむ」、背中側へ寄る
  {
    const t = setup('meadow');
    t.hero.dir = { dx: 0, dy: 1 };
    const a = at(t, 'scentBunny', 0, 4);
    at(t, 'hushCat', 3, -3);
    const it = planMove(t, a);
    assert.equal(it.label, '背中へ回りこむ', `つけ回しの札（${JSON.stringify(it)}）`);
    const d0 = chebyshev(a.tx, a.ty, t.hero.tx, t.hero.ty - 2);
    assert.equal(t.c.comboTactic(a), true);
    assert.ok(chebyshev(a.tx, a.ty, t.hero.tx, t.hero.ty - 2) < d0, '背中側へ寄った');
  }
  // 鎖：1 番の札は「鎖でつながって歩く」
  {
    const t = setup('dungeon');
    const lead = at(t, 'kissDevil', 4, 0);
    const tail = at(t, 'collarImp', 4, -4);
    const it = planMove(t, tail);
    assert.equal(it.label, '鎖でつながって歩く', `鎖の札（${JSON.stringify(it)}）`);
    const d0 = chebyshev(tail.tx, tail.ty, lead.tx, lead.ty);
    assert.equal(t.c.comboTactic(tail), true);
    assert.ok(chebyshev(tail.tx, tail.ty, lead.tx, lead.ty) < d0, '先導の子へ寄った');
  }
  // 札が「接近」のまま（組の位置取りに決まらなかった）なら、組の動きはしない
  {
    const t = setup('meadow');
    t.hero.dir = { dx: 0, dy: 1 };
    const a = at(t, 'scentBunny', 0, 4);
    at(t, 'hushCat', 3, -3);
    a.planned = true;
    a.intent = { kind: 'move' };
    withRandom(0.99, () => t.c.comboMovePlan());   // 位置取りの確率に外れた
    assert.equal(a.intent.label, undefined, '札は接近のまま');
    assert.equal(withRandom(0, () => t.c.comboTactic(a)), false, '接近の札：組の位置取りをしない');
    // ほかのしくみが札を書きかえたら、そちら
    withRandom(0, () => t.c.comboMovePlan());
    a.intent = { ...a.intent, label: '輪を閉じる' };
    assert.equal(t.c.comboTactic(a), false, '書きかわった札：組の位置取りをしない');
  }
  // 予告を決める流れ（planIntents）から：組の位置取りの札が出る
  {
    let seen = 0;
    for (let k = 0; k < 6 && !seen; k++) {
      const t = setup('district');
      at(t, 'gooGirl', 2, 2);
      const p = at(t, 'pirate', 6, 0);
      p.noticed = true; p.lured = true;
      withRandom(0.3, () => t.c.planIntents());
      if (p.intent?.comboMove) seen += 1;
    }
    assert.ok(seen > 0, '予告の流れで、組の位置取りの札が出る');
  }
}

console.log('combo reform: ok');
