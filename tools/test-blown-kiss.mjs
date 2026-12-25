// File: tools/test-blown-kiss.mjs
// 投げキッスの鳴らし方（2026-12-25。battle/blownKiss.js・balance.audio.blownKiss）
//   「ちゅっ」の音は変えず、投げる・飛ぶ・当たる・よけたを、耳だけで区別できるようにする。enabled: false で、前の鳴り方
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SHOTS, SHOT_EXTRA, isBlownKiss } from '../src/data/girlShots.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { blownKissCfg, kissApproach, kissPitch } from '../src/battle/blownKiss.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';

const K = B.audio.blownKiss;
const OFF = { ...B, audio: { ...B.audio, blownKiss: { ...K, enabled: false } } };

function setup(balance = B) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(balance, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  const t = { exp, c: exp.combat, hero: exp.hero, ses: [], sec: 0 };
  t.c.on('se', (x) => t.ses.push({ at: t.sec, ...x }));
  return t;
}
/** id の子が dist マス先から 1 発投げて、着くまで回す。dodge：途中でよける */
function throwOne(id, { balance = B, dist = 4, dodge = false, dt = 0.05, hitId = null, dodgeLeft = null } = {}) {
  const t = setup(balance);
  const e = t.exp.spawnEnemy(id, t.hero.tx + dist, t.hero.ty, 30);
  t.c.shotLaunch(e, SHOTS[id], null);
  const dur = t.exp.shots[0].dur;
  if (hitId) t.exp.shots[0].hitId = hitId;
  if (dodge) t.hero.moveTo(t.hero.tx - 1, t.hero.ty - 2);
  while (t.exp.shots.length) { if (dodgeLeft != null && dur - t.sec <= dodgeLeft) { dodgeLeft = null; t.hero.moveTo(t.hero.tx - 1, t.hero.ty - 2); } t.sec += dt; e.shotTimer = -99; t.c.shotsUpdate(dt); }
  return { ...t, dur, of: (x) => t.ses.filter((s) => s.id === x) };
}

// ---- 対象：投げキッスだけ（見せなめの舌の音・ハート・吐息は、前のまま） ----
{
  for (const id of ['thiefChan', 'kissDevil', 'twinAngel', 'twinDevil', 'wetMaid', 'peachHorn', 'kissmarkCheer', 'fanserviceIdol']) assert.ok(isBlownKiss(SHOTS[id]), `${id}：投げキッス`);
  assert.ok(isBlownKiss(SHOT_EXTRA.statueKiss), '口づけの像も');
  for (const id of ['lickOnee', 'loveBunny', 'pinkBreathImp', 'sexyBunny']) assert.ok(!isBlownKiss(SHOTS[id]), `${id}：投げキッスではない`);
  assert.ok(SE_TABLE.kissDrift, '近づく合図の音が、表にある');
  assert.equal(blownKissCfg(OFF, SHOTS.kissDevil), null, '切ると、前の鳴り方');
}

// ---- 投げる：高さは、子と大きさで変わる（特大は低く、速い子は高く） ----
{
  const p = (id) => throwOne(id).of('kittenBlowKiss')[0].pitch;
  assert.ok(p('thiefChan') < p('twinDevil') && p('twinDevil') < p('kissDevil') && p('kissDevil') < p('wetMaid'), '特大 < 悪魔 < 小悪魔 < 濡れたメイド');
  assert.ok(kissPitch(K, 1, 2) < kissPitch(K, 1, 1), '大きいキスほど、低い');
  assert.equal(kissPitch(K, 0.82, 50), K.pitchMin, '低くしすぎない');
}

