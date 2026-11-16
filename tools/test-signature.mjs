// 看板の攻め（battle/combatSignature.js）：新しい予告・地形・押し出し・暗闇・絶頂の宣言・種族の性質・目覚めた子の演出
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SIGNATURE_TRAITS } from '../src/data/signatures.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(3);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.isWalkable = () => true;
  exp.walk = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.hazards = [];
  exp.barriers = [];
  exp.combat.sigReset();
  exp.combat.on('later', ({ fn }) => fn());
  const fxs = [];
  const ses = [];
  exp.combat.on('fx', (f) => fxs.push(f));
  exp.combat.on('se', (s) => ses.push(s.id));
  return { save, exp, c: exp.combat, hero: exp.hero, p: save.persistent, fxs, ses };
}
const put = (t, sp, dx, dy) => { t.exp.noTwin = true; try { return t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, 10); } finally { t.exp.noTwin = false; } };
const step = (t, dx, dy) => { t.hero.moveTo(t.hero.tx + dx, t.hero.ty + dy); t.hero.setDir?.(dx, dy); };
const mp = (t) => t.c.hs.mp;
// 主人公の番がひとつ進んで、番の終わり（ゲームでは、主人公が動く → 敵の番 → 番の終わり の順）
const tick = (t) => { t.exp.turnCount += 1; t.c.sigTurn(); };

// ---- SE がそろっている ----
for (const id of ['sigMark', 'sigStrike', 'sigSlide', 'sigDark', 'sigDeclare', 'sigTick', 'sigDeclareFire', 'sigAwake']) assert.ok(SE_TABLE[id], id);

// ---- 時限の床：3・2・1 で弾ける。外へ出れば外れる ----
{
  const t = setup();
  const e = put(t, 'kitten', 3, 0);
  assert.equal(t.c.applySetup(e, { kind: 'strike', pattern: 'timed', area: { shape: 'blast', r: 1 }, mpRate: 0.2, label: '時限' }), true);
  assert.equal(t.c.strikes()[0].delay, B.signature.strike.timedDelay);
  assert.equal(t.c.sigSetupBlocked(e, { kind: 'strike' }), true, 'ひとりが刻めるのは 1 組まで');
  const m0 = mp(t);
  tick(t); tick(t);
  assert.equal(mp(t), m0, 'まだ弾けない');
  tick(t);
  assert.ok(mp(t) < m0, '動かなかったので、つかまった');
  assert.equal(t.c.strikes().length, 0);
  // よける
  t.c.applySetup(e, { kind: 'strike', pattern: 'timed', area: { shape: 'blast', r: 1 }, mpRate: 0.2 });
  const m1 = mp(t);
  step(t, 1, 1);
  tick(t); tick(t); tick(t);
  assert.equal(mp(t), m1, '斜めへ抜けたので外れ');
}

// ---- 先読み：向いている先を読む。止まれば外れ、進めば当たる ----
{
  const t = setup();
  const e = put(t, 'kitten', -3, 0);
  t.hero.setDir(1, 0);
  t.c.applySetup(e, { kind: 'strike', pattern: 'predict', mpRate: 0.2 });
  const k = t.c.strikes()[0];
  assert.ok(!k.tiles.some((p) => p.x === t.hero.tx && p.y === t.hero.ty), 'いまのマスは塗らない');
  const m0 = mp(t);
  tick(t);
  assert.equal(mp(t), m0, '止まれば外れ');
  t.c.applySetup(e, { kind: 'strike', pattern: 'predict', mpRate: 0.2 });
  step(t, 1, 0);
  tick(t);
  assert.ok(mp(t) < m0, '読まれた先へ進むと、当たる');
}

// ---- 安全地帯：ハートの穴だけ安全 ----
{
  const t = setup();
  const e = put(t, 'kitten', 3, 0);
  t.c.applySetup(e, { kind: 'strike', pattern: 'safe', mpRate: 0.2 });
  const k = t.c.strikes()[0];
  assert.ok(k.holes.length >= 1);
  assert.ok(k.tiles.some((p) => p.x === t.hero.tx && p.y === t.hero.ty), 'いまのマスは危ない');
  const h = k.holes[0];
  t.hero.moveTo(h.x, h.y);
  const m0 = mp(t);
  tick(t);
  assert.equal(mp(t), m0, '穴に入れば安全');
}

