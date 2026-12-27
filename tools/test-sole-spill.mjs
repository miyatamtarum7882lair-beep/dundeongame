// File: tools/test-sole-spill.mjs
// 2026-11-23：踏みこぼし（combatSpill.js・あしうら小悪魔）。足の技でほぐされると、経験値・スキル・スキルウェブのノードが床にこぼれる。
//   踏めば拾う（主人公は拾い戻す。女の子は育つ）。シーフ系統は何より先に拾いに来る。にゅっこにゅっこは足払いのあとに一度だけ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { spillCount, nyukkoReady, trip } from '../src/battle/girls/soleImp.js';
import { heroNodeOwned } from '../src/battle/heroWeb.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { ENEMY_SYNTH } from '../src/core/enemySynth.js';
import { isSpillSkill, isSpillBind } from '../src/data/spillSkills.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const SP = B.girls.soleImp.spill;
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const ses = [];
  exp.combat.on('se', (x) => ses.push(x.id));
  return { save, exp, c: exp.combat, hero: exp.hero, ses };
}
//   2026-12-22：となり（1 マス）を頼んだのに、ふさがっていて 2 マス先になると、こぼれ技・こぼれ拘束が、ときどきしか決まらない。となりは、となりへ
const put = (t, id, dx, dy = 0) => { const p = t.exp.freeNear(t.hero.tx + dx, t.hero.ty + dy); const e = t.exp.spawnEnemy(id, p.x, p.y, 30); return Math.max(Math.abs(dx), Math.abs(dy)) <= 1 ? besideHero(t, e) : e; };
/** 2026-12-22：主人公のとなりの空いたマスへ（freeNear だと、となりがふさがっていると 2 マス先になり、離れたこぼれ技は、ときどきしかこぼれない） */
//   高台の上と下は、となりでも体が届かない（bindReachOk）ので、同じ高さのマス
const besideHero = (t, e) => {
  const h = t.hero;
  const level = (x, y) => t.exp.map.heightAt?.(x, y) ?? 0;
  const ok = (x, y) => Math.max(Math.abs(x - h.tx), Math.abs(y - h.ty)) <= 1 && level(x, y) === level(h.tx, h.ty);
  if (ok(e.tx, e.ty)) return e;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = h.tx + dx;
    const y = h.ty + dy;
    if (ok(x, y) && t.exp.walk(x, y) && !t.exp.unitAt(x, y)) { e.moveTo(x, y); return e; }
  }
  return e;
};
const far = (t, e) => { const q = t.exp.freeNear(t.hero.tx + 12, t.hero.ty + 8); e.moveTo(q.x, q.y); };
const ptsOf = (t, id) => Object.values(t.save.persistent.skillTrees?.[id]?.pts ?? {}).reduce((a, b) => a + b, 0);

// ---- にゅっこにゅっこ：自分の足払いのあとに一度だけ（ほかの子に動けなくされていても、使わない） ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  e.gevRoll = 1;   // 按摩屋さんは開かない
  t.c.handleEvents(t.c.conditions.addStatus('pinned', 3), null, null);   // ほかの子の技で、動けない
  assert.equal(nyukkoReady(t.c), false, '自分で転ばせていなければ、使わない');
  trip(t.c, e);
  assert.equal(nyukkoReady(t.c), true, '足払いのあと');
  const used = [];
  t.c.useSkill = (u, id) => { used.push(id); GIRL_KITS.soleImp.skillHit.call(t.c, u, { skillId: id }); };
  for (let i = 0; i < 4; i++) GIRL_KITS.soleImp.act.call(t.c, e);
  assert.equal(used.filter((x) => x === 'soleNyukko').length, 1, `一度だけ（${used.join(',')}）`);
  const acts = [{ skillId: 'soleNyukko', weight: 1 }];
  GIRL_KITS.soleImp.weights.call(t.c, e, acts, 1);
  assert.equal(acts[0].weight, 0, '使ったら、次の足払いまで選ばない');
}

// ---- 何つこぼれるか ----
{
  const t = setup();
  assert.equal(withRandom(0, () => spillCount(t.c, 'soleNyukko')).n, SP.perHit.soleNyukko);
  assert.equal(withRandom(0.99, () => spillCount(t.c, 'soleTap')).n, 0, 'つんつんは、ときどき');
  assert.equal(withRandom(0, () => spillCount(t.c, 'soleClamp')).n, 0, '拘束では、こぼれない');
  const last = withRandom(0, () => spillCount(t.c, 'soleCourse3', { course: 2, last: true }));
  assert.ok(last.n >= SP.course[2] && last.web, '按摩屋さんの最後のコース：たくさん、スキルかノードも');
}

// ---- こぼれる・主人公が拾い戻す ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  const lv0 = t.c.hs.level;
  t.c.expLedger = 0;
  assert.equal(t.c.spillFrom(e, 3), 3);
  const per = Math.max(1, Math.round(lv0 * SP.unitRate));
  assert.ok(lv0 - t.c.hs.level >= per * 3 - 1, `主人公のレベルが ${lv0} → ${t.c.hs.level}（1 つ ${per} 段）`);
  assert.ok(t.exp.spills.every((s) => !t.exp.unitAt(s.x, s.y)), '人のいないマス');
  assert.equal(t.c.expLedger, 0, '吸った子の帳簿には入らない');
  assert.ok(t.ses.includes('spillDrop'));
  far(t, e);
  const lv1 = t.c.hs.level;
  const s = t.exp.spills[0];
  t.hero.moveTo(s.x, s.y);
  t.c.sigHeroStepped(s.x, s.y);
  assert.ok(!t.exp.spills.includes(s), '主人公も、踏めば拾い戻せる');
  assert.ok(t.c.hs.level > lv1, `経験値が戻る（Lv ${lv1} → ${t.c.hs.level}）`);
  assert.ok(t.ses.includes('spillRegain'), '拾い戻した音');
}

