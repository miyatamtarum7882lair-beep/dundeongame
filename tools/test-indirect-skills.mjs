// File: tools/test-indirect-skills.mjs
// 2026-12-29：直接は攻めない技（data/indirectSkills.js・battle/combatIndirect.js・docs/skill-kinds.md）
//   分身・入れ替わり・蜜室・結界・仕掛け・呼び寄せ・構え・祝福 は、
//     ・我慢・経験値・ウェブのノードを減らさない（ウェブを開ききった子でも）
//     ・チャームポイントの絵・フラッシュバック・ドレインの数字を出さない
//     ・その子のしくみ（skillHit）は、演出の山で 1 回だけ起きる
//     ・とどめ・溜め・焦らしの技には選ばれない。続けて使わない
//   置いた蜜室・結界・もやの中にいるだけでも、我慢と経験値は減らない。結界には、出口か、壊せる壁がある
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { INDIRECT, INDIRECT_TIMING, isIndirect, indirectTypeOf } from '../src/data/indirectSkills.js';
import { DOMAIN_LOOKS } from '../src/data/domainLooks.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_OWN } from '../src/data/strikeFx.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { skillKindOf } from '../src/data/skillKinds.js';
import { fxLabSkillsOf } from '../src/battle/fxLab.js';
import { addTreePoints } from '../src/battle/skillTree.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';
import { restoreHeroWeb } from '../src/battle/heroWeb.js';
import { barrierWaits } from '../src/battle/combatGimmick.js';
import { DOMAIN_SKILL } from '../src/data/girlDomains.js';

// ウェブ・最上位技で覚える技（一覧に無いもの）
const LEARNED = { hsTrace: 'hoseOnee', hthTrap: 'hipThief', [DOMAIN_SKILL]: 'pinkBreathImp' };   // みんなで使う蜜室の技：中にいるだけの子（濃くする）で確かめる
const ownerOf = (sk) => LEARNED[sk] ?? Object.keys(ENEMIES_BY_ID).find((id) => fxLabSkillsOf(id).includes(sk));
/** 種を決めた乱数の中で */
function seeded(seed, fn) {
  let s = seed >>> 0;
  const keep = Math.random;
  Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return fn(); } finally { Math.random = keep; }
}

function setup(sp, { web = 0 } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 50000, maxMp: 100000 });
  save.persistent.heroWeb ??= {};
  if (web) addTreePoints(save.persistent, sp, { charm: 82 * web, cruel: 82 * web, tease: 82 * web }, B);
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  Object.assign(exp, { barriers: [], hazards: [], terrain: [] });
  // 平らな、広い床にする（柱・段・罠・拾い物は、置かない）
  const m = exp.map;
  Object.assign(m, { height: null, stairs: null, columns: null, posts: null, bridges: null });
  m.isVisible = () => true;
  const { hero } = exp;
  hero.moveTo(Math.floor(m.w / 2), Math.floor(m.h / 2));
  const inside = (x, y) => Math.abs(x - hero0.x) <= 8 && Math.abs(y - hero0.y) <= 8 && x > 0 && y > 0 && x < m.w - 1 && y < m.h - 1;
  const hero0 = { x: hero.tx, y: hero.ty };
  m.isWalkable = inside;
  exp.walk = inside;
  exp.traps = []; exp.floorTraps = []; exp.pickups = [];
  exp.refresh();
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  c.offerChoice = () => false;
  exp.actEnemy = () => {};
  const e = exp.spawnEnemy(sp, hero.tx + 2, hero.ty, 60);
  e.maxHp = 1e9; e.hp = 5e8; e.noticed = true;
  for (const [dx, dy] of [[-3, -3], [4, 3]]) { const q = exp.spawnEnemy('pandaMaid', hero.tx + dx, hero.ty + dy, 30); q.maxHp = 1e6; q.hp = 5e5; }
  const spills = c.spills();
  spills.length = 0;
  for (let i = 0; i < 4; i++) spills.push({ x: hero.tx - 2 + i, y: hero.ty + 2, kind: 'exp', exp: 10, units: 1, born: 0 });
  return { save, exp, c, hero, e };
}
const play = (c) => { for (let i = 0; i < 400 && (c.director.busy() || c.stage?.busy?.()); i++) { c.director.update(0.05); c.stage?.update?.(0.05); } };
const pools = (t) => { const h = t.c.hs; return { mp: h.mp, level: h.level, exp: h.exp, hp: h.hp, nodes: ownedHeroNodes(t.save.persistent).length }; };
/** 減っていないか（増えるのは、よい） */
const kept = (a, b, why) => {
  assert.ok(b.mp >= a.mp, `${why}：我慢が減った（${a.mp} → ${b.mp}）`);
  assert.ok(b.level > a.level || (b.level === a.level && b.exp >= a.exp), `${why}：経験値が減った（Lv${a.level} ${a.exp} → Lv${b.level} ${b.exp}）`);
  assert.equal(b.hp, a.hp, `${why}：HP が減った`);
  assert.ok(b.nodes >= a.nodes, `${why}：ウェブのノードが減った`);
};

