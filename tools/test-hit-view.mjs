// File: tools/test-hit-view.mjs
// 2026-12-22：当たったあとの見え方
//   ・倒した子の姿は、当たるまで残る（'enemyFell' → ui/dungeonView.js の addFallen）。当たって、つぶれて、弾けて消える
//   ・ダメージの数字が、消えるまで重ならない（ui/battleFx.js の damageSlot）
//   ・手前の子に隠れた主人公の輪郭（ui/heroOutline.js）：頭が隠れたときだけ
//   ・すぐ手前の子の名札は、主人公の顔にかけない（ui/dungeonView.js の layoutOverlays）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
globalThis.Path2D ??= class { arc() {} moveTo() {} lineTo() {} closePath() {} bezierCurveTo() {} quadraticCurveTo() {} ellipse() {} rect() {} addPath() {} };   // 画面の無いところで読む
const { BattleFx } = await import('../src/ui/battleFx.js');
const { DungeonView } = await import('../src/ui/dungeonView.js');
const { layoutOverlays } = await import('../src/ui/view/overlayLayout.js');
const { occludersOf, faceBlockTop } = await import('../src/ui/heroOutline.js');

const save = createDefaultSave();
save.currentRun.stageId = 'dungeon';
Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
const exp = new Exploration(B, save);
exp.startFloor(1);
exp.units = exp.units.filter((u) => u.kind === 'hero');
const c = exp.combat;
const { hero } = exp;
const girls = [[1, 0], [-1, 0], [0, 1]].map(([x, y]) => exp.spawnEnemy('fallenSister', hero.tx + x, hero.ty + y, 30)).filter(Boolean);
assert.equal(girls.length, 3);

// ---- 倒した瞬間に「倒れた」が届く：順番に当たる時刻と、当たる前の HP ----
const fell = [];
const stops = [];
c.on('enemyFell', (f) => fell.push({ ...f, still: exp.units.includes(f.unit) }));
c.on('hitStop', (h) => stops.push(h));
for (const g of girls) g.hp = g.maxHp = 200;
c.skillSeq = 0;
for (const g of girls) c.skillHit(g, 5000, 0);
assert.deepEqual(fell.map((f) => f.unit), girls, '3 人とも');
fell.forEach((f, i) => {
  assert.ok(f.still, 'まだ、いるうちに届く');
  assert.equal(f.was, 200, '前の HP');
  assert.ok(Math.abs(f.hitAt - stops[i].delay) < 1e-9, `当たる時刻と同じ（${f.hitAt} / ${stops[i].delay}）`);
  if (i) assert.ok(f.hitAt > fell[i - 1].hitAt, 'ひとりずつ');
});
assert.ok(!exp.units.some((u) => girls.includes(u)), 'しくみの上では、もういない');

// ---- 絵：当たるまで立っている → 当たって HP 0 → 弾けて消える ----
{
  const played = [];
  const view = Object.assign(Object.create(DungeonView.prototype), { B, fallen: [], viewFor: (u) => ({ play: (n) => played.push([u.id, n]) }) });
  const world = { units: exp.units };
  for (const f of fell) view.addFallen(f.unit, f.hitAt, f.was);
  view.addFallen(fell[0].unit, 0, 1);
  assert.equal(view.fallen.length, 3, '同じ子は 1 回だけ');
  const [a, , last] = view.fallen;
  view.updateFallen(0, 'm');
  assert.equal(view.drawnUnits(world).length, world.units.length + 3);
  assert.ok(view.isFallen(girls[2]) && last.unit.hp === 200 && last.unit.fallK === 0, '当たる前は、立ったまま・HP も前のまま');
  for (let t = 0; t < 10; t++) view.updateFallen(0, 'm');
  assert.equal(last.unit.fallK, 0, '時計が止まっているあいだは、進まない');
  let t = 0;
  let landedAt = null, goneAt = null;
  while (t < 4 && view.fallen.length) { view.updateFallen(1 / 60, 'm'); t += 1 / 60; if (landedAt == null && last.landed) landedAt = t; if (goneAt == null && !view.fallen.includes(last)) goneAt = t; }
  assert.ok(Math.abs(landedAt - fell[2].hitAt) < 0.03, `当たった時刻（${landedAt}）`);
  assert.ok(Math.abs(goneAt - fell[2].hitAt - B.hitSquash.popAt - B.hitSquash.popSec) < 0.04, `弾けて消えた時刻（${goneAt}）`);
  assert.deepEqual(played.map(([id, n]) => `${id}:${n}`), girls.map((g) => `${g.id}:hit`), 'ひとり 1 回、当たった姿');
  assert.equal(a.unit.hp, 0);
  assert.equal(view.drawnUnits(world), world.units, '終わったら、もとどおり');
  // 階が変わったら、残さない
  view.addFallen(girls[0], 1, 5);
  view.updateFallen(1 / 60, 'next');
  assert.equal(view.fallen.length, 0);
}

