// File: tools/test-hero-web-order.mjs
// 初期状態から最後の芯まで、同じ抽選と実際の戦闘・拠点操作で通して確かめる。
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { HERO_RANKS, HERO_RINGS, HERO_IDS, heroRing } from '../src/data/heroNodes.js';
import { heroLayout } from '../src/data/webLayout.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { heroNodePick, ownedHeroNodes } from '../src/battle/spill/common.js';
import { heroNodeOwned, heroOpenCount, heroWebView, loseHeroNode, regainHeroNode } from '../src/battle/heroWeb.js';
import { importSaveText, resetRun, flushSave } from '../src/core/storage.js';
import { readKeep, writeKeepText } from '../src/core/runKeep.js';
import { createBaseTools } from '../src/ui/baseTools.js';
import { drawMinimap } from '../src/ui/minimap.js';
import { HeroWebNotice } from '../src/ui/heroWebNotice.js';
import { GameClock } from '../src/core/timer.js';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
performance.now = () => 1000;
const setup = () => {
  const save = createDefaultSave(), exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  return { c, exp, save, run: save.currentRun, p: save.persistent };
};

assert.deepEqual(new Set(HERO_RINGS[1]), new Set(['manaCycle', 'finForm', 'itemUse']));
for (const id of ['cruelm0', 'cruelG0', 'mapReading', 'skillMemory']) assert.ok(HERO_RINGS[2].includes(id), id);
for (const ranks of Object.values(HERO_RANKS)) {
  for (let i = 1; i < ranks.length; i++) assert.ok(heroRing(ranks[i].id) >= heroRing(ranks[i - 1].id));
}
{
  const { c, exp, p, run, save } = setup();
  assert.equal(heroOpenCount(p), HERO_IDS.length);
  run.runSkills = { heal: 2, lunge: 1, barrier: 1, coolHead: 1 };
  run.skillSlots = ['heal', 'barrier'];
  const view = heroWebView(p, { run });
  const L = heroLayout(view.stars);
  assert.deepEqual(view.stars.map((s) => s.id), ['s:heal', 's:barrier']);
  assert.ok(L.byId['s:heal'].r > Math.max(...HERO_IDS.map((id) => L.byId[id].r)));
  for (let i = 0; i < 3; i++) {
    const id = heroNodePick(p, run);
    assert.ok(id.startsWith('s:'));
    assert.ok(c.closeHeroNode(id));
    assert.equal(heroOpenCount(p), HERO_IDS.length);
  }
  assert.deepEqual(run.runSkills, { lunge: 1, coolHead: 1 });
  const by = { name: 'テスト', speciesId: 'kissDevil' };
  for (let n = HERO_IDS.length; n > 0; n--) {
    const candidates = ownedHeroNodes(p, run);
    assert.equal(candidates.length, n);
    const id = heroNodePick(p, run);
    assert.equal(heroRing(id), Math.max(...candidates.map(heroRing)), id);
    assert.ok(c.closeHeroNode(id, { mode: 'absorb', by }));
    assert.equal(p.heroWebLost[id].by, by.name);
    assert.equal(heroOpenCount(p), n - 1);
  }
  assert.equal(heroNodePick(p, run), null);
  assert.equal(heroOpenCount(importSaveText(JSON.stringify(save)).persistent), 0, 'v20 の全喪失を保存できる');
  assert.equal(c.absorbHeroNode(by), false);
  assert.equal(c.drainDefeatWeb(null), 0);
  assert.equal(c.grantEntrySkill(), null);
  assert.ok(c.hs.maxMana > 0 && c.hs.maxMp > 0);
  c.manaTick();
  exp.startFloor(2);
  assert.equal(heroOpenCount(p), 0);
  resetRun(save);
  assert.equal(heroOpenCount(save.persistent), 0);
  p.rp = 123;
  p.heroReturnLevel = 7;
  const signals = [];
  c.on('heroWebRegain', (info) => signals.push(info));
  const base = createBaseTools({ B, save, exploration: exp, combat: c, refreshBaseHero() {}, audio: { playSE() {} }, floatLog: { push() {} } });
  assert.ok(base.heroLevelInfo().can);
  base.drinkLevelPotion();
  flushSave(save);
  assert.equal(heroOpenCount(p), HERO_IDS.length);
  assert.equal(p.rp, 123);
  assert.equal(p.heroReturnLevel, undefined);
  assert.equal(signals[0].ids.length, HERO_IDS.length);
  assert.equal(base.heroLevelInfo().can, false);
}

