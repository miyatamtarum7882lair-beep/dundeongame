// 強敵22体（第6弾）：名簿・素材・台詞と、独特な行動（battle/combatWave10.js）
//   双子（鎖・リード／体力の共有／交互に動いて味見の印）・お尻のずっしり・生配信・変わり身・賭け・武器を奪う・残業・ビート・点穴
//   化かし・密着・見とれ・ふわり・抜き打ちテスト・罪と告解・ツケ・子守歌・指揮と配膳・既存の子との組み合わせ
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { CONDITIONS, STAGE5_NAMES } from '../src/data/conditioning.js';
import { ULTIMATE_BY_RACE } from '../src/data/ultimateSkills.js';
import { combosOfRace } from '../src/data/comboSkills.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { SOFTNESS } from '../src/data/softness.js';
import { heroWeapon, attackPower } from '../src/battle/heroBonus.js';

const root = path.resolve(import.meta.dirname, '..');
const IDS = ['shackleAne', 'leashImo', 'peachHorn', 'violetHorn', 'tasteAo', 'tasteKii', 'streamerGal', 'kunoichi', 'casinoBunny', 'whimCat', 'secretaryBunny', 'maskDJ',
  'bunChina', 'foxMiko', 'clingyDevil', 'poleBunny', 'sheerFairy', 'fallenTutor', 'maskedNun', 'barBunny', 'nappingMaid', 'headMaid'];

// ---- 名簿：絵・技・台詞・蓄積デバフ・最上位技・組み合わせ技。拘束は無い ----
for (const id of IDS) {
  const e = ENEMIES_BY_ID[id];
  assert.ok(e?.strong && e.custom && e.wave10, `${id}: 強敵`);
  assert.deepEqual(e.bindSkills, [], `${id}: 拘束は無い`);
  assert.ok(fs.existsSync(path.join(root, 'public/assets/sprites', `${id}.png`)) && fs.existsSync(path.join(root, 'public/assets/sprites', `${id}.json`)), `${id}: ドット絵`);
  assert.ok(['jpg', 'png'].some((x) => fs.existsSync(path.join(root, 'public/assets/portraits', `${id}.${x}`))), `${id}: 一枚絵`);
  const attrs = charmAttrsOf(id);
  for (const s of [e.normalSkill, ...e.skills, e.advancedSkill]) {
    assert.ok(SKILL_DEFS[s] && B.skills[s], `${id}: ${s}`);
    if (!SKILL_DEFS[s].setup) assert.ok(SKILL_STAGES[s], `${id}: ${s} の演出`);
    assert.ok(attrs.includes(SKILL_DEFS[s].attr), `${id}: ${s} の部位はチャームポイントのどれか`);
  }
  assert.ok(e.skills.includes(SKILL_DEFS[e.advancedSkill].advancedFrom), `${id}: 上位技は、その子の技で果てると覚える`);
  const d = ENEMY_DIALOGUE[id];
  assert.ok(d?.speech && d.lines.defeat && d.lines.climaxStart && d.lines.familiar.length === 3, `${id}: 台詞`);
  for (const s of e.skills) assert.ok(d.skillLines[s]?.use?.length, `${id}: ${s} の台詞`);
  const cond = Object.entries(CONDITIONS).find(([, c]) => c.source === id);
  assert.ok(cond && STAGE5_NAMES[cond[0]], `${id}: 蓄積デバフと最終段階の名前`);
  assert.ok(ULTIMATE_BY_RACE[id], `${id}: 最上位技`);
  assert.ok(combosOfRace(id).length > 0, `${id}: 組み合わせ技`);
}
// チャームポイント（ご指定どおり）
const ATTR = {
  kunoichi: ['bust', 'mouth', 'foot'], casinoBunny: ['hip'], maskDJ: ['bust', 'hand'], bunChina: ['mouth', 'foot', 'bust', 'hand'],
  maskedNun: ['hip'], barBunny: ['hip'], nappingMaid: ['hip', 'mouth'], headMaid: ['hip'], whimCat: ['bust', 'mouth', 'foot'], clingyDevil: ['bust', 'mouth']
};
for (const [id, a] of Object.entries(ATTR)) assert.deepEqual(new Set(charmAttrsOf(id)), new Set(a), `${id} のチャームポイント`);
// お尻の子（妖精姫は除く）は、ずっしり重い
for (const id of IDS) {
  const hip = charmAttrsOf(id).includes('hip');
  assert.equal(Boolean(ENEMIES_BY_ID[id].heavyHip), hip && id !== 'sheerFairy', `${id}: お尻のずっしり`);
}
// 気まぐれ猫・密着小悪魔の胸は、いちばん柔らかい
assert.equal(SOFTNESS.whimCat.bust, 100);
assert.equal(SOFTNESS.clingyDevil.bust, 100);
// 双子以外は、既存の子との組み合わせ技がある
for (const id of IDS.slice(6)) assert.ok(combosOfRace(id).some((c) => c.members.some((m) => !IDS.includes(m))), `${id}: 既存の子との組み合わせ技`);
// バーのバニーは、カクテルを使わない
assert.ok(!JSON.stringify(ENEMY_DIALOGUE.barBunny.skillLines).includes('カクテル'));

