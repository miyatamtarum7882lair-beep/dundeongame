// File: tools/test-strike-power.mjs
// 2026-11-21：技の強さの段（強い技ほど、チャームポイントの絵が大きく、演出が派手）と、セクシービームの演出・音
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { SE_TABLE } from '../src/data/seTable.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const ev = { fx: [], se: [], strikes: [] };
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.on('fx', (f) => ev.fx.push(f));
  exp.combat.on('se', (s) => ev.se.push(s));
  exp.combat.on('charmStrike', (o) => ev.strikes.push(o));
  return { exp, c: exp.combat, hero: exp.hero, ev };
}
const CS = B.charmStrike;

// ---- 強さの段 ----
{
  const { c } = setup();
  assert.equal(c.strikePower('nekoPunch'), 0, '通常攻撃：0');
  assert.equal(c.strikePower('nekoLick'), 1, 'ふつうの技：1');
  assert.equal(c.strikePower('succWakarase'), 2, '大技（経験値を吸う）：2');
  assert.equal(c.strikePower('plumpUltWrap'), 3, '最上位技：3');
  assert.equal(c.strikePower('plumpUltSeat'), 4, '中央の技：4');
  assert.equal(c.strikePower('hthHame'), 3, 'イベント限定技：3');
  const size = (id) => c.strikePlan(id).size;
  assert.ok(size('nekoPunch') < size('nekoLick') && size('nekoLick') < size('succWakarase') && size('succWakarase') < size('plumpUltWrap') && size('plumpUltWrap') < size('plumpUltSeat'), '強い技ほど、絵が大きい');
  assert.equal(c.strikePlan('plumpUltSeat').power, 4);
}
// ---- 強い技ほど、演出が派手（揺れ・閃光・ハート） ----
{
  const { exp, c, ev } = setup();
  const e = exp.spawnEnemy('plumpGal', exp.hero.tx + 1, exp.hero.ty, 30);
  const count = (power) => {
    ev.fx.length = 0;
    c.charmStrike(e, 'bust', { beats: 3, power, sound: false });
    return { flash: ev.fx.filter((f) => f.type === 'flash').length, hearts: ev.fx.filter((f) => f.type === 'hearts').length, shake: Math.max(...ev.fx.filter((f) => f.type === 'shake').map((f) => f.power)) };
  };
  const weak = count(0);
  const strong = count(4);
  assert.equal(weak.flash, 0, '弱い技に、閃光は無い');
  assert.ok(strong.flash >= 2 && strong.hearts >= 3, '強い技は、閃光とハート');
  assert.ok(strong.shake > weak.shake, '強い技ほど、揺れが大きい');
  ev.strikes.length = 0;
  c.charmStrike(e, 'bust', { beats: 2, power: 3 });
  assert.equal(ev.strikes[0].power, 3, '画面に、強さの段を渡す');
}

// ---- セクシービーム：撃つと光線と音。近いほど太い ----
assert.ok(SE_TABLE.beamCharge && SE_TABLE.sexyBeam && SE_TABLE.zeroBeamCharge && SE_TABLE.zeroBeam, 'ビームの音');
{
  const { exp, c, hero, ev } = setup();
  const kit = GIRL_KITS.sexyBunny;
  const e = exp.spawnEnemy('sexyBunny', hero.tx + 4, hero.ty, 30);
  const line = (n) => Array.from({ length: n }, (_, i) => ({ x: e.tx - 1 - i, y: e.ty }));
  kit.strikePop.call(c, e, { tiles: line(7), mpRate: 0.1 });
  const far = ev.fx.find((f) => f.type === 'beam');
  assert.ok(far, '光線が出る');
  assert.ok(ev.se.some((s) => s.id === 'sexyBeam'), '撃つ音');
  e.moveTo(hero.tx + 1, hero.ty);
  ev.fx.length = 0;
  kit.strikePop.call(c, e, { tiles: line(7), mpRate: 0.1 });
  const near = ev.fx.find((f) => f.type === 'beam');
  assert.ok(near.width > far.width, '近いほど、太い');
  // 予告：胸元に光が集まる音
  ev.se.length = 0;
  kit.setupCast.call(c, e, 'bunnyBeam', true);
  assert.ok(ev.se.some((s) => s.id === 'beamCharge'), '予告で、光が集まる音');
  // ゼロ距離：溜めの音 → 最後の拍で、大きな光線
  ev.se.length = 0;
  ev.fx.length = 0;
  const perf = { payload: { skillId: 'bunnyZero', strike: c.strikePlan('bunnyZero', false, e) } };
  kit.strikeStart.call(c, e, perf);
  assert.ok(ev.se.some((s) => s.id === 'zeroBeamCharge'), 'ゼロ距離：溜めの音');
  kit.strikeBeat.call(c, e, 0, 2, perf);
  kit.strikeBeat.call(c, e, 1, 2, perf);
  const beams = ev.fx.filter((f) => f.type === 'beam');
  assert.equal(beams.length, 2, '拍ごとに光線');
  assert.ok(beams[1].width > beams[0].width * 1.5, '最後の拍は、大きな光線');
  assert.ok(ev.se.some((s) => s.id === 'zeroBeam'), 'ゼロ距離：弾ける音');
}

// ---- おしりでハメハメ：回を追うごとに、お尻の絵が大きい ----
{
  const { exp, c, hero } = setup();
  const e = exp.spawnEnemy('hipThief', hero.tx + 1, hero.ty, 30);
  e.hthRound = 1;
  const s1 = c.strikePlan('hthHame', false, e).size;
  e.hthRound = 3;
  const s3 = c.strikePlan('hthHame', false, e).size;
  assert.ok(s3 > s1, '3 回目は、もっと大きい');
}

console.log('strike power / sexy beam: ok');
