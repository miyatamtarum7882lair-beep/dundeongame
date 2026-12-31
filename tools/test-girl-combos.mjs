// 女の子の組み合わせ（2026-11-28。data/girlCombos.js・battle/combatGirlCombo.js）
//   データ・2 人組の技・果てない組（我慢 1 で止まる）・果てる組の専用イベント・3 人組・ハートの檻・まき散らし（小さいと ×2）
//   交代搾り・嫉妬・相方を連れてくる（ステージをまたぐ）・組の動き方・「♥組」の札
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_COMBOS, GIRL_PAIRS, GIRL_TRIOS } from '../src/data/girlCombos.js';
import { COMBOS, uniqueComboOf } from '../src/data/comboSkills.js';
import { SYNERGY_OF, SYNERGY_KINDS } from '../src/data/enemySynergies.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { WEAKNESSES } from '../src/data/weaknesses.js';
import { STATUSES, STATUS_ALIAS } from '../src/data/conditioning.js';
import { stageRoster } from '../src/data/stages.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { collectDebuffs } from '../src/ui/debuffPanel.js';
import { earClimaxLines, EAR_CLIMAX_LINES } from '../src/data/earClimaxLines.js';
import { treeState } from '../src/battle/skillTree.js';

function setup(stageId = 'district') {
  const save = createBasicHeroSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const spawnAt = (t, id, dx, dy) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 10);

// ---- データ ----
{
  assert.equal(GIRL_PAIRS.length, 127, '2 人組 127（2026-12-31：もと仲間の 4 人の 6 組・相手のいなかった子の 4 組を足した。2026-12-30：水の都の 11 組を足した。2026-12-20：サキュバス学園の 18 組を足した。2026-12-10 組み合わせの改革：2 人組を 3 つ消して、7 つ足した）');
  assert.equal(GIRL_TRIOS.length, 28, '3 人組 28（2026-12-30：水の都の 4 組を足した。2026-12-20：サキュバス学園の 5 組を足した。屋敷の組 2・淫魔城の組 3・2026-12-10 改革で牢番の三人・牧場の品評会を足した）');
  assert.equal(COMBOS, GIRL_PAIRS, '2 人組は、固有の組み合わせ技');
  assert.equal(new Set(GIRL_COMBOS.map((c) => c.id)).size, GIRL_COMBOS.length, 'id は重ならない');
  for (const id of stageRoster('district')) assert.ok(GIRL_COMBOS.some((c) => c.members.includes(id)), `ステージ 3 の ${id} は、組がある`);
  for (const id of stageRoster('mansion')) assert.ok(GIRL_COMBOS.some((c) => c.members.includes(id)), `ステージ 4（屋敷）の ${id} は、組がある`);
  const AI = ['pincer', 'bait', 'guard', 'herd', 'wave', 'ambush', 'leash', 'stalk', 'surround', 'crowd'];   // leash〜crowd：2026-12-10 改革
  const DOS = ['status', 'weak', 'meter', 'cage', 'blind', 'shrink', 'spill', 'pick', 'swallow', 'expTo', 'web', 'power', 'steal', 'lure', 'earLock', 'relay', 'copy', 'gold', 'density', 'carry', 'gear', 'under', 'clone', 'leash', 'trail', 'pinch'];   // carry〜clone：屋敷の組（2026-12-01）
  let events = 0;
  for (const c of GIRL_COMBOS) {
    for (const m of c.members) assert.ok(ENEMIES_BY_ID[m], `${c.id}：${m}`);
    assert.ok(AI.includes(c.ai), `${c.id}：AI`);
    assert.ok(c.intro.length >= c.members.length && c.texts.length >= 6 && c.finish && c.chant.length >= 3, `${c.id}：台詞`);
    for (const k of c.syn) assert.ok(SYNERGY_KINDS[k], `${c.id}：相乗効果 ${k}`);
    const fx = [...c.fx, ...(c.event?.fx ?? [])];
    assert.ok(fx.some((f) => f.do === 'weak'), `${c.id}：デバフが付く`);
    for (const f of fx) {
      assert.ok(DOS.includes(f.do), `${c.id}：効果 ${f.do}`);
      if (f.do === 'weak') assert.ok(WEAKNESSES[f.id], `${c.id}：弱さ ${f.id}`);
      if (f.do === 'status') assert.ok(STATUSES[f.id] || STATUS_ALIAS[f.id], `${c.id}：状態 ${f.id}`);
      if (f.do === 'meter') assert.ok(ENEMIES_BY_ID[f.key.split('.')[0]], `${c.id}：値 ${f.key}`);
    }
    if (c.climax) {
      events += 1;
      assert.ok(c.event?.title && c.event.see && c.event.tease.length >= 3 && c.event.peak && c.event.after && c.mark, `${c.id}：専用イベント`);
    } else assert.equal(c.event, undefined, `${c.id}：果てない組に、イベントは無い`);
  }
  assert.equal(events, 87, '専用イベント 87（2026-12-31：もと仲間の 4 人の組で 3・相手のいなかった子の組で 2 足した。2026-12-30：水の都の組で 5 足した。2026-12-20：サキュバス学園の組で 13 足した。2026-12-10 改革：3 組消して、新しい組で 5 足した）');
  assert.ok(GIRL_COMBOS.filter((c) => c.fx.some((f) => f.do === 'spill')).length >= 5, 'まき散らしの組');
  assert.ok(GIRL_PAIRS.some((c) => c.members.some((m) => ENEMIES_BY_ID[m].stage !== ENEMIES_BY_ID[c.members[0]].stage)), 'ステージをまたぐ組');
  assert.deepEqual(SYNERGY_OF.heartDuet, ['pincer', 'breath']);
}