// ---- 波紋：1 ターンに 1 マスずつ広がる（順番がある）・リズム：1 歩ずつ踊ればよけられる ----
{
  const t = setup();
  const e = put(t, 'kitten', 3, 0);
  t.c.applySetup(e, { kind: 'strike', pattern: 'ripple', mpRate: 0.2 });
  const ks = t.c.strikes();
  assert.equal(ks.length, B.signature.strike.waves);
  assert.deepEqual(ks.map((k) => k.delay), [1, 2, 3]);
  assert.deepEqual(ks.map((k) => k.order), [1, 2, 3]);
  // 内側へ入っていけば、よけられる
  const m0 = mp(t);
  for (let i = 0; i < 3; i++) { step(t, -1, 0); tick(t); }
  assert.equal(mp(t), m0, '弾けたあとの内側へ入った');
}
{
  const t = setup();
  const e = put(t, 'kitten', 4, 0);
  t.c.applySetup(e, { kind: 'strike', pattern: 'rhythm', mpRate: 0.2 });
  const m0 = mp(t);
  for (let i = 0; i < 3; i++) { step(t, 0, i % 2 ? -1 : 1); tick(t); }
  assert.equal(mp(t), m0, '拍に合わせて 1 歩ずつ');
  t.c.applySetup(e, { kind: 'strike', pattern: 'rhythm', mpRate: 0.2 });
  tick(t);
  assert.ok(mp(t) < m0, '止まると 1 拍目で当たる');
}

// ---- 跳ね返る直線：壁で跳ね返って、来た道を戻る ----
{
  const t = setup();
  const hx = t.hero.tx;
  t.exp.map.isWalkable = (x) => x <= hx + 1;
  const e = put(t, 'kitten', -2, 0);
  t.c.applySetup(e, { kind: 'strike', pattern: 'bounce', mpRate: 0.2, len: 6 });
  const k = t.c.strikes()[0];
  assert.ok(k.tiles.some((p) => p.reflected), '跳ね返った');
  assert.ok(k.tiles.every((p) => p.x <= hx + 1), '壁の向こうへは行かない');
}

// ---- うその予告：目立つ十字はうそ。本命は斜め。動かなければ当たらない ----
{
  const t = setup();
  const e = put(t, 'kitten', 3, 0);
  t.c.applySetup(e, { kind: 'strike', pattern: 'feint', mpRate: 0.2 });
  assert.equal(t.c.strikes().filter((k) => k.fake).length, 1);
  const m0 = mp(t);
  tick(t);
  assert.equal(mp(t), m0, '動かなければ、うそにも本命にも当たらない');
  t.c.applySetup(e, { kind: 'strike', pattern: 'feint', mpRate: 0.2 });
  step(t, 1, 1);
  tick(t);
  assert.ok(mp(t) < m0, '斜めへ逃げると、本命に当たる');
}

// ---- 着地：跳び上がって動かない。2 ターン後に真ん中へ降りてくる ----
{
  const t = setup();
  const e = put(t, 'kitten', 3, 0);
  const center = { x: t.hero.tx, y: t.hero.ty };
  t.c.applySetup(e, { kind: 'strike', pattern: 'landing', mpRate: 0.2 });
  assert.equal(t.c.sigAct(e), true, '跳んでいる間は動かない');
  step(t, 2, 0);   // 2 マス離れる
  const m0 = mp(t);
  tick(t); tick(t);
  assert.equal(mp(t), m0, '離れたので外れ');
  assert.ok(chebyshev(e.tx, e.ty, center.x, center.y) <= 1, '降りてきた');
  assert.equal(e.sigCrouch, null);
  assert.equal(t.c.sigAct(e), false);
}

// ---- ぬるぬる床：踏むと滑る。滑った先に女の子がいたら、胸に飛びこむ ----
{
  const t = setup();
  const e = put(t, 'kitten', 4, 0);
  t.c.terrain().push({ kind: 'slick', x: t.hero.tx + 1, y: t.hero.ty, turns: 5, owner: e.id, color: '#9fe3ff', label: 'ぬるぬる' });
  const x0 = t.hero.tx;
  step(t, 1, 0);
  const m0 = mp(t);
  t.c.sigHeroStepped(t.hero.tx, t.hero.ty, 1, 0);
  assert.equal(t.hero.tx, x0 + 3, '女の子の手前まで滑った');
  assert.ok(mp(t) < m0, '飛びこんで吸われた');
}