{
  const { c, p, run } = setup();
  run.runSkills = { heal: 1 };
  run.finGauge = c.finNeed();
  p.consumables.manaVial = 2;
  const prev = [...HERO_RINGS[1], ...HERO_RINGS[2]].map((id) => c.closeHeroNode(id));
  assert.ok(prev.every(Boolean));
  c.hs.mana = 0;
  c.manaTick();
  assert.equal(c.hs.mana, 0);
  assert.match(c.finBlocked(), /必殺の型/);
  assert.match(c.eco.useItem('manaVial').message, /道具の心得/);
  assert.equal(p.consumables.manaVial, 2);
  assert.match(c.heroBreath(), /深呼吸/);
  assert.equal(c.offerRunSkill(), null);
  assert.equal(run.runSkills.heal, 1);
  assert.equal(c.heroDefenseParts().find((v) => v.id === 'base').value, 0);
  // 地図描画の入口を通ったか、地形への最初のアクセスで判定する。
  const map = new Error('地図を描く');
  const draw = () => drawMinimap({}, { save: c.save, map: { get w() { throw map; } } }, B);
  assert.doesNotThrow(draw);
  for (const item of prev) c.restoreSpilledNode(item);
  assert.throws(draw, (e) => e === map);
  c.manaTick();
  assert.equal(c.hs.mana, B.mana.perTurn);
  assert.equal(c.finBlocked(), null);
  c.hs.mp = 1;
  assert.ok(c.eco.useItem('manaVial').ok);
  c.hs.mp = 1;
  c.hs.mana = c.hs.maxMana;
  assert.equal(c.heroBreath(), null);
  assert.ok(c.offerRunSkill().length);
  assert.equal(c.heroDefenseParts().find((v) => v.id === 'base').value, B.defense.base);
}

{
  // 演出を待たずに結果へ移る場合も、次の冒険に能力を持ち越さない。
  const { c, p } = setup();
  c.defeated = { raceId: null, name: 'テスト' };
  c.finalizeDefeat();
  assert.equal(heroOpenCount(p), 0);
}

{
  const { c, p, run } = setup();
  run.runSkills = { heal: 3 };
  let packets = 0;
  c.on('heroWebLoss', () => packets++);
  for (let i = B.giveUp.webDrain.defeatBeats; i; i--) c.drainDefeatWeb(null, i);
  assert.equal(packets, B.giveUp.webDrain.defeatBeats);
  assert.equal(ownedHeroNodes(p, run).length, 0);
  const q = createDefaultSave().persistent;
  const ranks = HERO_RANKS.defUp;
  const hi = loseHeroNode(q, ranks.at(-1).id, 'spill');
  const lo = loseHeroNode(q, ranks.at(-2).id, 'spill');
  assert.ok(regainHeroNode(q, hi));
  assert.equal(q.baseUpgrades.defUp, ranks.at(-3).value);
  assert.ok(regainHeroNode(q, lo));
  assert.equal(q.baseUpgrades.defUp, ranks.at(-1).value);
}

{
  const old = createDefaultSave();
  old.version = 19;
  old.currentRun.seed = 42;
  old.currentRun.entryHero = { level: B.battle.heroLevelMax, exp: 0 };
  Object.assign(old.persistent, { rp: 412, baseUpgrades: {}, rareSkills: {}, heroWebLap: { charmM0: 2 } });
  const save = importSaveText(JSON.stringify(old));
  writeKeepText(JSON.stringify({ ...old, floor: 2 }));
  for (const s of [save, readKeep(save).data]) {
    assert.equal(heroOpenCount(s.persistent), HERO_IDS.length);
    assert.equal(s.persistent.rp, 412);
    assert.equal(s.persistent.heroWebLap, undefined);
    loseHeroNode(s.persistent, 'manaCycle', 'absorb');
    const again = importSaveText(JSON.stringify(s));
    assert.equal(heroNodeOwned(again.persistent, 'manaCycle'), false);
  }
}

