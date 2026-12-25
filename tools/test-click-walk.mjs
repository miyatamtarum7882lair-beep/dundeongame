// File: tools/test-click-walk.mjs
// 2026-12-25：クリックの歩き（dungeon/clickWalk.js・docs/click-walk.md）
//   押したマスに着く（段差・壁の角・女の子のわき）・危ないマスをよける・見えていないものは道でばらさない・
//   女の子がそばにいても、理由が無ければ歩きつづける・触られた／新しい子が見えた ときは止まる・続けて 2 回押してもターンを損しない
import assert from 'node:assert/strict';
globalThis.HTMLElement ??= class {};
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE, DECO } from '../src/dungeon/generate.js';
import { Input } from '../src/core/input.js';

/** 絵で書いた地図の上に立つ。# 壁・. 床・@ 主人公・1〜9 高い床・/ 段（高さは meta で）・a〜 女の子の場所 */
function setup(rows, { heights = null } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const ex = new Exploration(B, save);
  ex.arena = { enemies: [] };
  ex.startFloor(1);
  ex.arena = null;
  const m = ex.map;
  ex.units = ex.units.filter((u) => u.kind === 'hero');
  ex.floorTraps = []; ex.traps = []; ex.terrain = []; ex.specialTiles = []; ex.fountain = null; ex.halls = [];
  m.tiles.fill(TILE.WALL); m.deco.fill(0); m.explored.fill(1);
  m.height = heights ? new Int8Array(m.w * m.h) : null;
  m.stairMeta = new Map();
  const mark = {};
  const at = (x, y) => (y + 2) * m.w + x + 2;
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (c === '#') return;
    m.tiles[at(x, y)] = TILE.FLOOR;
    if (/[1-9]/.test(c)) m.height[at(x, y)] = Number(c);
    if (/[a-z]/.test(c)) mark[c] = { x: x + 2, y: y + 2 };
    if (c === '@') ex.hero.moveTo(x + 2, y + 2);
    if (c === '>') { m.deco[at(x, y)] = DECO.STEPS; m.height[at(x, y)] = heights.step; m.stairMeta.set(at(x, y), heights.meta); }
  }));
  ex.hero.fromX = ex.hero.tx; ex.hero.fromY = ex.hero.ty;
  m.isVisible = () => true;
  m.updateVisibility = () => {};
  ex.checkRevealStairs = () => {}; ex.checkAmbush = () => {}; ex.tickReinforce = () => {}; ex.tickPursuer = () => {}; ex.checkFloorPressure = () => {};
  ex.combat.later = (_s, fn) => fn();
  ex.combat.planIntents = () => {};   // 女の子の予告は、確かめる所でだけ置く
  const notes = [];
  ex.on('travelStop', (why, n) => notes.push([why, n]));
  ex.refresh();
  const p = (x, y) => ({ x: x + 2, y: y + 2 });
  return { ex, m, c: ex.combat, hero: ex.hero, mark, notes, save, p, girl: (q, o = {}) => Object.assign(ex.spawnEnemy('kissDevil', q.x, q.y, 1), { hp: 1e9, maxHp: 1e9 }, o) };
}
const NOINPUT = { isDown: () => false, heldCodes: new Set() };
/** 時計を進める（1 コマ 1/60 秒）。歩きが止まって、動きも終わるまで */
function run(t, { maxSec = 20, act = null } = {}) {
  t.ex.enemiesAct = (_b, done) => { act?.(t); done?.(); };
  const path = [];
  let last = '';
  for (let i = 0; i < maxSec * 60; i++) {
    t.ex.update(1 / 60, NOINPUT, !t.ex.phaseBusy());
    const k = `${t.hero.tx - 2},${t.hero.ty - 2}`;
    if (k !== last) { path.push(k); last = k; }
    if (!t.ex.travel && !t.ex.buffer && t.ex.busySec <= 0 && t.ex.turnLockSec <= 0) break;
  }
  return path;
}
const pos = (t) => [t.hero.tx - 2, t.hero.ty - 2];
const click = (t, x, y, o) => t.ex.clickTile(x + 2, y + 2, o);

