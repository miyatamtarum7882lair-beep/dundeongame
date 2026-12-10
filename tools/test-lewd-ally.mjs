// File: tools/test-lewd-ally.mjs
// 2026-12-10：エロ味方（battle/combatLewdAlly.js・data/lewdAllies.js・docs/lewd-allies.md）
//   いなくなった仲間の場所に現れる（仲間がそろっていれば出ない）・連れていくとついてくる・女の子に狙われない・生殺し・
//   その子の誘い（お世話・胸・マッサージ）と印・ギャルの感度の魔法・メイドの「帰りましょう」・
//   敵の女の子とのこすり合わせ（強くなる・攻撃でやめさせられる）・なかよしの子との組み合わせ技・ウェブ・拠点の浸食
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import {
  LEWD_ALLY_IDS, LEWD_ALLIES, LEWD_WEBS, ALLY_AFFINITY, ALLY_OF, INVASION,
  lewdAllyAvailable, availableLewdAllies, lewdAllyState, lewdWebAdd, lewdWebFx, lewdWebOpen, invasionOf
} from '../src/data/lewdAllies.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { motionsFor } from '../src/data/motions.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { spriteEntry } from './sprite-prompts.mjs';

const FULL = 3 + 5 + 8 + 12;
const loseAll = (p) => { for (const b of Object.keys(ALLY_OF)) p.companions[b] = { ...(p.companions[b] ?? {}), lost: true, join: false }; };
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

function setup(id = 'maidAlly', { join = true, stageId = 'district' } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  loseAll(save.persistent);
  const st = lewdAllyState(save.persistent, id);
  st.met = true;
  st.join = join;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.lewdAllyStartRun();
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  c.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const se = [];
  c.on('se', (p) => se.push(p.id));
  const names = [];
  c.on('skillName', (p) => names.push(p.key));
  const a = c.lewdRun(id) ? c.lewdAllySpawn(id, s.x + 1, s.y) : null;
  return { save, exp, c, hero: exp.hero, run: save.currentRun, s: c.lewdRun(id), se, names, a, at: s, id };
}

