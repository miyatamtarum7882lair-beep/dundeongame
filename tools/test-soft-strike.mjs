// File: tools/test-soft-strike.mjs
// 2026-12-15：敵の技の演出の改良。チャームポイントのやわらかさ（ui/softBody.js）・新しい型（data/strikeFx.js）・
//   吸われる流れ（ui/charmStrikeView.js siphon・ui/hudBarFx.js の吸い寄せ）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { softRows, jiggleAt, SOFT } from '../src/ui/softBody.js';
import { strikeFxOf, bindStrikeMotion, STRIKE_MOTIONS } from '../src/data/strikeFx.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { DEFEAT_SKILLS } from '../src/data/defeatSkills.js';
import { CharmStrikeView } from '../src/ui/charmStrikeView.js';
import { climaxMethods } from '../src/battle/combatClimax.js';
import { enemyMethods } from '../src/battle/combatEnemy.js';
import { indirectTypeOf } from '../src/data/indirectSkills.js';
globalThis.Path2D ??= class { };   // ui/fxShapes.js（node では無い）
const { HudBarFx } = await import('../src/ui/hudBarFx.js');

// ---- やわらかさ：行の並び ----
{
  const n = 512;
  const flat = softRows(n, 30, { fu: 0.5, fv: 0.5 });
  assert.ok(flat.length >= 29 && flat.length <= 30);
  for (let i = 1; i < flat.length; i++) assert.ok(flat[i].dy >= flat[i - 1].dy, '行は上から下へ並ぶ');
  assert.ok(Math.abs(flat[0].dy) < 1 && Math.abs(flat.at(-1).dy + flat.at(-1).dh - n) < 1, '何もしなければ、元の大きさ');
for (let i = 1; i < flat.length; i++) assert.equal(flat[i].dy, flat[i - 1].dy + flat[i - 1].dh, '行は、すき間なく・重ならず');
  assert.ok(flat.every((r) => Math.abs(r.dw - n) < 0.01), '何もしなければ、幅もそのまま');
  // 押し当て：当たった所は横へ広がり、縦は縮む
  const sq = softRows(n, 30, { fu: 0.5, fv: 0.5, squash: 1.3 });
  const mid = sq.reduce((m, r) => (r.dw > m.dw ? r : m), sq[0]);
  assert.ok(mid.dw > n * 1.2, `当たった所が横へ広がる（${mid.dw.toFixed(0)}）`);
  assert.ok(mid.dw > sq[0].dw, '当たった所ほど広い');
  const h0 = flat.reduce((m, r) => m + r.dh, 0);
  const h1 = sq.reduce((m, r) => m + r.dh, 0);
  assert.ok(h1 < h0, '平たく潰れる');
  // 搾る：くびれの所だけ細い
  const pi = softRows(n, 30, { fu: 0.5, fv: 0.5, pinch: { v: 0.3, k: 1 } });
  const at = (rows, v) => rows.find((r) => r.sy <= v * n && r.sy + r.sh > v * n);
  assert.ok(at(pi, 0.3).dw < n * 0.9 && at(pi, 0.85).dw > n * 0.99, '搾る：くびれの所だけ細い');
  // ごくっ：ふくらみ
  const sw = softRows(n, 30, { fu: 0.5, fv: 0.5, swell: { v: 0.7, k: 1 } });
  assert.ok(at(sw, 0.7).dw > n * 1.1, 'ごくっ：飲みこんだ所がふくらむ');
  // 遅れ：大きくずれても、行は逆に重ならない・すき間ができない
  const lagged = softRows(n, 30, { fu: 0.5, fv: 0.5, lag: (v) => ({ x: 40 * v, y: -120 * v }) });
  for (let i = 1; i < lagged.length; i++) {
    assert.ok(lagged[i].dy >= lagged[i - 1].dy, '遅れても、上から下へ');
    assert.ok(lagged[i].dy <= lagged[i - 1].dy + lagged[i - 1].dh, 'すき間ができない');
  }
  assert.ok(lagged.at(-1).dx > lagged[0].dx + 30, '根もとから遠い行ほど、遅れてずれる');
  // ぷるん：拍のあと揺れて、だんだん収まる
  const beats = [0];
  const amp = (t0) => Math.max(...Array.from({ length: 20 }, (_, i) => Math.abs(jiggleAt(t0 + i * 0.02, beats))));
  assert.ok(amp(0.05) > 0.5 && amp(1.2) < amp(0.05) * 0.1, 'ぷるん：減衰する');
  assert.equal(jiggleAt(-0.1, beats), 0, '拍の前は揺れない');
  for (const a of ['bust', 'hip', 'foot', 'hand', 'mouth', 'thigh', 'all']) assert.ok(SOFT[a], `部位のやわらかさ：${a}`);
  assert.ok(SOFT.bust.jig > SOFT.hand.jig && SOFT.hip.lag > SOFT.foot.lag, '胸・お尻は、手・足よりやわらかい');
}

