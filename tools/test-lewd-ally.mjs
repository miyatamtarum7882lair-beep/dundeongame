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
  LEWD_ALLY_IDS, LEWD_ALLIES, LEWD_WEBS, LEWD_TECHS, LEWD_GESTURES, TECH_BRANCH, ALLY_AFFINITY, ALLY_OF, INVASION, ALLY_COURSES,
  lewdAllyAvailable, availableLewdAllies, lewdAllyState, lewdWebAdd, lewdWebFx, lewdWebOpen, invasionOf
} from '../src/data/lewdAllies.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { motionsFor } from '../src/data/motions.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { spriteEntry } from './sprite-prompts.mjs';

const FULL = 3 + 5 + 8 + 12 + 16;
const loseAll = (p) => { for (const b of Object.keys(ALLY_OF)) p.companions[b] = { ...(p.companions[b] ?? {}), lost: true, join: false }; };
/** 2026-12-12：魔性の子を n 人（恋人ねこちゃんが来る） */
const charmGirls = (p, n = B.lewdAllies.lover.appearAt) => { p.skillTrees ??= {}; for (const id of ['kissDevil', 'peachGal', 'thiefChan', 'jitoMaid', 'sweetOnee'].slice(0, n)) p.skillTrees[id] = { pts: {}, complete: true }; };
const TENT_IDS = Object.values(ALLY_OF);
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

function setup(id = 'maidAlly', { join = true, stageId = 'district' } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  loseAll(save.persistent);
  if (id === 'loverAlly') charmGirls(save.persistent);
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
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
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
  assert.deepEqual(availableLewdAllies(p, B), TENT_IDS, '恋人ねこちゃんは、仲間がいなくなっても来ない');
  for (const id of TENT_IDS) assert.equal(ALLY_OF[LEWD_ALLIES[id].base], id);
  charmGirls(p, B.lewdAllies.lover.appearAt - 1);
  assert.equal(lewdAllyAvailable(p, 'loverAlly', B), false, '魔性の子が足りない');
  charmGirls(p);
  assert.deepEqual(availableLewdAllies(p, B), LEWD_ALLY_IDS, '魔性の子が増えると、恋人ねこちゃんも');
  const q = createDefaultSave().persistent;
  charmGirls(q);
  assert.deepEqual(availableLewdAllies(q, B), ['loverAlly'], '仲間がそろっていても、恋人ねこちゃんは来る');
}
// ---- 拠点：いなくなった仲間の東屋の前に立つ ----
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
  assert.ok(m && (Math.max(Math.abs(m.tx - u.tx), Math.abs(m.ty - u.ty)) <= 2 || u.baseSpot !== 'home'), '残していった物のそば（2026-12-19：または、野営地のほかの場所）');
  assert.ok(exp.units.some((x) => x.prop?.kind === 'allyNook' && x.prop.id === 'maidAlly' && Math.max(Math.abs(m.tx - x.tx), Math.abs(m.ty - x.ty)) <= 2), 'その子の家具は、残していった物のそば');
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
  assert.ok(withRandom(0, () => t.c.maidHomeAsk(t.a)), '帰りましょう、と聞いてくる');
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
  assert.equal(W.branches.length, 4, '2026-12-11：4 本');
  for (const b of W.branches) assert.equal(W[b].length, 5, `${id}.${b}：5 段`);
  assert.ok(W.branches.includes(TECH_BRANCH[id]), '4 本目は、その子の技');
  assert.ok(W.branches.includes('rub'), 'どの子も、こすり合わせの枝');
  const got = lewdWebAdd(p, id, { rub: 3 }, B);
  assert.equal(got.length, 1);
  assert.ok(lewdWebFx(p, id, B).rubChance > 1);
  lewdWebAdd(p, id, Object.fromEntries(W.branches.map((b) => [b, FULL])), B);
  assert.equal(p.lewdAllies[id].web.core, true);
  assert.equal(lewdWebOpen(p, id, B).length, 21);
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

