// File: tools/test-lover-ally.mjs
// 2026-12-12：恋人ねこちゃん（エロ味方・4 人目。battle/combatLewdAllyLover.js）
//   魔性の子が増えると勇者のテントの前に来る・恋人の段（「すき」で仲間の穢れ・恋人宣言で加護が遅れる）・浮気のやきもち・
//   泥棒猫（仲間を追い払う）・キスマーク・うしろからぎゅー・デート（選択肢）・拠点に戻るたびの仲間への悪い影響・掛け合い
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { LEWD_ALLIES, ALLY_COURSES, lewdAllyState, lewdWebAdd, charmedCount } from '../src/data/lewdAllies.js';
import { PAIR_BANTER, ALLY_ON_CAUGHT, ALLY_RETORT } from '../src/data/dialogue/allyBanter.js';
import { CAMP_BANTER } from '../src/data/dialogue/campBanter.js';
import { baseTodo } from '../src/battle/baseTodo.js';

const ID = 'loverAlly';
const charmGirls = (p, n = B.lewdAllies.lover.appearAt) => { p.skillTrees ??= {}; for (const id of ['kissDevil', 'peachGal', 'thiefChan', 'jitoMaid', 'sweetOnee'].slice(0, n)) p.skillTrees[id] = { pts: {}, complete: true }; };

// ---- 台詞：仲間それぞれとの掛け合い（戦いの中・拠点） ----
for (const comp of ['priest', 'mage', 'monk']) {
  const set = PAIR_BANTER[ID]?.[comp];
  assert.ok(set?.walk?.length >= 3 && set.walkFallen?.length >= 1, `${comp} との掛け合い`);
  assert.ok(CAMP_BANTER[comp]?.[ID]?.wary?.length && CAMP_BANTER[comp][ID].tempted.length, `${comp}：拠点の掛け合い`);
}
assert.ok(ALLY_ON_CAUGHT[ID]?.drain?.length && ALLY_RETORT[ID]?.climax?.length);

// ---- 拠点：魔性の子が増えると、勇者のテントの前に来る（仲間がそろっていても） ----
{
  const save = createDefaultSave();
  const exp = new Exploration(B, save);
  exp.startBase('camp');
  assert.ok(!exp.units.some((u) => u.speciesId === ID), 'はじめは、いない');
  charmGirls(save.persistent);
  assert.equal(charmedCount(save.persistent), B.lewdAllies.lover.appearAt);
  exp.startBase('camp');
  const u = exp.units.find((x) => x.kind === 'buddy' && x.speciesId === ID);
  assert.ok(u, '勇者のテントの前に来た');
  assert.ok(u.baseSpot !== 'home' || (u.tx <= 11 && u.ty >= 13), '勇者のテントのそば（2026-12-19：または、野営地のほかの場所）');
  assert.equal(u.baseSpot, 'home', 'はじめて来たときは、勇者のテントの前');
  assert.ok(exp.units.some((x) => x.kind === 'buddy' && x.speciesId === 'priest'), '仲間もいる');
  assert.ok(baseTodo(save.persistent, B).newAllies.includes(ID), '新しく来た子として知らせる');
  { lewdAllyState(save.persistent, ID).met = true; let home = 0; for (let i = 0; i < 40; i++) { exp.startBase('camp'); if (exp.units.find((x) => x.speciesId === ID)?.baseSpot === 'home') home += 1; } assert.ok(home >= 3 && home < 40, `いつもの場所にも、ほかの場所にもいる（${home}/40）`); }
}

// ---- 場面：魔法使いちゃんを連れて、恋人ねこちゃんもついてくる ----
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const p = save.persistent;
  charmGirls(p);
  p.companions.mage.join = true;
  const st = lewdAllyState(p, ID);
  st.met = true;
  st.join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.companionsStartRun();
  c.lewdAllyStartRun();
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  c.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let o = null;
  for (let y = 4; y < exp.map.h - 4 && !o; y++) for (let x = 4; x < exp.map.w - 4 && !o; x++) if (open(x, y)) o = { x, y };
  exp.hero.moveTo(o.x, o.y);
  exp.refresh();
  const a = c.lewdAllySpawn(ID, o.x + 1, o.y);
  const m = c.companionSpawn('mage', o.x, o.y - 2);
  const names = [];
  c.on('skillName', (q) => names.push(q.key));
  return { save, p, exp, c, a, m, names, run: save.currentRun, s: c.lewdRun(ID) };
}
const near = (t, dx) => t.exp.spawnEnemy('peachGal', t.a.tx + dx, t.a.ty, 30);
const place = (u, x, y) => u.moveTo(x, y);
const answerSign = (t, answer) => { t.s.t = 99; t.s.signT = 99; t.s.rubCd = 99; t.s.techT = 0; t.c.lewdAllyTurn(t.a); assert.ok(t.c.choice, '恋人ごっこの誘いが出る'); const info = t.c.choice.info; t.c.resolveChoice(answer); t.c.conditions.run.statuses.length = 0; return info; };

{
  const t = setup();
  assert.ok(t.a && t.m, '恋人ねこちゃんと魔法使いちゃん');
  place(t.a, t.exp.hero.tx + 1, t.exp.hero.ty);
  // 恋人の段：手つなぎ → 腕組み → ちゅー → 「すき」 → 恋人宣言
  const k0 = t.p.companions.mage.kegare ?? 0;
  const seen = [];
  for (let i = 0; i < ALLY_COURSES[ID].length; i++) {
    t.c.hs.mp = 400;
    seen.push(answerSign(t, 'accept').notes.skill);
  }
  ALLY_COURSES[ID].forEach((c, i) => assert.ok(seen[i].includes(c.name), c.name));
  assert.ok(t.names.includes('loverCourse'));
  assert.ok((t.p.companions.mage.kegare ?? 0) >= k0 + B.lewdAllies.sign.lover.confessKegare + B.lewdAllies.sign.lover.vowKegare, '「すき」と恋人宣言を聞いた仲間の穢れ');
  assert.equal(t.run.loverVow, true, '恋人宣言');
  assert.ok(t.run.companions.mage.buffT < 0, '仲間の加護が遅れる');
  assert.equal(t.c.lewdStacks().love, B.lewdAllies.sign.max, '恋心がいちばん上');
  assert.equal(lewdAllyState(t.p, ID).vows, 1);
}

