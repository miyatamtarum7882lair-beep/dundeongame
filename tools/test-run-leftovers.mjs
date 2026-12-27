// File: tools/test-run-leftovers.mjs
// 2026-12-23：前の冒険の状態が、次の冒険に残らないか（封印・足の縛り・必殺ゲージ・ひとりの場面 など）。
//   拠点に戻って入り直す道 4 つ（撤退・負け・冒険の途中でページを読み直した・拠点を通らずに入った）を、本物の Exploration と ui/stageFlow.js で通す。
//   値の名前は並べない：currentRun と combat に「目印」を付けて、消えているかを見る。だから、しくみを足しても、このテストは直さなくてよい
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { freshDreamHero } = await import('../src/core/storage.js');
const { Exploration } = await import('../src/dungeon/exploration.js');
const { createStageFlow } = await import('../src/ui/stageFlow.js');
const { applyDream } = await import('../src/battle/dream.js');

const no = () => {};
/** ゲームを開いた（save から、探索・戦闘を作る）。src/app の、拠点とステージの部分だけ */
function boot(save) {
  const exp = new Exploration(B, save);
  const c = exp.combat;
  const logs = [];
  const refreshBaseHero = () => { if (c.bound || c.solo) return; freshDreamHero(save); c.eco.applyBaseStats(); save.currentRun.relics = []; };
  const clearNormalDebuffs = () => { c.conditions.reset(); save.currentRun.condenseBy = null; save.currentRun.afterglowTurns = 0; c.climax.restore({ afterglowTurns: 0 }); c.stunTurns = 0; c.escapeInvulnTurns = 0; exp.refresh(); };
  const flow = createStageFlow({
    B, save, clock: { pause: no, resume: no }, audio: { playSE: no, setMuffle: no }, bgm: { setStage: no }, floatLog: { push: (l) => logs.push(l.text) }, exploration: exp, combat: c,
    timeMode: { mode: 'TURN', leave: no }, boundCharm: { clear: no }, offers: { showNext: no }, dock: () => null, isTitleActive: () => false, leaveTitle: no, takeRunEndTitle: () => null,
    clearRunFx: no, clearRecapFx: no, playIris: no, refreshBaseHero, refreshCorruption: no, clearNormalDebuffs, applyDebugLoadout: no, companionsWelcome: (x) => { g.settle = x; return 0; }, lewdAllyWelcome: () => 0, campBanter: no, heroLevelInfo: () => ({ can: false })
  });
  const g = { save, exp, c, logs, enter: flow.enterStage, camp: () => { save.currentRun.webStart = null; flow.showBaseCamp(); } };   // webStart：進みの全体図（DOM）は開かない
  exp.on('retreat', g.camp);
  exp.on('runReset', g.camp);
  return g;
}

// ソースに書かれている、冒険の記録の項目ぜんぶ（run.〇〇 = …／currentRun.〇〇 = …）
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
const keys = new Set();
(function walk(d) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p);
    else if (f.name.endsWith('.js')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/\b(?:run|currentRun)\.([A-Za-z_]\w*)\s*(?:\?\?=|=(?!=)|\+=|-=)/g)) keys.add(m[1]);
  }
})(root);
assert.ok(keys.size > 150 && keys.has('heroSeal'), `冒険の記録の項目：${keys.size}`);

