// File: tools/test-lagoon-shots.mjs
// 2026-12-30：花ひらく水の都の 15 人の、リアルタイムの遠距離攻撃（data/lagoonShots.js・battle/girls/lagoon/shots.js・ui/lagoon/shotArt.js）
//   15 人とも撃てる・投げキッスではない（唇の印も出ない）・その子だけのおまけ・次から次へと飛んでこない・よその舞台には出ない
import assert from 'node:assert/strict';
import { plainFloor } from './testFixtures.mjs';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { SHOTS, SHOOTERS } from '../src/data/girlShots.js';
import { LAGOON_SHOTS, LAGOON_SHOT_FX } from '../src/data/lagoonShots.js';
import { LAGOON_IDS } from '../src/data/lagoonGirls.js';
import { outerNodes } from '../src/data/girlOuter.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { LAGOON_SHOT_HOOKS } from '../src/battle/girls/lagoon/shots.js';
import { rosesOf } from '../src/battle/girls/lagoon/shore.js';
import { FLOOR_THEMES } from '../src/data/floorThemes.js';
import { ATTR_WEAKNESS } from '../src/data/weaknesses.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { artPath } from '../src/ui/view/shots.js';
import { AIR_H } from '../src/ui/view/groundKit.js';
import { SHOT_ART } from '../src/ui/lagoon/shotArt.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const FX = LAGOON_SHOT_FX;

/** 平らな広い所。時計も「あとで」も、その場で進める */
function setup() {
  const save = createDefaultSave(), w = 41;
  save.currentRun.stageId = 'dungeon';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  plainFloor(exp);
  const m = exp.map;
  Object.assign(m, { columns: null, posts: null, columnLinks: [], arches: [], height: null, landmarks: [], scenery: [], frames: null, stairMeta: null, under: null, rooms: [], district: null });
  m.w = w; m.h = w;
  for (const k of ['tiles', 'deco', 'explored', 'visible', 'edge']) m[k] = new Uint8Array(w * w);
  for (let y = 1; y < w - 1; y++) for (let x = 1; x < w - 1; x++) m.tiles[y * w + x] = TILE.FLOOR;
  m.stairs = { x: 1, y: 1 };
  m.tiles[w + 1] = TILE.STAIRS;
  m.computeEdges();
  Object.assign(exp, { pickups: [], floorTraps: [], traps: [], hazards: [], specialTiles: [], terrain: [], strikes: [], barriers: [], waveQueue: [], halls: [], district: null, brothel: null, night: null, shots: [] });
  m.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  c.on('later', ({ fn }) => fn());
  exp.hero.moveTo(20, 20);
  exp.hero.setDir(1, 0);
  exp.refresh();
  return { save, exp, c, hero: exp.hero, map: m, run: save.currentRun };
}
const girl = (t, id, dx = 3, dy = 0) => { const u = t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30); u.noticed = true; return u; };
const hit = (t, e, s = {}) => t.c.shotHit(e, e.speciesId, { power: 1, size: 1, sp: e.speciesId, tx: t.hero.tx, ty: t.hero.ty, ...s });
/** その秒数だけ、弾の時計を進める */
const run = (t, sec) => { for (let i = 0; i < Math.ceil(sec / 0.05); i++) t.c.shotsUpdate(0.05); };