// ---- 女の子が拾う：その床に立ったときだけ（あしうら小悪魔も、となりからは拾わない） ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  t.c.spillFrom(e, 2);
  const [s1, s2] = t.exp.spills;
  far(t, e);
  const neko = t.exp.spawnEnemy('nekoMaid', s1.x, s1.y, 30);
  const lv0 = neko.level;
  const exp0 = neko.exp;
  const p0 = ptsOf(t, 'nekoMaid');
  t.c.spillPickTurn();
  assert.ok(!t.exp.spills.includes(s1), '拾った');
  assert.ok(neko.level > lv0 || neko.exp > exp0, 'その子が育つ');
  assert.ok(ptsOf(t, 'nekoMaid') > p0, 'その子のスキルウェブが進む');
  // となり（こぼれのマスそのものではない、空いたマス）
  const q = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].map(([dx, dy]) => ({ x: s2.x + dx, y: s2.y + dy })).find((c) => t.exp.map.isWalkable(c.x, c.y) && !t.exp.unitAt(c.x, c.y) && !t.exp.spills.some((o) => o.x === c.x && o.y === c.y)) ?? t.exp.freeNear(s2.x + 1, s2.y);
  e.moveTo(q.x, q.y);
  t.c.spillPickTurn();
  assert.ok(t.exp.spills.includes(s2), 'あしうら小悪魔も、となりからは拾わない');
  e.moveTo(s2.x, s2.y);
  t.c.spillPickTurn();
  assert.ok(!t.exp.spills.includes(s2), '踏めば拾う');
}

// ---- スキル・ノードがこぼれる。大きく知らせる音。拾われたら戻らない／拾い戻せる／階を移ると戻る ----
{
  const t = setup();
  const run = t.save.currentRun;
  const p = t.save.persistent;
  run.runSkills = { mpUp: 2, coolHead: 1 };
  run.skillSlots = ['mpUp', 'coolHead'];
  p.baseUpgrades.maxHp = 3;   // 「体力の器 I」を持っている
  const nodes = ownedHeroNodes(p);
  assert.ok(nodes.includes('cruelM0'), `ノードを持っている（${nodes.join(',')}）`);
  const e = put(t, 'soleImp', 1);
  far(t, e);
  // スキル
  const sk = t.c.spillSkill('coolHead', t.c.spillTiles(1)[0]);
  assert.ok(!run.runSkills.coolHead && !run.skillSlots.includes('coolHead'), 'スキルがこぼれて、なくなった');
  assert.ok(t.ses.includes('spillSkill'), 'スキルがこぼれた音');
  t.c.spillSkill('mpUp', t.c.spillTiles(1)[0]);
  assert.equal(run.runSkills.mpUp, 1, '2 段なら、1 段こぼれる');
  // ノード
  const nd = t.c.spillNode('cruelM0', t.c.spillTiles(1)[0]);
  assert.equal(heroNodeOwned(p, 'cruelM0'), false, 'ノードが閉じた');
  assert.ok(t.ses.includes('spillNode'), 'ノードがこぼれた音');
  // 主人公が拾い戻す：スキル
  t.hero.moveTo(sk.x, sk.y);
  t.c.spillHeroStep(sk.x, sk.y);
  assert.equal(run.runSkills.coolHead, 1, 'スキルを拾い戻した');
  assert.ok(run.skillSlots.includes('coolHead'));
  // 女の子が拾う：ノード（もう戻らない）
  t.exp.spawnEnemy('hipOnee', nd.x, nd.y, 30);
  const g0 = ptsOf(t, 'hipOnee');
  t.c.spillPickTurn();
  assert.ok(ptsOf(t, 'hipOnee') - g0 >= 9 - 1e-9, 'ノードを拾った子は、ウェブが大きく進む');
  t.c.spillFloorStart();
  assert.equal(heroNodeOwned(p, 'cruelM0'), false, '拾われたノードは、戻らない');
  assert.equal(run.runSkills.mpUp, 2, '拾われなかったスキルは、階を移ると戻る');
  // 拾われなかったノードは、階を移ると戻る
  p.baseUpgrades.maxHp = 3;
  t.c.spillNode('cruelM0', t.c.spillTiles(1)[0]);
  assert.equal(heroNodeOwned(p, 'cruelM0'), false);
  t.c.spillFloorStart();
  assert.equal(heroNodeOwned(p, 'cruelM0'), true, '拾われなかったノードは、戻る');
  // spillFrom の piece：スキルかノードを、その階に perFloor まで
  t.c.spillFrom(e, 1, { piece: true });
  t.c.spillFrom(e, 1, { piece: true });
  assert.ok(t.exp.spills.filter((s) => s.kind !== 'exp').length <= SP.web.perFloor, `1 階に ${SP.web.perFloor} つまで`);
}

// ---- シーフ系統：何より先に、遠くからでも（主人公の隣にいても） ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  t.c.spillFrom(e, 1);
  const s = t.exp.spills[0];
  far(t, e);
  const thief = put(t, 'hipThief', -1);
  const from = { x: thief.tx, y: thief.ty };
  const d0 = cheb(thief, { tx: s.x, ty: s.y });
  if (d0 > 0 && d0 <= SP.seek.thief) {
    assert.ok(withRandom(0, () => t.c.spillFirst(thief, 1)), 'シーフは、主人公の隣にいても拾いに行く');
    assert.notDeepEqual({ x: thief.tx, y: thief.ty }, from);
  }
  const neko = put(t, 'nekoMaid', 0, -1);
  assert.equal(withRandom(0, () => t.c.spillFirst(neko, 1)), false, 'シーフでない子は、自分の番の決まりどおり');
}

// ---- 音：種類ごと ----
for (const id of ['spillDrop', 'spillSkill', 'spillNode', 'spillPick', 'spillRegain']) assert.ok(SE_TABLE[id] && ENEMY_SYNTH[id], id);

// ---- あしうら小悪魔の技が当たると、こぼれる。回想（模擬戦）でも ----
{
  const t = setup();
  t.save.sandboxBackup = '{}';
  t.exp.arena = { enemies: [] };
  const e = put(t, 'soleImp', 1);
  e.gevRoll = 1;
  trip(t.c, e);
  const pl = { skillId: 'soleNyukko' };
  withRandom(0, () => { for (let i = 0; i < 8; i++) GIRL_KITS.soleImp.skillBeat.call(t.c, e, pl, i, 8); });
  assert.ok(t.exp.spills.length >= SP.perHit.soleNyukko, `回想でも、にゅっこにゅっこでこぼれた（${t.exp.spills.length} つ）`);
}

