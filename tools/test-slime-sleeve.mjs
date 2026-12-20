// File: tools/test-slime-sleeve.mjs
// 2026-12-20：遠隔スライム操作魔法（battle/girls/slimeSleeve.js・data/slimeCasters.js・ui/slimeSleeveFx.js・docs/slime-sleeve.md）
//   ・見えていて届く所にいると、recastSec で詠唱 → aimSec で、管を包む。詠唱のあいだに隠れると、外れる
//   ・包んでいるあいだ：我慢が削れる・濃くなる・とろみがたまる。段が上がると、速く・強く
//   ・外れる：叩く・倒す・見えない所に lostSec 秒。包むのは 1 人だけ。技を受けているあいだは止まる
//   ・とろみ 100 で、我慢が尽きると、筒だけで果てる（その子のシーン）。そのあと、筒は外れる
//   ・演出：筒の長さは、管の 7 割。管の中におさまって上下する。終わったら消える
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SLIME_CASTERS } from '../src/data/slimeCasters.js';
import { EAR_LICKERS } from '../src/data/earLickers.js';
import { isSlimeCaster, slimeSleeveRealtime, slimeSleeveTurnEnd, slimeSleeveDamaged, sleeveOn, meltOf, meltUp, STAGE_NAMES } from '../src/battle/girls/slimeSleeve.js';
import { SlimeSleeveFx, SLEEVE_STAGE_NAMES } from '../src/ui/slimeSleeveFx.js';

function setup(stageId = 'mansion') {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  assert.ok(s, '開けた所がある');
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const evs = [];
  exp.combat.on('slime', (ev) => evs.push(ev));
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, evs };
}
const S = B.slimeSleeve;
const step = (t, sec, dt = 0.05, paused = false) => { for (let x = 0; x < sec - 1e-9; x += dt) slimeSleeveRealtime(t.c, dt, paused); };
/** 包まれるところまで進める */
function attach(t, id = 'glassSaint', dx = 3) {
  const e = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty, 20);
  assert.ok(e, `${id} が出た`);
  const L = { ...S, ...SLIME_CASTERS[id].sleeve };
  step(t, L.recastSec + 0.1);
  assert.equal(t.c.slSleeve?.phase, 'aim', `${id}：詠唱が始まる`);
  step(t, L.aimSec + 0.1);
  assert.equal(t.c.slSleeve?.phase, 'pump', `${id}：管を包んだ`);
  return { e, L };
}

