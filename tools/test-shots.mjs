// 2026-11-29：リアルタイムの遠距離攻撃（battle/combatShots.js）・向きの効果・5 回で回収・黒い粘液の子の沼・結界を張る子のウェブ・地下のクラブ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { Exploration } from '../src/dungeon/exploration.js';
import { SHOTS, SHOOTERS } from '../src/data/girlShots.js';
import { outerNodes } from '../src/data/girlOuter.js';
import { addTreePoints, webShot } from '../src/battle/skillTree.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { weakPct } from '../src/battle/weakness.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { stageCfg, spawnWeightsFor } from '../src/data/stages.js';
import { FLOOR_THEMES } from '../src/data/floorThemes.js';
import { isSpillBind } from '../src/data/spillSkills.js';
import { treeMul } from '../src/battle/skillTree.js';
import { DECO } from '../src/dungeon/tiles.js';

function setup(stageId = 'district') {
  const save = createBasicHeroSave();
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
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  return { save, exp, c: exp.combat, hero: exp.hero };
}
// 2026-12-13：射程に入ってから firstAimSec 秒は構えない。はじめの 1 回だけ、その分を足して回す
const run = (t, sec) => { const extra = t.shotWaited ? 0 : (B.shots.firstAimSec ?? 0); t.shotWaited = true; for (let i = 0; i < Math.ceil((sec + extra) / 0.1); i++) t.c.shotsUpdate(0.1); };

// ---- データ：遠距離攻撃の子・外周の「遠くからの◯◯」 ----
{
  for (const id of ['thiefChan', 'pinkBreathImp', 'sexyBunny', 'loveBunny', 'kissDevil', 'twinAngel', 'twinDevil']) assert.ok(SHOTS[id], `${id}：遠距離攻撃`);
  assert.ok(SHOTS.thiefChan.everySec > 5 && SHOTS.thiefChan.speedTiles < 2 && SHOTS.thiefChan.look.size >= 2, 'シーフちゃん：間隔が長く遅い、特大の♡');
  assert.ok(SHOTS.pinkBreathImp.range <= 3, '桃色吐息小悪魔：射程は短め');
  assert.equal(SHOTS.sexyBunny.kind, 'beam');
  for (const id of SHOOTERS) assert.equal(outerNodes(id)?.cruel?.[1]?.effects?.[0]?.kind, 'shot', `${id}：外周に遠距離の強化`);
  const p = createBasicHeroSave().persistent;
  const w0 = webShot(p, 'loveBunny', B);
  addTreePoints(p, 'loveBunny', { charm: 82, cruel: 82, tease: 82 }, B);
  const w1 = webShot(p, 'loveBunny', B);
  assert.ok(w1.power > w0.power && w1.every < w0.every && w1.grow > w0.grow, 'ウェブが進むほど、強く・短い間隔・育つ');
  assert.equal(w1.speed, 1, '速さは変わらない');
}

// ---- 2026-12-01：重い一発（2026-12-03：爆乳サキュバスの谷間のハート。胸だけ）・牡丹の狐のお尻を外した ----
{
  const { charmAttrsOf } = await import('../src/data/charmAttrs.js');
  assert.deepEqual(charmAttrsOf('secretarySucc'), ['bust'], '爆乳サキュバス：チャームポイントは胸だけ');
  assert.ok(!charmAttrsOf('peonyFox').includes('hip'), '牡丹の狐：お尻は無い');
  const D = SHOTS.secretarySucc;
  assert.equal(D.attr, 'bust');
  assert.ok(D.heavy && D.everySec >= 5 && D.speedTiles < 2 && D.look.size >= 2 && D.mpRate >= 2 * SHOTS.wetMaid.mpRate, '重い一発：間隔が長く遅い・大きい・よく削る');
  const t = setup('mansion');
  const e = t.exp.spawnEnemy('secretarySucc', t.hero.tx + 3, t.hero.ty, 30);
  const ses = [];
  t.c.on('se', (x) => ses.push(x.id));
  t.c.shotHit(e, 'secretarySucc', { power: 1, size: 1 });
  assert.ok(ses.includes(D.se.heavy), '重い音');
  assert.ok(t.c.conditions.has?.(D.heavy.status) ?? true, '見とれ');
}