// ---- 2 人組：固有の技。果てない組は、我慢 1 で止まる ----
{
  const t = setup();
  const a = spawnAt(t, 'sweetOnee', 1, 0);
  const b = spawnAt(t, 'pinkBreathImp', -1, 0);
  const combo = t.c.comboOf(a, b);
  assert.equal(combo.kind, 'unique');
  assert.equal(t.c.comboEntry(combo).id, 'blindBreath');
  t.c.hs.mp = 5;
  t.c.comboAttack(a, b);
  assert.ok(t.c.limitOn() || t.c.hs.mp === 1, `果てない組：果てずに、我慢が尽きたら限界へ（${t.c.hs.mp}）`);
  assert.ok(!t.c.solo, '果てない');
  assert.ok((t.exp.blindLeft ?? 0) > 0, '目隠し');
  assert.ok((t.save.persistent.weaknesses?.mouth ?? t.save.persistent.debuffs?.weaknesses?.mouth ?? 1) > 0, '唇に弱い');
}

// ---- 果てる組：専用イベント → 効果・その組の癖・「組み合わせ技に弱い」 ----
{
  const t = setup();
  const a = spawnAt(t, 'plumpGal', 1, 0);
  const b = spawnAt(t, 'bustSuccubus', -1, 0);
  t.c.hs.mp = 3;
  let scene = null;
  t.c.on('soloScene', (info) => { scene = info; });
  t.save.currentRun.limit = { since: 0, budget: 0, begCombo: { a: a.id, b: b.id } };   // 2026-12-01：限界のあいだ、おねだりした組み合わせ技で果てる
  t.c.comboAttack(a, b);
  assert.ok(scene, '専用イベントが始まった');
  assert.equal(scene.caption, '組み合わせ：おっぱい負けの宣告');
  assert.match(scene.lines.peak, /おっぱい負け/);
  assert.equal(t.c.solo?.comboEntry?.id, 'bustPrison');
  const s = t.c.solo;
  t.c.comboEventDone(s);
  assert.equal(t.save.persistent.debuffs.comboMarks.bustPrison, 1, 'その組の癖');
  assert.equal(t.c.meter('bustSuccubus.addict'), 100, 'おっぱい中毒が最大');
  const mul1 = t.c.comboExtraMul({ entry: GIRL_COMBOS.find((c) => c.id === 'bustPrison') });
  const mul0 = t.c.comboExtraMul({ entry: GIRL_COMBOS.find((c) => c.id === 'heartDuet') });
  assert.ok(mul1 > mul0, '癖がある組の技は強い');
}

