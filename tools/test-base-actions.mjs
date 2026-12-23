// File: tools/test-base-actions.mjs
// 2026-12-23：拠点の用事（src/ui/baseActions.js。main.js から切り出し）：扉（準備中・閉ざされている・開いている）・補充の箱・帯の様子と行き先・魔法陣・時間を止める／動かす
//   画面そのもの（棚・鍛錬・ウェブ…）の中身は、それぞれの検査と npm run smoke で見る。ここは、どの用事が、どこへ行くか
import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { STAGES } = await import('../src/data/stages.js');
const { LEWD_ALLIES } = await import('../src/data/lewdAllies.js');
const { refillTargets } = await import('../src/battle/refill.js');
const { createBaseActions } = await import('../src/ui/baseActions.js');

function setup() {
  const save = createDefaultSave();
  const s = { save, log: [], se: [], fx: [], went: [], timers: [], emitted: [], dirty: 0, refreshed: 0, level: { can: false, before: 5, after: 5 }, dock: null, reasons: new Set() };
  s.dock = { dirty: () => { s.dirty++; } };
  const clock = { get paused() { return s.reasons.size > 0; }, pause: (r) => s.reasons.add(r), resume: (r) => s.reasons.delete(r) };
  const exploration = { base: true, baseRoom: 'camp', units: [], hero: { kind: 'hero' }, startBase: (...a) => s.went.push(['startBase', ...a]), emit: (id, o) => s.emitted.push([id, o]) };
  const combat = { body: () => ({ x: 0, y: 0 }), fx: (o) => s.fx.push(o.type) };
  const go = (name) => (...a) => { s.went.push([name, ...a]); };
  const api = createBaseActions({
    B, save, clock, later: (sec, fn) => s.timers.push({ sec, fn }), audio: { playSE: (id) => s.se.push(id) }, floatLog: { push: (l) => s.log.push(l.text) }, exploration, combat, dock: () => s.dock,
    loadEnemyPortrait: async () => null, openCharmEditor: (id, done) => { s.went.push(['openCharmEditor', id]); s.done = done; }, refreshBaseHero: () => { s.refreshed++; }, rackCompare: () => null,
    heroLevelInfo: () => s.level, drinkLevelPotion: go('drinkLevelPotion'), wipeDebuffsAtBase: go('wipeDebuffsAtBase'), openMenu: go('openMenu'), openStatus: go('openStatus'), showTitleScreen: go('showTitleScreen'),
    startStageWithConfirm: (st) => s.went.push(['startStageWithConfirm', st.id]), openCompanionTalkAt: go('openCompanionTalkAt'), openLewdAllyTalkAt: go('openLewdAllyTalkAt'),
    openGuideCat: go('openGuideCat'), openDebugArmory: go('openDebugArmory'), startFxLab: go('startFxLab')
  });
  return Object.assign(s, api, { clock, exploration, combat });
}
const prop = (kind, o = {}) => ({ kind: 'prop', speciesId: kind, name: kind, prop: { kind, ...o } });

// 1. 扉：開いている → 確かめの画面へ／閉ざされている → 理由／知らない行き先 → 準備中
{
  const s = setup();
  s.interact(prop('door', { stageId: 'dungeon' }));
  assert.deepEqual([s.went, s.se], [[['startStageWithConfirm', 'dungeon']], ['holyChime']]);
  const locked = STAGES.find((x) => x.unlockAfter && !x.planned);
  s.went.length = 0; s.se.length = 0;
  s.interact(prop('door', { stageId: locked.id }));
  assert.deepEqual([s.went, s.se], [[], ['uiDeny']]);
  assert.match(s.log.pop(), /^扉は閉ざされている（ステージ.+をクリアすると開く）$/);
  s.interact(prop('door', { stageId: 'no-such-stage' }));
  assert.equal(s.log.pop(), 'この扉の先は、まだ準備中');
  s.save.persistent.stageClears = { [locked.unlockAfter]: 1 };
  s.baseDockAction('door', locked.id);   // 帯の「出撃」も、同じ処理
  assert.deepEqual(s.went, [['startStageWithConfirm', locked.id]]);
}

// 2. 用事の行き先（歩いて調べても、帯から押しても、同じ）
for (const [kind, want] of [
  ['mirror', ['openStatus']], ['bookshelf', ['openMenu', 'codex']], ['memoryCrystal', ['openMenu', 'recollection']], ['musicBox', ['openMenu', 'settings']], ['guideCat', ['openGuideCat']],
  ['debugArmory', ['openDebugArmory']], ['techBasin', ['startFxLab']], ['debuffWipe', ['wipeDebuffsAtBase']], ['levelPotion', ['drinkLevelPotion']], ['exitPath', ['showTitleScreen']]
]) {
  const s = setup();
  s.interact(prop(kind));
  assert.deepEqual(s.went, [want], `${kind}：歩いて`);
  s.went.length = 0;
  s.baseDockAction(kind);
  assert.deepEqual(s.went, [want], `${kind}：帯から`);
}
{
  const s = setup();
  s.interact({ kind: 'buddy', speciesId: 'mage' });
  s.interact(prop('allyNook', { id: 'loverAlly' }));
  s.baseDockAction('buddy', 'priest');
  assert.deepEqual(s.went, [['openCompanionTalkAt', 'mage'], ['openLewdAllyTalkAt', 'loverAlly'], ['openCompanionTalkAt', 'priest']]);
  // 稽古：武闘家ちゃんが拠点にいれば、その子と
  s.went.length = 0;
  s.exploration.units = [{ kind: 'buddy', speciesId: 'monk', name: '武闘家ちゃん' }];
  s.baseDockAction('train');
  assert.deepEqual(s.went, [['openCompanionTalkAt', 'monk']]);
}

