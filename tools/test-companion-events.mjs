// File: tools/test-companion-events.mjs
// 2026-12-05：仲間のイベント（battle/combatCompanionEvents.js）
//   1 野営の夜・4 再会の罠・6 献上を見せつけられる（10 仲間どうしの会話・13 告解は、拠点の画面。決まり方だけ確かめる）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { CAMP_LINES, CHAT_TALKS, CHAT_NOTICED, CONFESS_LINES, CLING_LINES, RITE_WATCHER_LINES } from '../src/data/dialogue/companionEvents.js';
import { COMPANION_IDS } from '../src/data/companions.js';

function setup(join = ['priest'], { floor = 2 } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 500, maxMp: 1000 });
  for (const id of join) save.persistent.companions[id].join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  c.companionsStartRun();
  exp.startFloor(floor);
  exp.map.isVisible = () => true;
  return { save, exp, c, hero: exp.hero, run: save.currentRun, p: save.persistent };
}
const unitOf = (t, id) => t.exp.units.find((u) => u.adv?.companion === id);
const pinned = (t) => t.c.conditions.has?.('pinned') ?? Boolean(t.c.conditions.statusOf?.('pinned'));

// ---- 台詞：どの仲間にも ----
for (const id of COMPANION_IDS) {
  for (const k of ['pure', 'mid', 'lewd']) assert.ok(CAMP_LINES[id].sleep[k].length, `${id} 寝言 ${k}`);
  assert.ok(CAMP_LINES[id].touch.length && CAMP_LINES[id].raided.length && CLING_LINES[id].length && RITE_WATCHER_LINES[id].length, `${id} の台詞`);
  assert.ok(CHAT_TALKS[id].length && CHAT_NOTICED[id].length, `${id} の会話`);
}
assert.ok(CONFESS_LINES.detailAsk.includes('{girl}'));

// ---- 1 野営の夜：焚き火が出る・休むと我慢が戻る・穢れの濃い子はふれてくる・夜の訪問者 ----
{
  // 2026-12-05：地図はくじなので、主人公のまわり（5〜14 歩）に開けた床が無い地図もある。そのときは地図を作り直す
  let t;
  let u;
  const r = Math.random;
  for (let k = 0; k < 8 && !u; k++) {
    t = setup(['priest', 'mage']);
    t.exp.units = t.exp.units.filter((x) => x.kind !== 'enemy' && !(x.kind === 'prop' && x.prop?.camp));
    Math.random = () => 0;
    try { u = t.c.campSetup(); } finally { Math.random = r; }
  }
  assert.ok(u?.prop?.camp, '焚き火が出た');
  // 女の子が見えていると、休めない
  const sp = t.exp.freeNear(t.hero.tx, t.hero.ty);
  const g = t.exp.spawnEnemy('nekoMaid', sp.x, sp.y, 30);
  assert.equal(t.c.campCanRest(), false, '女の子の気配があると休めない');
  // 女の子を遠くへ（夜の訪問者の役）
  g.moveTo(u.tx, u.ty);
  t.exp.units = t.exp.units.filter((x) => x !== u);
  const far = t.exp.units.filter((x) => x.kind !== 'enemy');
  t.exp.units.push(u);
  const spot = (() => { for (let y = 1; y < t.exp.map.h - 1; y++) for (let x = 1; x < t.exp.map.w - 1; x++) if (t.exp.walk(x, y) && !t.exp.unitAt(x, y) && Math.max(Math.abs(x - t.hero.tx), Math.abs(y - t.hero.ty)) > 12) return { x, y }; return null; })();
  g.moveTo(spot.x, spot.y);
  assert.ok(far.length && t.c.campCanRest(), '気配がなければ休める');
  t.p.companions.mage.kegare = 70;   // 魔法使いちゃんは、ふれてくる
  t.c.hs.mp = 100;
  Math.random = () => 0;   // 夜の訪問者も来る
  try { t.c.campRest(u); } finally { Math.random = r; }
  assert.ok(!t.exp.units.includes(u), '焚き火は使った');
  assert.ok(t.c.hs.mp > 100, '我慢が戻る');
  assert.ok(t.c.hs.mp < 100 + 1000 * B.companions.events.camp.mp, 'ふれられて、休みが浅い');
  assert.ok(t.p.companions.mage.kegare > 70, 'ふれた子の穢れ');
  const mage = unitOf(t, 'mage');
  assert.ok(mage.adv.binders.length, '夜の訪問者が、となりの仲間を吸いはじめた');
  assert.ok(pinned(t), '勇者さまは、眠っていて起きられない');
  assert.equal(t.run.campUsed, 1);
}

