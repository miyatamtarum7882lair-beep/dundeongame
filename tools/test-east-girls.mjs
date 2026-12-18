// File: tools/test-east-girls.mjs
// 2026-12-15：東洋の町の子 6 人（data/eastGirls.js・battle/combatEast.js・battle/girls/east/index.js）
//   登録・おあずけの札（我慢 0 で限界には入る／果てるのは止める／必ず外れる）・おくすり・堕ちるおくすり・指わっか・分身・先っぽカリカリ・ふみふみ／もみもみ・SE
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { CORRUPTION, fallLevelOf, shiftCorruption } from '../src/data/corruption.js';
import { EAST_IDS, EAST_GIRL_CFG as EAST_CFG_RAW } from '../src/data/eastGirls.js';
const EAST_GIRL_CFG = Object.fromEntries(Object.entries(EAST_CFG_RAW).map(([k, v]) => [k, v.kit]));
import { EAST_KITS } from '../src/battle/girls/east/index.js';
import { KNEADERS, KNEAD_LINES } from '../src/data/kneadLines.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { STAGE5_DIALOGUE } from '../src/data/dialogue/stage5.js';
import { clonesOfFox } from '../src/battle/girls/stage4/foxClones.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  save.currentRun.floor = 2;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(2);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const girl = (t, id, dx = 1, dy = 0) => { const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); u.noticed = true; return u; };
const turn = (t, n = 1) => { t.exp.turnCount = (t.exp.turnCount ?? 0) + n; };

// ---- 登録：6 人とも、敵・しくみ・台詞・数値がある ----
assert.equal(EAST_IDS.length, 6);
for (const id of EAST_IDS) {
  assert.ok(ENEMIES_BY_ID[id], `${id} が敵の一覧にいる`);
  assert.ok(EAST_KITS[id], `${id} のしくみ`);
  assert.ok(STAGE5_DIALOGUE[id]?.sys?.waver?.length, `${id} の迷わせる台詞`);
  assert.ok(EAST_GIRL_CFG[id], `${id} の数値`);
}
for (const id of ['sealTear', 'needlePrick', 'plungerPush', 'nailScratch', 'ringStroke', 'talismanSlap', 'bellAttach', 'heroBell', 'foxPoof']) assert.ok(SE_TABLE[id], `SE ${id}`);
assert.equal(KNEADERS.goldBikini, 'gal');
assert.equal(KNEADERS.pandaMaid, 'foot');
assert.ok(KNEAD_LINES.gal?.length && KNEAD_LINES.foot?.length);

// ---- おあずけの札：我慢 0 でも限界には入る。拘束の中でも果てない。必ず外れる ----
{
  const t = setup();
  const e = girl(t, 'sealNymph', 2, 0);
  const tags = [];
  t.c.on('sealTag', (ev) => tags.push(ev.phase));
  t.c.sealStart(e, 3);
  assert.ok(t.c.sealOn());
  assert.equal(tags[0], 'on');
  // 拘束の外：我慢が尽きれば、いつもどおり限界へ
  t.c.hs.mp = 1;
  t.c.mpSpent();
  if (B.limit?.enabled) assert.ok(t.c.limitOn?.(), '札のあいだも、我慢 0 で限界に入る');
  assert.equal(t.c.canSoloScene(), false, '札のあいだは、技のとどめでも果てない');
  // 拘束の中：底は 1（果てない）
  t.c.bound = { binders: [], skillId: 'snWrap' };
  assert.equal(t.c.mpFloor(), 1, '拘束の中でも、札があれば果てない');
  t.c.hs.mp = 1;
  assert.equal(t.c.mpSpent(), false);
  t.c.bound = null;
  // 濃さは歩いても下がらず、上がりやすい
  assert.ok(Math.abs(t.c.sealDensityMul() - EAST_GIRL_CFG.sealNymph.sealMul) < 1e-9);
  // ターン切れで外れる
  turn(t, 4);
  assert.equal(t.c.sealOn(), false, '決まったターンで切れる');
  t.c.sealTurn();
  assert.equal(t.c.seal, null);
  assert.ok(tags.includes('tear'));
}
// 階を移ると外れる・倒すと灰になる・拘束の中で底についたまま heldSec 秒で、はがされる
{
  const t = setup();
  const e = girl(t, 'sealNymph', 2, 0);
  t.c.sealStart(e, 8);
  t.c.eastFloorStart();
  assert.equal(t.c.seal, null, '階を移ると外れる');

  const tags = [];
  t.c.on('sealTag', (ev) => tags.push(ev.phase));
  t.c.sealStart(e, 8);
  t.c.sealClear('ash');
  assert.equal(t.c.seal, null);
  assert.ok(tags.includes('ash'));

  t.c.sealStart(e, 50);
  t.c.bound = { binders: [{ unit: e }], skillId: 'snWrap' };
  t.c.hs.mp = 1;
  const held = EAST_GIRL_CFG.sealNymph.heldSec;
  for (let i = 0; i < held; i++) t.c.sealBindSecond();
  assert.equal(t.c.seal, null, `拘束の中で底についたまま ${held} 秒で、はがされる`);
  assert.equal(t.c.hs.mp, 0, 'はがれたら、拘束の中ならそのまま果てる');
  t.c.bound = null;

  t.c.sealStart(e, 8);
  t.c.baseReset?.();
  assert.equal(t.c.sealOn(), false, '拠点で外れる');
}
// 誘いの拒否は「欲」に揺れるだけ。受けると、札がのびる
{
  const t = setup();
  const e = girl(t, 'sealNymph', 2, 0);
  const tags = [];
  t.c.on('sealTag', (ev) => tags.push(ev.phase));
  t.c.sealStart(e, 3);
  const before = t.c.seal.until;
  EAST_KITS.sealNymph.choice.call(t.c, e, 'snAsk', 'accept');
  assert.ok(t.c.seal.until > before, '受けると、おあずけがのびる');
  EAST_KITS.sealNymph.choice.call(t.c, e, 'snAsk', 'resist');
  assert.ok(tags.includes('waver'));
}

