// 2026-11-29：リアルタイムの遠距離攻撃（battle/combatShots.js）・向きの効果・5 回で回収・黒い粘液の子の沼・結界を張る子のウェブ・地下のクラブ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SHOTS, SHOOTERS } from '../src/data/girlShots.js';
import { outerNodes } from '../src/data/girlOuter.js';
import { addTreePoints, webShot } from '../src/battle/skillTree.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { weakPct } from '../src/battle/weakness.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { stageCfg } from '../src/data/stages.js';
import { FLOOR_THEMES } from '../src/data/floorThemes.js';
import { isSpillBind } from '../src/data/spillSkills.js';
import { DECO } from '../src/dungeon/generate.js';
import { treeMul } from '../src/battle/skillTree.js';

function setup(stageId = 'district') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const run = (t, sec) => { for (let i = 0; i < Math.ceil(sec / 0.1); i++) t.c.shotsUpdate(0.1); };

// ---- データ：遠距離攻撃の子・外周の「遠くからの◯◯」 ----
{
  for (const id of ['thiefChan', 'pinkBreathImp', 'sexyBunny', 'loveBunny', 'kissDevil', 'twinAngel', 'twinDevil']) assert.ok(SHOTS[id], `${id}：遠距離攻撃`);
  assert.ok(SHOTS.thiefChan.everySec > 5 && SHOTS.thiefChan.speedTiles < 2 && SHOTS.thiefChan.look.size >= 2, 'シーフちゃん：間隔が長く遅い、特大の♡');
  assert.ok(SHOTS.pinkBreathImp.range <= 3, '桃色吐息小悪魔：射程は短め');
  assert.equal(SHOTS.sexyBunny.kind, 'beam');
  for (const id of SHOOTERS) assert.equal(outerNodes(id)?.cruel?.[1]?.effects?.[0]?.kind, 'shot', `${id}：外周に遠距離の強化`);
  const p = createDefaultSave().persistent;
  const w0 = webShot(p, 'loveBunny', B);
  addTreePoints(p, 'loveBunny', { charm: 82, cruel: 82, tease: 82 }, B);
  const w1 = webShot(p, 'loveBunny', B);
  assert.ok(w1.power > w0.power && w1.every < w0.every && w1.grow > w0.grow, 'ウェブが進むほど、強く・短い間隔・育つ');
  assert.equal(w1.speed, 1, '速さは変わらない');
}

// ---- 撃って、当たる。向きの効果 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('loveBunny', t.hero.tx + 3, t.hero.ty, 30);
  const marks = [];
  t.c.on('screenKissMark', (x) => marks.push(x));
  t.hero.setDir(1, 0);   // 彼女のほうを向いている：正面
  const mp0 = t.c.hs.mp;
  run(t, SHOTS.loveBunny.everySec + 0.6 + 4 / SHOTS.loveBunny.speedTiles);
  assert.ok(t.c.hs.mp < mp0, '当たると、我慢が削れる');
  assert.ok(marks.some((m) => m.scale > 1), '正面：大きなキスマーク');
  assert.equal(t.c.shotDir(e), 'front');
  t.hero.setDir(-1, 0);
  assert.equal(t.c.shotDir(e), 'back');
  const n0 = (t.exp.spills ?? []).length;
  t.c.shotDirFx(e, 'heart');
  assert.ok((t.exp.spills ?? []).length > n0, '背後：まき散らし');
  t.hero.setDir(0, 1);
  assert.ok(['left', 'right'].includes(t.c.shotDir(e)));
  const ses = [];
  t.c.on('se', (x) => ses.push(x));
  t.c.shotDirFx(e, 'heart', { seId: 'heartPop' });
  assert.ok(weakPct(t.save.persistent, 'ear') > 0, '左右：耳に弱い');
  assert.ok(ses.filter((x) => x.pan != null).length >= 3, '左右：音がその耳に残る');
}

// ---- 1 ターンに 5 回受けると、みんなが雫へ 1 歩 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 4, t.hero.ty, 30);
  const g = t.exp.spawnEnemy('nekoMaid', t.hero.tx - 4, t.hero.ty - 3, 30);
  t.c.spillFrom(e, 3);   // 子を置いてから、こぼす（子の足もとに雫が落ちると、もう 1 歩も動かない）
  const before = { x: g.tx, y: g.ty };
  for (let i = 0; i < 4; i++) t.c.shotCount();
  assert.deepEqual({ x: g.tx, y: g.ty }, before, '4 回では、まだ');
  t.c.shotCount();
  assert.notDeepEqual({ x: g.tx, y: g.ty }, before, '5 回目で、雫へ 1 歩');
}

