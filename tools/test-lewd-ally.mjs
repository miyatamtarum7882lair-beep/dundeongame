// File: tools/test-lewd-ally.mjs
// 2026-12-09：淫魔のおねえさん（battle/combatLewdAlly.js・data/lewdAlly.js）
//   仲間が 3 人ともいなくなったら拠点に現れる・連れていくとついてくる・女の子に狙われない・戦いで助けない（我慢を削るだけ）・
//   自分では果てさせない（生殺し）・女の子と組む・捕まると後ろから・ウェブが育つ・一枚絵のチャームポイント
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { COMPANION_IDS } from '../src/data/companions.js';
import { LEWD_ALLY_ID, LEWD_WEB, lewdAllyAvailable, lewdAllyState, lewdWebAdd, lewdWebFx, lewdWebOpen } from '../src/data/lewdAlly.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { motionsFor } from '../src/data/motions.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { spriteEntry } from './sprite-prompts.mjs';

const allLost = (p) => { for (const id of COMPANION_IDS) p.companions[id] = { ...(p.companions[id] ?? {}), lost: true, join: false }; };

function setup({ join = true, lost = true } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  if (lost) allLost(save.persistent);
  if (join) lewdAllyState(save.persistent).join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.lewdAllyStartRun();
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  c.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const se = [];
  c.on('se', (p) => se.push(p.id));
  const glimpses = [];
  c.on('charmGlimpse', (p) => glimpses.push(p));
  const a = c.lewdAllyRun() ? c.lewdAllySpawn(s.x + 1, s.y) : null;
  return { save, exp, c, hero: exp.hero, run: save.currentRun, se, glimpses, a, at: s };
}