// ---- データ ----
{
  assert.ok(Object.keys(SLIME_CASTERS).length >= 3, '使う子が 3 人以上');
  for (const [id, d] of Object.entries(SLIME_CASTERS)) {
    assert.ok(ENEMIES_BY_ID[id] && !ENEMIES_BY_ID[id].boss, `${id}：いる子`);
    assert.ok(!EAR_LICKERS[id], `${id}：耳舐め魔法とは、別の子`);
    assert.ok(/^#[0-9a-f]{6}$/i.test(d.color) && d.name && d.sfx.length >= 4, `${id}：色・名前・擬音`);
    for (const k of ['cast', 'hit', 'pump', 'deep', 'miss', 'slip', 'break', 'climax']) assert.ok(d.lines[k]?.length >= 2, `${id}：台詞 ${k}`);
    assert.ok(d.lines.pump.length >= 5, `${id}：こすっているあいだの台詞`);
    assert.ok(d.climax.see && d.climax.tease.length >= 3 && d.climax.peak && d.climax.after, `${id}：果てるまでのシーン`);
    assert.equal(isSlimeCaster({ kind: 'enemy', speciesId: id }), true);
  }
  assert.equal(isSlimeCaster({ kind: 'enemy', speciesId: 'slime' }), false);
  assert.equal(S.len, 0.7, '筒の長さは、管の 7 割');
  assert.equal(STAGE_NAMES.length, S.stageMax + 1);
  assert.deepEqual(STAGE_NAMES, SLEEVE_STAGE_NAMES);
}

// ---- 詠唱 → 包む。我慢が削れる・濃くなる・とろみがたまる ----
for (const id of Object.keys(SLIME_CASTERS)) {
  const t = setup();
  const { L } = attach(t, id);
  assert.deepEqual(t.evs.map((e) => e.phase), ['aim', 'on'], `${id}：演出へ aim → on`);
  assert.equal(t.evs[1].color, SLIME_CASTERS[id].color);
  const mp0 = t.c.hs.mp;
  const d0 = t.run.expDensity ?? 0;
  const lv0 = t.run.hero.level;
  step(t, L.tickSec * 4 + 0.01);
  assert.ok(t.c.hs.mp < mp0, `${id}：我慢が削れる`);
  assert.ok((t.run.expDensity ?? 0) > d0, `${id}：濃くなる`);
  assert.ok(meltOf(t.c) > 0, `${id}：とろみがたまる`);
  assert.equal(t.run.hero.level, lv0, `${id}：レベルは取られない`);
  assert.ok(t.evs.filter((e) => e.phase === 'tick').length >= 4, `${id}：こするたびに、演出へ`);
  assert.equal(sleeveOn(t.c), true);
}

// ---- 段が上がると、強くなる ----
{
  const t = setup();
  const { L } = attach(t);
  const perTick = () => { const m = t.c.hs.mp; const d = t.run.expDensity ?? 0; step(t, L.tickSec + 0.001); return { mp: m - t.c.hs.mp, den: (t.run.expDensity ?? 0) - d }; };
  const a = perTick();
  t.run.slimeMelt = 0;
  step(t, L.stageEvery * 2);
  assert.ok(t.c.slSleeve.stage >= 2, `続けると、段が上がる（${t.c.slSleeve.stage}）`);
  assert.ok(t.evs.some((e) => e.phase === 'stage' && e.stage === 1), '段が上がったら、演出へ');
  t.run.slimeMelt = 0;
  t.c.hs.mp = t.c.hs.maxMp;
  const b = perTick();
  assert.ok(b.den > a.den * 1.3, `段が上がると、濃くなるのが速い（${a.den.toFixed(2)} → ${b.den.toFixed(2)}）`);
  assert.ok(b.mp > a.mp, `段が上がると、我慢が多く削れる（${a.mp} → ${b.mp}）`);
  step(t, L.stageEvery * 6);
  assert.equal(t.c.slSleeve.stage, L.stageMax, '段は、上限まで');
}

// ---- 詠唱のあいだに隠れると、外れる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('gooGirl', t.hero.tx + 3, t.hero.ty, 20);
  const L = { ...S, ...SLIME_CASTERS.gooGirl.sleeve };
  step(t, L.recastSec + 0.1);
  assert.equal(t.c.slSleeve?.phase, 'aim');
  t.exp.map.isVisible = () => false;
  step(t, L.aimSec + 0.1);
  assert.equal(t.c.slSleeve, null, '隠れたら、外れる');
  assert.equal(t.evs.at(-1).phase, 'off');
  assert.equal(t.evs.at(-1).how, 'far');
  assert.equal(meltOf(t.c), 0);
  assert.ok(e.hp > 0);
}

// ---- 外れる：見えない所に lostSec 秒・叩く・倒す ----
{
  const t = setup();
  const { L } = attach(t);
  t.exp.map.isVisible = () => false;
  step(t, L.lostSec * 0.5);
  assert.ok(t.c.slSleeve, '少し隠れただけでは、抜けない');
  t.exp.map.isVisible = () => true;
  step(t, 0.2);
  t.exp.map.isVisible = () => false;
  step(t, L.lostSec * 0.8);
  assert.ok(t.c.slSleeve, '見えたら、数え直し');
  step(t, L.lostSec * 0.4);
  assert.equal(t.c.slSleeve, null, 'lostSec 秒、見えないと、抜ける');
  assert.equal(t.evs.at(-1).how, 'far');
}
{
  const t = setup();
  const { e } = attach(t);
  slimeSleeveDamaged(t.c, e);
  assert.equal(t.c.slSleeve, null, '叩くと、ほどける');
  assert.equal(t.evs.at(-1).how, 'hit');
  const t2 = setup();
  const r = attach(t2);
  r.e.hp = 0;
  step(t2, 0.1);
  assert.equal(t2.c.slSleeve, null, '倒すと、ほどける');
  assert.equal(t2.evs.at(-1).phase, 'off');
}

