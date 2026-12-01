// File: tools/test-stage4-others.mjs
// 2026-12-01：メイド長・マスクのシスター・ラバースーツの人形・小生意気な天使（battle/girls/stage4/others.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { menuOf } from '../src/battle/girls/stage4/others.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { STAGE4_TABLE } from '../src/data/stage4Girls.js';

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
/** その部位の、メイド長の技 */
const hmSkillOf = (part) => STAGE4_TABLE.headMaid.skills.map((s) => s[0]).find((id) => SKILL_DEFS[id].attr === part && !['hmBig', 'hmCall', 'hmOrder', 'hmUlt', 'hmCenter'].includes(id));

// ---- メイド長：献立どおりに受けるとコースが進み、5 品でフルコース。よけると、おしかり（次は倍） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('headMaid', t.hero.tx + 1, t.hero.ty, 30);
  const m = menuOf(t.c);
  assert.equal(m.order.length, 5);
  const first = m.order[0];
  const before = K.headMaid.drainMul.call(t.c, e, hmSkillOf(first));
  K.headMaid.skillMissed.call(t.c, e);
  assert.ok(K.headMaid.drainMul.call(t.c, e, hmSkillOf(first)) >= before * 2 - 1e-9, 'よけると、次の 1 品が倍');
  for (const part of m.order) K.headMaid.skillHit.call(t.c, e, { skillId: hmSkillOf(part) });
  assert.equal(m.i, 5, '献立どおりに受けて、5 品そろった');
  const acts = [{ skillId: 'hmBig', weight: 1 }];
  K.headMaid.weights.call(t.c, e, acts, 1);
  assert.ok(acts[0].weight > 1, 'フルコースが来る');
  // 言いつけ：歩くと、おしかり
  K.headMaid.skillHit.call(t.c, e, { skillId: 'hmOrder' });
  m.scold = false;
  K.headMaid.heroStep.call(t.c);
  assert.ok(m.scold, '言いつけを破ると、おしかり');
}
// ---- マスクのシスター（2026-12-01 作り直し）：背を向けた彼女を見ていると「見てしまった罪」。お尻の懺悔で、罪の数だけこぼれる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('maskedNun', t.hero.tx + 2, t.hero.ty, 30);   // 主人公は右（彼女のほう）を向いている
  e.setDir(-1, 0);   // 彼女はこちらを向いている：罪にならない
  K.maskedNun.turnEnd.call(t.c);
  assert.equal(t.c.meter('maskedNun.sin'), 0, 'こちらを向いている彼女を見ても、罪にならない');
  e.setDir(1, 0);   // 背を向けた
  for (let i = 0; i < 4; i++) K.maskedNun.turnEnd.call(t.c);
  assert.ok(t.c.meter('maskedNun.sin') >= 4, '背を向けた彼女を見ていると、罪がたまる');
  t.hero.setDir(-1, 0);   // 目をそらす
  const s1 = t.c.meter('maskedNun.sin');
  K.maskedNun.turnEnd.call(t.c);
  assert.equal(t.c.meter('maskedNun.sin'), s1, '目をそらせば、増えない');
  const acts = [{ skillId: 'mnPunish', weight: 1 }];
  K.maskedNun.weights.call(t.c, e, acts, 1);
  assert.ok(acts[0].weight > 1, '罪がたまると、お尻の懺悔に来る');
  const n0 = t.c.spills().length;
  t.c.bound = { binders: [{ unit: e }] };   // 拘束中のつもり（こぼれは、拘束中だけ）
  K.maskedNun.bindStart.call(t.c, e, 'mnPunish');
  t.c.bound = null;
  assert.equal(t.c.meter('maskedNun.sin'), 0, 'お尻の懺悔で、罪は清められる');
  assert.ok(t.c.spills().length > n0, '罪の数だけ、こぼれた');
  // 背を向けて、お尻を見せる（その番は、それだけ）
  e.moveTo(t.hero.tx + 3, t.hero.ty);
  e.setDir(-1, 0);
  assert.ok(withRandom(0, () => K.maskedNun.act.call(t.c, e)), '背を向けて、お尻を揺らす');
}
// ---- 人形：再起動（一度だけ）・密着・同期 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('latexDoll', t.hero.tx + 1, t.hero.ty, 30);
  e.hp = 0;
  K.latexDoll.damaged.call(t.c, e, 999);
  assert.ok(e.hp > 0 && e.lxRebooted, '一度だけ、起き上がる');
  e.hp = 0;
  K.latexDoll.damaged.call(t.c, e, 999);
  assert.equal(e.hp, 0, '二度目は無い');
  e.hp = 100;
  K.latexDoll.bindEnd.call(t.c, e, { skillId: 'lxCling' }, 'escape');
  const mp0 = t.c.hs.mp;
  K.latexDoll.turnEnd.call(t.c);
  assert.ok(t.c.hs.mp < mp0, '拘束が解けても、密着して吸う');
}
// ---- 人形の同期（2026-12-01 作り直し）：人形は NPC 扱い。まわりの子が人形といちゃいちゃするたび、主人公に伝わる。まわりの子を倒すと、ほどける ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('latexDoll', t.hero.tx + 3, t.hero.ty, 30);
  const w0 = [{ skillId: 'lxSync', weight: 1 }];
  K.latexDoll.weights.call(t.c, e, w0);
  assert.equal(w0[0].weight, 0, 'まわりに子がいなければ、同期しない');
  const u = t.exp.spawnEnemy('tamer', e.tx + 1, e.ty + 1, 30) ?? t.exp.spawnEnemy('tamer', e.tx, e.ty + 1, 30);
  w0[0].weight = 1;
  K.latexDoll.weights.call(t.c, e, w0);
  assert.ok(w0[0].weight > 0, 'まわりに子がいれば、同期する');
  K.latexDoll.skillHit.call(t.c, e, { skillId: 'lxSync' });
  assert.ok(t.run.lxSync, '同期した');
  assert.equal(K.latexDoll.act.call(t.c, e), true, '人形は NPC 扱い：主人公を攻めない');
  assert.ok(t.c.senseThread()?.a === e, '主人公と人形が、糸でつながる');
  const mp0 = t.c.hs.mp;
  const ok = withRandom(0.9, () => t.c.girlOtherAct(u));
  assert.ok(ok, 'まわりの子は、人形といちゃいちゃする');
  assert.ok(t.c.hs.mp < mp0, 'いちゃいちゃの感覚が、主人公に伝わる（我慢が削れる）');
  t.c.exp.map.isVisible = () => false;
  K.latexDoll.turnEnd.call(t.c);
  assert.ok(t.run.lxSync, '見えなくなっても、ほどけない');
  // まわりの子を倒すと、ほどける
  u.hp = 0;
  t.exp.units = t.exp.units.filter((x) => x !== u);
  K.latexDoll.turnEnd.call(t.c);
  assert.equal(t.run.lxSync, null, 'まわりの子がいなくなって、ほどけた');
}
// ---- 天使：採点で減点。30 点以下で、ざこ認定 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('smugAngel', t.hero.tx + 1, t.hero.ty, 30);
  const other = t.exp.spawnEnemy('tamer', t.hero.tx + 6, t.hero.ty, 30);
  const m0 = K.smugAngel.drainMul.call(t.c, e);
  for (let i = 0; i < 7; i++) K.smugAngel.skillHit.call(t.c, e, { skillId: 'saScore' });
  assert.ok(K.smugAngel.drainMul.call(t.c, e) > m0, '点が低いほど吸う');
  assert.ok(t.run.saZako && other.lured, 'ざこ認定：みんなに居場所が知られる');
}
console.log('test-stage4-others: ok');
