// File: tools/test-girl-talents.mjs
// 女の子の素質（2026-12-31。data/girlTalents.js・battle/combatTalents.js・docs/skill-web.md 1 章「素質」）：
//   どの子にも、道ごとに 1 つ以上・同じ物は 1 つだけ・周ごとに I → II → III・14 種の効き目が、1 つずつ働いて、見て分かる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { GIRL_TALENTS, TALENTS, TALENT_IDS, isNumericNode, talentDesc, talentNums } from '../src/data/girlTalents.js';
import { DOMAIN_TRAITS } from '../src/data/girlDomains.js';
import { lapStart, setWebField, treeState, treeView, webNodeOf, webTalents } from '../src/battle/skillTree.js';
import { iconKindOf } from '../src/data/webLayout.js';
import { always, room } from './domain-fixture.mjs';
import { spawnFoxClone } from '../src/battle/girls/stage4/foxClones.js';
import { makeClone } from '../src/battle/girls/princess.js';
import { isCopy } from '../src/battle/unitQuery.js';
import { normalizeStage } from '../src/battle/skillStage.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { isIndirect } from '../src/data/indirectSkills.js';
import { isSpillSkill } from '../src/data/spillSkills.js';
import { ULTIMATE_BY_RACE } from '../src/data/ultimateSkills.js';

// ---- 表：名前・印・説明 ----
assert.equal(new Set(TALENT_IDS.map((t) => TALENTS[t].mark)).size, TALENT_IDS.length, '印の 1 文字は、ぜんぶ違う');
for (const t of TALENT_IDS) {
  assert.ok(DOMAIN_TRAITS[t] == null || DOMAIN_TRAITS[t].row === TALENTS[t].name, `${t}：蜜室の効き目と、同じ言葉`);
  assert.equal(new Set([1, 2, 3].map((lv) => talentDesc(t, lv))).size > 1, true, `${t}：段で、数が変わる`);
  for (const lv of [1, 2, 3]) assert.ok(!/undefined|NaN/.test(talentDesc(t, lv)), `${t} の説明`);
}

// ---- 置き場所 ----
const count = {};
for (const [id, tree] of Object.entries(SKILL_TREES)) {
  if (!ENEMIES_BY_ID[id]) continue;
  const L = GIRL_TALENTS[id];
  assert.ok(L.length >= 3 && L.length <= 6, `${id}：3〜6 つ（${L.length}）`);
  assert.equal(new Set(L.map((x) => x.id)).size, L.length, `${id}：同じ素質は 1 つだけ`);
  for (const road of ['charm', 'cruel', 'tease']) {
    const mine = L.filter((x) => x.road === road);
    assert.ok(mine.length >= 1, `${id} の ${road}：1 つ以上`);
    for (const x of mine) {
      const node = x.at === 'outer' ? webNodeOf(id, road, 5) : tree[road][x.at];
      assert.equal(node.talent, x.id, `${id} ${road} ${x.at}`);
      assert.equal(iconKindOf({ kind: 'major' }, node), 'talent');
      count[x.id] = (count[x.id] ?? 0) + 1;
    }
    // 1 段めが、数が増えるだけのままの子はいない
    assert.ok(!isNumericNode(tree[road][0]) || mine.some((x) => x.at !== 'outer'), `${id} ${road}`);
  }
}
for (const t of TALENT_IDS) assert.ok(count[t] >= 15, `${TALENTS[t].name}：${count[t]} 人`);

