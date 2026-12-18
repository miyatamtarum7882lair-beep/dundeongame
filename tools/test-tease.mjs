// File: tools/test-tease.mjs
// 2026-12-05：参考資料から（battle/combatTease.js・data/teaseIdeas.js）
//   2 擬音の語尾・5 すきの連呼・6 果てさせた技が強くなる・7 二度と倒せなくなる約束・10 思い出の上書き
//   12 踏ん張りを崩す・13 我慢を見抜く・15 煽られて強くなる真面目な子・18 寸止め中の無茶なおねだり
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { onomatoStyleOf, ONOMATO_OF, SUKI, PLEDGE, DEAL, EARNEST } from '../src/data/teaseIdeas.js';
import { isEvolved } from '../src/battle/skillEvolution.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup(stageId = 'district') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.gold = 1000;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);   // 右を向いている
  exp.refresh();
  const lines = [];
  exp.combat.on('skillLine', (l) => lines.push(l));
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, p: save.persistent, lines };
}
const put = (t, id, dx = 1, dy = 0) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);

// ---- 表 ----
for (const id of Object.keys(ONOMATO_OF)) assert.ok(ENEMIES_BY_ID[id], `擬音：${id}`);
for (const id of [...SUKI.girls, ...EARNEST.girls]) assert.ok(ENEMIES_BY_ID[id], id);
assert.equal(onomatoStyleOf('brattyMaid'), 'brat');
assert.equal(onomatoStyleOf('jitoMaid'), 'cold');
assert.equal(onomatoStyleOf('loveBunny'), 'sweet');