// ---- おくすり：次の絶頂で溶けこむノードが増える。果てたら消える ----
{
  const t = setup();
  const e = girl(t, 'nurseImp', 1, 0);
  t.run.expDensity = 0;
  const base = t.c.climaxWebCount(0);
  const ev = [];
  t.c.on('syringe', (x) => ev.push(x));
  t.c.doseAdd(e, 2);
  assert.equal(t.c.eastDose(), 2);
  assert.equal(ev[0].target, 'web');
  const owned = t.c.climaxWebCount(0);
  assert.ok(owned >= base, 'おくすりで、溶けこむノードが増える（持っているノードまで）');
  t.c.doseAdd(e, 5);
  assert.equal(t.c.eastDose(), EAST_GIRL_CFG.nurseImp.doseMax, 'おくすりは上限まで');
  t.c.doseSpent();
  assert.equal(t.c.eastDose(), 0, '果てたら使いきる');
}
// 堕ちるおくすり：決まったターン、堕ち度の効き目 ×fallMul
{
  const t = setup();
  const e = girl(t, 'nurseImp', 1, 0);
  assert.equal(t.c.fallBoostMul(), 1);
  t.c.fallBoostStart(e);
  assert.ok(Math.abs(t.c.fallBoostMul() - EAST_GIRL_CFG.nurseImp.fallMul) < 1e-9);
  turn(t, EAST_GIRL_CFG.nurseImp.fallTurns + 1);
  t.c.eastTurn();
  assert.equal(t.c.fallBoostMul(), 1, 'ターンで切れる');
}
// 2026-12-18：堕ちるおくすりで、堕ち度そのものが上がる。いっぱいなら、ハートが肥大する（効き目も上がる・切れたらしぼむ）
{
  const t = setup();
  const e = girl(t, 'nurseImp', 1, 0);
  shiftCorruption(t.c.p, -CORRUPTION.max);
  const ev = [];
  t.c.on('syringe', (x) => ev.push(x));
  t.c.fallBoostStart(e);
  assert.equal(fallLevelOf(t.c.p), 1, '注射で、堕ち度が 1 段上がる');
  assert.equal(ev.at(-1).up, 1);
  assert.equal(ev.at(-1).at, 0, '満ちていくハートに刺す');
  shiftCorruption(t.c.p, CORRUPTION.max);
  const mul0 = t.c.fallBoostMul();
  for (let i = 0; i < 5; i++) t.c.fallBoostStart(e);
  assert.equal(fallLevelOf(t.c.p), CORRUPTION.max, 'いっぱいより上には行かない');
  assert.equal(t.c.fallSwell(), EAST_GIRL_CFG.nurseImp.fallSwellMax, 'いっぱいなら、ハートが肥大する（上限まで）');
  assert.ok(ev.at(-1).swell === t.c.fallSwell() && ev.some((x) => x.swelled));
  assert.ok(t.c.fallBoostMul() > mul0, '肥大したぶん、効き目が上がる');
  turn(t, EAST_GIRL_CFG.nurseImp.fallTurns + 1);
  t.c.eastTurn();
  assert.equal(t.c.fallSwell(), 0, 'おくすりが切れたら、しぼむ');
  assert.equal(t.run.nurseFallSwell, 0);
}

