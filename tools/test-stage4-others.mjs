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
// ---- マスクのシスター：背中を向けると罪。懺悔室では背を向けさせられる。お仕置きで清められる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('maskedNun', t.hero.tx - 1, t.hero.ty, 30);   // 主人公は右を向いている：背中に彼女
  for (let i = 0; i < 4; i++) K.maskedNun.turnEnd.call(t.c);
  assert.ok(t.c.meter('maskedNun.sin') >= 4, '背中を向けていると、罪がたまる');
  const acts = [{ skillId: 'mnPunish', weight: 1 }];
  K.maskedNun.weights.call(t.c, e, acts, 1);
  assert.ok(acts[0].weight > 1, '罪がたまると、お仕置きに来る');
  K.maskedNun.bindStart.call(t.c, e, 'mnPunish');
  assert.equal(t.c.meter('maskedNun.sin'), 0, 'お仕置きで、罪は清められる');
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
  t.hero.setDir(-1, 0);
  K.latexDoll.skillHit.call(t.c, e, { skillId: 'lxSync' });
  assert.equal(t.hero.dir.dx, 1, '同期：彼女のほうを向かされる');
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