// ---- 置く地形：ぬるぬる・ソファ・香り・スポットライト・舞台・柵 ----
{
  const t = setup();
  const e = put(t, 'kitten', 3, 0);
  assert.equal(t.c.applySetup(e, { kind: 'terrain', terrain: 'slick' }), true);
  assert.equal(t.c.terrain().filter((x) => x.kind === 'slick').length, B.signature.terrain.slick.n);
  assert.equal(t.c.sigSetupBlocked(e, { kind: 'terrain', terrain: 'slick' }), true, '同じ地形は重ねない');
  // ソファ：座ると動けない（続けては座らない）
  t.c.applySetup(e, { kind: 'terrain', terrain: 'sofa', mpRate: 0.2 });
  const sofa = t.c.terrain().find((x) => x.kind === 'sofa');
  t.c.terrain().splice(0, t.c.terrain().length, sofa);
  t.hero.moveTo(sofa.x, sofa.y);
  const m0 = mp(t);
  t.c.sigHeroStepped(sofa.x, sofa.y, 0, 0);
  assert.ok(mp(t) < m0 && t.c.conditions.has('pinned'), '座りこんだ');
  const m1 = mp(t);
  t.c.sigHeroStepped(sofa.x, sofa.y, 0, 0);
  assert.equal(mp(t), m1, 'すぐには、また座らない');
}
{
  const t = setup();
  const e = put(t, 'kitten', 4, 0);
  t.c.applySetup(e, { kind: 'terrain', terrain: 'light', mpRate: 0.1 });
  const m0 = mp(t);
  tick(t);
  assert.ok(mp(t) < m0 && t.c.conditions.has('gazeLocked'), 'スポットライトの中で見とれる');
  // 香り：主人公へ漂ってくる
  const t2 = setup();
  const e2 = put(t2, 'kitten', 6, 0);
  t2.c.applySetup(e2, { kind: 'terrain', terrain: 'scent', mpRate: 0.1 });
  const cl = t2.c.terrain()[0];
  const d0 = chebyshev(cl.cx, cl.cy, t2.hero.tx, t2.hero.ty);
  tick(t2);
  assert.equal(chebyshev(cl.cx, cl.cy, t2.hero.tx, t2.hero.ty), d0 - 1, '1 マス漂ってきた');
  // 舞台：上にいると、その子の技が強い
  const t3 = setup();
  const e3 = put(t3, 'kitten', 1, 0);
  assert.equal(t3.c.sigPowerMul(e3, SKILL_DEFS.kittenTease), 1);
  t3.c.applySetup(e3, { kind: 'terrain', terrain: 'stage' });
  assert.equal(t3.c.sigPowerMul(e3, SKILL_DEFS.kittenTease), B.signature.terrain.stage.powerMul);
  // 柵：結界として、逃げ道をふさぐ
  const t4 = setup();
  const e4 = put(t4, 'kitten', -2, 0);
  t4.c.applySetup(e4, { kind: 'terrain', terrain: 'fence' });
  assert.ok(t4.c.barriers().length >= 2 && t4.c.barrierAt(t4.hero.tx + 1, t4.hero.ty), '向こう側をふさいだ');
}

// ---- 押し出し：壁に押しつけたら壁ドン・引き寄せ ----
{
  const t = setup();
  const hx = t.hero.tx;
  t.exp.map.isWalkable = (x) => x <= hx + 1;
  const e = put(t, 'kitten', -1, 0);
  const m0 = mp(t);
  assert.equal(t.c.sigSetupBlocked(e, { kind: 'push', range: 1 }), false);
  t.c.applySetup(e, { kind: 'push', n: 3 });
  assert.equal(t.hero.tx, hx + 1, '壁まで押された');
  assert.ok(mp(t) < m0 && t.c.conditions.has('pinned'), '壁ドン');
  const t2 = setup();
  const e2 = put(t2, 'kitten', 4, 0);
  assert.equal(t2.c.sigSetupBlocked(e2, { kind: 'push', range: 1 }), true, '遠いと押せない');
  t2.c.applySetup(e2, { kind: 'push', pull: true, n: 2 });
  assert.equal(chebyshev(e2.tx, e2.ty, t2.hero.tx, t2.hero.ty), 2, '引き寄せた');
}

