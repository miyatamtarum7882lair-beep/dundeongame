// File: tools/test-hero-blade.mjs
// 2026-12-31：主人公の刃（battle/heroBlade.js・ui/fx/blade.js・data/bladeLooks.js）
//   ・腕が出た瞬間に刃が走り、当たる時刻に、数字・のけぞり・音・ヒットストップがそろう（前は、腕が出る前に当たっていた）
//   ・続けて振ると、向きが入れ替わる。連撃の最後の一撃は大きい
//   ・刃の絵：当たる時刻には、いちばん大きい形。そのあと、減っていくだけで、点滅しない。透かさない
//   ・槍は、どの向きでも、打ち出したこぶしを通る（2027-01-02。主人公の絵を描き直したら、ここで見つかる）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import { plainFloor } from './testFixtures.mjs';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { bladeAt, bladeItems, bladeLife, bladePixels } from '../src/ui/fx/blade.js';
import { BLADE_COLORS, BLADE_SHAPES, PIERCE } from '../src/data/bladeLooks.js';
import { fxLayerOf } from '../src/ui/battleFx.js';
import { recoilWait } from '../src/ui/recoil.js';

const S = B.heroSwing, near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m}：${a} / ${b}`);
const save = createDefaultSave();
save.currentRun.stageId = 'dungeon';
Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
const exp = new Exploration(B, save);
exp.startFloor(1);
plainFloor(exp);
exp.units = exp.units.filter((u) => u.kind === 'hero');
const c = exp.combat, { hero } = exp;
{ // まわりを平らな床に：始まりのすぐ東が壁や水の種では、となりに置いた子に、突きが届かなかった
  const m = exp.map;
  m.columns = null; m.posts = null;
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) if (Math.max(Math.abs(x - hero.tx), Math.abs(y - hero.ty)) <= 8) { const i = y * m.w + x; m.tiles[i] = TILE.FLOOR; m.deco[i] = DECO.NONE; if (m.height) m.height[i] = 0; }
}
const girl = exp.spawnEnemy('fallenSister', hero.tx + 1, hero.ty, 30);
Object.assign(girl, { tx: hero.tx + 1, ty: hero.ty });
hero.setDir(1, 0);
const got = [], emit = c.emit.bind(c);
c.emit = (n, p) => { got.push([n, p]); return emit(n, p); };
const rnd = Math.random;
/** 叩いて、出た知らせを返す */
const act = (weapon, fn) => {
  c.hs.weapon = weapon; girl.hp = girl.maxHp = 1e7; c.beat = 0; got.length = 0;
  Math.random = () => 0.5;
  try { fn(); } finally { Math.random = rnd; }
  const fx = got.filter(([n]) => n === 'fx').map(([, p]) => p);
  return { fx, blades: fx.filter((e) => e.type === 'blade'), anim: got.filter(([n, p]) => n === 'anim' && p.unit === hero).map(([, p]) => p), of: (n, f = () => true) => got.filter(([k, p]) => k === n && f(p)).map(([, p]) => p) };
};

// ---- そろう ----
for (const weapon of ['sword', 'spear', 'fist', 'bow', 'staff']) {
  const r = act(weapon, () => c.heroAttack(girl, { noTouch: true }));
  const hit = weapon === 'bow' || weapon === 'staff' ? S.shot : S.hit;
  near(r.anim[0].swing, S.wind, `${weapon}：腕が出る秒`);
  near(r.of('anim', (p) => p.unit === girl && p.tag === 'hit')[0].delay, hit, `${weapon}：のけぞり`);
  near(r.of('hitStop')[0].delay, hit, `${weapon}：時間が止まる`);
  near(r.of('hitSquash')[0].delay, hit, `${weapon}：弾む`);
  near(r.of('se', (p) => p.id === 'hitBody')[0].delay, hit, `${weapon}：当たりの音`);
  near(r.fx.find((e) => e.type === 'damage').delay, hit, `${weapon}：数字`);
  assert.equal(r.blades.length, weapon === 'sword' || weapon === 'spear' ? 1 : 0, `${weapon}：刃`);
  if (r.blades.length) { near(r.blades[0].delay, S.wind, '刃は、腕が出る瞬間に走りはじめる'); assert.equal(r.blades[0].shape, weapon === 'spear' ? 'pierce' : 'cut'); }
  assert.ok(!r.fx.some((e) => e.type === 'slash'), '前の、薄い弧は出さない');
}
assert.ok(S.wind + B.render.blade.sweep <= S.hit, '当たる時刻には、刃が走り切っている');
assert.ok(S.hit < B.explore.combatSec && S.wind + S.dash < B.explore.combatSec, '主人公の番のうちに振る');

// ---- 連撃：向きが入れ替わり、最後が大きい ----
{
  const flips = [];
  for (const [chain, combo] of [[0, true], [1, true], [2, false]]) {
    const r = act('sword', () => { c.comboChain = chain; c.bladeGather(); c.heroAttack(girl, { noTouch: true }); c.bladeRelease(chain > 0 && !combo); });
    assert.equal(r.blades.length, 1);
    flips.push(r.blades[0].flip);
    assert.equal(r.blades[0].shape, combo ? 'cut' : 'great', '最後の一撃だけ、大きい');
  }
  assert.deepEqual(flips, [true, false, true], '下から・上から・下から');
  const one = act('sword', () => { c.comboChain = 0; c.heroAttackDir(1, 0); });
  assert.equal(one.blades.length, 1, '1 回の攻撃でも、刃は出る');
  assert.equal(c.bladeHold, null, 'ためたままにしない');
  const none = act('sword', () => { girl.tx += 5; c.heroAttackDir(1, 0); girl.tx -= 5; });
  assert.equal(none.blades.length, 0);
  assert.equal(c.bladeHold, null, '誰もいなくても、ためたままにしない');
  assert.equal(act('sword', () => c.heroSwing(1, 0)).blades.length, 1, '空振りでも、刃は見える');
}

// ---- スキル ----
{
  const run = save.currentRun;
  for (const [id, weapon, shape] of [['lunge', 'sword', 'great'], ['whirl', 'sword', 'whirl'], ['thrust', 'spear', 'pierce'], ['sweep', 'spear', 'wide']]) {
    run.runSkills = { [id]: 1 }; c.hs.mana = c.hs.maxMana; c.hs.weapon = weapon;
    const at = [hero.tx, hero.ty];
    Object.assign(girl, { tx: at[0] + 1, ty: at[1] });   // 前の技で押された子を、となりに戻す（押された先で、当たらなくなる種があった）
    const r = act(weapon, () => { hero.setDir(1, 0); c.heroSkill(id); });
    assert.deepEqual(r.blades.map((e) => e.shape), [shape], `${id}：刃は 1 つ`);
    const hit = r.of('hitStop')[0];
    if (hit) near(hit.delay - r.blades[0].delay, S.hit - S.wind, `${id}：刃が走り切るころに当たる`);
    near(r.anim[0].swing, r.blades[0].delay, `${id}：腕と刃`);
    [hero.tx, hero.ty] = at;
  }
}

// ---- 構えの絵を、短く切り上げる ----
{
  const v = new SpriteActor({ id: 'x', name: 'x', x: 0, y: 0, speed: 0, color: '#fff' });
  Object.defineProperty(v, 'sheet', { value: { meta: { tags: { attack_side: { from: 4, to: 5, fps: 8 } } } } });
  v.play('attack_side', { once: true, swing: 0.07 });
  v.play('attack_side', { once: true, swing: 0.27 });
  near(v.action.swing, 0.07, '何人もに当たるときも、はじめの 1 振りの秒で');
  v.update(0.05);
  v.play('attack_side', { once: true, swing: 0.1 });
  near(v.action.elapsed, 0, 'つぎの一撃は、構えから');
  v.play('attack_side', { once: true });
  assert.equal(v.action.swing, null, '秒を決めない攻撃（女の子・仲間）は、前のまま');
}

// ---- 叩かれた子の反撃は、のけぞりのあとに ----
{
  const v = {};
  near(recoilWait(v, 10, { tag: 'attack_side' }), 0, '叩かれていなければ、すぐ');
  near(recoilWait(v, 10, { tag: 'hit', delay: S.hit }), S.hit, 'のけぞりは、当たる時刻');
  near(recoilWait(v, 10, { tag: 'attack_side' }), S.hit + S.recoil, '攻撃の姿は、のけぞってから');
  near(recoilWait(v, 10, { tag: 'bind_side' }), S.hit + S.recoil, '抱きつこうとする姿も');
  near(recoilWait(v, 10.1, { tag: 'stop' }), S.hit + S.recoil - 0.1, 'やめるのは、始まったあとに');
  near(recoilWait(v, 10, { tag: 'down' }), 0, '倒れる姿は、待たせない');
  near(recoilWait(v, 10, { tag: 'attack_side', delay: 0.5 }), 0.5, 'もともと遅いものは、そのまま');
  near(recoilWait(v, 11, { tag: 'attack_side' }), 0, '次の番は、すぐ');
  recoilWait(v, 15, { tag: 'hit', delay: S.shot });
  near(recoilWait(v, 15, { tag: 'attack_side' }), 0, '弓と杖は、反撃のほうが先に届く');
  recoilWait(v, 17, { tag: 'hit', delay: S.hit + S.dash });
  near(recoilWait(v, 17, { tag: 'attack_side' }), S.hit + S.dash + S.recoil, '踏み込み斬り');
  recoilWait(v, 20, { tag: 'hit', delay: 0.6 });
  near(recoilWait(v, 20, { tag: 'attack_side' }), 0, 'ずっとあとに当たるときは、待たない');
}

// ---- 絵 ----
const count = (px) => px.reduce((n, v) => n + (v > 0 && v < 5 ? 1 : 0), 0);
const faces = ['side', 'up', 'down'], T = B.render.blade, steps = Math.round(bladeLife() * T.fps);
for (const shape of [...Object.keys(BLADE_SHAPES), 'pierce']) for (const face of shape === 'pierce' ? ['side'] : faces) for (const flip of [false, true]) {
  const spec = { shape, face, flip, len: 90 }, at = (sec) => bladePixels(spec, bladeAt(sec));
  const full = at(S.hit - S.wind), sum = count(full.px), tag = `${shape} ${face}`;
  assert.equal(bladeAt(S.hit - S.wind).head, 1, '当たる時刻には、刃先まで');
  assert.ok(sum > (shape === 'pierce' ? 300 : 1200), `${tag}：はっきり見える太さ（${sum}）`);
  assert.ok(count(at(0).px) < sum && count(at(0).px) > 0, `${tag}：はじめは短い`);
  for (let i = 0; i < full.px.length; i++) if (full.px[i]) { const x = i % full.w, y = (i / full.w) | 0; assert.ok(x > 0 && y > 0 && x < full.w - 1 && y < full.h - 1, `${tag}：絵のふちで切れない`); }
  let was = Infinity;
  for (let i = 1; i <= steps; i++) { const n = count(at(i / T.fps).px); assert.ok(n <= was, `${tag}：減っていくだけ（${was} → ${n}）`); was = n; }
  assert.ok(count(at((steps - 1) / T.fps).px) < sum * 0.12, `${tag}：消えるころには、ほとんど残っていない`);
}
for (const [id, list] of Object.entries(BLADE_COLORS)) { assert.equal(list.length, 5, id); for (const x of list) assert.match(x, /^#[0-9a-f]{6}$/); }

// ---- 体の前と、うしろ ----
{
  const view = { toScreen: (x, y) => ({ x, y }), scaleAt: () => 1 }, make = (shape, dx, dy) => bladeItems({ shape, dx, dy, look: 'sword', size: 1, flip: false, from: { x: 0, y: 0 }, x: dx * 64, y: dy * 40 }, view);
  assert.deepEqual(make('cut', 0, -1).map(fxLayerOf), ['over'], '奥へ振る刃は、体のうしろ');
  assert.deepEqual(make('cut', 0, 1).map(fxLayerOf), ['hit']);
  assert.deepEqual(make('whirl', 1, 0).map(fxLayerOf), ['over', 'hit'], '回る刃は、奥の半分だけ、体のうしろ');
  assert.deepEqual(make('cut', -1, 0).map((i) => [i.mirror, i.cx < 0]), [[true, true]], '左へ');
  const [up] = make('pierce', 0, -1), [side] = make('pierce', 1, 0), [down] = make('pierce', 0, 1);
  assert.ok(Math.abs(up.spec.tilt + 90) <= 30 && Math.abs(down.spec.tilt - 90) <= 30, '奥へは上、手前へは下（ねらいへ、少しだけ傾く）');
  assert.ok(side.spec.tilt === 0 && side.spec.len > 48);
  // 槍は、打ち出したこぶしを通る：絵の、こぶしのまん中を測って比べる（1 ドット = 0.5・体のまん中は、足の裏から 44。刃は体の高さの大きさで描くので、絵より 1 割ほど小さい）
  //   fist は当たりのコマ、pull は腕が出はじめるコマ（間のコマがあるシートだけ）。前は、肌の点があるかだけを見ていたので、こぶしが 4〜11 画素ずれても通った
  const sheet = JSON.parse(fs.readFileSync('public/assets/sprites/hero.a.json', 'utf8')), { data, info } = await sharp('public/assets/sprites/hero.a.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const way of ['side', 'up', 'down']) {
    const more = sheet.tags[`attack_${way}_more`], n = more?.at ? more.from + more.at.indexOf(S.hit) - 1 : sheet.tags[`attack_${way}`].to, cols = info.width / sheet.frameW;
    const [fx, fy] = PIERCE[way].fist, { pull } = PIERCE[way];
    /** コマ f の (x, y) のそばにある、肌の色のかたまりのまん中（指の線で切れているので、2 画素までの切れ目はつなぐ） */
    const fistAt = (f, x, y) => {
      const ox = (f % cols) * sheet.frameW, oy = Math.floor(f / cols) * sheet.frameH, seen = new Set(), q = [], got = [];
      const skin = (i, j) => { if (i < 0 || j < 0 || i >= sheet.frameW || j >= sheet.frameH) return false; const [r, g, b, a] = data.subarray(((oy + j) * info.width + ox + i) * 4); return a > 128 && r > 205 && g > 140 && b > 105 && r > b + 25; };
      const push = (i, j) => { const k = j * sheet.frameW + i; if (!seen.has(k) && skin(i, j)) { seen.add(k); q.push([i, j]); } };
      for (let d = 0; d <= 8 && !q.length; d++) for (let j = -d; j <= d; j++) for (let i = -d; i <= d; i++) if (!q.length) push(Math.round(x) + i, Math.round(y) + j);
      while (q.length) { const [i, j] = q.pop(); got.push([i, j]); for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) push(i + u, j + v); }
      return got.length >= 40 ? [0, 1].map((k) => got.reduce((s, p) => s + p[k], 0) / got.length) : null;
    };
    for (const [what, f, [u, v], most] of [['当たり', n, [fx, fy], 4], ...(more?.at ? [['腕が出るとき', more.from + more.at.indexOf(S.wind) - 1, [fx + pull[0], fy + pull[1]], 6]] : [])]) {
      const x = 80 + (u * 2) / 1.1, y = 191 - 88 + (v * 2) / 1.1, c = fistAt(f, x, y);
      assert.ok(c && Math.hypot(c[0] - x, c[1] - y) <= most, `槍（${way}）・${what}：こぶしの場所が、絵と合わない（表 ${Math.round(x)}, ${Math.round(y)}・絵 ${c?.map(Math.round)}。コマ ${f}。data/bladeLooks.js の PIERCE）`);
    }
    for (const [dx, dy] of way === 'side' ? [[1, 0], [-1, 0], [1, 1], [1, -1]] : way === 'up' ? [[0, -1]] : [[0, 1]]) {
      const [it] = make('pierce', dx, dy), a = it.spec.tilt * Math.PI / 180, u = fx - it.shift[0], v = fy - it.shift[1];
      assert.ok(Math.abs(u * Math.sin(a) - v * Math.cos(a)) < 1 && u * Math.cos(a) + v * Math.sin(a) >= -0.01 && Math.hypot(u, v) < it.spec.len * 0.5, `槍（${dx}, ${dy}）：こぶしを通る`);
    }
  }
}
console.log('主人公の刃：当たる時刻・連撃の向き・形・槍がこぶしから出ること OK');
