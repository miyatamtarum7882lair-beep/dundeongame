// File: tools/test-girl-appear.mjs
// 2026-12-17：女の子が、いきなり現れた（battle/combatAppear.js）・胸のゆさゆさ（yusa）・濃さの管の頭の形
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { spawnFoxClone } from '../src/battle/girls/stage4/foxClones.js';
import { strikeFxOf, STRIKE_MOTIONS } from '../src/data/strikeFx.js';
import { tubeBulge, tubeHalfAt } from '../src/ui/densityGauge.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { ENTERS, entersOf, mapLookOf } from '../src/data/entrances.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const fx = [];
  const se = [];
  const fx0 = c.fx.bind(c);
  c.fx = (e) => { fx.push(e); return fx0(e); };
  c.on('se', (e) => se.push(e.id));
  return { exp, c, fx, se };
}
const near = (exp) => {
  const h = exp.hero;
  for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1]]) if (exp.map.isWalkable(h.tx + dx, h.ty + dy) && !exp.unitAt(h.tx + dx, h.ty + dy)) return { x: h.tx + dx, y: h.ty + dy };
  return null;
};

// 階の始まり（同じターン）に置かれた子には、出さない
{
  const { exp } = setup();
  const at = near(exp);
  const u = exp.spawnEnemy('bustFox', at.x, at.y, 10);
  assert.equal(u.appearFx ?? null, null, '階の始まりの子は、そのまま');
}
// 階の途中で出てきた子：そのマップにある物から（2026-12-28。data/entrances.js）
{
  const { exp, fx, se } = setup();
  exp.turnCount += 3;
  exp.refresh?.();
  const at = near(exp);
  const u = exp.spawnEnemy('bustFox', at.x, at.y, 10);
  assert.ok(u.appearFx, '出てくる途中の印');
  await Promise.resolve();
  assert.ok(exp.map.isVisible(u.tx, u.ty), "近くの子は見えている");
  {
    const kind = u.appearFx.kind;
    assert.ok(kind === 'leap' || entersOf('mansion', mapLookOf(exp.map)).includes(kind), `そのマップの出かた（${kind}）`);
    assert.ok(kind === 'leap' || se.includes(ENTERS[kind].se[0][0]), '出かたの音');
    assert.ok(!fx.some((e) => e.type === 'glyph'), 'わけのない子に、召喚の魔法陣は出さない');
    assert.ok(fx.some((e) => e.type === 'callout' && e.text.includes(u.name)), '名前の札');
    // 召喚された子：魔法陣と光の柱（2 秒）
    se.length = 0; fx.length = 0;
    const at2 = near(exp);
    const s = exp.spawnEnemy('bustFox', at2.x, at2.y, 10);
    s.summoned = true;
    await Promise.resolve();
    assert.equal(s.appearFx.kind, 'magic');
    assert.ok(s.appearFx.dur >= 1.8 && s.appearFx.dur <= 2.4, '約 2 秒かけて現れる');
    assert.ok(se.includes('girlAppear') && fx.some((e) => e.type === 'glyph'), '召喚の音と、床の魔法陣');
  }
  // 分身：「分身♡」
  se.length = 0; fx.length = 0;
  const cl = spawnFoxClone(exp.combat, u, { max: 4 });
  await Promise.resolve();
  if (cl && exp.map.isVisible(cl.tx, cl.ty)) {
    assert.ok(fx.some((e) => e.type === 'callout' && e.text === '分身♡'), '分身の札');
    // 2026-12-17：分身は、魔法陣と光の柱ではなく、本体から残像を引いて分かれ出る
    assert.equal(cl.appearFx?.kind, 'split', '分身は、本体から分かれ出る');
    assert.deepEqual(cl.appearFx.from, { x: u.tx, y: u.ty }, '本体の足もとから');
    assert.ok(cl.appearFx.dur < 1.2, '分かれ出るのは、すばやく');
    assert.ok(se.includes('cloneSplit'), '分身の音');
    assert.ok(!fx.some((e) => e.type === 'glyph'), '分身に、魔法陣は出さない');
  }
}
assert.ok(SE_TABLE.girlAppear, '登場の音が、表にある');
for (const id of ['cloneSplit', 'chainTug', 'whipLash']) assert.ok(SE_TABLE[id], `${id} が、表にある`);

// 胸の技：左右のゆさゆさ
{
  assert.ok(STRIKE_MOTIONS.includes('yusa'));
  assert.equal(strikeFxOf('zzz', { name: 'ゆさゆさ誘惑', def: { attr: 'bust' } }).motion, 'yusa');
}

// 濃さの管：太くなっても、頭のふくらみの形（太さとの比）は変わらない
{
  const shape = (w, h) => {
    const b = tubeBulge(w);
    // いちばん太い所の高さ（先端からの距離）を、太さで割る
    let best = 0;
    let at = 0;
    for (let y = 0; y < h; y += 0.25) { const hw = tubeHalfAt(0, 0, w, h, b, y); if (hw > best) { best = hw; at = y; } }
    return { ratio: at / w, swell: best / (w / 2) };
  };
  const s1 = shape(30, 170);
  const s10 = shape(30 * Math.pow(10, 0.425), 170 * Math.pow(10, 0.15));
  assert.ok(Math.abs(s1.ratio - s10.ratio) < 0.05, `頭の位置の比（${s1.ratio.toFixed(2)} / ${s10.ratio.toFixed(2)}）`);
  assert.ok(Math.abs(s1.swell - s10.swell) < 0.03, 'ふくらみの比');
}
console.log('girl-appear: ok');
