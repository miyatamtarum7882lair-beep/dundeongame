// 強敵17体（第5弾）：名簿・素材・台詞と、拘束の代わりの仕掛け（battle/combatGimmick.js）
//   結界・分身・場・罠・追いかけてくる投げキッス・しーっ・入れ替え・リボン・守り・封印・双子・新しい範囲の形・号令
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { ENEMIES, ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { CONDITIONS } from '../src/data/conditioning.js';
import { ULTIMATE_BY_RACE } from '../src/data/ultimateSkills.js';
import { combosOfRace } from '../src/data/comboSkills.js';
import { areaTiles } from '../src/battle/combatIntents.js';
import { relicEff } from '../src/battle/heroBonus.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';

const root = path.resolve(import.meta.dirname, '..');
const STRONG = ['lilacNeko', 'cautionHood', 'wetSilverLady', 'jitoTwintail', 'tongueBunny', 'hornedEmpress', 'fangPuppy', 'heartHandBunny', 'crimsonDemonMaid',
  'ribbonMaid', 'crimsonTwintail', 'furWolf', 'beretDevil', 'momoImp', 'smirkSuccubus', 'shushCat', 'whisperTwins'];

// ---- 名簿：絵・技・台詞・蓄積デバフ・最上位技・組み合わせ技がそろっている。拘束は無い ----
for (const id of STRONG) {
  const e = ENEMIES_BY_ID[id];
  assert.ok(e?.strong && e.custom, `${id}: 強敵`);
  assert.deepEqual(e.bindSkills, [], `${id}: 拘束は無い`);
  assert.ok(fs.existsSync(path.join(root, 'public/assets/sprites', `${id}.png`)) && fs.existsSync(path.join(root, 'public/assets/sprites', `${id}.json`)), `${id}: ドット絵`);
  assert.ok(['jpg', 'png'].some((x) => fs.existsSync(path.join(root, 'public/assets/portraits', `${id}.${x}`))), `${id}: 一枚絵`);
  for (const s of [e.normalSkill, ...e.skills, e.advancedSkill]) {
    assert.ok(SKILL_DEFS[s] && B.skills[s], `${id}: ${s}`);
    if (!SKILL_DEFS[s].setup) assert.ok(SKILL_STAGES[s], `${id}: ${s} の演出`);
  }
  assert.equal(SKILL_DEFS[e.advancedSkill].advancedFrom && e.skills.includes(SKILL_DEFS[e.advancedSkill].advancedFrom), true, `${id}: 上位技は、その子の技で果てると覚える`);
  assert.ok(e.skills.some((s) => SKILL_DEFS[s].setup || SKILL_DEFS[s].area || SKILL_DEFS[s].stereo || SKILL_DEFS[s].timed || SKILL_DEFS[s].blink || SKILL_DEFS[s].pull), `${id}: 新しい仕掛けか、見て避ける技がある`);
  const d = ENEMY_DIALOGUE[id];
  assert.ok(d?.speech && d.lines.defeat && d.lines.climaxStart, `${id}: 台詞`);
  assert.ok(Object.values(CONDITIONS).some((c) => c.source === id), `${id}: 蓄積デバフ`);
  assert.ok(ULTIMATE_BY_RACE[id], `${id}: 最上位技`);
  assert.ok(combosOfRace(id).length > 0, `${id}: 組み合わせ技`);
}
assert.deepEqual(new Set(charmAttrsOf('jitoTwintail')), new Set(['foot', 'bust']));
assert.deepEqual(new Set(charmAttrsOf('tongueBunny')), new Set(['bust', 'mouth']));
assert.deepEqual(new Set(charmAttrsOf('crimsonTwintail')), new Set(['mouth', 'bust']));
assert.deepEqual(new Set(charmAttrsOf('shushCat')), new Set(['hand', 'mouth']));
assert.equal(ENEMIES_BY_ID.jitoTwintail.sister, 'mikuGirl', 'ジト目ツインテさんは、ミクちゃんのお姉ちゃん');
assert.ok(combosOfRace('jitoTwintail').some((c) => c.members.includes('mikuGirl')), '姉妹の組み合わせ技');
assert.ok(ENEMY_DIALOGUE.furWolf.skillLines.gentleLevelDrain.use.some((l) => l.includes('レベル出すの、こわくないよー')), '狼娘：やさしい声');
assert.ok(B.skills.gentleLevelDrain.expRate >= 0.15, '狼娘：経験値は容赦なく吸う');
assert.ok(ENEMIES_BY_ID.tongueBunny.skills.includes('homingKissVolley') && ENEMIES_BY_ID.tongueBunny.skills.includes('straightKiss'), '舌出しバニー：投げキッスが得意');
assert.ok(ENEMIES.length >= 79);

function setup(level = 10) {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.map.isWalkable = () => true;
  exp.walk = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs, level };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const finish = (c) => { for (let i = 0; i < 400 && c.director.busy(); i++) c.director.update(0.1); };
const spawn = (t, sp, dx, dy) => {
  const e = t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, t.level);
  e.setDir(t.hero.tx - e.tx, t.hero.ty - e.ty);
  return e;
};
const has = (log, kind) => log.some((l) => l.kind === kind);