// ---- 表：15 人とも撃つ。投げキッスを持つ子は、いない。絵・音・せりふ・ウェブの名前がある ----
{
  assert.deepEqual(Object.keys(LAGOON_SHOTS).sort(), [...LAGOON_IDS].sort(), '15 人とも、撃てる');
  assert.deepEqual(Object.keys(FX).filter((id) => !LAGOON_SHOT_HOOKS[id]), [], 'おまけの数値は、しくみのある子だけ');
  const lines = [], arts = new Set();
  for (const id of LAGOON_IDS) {
    const D = SHOTS[id];
    assert.equal(D, LAGOON_SHOTS[id]);
    assert.ok(SHOOTERS.has(id), `${id}：撃つ子の一覧`);
    assert.ok(['heart', 'beam'].includes(D.kind) && !/[💋]/u.test(D.look.glyph), `${id}：投げキッスではない`);
    assert.ok(D.look.art === 'tape' || typeof SHOT_ART[D.look.art] === 'function', `${id}：飛ぶ小物の絵`);
    assert.ok(!arts.has(D.look.art), `${id}：ほかの子と、同じ小物ではない`); arts.add(D.look.art);
    assert.ok([undefined, 'hop', 'bounce', 'flutter', 'high'].includes(D.look.path), `${id}：飛び方`);
    for (const se of [D.se.throw, D.se.fly, D.se.aim, ...D.se.hit].filter(Boolean)) assert.ok(SE_TABLE[se], `${id}：音 ${se}`);
    assert.ok(ATTR_WEAKNESS[D.attr], `${id}：部位`);
    assert.ok(['snatch', 'fog', 'fullBurst', 'pull', 'own'].includes(D.streak.act) && D.streak.line && D.streak.label, `${id}：連続ヒット`);
    assert.ok(D.streak.act !== 'own' || typeof LAGOON_SHOT_HOOKS[id].shotStreak === 'function', `${id}：その子だけの行動`);
    assert.ok(LAGOON_SHOT_HOOKS[id].shotHit || LAGOON_SHOT_HOOKS[id].shotLand, `${id}：当たったときの、おまけ`);
    assert.equal(GIRL_KITS[id].shotHit, LAGOON_SHOT_HOOKS[id].shotHit, `${id}：しくみに、つながっている`);
    const n = outerNodes(id).cruel[1];
    assert.ok(n.effects[0].kind === 'shot' && !n.name.startsWith('遠くから'), `${id}：外周のノードの名前（${n.name}）`);
    assert.ok(D.lines.throw.length >= 4 && D.lines.hit.length >= 3 && D.lines.taunt.length >= 3 && D.lines.miss.length >= 2 && D.lines.love.length === 3, `${id}：せりふ`);
    for (const l of [...Object.values(D.lines).flat(), D.streak.line]) { assert.ok(!lines.includes(l), `同じせりふ：${l}`); lines.push(l); }
  }
}

// ---- 飛び方：手もとの高さから出て、胸の高さに着く。床より下へは、もぐらない ----
{
  for (const path of [undefined, 'hop', 'bounce', 'flutter', 'high']) {
    assert.ok(Math.abs(artPath(path, 0, 60, 48).h - 60) < 1 && Math.abs(artPath(path, 1, 60, 48).h - AIR_H) < 1, `${path}：手もとから、胸へ`);
    for (let v = 0; v <= 1.0001; v += 0.02) { const p = artPath(path, v, AIR_H, 48); assert.ok(p.h >= 0 && p.h < 170 && Math.abs(p.side) < 0.5, `${path}：${v.toFixed(2)} で、高さ ${p.h.toFixed(0)}`); }
  }
}

// ---- 15 人とも：構えて、飛ばして、当たる（我慢が減って、濃くなる）。どの向きから当たっても、唇の印は出ない ----
for (const id of LAGOON_IDS) {
  const t = setup(), D = SHOTS[id], e = girl(t, id);
  const marks = [];
  t.c.on('screenKissMark', () => marks.push('画面'));
  t.c.on('earKissMark', () => marks.push('耳'));
  const mp0 = t.c.hs.mp, d0 = t.run.expDensity ?? 0;
  e.shotSeen = 99; e.shotTimer = D.everySec;
  run(t, D.aimSec * B.shots.aimMul + 3 / (D.speedTiles * B.shots.speedMul) + 0.6);
  assert.ok(t.c.hs.mp < mp0, `${id}：当たると、我慢が減る`);
  assert.ok((t.run.expDensity ?? 0) > d0, `${id}：当たると、濃くなる`);
  assert.ok((e.shotStreak ?? 0) >= 1, `${id}：連続に数える`);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { t.hero.setDir(dx, dy); if (!t.c.bound && !t.c.solo) hit(t, e); }
  assert.deepEqual(marks, [], `${id}：唇の印は、出さない`);
}

// ---- よければ、当たらない ----
{
  const t = setup(), e = girl(t, 'flowerWolf', 4);
  e.shotSeen = 99; e.shotTimer = 99;
  run(t, SHOTS.flowerWolf.aimSec * B.shots.aimMul + 0.2);
  assert.equal(t.exp.shots.length, 1, '飛んでいる');
  t.hero.moveTo(20, 21);
  const mp0 = t.c.hs.mp;
  run(t, 4 / (SHOTS.flowerWolf.speedTiles * B.shots.speedMul) + 0.2);
  assert.ok(t.c.hs.mp === mp0 && !t.exp.shots.length && !(e.keenUntil >= 0), '1 歩よければ、何も起きない');
}

