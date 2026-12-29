// File: tools/test-domain-swell.mjs
// こぼれるほど、広がる蜜室（2026-12-30。docs/girl-domains.md）：5×5 で開く・こぼれると 1 マス広がる・叩くと縮む・縮んではみ出すと消える・
//   どの大きさから閉じても、もとの地図に戻る・広がる 1 周だけが、あとから塗りかわって見える
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { STAGES } from '../src/data/stages.js';
import { GIRL_DOMAIN_IDS, girlDomainOf } from '../src/data/girlDomains.js';
import { DECO, TILE } from '../src/dungeon/tiles.js';
import { DOM, domainKind } from '../src/dungeon/domainGround.js';
import { bfsDistances, chebyshev } from '../src/dungeon/gridMath.js';
import { mulberry32 } from '../src/core/util.js';
import { awake, onFloor, room } from './domain-fixture.mjs';

globalThis.Path2D ??= class { addPath() {} };   // 形の表（fxShapes.js）が、読み込むときに使う
const { domainLayerMethods } = await import('../src/ui/domain/layer.js');
const G = B.girlDomain, W = G.traits.swell;
const keys = ['tiles', 'deco', 'visible', 'explored', 'edge'];
const snap = (m, ks = ['tiles', 'deco']) => ({ ...Object.fromEntries(ks.map((k) => [k, [...m[k]]])), cols: m.columns?.size ?? 0, links: m.columnLinks.length, arches: m.arches.length });
const swellers = GIRL_DOMAIN_IDS.filter((id) => girlDomainOf(id).traits.includes('swell'));
assert.ok(swellers.includes('gooGirl') && swellers.includes('traineeSuccubus'));
assert.deepEqual([W.from, W.to], [2, 5], '5×5 から 11×11');