// ---- 表：技は実在して、持つ子がいる。種類の札・蜜室の見た目がそろっている ----
for (const [sk, d] of Object.entries(INDIRECT)) {
  assert.ok(SKILL_DEFS[sk], `${sk}：技がある`);
  assert.ok(ownerOf(sk), `${sk}：使う子がいる`);
  assert.ok(INDIRECT_TIMING[d.type], `${sk}：種類 ${d.type} の拍がある`);
  assert.equal(skillKindOf(sk).id, d.type, `${sk}：種類の札`);
  assert.equal(skillKindOf(sk).charm, false, `${sk}：チャームポイントの絵を出さない種類`);
  assert.ok(!SKILL_OWN[sk], `${sk}：攻める技の演出の表には、入れない`);
  const n = B.skills[sk] ?? {};
  for (const k of ['mpRate', 'expRate', 'hpRate']) assert.ok(!n[k], `${sk}：${k} は、無い`);
  assert.ok(d.type === 'domain' ? B.girlDomain.cooldown > 0 : B.indirect.cooldown[d.type] > 0, `${d.type}：続けて使わない`);
}
for (const [k, d] of Object.entries(DOMAIN_LOOKS)) assert.ok(d.motif, `蜜室 ${k} の模様`);

// ---- 使う：何も減らない・絵が出ない・しくみは 1 回だけ ----
const BAD = ['charmStrike', 'charmGlimpse', 'flashbackStart', 'drainPulse', 'levelDown', 'climax'];
for (const sk of Object.keys(INDIRECT)) {
  for (const [web, seed] of [[0, 1], [1, 2], [4, 3]]) {
    const why = `${sk}（ウェブ ${web} 周）`;
    seeded(seed * 1009 + sk.length, () => {
      const t = setup(ownerOf(sk), { web });
      restoreHeroWeb(t.save.persistent);
      const got = [], se = [], fx = [];
      for (const n of BAD) t.c.on(n, () => got.push(n));
      t.c.on('se', (x) => se.push(x.id));
      t.c.on('fx', (x) => fx.push(x));
      let hits = 0;
      const hook = t.c.girlHook.bind(t.c);
      t.c.girlHook = (name, u, ...a) => { if (name === 'skillHit' && u === t.e && a[0]?.skillId === sk) hits += 1; return hook(name, u, ...a); };
      t.e.domainLearned = true;   // 蜜室の技は、魔性の子だけ（2026-12-30。くわしくは tools/test-girl-domains.mjs）
      const a = pools(t), drops = t.c.spills().length;
      t.c.useSkill(t.e, sk, {});
      play(t.c);
      if (indirectTypeOf(sk) === 'domain') assert.ok(t.c.domainOn(t.e), `${why}：蜜室が開く`);
      else assert.equal(hits, 1, `${why}：しくみは、1 回だけ起きる（${hits}）`);
      kept(a, pools(t), why);
      assert.deepEqual(got, [], `${why}：攻める技の演出は、出ない`);
      assert.ok(!fx.some((f) => f.type === 'damage' && (f.style === 'mp' || f.style === 'exp' || f.drain != null)), `${why}：減った数字は、出ない`);
      assert.ok(t.c.spills().length <= drops, `${why}：こぼさせない`);
      for (const id of se) assert.ok(SE_TABLE[id], `${why}：音 ${id} がある`);
      assert.ok(fx.length >= 4, `${why}：専用の演出がある（${fx.length}）`);
      // 置いた物の中で、8 ターン待つ（まわりの子は動かない）。その場にいるだけでは、何も減らない
      const zone = t.c.terrain().length + t.c.barriers().length + (t.exp.hazards ?? []).length;
      if (zone && ['domain', 'barrier'].includes(indirectTypeOf(sk))) {
        const b = pools(t);
        for (let i = 0; i < 8; i++) { t.exp.doWait(); play(t.c); }
        kept(b, pools(t), `${why}：中で 8 ターン待つ`);
      }
      // 囲いは、1 か所空いているか、叩けば壊れる
      for (const w of t.c.barriers()) assert.ok(w.hp > 0 && w.hp < 60, `${why}：壊せる壁（硬さ ${w.hp}）`);
    });
  }
}

// ---- 続けて使わない：使ったあとは、決まったターンのあいだ、選ばれない ----
seeded(5, () => {
  const t = setup('veilDancer');
  t.c.useSkill(t.e, 'vdCircle', {});
  play(t.c);
  const acts = () => { const list = [{ skillId: 'vdCircle', weight: 1 }, { skillId: 'normalAttack', weight: 1 }]; t.c.indirectWeights(t.e, list); return list.map((x) => x.weight); };
  assert.deepEqual(acts(), [0, 1], '使ったばかりの仕掛けは、選ばない');
  t.exp.turnCount += B.indirect.cooldown.place;
  assert.deepEqual(acts(), [1, 1], '時間がたてば、また選ぶ');
});