const MARK = '前の冒険の残り';
// 冒険の始めに、しくみが値を読む項目（目印のままでは動かない）：下で、本物の値で確かめる
const REAL = new Set(['hero', 'seed', 'floor', 'stageId', 'companions', 'lewdAllies', 'lewdStacks', 'webStart', 'relics', 'runSkills', 'skillSlots', 'runStats', 'heroStatus', 'buffs', 'girlMeters', 'gold']);
function dirty({ save, c, exp }) {
  const run = save.currentRun;
  for (const k of keys) if (!REAL.has(k)) run[k] = MARK;
  run.heroSeal = { until: (exp.turnCount ?? 0) + 40, items: true, by: 'お尻', label: '封印', color: '#75f' };
  run.girlMeters = { 'x.y': 5 };
  run.buffs = [{ id: 'atkUp', turns: 9 }];
  run.runSkills = { barrier: 1 };
  run.gold = 777;
  run.heroStatus = { gauges: { a: 3 }, statuses: [{ id: 'charmed', turns: 5 }], grace: {}, quiet: {} };
  for (const k of ['slSleeve', 'bmLick', 'chargeHot', 'webQueue', 'まだ無いしくみ']) c[k] = MARK;   // 遊んでいるうちに付く値
  c.stunTurns = 3;
}
function clean({ save, c, exp }, how) {
  const run = save.currentRun;
  const left = Object.keys(run).filter((k) => run[k] === MARK);
  assert.deepEqual(left, [], `${how}：前の冒険の値が残っている`);
  assert.equal(run.heroSeal ?? null, null, `${how}：封印`);
  assert.equal(c.heroSealed(), 0, `${how}：封印の残り`);
  assert.ok(!c.conditions.entries().some((r) => r.id === 'seal'), `${how}：状態の欄に、封印`);
  assert.deepEqual([run.girlMeters?.['x.y'], run.gold, run.runSkills.barrier === 2, run.heroStatus.statuses.length], [undefined, 0, false, 0], `${how}：しくみの値・所持金・一時状態`);
  assert.ok(!run.buffs.some((b) => b.id === 'atkUp') && !c.buffs.has('atkUp'), `${how}：強化`);
  assert.deepEqual(Object.keys(c).filter((k) => c[k] === MARK), [], `${how}：戦闘の側の値`);
  assert.deepEqual([c.stunTurns, c.solo ?? null, c.bound], [0, null, null], `${how}：行動不能・ひとりの場面・拘束`);
  assert.equal(exp.base, false);
}
const start = (stage = 'dungeon') => { const g = boot(createDefaultSave()); g.exp.startBase(); g.camp(); g.enter(stage); return g; };