function setup(level = 10) {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(3);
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
// 相方（組み合わせ技の相方）を出さずに、ひとりだけ
const solo = (t, sp, dx, dy) => {
  t.exp.noTwin = true;
  try {
    const e = t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, t.level);
    e.setDir(t.hero.tx - e.tx, t.hero.ty - e.ty);
    return e;
  } finally { t.exp.noTwin = false; }
};
const hs = (t) => t.c.conditions.run;

// ---- 双子：二人一組で出る ----
{
  const t = setup();
  const a = withRandom(0.99, () => t.exp.spawnEnemy('shackleAne', t.hero.tx + 3, t.hero.ty, t.level));
  const b = t.exp.units.find((u) => u.speciesId === 'leashImo');
  assert.ok(b && a.twinId === b.id && b.twinId === a.id, '鎖の双子：りーども出る');
  assert.equal(a.maxHp, b.maxHp);
  // 手錠の鎖：二人の間。ぶつかると締められる。どちらかが倒れたら消える
  b.moveTo(t.hero.tx - 3, t.hero.ty);
  a.moveTo(t.hero.tx + 3, t.hero.ty);
  t.hero.moveTo(t.hero.tx, t.hero.ty + 1);
  t.c.useSkill(a, 'chainTether', {});
  const chain = t.exp.barriers.filter((x) => x.chain);
  assert.ok(chain.length >= 4, '鎖が張られた');
  const mp0 = t.c.hs.mp;
  t.c.hitBarrier(chain[0].x, chain[0].y);
  assert.ok(t.c.hs.mp < mp0, '鎖にぶつかると、締めつけられる');
  t.c.killEnemy(b, 0);
  t.c.gimmickTurn();
  assert.equal(t.exp.barriers.filter((x) => x.chain).length, 0, '片方が倒れたら、鎖は消える');
  assert.ok(a.ribbonBuff?.mul > 1, '残った片割れは怒って強くなる');
}
// リード：りーどから 2 マスより遠くへは行けない（引き戻されて、吸われる）
{
  const t = setup();
  const b = solo(t, 'leashImo', 1, 0);
  t.c.useSkill(b, 'walkiesLeash', {});
  assert.ok(t.c.leash && t.c.conditions.has('leashed'));
  b.moveTo(t.hero.tx + 2, t.hero.ty);
  const x0 = t.hero.tx;
  const mp0 = t.c.hs.mp;
  assert.equal(t.c.w10MoveCheck(-1, 0), 'wait', '3 マス離れるなら引き戻される');
  assert.ok(t.c.hs.mp < mp0);
  assert.equal(t.c.w10MoveCheck(1, 1), null, 'りーどに近づくのは自由');
  assert.equal(t.hero.tx, x0);
}
// 写し身の双子：体力は 1 本。どちらを叩いても減る。片方が倒れたらもう片方も。離れていると回復
{
  const t = setup();
  const p = withRandom(0.99, () => t.exp.spawnEnemy('peachHorn', t.hero.tx + 1, t.hero.ty, t.level));
  const v = t.exp.units.find((u) => u.speciesId === 'violetHorn');
  assert.ok(v && p.maxHp === v.maxHp && p.maxHp === Math.round(B.enemy.hpBase * (p.maxHp / B.enemy.hpBase)), '同じ体力');
  p.hp -= 30;
  t.c.onEnemyDamaged(p, 30);
  assert.equal(v.hp, p.hp, 'どちらを叩いても、同じ体力が減る');
  v.moveTo(t.hero.tx - 5, t.hero.ty);
  const hp0 = p.hp;
  t.c.gimmickTurn();
  assert.ok(p.hp > hp0 && v.hp === p.hp, '離れていると回復');
  p.hp = 0;
  t.c.killEnemy(p, 0);
  assert.ok(!t.exp.units.includes(v), '片方が倒れたら、もう片方も');
}
// 味見の双子：交互にしか動かない。あおが印をため、きいが全部使って重く吸う
{
  const t = setup();
  const ao = withRandom(0.99, () => t.exp.spawnEnemy('tasteAo', t.hero.tx + 1, t.hero.ty, t.level));
  const kii = t.exp.units.find((u) => u.speciesId === 'tasteKii');
  assert.ok(kii);
  t.exp.turnCount = 10;
  const first = [t.c.w10Act(ao), t.c.w10Act(kii)];
  t.exp.turnCount = 11;
  const second = [t.c.w10Act(ao), t.c.w10Act(kii)];
  assert.deepEqual(first, [false, true], 'このターンは、あおだけ');
  assert.deepEqual(second, [true, false], '次のターンは、きいだけ');
  t.c.w10AfterHit({ e: ao, def: SKILL_DEFS.tasteTest, flags: {} });
  t.c.w10AfterHit({ e: ao, def: SKILL_DEFS.aoLick, flags: {} });
  assert.equal(hs(t).taste, 3, '味見の印 3');
  const flags = {};
  const mul = t.c.w10PowerMul(kii, SKILL_DEFS.kiiSecondHelping, flags);
  assert.ok(mul >= 1 + B.wave10.taste.perMark * 3 - 1e-9 && flags.tasteFeast === 3, 'おかわりは、印の数だけ重い');
  assert.equal(hs(t).taste, 0, '印は使うと消える');
  t.c.killEnemy(kii, 0);
  assert.ok(ao.tasteFrenzy, 'きいを先に倒すと、あおが印を一気にためる');
  t.c.w10AfterHit({ e: ao, def: SKILL_DEFS.aoLick, flags: {} });
  assert.equal(hs(t).taste, 1 + B.wave10.taste.frenzyAdd);
}