// ---- 新しい型：名前・部位で決まる。同じ型ばかりにならない ----
{
  for (const m of ['squish', 'sit', 'tread', 'milk', 'lick', 'bounce']) assert.ok(STRIKE_MOTIONS.includes(m), `型の一覧に ${m}`);
  assert.equal(strikeFxOf('zzz', { name: 'ねっとり舐め', def: { attr: 'mouth' } }).motion, 'lick');
  assert.equal(strikeFxOf('zzz', { name: '投げキッス', def: { attr: 'mouth' } }).motion, 'kiss', '投げキッスは口づけ');
  assert.equal(strikeFxOf('zzz', { name: 'お尻の下', def: { attr: 'hip' } }).motion, 'sit');
  assert.equal(strikeFxOf('zzz', { name: '足裏で押さえる', def: { attr: 'foot' } }).motion, 'tread');
  assert.equal(strikeFxOf('zzz', { name: '搾りきり', def: { attr: 'hand' } }).motion, 'milk');
  assert.equal(strikeFxOf('zzz', { name: 'むにゅっと押しつけ', def: { attr: 'bust' } }).motion, 'squish');
  assert.equal(strikeFxOf('zzz', { name: '弾力', def: { attr: 'bust' } }).motion, 'bounce');
  assert.equal(strikeFxOf('twdLick').motion, 'lick', '耳舐めは、れろぉ');
  // 全部の技で数える：いちばん多い型でも、全体の 2 割まで
  const count = {};
  let n = 0;
  for (const [id, def] of Object.entries(SKILL_DEFS)) {
    const name = DEFEAT_SKILLS[id]?.name ?? SKILL_STAGES[id]?.name ?? '';
    const fxo = strikeFxOf(id, { name, def, nums: B.skills?.[id] ?? {} });
    const m = fxo.motion;
    assert.ok(STRIKE_MOTIONS.includes(m) || fxo.own === m, `${id}：${m}`);   // 技そのものの演出（2026-12-17）は、その型
    count[m] = (count[m] ?? 0) + 1;
    n++;
  }
  const top = Math.max(...Object.values(count));
  assert.ok(top / n <= 0.2, `いちばん多い型が ${(100 * top / n).toFixed(0)}%（${JSON.stringify(count)}）`);
  for (const m of ['squish', 'sit', 'tread', 'lick', 'bounce']) assert.ok(count[m] >= 10, `新しい型「${m}」を使う技が多い（${count[m]}）`);
  // 2026-12-17：搾る（milk）は、名前が「搾る・しごく」の技だけ。手の技を、名前で決まらないときに搾らせない
  assert.ok(count.milk >= 3, `搾る型の技（${count.milk}）`);
  assert.equal(strikeFxOf('zzzHand', { name: '触診', def: { attr: 'hand' } }).motion, 'caress', '名前で決まらない手の技は、なでる');
  assert.equal(strikeFxOf('zzzHand2', { name: '握手会', def: { attr: 'hand' } }).motion, 'caress', '握手は、搾らない');
  assert.equal(strikeFxOf('zzzHand3', { name: '手のしごき', def: { attr: 'hand' } }).motion, 'milk', 'しごくは、搾る');
  assert.equal(strikeFxOf('peachMist').motion, 'whisper', '香りは、吐息のもや');
  assert.equal(strikeFxOf('niShot').own, 'inject', '注射の技は、注射そのものが演出');
  assert.equal(indirectTypeOf('yfClone'), 'clone', '分身の術は、直接は攻めない技の演出（battle/combatIndirect.js）');
  // 拘束の重いリズムでも、新しい型
  assert.equal(bindStrikeMotion('zzz', { name: '胸の揺れ', def: { attr: 'bust' } }), 'squish', '揺れは、むにゅっ');
}