// ---- 暗闇：遠い子の予告は見えない ----
{
  const t = setup();
  const e = put(t, 'kitten', 1, 0);
  const far = put(t, 'kitten', 5, 0);
  t.c.applySetup(e, { kind: 'dark' });
  assert.equal(t.c.intentHiddenFor(far), true);
  assert.equal(t.c.intentHiddenFor(e), false);
  for (let i = 0; i < B.signature.dark.turns; i++) tick(t);
  assert.equal(t.c.intentHiddenFor(far), false, '晴れた');
}

// ---- 絶頂の宣言：count 回当たると一気にとどめ。叩く・離れて耐えると抗える ----
{
  const t = setup();
  const e = put(t, 'kitten', 1, 0);
  t.c.applySetup(e, { kind: 'declare', count: 3 });
  assert.equal(t.c.declare.left, 3);
  assert.equal(t.c.sigSetupBlocked(e, { kind: 'declare' }), true, '宣言は重ねない');
  t.c.declareTick(e); t.c.declareTick(e);
  assert.equal(t.c.declare.left, 1);
  assert.ok(mp(t) > t.c.mpFloor());
  t.c.declareTick(e);
  assert.equal(t.c.declare, null);
  assert.ok(t.c.mpSpent(), '一気にとどめ');
  assert.ok(e.declareCd > t.exp.turnCount, 'しばらく宣言しない');
}
{
  const t = setup();
  const e = put(t, 'kitten', 1, 0);
  t.c.applySetup(e, { kind: 'declare', count: 3 });
  t.c.onEnemyDamaged(e, 5);
  assert.equal(t.c.declare.resist, 1);
  e.moveTo(t.hero.tx + 6, t.hero.ty);
  tick(t);
  assert.equal(t.c.declare, null, '叩いて、離れて耐えた');
  // ほかの子の技では減らない
  const t2 = setup();
  const a = put(t2, 'kitten', 1, 0);
  const b = put(t2, 'blackRibbon', -1, 0);
  t2.c.applySetup(a, { kind: 'declare', count: 3 });
  t2.c.sigAfterHit({ e: b, def: SKILL_DEFS.peachBreath });
  assert.equal(t2.c.declare.left, 3);
  t2.c.sigAfterHit({ e: a, def: SKILL_DEFS.kittenTease });
  assert.equal(t2.c.declare.left, 2, '宣言した子の技で減る');
  // 予告に当たっても減る
  t2.c.applySetup(a, { kind: 'strike', pattern: 'timed', delay: 1, mpRate: 0.01 });
  tick(t2);
  assert.equal(t2.c.declare.left, 1);
  // 倒すと消える
  t2.c.sigOnKill(a);
  assert.equal(t2.c.declare, null);
}

// ---- 種族の性質：寸止め・許し・余韻への追い打ち・合わせ技 ----
{
  const t = setup();
  const L = B.signature.lure;
  const e = put(t, 'kitten', 1, 0);
  const keep = SIGNATURE_TRAITS.kitten;
  SIGNATURE_TRAITS.kitten = { edge: true };
  try {
    const def = SKILL_DEFS.kittenTease;
    assert.equal(t.c.sigPowerMul(e, def), L.edgeHoldMul, '積もっている間は弱め');
    for (let i = 0; i < L.edgeMax; i++) t.c.sigAfterHit({ e, def });
    assert.equal(e.edge, L.edgeMax);
    t.c.onEnemyDamaged(e, 3);
    assert.equal(e.edge, L.edgeMax - 1, '叩くと 1 つ抜ける');
    t.c.sigAfterHit({ e, def });
    const m = t.c.sigPowerMul(e, def);
    assert.ok(Math.abs(m - (1 + L.edgeReleasePer * L.edgeMax)) < 1e-9, '積もりきると解放');
    t.c.sigAfterHit({ e, def });
    assert.equal(e.edge, 0, '解放したら空に');
    assert.equal(t.c.sigPowerMul(e, SKILL_DEFS[('kittenKissHold')]), 1, '拘束には効かない');
    SIGNATURE_TRAITS.kitten = { permit: true };
    t.c.hs.mp = t.c.hs.maxMp;
    assert.equal(t.c.sigPowerMul(e, def), 1);
    t.c.hs.mp = 0;
    assert.ok(Math.abs(t.c.sigPowerMul(e, def) - (1 + L.permitPer)) < 1e-9, 'MP が無いほど強い');
    t.c.hs.mp = t.c.hs.maxMp;
    SIGNATURE_TRAITS.kitten = { afterglowChase: true };
    t.c.climax.afterglowLeft = 3;
    assert.equal(t.c.sigPowerMul(e, def), L.afterglowMul);
    e.moveTo(t.hero.tx + 3, t.hero.ty);
    assert.equal(t.c.sigAct(e), true, '余韻のあいだ、詰めてくる');
    assert.equal(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty), 1);
    t.c.climax.afterglowLeft = 0;
    SIGNATURE_TRAITS.kitten = { sync: true };
    const f = put(t, 'kitten', -1, 0);
    assert.equal(t.c.sigPowerMul(e, def), L.syncMul, '二人で並ぶと強い');
    f.moveTo(t.hero.tx - 4, t.hero.ty);
    assert.equal(t.c.sigPowerMul(e, def), 1);
  } finally {
    SIGNATURE_TRAITS.kitten = keep;
  }
}

