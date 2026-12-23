// File: tools/test-stage-flow.mjs
// 2026-12-23：拠点へ戻る・ステージに入る（src/ui/stageFlow.js。main.js から切り出し）
//   入る：その冒険だけの記録が最初から・残るものは残る・順番／戻る：片づけ → 精算 → 拠点 → 出迎えの順・精算は 1 回だけ・面影の間では出迎えない
import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { refillTargets } = await import('../src/battle/refill.js');
const { createStageFlow } = await import('../src/ui/stageFlow.js');

function setup() {
  const save = createDefaultSave();
  const s = { save, calls: [], log: [], title: false, endTitle: null };
  const call = (name, ret) => (...a) => { s.calls.push(a.length && typeof a[0] !== 'object' ? `${name}(${a.join(',')})` : name); return typeof ret === 'function' ? ret(...a) : ret; };
  const exploration = { base: false, startBase: (room, o) => { s.calls.push(`startBase(${room},${o.arrive})`); exploration.base = true; }, startFloor: (n) => { s.calls.push(`startFloor(${n})`); exploration.base = false; } };
  const combat = {
    climax: { reset: call('climax.reset') }, baseReset: call('baseReset'), pendingSettle: null, eco: { applyBaseStats: call('applyBaseStats') },
    lewdAllySettle: call('lewdAllySettle', []), companionsSettle: call('companionsSettle', { lost: [], went: [] }), companionsStartRun: call('companionsStartRun', []), lewdAllyStartRun: call('lewdAllyStartRun', []), grantEntrySkill: call('grantEntrySkill')
  };
  const api = createStageFlow({
    B, save, clock: { pause: call('pause'), resume: call('resume') }, audio: { playSE: call('se'), setMuffle: call('setMuffle') }, bgm: { setStage: (id) => s.calls.push(`bgm(${id})`) }, floatLog: { push: (l) => s.log.push(l.text) },
    exploration, combat, timeMode: { mode: 'TURN', leave: call('timeMode.leave') }, boundCharm: { clear: call('boundCharm.clear') }, offers: { showNext: call('offers.showNext') }, dock: () => ({ dirty: call('dock.dirty') }),
    isTitleActive: () => s.title, leaveTitle: () => { s.calls.push('leaveTitle'); s.title = false; }, takeRunEndTitle: () => { const t = s.endTitle; s.endTitle = null; return t; },
    clearRunFx: call('clearRunFx'), clearRecapFx: call('clearRecapFx'), playIris: call('playIris'), refreshBaseHero: call('refreshBaseHero'), refreshCorruption: call('refreshCorruption'), clearNormalDebuffs: call('clearNormalDebuffs'),
    applyDebugLoadout: call('applyDebugLoadout'), companionsWelcome: (x) => { s.calls.push('companionsWelcome'); s.settle = x; return 3; }, lewdAllyWelcome: (went, settle, inv, t) => { s.calls.push(`lewdAllyWelcome(${went.join()},${t})`); return 5; },
    campBanter: call('campBanter'), heroLevelInfo: () => ({ can: Boolean(s.canLevel) })
  });
  return Object.assign(s, api, { exploration, combat });
}
/** 順番どおりに並んでいるか（間に、ほかのものがあってもよい） */
const inOrder = (calls, want) => { let i = -1; for (const w of want) { const j = calls.indexOf(w, i + 1); assert.ok(j > i, `順番：${w} が、${want[want.indexOf(w) - 1] ?? 'はじめ'} のあとに無い\n  ${calls.join(' → ')}`); i = j; } };