// ---- 周ごとに、I → II → III。蜜室の中では、もう 1 段 ----
const lap = (p, id, k) => { const st = treeState(p, id), n = k ? lapStart(k + 1, B) : 0; st.pts = { charm: n, cruel: n, tease: n }; st.complete = k > 0; };
{
  const t = room('oldFox', { half: 6, w: 41 }), p = t.c.p, mine = GIRL_TALENTS.oldFox.map((x) => x.id);
  assert.deepEqual(webTalents(p, 'oldFox', B).lv, {}, '開く前は、無い');
  for (const [k, lv] of [[1, 1], [2, 2], [3, 3], [5, 3]]) {
    lap(p, 'oldFox', k);
    assert.deepEqual(Object.values(webTalents(p, 'oldFox', B).lv), mine.map(() => lv), `${k} 周：${lv} 段`);
  }
  lap(p, 'oldFox', 1);
  setWebField(p, 'oldFox', 1);
  assert.ok(Object.values(webTalents(p, 'oldFox', B).lv).every((lv) => lv === 2), '蜜室が開いているあいだは、もう 1 段');
  setWebField(p, 'oldFox', null);
  // 画面：2 周目からは、名前に II、説明も、その段の数
  const first = GIRL_TALENTS.oldFox[0], b = treeView(p, 'oldFox', B).branches.find((x) => x.id === first.road);
  assert.equal(b.nodes[first.at].name, `${TALENTS[first.id].name} II`);
  assert.equal(b.nodes[first.at].desc, talentDesc(first.id, 2));
}

// ---- 効き目 ----
const owner = (id) => Object.keys(GIRL_TALENTS).find((g) => ENEMIES_BY_ID[g] && !ENEMIES_BY_ID[g].boss && GIRL_TALENTS[g].some((x) => x.id === id));
/** その素質を持つ子と、平らな部屋で。k：何周ぶん開いているか */
function field(id, k = 1, girl = owner(id)) {
  const t = room(girl, { half: 8, w: 41 }), { c, e, exp } = t;
  lap(c.p, girl, k);
  e.noticed = true;
  e.hp = e.maxHp = 1000;
  exp.map.isVisible = () => true;   // 暗いマップ（光るきのこの洞など）に当たる種では、5 マス先が見えず、合図が出ない（それは正しい）
  t.fx = [];
  c.on('fx', (f) => t.fx.push(f));
  t.said = (w) => t.fx.some((f) => f.type === 'callout' && f.text === w);
  t.N = talentNums(id, k, B);
  t.at = (dx, dy = 0) => { e.moveTo(t.hero.tx + dx, t.hero.ty + dy); exp.refresh(); };
  assert.equal(c.talentLv(e, id), Math.min(3, k), `${girl} の ${id}`);
  return t;
}
const hit = (t, exp = 100) => t.c.talentSkillHit(t.e, { skillId: ENEMIES_BY_ID[t.e.speciesId].normalSkill, total: { exp, mp: 0, hp: 0 }, flags: {} });