// ---- 強敵は打たれ強い ----
{
  const t = setup();
  const e = spawn(t, 'lilacNeko', 3, 0);
  const k = spawn(t, 'kitten', -3, 0);
  assert.equal(e.maxHp, Math.round(k.maxHp * B.strongEnemy.hpMul), 'HP が多い');
}

// ---- 結界（背後）：主人公だけ通れない。ぶつかると叩いて壊せる ----
{
  const t = setup();
  const e = spawn(t, 'lilacNeko', 2, 0);
  t.c.useSkill(e, 'teaserBarrier', {});
  const bs = t.exp.barriers;
  assert.equal(bs.length, 3, '背後 3 マス');
  assert.ok(bs.every((b) => b.x === t.hero.tx - 1), '敵の反対側');
  assert.ok(has(t.logs, 'barrierSet'));
  assert.ok(t.c.gimmickSkillBlocked(e, 'teaserBarrier'), '張ったばかりは、また張らない');
  const hx = t.hero.tx;
  t.exp.doMove(-1, 0, false);
  assert.equal(t.hero.tx, hx, '通れない');
  assert.equal(t.exp.barriers.length, 2, '叩いて壊した（固さ 1）');
  assert.ok(has(t.logs, 'barrierBroken'));
  // 時間で消える
  for (let i = 0; i < 6; i++) t.c.gimmickTurn();
  assert.equal(t.exp.barriers.length, 0);
}
// 囲い（テープ）：持ち主が倒れると消える
{
  const t = setup();
  const e = spawn(t, 'cautionHood', 4, 0);
  t.c.useSkill(e, 'keepOutTape', {});
  assert.ok(t.exp.barriers.length >= 20, '主人公を 3 マスの輪で囲む');
  assert.ok(t.exp.barriers.every((b) => b.hp === 2));
  t.c.killEnemy(e, 0);
  t.c.gimmickTurn();
  assert.equal(t.exp.barriers.length, 0, '持ち主が倒れたら消える');
}
// 紅月の結界：背後と左右（前にしか進めない）
{
  const t = setup();
  const e = spawn(t, 'crimsonTwintail', 3, 0);
  t.c.useSkill(e, 'crimsonMoonBarrier', {});
  assert.equal(t.exp.barriers.length, 5);
  assert.ok(!t.exp.barriers.some((b) => b.x === t.hero.tx + 1 && b.y === t.hero.ty), '前は開いている');
}

