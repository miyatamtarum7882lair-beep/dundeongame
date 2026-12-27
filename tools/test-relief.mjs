// File: tools/test-relief.mjs
// 2026-12-02：狩り場の起伏（dungeon/terrainRelief.js）：高台・丘（2 段）・窪地・天井の高い広間・挟み撃ちの通路・高台の狙撃
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { stairAt, climbOk } from '../src/dungeon/levels.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
let hills = 0;
let halls = 0;
let ambush = 0;
const kinds = {};   // 2026-12-03：大きな立体構造の種類
let hollowN = 0;
// ---- 段差のきまり（上るのは段から・段からは段の上の高さまで）で、すべての床と階段に行ける ----
for (const st of ['dungeon', 'meadow', 'district', 'brothel']) {
  for (let s = 1; s <= 12; s++) {
    const g = generateFloor(s * 104729 + 7, 2, B, {}, {}, null, st);
    if (!g.relief) continue;
    hills += g.relief.hills.length;
    halls += g.relief.halls.length;
    ambush += g.relief.ambushes.length;
    hollowN += g.relief.hollows.length;
    for (const o of g.relief.structures ?? []) kinds[o.kind] = (kinds[o.kind] ?? 0) + 1;
    if (!g.height) continue;
    const m = new FloorMap(g);
    const H = (x, y) => m.heightAt(x, y);
    const floor = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;
    const isStep = (x, y) => g.deco[y * g.w + x] === DECO.STEPS;
    const reach = (useH) => {
      const seen = new Uint8Array(g.w * g.h);
      const q = [[g.start.x, g.start.y]];
      seen[g.start.y * g.w + g.start.x] = 1;
      while (q.length) {
        const [x, y] = q.pop();
        for (const [dx, dy] of DIRS4) {
          const nx = x + dx;
          const ny = y + dy;
          if (!floor(nx, ny) || seen[ny * g.w + nx]) continue;
          if (useH && !climbOk(m, x, y, nx, ny)) continue;   // 2026-12-03：段・梯子のきまり（dungeon/levels.js）
          seen[ny * g.w + nx] = 1;
          q.push([nx, ny]);
        }
      }
      return seen;
    };
    const flat = reach(false);   // 高さが無くても行けない床（閉じた牢 など）は、もとから
    const seen = reach(true);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      if (flat[y * g.w + x]) assert.ok(seen[y * g.w + x], `${st} seed ${s}：起伏で行けなくなった床 (${x},${y}) 高さ ${H(x, y)}`);
    }
    // 丘（階段ピラミッド）：2026-12-09 から輪ごとに 1〜2 段・段の辺もばらばら。どの段も、下の輪の床から、上の輪へ 1〜2 段
    for (const hl of g.relief.hills) {
      assert.ok(hl.steps.length >= 2, '丘は 2 つ以上の輪');
      for (const p of hl.steps) {
        const st = stairAt(m, p.x, p.y);
        assert.ok(st && st.top - st.bot >= 1 && st.top - st.bot <= 2, `丘の段は 1〜2 段（${st?.bot}→${st?.top}）`);
        assert.equal(H(p.x + st.dx, p.y + st.dy), st.bot, '段の下は、下の輪の床');
      }
    }
  }
}
assert.ok(hills > 0, '丘が出る');
assert.equal(hollowN, 0, '小さな窪地は、もう無い');
for (const k of ['dais', 'terrace', 'arena', 'ziggurat', 'mezzanine', 'bridge', 'imperial', 'loft']) assert.ok(kinds[k] > 0, `大きな立体構造「${k}」が出る（${JSON.stringify(kinds)}）`);
console.log('structures', JSON.stringify(kinds));
assert.ok(halls > 0, '天井の高い広間が出る');
assert.ok(ambush > 0, '挟み撃ちの通路が出る');

// ---- 丘：1 段の輪から 2 段へは、段からしか上れない ----
{
  let done = false;
  for (let s = 1; s <= 40 && !done; s++) {
    const save = createDefaultSave();
    save.currentRun.stageId = 'meadow';
    save.currentRun.seed = s * 7717;
    const exp = new Exploration(B, save);
    exp.startFloor(2);
    const m = exp.map;
    if (!m.height) continue;
    let ring = null;
    for (let y = 1; y < m.h - 1 && !ring; y++) for (let x = 1; x < m.w - 1 && !ring; x++) {
      if (m.heightAt(x, y) === 2 && m.decoAt(x, y) !== DECO.STEPS && m.heightAt(x, y + 1) === 4 && m.decoAt(x, y + 1) !== DECO.STEPS) ring = { x, y };
    }
    if (!ring) continue;
    assert.ok(exp.heightBlock(ring.x, ring.y, ring.x, ring.y + 1), '輪（2 段）から、段でないところでは 4 段へ上れない');
    assert.ok(!exp.heightBlock(ring.x, ring.y + 1, ring.x, ring.y), '飛び降りるのは、どこからでも');
    done = true;
  }
  assert.ok(done, '丘のある草原の階が見つかる');
}

// ---- 挟み撃ちの通路：まん中まで来ると、両端に現れる（1 回だけ） ----
{
  let done = false;
  for (let s = 1; s <= 40 && !done; s++) {
    const save = createDefaultSave();
    save.currentRun.seed = s * 3301;
    const exp = new Exploration(B, save);
    exp.startFloor(2);
    const a = exp.ambushes?.[0];
    if (!a) continue;
    for (const u of exp.units.filter((x) => x.kind === 'enemy')) exp.units.splice(exp.units.indexOf(u), 1);
    const t = a.mid[Math.floor(a.mid.length / 2)];
    exp.hero.moveTo(t.x, t.y);
    exp.checkAmbush();
    const girls = exp.units.filter((x) => x.kind === 'enemy');
    assert.ok(girls.length >= 1 && girls.length <= 2, '両端に現れた');
    assert.ok(girls.every((u) => u.lured), 'すぐに寄ってくる');
    exp.checkAmbush();
    assert.equal(exp.units.filter((x) => x.kind === 'enemy').length, girls.length, '1 回だけ');
    done = true;
  }
  assert.ok(done, '挟み撃ちの通路のある階が見つかる');
}

// ---- 高台の狙撃：台の上の子は、主人公が同じ高さに来るまで降りない ----
{
  let done = false;
  for (let s = 1; s <= 40 && !done; s++) {
    const save = createDefaultSave();
    save.currentRun.seed = s * 9157;
    const exp = new Exploration(B, save);
    exp.startFloor(2);
    const u = exp.units.find((x) => x.sniper);
    if (!u) continue;
    assert.ok(u.perch && exp.map.heightAt(u.tx, u.ty) > 0, '台の上に立つ');
    assert.ok(!exp.perchReleased(u), '下にいるあいだは降りない');
    done = true;
  }
  assert.ok(done, '狙撃台のある階が見つかる');
}
console.log('relief: ok');