// ---- 4 再会の罠：穢れが濃いと、救出した子が抱きとめてくる ----
{
  const t = setup(['monk']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  t.p.companions.monk.kegare = 80;
  const a = unitOf(t, 'monk');
  const r = Math.random;
  Math.random = () => 0;
  try { assert.ok(t.c.companionClingArm('monk'), '教えこみが残っていた'); } finally { Math.random = r; }
  // 勇者さまのすぐとなり（freeNear は 2 マス先を返すことがある）
  const adj = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]].map(([dx, dy]) => ({ x: t.hero.tx + dx, y: t.hero.ty + dy })).find((p) => (p.x === a.tx && p.y === a.ty) || (t.exp.walk(p.x, p.y) && !t.exp.unitAt(p.x, p.y)));
  assert.ok(adj, 'となりに空きがある');
  a.moveTo(adj.x, adj.y);
  const mp0 = t.c.hs.mp;
  assert.ok(t.c.companionClingCheck(a), 'この番は、抱きとめる');
  assert.ok(pinned(t), '動けない');
  assert.ok(t.c.hs.mp < mp0, '我慢が削れる');
  assert.ok(t.p.companions.monk.kegare > 80, '穢れが増える');
  assert.equal(t.c.companionClingCheck(a), false, '1 回だけ');
  // 穢れが薄ければ、起きない
  t.p.companions.monk.kegare = 10;
  assert.equal(t.c.companionClingArm('monk'), false);
}

// ---- 6 献上を見せつけられる：目が離せない（吸われて、捧げられる）・止めに入る（ふたりがかり） ----
for (const answer of ['accept', 'resist']) {
  const t = setup(['priest'], { floor: 2 });
  Object.assign(t.p.companions.mage, { lost: true, fallen: true, join: false });
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const r = Math.random;
  let es;
  Math.random = () => 0;
  try { es = t.c.companionFallenFloor(); } finally { Math.random = r; }
  const e = es[0];
  assert.ok(e.riteHold && e.fallenRite?.state === 'wait', '儀式の最中');
  const m = e.fallenRite.m;
  assert.ok(m.riteHold, '主も、儀式の最中');
  assert.ok(t.c.companionFallenAct(e) && t.c.companionFallenAct(m), '勇者さまが来るまで、動かない');
  assert.equal(t.c.companionFallenIntent(e).label, '献上の儀式の最中');
  // 遠いと、まだ
  t.c.companionFallenTick(0.1);
  if (Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) > B.companions.events.rite.range) assert.equal(e.fallenRite.state, 'wait');
  // 近づくと、選択肢
  const sp = t.exp.freeNear(e.tx, e.ty);
  t.hero.moveTo(sp.x, sp.y);
  const kg0 = t.p.companions.priest.kegare ?? 0;
  t.c.companionFallenTick(0.1);
  assert.equal(e.fallenRite.state, 'choice', '見せつけられた');
  assert.ok(t.c.choice?.skillId === 'fallenRite', '止めに入るか、目が離せないか');
  const exp0 = t.c.hs.exp + (t.c.hs.level ?? 0) * 1e9;
  const offers0 = t.p.companions.mage.fallenWeb?.offers ?? 0;
  t.c.resolveChoice(answer);
  assert.ok(!e.riteHold && !m.riteHold, '儀式は終わった');
  if (answer === 'accept') {
    assert.ok(pinned(t), '目が離せない（動けない）');
    assert.ok(t.c.hs.exp + (t.c.hs.level ?? 0) * 1e9 < exp0, '見ているだけで、吸われた');
    assert.equal(t.p.companions.mage.fallenWeb.offers, offers0 + B.companions.events.rite.watchTurns, 'そのまま、捧げられた');
    assert.ok((t.p.companions.priest.kegare ?? 0) > kg0, 'いまの仲間も、穢れる');
  } else {
    assert.ok(e.ambushPounce && m.ambushPounce && e.lured && m.lured, 'ふたりがかりで捕まえに来る');
  }
}

