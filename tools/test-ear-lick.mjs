// File: tools/test-ear-lick.mjs
// 2026-12-02：生意気なネコメイドの遠隔耳舐め魔法（battle/girls/stage4/earLick.js）。リアルタイム。ずっと続き、途切れてもかけ直す
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { weakPct } from '../src/battle/weakness.js';
import { earLickRealtime, lickDeep, isStereo, earLickDamaged, lickBoth } from '../src/battle/girls/stage4/earLick.js';
import { EAR_LICKERS, DUO_STEREO, TWIN_STEREO } from '../src/data/earLickers.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';

const K = GIRL_KITS.brattyMaid;
const L = B.girls.brattyMaid.kit.lick;

function setup(sp = 'brattyMaid') {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const p = exp.freeNear(exp.hero.tx + 3, exp.hero.ty);
  const e = exp.spawnEnemy(sp, p.x, p.y, 20);
  return { exp, c: exp.combat, hero: exp.hero, e, save };
}
const run = (t, sec) => { for (let s = 0; s < sec - 1e-9; s += 0.1) { t.c.director?.update?.(0.1); earLickRealtime(t.c, 0.1, t.c.rangedPaused()); } };   // 演出も進める（止まっているあいだは、魔法も止まる）
const toLick = (t) => run(t, L.recastSec + L.aimSec + 0.3);

assert.ok(charmAttrsOf('brattyMaid').includes('mouth'), 'チャームポイントに口');

