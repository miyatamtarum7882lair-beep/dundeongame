// File: tools/test-climax-counted-trapped.mjs
// 2026-11-20：絶頂のしかた「数えられて果てる」「罠にかかって果てる」・チャームポイントの一瞬
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { weakMul } from '../src/battle/weakness.js';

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
  const ev = { texts: [], glimpse: [], se: [] };
  exp.combat.on('fx', (f) => { if (f.type === 'callout') ev.texts.push(f.text); });
  exp.combat.on('charmGlimpse', (g) => ev.glimpse.push(g));
  exp.combat.on('se', (s) => ev.se.push(s.id));
  return { save, exp, c: exp.combat, hero: exp.hero, ev };
}
const put = (t, id, dx = 1, dy = 0) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const climaxBy = (t, e, skillId) => {
  t.c.startBound(e, skillId, true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  assert.ok(t.c.climax.tryStart({ bound: true, mp: 0 }));
};

// ---- 数えられて果てる ----
{
  const t = setup();
  const sister = put(t, 'fallenSister');
  t.save.currentRun.sisterCounting = true;
  t.c.setMeter('fallenSister.count', 0);
  climaxBy(t, sister, 'sisterLegs');
  assert.equal(t.c.climaxKind.kind, 'counted', 'カウント 0 で、シスターの脚の中で：数えられて果てる');
  assert.equal(t.c.climaxBy, sister);
  assert.equal(t.c.meter('fallenSister.count'), B.girls.fallenSister.count.start, '数え直し');
  assert.ok(t.save.persistent.weak.count > 0, '数えられると弱い');
  assert.ok(['3', '2', '1'].every((n) => t.ev.texts.includes(n)), '溜めに 3・2・1');
  assert.ok(!t.ev.texts.includes('ゼロ'));
  t.c.climax.update(B.climax.chargeSec + 0.1);
  assert.ok(t.ev.texts.includes('ゼロ'), '弾けた瞬間に、ゼロ');
  assert.ok(t.ev.glimpse.some((g) => g.speciesId === 'fallenSister' && g.kind === 'climax'), 'シスターの足のチャームポイント');
  // 弱さが効く：カウント 2 以下で
  t.c.setMeter('fallenSister.count', 2);
  const m2 = t.c.weakDrainMul();
  t.c.setMeter('fallenSister.count', 5);
  assert.ok(m2 > t.c.weakDrainMul(), '数えられると弱い：カウントが少ないと、吸われる');
}
{
  // ほかの子に拘束されて、カウント 0：数えられてはいない（審判と同じターンなら、数えられて）
  const t = setup();
  put(t, 'fallenSister', 2, 0);
  const e = put(t, 'kissDevil');
  t.save.currentRun.sisterCounting = true;
  t.c.setMeter('fallenSister.count', 0);
  t.save.currentRun.sisterJudgeTurn = t.exp.turnCount;
  climaxBy(t, e, 'kissHug');
  assert.equal(t.c.climaxKind.kind, 'counted', '審判と同じターン');
}
{
  const t = setup();
  put(t, 'fallenSister', 2, 0);
  const e = put(t, 'kissDevil');
  t.save.currentRun.sisterCounting = true;
  t.c.setMeter('fallenSister.count', 0);
  climaxBy(t, e, 'kissHug');
  assert.notEqual(t.c.climaxKind.kind, 'counted', 'ほかの子の拘束では、数えられていない');
}
{
  // 数えていない／遠い：ふつうの絶頂
  const t = setup();
  put(t, 'fallenSister', 8, 0);
  const e = put(t, 'kissDevil');
  t.save.currentRun.sisterCounting = true;
  t.c.setMeter('fallenSister.count', 0);
  climaxBy(t, e, 'kissHug');
  assert.notEqual(t.c.climaxKind.kind, 'counted', '遠くのシスターには、数えられていない');
}

// ---- 罠にかかって果てる ----
{
  const t = setup();
  const e = put(t, 'peachGal');
  const before = (t.exp.floorTraps ?? []).length;
  t.c.triggerFloorTrap({ x: t.hero.tx, y: t.hero.ty, id: 'sweetMist' });
  assert.ok(t.save.currentRun.trapCaught, '悪い罠を踏んだ');
  assert.ok(t.ev.glimpse.some((g) => g.speciesId === 'peachGal' && g.kind === 'glimpse'), '罠の中で、あの子のチャームポイントが浮かぶ');
  climaxBy(t, e, 'peachCushion');
  assert.equal(t.c.climaxKind.kind, 'trapped', '罠を踏んで、すぐ果てた');
  assert.equal(t.save.currentRun.trapCaught, null);
  assert.ok(t.exp.floorTraps.length > before, '罠を仕掛け直された');
  assert.ok(t.save.persistent.weak.trap > 0, '罠に弱い');
  t.c.climax.update(B.climax.chargeSec + 0.1);
  assert.ok(t.ev.texts.some((x) => /仕掛け直された/.test(x)), '刻まれた一覧に、仕掛け直し');
  // 弱さが効く：罠を踏んでから withinTurns のあいだ
  const base = t.c.weakDrainMul();
  t.save.currentRun.trapCaught = { id: 'sweetMist', turn: t.exp.turnCount };
  assert.ok(t.c.weakDrainMul() > base);
  t.save.currentRun.trapCaught = { id: 'sweetMist', turn: t.exp.turnCount - B.climaxKinds.trapped.withinTurns - 1 };
  assert.equal(t.c.weakDrainMul(), base, '時間がたてば、効かない');
}
{
  // 良い罠は数えない
  const t = setup();
  const e = put(t, 'peachGal');
  t.c.triggerFloorTrap({ x: t.hero.tx, y: t.hero.ty, id: 'healSpring' });
  climaxBy(t, e, 'peachCushion');
  assert.notEqual(t.c.climaxKind.kind, 'trapped');
}

// ---- チャームポイントの一瞬：絶頂の瞬間はいつも、ほかは間をあける ----
{
  const t = setup();
  const e = put(t, 'kissDevil');
  assert.equal(t.c.charmGlimpse(e), true);
  assert.equal(t.c.charmGlimpse(e), false, '続けては出ない');
  assert.equal(t.c.charmGlimpse(e, null, 'climax'), true, '絶頂の瞬間は、いつも');
  assert.equal(t.ev.glimpse.at(-1).attr, 'mouth', 'その子のチャームポイント');
  assert.ok(weakMul(t.save.persistent, 'count') >= 1);
}

// ---- 子ごとのチャームポイントのイベント（シーフ・キス・もも・メイド・お姉さん） ----
{
  const t = setup();
  const thief = put(t, 'thiefChan');
  for (let i = 0; i < 3; i++) { t.exp.turnCount += 3; t.c.girlHook('skillHit', thief, { skillId: 'thiefPick', flags: {} }); }
  const g = t.ev.glimpse.filter((x) => x.speciesId === 'thiefChan');
  assert.ok(g.length >= 3 && g.every((x) => x.attr === 'bust'), '谷間の盗品：盗むたびに胸');
  assert.ok(g.at(-1).scale > g[0].scale, '盗品が増えるほど大きく');
  assert.ok(t.c.conditions.has('gazeLocked'), '盗品 3 つで、目が離せない');
}
{
  const t = setup();
  const kiss = put(t, 'kissDevil');
  for (let i = 0; i < 5; i++) { t.exp.turnCount += 1; t.c.girlHook('skillHit', kiss, { skillId: 'kissPeck', flags: {} }); }
  const g = t.ev.glimpse.filter((x) => x.speciesId === 'kissDevil');
  assert.ok(g.length >= 3 && g.every((x) => x.attr === 'mouth'), '近づく唇');
  assert.ok(g.at(-1).scale > g[0].scale, '唇が迫ってくる');
}
{
  const t = setup();
  const peach = put(t, 'peachGal');
  t.c.girlHook('choice', peach, 'peachBeg', 'resist');
  assert.ok(t.ev.texts.includes('ぷいっ') && t.ev.glimpse.some((x) => x.speciesId === 'peachGal' && x.attr === 'hip'), '断ると、ぷいっ');
  t.ev.glimpse.length = 0;
  for (let i = 0; i < 40 && !t.ev.glimpse.length; i++) { t.exp.turnCount += 1; t.c.girlEach('turnEnd'); }
  assert.ok(t.ev.glimpse.some((x) => x.speciesId === 'peachGal'), '匂いで、お尻が頭に浮かぶ');
}
{
  const t = setup();
  put(t, 'jitoMaid', 2, 0);
  for (let i = 0; i < 60 && !t.ev.texts.some((x) => /^【/.test(x)); i++) { t.exp.turnCount += 1; t.c.girlEach('turnEnd'); }
  assert.ok(t.ev.texts.some((x) => /^【記録/.test(x)), '記録の頁');
  assert.ok(t.ev.glimpse.some((x) => x.speciesId === 'jitoMaid' && x.attr === 'foot'));
}
{
  const t = setup();
  put(t, 'sweetOnee');
  for (let i = 0; i < 60 && !t.ev.glimpse.length; i++) { t.exp.turnCount += 1; t.c.girlEach('turnEnd'); }
  assert.ok(t.ev.glimpse.some((x) => x.speciesId === 'sweetOnee' && x.attr === 'hand'), 'なでる手');
}

// ---- 子ごとのチャームポイントのイベント（シスター・踊り子・吐息・サキュバス・ギャル） ----
{
  const t = setup();
  const sister = put(t, 'fallenSister');
  t.save.currentRun.sisterCounting = true;
  t.c.setMeter('fallenSister.count', 2);
  t.c.girlHook('skillHit', sister, { skillId: 'sisterStep', flags: {} });
  assert.ok(t.ev.glimpse.some((x) => x.speciesId === 'fallenSister' && x.attr === 'foot'), '振り上げた脚：カウント 1');
  t.ev.glimpse.length = 0;
  t.c.girlHook('skillHit', sister, { skillId: 'sisterJudge', flags: {} });
  assert.ok(t.ev.glimpse.some((x) => x.speciesId === 'fallenSister' && x.scale > 1), '踏み下ろし');
}
{
  const t = setup();
  put(t, 'fallenDancer', 2, 0);
  for (let i = 0; i < 40 && !t.ev.texts.includes('虜の舞台'); i++) { t.exp.turnCount += 1; t.c.girlEach('turnEnd'); }
  assert.ok(t.ev.glimpse.some((x) => x.speciesId === 'fallenDancer' && x.attr === 'hip'), '舞台の幕');
  assert.ok(t.ev.texts.includes('虜の舞台'));
}
{
  const t = setup();
  const imp = put(t, 'pinkBreathImp', 3, 0);
  const { placeMist } = await import('../src/battle/girls/pinkBreathImp.js');
  placeMist(t.c, imp, [{ x: t.hero.tx, y: t.hero.ty }]);
  for (let i = 0; i < 3; i++) { t.exp.turnCount += 1; t.c.girlEach('turnEnd'); }
  assert.ok(t.ev.glimpse.some((x) => x.speciesId === 'pinkBreathImp' && x.attr === 'mouth'), '吹きかけ');
}
{
  const t = setup();
  const succ = put(t, 'bustSuccubus');
  const docks = [];
  t.c.on('charmDock', (d) => docks.push(d.slot));
  const { addAddict } = await import('../src/battle/girls/bustSuccubus.js');
  for (let i = 0; i < 10; i++) addAddict(t.c, 10, succ);
  const g = t.ev.glimpse.filter((x) => x.speciesId === 'bustSuccubus');
  assert.equal(g.length, 4, '中毒 30・60・80・100');
  assert.ok(g.at(-1).scale > g[0].scale, '育つ');
  assert.deepEqual(docks, ['succ'], 'おっぱい負けで、焼き付く');
}
{
  const t = setup();
  const plump = put(t, 'plumpGal', 2, 0);
  const e = put(t, 'kissDevil', -1, 0);
  const docks = [];
  t.c.on('charmDock', (d) => docks.push(d.slot));
  t.c.girlEach('turnEnd');
  assert.deepEqual(docks, ['plump'], '特等席：見物を始めた');
  t.c.girlEach('turnEnd');
  assert.equal(docks.length, 1, '見物のあいだは、出し直さない');
  climaxBy(t, e, 'kissHug');
  t.c.climax.update(B.climax.chargeSec + 0.1);
  assert.ok(t.ev.texts.includes('見ーちゃった♡') && t.ev.glimpse.some((x) => x.speciesId === 'plumpGal'), '見ーちゃった♡');
  assert.ok(plump);
}

// ---- ドレインの上限は、冒険を始めたレベルに比例 ----
{
  const D = B.battle.drainCapByStartLevel;
  const lost = (start) => {
    const t = setup();
    Object.assign(t.c.hs, { level: 4000, startLevel: start, exp: 0 });
    t.c.climax.startForced(4);
    t.c.climax.update(B.climax.chargeSec + 0.1);
    const lv = t.c.hs.level;
    t.c.drainHeroExp(1e9);   // とても大きな吸い上げ：上限で止まる
    return lv - t.c.hs.level;
  };
  const a = lost(1000);
  const b = lost(5000);
  assert.ok(a >= 1 && a <= Math.ceil(B.battle.drainPulseClimaxMax * 1000 / D.refLevel * 1.5) + 1, `Lv1000 で始めたら、一度に ${a} 段まで`);
  assert.ok(b > a * 3, `Lv5000 で始めたら、もっと多く（${b} 段）`);
  const t = setup();
  t.c.hs.startLevel = 20000;
  assert.equal(t.c.drainCapStartMul(), D.maxMul, '上限の倍率は maxMul まで');
  t.c.hs.startLevel = 1;
  assert.equal(t.c.drainCapStartMul(), D.minMul);
}

// ---- 敵の育ちの回復は、1 回 levelUpHealCap まで ----
{
  const { enemyLevelUp } = await import('../src/battle/enemyStats.js');
  const u = { level: 10, hp: 10, maxHp: 1000 };
  enemyLevelUp(u, 100, B);
  assert.equal(u.hp, 10 + Math.round(1000 * B.enemy.levelUpHealCap), '一気に 100 レベル育っても、全快しない');
  const v = { level: 10, hp: 10, maxHp: 1000 };
  enemyLevelUp(v, 1, B);
  assert.equal(v.hp, 10 + Math.round(1000 * B.enemy.levelUpHeal));
}

// ---- チャームポイントで直接責められる：遅いリズムの拘束・必殺技 ----
{
  const t = setup();
  const strikes = [];
  t.c.on('charmStrike', (o) => strikes.push(o));
  const succ = put(t, 'bustSuccubus');
  const rnd = Math.random;
  Math.random = () => 0.99;
  const pops = [];
  const ses = [];
  t.c.on('fx', (f) => { if (f.type === 'damage' && /^(EXP|我慢) -/.test(String(f.text))) pops.push(f); });
  t.c.on('se', (x) => { if (x.id === 'pafuBounce') ses.push(x); });
  t.c.useSkill(succ, 'succWakarase', {});
  for (let i = 0; i < 80; i++) t.c.director.update(0.05);
  Math.random = rnd;
  const W = t.c.strikePlan('succWakarase', false, succ);   // 2026-11-28：技ごとの型（data/strikeFx.js）：圧迫感のある押し付け・ゆっくり 3 回
  const w = strikes.find((o) => o.speciesId === 'bustSuccubus');
  assert.ok(w && w.attr === 'bust' && w.beats === W.at.length && w.motion === 'smother', 'わからせぱふぱふ：胸で、圧迫するように');
  assert.equal(w.press, W.sink, 'ゆっくり沈み込む');
  assert.ok(W.sink > B.charmStrike.styles.press.sinkSec, '押し当てより、長く沈む');
  assert.equal(ses.length, W.at.length, 'ぽよんぽよん：拍ごとに 1 回');
  assert.ok(ses.every((x) => x.delay === B.charmStrike.beatLag), '音は押し付けた瞬間');
  const expPops = pops.filter((x) => String(x.text).startsWith('EXP') || String(x.text).startsWith('我慢'));
  assert.ok(expPops.length >= W.beats && expPops.every((x) => x.delay === B.charmStrike.beatLag), 'ポップアップも拍ごとに、押し付けた瞬間');
}
{
  const t = setup();
  const strikes = [];
  t.c.on('charmStrike', (o) => strikes.push(o));
  const peach = put(t, 'peachGal');
  t.c.startBound(peach, 'peachCushion', true, { answer: 'resist', drainMul: 1 });
  const b = t.c.bound.binders[0];
  const P = { id: 'heavy', everySec: 3.6, amountMul: 1 };
  for (let i = 0; i < 3; i++) t.c.binderPulse(b, P, 3.6);
  assert.ok(strikes.some((o) => o.speciesId === 'peachGal' && o.attr === 'hip'), 'お尻の重い拘束：お尻で、ずしっ');
  strikes.length = 0;
  for (let i = 0; i < 3; i++) t.c.binderPulse(b, { id: 'steady', everySec: 1.2, amountMul: 1 }, 1.2);
  assert.equal(strikes.length, 0, '速いリズムでは出ない');
}

// ---- スキルウェブが進んだ音：戦闘でも、拠点の祭壇で自分から開いたときも同じ ----
{
  const { webOpenSe, sellWebNode, zoneState } = await import('../src/battle/webTrade.js');
  const t = setup();
  const e = put(t, 'kissDevil');
  t.c.treeGain(e, { charm: 999, cruel: 999, tease: 999 }, e);
  // 2026-12-02：いくつ進んでも、音は 1 回（いちばん大きいもの）
  const webSe = t.ev.se.filter((id) => id === 'webNode' || id === 'webBridge' || id === 'webCore');
  assert.deepEqual(webSe, ['webCore'], '戦闘：まとめて 1 回（中央が開いたので webCore）');
  const p = createDefaultSave().persistent;
  const z0 = zoneState(p, 'peachGal', 'charm', B);
  const r0 = sellWebNode(p, 'peachGal', 'charm', B);
  assert.equal(webOpenSe(r0, z0.opened, z0.total), 'webNode', '祭壇：ノード');
  let z = zoneState(p, 'peachGal', 'charm', B);
  let r = { ok: true };
  for (let i = 0; i < 200 && r.ok; i++) { r = sellWebNode(p, 'peachGal', 'charm', B); z = zoneState(p, 'peachGal', 'charm', B); }
  assert.ok(!r.ok && z.opened < z.total, '2026-12-02：1 つのゾーンだけで、周の先へは進めない（ほかのゾーンが回り終えるまで）');
  assert.equal(webOpenSe({ ok: true }, z.total - 1, z.total), 'webBridge', '祭壇：ブリッジ');
  assert.equal(webOpenSe({ ok: true, complete: true }, 0, 5), 'webCore');
  assert.equal(webOpenSe({ ok: false }, 0, 5), 'tick');
}

console.log('climax counted & trapped: ok');