// 1. 撤退：拠点でも、入り直したあとも、残っていない
{
  const g = start();
  dirty(g);
  assert.equal(g.exp.retreatToBase(), null);
  assert.equal(g.c.heroSealed(), 0, '拠点で、もう解けている');
  assert.ok(g.exp.base);
  g.enter('dungeon');
  clean(g, '撤退');
}
// 2. 負け
{
  const g = start('meadow');
  dirty(g);
  g.save.currentRun.yielded = 0; g.save.currentRun.yieldBackedTotal = 0;
  g.c.defeatHarvest = (fn) => { fn?.(); return 0; };
  g.c.finalizeDefeat = no;
  g.c.defeated = { raceId: 'kissDevil', skillId: null, binders: [] };
  g.exp.handleDefeat();
  delete g.c.defeatHarvest; delete g.c.finalizeDefeat;
  g.enter('meadow');
  clean(g, '負け');
}
// 3. 冒険の途中で、ページを読み直した（ゲームを終えた）：ターンの数は 0 からになるので、残ると何百ターンも続く
{
  const g = start();
  g.exp.turnCount = 300;
  dirty(g);
  const g2 = boot(JSON.parse(JSON.stringify(g.save)));
  assert.ok(g2.c.heroSealed() > 300, '読み直した直後は、まだ残っている（保存されている）');
  g2.exp.startBase();
  g2.camp();
  assert.equal(g2.c.heroSealed(), 0, '拠点に着いたら、解けている');
  g2.enter('dungeon');
  clean(g2, '読み直し');
}
// 4. 拠点を通らずに入り直した（デバッグ など）
{
  const g = start();
  dirty(g);
  g.enter('meadow');
  clean(g, '入り直し');
}
// 5. 何度めかの冒険でも、入った直後の項目は、はじめてのときと同じ（しくみが勝手に項目を増やしていないか）
{
  const first = start();
  const a = new Set(Object.keys(first.save.currentRun));
  dirty(first);
  first.exp.retreatToBase();
  first.enter('dungeon');
  const extra = Object.keys(first.save.currentRun).filter((k) => !a.has(k));
  assert.ok(extra.length <= 6, `はじめての冒険に無かった項目：${extra.join('・')}`);   // 階の作り（ランダム）で、いくつか違う
}
// 6. 撤退の精算は 1 回だけ：次の冒険の精算が、前の結果に置きかわらない（さらわれた仲間が、戻ったことになっていた）
{
  const g = start();
  g.exp.retreatToBase();
  assert.equal(g.c.pendingSettle, null, '精算の結果は、拠点が受け取って消えている');
  g.save.persistent.companions.mage.join = true;
  g.enter('dungeon');
  g.save.currentRun.companions.mage = { ...g.save.currentRun.companions.mage, status: 'ABDUCTED' };
  assert.equal(g.exp.retreatToBase(), null);
  assert.deepEqual(g.settle.lost, ['mage']);
  assert.equal(g.save.persistent.companions.mage.lost, true, '次の冒険でさらわれた子は、戻らない');
}
// 7. 果てている最中（ひとりの場面）は、撤退できない
{
  const g = start();
  g.c.solo = { units: [], phase: 'scene' };
  assert.equal(g.exp.retreatToBase(), '果てている最中は戻れない');
  g.c.solo = null;
  assert.equal(g.exp.retreatToBase(), null);
}
// 8. その階だけのもの：階段の場所を忘れた（香り）・組の企み（その階で 1 回だけ）は、次の階に持ちこさない
{
  const g = start();
  Object.assign(g.exp, { stairsForgetUntil: 200, schemeUsed: { heartDuet: true }, schemeSpawned: 2, scheme: { ids: [] } });
  g.exp.startFloor(2);
  assert.deepEqual([g.exp.stairsForgetUntil, g.exp.schemeUsed, g.exp.schemeSpawned, g.exp.scheme], [0, {}, 0, null]);
}
// 9. 敗北後の夢で選んだことが、次の冒険に効く（前は、入るときに勇者を作り直して消えていた）
{
  const g = start();
  const base = g.save.currentRun.hero.maxMp;
  g.exp.retreatToBase();
  delete g.save.persistent.heroReturnLevel;
  applyDream(g.save.persistent, B, 'kissDevil', 'sweet');
  g.enter('dungeon');
  assert.equal(g.save.currentRun.hero.maxMp, Math.round(base * B.dream.sweetMpMul));
  assert.equal(g.save.currentRun.hero.mp, g.save.currentRun.hero.maxMp);
  assert.ok(g.logs.some((t) => t.includes('夢の約束')));
  g.exp.retreatToBase();
  g.enter('dungeon');
  assert.equal(g.save.currentRun.hero.maxMp, base, '1 回だけ');
  g.exp.retreatToBase();
  applyDream(g.save.persistent, B, 'kissDevil', 'again');
  g.enter('dungeon');
  assert.equal(g.save.currentRun.gold, B.dream.againGold);
}
// 10. 「あとで」の番号：拠点に戻る・入るたびに進む（app/wire/bound.js が、前の冒険の「あとで」を捨てる目印）
{
  const g = start();
  const n = g.c.runEpoch;
  g.exp.retreatToBase();
  assert.ok(g.c.runEpoch > n);
  const m = g.c.runEpoch;
  g.enter('dungeon');
  assert.ok(g.c.runEpoch > m);
  assert.match(fs.readFileSync(path.join(root, 'app/wire/bound.js'), 'utf8'), /combat\.runEpoch === run/);
}
console.log(`run leftovers: ok（冒険の記録の項目 ${keys.size} 個を確かめた）`);
process.exit(0);