// ---- 飛ぶ：「ちゅっ」は鳴らず、近づく合図が 3 つ。着くまでの残りの秒は、子の速さによらず同じ。だんだん大きく・近くから ----
for (const id of ['thiefChan', 'kissDevil', 'wetMaid']) {
  const r = throwOne(id);
  const cues = r.of('kissDrift');
  assert.equal(r.of('kissAir').length, 0, `${id}：飛んでいるあいだの「ちゅっ」は無い`);
  assert.deepEqual(cues.map((x) => x.params.step), [0, 1, 2], `${id}：合図は 3 つ、上がっていく`);
  cues.forEach((x, i) => assert.ok(Math.abs(r.dur - x.at - K.leftSec[i]) <= 0.06, `${id}：着く ${K.leftSec[i]} 秒前`));
  assert.ok(cues[0].gain < cues[1].gain && cues[1].gain < cues[2].gain, 'だんだん大きく');
  const far = (x) => Math.hypot(x.tx - r.hero.tx, x.ty - r.hero.ty);
  assert.ok(far(cues[0]) > far(cues[1]) && far(cues[1]) > far(cues[2]), 'だんだん近くから');
}
{
  // すぐ近くから：投げた音に重なる合図は、鳴らさない
  const r = throwOne('kissDevil', { dist: 1 });
  assert.ok(r.dur < 0.7 && r.of('kissDrift').length === 0, `短い飛び（${r.dur.toFixed(2)} 秒）では、合図は無い`);
  // コマが落ちても、合図がまとめて鳴らない
  const c = { n: [], emit(_t, x) { this.n.push(x.params.step); } };
  const s = { t: 0, dur: 2, fx: 4, fy: 0, tx: 0, ty: 0 };
  for (const t of [0.5, 1.7]) { s.t = t; kissApproach(c, K, s); }
  assert.deepEqual(c.n, [2], '飛ばされた合図は鳴らさず、いまの 1 つだけ');
  // まわりに散る弾（ファンサ）：最後の合図だけ、小さく
  const c2 = { n: [], emit(_t, x) { this.n.push(x); } };
  const s2 = { t: 0, dur: 2, fx: 4, fy: 0, tx: 0, ty: 0, side: true };
  for (let i = 1; i < 40; i++) { s2.t = i * 0.05; kissApproach(c2, K, s2); }
  assert.deepEqual(c2.n.map((x) => x.params.step), [2]);
  assert.ok(c2.n[0].gain < K.nearGain[2]);
}

// ---- よけた：はっきり聞こえる／当たる：小さすぎる音だけ、持ち上げる ----
{
  const m = throwOne('kissDevil', { dodge: true });
  assert.equal(m.of('missWhoosh')[0].gain, K.missGain, 'よけた音は、はっきり');
  assert.equal(throwOne('loveBunny', { dodge: true }).ses.filter((x) => x.id === 'missWhoosh').at(-1).gain, 0.4, 'ハートは、前のまま');
  const pickHit = (id, i) => { const r0 = Math.random; const t = setup(); const e = t.exp.spawnEnemy(id, t.hero.tx + 3, t.hero.ty, 30); try { Math.random = () => (i + 0.5) / SHOTS[id].se.hit.length; t.c.shotHit(e, id, null); } finally { Math.random = r0; } return t.ses.find((x) => x.id === SHOTS[id].se.hit[i]); };
  const echo = (id) => { const t = setup(); t.hero.setDir(0, 1); const e = t.exp.spawnEnemy(id, t.hero.tx + 3, t.hero.ty, 30); t.c.shotHit(e, id, null); return t.ses.filter((x) => x.ear && x.delay > 0)[0]; };
  assert.ok(Math.abs(echo('twinDevil').gain - 0.55 * K.hitGain.hunterKiss) < 1e-6 && echo('twinDevil').id === 'hunterKiss', '双子の悪魔：耳に残る余韻も、聞こえる');
  assert.ok(Math.abs(echo('kissDevil').gain - 0.55) < 1e-6 && echo('kissDevil').id === 'lipSmack', 'ほかの子の余韻は、前のまま');
  assert.ok(Math.abs(pickHit('twinDevil', 0).gain / pickHit('twinDevil', 1).gain - K.hitGain.hunterKiss) < 1e-6, '双子の悪魔：小さい hunterKiss を持ち上げる。lipSmack は、そのまま');
}