// ---- こぼれるのは、攻撃の音が鳴る拍に合わせて、等間隔に ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  const at = [];
  const sf = t.c.spillFrom.bind(t.c);
  let beat = -1;
  t.c.spillFrom = (u, n, o) => { at.push(beat); return sf(u, n, o); };
  // 3 つこぼれる技（拍 9 つ）：拍 0・3・6 で 1 つずつ
  const pl = { skillId: 'soleCourse3' };
  e.gev = { phase: 'run', round: 2, rounds: 3, skill: 'soleCourse3', pulls: 0 };
  t.save.currentRun.girlMeters = { 'soleImp.loose': 0 };
  withRandom(0.99, () => { for (beat = 0; beat < 9; beat++) GIRL_KITS.soleImp.skillBeat.call(t.c, e, pl, beat, 9); });
  const n = SP.course[1];
  assert.equal(at.length, n, `${n} つ`);
  const gaps = at.slice(1).map((x, i) => x - at[i]);
  assert.ok(at[0] === 0 && gaps.every((g) => Math.abs(g - gaps[0]) <= 1), `拍 ${at.join('・')}（等間隔）`);
  // 1 拍の技で 3 つ：最初の拍から、gapSec ごとに（later は即時のテストなので、呼ばれた順だけ見る）
  at.length = 0;
  const pl2 = { skillId: 'soleUltMassage' };
  beat = 0;
  withRandom(0.99, () => GIRL_KITS.soleImp.skillBeat.call(t.c, e, pl2, 0, 1));
  assert.equal(at.length, SP.perHit.soleUltMassage, '1 拍の技でも、こぼれる数どおり');
}

// ---- イベントの床：その子が動けば、ついてくる ----
{
  const { inZone, zoneTiles } = await import('../src/battle/girls/girlEvent.js');
  const t = setup();
  const e = put(t, 'sexyBunny', 3);
  e.eventZone = { r: 2, color: '#f00', tiles: [] };
  const x0 = e.tx;
  assert.ok(inZone(e, e.tx + 1, e.ty), 'まわりのマスは床');
  const q = t.exp.freeNear(e.tx + 5, e.ty);
  e.moveTo(q.x, q.y);
  assert.ok(!inZone(e, x0 + 1, t.hero.ty) || Math.abs(x0 + 1 - e.tx) <= 2, '動いたら、もとの場所は床でなくなる');
  assert.ok(inZone(e, e.tx, e.ty + 1) || inZone(e, e.tx + 1, e.ty), 'いまの場所のまわりが床');
  assert.ok(zoneTiles(e, (x, y) => t.exp.map.isWalkable(x, y)).every((p) => Math.max(Math.abs(p.x - e.tx), Math.abs(p.y - e.ty)) <= 2), '描く床も、いまの場所のまわり');
}
// ---- 2026-11-28：1 つぶんを split 粒に分けて、広くまき散らす（総量は同じ）。同じマスに重なると、小→中→大 ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  const lv0 = t.c.hs.level;
  const exp0 = t.c.hs.exp;
  withRandom(0.99, () => t.c.spillFrom(e, 3));   // 重ならない（mergeChance を外す）
  const drops = t.exp.spills.filter((s) => s.kind === 'exp');
  assert.equal(drops.length, 3 * SP.split, `粒の数（${drops.length}）`);
  assert.ok(drops.every((s) => { const d = Math.max(Math.abs(s.x - t.hero.tx), Math.abs(s.y - t.hero.ty)); return d >= SP.spread[0] && d <= SP.spread[1]; }), '広くまき散らす');
  // 総量：1 つぶんずつ吸ったのと同じ
  const one = t.c.expForLevels(Math.max(1, Math.round(lv0 * SP.unitRate)));
  const total = drops.reduce((a, s) => a + s.exp, 0);
  assert.ok(Math.abs(total - one * 3) <= one * 0.05 + 3, `総量は変わらない（${total} / ${one * 3}）`);
  assert.ok(t.c.hs.level < lv0 || t.c.hs.exp < exp0);
  // 重なる：同じマスの雫が大きくなる
  const s = drops[0];
  const n0 = drops.length;
  t.c.spillDrop(s, 10, 0.1, 0);
  t.c.spillDrop(s, 10, 0.1, 0);
  assert.equal(t.exp.spills.filter((q) => q.kind === 'exp').length, n0, '同じマスなら、まとまる');
  assert.deepEqual([s.size, s.count], [3, 3], '小→中→大');
  // 拾うと、まとまった分が全部戻る
  far(t, e);
  const before = t.c.hs.exp + t.c.hs.level * 1e9;
  t.hero.moveTo(s.x, s.y);
  t.c.sigHeroStepped(s.x, s.y);
  assert.ok(t.c.hs.exp + t.c.hs.level * 1e9 > before, '拾い戻した');
}

// ---- ほかの子の技でも、まき散らす（spill.by）。拘束のあいだは無し ----
{
  const t = setup();
  const e = put(t, 'thighBunny', 1);
  assert.ok(withRandom(0, () => t.c.spillByStrike(e, 'tbSig')) > 0, 'むちももバニーの看板技');
  assert.ok(t.exp.spills.length > 0);
  assert.equal(t.c.spillByStrike(e, 'tbShow'), 0, 'まき散らさない技');
  for (const id of Object.keys(SP.by)) assert.ok(SKILL_DEFS[id], `技がある：${id}`);
  t.c.bound = { binders: [] };
  assert.equal(withRandom(0, () => t.c.spillByStrike(e, 'tbSig')), 0, '拘束のあいだは無し');
  t.c.bound = null;
}

// ---- 2026-11-28：大量にまき散らしても、もう落ちている雫ばかりに落ちない（空いた床が先。近くが埋まれば外側へ） ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  t.c.hs.level = 3000;
  t.save.currentRun.hero.exp = 1e12;
  t.exp.map.explored?.fill(1);   // 散らばり方だけを見る（見えるマスかどうかは、別のテスト）
  const tiles = new Set();
  for (let k = 0; k < 6; k++) {
    t.c.spillFrom(e, 4);
    for (const s of t.c.spills()) tiles.add(`${s.x},${s.y}`);
  }
  const drops = t.c.spills().reduce((n, s) => n + (s.count ?? 1), 0);
  assert.ok(tiles.size >= Math.min(drops * 0.6, 40), `いろいろなマスに落ちる（${tiles.size} マス / ${drops} 粒）`);
  // 2026-11-29：床の雫の上限は、なくした（たくさんあっても、古い雫は消えない）
  const list = t.c.spills();
  list.length = 0;
  for (let i = 0; i < 200; i++) list.push({ x: -100 - i, y: -100, kind: 'exp', exp: 1, units: 0, count: 1, size: 1, born: -1 });
  const tile = withRandom(0.99, () => t.c.spillDropTile());
  assert.ok(tile && tile.x >= 0, '空いた床に落ちる');
  assert.equal(list.length, 200, '上限が無い：古い雫は消えない');
  assert.equal(SP.maxOnMap, undefined);
}

