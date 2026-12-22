// File: tools/test-hit-feel.mjs
// 2026-12-23：攻撃の手ごたえ
//   ・ヒットストップの長さが、ダメージ（相手の最大 HP の何割か）で変わる。順番に当たる 2 人目からは ×1 まで
//   ・当たった子の体が弾む（'hitSquash' → ui/spriteActor.js）：当たった瞬間がいちばんつぶれ、伸びて、0.5 秒で戻る。時計が止まっているあいだは、つぶれたまま
//   ・必殺技の光が、主人公と女の子の体にかからない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SpriteActor } from '../src/ui/spriteActor.js';
import { HERO_ATTACK_SYNTH } from '../src/core/heroAttackSynth.js';

const save = createDefaultSave();
save.currentRun.stageId = 'dungeon';
Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
const exp = new Exploration(B, save);
exp.startFloor(1);
exp.units = exp.units.filter((u) => u.kind === 'hero');
const c = exp.combat;
const { hero } = exp;
const girls = [[1, 0], [-1, 0], [0, 1]].map(([x, y]) => exp.spawnEnemy('fallenSister', hero.tx + x, hero.ty + y, 30)).filter(Boolean);
assert.ok(girls.length === 3, '女の子が 3 人');
const got = [];
const emit = c.emit.bind(c);
c.emit = (n, p) => { got.push([n, p]); return emit(n, p); };
const take = (n) => { const r = got.filter(([k]) => k === n).map(([, p]) => p); got.length = 0; return r; };
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m}：${a} / ${b}`);
const H = B.hitStop, D = H.byDmg;
const e = girls[0];

// ---- 重さ ----
near(c.hitWeight(e, 0), D.min, '0 ダメージ');
near(c.hitWeight(e, e.maxHp * D.full), D.max, 'full 割');
near(c.hitWeight(e, e.maxHp * 9), D.max, 'それ以上は、のびない');
assert.ok(c.hitWeight(e, e.maxHp * 0.3) > c.hitWeight(e, e.maxHp * 0.1));

// ---- スキル：1 人目は重さのとおり・2 人目からは ×1 まで・全員が弾む ----
for (const g of girls) g.hp = g.maxHp = 1000;
c.skillSeq = 0; got.length = 0;
for (const g of girls) c.skillHit(g, 500, 0);
const evs = got.slice();
const stops = evs.filter(([k]) => k === 'hitStop').map(([, p]) => p);
const sq = evs.filter(([k]) => k === 'hitSquash').map(([, p]) => p);
assert.equal(stops.length, 3);
near(stops[0].sec, H.skill * D.max, '1 人目');
near(stops[1].sec, H.skill, '2 人目');
assert.deepEqual(sq.map((s) => s.unit), girls, '3 人とも弾む');
// 順番に当たる音（2026-12-22）：2 人目から。何人目か・重さを、音へ渡す
const chains = evs.filter(([k, p]) => k === 'se' && p.id === 'hitChain').map(([, p]) => p);
assert.deepEqual(chains.map((p) => p.params.n), [1, 2]);
chains.forEach((p, i) => { near(p.params.w, D.max, '重さ'); near(p.delay, stops[i + 1].delay, '当たる時刻に鳴る'); });
sq.forEach((s, i) => { near(s.delay, stops[i].delay, '止まる時刻に弾む'); assert.ok(s.power > 0 && s.power <= B.hitSquash.max); });
c.skillSeq = 0; take('');
c.skillHit(girls[0], 10, 0);
assert.ok(take('hitStop')[0].sec < H.skill, 'かすり傷は短い');
// 必殺技の止めは、変わらない
c.hitStopAt(0, 'finisher');
near(take('hitStop')[0].sec, H.finisher, '必殺技');

// ---- 通常攻撃：当たれば弾む・巻きこみは小さい ----
{
  const r = Math.random; Math.random = () => 0.5;
  try {
    for (const g of girls) { g.hp = g.maxHp = 1e7; }
    take('');
    const res = c.heroAttack(girls[0], { noTouch: true });
    if (!res.dodged && !res.touched && res.dmg > 0) {
      const body = got.find(([k, p]) => k === 'se' && p.id === 'hitBody')?.[1];   // 当たりの音：重さと武器
      assert.ok(body, '当たりの音が鳴る');
      near(body.params.w, c.hitWeight(girls[0], res.dmg), '重さを渡す');
      assert.ok(typeof body.params.weapon === 'string', '武器を渡す');
      assert.equal(take('hitSquash').length, 1);
    }
  } finally { Math.random = r; }
  take('');
  c.hitSquashAt(e, 0, 1); c.hitSquashAt(e, 0, 1, { splash: true }); c.hitSquashAt(e, 0, 1, { big: true }); c.hitSquashAt(e, 0, 99);
  const [n, s, b, m] = take('hitSquash').map((x) => x.power);
  assert.ok(s < n && n < b && m === B.hitSquash.max);
}

// ---- 音：重い一撃ほど、長くて大きい・武器で変わる（2026-12-22） ----
{
  const play = (id, params) => {
    const freqs = [], gains = [];
    const param = (log) => ({ value: 0, setValueAtTime(v) { log?.push(v); }, linearRampToValueAtTime(v) { log?.push(v); }, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
    const node = (f, g) => ({ connect: (x) => x, start() {}, stop() {}, gain: param(g), frequency: param(f), detune: param(), Q: param() });
    const ctx = { currentTime: 0, sampleRate: 8000, createGain: () => node(null, gains), createOscillator: () => node(freqs), createBiquadFilter: () => node(), createBufferSource: () => node() };
    const rig = { ctx, out: node(), t0: 0, rate: 1, noiseBuffer: { duration: 3 }, sources: [], end: 0, params };
    const r = Math.random; Math.random = () => 0.5;
    try { HERO_ATTACK_SYNTH[id](rig); } finally { Math.random = r; }
    return { end: rig.end, sum: gains.reduce((a, b) => a + b, 0), low: Math.min(...freqs), high: Math.max(...freqs), n: rig.sources.length };
  };
  for (const id of ['hitBody', 'critHit', 'killBlow', 'hitChain']) {
    const light = play(id, { w: D.min }), heavy = play(id, { w: D.max });
    assert.ok(heavy.sum > light.sum, `${id}：重いほど大きい`);
    assert.ok(heavy.end >= light.end && heavy.end >= 0.25, `${id}：余韻がある（${heavy.end}）`);
    assert.ok(Number.isFinite(play(id, {}).sum), `${id}：重さが無くても鳴る`);
    assert.ok(heavy.n <= 24, `${id}：部品が多すぎない（${heavy.n}）`);
  }
  assert.ok(play('hitBody', { w: D.max }).low < play('hitBody', { w: D.min }).low, '重いほど低い');
  const kinds = ['sword', 'spear', 'fist', 'bow', 'staff'].map((weapon) => { const p = play('hitBody', { w: 1, weapon }); return `${p.n}/${p.sum.toFixed(4)}/${p.high.toFixed(0)}`; });
  assert.equal(new Set(kinds).size, 5, '武器ごとに違う響き');
}

// ---- 絵：つぶれて、伸びて、戻る ----
{
  const v = new SpriteActor({ id: 'x', name: 'x', x: 0, y: 0, speed: 0, color: '#fff' });
  assert.equal(v.squashNow(), 0);
  v.hitSquash(0.2);
  near(v.squashNow(), 0.2, '当たった瞬間が、いちばん');
  v.update(0);
  near(v.squashNow(), 0.2, '止まっているあいだは、つぶれたまま');
  let min = 0, max = 0;
  for (let t = 0; t < B.hitSquash.sec + 0.05; t += 1 / 60) { v.update(1 / 60); min = Math.min(min, v.squashNow()); max = Math.max(max, v.squashNow()); }
  assert.ok(max < 0.2 && min < -0.02, `いちど伸びる（${min}）`);
  assert.equal(v.squash, null, '終わったら、もとどおり');
  assert.equal(v.squashNow(), 0);
}

// ---- 必殺技の光：体にかからない ----
{
  take('');
  const fx = [];
  const orig = c.fx.bind(c);
  c.fx = (o) => { fx.push(o); return orig(o); };
  c.finFireFx({ color: '#ffd84a', glyph: 'heart' }, girls, 3);
  const beams = fx.filter((f) => f.type === 'beam');
  assert.equal(beams.length, 1 + girls.length);
  const heads = [hero, ...girls].map((u) => c.head(u).y);
  beams.forEach((b, i) => {
    assert.ok(Math.max(b.from.y, b.to.y) < heads[i], '光は、頭より上');
    assert.ok(b.width <= 16 && b.alpha <= 0.6, '細く、うすい');
  });
  for (let i = 2; i < beams.length; i++) assert.ok(beams[i].delay > beams[i - 1].delay, 'ひとりずつ');
}
console.log('test-hit-feel: ok');
