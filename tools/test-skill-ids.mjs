// File: tools/test-skill-ids.mjs
// 2026-12-31：技の表と、敵のスキルウェブの見張り
//   ・技の ID が、別の子どうしで重ならない（重なると、あとから読んだ子の名前・部位・数値が、先の子にも出る）
//   ・「◯◯の吸う量」のノードが、拘束の技にも、床の予告の技にも効く（前は、ふつうの技だけだった）
//   ・ノードの説明に、開発の日付のメモが無い
//   ・企み（呼ぶ・相談）のあいだは、攻める札を出さない
//   ・前のセーブの、技の記録の名前がそろう
import assert from 'node:assert/strict';
import { plainFloor } from './testFixtures.mjs';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { DECO, TILE } from '../src/dungeon/tiles.js';
import { ENEMIES } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_TREES, BRANCH_IDS } from '../src/data/skillTrees.js';
import { migrate } from '../src/core/storage.js';

// ---- 技の ID は、1 人に 1 つ（堕ちた仲間は、もとの子の技を使う） ----
{
  const own = new Map();
  for (const e of ENEMIES) {
    if (e.fallenOf) continue;
    for (const s of new Set([e.normalSkill, ...(e.skills ?? []), ...(e.bindSkills ?? []), e.choiceSkill, e.advancedSkill].filter(Boolean))) (own.get(s) ?? own.set(s, []).get(s)).push(e.id);
  }
  const twice = [...own].filter(([, g]) => new Set(g).size > 1).map(([s, g]) => `${s}（${g.join('・')}）`);
  assert.deepEqual(twice, [], '技の ID が、2 人で重なっている');
  assert.ok(own.size > 1000, `技の数 ${own.size}`);
}

// ---- ノードの説明に、日付のメモが無い ----
{
  const bad = [];
  const see = (id, n) => { if (n?.desc && /20\d\d-\d\d/.test(n.desc)) bad.push(`${id}「${n.name}」${n.desc}`); };
  for (const [id, T] of Object.entries(SKILL_TREES)) {
    for (const b of BRANCH_IDS) (T[b] ?? []).forEach((n) => see(id, n));
    see(id, T.complete);
    for (const n of Object.values(T.laps ?? {})) see(id, n);
  }
  assert.deepEqual(bad.slice(0, 5), [], `日付のメモが残っている（${bad.length} か所）`);
}

// ---- 平らな階（柱・段・水も無い） ----
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1e6, maxMp: 1e6 });
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  plainFloor(exp);
  const m = exp.map, w = 31;
  Object.assign(m, { columns: null, posts: null, columnLinks: [], arches: [], height: null, landmarks: [], scenery: [], frames: null, stairMeta: null, under: null, rooms: [], district: null, w, h: w });
  for (const k of ['tiles', 'deco', 'explored', 'visible', 'edge']) m[k] = new Uint8Array(w * w);
  m.deco.fill(DECO.NONE ?? 0);
  for (let y = 1; y < w - 1; y++) for (let x = 1; x < w - 1; x++) m.tiles[y * w + x] = TILE.FLOOR;
  m.stairs = { x: 1, y: 1 };
  m.tiles[w + 1] = TILE.STAIRS;
  m.computeEdges();
  Object.assign(exp, { pickups: [], floorTraps: [], traps: [], hazards: [], specialTiles: [], terrain: [], strikes: [], barriers: [], waveQueue: [], district: null, brothel: null, night: null });
  m.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  exp.hero.moveTo(15, 15);
  exp.refresh();
  Object.assign(save.currentRun.hero, { mp: 1e6, maxMp: 1e6 });
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, p: save.persistent };
}
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const withRandom = (fn, r) => { const keep = Math.random; Math.random = r; try { return fn(); } finally { Math.random = keep; } };
/** その子のウェブを、1 つのノードだけにして */
function only(t, id, node, fn) {
  const keep = SKILL_TREES[id];
  SKILL_TREES[id] = { ...keep, charm: node ? [node] : [], cruel: [], tease: [], laps: {} };
  t.p.skillTrees = { [id]: { pts: { charm: node ? 3 : 0, cruel: 0, tease: 0 }, complete: false } };
  try { return fn(); } finally { SKILL_TREES[id] = keep; }
}
const node = (id, value) => ({ name: 't', desc: '', effects: [{ kind: 'skillMul', skills: [id], value }] });

