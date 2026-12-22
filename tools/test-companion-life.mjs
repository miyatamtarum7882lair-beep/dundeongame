// File: tools/test-companion-life.mjs
// 2026-12-04：仲間の日々と、堕ちた仲間（battle/combatCompanion.js）
//   武闘家ちゃん（気合い・スキンシップ・やきもち）・しぐさ・見られている目・帰ってからの会話の種・
//   戻らなかった子（最後のことば・堕ちた）・堕ちた子が出てくる（見つける・昔を思い出す・倒すとまた来る）・見た目（髪型・髪の色）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID, kitIdOf } from '../src/data/enemies.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { COMPANIONS, AFTER_RUN_KEYS, FALLEN_OF } from '../src/data/companions.js';
import { getGirlLook, setGirlLook, hairStylesFor } from '../src/data/girlLooks.js';
import { BUFFS } from '../src/battle/buffs.js';
import { FALLEN_WEBS, fallenWebOpen, fallenWebAdd, fallenStageOf } from '../src/data/fallenWebs.js';

function setup(join = ['monk'], { floor = 1 } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 500, maxMp: 1000 });
  for (const id of join) save.persistent.companions[id].join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  c.companionsStartRun();
  exp.startFloor(floor);
  exp.map.isVisible = () => true;
  return { save, exp, c, hero: exp.hero, run: save.currentRun, p: save.persistent };
}
const unitOf = (t, id) => t.exp.units.find((u) => u.adv?.companion === id);
/** 献上の儀式（くじ 0 だと必ず始まる）を外す */
const noRite = (t, e) => { if (e?.fallenRite) { t.c.fallenRiteEnd(e); e.fallenRite = null; } e.lured = true; return e; };
/** 2026-12-22：u から、ほかの子のいない道で n 歩はなれた、空いたマス（主人公のそばに置くと、細い通路を仲間がふさいで、歩けないことがあった） */
function openAway(t, u, n, self) {
  const ex = t.exp;
  const free = (x, y) => ex.walk(x, y) && (!ex.unitAt(x, y) || ex.unitAt(x, y) === self);
  const seen = new Set([`${u.tx},${u.ty}`]);
  let ring = [[u.tx, u.ty]];
  for (let d = 1; d <= n && ring.length; d++) {
    const next = [];
    for (const [x, y] of ring) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = `${x + dx},${y + dy}`;
      if (seen.has(k) || !free(x + dx, y + dy)) continue;
      seen.add(k);
      next.push([x + dx, y + dy]);
    }
    ring = next;
  }
  return ring.length ? { x: ring[0][0], y: ring[0][1] } : null;
}
/** 主人公のとなりの、空いた歩けるマスへ */
function besideHero(t, a) {
  const h = t.hero;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const x = h.tx + dx;
    const y = h.ty + dy;
    if (t.exp.walk(x, y) && (!t.exp.unitAt(x, y) || t.exp.unitAt(x, y) === a)) { a.moveTo(x, y); return true; }
  }
  return false;
}

