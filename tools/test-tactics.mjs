// File: tools/test-tactics.mjs
// 2026-11-30：新しい手（battle/combatTactics.js）：抱えて運ぶ・鈴をつける・声真似・包囲／吐息の曇り
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.explored?.fill(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  if (!s) for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (exp.map.isWalkable(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const G = B.girlTactics;
const put = (t, id, dx, dy) => { const p = t.exp.freeNear(t.hero.tx + dx, t.hero.ty + dy) ?? { x: t.hero.tx + dx, y: t.hero.ty + dy }; return t.exp.spawnEnemy(id, p.x, p.y, 30); };

// ---- 抱えて運ぶ ----
{
  const t = setup();
  const e = put(t, 'bustSuccubus', 1, 0);
  const far = put(t, 'nekoMaid', -5, 0);
  const it = withRandom(0, () => t.c.tacticIntent(e, 1));
  assert.equal(it?.kind, 'carry', '予告：抱えて運ぶ');
  assert.equal(t.c.tacticAct(e, 1), null, '予告したターンは、まだ');
  t.exp.turnCount = (t.exp.turnCount ?? 0) + 1;
  const d0 = Math.max(Math.abs(t.hero.tx - far.tx), Math.abs(t.hero.ty - far.ty));
  t.c.tacticAct(e, 1);
  const d1 = Math.max(Math.abs(t.hero.tx - far.tx), Math.abs(t.hero.ty - far.ty));
  assert.ok(d1 < d0, `仲間の子のそばへ運ばれた（${d0} → ${d1}）`);
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) <= 1, '運んだ子は、そばについている');
  assert.ok(!G.carry.species.includes('nekoMaid'));
}
// ---- 鈴をつける ----
{
  const t = setup();
  const e = put(t, 'loveBunny', 2, 0);
  const far = put(t, 'kissDevil', -8, 0);
  const it = withRandom(0, () => t.c.tacticIntent(e, 2));
  assert.equal(it?.kind, 'bell', '予告：鈴をつける');
  t.c.tacticAct(e, 2);
  assert.ok(t.c.bellOn(), '鈴がついた');
  const ses = [];
  t.c.on('se', (x) => ses.push(x.id));
  const n = t.c.bellStep();
  assert.ok(n >= 1 && far.bellTurn === (t.exp.turnCount ?? 0), '歩くと鳴り、遠くの子が気づく');
  assert.ok(ses.includes('heroBell'));
  t.exp.turnCount = (t.exp.turnCount ?? 0) + G.bell.turns + 1;
  assert.ok(!t.c.bellOn(), 'ターンがたつと外れる');
}
// ---- 声真似 ----
{
  const t = setup();
  t.hero.setDir(0, 1);
  const e = put(t, 'kissDevil', 3, 0);
  const it = withRandom(0, () => t.c.tacticIntent(e, 3));
  assert.ok(it?.kind === 'idle' && it.feint === 'mimic', '予告は「様子見」のふり');
  const ses = [];
  t.c.on('se', (x) => ses.push(x));
  withRandom(0.1, () => t.c.tacticAct(e, 3));
  const m = t.save.currentRun.mimic;
  assert.ok(m && ses.some((x) => x.id === 'mimicCall' && (x.ear === 'L' || x.ear === 'R')), '声は、その耳からだけ');
  // 別の向きなら、何も起きない
  t.hero.setDir(-m.dx || 1, -m.dy);
  assert.equal(t.c.mimicFaced(), false);
  // 声のほうを向く：背中を取られる
  t.hero.setDir(m.dx, m.dy);
  assert.equal(t.c.mimicFaced(), true, '声のほうを向いた');
  const behind = { x: t.hero.tx - m.dx, y: t.hero.ty - m.dy };
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) <= 1, '背中のそばへ');
  assert.ok(e.pendingSkill?.category === 'bind', '次の番、拘束');
  void behind;
}
// ---- 包囲 ----
{
  const t = setup();
  assert.equal(t.c.surrounded(), false);
  const w0 = t.c.weakDrainMul('mouth');
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) t.exp.spawnEnemy('nekoMaid', t.hero.tx + dx, t.hero.ty + dy, 30);
  assert.equal(t.c.surroundCount(), 4);
  assert.ok(t.c.surrounded(), '4 人に囲まれると、包囲');
  assert.ok(t.c.weakDrainMul('mouth') > w0 * 1.2, '吸われる量が増える');
  const fx = [];
  t.c.on('fx', (x) => fx.push(x));
  assert.ok(t.c.surroundCheck());
  assert.ok(fx.some((x) => x.type === 'callout' && /包囲/.test(x.text)), '知らせる');
  t.c.bound = { binders: [] };
  assert.equal(t.c.surrounded(), false, '拘束中は数えない');
  t.c.bound = null;
}
// ---- 吐息の曇り ----
{
  const t = setup();
  const e = put(t, 'pinkBreathImp', 3, 0);
  const fx = [];
  t.c.on('fx', (x) => fx.push(x));
  t.c.shotHit(e, 'pinkBreathImp', { power: 1, size: 1 });
  assert.ok(fx.some((x) => x.type === 'breathFog'), '吐息の遠距離攻撃：画面が曇る');
}
console.log('test-tactics: ok');
