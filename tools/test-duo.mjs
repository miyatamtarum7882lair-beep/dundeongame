// 連携行動の段取り（battle/combatDuo.js・data/duoPlays.js）：気を引いて、その隙に。成功させられると永続デバフ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { DUO_PLAYS, duoPlayOf, DUO_MARKS } from '../src/data/duoPlays.js';
import { collectDebuffs } from '../src/ui/debuffPanel.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { ENEMIES } from '../src/data/enemies.js';
import { addFixtureGirls } from './testFixtures.mjs';
addFixtureGirls();   // 手の子・口の子をもう一人（仮の子だけでは組み合わせが足りない）

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}

// 部位の組み合わせ 15 通り、すべてに段取りがあり、永続デバフの名前はみな違う
{
  const attrs = ['mouth', 'bust', 'hip', 'foot', 'hand'];
  for (const x of attrs) for (const y of attrs) assert.ok(duoPlayOf(x, y), `${x}+${y}`);
  assert.equal(Object.keys(DUO_PLAYS).length, 15);
  assert.equal(new Set(Object.values(DUO_PLAYS).map((p) => p.mark.label)).size, 15);
  assert.equal(duoPlayOf('mouth', 'mouth').mark.label, '両耳疼き');
  for (const p of Object.values(DUO_PLAYS)) {
    assert.ok(/^[LS]+$/.test(p.order) && p.beats.length >= 2, p.name);
    assert.ok(p.beats.every((b) => ['lead', 'strike', 'both'].includes(b.who)), p.name);
  }
}

// 例 1：胸の子が揺らして気を引き、手の子が背後から抱きついて、手で吸う → 永続デバフ
{
  const t = setup();
  const bust = ENEMIES.find((e) => charmAttrsOf(e.id)[0] === 'bust' && !charmAttrsOf(e.id).includes('hand'));
  const hand = ENEMIES.find((e) => charmAttrsOf(e.id)[0] === 'hand' && !charmAttrsOf(e.id).includes('bust'));
  const hero = t.hero;
  hero.setDir(1, 0);
  const a = t.exp.spawnEnemy(bust.id, hero.tx + 1, hero.ty, 10);
  const b = t.exp.spawnEnemy(hand.id, hero.tx + 2, hero.ty, 10);
  a.bondAttrs = ['bust', 'hand'];
  const combo = t.c.comboOf(a, b);
  assert.equal(combo.kind, 'generic', `${bust.id} と ${hand.id} は汎用の組み合わせ`);
  {
    const mp0 = t.c.hs.mp;
    t.c.comboAttack(a, b);
    assert.ok(t.c.hs.mp < mp0, '吸われた');
    const st = t.save.persistent.debuffs.duoMarks.swayTrap;
    assert.equal(st, 1, '永続デバフ「揺れに釘付け」');
    assert.ok(t.logs.some((l) => l.kind === 'duoMarkUp'));
    const hand2 = [a, b].find((u) => u.speciesId === hand.id);
    assert.deepEqual([hand2.tx, hand2.ty], [hero.tx - 1, hero.ty], '手の子が背後へ回り込んだ');
    // 手の子・胸の子に吸われやすくなる
    assert.ok(t.c.duoAttrMul(hand2) > 1, 'その部位の子に吸われやすい');
    assert.ok(collectDebuffs(t.save.persistent, B).some((d) => d.id === 'duo:swayTrap' && d.label === '揺れに釘付け'), '欄に出る');
    // もう一度で 2 段
    t.c.bound = null;
    t.c.solo = null;
    t.c.comboAttack(a, b);
    assert.equal(t.save.persistent.debuffs.duoMarks.swayTrap, 2);
  }
}

// 例 2：口の子が二人なら、両耳から（左右に分かれる）→ 両耳疼き
{
  const t = setup();
  const mouths = ENEMIES.filter((e) => charmAttrsOf(e.id)[0] === 'mouth');
  const hero = t.hero;
  hero.setDir(0, 1);
  let done = false;
  for (let i = 0; i < mouths.length && !done; i++) {
    for (let j = i + 1; j < mouths.length && !done; j++) {
      const a = t.exp.spawnEnemy(mouths[i].id, hero.tx + 2, hero.ty, 10);
      const b = t.exp.spawnEnemy(mouths[j].id, hero.tx - 2, hero.ty, 10);
      if (t.c.comboOf(a, b).kind !== 'generic') { t.exp.removeUnit(a); t.exp.removeUnit(b); continue; }
      a.bondAttrs = ['mouth', 'mouth'];
      t.c.comboAttack(a, b);
      const xs = [a.tx, b.tx].sort((p, q) => p - q);
      assert.deepEqual([xs[0], xs[1], a.ty, b.ty], [hero.tx - 1, hero.tx + 1, hero.ty, hero.ty], '両耳（左右）に分かれた');
      assert.equal(t.save.persistent.debuffs.duoMarks.earAche, 1, '両耳疼き');
      done = true;
    }
  }
  assert.ok(done, '口の子の二人組が見つかる');
}

// 段は最大まで
{
  const t = setup();
  t.save.persistent.debuffs.duoMarks = { earAche: B.duo.maxStage };
  assert.equal(t.c.duoMarkUp(duoPlayOf('mouth', 'mouth')), B.duo.maxStage);
  assert.ok(DUO_MARKS.earAche.attrs.includes('mouth'));
}

console.log('duo plays: ok');
