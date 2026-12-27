// File: src/dungeon/relief/skyBridge.js
// 高低差（dungeon/terrainRelief.js）：木や屋根の上の、高い渡り橋
import { TILE } from '../tiles.js';
import { shuffle } from './rock.js';

/**
 * 木の上の吊り橋（2026-12-18。ステージ 2）：同じ行の、木のマスの続き（3〜12 マス）の両はしに空き地があれば、
 *   その空き地のふちに岩の塔（tw × 3・高さ 6）を立て、木の上を 1 マス幅の橋（高さ 6）で結ぶ。塔へは、塔の南の 3 マスの階段。
 *   塔と階段で、地面の通り道がとぎれないこと（始まりから歩ける高さ 0 の床が、ほかに減らない）を確かめる
 */
export function canopyBridge({ w, h, tiles, deco, height, used, start, stairs, rnd, plain, flight, setH }) {
  const at = (x, y) => y * w + x;
  const top = 6;
  const tree = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && deco[at(x, y)] === 0 && !used[at(x, y)];
  // 地面（高さ 0 の床）の、始まりから歩けるマス。block：ふさぐマス
  const groundReach = (block) => {
    const seen = new Uint8Array(w * h);
    if (!start) return seen;
    const q = [at(start.x, start.y)];
    seen[q[0]] = 1;
    while (q.length) {
      const k = q.pop();
      const x = k % w, y = (k - x) / w;
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = at(nx, ny);
        if (seen[j] || block?.has(j) || tiles[j] === TILE.WALL || height[j] !== 0) continue;
        seen[j] = 1;
        q.push(j);
      }
    }
    return seen;
  };
  const base = groundReach(null);
  const cand = [];
  for (let by = 2; by < h - 6; by++) {
    let a = -1;
    for (let x = 1; x < w; x++) {
      if (x < w - 1 && tree(x, by)) { if (a < 0) a = x; continue; }
      if (a >= 0) { const b = x - 1; if (b - a + 1 >= 3 && b - a + 1 <= 12) cand.push([a, b, by]); }
      a = -1;
    }
  }
  shuffle(cand, rnd);
  for (const [a, b, by] of cand.slice(0, 400)) {
    for (const tw of [3, 2]) {
      const foot = [];
      const towers = [];
      for (let dy = -1; dy <= 1; dy++) for (let k = 1; k <= tw; k++) towers.push({ x: a - k, y: by + dy }, { x: b + k, y: by + dy });
      const stA = [0, 1, 2].map((k) => ({ x: a - 2, y: by + 2 + k })), stB = [0, 1, 2].map((k) => ({ x: b + 2, y: by + 2 + k }));
      foot.push(...towers, ...stA, ...stB);
      if (!foot.every((p) => plain(p.x, p.y))) continue;
      const doorA = { x: a - 2, y: by + 5 }, doorB = { x: b + 2, y: by + 5 };   // 階段の下の床
      if (![doorA, doorB].every((p) => p.y < h - 1 && tiles[at(p.x, p.y)] === TILE.FLOOR && height[at(p.x, p.y)] === 0 && !used[at(p.x, p.y)] && base[at(p.x, p.y)])) continue;
      if (stairs && foot.some((p) => p.x === stairs.x && p.y === stairs.y)) continue;
      const block = new Set(foot.map((p) => at(p.x, p.y)));
      const after = groundReach(block);
      let ok = true;
      for (let k = 0; k < w * h && ok; k++) if (base[k] && !block.has(k) && !after[k]) ok = false;
      if (!ok) continue;
      // 建てる
      for (const p of towers) setH(p.x, p.y, top);
      const perch = [];
      for (let x = a; x <= b; x++) { const k = at(x, by); tiles[k] = TILE.FLOOR; deco[k] = 0; height[k] = top; perch.push({ x, y: by }); }
      const steps = [...flight(a - 2, by + 4, 0, -1, 0, top, 3), ...flight(b + 2, by + 4, 0, -1, 0, top, 3)];
      const x0 = a - tw, x1 = b + tw;
      return { x: x0, y: by - 1, w: x1 - x0 + 1, h: 6, steps, perch, top, sky: { by, x0: a, x1: b }, foot: [...foot, ...perch, doorA, doorB] };
    }
  }
  return null;
}