// 1. 入る：その冒険だけの記録は最初から。残るもの（図鑑・雪辱ポイントなど）は、そのまま
{
  const s = setup();
  const { persistent: p, currentRun: old } = s.save;
  Object.assign(old, { floor: 9, gold: 500, kills: 12, yielded: 3, yieldBacked: 2, yieldBackedTotal: 4, yieldHinted: true, runSkills: { a: 1 }, runSkillOffer: ['a'], runSkillOfferTitle: 'x', skillSlots: ['a'], skillCd: { a: 2 }, skillTaken: { a: 1 }, pirateCargo: [1], detour: {}, temptMemory: { a: 1 }, relics: ['r'], pursuer: {} });
  Object.assign(p, { rp: 34, enemyLevels: { thiefChan: 99 }, dreamEnemyLevels: { jitoMaid: 12 }, equipment: { armor: { id: 'x' } }, fall: 80 });
  p.consumables = {};
  s.enterStage('meadow');
  const run = s.save.currentRun;
  assert.notEqual(run, old, '冒険の記録は、新品に取り替える（前の冒険の演出が遅れて届いても、古いほうに書かれるだけ）');
  assert.deepEqual([run.stageId, p.lastStageId, run.floor, run.gold, run.kills], ['meadow', 'meadow', 1, 0, 0]);
  assert.deepEqual([run.yielded, run.yieldBacked, run.yieldBackedTotal, run.yieldHinted], [0, 0, 0, false]);
  assert.deepEqual([run.runSkills, run.runSkillOffer, run.runSkillOfferTitle, run.skillSlots, run.skillCd, run.skillTaken, run.pirateCargo, run.detour, run.temptMemory, run.relics, run.pursuer], [{}, null, null, [], {}, {}, [], null, {}, [], null]);
  assert.deepEqual([p.rp, p.enemyLevels, 'dreamEnemyLevels' in p, p.equipment.armor], [34, { jitoMaid: 12 }, false, null], '夢で決まった敵のレベルから始まる');
  assert.ok(run.webStart && run.heroWebStart && Number.isInteger(run.seed), '帰ったときに見せる、進みの始まり');
  assert.deepEqual([run.hero.hp, run.hero.mp], [run.hero.maxHp, run.hero.maxMp]);
  assert.equal(run.entryHero.level, run.hero.level);
  for (const [id, n] of Object.entries(refillTargets(p, B))) assert.equal(p.consumables[id], n, `出かける前の補充：${id}`);
  assert.match(s.log[0], /^出かける前に補充した/);
  inOrder(s.calls, ['bgm(meadow)', 'applyBaseStats', 'applyDebugLoadout', 'companionsStartRun', 'lewdAllyStartRun', 'startFloor(1)', 'clearNormalDebuffs', 'grantEntrySkill', 'offers.showNext']);
}

// 2. 冒険から戻る：幕 → 片づけ → 精算 → 拠点 → 出迎え → 進みの全体図
{
  const s = setup();
  s.enterStage('dungeon');
  s.calls.length = 0; s.log.length = 0; s.endTitle = '撤退'; s.canLevel = true;
  // 全体図の画面は、ここでは作らない：回想の最中（sandboxBackup）と同じ扱いにして、別に見る
  Object.defineProperty(s.save, 'sandboxBackup', { value: '{}', configurable: true, enumerable: false });
  s.showBaseCamp();
  inOrder(s.calls, ['se(irisOpen)', 'playIris', 'leaveTitle', 'bgm(null)', 'climax.reset', 'clearRunFx', 'baseReset', 'boundCharm.clear', 'setMuffle(0)', 'refreshCorruption', 'lewdAllySettle', 'companionsSettle', 'refreshBaseHero', 'startBase(camp,false)', 'clearNormalDebuffs', 'companionsWelcome', 'lewdAllyWelcome(,3)', 'campBanter(5.6)', 'dock.dirty']);
  assert.ok(!s.calls.includes('timeMode.leave') && !s.calls.includes('clearRecapFx') && s.endTitle === '撤退', '回想の最中は、全体図を出さない（見出しも、使わない）');
  assert.ok(s.log[0].includes('もう一度の門') && s.log[1].startsWith('吸われたレベルを戻せる'));
}

// 3. 精算が先に決まっているとき（負けた・撤退・クリア）：それを使い、2 回めはしない
{
  const s = setup();
  s.exploration.base = true;
  s.combat.pendingSettle = { lewdWent: ['maidAlly'], settle: { lost: ['priest'], went: ['priest'] } };
  s.showBaseCamp();
  assert.deepEqual(s.settle, { lost: ['priest'], went: ['priest'] });
  assert.ok(s.calls.includes('lewdAllyWelcome(maidAlly,3)') && !s.calls.includes('companionsSettle') && !s.calls.includes('lewdAllySettle'));
  assert.equal(s.combat.pendingSettle, null);
  assert.ok(!s.calls.includes('playIris'), '拠点から拠点へは、幕を下ろさない');
  assert.match(s.log[0], /^夢の入り口：左に雪辱/, 'まだ、どこにも入っていない');
}

// 4. 題名から（幕なし）・面影の間へ（出迎えなし・魔法陣のとなりに着く）
{
  const s = setup();
  s.title = true;
  s.showBaseCamp({ room: 'gallery' });
  assert.equal(s.title, false);
  assert.ok(!s.calls.includes('playIris') && s.calls.includes('startBase(gallery,true)'));
  assert.ok(!s.calls.some((x) => /Welcome|campBanter/.test(x)) && s.log.length === 0);
}
console.log('stage flow: ok');
process.exit(0);