// ---- 黒い粘液の子：通った道が沼。踏むと足を取られる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('gooGirl', t.hero.tx + 3, t.hero.ty, 30);
  const kit = GIRL_KITS.gooGirl;
  kit.realtime.call(t.c, 0.1);
  const from = { x: e.tx, y: e.ty };
  e.moveTo(e.tx - 1, e.ty);
  kit.realtime.call(t.c, 0.1);
  assert.ok((t.exp.gooSwamp ?? []).some((m) => m.x === from.x && m.y === from.y), '通ったマスが沼になる');
  const r = Math.random;
  Math.random = () => 0;
  try { kit.heroStep.call(t.c, from.x, from.y); } finally { Math.random = r; }
  assert.ok(t.c.conditions.has('pinned'), '沼に足を取られた');
  t.exp.turnCount += B.girls.gooGirl.swamp.turns + 1;
  kit.turnEnd.call(t.c);
  assert.equal((t.exp.gooSwamp ?? []).length, 0, '沼は乾く');
}

// ---- 結界を張る子：ウェブが進むほど、硬く・長く・締めつける ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hypnoSister', t.hero.tx + 3, t.hero.ty, 30);
  t.c.placeBarrier(e, { shape: 'cage', r: 1, turns: 8, hp: 2, label: '祈りの結界' });
  const hp0 = t.c.barriers()[0].hp;
  t.exp.barriers = [];
  addTreePoints(t.save.persistent, 'hypnoSister', { charm: 82 * 4, cruel: 82 * 4, tease: 82 * 4 }, B);
  t.c.placeBarrier(e, { shape: 'cage', r: 1, turns: 8, hp: 2, label: '祈りの結界' });
  const b = t.c.barriers()[0];
  assert.ok(b.hp > hp0 && b.turns > 8 && b.squeeze > 0, `ウェブで強い結界（硬さ ${hp0} → ${b.hp}・${b.turns} ターン）`);
  const mp0 = t.c.hs.mp;
  t.c.gimmickTurn();
  assert.ok(t.c.hs.mp < mp0, '中にいると、締めつけられる');
}