// ---- 撃って、当たる。向きの効果 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('loveBunny', t.hero.tx + 3, t.hero.ty, 30);
  const marks = [];
  t.c.on('screenKissMark', (x) => marks.push(x));
  t.hero.setDir(1, 0);   // 彼女のほうを向いている：正面
  const mp0 = t.c.hs.mp;
  //   2026-12-22：構え（aimSec × aimMul）と弾の速さ（speedTiles × speedMul）は、いまの数字で待つ（前は 0.6 秒・speedMul なしで、くじが小さいと、届く前に見ていた）
  { const L = SHOTS.loveBunny; run(t, L.everySec + L.aimSec * (B.shots.aimMul ?? 1) + 0.3 + 4 / (L.speedTiles * (B.shots.speedMul ?? 1))); }
  assert.ok(t.c.hs.mp < mp0, '当たると、我慢が削れる');
  assert.ok(marks.some((m) => m.scale > 1), '正面：大きなキスマーク');
  assert.equal(t.c.shotDir(e), 'front');
  t.hero.setDir(-1, 0);
  assert.equal(t.c.shotDir(e), 'back');
  const n0 = (t.exp.spills ?? []).length;
  t.c.shotDirFx(e, 'heart');
  assert.equal((t.exp.spills ?? []).length, n0, '限界でなければ、遠距離攻撃ではこぼれない（2026-12-01）');
  t.save.currentRun.limit = { since: 0, budget: 0 };   // 限界
  t.c.spillOtherOk = () => true;   // 2026-12-06：遠距離攻撃のこぼれは確率（ここでは、こぼれる回を見る）
  t.c.shotDirFx(e, 'heart');
  assert.ok((t.exp.spills ?? []).length > n0, '限界のあいだ：背後からは、まき散らし');
  t.save.currentRun.limit = null;
  t.hero.setDir(0, 1);
  assert.ok(['left', 'right'].includes(t.c.shotDir(e)));
  const ses = [];
  t.c.on('se', (x) => ses.push(x));
  t.c.shotDirFx(e, 'heart', { seId: 'heartPop' });
  assert.ok(weakPct(t.save.persistent, 'ear') > 0, '左右：耳に弱い');
  assert.ok(ses.filter((x) => x.ear === 'L' || x.ear === 'R').length >= 3, '左右：音がその耳に残る（その耳だけ）');
}

