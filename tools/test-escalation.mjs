// File: tools/test-escalation.mjs
// 2026-11-30：子ごとの技のテコ入れ（battle/combatEscalation.js・data/girlEscalation.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { GIRL_ESCALATION } from '../src/data/girlEscalation.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { escSkillNums } from '../src/battle/combatEscalation.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';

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
  const open = (x, y) => { for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 6; y < exp.map.h - 6 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if (open(x, y)) s = { x, y };
  if (!s) for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (exp.map.isWalkable(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const fx = [];
  exp.combat.on('fx', (f) => fx.push(f));
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, fx };
}
const put = (t, id, dx = 1, dy = 0) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const play = (t) => { for (let i = 0; i < 400 && t.c.director.busy(); i++) t.c.director.update(0.05); };
const xp = (c) => c.hs.level * 1e9 + c.hs.exp;

// ---- 表：全員の技が実在する ----
for (const [sid, g] of Object.entries(GIRL_ESCALATION)) {
  assert.ok(ENEMIES_BY_ID[sid], `${sid} がいる`);
  for (const id of Object.keys(g.rework ?? {})) assert.ok(SKILL_DEFS[id] && B.skills[id], `${sid} の ${id}`);
  assert.ok(g.t2?.fx?.length && g.t3?.fx?.length && g.t4?.fx?.length && g.t4.name, `${sid} の段 2〜4`);
}
// ---- 作り替え：三連キスは経験値も吸う。我慢は減る ----
{
  const n = escSkillNums(B, 'kissTriple');
  assert.ok(n.expRate > 0 && n.mpRate < B.skills.kissTriple.mpRate, '三連キス：経験値も吸う技に');
  assert.equal(escSkillNums(B, 'peachSwing'), B.skills.peachSwing, '作り替えない技は、そのまま');
}
// ---- 段 ----
{
  const t = setup();
  const e = put(t, 'kissDevil');
  assert.equal(t.c.escTier(e), 1, 'はじめは段 1');
}
// ---- 溜め：大技は溜める。溜めた技は、よけられない ----
{
  const t = setup();
  t.c.offerChoice = () => false;
  t.c.evadeChance = () => 1;   // ふつうなら必ずよける
  const e = put(t, 'kissBunny');
  const ch = t.c.escalateCharge(e, 'kbBig', SKILL_DEFS.kbBig, {});
  assert.ok(ch && ch.sec >= 1 && !ch.hissatsu, '大技は溜める');
  const mp0 = t.c.hs.mp;
  t.c.useSkill(e, 'kbBig', {});
  play(t);
  assert.ok(t.c.hs.mp < mp0, '溜めた大技は、よけられない');
  assert.ok(t.fx.some((f) => f.type === 'callout' && /溜め/.test(f.text)), '溜めの知らせ');
  // 段 4：必殺化
  t.c.escTier = () => 4;
  const h = t.c.escalateCharge(e, 'kbBig', SKILL_DEFS.kbBig, {});
  assert.ok(h.hissatsu && h.name === GIRL_ESCALATION.kissBunny.t4.name && h.sec > ch.sec, '段 4 の大技は必殺化');
  // 段 3：ふつうの技も、くじで育った技に
  t.c.escTier = () => 3;
  assert.ok(withRandom(0, () => t.c.escalateCharge(e, 'kbLick', SKILL_DEFS.kbLick, {}))?.t3, '段 3：育った技');
  assert.equal(withRandom(0.99, () => t.c.escalateCharge(e, 'kbLick', SKILL_DEFS.kbLick, {})), null);
  t.c.escTier = () => 1;
  assert.equal(withRandom(0, () => t.c.escalateCharge(e, 'kbLick', SKILL_DEFS.kbLick, {})), null, '段 1 は溜めない');
}
// ---- 封印・呼び寄せ・地形変え ----
{
  const t = setup();
  const e = put(t, 'jitoMaid');
  t.c.escOne(e, { kind: 'seal', turns: 2 }, null);
  assert.ok(t.c.heroSealed() > 0, '封印');
  const far = put(t, 'nekoMaid', 5, 0);
  const d0 = Math.max(Math.abs(far.tx - t.hero.tx), Math.abs(far.ty - t.hero.ty));
  t.c.escCall(e, 3, 3);
  const d1 = Math.max(Math.abs(far.tx - t.hero.tx), Math.abs(far.ty - t.hero.ty));
  assert.ok(d1 < d0, `呼び寄せ：寄ってくる（${d0} → ${d1}）`);
  t.c.escOne(e, { kind: 'terrain', terrain: 'slick', label: '掃除したての床' }, null);
  assert.ok(t.c.terrain().some((x) => x.kind === 'slick'), '地形変え');
}
// ---- 上書き：ノードが閉じて、階を移ると戻る ----
{
  const t = setup();
  const e = put(t, 'twinDevil');
  t.c.p.baseUpgrades = { ...(t.c.p.baseUpgrades ?? {}) };
  const before = ownedHeroNodes(t.c.p);
  if (before.length) {
    t.c.escOne(e, { kind: 'node' }, null);
    assert.equal(Object.keys(t.c.p.heroWebLost).length, 1);
    assert.equal(ownedHeroNodes(t.c.p).length, before.length - 1, 'ノードが閉じた');
    t.c.escalateFloorStart();
    assert.equal(ownedHeroNodes(t.c.p).length, before.length - 1, '階を移っても失ったまま');
  }
}
// ---- 約束：動けば削られ、守ればその子が強くなる ----
{
  const t = setup();
  const e = put(t, 'pleadBunny');
  t.c.escOne(e, { kind: 'promise' }, null);
  assert.ok(t.run.escPromise);
  t.exp.turnCount = (t.exp.turnCount ?? 0) + 1;
  t.c.escalateTurn();
  assert.ok(e.promiseBoost, '動かなかった：その子の次の技が強い');
  assert.ok(t.c.escalateMul(e, {}) > 1);
  t.c.escOne(e, { kind: 'promise' }, null);
  t.hero.moveTo(t.hero.tx, t.hero.ty + 1);
  const x0 = xp(t.c);
  const mp0 = t.c.hs.mp;
  t.exp.turnCount += 1;
  t.c.escalateTurn();
  assert.ok(t.c.hs.mp < mp0 && xp(t.c) < x0, '約束をやぶった：我慢と経験値');
}
// ---- 予約：時が来ると、隣に来て吸う。叩けば取り消し ----
{
  const t = setup();
  const e = put(t, 'bustOnee', 6, 0);
  t.c.escOne(e, { kind: 'reserve', turns: 2 }, null);
  t.exp.turnCount = (t.exp.turnCount ?? 0) + 1;
  t.c.escalateTurn();
  assert.ok(e.reserveAt != null, 'まだ');
  t.exp.turnCount += 1;
  const x0 = xp(t.c);
  t.c.escalateTurn();
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) <= 1, '隣へ来た');
  assert.ok(xp(t.c) < x0, '吸われた');
  t.c.escOne(e, { kind: 'reserve', turns: 2 }, null);
  t.c.escDamaged(e);
  assert.equal(e.reserveAt, null, '叩けば取り消し');
}
// ---- 写し取り・聖印・吸い溜め・指名・追い払い・感覚共有 ----
{
  const t = setup();
  const e = put(t, 'nekoMaid');
  t.run.lastHeroSkill = 'nope';
  t.c.escOne(e, { kind: 'copy' }, null);
  assert.ok(t.c.heroSealed() > 0, '写し取り：写すスキルが無ければ封印');
  const s = put(t, 'fallenSister', -1, 0);
  const x0 = xp(t.c);
  for (let i = 0; i < 3; i++) t.c.escOne(s, { kind: 'sigil', need: 3 }, null);
  assert.equal(t.run.escSigils, 0);
  assert.ok(t.c.conditions.has('charmed') || xp(t.c) < x0, '聖印 3 つで跪く');
  const b = put(t, 'bustSuccubus', 0, 1);
  const x1 = xp(t.c);
  for (let i = 0; i < 3; i++) t.c.escOne(b, { kind: 'jar', need: 3 }, null);
  assert.ok(xp(t.c) < x1 && (b.jar ?? 0) === 0, '吸い溜め：満ちると浴びせる');
  t.c.escOne(e, { kind: 'mark' }, null);
  assert.ok(t.c.escalateMul(s, {}) > 1, '指名の印：当てる子が強い');
  t.c.escalateAfterSkill({ e: s, def: SKILL_DEFS.sisterKneel, skillId: 'sisterKneel', ctx: {} });
  assert.equal(t.run.escMark.holder, s.id, '印が渡った');
  const p = put(t, 'pamperOnee', 0, -1);
  t.c.escOne(p, { kind: 'shoo' }, null);
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) > 1, '追い払われた');
  assert.ok(t.c.escalateMul(p, {}) > 1, 'ひとりじめ：強い');
  const cl = t.exp.spawnEnemy('clingBunny', t.hero.tx + 1, t.hero.ty + 1, 30);
  t.c.escOne(cl, { kind: 'share', turns: 4 }, null);
  const x2 = xp(t.c);
  t.c.escalateAfterSkill({ e: p, def: SKILL_DEFS.pmpThigh, skillId: 'pmpThigh', ctx: {} });
  assert.ok(xp(t.c) < x2, 'くっついて感覚共有：ほかの子の技でも経験値');
}
// ---- 全員の段 2〜4 の効果が、落ちずに動く ----
{
  for (const [sid, g] of Object.entries(GIRL_ESCALATION)) {
    const t = setup();
    put(t, 'nekoMaid', 4, 0);
    const e = put(t, sid);
    for (const L of [g.t2.fx, g.t3.fx, g.t4.fx]) t.c.escApply(e, L, 'test');
  }
}
console.log('test-escalation: ok');
