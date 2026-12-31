// File: tools/test-safe-lounge.mjs
// 2026-12-14：セーフティルームのエロ味方（battle/combatSafeLounge.js。2026-12-30 から、ボス戦の前のセーフティルームで。docs/safe-room.md。そこでの流れは test-haven.mjs）
//   部屋に入ってくつろぐ・部屋ごとに 1 回の誘い（会話 → 選択肢）・乗ると限界に入るが、結界の中では果てない・
//   断るとすねるだけ・黙っているとされるがまま（堕ち度は上がらない）・拘束などの最中は始まらない・途中で崩れたら取りやめ（必ず終わる）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { LEWD_ALLIES, LEWD_ALLY_IDS, ALLY_OF, lewdAllyState } from '../src/data/lewdAllies.js';
import { LOUNGE, LOUNGE_ASK } from '../src/battle/combatSafeLounge.js';
import { climbOk } from '../src/dungeon/levels.js';
import { TILE } from '../src/dungeon/tiles.js';
import { SE_TABLE } from '../src/data/seTable.js';

const loseAll = (p) => { for (const b of Object.keys(ALLY_OF)) p.companions[b] = { ...(p.companions[b] ?? {}), lost: true, join: false }; };
const charmGirls = (p) => { p.skillTrees ??= {}; for (const id of ['kissDevil', 'peachGal', 'thiefChan', 'jitoMaid', 'sweetOnee']) p.skillTrees[id] = { pts: {}, complete: true }; };
const inside = (exp, x, y) => { const r = exp.safeRoom; return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; };
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- データ：4 人ぶん・音は今ある SE ----
for (const id of LEWD_ALLY_IDS) {
  const T = LOUNGE[id];
  assert.ok(T, `${id}：くつろぎのデータ`);
  for (const k of ['lounge', 'talk1', 'talk2', 'intro', 'accept', 'after', 'resist', 'regret', 'timeout', 'chime']) assert.ok(T[k]?.length, `${id}.${k}`);
  assert.ok(SE_TABLE[T.se] && SE_TABLE[T.se2], `${id}：SE がある`);
  assert.ok(T.acceptLabel && T.resistLabel);
}
assert.deepEqual(Object.keys(LOUNGE).sort(), [...LEWD_ALLY_IDS].sort());

function setup(id = 'maidAlly') {
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  save.currentRun.floor = 3;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  loseAll(save.persistent);
  if (id === 'loverAlly') charmGirls(save.persistent);
  const st = lewdAllyState(save.persistent, id);
  st.met = true;
  st.join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.lewdAllyStartRun();
  exp.startFloor(3);
  // 部屋への出入りも見たいので、平らな 9×9 の床を作り、そのまん中の 5×5 を部屋にする（本番の島は、着いたときから部屋の中）
  const m = exp.map, x0 = 6, y0 = 6;
  for (let y = y0; y < y0 + 9; y++) for (let x = x0; x < x0 + 9; x++) { const i = y * m.w + x; m.tiles[i] = TILE.FLOOR; m.deco[i] = 0; if (m.height) m.height[i] = 0; }
  Object.assign(m, { columns: null, columnLinks: null, stairMeta: null, arches: null, bridges: null, skyBridges: null });
  const r = exp.safeRoom = { x: x0 + 2, y: y0 + 2, w: 5, h: 5 };
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const q = [];
  let now = 0;   // 時間の順に動かす（2026-12-31：会話の打ち切りを、秒で数えるようにした）
  c.later = (sec, fn) => { q.push({ at: now + (sec ?? 0), fn }); q.sort((x, y) => x.at - y.at); };
  const flush = () => { for (let i = 0; i < 40 && q.length; i++) { const e = q.shift(); now = e.at; e.fn(); } };
  const se = [];
  c.on('se', (p) => se.push(p.id));
  exp.hero.moveTo(r.x + 1, r.y + 1);   // 部屋のふちは入口になりうる（主人公がふさぐと、味方が入れない）。内側に立つ
  exp.refresh?.();
  // 部屋の外、ふちのそばに出す
  //   2026-12-22：上下のふちしか探していなかったので、左右にしか出入り口のない部屋で見つからなかった。部屋の中から歩いて、いちばん近い外のマス
  let spot = null;
  {
    const seen = new Set([`${exp.hero.tx},${exp.hero.ty}`]);
    const q = [[exp.hero.tx, exp.hero.ty]];
    while (q.length && !spot) {
      const [x0, y0] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = x0 + dx;
        const y = y0 + dy;
        // 2026-12-28：段差も見る（1 段低い通路に出すと、階段まで遠回りになって、12 ターンでは入れないことがあった）
        if (seen.has(`${x},${y}`) || !exp.map.isWalkable(x, y) || !climbOk(exp.map, x, y, x0, y0)) continue;
        seen.add(`${x},${y}`);
        if (!inside(exp, x, y) && !exp.unitAt(x, y)) { spot = { x, y }; break; }
        q.push([x, y]);
      }
    }
  }
  assert.ok(spot, '外の空きマス');
  const a = c.lewdAllySpawn(id, spot.x, spot.y);
  assert.ok(a);
  exp.turnCount = 10;
  const step = (n = 1, rnd = 0) => { for (let i = 0; i < n; i++) { exp.turnCount += 1; withRandom(rnd, () => c.lewdAllyTurn(a)); } };
  return { save, exp, c, a, r, q, flush, se, step, s: c.lewdRun(id), id };
}

