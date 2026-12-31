// File: tools/test-loss-ledger.mjs
// 2026-12-04：奪われたものの台帳（battle/combatLossLedger.js）→ 負けたときの回想の 2 枚目（ui/defeatRecapView.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { Exploration } from '../src/dungeon/exploration.js';

const save = createBasicHeroSave();
Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
save.persistent.rp = 1000;
const exp = new Exploration(B, save);
exp.arena = { enemies: [] };
exp.startFloor(1);
exp.arena = null;
exp.map.isVisible = () => true;
exp.units = exp.units.filter((u) => u.kind === 'hero');
const c = exp.combat;
c.on('later', ({ fn }) => fn());
const hero = exp.hero;
const a = exp.spawnEnemy('kissDevil', ...Object.values(exp.freeNear(hero.tx + 1, hero.ty)), 20);
const b = exp.spawnEnemy('peachGal', ...Object.values(exp.freeNear(hero.tx - 1, hero.ty)), 20);
assert.ok(a && b);

assert.equal(c.ledgerSummary(), null, 'はじめは、何も奪われていない');
// 経験値：吸った子ごと
c.gainDrainExperience(a, 900);
c.gainDrainExperience(b, 300);
c.gainDrainExperience(b, 50, { shared: true });   // 分けてもらった分は数えない
// 能力：吸った子と合計
c.harvestTake(b, 'mana', null, 20, { quiet: true });
c.ledgerStat('口の耐性', 5, '', b);
// 弱さ：この冒険で深まった分
c.gainWeakness('mouth', 7, { quiet: true });
// 果てさせた子
c.bound = { binders: [{ unit: a }, { unit: b }] };
c.ledgerClimax(c.bound.binders.map((x) => x.unit));
c.bound = null;
// こぼれを拾われた：スキル
c.ledgerItem(a, '「テストのスキル」');

const L = c.ledgerSummary();
assert.equal(L.girls[0].id, 'kissDevil', '多い順');
assert.equal(L.girls[0].exp, 900);
assert.equal(L.girls[1].exp, 300, '分けてもらった分は数えない');
assert.equal(L.total, 1200);
assert.ok(Math.abs(L.girls[0].share - 0.75) < 1e-9);
assert.equal(L.girls[0].climaxes, 1);
assert.equal(L.girls[1].climaxes, 1);
assert.deepEqual(L.girls[0].items, ['「テストのスキル」']);
assert.ok(L.girls[1].stats.some((x) => /魔力/.test(x.label) && x.amt === 20), '吸った子の分');
assert.ok(L.stats.some((x) => x.label === '口の耐性' && x.amt === 5), '合計');
assert.ok(!L.stats.some((x) => /魔力/.test(x.label)), '魔力は、拠点でただで戻るので、「失ったもの」の合計には入れない');
assert.ok(L.weak.some((x) => x.id === 'mouth' && x.pct >= 7), '刻まれた弱さ');

// 負けた：回想に渡る
let info = null;
c.on('defeatRecap', (x) => { info = x; });
c.defeated = { raceId: 'kissDevil', skillId: 'kissHug', attr: 'mouth', name: a.name };
c.finalizeDefeat();
assert.ok(info?.ledger?.girls?.length === 2, '回想の 2 枚目に、台帳が渡る');
console.log('loss ledger: ok');