// ---- その子だけの、おまけ ----
{
  const at = (id, dx = 3, dy = 0) => { const t = setup(); return { ...t, t, e: girl(t, id, dx, dy) }; };
  { // マカロン：いつもの濃さに、さらに足す
    const a = at('sweetsBunny'), b = at('railingGal');
    for (const x of [a, b]) hit(x.t, x.e);
    assert.ok((a.run.expDensity ?? 0) > (b.run.expDensity ?? 0), 'マカロン：ほかの子より、濃くなる');
  }
  { // 靴：背中から当たると、重い
    const front = at('shoeCat'), back = at('shoeCat');
    back.hero.setDir(-1, 0);
    for (const x of [front, back]) hit(x.t, x.e);
    assert.ok(back.c.hs.mp < front.c.hs.mp, '靴：背中から当たると、重い');
  }
  { const x = at('beddingOnee'); hit(x.t, x.e); assert.ok(x.c.conditions.has('limp'), 'ひつじ：力が抜ける'); }
  { // パフ：落ちた所に粉が残る（よけても）
    const x = at('powderImp');
    x.exp.shots.push({ owner: x.e.id, sp: 'powderImp', fx: 23, fy: 20, tx: 20, ty: 22, t: 0, dur: 0.1, power: 1, size: 1, area: 0 });
    run(x.t, 0.3);
    assert.ok(x.c.terrain().some((o) => o.kind === 'powder' && o.x === 20 && o.y === 22), 'パフ：よけても、落ちた所に粉が残る');
  }
  { // 宝石の光：看板を選びやすくなる
    const x = at('jewelSeer');
    const w = () => { const a = [{ skillId: 'jwsSig', weight: 1 }]; GIRL_KITS.jewelSeer.weights.call(x.c, x.e, a, 3); return a[0].weight; };
    const w0 = w();
    hit(x.t, x.e);
    assert.equal(w(), w0 * FX.jewelSeer.sigMul, '宝石の光：つぎは、宝石が落ちてきやすい');
    x.exp.turnCount += FX.jewelSeer.turns + 1;
    assert.equal(w(), w0, '時間がたつと、戻る');
  }
  { // こうもり：紅の跡・少し治る。もう長い跡があれば、短くしない
    const x = at('rougeVampire');
    x.e.hp = Math.round(x.e.maxHp / 2);
    const h0 = x.e.hp;
    hit(x.t, x.e);
    assert.ok(x.c.rougeMark?.id === x.e.id && x.e.hp > h0, 'こうもり：跡がついて、彼女が少し治る');
    x.c.rougeMark.until = 999;
    hit(x.t, x.e);
    assert.equal(x.c.rougeMark.until, 999, 'もう付いている、長い跡は、そのまま');
  }
  { const x = at('tapeCat', 4); hit(x.t, x.e); assert.equal(chebyshev(x.e.tx, x.e.ty, x.hero.tx, x.hero.ty), 4 - FX.tapeCat.steps, '巻き尺：彼女のほうが、近づいてくる'); }
  { const x = at('windupLady', 0, 3); x.hero.setDir(1, 0); hit(x.t, x.e); assert.deepEqual([x.hero.dir.dx, x.hero.dir.dy], [0, 1], 'ボタン：彼女のほうを、向かされる'); }
  { // マニキュア：1 回ぶんずつ、看板の上限まで
    const x = at('nailArtist');
    hit(x.t, x.e);
    assert.equal(x.c.nailWet?.left, FX.nailArtist.hits, 'マニキュア：1 回ぶん');
    for (let i = 0; i < 6; i++) if (!x.c.bound && !x.c.solo) hit(x.t, x.e);
    assert.ok(x.c.nailWet.left <= 3, `上限は、看板と同じ（${x.c.nailWet.left}）`);
  }
  { // うきわ：近くの 1 人が詰めよる。遠い子・気づいていない子は、動かない
    const x = at('ferryCaptain'), a = girl(x.t, 'railingGal', 4, 3), b = girl(x.t, 'shoeCat', 6, 4);
    const d = (u) => chebyshev(u.tx, u.ty, x.hero.tx, x.hero.ty), a0 = d(a), b0 = d(b);
    hit(x.t, x.e);
    assert.equal((a0 - d(a)) + (b0 - d(b)), 1, 'うきわ：1 人だけが、1 歩');
    GIRL_KITS.ferryCaptain.shotStreak.call(x.c, x.e);
    assert.ok(a0 - d(a) >= 2 && b0 - d(b) >= 2, 'つづけて当たると、2 人が 2 歩ずつ');
  }
  { const x = at('roseWitch'), n = rosesOf(x.c, x.e); hit(x.t, x.e); assert.equal(x.e.roses, n + FX.roseWitch.roses, '薔薇：帽子の薔薇が、1 輪ふえる'); }
  { const x = at('wrapBunny'); const w0 = x.save.persistent.weak?.hand ?? 0; hit(x.t, x.e); assert.ok((x.save.persistent.weak?.hand ?? 0) > w0, 'ブーケ：手に弱くなる'); }
  { const x = at('railingGal'); hit(x.t, x.e); assert.ok(x.c.conditions.has('gazeLocked'), 'ウインク：見とれる'); }
  { // 花まり：匂いがついて、つぎの番は 1 マス多い
    const x = at('flowerWolf', 5);
    x.run.expDensity = 0;
    const d = () => chebyshev(x.e.tx, x.e.ty, x.hero.tx, x.hero.ty), d0 = d();
    GIRL_KITS.flowerWolf.act.call(x.c, x.e);
    assert.equal(d(), d0, '匂いがなければ、いつもどおり');
    x.e.keenUntil = x.exp.turnCount + 1;
    GIRL_KITS.flowerWolf.act.call(x.c, x.e);
    assert.ok(d() < d0, '花まり：匂いがつくと、足が速い');
  }
  { const x = at('parasolSuccubus', 4); hit(x.t, x.e); assert.equal(chebyshev(x.e.tx, x.e.ty, x.hero.tx, x.hero.ty), 4 - FX.parasolSuccubus.pull, '月の輪：1 マス、引き寄せられる'); }
}