// ---- データ：武闘家ちゃん・堕ちた子・台詞 ----
{
  assert.ok(COMPANIONS.monk, '武闘家ちゃんがいる');
  assert.equal(COMPANIONS.monk.buff, 'monkGuts');
  assert.ok(BUFFS.monkGuts.mult.escapeNeed < 1, '気合い：振りほどきやすい');
  for (const id of ['priest', 'mage', 'monk']) {
    const L = COMPANIONS[id].lines;
    for (const k of ['gesturePure', 'gestureLewd', 'fallenSeen', 'afterCalm', ...AFTER_RUN_KEYS.map(([, v]) => v)]) assert.ok(L[k]?.length, `${id} の台詞 ${k}`);
    const fid = FALLEN_OF[id];
    const def = ENEMIES_BY_ID[fid];
    assert.ok(def?.npcOnly && def.fallenOf === id, `${fid} は堕ちた仲間（ふだんは出ない）`);
    assert.ok(!B.dungeon.enemySpecies.includes(fid), 'ふだんの出現には入らない');
    assert.ok(ENEMIES_BY_ID[kitIdOf(fid)] && kitIdOf(fid) !== fid, '技は、ほかの子から借りる');
    const D = ENEMY_DIALOGUE[fid];
    assert.ok(D?.sys?.meet?.length && D.sys.remember?.length && D.sys.toCompanion?.length && D.sys.killed, `${fid} の台詞`);
    assert.equal(D.choice.skillId, def.choiceSkill, '誘いの技は、借りた子の誘い');
  }
}
// ---- 武闘家ちゃん：気合い（一定ターンごと） ----
{
  const t = setup();
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'monk');
  assert.ok(a, '武闘家ちゃんが、そばにいる');
  besideHero(t, a);
  for (let i = 0; i <= B.companions.monk.every; i++) { t.exp.turnCount += 1; t.c.companionTurn(a); }
  assert.ok(t.c.buffs.items.some((b) => b.id === 'monkGuts'), '気合いがかかった');
}
// ---- スキンシップ：我慢が少し戻る。見ていた子はやきもち（武闘家ちゃんが狙われやすい） ----
{
  const t = setup();
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'monk');
  besideHero(t, a);
  const s = t.run.companions.monk;
  s.buffT = -999;   // 気合いは、まだ
  const anims = [];
  t.c.on('anim', (x) => anims.push(x.tag));
  const mp0 = t.c.hs.mp;
  t.c.companionSkinship(a);
  assert.ok(anims.includes('skinship'), 'くっつく');
  assert.ok(t.c.hs.mp > mp0, '我慢が少し戻る');
  // 見ている子がいると、やきもち
  const spot = t.exp.freeNear(a.tx, a.ty);
  const e = t.exp.spawnEnemy('nekoMaid', spot.x, spot.y, 30);
  t.c.companionSkinship(a);
  assert.ok((s.jealousUntil ?? -1) > (t.exp.turnCount ?? 0), 'やきもち：しばらく狙われやすい');
  const withJ = t.c.companionHuntChance(e, a, 3, 5);
  s.jealousUntil = -1;
  const noJ = t.c.companionHuntChance(e, a, 3, 5);
  assert.ok(withJ > noJ, 'やきもちを焼いた子は、武闘家ちゃんを狙いやすい');
}
// ---- しぐさ：穢れが少ないと清い・多いと穢れのしぐさ ----
{
  for (const [kg, tag] of [[0, 'gesture_pure'], [70, 'gesture_lewd']]) {
    const t = setup(['priest']);
    t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
    t.p.companions.priest.kegare = kg;
    const a = unitOf(t, 'priest');
    besideHero(t, a);
    const anims = [];
    t.c.on('anim', (x) => { if (x.unit === a) anims.push(x.tag); });
    const r = Math.random;
    Math.random = () => 0;   // くじは、かならず当たり
    try { t.c.companionIdleTurn(a); } finally { Math.random = r; }
    assert.ok(anims.includes(tag), `穢れ ${kg}：${tag}`);
  }
}
// ---- 見られている目：主人公が捕まっていると、そばの仲間に ----
{
  const t = setup(['mage']);
  const a = unitOf(t, 'mage');
  besideHero(t, a);
  assert.equal(t.c.companionWatchingHero(a), false, 'ふだんは出ない');
  t.c.bound = { binders: [] };
  assert.equal(t.c.companionWatchingHero(a), true, '捕まっているのを、見ている');
  t.c.bound = null;
}
// ---- 帰ってからの会話の種：見たこと・されたことが、拠点に残る ----
{
  const t = setup(['priest', 'mage']);
  t.c.companionMemo('priest', 'climaxSeen');
  t.c.companionMemo('priest', 'tempt');
  const out = t.c.companionsSettle();
  assert.deepEqual(out.lost, []);
  assert.equal(t.p.companions.priest.memo.tempt, 1, '誘いに乗るのを見た');
  assert.ok(t.p.companions.mage.memo, '何もなくても、残る（何もなかった、と話す）');
  const key = AFTER_RUN_KEYS.find(([k]) => (t.p.companions.priest.memo[k] ?? 0) > 0)?.[1];
  assert.equal(key, 'afterTempt', 'いちばん強く残ったこと');
}
// ---- 戻らなかった：最後のことば・堕ちた（拠点の空いた場所・あとの冒険に出てくる） ----
{
  const t = setup(['mage']);
  const a = unitOf(t, 'mage');
  t.c.companionSay(a, 'abducted');
  const said = t.run.companions.mage.lastLine;
  t.run.companions.mage.status = 'ABDUCTED';
  t.run.companions.mage.byName = 'ねこみみメイド';
  const out = t.c.companionsSettle();
  assert.deepEqual(out.lost, ['mage']);
  const st = t.p.companions.mage;
  assert.ok(st.lost && st.fallen, '戻らず、堕ちた');
  assert.equal(st.lastWords, said, '最後のことば');
  assert.equal(st.lostBy, 'ねこみみメイド');
}
// ---- 堕ちた子が、あとの冒険に出てくる：見つける・昔を思い出す・倒すと、また来る ----
{
  const t = setup(['priest'], { floor: 1 });
  Object.assign(t.p.companions.mage, { lost: true, fallen: true, join: false });
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  t.run.floor = B.companions.fallen.minFloor;
  const r = Math.random;
  let es;
  Math.random = () => 0;
  try { es = t.c.companionFallenFloor(); } finally { Math.random = r; }
  assert.equal(es.length, 1, '堕ちた魔法使いちゃんが出た');
  const e = noRite(t, es[0]);
  assert.equal(e.speciesId, 'fallenMage');
  assert.equal(e.fallenCompanion, 'mage');
  assert.equal(t.c.companionFallenFloor().length, 0, '1 回の冒険で 1 回まで');
  // 見つける（近づく）
  const spot = t.exp.freeNear(t.hero.tx, t.hero.ty);
  e.moveTo(spot.x, spot.y);
  const pr = unitOf(t, 'priest');
  const mp0 = t.c.hs.mp;
  t.c.companionFallenTick(0.1);
  assert.ok(e.fallenMet, '見つけた');
  assert.equal(t.p.companions.mage.fallenMet, 1);
  assert.ok(t.c.hs.mp < mp0, '我慢が揺らぐ');
  if (pr) assert.equal(t.run.companions.priest.memo?.fallenMet, 1, 'いまの仲間も、見てしまった');
  // 時間がたつと、昔を思い出しながら責める
  t.c.companionFallenTick(60);
  // 倒すと、また会いに来る
  t.c.killEnemy(e, 0);
  assert.equal(t.p.companions.mage.fallenBeaten, 1, '退けた回数');
}
// ---- 見た目：仲間は髪型 2 つ・はじめの髪の色。堕ちた子は、元の子と同じ見た目 ----
{
  const p = createDefaultSave().persistent;
  for (const id of ['priest', 'mage', 'monk']) {
    assert.equal(hairStylesFor(id).length, 2, `${id} は髪型 2 つ`);
    assert.ok(getGirlLook(p, id).hairColor, 'はじめの髪の色（緑のままにしない）');
  }
  setGirlLook(p, 'monk', { style: 'b', hairColor: '#2c2833' });
  assert.deepEqual(getGirlLook(p, 'fallenMonk'), { style: 'b', hairColor: '#2c2833' }, '堕ちても、同じ見た目');
}