// ---- 「◯◯の吸う量」：拘束・床の予告 ----
const calm = () => withRandom(setup, seeded(11));   // 階の作り・天気・持ち物の運を、2 回とも同じに
function bindDrain(id, skill, n) {
  const t = calm();
  t.c.climax.isClimax = () => false;
  const e = withRandom(() => t.exp.spawnEnemy(id, 16, 15, 30), seeded(5));
  e.noticed = true;
  return only(t, id, n, () => withRandom(() => {
    t.c.startBound(e, skill);
    const b = t.c.bound?.binders?.[0];
    assert.ok(b, `${id}：拘束が始まる`);
    const m0 = t.run.hero.mp;
    for (let i = 0; i < 4; i++) t.c.binderPulse(b, { id: 'steady', everySec: 1, amountMul: 1 }, 1);
    return m0 - t.run.hero.mp;
  }, seeded(7)));
}
function markDrain(id, skill, n) {
  const t = calm();
  t.c.climax.isClimax = () => false;
  const e = withRandom(() => t.exp.spawnEnemy(id, 16, 15, 30), seeded(5));
  e.noticed = true;
  return only(t, id, n, () => withRandom(() => {
    t.c.castSetup(e, skill);
    const k = t.c.strikes().find((x) => x.owner === e.id && x.mpRate > 0);
    assert.ok(k, `${id}：床が光る`);
    assert.equal(k.skillId, skill);
    const m0 = t.run.hero.mp;
    t.c.sigHit(e, k);
    return m0 - t.run.hero.mp;
  }, seeded(7)));
}
for (const id of ['roomMaid', 'hornNun', 'classRep'].filter((x) => ENEMIES.some((e) => e.id === x)).concat(ENEMIES.filter((e) => e.stage === 'brothel' && !e.fallenOf).slice(0, 2).map((e) => e.id))) {
  const D = ENEMIES.find((e) => e.id === id);
  const bind = D.bindSkills[0];
  const b0 = bindDrain(id, bind, null), b2 = bindDrain(id, bind, node(bind, 2));
  assert.ok(b2 > b0 * 1.4 && b2 < b0 * 2.05, `${id}：拘束の吸う量 ${b0} → ${b2}`);
  const sig = D.skills.find((s) => SKILL_DEFS[s]?.setup?.mpRate > 0 || (SKILL_DEFS[s]?.setup && SKILL_DEFS[s].setup.pattern === 'area'));
  if (!sig) continue;
  const m0 = markDrain(id, sig, null), m2 = markDrain(id, sig, node(sig, 2));
  assert.ok(m2 > m0 * 1.4 && m2 < m0 * 2.05, `${id}：床の予告の吸う量 ${m0} → ${m2}`);
}

// ---- 企みの子の札 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy(ENEMIES[0].id, 18, 15, 30);
  e.noticed = true;
  assert.equal(t.c.schemeIntent(e), null, 'ふだんは、いつもの札');
  e.schemeCall = { left: 2, hp0: e.hp };
  t.c.planIntents();
  assert.equal(e.intent.label, '相方を呼んでいる');
  e.schemeCall = null;
  t.exp.scheme = { id: 'x', kind: 'deadEnd', label: '行き止まりへ', ids: [e.id], phase: 'plan', left: 2, hp: {}, hits: 0 };
  t.c.planIntents();
  assert.equal(e.intent.label, '相談している');
  t.exp.scheme.phase = 'run';
  t.c.planIntents();
  assert.equal(e.intent.label, '行き止まりへ');
}

// ---- 前のセーブの、技の記録 ----
{
  const save = createDefaultSave();
  save.persistent.codex.entries = {
    tailMaw: { seen: true, seenSkills: ['tmLick', 'tmSwallow'], defeatsBySkill: { tmKiss: 3 } },
    tamer: { seen: true, seenSkills: ['tmLap', 'tmBig'] },
    hipDropNurse: { seen: true, seenSkills: ['hnDrop'] }
  };
  const out = migrate(migrate(structuredClone(save)));
  const E = out.persistent.codex.entries;
  assert.deepEqual(E.tailMaw.seenSkills, ['tmwLick', 'tmwSwallow']);
  assert.deepEqual(E.tailMaw.defeatsBySkill, { tmwKiss: 3 });
  assert.deepEqual(E.tamer.seenSkills, ['tmLap', 'tmBig'], '同じ頭文字でも、もとの子はそのまま');
  assert.deepEqual(E.hipDropNurse.seenSkills, ['hdnDrop']);
}
console.log('技の ID・ウェブのノード・企みの札：OK');