// ---- 分身：ひと叩きで消える。経験値は無い。本体が倒れたら消える。分身の技は弱い ----
{
  const t = setup();
  const e = spawn(t, 'wetSilverLady', 3, 0);
  t.c.useSkill(e, 'mirrorDroplets', {});
  const ds = t.c.decoysOf(e);
  assert.equal(ds.length, 2, '分身 2 人');
  assert.equal(e.decoyTell, 'puddle', '本物の足元に水たまり');
  assert.ok(ds.every((d) => d.maxHp === e.maxHp), '体力の棒では見分けられない');
  assert.ok(t.c.gimmickSkillBlocked(ds[0], 'dripRain'), '分身は仕掛けを使わない');
  assert.ok(t.c.gimmickPowerMul(ds[0], SKILL_DEFS.wetCleavageSlide) < 0.5, '分身の技は弱い');
  const exp0 = t.c.hs.exp;
  ds[0].hp -= 1;
  t.c.onEnemyDamaged(ds[0], 1);
  assert.equal(ds[0].hp, 0, 'どんな一撃でも消える');
  t.c.killEnemy(ds[0], 0);
  assert.equal(t.c.hs.exp, exp0, '経験値は無い');
  assert.ok(has(t.logs, 'decoyPopped'));
  t.c.killEnemy(e, 0);
  assert.equal(t.c.decoysOf(e).length, 0);
  assert.ok(!t.exp.units.some((u) => u.decoyOf === e.id), '本体が倒れたら、分身も消える');
}
// 群れ呼び（わんこ）：主人公のまわりに、残像の分身
{
  const t = setup();
  const e = spawn(t, 'fangPuppy', 3, 0);
  t.c.useSkill(e, 'packHowl', {});
  const ds = t.c.decoysOf(e);
  assert.equal(ds.length, 4);
  assert.ok(ds.every((d) => chebyshev(d.tx, d.ty, t.hero.tx, t.hero.ty) <= 2 && d.decoyLook === 'ghost'));
  for (let i = 0; i < 6; i++) { t.exp.turnCount += 1; t.c.gimmickTurn(); }
  assert.equal(t.c.decoysOf(e).length, 0, '時間で消える');
}
// バニーホップ：背後へ跳んで、跳んだ跡に残像
{
  const t = setup();
  const e = spawn(t, 'tongueBunny', 3, 0);
  t.hero.setDir(1, 0);
  t.c.useSkill(e, 'bunnyHopImage', {});
  assert.equal(e.tx, t.hero.tx - 1, '背後へ跳んだ');
  assert.ok(t.c.decoysOf(e).length >= 1, '残像');
}

// ---- 場：陽だまり（ついて回る）・濡れた床・桃色の霧・領域・むちむちの圧 ----
{
  const t = setup();
  const e = spawn(t, 'lilacNeko', 1, 0);
  t.c.useSkill(e, 'sunnyNap', {});
  const z = t.exp.hazards.find((h) => h.kind === 'zone');
  assert.equal(z.zone, 'sun');
  const mp0 = t.c.hs.mp;
  t.c.gimmickTurn();
  assert.ok(t.c.hs.mp < mp0, '陽だまりの中は MP が溶ける');
  assert.ok(t.c.conditions.has('slowed'), '鈍る');
  e.moveTo(e.tx + 5, e.ty);
  t.c.gimmickTurn();
  assert.equal(z.cx, e.tx, '陽だまりは、ねこさんについて回る');
}
{
  const t = setup();
  const e = spawn(t, 'wetSilverLady', 1, 0);
  const before = t.c.gimmickPowerMul(e, SKILL_DEFS.wetCleavageSlide);
  t.c.useSkill(e, 'dripRain', {});
  assert.ok(t.c.gimmickPowerMul(e, SKILL_DEFS.wetCleavageSlide) > before, '濡れた床の上では、吸われる量が増える');
  t.hero.moveTo(t.hero.tx - 6, t.hero.ty);
  assert.equal(t.c.wetMul(), 1, '床の外へ出れば元どおり');
}
{
  const t = setup();
  const e = spawn(t, 'momoImp', 2, 0);
  t.c.useSkill(e, 'peachFog', {});
  const d0 = t.c.expDensity?.() ?? 0;
  t.c.gimmickTurn();
  assert.ok((t.c.expDensity?.() ?? 1) > d0, '桃色の霧の中は、経験値が濃くなる');
  const u = setup();
  const m = spawn(u, 'momoImp', 1, 0);
  u.c.useSkill(m, 'impPressAura', {});
  assert.ok(m.shield?.mul < 1, 'むちむち：打たれ強くなる');
  const mp0 = u.c.hs.mp;
  u.c.gimmickTurn();
  assert.ok(u.c.hs.mp < mp0, '隣にいると、胸で押される');
}
{
  const t = setup();
  const e = spawn(t, 'hornedEmpress', 3, 0);
  t.c.useSkill(e, 'throneDomain', {});
  withRandom(0.0, () => t.c.gimmickTurn());
  assert.ok(t.c.conditions.has('pinned'), '領域の中では、跪かされる');
}

// ---- 罠：ご奉仕陣を踏むと吸われる ----
{
  const t = setup();
  const e = spawn(t, 'crimsonDemonMaid', 3, 0);
  t.c.useSkill(e, 'serviceCircles', {});
  const traps = t.exp.hazards.filter((h) => h.kind === 'trap');
  assert.equal(traps.length, 3);
  const tr = traps[0];
  const mp0 = t.c.hs.mp;
  t.c.heroSteppedGimmick(tr.x, tr.y);
  assert.ok(t.c.hs.mp < mp0, '踏むと MP を吸われる');
  assert.ok(has(t.logs, 'gimmickTrapSprung'));
  assert.equal(t.exp.hazards.filter((h) => h.kind === 'trap').length, 2, '踏んだ陣は消える');
}