// 詠唱 → なめる（彼女のいる側の耳）。時間で切れず、ずっと続く。耳とろけ・耳が弱い
{
  const t = setup();
  run(t, L.recastSec + 0.1);
  assert.equal(t.c.bmLick?.phase, 'aim', '詠唱（予告）から');
  run(t, L.aimSec + 0.1);
  assert.equal(t.c.bmLick?.phase, 'lick', '届いた：なめる');
  assert.equal(t.c.bmLick.side, t.e.tx > t.hero.tx ? 'R' : 'L', '彼女のいる側の耳');
  const mp0 = t.c.hs.mp;
  const w0 = weakPct(t.save.persistent, 'ear');
  run(t, 30);
  assert.equal(t.c.bmLick?.phase, 'lick', '30 秒たっても、なめ続ける');
  assert.ok(t.c.hs.mp < mp0, '我慢が削れる');
  assert.ok(t.c.meter('brattyMaid.ear') >= L.bothAt, '耳とろけがたまる');
  assert.ok(!t.c.bmLick.both && (t.c.bmLick2 ?? null) === null, 'ひとりでは、耳とろけが高くても、片耳だけ（2026-12-20）');
  assert.ok(weakPct(t.save.persistent, 'ear') > w0, '永続デバフ「耳が弱い」');
}
// 詠唱のあいだに見えないところへ逃げると外れる。見えるところに戻ると、かけ直す
{
  const t = setup();
  run(t, L.recastSec + 0.1);
  const vis = t.c.exp.map.isVisible;
  t.c.exp.map.isVisible = (x, y) => !(x === t.e.tx && y === t.e.ty);
  run(t, L.aimSec + 0.2);
  assert.equal(t.c.bmLick, null, '外れた');
  t.c.exp.map.isVisible = vis;
  toLick(t);
  assert.equal(t.c.bmLick?.phase, 'lick', 'かけ直してくる');
}
// なめられているあいだは、遠くへ離れても・見えなくても続く。その階でなめられた時間だけ、攻撃力が下がる
{
  const t = setup();
  toLick(t);
  t.c.exp.map.isVisible = () => false;
  t.e.moveTo?.(t.e.tx + 20, t.e.ty);
  run(t, 20);
  assert.equal(t.c.bmLick?.phase, 'lick', '離れても・見えなくても、なめ続ける');
  const m = t.c.girlDefendMod(t.e)?.mul ?? 1;
  assert.ok(m < 0.8, '力が抜ける（攻撃力が下がる）');
  run(t, 120);
  assert.ok(Math.abs((t.c.girlDefendMod(t.e)?.mul ?? 1) - L.atkMin) < 1e-9, '下がるのは atkMin まで');
  t.save.currentRun.floor = (t.save.currentRun.floor ?? 1) + 1;
  assert.equal(t.c.girlDefendMod(t.e)?.mul ?? 1, 1, '次の階では戻る');
}
// 叩くと途切れる。recastSec 秒で、またかけ直す
{
  const t = setup();
  toLick(t);
  assert.equal(t.c.bmLick?.phase, 'lick');
  K.damaged.call(t.c, t.e, 1);
  assert.equal(t.c.bmLick, null, '叩くと途切れる');
  toLick(t);
  assert.equal(t.c.bmLick?.phase, 'lick', '途切れても、かけ直す');
}
// 耳とろけ 100：我慢が尽きると、耳だけで果てる（それまでは果てない）
{
  const t = setup();
  let scene = null;
  t.c.startSoloScene = (units, o) => { scene = { units, o }; };
  toLick(t);
  t.c.hs.mp = 0;
  run(t, 1);
  assert.equal(scene, null, '耳とろけが低いと、果てない');
  t.c.setMeter('brattyMaid.ear', 100);
  if (!t.c.bmLick) toLick(t);
  if (t.c.limitOn?.()) {   // 2026-12-02：限界のあいだは、絶頂ゲージが底まで来たときだけ
    t.c.hs.mp = t.c.hs.maxMp;
    run(t, 1);
    assert.equal(scene, null, '限界：絶頂ゲージが残っていれば、耳では果てない');
    t.c.setMeter('brattyMaid.ear', 100);
    if (!t.c.bmLick) toLick(t);
    t.c.hs.mp = t.c.limitFloor();
  }
  for (let i = 0; i < 10 && !scene; i++) { if (t.c.limitOn?.()) t.c.hs.mp = t.c.limitFloor(); run(t, 0.1); }   // 限界：底のまま（耳のあいだに、少し戻ることがある）
  assert.ok(scene && scene.units[0] === t.e, '耳イキ：その子のシーン');
}
// 拘束されているあいだは、始まらない
{
  const t = setup();
  t.c.bound = { binders: [] };
  run(t, L.recastSec + 0.2);
  assert.equal(t.c.bmLick ?? null, null, '拘束中は、詠唱しない');
  t.c.bound = null;
}
// 2026-12-03：技を受けているあいだは、魔法は止まる（削らない）。なめている状態（音）は残る
{
  const t = setup();
  toLick(t);
  t.c.bound = { binders: [] };
  const mp0 = t.c.hs.mp;
  run(t, 5);
  assert.equal(t.c.bmLick?.phase, 'lick', '拘束のあいだも、なめている（音は鳴り続ける）');
  assert.equal(t.c.hs.mp, mp0, '拘束のあいだは、削らない');
  t.c.bound = null;
  run(t, 2);
  assert.ok(t.c.hs.mp < mp0, '解けたら、また削る');
}
// 2026-12-03：ほかの子も使う（小生意気な天使・キス小悪魔・意地悪な双子）
for (const sp of ['smugAngel', 'kissDevil', 'twinDevil']) {
  const t = setup(sp);
  run(t, 4);
  assert.equal(t.c.bmLick?.phase, 'lick', sp + '：遠隔耳舐め');
  assert.equal(t.c.bmLick.species, sp);
  const mp0 = t.c.hs.mp;
  run(t, 3);
  assert.ok(t.c.hs.mp < mp0, sp + '：我慢が削れる');
  t.c.onEnemyDamaged(t.e, 5);
  assert.equal(t.c.bmLick, null, sp + '：叩くと途切れる');
}
// 2026-12-03：なめ続けられるほど、段が上がる（演出が濃く・「耳が弱い」が早く多くたまる）
{
  const per = (sec) => {
    const t = setup();
    t.c.hs.mp = 1e9; t.c.hs.maxMp = 1e9;
    toLick(t);
    assert.equal(lickDeep(t.c), 0, 'なめはじめは、段 0');
    const w0 = weakPct(t.c.p, 'ear');
    const logs = [];
    t.c.on('log', (_k, x) => logs.push(x?.text ?? ''));
    run(t, sec);
    return { t, gain: weakPct(t.c.p, 'ear') - w0, logs };
  };
  const short = per(L.deepEvery * 1);
  const long = per(L.deepEvery * 5);
  assert.equal(lickDeep(long.t.c), L.deepMax, '長く続くと、いちばん深い段');
  assert.ok(long.logs.some((x) => /継続 5 段/.test(x)), '段が上がったと知らせる');
  // 同じ長さで比べると、後半（深い段）のほうが多くたまる
  assert.ok(long.gain > short.gain * 5, `深い段ほど、永続デバフが多くたまる（${short.gain} → ${long.gain}）`);
  // 途切れると、段は 0 から
  long.t.c.bmLick = null;
  assert.equal(lickDeep(long.t.c), 0);
}
// 2026-12-05：耳舐め魔法を使う子が増えた。どの子も、詠唱 → なめる → 我慢が削れる。台詞がそろっている
for (const [id, D] of Object.entries(EAR_LICKERS)) {
  assert.ok(ENEMIES_BY_ID[id], id + ' がいる');
  if (id !== 'brattyMaid') for (const k of ['lickCast', 'lick', 'lickMiss', 'lickBreak', 'earClimax']) assert.ok(D.lines?.[k]?.length, id + '：' + k + ' の台詞');
  const t = setup(id);
  const cfg = { ...L, ...D.lick };
  run(t, cfg.recastSec + cfg.aimSec + 0.4);
  assert.equal(t.c.bmLick?.phase, 'lick', id + '：なめてくる');
  const mp0 = t.c.hs.mp;
  run(t, 5);
  assert.ok(t.c.hs.mp < mp0, id + '：我慢が削れる');
}
// ---- 2026-12-20：ひとりは片耳だけ。ふたり目（だれでも）が、空いているほうの耳へ：ふたりがかりの両耳なめ ----
{
  const t = setup();
  toLick(t);
  const side = t.c.bmLick.side;
  // 片耳のときの削れ方（3 秒）
  const s0 = t.c.hs.mp; run(t, 3); const solo = s0 - t.c.hs.mp;
  // 同じ側に、ふたり目（別の種の耳舐めの子）：それでも、空いているほうの耳へ
  const p = t.exp.freeNear(t.hero.tx + 2, t.hero.ty + 1);
  const b = t.exp.spawnEnemy('smugAngel', p.x, p.y, 20);
  run(t, 5);
  assert.equal(t.c.bmLick2?.owner, b.id, 'ふたり目が、2 つめの枠で');
  assert.equal(t.c.bmLick2.phase, 'lick');
  assert.notEqual(t.c.bmLick2.side, side, 'ふたり目は、空いているほうの耳');
  assert.ok(isStereo(t.c), 'ふたりがかりの両耳なめ');
  t.c.setMeter('brattyMaid.ear', 0);
  const d0 = t.c.hs.mp; const e0 = t.c.meter('brattyMaid.ear'); run(t, 3); const duo = d0 - t.c.hs.mp;
  assert.ok(duo > solo * 2.5, `ふたりがかりは、片耳の 2 人ぶんより、ずっと強い（${Math.round(duo)} > ${Math.round(solo)} × 2.5）`);
  assert.ok(t.c.meter('brattyMaid.ear') - e0 > 0, '耳とろけも進む');
  assert.ok(DUO_STEREO.mpMul >= 2 && TWIN_STEREO.mpMul > DUO_STEREO.mpMul, '双子は、もっと強い');
  // 3 人目は、来られない
  const p3 = t.exp.freeNear(t.hero.tx - 2, t.hero.ty);
  const c3 = t.exp.spawnEnemy('brattyMaid', p3.x, p3.y, 20);
  run(t, 5);
  assert.ok(![t.c.bmLick, t.c.bmLick2].some((q) => q.owner === c3.id), '同時は、2 人まで');
  // ひとりを叩くと、片耳に戻る。3 人目が、空いた耳へ
  earLickDamaged(t.c, b);
  assert.ok(!isStereo(t.c), '叩くと、ほどける');
  run(t, 5);
  assert.ok(isStereo(t.c), '空いた耳へ、また、だれかが来る');
}
// 呼ぶ（lickBoth）：近くの耳舐めの子が、すぐに、もう片方の耳へ。いなければ、何も起きない
{
  const t = setup();
  toLick(t);
  assert.equal(lickBoth(t.c, t.e), false, 'ほかに、いない');
  const p = t.exp.freeNear(t.hero.tx - 2, t.hero.ty);
  const b = t.exp.spawnEnemy('brattyMaid', p.x, p.y, 20);
  assert.equal(lickBoth(t.c, t.e), true, '呼べた');
  assert.equal(t.c.bmLick2?.owner, b.id);
  run(t, 0.6);
  assert.ok(isStereo(t.c), 'すぐに届く');
}
// 棒立ちで受けると、強い（我慢 ×lickMul・耳とろけ ×lickEarMul）
{
  const SS = B.shots.self;
  assert.ok(SS.lickMul >= 3 && SS.lickEarMul > 1 && B.shots.density.lickSelfMul > B.shots.density.selfMul);
  const lose = (still) => {
    const t = setup(); toLick(t); t.c.setMeter('brattyMaid.ear', 0); t.c.heroStill = still;
    const m0 = t.c.hs.mp; run(t, 2); return [m0 - t.c.hs.mp, t.c.meter('brattyMaid.ear')];
  };
  const [m1, e1] = lose(0); const [m2, e2] = lose(10);
  assert.ok(m2 > m1 * 2.5, `棒立ちは、我慢が大きく削れる（${Math.round(m2)} > ${Math.round(m1)} × 2.5）`);
  assert.ok(e2 > e1 * 1.3, '棒立ちは、耳とろけも早い');
}
console.log('ear lick: ok');