// ---- 床の一帯（ベッド・傘・玉座）：開く時（openAt）・ふちまで広がる輪・閉じるとき。残り香は、静かに置く ----
seeded(6, () => {
  const t = setup('peachHorn');
  const fx = [], se = [];
  t.c.on('fx', (x) => fx.push(x));
  t.c.on('se', (x) => se.push(x.id));
  const d = t.c.domainPlace(t.e, 'bed', { r: 2, turns: 2, label: '試し' });
  assert.ok(Number.isFinite(d.openAt), '開いた時を覚える（床の絵が、まん中から広がる）');
  assert.ok(fx.filter((f) => f.type === 'ring').length >= 4 && fx.filter((f) => f.type === 'shaft').length === 4, '輪が広がって、四すみに光の柱');
  assert.ok(fx.some((f) => f.text?.startsWith('試し')) && !fx.some((f) => f.text === '領 域') && se.includes('domainBloom'), '名前と、開く音（「蜜室」と呼ぶのは、9×9 のものだけ）');
  fx.length = 0;
  t.exp.turnCount += 1;
  t.c.sigTurn?.(false);
  t.exp.turnCount += 1;
  t.c.sigTurn?.(false);
  assert.equal(t.c.terrain().length, 0, '時間切れで、消える');
  assert.ok(fx.some((f) => f.type === 'ring' && f.shrink), '閉じるところも、見せる');
  fx.length = 0;
  t.c.domainPlace(t.e, 'scent', { r: 1, turns: 3, label: '残り香', quiet: true });
  assert.equal(fx.length, 0, '歩くたびに残していく香りは、静かに');
  t.exp.map.isVisible = () => false;
  t.c.domainPlace(t.e, 'throne', { r: 3, turns: 999, label: '玉座' });
  assert.equal(fx.length, 0, '見えない所で開いた蜜室は、演出を出さない');
});

// ---- 床に置く地形（香りの霧・ライト・ソファ・舞台・濡れた床・柵。signature/ground.js）：中で待っても、踏んで回っても、減らない・止まらない ----
//   2026-12-30：霧の中で 1 ターンたつと、ゲームが止まっていた（上の 45 の技だけでは、霧を置く技を通らず、見つからなかった）
for (const kind of Object.keys(B.signature.terrain)) {
  for (const seed of [1, 2, 3]) {
    seeded(seed * 7919, () => {
      const t = setup('hoseOnee');
      const fx = [];
      t.c.on('fx', (x) => fx.push(x));
      assert.ok(t.c.placeTerrain(t.e, { terrain: kind, label: '試し' }) > 0, `${kind}：置けた`);
      assert.ok(fx.length > 0, `${kind}：置くところを見せる`);
      const on = () => t.c.terrain().filter((x) => x.kind === kind);
      const a = pools(t), dense = t.save.currentRun.expDensity ?? 0;
      let waited = 0;
      for (let i = 0; i < 6; i++) {
        const q = on()[0];
        if (q) { t.hero.moveTo(q.cloud ? q.cx : q.x, q.cloud ? q.cy : q.y); t.c.sigHeroStepped(t.hero.tx, t.hero.ty, 1, 0); waited += 1; }
        t.exp.doWait();
        play(t.c);
      }
      assert.ok(kind === 'fence' ? t.c.barriers().length || waited === 0 : waited >= 3, `${kind}：上で待った（${waited} ターン）`);   // 柵は、結界と同じ壁になる（乗れない）
      kept(a, pools(t), `${kind}：上で ${waited} ターン待つ`);
      if (kind === 'scent') assert.ok((t.save.currentRun.expDensity ?? 0) > dense, '香りの霧：かわりに、濃くなる');
    });
  }
}

// ---- 結界：その子の側から、両回りに立って、反対側で閉じる ----
{
  const ring = [];
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (Math.max(Math.abs(x), Math.abs(y)) === 2) ring.push({ x, y });
  const w = barrierWaits({ tx: 4, ty: 0 }, { tx: 0, ty: 0 }, { shape: 'cage' }, ring);
  const at = (x, y) => w[ring.findIndex((t) => t.x === x && t.y === y)];
  assert.equal(at(2, 0), 0, 'その子に近い壁から');
  assert.ok(at(-2, 0) === Math.max(...w) && at(0, 2) > at(2, 1), '反対側で閉じる');
  assert.ok(Math.abs(at(0, 2) - at(0, -2)) < 1e-9, '両回り');
}
assert.ok(isIndirect('yfClone') && !isIndirect('normalAttack'));
console.log(`test-indirect-skills: ok（${Object.keys(INDIRECT).length} の技）`);