// ---- 目覚めた子：演出が豪華になり、awake の数値に置き換わる ----
{
  const t = setup();
  const e = put(t, 'bedroomDevil', 3, 0);
  assert.equal(t.c.sigAwake(e), false);
  t.p.awakened = { apprenticeDebut: true };
  assert.equal(t.c.sigAwake(e), true);
  const s = { kind: 'strike', pattern: 'timed', mpRate: 0.1, awake: { mpRate: 0.5, delay: 1 } };
  assert.equal(t.c.sigResolve(e, s).mpRate, 0.5);
  t.fxs.length = 0;
  t.ses.length = 0;
  t.c.applySetup(e, s);
  const k = t.c.strikes()[0];
  assert.equal(k.awake, true);
  assert.equal(k.mpRate, 0.5);
  assert.equal(k.delay, 1, '目覚めた子は、すぐ弾ける');
  assert.ok(t.ses.includes('sigAwake'), '上乗せの和音');
  assert.ok(t.fxs.some((f) => f.type === 'ring' && f.color === '#ffd36b'), '金色の冠');
  assert.ok(t.c.sigFxMul(e) > 1);
}

// ---- 倒すと、その子の予告と地形が消える（踏んだら残る床は、そのまま） ----
{
  const t = setup();
  const e = put(t, 'kitten', 3, 0);
  t.c.applySetup(e, { kind: 'strike', pattern: 'timed' });
  t.c.applySetup(e, { kind: 'terrain', terrain: 'light' });
  t.c.applySetup(e, { kind: 'terrain', terrain: 'slick' });
  t.c.sigOnKill(e);
  assert.equal(t.c.strikes().length, 0);
  assert.ok(t.c.terrain().every((x) => x.kind === 'slick'));
  // 階が変わると、ぜんぶ消える
  t.c.resetGimmicks();
  assert.equal(t.c.terrain().length, 0);
}

