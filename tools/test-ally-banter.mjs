// File: tools/test-ally-banter.mjs
// 2026-12-11：エロ味方と仲間の掛け合い（battle/combatAllyBanter.js）・仲間の喘ぎ（部位・ト書き）・仲間のドレインはリアルタイム
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { lewdAllyState, ALLY_OF } from '../src/data/lewdAllies.js';
import { PAIR_BANTER, ALLY_ON_CAUGHT, CAUGHT_REPLY, COMP_ON_TEMPT, ALLY_RETORT, COMP_ON_CLIMAX } from '../src/data/dialogue/allyBanter.js';
import { COMPANION_MOANS } from '../src/data/dialogue/companionMoans.js';

// ---- 台詞がそろっている：エロ味方 × 残っている仲間（その子のあとに来た仲間とは、組まない） ----
for (const [base, ally] of Object.entries(ALLY_OF)) {
  for (const comp of Object.keys(ALLY_OF).filter((x) => x !== base)) {
    const set = PAIR_BANTER[ally]?.[comp];
    assert.ok(set?.walk?.length >= 3 && set.walkFallen?.length >= 1, `${ally} × ${comp} の掛け合い`);
    for (const seq of [...set.walk, ...set.walkFallen]) assert.ok(seq.length >= 2 && seq.every(([w, l]) => (w === 'a' || w === 'c') && l), `${ally} × ${comp}：[話し手, 台詞]`);
  }
  assert.ok(ALLY_ON_CAUGHT[ally]?.caught?.length && ALLY_ON_CAUGHT[ally].drain.length && ALLY_ON_CAUGHT[ally].brink.length, `${ally}：捕まった仲間へ`);
  assert.ok(ALLY_RETORT[ally]?.tempt?.length && ALLY_RETORT[ally].accept.length && ALLY_RETORT[ally].climax.length, `${ally}：言い返し`);
}
for (const comp of Object.keys(ALLY_OF)) {
  const M = COMPANION_MOANS[comp];
  assert.equal(M.stage.length, 4, `${comp}：喘ぎの段 4 つ`);
  for (const at of ['mouth', 'bust', 'hip', 'foot', 'hand']) assert.ok(M.attr[at]?.early?.length && M.attr[at].late.length, `${comp}：${at} の喘ぎ`);
  assert.equal(M.narr.length, 4, `${comp}：ト書き`);
  assert.ok(M.far.length, `${comp}：遠くの声`);
  assert.ok(CAUGHT_REPLY[comp]?.early?.length && COMP_ON_TEMPT[comp]?.accept?.length && COMP_ON_CLIMAX[comp]?.length, `${comp}：言い返し・見た`);
}

// ---- 場面：僧侶ちゃんがいなくなって、メイドちゃんと魔法使いちゃんを連れている ----
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const p = save.persistent;
  p.companions.priest = { ...(p.companions.priest ?? {}), lost: true, join: false };
  p.companions.mage.join = true;
  const st = lewdAllyState(p, 'maidAlly');
  st.met = true;
  st.join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.companionsStartRun();
  c.lewdAllyStartRun();
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero' || u.adv?.companion || u.adv?.lewdAlly);
  c.later = (_s, fn) => fn();
  const logs = [];
  c.on('log', (_k, p2) => { if (p2?.text) logs.push(p2.text); else if (p2?.line) logs.push(`${p2.name}「${p2.line}」`); });
  const a = c.lewdAllyUnit('maidAlly');
  const m = exp.units.find((u) => u.adv?.companion === 'mage');
  return { save, exp, c, a, m, logs, run: save.currentRun };
}

{
  const t = setup();
  assert.ok(t.a && t.m, 'メイドちゃんと魔法使いちゃんがいる');
  // 近くに寄せる
  t.m.moveTo?.(t.a.tx, t.a.ty + 1) ?? Object.assign(t.m, { tx: t.a.tx, ty: t.a.ty + 1 });
  // 歩いているときの掛け合い
  const r = Math.random;
  Math.random = () => 0.1;
  const ok = t.c.allyBanterTurn(t.a);
  Math.random = r;
  assert.ok(ok, '掛け合いが始まる');
  const walkLines = PAIR_BANTER.maidAlly.mage.walk.flat().map(([, l]) => l);
  assert.ok(t.logs.some((l) => walkLines.some((w) => l.includes(w.slice(0, 8)))), `掛け合いの台詞がログに（${t.logs.slice(-3).join(' / ')}）`);
  assert.equal(t.c.allyBanterTurn(t.a), false, '続けては話さない');
  // 主人公が受け入れた：仲間が声をあげる
  const n0 = t.logs.length;
  Math.random = () => 0.1;
  t.c.allyBanterOnTempt(t.a, 'accept');
  Math.random = r;
  assert.ok(t.logs.length >= n0 + 2, '仲間が声をあげ、メイドちゃんが言い返す');

  // ---- 魔法使いちゃんが捕まる：リアルタイムで吸われ、喘ぎ・からかい・言い返し ----
  const p = t.exp.freeNear(t.m.tx, t.m.ty);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  t.c.adventurerBind(e, t.m, { force: true });
  const lv0 = t.c.companionLevel('mage');
  const n1 = t.logs.length;
  for (let i = 0; i < 40; i++) t.c.adventurerUpdate(0.5);   // ターンは進めない（20 秒）
  assert.ok(t.c.companionLevel('mage') < lv0, `ターンを待たずに、レベルが吸われる（${lv0} → ${t.c.companionLevel('mage')}）`);
  assert.ok(t.m.adv.heldTurns > 10, '果てるまでの進みも、時間で進む');
  const added = t.logs.slice(n1);
  assert.ok(added.some((l) => l.includes('メイドちゃん「')), `メイドちゃんが、からかう（${added.length}）`);
  assert.ok(added.some((l) => l.startsWith('魔法使いちゃん「')), '魔法使いちゃんの喘ぎ・言い返し');
  // ト書きは喘ぎの合間に、ときどき（ランダム）。出るまで、もう少し待つ（2026-12-11：ときどき落ちていた）
  //   2026-12-22：ト書きは「（魔法使いちゃん…」で始まるとは限らない（「（帽子が、ずれて落ちる）」など）。ト書きの台詞そのものと照らす
  const narrs = new Set(COMPANION_MOANS.mage.narr.flat());
  const narrated = () => t.logs.slice(n1).some((l) => narrs.has(l));
  for (let i = 0; i < 60 && !narrated() && t.c.npcBindStatus().some((x) => x.unit === t.m); i++) t.c.adventurerUpdate(0.5);
  assert.ok(narrated(), 'ト書き（からだの様子）');
  const st = t.c.npcBindStatus().find((x) => x.unit === t.m);
  assert.ok(st.sec > 0 && st.lv > 0, '帯は、果てるまでの秒');
}

console.log('test-ally-banter ok');