// ---- お尻のずっしり：たまる・重いほど吸われる・足が動かない・近くにいる間は抜けない・押し返せない ----
{
  const t = setup();
  const e = solo(t, 'casinoBunny', 1, 0);
  t.c.w10AfterHit({ e, def: SKILL_DEFS.jackpotSit, flags: {} });
  t.c.w10AfterHit({ e, def: SKILL_DEFS.allInHipPress, flags: {} });
  assert.equal(hs(t).hipLoad, 5, '尻の重み（最大 5）');
  assert.ok(t.c.w10PowerMul(e, SKILL_DEFS.dealerHipBump, {}) > 1.3, '重いほど吸われる');
  assert.equal(withRandom(0, () => t.c.w10MoveCheck(-1, 0)), 'wait', '足が動かない');
  for (let i = 0; i < 12; i++) t.c.gimmickTurn();
  assert.equal(hs(t).hipLoad, 5, '近くにいる間は、抜けない');
  e.moveTo(t.hero.tx + 8, t.hero.ty);
  for (let i = 0; i < B.wave10.hip.decayTurns; i++) t.c.gimmickTurn();
  assert.equal(hs(t).hipLoad, 4, '離れれば、少しずつ抜ける');
  e.moveTo(t.hero.tx + 1, t.hero.ty);
  assert.equal(t.c.pushEnemy(e, 1, 0, 1), 0, 'ずっしりして、押し返せない');
  // しつこい：2 マス離れても、1 歩よけいに詰めてくる
  e.moveTo(t.hero.tx + 2, t.hero.ty);
  t.exp.heroDist = new Int32Array(t.exp.map.w * t.exp.map.h).fill(1);
  t.c.w10Act(e);
  assert.equal(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty), 1, '詰めてくる');
  // 妖精姫は軽い
  assert.ok(!ENEMIES_BY_ID.sheerFairy.heavyHip);
}