// ---- くつろぐ：部屋に入ってきて、ひとこと。誘惑（胸を当てる など）はしない ----
{
  const t = setup('gyaruAlly');
  const { c, a, r } = t;
  let said = [];
  c.on('speak', (p) => said.push(p.text ?? p.line));
  const mp0 = c.hs.mp;
  for (let i = 0; i < 12 && !inside(t.exp, a.tx, a.ty); i++) t.step(1, 0.99);
  assert.ok(inside(t.exp, a.tx, a.ty), `${t.id}：部屋に入ってくる`);
  assert.ok(inside(t.exp, a.tx, a.ty), '部屋に入ってくる');
  t.step(1, 0.99);
  assert.ok(r.lounge.said.gyaruAlly, 'くつろぎのひとこと');
  t.s.t = 99; t.s.signT = 99; t.s.magicT = 99;
  t.step(3, 0.99);   // 誘いの確率（0.99）は外す
  assert.equal(c.hs.mp, mp0, '部屋の中では、我慢を削らない');
  assert.equal(c.choice, null);
}

// ---- 誘い → 乗る：限界に入る。でも結界の中では果てない。ウェブ・印・堕ち度 ----
for (const id of LEWD_ALLY_IDS) {
  const t = setup(id);
  const { c, exp, a, r } = t;
  for (let i = 0; i < 12 && !inside(exp, a.tx, a.ty); i++) t.step(1, 0.99);
  assert.ok(inside(t.exp, a.tx, a.ty), `${t.id}：部屋に入ってくる`);
  t.step(B.safeRoom.lounge.askAfterTurns + 1, 0);
  assert.equal(r.lounge.phase, 'talk', `${id}：会話が始まる`);
  assert.equal(c.choice, null, 'まだ選択肢は出ない（会話が先）');
  t.flush();
  assert.ok(c.choice, `${id}：選択肢が出る`);
  assert.equal(c.choice.skillId, LOUNGE_ASK);
  assert.ok(c.choice.info.notes?.accept.includes('果てられない'), '説明');
  assert.ok(c.choice.info.notes.accept.includes('限界ゲージが最大'), '限界ゲージが進むと知らせる');
  assert.equal(c.choice.info.choice.acceptLabel, LOUNGE[id].acceptLabel);
  assert.ok(Math.max(Math.abs(a.tx - exp.hero.tx), Math.abs(a.ty - exp.hero.ty)) <= 1, 'となりに寄ってくる');
  const branch = LOUNGE[id].branch;
  const w0 = lewdAllyState(t.save.persistent, id).web.pts[branch] ?? 0;
  const st0 = c.lewdStacks()[LEWD_ALLIES[id].sign.stack] ?? 0;
  const fallSe = t.se.filter((x) => x === 'fallSting').length;
  c.resolveChoice('accept');
  t.flush();
  assert.equal(c.choice, null);
  assert.ok(c.limitOn(), `${id}：限界に入った`);
  assert.ok(c.hs.mp > c.limitFloor(), '結界の中では果てない（底の手前）');
  assert.ok(c.hs.mp < c.hs.maxMp, '限界ゲージが進んでいる');
  assert.ok(!c.climax.isClimax(), '絶頂していない');
  assert.ok((lewdAllyState(t.save.persistent, id).web.pts[branch] ?? 0) > w0, 'ウェブが進む');
  assert.ok((c.lewdStacks()[LEWD_ALLIES[id].sign.stack] ?? 0) > st0, '印が重なる');
  assert.ok(t.se.filter((x) => x === 'fallSting').length > fallSe, '堕ち度');
  assert.ok(r.lounge.done, '部屋ごとに 1 回');
  // 次のターン：もう誘わない
  t.step(6, 0);
  t.flush();
  assert.equal(c.choice, null, '2 回目は無い');
}

