// File: tools/test-stage3-rest.mjs
// 2026-11-27：ひとりじめのお姉さん（5-11）・小さくする魔女（5-12）・黒い粘液の子（5-13）・くっつきバニー（5-14）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { hasMark, markStacks, addMark } from '../src/battle/defeatMarks.js';
import { pamperHealMul, dependOf } from '../src/battle/girls/stage3/pamperOnee.js';
import { heroSmall } from '../src/battle/girls/stage3/shrinkWitch.js';
import { absorbNode } from '../src/battle/girls/stage3/gooGirl.js';
import { clingOwner } from '../src/battle/girls/stage3/clingBunny.js';
import { HERO_WEB } from '../src/data/heroWeb.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';

function setup(save = createDefaultSave()) {
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 400, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- ひとりじめのお姉さん：癒やすほど依存。ほかの回復が効きにくい。見えないと寂しい ----
{
  const t = setup();
  const kit = GIRL_KITS.pamperOnee;
  const e = t.exp.spawnEnemy('pamperOnee', t.hero.tx + 1, t.hero.ty, 30);
  const mp0 = t.c.hs.mp;
  kit.skillHit.call(t.c, e, { skillId: 'pmpHeal' });
  assert.ok(t.c.hs.mp > mp0 && dependOf(t.c) > 0, '抱きしめて癒やす：我慢が戻り、依存が溜まる');
  t.c.setMeter('pamperOnee.depend', 100);
  assert.ok(Math.abs(pamperHealMul(t.c) - (1 - B.girls.pamperOnee.depend.healCutAtMax)) < 1e-9, 'ほかの回復は、半分');
  kit.realtime.call(t.c, 0.1);   // 会った
  t.exp.map.isVisible = (x, y) => !(x === e.tx && y === e.ty);
  const mp1 = t.c.hs.mp;
  for (let i = 0; i < 50; i++) kit.realtime.call(t.c, 0.2);
  assert.ok(t.c.hs.mp < mp1, '見えないと、寂しさで我慢が削れる');
}

// ---- 小さくする魔女：小さくなる・吸われやすい・負けの証 ----
{
  const t = setup();
  const kit = GIRL_KITS.shrinkWitch;
  const e = t.exp.spawnEnemy('shrinkWitch', t.hero.tx + 1, t.hero.ty, 30);
  const w0 = t.c.weakDrainMul('hip');
  kit.skillHit.call(t.c, e, { skillId: 'shrShrink' });
  assert.ok(heroSmall(t.c), '小さくなる');
  assert.ok(t.c.weakDrainMul('hip') > w0, '小さいあいだ、吸われやすい');
  t.c.startBound(e, 'shrBind', true, { answer: 'resist', drainMul: 1 });
  kit.climaxStart.call(t.c);
  assert.ok(hasMark(t.save.persistent, 'shrinkWitch'), '小さいまま果てると、負けの証');
}

// ---- 黒い粘液の子：吸い込む・吐き出す・階を移ると永久に ----
{
  const save = createDefaultSave();
  const t = setup(save);
  // 拠点の強化を上げて、ノードを開いた状態にする
  for (const zone of ['charm', 'cruel', 'tease']) {
    const n = HERO_WEB[zone]?.major?.[0];
    for (const [up, lv] of Object.entries(n?.ups ?? {})) save.persistent.baseUpgrades[up] = Math.max(save.persistent.baseUpgrades[up] ?? 0, lv);
  }
  const owned0 = ownedHeroNodes(save.persistent).length;
  assert.ok(owned0 > 0, '開いているノードがある');
  const kit = GIRL_KITS.gooGirl;
  const e = t.exp.spawnEnemy('gooGirl', t.hero.tx + 1, t.hero.ty, 30);
  assert.ok(absorbNode(t.c, e), '吸い込む');
  assert.equal(ownedHeroNodes(save.persistent).length, owned0 - 1, 'ノードが閉じる');
  withRandom(0, () => kit.damaged.call(t.c, e));
  assert.equal(e.gooNodes.length, 0, '叩くと、吐き出す');
  assert.ok(t.c.spills().some((s) => s.kind === 'node'), '床にこぼれる（踏めば戻る）');
  absorbNode(t.c, e);
  t.c.stage3FloorStart();
  assert.equal(markStacks(save.persistent, 'gooGirl'), 1, '取り戻せないまま階を移ると、負けの証');
  assert.equal(save.persistent.gooLost.length, 1, 'スキルウェブの画面に、黒い穴');
}

// ---- くっつきバニー：くっつく・攻撃が弱い・叩くと振りほどける ----
{
  const t = setup();
  const kit = GIRL_KITS.clingBunny;
  const e = t.exp.spawnEnemy('clingBunny', t.hero.tx + 1, t.hero.ty, 30);
  kit.skillHit.call(t.c, e, { skillId: 'clArm' });
  assert.equal(clingOwner(t.c), e, 'くっつく');
  assert.ok(kit.defendOther.call(t.c, e).mul < 1, '攻撃が弱い');
  const mp0 = t.c.hs.mp;
  kit.turnEnd.call(t.c);
  assert.ok(t.c.hs.mp < mp0, '絡めた指から、削れる');
  kit.damaged.call(t.c, e);
  assert.equal(clingOwner(t.c), null, '叩くと、我慢を払って振りほどく');
}

// ---- 縮みぐせ（負けの証）：冒険のはじめ 1 階のあいだ小さい ----
{
  const save = createDefaultSave();
  addMark(save.persistent, 'shrinkWitch');
  const t = setup(save);
  t.c.stage3FloorStart();
  assert.ok(heroSmall(t.c), '1 階は、小さいまま');
}

console.log('test-stage3-rest: ok');
