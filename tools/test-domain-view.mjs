// 女の子の蜜室の絵（2026-12-30。ui/domain/・docs/girl-domains.md）：見た目の表の部品が、ぜんぶある・描くあいだだけ差しかえた地図が、かならずもとに戻る・
//   子ごとの広がり方で変わる・子ごとの見せ場（113 とおり）がある・もとの飾りは蜜室の下で出ない。絵そのものは描かない（ブラウザで見る）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { DOMAIN_OPEN } from '../src/data/domainLooks.js';
import { DOMAIN_STAGE_IDS, SPREADS, domainStageOf, spreadDelay } from '../src/data/domainStages.js';
import { GIRL_DOMAIN_IDS, girlDomainOf } from '../src/data/girlDomains.js';
import { DECO, TILE } from '../src/dungeon/tiles.js';
import { DOM, domainKind } from '../src/dungeon/domainGround.js';

globalThis.Path2D ??= class { addPath() {} };   // 形の表（fxShapes.js）が、読み込むときに使う
const { domainLayerMethods } = await import('../src/ui/domain/layer.js');
const { domainCovers, outOfDomain } = await import('../src/ui/domain/cover.js');
const { LOOKS, lookOfZone } = await import('../src/ui/domain/looks.js');
const { FLOOR } = await import('../src/ui/domain/floors.js');
const { WALL } = await import('../src/ui/domain/walls.js');
const { PROP } = await import('../src/ui/domain/props.js');
const { SHAPES } = await import('../src/ui/fxShapes.js');
const { stageKnown, drawDomainCast, drawDomainClash, drawDomainStage } = await import('../src/ui/domain/stages.js');
const { DOMAIN_MATERIALS } = await import('../src/core/synth/domain.js');

// ---- 見せ場の表：全員に、その子だけの組み合わせがある ----
{
  const seen = new Map(), mains = new Map();
  for (const id of GIRL_DOMAIN_IDS) {
    assert.ok(DOMAIN_STAGE_IDS.includes(id), `${id}：見せ場が、表に無い`);
    const S = domainStageOf(id), key = `${S.main.act}:${S.main.what}`;
    assert.ok(SPREADS[S.spread], `${id}：広がり方「${S.spread}」`);
    assert.ok(DOMAIN_MATERIALS.includes(S.mat), `${id}：音の素材「${S.mat}」`);
    for (const p of [S.main, S.sub]) assert.ok(stageKnown(p), `${id}：描き方が無い「${p.act}:${p.what}」`);
    const all = [S.spread, key, `${S.sub.act}:${S.sub.what}`, S.mat].join('|');
    assert.ok(!seen.has(all), `${id}：${seen.get(all)}と、まったく同じ`);
    seen.set(all, id);
    mains.set(key, [...(mains.get(key) ?? []), id]);
  }
  for (const [k, ids] of mains) assert.ok(ids.length <= 2, `見せ場「${k}」が、${ids.length} 人で同じ（${ids.join('・')}）`);
  const o = { gx: 1, gy: -2, hx: -1, hy: 1, s: 13 };
  for (const kind of Object.keys(SPREADS)) {
    const d = [];
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) d.push(spreadDelay(kind, x, y, 4, o, 1));
    assert.ok(d.every((v) => v >= 0 && v <= 1), `広がり方「${kind}」：0〜1 秒`);
    assert.ok(Math.min(...d) < 0.25 && Math.max(...d) > 0.6, `広がり方「${kind}」：すぐ始まって、だんだん広がる（${Math.min(...d).toFixed(2)}〜${Math.max(...d).toFixed(2)}）`);
  }
}

