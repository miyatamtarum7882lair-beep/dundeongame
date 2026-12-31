// File: tools/test-run-keep.mjs
// 2026-12-28：冒険の続き（core/runKeep.js・ui/stageFlow.js の resumeStage）。本物の Exploration で、階の始めの控え → ゲームを閉じて開き直す → 続きから
//   1 全ステージ：同じ乱数なら、閉じずに始めた階と、続きから始めた階が、地図・いる子・冒険の記録まで同じ
//   2 階の途中で得た物・失った物は、階の始めに戻る（冒険の記録も、残る記録も。片方だけ戻ると、宝箱を二重にもらえる）。設定・チャームポイントは、いまのまま
//   3 「あと何ターン」が、開き直しても延びない
//   4 続けられないとき：拠点に戻った・負けた・クリアした・別の冒険に入った・控えが壊れている
//   5 書き出したファイルにも、続きが入る
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { freshDreamHero, loadSave, saveNow, exportSaveText, importSaveText } = await import('../src/core/storage.js');
const { keepFloor, readKeep, dropKeep, inUnfinishedRun, keepText, writeKeepText } = await import('../src/core/runKeep.js');
const { Exploration } = await import('../src/dungeon/exploration.js');
const { createStageFlow } = await import('../src/ui/stageFlow.js');
const { STAGES } = await import('../src/data/stages.js');
const { forgetSaid } = await import('../src/core/freshPick.js');

const no = () => {};
const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** ゲームを開いた（src/app の、拠点とステージの部分だけ）。seedAt：控えを取った直後の乱数の種（階の作りを、くらべられるように） */
function boot(save) {
  const exp = new Exploration(B, save);
  const c = exp.combat;
  const g = { save, exp, c, seedAt: null, logs: [] };
  exp.on('floorKeep', ({ floor }) => { keepFloor(save, exp, floor); if (g.seedAt != null) { Math.random = seeded(g.seedAt); forgetSaid(); } });   // 最近言った文（せりふの選び方）も、そろえる
  exp.on('defeatStart', dropKeep);
  exp.on('stageClear', dropKeep);
  const flow = createStageFlow({
    B, save, clock: { pause: no, resume: no }, audio: { playSE: no, setMuffle: no }, bgm: { setStage: (id) => { g.bgm = id; } }, floatLog: { push: (l) => g.logs.push(l.text) }, exploration: exp, combat: c,
    timeMode: { mode: 'TURN', leave: no }, boundCharm: { clear: no }, offers: { showNext: no }, dock: () => null, isTitleActive: () => false, leaveTitle: no, takeRunEndTitle: () => null,
    clearRunFx: no, clearRecapFx: no, playIris: no, refreshBaseHero: () => { if (!c.bound && !c.solo) { freshDreamHero(save); c.eco.applyBaseStats(); save.currentRun.relics = []; } }, refreshCorruption: no, clearNormalDebuffs: () => { c.conditions.reset(); c.climax.restore({ afterglowTurns: 0 }); exp.refresh(); },
    applyDebugLoadout: no, companionsWelcome: () => 0, heroLevelInfo: () => ({ can: false })
  });
  Object.assign(g, flow);
  exp.startBase();
  return g;
}
/** 閉じて、開き直す（保存されている物だけから） */
const reopen = (g) => { saveNow(g.save); return boot(loadSave()); };
const start = (stage, seed = 5) => { mem.clear(); const g = boot(createDefaultSave()); g.save.persistent.companions.mage.join = true; Math.random = seeded(seed); g.enterStage(stage); return g; };
const look = ({ save, exp }) => JSON.parse(JSON.stringify({
  floor: save.currentRun.floor, turn: exp.turnCount, start: exp.floorStart, stairs: exp.map.stairs, tiles: Array.from(exp.map.tiles).join(''), traps: exp.floorTraps, pickups: exp.pickups,
  units: exp.units.map((u) => [u.kind, u.speciesId, u.tx, u.ty, u.level, u.hp, u.maxHp, u.elite?.traits ?? null]), run: save.currentRun
}));
const real = Math.random;