// ---- 着く瞬間に「ちゅっ」：「ひゅっ、ちゅっ」と鳴る hunterKiss は、「ひゅっ」だけを着く前に。直前でよけたら、「ちゅっ」は鳴らない ----
{
  const lead = K.hitLead.hunterKiss;
  const r = throwOne('twinDevil', { hitId: 'hunterKiss', dt: 0.01 });
  const h = r.of('hunterKiss').filter((x) => !(x.delay > 0));
  assert.deepEqual(h.map((x) => x.params.part), ['in', 'kiss'], '「ひゅっ」と「ちゅっ」を、分けて 1 回ずつ');
  assert.ok(Math.abs(r.dur - h[0].at - lead) < 0.021, `「ひゅっ」は、着く ${lead} 秒前`);
  assert.ok(Math.abs(h[1].at - r.dur) < 0.021, '「ちゅっ」は、着く瞬間');
  assert.equal(h[0].gain, h[1].gain, '大きさは、続けて鳴らすときと同じ');
  assert.deepEqual([h[0].ear, h[0].tx], [h[1].ear, h[1].tx], '同じ所から');
  const late = throwOne('twinDevil', { hitId: 'hunterKiss', dt: 0.01, dodgeLeft: 0.15 });
  assert.deepEqual(late.of('hunterKiss').map((x) => x.params.part), ['in'], '直前でよけた：「ちゅっ」は鳴らない');
  assert.equal(late.of('missWhoosh').length, 1, 'よけた音になる');
  assert.equal(throwOne('twinDevil', { hitId: 'hunterKiss', dodge: true }).of('hunterKiss').length, 0, '早くによけていれば、「ひゅっ」も鳴らない');
  const lip = throwOne('twinDevil', { hitId: 'lipSmack' }).of('lipSmack')[0];
  assert.equal(lip.params.part, undefined, 'ほかの当たりの音は、前のまま');
  // 耳に残る余韻も、「ちゅっ」の間が、ほかの子とそろう
  const echoAt = (id) => { const t = setup(); t.hero.setDir(0, 1); const e = t.exp.spawnEnemy(id, t.hero.tx + 3, t.hero.ty, 30); t.c.shotHit(e, id, null); return t.ses.filter((x) => x.ear && x.delay > 0).map((x) => x.delay + (x.id === 'hunterKiss' ? lead : 0)); };
  const a = echoAt('twinDevil');
  const b = echoAt('kissDevil');
  b.forEach((v, i) => assert.ok(Math.abs(a[i] - v) <= 0.051, `余韻 ${i + 1}：${a[i].toFixed(2)} と ${v.toFixed(2)} 秒`));
  // 切ると、続けて鳴る 1 つの音に戻る
  const off = throwOne('twinDevil', { balance: OFF, dt: 0.01 });
  assert.ok(off.of('hunterKiss').every((x) => x.params?.part === undefined));
  // バニーの 3 連目も
  const t = setup();
  const kb = t.exp.spawnEnemy('kissBunny', t.hero.tx + 4, t.hero.ty, 30);
  t.exp.kbStreak = { n: 2, sec: 0 };
  t.exp.kbKisses = [{ owner: kb.id, fx: kb.tx, fy: kb.ty, tx: t.hero.tx, ty: t.hero.ty, t: 0, dur: 1, size: 1 }];
  for (let i = 0; i < 52; i++) { kb.kbTimer = 0; GIRL_KITS.kissBunny.realtime.call(t.c, 0.02); }
  assert.deepEqual(t.ses.filter((x) => x.id === 'hunterKiss').map((x) => x.params.part), ['in', 'kiss'], 'バニーの 3 連目');
}

// ---- 投げキッスのバニーも同じ。よけると音がする（床にキスが残るのは、前のまま） ----
{
  const t = setup();
  const kb = t.exp.spawnEnemy('kissBunny', t.hero.tx + 4, t.hero.ty, 30);
  t.exp.kbKisses = [{ owner: kb.id, fx: kb.tx, fy: kb.ty, tx: t.hero.tx, ty: t.hero.ty + 2, t: 0, dur: 2, size: 1 }];
  for (let i = 0; i < 41; i++) { kb.kbTimer = 0; GIRL_KITS.kissBunny.realtime.call(t.c, 0.05); }
  assert.deepEqual(t.ses.filter((x) => x.id === 'kissDrift').map((x) => x.params.step), [0, 1, 2]);
  assert.equal(t.ses.filter((x) => x.id === 'kissAir').length, 0);
  assert.equal(t.ses.filter((x) => x.id === 'missWhoosh').length, 1, 'よけた音');
  assert.equal(t.exp.kbLips.length, 1, '床にキスが残る');
}

// ---- 切ると、前とまったく同じ ----
{
  const r = throwOne('kissDevil', { balance: OFF, dodge: true });
  assert.equal(r.of('kittenBlowKiss')[0].pitch, undefined);
  assert.equal(r.of('kissAir').length, 1);
  assert.equal(r.of('kissDrift').length, 0);
  assert.equal(r.of('missWhoosh')[0].gain, 0.4);
}
console.log('test-blown-kiss: ok');