// ---- 見た目の表 ----
const used = new Set();
for (const id of GIRL_DOMAIN_IDS) {
  const D = girlDomainOf(id), K = LOOKS[D.look];
  assert.ok(K, `${id}：見た目「${D.look}」が、表に無い`);
  used.add(D.look);
  const P = lookOfZone({ look: D.look, tone: D.tone, color: '#ff8fc0', glow: '#ffd6ec' });
  for (const k of ['base', 'deepCol', 'shine', 'wallCol', 'trim', 'bloom', 'col', 'glow']) assert.match(P[k], /^#[0-9a-f]{6}$/i, `${id}：色 ${k}`);
}
for (const [name, K] of Object.entries(LOOKS)) {
  assert.ok(FLOOR[K.floor], `${name}：床「${K.floor}」`);
  assert.ok(WALL[K.wall], `${name}：壁「${K.wall}」`);
  assert.ok(SHAPES[K.air], `${name}：舞う粒「${K.air}」`);
  assert.ok(K.props.length >= 2 && K.props.every((p) => PROP[p]), `${name}：置き物`);
  assert.ok(used.has(name), `${name}：だれも使わない`);
}

// ---- 広がっているあいだの地図 ----
const clock = globalThis.performance, real = clock.now.bind(clock);
let now = 1e6;
clock.now = () => now;
try {
  for (const stageId of ['dungeon', 'meadow', 'mansion', 'brothel', 'academy', 'lagoon']) {
    let done = 0;
    for (let seed = 1; seed <= 6 && !done; seed++) {
      const save = createDefaultSave();
      save.currentRun.stageId = stageId;
      save.currentRun.seed = seed;
      const exp = new Exploration(B, save);
      exp.startFloor(2);
      const { map, hero, combat: c } = exp;
      c.later = (_s, fn) => fn();
      exp.units = exp.units.filter((u) => u === hero);
      const spots = [];
      for (let y = 4; y < map.h - 4; y++) for (let x = 4; x < map.w - 5; x++) if (map.isWalkable(x, y) && map.isWalkable(x + 1, y) && !map.heightAt(x, y) && !map.heightAt(x + 1, y) && map.tileAt(x, y) !== TILE.STAIRS && map.tileAt(x + 1, y) !== TILE.STAIRS) spots.push([x, y]);
      for (const [x, y] of spots.filter((_, i) => i % 7 === 0).slice(0, 30)) {
        hero.moveTo(x, y);
        const e = exp.spawnEnemy('glassSaint', x + 1, y, 30);
        if (!e) continue;
        e.domainLearned = true;
        const keys = ['tiles', 'deco', 'explored', 'visible', 'edge'], snap = () => keys.map((k) => [...map[k]]);
        const old = snap(), view = { ...domainLayerMethods };
        const z = c.girlDomainOpen(e);
        if (!z || !z.kinds.includes(DOM.OPENED)) { c.girlDomainDrop(); exp.removeUnit(e); map.domains = null; continue; }
        const logic = snap();
        const frame = (look) => { const back = view.domainFrame(map); try { look?.(); } finally { back?.(); } };
        const wall = [];
        for (let yy = z.cy - z.r; yy <= z.cy + z.r; yy++) for (let xx = z.cx - z.r; xx <= z.cx + z.r; xx++) if (domainKind(z, xx, yy) === DOM.OPENED) wall.push([xx, yy, spreadDelay(domainStageOf('glassSaint').spread, xx - z.cx, yy - z.cy, z.r, { gx: z.from.x - z.cx, gy: z.from.y - z.cy, hx: z.hero.x - z.cx, hy: z.hero.y - z.cy, s: (z.cx * 7 + z.cy * 13) % 97 }, DOMAIN_OPEN.spread)]);   // 変わりはじめる時刻
        // 開いた瞬間：見えている地図は、もとのまま
        frame(() => {
          for (const [xx, yy] of wall) assert.equal(map.tileAt(xx, yy), TILE.WALL, '開いた瞬間は、まだ壁に見える');
          for (const i of map.tiles.keys()) assert.equal(map.tiles[i], old[0][i]);
          assert.ok(!domainCovers(map, z.cx, z.cy));
        });
        assert.deepEqual(snap(), logic, '描いたあと、地図は、もとに戻る');
        // 途中：まん中から、届いたマスだけ
        const mid = DOMAIN_OPEN.spread * 0.55;
        now += mid * 1000;
        frame(() => { for (const [xx, yy, d] of wall) if (Math.abs(d - mid) > 0.02) assert.equal(map.tileAt(xx, yy) === TILE.WALL, d > mid, `${d.toFixed(2)} 秒めに変わるマス`); });
        assert.ok(wall.some((w) => w[2] > mid) && wall.some((w) => w[2] < mid), '一度には、変わらない');
        assert.deepEqual(snap(), logic, '途中でも、もとに戻る');
        // 広がりきった
        now += 3000;
        frame(() => {
          assert.ok(domainCovers(map, z.cx + z.r + 1, z.cy) && !domainCovers(map, z.cx + z.r + 2, z.cy), 'ふちの壁までが、蜜室');
          assert.deepEqual(outOfDomain(map, [{ x: z.cx, y: z.cy }, { x: z.cx + 9, y: z.cy }], (o) => [[o.x, o.y]]), [{ x: z.cx + 9, y: z.cy }]);
          assert.deepEqual(snap(), logic);
          if (z.props.length) assert.equal(view.domainSkin({ map }, z.props[0].x, z.props[0].y)?.prop, true);
        });
        assert.ok(!domainCovers(map, z.cx, z.cy), '描いていないあいだは、何もかからない');
        // 描いている途中で失敗しても、戻る
        assert.throws(() => frame(() => { throw new Error('x'); }));
        // 閉じる：来た順と、逆に
        c.girlDomainClose(z, { quiet: true });
        const shut = snap();
        now += 60;
        frame(() => { for (const [xx, yy, d] of wall) if (d < mid) assert.equal(map.tileAt(xx, yy), TILE.FLOOR, '閉じはじめ：はじめに変わった所は、まだ蜜室'); });
        assert.deepEqual(snap(), shut);
        now += 3000;
        frame(() => assert.deepEqual(snap(), shut));
        assert.equal(map.domains.length, 0, '描き終えた蜜室は、片づける');
        assert.ok(!map.deco.includes(DECO.DOMAIN));
        done += 1;
        break;
      }
    }
    assert.ok(done, `${stageId}：開ける所が見つからない`);
  }
} finally { clock.now = real; }
console.log('test-domain-view: ok');