{ // 速く動く：離れていると、何ターンかに 1 回、2 マス
  const t = field('swift'), { c, e, exp } = t;
  t.at(7);
  const steps = [0, 1, 2, 3].map(() => { const x = e.tx; exp.turnCount += 1; exp.styleMove(e); return Math.max(Math.abs(x - e.tx)); });
  assert.equal(steps.filter((n) => n === 2).length >= 1, true, `2 マス動く番がある：${steps}`);
  t.at(2); e.swiftAt = -Infinity;
  assert.equal(c.talentStep(e), false, '近くでは、いつもどおり');
  assert.ok(t.said(TALENTS.swift.pop));
}
{ // 離れても触れてくる：となりの技だけ、射程がのびる
  const t = field('reach'), { c, e } = t, near1 = ENEMIES_BY_ID[e.speciesId].normalSkill;
  assert.equal(c.talentRange(e, 1), 1 + t.N.add);
  assert.equal(c.talentRange(e, 3), 3, '離れて使う技は、そのまま');
  if ((B.skills[near1]?.range ?? 1) === 1) {
    assert.equal(c.skillRangeOf(e, near1), 1 + t.N.add);
    t.at(2);
    c.domainReachFx(e, near1);
    assert.ok(t.fx.some((f) => f.type === 'shaft') && t.said(TALENTS.reach.pop), 'どうして届いたか、光で見える');
  }
}
{ // ほどきにくい
  const a = field('hold', 1), b = field('hold', 3);
  assert.equal(a.c.talentHold([{ unit: a.e }]), B.talent.hold.mul[0]);
  assert.equal(b.c.talentHold([{ unit: b.e }]), B.talent.hold.mul[2]);
}
{ // 傷がふさがる：経験値を吸ったときだけ
  const t = field('mend');
  t.e.hp = 500; hit(t, 0); assert.equal(t.e.hp, 500);
  hit(t); assert.ok(t.e.hp >= 500 + 1000 * t.N.hpRate - 1 && t.said(TALENTS.mend.pop));
  t.e.hp = t.e.maxHp; hit(t); assert.equal(t.e.hp, t.e.maxHp, '多すぎない');
}
{ // 攻撃が通りにくい：はじめの何回かだけ。予想ダメージにも出る
  for (const k of [1, 3]) {
    const t = field('guard', k), { c, e } = t;
    const max0 = c.damagePreview(e).max;
    for (let i = 0; i < t.N.hits; i++) { assert.equal(c.talentGuardMul(e), t.N.mul); e.hp -= 1; c.onEnemyDamaged(e, 1); }
    assert.equal(c.talentGuardMul(e), 1, `${t.N.hits} 回で終わり`);
    e.hp = e.maxHp;
    assert.ok(Math.abs(max0 / c.damagePreview(e).max - t.N.mul) < 0.02, '予想ダメージも、同じ数');
    assert.ok(t.said(TALENTS.guard.pop));
  }
}
{ // よけられない：何ターンかに 1 回だけ
  const t = field('sure'), { c, e, exp } = t;
  const got = Array.from({ length: t.N.every * 2 }, () => { exp.turnCount += 1; return c.talentSure(e); });
  assert.equal(got.filter(Boolean).length, 2);
  assert.ok(t.said(TALENTS.sure.pop));
}
{ // こぼれを集める：近くのこぼれを、1 ターンに 1 つ
  const t = field('gather'), { c, e } = t;
  t.at(5);
  const put = (dx) => c.spills().push({ x: e.tx + dx, y: e.ty, kind: 'exp', exp: 10, born: -9, seed: 1 });
  put(1); put(2); put(t.N.r + 1);
  const seen = [3, 2, 1, 1].map((n) => { assert.equal(c.spills().length, n); c.talentTurn(); return n; });
  assert.equal(seen.length, 4);
  assert.ok(t.said(TALENTS.gather.pop));
}
{ // 濃くなっていく：となりにいるときだけ
  const t = field('heat'), { c, run = c.save.currentRun } = t;
  t.at(4); const d0 = run.expDensity ?? 0; c.talentTurn(); assert.equal(run.expDensity ?? 0, d0);
  t.at(1); c.talentTurn(); assert.ok((run.expDensity ?? 0) > d0);
  assert.ok(t.said(TALENTS.heat.pop));
}
{ // つづけざま：次の番だけ、2 回動く
  const t = field('again'), { c, e } = t;
  always(() => hit(t), 0.99); assert.ok(!e.againNext);
  always(() => hit(t)); assert.equal(e.againNext, true);
  let acts = 0;
  t.exp.actEnemy = (u) => { if (u === e) acts += 1; };
  t.exp.enemiesAct(); t.exp.updatePhase();
  assert.equal(acts, 2, '次の番は 2 回');
  t.exp.enemyPhase = null; acts = 0;
  t.exp.enemiesAct(); t.exp.updatePhase();
  assert.equal(acts, 1, 'その次は、いつもどおり');
}
{ // みんなを呼ぶ：捕まると、まわりの子が寄ってくる
  const t = field('call'), { c, e, exp, hero } = t;
  t.at(1);
  const a = exp.spawnEnemy('peachGal', hero.tx, hero.ty + 6, 30), far = exp.spawnEnemy('peachGal', hero.tx - 1, hero.ty - 8, 30);
  c.bound = { binders: [{ unit: e }] };
  c.talentBindStart(e);
  assert.equal(Math.abs(a.ty - hero.ty), 6 - t.N.steps, `${t.N.steps} マス寄った`);
  assert.equal(Math.abs(far.ty - hero.ty), 8, '遠くの子には、届かない');
  c.bound = null;
}
{ // 立ちなおる：1 回だけ
  const t = field('rise'), { c, e, exp } = t;
  e.hp = 0; c.killEnemy(e, 0, 10);
  assert.ok(exp.units.includes(e) && e.hp === Math.round(e.maxHp * t.N.hpRate), '起き上がる');
  assert.ok(t.said(TALENTS.rise.pop));
  e.hp = 0; c.killEnemy(e, 0, 10);
  assert.ok(!exp.units.includes(e), '2 回目は、倒れる');
}
{ // 魔力も吸う
  const t = field('mana'), { c } = t;
  c.hs.maxMana = 100; c.hs.mana = 50;
  hit(t, 0);
  assert.equal(c.hs.mana, 50 - Math.round(100 * t.N.rate));
  c.hs.mana = 0; hit(t, 0); assert.equal(c.hs.mana, 0);
}
{ // おすそわけ：まわりの子の傷がふさがり、しばらく強い
  const t = field('share'), { exp, e } = t;
  const a = exp.spawnEnemy('peachGal', e.tx, e.ty + 2, 30), far = exp.spawnEnemy('peachGal', e.tx, e.ty + 6, 30);
  for (const u of [a, far]) { u.maxHp = 1000; u.hp = 400; }
  hit(t);
  assert.equal(a.hp, 400 + 1000 * t.N.hpRate);
  assert.equal(a.cheerUntil, exp.turnCount + t.N.turns);
  assert.equal(far.hp, 400);
}
{ // もうひと粒：果てさせた子が、勇者のウェブを、もう 1 つ
  const t = field('pluck'), { c, e } = t, taken = [];
  c.absorbHeroNode = (u) => { taken.push(u); return true; };
  always(() => c.talentClimaxEnd(e), 0.99); assert.equal(taken.length, 0);
  always(() => c.talentClimaxEnd(e)); assert.deepEqual(taken, [e]);
  assert.ok(t.said(TALENTS.pluck.pop));
}
{ // 言葉は、同じ階では、はじめの 1 回だけ（毎ターン働くもの）。分身は、素質を持たない
  const t = field('mend'), n = () => t.fx.filter((f) => f.type === 'callout' && f.text === TALENTS.mend.pop).length;
  for (let i = 0; i < 4; i++) { t.e.hp = 100; hit(t); }
  assert.equal(n(), 1);
}
{ // 分身は、素質を持たない（本物の分身を出して。前は、使われていない印だけを見ていて、分身も立ちなおった）
  const t = field('rise', 1, 'oldFox'), { c, e, exp } = t, u = spawnFoxClone(c, e, {});
  assert.ok(u && isCopy(u) && !isCopy(e));
  assert.equal(c.talentLv(e, 'rise'), 1);
  assert.equal(c.talentLv(u, 'rise'), 0);
  u.hp = 0; c.killEnemy(u, 0, 5);
  assert.ok(!exp.units.includes(u), '分身は、立ちなおらない');
  const q = room('princess', { half: 5, w: 41 }), own = GIRL_TALENTS.princess[0].id;
  lap(q.c.p, 'princess', 1);
  delete q.e.clone;
  makeClone(B, q.e, null, { field: false });
  assert.equal(q.c.talentLv(q.e, own), 0, '舞踏会の分身');
  delete q.e.clone;
  makeClone(B, q.e, null, { field: true });
  assert.equal(q.c.talentLv(q.e, own), 1, 'ふつうの階のおひめさまは、分身の姿でも、本人');
}
{ // つづけざま：ひるんだ番は、2 回動かない（1 回めでひるみが解けて、その番に動いていた）。次の番まで残る
  const t = field('again'), { c, e, exp } = t, seen = [];
  t.at(5);
  exp.actEnemy = (u) => { seen.push(u.stunTurns); if (u.stunTurns > 0) u.stunTurns -= 1; };
  const phase = () => { seen.length = 0; exp.enemiesAct(); for (let i = 0; i < 50 && exp.enemyPhase; i++) { c.director.update?.(1); c.stage.update?.(1); exp.updatePhase(); } return [...seen]; };
  e.againNext = true; e.stunTurns = 1;
  assert.deepEqual(phase(), [1]);
  assert.equal(e.againNext, true);
  assert.deepEqual(phase(), [0, 0], '次の番に、2 回');
  e.dressed = 2; e.stunTurns = 1;
  assert.deepEqual(phase(), [1], 'おめかしの子も');
  assert.deepEqual(phase(), [0, 0]);
}
{ // 名札の「あと N 発」「撃破」：通りにくいのは、はじめの何回かだけ。立ちなおる子には「撃破」と出さず、立ちなおったぶんも数える
  const plain = field('guard', 0), n0 = plain.c.hitsToKill(plain.e), t = field('guard', 1), n1 = t.c.hitsToKill(t.e);
  assert.ok(n1 > n0 && n1 <= n0 + t.N.hits, `${n0} → ${n1}（半分なのは ${t.N.hits} 回だけ）`);
  const r = field('rise', 1);
  r.e.guardHits = 99;
  r.at(1);
  r.e.hp = 1;
  assert.equal(r.c.damagePreview(r.e).kill, false);
  assert.ok(r.c.hitsToKill(r.e) > 1);
  r.e.rose = true;
  assert.equal(r.c.damagePreview(r.e).kill, true, 'いちど立ちなおったあとは、いつもどおり');
  assert.equal(r.c.hitsToKill(r.e), 1);
}
{ // みんなを呼ぶ：何度でも。冒険者を吸っている子・構えている子は、動かさない
  const t = field('call'), { c, e, exp, hero } = t;
  t.at(1);
  const free = exp.spawnEnemy('kissDevil', hero.tx + 5, hero.ty + 1, 10), busy = exp.spawnEnemy('kissDevil', hero.tx + 5, hero.ty - 1, 10);
  busy.npcHold = { id: -1 };
  exp.refresh();
  for (let i = 0; i < 2; i++) {
    free.moveTo(hero.tx + 5, hero.ty + 1);
    c.bound = { binders: [{ unit: e }] };
    c.talentBindStart(e);
    c.bound = null;
    assert.equal(free.tx, hero.tx + 5 - t.N.steps, `${i + 1} 回め`);
  }
  assert.equal(busy.tx, hero.tx + 5);
}
{ // 契約の「とどめ」も、通りにくい子には、通りにくい（前は、言葉だけ「きかないよ♡」と出ていた）
  const t = field('guard', 1), { c, e } = t;
  t.at(1); e.hp = 900; c.pactAnswer(e, { answer: 'resist' });
  assert.equal(e.hp, 900 - Math.round(1000 * (B.refTricks?.pact?.finishPct ?? 0.6) * t.N.mul));
}
{ // 吸ったときに働く素質（傷がふさがる・おすそわけ）は、経験値を吸う技（拘束のほか）を持つ子だけに出る
  const web = (id) => { const out = []; for (const b of ['charm', 'cruel', 'tease']) for (let i = 0; i < 7; i++) for (const x of webNodeOf(id, b, i)?.effects ?? []) if (x.kind === 'skill') out.push(x.id); for (const x of SKILL_TREES[id]?.complete?.effects ?? []) if (x.kind === 'skill') out.push(x.id); return out; };
  const sips = (s) => SKILL_DEFS[s] && SKILL_DEFS[s].category !== 'bind' && !isIndirect(s) && !isSpillSkill(s) && (B.skills[s]?.expRate ?? 0) > 0 && (normalizeStage(SKILL_STAGES[s], SKILL_DEFS[s].category, B.stage).perHit?.exp ?? 0) > 0;
  for (const [id, list] of Object.entries(GIRL_TALENTS)) {
    const d = ENEMIES_BY_ID[id];
    if (!d || !list.some((x) => x.id === 'mend' || x.id === 'share')) continue;
    assert.ok([d.normalSkill, ...(d.skills ?? []), d.advancedSkill, ULTIMATE_BY_RACE[id]?.id, ...web(id)].some(sips), `${d.name}：経験値を吸う技が無いのに、吸ったときの素質がある（girlTalents.js の NO_SIP へ）`);
  }
}
{ // 技の名前の「＋」：吸う量が増えた技だけ
  const t = room('thiefChan', { half: 4, w: 31 }), { c, e } = t, before = webTalents(c.p, 'thiefChan', B).plus.size;
  lap(c.p, 'thiefChan', 3);
  const plus = webTalents(c.p, 'thiefChan', B).plus;
  assert.ok(before === 0 && plus.size > 0);
  const s = [...plus][0];
  assert.ok(c.skillLabel(s, e).endsWith('＋') && !c.skillLabel(s).endsWith('＋'));
}
console.log('OK');