// 1. 全ステージの 1〜3 階と、城の 2 枚の階層（2〜5 階）
let floors = 0;
for (const s of STAGES) for (const f of s.id === 'brothel' ? [1, 2, 3, 4, 5] : [1, 2, 3]) {
  const g = start(s.id, 40 + f);
  for (let i = 2; i < f; i++) g.exp.startFloor(i);
  g.exp.turnCount = 90 * f;
  g.save.currentRun.gold = 321;
  g.save.currentRun.hero.level -= 7;
  g.seedAt = 777;
  if (f === 1) g.enterStage(s.id); else g.exp.startFloor(f);
  const a = look(g);
  Math.random = seeded(9999);
  const h = reopen(g);
  const kept = readKeep(h.save);
  assert.deepEqual([kept?.stageId, kept?.floor], [s.id, f], `${s.name} ${f} 階：続きがある`);
  h.seedAt = 777;
  assert.equal(h.resumeStage(), true);
  const b = look(h);
  // 続きから上の階を始めると、下の階も作り直す（castlePrebuildBelow）。そのぶん、乱数と出会った数がずれるので、階と持ち物だけ
  if (s.id === 'brothel' && kept.data.currentRun.brothelOrder && f > 1 && g.exp.castleLv?.level === 'upper') assert.deepEqual([b.floor, b.turn, b.run.gold, b.run.hero, b.run.brothelOrder], [a.floor, a.turn, a.run.gold, a.run.hero, a.run.brothelOrder], `${s.name} ${f} 階`);
  else for (const k of Object.keys(a)) assert.deepEqual(b[k], a[k], `${s.name} ${f} 階：${k}`);
  assert.equal(h.bgm, s.id);
  assert.ok(!h.exp.base && h.exp.map.isWalkable(h.exp.hero.tx, h.exp.hero.ty) && h.exp.units.length > 1, `${s.name} ${f} 階：歩ける所に立っている`);
  assert.ok(readKeep(h.save)?.floor === f, '始め直したあとも、同じ階の控えがある');
  floors += 1;
}

// 2・3. 途中で変わったものは、階の始めに戻る。封印の残りは、控えたときのまま
{
  const g = start('meadow');
  g.exp.turnCount = 300;
  g.save.currentRun.heroSeal = { until: 340, items: true, by: 'お尻', label: '封印', color: '#75f' };
  g.save.currentRun.gold = 500;
  g.save.currentRun.relics = [{ id: 'x1' }];
  g.save.persistent.rp = 40;
  g.save.persistent.consumables.manaVial = 2;
  g.exp.startFloor(3);
  const seal = g.c.heroSealed();
  assert.ok(seal > 0 && seal <= 41, `封印：${seal}`);
  Object.assign(g.save.currentRun, { gold: 9999, relics: [{ id: 'x1' }, { id: 'x2' }], heroSeal: null });
  g.save.currentRun.hero.level = 3;
  Object.assign(g.save.persistent, { rp: 999 });
  g.save.persistent.consumables.manaVial = 9;
  g.save.persistent.charmPoints = { thiefChan: [{ attr: 'hand', cx: 0.4, cy: 0.5, zoom: 1 }] };
  g.save.settings.volume.se = 0.25;
  g.exp.turnCount = 420;
  const { saveCharmPointsNow } = await import('../src/core/storage.js');
  saveCharmPointsNow(g.save.persistent.charmPoints);
  const h = reopen(g);
  assert.equal(h.exp.turnCount, 0, '開き直すと、ターンは 0 から');
  assert.equal(h.resumeStage(), true);
  const { currentRun: run, persistent: p, settings } = h.save;
  assert.deepEqual([run.floor, run.gold, run.relics, p.rp, p.consumables.manaVial], [3, 500, [{ id: 'x1' }], 40, 2]);
  assert.ok(run.hero.level > 3, '吸われたレベルも、階の始めに');
  assert.equal(h.c.heroSealed(), seal, '封印の残りは、延びない');
  assert.deepEqual([p.charmPoints.thiefChan?.[0]?.cx, settings.volume.se], [0.4, 0.25], '設定・チャームポイントは、いまのまま');
  assert.ok(h.logs.some((t) => t.includes('続きを始めた')));
}