// ---- こぼれると広がり、叩くと縮む ----
for (const id of swellers) {
  const t = room(id), { c, exp, map, e, hero } = t;
  awake(t);
  const s0 = snap(map), z = c.girlDomainOpen(e);
  assert.ok(z?.swell && z.r === 2, `${id}：5×5 で開く`);
  hero.moveTo(z.cx - 1, z.cy); e.moveTo(z.cx, z.cy); exp.refresh();
  const turn = () => { exp.turnCount += 1; c.girlDomainTurn(e, true); };
  turn();
  assert.equal(z.r, 2, 'こぼれなければ、広がらない');
  let made = 0;
  for (let i = 0; i < 40 && !made; i++) made = c.spillFrom(e, 3) + c.spillFrom(e, 2);   // 1 ターンに 2 回こぼれても
  assert.ok(made > 0 && z.r === 2, 'こぼれた、そのときは、まだ');
  turn();
  assert.equal(z.r, 3, 'ターンの終わりに、1 マス広がる');
  turn();
  assert.equal(z.r, 3, '1 回ぶんだけ');
  assert.equal(exp.terrain.find((x) => x.real && x.owner === e.id).r, 3, 'その子のしくみが見る範囲も');
  c.domainFed(); exp.turnCount += 1; c.girlDomainTurn(e, false);
  assert.equal(z.r, 4, '捕まっているあいだ（手がふさがっているあいだ）も、広がる');
  for (let i = 0; i < 6; i++) { c.domainFed(); turn(); }
  assert.equal(z.r, W.to, '11×11 まで');
  assert.equal([...map.deco].filter((d) => [DECO.DOMAIN, DECO.DOMDEEP, DECO.DOMPROP].includes(d)).length, 121);
  assert.ok(z.props.length >= 3, '広がるうちに、置き物が立つ');
  assert.equal(new Set(z.props.map((p) => p.v)).size, z.props.length);
  // 主人公が外にいるあいだのこぼれは、数えない
  hero.moveTo(2, t.cx); exp.refresh(); c.domainFed();
  assert.ok(!z.fed);
  hero.moveTo(z.cx - 1, z.cy); exp.refresh();
  // 叩く：1 ターンに 1 回だけ縮む。拘束のあいだは、縮まない
  c.bound = { binders: [] };
  c.domainHurt(e); exp.refresh();
  assert.equal(z.r, W.to);
  c.bound = null;
  exp.refresh();
  assert.equal(z.r, W.to - 1, '叩かれると、1 マス縮む');
  c.domainHurt(e); exp.refresh();
  assert.equal(z.r, W.to - 1, '同じターンに、もう一度は縮まない');
  for (let i = 0; i < 8; i++) { exp.turnCount += 1; c.domainHurt(e); exp.refresh(); }
  assert.ok(z.live && z.r === W.from, '5×5 より小さくは、ならない');
  // 壁に戻ったマスにいた主人公・雫は、近くの床へ
  c.domainFed(); turn();
  const opened = () => { const out = []; for (let y = z.cy - 3; y <= z.cy + 3; y++) for (let x = z.cx - 3; x <= z.cx + 3; x++) if (chebyshev(x, y, z.cx, z.cy) === 3 && map.isWalkable(x, y) && s0.tiles[y * map.w + x] === TILE.WALL) out.push({ x, y }); return out; };   // 外側の 1 周の、壁だったマス
  const [at, by] = opened();
  assert.ok(at && by);
  hero.moveTo(at.x, at.y); c.spills().length = 0; c.spills().push({ x: by.x, y: by.y, kind: 'exp', exp: 5, count: 1, born: 0, seed: 1 });
  exp.turnCount += 1; exp.refresh(); c.domainHurt(e); exp.refresh();
  assert.ok(z.r === 2 && map.isWalkable(hero.tx, hero.ty) && !(hero.tx === e.tx && hero.ty === e.ty));
  for (const s of c.spills()) assert.ok(map.isWalkable(s.x, s.y));
  // はみ出すと、消える
  c.domainFed(); hero.moveTo(z.cx, z.cy); exp.refresh(); c.domainFed(); turn();
  assert.equal(z.r, 3);
  const w = opened()[0];
  e.moveTo(w.x, w.y);
  exp.turnCount += 1; c.domainHurt(e); exp.refresh();
  assert.ok(z.live && chebyshev(e.tx, e.ty, z.cx, z.cy) <= 2, '壁に戻るマスにいた子は、中へ押し戻される');
  c.domainFed(); turn();
  assert.ok(s0.tiles[t.cx * map.w + z.cx - 3] === TILE.FLOOR && Math.abs(t.cx - z.cy) <= 2, '西は、外の通路');
  e.moveTo(z.cx - 3, t.cx);
  exp.turnCount += 1; c.domainHurt(e); exp.refresh();
  assert.ok(!z.live && z.why === 'slip', '縮んで、その子がはみ出すと、消える');
  assert.deepEqual(snap(map), s0, 'もとの地図');
}

// ---- 叩いたときの知らせが、ほんとうに届く ----
{
  const t = room('gooGirl'), { c, exp, e } = t;
  awake(t);
  const z = c.girlDomainOpen(e);
  e.moveTo(z.cx, z.cy); t.hero.moveTo(z.cx - 1, z.cy); exp.refresh();
  c.domainResize(z, 1);
  e.maxHp = 1e9; e.hp = 1e9;
  c.onEnemyDamaged(e, 5);
  exp.refresh();
  assert.equal(z.r, 2);
}

