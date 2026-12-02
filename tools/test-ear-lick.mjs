// File: tools/test-ear-lick.mjs
// 2026-12-02：生意気なネコメイドの遠隔耳舐め魔法（battle/girls/stage4/earLick.js）。リアルタイム。ずっと続き、途切れてもかけ直す
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { weakPct } from '../src/battle/weakness.js';

const K = GIRL_KITS.brattyMaid;
const L = B.girls.brattyMaid.kit.lick;

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const p = exp.freeNear(exp.hero.tx + 3, exp.hero.ty);
  const e = exp.spawnEnemy('brattyMaid', p.x, p.y, 20);
  return { exp, c: exp.combat, hero: exp.hero, e, save };
}
const run = (t, sec) => { for (let s = 0; s < sec - 1e-9; s += 0.1) K.realtime.call(t.c, 0.1); };
const toLick = (t) => run(t, L.recastSec + L.aimSec + 0.3);

assert.ok(charmAttrsOf('brattyMaid').includes('mouth'), 'チャームポイントに口');

// 詠唱 → なめる（彼女のいる側の耳）。時間で切れず、ずっと続く。耳とろけ・耳が弱い
{
  const t = setup();
  run(t, L.recastSec + 0.1);
  assert.equal(t.c.bmLick?.phase, 'aim', '詠唱（予告）から');
  run(t, L.aimSec + 0.1);
  assert.equal(t.c.bmLick?.phase, 'lick', '届いた：なめる');
  assert.equal(t.c.bmLick.side, t.e.tx > t.hero.tx ? 'R' : 'L', '彼女のいる側の耳');
  const mp0 = t.c.hs.mp;
  const w0 = weakPct(t.save.persistent, 'ear');
  run(t, 30);
  assert.equal(t.c.bmLick?.phase, 'lick', '30 秒たっても、なめ続ける');
  assert.ok(t.c.hs.mp < mp0, '我慢が削れる');
  assert.ok(t.c.meter('brattyMaid.ear') >= L.bothAt, '耳とろけがたまる');
  assert.ok(t.c.bmLick.both, '耳とろけが高いと、両耳');
  assert.ok(weakPct(t.save.persistent, 'ear') > w0, '永続デバフ「耳が弱い」');
}
// 詠唱のあいだに見えないところへ逃げると外れる。見えるところに戻ると、かけ直す
{
  const t = setup();
  run(t, L.recastSec + 0.1);
  const vis = t.c.exp.map.isVisible;
  t.c.exp.map.isVisible = (x, y) => !(x === t.e.tx && y === t.e.ty);
  run(t, L.aimSec + 0.2);
  assert.equal(t.c.bmLick, null, '外れた');
  t.c.exp.map.isVisible = vis;
  toLick(t);
  assert.equal(t.c.bmLick?.phase, 'lick', 'かけ直してくる');
}
// なめられているあいだは、遠くへ離れても・見えなくても続く。その階でなめられた時間だけ、攻撃力が下がる
{
  const t = setup();
  toLick(t);
  t.c.exp.map.isVisible = () => false;
  t.e.moveTo?.(t.e.tx + 20, t.e.ty);
  run(t, 20);
  assert.equal(t.c.bmLick?.phase, 'lick', '離れても・見えなくても、なめ続ける');
  const m = K.defendOther.call(t.c, t.e)?.mul ?? 1;
  assert.ok(m < 0.8, '力が抜ける（攻撃力が下がる）');
  run(t, 120);
  assert.ok(Math.abs((K.defendOther.call(t.c, t.e)?.mul ?? 1) - L.atkMin) < 1e-9, '下がるのは atkMin まで');
  t.save.currentRun.floor = (t.save.currentRun.floor ?? 1) + 1;
  assert.equal(K.defendOther.call(t.c, t.e), null, '次の階では戻る');
}
// 叩くと途切れる。recastSec 秒で、またかけ直す
{
  const t = setup();
  toLick(t);
  assert.equal(t.c.bmLick?.phase, 'lick');
  K.damaged.call(t.c, t.e, 1);
  assert.equal(t.c.bmLick, null, '叩くと途切れる');
  toLick(t);
  assert.equal(t.c.bmLick?.phase, 'lick', '途切れても、かけ直す');
}
// 耳とろけ 100：我慢が尽きると、耳だけで果てる（それまでは果てない）
{
  const t = setup();
  let scene = null;
  t.c.startSoloScene = (units, o) => { scene = { units, o }; };
  toLick(t);
  t.c.hs.mp = 0;
  run(t, 1);
  assert.equal(scene, null, '耳とろけが低いと、果てない');
  t.c.setMeter('brattyMaid.ear', 100);
  if (!t.c.bmLick) toLick(t);
  if (t.c.limitOn?.()) {   // 2026-12-02：限界のあいだは、絶頂ゲージが底まで来たときだけ
    t.c.hs.mp = t.c.hs.maxMp;
    run(t, 1);
    assert.equal(scene, null, '限界：絶頂ゲージが残っていれば、耳では果てない');
    t.c.setMeter('brattyMaid.ear', 100);
    if (!t.c.bmLick) toLick(t);
    t.c.hs.mp = t.c.limitFloor();
  }
  run(t, 1);
  assert.ok(scene && scene.units[0] === t.e, '耳イキ：その子のシーン');
}
// 拘束されているあいだは、始まらない
{
  const t = setup();
  t.c.bound = { binders: [] };
  run(t, L.recastSec + 0.2);
  assert.equal(t.c.bmLick ?? null, null, '拘束中は、詠唱しない');
  t.c.bound = null;
}
console.log('ear lick: ok');