// ==== 第 1 陣（10 人）：看板の攻め・範囲の必殺技・目覚めの条件 ====
{
  const { SIG_ROSTER, SIG_AWAKENINGS } = await import('../src/data/skillsSignature.js');
  const { ENEMIES_BY_ID } = await import('../src/data/enemies.js');
  const { AWAKENINGS } = await import('../src/data/awakenings.js');
  const { SKILL_NAMES } = await import('../src/data/defeatSkills.js').catch(() => ({}));
  for (const [sp, ids] of Object.entries(SIG_ROSTER)) {
    assert.deepEqual(ENEMIES_BY_ID[sp].skills, ids, sp + ' の必殺技');
    const sig = ids.find((id) => SKILL_DEFS[id]?.setup);
    assert.ok(sig, sp + ' に看板の攻めがある');
    assert.ok(B.skills[sig]?.range >= 1, sig + ' の数値');
    assert.ok(AWAKENINGS['sig_' + sp]?.feat, sp + ' の目覚めの条件');
  }
  assert.equal(Object.keys(SIG_AWAKENINGS).length, Object.keys(SIG_ROSTER).length, 'ひとりにひとつ、目覚めの条件');
  assert.ok(Object.keys(SIG_ROSTER).length >= 40);
  assert.ok(SKILL_DEFS.kittenDare.area && SKILL_DEFS.pleadPlease.area, '残した必殺技も範囲');
  // 10 人とも、看板の攻めがちゃんと出せる
  for (const [sp, ids] of Object.entries(SIG_ROSTER)) {
    const t = setup();
    const sig = ids.find((id) => SKILL_DEFS[id]?.setup);
    const sets = [SKILL_DEFS[sig].setup].flat();
    const e = put(t, sp, sets.some((x) => x.kind === 'push' && !x.pull) ? -1 : 3, 0);
    const logs = [];
    t.c.on('log', (k) => logs.push(k));
    t.c.useSkill(e, sig, {});
    assert.ok(logs.includes('gimmickSet'), sp + ' の ' + sig + ' が決まった（' + logs.join(',') + '）');
    assert.ok(t.c.strikes().length || t.c.terrain().length || t.c.declare || t.c.barriers().length || t.hero.tx !== e.tx + 1 || t.c.darkTurns, sp + ' の仕掛けが残った');
    // 必殺技・溜め技には、仕掛けの技を選ばない
    for (let i = 0; i < 20; i++) assert.ok(!SKILL_DEFS[t.c.finisherSkillOf(e)]?.setup, sp + ' の必殺技は当てる技');
  }
}
// 目覚めたがって、看板の攻めを多めに選ぶ。決められるたびに目覚めへ近づき、そろうと目覚める
{
  const t = setup();
  const e = put(t, 'kitten', 3, 0);
  const acts = [{ skillId: 'kittenBounceKiss', weight: 1 }, { skillId: 'kittenDare', weight: 1 }];
  t.c.sigGoalWeights(e, acts);
  assert.equal(acts[0].weight, B.signature.feat.pursueMul);
  assert.equal(acts[1].weight, 1);
  for (let i = 0; i < 3; i++) {
    t.c.strikes().length = 0;
    t.c.applySetup(e, SKILL_DEFS.kittenBounceKiss.setup);
    const k = t.c.strikes()[0];
    t.hero.moveTo(k.tiles[0].x, k.tiles[0].y);
    tick(t);
  }
  assert.equal(t.p.feats.sig_kitten, 3);
  assert.equal(t.p.awakened?.sig_kitten, true, '目覚めた');
  assert.equal(t.c.sigAwake(e), true);
  const acts2 = [{ skillId: 'kittenBounceKiss', weight: 1 }];
  t.c.sigGoalWeights(e, acts2);
  assert.equal(acts2[0].weight, 1, '目覚めたら、ふつうに戻る');
  t.c.applySetup(e, SKILL_DEFS.kittenBounceKiss.setup);
  assert.equal(t.c.strikes()[0].mpRate, 0.24, '目覚めた数値');
  // ほかの攻め方では進まない
  const d = put(t, 'darkSister', 1, 1);
  t.c.sigFeat(d, 'strike', 'bounce');
  assert.equal(t.p.feats.sig_darkSister ?? 0, 0);
  t.c.sigFeat(d, 'declareFire');
  assert.equal(t.p.awakened.sig_darkSister, true, '告解の宣言は 1 回で目覚める');
}