// ---- 献上（2026-12-05）：吸う → 主のサキュバスへ歩く → 献上 → 主が強くなり、堕ちた子のウェブが開いて、力がつく ----
{
  for (const fid of Object.values(FALLEN_OF)) {
    const W = FALLEN_WEBS[fid];
    assert.ok(W && ['tribute', 'power', 'memory'].every((b) => W[b].length === 4) && W.core, `${fid} のウェブ`);
  }
  assert.equal(fallenStageOf(5, [2, 3, 4, 5]), 2, '段は点の累計');
  const t = setup(['priest'], { floor: 2 });
  Object.assign(t.p.companions.monk, { lost: true, fallen: true, join: false });
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const r = Math.random;
  let es;
  Math.random = () => 0;
  try { es = t.c.companionFallenFloor(); } finally { Math.random = r; }
  const e = noRite(t, es[0]);
  assert.equal(e.speciesId, 'fallenMonk');
  const m = t.c.fallenMistress(e);
  assert.ok(m && m.fallenMistressOf === 'monk', '主のサキュバスが、この階にいる');
  assert.ok(B.companions.fallen.mistressOf.monk.includes(m.speciesId), '武闘家ちゃんのご主人さまは、相性のいい子');
  // 吸っただけでは、まだ行かない（少し）
  t.c.companionFallenFed(e, 1);
  assert.equal(t.c.fallenTributeReady(e), false, '少しなら、まだ責める');
  // 拘束で吸った → 拘束が終わると、献上しに行く
  t.c.bound = { binders: [{ unit: e }] };
  t.c.companionFallenFed(e, 500);
  assert.equal(t.c.fallenTributeReady(e), false, '吸っている最中は、行かない');
  t.c.bound = null;
  assert.ok(t.c.fallenTributeReady(e), '拘束が終わったら、献上しに行く');
  { const sp = openAway(t, m, 3, e) ?? t.exp.freeNear(t.hero.tx, t.hero.ty); e.moveTo(sp.x, sp.y); }   // 主から離れたところで（儀式の準備で、となりに置かれていることがある）
  const boost0 = m.girlBoost ?? 1;
  const p0 = [e.tx, e.ty];
  assert.ok(t.c.companionFallenAct(e), 'この番は、献上しに行く');
  assert.ok(e.carrying || (t.p.companions.monk.fallenWeb?.offers ?? 0) > 0, '向かっている');
  assert.equal(Boolean(t.c.companionFallenIntent(e)?.label?.includes('献上')), Boolean(e.carrying), '予告の札');
  if (e.carrying) assert.notDeepEqual([e.tx, e.ty], p0, '主のもとへ歩いた');
  for (let i = 0; i < 60 && e.carrying; i++) t.c.companionFallenAct(e);
  const w = t.p.companions.monk.fallenWeb;
  assert.equal(w.offers, 1, '献上した');
  assert.equal(e.tribute, 0);
  assert.ok(m.girlBoost > boost0, '主が強くなった');
  assert.equal(m.trnPromoted, 1, '稽古をつけて、進級させた');
  assert.equal(t.p.companions.monk.mistress, m.speciesId, 'いまのご主人さま');
  assert.ok(w.pts.tribute > 0 && w.pts.power > 0, '堕ちた子のウェブに点');
  const open1 = fallenWebOpen(t.p.companions.monk, 'fallenMonk', B);
  assert.ok(open1.some((x) => x.branch === 'tribute') && open1.some((x) => x.branch === 'power'), '1 段目が開いた');
  assert.ok((e.absorbed ?? []).includes('evasive'), '開いた力が、その場でつく（軽い身のこなし）');
  // 倒すと、抱えていた分は散る（ウェブは残る）
  t.c.companionFallenFed(e, 10 ** 9);
  e.tributeBind = true;
  t.c.killEnemy(e, 0);
  assert.equal(e.tribute, 0, '献上されずに散った');
  assert.equal(t.p.companions.monk.fallenWeb.offers, 1, 'ウェブは残る');
  // 次に出てきたときは、育った力を持っている
  const t2 = setup([], { floor: 2 });
  t2.p.companions.monk = t.p.companions.monk;
  t2.exp.units = t2.exp.units.filter((u) => u.kind !== 'enemy');
  Math.random = () => 0;
  try { es = t2.c.companionFallenFloor(); } finally { Math.random = r; }
  assert.ok((es[0].absorbed ?? []).includes('evasive'), '次の冒険でも、育った力');
}
// ---- 組み合わせ：僧侶ちゃん → 爆乳サキュバス（加護を分ける）・魔法使いちゃん → ウィッチサキュバス（術式） ----
{
  // 候補：どのステージにも 1 人以上（ユニーク・ボスは入れない）
  const { ENEMIES_BY_ID } = await import('../src/data/enemies.js');
  for (const [id, list] of Object.entries(B.companions.fallen.mistressOf)) {
    for (const sp of list) assert.ok(ENEMIES_BY_ID[sp] && !ENEMIES_BY_ID[sp].unique && !ENEMIES_BY_ID[sp].boss && !ENEMIES_BY_ID[sp].npcOnly, `${id} のご主人さま ${sp}`);
    for (const stage of [1, 2, 3, 4]) assert.ok(list.some((sp) => ENEMIES_BY_ID[sp].stage === stage), `${id}：ステージ ${stage} にも、ご主人さま`);
  }
  {
    const t = setup([], { floor: 2 });   // 繁華街（ステージ 3）の階
    const st = (u) => ENEMIES_BY_ID[u.speciesId]?.stage;
    const top = Object.entries(t.exp.units.filter((u) => u.kind === 'enemy').reduce((a, u) => ({ ...a, [st(u)]: (a[st(u)] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0]?.[0];
    for (let i = 0; i < 8; i++) assert.equal(String(ENEMIES_BY_ID[t.c.fallenMistressSpecies('mage')].stage), top, 'その階の子と同じステージのご主人さまを呼ぶ');
  }
  for (const [id, sp, check] of [['priest', null, (m) => (m.absorbed ?? []).includes('blessing')], ['mage', null, (m) => m.mageLearned]]) {
    const t = setup([], { floor: 2 });
    Object.assign(t.p.companions[id], { lost: true, fallen: true, join: false });
    t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
    const r = Math.random;
    let es;
    Math.random = () => 0;
    try { es = t.c.companionFallenFloor(); } finally { Math.random = r; }
    const e = noRite(t, es[0]);
    const m = t.c.fallenMistress(e);
    assert.ok(B.companions.fallen.mistressOf[id].includes(m?.speciesId), `${id} のご主人さま`);
    t.c.fallenOffer(e, m);
    assert.ok(check(m), `${id}：組み合わせの献上`);
  }
}
// ---- 完全な堕落：献上は、運ばずに自分の中へ ----
{
  const t = setup([], { floor: 2 });
  const pc = Object.assign(t.p.companions.mage, { lost: true, fallen: true, join: false });
  const opened = fallenWebAdd(pc, 'fallenMage', { tribute: 99, power: 99, memory: 99 }, B);
  assert.ok(opened.some((x) => x.branch === 'core'), '3 本とも伸びきると、中央');
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const r = Math.random;
  let es;
  Math.random = () => 0;
  try { es = t.c.companionFallenFloor(); } finally { Math.random = r; }
  const e = noRite(t, es[0]);
  assert.ok((e.absorbed ?? []).includes('longReach') && (e.absorbed ?? []).includes('vigorous'), '奪われた魔力');
  const b0 = e.girlBoost;
  e.tribute = 1000;
  e.tributeBind = true;
  const pos = [e.tx, e.ty];
  assert.ok(t.c.companionFallenAct(e));
  assert.deepEqual([e.tx, e.ty], pos, '運ばない');
  assert.ok(e.girlBoost > b0, '自分が強くなる');
  assert.equal(pc.fallenWeb.offers, 1);
}
console.log('companion life: ok');