// ---- 2026-12-01：連続ヒット。つづけて当たるほど溜めが長く・大きく・遅く。その子ごとの回数で、その子だけが行動する。ほかの子は動かない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 4, t.hero.ty, 30);
  const g = t.exp.spawnEnemy('nekoMaid', t.hero.tx - 4, t.hero.ty - 3, 30);
  const before = { x: g.tx, y: g.ty };
  const m0 = t.c.shotStreakMods(e);
  const need = SHOTS.kissDevil.streak.need;
  for (let i = 0; i < need - 1; i++) t.c.shotStreakHit(e, 'kissDevil');
  const m1 = t.c.shotStreakMods(e);
  assert.ok(m1.aimMul > m0.aimMul && m1.sizeMul > m0.sizeMul && m1.speedMul < m0.speedMul, 'つづけて当たるほど、溜めが長く・大きく・遅く');
  const kiss0 = t.c.p.weak?.mouth ?? 0;
  t.c.shotStreakHit(e, 'kissDevil');
  assert.equal(e.shotStreak, need, '2026-12-01：行動のあとも、数え直さない（重さが積み上がる）');
  assert.ok((t.c.p.weak?.mouth ?? 0) > kiss0, 'キスの嵐（その子だけの行動）');
  assert.deepEqual({ x: g.tx, y: g.ty }, before, 'ほかの子は、動かない（前の「5 回でみんなが動く」は、なくした）');
  t.c.shotStreakHit(e, 'kissDevil');
  t.c.shotStreakMiss(e);
  assert.equal(e.shotStreak, 0, 'よけられると、切れる');
  // 恋わずらい（2026-12-01）：当たるたびにたまり、よけても消えない。その子のどの技でも吸われやすい。連続で当たるほど、1 発が重い
  const L = B.shots.love;
  const mpA = t.c.hs.mp;
  e.shotStreak = 0;
  t.c.shotHit(e, 'kissDevil', { power: 1, size: 1 });
  const one = mpA - t.c.hs.mp;
  e.shotStreak = 4;
  const mpB = t.c.hs.mp;
  t.c.shotHit(e, 'kissDevil', { power: 1, size: 1 });
  assert.ok(mpB - t.c.hs.mp > one * 1.5, `連続で当たるほど、1 発が重い（${one} → ${mpB - t.c.hs.mp}）`);
  assert.ok(t.c.shotLoveMul(e) > 1, '恋わずらい：その子に吸われやすい');
  t.c.shotStreakMiss(e);
  assert.ok(e.shotLove >= 2 && t.c.shotLoveMul(e) > 1, 'よけても、恋わずらいは残る');
  for (let i = 0; i < L.captureAt; i++) t.c.shotLoveHit(e, 'kissDevil');
  assert.ok(e.shotCaptured, 'とりこ：引き寄せられる');
  // 遅くなった弾
  t.hero.setDir(1, 0);
  t.c.shotLaunch(e, SHOTS.kissDevil, { power: 1, grow: 0 });
  const s = t.exp.shots.at(-1);
  const dist = Math.max(1, Math.hypot(s.tx - s.fx, s.ty - s.fy));
  assert.ok(s.dur > dist / SHOTS.kissDevil.speedTiles, '全体に遅い');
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

// ---- 結界を張る子：ウェブが進むほど、硬く・長く・中では足をとられる（2026-12-29：我慢は減らない） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hypnoSister', t.hero.tx + 3, t.hero.ty, 30);
  t.c.placeBarrier(e, { shape: 'cage', r: 1, turns: 8, hp: 2, label: '祈りの結界' });
  const hp0 = t.c.barriers()[0].hp;
  t.exp.barriers = [];
  addTreePoints(t.save.persistent, 'hypnoSister', { charm: 82 * 4, cruel: 82 * 4, tease: 82 * 4 }, B);
  t.c.placeBarrier(e, { shape: 'cage', r: 1, turns: 8, hp: 2, label: '祈りの結界' });
  const b = t.c.barriers()[0];
  assert.ok(b.hp > hp0 && b.turns > 8 && b.snare > 0 && b.snare < 1, `ウェブで強い結界（硬さ ${hp0} → ${b.hp}・${b.turns} ターン）`);
  const mp0 = t.c.hs.mp;
  const r = Math.random;
  Math.random = () => 0;
  try { t.c.gimmickTurn(); } finally { Math.random = r; }
  assert.equal(t.c.hs.mp, mp0, '中にいるだけでは、我慢は減らない');
  assert.ok(t.c.conditions.has('footTamed'), '中にいると、足をとられることがある');
}