// レッドカーペット：斜めにずれていても、主人公の足もとを通る
{
  const t = setup();
  const e = put(t, 'bluePrincess', 2, -1);
  t.c.applySetup(e, { kind: 'terrain', terrain: 'stage', shape: 'carpet', len: 7, powerMul: 1.5 });
  assert.equal(t.c.heroOnStage(e), true, 'カーペットの上');
  assert.equal(t.c.sigPowerMul(e, SKILL_DEFS.giveMeMana), 1.5);
}
// ==== チャームポイント技 ====
{
  const t = setup();
  const e = put(t, 'sakuraEnchantress', -3, 0);
  // どの部位の形も、主人公のマスを含み、1 歩で抜けられる隙間がある
  for (const attr of ['mouth', 'bust', 'hip', 'foot', 'hand']) {
    const tiles = t.c.charmShape(attr, e, t.hero);
    const on = (x, y) => tiles.some((p) => p.x === x && p.y === y);
    assert.ok(on(t.hero.tx, t.hero.ty), attr + '：いまのマスは危ない');
    const gap = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([dx, dy]) => !on(t.hero.tx + dx, t.hero.ty + dy));
    assert.ok(gap, attr + '：1 歩で抜けられる');
  }
  // 桃尻：当たると、見とれて腰くだけ。目覚めに近づく
  t.c.applySetup(e, { kind: 'strike', pattern: 'charm', mpRate: 0.1 });
  const k = t.c.strikes()[0];
  assert.equal(k.charm, 'hip', 'その子のチャームポイント');
  tick(t);
  assert.ok(t.c.conditions.has('gazeLocked') && t.c.conditions.has('pinned'), '見とれて腰くだけ');
  assert.equal(t.p.feats.sig_sakuraEnchantress, 1);
  // 胸：谷間へ吸い寄せ
  const t2 = setup();
  const b = put(t2, 'powerBunny', 4, 0);
  t2.c.sigCharmEffect(b, 'bust');
  assert.equal(chebyshev(b.tx, b.ty, t2.hero.tx, t2.hero.ty), 2, '谷間へ吸い寄せられた');
  t2.c.sigCharmEffect(b, 'hand');
  assert.ok(t2.c.conditions.has('handLed'), '指を絡められた');
}
// 見せつけ：叩くと、必ずそのチャームポイントに触れてしまう（剣でも）
{
  const t = setup();
  const e = put(t, 'velvetBunny', 1, 0);
  assert.equal(t.c.sigSetupBlocked(e, { kind: 'present' }), false);
  t.c.applySetup(e, { kind: 'present', turns: 2 });
  assert.equal(e.presenting.attr, 'hip');
  assert.equal(t.c.sigSetupBlocked(e, { kind: 'present' }), true, '見せつけは重ねない');
  const hp0 = e.hp;
  const mp0 = mp(t);
  const r = t.c.heroAttack(e);
  assert.equal(r.touched, true, '触れてしまった');
  assert.equal(e.hp, hp0, 'ダメージは無い');
  assert.ok(mp(t) < mp0, '深く吸われた');
  assert.equal(e.presenting, null, '一度触れたら、おしまい');
  assert.equal(t.p.feats.sig_velvetBunny, 1);
  // 時間が過ぎれば、ふつうに叩ける
  t.c.applySetup(e, { kind: 'present', turns: 1 });
  t.exp.turnCount += 2;
  assert.equal(t.c.sigPresentForce(e), false);
}
// 怪力バニーさん：壁を立てて、そこへ胸で壁ドン
{
  const t = setup();
  const e = put(t, 'powerBunny', -1, 0);
  const mp0 = mp(t);
  t.c.useSkill(e, 'bunnyBustKabedon', {});
  assert.ok(t.c.barriers().length >= 1, '壁が立った');
  assert.ok(t.c.conditions.has('pinned') && mp(t) < mp0, '壁ドン');
  assert.equal(t.p.feats.sig_powerBunny, 1);
}
// 銀狐メイドさん：磨きたての床で滑ると、目覚めに近づく
{
  const t = setup();
  const e = put(t, 'silverFoxMaid', 5, 3);
  t.c.terrain().push({ kind: 'slick', x: t.hero.tx + 1, y: t.hero.ty, turns: 5, owner: e.id, color: '#9fe3ff', label: '磨きたての床' });
  step(t, 1, 0);
  t.c.sigHeroStepped(t.hero.tx, t.hero.ty, 1, 0);
  assert.equal(t.p.feats.sig_silverFoxMaid, 1);
}

// 敵の番に刻まれた予告は、その番の終わりには弾けない（主人公が 1 回動いてから）
{
  const t = setup();
  const e = put(t, 'kitten', 3, 0);
  t.c.applySetup(e, { kind: 'strike', pattern: 'timed', delay: 1, mpRate: 0.2 });
  t.c.applySetup(e, { kind: 'terrain', terrain: 'light', mpRate: 0.2 });
  const m0 = mp(t);
  t.c.sigTurn();   // 刻んだ番の終わり
  assert.equal(t.c.strikes().length, 1, 'まだ弾けない');
  assert.equal(mp(t), m0, 'ライトも、置いた番には効かない');
  tick(t);
  assert.equal(t.c.strikes().length, 0, '主人公が 1 回動いたあとで弾ける');
  assert.ok(mp(t) < m0);
}
// 安全地帯：ハートの穴のうち 1 つは、必ず 1 歩で入れる
{
  for (let i = 0; i < 30; i++) {
    const t = setup();
    const e = put(t, 'angelGirl', 3, 0);
    t.c.applySetup(e, { kind: 'strike', pattern: 'safe', holes: 3 });
    const k = t.c.strikes()[0];
    assert.ok(k.holes.some((h) => chebyshev(h.x, h.y, t.hero.tx, t.hero.ty) === 1), '隣に穴がある');
  }
}