// ---- 数字：縦・横に並んだ子に、続けて当たっても、消えるまで重ならない ----
for (const [name, at] of [['横', [[0, 0], [64, 0], [128, 0]]], ['縦', [[0, 0], [0, 48], [0, 96]]], ['同じ子', [[0, 0], [0, 0], [0, 0], [0, 0]]]]) {
  const fx = new BattleFx(B, { hearts: null, kissMarks: null, getCam: () => ({ x: 0, y: 0 }), getSettings: () => ({ flashback: 'full' }) });
  at.forEach(([x, y], i) => fx.handle({ type: 'damage', delay: i * 0.12, x: 400 + x, y: 300 + y, text: '27', style: 'normal' }));
  let worst = 0;
  let seen = 0;
  for (let t = 0; t < 1.6; t += 1 / 30) {
    fx.update(1 / 30);
    const list = fx.items.filter((d) => d.kind === 'damage' && d.age < d.life * 0.8);
    seen = Math.max(seen, list.length);
    const box = (d) => { const p = fx.toScreen(d.x, d.y); const s = fx.scaleAt(d.x, d.y); const u = d.age / d.life; return { x: p.x + d.dx * s, y: p.y - 48 * (1 - (1 - u) ** 2) * s, w: 13 * s, h: 11 * s }; };
    for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) {
      const p = box(list[i]), q = box(list[j]);
      worst = Math.max(worst, Math.min(p.w + q.w - Math.abs(p.x - q.x), p.h + q.h - Math.abs(p.y - q.y)));
    }
  }
  assert.equal(seen, at.length, `${name}：全部出た`);
  assert.ok(worst <= 0, `${name}：重なり ${worst.toFixed(1)} px`);
}

// ---- 輪郭：手前に重なっている子だけ ----
{
  const at = (kind, x, y, more = {}) => ({ unit: { kind, ...more }, v: null, q: { x, y, s: 1 } });
  const h = at('hero', 100, 100);
  const front = at('enemy', 106, 112);   // 高い床の子など
  const r = occludersOf(h, [at('enemy', 100, 70), h, front, at('enemy', 400, 130), at('enemy', 100, 120, { cloaked: true }), at('enemy', 100, 120, { fallK: 0.5 })], B);
  assert.deepEqual(r.list, [front], '手前で、重なっている子だけ（奥・遠く・見えない・消えかけは、数えない）');
  assert.ok(r.share > B.render.heroOutline.minShare);
  assert.equal(occludersOf(h, [front, h], B).share, 0, '奥の子だけなら、出さない');
  // 小さくされて、頭が、手前の子の顔と重なった：その子の頭の上の印に
  const near = at('enemy', 100, 134);
  const small = { ...h, k: 0.6 };
  assert.ok(occludersOf(small, [small, near], B).share >= B.render.heroOutline.minShare, '小さいと、隠れる');
  assert.equal(faceBlockTop(small, [near], B), 134 - B.tile.spriteH);
  assert.equal(faceBlockTop(h, [at('enemy', 118, 120)], B), null, '顔がずれていれば、輪郭');
  assert.ok(occludersOf(h, [h, at('enemy', 100, 164)], B).share < B.render.heroOutline.minShare, 'ふつうに手前に立っている子なら、頭は見えているので、出さない');
}
// ---- 名札：真ん前の子だけ、足もとへ ----
{
  const H = B.tile.spriteH;
  const T = B.tile.size;
  const hero = { x: 600, y: 360, h: H };
  const girl = (dx, dy, intent = null) => ({ unit: { name: '堕ちたシスター', intent }, x: hero.x + dx * T, y: hero.y + dy * T, h: H });
  const face = { x0: hero.x - 12, x1: hero.x + 12, y0: hero.y - H, y1: hero.y - H * 0.5 };
  const covers = (b) => b.x0 < face.x1 && b.x1 > face.x0 && b.y0 < face.y1 && b.y1 > face.y0;
  const south = girl(0, 1, { kind: 'special' });
  const north = girl(0, -1);
  layoutOverlays([south, north], B);
  assert.ok(covers(south.box), '前は、顔にかかっていた');
  layoutOverlays([south, north], B, hero);
  assert.ok(!covers(south.box) && south.box.y0 > south.y, '足もとの下へ');
  assert.ok(north.ly <= 0, '奥の子は、いつもの所');
  // 下ろした先に、もっと手前の子の札があるなら、いつもの所のまま（重ねない）
  const far = girl(0, 3);
  far.y = south.y + 8 + 74 + 40;
  layoutOverlays([south, far], B, hero);
  const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  assert.ok(!hit(south.box, far.box), '札どうしは、重ならない');
  // 1 マス離れた子は、顔に届かないので、いつもの所
  const two = girl(0, 2);
  layoutOverlays([two], B, hero);
  assert.equal(two.ly, 0);
}
console.log('test-hit-view: ok');