// ---- 2：擬音の語尾 ----
{
  const t = setup();
  const e = put(t, 'brattyMaid');
  t.c.solo = { units: [e], skillId: null };
  const line = t.c.teaseOnomato();
  assert.ok(/びゅ|ぴゅ/.test(line) && /w/.test(line), `なめた子は w（${line}）`);
  t.c.solo = null;
}
// ---- 5：すきの連呼 → 予告 → す〜……きっ ----
{
  const t = setup();
  const e = put(t, 'loveBunny');
  for (let i = 0; i < SUKI.maxStack; i++) t.c.sukiHit(e);
  assert.equal(t.c.sukiState().n, SUKI.maxStack);
  assert.equal(t.c.sukiState().charge, e.id, '溜めに入る（予告）');
  assert.ok(t.c.sukiDrainMul(e) > 1.3, 'すきが重なるほど効く');
  const mp0 = t.c.hs.mp;
  t.c.sukiHit(e);
  assert.ok(t.c.hs.mp < mp0 && t.c.sukiState().n === 0, '大きな一撃で、すきが弾ける');
  assert.equal(t.c.sukiDrainMul(put(t, 'kissDevil', 0, 1)), 1, 'すきの子でなければ、効かない');
}
// ---- 6：果てさせた技が、強くなる ----
{
  const t = setup();
  const e = put(t, 'kissDevil');
  const sk = ENEMIES_BY_ID.kissDevil.skills[0];
  t.c.solo = { units: [e], skillId: sk };
  assert.ok(!isEvolved(t.p, 'kissDevil', sk));
  t.c.learnedFromClimax();
  assert.ok(isEvolved(t.p, 'kissDevil', sk), '1 回で「・改」');
  assert.ok(t.c.skillLabel(sk, e).endsWith('・改'));
  assert.equal(t.c.learnedDrainMul(e, sk), 1);
  t.c.learnedFromClimax();
  assert.ok(t.c.learnedDrainMul(e, sk) > 1, '重ねて果てさせられると、もっと効く');
  t.c.solo = null;
}
// ---- 7：二度と倒せなくなる約束 ----
{
  const t = setup();
  const e = put(t, 'peachGal');
  t.c.hs.mp = Math.floor(t.c.hs.maxMp * PLEDGE.mpAt) - 1;
  assert.ok(withRandom(0, () => t.c.pledgeTurn()), '果てる前に、確かめてくる');
  assert.equal(t.c.choice?.skillId, 'pledgeAsk');
  t.c.resolveChoice('accept');
  assert.equal(t.p.pledges.peachGal, 1, '約束した');
  assert.ok(withRandom(0.9, () => t.c.pledgeAttackMul(e)) < 1, 'その子の種類への攻撃が弱くなる');
  assert.ok(!withRandom(0, () => t.c.pledgeTurn()), '1 つの階で 1 回');
}
{
  const t = setup();
  put(t, 'peachGal');
  t.c.hs.mp = 10;
  withRandom(0, () => t.c.pledgeTurn());
  t.c.resolveChoice('resist');
  assert.ok(!t.p.pledges?.peachGal, 'こらえた');
}
// ---- 10：思い出の上書き ----
{
  const t = setup();
  const e = put(t, 'sweetOnee');
  t.c.solo = { units: [e], skillId: null };
  const place = t.c.overwriteMark();
  t.c.solo = null;
  assert.equal(t.p.overwrites[place.key].id, 'sweetOnee', '上書きされた');
  t.lines.length = 0;
  assert.ok(!t.c.overwriteTurn(), '果てたその階では、よみがえらない');
  t.c._owSeen = null;   // 次の階
  t.c._owFloor = null;
  const mp0 = t.c.hs.mp;
  assert.ok(t.c.overwriteTurn(), 'その場所に入ると');
  assert.ok(t.lines.some((l) => l.name === e.name && l.line.includes(place.label)), 'その子の声がよみがえる');
  assert.ok(t.c.hs.mp < mp0, '我慢が削れる');
}
// ---- 12・13：身構えると ----
{
  const t = setup();
  put(t, 'kissDevil', 2, 0);   // 前に
  const d0 = t.c.expDensity();
  t.lines.length = 0;
  t.c.heroGuard();
  assert.ok(t.c.guarding, '身構えた');
  assert.ok(t.c.expDensity() > d0 && t.lines.length === 1, '我慢を見抜かれて、濃くなる');
}
{
  const t = setup();
  put(t, 'bustSuccubus', -1, 0);   // 真後ろに胸の子
  const mp0 = t.c.hs.mp;
  t.c.heroGuard();
  assert.ok(!t.c.guarding, '踏ん張りがほどける');
  assert.ok(t.c.hs.mp < mp0, '我慢が削れる');
}
// ---- 15：煽られて強くなる、真面目な子 ----
{
  const t = setup('brothel');
  const pr = put(t, 'prefect', 2, 0);
  put(t, 'crestGal', 3, 0);
  for (let i = 0; i < 3; i++) t.c.earnestTurn();
  assert.equal(pr.earnestHeat, 3, 'からかわれて、熱がたまる');
  assert.ok(t.c.earnestDrainMul(pr) > 1.3, '技が効く');
  t.exp.units = t.exp.units.filter((u) => u.speciesId !== 'crestGal');
  t.c.earnestTurn();
  assert.equal(pr.earnestHeat, 2, 'ひとりだと、冷める');
}
// ---- 18：寸止め中の、無茶なおねだり ----
{
  const t = setup();
  const e = put(t, 'kissBunny', 2, 0);
  t.c.hs.mp = Math.floor(t.c.hs.maxMp * DEAL.mpAt) - 1;
  t.run.pledgeFloor = t.c.floorKey();   // 約束は、この階ではもう済んだ
  assert.ok(withRandom(0, () => t.c.dealTurn()), '取引を持ちかけてくる');
  assert.equal(t.c.choice?.skillId, 'dealAsk');
  const mp0 = t.c.hs.mp;
  t.c.resolveChoice('accept');
  assert.equal(t.run.gold, 1000 - Math.floor(1000 * DEAL.goldPct), 'お金を渡した');
  assert.ok(t.c.hs.mp - mp0 <= Math.round(t.c.hs.maxMp * DEAL.mpBack), '返ってくるのは、少しだけ');
  assert.ok((e.girlBoost ?? 1) > 1, 'その子は強くなる');
}
// ================= その 2（2026-12-05）：勝っていたのに負けにいく・仲間の居場所を売る・手が止まる・目的を忘れさせる =================
// ---- 勝っていたのに、負けにいく ----
{
  const t = setup();
  const e = put(t, 'peachGal');
  e.hp = 1;
  assert.ok(withRandom(0, () => t.c.keptTurn()), 'あと一撃の子が、引き止めてくる');
  assert.equal(t.c.choice?.skillId, 'keptAsk');
  t.c.resolveChoice('accept');
  assert.equal(e.hp, e.maxHp, '元気になる');
  assert.equal(t.run.keptBy?.id, 'peachGal', '飼われる');
  assert.ok(t.c.keptDrainMul(e) > 1, 'その子たちに、よく吸われる');
  assert.ok(t.c.solo || t.c.climax.isClimax() || t.c.p.stats.climaxCount > 0, 'そのまま、果てさせられる');
}
{
  const t = setup();
  const e = put(t, 'peachGal');
  assert.ok(!withRandom(0, () => t.c.keptTurn()), '元気な子は、引き止めない');
  e.hp = 1;
  withRandom(0, () => t.c.keptTurn());
  t.c.resolveChoice('resist');
  assert.ok(!t.run.keptBy, 'とどめを刺しにいった');
}
// ---- 仲間の居場所を売る → 次の階、階段で待ちかまえる ----
{
  const t = setup();
  const e = put(t, 'kissBunny', 2, 0);
  t.c.hs.mp = 10;
  Object.assign(t.run, { pledgeFloor: t.c.floorKey(), keptFloor: t.c.floorKey() });
  assert.ok(withRandom(0, () => t.c.sellTurn()), '話せば楽にしてあげる、と迫られる');
  assert.equal(t.c.choice?.skillId, 'sellAsk');
  t.c.resolveChoice('accept');
  assert.ok(t.run.soldStairs, '話してしまった');
  // 次の階の始め
  t.c.solo = null;
  const st = t.exp.map.stairs;
  const g = [put(t, 'peachGal', 3, 3), put(t, 'kissDevil', -3, 3)];
  t.c.teaseFloorStart();
  assert.ok(!t.run.soldStairs);
  assert.ok(g.every((u) => Math.max(Math.abs(u.tx - st.x), Math.abs(u.ty - st.y)) <= 3 && u.stairsGuard), '階段のまわりで待ちかまえる');
}
// ---- 剣を握る手が止まる ----
{
  const t = setup();
  const e = put(t, 'pleadBunny');
  assert.ok(!withRandom(0, () => t.c.pleaStop(e)), '元気な子は、甘えない');
  e.hp = Math.floor(e.maxHp / 3);
  const hp0 = e.hp;
  const mp0 = t.c.hs.mp;
  const r = withRandom(0, () => t.c.heroAttack(e));
  assert.ok(r.dodged && r.dmg === 0 && e.hp === hp0, '甘えられて、手が止まる');
  assert.ok(t.c.hs.mp < mp0, '我慢が少し削れる');
  assert.ok(!withRandom(0, () => t.c.pleaStop(e)), '同じ子は、しばらく空ける');
}
// ---- 目的を忘れさせる ----
{
  const t = setup();
  const e = put(t, 'bustOnee');
  t.exp.map.explored.fill(1);
  t.exp.stairsRevealed = true;
  const st = t.exp.map.stairs;
  const far = Math.max(Math.abs(st.x - t.hero.tx), Math.abs(st.y - t.hero.ty)) > 4;
  const n0 = t.exp.map.explored.reduce((a, v) => a + v, 0);
  assert.ok(withRandom(0, () => t.c.forgetHit(e)), '香りで、頭がとろける');
  const n1 = t.exp.map.explored.reduce((a, v) => a + v, 0);
  assert.ok(n1 < n0, 'マップの記憶が溶ける');
  assert.ok(t.exp.map.explored[t.hero.ty * t.exp.map.w + t.hero.tx], 'まわりは覚えている');
  if (far) {
    assert.ok(!t.exp.stairsRevealed && !t.exp.map.explored[st.y * t.exp.map.w + st.x], '階段の場所も忘れる');
    t.exp.checkRevealStairs();
    assert.ok(!t.exp.stairsRevealed, 'しばらくは、また気づけない');
  }
  assert.ok(!withRandom(0, () => t.c.forgetHit(put(t, 'kissDevil', 0, 1))), '胸や香りの子だけ');
}
console.log('tease: ok');