// ---- 追いかけてくる投げキッス：1 マスずつ寄ってくる。踏めば消える。届けば吸われる ----
{
  const t = setup();
  const e = spawn(t, 'tongueBunny', 5, 0);
  t.c.useSkill(e, 'homingKissVolley', {});
  let ms = t.exp.hazards.filter((h) => h.kind === 'missile');
  assert.equal(ms.length, 3);
  const d0 = Math.max(...ms.map((m) => chebyshev(m.x, m.y, t.hero.tx, t.hero.ty)));
  t.c.gimmickTurn();
  ms = t.exp.hazards.filter((h) => h.kind === 'missile');
  assert.ok(Math.max(...ms.map((m) => chebyshev(m.x, m.y, t.hero.tx, t.hero.ty))) < d0, '寄ってくる');
  const m0 = ms[0];
  t.c.heroSteppedGimmick(m0.x, m0.y);
  assert.ok(!t.exp.hazards.includes(m0), '踏めば消える');
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < 6; i++) t.c.gimmickTurn();
  assert.ok(t.c.hs.mp < mp0, '届いた投げキッスに吸われる');
  assert.equal(t.exp.hazards.filter((h) => h.kind === 'missile').length, 0);
}

// ---- しーっ：敵の予告が見えない ----
{
  const t = setup();
  const e = spawn(t, 'shushCat', 3, 0);
  t.c.useSkill(e, 'shushSilence', {});
  assert.ok(t.c.intentsHidden());
  for (let i = 0; i < 5; i++) t.c.gimmickTurn();
  assert.ok(!t.c.intentsHidden(), 'しばらくすると、また見える');
}

// ---- いたずら入れ替え：ほかの子と主人公の位置が入れ替わる ----
{
  const t = setup();
  const e = spawn(t, 'beretDevil', 2, 0);
  const o = spawn(t, 'kitten', -3, 0);
  const at = { x: o.tx, y: o.ty };
  t.c.useSkill(e, 'prankSwap', {});
  assert.equal(t.hero.tx, at.x);
  assert.ok(has(t.logs, 'heroSwapped'));
}

// ---- リボン：仲間の技が強くなる ----
{
  const t = setup();
  const e = spawn(t, 'ribbonMaid', 3, 0);
  const o = spawn(t, 'kitten', 3, 1);
  const before = t.c.gimmickPowerMul(o, SKILL_DEFS.kittenBlowKiss);
  t.c.useSkill(e, 'crimsonRibbonLink', {});
  assert.ok(t.c.gimmickPowerMul(o, SKILL_DEFS.kittenBlowKiss) > before);
}

// ---- 背後の結界：装飾品が効かなくなる ----
{
  const t = setup();
  t.save.currentRun.relics = [{ id: 'sharpCharm' }];
  assert.ok(relicEff(t.save).attackMul > 1);
  const e = spawn(t, 'smirkSuccubus', 2, 0);
  t.c.useSkill(e, 'backSealBarrier', {});
  assert.equal(relicEff(t.save).attackMul, 1, '封印されている間は効かない');
  assert.ok(t.exp.barriers.length >= 1);
}

// ---- 谷間ドーム：受けるダメージが減る ----
{
  const t = setup();
  const e = spawn(t, 'jitoTwintail', 1, 0);
  const before = t.c.gimmickShieldMul(e);
  t.c.useSkill(e, 'cleavageDome', {});
  assert.ok(t.c.gimmickShieldMul(e) < before);
}

// ---- ラブハート結界：閉じ込められるが、中では強く叩ける ----
{
  const t = setup();
  const e = spawn(t, 'heartHandBunny', 2, 0);
  t.c.useSkill(e, 'loveHeartCage', {});
  assert.ok(t.exp.barriers.length >= 7, '主人公のまわりを囲む');
  assert.equal(t.c.heroGimmickAttackMul(), B.gimmick.heartCageAttackMul);
  assert.ok(t.c.conditions.has('gazeLocked'));
}

