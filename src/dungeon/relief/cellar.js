// File: src/dungeon/relief/cellar.js
// 高低差（dungeon/terrainRelief.js）：地下室（下り階段と、6 段低い部屋）
import { shuffle } from '../../core/util.js';
import { TILE, DECO } from '../tiles.js';
import { notRock } from './rock.js';

/**
 * 地下室を掘る（2026-12-02）。部屋のふちのマス e から、向き f へ：階段 L マス（高さ 0, -2, -4 …）→ 地下室（幅 BW・奥行き BD。高さ -depth）
 *   地下室の奥の 2 列：牢の中（いちばん奥）と、鉄格子・仕切りの列。牢は 2 マスずつ（3 列ごとに仕切りの壁）
 * @returns {object|null} { x, y, w, h（地下室の四角）, cx, cy（泉）, steps, cells, depth, tiles（地下室と階段のマス） }
 */
export function carveCellar({ w, h, tiles, deco, rooms, start, stairs, height, used, rnd, BM, meta = null, small = false }) {
  const at = (x, y) => y * w + x;
  const L = BM.stairLen ?? 3;
  const depth = BM.depth ?? 6;
  const per = depth / L;   // 1 マスで下りる段の数
  const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const rock = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && !notRock(deco[at(x, y)]) && !used[at(x, y)];
  const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const cand = shuffle([...rooms].filter((r) => r.w >= 3 && r.h >= 3 && (small || !r.hall) && !(start && inRect(r, start.x, start.y))), rnd);
  // 入口のマスは、始まりから歩いて行けること（閉じた牢の中などから掘らない）
  const reach = new Uint8Array(w * h);
  if (start) {
    const q = [[start.x, start.y]];
    reach[at(start.x, start.y)] = 1;
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of DIRS) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || reach[at(nx, ny)] || tiles[at(nx, ny)] === TILE.WALL) continue;
        reach[at(nx, ny)] = 1;
        q.push([nx, ny]);
      }
    }
  }
  for (const BW of small ? [8, 5, 4] : [8, 5]) {
    const BD = BW === 8 ? 6 : BW === 5 ? 5 : 4;   // 4：狭い地下室（牢 1 列・格子・通り道 2 行）
    const mid = Math.floor(BW / 2);
    for (const r of cand) {
      // 部屋のふちのまん中のマス（必ず出る階は、ふちのほかのマスからも）
      const spots = [];
      for (const [fx, fy] of shuffle([...DIRS], rnd)) {
        const len = fx ? r.h : r.w;
        const offs = small ? [0, ...Array.from({ length: len - 1 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil((i + 1) / 2))] : [0];
        for (const o of offs) {
          const ex = fx ? (fx > 0 ? r.x + r.w - 1 : r.x) : r.x + Math.floor(r.w / 2) + o;
          const ey = fy ? (fy > 0 ? r.y + r.h - 1 : r.y) : r.y + Math.floor(r.h / 2) + o;
          if (inRect(r, ex, ey)) spots.push([fx, fy, ex, ey]);
        }
      }
      for (const [fx, fy, ex, ey] of spots) {
        const rx = -fy;   // 右の向き
        const ry = fx;
        if (tiles[at(ex, ey)] !== TILE.FLOOR || height[at(ex, ey)] !== 0 || (stairs && stairs.x === ex && stairs.y === ey) || (start && !reach[at(ex, ey)])) continue;   // 2026-12-18：入口は高さ 0 の床だけ（段の上は高さ 0。高い床からだと上がれない）
        const G = (u, v) => ({ x: ex + fx * (L + 1 + v) + rx * (u - mid), y: ey + fy * (L + 1 + v) + ry * (u - mid) });   // 地下室の中（u：横・v：奥へ）
        const P = (k) => ({ x: ex + fx * (k + 1), y: ey + fy * (k + 1) });   // 階段の k マス目
        // 階段の両脇と、地下室＋まわり 1 マスが、ぜんぶ岩
        let ok = true;
        for (let k = 0; k < L && ok; k++) {
          const p = P(k);
          if (!rock(p.x, p.y) || !rock(p.x + rx, p.y + ry) || !rock(p.x - rx, p.y - ry)) ok = false;
        }
        for (let v = -1; v <= BD && ok; v++) for (let u = -1; u <= BW && ok; u++) {
          const q = G(u, v);
          if (v === -1 && u === mid) continue;   // 階段の出口
          if (!rock(q.x, q.y)) ok = false;
        }
        if (!ok) continue;
        // 掘る
        const steps = [];
        for (let k = 0; k < L; k++) {
          const p = P(k);
          tiles[at(p.x, p.y)] = TILE.FLOOR;
          deco[at(p.x, p.y)] = DECO.STEPS;
          height[at(p.x, p.y)] = -Math.round(per * k);
          meta?.set(at(p.x, p.y), { top: -Math.round(per * k), bot: -Math.round(per * (k + 1)), dx: fx, dy: fy });   // 2026-12-03：段の向き（地下室へ下りる）
          steps.push(p);
        }
        const cells = [];
        const cellar = [];
        for (let v = 0; v < BD; v++) for (let u = 0; u < BW; u++) {
          const q = G(u, v);
          const k = at(q.x, q.y);
          const part = u % 3 === 2 || (u % 3 === 0 && u === BW - 1);   // 仕切りの列。端に 1 列だけ余るときも、石の壁（2026-12-19：幅 4 の地下室で、牢にならない床が 1 マス、格子の奥に残って、どこからも行けなかった）
          if (v === BD - 1) {   // 牢の中（いちばん奥）。仕切りの列は壁
            if (part) continue;
            tiles[k] = TILE.FLOOR;
          } else if (v === BD - 2) {   // 鉄格子の列（仕切りの列は、石の壁）
            tiles[k] = TILE.WALL;
            deco[k] = part ? DECO.NONE : DECO.BARS;
            height[k] = -depth;   // 格子・仕切りも、地下の高さに立つ（描くとき）
            continue;
          } else tiles[k] = TILE.FLOOR;
          deco[k] = DECO.NONE;
          height[k] = -depth;
          cellar.push(q);
        }
        for (let u = 0; u + 1 < BW; u += 3) {
          const inside = [G(u, BD - 1), G(u + 1, BD - 1)];
          const bars = [G(u, BD - 2), G(u + 1, BD - 2)];
          const xs = inside.map((q) => q.x);
          const ys = inside.map((q) => q.y);
          cells.push({ x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1, open: false, bars, inside, cellar: true });
        }
        for (let v = -1; v <= BD; v++) for (let u = -1; u <= BW; u++) { const q = G(u, v); used[at(q.x, q.y)] = 1; }
        for (const p of steps) { used[at(p.x, p.y)] = 1; used[at(p.x + rx, p.y + ry)] = 1; used[at(p.x - rx, p.y - ry)] = 1; }
        const c = G(mid, Math.max(1, Math.floor((BD - 2) / 2)));
        const xs = cellar.map((q) => q.x);
        const ys = cellar.map((q) => q.y);
        return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1, cx: c.x, cy: c.y, steps, cells, depth, tiles: [...steps, ...cellar], dir: [fx, fy] };
      }
    }
  }
  return null;
}