// ---- 地下のクラブ：遠距離攻撃の子が多い ----
{
  const DW = spawnWeightsFor(createBasicHeroSave().persistent, B, 'district');
  const count = (terrain) => {
    let n = 0;
    let all = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const gen = generateFloor(seed * 7919, 2, B, DW, {}, null, 'district', null, { terrain });   // 2026-12-10：繁華街の子の重み（ほかのステージの子もまぜると、比べられない）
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
  const p = createBasicHeroSave().persistent;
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
// ---- 2026-11-29 直し：正面・横でもこぼれる／札は出さない／耳拘束に移らない／複数の子は間を空ける ----
{
  const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 3, t.hero.ty, 30);
  t.hero.setDir(0, 1);   // 横から
  const fx = [];
  t.c.on('fx', (x) => fx.push(x));
  const n0 = t.c.spills().length;
  t.save.currentRun.limit = { since: 0, budget: 0 };   // 遠距離攻撃のこぼれは、限界のあいだだけ（2026-12-01）
  withRandom(0, () => t.c.shotHit(e, 'kissDevil', { power: 1, size: 1 }));
  assert.ok(t.c.spills().length > n0, '限界のあいだ：横から当たっても、こぼれる（hitSpillChance）');
  t.save.currentRun.limit = null;
  assert.equal(t.c.earLocks().length, 0, '遠距離攻撃から、耳拘束には移らない');
  assert.ok(!fx.some((x) => x.type === 'hitCard'), '詳しい札は出さない');
  assert.ok(fx.some((x) => x.type === 'damage' && /^我慢/.test(x.text)), '我慢の数字は、いつもどおり');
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
  a.shotSeen = 999; b.shotSeen = 999;   // 射程に入ってから、十分たっている
  t.c.shotsUpdate(0.01);
  assert.equal([a, b].filter((u) => u.shotAim != null).length, 1, 'ふたり同時には構えない');
  const waiting = a.shotAim != null ? b : a;
  for (let i = 0; i < Math.floor(B.shots.multi.gapSec / 0.1) - 1; i++) { t.c.shotsUpdate(0.1); if (waiting.shotAim != null) break; }
  assert.ok(waiting.shotAim == null, `gapSec（${B.shots.multi.gapSec} 秒）のあいだは待つ`);
  for (let i = 0; i < 4; i++) t.c.shotsUpdate(0.1);
  assert.ok(waiting.shotAim != null || waiting.shotTimer === 0, '間が空いたら、構える');
  Math.random = r0;
}
// ---- 当たった向きごとの演出（2026-11-29。札のかわり） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('loveBunny', t.hero.tx + 3, t.hero.ty, 30);
  const look = (setDir) => {
    const fx = [];
    const ev = [];
    const off1 = t.c.on('fx', (x) => fx.push(x));
    const off2 = t.c.on('earKissMark', (x) => ev.push(x));
    setDir();
    t.c.shotDirShow(e, t.c.shotDir(e), { color: '#ff4f7a', times: 3 });
    off1?.(); off2?.();
    return { fx, ev };
  };
  t.hero.setDir(1, 0);   // 彼女のほうを向く：正面
  const fr = look(() => {});
  assert.ok(fr.fx.some((x) => x.type === 'flash') && fr.fx.some((x) => x.type === 'speedLines'), '正面：光と集中線');
  t.hero.setDir(-1, 0);   // 背中
  const bk = look(() => {});
  assert.ok(bk.fx.some((x) => x.type === 'wash' && x.mode === 'bottom'), '背後：下から紫の気配');
  t.hero.setDir(0, 1);   // 横（彼女は画面の右）
  const sd = look(() => {});
  assert.ok(sd.fx.some((x) => x.type === 'wash' && x.mode === 'right'), '左右：その側のふちだけ染まる');
  assert.equal(sd.fx.filter((x) => x.type === 'ring').length >= 3, true, '耳に残る音に合わせて、輪');
  assert.ok(sd.ev.some((x) => x.side === 'R'), 'その側に、キスマーク');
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
// ---- 2026-11-29：遠距離攻撃の子は、移動を控えめに・まき散らしのやられ・落ちた場所の音 ----
{
  const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
  const t = setup();
  const e = t.exp.spawnEnemy('loveBunny', t.hero.tx + 3, t.hero.ty, 30);
  const g = t.exp.spawnEnemy('nekoMaid', t.hero.tx - 3, t.hero.ty, 30);
  assert.equal(withRandom(0, () => t.c.shooterRest(e, 3)), true, '射程の内側：その場で撃つ');
  assert.equal(withRandom(0.99, () => t.c.shooterRest(e, 3)), false, '確率で、歩くこともある');
  assert.equal(withRandom(0, () => t.c.shooterRest(e, 1)), false, 'となりでは、ふつう');
  assert.equal(withRandom(0, () => t.c.shooterRest(g, 3)), false, '遠距離攻撃の無い子は、ふつう');
  assert.equal(withRandom(0, () => t.c.shooterRest(e, SHOTS.loveBunny.range + 3)), true, '射程の外：ゆっくり');
  // まき散らし：やられの動き・身をすくめる音・落ちた場所で、べちゃっ
  const anims = [];
  const ses = [];
  t.c.on('anim', (x) => anims.push(x));
  t.c.on('se', (x) => ses.push(x));
  t.c.spillFrom(g, 2);
  assert.ok(anims.some((x) => x.unit === t.hero && x.tag === 'hit'), 'まき散らされると、やられの動き');
  assert.ok(ses.some((x) => x.id === 'heroFlinch'), 'びくっ');
  assert.ok(ses.some((x) => x.id === 'spillSplat' && x.tx != null), '落ちた場所で、べちゃっ');
}
console.log('shots: ok');

// ---- 2026-12-13：射程に入ってから 3 秒ほどは、構えない（拘束などが終わってからも） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('loveBunny', t.hero.tx + 3, t.hero.ty, 30);
  e.shotTimer = 999;   // いつでも撃てる
  const W = B.shots.firstAimSec;
  for (let i = 0; i < Math.floor(W / 0.1) - 2; i++) t.c.shotsUpdate(0.1);
  assert.equal(e.shotAim ?? null, null, `射程に入って ${W} 秒たつまでは、構えない`);
  for (let i = 0; i < 5; i++) t.c.shotsUpdate(0.1);
  assert.notEqual(e.shotAim ?? null, null, `${W} 秒たったら、構える`);
  // 拘束が終わったあとも、また待つ
  e.shotAim = null; e.shotTimer = 999;
  t.c.bound = { binders: [] };
  t.c.shotsUpdate(0.1);
  t.c.bound = null;
  for (let i = 0; i < Math.floor(W / 0.1) - 2; i++) t.c.shotsUpdate(0.1);
  assert.equal(e.shotAim ?? null, null, '拘束が終わってすぐは、構えない');
  for (let i = 0; i < 5; i++) t.c.shotsUpdate(0.1);
  assert.notEqual(e.shotAim ?? null, null, 'しばらくしたら、構える');
  // 射程の外へ出たら、数え直し
  e.shotAim = null; e.shotTimer = 999;
  t.hero.moveTo(t.hero.tx - 30, t.hero.ty);
  t.c.shotsUpdate(0.1);
  assert.equal(e.shotSeen, 0, '射程の外へ出たら、数え直し');
}
console.log('shots: first-aim ok');