// ==== 2026-12-11 強化：子ごと ====
/** 誘いを出させて、答える */
const askAndAnswer = (t, answer) => { t.s.t = 99; t.s.signT = 99; t.s.magicT = 0; t.s.rubCd = 99; t.c.lewdAllyTurn(t.a); assert.ok(t.c.choice, '誘いが出る'); const info = t.c.choice.info; t.c.resolveChoice(answer); t.c.conditions.run.statuses.length = 0; return info; };
// ---- 誘いの段：受けるたびに次の段へ（3 人とも、最後の段まで） ----
for (const id of LEWD_ALLY_IDS) {
  const t = setup(id);
  const n = ALLY_COURSES[id].length;
  const names = [];
  for (let i = 0; i < n + 1; i++) {
    t.c.hs.mp = 400;
    t.exp.retreatToBase = () => {};
    const info = askAndAnswer(t, 'accept');
    names.push(info.notes.skill);
    t.c.choice && t.c.resolveChoice('resist');   // メイドの「帰りましょう」が続いて来たら、断る
  }
  ALLY_COURSES[id].forEach((c, i) => assert.ok(names[i].includes(c.name), `${id}：${i + 1} 段目「${c.name}」`));
  assert.ok(names[n].includes(ALLY_COURSES[id][n - 1].name), '最後の段のあとは、最後の段のまま');
  const max = (B.lewdAllies.sign.max ?? 5) + (lewdWebFx(t.save.persistent, id, B).stackMax ?? 0);
  assert.equal(t.c.lewdStacks()[LEWD_ALLIES[id].sign.stack], max, '最後の段で、印がいちばん上');
}
// ---- メイド：ひざまくらで女の子が寄ってくる・やきもちで上書きのお世話 ----
{
  const t = setup('maidAlly');
  t.s.step = 2;   // ひざまくら
  const g = t.exp.spawnEnemy('peachGal', t.at.x - 4, t.at.y, 30);
  const d0 = Math.abs(g.tx - t.hero.tx);
  askAndAnswer(t, 'accept');
  assert.ok(Math.abs(g.tx - t.hero.tx) < d0, 'ひざまくらのあいだに、女の子が寄ってくる');
  // やきもち：ほかの子の誘いに乗る → たまりきると、選べない上書きのお世話
  const doting0 = t.c.lewdStacks().doting;
  for (let i = 0; i < B.lewdAllies.sign.maid.jealousMax; i++) t.c.lewdOnEnemyChoice(g, 'accept');
  assert.ok(t.s.jealousPending, 'やきもちが、たまりきった');
  t.s.t = 0;
  t.c.lewdAllyTurn(t.a);
  assert.equal(t.s.jealous, 0, '上書きのお世話で、やきもちは消える');
  assert.ok(t.c.lewdStacks().doting > doting0, '甘やかされが重なる');
  assert.ok(t.names.includes('maidJealous'));
  // 帰りましょう：断るほど、次の誘い方が変わる（ウェブ無しでも、甘やかされがたまれば）
  t.c.lewdStacks().doting = B.lewdAllies.sign.maid.homeNeedBase;
  assert.ok(withRandom(0, () => t.c.maidHomeAsk(t.a)), 'ウェブ無しでも、甘やかされがたまれば聞いてくる');
  const intro1 = t.c.choice.info.choice.intro;
  t.c.resolveChoice('resist');
  assert.equal(t.s.homeRefused, 1);
  withRandom(0, () => t.c.maidHomeAsk(t.a));
  assert.ok(LEWD_ALLIES.maidAlly.lines.homeIntro2.includes(t.c.choice.info.choice.intro), '2 回目は、もっと甘く');
  void intro1;
}
// ---- ギャル：感度の魔法の段（全身びんかんで、吸われる量が上がる）・そそのかし ----
{
  const t = setup('gyaruAlly');
  t.c.lewdStacks().sense = B.lewdAllies.sign.gyaru.tiers[1];
  const m0 = t.c.lewdDrainMul();
  t.c.gyaruMagic(t.a, t.c.lewdFx('gyaruAlly'));
  assert.ok(t.c.gyaruHot(), '全身びんかん');
  assert.ok(t.c.lewdDrainMul() > m0 * 1.2, '吸われる量が大きく上がる');
  // 敵の子の誘い：説明に「受けちゃえ♡」・断るとすねて、次の胸が強い
  const g = t.exp.spawnEnemy('kissDevil', t.at.x - 1, t.at.y, 30);
  const info = { notes: { accept: 'A', resist: 'R' } };
  t.c.lewdChoiceOffered(g, info);
  assert.ok(info.notes.accept.includes('受けちゃえ'), '選択肢に、そそのかしが出る');
  t.c.lewdOnEnemyChoice(g, 'resist');
  assert.ok(t.s.pout > 0, '断ると、すねる');
  // 敏感が重なると、ウェブ無しでも耳なめ
  t.c.lewdStacks().sense = B.lewdAllies.sign.gyaru.lickAt;
  t.a.moveTo(t.at.x + 2, t.at.y);
  t.c.lewdWhisper(t.a, [], t.c.lewdFx('gyaruAlly'));
  assert.ok(t.se.includes('kissLayer'), '耳なめの魔法');
}
// ---- チャイナ：ツボ押しで振りほどきにくい・骨抜きで捕まるとあきらめに傾く・点穴・抜けたらからかう ----
{
  const t = setup('chinaAlly');
  t.s.step = 1;   // ツボ押し
  askAndAnswer(t, 'accept');
  assert.ok(t.c.chinaEscapeExtra() >= B.lewdAllies.sign.china.pointEscape, 'ツボ押し：振りほどく回数 +');
  t.s.step = 4;   // 骨抜き
  askAndAnswer(t, 'accept');
  assert.ok(t.save.currentRun.chinaBoneless);
  const e = t.exp.spawnEnemy('kissDevil', t.at.x - 1, t.at.y, 30);
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  const sur0 = t.c.bound.surrenderRate ?? 0;
  t.c.lewdAllyTick();
  assert.ok(t.c.bound.surrenderRate > sur0, '骨抜き：はじめから、あきらめに傾く');
  assert.equal(t.save.currentRun.chinaBoneless, false, '1 回だけ');
  t.c.bound.giveUp = true;
  const mp0 = t.c.hs.mp;
  t.c.escapeBound('escape');
  assert.ok(t.c.hs.mp < mp0 + B.bound.escapeRecoverMp, '抜けると、からかわれる');
  // 点穴
  const t2 = setup('chinaAlly');
  const g = t2.exp.spawnEnemy('peachGal', t2.at.x - 2, t2.at.y, 30);
  t2.s.t = 99; t2.s.signT = 0; t2.s.rubCd = 99;
  withRandom(0, () => t2.c.lewdAllyTurn(t2.a));
  assert.ok(t2.names.includes('chinaTenketsu'), '点穴');
  assert.ok(t2.c.conditions.has('pinned'), '動けない');
  void g;
}
// ---- ギャル × 胸の子：おっぱい比べ（強くなる量が多い） ----
{
  const t = setup('gyaruAlly', { stageId: 'dungeon' });
  const g = t.exp.spawnEnemy('plumpGal', t.a.tx + 1, t.a.ty, 30);
  t.s.rubCd = 0;
  t.c.lewdRubStart(t.a, t.s, g, t.c.lewdFx('gyaruAlly'));
  assert.equal(t.s.rub.look.verb, 'おっぱい比べ');
}
// ---- 台詞：3 人とも、使う場面の台詞がある ----
for (const id of LEWD_ALLY_IDS) {
  const L = LEWD_ALLIES[id].lines;
  for (const k of ['appear', 'greet', 'join', 'stay', 'floor', 'press', 'pressEdge', 'whisper', 'voice', 'compare', 'collude', 'boundJoin', 'heroClimax', 'idle', 'lowMp', 'afterRun', 'webGrow', 'stackMid', 'stackMax', 'enemyAccept', 'enemyResist', 'heroEscape', 'rubStart', 'rubPartner', 'rubDone', 'rubStop', 'comboCall', 'comboDone']) assert.ok(L[k]?.length, `${id}.${k}`);
  for (const c of ALLY_COURSES[id]) assert.ok(c.intro.length && c.accept.length && c.desc, `${id}：${c.name}`);
}
// ================= 2026-12-11 強化（2）：その子の技・深い台詞・ウェブの新しい効果 =================
import { fillLine } from '../src/battle/combatLewdAllyTech.js';
assert.equal(fillLine('{g}さま、{p}％', { g: 'A', p: 5 }), 'Aさま、5％');
for (const id of LEWD_ALLY_IDS) {
  assert.equal(LEWD_TECHS[id].length, 4, `${id}：技が 4 つ`);
  const L = LEWD_ALLIES[id].lines;
  for (const k of ['girlDown', 'girlDownBlessed', 'whisperDeep', 'voiceDeep', 'pressDeep', 'idleDeep', 'floorDeep', 'greetDeep']) assert.ok(L[k]?.length, `${id}.${k}`);
  for (const st of ['dungeon', 'meadow', 'district', 'mansion', 'brothel']) assert.ok(L.floorStage?.[st]?.length, `${id}：${st} の台詞`);
  for (const t of LEWD_TECHS[id]) {
    if (t.ask) { assert.ok(SKILL_DEFS[t.ask]?.eventOnly, t.ask); assert.ok(B.temptation.choiceSkills.includes(t.ask), t.ask); }
  }
}
for (const k of ['report', 'speakFor', 'speakForReply', 'speakForHero', 'teaIntro', 'teaAccept', 'teaResist', 'teaTimeout', 'teaGirl']) assert.ok(LEWD_ALLIES.maidAlly.lines[k]?.length, k);
for (const k of ['selfie', 'selfieShow', 'selfieReply', 'selfieHero', 'heartEye', 'heartEyeGirl', 'heartEyeHero', 'dareIntro', 'dareAccept', 'dareCheat', 'darePenalty', 'dareResist', 'dareTimeout']) assert.ok(LEWD_ALLIES.gyaruAlly.lines[k]?.length, k);
for (const k of ['sweep', 'sweepGirl', 'sweepHero', 'qiDraw', 'qiGirlReply', 'qiHero', 'sparIntro', 'sparAccept', 'sparTeach', 'sparResist', 'sparTimeout']) assert.ok(LEWD_ALLIES.chinaAlly.lines[k]?.length, k);
for (const id of ['selfieShutter', 'teaPour', 'dareJanken', 'sweepTrip', 'qiFlow', 'heartEyeSpell']) assert.ok(SE_TABLE[id], id);
const near = (t, dx, sp = 'peachGal') => t.exp.spawnEnemy(sp, t.at.x + dx, t.at.y, 30);
const fxOf = (t) => t.c.lewdFx(t.id);
// ---- メイド：ご報告（階の子が寄ってくる・階に 1 回） ----
{
  const t = setup('maidAlly');
  const g = near(t, -3);
  const d0 = Math.abs(g.tx - t.hero.tx);
  assert.ok(t.c.techReport(t.a, t.s, fxOf(t)), 'ご報告');
  assert.ok(Math.abs(g.tx - t.hero.tx) < d0 && g.noticed, '呼ばれた子が寄ってくる');
  assert.ok(t.names.includes('maidReport') && t.se.includes('maidBell'));
  assert.equal(t.c.techReport(t.a, t.s, fxOf(t)), false, '階に 1 回');
}
// ---- メイド：代弁のお願い（その子が強くなり、すぐに誘ってくる） ----
{
  const t = setup('maidAlly');
  const g = near(t, -3);
  g.choiceCooldown = 5;
  assert.ok(t.c.techSpeakFor(t.a, t.s, fxOf(t), [g]));
  assert.ok(g.girlBoost > 1 && g.choiceCooldown === 0, '強くなり、すぐ誘える');
  assert.ok(t.c.conditions.has('tempted'), 'ぼうっとする');
}
// ---- メイド：お茶会（選択肢。座ると、女の子が招かれる） ----
{
  const t = setup('maidAlly');
  const g = near(t, -3);
  t.c.hs.mp = 300;
  assert.ok(t.c.techTea(t.a, t.s, fxOf(t), [g], 1), 'お茶会に誘う');
  assert.ok(t.c.choice?.info?.notes?.skill.includes('お茶会'), '説明');
  assert.equal(t.c.activeChoiceFor('maidAlly', 'allyTeaAsk').acceptLabel, 'お茶会に座る');
  const d0 = Math.abs(g.tx - t.hero.tx);
  t.c.resolveChoice('accept');
  assert.ok(t.c.hs.mp > 300, 'えさ：我慢が戻る');
  assert.ok(t.c.conditions.has('pinned'), '立てない');
  assert.ok(Math.abs(g.tx - t.hero.tx) < d0 && g.girlBoost > 1, 'お客さまが寄ってきて、強くなる');
  assert.ok(t.c.lewdStacks().doting >= 1 && t.names.includes('maidTea') && t.se.includes('teaPour'));
  assert.ok((lewdAllyState(t.save.persistent, 'maidAlly').web.pts.serve ?? 0) >= 2, '4 本目の枝に点');
}
// ---- ギャル：自撮り（写真が残る・見た子が強くなる） ----
{
  const t = setup('gyaruAlly');
  const g = near(t, -3);
  assert.ok(t.c.techSelfie(t.a, t.s, fxOf(t), [g], 1));
  assert.equal(lewdAllyState(t.save.persistent, 'gyaruAlly').photos, 1, '写真が残る');
  assert.equal(t.run.gyaruPhotosRun, 1);
  assert.ok(g.girlBoost > 1 && t.se.includes('selfieShutter'));
}
// ---- ギャル：ハート目の魔法（目が離せない・見とれ癖） ----
{
  const t = setup('gyaruAlly');
  const g = near(t, -4);
  const w0 = t.save.persistent.weakness?.gaze ?? 0;
  assert.ok(t.c.techHeartEye(t.a, t.s, fxOf(t), [g], 1));
  assert.ok(t.c.conditions.has('gazeLocked'), '目が離せない');
  assert.ok(t.names.includes('gyaruHeartEye'));
  void w0;
}
// ---- ギャル：ゲームしよ（ズルで、ぜったい負ける） ----
{
  const t = setup('gyaruAlly');
  assert.ok(t.c.techDare(t.a, t.s, fxOf(t), [], 1));
  t.c.resolveChoice('accept');
  assert.ok(t.c.lewdStacks().sense >= 1, '罰ゲーム：敏感');
  assert.ok(t.names.includes('gyaruDare') && t.se.includes('dareJanken'));
  const t2 = setup('gyaruAlly');
  t2.c.techDare(t2.a, t2.s, fxOf(t2), [], 1);
  t2.c.resolveChoice('resist');
  assert.equal(t2.c.lewdStacks().sense, 0, '断れば、罰はない');
  assert.ok(t2.s.pout > 0, 'すねる');
}
// ---- チャイナ：足払い・気の吸い出し・稽古 ----
{
  const t = setup('chinaAlly');
  const g = near(t, -2);
  assert.ok(t.c.techSweep(t.a, t.s, fxOf(t), [g], 1));
  assert.ok(t.c.conditions.has('pinned') && t.se.includes('sweepTrip'), '転ばされる');
  const t2 = setup('chinaAlly');
  const g2 = near(t2, -3);
  const lv0 = g2.level;
  const mp0 = t2.c.hs.mp;
  assert.ok(t2.c.techQiDraw(t2.a, t2.s, fxOf(t2), [g2], 1));
  assert.ok(g2.level > lv0 && t2.c.hs.mp < mp0, '気を吸い出され、その子が強くなる');
  const t3 = setup('chinaAlly');
  const g3 = near(t3, -4);
  const e0 = t3.c.lewdEscapeAdd();
  assert.ok(t3.c.techSpar(t3.a, t3.s, fxOf(t3), [g3], 1));
  t3.c.resolveChoice('accept');
  assert.ok(t3.c.lewdStacks().relax >= 2, 'ほぐれ +2');
  assert.equal(g3.allyBlessed, 'chinaAlly', '型を教わった');
  assert.ok(t3.c.lewdEscapeAdd() > e0, '振りほどきにくい');
}
// ---- 技の間：番ごとに、どれか 1 つ ----
for (const id of LEWD_ALLY_IDS) {
  const t = setup(id);
  near(t, -3);
  t.s.techT = 99; t.s.t = 0; t.s.signT = 0; t.s.magicT = 0; t.s.rubCd = 99; t.s.comboCd = 99;
  t.c.lewdAllyTurn(t.a);
  assert.ok(t.s.techT === 0, `${id}：技を仕掛けた`);
}
// ---- ウェブが深いと、台詞が深くなる ----
{
  const t = setup('maidAlly');
  lewdWebAdd(t.save.persistent, 'maidAlly', Object.fromEntries(LEWD_WEBS.maidAlly.branches.map((b) => [b, FULL])), B);
  assert.ok(t.c.lewdDeep('maidAlly'));
  const said = withRandom(0, () => t.c.lewdSay(t.a, 'press'));
  assert.ok(LEWD_ALLIES.maidAlly.lines.pressDeep.includes(said), '深い台詞');
  const line = t.c.lewdSay(t.a, 'report', { p: 42 });
  assert.ok(!line.includes('{p}'), '埋め込み');
}
// ---- 倒した子に、ひとこと（こすり合わせた子は、かならず） ----
{
  const t = setup('gyaruAlly');
  const g = near(t, -2);
  g.allyBlessed = 'gyaruAlly';
  let said = null;
  const sp = t.c.speak.bind(t.c);
  t.c.speak = (u, line, o) => { if (u === t.a) said = line; return sp(u, line, o); };
  t.c.lewdOnGirlDown(g);
  assert.ok(LEWD_ALLIES.gyaruAlly.lines.girlDownBlessed.includes(said));
}
// ---- 新しいウェブの効果：完遂で印・「おっぱいの国」 ----
{
  const t = setup('gyaruAlly');
  lewdWebAdd(t.save.persistent, 'gyaruAlly', { rub: FULL, bust: FULL }, B);
  const fx = t.c.lewdFx('gyaruAlly');
  assert.equal(fx.rubDoneStack, 1);
  assert.equal(fx.pressTempt, 1);
  t.c.lewdPress(t.a, [], fx);
  assert.ok(t.c.conditions.has('tempted'), 'おっぱいの国：ぼうっとする');
}
const farGirl = (t) => {
  for (let r = 6; r <= 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = t.at.x + dx; const y = t.at.y + dy;
    if (t.exp.map.isWalkable(x, y) && !t.exp.units.some((u) => u.tx === x && u.ty === y)) return t.exp.spawnEnemy('peachGal', x, y, 30);
  }
  throw new Error('no spot');
};
const distH = (t, g) => Math.max(Math.abs(g.tx - t.hero.tx), Math.abs(g.ty - t.hero.ty));
// ---- こっそり出しちゃお（3 人共通）：我慢が減ると誘う。受けると、その子の手で果てる……匂いで階の子が寄ってくる ----
for (const id of LEWD_ALLY_IDS) {
  for (const k of ['releaseIntro', 'releaseIntroDeep', 'releaseAccept', 'releaseTimeout', 'releaseResist', 'releaseDuring', 'releaseBetray']) assert.ok(LEWD_ALLIES[id].lines[k]?.length, `${id} ${k}`);
  const t = setup(id);
  const g = farGirl(t);
  t.c.hs.mp = 900; t.c.hs.maxMp = 1000;
  t.s.signT = 99;
  assert.equal(t.c.lewdReleaseTry(t.a, t.s, 1), false, '我慢が残っているうちは誘わない');
  t.c.hs.mp = 100;
  const close = near(t, -2);
  assert.equal(t.c.lewdReleaseTry(t.a, t.s, 1), false, 'そばに女の子がいると誘わない（今のうち、ではない）');
  t.exp.units = t.exp.units.filter((u) => u !== close);
  const mana0 = t.c.hs.mana;
  assert.ok(t.c.lewdReleaseTry(t.a, t.s, 1), `${id}：誘う`);
  assert.ok(t.c.choice?.info?.notes?.skill.includes('こっそり出しちゃお'), '説明');
  assert.equal(t.c.activeChoiceFor(id, 'allyReleaseAsk').acceptLabel, 'こっそり出してもらう');
  const d0 = distH(t, g);
  const lv0 = t.c.hs.level;
  t.c.resolveChoice('accept');
  assert.ok(t.c.climax.isClimax() || t.c.climax.phase !== 'none', '果てる（拘束なし）');
  assert.equal(t.c.hs.mana, mana0 - Math.round(t.c.hs.maxMana * B.mana.climaxRate), '魔力が減る');
  assert.ok(distH(t, g) < d0 && g.girlBoost > 1 && g.noticed, '匂いで、階の子が寄ってきて強くなる');
  const exp0 = t.c.hs.exp + t.c.hs.level * 1e9;
  for (let i = 0; i < 3; i++) t.c.climaxSecond({ drainMult: 1, progress: 0.5, second: i });
  assert.ok(t.c.hs.exp + t.c.hs.level * 1e9 < exp0 || t.c.hs.level < lv0, '経験値を出してしまう');
  const pts0 = { ...lewdAllyState(t.save.persistent, id).web.pts };
  t.c.lewdReleaseEnd();
  for (const b of LEWD_WEBS[id].branches) assert.ok(lewdAllyState(t.save.persistent, id).web.pts[b] > (pts0[b] ?? 0), `${b} に点`);
  assert.equal(t.c.lewdReleasing, null);
  assert.equal(t.c.lewdReleaseTry(t.a, t.s, 1), false, '階に 1 回');
}
// こっそり出しちゃお：断る（すねて我慢が削れる・果てない）／果てて倒れるときは誘わない
{
  const t = setup('chinaAlly');
  farGirl(t);
  t.c.hs.mp = 100; t.c.hs.maxMp = 1000; t.s.signT = 99;
  assert.ok(t.c.lewdReleaseTry(t.a, t.s, 1));
  t.c.resolveChoice('resist');
  assert.equal(t.c.climax.phase, 'none', '果てない');
  assert.ok(t.c.hs.mp < 100, 'すねて、我慢が削れる');
  const u = setup('maidAlly');
  farGirl(u);
  u.c.hs.mp = 100; u.c.hs.maxMp = 1000; u.s.signT = 99; u.c.hs.mana = 0;
  assert.ok(u.c.lewdReleaseTry(u.a, u.s, 1), '魔力が尽きても誘う');
}
// ---- 新しい技：だーれだ♡・媚薬リップ・脱力のツボ ----
{
  const t = setup('maidAlly');
  const g = near(t, -4);
  const d0 = Math.abs(g.tx - t.hero.tx);
  assert.ok(t.c.techBlind(t.a, t.s, fxOf(t), [g], 1));
  assert.ok(t.c.conditions.has('inattentive') && Math.abs(g.tx - t.hero.tx) < d0 && t.names.includes('maidBlind'));
  const u = setup('gyaruAlly');
  assert.equal(u.c.techLipGloss(u.a, u.s, fxOf(u), [], 1), false, "女の子が見えないと塗らない");
  assert.ok(u.c.techLipGloss(u.a, u.s, fxOf(u), [near(u, -4)], 1));
  assert.ok(u.c.conditions.has('aphro') && u.c.conditions.has('manaLeak') && u.names.includes('gyaruLip'));
  const v = setup('chinaAlly');
  assert.equal(v.c.techLimpPoint(v.a, v.s, fxOf(v), [], 1), false, '女の子がいないと押さない');
  const vg = near(v, -4);
  assert.ok(v.c.techLimpPoint(v.a, v.s, fxOf(v), [vg], 1));
  assert.ok(v.c.conditions.has('handLed') && v.c.conditions.has('limp') && v.names.includes('chinaLimp'));
  for (const [id, k] of [['maidAlly', 'blind'], ['gyaruAlly', 'lipGloss'], ['chinaAlly', 'limpPoint']]) assert.ok(LEWD_TECHS[id].some((x) => x.key === k), k);
}
// ---- しぐさ（歩いているとき）：台詞・小さな誘惑・間をあける ----
for (const id of LEWD_ALLY_IDS) {
  const t = setup(id);
  for (const g of LEWD_GESTURES[id]) assert.ok(LEWD_ALLIES[id].lines[`g_${g.key}`]?.length, `${id} g_${g.key}`);
  const ok = withRandom(0, () => t.c.lewdGesture(t.a, t.s, 100));
  assert.ok(ok, `${id}：しぐさ`);
  assert.equal(withRandom(0, () => t.c.lewdGesture(t.a, t.s, 101)), false, '間をあける');
}
console.log('lewd ally: ok');
