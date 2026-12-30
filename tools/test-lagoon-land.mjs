// File: tools/test-lagoon-land.mjs
// 水の都の、段々に上がっていく地面（2026-12-30。docs/new-girls-3/water-city.md）
//   入口から出口へ、上がるだけ・花の咲く 9×9 マスは、ぜんぶ同じ高さ・石段の行には、置き物も橋も柱も無い（月の水殿の大きな橋だけは、橋のまま上がる）・舟の宿だけ平ら
//   カメラ：足もとの高さ・マウスの当たり・床の絵を貼る行が、食いちがわない（ui/landProfile.js・ui/perspective.js）・ふつうの蜜室も、石段にかからない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { flatRows, stepRow } from '../src/dungeon/landRows.js';
import { planDomain, openDomainGround, closeDomainGround } from '../src/dungeon/domainGround.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { landOf, landProfile, riserTops, RISER } from '../src/ui/landProfile.js';
import { persp } from '../src/ui/perspective.js';
import { spawnWeightsFor } from '../src/data/stages.js';

const SC = B.stages.lagoon, ALL = [...Object.keys(SC.terrains), SC.lastTerrain], FLAT = ['boatInn'], T = B.tile.size, P = B.render.persp, r = B.girlDomain.r;
const weights = spawnWeightsFor(null, B, 'lagoon'), base = 1 + Math.floor(Math.random() * 1e6);
const make = (t, n) => { const last = t === SC.lastTerrain; return new FloorMap(generateFloor(n, last ? SC.dungeon.floorsPerDungeon : 2, B, weights, {}, null, 'lagoon', null, { terrain: last ? null : t })); };

// ---- 地図 ----
for (const [k, t] of ALL.entries()) for (let n = 0; n < 4; n++) {
  const m = make(t, (base + n) * 7919 + k), L = m.district.land, tag = `${t} ${(base + n) * 7919 + k}`;
  if (FLAT.includes(t)) { assert.ok(!L?.length && !landOf(m, T, P.landRise), `${tag}：つながれた舟は、同じ水に浮いているので平ら`); continue; }
  assert.ok(L.length >= 4, `${tag}：石段は、島ごとに 1 つ（${L.length}）`);
  for (let i = 1; i < L.length; i++) assert.ok(L[i].y + L[i].rows < L[i - 1].y, `${tag}：南から北へ`);
  assert.ok(m.start.y >= L[0].y + L[0].rows && m.stairs.y < L.at(-1).y, `${tag}：入口はいちばん下・出口はいちばん上`);
  const d = bfsDistances(m.w, m.h, (x, y) => m.isWalkable(x, y), m.start.x, m.start.y);
  assert.ok(d[m.stairs.y * m.w + m.stairs.x] > 0, `${tag}：出口まで行ける`);
  for (const s of m.district.shores) assert.ok(flatRows(m, s.cy - r, s.cy + r) && !stepRow(m, s.y), `${tag}：花の咲くマスは、ぜんぶ同じ高さ`);
  for (const s of L) for (let y = s.y; y < s.y + s.rows; y++) {
    let wide = 0;
    for (let x = 0; x < m.w; x++) {
      const i = y * m.w + x, q = m.deco[i];
      if (m.tiles[i] !== TILE.WALL) { wide += 1; assert.ok(t === SC.lastTerrain || (q !== DECO.BRIDGE && q !== DECO.LILYPAD), `${tag}：石段の行に、橋・葉がある（${x},${y}）`); assert.ok(!m.columns?.has(i), `${tag}：石段の行に、柱がある`); } else assert.ok([DECO.LAKE, DECO.NONE].includes(q), `${tag}：石段の行に、置き物・舟がある（${x},${y}：${q}）`);
    }
    assert.ok(wide >= 5, `${tag}：石段は、はばが広い（${wide}）`);
  }
  // ふつうの子の蜜室も、石段にかからない（1 つの蜜室は、ぜんぶ同じ高さ）
  let opened = 0;
  for (let y = 2; y < m.h - 2; y += 1) for (let x = 2; x < m.w - 2; x += 3) {
    if (!m.isWalkable(x, y) || m.tileAt(x, y) !== TILE.FLOOR || !m.isWalkable(x + 1, y)) continue;
    const plan = planDomain(m, { x, y }, { x: x + 1, y }, { r, minFloor: B.girlDomain.minFloor, deep: r - B.girlDomain.inset });
    if (!plan) continue;
    opened += 1;
    assert.ok(flatRows(m, plan.cy - r, plan.cy + r), `${tag}：蜜室が、石段にかかった`);
    assert.ok(Math.max(Math.abs(plan.cx - x - 1), Math.abs(plan.cy - y)) <= r - B.girlDomain.inset, `${tag}：主人公は、ふちより内側`);
  }
  assert.ok(opened > 20, `${tag}：蜜室を開ける所が、少ない（${opened}）`);
  // 開いて閉じても、段はそのまま
  const s = m.district.shores[0], z = openDomainGround(m, planDomain(m, s, s, { r, minFloor: 1 }) ?? assert.fail(`${tag}：岸で開けない`), {});
  closeDomainGround(m, z);
  assert.deepEqual(m.district.land, L);
}