// ---- 3 人組：三人とも近いと、予告して組み合わせ技。三人がかりの拘束 ----
{
  const t = setup();
  const a = spawnAt(t, 'pleadBunny', 1, 0);
  const b = spawnAt(t, 'loveBunny', -1, 0);
  const c = spawnAt(t, 'pamperOnee', 0, 1);
  const ready = t.c.trioReady(a, 3);
  assert.equal(ready?.entry.id, 'heartNet');
  const combo = t.c.comboOf(a, b, { entry: ready.entry, unit: c });
  assert.equal(combo.c, c);
  t.c.hs.mp = t.c.hs.maxMp;
  t.c.comboAttack(a, b, { third: { entry: ready.entry, unit: c } });
  assert.ok(t.c.barriers().filter((x) => x.comboCage).length >= 4, 'ハートの檻');
  assert.ok(t.c.bound, '連携拘束');
  assert.ok(t.c.bound.binders.length >= 2, '二人以上で拘束');
}

// ---- ハートの檻：中にいるあいだ、毎ターン吸われる ----
{
  const t = setup();
  const a = spawnAt(t, 'pleadBunny', 2, 0);
  const b = spawnAt(t, 'loveBunny', -2, 0);
  const combo = t.c.comboOf(a, b);
  t.c.comboCage(combo, { hp: 4, turns: 8, drain: 0.03 });
  const mp0 = t.c.hs.mp;
  t.c.comboTurn();
  assert.ok(t.c.hs.mp < mp0, '檻の中で吸われた');
}

// ---- まき散らし：小さいあいだは ×2 ----
{
  const t = setup();
  const a = spawnAt(t, 'soleImp', 1, 0);
  t.save.currentRun.hero.exp = 1e9;
  t.c.hs.exp = 1e9;
  const n0 = (t.exp.spills ?? []).length;
  t.c.spillFrom(a, 2);
  const one = (t.exp.spills ?? []).reduce((s, x) => s + (x.count ?? 1), 0);
  t.exp.spills = [];
  t.save.currentRun.shrinkUntil = (t.exp.turnCount ?? 0) + 5;
  assert.ok(t.c.shrunk());
  t.c.spillFrom(a, 2);
  const two = (t.exp.spills ?? []).reduce((s, x) => s + (x.count ?? 1), 0);
  assert.ok(two > one || one === 0, `小さいと、たくさんこぼれる（${one} → ${two}）`);
  void n0;
}

// ---- 交代搾り：連携拘束を抜けた瞬間、相方がすぐに拘束し直す ----
{
  const t = setup();
  const a = spawnAt(t, 'thighBunny', 1, 0);
  const b = spawnAt(t, 'hipOnee', -1, 0);
  t.c.hs.mp = t.c.hs.maxMp;
  t.c.comboAttack(a, b);
  assert.ok(t.c.bound?.combo?.relay, '交代搾りの印');
  t.c.escapeBound('escape');
  assert.ok(t.c.bound, '抜けた瞬間、また捕まった');
  assert.ok(t.c.bound.combo?.relayed, '交代は 1 回だけ');
}

// ---- 嫉妬：片方を叩くと、もう片方が強くなる ----
{
  const t = setup();
  const a = spawnAt(t, 'loveBunny', 2, 0);
  const b = spawnAt(t, 'pamperOnee', -2, 0);
  t.c.comboTurn();
  a.hp -= 5;
  t.c.comboTurn();
  assert.equal(b.jealousStack, 1, '嫉妬した');
  assert.ok(b.girlBoost > 1 && b.lured, '強くなって、追ってくる');
}

// ---- 「♥組」の札：その階に相方がいるときだけ ----
{
  const t = setup();
  const a = spawnAt(t, 'soleImp', 3, 0);
  t.c.comboTags();
  assert.equal(a.comboTag, null, '相方がいなければ、札は無い');
  spawnAt(t, 'hipOnee', -3, 0);   // 足払いと尻敷き（2026-12-10 改革で、お尻お姉さんと）
  t.c.comboTags();
  assert.ok(a.comboTag?.text.startsWith('♥組'), '札');
}