// ---- 地下のクラブ：遠距離攻撃の子が多い ----
{
  const count = (terrain) => {
    let n = 0;
    let all = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const gen = generateFloor(seed * 7919, 2, B, {}, {}, null, 'district', null, { terrain });
      for (const s of gen.enemySpawns) { all += 1; if (SHOOTERS.has(s.species)) n += 1; }
    }
    return n / Math.max(1, all);
  };
  void stageCfg;
  const club = count('club');
  const plaza = count('plaza');
  assert.ok(club > plaza * 1.5, `クラブは遠距離の子が多い（クラブ ${(club * 100).toFixed(0)}%・広場 ${(plaza * 100).toFixed(0)}%）`);
}
// ---- 子ごとの育ち方（2026-11-29）：大きく・広く・2 連射・数・追いかける・耳に残る（速さは変わらない） ----
{
  const grown = (t, id) => addTreePoints(t.save.persistent, id, { charm: 82 * 3, cruel: 82 * 3, tease: 82 * 3 }, B);
  const t = setup();
  for (const id of ['thiefChan', 'pinkBreathImp', 'sexyBunny', 'loveBunny', 'twinAngel']) grown(t, id);
  const at = (id, dx, dy) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
  const W = (id) => webShot(t.save.persistent, id, B);
  const shotsOf = (id) => (t.exp.shots ?? []).filter((x) => x.sp === id);
  const th = at('thiefChan', 4, 0);
  t.c.shotLaunch(th, SHOTS.thiefChan, W('thiefChan'));
  assert.ok(shotsOf('thiefChan')[0].size > 1.4 && shotsOf('thiefChan')[0].dur * SHOTS.thiefChan.speedTiles >= 3.9, 'シーフちゃん：大きくなる（速さは同じ）');
  const pb = at('pinkBreathImp', 2, 0);
  t.c.shotLaunch(pb, SHOTS.pinkBreathImp, W('pinkBreathImp'));
  assert.ok(shotsOf('pinkBreathImp')[0].area > SHOTS.pinkBreathImp.area, '吐息：広がる');
  const lb = at('loveBunny', -3, 0);
  t.c.shotLaunch(lb, SHOTS.loveBunny, W('loveBunny'));
  assert.ok(shotsOf('loveBunny').length >= 2, '手のハート：数が増える');
  const sb = at('sexyBunny', 0, 4);
  t.c.shotLaunch(sb, SHOTS.sexyBunny, W('sexyBunny'));
  assert.ok(sb.shotSecond && sb.shotAim > 0, 'ビーム：2 連射の構え');
  const ta = at('twinAngel', -4, 0);
  t.c.shotLaunch(ta, SHOTS.twinAngel, W('twinAngel'));
  const k = shotsOf('twinAngel')[0];
  t.hero.moveTo(t.hero.tx, t.hero.ty + 1);
  t.c.shotsUpdate(k.dur * 0.6);
  assert.ok(k.homed && k.ty === t.hero.ty, '天使の投げキッス：追いかけてくる');
}
// ---- 2026-11-29（続き） ----
// 拠点に入ると、冒険の中の状態がすべて消える
{
  const t = setup();
  t.save.currentRun.girlMeters = { 'kissBunny.lips': 5, 'loveBunny.love': 100 };
  t.exp.shots = [{ sp: 'kissDevil' }];
  t.exp.gooSwamp = [{ x: 1, y: 1, until: 99 }];
  t.exp.kbStreak = { n: 4, sec: 0 };
  t.c.baseReset();
  assert.deepEqual(t.save.currentRun.girlMeters, {}, 'しくみの値（唇の跡・恋心 など）が消える');
  assert.ok(!t.exp.shots.length && !t.exp.gooSwamp.length && !t.exp.kbStreak, '弾・沼・連続も消える');
}
// こぼれ拘束：選びやすい・予告は「こぼれ拘束」
{
  const t = setup();
  const e = t.exp.spawnEnemy('soleImp', t.hero.tx + 1, t.hero.ty, 30);
  const acts = t.c.enemyActions(e, 1, true).actions.filter((a) => a.category === 'bind');
  const sp = acts.find((a) => isSpillBind(a.skillId));
  const nm = acts.find((a) => !isSpillBind(a.skillId));
  assert.ok(sp && nm && sp.weight > nm.weight, 'こぼれ拘束は、ふつうの拘束より選びやすい');
  const bh = t.exp.spawnEnemy('bigHipBunny', t.hero.tx - 1, t.hero.ty, 30);
  const a2 = t.c.enemyActions(bh, 1, true).actions.filter((a) => a.category === 'bind');
  assert.ok(a2.some((a) => a.skillId === 'bhSpillBind' && a.weight > 0), '大きなお尻のバニー：壁ぎわでなくても、こぼれ拘束');
}
// 特別な階「投げキッスの雨」
{
  assert.deepEqual(new Set(FLOOR_THEMES.kissRain.species()), SHOOTERS, '遠距離攻撃の子だけ');
  assert.ok(B.floorThemes.weights.kissRain > 0);
}
// 耳拘束：斜め横からでも
{
  const t = setup();
  t.hero.setDir(0, 1);   // 下を向いている：右耳は画面の左
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx - 1, t.hero.ty + 1, 30);   // 左下（斜め前）
  assert.equal(t.c.earSideOf(e), 'R', '斜め前からでも、その側の耳');
  assert.equal(t.c.earScreenSide('R', e), -1, '音・文字は、見えている左から');
}
// ノードの効果でも、遠距離攻撃が強くなる
{
  const p = createDefaultSave().persistent;
  addTreePoints(p, 'kissDevil', { charm: 30, cruel: 0, tease: 0 }, B);
  const w = webShot(p, 'kissDevil', B);
  assert.ok(treeMul(p, 'kissDevil', 'drain', B) > 1 && w.power >= treeMul(p, 'kissDevil', 'drain', B), '吸う量のノードが、威力にも乗る');
}
// 地下のクラブ：通路は広く、ステージ。スポットライトで、遠距離攻撃の子が現れる
{
  const gen = generateFloor(4242, 2, B, {}, {}, null, 'district', null, { terrain: 'club' });
  const st = gen.districtInfo?.club?.stage ?? gen.info?.club?.stage ?? gen.district?.club?.stage;
  const cells = gen.deco ? Array.from(gen.deco).filter((d) => d === DECO.CSTAGE).length : 0;
  assert.ok(cells >= 12 || st, 'ステージがある');
  const t = setup();
  t.exp.district = { terrain: 'club', info: { club: { stage: { x: t.hero.tx - 2, y: t.hero.ty + 2, w: 5, h: 2 } } }, lights: [] };
  const before = t.exp.units.filter((u) => u.kind === 'enemy').length;
  const n = t.c.clubStageCall();
  const after = t.exp.units.filter((u) => u.kind === 'enemy');
  assert.ok(n >= 2 && after.length === before + n && after.slice(-n).every((u) => SHOOTERS.has(u.speciesId)), `ステージに、遠距離攻撃の子が ${n} 人`);
  for (let i = 0; i < 5; i++) t.c.clubStageCall();
  assert.equal(t.exp.district.stageCalls, B.stages.district.terrains.club.stageCall.max, '1 つの階で 3 回まで');
}
// ---- 2026-11-29 直し：正面・横でもこぼれる／当たった札／耳拘束に移らない／複数の子は間を空ける ----
{
  const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 3, t.hero.ty, 30);
  t.hero.setDir(0, 1);   // 横から
  const fx = [];
  t.c.on('fx', (x) => fx.push(x));
  const n0 = t.c.spills().length;
  withRandom(0, () => t.c.shotHit(e, 'kissDevil', { power: 1, size: 1 }));
  assert.ok(t.c.spills().length > n0, '横から当たっても、こぼれる（hitSpillChance）');
  assert.equal(t.c.earLocks().length, 0, '遠距離攻撃から、耳拘束には移らない');
  const card = fx.find((x) => x.type === 'hitCard');
  assert.ok(card && card.rows.length >= 3 && card.tag, '当たった効果を、札にまとめる');
  assert.ok(card.rows.some((r) => /我慢 -/.test(r.text)) && card.rows.some((r) => /耳が弱い/.test(r.text)) && card.rows.some((r) => /こぼれた/.test(r.text)) && /あと \d 回/.test(card.foot?.text ?? ''), card.rows.map((r) => r.text).join(' / '));
  assert.ok(!fx.some((x) => x.type === 'damage' && /^我慢/.test(x.text)), '我慢の数字は、札だけに');
  assert.equal(B.shots.sideEarLockChance, undefined);
  assert.equal(B.shots.cross.earLockChance, undefined);
  // 外れの確率なら、こぼれない
  const n1 = t.c.spills().length;
  t.hero.setDir(1, 0);
  withRandom(0.99, () => t.c.shotHit(e, 'kissDevil', { power: 1, size: 1 }));
  assert.equal(t.c.spills().length, n1, '正面：確率で外れると、こぼれない');
}
{
  // 2 人いると、構えの間が空く
  const t = setup();
  const a = t.exp.spawnEnemy('loveBunny', t.hero.tx + 3, t.hero.ty, 30);
  const b = t.exp.spawnEnemy('loveBunny', t.hero.tx - 3, t.hero.ty, 30);
  const r0 = Math.random; Math.random = () => 0.99;   // 挟み撃ちの合わせ構えをしない
  a.shotTimer = 999; b.shotTimer = 999;
  t.c.shotsUpdate(0.01);
  assert.equal([a, b].filter((u) => u.shotAim != null).length, 1, 'ふたり同時には構えない');
  const waiting = a.shotAim != null ? b : a;
  for (let i = 0; i < Math.floor(B.shots.multi.gapSec / 0.1) - 1; i++) { t.c.shotsUpdate(0.1); if (waiting.shotAim != null) break; }
  assert.ok(waiting.shotAim == null, `gapSec（${B.shots.multi.gapSec} 秒）のあいだは待つ`);
  run(t, 0.4);
  assert.ok(waiting.shotAim != null || waiting.shotTimer === 0, '間が空いたら、構える');
  Math.random = r0;
}
// ---- 札は、子ごと（2026-11-29）：同じ子なら足していく・別の子は別の札 ----
{
  const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
  const t = setup();
  t.hero.setDir(0, 1);
  const a = t.exp.spawnEnemy('kissDevil', t.hero.tx + 3, t.hero.ty, 30);
  const b = t.exp.spawnEnemy('loveBunny', t.hero.tx - 3, t.hero.ty, 30);
  const cards = [];
  t.c.on('fx', (x) => { if (x.type === 'hitCard') cards.push(x); });
  withRandom(0.99, () => t.c.shotHit(a, 'kissDevil', { power: 1, size: 1 }));
  t.c.shotClock = (t.c.shotClock ?? 0) + 0.5;
  withRandom(0.99, () => t.c.shotHit(a, 'kissDevil', { power: 1, size: 1 }));
  t.c.shotClock += 0.5;
  withRandom(0.99, () => t.c.shotHit(b, 'loveBunny', { power: 1, size: 1 }));
  const [c1, c2, c3] = cards;
  assert.equal(c1.key, a.id);
  assert.equal(c2.key, a.id, '同じ子は、同じ札');
  assert.equal(c3.key, b.id, '別の子は、別の札');
  assert.equal(c1.title, a.name, '見出しは、その子の名前');
  assert.ok(/×2/.test(c2.sub), `当たった回数（${c2.sub}）`);
  const mp = (c) => Number(c.rows.find((r) => /我慢 -/.test(r.text))?.text.match(/\d+/)?.[0] ?? 0);
  const weak = (c) => Number(c.rows.find((r) => /耳が弱い/.test(r.text))?.text.match(/[\d.]+/)?.[0] ?? 0);
  assert.ok(mp(c2) > mp(c1) && weak(c2) === 2 * weak(c1), '同じ子に続けて当てられると、効果を足していく');
  assert.ok(mp(c3) > 0 && !/×/.test(c3.sub), '別の子の札は、その子のぶんだけ（1 回目から）');
  // cardSec をすぎると、数え直し
  t.c.shotClock += B.shots.cardSec + 0.1;
  withRandom(0.99, () => t.c.shotHit(a, 'kissDevil', { power: 1, size: 1 }));
  assert.ok(!/×/.test(cards.at(-1).sub), '時間がたつと、数え直し');
}
// ---- こぼれ拘束：拾いに来る子は、ゆっくり・セリフが流れる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('nekoMaid', t.hero.tx + 6, t.hero.ty, 30);
  t.c.spillFrom(null, 3);
  t.c.bound = { binders: [], spill: { by: -1, sec: 0 } };
  const K = B.girls.soleImp.spill.spillBind;
  const start = { x: e.tx, y: e.ty };
  let moved = 0;
  for (let i = 0; i < K.stepEvery * 3; i++) { const x0 = e.tx, y0 = e.ty; t.c.spillBindAct(e); if (e.tx !== x0 || e.ty !== y0) moved += 1; }
  assert.equal(moved, 3, `stepEvery（${K.stepEvery}）回の番に 1 歩`);
  assert.notDeepEqual({ x: e.tx, y: e.ty }, start);
  assert.ok(e.glide && e.glide.dur === K.glideSec, 'ゆっくり歩く（見た目）');
  // セリフ：talkEverySec ごとに 1 人。拘束している子と、拾いに来る子が、かわるがわる
  const binder = t.exp.spawnEnemy('kissDevil', t.hero.tx - 1, t.hero.ty, 30);
  t.c.bound = { binders: [{ unit: binder }], spill: { by: binder.id, sec: 0 } };
  const said = [];
  t.c.on('log', (kind, p) => { if (kind === 'enemySpeak') said.push(p); });
  const kinds = [];
  for (let s = 1; s <= K.talkEverySec * 6; s++) {
    t.c.bound.spill.sec = s;
    if (s % 2 === 0) { e.spillCollectSec = s; }
    const r = t.c.spillBindTalk(t.c.bound, binder);
    if (r) kinds.push(r.kind);
  }
  assert.equal(kinds.length, 6, 'talkEverySec 秒ごとに 1 人');
  assert.ok(kinds.includes('binder') && kinds.includes('come'), kinds.join(','));
  for (let i = 1; i < said.length; i++) assert.notEqual(said[i].line, said[i - 1].line, '同じセリフが続かない');
  t.c.bound = null;
}
console.log('shots: ok');