{
  const hud = new HeroWebNotice();
  const outside = HERO_RINGS.at(-1);
  hud.push(0, outside, 'absorb', true);
  assert.ok(hud.push(0.7, HERO_RINGS[1], 'absorb', true).core);
  assert.deepEqual(hud.card.ids.slice(0, 3), HERO_RINGS[1]);
  assert.equal(hud.card.ids.length, outside.length + 3);
  assert.equal(hud.card.life, B.heroWebFx.coreSec);
  // 技名の帯が出ているあいだは、帯の下へよける。帯が消えたら、なめらかに戻る（2026-12-31）
  const ys = [], noop = () => {}, g = new Proxy({ measureText: () => ({ width: 100 }), translate: (_x, y) => { ys.push(y); } }, { get: (o, k) => o[k] ?? noop, set: (o, k, v) => { o[k] = v; return true; } });
  const low = new HeroWebNotice(), ex = { map: { w: 10, h: 10 } };
  low.push(5, [HERO_RINGS.at(-1)[0]], 'absorb');
  const top = (t, under) => { ys.length = 0; low.draw(g, t, ex, 1, under); return ys[0]; };   // はじめの移動＝札の左上
  assert.equal(top(5.05, 174), 182, '帯の下');
  const mid = top(5.1, 0); assert.ok(mid < 182 && mid > 86, 'とびとびに動かない');
  let y = mid; for (let t = 5.15; t < 5.9; t += 0.05) y = top(t, 0);
  assert.ok(y < 90, '帯が無ければ、いつもの所');
  // 冒険中に覚えたスキルは、1 段ずつ失う：段が残っているあいだは、段の動きを出す（まだ使えるのに「失った」とは出さない。2026-12-31）
  const texts = [], pen = new Proxy({ measureText: () => ({ width: 100 }), fillText: (t) => { texts.push(t); } }, { get: (o, k) => o[k] ?? noop, set: (o, k, v) => { o[k] = v; return true; } });
  const said = (...times) => { const n = new HeroWebNotice(); times.forEach(([mode, ids, left], i) => n.push(5 + i * 0.2, ids, mode, false, left)); texts.length = 0; n.draw(pen, 5.6, ex, 1, 0); return texts.at(-1); };   // はじめの字は、しるし
  assert.equal(said(['absorb', ['s:whirl'], { 's:whirl': 1 }]), '旋風斬り　Lv2 → Lv1');
  assert.equal(said(['absorb', ['s:whirl'], { 's:whirl': 0 }]), '旋風斬りを失った');
  assert.equal(said(['spill', ['s:whirl'], { 's:whirl': 2 }], ['spill', ['s:whirl'], { 's:whirl': 1 }]), '旋風斬り　Lv3 → Lv1', '続けて 2 段');
  assert.equal(said(['spill', ['s:whirl'], { 's:whirl': 1 }], ['spill', ['s:whirl'], { 's:whirl': 0 }]), '旋風斬りがこぼれた', '最後の段まで');
  assert.equal(said(['regain', ['s:whirl'], { 's:whirl': 2 }]), '旋風斬り　Lv1 → Lv2');
  assert.equal(said(['regain', ['s:whirl'], { 's:whirl': 1 }]), '旋風斬りを取り戻した');
  assert.equal(said(['absorb', ['s:whirl', 's:whirl', 's:heal'], { 's:whirl': 1, 's:heal': 0 }]), '旋風斬り・癒しの祈り', '同じ名前を 2 回並べない');
  const clock = new GameClock();
  clock.tick(0);
  clock.slowFor(0.1, 0.5);
  clock.pause();
  assert.equal(clock.tick(100), 0);
  clock.resume();
  assert.equal(clock.tick(200), 0.05);
  assert.equal(clock.tick(300), 0.1);
}
console.log('勇者のウェブの順序・機能・全喪失・復元・移行 OK');