// ---- 10 仲間どうしの会話・13 告解：冒険から戻ったときに決まる ----
{
  const t = setup(['priest', 'mage']);
  t.p.companions.mage.kegare = 60;
  const r = Math.random;
  let out;
  Math.random = () => 0;
  try { out = t.c.companionsSettle(); } finally { Math.random = r; }
  assert.deepEqual(out.chat, { speaker: 'mage', listener: 'priest' }, '穢れの濃い子が、話し手');
  assert.equal(t.p.companions.priest.confessReady, true, '告解できる');
}
// ---- 技の段：穢れで、甘い・堕ちかけの技になる（ふれながら・見ていた子が寄ってくる）・堕ちかけの囁き ----
{
  const { BUFFS } = await import('../src/battle/buffs.js');
  const { CAST_LINES } = await import('../src/data/dialogue/companionEvents.js');
  for (const id of COMPANION_IDS) for (const k of ['sweet', 'lewd', 'whisper']) assert.ok(CAST_LINES[id][k].length, `${id} 技の台詞 ${k}`);
  const T = B.companions.castTiers;
  for (const [kg, tier] of [[0, 'pure'], [T.sweetAt, 'sweet'], [T.lewdAt, 'lewd']]) {
    const t = setup(['priest', 'mage', 'monk']);
    t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
    for (const id of COMPANION_IDS) t.p.companions[id].kegare = kg;
    const sp = t.exp.freeNear(t.hero.tx, t.hero.ty);
    const g = t.exp.spawnEnemy('nekoMaid', sp.x, sp.y, 30);
    for (const id of COMPANION_IDS) {
      assert.equal(t.c.companionCastTier(id), tier);
      t.c.hs.mp = 500;
      const a = unitOf(t, id);
      t.c.companionCast(a);
      const bid = t.c.companionCastBuffId(id, tier);
      assert.ok(BUFFS[bid], `${bid} がある`);
      assert.ok(t.c.buffs.items.some((b) => b.id === bid), `${id} ${tier} の技`);
      if (tier === 'pure') assert.equal(t.c.hs.mp, 500, 'ふつうの技は、我慢にさわらない');
      else {
        assert.ok(t.p.companions[id].kegare > kg, `${id} ふれて、穢れた`);
        const R = T[id][tier];
        assert.ok(R.mp > 0 ? t.c.hs.mp > 500 : t.c.hs.mp < 500, `${id} ${tier} 我慢の増減`);
      }
      t.p.companions[id].kegare = kg;
    }
    assert.equal(Boolean(g.lured), tier !== 'pure', '見ていた女の子が寄ってくる');
    // 段が変わると、前の段は消える（重ならない）
    t.p.companions.priest.kegare = T.lewdAt;
    t.c.companionCast(unitOf(t, 'priest'));
    assert.equal(t.c.buffs.items.filter((b) => b.id.startsWith('priestWard')).length, 1, '加護は 1 つだけ');
  }
  // 加護を穢す：甘い加護でも
  {
    const t = setup(['priest']);
    t.c.buffs.add('priestWardLewd', 6);
    assert.ok(t.c.companionWardDefiled(), '甘い加護も、穢せる');
    assert.ok(!t.c.buffs.items.some((b) => b.id.startsWith('priestWard')));
  }
  // 堕ちかけの囁き：勇者さまが捕まっているあいだ
  {
    const t = setup(['mage']);
    t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
    const a = unitOf(t, 'mage');
    const sp = t.exp.freeNear(t.hero.tx, t.hero.ty);
    const g = t.exp.spawnEnemy('nekoMaid', sp.x, sp.y, 30);
    t.c.bound = { binders: [{ unit: g }] };
    const near = t.exp.freeNear(t.hero.tx, t.hero.ty);
    a.moveTo(near.x, near.y);
    t.p.companions.mage.kegare = T.whisper.at - 1;
    assert.equal(t.c.companionWhisper(a), false, '穢れが薄いと、囁かない');
    t.p.companions.mage.kegare = T.whisper.at;
    t.c.hs.mp = 500;
    assert.ok(t.c.companionWhisper(a), '囁いた');
    assert.ok(t.c.hs.mp < 500, '我慢が削れる');
    assert.ok(g.girlBoost > 1, '吸っている子が、強くなる');
    assert.ok(t.p.companions.mage.kegare > T.whisper.at, '囁いた子の穢れ');
    assert.equal(t.c.companionWhisper(a), false, 'すぐには、もう一度囁かない');
    t.c.bound = null;
    assert.equal(t.c.companionWhisper(a), false, '捕まっていなければ、囁かない');
  }
}
// ---- 純白のサキュバスの「迷える子へ」：清められた仲間は、彼女を慕って、そばへ寄っていく（2026-12-05） ----
{
  const t = setup(['priest']);
  const a = unitOf(t, 'priest');
  assert.ok(a, '僧侶ちゃんがいる');
  t.p.companions.priest.kegare = 30;
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  // 歩いて行ける、3〜5 マス先の空きマス（壁の向こうに置かない）
  let sp = null;
  { const seen = new Set([a.tx + ',' + a.ty]); let q = [{ x: a.tx, y: a.ty, d: 0 }];
    while (q.length && !sp) { const n = []; for (const p of q) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const x = p.x + dx, y = p.y + dy, k = x + ',' + y; if (seen.has(k) || !t.exp.walk(x, y)) continue; seen.add(k); if (t.exp.unitAt(x, y)) continue; const c = { x, y, d: p.d + 1 }; if (c.d >= 3 && Math.max(Math.abs(x - a.tx), Math.abs(y - a.ty)) >= 3 && !sp) sp = c; n.push(c); } q = n; } }
  assert.ok(sp, '歩いて行ける空きマスがある');
  const w = t.exp.spawnEnemy('whiteSucc', sp.x, sp.y, 30);
  t.c.girlHook('skillHit', w, { skillId: 'wsLamb' });
  assert.equal(t.p.companions.priest.kegare, 20, '穢れが清められた');
  assert.equal(t.run.companions.priest.saintOf, 'whiteSucc', '彼女を慕う');
  t.run.companions.priest.buffT = -99;   // 加護をかける番と重ならないように
  // 角を回り込む一歩は、まっすぐの距離では縮まらない。歩く道のりで比べる（2026-12-28）
  const steps = () => t.exp.climbDistances((x, y) => t.exp.walk(x, y) && (!t.exp.unitAt(x, y) || t.exp.unitAt(x, y) === a || t.exp.unitAt(x, y) === w), w.tx, w.ty)[a.ty * t.exp.map.w + a.tx];
  const d0 = steps();
  const r = Math.random;
  Math.random = () => 0;
  try { t.c.companionTurn(a); } finally { Math.random = r; }
  const d1 = steps();
  assert.ok(d1 < d0 || d0 <= 1, `聖女さまのほうへ寄っていく（${d0}→${d1}・仲間(${a.tx},${a.ty})・聖女(${w.tx},${w.ty})・主人公(${t.hero.tx},${t.hero.ty})）`);
}
console.log('companion events: ok');