// ---- 2026-11-28：女の子が拾うと、ゴクッ（大きいほど大きく。主人公に聞かせる） ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  const got = [];
  t.c.on('se', (x) => { if (x.id === 'spillGulp') got.push(x); });
  const s1 = { x: e.tx, y: e.ty, kind: 'exp', exp: 10, units: 1, count: 1, size: 1 };
  const s3 = { x: e.tx, y: e.ty, kind: 'exp', exp: 30, units: 3, count: 3, size: 3 };
  t.c.spills().push(s1, s3);
  t.c.spillPick(e, s1);
  t.c.spillPick(e, s3);
  assert.equal(got.length, 2, 'ゴクッ');
  assert.ok(got[1].gain > got[0].gain, '大きい雫ほど、大きな音');
  assert.equal(SE_TABLE.spillGulp.spatial, false, '場所で小さくしない（主人公に聞かせる）');
  assert.ok(ENEMY_SYNTH.spillGulp, '音がある');
}

// ---- 2026-11-29：まき散らしの技を受けたあと、果てると、絶頂のドレインのたびにまき散らす ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  t.save.currentRun.hero.exp = 1e12;
  assert.equal(t.c.spillPrimed(), false, 'まだ受けていない');
  assert.equal(withRandom(0, () => t.c.spillClimaxPulse(e)), 0, '受けていなければ、まき散らさない');
  t.c.spillFrom(e, 1);
  assert.ok(t.c.spillPrimed(), 'まき散らしの技を受けた印');
  const n0 = t.c.spills().reduce((n, s) => n + (s.count ?? 1), 0);
  assert.ok(withRandom(0, () => t.c.spillClimaxPulse(e)) > 0, '絶頂のドレインに合わせて、まき散らした');
  assert.ok(t.c.spills().reduce((n, s) => n + (s.count ?? 1), 0) > n0);
  assert.ok(t.c.spillPrimed(), '絶頂のまき散らしでは、印は延びない（けれど消えない）');
  t.c.onClimaxEvent('climaxEnd', { afterglowTurns: 0 });
  assert.equal(t.c.spillPrimed(), false, '果て終わると、印は消える');
  // 時間がたつと消える
  t.c.spillFrom(e, 1);
  t.exp.turnCount += SP.climaxPrimeTurns + 1;
  assert.equal(t.c.spillPrimed(), false, `${SP.climaxPrimeTurns} ターンで消える`);
}

// ---- 2026-11-29：倒れたら、まわりの子が床の雫を回収していく ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  const f = put(t, 'hipThief', -2);
  t.save.currentRun.hero.exp = 1e12;
  for (let k = 0; k < 4; k++) t.c.spillFrom(e, 4);
  const n = t.c.spills().length;
  assert.ok(n > 4, `床に雫（${n}）`);
  const gulps = [];
  t.c.on('se', (x) => { if (x.id === 'spillGulp') gulps.push(x); });
  const sec = t.c.spillHarvest([e, f]);
  assert.ok(sec > 0, '回収の時間');
  assert.equal(t.c.spills().filter((s) => Math.min(...[e, f].map((u) => Math.max(Math.abs(u.tx - s.x), Math.abs(u.ty - s.y)))) <= SP.harvest.range).length, 0, 'まわりの雫は、ぜんぶ回収された');
  assert.ok(gulps.length >= 1 && gulps.length < n, `ゴクッは、何粒かに 1 回（${gulps.length} / ${n}）`);
}

// ---- 2026-11-29：こぼれ技。我慢は最大値の 3% まで・経験値は直接吸わない・必ずこぼれる。連鎖・絶頂で大きくこぼれる ----
{
  const K = SP.spillSkill;
  assert.ok(isSpillSkill('bhDrop') && isSpillSkill('soleNyukko') && isSpillSkill('wchHug'), 'こぼれ技');
  assert.ok(!isSpillSkill('kissPeck'), 'ふつうの技はこぼれ技でない');
  const t = setup();
  t.c.later = (_s, fn) => fn();
  const e = put(t, 'bigHipBunny', 1);
  t.c.hs.mp = t.c.hs.maxMp;
  const mp0 = t.c.hs.mp;
  const max0 = t.c.hs.maxMp;
  const n0 = t.c.spills().length;
  t.c.useSkill(e, 'bhDrop', { choiceResolved: true });
  for (let i = 0; i < 400 && (t.c.director.busy() || t.c.stage.busy?.()); i++) { t.c.director.update(0.1); t.c.stage.update?.(0.1); }   // 技の演出を最後まで
  // 技の打撃は 3% まで（その子のしくみ・背後からの一撃のおまけで、少し増えることはある）
  //   こぼれてレベルが下がると、我慢の最大値も下がる（満タンなら、いまの我慢もいっしょに下がる）。その分は、技の打撃ではないので除く
  const hit = (mp0 - t.c.hs.mp) - (max0 - t.c.hs.maxMp);
  assert.ok(hit <= Math.round(max0 * K.mpCap) * 1.5 + 2, `我慢は 3% まで（-${hit}）`);
  assert.ok(t.c.spills().length > n0, '必ずこぼれる');
  assert.equal(t.save.currentRun.spillChain?.n, 1, '連鎖 1');
  // 連鎖：続けて決まると、こぼれが増え、こぼれ技を選びやすく、デバフ
  const before = t.c.spills().reduce((n, s) => n + (s.count ?? 1), 0);
  t.c.spillSkillDone(e, { skillId: 'bhDrop', attr: 'hip', spillSerial0: t.c.spillSerial });
  t.c.spillSkillDone(e, { skillId: 'bhDrop', attr: 'hip', spillSerial0: t.c.spillSerial });
  assert.equal(t.c.spillChainNow(), 3, '連鎖 3');
  assert.ok(t.c.spills().reduce((n, s) => n + (s.count ?? 1), 0) > before, '連鎖でこぼれが増える');
  assert.ok(e.girlBoost > 1, 'その子が強くなる');
  assert.ok(t.c.conditions.has('weakExposed'), `連鎖 ${K.exposeAt}：吸われやすい`);
  const acts = [{ skillId: 'bhDrop', weight: 1 }, { skillId: 'bhHug', weight: 1 }];
  t.c.spillChainWeights(e, acts);
  assert.ok(acts[0].weight > acts[1].weight, '連鎖のあいだ、こぼれ技を選びやすい');
  // こぼれ技で果てた：絶頂のドレインのたびに、大きくこぼれる
  const m0 = t.c.spills().reduce((n, s) => n + (s.count ?? 1), 0);
  t.c.spillClimaxPulse(e);
  const m1 = t.c.spills().reduce((n, s) => n + (s.count ?? 1), 0);
  assert.ok(m1 - m0 >= K.climaxN, `絶頂で大きくこぼれる（+${m1 - m0}）`);
  // 時間がたつと、連鎖は切れる
  t.exp.turnCount += K.chainTurns + 1;
  assert.equal(t.c.spillChainNow(), 0, '連鎖が切れる');
}