// ---- 拘束・シーンの最中は、だれも動かさない（位置が変わるおまけだけ） ----
{
  for (const id of ['tapeCat', 'parasolSuccubus', 'ferryCaptain', 'windupLady']) {
    const t = setup(), e = girl(t, id, 4, 1), a = girl(t, 'railingGal', 4, 4);
    t.hero.setDir(-1, 0);
    const at = () => JSON.stringify([e.tx, e.ty, a.tx, a.ty, t.hero.tx, t.hero.ty, t.hero.dir]);
    t.c.defeated = true;
    const w = at();
    GIRL_KITS[id].shotHit.call(t.c, e, {});
    GIRL_KITS[id].shotStreak?.call(t.c, e);
    t.c.defeated = false;
    assert.equal(at(), w, `${id}：場面がふさがっているときは、動かない`);
  }
}

// ---- 次から次へと、飛んでこない：4 人いても、構えの間は crowdGap 秒より長い（挟み撃ちの合わせ構えは別） ----
withRandom(0.99, () => {
  const t = setup(), aims = [];
  const four = ['windupLady', 'railingGal', 'roseWitch', 'nailArtist'].map((id, i) => girl(t, id, 3 + (i % 2), i - 1));
  const mem = new Map();
  t.c.shotHit = () => {};
  for (let i = 0; i < 1200; i++) {
    t.c.shotsUpdate(0.05);
    for (const e of four) { if (e.shotAim != null && mem.get(e.id) == null) aims.push(i * 0.05); mem.set(e.id, e.shotAim); }
  }
  assert.ok(aims.length >= 8, `60 秒で、${aims.length} 回`);
  for (let i = 1; i < aims.length; i++) assert.ok(aims[i] - aims[i - 1] >= B.shots.multi.crowdGap - 0.06, `間が短い：${(aims[i] - aims[i - 1]).toFixed(2)} 秒`);
  assert.ok(B.shots.multi.crowdGap > B.shots.multi.gapSec);
});

// ---- 近づいてくる子は、撃つだけの子にならない（hold）・よその舞台には出ない ----
{
  const t = setup(), rate = (id) => { const e = girl(t, id, 3); let n = 0; for (let i = 0; i < 400; i++) n += t.c.shooterRest(e, 3) ? 1 : 0; return n / 400; };
  assert.ok(rate('tapeCat') < 0.25 && rate('flowerWolf') < 0.25 && rate('nailArtist') > 0.6, '橋の子は近づき、岸の子は、とどまって撃つ');
  assert.ok(FLOOR_THEMES.kissRain.notStages.includes('lagoon'), '投げキッスの雨は、水の都には降らない');
}
console.log('水の都の遠距離攻撃 OK');