// ---- もう限界のときに乗る：限界ゲージが進む（上限の手前まで） ----
{
  const t = setup('chinaAlly');
  const { c, exp, a } = t;
  c.enterLimit();
  c.hs.mp = c.limitFloor() + 20;
  for (let i = 0; i < 12 && !inside(exp, a.tx, a.ty); i++) t.step(1, 0.99);
  assert.ok(inside(t.exp, a.tx, a.ty), `${t.id}：部屋に入ってくる`);
  t.step(B.safeRoom.lounge.askAfterTurns + 1, 0);
  t.flush();
  assert.ok(c.choice);
  c.resolveChoice('accept');
  assert.ok(c.limitPct() < 70, '結界の中では限界の目盛りの手前で止まる');
  assert.equal(c.hs.mp, c.limitFloor() + 1, '底の手前で止まる');
  assert.ok(!c.climax.isClimax());
}

// ---- 断る：すねるだけ（何も起きない） ----
{
  const t = setup('maidAlly');
  const { c, exp, a, r } = t;
  for (let i = 0; i < 12 && !inside(exp, a.tx, a.ty); i++) t.step(1, 0.99);
  assert.ok(inside(t.exp, a.tx, a.ty), `${t.id}：部屋に入ってくる`);
  t.step(B.safeRoom.lounge.askAfterTurns + 1, 0);
  t.flush();
  const mp0 = c.hs.mp;
  const w0 = JSON.stringify(lewdAllyState(t.save.persistent, 'maidAlly').web.pts);
  c.resolveChoice('resist');
  t.flush();
  assert.equal(c.hs.mp, mp0, '我慢はそのまま');
  assert.ok(!c.limitOn(), '限界にならない');
  assert.equal(JSON.stringify(lewdAllyState(t.save.persistent, 'maidAlly').web.pts), w0);
  assert.ok(t.se.includes('sulkySigh'), 'すねる');
  assert.ok(r.lounge.done);
}

// ---- 黙っている：されるがまま（失うものは同じ・堕ち度は上がらない） ----
{
  const t = setup('loverAlly');
  const { c, exp, a } = t;
  for (let i = 0; i < 12 && !inside(exp, a.tx, a.ty); i++) t.step(1, 0.99);
  assert.ok(inside(t.exp, a.tx, a.ty), `${t.id}：部屋に入ってくる`);
  t.step(B.safeRoom.lounge.askAfterTurns + 1, 0);
  t.flush();
  const fallSe = t.se.filter((x) => x === 'fallSting').length;
  c.resolveChoice('timeout');
  assert.ok(c.limitOn(), '限界');
  assert.equal(t.se.filter((x) => x === 'fallSting').length, fallSe, '堕ち度は上がらない');
}

// ---- 始まらない：拘束・選択肢の最中。会話の途中で部屋を出たら取りやめ → あとで、もう一度 ----
{
  const t = setup('maidAlly');
  const { c, exp, a, r } = t;
  for (let i = 0; i < 12 && !inside(exp, a.tx, a.ty); i++) t.step(1, 0.99);
  assert.ok(inside(t.exp, a.tx, a.ty), `${t.id}：部屋に入ってくる`);
  c.bound = { binders: [] };
  t.step(4, 0);
  assert.equal(r.lounge.phase, null, '拘束のあいだは始まらない');
  c.bound = null;
  t.step(1, 0);
  assert.equal(r.lounge.phase, 'talk');
  // 会話の途中で、主人公が部屋を出る
  let out = null;
  for (let y = r.y - 1; y <= r.y + r.h && !out; y++) for (let x = r.x - 1; x <= r.x + r.w && !out; x++) if (!inside(exp, x, y) && exp.map.isWalkable(x, y) && !exp.unitAt(x, y)) out = { x, y };
  const back = { x: exp.hero.tx, y: exp.hero.ty };
  exp.hero.moveTo(out.x, out.y);
  t.flush();
  assert.equal(c.choice, null, '選択肢は出ない');
  assert.equal(r.lounge.phase, null, '取りやめ');
  assert.ok(!r.lounge.done, 'まだ終わっていない（あとで、もう一度）');
  exp.hero.moveTo(back.x, back.y);
  t.step(B.safeRoom.lounge.retryTurns + 1, 0);
  t.flush();
  assert.ok(c.choice?.skillId === LOUNGE_ASK, '戻ってくると、また誘う');
  // 選択肢が取りやめになった（答えが来ない）：必ず終わる
  c.cancelChoice();
  t.step(1, 0.99);
  assert.equal(r.lounge.phase, null, '取りやめのあと、止まったままにならない');
}

// ---- 部屋の外では、ふだんどおり ----
{
  const t = setup('gyaruAlly');
  const { c, exp, r } = t;
  let out = null;
  for (let y = r.y - 2; y <= r.y + r.h + 1 && !out; y++) for (let x = r.x - 2; x <= r.x + r.w + 1 && !out; x++) if (!inside(exp, x, y) && exp.map.isWalkable(x, y) && !exp.unitAt(x, y)) out = { x, y };
  exp.hero.moveTo(out.x, out.y);
  assert.equal(c.safeLoungeAct(t.a), false);
}

console.log('safe lounge OK');