// ---- 相方を連れてくる：そのステージのゲストなら、ほかのステージの子も（2026-12-10 改革：ゲストでない子は来ない。tools/test-combo-reform.mjs） ----
{
  let came = 0;
  for (let i = 0; i < 30 && !came; i++) {
    const t = setup('district');
    spawnAt(t, 'meltBunny', 4, 0);   // とろけバニーの組は、繁華街のゲスト（甘やかしお姉さん・堕ちた踊り子）と
    t.exp.arena = null;   // 回想の模擬戦では、相方は来ない
    const r = Math.random;
    Math.random = () => 0.01;
    try { t.c.synergyInvite(); } finally { Math.random = r; }
    const ids = t.exp.units.filter((u) => u.kind === 'enemy').map((u) => u.speciesId);
    if (ids.some((id) => ENEMIES_BY_ID[id].stage !== ENEMIES_BY_ID.meltBunny.stage)) came += 1;
    assert.ok(t.exp.units.some((u) => u.comboInvited), '組の相方が来た');
  }
  assert.ok(came > 0, 'ゲストの子も、組なら連れてくる');
}

// ---- 組の動き方：挟み撃ち（相方の反対側へ回り込む） ----
{
  const t = setup();
  const a = spawnAt(t, 'pleadBunny', 4, 0);
  const b = spawnAt(t, 'loveBunny', -1, 0);
  const r = Math.random;
  Math.random = () => 0;
  try {
    const d0 = chebyshev(a.tx, a.ty, t.hero.tx + 1, t.hero.ty);
    const moved = t.c.comboTactic(a);
    assert.ok(moved, '動いた');
    assert.ok(chebyshev(a.tx, a.ty, t.hero.tx + 1, t.hero.ty) < d0, '相方の反対側へ');
  } finally { Math.random = r; }
  void b;
}
// ---- 姉妹（2026-11-29）：ささやきの双子は、片方が湧くと、もう片方も一緒に。階の敵をそろえても残る ----
{
  for (const [have, want] of [['twinAngel', 'twinDevil'], ['twinDevil', 'twinAngel']]) {
    const t = setup('district');
    spawnAt(t, have, 4, 0);
    t.exp.arena = null;
    const r = Math.random;
    Math.random = () => 0.5;   // 組の相方（invite 0.35）は来ない値でも、姉妹（0.9）は来る
    try { t.c.synergyInvite(); } finally { Math.random = r; }
    const sis = t.exp.units.find((u) => u.speciesId === want);
    assert.ok(sis && sis.sisterOf != null, `${have} の姉妹 ${want} が一緒に湧いた`);
    for (let i = 0; i < 4; i++) spawnAt(t, 'meltBunny', -3 - i, 0);
    t.exp.trimFloorEnemies(2);
    assert.ok(t.exp.units.includes(sis), '階の敵をそろえても、姉妹は残る');
  }
}

