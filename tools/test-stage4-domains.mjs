// File: tools/test-stage4-domains.mjs
// 2026-12-01：蜜室とワープ（battle/combatDomain.js）と、それを使う 6 人（battle/girls/stage4/domainGirls.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const K = GIRL_KITS;

// ---- 床の一帯：置く・中にいるか・漂わない・持ち主が倒れると消える（9×9 の蜜室は、tools/test-girl-domains.mjs） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('clawFiend', t.hero.tx + 3, t.hero.ty, 30);
  const d = t.c.domainPlace(e, 'throne', { r: 2, turns: 5, label: '玉座' });
  assert.ok(d && t.c.heroDomain('throne'), '主人公は、玉座の前');
  assert.ok(t.c.domainSlow(t.hero.tx + 1, t.hero.ty), '玉座の前は、歩くと 2 ターン');
  const cx = d.cx;
  t.exp.turnCount += 1;
  t.c.sigTurn();
  assert.equal(t.c.terrain().find((x) => x.kind === 'domain').cx, cx, '蜜室は漂わない');
  t.c.domainOnKill(e);
  assert.equal(t.c.heroDomain('throne'), null, '持ち主が倒れると消える');
}
// ---- ワープ：予告 → 次のターン、その子の番に、その子の行動として飛ぶ（2026-12-01） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('tamer', t.hero.tx + 3, t.hero.ty, 30);
  const to = { x: e.tx - 1, y: e.ty };
  t.c.warpArm(e, to, { label: '呼び戻し', delay: 1 });
  assert.equal(t.c.warpAct(e), false, 'まだ飛ばない（予告）');
  t.exp.turnCount += 1;
  t.c.warpTurn();
  assert.ok(chebyshev(t.hero.tx, t.hero.ty, to.x, to.y) > 1, '番の始めには、飛ばない');
  const other = t.exp.spawnEnemy('milkMama', t.hero.tx - 2, t.hero.ty, 30);
  assert.equal(t.c.warpAct(other), false, 'ほかの子の番では、飛ばない');
  assert.equal(t.c.warpAct(e), true, 'その子の番に');
  assert.ok(chebyshev(t.hero.tx, t.hero.ty, to.x, to.y) <= 1, '予告のマスへ飛んだ');
  assert.equal(t.run.warp, null);
  // 予告した子が動けないまま時間が過ぎると、消える
  t.c.warpArm(e, to, { label: '呼び戻し', delay: 1 });
  t.exp.turnCount += 3;
  t.c.warpTurn();
  assert.equal(t.run.warp, null, '過ぎた予告は消える');
}
// ---- トレーナー：なつき度が満タンで、しつけ。ごほうびを拾うと捕まる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('tamer', t.hero.tx + 1, t.hero.ty, 30);
  for (let i = 0; i < 8; i++) K.tamer.skillHit.call(t.c, e, { skillId: 'tmPat' });
  assert.ok(t.c.meter('tamer.tame') < 100 && t.c.meter('tamer.tame') >= 40, 'しつけのあと、なつき度は少し下がる');
  K.tamer.skillHit.call(t.c, e, { skillId: 'tmTreat' });
  const pk = t.exp.pickups.find((p) => p.kind === 'treat');
  assert.ok(pk, 'ごほうびが置かれた');
  t.hero.moveTo(pk.x, pk.y);
  t.exp.checkPickup(pk.x, pk.y);
  assert.ok(t.c.bound || chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) > 2, 'ごほうびを拾うと、捕まる（隣にいれば）');
  assert.ok(K.tamer.drainMul.call(t.c, e, 'tmPat') > 1, '同じ技ほど効く（条件反射）');
}
// （秘書のサキュバスは、2026-12-03 に爆乳サキュバスへ作り直し：tools/test-big-bust.mjs）
// ---- ミルクのお姉さん（2026-12-02：バブ化に特化）：小さくして、バブ度をためる。ベビーサークルでは寝落ちしない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  K.milkMama.skillHit.call(t.c, e, { skillId: 'mmShrink' });
  assert.ok(t.c.shrunk(), '小さくなった');
  const b0 = t.c.meter('milkMama.baby');
  assert.ok(b0 > 0, 'バブ度がたまる');
  K.milkMama.skillHit.call(t.c, e, { skillId: 'mmBaby' });
  assert.ok(t.c.meter('milkMama.baby') - b0 >= 18, '小さいあいだは、たまりやすい（赤ちゃん言葉）');
  assert.equal(t.c.girlDomainOpen(e), null, '魔性になるまで、ベビーサークルは開けない');
  e.domainLearned = true;
  assert.ok(t.c.girlDomainOpen(e), '9×9 のベビーサークル');
  const d = t.c.heroDomain('cradle');
  assert.ok(d, 'ベビーサークルの中');
  for (let i = 0; i < 4; i++) { t.exp.lastWaitTurn = t.exp.turnCount; K.milkMama.domainTurn.call(t.c, e, d, true); }
  assert.ok(!t.c.conditions.has('charmed'), '休んでも、寝落ちしない');
  // あまえんぼ：吸う量が増える／よちよち：攻撃が弱い／バブ堕ち：ミルクのお時間
  t.c.setMeter('milkMama.baby', 40);
  assert.ok(K.milkMama.drainMul.call(t.c, e) > 1, 'あまえんぼ：吸われやすい');
  t.c.setMeter('milkMama.baby', 70);
  assert.ok(K.milkMama.defendOther.call(t.c, e)?.mul < 1, 'よちよち：攻撃が弱い');
  const acts = () => [{ skillId: 'mmBig', weight: 1 }];
  let a1 = acts(); K.milkMama.weights.call(t.c, e, a1); assert.equal(a1[0].weight, 0, 'バブ堕ちまでは、ミルクのお時間は来ない');
  t.c.setMeter('milkMama.baby', 95);
  K.milkMama.skillHit.call(t.c, e, { skillId: 'mmPat' });
  assert.equal(t.c.meter('milkMama.baby'), 100, 'バブ堕ち');
  a1 = acts(); K.milkMama.weights.call(t.c, e, a1); assert.ok(a1[0].weight > 1, 'バブ堕ち：ミルクのお時間が来る');
  K.milkMama.skillHit.call(t.c, e, { skillId: 'mmBig' });
  assert.ok(t.c.meter('milkMama.baby') < 60, 'ミルクのお時間のあと、少し戻る');
}
// ---- ドレインスライムの魔女（2026-12-01。前はステンドグラスの聖女）：よく唱え、技で育て、早咲きさせる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('glassSaint', t.hero.tx + 3, t.hero.ty, 30);
  assert.ok(t.c.drainSlimeCaster(e), '呪文の使い手');
  assert.ok(B.drainSlime.casterChance.glassSaint > B.drainSlime.chance, 'よく唱える');
  // 誘い（お腹なで）に乗ると、植えられる
  K.glassSaint.choice.call(t.c, e, 'gsAsk', 'accept');
  const sl = t.c.drainSlime();
  assert.ok(sl, '植えられた');
  const left0 = sl.left;
  K.glassSaint.skillHit.call(t.c, e, { skillId: 'gsDrip' });
  assert.ok(sl.left < left0, '技が当たると、育つ');
  const left1 = sl.left;
  K.glassSaint.skillHit.call(t.c, e, { skillId: 'gsLull' });
  assert.ok(sl.left < left1 - 3, '子守歌で、ぐんと育つ');
  assert.ok(K.glassSaint.drainMul.call(t.c, e) > 1, '自分のスライムが育っているあいだ、強く吸う');
  // 早咲き：残りが少ないと、その場で大噴出
  const w = [{ skillId: 'gsBig', weight: 1 }];
  K.glassSaint.weights.call(t.c, e, w);
  assert.equal(w[0].weight, 0, 'まだ早い');
  sl.left = 10;
  w[0].weight = 1;
  K.glassSaint.weights.call(t.c, e, w);
  assert.ok(w[0].weight > 0, '残りが少ないと、早咲きを狙う');
  K.glassSaint.skillHit.call(t.c, e, { skillId: 'gsBig' });
  assert.ok(t.c.drainSlime().burst, '早咲き：大噴出した');
  // 中央の技：咲いたあと、植え直す
  K.glassSaint.skillHit.call(t.c, e, { skillId: 'gsCenter' });
  assert.ok(t.c.drainSlime() && !t.c.drainSlime().burst, '植え直された');
}
// ---- パンストのお姉さん（2026-12-01 作り直し）：足置きで動けず、毎ターンこすられる・パンストの跡・伝線 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('hoseOnee', t.hero.tx + 1, t.hero.ty, 30);
  K.hoseOnee.skillHit.call(t.c, e, { skillId: 'hsRest' });
  assert.ok(t.c.conditions.has('charmed'), '顔に足を乗せられて、動けない');
  for (let i = 0; i < 3; i++) K.hoseOnee.turnEnd.call(t.c);
  assert.ok((e.hsSole ?? 0) >= 3, '毎ターン、こすられて、足の裏にくっつく');
  assert.ok(K.hoseOnee.drainMul.call(t.c, e, 'hsBig') > 1.5, '塗りこみは、くっついた数だけ強い');
  // パンストの跡：中を歩くと、足がもつれる（2026-12-29：蜜室は、こぼさせない・我慢も減らない）
  t.save.currentRun.footrest = null;
  K.hoseOnee.skillHit.call(t.c, e, { skillId: 'hsTrace' });
  assert.ok(t.c.heroDomain('sole'), 'パンストの跡の上');
  const s0 = e.hsSole, mp0 = t.c.hs.mp, n0 = t.c.spills().length;
  { const r = Math.random; Math.random = () => 0; try { K.hoseOnee.heroStep.call(t.c); } finally { Math.random = r; } }
  assert.ok(e.hsSole === s0 && t.c.hs.mp === mp0 && t.c.spills().length === n0, '跡の上を歩いても、こぼれない');
  assert.ok(t.c.conditions.has('footTamed'), '足がもつれる');
  // 伝線：HP が半分を切ると、本気
  const m0 = K.hoseOnee.drainMul.call(t.c, e, 'hsPoke');
  e.hp = Math.floor(e.maxHp * 0.4);
  K.hoseOnee.damaged.call(t.c, e, 1);
  assert.ok(e.hsRun && K.hoseOnee.drainMul.call(t.c, e, 'hsPoke') > m0, '伝線して、本気');
}
console.log('test-stage4-domains: ok');