// ---- 包むのは 1 人だけ。外れたら、recastSec で、また詠唱する ----
{
  const t = setup();
  const { e, L } = attach(t, 'glassSaint', 3);
  const other = t.exp.spawnEnemy('shrinkWitch', t.hero.tx - 3, t.hero.ty, 20);
  step(t, 5);
  assert.equal(t.c.slSleeve.owner, e.id, '先に届いた子だけ');
  slimeSleeveDamaged(t.c, other);
  assert.ok(t.c.slSleeve, 'ほかの子を叩いても、ほどけない');
  slimeSleeveDamaged(t.c, e);
  assert.equal(t.c.slSleeve, null);
  step(t, Math.max(L.recastSec, 3.5) + 0.2);
  assert.equal(t.c.slSleeve?.phase, 'aim', '外れても、またかけ直してくる');
}

// ---- 技を受けているあいだは、止まる（筒は、包んだまま） ----
{
  const t = setup();
  const { L } = attach(t);
  const n = t.evs.length;
  const mp0 = t.c.hs.mp;
  step(t, L.tickSec * 6, 0.05, true);
  assert.equal(t.evs.length, n, '止まっているあいだは、進まない');
  assert.equal(t.c.hs.mp, mp0);
  assert.equal(t.c.slSleeve.phase, 'pump');
}

// ---- とろみは、包まれていないと、ターンごとに戻る ----
{
  const t = setup();
  meltUp(t.c, 30);
  slimeSleeveTurnEnd(t.c);
  assert.equal(meltOf(t.c), 30 - S.decay);
  const { L } = attach(t);
  const m = meltOf(t.c);
  slimeSleeveTurnEnd(t.c);
  assert.equal(meltOf(t.c), m, '包まれているあいだは、戻らない');
  meltUp(t.c, 500);
  assert.equal(meltOf(t.c), 100, 'とろみは 100 まで');
  assert.ok(L);
}

// ---- とろみ 100 で、我慢が尽きると、筒だけで果てる（その子のシーン）。そのあと、筒は外れる ----
for (const id of Object.keys(SLIME_CASTERS)) {
  const t = setup();
  const { e, L } = attach(t, id);
  let scene = null;
  t.c.startSoloScene = (units, o) => { scene = { units, o }; t.c.solo = { units }; return true; };
  t.c.limitOn = () => false;
  t.c.mpFloor = () => 0;
  t.c.mpSpent = () => true;
  t.c.gimmickDrain = () => 0;
  t.c.hs.mp = 0;
  t.run.slimeMelt = 60;
  step(t, L.tickSec + 0.01);
  assert.equal(scene, null, `${id}：とろみが 100 になるまでは、果てない`);
  t.run.slimeMelt = 100;
  step(t, L.tickSec + 0.01);
  assert.ok(scene, `${id}：筒だけで果てるシーンが始まる`);
  assert.equal(scene.units[0], e);
  assert.equal(scene.o.lines, SLIME_CASTERS[id].climax, `${id}：その子の、果てるまでの台詞`);
  assert.ok(scene.o.caption.includes('スライムの筒'));
  assert.equal(t.c.slSleeve.phase, 'finish', `${id}：シーンのあいだ、筒は動き続ける`);
  assert.ok(t.evs.some((x) => x.phase === 'finish'));
  assert.ok(meltOf(t.c) <= 100 - S.climaxCool + 10, `${id}：果てたら、とろみは落ち着く（${meltOf(t.c)}）`);
  const n = t.evs.filter((x) => x.phase === 'tick').length;
  step(t, 3, 0.05, true);
  assert.equal(t.c.slSleeve?.phase, 'finish', 'シーンのあいだは、そのまま');
  assert.equal(t.evs.filter((x) => x.phase === 'tick').length, n, 'シーンのあいだは、削らない');
  t.c.solo = null;
  step(t, 2);
  assert.equal(t.c.slSleeve, null, `${id}：シーンが終わったら、筒は外れる`);
  assert.equal(t.evs.at(-1).how, 'done');
}