// ---- 2026-11-29：こぼれ拘束。果てない・こぼれ続ける・まわりの子が拾いに来る・maxSec で離す ----
{
  const K = SP.spillBind;
  assert.ok(isSpillBind('soleSpillBind') && isSpillBind('gooCenter') && isSpillSkill('wchSpillBind'), 'こぼれ拘束');
  assert.ok(SKILL_DEFS.soleSpillBind && SKILL_DEFS.bhSpillBind && SKILL_DEFS.pmpSpillBind && SKILL_DEFS.wchSpillBind, '技の定義');
  const t = setup();
  t.c.later = (_s, fn) => fn();
  const e = put(t, 'soleImp', 1);
  const g = put(t, 'nekoMaid', -4);
  t.c.hs.mp = t.c.hs.maxMp;
  t.c.heroAtWall = () => false;   // 壁ぎわだと長く続く（spillBind.wall）ので、ここでは壁ぎわでない
  t.c.startBound(e, 'soleSpillBind', true, { answer: 'charge', drainMul: 1 });
  assert.ok(t.c.bound?.spill, 'こぼれ拘束になった');
  const count = () => t.c.spills().reduce((n, x) => n + (x.count ?? 1), 0);
  const lv0 = t.c.hs.level;
  let n0 = 0;
  for (let i = 0; i < K.maxSec - 2 && t.c.bound; i++) {
    t.c.boundUpdate(1);
    t.c.boundSecond();
    if (i === 3) n0 = count();
  }
  assert.ok(t.c.bound, 'まだ拘束されている');
  assert.ok(!t.c.climax.isClimax(), '果てない');
  assert.ok(t.c.hs.mp >= Math.ceil(t.c.hs.maxMp * K.mpKeep), `我慢は ${K.mpKeep * 100}% より下がらない（${t.c.hs.mp}）`);
  assert.ok(count() > n0 && n0 > 0, `こぼれ続ける（${n0} → ${count()}）`);
  assert.ok(t.c.hs.level < lv0, '経験値がこぼれた');
  // 拘束に加わっていない子は、雫を拾いに来る
  //   2026-12-22：拾う先は、いちばん近い雫とは限らない（経験値でない、かけらを先に拾う）。どれかの雫に近づいたか、拾ったか
  const dist = (x) => Math.max(Math.abs(x.x - g.tx), Math.abs(x.y - g.ty));
  const before = new Map(t.c.spills().map((x) => [x, dist(x)]));
  const sp0 = t.c.spills().length;
  let moved = false;
  for (let i = 0; i < 6; i++) moved = t.c.spillBindAct(g) || moved;
  const closer = t.c.spills().some((x) => before.has(x) && dist(x) < before.get(x));
  assert.ok(moved && (closer || t.c.spills().length < sp0), 'ほかの子が拾いに来る');
  assert.equal(t.c.spillBindAct(e), false, '拘束している子は、拾いに行かない');
  for (let i = 0; i < 4 && t.c.bound; i++) { t.c.boundUpdate(1); t.c.boundSecond(); }
  assert.ok(!t.c.bound, `${K.maxSec} 秒で、満足して離す`);
}
// 2026-12-01：こぼれ拘束のまま、自分から離れられなくなった（押し付け・あきらめ）：前は果てられず、離されもせず、永遠に続いた
for (const how of ['selfLocked', 'giveUp']) {
  const t = setup();
  t.c.later = (_s, fn) => fn();
  const e = put(t, 'soleImp', 1);
  t.c.hs.mp = t.c.hs.maxMp;
  t.c.heroAtWall = () => false;
  t.c.startBound(e, 'soleSpillBind', true, { answer: 'charge', drainMul: 1 });
  assert.ok(t.c.bound?.spill);
  t.c.bound.selfLocked = true;
  if (how === 'giveUp') t.c.bound.giveUp = true;
  let sec = 0;
  for (; sec < 600 && t.c.bound; sec++) {
    t.c.boundUpdate(1);
    t.c.boundSecond();
    t.c.climax.update?.(1);
  }
  assert.ok(!t.c.bound || t.c.climax.isClimax() || t.c.limitOn?.() || t.c.hs.mp <= 1, `${how}：こぼれ拘束でも、果てまで進む（${sec} 秒・我慢 ${t.c.hs.mp}）`);
}
// 黒い粘液の子：ウェブの中央の技（黒い揺りかご）で、ノードもこぼれるこぼれ拘束
{
  const t = setup();
  t.c.later = (_s, fn) => fn();
  const e = put(t, 'gooGirl', 1);
  GIRL_KITS.gooGirl.skillHit.call(t.c, e, { skillId: 'gooCenter', attr: 'mouth' });
  assert.ok(t.c.bound?.spill?.web, '粘液に沈められて、こぼれ拘束（ノードも）');
}
// ---- こぼれ連鎖の大技「ぜんぶ搾り出す」：構える → 次の番に隣なら、まとめてこぼれる。離れれば空振り・叩けば止まる ----
{
  const t = setup();
  t.c.later = (_s, fn) => fn();
  const e = put(t, 'bigHipBunny', 1);
  t.c.spillFinaleStart(e);
  assert.equal(e.intent?.label, 'ぜんぶ搾り出す（こぼれ）', '予告');
  assert.equal(t.c.spillFinaleAct(e, 1), null, 'まだ構えている');
  assert.ok(e.spillFinale, '構えたまま');
  t.exp.turnCount += 1;
  const n0 = t.c.spills().length;
  t.c.spillFinaleAct(e, 1);
  assert.ok(!e.spillFinale && t.c.spills().length > n0 + SP.finale.n, `まとめてこぼれた（+${t.c.spills().length - n0}）`);
  t.c.spillFinaleStart(e);
  t.exp.turnCount += 1;
  const n1 = t.c.spills().length;
  t.c.spillFinaleAct(e, 3);
  assert.equal(t.c.spills().length, n1, '離れていれば空振り');
  t.c.spillFinaleStart(e);
  t.c.onEnemyDamaged(e, 10);
  assert.ok(!e.spillFinale, '叩けば止まる');
}
// ---- 口移し：拾った子が、隣の子へ渡す（渡された子が ×mul で育つ） ----
{
  const t = setup();
  t.c.later = (_s, fn) => fn();
  const e = put(t, 'soleImp', 1);
  t.c.spillFrom(e, 1);
  const s1 = t.exp.spills[0];
  far(t, e);
  const a = t.exp.spawnEnemy('nekoMaid', s1.x, s1.y, 30);
  const q = t.exp.freeNear(s1.x, s1.y);
  const b = t.exp.spawnEnemy('bustOnee', q.x, q.y, 30);
  const pa = ptsOf(t, 'nekoMaid');
  const pb = ptsOf(t, 'bustOnee');
  withRandom(0, () => t.c.spillPick(a, s1));
  assert.ok(ptsOf(t, 'bustOnee') > pb && ptsOf(t, 'nekoMaid') === pa, '隣の子に口移しで渡った');
}