// ---- 現れる条件：対になる仲間がいなくなった（そろっているときは出ない） ----
{
  const p = createDefaultSave().persistent;
  assert.deepEqual(availableLewdAllies(p), [], 'はじめは、だれもいない');
  p.companions.mage.lost = true;
  assert.deepEqual(availableLewdAllies(p), ['gyaruAlly'], '魔法使いちゃんの場所に、ギャルちゃん');
  assert.equal(lewdAllyAvailable(p, 'maidAlly'), false);
  loseAll(p);
  assert.deepEqual(availableLewdAllies(p), LEWD_ALLY_IDS);
  for (const id of LEWD_ALLY_IDS) assert.equal(ALLY_OF[LEWD_ALLIES[id].base], id);
}
// ---- 拠点：いなくなった仲間のテントの前に立つ ----
{
  const save = createDefaultSave();
  const exp = new Exploration(B, save);
  exp.startBase('camp');
  assert.ok(!exp.units.some((u) => u.kind === 'buddy' && LEWD_ALLIES[u.speciesId]), '仲間がそろっているうちは、いない');
  save.persistent.companions.priest.lost = true;
  exp.startBase('camp');
  const u = exp.units.find((x) => x.kind === 'buddy' && x.speciesId === 'maidAlly');
  assert.ok(u, '僧侶ちゃんの場所に、メイドちゃん');
  const m = exp.units.find((x) => x.prop?.kind === 'memento' && x.prop.id === 'priest');
  assert.ok(m && Math.max(Math.abs(m.tx - u.tx), Math.abs(m.ty - u.ty)) <= 2, '残していった物のそば');
  assert.ok(!exp.units.some((x) => x.speciesId === 'gyaruAlly'), 'ほかの子は、まだ');
  assert.equal(exp.combat.theme(u).main, LEWD_ALLIES.maidAlly.ring);
}
// ---- 連れていく：ついてくる・階に出る・冒険の終わり ----
{
  assert.equal(setup('maidAlly', { join: false }).s, null, '置いていけば、ついてこない');
  const t = setup('chinaAlly');
  assert.ok(t.s, '連れていくと、ついてくる');
  assert.equal(lewdAllyState(t.save.persistent, 'chinaAlly').runs, 1);
  const exp = new Exploration(B, t.save);
  exp.startFloor(1);
  const a = exp.units.find((u) => u.adv?.lewdAlly === 'chinaAlly');
  assert.ok(a, '階に出る');
  assert.equal(exp.combat.adventurerPrey(a), false, 'あちら側なので、狙われない');
  assert.deepEqual(exp.combat.lewdAllySettle(), ['chinaAlly']);
  assert.deepEqual(t.save.currentRun.lewdAllies, {});
}
// ---- 胸を当てる：我慢が削れる（吸わない）・自分では果てさせない ----
{
  const t = setup('gyaruAlly');
  const exp0 = t.c.hs.exp;
  t.s.t = 99; t.s.signT = 0; t.s.magicT = 0; t.s.rubCd = 99;
  withRandom(0.99, () => t.c.lewdAllyTurn(t.a));
  assert.ok(t.c.hs.mp < 800, '我慢が削れた');
  assert.equal(t.c.hs.exp, exp0, '経験値は吸わない');
  assert.ok(t.se.includes('muchiPress'));
  t.c.hs.mp = 5;
  for (let i = 0; i < 6; i++) { t.s.t = 99; t.s.signT = 0; t.s.magicT = 0; withRandom(0.99, () => t.c.lewdAllyTurn(t.a)); }
  assert.ok(t.c.hs.mp >= 1 && !t.c.climax.isClimax(), '生殺し');
}
// ---- その子の誘い：受けると我慢が戻り、印が重なる（吸われる量・振りほどき） ----
for (const id of LEWD_ALLY_IDS) {
  const t = setup(id);
  t.c.hs.mp = 400;
  const m0 = t.c.lewdDrainMul();
  t.s.t = 99; t.s.signT = 99; t.s.magicT = 0; t.s.rubCd = 99;
  t.c.lewdAllyTurn(t.a);
  assert.ok(t.c.choice, `${id}：誘いの選択肢が出る`);
  assert.ok(t.c.choice.info.notes?.accept, '説明がある');
  t.c.resolveChoice('accept');
  assert.equal(t.c.choice, null);
  const st = t.c.lewdStacks();
  assert.ok(st[LEWD_ALLIES[id].sign.stack] >= 1, `${id}：印が重なる`);
  assert.ok(t.c.hs.mp > 400, '我慢が少し戻る');
  assert.ok(t.c.lewdDrainMul() > m0, '吸われる量が増える');
  assert.ok(lewdAllyState(t.save.persistent, id).teases >= 1);
  if (id === 'chinaAlly') assert.ok(t.c.lewdEscapeAdd() >= 1, 'ほぐれ：振りほどきにくい');
}
// ---- 断る：女の子の記録には入らない。チャイナは、からかう ----
{
  const t = setup('chinaAlly');
  t.s.t = 99; t.s.signT = 99; t.s.rubCd = 99;
  t.c.lewdAllyTurn(t.a);
  const mp0 = t.c.hs.mp;
  t.c.resolveChoice('resist');
  assert.equal(t.c.lewdStacks().relax, 0);
  assert.ok(t.c.hs.mp < mp0, 'からかわれて、我慢が削れる');
}
// ---- ギャル：感度の魔法（勝手に敏感・耳が弱い） ----
{
  const t = setup('gyaruAlly');
  lewdAllyState(t.save.persistent, 'gyaruAlly').web.pts.sense = 3 + 5;   // 2 段目：耳が弱い
  t.s.magicT = 99; t.s.t = 0; t.s.rubCd = 99;
  t.c.lewdAllyTurn(t.a);
  assert.ok(t.c.lewdStacks().sense >= 1, '敏感が重なる');
  assert.ok(t.se.includes('temptPrelude'));
}
// ---- メイド：「帰りましょう」（受けると拠点へ） ----
{
  const t = setup('maidAlly');
  lewdAllyState(t.save.persistent, 'maidAlly').web.pts.doting = 3 + 5;
  assert.ok(lewdWebFx(t.save.persistent, 'maidAlly', B).homeAsk);
  t.c.lewdStacks().doting = 3;
  let back = 0;
  t.exp.retreatToBase = () => { back += 1; };
  assert.ok(withRandom(0, () => t.c.lewdHomeAsk(t.a)), '帰りましょう、と聞いてくる');
  t.c.resolveChoice('accept');
  assert.equal(back, 1, '冒険をやめて、帰る');
}
// ---- こすり合わせ：敵の子が強くなる・見ていると我慢が削れる・攻撃でやめさせられる ----
{
  const t = setup('maidAlly', { stageId: 'dungeon' });
  const g = t.exp.spawnEnemy('peachGal', t.a.tx + 1, t.a.ty, 30);
  const lv0 = g.level;
  t.s.t = 99; t.s.signT = 0;
  withRandom(0, () => t.c.lewdAllyTurn(t.a));
  assert.ok(g.allyRub, 'こすり合わせが始まる');
  assert.ok(t.names.includes('allyRub'), '特別な札');
  assert.ok(t.a.adv.rubbing);
  const mp0 = t.c.hs.mp;
  t.c.lewdAllyTurn(t.a);
  assert.ok(g.level > lv0, 'その子が強くなる');
  assert.ok(t.c.hs.mp < mp0, '見せつけられて、我慢が削れる');
  t.c.bonds.interrupt(g);
  assert.equal(g.allyRub, null, '攻撃で、やめさせられる');
  assert.equal(t.s.rub, null);
  assert.equal(t.a.adv.rubbing, false);
  // 最後まで：大きく強くなる
  t.s.rubCd = 0; t.s.t = 99; t.s.signT = 0;
  withRandom(0, () => t.c.lewdAllyTurn(t.a));
  assert.ok(g.allyRub);
  const lv1 = g.level;
  for (let i = 0; i < 8 && t.s.rub; i++) t.c.lewdAllyTurn(t.a);
  assert.equal(t.s.rub, null);
  assert.equal(g.allyBlessed, 'maidAlly');
  assert.ok(g.level >= lv1 + B.lewdAllies.rub.doneLevels, '完遂：大きく強くなる');
  assert.ok(t.names.includes('allyRubDone'));
}
// ---- なかよしの子との、組み合わせ技（捕まる） ----
{
  const t = setup('gyaruAlly', { stageId: 'district' });
  const aff = ALLY_AFFINITY.gyaruAlly.district;
  const g = t.exp.spawnEnemy(aff.girl, t.at.x - 1, t.at.y, 30);
  t.s.comboReady = true;
  t.c.lewdAllyTurn(t.a);
  assert.ok(t.c.bound, '組み合わせ技で、捕まる');
  assert.equal(t.c.bound.allyCombo?.name, aff.name);
  assert.ok(t.names.includes('allyCombo'));
  void g;
}
// ---- 捕まったとき：後ろから押さえる（1 回の拘束に 1 度） ----
{
  const t = setup('chinaAlly');
  const e = t.exp.spawnEnemy('kissDevil', t.at.x - 1, t.at.y, 30);
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  t.c.bound.escapeProgress = 10;
  t.c.lewdAllyTick();
  assert.ok(t.c.bound.escapeProgress < 10, 'もがいた分が抜ける');
  assert.equal(t.c.lewdStacks().relax, 1, 'ついでに、ほぐす');
  t.c.bound.escapeProgress = 10;
  t.c.lewdAllyTick();
  assert.equal(t.c.bound.escapeProgress, 10, '同じ拘束では 1 度だけ');
}
// ---- ウェブ：段が開く・中央・なかよしの枝 ----
for (const id of LEWD_ALLY_IDS) {
  const p = createDefaultSave().persistent;
  lewdAllyState(p, id);
  const W = LEWD_WEBS[id];
  assert.equal(W.branches.length, 3);
  assert.ok(W.branches.includes('rub'), 'どの子も、こすり合わせの枝');
  const got = lewdWebAdd(p, id, { rub: 3 }, B);
  assert.equal(got.length, 1);
  assert.ok(lewdWebFx(p, id, B).rubChance > 1);
  lewdWebAdd(p, id, Object.fromEntries(W.branches.map((b) => [b, FULL])), B);
  assert.equal(p.lewdAllies[id].web.core, true);
  assert.equal(lewdWebOpen(p, id, B).length, 13);
  assert.ok(lewdWebFx(p, id, B).rubBoost > 2, 'こすり合わせの強化が大きい');
}
// ---- 拠点の浸食：育つほど進む・冒険の始まりに効く・仲間が染まる ----
{
  const p = createDefaultSave().persistent;
  assert.equal(invasionOf(p, B).lv, 0);
  loseAll(p);
  for (const id of LEWD_ALLY_IDS) { const s = lewdAllyState(p, id); s.met = true; lewdWebAdd(p, id, Object.fromEntries(LEWD_WEBS[id].branches.map((b) => [b, FULL])), B); }
  assert.equal(invasionOf(p, B).lv, INVASION.length - 1, '育ちきると、野営地は彼女たちのもの');
  const t = setup('maidAlly');
  for (const id of LEWD_ALLY_IDS) { const s = lewdAllyState(t.save.persistent, id); s.met = true; lewdWebAdd(t.save.persistent, id, Object.fromEntries(LEWD_WEBS[id].branches.map((b) => [b, FULL])), B); }
  t.run.lewdInvasionDone = false;
  t.c.hs.mp = 800;
  const inv = t.c.lewdInvasionStart();
  assert.ok(inv && t.c.hs.mp < 800, '冒険の始まりの我慢が減る');
  assert.equal(t.c.lewdInvasionStart(), null, '1 回だけ');
}
// ---- 選択肢・一枚絵・ドット絵・SE ----
{
  for (const sk of ['allyCareAsk', 'allyBustAsk', 'allyMassageAsk', 'allyHomeAsk']) {
    assert.ok(SKILL_DEFS[sk]?.eventOnly, sk);
    assert.ok(B.temptation.choiceSkills.includes(sk), sk);
  }
  for (const id of LEWD_ALLY_IDS) {
    assert.deepEqual(charmAttrsOf(id), LEWD_ALLIES[id].charmAttrs.length ? charmAttrsOf(id) : []);
    assert.ok(charmAttrsOf(id).length === 3);
    assert.ok(motionsFor(id).includes('skinship') && motionsFor(id).includes('cast'));
    assert.equal(spriteEntry(id)?.kind, 'companion', 'ドット絵の依頼文が作れる');
    for (const [, a] of Object.entries(ALLY_AFFINITY[id])) assert.ok(ENEMIES_BY_ID[a.girl], a.girl);
  }
  for (const id of ['muchiPress', 'whisperPosho', 'squeezeHug', 'insultGiggle', 'pairStart', 'pairComplete', 'kissLayer', 'temptPrelude', 'girlClaim']) assert.ok(SE_TABLE[id], id);
}
console.log('lewd ally: ok');