// ---- 段差：となりの高い床を押す → 段を回って、押したマスに着く ----
{
  const t = setup(['222222', '222222', '@.....', '.....>'].map((r) => r), { heights: { step: 1, meta: { top: 1, bot: 0, dx: 0, dy: 1 } } });
  // 高さ 2 の台へは、高さ 1 の段からでは上れない → 段の上を 2 に
  t.m.stairMeta.set(5 * t.m.w + 7, { top: 2, bot: 0, dx: -1, dy: 0 });
  // 段は右下（5,3）。その上（5,2）は床 0 なので、段から台へは直接つながらない → (5,2) を高い床にする
  t.m.height[4 * t.m.w + 7] = 2;
  assert.equal(t.ex.stepsAsIs(0 + 2, 1 + 2, null), false, 'となりの台へは、そのまま上れない');
  click(t, 0, 1);
  assert.ok(t.ex.travel, '段差で終わらず、道をさがす');
  const path = run(t);
  assert.deepEqual(pos(t), [0, 1], `押したマスに着く（${path.join(' ')}）`);
  assert.ok(path.includes('5,3'), '段を通る');
}
// ---- 段差：上れない台の上を押す → 台のすぐ下まで（前は、行けない台の上を「行ける」と選んで、動かなかった） ----
{
  const t = setup(['..3333', '..3333', '......', '......', '@.....'], { heights: { step: 0, meta: null } });
  click(t, 4, 0);
  assert.ok(t.ex.travel, '歩きだす');
  run(t);
  const [x, y] = pos(t);
  assert.ok(y === 2 && x >= 3 && x <= 5, `台のすぐ下に着く（${x},${y}）`);
  assert.equal(t.m.heightAt(t.hero.tx, t.hero.ty), 0);
}
// ---- 段差：同じ高さの所へは、飛び降りずに行く（少しの遠回りまで） ----
{
  const t = setup(['@2.2.', '22222', '.....'].map((r) => r.replace('@', '@')), { heights: { step: 0, meta: null } });
  t.m.height[2 * t.m.w + 2] = 2;
  click(t, 3, 0);
  const path = run(t);
  assert.deepEqual(pos(t), [3, 0]);
  assert.ok(!path.includes('2,0'), `くぼみへ飛び降りない（${path.join(' ')}）`);
}
// ---- 壁の角：斜めとなりを押す → まわって着く（前は、何も起きなかった） ----
{
  const t = setup(['.#', '.@', '..'].map((r) => r + '..'));
  t.m.tiles[2 * t.m.w + 3] = TILE.WALL;
  // 主人公 (1,1)・壁 (1,0)。斜め左上 (0,0) は、角ごしなので、そのままは行けない
  click(t, 0, 0);
  const path = run(t);
  assert.deepEqual(pos(t), [0, 0], path.join(' '));
  assert.equal(path.length, 2, '2 歩で着く');
}
// ---- 女の子のあいだを、斜めに抜けられる（doMove では行けるのに、道さがしでは行き止まりになっていた） ----
{
  const t = setup(['#...#', '#a.b#', '##@##', '##.##'].map((r) => r));
  const a = t.girl(t.mark.a), b = t.girl({ x: 4, y: 3 });
  a.moveTo(4, 3); b.moveTo(3, 2);   // 正面 (2,1) と (1,0) をふさぐ
  t.m.tiles[4 * t.m.w + 3] = TILE.FLOOR; t.m.tiles[4 * t.m.w + 5] = TILE.FLOOR;
  click(t, 3, 0);
  assert.ok(t.ex.travel || t.notes.length === 0, '行ける');
  const field = t.ex.walkField();
  assert.ok(field.cost[2 * t.m.w + 5] > 0, 'ふさがれた正面の、わきを抜けて、裏へ行ける');
}
// ---- 見えている罠・ぬるぬるの床・予告のマスは、よける。見えていない罠は、道でばらさない ----
{
  const mk = () => setup(['.......', '@......', '.......']);
  const plain = run((() => { const t = mk(); click(t, 6, 1); return t; })());
  assert.equal(plain.length, 6);
  const t1 = mk(); t1.ex.floorTraps = [{ x: 5, y: 3, id: 'snare', revealed: true }];
  click(t1, 6, 1); const p1 = run(t1);
  assert.ok(!p1.includes('3,1') && p1.length === 6, `見えているトラップをよけて、同じ歩数（${p1.join(' ')}）`);
  const t2 = mk(); t2.ex.floorTraps = [{ x: 5, y: 3, id: 'snare', revealed: false }]; t2.c.stepFloorTrap = () => {};
  click(t2, 6, 1); assert.deepEqual(run(t2), plain, '見えていないトラップでは、道を変えない');
  const t3 = mk(); t3.ex.terrain = [{ kind: 'slick', x: 5, y: 3, turns: 99, born: 0 }];
  click(t3, 6, 1); assert.ok(!run(t3).includes('3,1'), 'ぬるぬるの床をよける');
}
// ---- よけられない罠：手前で止まって、わけを知らせる。もう一度押せば（同じ所・1 マスのずれまで）、進む。そのマスを押しても、踏みこむ ----
{
  const t = setup(['@....']);
  t.ex.floorTraps = [{ x: 4, y: 2, id: 'snare', revealed: true }];
  click(t, 4, 0); run(t);
  assert.deepEqual(pos(t), [1, 0], '罠の手前で止まる');
  assert.deepEqual(t.notes.at(-1), ['hazard', 'トラップ']);
  t.c.stepFloorTrap = () => {};
  click(t, 2, 0); run(t);
  assert.deepEqual(pos(t), [2, 0], '罠のマスを押せば、進む');
  const t2 = setup(['@....']);
  t2.ex.floorTraps = [{ x: 4, y: 2, id: 'snare', revealed: true }];
  t2.c.stepFloorTrap = () => {};
  click(t2, 4, 0); run(t2);
  assert.deepEqual(pos(t2), [1, 0]);
  click(t2, 3, 0); run(t2);
  assert.deepEqual(pos(t2), [3, 0], 'もう一度押せば（1 マスずれていても）、聞き直さずに進む');
}
// ---- ぬるぬるの床に囲まれている・その上に立っている：何度も聞かない（前は、押すたびに同じ所で止まって、1 歩も進めなかった） ----
{
  const t = setup(['@....']);
  t.ex.terrain = [3, 4, 5].map((x) => ({ kind: 'slick', x, y: 2, turns: 99, born: 0 }));
  t.c.sigHeroStepped = () => {};
  click(t, 4, 0); run(t);
  assert.deepEqual(pos(t), [0, 0], '入る前に、1 回だけ聞く');
  assert.equal(t.notes.at(-1)[0], 'hazard');
  click(t, 4, 0); run(t);
  assert.deepEqual(pos(t), [4, 0], 'もう一度で、着くまで聞かない');
  const t2 = setup(['@....']);
  t2.ex.terrain = [2, 3, 4].map((x) => ({ kind: 'slick', x, y: 2, turns: 99, born: 0 }));
  t2.c.sigHeroStepped = () => {};
  click(t2, 4, 0); run(t2);
  assert.deepEqual(pos(t2), [4, 0], 'もう床の上にいるなら、同じ床では聞かない');
}
// ---- 結界が道をふさいでいる：もう一度で、叩く。叩くたびに、聞き直さない ----
{
  const t = setup(['@....']);
  t.ex.barriers = [{ x: 4, y: 2, hp: 2, turns: 99, color: '#fff', sub: '#fff' }];
  click(t, 4, 0); run(t);
  assert.deepEqual(t.notes.at(-1), ['hazard', '結界']);
  click(t, 4, 0); run(t);
  assert.equal(t.ex.barriers[0]?.hp, 1, 'もう一度で、叩く');
  click(t, 4, 0); run(t);
  assert.equal(t.ex.barriers.length, 0, 'つづけて叩いて、壊す');
  click(t, 4, 0); run(t);
  assert.deepEqual(pos(t), [4, 0]);
}
// ---- 女の子のそばを避けるのは、数歩ぶんまで（前は、4 マス先へ 11 歩も回った） ----
{
  const t = setup(['#...........', '@..a........', '#.#########.', '#...........', '............']);
  t.girl(t.mark.a);
  const plan = t.ex.planWalk(t.p(6, 1).x, t.p(6, 1).y);
  assert.equal(plan.path.length, 6, `まっすぐの長さ（${plan.path.map((q) => [q.x - 2, q.y - 2]).join(' ')}）`);
  const t2 = setup(['.......', '.......', '.......', '@..a...']);
  t2.girl(t2.mark.a);
  const p2 = t2.ex.planWalk(t2.p(6, 3).x, t2.p(6, 3).y);
  assert.ok(p2.path.length <= 8 && p2.path.every((q) => Math.max(Math.abs(q.x - 5), Math.abs(q.y - 5)) >= 2), '少しで済むなら、となりを通らない');
}
// ---- 通れないわけ：ふさいでいる子の名前・囲まれている・道をまだ知らない ----
{
  const t = setup(['@a...']);
  t.girl(t.mark.a);
  click(t, 4, 0); run(t);
  assert.equal(t.notes.at(-1)[0], 'blocked');
  assert.ok(t.notes.at(-1)[1], '名前を知らせる');
  const t2 = setup(['a....', '@####', 'b....']);
  t2.girl(t2.mark.a); t2.girl(t2.mark.b);
  click(t2, 4, 1); run(t2);
  assert.equal(t2.notes.at(-1)[0], 'boxed');
  const t3 = setup(['@#...']);
  click(t3, 4, 0); run(t3);
  assert.equal(t3.notes.at(-1)[0], 'unknown');
}
// ---- 押したときから となりにいた子では、1 歩ごとに止まらない。触られたら止まる ----
{
  const t = setup(['a......', '@......']);
  const g = t.girl(t.mark.a);
  const follow = (s) => { g.moveTo(s.hero.tx, s.hero.ty - 1); g.fromX = g.tx; g.fromY = g.ty; };
  click(t, 6, 1); run(t, { act: follow });
  assert.deepEqual(pos(t), [6, 1], 'ついてくるだけなら、着くまで歩く');
  const t2 = setup(['a......', '@......']);
  const g2 = t2.girl(t2.mark.a);
  let n = 0;
  click(t2, 6, 1);
  run(t2, { act: (s) => { g2.moveTo(s.hero.tx, s.hero.ty - 1); g2.fromX = g2.tx; g2.fromY = g2.ty; if (++n === 2) { s.c.actedThisTurn = true; s.save.currentRun.hero.mp -= 5; } } });
  assert.deepEqual(pos(t2), [2, 1], '触られたら、そこで止まる');
}
// ---- 女の子のすぐとなりは、まわり道があれば通らない・見えていない子では、道を変えない ----
{
  const mk = () => setup(['.........', '.........', '.........', '@.......b'.replace('b', '.'), '.........']);
  const t = mk(); t.girl({ x: 6, y: 6 });
  t.ex.travelBreak = () => null;
  click(t, 8, 3); const path = run(t);
  assert.ok(path.every((k) => { const [x, y] = k.split(',').map(Number); return Math.max(Math.abs(x - 4), Math.abs(y - 4)) > 1; }), `となりを通らない（${path.join(' ')}）`);
  assert.deepEqual(pos(t), [8, 3]);
  const plain = mk(); click(plain, 8, 3); const p0 = run(plain);
  const t2 = mk(); const g2 = t2.girl({ x: 6, y: 6 }); t2.m.isVisible = (x, y) => !(x === g2.tx && y === g2.ty);
  t2.ex.travelBreak = () => null;
  click(t2, 8, 3); assert.deepEqual(run(t2), p0, '見えていない子を、道で避けない（居場所がばれる）');
}
// ---- 女の子が 2 マス先にいても、離れていくあいだは、1 回のクリックで歩きつづける ----
{
  const t = setup(['........', '..@.....', '........', '........', 'a.......']);
  t.girl(t.mark.a);   // (0,4)
  t.hero.moveTo(2 + 2, 2 + 2);
  assert.ok(t.ex.engaged(), '接敵している');
  click(t, 7, 0);
  run(t);
  assert.deepEqual(pos(t), [7, 0], '押し直さずに着く');
}
// ---- 触られたら止まる・新しい子が見えたら止まる・少し前まで見えていた子では止まらない ----
{
  const t = setup(['..........', '@.........', '..........', '..........']);
  t.girl({ x: 11, y: 5 });
  click(t, 9, 0);
  let n = 0;
  run(t, { act: () => { if (++n === 2) { t.save.currentRun.hero.mp -= 50; t.c.actedThisTurn = true; } } });
  assert.deepEqual(pos(t)[0], 2, '我慢を削られたら、そこで止まる');

  const t2 = setup(['..........', '@.........', '..........', '..........']);
  const g = t2.girl({ x: 11, y: 5 });
  let hid = true;
  t2.m.isVisible = (x, y) => !(hid && x === g.tx && y === g.ty);
  click(t2, 9, 0);
  let k = 0;
  run(t2, { act: () => { if (++k === 2) hid = false; } });
  assert.equal(pos(t2)[0], 2, '新しい子が見えたら、止まる');
  assert.equal(t2.notes.at(-1)[0], 'enemy');
  click(t2, 9, 0);
  k = 0;
  run(t2, { act: () => { k += 1; hid = k === 1; } });   // 物陰に入って、また出てくる
  assert.ok(pos(t2)[0] >= 6, `出入りするだけでは、止まらない（${pos(t2)}）`);
}
// ---- 技の予告：1 歩で抜けられるなら、歩いてよける。抜けられないなら、止まる ----
{
  const t = setup(['..........', '@.........', '..........', '..........', '..........', '..........']);
  const g = t.girl({ x: 11, y: 7 });
  click(t, 9, 1);
  let k = 0;
  run(t, { act: () => { k += 1; g.telegraph = k === 2 ? { tiles: [{ x: t.hero.tx, y: t.hero.ty }] } : null; } });
  assert.equal(pos(t)[0], 9, '抜けられる：そのまま歩く');
  const t2 = setup(['@.........']);
  const g2 = t2.girl({ x: 11, y: 2 });
  g2.moveTo(11, 2);
  click(t2, 7, 0);
  k = 0;
  run(t2, { act: () => { if (++k === 2) g2.telegraph = { tiles: Array.from({ length: 12 }, (_, i) => ({ x: i, y: 2 })) }; } });
  assert.equal(pos(t2)[0], 2, '抜けられない：止まる');
  assert.equal(t2.notes.at(-1)[0], 'aimed');
}
// ---- 近づく：相手が動いたら、今の場所へ。となりで止まって、向く（攻撃はしない） ----
{
  const t = setup(['..........', '@.........', '..........', '..........', '..........', '..........']);
  const g = t.girl({ x: 8, y: 3 });
  click(t, 6, 1, { unitId: g.id });
  let k = 0;
  run(t, { act: () => { if (++k <= 3) g.moveTo(g.tx, g.ty + 1); } });
  assert.equal(Math.max(Math.abs(t.hero.tx - g.tx), Math.abs(t.hero.ty - g.ty)), 1, '動いた先の、となりに着く');
  assert.equal(g.hp, 1e9);
  // 押したあと（敵の番のあいだ）に動いた子：その子の今の場所へ
  const t2 = setup(['..........', '@.........', '..........', '..........', '..........', '..........']);
  const g2 = t2.girl({ x: 8, y: 7 });
  click(t2, 6, 0, { unitId: g2.id });
  run(t2);
  assert.equal(Math.max(Math.abs(t2.hero.tx - g2.tx), Math.abs(t2.hero.ty - g2.ty)), 1);
}
// ---- 上の階・下の階の子は、「接敵」に数えない（1 歩ごとに間が入らない）。飛び降りてこられる子は、数える ----
{
  const t = setup(['@....', '.....', '55555', '55555'], { heights: { step: 0, meta: null } });
  const g = t.girl({ x: 2, y: 4 });
  assert.equal(t.ex.engaged(), true, '高台の上の子は、飛び降りてこられる');
  t.hero.moveTo(3, 5); g.moveTo(3, 3);   // 主人公が上・子が下
  assert.equal(t.ex.engaged(), false, '下の子は、上ってこられない');
  t.m.height.fill(0);
  assert.equal(t.ex.engaged(), true);
}
// ---- 続けて 2 回押す：着いたあとの 2 回目で、足踏み・階段を下りる、をしない。自分を押せば、足踏み ----
{
  const t = setup(['@...']);
  const at = { tx: t.hero.tx, ty: t.hero.ty };
  click(t, 1, 0, { heroAt: at });
  run(t);
  const n = t.ex.turnCount;
  click(t, 1, 0, { heroAt: at });
  run(t);
  assert.equal(t.ex.turnCount, n, '2 回目のクリックでは、ターンが進まない');
  click(t, 1, 0, { heroAt: { tx: t.hero.tx, ty: t.hero.ty } });
  assert.equal(t.ex.buffer?.kind, 'wait', '自分を押したら、足踏み');
  t.ex.buffer = null;
  click(t, 3, 0);
  assert.ok(t.ex.travel);
  click(t, 1, 0, { heroAt: { tx: t.hero.tx, ty: t.hero.ty } });
  assert.ok(!t.ex.travel && !t.ex.buffer, '歩いている途中に自分を押したら、止まるだけ');
}
// ---- 壁を押す：手前の側へ（裏の部屋へ回りこまない） ----
{
  const t = setup(['.......', '.......', '#####.#', '@......', '.......']);
  click(t, 2, 2); run(t);
  assert.deepEqual(pos(t), [2, 3], '壁の手前');
}
// ---- 女の子がそばにいるときの、大きな遠回り：先に知らせる。もう一度で、向かう ----
{
  const t = setup(['.......', '######.', '@......', '......a']);
  t.girl({ x: 4, y: 5 });
  click(t, 0, 0);
  assert.equal(t.ex.travel, null);
  assert.equal(t.notes.at(-1)[0], 'detour');
  assert.ok(t.notes.at(-1)[1] >= 10);
  click(t, 0, 0);
  assert.ok(t.ex.travel, 'もう一度で、向かう');
}
// ---- 行商ちゃん：離れていても、1 回のクリックで、着いて話す ----
{
  const t = setup(['@.....']);
  const m = t.ex.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん', spriteId: 'gyousyoumaid', color: '#ffd36b' }, 7, 2);
  let n = 0;
  t.ex.on('merchant', (u) => { n += 1; assert.equal(u, m); });
  click(t, 5, 0);
  run(t);
  assert.equal(n, 1);
  assert.deepEqual(pos(t), [4, 0]);
}
// ---- 下見（walkPreview）と、実際に着くマスが同じ ----
{
  const t = setup(['..3333..', '..3333..', '........', '.##.....', '@#......'], { heights: { step: 0, meta: null } });
  const from = [t.hero.tx, t.hero.ty];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 8; x++) {
    t.hero.moveTo(...from); t.hero.fromX = from[0]; t.hero.fromY = from[1]; t.ex.travel = null; t.ex.buffer = null; t.ex.refresh();
    const pv = t.ex.walkPreview(x + 2, y + 2);
    if (pv.kind !== 'walk' && pv.kind !== 'step') continue;
    const goal = pv.kind === 'step' ? [x, y] : [pv.plan.tx - 2, pv.plan.ty - 2];
    click(t, x, y); run(t);
    assert.deepEqual(pos(t), goal, `(${x},${y}) を押した`);
  }
}
// ---- 動きの残りのあいだに押した 1 歩が、消えない ----
{
  const t = setup(['@..']);
  t.ex.busyTotal = t.ex.busySec = 0.5;
  click(t, 1, 0);
  run(t);
  assert.deepEqual(pos(t), [1, 0]);
}
// ---- 押した瞬間のマスが、クリックに付いてくる・攻撃準備に入ってからの長さが分かる ----
{
  const input = new Input(new EventTarget());
  input.gestures = true;
  input.gesture = { flickPx: 26, padPx: 42 };
  let n = 0;
  input.pickAt = (x, y) => ({ tx: x, ty: y, n: ++n });
  const canvas = { setPointerCapture() {} };
  input.onPointerDown({ button: 0, clientX: 30, clientY: 40, pointerId: 1, target: canvas, shiftKey: false });
  input.onPointerUp({ button: 0, clientX: 31, clientY: 40, pointerId: 1, shiftKey: false });
  const ev = input.drain().find((e) => e.action === 'click');
  assert.deepEqual(ev.pick, { tx: 30, ty: 40, n: 1 }, '押した瞬間に決めたマス');
  input.onPointerDown({ button: 0, clientX: 30, clientY: 40, pointerId: 1, target: canvas, shiftKey: false });
  input.press.aim = true; input.press.aimAt = performance.now();
  input.onPointerUp({ button: 0, clientX: 31, clientY: 40, pointerId: 1, shiftKey: false });
  const rel = input.drain().find((e) => e.action === 'aimRelease');
  assert.ok(rel.heldMs < 100 && !rel.moved && rel.pick);
}
console.log('click walk: ok');