// ---- 指わっか：離れた所から、重なるほど濃い ----
{
  const t = setup();
  const e = girl(t, 'fallenPaladin', 3, 0);
  t.run.expDensity = 0;
  const ev = [];
  t.c.on('ringStroke', (x) => ev.push(x));
  const g1 = withRandom(0.9, () => t.c.ringStroke(e));
  const g2 = withRandom(0.9, () => t.c.ringStroke(e));
  assert.ok(g1 > 0 && g2 > g1, `重なるほど濃い（${g1.toFixed(1)} → ${g2.toFixed(1)}）`);
  assert.equal(ev.at(-1).stacks, 2);
  for (let i = 0; i < 6; i++) withRandom(0.9, () => t.c.ringStroke(e));
  assert.equal(t.c.ring.stacks, EAST_GIRL_CFG.fallenPaladin.ringMax);
  turn(t, 5);
  t.c.eastTurn();
  assert.equal(t.c.ring, null, 'しばらく止まれば、ほどける');
}

// ---- 分身：最大 cloneMax 体まで ----
{
  const t = setup();
  const e = girl(t, 'yuFox', 2, 0);
  for (let i = 0; i < 4; i++) EAST_KITS.yuFox.skillHit.call(t.c, e, { skillId: 'yfClone' });
  const n = clonesOfFox(t.c, e).length;
  assert.ok(n >= 2, `分身が出る（${n}）`);
  assert.ok(n <= EAST_GIRL_CFG.yuFox.cloneMax, `分身は最大 ${EAST_GIRL_CFG.yuFox.cloneMax}`);
  const r = EAST_KITS.yuFox.defendSelf.call(t.c, e);
  assert.equal(r?.dodge, true, '本体を叩くと、分身と入れ替わる');
  assert.equal(EAST_KITS.yuFox.defendSelf.call(t.c, e), null, '入れ替わりは swapEvery ターンに 1 回');
  EAST_KITS.yuFox.killed.call(t.c, e);
  assert.equal(clonesOfFox(t.c, e).length, 0, '本体が倒れると、分身は消える');
}

// ---- 先っぽカリカリ：管の先を何回もカリカリして、大きく上がる（もみもみのあとは、もっと） ----
{
  const t = setup();
  const e = girl(t, 'goldBikini', 1, 0);
  t.run.expDensity = 0;
  const ev = [];
  t.c.on('tipScratch', (x) => ev.push(x));
  EAST_KITS.goldBikini.skillHit.call(t.c, e, { skillId: 'gbScratch' });
  const plain = t.run.expDensity;
  assert.ok(plain > 0, 'カリカリで濃さが上がる');
  assert.equal(ev[0].n, EAST_GIRL_CFG.goldBikini.scratchN);
  // 拘束していないふつうの一撃より、ずっと上がる
  t.run.expDensity = 0;
  const normal = t.c.addDensity(10);
  assert.ok(plain > normal * 3, `カリカリは大きい（${plain.toFixed(1)} > ${normal.toFixed(1)}×3）`);
}

// ---- もみもみ・ふみふみ：となりのギャル・チャイナメイドがする ----
{
  const t = setup();
  const ev = [];
  t.c.on('knead', (x) => ev.push(x));
  const g = girl(t, 'goldBikini', 1, 0);
  assert.equal(withRandom(0, () => t.c.kneadAct(g)), true, 'ギャルが、たまたまをもみもみ');
  const p = girl(t, 'pandaMaid', -1, 0);
  assert.equal(withRandom(0, () => t.c.kneadAct(p)), true, 'チャイナメイドが、足裏でふみふみ');
  assert.deepEqual(ev.map((x) => x.kind), ['gal', 'foot']);
}

console.log('east girls ok');