// ---- 押し当ての型の拍の作り（combatEnemy.styleStrike） ----
{
  const styleStrike = enemyMethods.styleStrike;
  {
    const c = { B };
    const sit = styleStrike.call(c, { motion: 'sit', at: [0, 1.2, 2.4], lead: 0.2 });
    assert.equal(sit.style, 'slam', 'ずっしり座る：上から下りる');
    assert.deepEqual(sit.bloom, [2], 'むわっは最後だけ');
    assert.ok(sit.raise > 0.75, '振り下ろしより、ゆっくり');
    const sq = styleStrike.call(c, { motion: 'squish', at: [0, 1, 2], lead: 0.2 });
    assert.equal(sq.style, 'press', 'むにゅっ：拍ごとに沈み込む');
    const tr = styleStrike.call(c, { motion: 'tread', at: [0, 1], lead: 0.2 });
    assert.equal(tr.style, 'press');
  }
  for (const m of ['squish', 'sit', 'tread', 'milk', 'lick', 'bounce']) assert.ok(B.bodyMark.contact[m] > 0, `痕の残りやすさ：${m}`);
  // 拍ごとの粒：新しい型でも、出る
  for (const m of ['squish', 'sit', 'tread', 'milk', 'lick', 'bounce']) {
    const fx = [];
    climaxMethods.strikeBeatSoftFx.call({ fx: (f) => fx.push(f) }, m, { x: 100, y: 100 }, '#ff4fa3', 2, 0);
    assert.ok(fx.length >= 1, `拍ごとの粒：${m}`);
    assert.ok(!fx.some((f) => f.type === 'shake' || f.type === 'flash'), `揺れ・閃光は使わない：${m}`);
  }
}

// ---- 吸われる流れ：我慢のしずくが、チャームポイントへ吸い寄せられる ----
{
  const rnd = Math.random;
  Math.random = () => 0.5;   // しずくの散らばりを決まった値に（たまに落ちないように）
  const h = new HudBarFx();
  const drops = [];
  h.onDrop = (k, from, rel) => drops.push({ k, from, rel });
  h.pullTo = () => ({ x: 640, y: 380 });
  const hero = { hp: 100, maxHp: 100, mp: 100, maxMp: 100 };
  h.update(0.016, hero);
  hero.mp = 90;
  h.update(0.016, hero);
  assert.equal(drops.length, 1);
  assert.equal(drops[0].k, 'mp');
  assert.ok(Math.abs(drops[0].rel - 0.1) < 1e-9);
  const chips = h.s.mp.chips;
  assert.ok(chips.length > 0 && chips.every((c) => c.pull), 'しずくは吸い寄せられる');
  const dist = () => h.s.mp.chips.reduce((m, c) => m + Math.hypot(c.x - 640, c.y - 380), 0) / h.s.mp.chips.length;
  const d0 = dist();
  for (let i = 0; i < 36; i++) h.update(0.016, hero);
  assert.ok(h.s.mp.chips.length > 0 && dist() < d0 * 0.75, 'チャームポイントへ運ばれていく');
  // 吸い寄せる先が無ければ、いつものようにこぼれる
  const h2 = new HudBarFx();
  const hero2 = { hp: 100, maxHp: 100, mp: 100, maxMp: 100 };
  h2.update(0.016, hero2);
  hero2.mp = 80;
  h2.update(0.016, hero2);
  assert.ok(h2.s.mp.chips.every((c) => !c.pull));
  Math.random = rnd;
}
{
  const v = new CharmStrikeView({ loadPortrait: async () => null, getPoints: () => [], charmCfg: {} });
  assert.equal(v.siphon('mp', 0.5, { x: 10, y: 10 }), false, '絵が出ていなければ、流れは出ない');
  assert.equal(v.drainPoint(), null);
  v.active = { id: 1, canvas: {}, t: 0, total: 3, focusScr: { x: 600, y: 300 }, gulps: [] };
  assert.equal(v.siphon('mp', 0.5, { x: 10, y: 10 }), true);
  assert.equal(v.siphon('mp', 0.5, { x: 10, y: 10 }), true, '続けて来たら、まとめる');
  assert.equal(v.streams.length, 1);
  assert.ok(v.streams[0].k > 0.5);
  assert.equal(v.siphon('exp', 0.2, { x: 40, y: 300 }), true);
  assert.equal(v.streams.length, 2, '経験値は別の流れ');
  assert.deepEqual(v.drainPoint(), { x: 600, y: 300 });
  assert.ok(v.active.total > 0.8, '飲みこむまでは、絵を残す');
  v.update(5);
  assert.equal(v.active, null);
  v.update(0.1);
  assert.equal(v.streams.length, 0, '絵が消えたら、流れも消える');
}
{
  // 続けて吸われても（耳舐めの魔法：0.5 秒ごとに我慢が減る）、絵は出しっぱなしにならない（2026-12-15）
  const v = new CharmStrikeView({ loadPortrait: async () => null, getPoints: () => [], charmCfg: {} });
  v.active = { id: 1, canvas: {}, t: 0, total: 2, baseTotal: 2, focusScr: { x: 600, y: 300 }, gulps: [] };
  let alive = 0;
  for (let i = 0; i < 40 && v.active; i++) { v.siphon('mp', 0.3, { x: 10, y: 10 }); v.update(0.5); alive += 0.5; }
  assert.equal(v.active, null, '20 秒吸われ続けても、絵は消える');
  assert.ok(alive <= 4.5, `絵が残ったのは ${alive} 秒`);
}
console.log('soft-strike: ok');