// ---- 現れる条件：仲間が 3 人とも戻らなかった ----
{
  const p = createDefaultSave().persistent;
  assert.equal(lewdAllyAvailable(p), false, 'はじめは、いない');
  p.companions.priest.lost = true;
  p.companions.mage.lost = true;
  assert.equal(lewdAllyAvailable(p), false, '2 人では、まだ');
  p.companions.monk.lost = true;
  assert.equal(lewdAllyAvailable(p), true, '3 人とも戻らなかった');
}
// ---- 拠点の野営地に立つ（いないときは、いない） ----
{
  const save = createDefaultSave();
  const exp = new Exploration(B, save);
  exp.startBase('camp');
  assert.ok(!exp.units.some((u) => u.kind === 'buddy' && u.speciesId === LEWD_ALLY_ID), '仲間がいるうちは、いない');
  allLost(save.persistent);
  exp.startBase('camp');
  const u = exp.units.find((x) => x.kind === 'buddy' && x.speciesId === LEWD_ALLY_ID);
  assert.ok(u, '野営地に現れる');
  assert.ok(!(u.tx === exp.hero.tx && u.ty === exp.hero.ty));
  exp.startBase('gallery');
  assert.ok(!exp.units.some((x) => x.speciesId === LEWD_ALLY_ID), '面影の間には、いない');
}
// ---- 連れていくかどうか ----
{
  const t = setup({ join: false });
  assert.equal(t.c.lewdAllyRun(), null, '置いていけば、ついてこない');
  const t2 = setup({ lost: false });
  assert.equal(t2.c.lewdAllyRun(), null, '現れていなければ、ついてこない');
  const t3 = setup();
  assert.ok(t3.c.lewdAllyRun(), '連れていくと、ついてくる');
  assert.equal(t3.save.persistent.lewdAlly.runs, 1);
  // 階の始まり：主人公のとなりに出る
  const save = t3.save;
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const a = exp.units.find((u) => u.adv?.lewdAlly);
  assert.ok(a, '階に出る');
  assert.ok(Math.max(Math.abs(a.tx - exp.hero.tx), Math.abs(a.ty - exp.hero.ty)) <= 3);
  // 冒険の終わり
  assert.equal(exp.combat.lewdAllySettle(), true);
  assert.equal(save.currentRun.lewdAlly, null);
}
// ---- 女の子に狙われない・数に入らない ----
{
  const t = setup();
  assert.equal(t.c.adventurerPrey(t.a), false, 'あちら側なので、狙われない');
  const e = t.exp.spawnEnemy('peachGal', t.a.tx + 1, t.a.ty);
  assert.equal(t.c.adventurerTargetOf(e), null);
}
// ---- 戦いで助けない：加護・バフ・攻撃は無い。胸を当てる：我慢が削れる（吸わない）・一枚絵が浮かぶ ----
{
  const t = setup();
  const buffs0 = t.c.buffs.items.length;
  t.c.hs.mp = 800;
  const exp0 = t.c.hs.exp;
  t.run.lewdAlly.t = 99;
  t.c.lewdAllyTurn(t.a);
  assert.ok(t.c.hs.mp < 800, '我慢が削れた');
  assert.equal(t.c.hs.exp, exp0, '経験値は吸わない');
  assert.equal(t.c.buffs.items.length, buffs0, '加護・バフは無い');
  assert.ok(t.se.includes('muchiPress'));
  assert.ok(t.glimpses.some((g) => g.speciesId === LEWD_ALLY_ID && g.attr === 'bust'), '胸の一枚絵が浮かぶ');
  assert.equal(t.run.lewdAlly.t, 0);
  assert.ok(t.save.persistent.lewdAlly.web.pts.cling >= 1, 'ウェブに点');
}
// ---- 生殺し：自分では果てさせない（我慢を少しだけ残す） ----
{
  const t = setup();
  t.c.hs.mp = 5;
  for (let i = 0; i < 6; i++) { t.run.lewdAlly.t = 99; t.c.lewdAllyTurn(t.a); }
  assert.ok(t.c.hs.mp >= 1, '我慢は尽きない');
  assert.ok(!t.c.climax.isClimax(), '果てない');
  assert.ok(!t.c.solo, 'シーンにもならない');
}
// ---- 離れていると、ささやく（ぼうっとする） ----
{
  const t = setup();
  t.a.moveTo(t.at.x + 2, t.at.y);
  t.c.hs.mp = 800;
  t.run.lewdAlly.t = 99;
  t.c.lewdAllyTurn(t.a);
  assert.ok(t.c.conditions.has('tempted'), 'ぼうっとする');
  assert.ok(t.se.includes('whisperPosho'));
  assert.ok(t.save.persistent.lewdAlly.web.pts.whisper >= 1);
}
// ---- 女の子と組む：弱点を教える（その子が強くなる・次は見せつけ） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('peachGal', t.at.x - 2, t.at.y);
  const boost0 = e.girlBoost ?? 1;
  const r = Math.random;
  Math.random = () => 0;   // 組む
  try { t.run.lewdAlly.t = 99; t.c.lewdAllyTurn(t.a); } finally { Math.random = r; }
  assert.ok((e.girlBoost ?? 1) > boost0, 'その子の吸う量が上がる');
  assert.equal(t.c.showOffPriority, true, '次は見せつけてくる');
  assert.ok(t.save.persistent.lewdAlly.web.pts.collude >= 1);
}
// ---- ウェブ：羽交い締め（動けない）・呼び寄せ ----
{
  const t = setup();
  t.save.persistent.lewdAlly.web.pts.collude = 3 + 5;   // 2 段目まで
  assert.ok(lewdWebFx(t.save.persistent, B).hold);
  const e = t.exp.spawnEnemy('peachGal', t.at.x - 2, t.at.y);
  const r = Math.random;
  Math.random = () => 0;
  try { t.run.lewdAlly.t = 99; t.c.lewdAllyTurn(t.a); } finally { Math.random = r; }
  assert.ok(t.c.conditions.has('pinned'), '後ろから羽交い締め：動けない');
  assert.ok(t.se.includes('squeezeHug'));
}
// ---- ウェブ：呼び寄せ（近くにいないとき、遠くの子を呼ぶ） ----
{
  const t = setup();
  t.save.persistent.lewdAlly.web.pts.collude = 3;   // 1 段目
  const e = t.exp.spawnEnemy('peachGal', t.at.x - 8, t.at.y);
  const r = Math.random;
  e.lured = false;
  const d0 = Math.abs(e.tx - t.hero.tx);
  Math.random = () => 0;
  try { t.run.lewdAlly.t = 99; t.c.lewdAllyTurn(t.a); } finally { Math.random = r; }
  assert.equal(e.lured, true, '呼び寄せられた');
  assert.ok(Math.abs(e.tx - t.hero.tx) <= d0);
}
// ---- 捕まったとき：後ろから押さえる（もがいた分が抜ける）。1 回の拘束に 1 度 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.at.x - 1, t.at.y, 30);
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  assert.ok(t.c.bound, '捕まった');
  t.c.bound.escapeProgress = 10;
  const sur0 = t.c.bound.surrenderRate ?? 0;
  t.c.lewdAllyTick();
  assert.equal(t.c.bound.escapeProgress, Math.floor(10 * B.lewdAlly.boundJoin.escapeKeep));
  assert.ok((t.c.bound.surrenderRate ?? 0) > sur0);
  const p1 = t.c.bound.escapeProgress;
  t.c.bound.escapeProgress = 10;
  t.c.lewdAllyTick();
  assert.equal(t.c.bound.escapeProgress, 10, '同じ拘束では 1 度だけ');
  void p1;
}
// ---- 捕まっている・果てている最中は、ふつうの誘惑はしない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.at.x - 1, t.at.y, 30);
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  t.c.hs.mp = 800;
  t.run.lewdAlly.t = 99;
  t.c.lewdAllyTurn(t.a);
  assert.equal(t.c.hs.mp >= 800 - 1 || t.run.lewdAlly.t > 0, true);
}
// ---- ウェブ：段が開く・3 本とも伸びきると中央 ----
{
  const p = createDefaultSave().persistent;
  lewdAllyState(p);
  assert.equal(lewdWebOpen(p, B).length, 0);
  const got = lewdWebAdd(p, { cling: 3 }, B);
  assert.equal(got.length, 1);
  assert.equal(got[0].node.name, LEWD_WEB.cling[0].name);
  assert.ok(lewdWebFx(p, B).pressMul > 1);
  const full = 3 + 5 + 8 + 12;
  lewdWebAdd(p, { cling: full, whisper: full, collude: full }, B);
  assert.equal(p.lewdAlly.web.core, true, '中央が開く');
  assert.equal(lewdWebFx(p, B).everyCut, 2, "ぴったり離れない（1）＋中央（1）");
}
// ---- 一枚絵・チャームポイント・ドット絵の依頼文・SE ----
{
  assert.deepEqual(charmAttrsOf(LEWD_ALLY_ID), ['bust', 'hip', 'mouth']);
  assert.ok(motionsFor(LEWD_ALLY_ID).includes('skinship'));
  assert.equal(spriteEntry(LEWD_ALLY_ID)?.kind, 'companion', 'ドット絵の依頼文が作れる');
  for (const id of ['muchiPress', 'whisperPosho', 'squeezeHug', 'insultGiggle']) assert.ok(SE_TABLE[id], id);
}
console.log('lewd ally: ok');