// 3b. 前の版（v22）の控え：エロ仲間を連れていた冒険も、そのまま続けられる（連れていた子は、だまって外れる。2026-12-31）
{
  const g = start('mansion');
  g.exp.startFloor(4);
  const kept = JSON.parse(mem.get('dungeonGame.runKeep'));
  kept.version = 22;
  kept.persistent.lewdAllies = { maidAlly: { met: true, join: true, runs: 7, web: { pts: { a: 9 }, core: 1 } } };
  Object.assign(kept.currentRun, { lewdAllies: { maidAlly: { status: 'ACTIVE', t: 3 } }, lewdStacks: { spoil: 2 }, loverVow: true });
  mem.set('dungeonGame.runKeep', JSON.stringify(kept));
  const h = reopen(g);
  assert.equal(h.resumeStage(), true, '前の版の控えから、続けられる');
  assert.equal(h.save.currentRun.floor, 4);
  assert.ok(!('lewdAllies' in h.save.persistent) && !['lewdAllies', 'lewdStacks', 'loverVow'].some((k) => k in h.save.currentRun), '連れていた子は、外れている');
  for (let i = 0; i < 6 && !h.c.defeated; i++) h.exp.doWait();
}

// 4. 続けられないとき
{
  const g = start('dungeon');
  assert.ok(readKeep(g.save) && inUnfinishedRun(g.save));
  assert.equal(g.exp.retreatToBase(), null);
  assert.equal(readKeep(g.save), null, '撤退した');
  assert.equal(inUnfinishedRun(g.save), false);
  assert.equal(g.resumeStage(), false, '控えが無ければ、何もしない');

  const c = start('dungeon');
  c.exp.clearDungeon();
  assert.equal(readKeep(c.save), null, 'クリアした');

  const d = start('dungeon');
  d.c.defeatHarvest = () => 0;   // 吸い尽くす演出の途中で閉じた
  d.c.defeated = { raceId: 'kissDevil', skillId: null, binders: [] };
  d.exp.handleDefeat();
  assert.ok(inUnfinishedRun(d.save) && !readKeep(d.save), '負けたら、閉じても、やり直せない');

  const e = start('dungeon');
  const old = mem.get('dungeonGame.runKeep');
  e.enterStage('meadow');
  assert.equal(readKeep(e.save).stageId, 'meadow');
  mem.set('dungeonGame.runKeep', old);
  assert.equal(readKeep(e.save), null, '別の冒険の控え');
  const warn = console.warn; console.warn = no;
  mem.set('dungeonGame.runKeep', '{こわれた');
  assert.equal(readKeep(e.save), null, 'こわれた控え');
  console.warn = warn;

  const r = start('dungeon');   // 回想の模擬戦では、控えを書きかえない
  const before = mem.get('dungeonGame.runKeep');
  r.exp.arena = { enemies: [{ speciesId: 'kissDevil', level: 1 }] };
  r.exp.startFloor(1);
  assert.equal(mem.get('dungeonGame.runKeep'), before, '模擬戦');
}

// 題名から「拠点から始める」：途中の冒険は、撤退（余ったお金は、雪辱ポイントに。前は、黙って消えていた）
{
  const g = start('dungeon');
  g.save.currentRun.gold = 5000;
  const h = reopen(g);
  h.exp.on('retreat', () => h.showBaseCamp());
  h.save.currentRun.webStart = null;   // 進みの全体図（画面）は開かない
  assert.equal(h.exp.retreatToBase(), null);
  assert.ok(h.save.persistent.rp > 0 && h.exp.base && !inUnfinishedRun(h.save), `雪辱ポイント：${h.save.persistent.rp}`);
}

// 5. 書き出し・読み込み
{
  const g = start('academy');
  g.exp.startFloor(2);
  const text = exportSaveText(g.save, { runKeep: keepText(g.save) });
  assert.equal('runKeep' in g.save, false, 'いまのセーブには、混ざらない');
  mem.clear();
  const { runKeep, ...next } = importSaveText(text);
  writeKeepText(runKeep);
  assert.deepEqual([readKeep(next)?.stageId, readKeep(next)?.floor], ['academy', 2]);
  writeKeepText(undefined);
  assert.equal(readKeep(next), null, '続きの無いファイルを読み込んだら、いまの控えは捨てる');
}
Math.random = real;
console.log(`run keep: ok（${floors} 階）`);