// ---- 生配信：いいね 100 でバズり、階じゅうの子が集まって強くなる ----
{
  const t = setup();
  const s = solo(t, 'streamerGal', 3, 0);
  const k = solo(t, 'kitten', -6, 0);
  for (let i = 0; i < 20 && !k.buzzUntil; i++) t.c.gimmickTurn();
  assert.ok(k.lured && k.buzzUntil > t.exp.turnCount, 'バズった');
  assert.ok(t.c.w10PowerMul(k, SKILL_DEFS[ENEMIES_BY_ID.kitten.normalSkill], {}) >= B.wave10.stream.buzzMul);
  assert.ok(t.logs.some((l) => l.kind === 'w10' && l.p.text.includes('バズ')));
}
// ---- くノ一：変わり身（1 つの階に 1 度）・煙玉・影縫い ----
{
  const t = setup();
  const e = solo(t, 'kunoichi', 1, 0);
  assert.equal(e.kawarimiLeft, 1);
  const hp0 = e.hp;
  const r = t.c.heroAttack(e, {});
  assert.ok(r.dodged && e.hp === hp0, '変わり身でかわす');
  assert.ok(!t.c.w10DefendMod(e, { weapon: 'sword' }).kawarimi, '2 度目は無い');
  t.c.useSkill(e, 'smokeBomb', {});
  assert.ok(t.exp.blindLeft > 0, '煙玉で視界が狭い');
  t.c.useSkill(e, 'shadowStitch', {});
  assert.equal(t.c.w10MoveCheck(1, 1), 'block', '影縫い：歩けない');
}
// ---- ディーラーバニー：賭け ----
{
  const t = setup();
  const e = solo(t, 'casinoBunny', 1, 0);
  t.c.useSkill(e, 'highStakes', {});
  assert.ok(e.wager);
  const g0 = t.save.currentRun.gold ?? 0;
  t.c.killEnemy(e, 0);
  assert.ok((t.save.currentRun.gold ?? 0) > g0, '期限内に倒せば、倍のお金');
  const e2 = solo(t, 'casinoBunny', 1, 0);
  t.c.useSkill(e2, 'highStakes', {});
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < B.wave10.wager.turns + 1; i++) { t.exp.turnCount += 1; t.c.gimmickTurn(); }
  assert.ok(t.c.hs.mp < mp0 && hs(t).hipLoad >= B.wave10.wager.loseHip, '負ければ、倍の MP とお尻の重み');
}
// ---- 気まぐれ猫：武器を奪って逃げる。取り返そうとすると胸を押しつける。倒すと戻る ----
{
  const t = setup();
  t.save.currentRun.hero.weapon = 'sword';
  const pw = attackPower(t.save, B);
  const e = solo(t, 'whimCat', 1, 0);
  t.c.useSkill(e, 'pawSteal', {});
  assert.equal(heroWeapon(t.save), 'fist', '素手になった');
  assert.ok(attackPower(t.save, B) < pw, '素手は弱い');
  const mp0 = t.c.hs.mp;
  const hp0 = e.hp;
  const r = withRandom(0, () => t.c.heroAttack(e, { noTouch: true }));
  assert.ok(r.dodged && e.hp === hp0 && t.c.hs.mp < mp0, '取り返そうとすると、胸を押しつけられて吸われる');
  assert.ok(t.logs.some((l) => l.kind === 'w10' && l.p.text.includes('胸を押しつけ')));
  t.c.killEnemy(e, 0);
  assert.equal(heroWeapon(t.save), 'sword', '倒すと、武器が戻る');
  // 階を移っても戻る
  const e2 = solo(t, 'whimCat', 1, 0);
  t.c.useSkill(e2, 'pawSteal', {});
  t.c.resetWave10();
  assert.equal(heroWeapon(t.save), 'sword');
}
// ---- 秘書バニー：残業（1 歩多く・技が強い）／メイド長：指揮と配膳 ----
{
  const t = setup();
  const s = solo(t, 'secretaryBunny', 2, 0);
  const k = solo(t, 'kitten', 4, 0);
  t.c.useSkill(s, 'overtimeOrder', {});
  assert.ok(k.rushUntil > t.exp.turnCount && t.c.w10PowerMul(k, SKILL_DEFS.dealerHipBump, {}) > 1);
  const m = solo(t, 'headMaid', -3, 0);
  const far = solo(t, 'blondeMaid', -12, 5);
  t.c.useSkill(m, 'commandAll', {});
  assert.ok(far.lured && far.rushUntil > t.exp.turnCount, '指揮で、遠くの子も集まってくる');
  assert.equal(t.c.w10Act(m), true, '指揮している間、メイド長は動かない');
  k.hp = Math.round(k.maxHp / 2);
  k.moveTo(m.tx + 1, m.ty);
  m.gimmickCd = {};
  t.c.useSkill(m, 'serveAllies', {});
  assert.ok(k.hp > k.maxHp / 2 && k.shield?.mul < 1, '配膳で回復して、守りを固める');
}
// ---- マスクのDJ：4 拍目のドロップ。叩くと拍がずれる。半分を切るとマスクを外す ----
{
  const t = setup();
  const dj = solo(t, 'maskDJ', 2, 0);
  solo(t, 'kitten', 1, 1);
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < 3; i++) t.c.gimmickTurn();
  assert.equal(dj.beat, 3);
  t.c.w10AfterHeroAttack(dj, { dmg: 5 });
  assert.equal(dj.beat, 0, '叩くと拍がずれる');
  for (let i = 0; i < 4; i++) t.c.gimmickTurn();
  assert.ok(t.c.hs.mp < mp0, 'ドロップで吸われる');
  dj.hp = Math.floor(dj.maxHp * 0.4);
  t.c.gimmickTurn();
  assert.ok(dj.unmasked && t.c.w10PowerMul(dj, SKILL_DEFS.beatTap, {}) >= B.wave10.beat.unmaskMul);
}
// ---- お団子チャイナ：点穴（攻撃 → 移動 → 道具の順に封じる）----
{
  const t = setup();
  const e = solo(t, 'bunChina', 1, 0);
  t.c.useSkill(e, 'meridianSeal', {});
  assert.ok(t.c.attackBlocked(), '攻撃を封じられた');
  t.c.pointSeal.until = 0;
  e.gimmickCd = {};
  t.c.useSkill(e, 'meridianSeal', {});
  assert.equal(t.c.w10MoveCheck(-1, 0), 'block', '移動を封じられた');
  t.c.pointSeal.until = 0;
  e.gimmickCd = {};
  t.c.useSkill(e, 'meridianSeal', {});
  assert.ok(t.c.w10ItemBlocked(), '道具を封じられた');
}
// ---- 狐の巫女さま：化かし（地図が消え、にせの階段。乗ると巫女さまの前へ）----
{
  const t = setup();
  const save = createDefaultSave();
  const real = new Exploration(B, save);
  real.startFloor(3);
  real.units = real.units.filter((u) => u.kind === 'hero');
  real.combat.on('later', ({ fn }) => fn());
  const fox = (() => { real.noTwin = true; try { return real.spawnEnemy('foxMiko', real.hero.tx + 1, real.hero.ty, 10) ?? null; } finally { real.noTwin = false; } })();
  if (fox) {
    real.map.explored.fill(1);
    const all = real.map.explored.length;
    real.combat.useSkill(fox, 'foxTrick', {});
    const fakes = real.hazards.filter((h) => h.kind === 'fakeStairs');
    assert.ok(fakes.length >= 1, 'にせの階段');
    const seenNow = real.map.visible.filter((v) => v).length;
    assert.ok(real.map.explored.filter((v) => v).length <= seenNow + fakes.length && seenNow < all, '地図が消えた（いま見えている所だけ残る）');
    real.hero.moveTo(fakes[0].x, fakes[0].y);
    real.combat.w10HeroMoved(fakes[0].x - 1, fakes[0].y);
    assert.ok(chebyshev(real.hero.tx, real.hero.ty, fox.tx, fox.ty) <= 1, 'にせの階段に乗ると、巫女さまの前へ');
  }
}
// ---- 密着小悪魔：ついてくる。密着されている間、拳以外は半分 ----
{
  const t = setup();
  const e = solo(t, 'clingyDevil', 1, 0);
  t.c.w10AfterHit({ e, def: SKILL_DEFS.cleavageLock, flags: {} });
  assert.ok(e.clinging);
  assert.equal(t.c.w10DefendMod(e, { weapon: 'sword' }).mul, B.wave10.cling.weaponMul, '剣は半分');
  assert.equal(t.c.w10DefendMod(e, { weapon: 'fist' }).mul, 1, '拳はそのまま');
  const from = { x: t.hero.tx, y: t.hero.ty };
  t.hero.moveTo(t.hero.tx - 1, t.hero.ty);
  t.c.w10HeroMoved(from.x, from.y);
  assert.ok(chebyshev(e.tx, e.ty, t.hero.tx, t.hero.ty) <= 1, '歩いても、ついてくる');
}
// ---- ポールダンサー兎：こちらを向いたままだと吸われる。背を向ければ防げる ----
{
  const t = setup();
  const e = solo(t, 'poleBunny', 2, 0);
  t.hero.setDir(1, 0);
  const mp0 = t.c.hs.mp;
  t.c.gimmickTurn();
  assert.ok(t.c.hs.mp < mp0, '見とれて吸われた');
  t.hero.setDir(-1, 0);
  const mp1 = t.c.hs.mp;
  t.c.gimmickTurn();
  assert.equal(t.c.hs.mp, mp1, '背を向ければ吸われない');
}
// ---- 妖精姫：となりからの攻撃をふわりとよける。妖精の粉で流される ----
{
  const t = setup();
  const e = solo(t, 'sheerFairy', 1, 0);
  assert.ok(withRandom(0, () => t.c.w10DefendMod(e, { weapon: 'sword' }).dodge), 'ふわりとよける');
  e.moveTo(t.hero.tx + 2, t.hero.ty);
  assert.ok(!withRandom(0, () => t.c.w10DefendMod(e, { weapon: 'spear' }).dodge), '離れた所からは当たる');
  t.c.useSkill(e, 'fairyDust', {});
  const r = withRandom(0, () => t.c.w10MoveCheck(1, 0));
  assert.ok(r && r.dx === 0 && r.dy !== 0, '横へ流される');
}
// ---- 女教師：抜き打ちテスト（正解ならひるむ、間違えたら補習の結界）----
{
  const t = setup();
  const e = solo(t, 'fallenTutor', 3, 0);
  t.c.useSkill(e, 'popQuiz', {});
  const tiles = t.exp.hazards.filter((h) => h.kind === 'quiz');
  assert.equal(tiles.length, 3, '答えのマスが 3 つ');
  assert.equal(tiles.filter((h) => h.correct).length, 1);
  const ok = tiles.find((h) => h.correct);
  t.hero.moveTo(ok.x, ok.y);
  t.c.w10HeroMoved(ok.x - 1, ok.y);
  assert.ok(e.stunTurns >= B.wave10.quiz.rightStun, '正解：先生がひるむ');
  e.gimmickCd = {};
  e.stunTurns = 0;
  t.c.useSkill(e, 'popQuiz', {});
  const ng = t.exp.hazards.find((h) => h.kind === 'quiz' && !h.correct);
  const mp0 = t.c.hs.mp;
  t.hero.moveTo(ng.x, ng.y);
  t.c.w10HeroMoved(ng.x - 1, ng.y);
  assert.ok(t.exp.barriers.some((b) => b.label === '補習') && t.c.hs.mp < mp0, '不正解：補習の結界に閉じこめられて吸われる');
}
// ---- マスクの修道女：罪が多いほど重い。告解で永続デバフが進む。懺悔で罪は消えるが吸われる ----
{
  const t = setup();
  const e = solo(t, 'maskedNun', 1, 0);
  t.save.currentRun.sins = 0;
  const m0 = t.c.w10PowerMul(e, SKILL_DEFS.sinWeighHip, {});
  t.c.w10AfterHeroAttack(e, { touched: true });
  t.c.w10OnClimax();
  t.c.w10AfterHit({ e, def: SKILL_DEFS.penanceHipTap, flags: { accepted: true } });
  assert.equal(t.save.currentRun.sins, 3, '触れた・果てた・誘いに乗った');
  assert.ok(t.c.w10PowerMul(e, SKILL_DEFS.sinWeighHip, {}) > m0, '罪が多いほど重い');
  // 永続デバフ（段階 1 以上）が進む
  const st = t.c.conditions.perm('temptHabit');
  st.stage = 1;
  st.onsetKeys = [];
  t.c.useSkill(e, 'confessionBooth', {});
  assert.ok(st.onsetKeys.length >= 1 || st.stage >= 2, '告解で、永続デバフが進む');
  const s0 = st.stage;
  t.c.w10AfterHit({ e, def: SKILL_DEFS.blackConfessional, flags: {} });
  assert.equal(st.stage, s0 + 1, '黒い告解室：段階がひとつ進む');
  const mp0 = t.c.hs.mp;
  t.c.useSkill(e, 'kneelPenance', {});
  assert.equal(t.save.currentRun.sins, 0, '懺悔で罪は消える');
  assert.ok(t.c.hs.mp < mp0, '代わりに吸われる');
}
// ---- バーのバニー：見られている間ツケがたまり、お尻の技で取り立てる ----
{
  const t = setup();
  const e = solo(t, 'barBunny', 2, 0);
  t.save.currentRun.gold = 30;
  t.c.useSkill(e, 'openTab', {});
  for (let i = 0; i < 10; i++) t.c.gimmickTurn();
  assert.ok(hs(t).tab >= 80, 'ツケがたまった');
  t.c.w10AfterHit({ e, def: SKILL_DEFS.lastCallSit, flags: {} });
  assert.equal(t.save.currentRun.gold, 0, 'お金から取り立て');
  assert.equal(hs(t).tab, 0);
  assert.ok(hs(t).hipLoad >= 3, '足りない分は、お尻の重み');
}
// ---- 添い寝メイド：眠気が満ちると眠る。ベッドを踏むと一気にたまる ----
{
  const t = setup();
  const e = solo(t, 'nappingMaid', 2, 0);
  t.c.useSkill(e, 'maidLullaby', {});
  assert.equal(hs(t).drowsy, 40);
  t.c.useSkill(e, 'makeBed', {});
  const bed = t.exp.hazards.find((h) => h.kind === 'trap' && h.trap === 'bed');
  assert.ok(bed);
  t.c.heroSteppedGimmick(bed.x, bed.y);
  assert.equal(hs(t).drowsy, 75);
  for (let i = 0; i < 6 && !t.c.conditions.has('asleep'); i++) t.c.gimmickTurn();   // そばにいるだけで、眠気がたまる
  assert.ok(t.c.conditions.has('asleep'), '眠ってしまった');
  assert.equal(t.c.w10PowerMul(e, SKILL_DEFS.hipPillow, {}) >= 1, true);
}
// ---- 既存の子との組み合わせ：組み合わせ技の相方が一緒に出てくる ----
{
  const t = setup();
  t.exp.floorSpawning = true;   // 相方が来るのは、階の始めの湧きだけ
  const e = withRandom(0, () => t.exp.spawnEnemy('kunoichi', t.hero.tx + 3, t.hero.ty, t.level));
  t.exp.floorSpawning = false;
  const r = withRandom(0, () => t.exp.spawnEnemy('kunoichi', t.hero.tx - 3, t.hero.ty, t.level));
  assert.ok(!t.exp.units.some((u) => u.companionOf === r.id), '援軍では、相方は来ない');
  assert.ok(t.exp.units.some((u) => u.speciesId === 'shushCat' && u.companionOf === e.id), 'しーっの猫お姉さんが一緒に出てくる');
}

console.log('wave10: ok');