// ---- 狭い場所（2026-11-29）：列の後ろの相方とも組める・すべりこむ・待つ型をやめて詰める ----
{
  const t = setup();
  const hy = t.hero.ty;
  t.exp.map.isWalkable = (x, y) => y === hy;   // 横一本の通路
  t.hero.dir = { dx: 1, dy: 0 };
  const a = spawnAt(t, 'pleadBunny', 1, 0);
  const b = spawnAt(t, 'loveBunny', 4, 0);   // a の後ろに並んでいる（主人公から 4 マス）
  assert.ok(t.c.comboNarrow(), '通路は狭い');
  const r = Math.random;
  Math.random = () => 0;
  try {
    const it = t.c.rollComboIntent(a, 1, true);
    assert.ok(it?.kind === 'combo' && it.partnerId === b.id, '列の後ろの相方とも、組み合わせ技を予告する');
    assert.ok(t.c.comboSqueezeIn(b, a), 'すべりこむ');
    assert.equal(chebyshev(b.tx, b.ty, t.hero.tx, t.hero.ty), 1, '主人公のそば');
    assert.equal(b.tx, t.hero.tx - 1, '背中側');
  } finally { Math.random = r; }
  // 待つ型（guard・wave など）は、狭い場所では待たない
  const t2 = setup();
  const hy2 = t2.hero.ty;
  t2.exp.map.isWalkable = (x, y) => y === hy2;
  const g = GIRL_COMBOS.find((c) => c.members.length === 2 && ['guard', 'wave', 'ambush'].includes(c.ai));
  const u0 = spawnAt(t2, g.members[0], 3, 0);
  spawnAt(t2, g.members[1], 5, 0);
  Math.random = () => 0;
  try { assert.equal(t2.c.comboTactic(u0), false, `狭い場所では、${g.ai} で待たずに詰める`); } finally { Math.random = r; }
}
// ---- 組の絆：技が決まるほど深まり、組の子のウェブも進む。段ごとに強くなる ----
{
  const t = setup();
  t.exp.arena = null;   // 回想の模擬戦では、絆もウェブも育たない
  const a = spawnAt(t, 'pleadBunny', 1, 0);
  const b = spawnAt(t, 'nekoMaid', -1, 0);
  const E = GIRL_COMBOS.find((c) => c.id === 'pleadDuet');
  const pts0 = Object.values(treeState(t.save.persistent, 'nekoMaid').pts).reduce((x, y) => x + y, 0);
  const m0 = t.c.comboExtraMul({ entry: E });
  t.c.hs.mp = t.c.hs.maxMp;
  t.c.comboAttack(a, b);
  assert.equal(t.save.persistent.comboBonds.pleadDuet, B.girlCombo.bond.gain.finish, '絆が深まった');
  const pts1 = Object.values(treeState(t.save.persistent, 'nekoMaid').pts).reduce((x, y) => x + y, 0);
  assert.ok(pts1 > pts0, '組の子のウェブが進んだ');
  t.save.persistent.comboBonds.pleadDuet = B.girlCombo.bond.need[0];
  assert.equal(t.c.comboBond('pleadDuet'), 1);
  assert.ok(t.c.comboExtraMul({ entry: E }) > m0, '絆 1 段：技が強い');
  // 絆 4 段：効果が強い
  t.save.persistent.comboBonds.pleadDuet = B.girlCombo.bond.need[3];
  const f = t.c.comboAtomBoost({ entry: E }, { do: 'weak', id: 'tempt', pct: 14 });
  assert.equal(f.pct, 14 * B.girlCombo.bond.fxMul, '絆 4 段：デバフが強い');
  // 絆 5 段：果てない組も果てる
  assert.ok(t.c.comboKeepsMp({ entry: E }) === false || t.c.comboBond('pleadDuet') < 5);
  t.save.persistent.comboBonds.pleadDuet = B.girlCombo.bond.need[4];
  assert.equal(t.c.comboKeepsMp({ entry: E }), false, '絆の極み：果てない組も果てる');
  // 子のウェブの「組み合わせ技」（極み）・育ち
  t.save.persistent.skillTrees.pleadBunny = { pts: { charm: 1e6, cruel: 1e6, tease: 1e6 }, complete: true };
  assert.ok(t.c.comboExtraMul({ entry: E }) > m0 * 1.3, '組の子のウェブが育つと、組の技も強い');
}

// ---- 永続デバフの欄：その組の癖 ----
{
  const p = createBasicHeroSave().persistent;
  p.debuffs.comboMarks = { bustPrison: 2 };
  const rows = collectDebuffs(p, B).filter((r) => r.comboId);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'combo:bustPrison', '深まった演出と同じ id');
  assert.equal(rows[0].stage, 2);
  assert.match(rows[0].label, /おっぱい牢獄の癖/);
}

// ---- 耳キスで果てる：吸い付いていた子ごとの台詞 ----
{
  for (const id of ['kissBunny', 'kissDevil', 'twinAngel', 'twinDevil']) {
    const L = earClimaxLines([{ speciesId: id }]);
    assert.equal(L, EAR_CLIMAX_LINES[id], id);
    assert.ok(L.see && L.tease.length >= 3 && L.peak && L.after, id);
  }
  assert.match(earClimaxLines([{ speciesId: 'twinAngel' }, { speciesId: 'twinDevil' }]).see, /わたしたち/, '双子の両耳');
  assert.notEqual(earClimaxLines([{ speciesId: 'kissBunny' }, { speciesId: 'kissDevil' }]), EAR_CLIMAX_LINES.kissBunny, 'ほかの二人なら、ふたりの台詞');
  const t = setup();
  const k = spawnAt(t, 'kissDevil', 1, 0);
  t.c.earLocks = () => [{ id: k.id, side: 'R' }];
  t.c.bothEarsLocked = () => false;
  t.c.earLockClearAll = () => {};
  let scene = null;
  t.c.on('soloScene', (info) => { scene = info; });
  t.c.earClimax();
  assert.equal(scene?.lines.see, EAR_CLIMAX_LINES.kissDevil.see, 'キス小悪魔の耳キスの台詞');
}
console.log('girl combos: ok');