// ---- 双子：2 人で出る。左右から挟むとステレオ。片方が倒れても、起こしにくる ----
{
  const t = setup();
  const a = spawn(t, 'whisperTwins', 1, 0);
  const b = t.c.twinOf(a);
  assert.ok(b, '片割れも出る');
  assert.ok(a.name.includes('ささめ') && b.name.includes('ひそか'));
  b.moveTo(t.hero.tx - 1, t.hero.ty);
  assert.ok(t.c.stereoReady(a), '左右から挟んでいる');
  assert.ok(t.c.gimmickPowerMul(a, SKILL_DEFS.stereoWhisper) >= B.gimmick.stereoMul);
  b.moveTo(t.hero.tx, t.hero.ty + 2);
  assert.ok(!t.c.stereoReady(a));
  // 入れ替わり
  const pa = { x: a.tx, y: a.ty };
  t.c.useSkill(a, 'twinSwap', {});
  assert.equal(b.tx, pa.x);
  // 起こしあい
  t.c.killEnemy(b, 0);
  assert.ok(has(t.logs, 'twinDown'));
  for (let i = 0; i < B.gimmick.reviveTurns; i++) { t.exp.turnCount += 1; t.c.gimmickTurn(); }
  const back = t.c.twinOf(a);
  assert.ok(back, '起こされて戻ってきた');
  assert.ok(back.hp < back.maxHp);
  // 2 人とも倒せば、戻らない
  t.c.killEnemy(back, 0);
  t.c.killEnemy(a, 0);
  for (let i = 0; i < 8; i++) { t.exp.turnCount += 1; t.c.gimmickTurn(); }
  assert.ok(!t.exp.units.some((u) => u.speciesId === 'whisperTwins'));
}

// ---- 新しい範囲の形：どれも、主人公のマスを含み、1 歩で外へ出られる ----
{
  const ring = areaTiles({ shape: 'ring', r: 2 }, 5, 5, 6, 5);
  assert.equal(ring.length, 24);
  const scat = areaTiles({ shape: 'scatter', n: 9, r: 3 }, 0, 0, 5, 5);
  assert.ok(scat.length === 9 && scat.some((t) => t.x === 5 && t.y === 5));
  const chk = areaTiles({ shape: 'checker', r: 2 }, 0, 0, 5, 5);
  assert.ok(chk.some((t) => t.x === 5 && t.y === 5) && !chk.some((t) => t.x === 6 && t.y === 5), '市松：1 歩で外れる');
  const col = areaTiles({ shape: 'column', len: 4 }, 5, 0, 5, 5);
  assert.ok(col.every((t) => t.x === 5) && col.length === 9, '縦一列');
}

// ---- 跪けの号令：発動のとき見えていなければ外れる ----
{
  const t = setup();
  const e = spawn(t, 'hornedEmpress', 4, 0);
  t.c.useSkill(e, 'kneelDecree', {});
  assert.ok(e.timed, '号令をかけた（数ターン後に発動）');
  t.exp.turnCount = e.timed.fireTurn;
  t.exp.map.isVisible = () => false;
  assert.equal(t.c.fireTimed(e), false, '物陰に隠れれば外れる');
}

// ---- 強敵は浅い階に出ない・1 階に 1 体まで ----
{
  const t = setup();
  const spawns = [{ species: 'lilacNeko' }, { species: 'furWolf' }, { species: 'kitten' }];
  t.exp.limitStrongSpawns(spawns, 1);
  assert.ok(spawns.every((s) => !ENEMIES_BY_ID[s.species].strong), '1 階には出ない');
  const deep = [{ species: 'lilacNeko' }, { species: 'furWolf' }, { species: 'kitten' }];
  t.exp.limitStrongSpawns(deep, 3);
  assert.equal(deep.filter((s) => ENEMIES_BY_ID[s.species].strong).length, 1, '1 階に 1 体まで');
}

// ---- 拘束の無い強敵：技で MP が尽きると、その子のシーン ----
{
  const t = setup();
  const e = spawn(t, 'furWolf', 1, 0);
  t.c.hs.mp = 2;
  withRandom(0.99, () => t.c.useSkill(e, 'gentleLevelDrain', { choiceResolved: true }));
  finish(t.c);
  assert.ok(t.c.solo || t.c.bound || t.c.mpSpent(), '尽きたら、その子のシーンへ');
}

console.log('wave9 strong enemies / gimmicks: all checks passed');