// 3. 時間が止まっている間・拠点にいないときは、何も起きない
{
  const s = setup();
  s.clock.pause('x');
  s.interact(prop('mirror')); s.baseDockAction('mirror');
  s.clock.resume('x'); s.exploration.base = false;
  s.interact(prop('mirror')); s.baseDockAction('mirror'); s.warpRoom({ to: 'gallery' });
  assert.deepEqual([s.went, s.se, s.timers.length], [[], [], 0]);
}

// 4. 補充の箱：足りないぶんを補充 → 2 回めは、足りている。帯から押すと、帯も描き直す
{
  const s = setup();
  for (const id of Object.keys(refillTargets(s.save.persistent, B))) (s.save.persistent.consumables ??= {})[id] = 0;
  s.baseDockAction('supplyBox');
  assert.match(s.log.pop(), /^補充の箱：.+ 0 → \d+/);
  assert.deepEqual([s.se, s.dirty], [['learn'], 1]);
  s.interact(prop('supplyBox'));
  assert.match(s.log.pop(), /^補充の箱：もう足りている/);
  assert.equal(s.se.at(-1), 'tick');
}

// 5. 拠点の画面：開いている間、時間を止める。閉じたら、主人公・印・帯を入れ直す
{
  const s = setup();
  s.interact({ kind: 'statue', speciesId: 'jitoMaid' });   // まだ設定していない子：キャラ設定へ
  assert.deepEqual([[...s.reasons], s.went, s.se], [['charm'], [['openCharmEditor', 'jitoMaid']], ['heartPop']]);
  const box = prop('supplyBox');
  s.exploration.units = [box, prop('mirror'), { kind: 'enemy', speciesId: 'x' }];
  for (const id of Object.keys(refillTargets(s.save.persistent, B))) (s.save.persistent.consumables ??= {})[id] = 0;
  s.done();
  assert.deepEqual([s.reasons.size, s.se.at(-1), s.refreshed, s.dirty], [0, 'uiClose', 1, 1]);
  assert.deepEqual([box.baseNotice, box.prop.notice, s.exploration.units[1].baseNotice, s.exploration.units[1].prop.notice], ['補充できる', true, null, false], '印を入れ直す');
  assert.ok(!('baseNotice' in s.exploration.units[2]), '置き物・仲間のほかには付けない');
  s.dock = null;
  s.openBaseOverlay('x', (done) => done());   // 帯がまだ無くても、落ちない
  assert.equal(s.reasons.size, 0);
}

// 6. 魔法陣：0.3 秒あとに、もう一方の部屋へ。その間に拠点を出ていたら、何もしない
{
  const s = setup();
  s.baseDockAction('warp');
  s.exploration.baseRoom = 'gallery';
  s.baseDockAction('warp');
  assert.deepEqual(s.emitted, [['baseWarp', { to: 'gallery' }], ['baseWarp', { to: 'camp' }]]);
  s.warpRoom({ to: 'gallery' });
  assert.deepEqual([s.went, s.timers.map((t) => t.sec), s.fx], [[], [0.3], ['ring']]);
  s.timers.pop().fn();
  assert.deepEqual([s.went, s.fx], [[['startBase', 'gallery', { arrive: true }]], ['ring', 'burst']]);
  assert.match(s.log.at(-1), /^面影の間/);
  s.warpRoom({ to: 'camp' });
  s.exploration.base = false;
  s.timers.pop().fn();
  assert.equal(s.went.length, 1);
}

// 7. 帯に出す様子
{
  const s = setup();
  const ally = Object.keys(LEWD_ALLIES)[0];
  const p = s.save.persistent;
  s.exploration.units = [{ kind: 'buddy', speciesId: 'mage', name: '魔法使いちゃん' }, { kind: 'buddy', speciesId: ally, name: LEWD_ALLIES[ally].name }, { ...prop('memento', { id: 'priest' }), name: '空いた場所' }, prop('mirror')];
  let d = s.baseDockState();
  assert.deepEqual([d.room, d.buddies.map((b) => b.id), d.extras, d.retry, d.level], ['camp', ['mage', ally], [{ kind: 'memento', id: 'priest', name: '空いた場所' }], null, null]);
  assert.deepEqual(d.buddies.map((b) => b.color), [null, LEWD_ALLIES[ally].color ?? null]);
  // さっきのステージへ：開いているときだけ
  p.lastStageId = 'dungeon';
  assert.equal(s.baseDockState().retry?.id, 'dungeon');
  p.lastStageId = STAGES.find((x) => x.unlockAfter && !x.planned).id;
  assert.equal(s.baseDockState().retry, null);
  // 面影の間：仲間は、いなくなった子を除いて並べる。空いた場所は出さない
  s.exploration.baseRoom = 'gallery'; p.companions.priest.lost = true; s.level = { can: true, before: 3, after: 9 };
  d = s.baseDockState();
  assert.ok(!d.buddies.some((b) => b.id === 'priest') && d.buddies.some((b) => b.id === 'mage'));
  assert.deepEqual([d.extras, d.level], [[], { before: 3, after: 9 }]);
}
console.log('base actions: ok');
process.exit(0);