// ---- 地面の形：北へ行くほど高い。石段の絵の高さは、マスのまん中で、足もとの高さと同じ ----
const steps = [{ y: 53, rows: 3 }, { y: 37, rows: 2 }, { y: 21, rows: 3 }], rise = P.landRise, land = landProfile(steps, T, rise);
const knotAt = (v) => { const K = land.knots; for (let i = 0; i + 1 < K.length; i++) if (v <= K[i][0] && v >= K[i + 1][0]) return K[i][1] + ((K[i + 1][1] - K[i][1]) * (K[i][0] - v)) / Math.max(1e-9, K[i][0] - K[i + 1][0]); return NaN; };
assert.equal(land.top, rise * 8);
for (let v = 62 * T; v > 0; v -= 5) assert.ok(land.at(v - 5) >= land.at(v), '北へ行くほど、高い');
for (let y = 0; y < 62; y++) assert.ok(Math.abs(land.at((y + 0.5) * T) - knotAt((y + 0.5) * T)) < 0.51, `${y} 行め：足が、石段から浮かない`);
assert.ok(riserTops(T).every((t) => t > 0 && t + RISER < T));

// ---- カメラ：地面の点 → 画面 → 地面。どこに立っても、もどる ----
const cam = (y, on = land) => { persp.land = on; persp.oy = 0; persp.setup(P, 1280, 720, 640, y * T, T, on ? on.at(y * T) : 0); };
try {
  for (const y of [58.9, 55.4, 54.2, 52.9, 46.1, 38.3, 30, 22.2, 8]) {
    cam(y);
    const me = persp.ground(640, y * T);
    assert.ok(Math.abs(me.y - P.targetY * 720) < 1, `主人公は、いつも画面の同じ所（${me.y}）`);
    let seen = 0;
    for (let v = (y + 2.5) * T; v > (y - 12) * T; v -= 23) for (const x of [200, 640, 1100]) {
      const q = persp.ground(x, v);
      if (q.z < 60 || q.y < 0 || q.y > 720) continue;
      const g = persp.fromScreen(q.x, q.y);
      assert.ok(g && Math.abs(g.x - x) < 0.6 && Math.abs(g.y - v) < 0.6, `(${x}, ${v.toFixed(0)})：マウスの当たりが、ずれた（${g?.x}, ${g?.y}）`);
      seen += 1;
    }
    assert.ok(seen > 40);
    // 床の絵を貼る行：手前から奥へ、とばずに進む。平らな行では、マウスの当たりと同じ
    const rows = persp.landRows(720, 1);
    let last = Infinity;
    for (let i = 719; i >= 0; i--) { const t = rows[i * 2], gy = rows[i * 2 + 1]; if (!t) break; assert.ok(gy <= last + 0.01, '行の順'); last = gy; const f = persp.fromScreen(640, i + 0.5), row = Math.floor(gy / T); if (![-1, 0, 1].some((k) => steps.some((s) => row + k >= s.y && row + k < s.y + s.rows))) assert.ok(Math.abs(f.y - gy) < 0.6 || gy < 0, `${i} 行め：${f.y} と ${gy}`); }
    const k = persp.heightK();
    cam(y, null);
    assert.ok(Math.abs(persp.heightK() - k) < 0.002, '体の高さの直し方は、平らな所と同じ');
  }
  // 段の無い所では、これまでと同じ式
  cam(30, null);
  const a = persp.ground(300, 28 * T);
  persp.land = landProfile([], T, rise);
  const b = persp.ground(300, 28 * T);
  assert.ok(Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 1e-9);
} finally { persp.land = null; persp.oy = 0; }
console.log('test-lagoon-land: OK');
