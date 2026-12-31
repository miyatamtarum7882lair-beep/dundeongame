// File: tools/test-domain-sense.mjs
// 蜜室の効き目が、はっきり効いて、はっきり見えるか（2026-12-31。battle/combatDomainSense.js・ui/domain/plate.js・docs/girl-domains.md）：
//   決まりは 1 つ（中にいるあいだ、吸われる経験値 ×2。だれに吸われても）・増えた分を数える・効き目が働くたびに知らせる・札が出て、消えたあとは片づく
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { DOMAIN_TRAITS } from '../src/data/girlDomains.js';
import { expText, mulText } from '../src/battle/combatDomainSense.js';
import { DomainPlate } from '../src/ui/domain/plate.js';
import { rightColumnBottom } from '../src/ui/exploreHud.js';
import { awake, room } from './domain-fixture.mjs';

const G = B.girlDomain, T = G.traits;
const open = (id, half = 6) => { const t = room(id, { half, w: 41 }); awake(t); t.z = t.c.girlDomainOpen(t.e); assert.ok(t.z, `${id}：開く`); t.exp.refresh(); return t; };
const listen = (c, name) => { const got = []; c.on(name, (ev) => got.push(ev)); return got; };
/** 満ちた主人公から、少し吸う */
const drain = (c, o = {}) => { c.hs.level = 3000; c.hs.exp = 0; return c.drainHeroExp(0.05, o).lost; };

assert.deepEqual([mulText(2), mulText(2.5), expText(12340.4)], ['×2', '×2.5', '12,340']);

// ---- 中では ×2・外では増えない。だれに吸われても同じ。我慢は、そのまま ----
{
  const t = room('sweetOnee', { half: 6, w: 41 }), { c } = t;
  awake(t);
  assert.deepEqual([c.domainExpMul(), c.domainReadout()], [1, null], '開いていない');
  const mp0 = c.hs.mp, plain = drain(c), wear = mp0 - c.hs.mp, mp = c.hs.mp;
  assert.ok(plain > 0);
  t.z = c.girlDomainOpen(t.e); t.exp.refresh();
  const took = listen(c, 'domainTook'), popup = listen(c, 'enemyExperience');
  assert.equal(c.domainExpMul(), G.power);
  const lost = drain(c);
  assert.ok(Math.abs(lost / plain - G.power) < 0.05, `×${G.power} に増える：${plain} → ${lost}`);
  assert.equal(mp - c.hs.mp, wear, '我慢の減りは、外と同じ');
  assert.equal(took.length, 1);
  assert.equal(took[0].n, Math.round(lost * (1 - 1 / G.power)), '増えた分だけを数える');
  assert.equal(t.z.took, took[0].total);
  // その子でない子に吸われても、同じ
  const other = t.exp.spawnEnemy('peachGal', t.z.cx, t.z.cy + 2, 30);
  c.gainDrainExperience?.(other, 100);
  assert.ok(popup.every((ev) => ev.room >= 1));
  // 決まった量（レベルをそのまま渡す など）は、増やさない
  assert.equal(drain(c, { exact: 1000 }), 1000);
  assert.equal(took.length, 1);
  // 主人公だけが外へ：増えない。その子だけが外へ：増えない（札には ×1）
  const { cx, cy } = t.z;
  t.hero.moveTo(cx - 10, t.cx); t.exp.refresh();
  assert.deepEqual([c.domainExpMul(), c.domainReadout()], [1, null]);
  t.hero.moveTo(cx - 1, cy); t.e.moveTo(cx + 5, cy); t.exp.refresh();
  assert.equal(c.domainExpMul(), 1);
  assert.equal(c.domainReadout().mul, 1);
  // 消えるとき：余分に吸われた分を、まとめて見せる
  t.e.moveTo(cx + 1, cy); t.exp.refresh();
  const fx = listen(c, 'fx');
  t.z.ending = true; t.z.why = 'left'; c.girlDomainClose(t.z);
  assert.ok(fx.some((f) => f.type === 'callout' && f.text.includes(expText(t.z.took))), 'まとめの数');
}

// ---- 一度に吸われる上限も、いっしょに増える（たくさん吸う技でも、×2 が消えない） ----
{
  const t = room('sweetOnee', { half: 6, w: 41 }), { c } = t;
  awake(t);
  const many = () => { c.hs.level = 3000; c.hs.exp = 0; return c.drainHeroExp(5000).lost; };
  const a = many();
  c.girlDomainOpen(t.e); t.exp.refresh();
  const b = many();
  assert.ok(b / a > G.power * 0.9, `上限に当たっても、増える：${a} → ${b}`);
}

// ---- 賽の目は、出た目が倍率になる。集まる子は、入ってくるほど増える（上限まで） ----
{
  const d = open('casinoBunny');
  assert.equal(d.c.domainReadout().mul, d.z.dice.mul);
  assert.equal(d.c.domainReadout().dice, d.z.dice.k + 1);
  assert.equal(d.c.domainReadout().rows.length, 0, '賽の目は、倍率の所に出る');
  const p = open('princess'), W = T.crowd, base = p.c.domainMul(p.z);
  for (let i = 0; i < W.max + 2; i++) {
    p.exp.spawnEnemy('peachGal', p.z.cx - 3 + i, p.z.cy + 3, 10); p.exp.refresh();
    assert.equal(p.c.domainMul(p.z), base + W.add * Math.min(W.max, i + 1));
  }
  const fired = listen(p.c, 'domainFire');
  p.exp.turnCount += 1; p.c.girlDomainTurn(p.e, true);
  assert.ok(fired.some((f) => f.trait === 'crowd'), '人数が増えたことを知らせる');
}