// ---- 2026-11-29（続き）：特大の雫・まき散らしの音・こぼれ連鎖の猶予 ----
{
  const t = setup();
  t.c.later = (_s, fn) => fn();
  const e = put(t, 'bigHipBunny', 1);
  // 同じマスに hugeAt 粒で、特大（4）。特大を飲み込んだ子は、よく育つ
  const tile = t.c.spillTiles(1)[0];
  let s = null;
  for (let i = 0; i < SP.hugeAt; i++) s = t.c.spillDrop(tile, 10, 1, 0);
  assert.equal(s.size, 4, '特大');
  const got = [];
  t.c.on('se', (x) => { if (x.id === 'spillGulp') got.push(x); });
  t.c.spillPick(e, s);
  assert.equal(got[0]?.params.size, 4, '特大：ゴクッ、ゴクッ……ゴクン');
  // 音：経験値の量・その子のウェブで変わる
  const lo = t.c.spillSeParams(e, 1, 1, 1);
  const hi = t.c.spillSeParams(e, 6, 6, t.c.expForLevels(200), 1);
  assert.ok(hi.amt > lo.amt && hi.huge, `量が多いほど重く（${lo.amt} → ${hi.amt}）`);
  const st = (t.save.persistent.skillTrees ??= {});
  const w0 = t.c.spillSeParams(e, 1, 1, 1).web;
  st.bigHipBunny = { pts: { charm: 999, cruel: 999, tease: 999 }, complete: true };
  assert.ok(t.c.spillSeParams(e, 1, 1, 1).web > w0, 'ウェブが進むほど、甘い鈴が増える');
  const ses = [];
  t.c.on('se', (x) => { if (x.id === 'spillDrop') ses.push(x); });
  t.c.spillFrom(e, 2);
  assert.ok(ses[0]?.params && 'amt' in ses[0].params && 'web' in ses[0].params && 'lap' in ses[0].params, 'まき散らしの音に、量とウェブが渡る');
  // にせの AudioContext で鳴らす：数値が正しく（0・NaN が無い）、量・ウェブで音が厚くなる
  const fake = (params) => {
    const bad = [];
    const param = () => ({ value: 0, setValueAtTime(v) { if (!(v > 0) || !Number.isFinite(v)) bad.push(v); }, linearRampToValueAtTime(v) { if (!(v >= 0) || !Number.isFinite(v)) bad.push(v); }, exponentialRampToValueAtTime(v) { if (!(v > 0) || !Number.isFinite(v)) bad.push(v); } });
    const node = () => ({ connect: (x) => x, start() {}, stop() {}, frequency: param(), gain: param(), Q: param(), type: '' });
    const rig = { ctx: { createOscillator: node, createGain: node, createBiquadFilter: node, createBufferSource: node }, out: node(), t0: 0, rate: 1, sources: [], end: 0, noiseBuffer: {}, params };
    return { rig, bad };
  };
  const a = fake({ n: 2, amt: 0.1, web: 0, lap: 0 });
  ENEMY_SYNTH.spillDrop(a.rig);
  const b = fake({ n: 2, amt: 1, web: 1, lap: 10, skilled: true, huge: true });
  ENEMY_SYNTH.spillDrop(b.rig);
  assert.deepEqual([...a.bad, ...b.bad], [], 'まき散らしの音：数値が正しい');
  assert.ok(b.rig.sources.length > a.rig.sources.length + 20 && b.rig.end > a.rig.end, `量・ウェブで、厚く長く（${a.rig.sources.length} → ${b.rig.sources.length}）`);
  const g4 = fake({ size: 4 });
  ENEMY_SYNTH.spillGulp(g4.rig);
  assert.deepEqual(g4.bad, [], '特大のゴクッ：数値が正しい');
}
{
  // 連鎖の猶予：こぼれるたびに戻る
  const K = SP.spillSkill;
  const t = setup();
  t.c.later = (_s, fn) => fn();
  const e = put(t, 'bigHipBunny', 1);
  t.c.spillSkillDone(e, { skillId: 'bhDrop', attr: 'hip', spillSerial0: t.c.spillSerial });
  t.exp.turnCount += K.chainTurns - 1;
  t.c.spillFrom(e, 1);   // ほかのことで、こぼれた
  t.exp.turnCount += K.chainTurns - 1;
  assert.equal(t.c.spillChainNow(), 1, 'こぼれるたびに、猶予が戻る');
  t.c.spillSkillDone(e, { skillId: 'bhDrop', attr: 'hip', spillSerial0: t.c.spillSerial });
  assert.equal(t.c.spillChainNow(), 2, '連鎖 2');
}