// ---- ほんとうの階：広げて縮めて、どの大きさから閉じても、もとどおり。道は切れない。描くあいだの差しかえも、かならず戻る ----
{
  const clock = globalThis.performance, real = clock.now.bind(clock);
  let now = 1e6, grown = 0, tried = 0;
  clock.now = () => now;
  try {
    for (const s of STAGES) for (let floor = 1; floor <= 2; floor++) {
      const t = onFloor(s.id, floor, 'gooGirl', 5000 + floor), { map, exp, c, hero } = t, rnd = mulberry32(floor * 31 + s.id.length), view = { ...domainLayerMethods };
      const dist = () => bfsDistances(map.w, map.h, (x, y) => map.isWalkable(x, y), hero.tx, hero.ty), d0 = dist(), spots = [];
      for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (map.isWalkable(x, y) && map.tileAt(x, y) === TILE.FLOOR && !map.heightAt(x, y) && !exp.inSafeRoom(x, y) && d0[y * map.w + x] >= 0) spots.push({ x, y });
      const frame = (look) => { const a = snap(map, keys), back = view.domainFrame(map); try { look?.(); } finally { back?.(); } assert.deepEqual(snap(map, keys), a, '描いたあと、地図は、もとに戻る'); };
      for (let k = 0; k < 5; k++) {
        const a = spots[Math.floor(rnd() * spots.length)], near = spots.filter((q) => chebyshev(q.x, q.y, a.x, a.y) === 1);
        if (!near.length) continue;
        const b = near[Math.floor(rnd() * near.length)];
        exp.units = [hero];
        hero.moveTo(a.x, a.y);
        const e = awake({ c }, exp.spawnEnemy('gooGirl', b.x, b.y, 30));
        exp.refresh();
        const before = snap(map), reach0 = dist(), z = c.girlDomainOpen(e);
        tried += 1;
        if (!z) continue;
        frame();
        now += 3000;
        frame();
        const steps = [1, 1, 1, -1, 1, -1, -1, 1].slice(0, 2 + Math.floor(rnd() * 7));
        for (const d of steps) {
          const ringOf = (r) => { const out = []; for (let y = z.cy - r; y <= z.cy + r; y++) for (let x = z.cx - r; x <= z.cx + r; x++) if (chebyshev(x, y, z.cx, z.cy) === r) out.push([x, y]); return out; };
          const old = snap(map), r0 = z.r, ok = c.domainResize(z, d);
          exp.refresh();
          if (!z.live) break;   // 縮んで、はみ出した
          if (!ok) { assert.equal(z.r, r0); continue; }
          if (d > 0) grown += 1;
          assert.equal(z.r, r0 + d);
          const reach = dist();
          for (let i = 0; i < reach0.length; i++) if (reach0[i] >= 0 && map.deco[i] !== DECO.DOMPROP && reach[i] < 0 && map.isWalkable(i % map.w, Math.floor(i / map.w))) assert.fail(`${s.id} ${floor} 階：行けた所へ、行けなくなった`);
          assert.ok(map.isWalkable(hero.tx, hero.ty) && map.isWalkable(e.tx, e.ty));
          for (const p of z.props) assert.equal(domainKind(z, p.x, p.y), DOM.PROP);
          // 変わった、そのとき：広がる 1 周は、まだもとの姿（ふちの壁だった所は、沈みはじめ）・縮む 1 周は、まだ蜜室
          const ring = ringOf(Math.max(r0, z.r)), was = (x, y) => old.deco[y * map.w + x], look = (x, y) => map.deco[y * map.w + x];
          frame(() => { for (const [x, y] of ring) if (map.inBounds(x, y) && d < 0 && [DECO.DOMAIN, DECO.DOMDEEP, DECO.DOMPROP].includes(was(x, y)) && map.tiles[y * map.w + x] !== TILE.STAIRS) assert.equal(look(x, y), was(x, y), '縮むところ：まだ蜜室'); });
          now += 3000;
          frame(() => { for (const [x, y] of ring) if (d < 0 && map.inBounds(x, y)) assert.ok(![DECO.DOMAIN, DECO.DOMDEEP, DECO.DOMPROP].includes(look(x, y)), '縮みきった：もとの床と壁'); });
        }
        if (z.live) c.girlDomainDrop();
        frame();
        now += 3000;
        frame();
        assert.deepEqual(snap(map), before, `${s.id} ${floor} 階：もとの地図に戻る`);
        assert.equal(map.domains?.length ?? 0, 0);
      }
    }
  } finally { clock.now = real; }
  assert.ok(grown > 25, `広がった回数が、少ない（${grown}・開こうとした ${tried}）`);
}
console.log('domain-swell: ok');