// ---- 浮気のやきもち ----
{
  const t = setup();
  const g = near(t, -3);
  const n0 = t.c.lewdStacks().love;
  t.c.lewdOnEnemyChoice(g, 'accept');
  assert.ok(t.c.lewdStacks().love > n0 && t.s.pout === 2, '浮気で恋心が重くなり、すねる');
  const n1 = t.c.lewdStacks().love;
  t.c.lewdOnEnemyChoice(g, 'resist');
  assert.equal(t.c.lewdStacks().love, n1, '断れば、そのまま');
}

// ---- 泥棒猫：そばの仲間を追い払う ----
{
  const t = setup();
  const h = t.exp.hero;
  place(t.m, h.tx, h.ty + 1);
  const k0 = t.p.companions.mage.kegare ?? 0;
  const b0 = t.run.companions.mage.buffT ?? 0;
  assert.ok(t.c.techShoo(t.a, t.s, t.c.lewdFx(ID)), '泥棒猫');
  assert.ok((t.p.companions.mage.kegare ?? 0) > k0 && t.run.companions.mage.buffT < b0, '仲間の穢れ・加護が遅れる');
  assert.ok(t.names.includes('loverShoo'));
  place(t.m, h.tx, h.ty - 3);
  assert.equal(t.c.techShoo(t.a, t.s, t.c.lewdFx(ID)), false, '仲間が遠ければ、しない');
}

// ---- キスマーク・うしろからぎゅー ----
{
  const t = setup();
  place(t.a, t.exp.hero.tx + 1, t.exp.hero.ty);
  const g = near(t, -4);
  assert.ok(t.c.techKissMark(t.a, t.s, t.c.lewdFx(ID), [g], 1));
  assert.ok(g.girlBoost > 1 && g.noticed && t.names.includes('loverKissMark'), '見た子が燃える');
  const d0 = Math.max(Math.abs(g.tx - t.exp.hero.tx), Math.abs(g.ty - t.exp.hero.ty));
  assert.ok(t.c.techHugBack(t.a, t.s, t.c.lewdFx(ID), [g], 1));
  assert.ok(t.c.conditions.has('pinned'), '動けない');
  assert.ok(Math.max(Math.abs(g.tx - t.exp.hero.tx), Math.abs(g.ty - t.exp.hero.ty)) < d0, '女の子が寄ってくる');
  assert.equal(t.c.techHugBack(t.a, t.s, t.c.lewdFx(ID), [], 1), false, '女の子がいなければ、しない');
}

// ---- デート（選択肢） ----
{
  const t = setup();
  place(t.a, t.exp.hero.tx + 1, t.exp.hero.ty);
  const g = near(t, -6);
  t.c.hs.mp = 400;
  assert.ok(t.c.techDate(t.a, t.s, t.c.lewdFx(ID), [g], 1), 'デートに誘う');
  assert.ok(t.c.choice?.info?.notes?.skill.includes('デート'));
  assert.equal(t.c.activeChoiceFor(ID, 'allyDateAsk').acceptLabel, 'デートする');
  const n0 = t.c.lewdStacks().love;
  t.c.resolveChoice('accept');
  assert.ok(t.c.hs.mp > 400 && t.c.lewdStacks().love > n0 && g.girlBoost > 1, '我慢が戻り、恋心が重なり、女の子が寄ってくる');
  assert.ok(t.names.includes('loverDate'));
}

// ---- 拠点に戻るたび：連れていかなくても、残っている仲間の心が染まる ----
{
  const t = setup();
  const k0 = t.p.companions.monk.kegare ?? 0;
  t.run.loverVow = true;
  const went = t.c.lewdAllySettle();
  assert.deepEqual(went, [ID]);
  const L = B.lewdAllies.lover;
  assert.equal((t.p.companions.monk.kegare ?? 0) - k0, L.homeKegare + L.joinKegare + L.vowKegare, 'ついてきて・恋人宣言した冒険は、強く染まる');
  assert.equal(t.c.lastLoverInfluence, L.homeKegare + L.joinKegare + L.vowKegare);
  // 置いていっても、少しは染まる
  lewdAllyState(t.p, ID).join = false;
  t.c.lewdAllyStartRun();
  const k1 = t.p.companions.monk.kegare;
  t.c.lewdAllySettle();
  assert.equal(t.p.companions.monk.kegare - k1, L.homeKegare, '置いていっても');
  // ウェブ「ふたりきり」で、もっと
  lewdWebAdd(t.p, ID, { jealous: 3 + 5 + 8 + 12 + 16 }, B);
  t.c.lewdAllySettle();
  assert.equal(t.c.lastLoverInfluence, L.homeKegare + 1, 'ふたりきり：+1（拠点の浸食の穢れは別）');
  // 会っていなければ、何もしない
  lewdAllyState(t.p, ID).met = false;
  const k3 = t.p.companions.monk.kegare;
  t.c.lewdAllySettle();
  assert.equal(t.p.companions.monk.kegare, k3);
}

assert.ok(LEWD_ALLIES[ID].base === null && LEWD_ALLIES[ID].appear === 'charmed');
console.log('lover ally: ok');