// ---- 雪辱ポイントも、こぼれる（2026-11-29） ----
{
  const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
  const R = B.girls.soleImp.spill.stat.rp;
  const t = setup();
  t.save.persistent.rp = 1000;
  const e = t.exp.spawnEnemy('nekoMaid', t.hero.tx + 5, t.hero.ty + 5, 30);
  withRandom(0, () => t.c.spillFrom(e, 1));
  const s = t.c.spills().find((x) => x.kind === 'rp');
  assert.ok(s, '雪辱ポイントがこぼれる');
  assert.equal(s.amt, Math.round(1000 * R.rate));
  assert.equal(t.save.persistent.rp, 1000 - s.amt, 'こぼれた分、減る');
  // 踏めば戻る
  t.c.spillPick(t.hero, s, { hero: true });
  assert.equal(t.save.persistent.rp, 1000, '拾い戻せる');
  assert.equal((t.save.persistent.spillStatPending ?? []).length, 0);
  // 女の子に拾われると、なくなる（その子が育つ）
  withRandom(0, () => t.c.spillFrom(e, 1));
  const s2 = t.c.spills().find((x) => x.kind === 'rp');
  const lv0 = e.level;
  const exp0 = e.exp ?? 0;
  withRandom(0.99, () => t.c.spillPick(e, s2));
  assert.equal(t.save.persistent.rp, 1000 - s2.amt, '拾われると、戻らない');
  assert.ok(e.level > lv0 || (e.exp ?? 0) > exp0, '拾った子が育つ');
  // 拾われなければ、階を移ると戻る
  withRandom(0, () => t.c.spillFrom(e, 1));
  const before = t.save.persistent.rp;
  const s3 = t.c.spills().find((x) => x.kind === 'rp');
  t.c.spillFloorStart();
  assert.equal(t.save.persistent.rp, before + s3.amt, '階を移ると戻る');
  // 1 つの階で perFloor 回まで
  const t2 = setup();
  t2.save.persistent.rp = 1000;
  for (let i = 0; i < R.perFloor + 3; i++) withRandom(0, () => t2.c.spillFrom(null, 1));
  assert.equal(t2.c.spills().filter((x) => x.kind === 'rp').length, R.perFloor, `1 つの階で ${R.perFloor} 回まで`);
  // 雪辱ポイントが無ければ、こぼれない
  const t3 = setup();
  t3.save.persistent.rp = 0;
  withRandom(0, () => t3.c.spillFrom(null, 2));
  assert.ok(!t3.c.spills().some((x) => x.kind === 'rp'));
}
// ---- 鍛錬の段（我慢の最大値・部位への抵抗）：こぼれる（2026-11-29。2026-12-12：鍛え方は 1 周に 1 回に。test-hero-train.mjs） ----
{
  const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
  const T = await import('../src/battle/heroTrain.js');
  const p = createDefaultSave().persistent;
  T.setTrainLv(p, 'maxMp', 10);
  assert.equal(T.trainMaxMp(p, B), 10 * B.heroTrain.maxMp.per);
  T.setTrainLv(p, 'guard.mouth', 50);
  assert.equal(T.guardPct(p, 'mouth', B), 50 * B.heroTrain.guard.per);
  assert.ok(Math.abs(T.guardDrainMul(p, 'mouth', B) - 100 / (100 + 50 * B.heroTrain.guard.per)) < 1e-9);
  assert.equal(T.guardDrainMul(p, 'bust', B), 1, 'ほかの部位は変わらない');
  // 効き目：吸われる量・我慢の最大値（抜け出すクリック数は変えない）
  const t = setup();
  const w0 = t.c.weakDrainMul('mouth');
  const esc0 = t.c.eco.resistanceOf('mouth', { forEscape: true });
  T.setTrainLv(t.save.persistent, 'guard.mouth', 100);
  assert.ok(t.c.weakDrainMul('mouth') < w0 * 0.5, '口への抵抗：吸われる量が減る');
  assert.equal(t.c.eco.resistanceOf('mouth', { forEscape: true }), esc0, '抜け出すクリック数は変わらない');
  const mp0 = t.c.hs.maxMp;
  T.setTrainLv(t.save.persistent, 'maxMp', 20);
  t.c.eco.applyBaseStats();
  assert.equal(t.c.hs.maxMp, mp0 + 20 * B.heroTrain.maxMp.per, '我慢の最大値が増える');
  // こぼれる：我慢の最大値・部位への抵抗
  t.save.persistent.rp = 0;
  withRandom(0, () => t.c.spillFrom(null, 1));
  const sm = t.c.spills().find((x) => x.kind === 'mpMax');
  const sg = t.c.spills().find((x) => x.kind === 'guard');
  assert.ok(sm && sg && sg.attr === 'mouth', '我慢の最大値と、部位への抵抗がこぼれる');
  assert.equal(T.trainLv(t.save.persistent, 'maxMp'), 20 - sm.amt);
  assert.equal(t.c.hs.upMp - (B.baseUpgradeValues.maxMp * (t.save.persistent.baseUpgrades?.maxMp ?? 0)), (20 - sm.amt) * B.heroTrain.maxMp.per, 'こぼれた分、いまの我慢の最大値も減る（レベルが下がった分は別）');
  t.c.spillPick(t.hero, sm, { hero: true });
  assert.equal(T.trainLv(t.save.persistent, 'maxMp'), 20, '拾い戻せる');
  const g = t.exp.spawnEnemy('nekoMaid', t.hero.tx + 6, t.hero.ty + 6, 30);
  withRandom(0.99, () => t.c.spillPick(g, sg));
  assert.equal(T.trainLv(t.save.persistent, 'guard.mouth'), 100 - sg.amt, '拾われると、失う');
}
// ---- まわりが埋まっていても、こぼれる（2026-11-29） ----
{
  const t = setup();
  // まわり 1〜6 マスを、すべて人で埋める（拘束中・狭い通路のかわり）
  const H = t.hero;
  const walk = t.exp.walk.bind(t.exp);
  t.exp.walk = (x, y) => walk(x, y) && Math.max(Math.abs(x - H.tx), Math.abs(y - H.ty)) !== 1;   // すぐ隣は歩けない
  const lv0 = t.c.hs.level;
  const n = t.c.spillFrom(null, 2, { near: true });
  assert.ok(n > 0 && t.c.spills().length > 0, 'すぐ隣が埋まっていても、外へこぼれる');
  // どこにも床が無い：経験値は減らない（前は、減ったのに何も落ちなかった）
  t.exp.walk = () => false;
  t.exp.spills = [];
  const lv1 = t.c.hs.level;
  const exp1 = t.c.hs.exp;
  assert.equal(t.c.spillFrom(null, 2), 0);
  assert.ok(t.c.hs.level === lv1 && t.c.hs.exp === exp1, '落ちる先が無ければ、減らない');
  void lv0;
}
// ---- こぼれ拘束：スキルウェブ・壁ぎわで強くなる（2026-11-29） ----
{
  const K = B.girls.soleImp.spill.spillBind;
  const t = setup();
  const e = t.exp.spawnEnemy('soleImp', t.hero.tx + 1, t.hero.ty, 30);
  t.c.heroAtWall = () => false;
  const b0 = t.c.spillBindBoost(e);
  assert.equal(b0.k, 0);
  assert.equal(b0.nAdd, 0);
  // ウェブを進める
  (t.save.persistent.skillTrees ??= {}).soleImp = { pts: { charm: 99999, cruel: 99999, tease: 99999 }, complete: true };
  const b1 = t.c.spillBindBoost(e);
  assert.ok(b1.k > b0.k && b1.nAdd >= 1 && b1.secAdd > 0 && b1.pieceAdd > 0 && b1.callAdd > 0, `ウェブで強くなる（k ${b1.k.toFixed(2)}）`);
  assert.ok(b1.k <= K.webBoost.max + 1e-9, '上限');
  // 壁ぎわ
  t.c.heroAtWall = () => true;
  const b2 = t.c.spillBindBoost(e);
  assert.ok(b2.wall && b2.nAdd === b1.nAdd + K.wall.nAdd && b2.secAdd === b1.secAdd + K.wall.secAdd && b2.everyCut >= K.wall.everyCut, '壁ぎわで強くなる');
  // 実際に：壁ぎわ・ウェブありだと、同じ時間でこぼれる量が多い
  const run = (wall, web) => {
    const u = setup();
    const g = u.exp.spawnEnemy('soleImp', u.hero.tx + 1, u.hero.ty, 30);
    if (web) (u.save.persistent.skillTrees ??= {}).soleImp = { pts: { charm: 99999, cruel: 99999, tease: 99999 }, complete: true };
    u.c.heroAtWall = () => wall;
    u.c.escapeBound = () => {};
    u.c.bound = { binders: [{ unit: g }], spill: null };
    u.c.spillBindStart(g, 'soleSpillBind');
    let n = 0;
    u.c.on('spillBindBurst', (x) => { n += x.n; });
    for (let i = 0; i < 8; i++) u.c.spillBindSecond(u.c.bound);
    u.c.bound = null;
    return n;
  };
  const plain = run(false, false);
  const strong = run(true, true);
  assert.ok(strong > plain * 1.5, `こぼれる量：ふつう ${plain} → ウェブ・壁ぎわ ${strong}`);
}
// ---- 組み合わせ技でも、こぼれる（2026-11-29） ----
{
  const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
  const K = B.girls.soleImp.spill.combo;
  // 組のデータに「こぼす」効果が無い組み合わせ技（汎用・まとまり・ほかの女の子の組）
  const { GIRL_COMBOS } = await import('../src/data/girlCombos.js');
  const ids = ['nekoMaid', 'kissDevil', 'loveBunny', 'sexyBunny', 'twinAngel', 'pinkBreathImp', 'thiefChan'];
  let pair = null;
  for (let i = 0; i < ids.length && !pair; i++) for (let j = i + 1; j < ids.length && !pair; j++) {
    const t = setup();
    const a = t.exp.spawnEnemy(ids[i], t.hero.tx + 1, t.hero.ty, 30);
    const b = t.exp.spawnEnemy(ids[j], t.hero.tx - 1, t.hero.ty, 30);
    const combo = t.c.comboOf(a, b);
    if (!t.c.comboOwnSpill(combo) && !t.c.spillerOf(a) && !t.c.spillerOf(b) && !t.c.comboEntry(combo)?.fx?.some((f) => f.do === 'pick' || f.do === 'swallow')) pair = { t, a, b, combo };
  }
  assert.ok(pair, '試す組が見つかる');
  const { t, a, b } = pair;
  t.c.later = (_s, fn) => fn();
  withRandom(0.01, () => t.c.comboAttack(a, b));
  const n = t.c.spills().filter((s) => s.kind === 'exp').length;
  assert.ok(n >= 2, `こぼせる子のいない組み合わせ技でも、こぼれる（${n}）`);
  // こぼせる子（あしうら小悪魔）が入ると、多い・連鎖に数える
  const u = setup();
  u.c.later = (_s, fn) => fn();
  const s1 = u.exp.spawnEnemy('soleImp', u.hero.tx + 1, u.hero.ty, 30);
  const s2 = u.exp.spawnEnemy('nekoMaid', u.hero.tx - 1, u.hero.ty, 30);
  assert.ok(u.c.spillerOf(s1) && !u.c.spillerOf(s2));
  const combo2 = u.c.comboOf(s1, s2);
  const chain0 = u.c.spillChainNow();
  let burst = 0;
  u.c.on('log', (k, p) => { if (k === 'girlNote' && /組み合わせ技の決め/.test(p.text)) burst = Number(p.text.match(/(\d+) つぶん/)?.[1] ?? 0); });
  withRandom(0.99, () => u.c.spillComboFinish(combo2));
  assert.ok(burst >= K.spillerFinish, `決め：こぼせる子のぶん多い（${burst}）`);   // 2026-12-06：こぼせる子のいない分（finishN）は確率（spill.other.combo）
  assert.ok(u.c.spillChainNow() > chain0, 'こぼれ連鎖に数える');
  // データに「こぼす」効果がある組（踏みこぼしの媚薬）：決めのぶんは、こぼせる子の上乗せだけ（二重にならない）
  const w = setup();
  const w1 = w.exp.spawnEnemy('soleImp', w.hero.tx + 1, w.hero.ty, 30);
  const w2 = w.exp.spawnEnemy('witchSuccubus', w.hero.tx - 1, w.hero.ty, 30);
  const combo3 = w.c.comboOf(w1, w2);
  if (w.c.comboOwnSpill(combo3)) {
    let n3 = 0;
    w.c.on('log', (k, p) => { if (k === 'girlNote' && /組み合わせ技の決め/.test(p.text)) n3 = Number(p.text.match(/(\d+) つぶん/)?.[1] ?? 0); });
    withRandom(0.99, () => w.c.spillComboFinish(combo3));
    assert.ok(n3 <= 2 * K.spillerFinish + 2, `データにこぼす効果がある組は、上乗せだけ（${n3}）`);
  }
  void GIRL_COMBOS;
}
// ---- 2026-11-29：大量にまき散らしても、雫が消えない（見ていない暗いマスに落ちて、描かれなかった） ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  t.c.hs.level = 3000;
  t.save.currentRun.hero.exp = 1e12;
  const m = t.exp.map;
  const H = t.hero;
  // 主人公のまわり 4 マスだけ、見たことがある
  m.explored.fill(0);
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = H.tx + dx; const y = H.ty + dy; if (x >= 0 && y >= 0 && x < m.w && y < m.h) m.explored[y * m.w + x] = 1; }
  let made = 0;
  for (let k = 0; k < 25; k++) made += t.c.spillFrom(e, 4);
  for (let k = 0; k < 6; k++) t.c.spillPiece(e, t.c.spillTiles(1)[0], { force: true });
  const list = t.c.spills();
  assert.ok(made > 0 && list.length > 0, `こぼれた（${made} 回・${list.length} マス）`);
  const hidden = list.filter((s) => !m.explored[s.y * m.w + s.x]);
  assert.equal(hidden.length, 0, `すべての雫が、見えるマスにある（見えない ${hidden.length} / ${list.length}）`);
}
console.log('sole spill: ok');