// 遠くからの誘いで歩かされている途中に、ほかの子が道へ入ってきても、同じマスに重ならない（combatChoice.rangedAcceptFollow）
{
  const t = setup();
  const timers = [];
  t.c.on('later', ({ sec, fn }) => timers.push({ sec, fn }));
  const e = put(t, 'kitten', 4, 0);
  t.c.rangedAcceptFollow(e, false);
  for (let dx = 1; dx <= 3; dx++) for (let dy = -1; dy <= 1; dy++) if (!t.exp.unitAt(t.hero.tx + dx, t.hero.ty + dy)) put(t, 'blackRibbon', dx, dy);
  timers.sort((a, b) => a.sec - b.sec).forEach((x) => x.fn());
  assert.ok(!t.exp.units.some((u) => u !== t.hero && u.tx === t.hero.tx && u.ty === t.hero.ty), '重ならない');
}

// ==== 焦らし：果てさせない（技のあとの吸い上げ・宣言も）・MP が多くても濃くなる ====
{
  const t = setup();
  const e = put(t, 'kitten', 1, 0);
  const hs = t.c.hs;
  // 焦らしの技の最中：その子の仕掛けの吸い上げでは果てない（最大 MP の 1 割を残す）
  t.c.edgeHold = { owner: e.id, turn: t.exp.turnCount };
  hs.mp = Math.round(hs.maxMp * 0.12);
  t.c.gimmickDrain(e, 50, 'mouth', 'テスト');
  assert.ok(hs.mp >= hs.maxMp * B.expDensity.edgeKeepRate, '焦らしの間は、1 割を残す');
  assert.ok(!t.c.solo, '果てない');
  // ほかの子の吸い上げは、ふつうに果てることがある
  const f2 = put(t, 'blackRibbon', -1, 0);
  assert.equal(t.c.edgeHeldBy(f2), false);
  // 宣言：焦らしの最中は、最後の 1 回を使わない
  t.c.declare = null;
  t.c.applySetup(e, { kind: 'declare', count: 1 });
  t.c.declareTick(e);
  assert.ok(t.c.declare && t.c.declare.left === 1, '焦らしの最中は、宣言どおりにいかせない');
  t.c.edgeHold = null;
  t.c.declareTick(e);
  assert.equal(t.c.declare, null, '焦らしが終われば、宣言どおり');
}
{
  // MP が満タンでも、焦らしの技なら濃くなる（ふつうの技は濃くならない）
  const t = setup();
  const e = put(t, 'kitten', 1, 0);
  t.c.hs.mp = t.c.hs.maxMp;
  t.save.currentRun.expDensity = 0;
  const plain = t.c.densityOnHit('kittenDare', SKILL_DEFS.kittenDare, 1, t.c.hs.mp, e, {});
  const edged = t.c.densityOnHit('kittenDare', SKILL_DEFS.kittenDare, 1, t.c.hs.mp, e, { edge: true });
  assert.equal(plain, 0, 'ふつうの技は、MP が多いと濃くならない');
  assert.ok(edged > 10, `焦らしの技は、しっかり濃くなる（${edged.toFixed(1)}）`);
}
{
  // 寸止めの子（おねだりバニー）：溜めている間の技は焦らし。溜めきった解放の一撃だけが果てさせる
  const t = setup();
  const e = put(t, 'pleadingBunny', 1, 0);
  assert.equal(t.c.sigEdgeHolding(e), true, '溜めている間は焦らし');
  e.edge = B.signature.lure.edgeMax;
  t.c.sigPowerMul(e, SKILL_DEFS.pleadPlease);   // 溜めきった：解放の一撃
  assert.equal(t.c.sigEdgeHolding(e), false, '解放の一撃は、焦らしではない');
}

// 拘束の間、主人公の位置がぶれない（引き寄せられてから捕まっても、前の位置へ滑り直さない）
{
  const t = setup();
  const e = put(t, 'kitten', 3, 0);
  t.hero.beginTurn();
  t.c.pullHeroToward(e, 2);
  t.c.startBound(e, 'kittenKissHold');
  t.c.boundUpdate(0.05);
  assert.deepEqual(t.hero.renderTile(0), t.hero.renderTile(1), '拘束の間は、いまのマスに留まる');
  assert.deepEqual(e.renderTile(0), e.renderTile(1), '拘束役も');
}

console.log('signature ok');