// ---- 2026-12-13：自分から当たった・当たりすぎで果てる・経験値が濃くなる・耳舐めの棒立ち ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('loveBunny', t.hero.tx + 3, t.hero.ty, 30);
  const D = SHOTS.loveBunny;
  const shot = (o = {}) => ({ owner: e.id, sp: 'loveBunny', fx: e.tx, fy: e.ty, tx: t.hero.tx, ty: t.hero.ty, t: 0, dur: 1, power: 1, grow: 0, style: null, size: 1, area: 0, streakK: 0, heroFrom: { x: t.hero.tx, y: t.hero.ty }, aimSec: 1, ...o });
  // 判定
  t.c.heroStill = 0;
  assert.equal(t.c.shotSelfHit(shot(), D), null, '動いていた：自分からではない');
  assert.equal(t.c.shotSelfHit(shot({ heroFrom: { x: t.hero.tx - 2, y: t.hero.ty } }), D), 'into', '落ちる場所へ歩いてきた');
  assert.equal(t.c.shotSelfHit(shot({ heroFrom: { x: t.hero.tx - 2, y: t.hero.ty }, homed: true }), D), null, '追いかけてきた弾は、自分からではない');
  assert.equal(t.c.shotSelfHit(shot({ heroFrom: { x: t.hero.tx - 2, y: t.hero.ty }, side: true }), D), null, '予告の無い、まわりの弾は、自分からではない');
  t.c.heroStill = 5;
  assert.equal(t.c.shotSelfHit(shot(), D), 'still', '構えから着弾まで棒立ち');
  // 棒立ちの秒：ターンが進む・動くと 0
  t.c.heroStill = 0; t.c.heroStillAt = null;
  t.c.heroStillTrack(0.5, false); t.c.heroStillTrack(0.5, false); t.c.heroStillTrack(0.5, false);
  assert.ok(t.c.heroStill >= 0.99, '同じマスでターンも進まなければ、たまる');
  t.exp.turnCount = (t.exp.turnCount ?? 0) + 1;
  t.c.heroStillTrack(0.5, false);
  assert.equal(t.c.heroStill, 0, 'ターンが進むと 0');
  // 自分からは、我慢が多く減る
  t.c.heroStill = 0;
  t.c.hs.mp = t.c.hs.maxMp = 100000;
  let m0 = t.c.hs.mp; t.c.shotHit(e, 'loveBunny', shot()); const plain = m0 - t.c.hs.mp;
  e.shotStreak = 0; t.c.shotHeat = 0;
  m0 = t.c.hs.mp; t.c.shotHit(e, 'loveBunny', shot({ heroFrom: { x: t.hero.tx - 2, y: t.hero.ty } })); const into = m0 - t.c.hs.mp;
  assert.ok(plain > 0 && into > plain * 1.5, `自分から当たりにいくと、我慢が多く減る（${plain} → ${into}）`);
  // 経験値が濃くなる（我慢が多くても）
  const d0 = t.save.currentRun.expDensity ?? 0;
  e.shotStreak = 0;
  t.c.shotHit(e, 'loveBunny', shot());
  assert.ok((t.save.currentRun.expDensity ?? 0) > d0, '遠距離攻撃で、経験値が濃くなる');
  // 当たりすぎると、果てる（その子のシーン）。2026-12-14：限界のときだけ
  let scene = null;
  t.c.startSoloScene = (units, o) => { scene = { units, o }; return true; };
  t.c.shotHeat = 0;
  for (let i = 0; i < B.shots.overload.climaxAt + 4; i++) { e.shotStreak = 0; e.shotLove = 0; t.c.shotHit(e, 'loveBunny', shot()); }
  assert.equal(scene, null, '限界でなければ、当たりすぎても果てない');
  assert.equal(t.c.shotHeat, 0, '限界でなければ、熱はたまらない');
  t.c.limitOn = () => true;
  // 限界でも、1 発で果てない（魔性の威力でも、熱は 1 発 +1、棒立ち・自分から +selfHeat まで）
  t.c.shotHit(e, 'loveBunny', shot({ power: 3 }));
  assert.ok(t.c.shotHeat > 0 && t.c.shotHeat <= B.shots.overload.selfHeat, `弾の威力は熱に掛けない（${t.c.shotHeat}）`);
  assert.equal(scene, null, '1 発では果てない');
  for (let i = 0; i < B.shots.overload.climaxAt + 2 && !scene; i++) { e.shotStreak = 0; e.shotLove = 0; t.c.shotHit(e, 'loveBunny', shot()); }
  assert.ok(scene && scene.units[0] === e && scene.o.kind === 'gaze', '当たりすぎて、その子のシーン');
  assert.equal(t.c.shotHeat, 0, '果てたら、熱は 0');
  // 熱は、しばらく当たらなければ冷める
  t.c.shotHeat = 4; t.c.shotHeatAt = t.c.shotClock ?? 0;
  for (let i = 0; i < 100; i++) t.c.shotHeatDecay(0.1), (t.c.shotClock = (t.c.shotClock ?? 0) + 0.1);
  assert.ok(t.c.shotHeat < 4, '当たらなければ、冷める');
}
console.log('shots: self/overload/density ok');