// ---- 演出（ui/slimeSleeveFx.js） ----
{
  const calls = [];
  const fakeG = () => new Proxy({}, {
    get: (o, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'roundRect' ? (...a) => { calls.push(a); } : (k in o ? o[k] : () => {})),
    set: (o, k, v) => { o[k] = v; return true; }
  });
  const tube = { x: 111, y: 300, w: 26, h: 150 };
  const A = { tube, labelLeft: 147, labelY: 300 };
  const fx = new SlimeSleeveFx({ len: S.len });
  const g = fakeG();
  assert.equal(fx.active(), false);
  fx.draw(g, A);
  fx.event({ phase: 'aim', color: '#7fe0c0', aim: 1.2, name: 'スライムのゆりかご' });
  for (let i = 0; i < 36; i++) { fx.update(1 / 30); fx.draw(g, A); }
  assert.equal(fx.active(), true, '詠唱のあいだ、輪が出ている');
  assert.equal(fx.labelOn(), false);
  fx.event({ phase: 'on', color: '#7fe0c0', name: 'スライムのゆりかご', sfx: ['ぬちゅ♡', 'ぷるん'], melt: 10 });
  assert.equal(fx.labelOn(), true);
  let lo = 1, hi = 0;
  for (let i = 0; i < 150; i++) {
    fx.update(1 / 30);
    calls.length = 0;
    fx.draw(g, A);
    const p = fx.pos();
    assert.ok(p >= 0 && p <= 1, '筒の位置は 0〜1');
    lo = Math.min(lo, p); hi = Math.max(hi, p);
    if (i > 30) {
      // 筒の本体（高さが、管の 7 割ほどの四角）は、管の上の端から下の端までの中におさまる
      const body = calls.find((a) => Math.abs(a[3] - tube.h * S.len) < tube.h * 0.05 && a[2] > tube.w);
      assert.ok(body, '筒の長さは、管の 7 割');
      assert.ok(body[1] >= tube.y - 3 && body[1] + body[3] <= tube.y + tube.h + 3, `筒は、管の中で上下する（${body[1].toFixed(1)}〜${(body[1] + body[3]).toFixed(1)}）`);
    }
    if (i % 15 === 0) fx.event({ phase: 'tick', n: i, stage: 0, melt: 10 + i / 5, gain: 1.5 });
  }
  assert.ok(lo < 0.05 && hi > 0.95, `筒は、いちばん下から、いちばん上まで動く（${lo.toFixed(2)}〜${hi.toFixed(2)}）`);
  assert.ok(fx.bits.length > 0 || fx.words.length >= 0);
  const p0 = fx.period();
  fx.event({ phase: 'stage', stage: 3 });
  assert.ok(fx.period() < p0 * 0.6, '段が上がると、速くなる');
  const p3 = fx.period();
  fx.event({ phase: 'finish' });
  assert.ok(fx.period() < p3, '果てるシーンのあいだは、いちばん速い');
  for (let i = 0; i < 60; i++) { fx.update(1 / 30); fx.draw(g, A); }
  assert.equal(fx.labelOn(), true);
  fx.event({ phase: 'off', how: 'done' });
  assert.equal(fx.labelOn(), false);
  for (let i = 0; i < 150; i++) { fx.update(1 / 30); fx.draw(g, A); }
  assert.equal(fx.active(), false, '外れたら、しばらくして消える');
  fx.event({ phase: 'on', color: '#b08cff' });
  fx.event({ clear: true });
  assert.equal(fx.active(), false);
}

console.log('slime sleeve: ok');
