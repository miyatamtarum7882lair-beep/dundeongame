// File: tools/test-lagoon-look.mjs
// 水の都の、見た目と音の決まり（2026-12-31）
//   橋の板の向きは、つながった橋ひとかたまりで 1 つ（月の水殿の、曲がる大きな橋だけは、腕ごと）・滝の音は、石段のすぐ下の水から・噴水の音は、岸ではなく噴水から
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { stepRow } from '../src/dungeon/landRows.js';
import { ambienceSpots } from '../src/dungeon/ambienceSpots.js';
import { spawnWeightsFor } from '../src/data/stages.js';
import { planksNS } from '../src/ui/lagoon/planks.js';

const SC = B.stages.lagoon, LAST = SC.lastTerrain, ALL = [...Object.keys(SC.terrains), LAST];
const weights = spawnWeightsFor(null, B, 'lagoon'), base = 1 + Math.floor(Math.random() * 1e6);
const make = (t, n) => new FloorMap(generateFloor(n, t === LAST ? SC.dungeon.floorsPerDungeon : 2, B, weights, {}, null, 'lagoon', null, { terrain: t === LAST ? null : t }));
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

for (const [k, t] of ALL.entries()) for (let n = 0; n < 4; n++) {
  const seed = (base + n) * 7919 + k, m = make(t, seed), tag = `${t} ${seed}`;
  const at = (x, y) => (x >= 0 && y >= 0 && x < m.w && y < m.h ? y * m.w + x : -1), floor = (i) => i >= 0 && m.tiles[i] !== TILE.WALL, lake = (i) => i >= 0 && m.tiles[i] === TILE.WALL && m.deco[i] === DECO.LAKE;

  // ---- 橋の板 ----
  for (const d of [DECO.BRIDGE, DECO.PLANK]) for (let i = 0; i < m.deco.length; i++) {
    if (m.deco[i] !== d || !floor(i)) continue;
    const x = i % m.w, y = Math.floor(i / m.w), near = N4.map(([a, b]) => [x + a, y + b]).filter(([a, b]) => floor(at(a, b)) && m.deco[at(a, b)] === d);
    const same = near.filter(([a, b]) => planksNS(m, a, b) === planksNS(m, x, y)).length;
    if (t === LAST) assert.ok(!near.length || same > 0, `${tag}：1 マスだけ、板の向きがちがう（${x},${y}）`);
    else assert.equal(same, near.length, `${tag}：となりの板と、向きがちがう（${x},${y}）`);
  }

  // ---- 音の出どころ ----
  const falls = ambienceSpots(m, 'river');
  if (t === 'boatInn') assert.equal(falls.length, 0, `${tag}：平らな舟の宿には、滝が無い`);
  else assert.ok(falls.length > 0, `${tag}：段々の滝の音が、どこからともなく聞こえる`);
  for (const p of falls) assert.ok(lake(at(p.x, p.y)) && lake(at(p.x, p.y - 1)) && stepRow(m, p.y - 1) && !stepRow(m, p.y), `${tag}：滝の音が、滝の足もとから鳴っていない（${p.x},${p.y}）`);
  if (m.deco.includes(DECO.WFOUNT)) for (const p of ambienceSpots(m, 'brook')) assert.equal(m.deco[at(p.x, p.y)], DECO.WFOUNT, `${tag}：噴水の音が、噴水からではない`);
}
console.log('水の都の見た目と音：板の向き・滝の音・噴水の音 OK');