// ---- 効き目が働くたびに、知らせる ----
{
  const on = (id, act) => { const t = open(id), got = listen(t.c, 'domainFire'); act(t); return got.map((g) => g.trait); };
  assert.ok(on('loveBunny', (t) => { t.e.hp = 1; t.c.girlDomainTurn(t.e, true); }).includes('mend'), '傷がふさがる');
  assert.ok(on('pinkBreathImp', (t) => { t.exp.turnCount += 1; t.c.girlDomainTurn(t.e, true); }).includes('heat'), '濃くなる');
  assert.ok(on('dragonMiko', (t) => { t.c.spills().push({ x: t.z.cx, y: t.z.cy, kind: 'exp', amount: 5, born: 0, seed: 1 }); t.c.girlDomainTurn(t.e, true); }).includes('gather'), 'こぼれを集める');
  assert.ok(on('hipOnee', (t) => t.c.domainHurt(t.e)).includes('guard'), '守られている');
  assert.ok(on('sweetOnee', (t) => { t.c.bound = { binders: [{ unit: t.e }] }; t.c.domainCaught(); t.c.bound = null; }).includes('hold'), 'ほどきにくい');
  assert.ok(on('jitoMaid', (t) => t.c.domainNoDodge(t.e)).includes('sure'), 'よけられない');
  // 飛んでくる弾も、着くまで曲がる
  const s = open('kissBunny'), shot = { owner: s.e.id }, got = listen(s.c, 'domainFire');
  assert.equal(s.c.shotNoDodge(shot), s.z); s.c.shotNoDodge(shot);
  assert.equal(got.length, 1, '知らせるのは、1 つの弾で 1 回');
  assert.equal(open('peachGal').c.shotNoDodge({ owner: -1 }), null);
}

// ---- 札に出す言葉：どの効き目にもある・短い ----
for (const [id, tr] of Object.entries(DOMAIN_TRAITS)) {
  assert.ok(tr.row && [...tr.row].length <= 9, `${id}：札の言葉は 9 文字まで（${tr.row}）`);
  if (tr.val) { const v = tr.val({ ...(T[id] ?? {}) }, { r: 4 }); assert.ok(v && !/undefined|NaN/.test(v), `${id}：右の数（${v}）`); }
}

// ---- 札：すべりこむ → 数え上がる → 働いた行が光って、消える → 消えた蜜室のまとめを見せて、片づく ----
{
  const calls = { text: [] };
  const g = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 40 }) : k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'fillText' ? (s) => calls.text.push(s) : k === 'globalAlpha' ? 1 : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const t = open('sweetOnee'), { c, z } = t, plate = new DomainPlate();
  const tick = (sec) => { for (let i = 0; i < sec * 60; i++) plate.update(1 / 60, c.domainReadout()); calls.text.length = 0; plate.draw(g, 1264, 200); return calls.text.join('｜'); };
  plate.draw(g, 1264, 200);
  assert.equal(calls.text.length, 0, '蜜室が無ければ、何も出ない');
  let s = tick(0.5);
  for (const w of [z.name, '吸われる経験値', '×2', ...z.traits.map((x) => DOMAIN_TRAITS[x].row)]) assert.ok(s.includes(w), `札に「${w}」がある：${s}`);
  assert.ok(!s.includes('蜜室のぶん'), 'まだ吸われていないあいだは、数を出さない');
  const h0 = plate.height;
  drain(c); plate.took(z);
  s = tick(2);
  assert.ok(s.includes(`+${expText(z.took)}`), `数え上がる：${s}`);
  assert.ok(plate.height > h0);
  plate.fire(z, 'mend'); assert.equal(plate.s.glow.mend, 1);
  tick(2); assert.equal(plate.s.glow.mend, undefined, '光は、すぐに引く');
  plate.fire({}, 'mend'); assert.equal(plate.s.glow.mend, undefined, 'ほかの蜜室の知らせは、混ざらない');
  z.ending = true; c.girlDomainClose(z);
  s = tick(1); assert.ok(s.includes(expText(z.took)), '消えたあとも、まとめを見せる');
  tick(4); assert.equal(plate.s, null, '片づく');
  // 吸われないまま出たら、すぐ片づく
  const u = open('sweetOnee'), q = new DomainPlate();
  for (let i = 0; i < 30; i++) q.update(1 / 60, u.c.domainReadout());
  for (let i = 0; i < 40; i++) q.update(1 / 60, null);
  assert.equal(q.s, null);
}

// ---- 札は、右上の列（地図・出口の案内・夜まで）の下 ----
{
  const exp = { save: { settings: {}, currentRun: { floor: 1 } }, map: { h: 50 } }, y0 = rightColumnBottom(exp, B);
  assert.ok(y0 >= 40 + 50 * B.explore.minimapScale, '地図の下');
  assert.ok(rightColumnBottom({ ...exp, bossGate: {} }, B) > y0, '出口の案内の下');
  assert.ok(rightColumnBottom({ ...exp, nightLeft: () => 3 }, B) >= 224, '「夜まで」の下');
  assert.ok(rightColumnBottom({ ...exp, save: { settings: { showMinimap: false }, currentRun: { floor: 1 } } }, B) < y0, '地図を消していれば、上へ');
}
console.log('蜜室の効き目：OK');
