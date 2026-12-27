// File: src/dungeon/relief/underground.js
// 高低差（dungeon/terrainRelief.js）：マップごとの地下（地下水路・地下貯水槽・地下室。大中小）を掘る
import { carveCellar } from './cellar.js';
import { TILE } from '../tiles.js';
import { notRock, reachFrom, shuffle, stairRun, carveTile, boxOf } from './rock.js';
import { UG_KINDS } from '../../data/undergroundKinds.js';

/**
 * 地下を掘る：UG = { none, small, medium, large（出る割合）, kinds: { small, medium, large }（UG_KINDS の名前） }。
 *   大きいのが入らなければ、ひとつ小さいものを試す。force：必ず出る階（パンストのお姉さんの牢）は、牢のある地下室
 */
export function carveUnderground(args) {
  const { rnd, UG, force } = args;
  // 2026-12-18：forceCellar（屋敷）：パンストのお姉さんの階でも、この割合でだけ牢の地下室。ほかは、その階らしい地下（引けなければ牢の地下室）
  const forced = () => { const got = carveCellar({ ...args, small: true }); return got && { kind: 'cellar', size: 'small', shape: 'cellar', ...got }; };
  if (force && rnd() < (UG.forceCellar ?? 1)) return forced();
  let size = 'small';
  const list = ['none', 'small', 'medium', 'large'].map((k) => [k, UG[k] ?? 0]);
  let t = rnd() * list.reduce((a, [, v]) => a + v, 0);
  for (const [k, v] of list) { t -= v; if (t <= 0) { size = k; break; } }
  if (size === 'none') return force ? forced() : null;
  const order = size === 'large' ? ['large', 'medium', 'small'] : size === 'medium' ? ['medium', 'small'] : ['small'];
  for (const sz of order) {
    const kind = UG.kinds?.[sz];
    const K = UG_KINDS[kind];
    if (!K) continue;
    const got = K.shape === 'tunnel' ? carveTunnel(args, K) : K.shape === 'chamber' ? carveChamber(args, K) : carveCellar({ ...args, small: false });
    if (got) return { kind, size: sz, shape: K.shape, flow: Boolean(K.flow), ...got };
  }
  return force ? forced() : null;
}

/**
 * 部屋の地下（入口 1 つ）：部屋のふちから下り階段 → K.grids の図の部屋（大きい図から。入らなければ次の図）
 *   牢（c の床のかたまり）は、となりの | を格子にして、地下室の牢と同じ形で返す（combatCellar.js の牢番が使える）
 */
function carveChamber({ w, h, tiles, deco, rooms, start, stairs, height, used, rnd, BM, meta, UG }, K) {
  const at = (x, y) => y * w + x;
  const L = BM.stairLen ?? 3;
  const depth = BM.depth ?? 6;
  const per = depth / L;
  const rock = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && !notRock(deco[at(x, y)]) && !used[at(x, y)];
  const reach = reachFrom(w, h, tiles, start);
  const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const cand = shuffle([...rooms].filter((r) => r.w >= 3 && r.h >= 3 && !(start && inRect(r, start.x, start.y))), rnd);
  // 入口：部屋のふちのまん中から。UG.street（ステージ 3 の街。2026-12-18）：部屋が小さい街では、通りのどこからでも（岩に面した床）
  const entries = [];
  for (const r of cand) for (const [fx, fy] of shuffle([[0, -1], [0, 1], [-1, 0], [1, 0]], rnd)) entries.push([fx ? (fx > 0 ? r.x + r.w - 1 : r.x) : r.x + Math.floor(r.w / 2), fy ? (fy > 0 ? r.y + r.h - 1 : r.y) : r.y + Math.floor(r.h / 2), fx, fy]);
  if (UG?.street) {
    const more = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (tiles[at(x, y)] !== TILE.FLOOR || height[at(x, y)] !== 0 || used[at(x, y)]) continue;
      for (const [fx, fy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (rock(x + fx, y + fy)) more.push([x, y, fx, fy]);
    }
    entries.push(...shuffle(more, rnd).slice(0, 500));
  }
  for (const grid of K.grids) {
    const BD = grid.length, BW = grid[0].length;
    const mid = Math.floor(BW / 2);
    {
      for (const [ex, ey, fx, fy] of entries) {
        if (tiles[at(ex, ey)] !== TILE.FLOOR || height[at(ex, ey)] !== 0 || !reach[at(ex, ey)] || (stairs && stairs.x === ex && stairs.y === ey)) continue;
        const rx = -fy, ry = fx;
        const G = (u, v) => ({ x: ex + fx * (L + 1 + v) + rx * (u - mid), y: ey + fy * (L + 1 + v) + ry * (u - mid) });
        const P = (k) => ({ x: ex + fx * (k + 1), y: ey + fy * (k + 1) });
        let ok = true;
        for (let k = 0; k < L && ok; k++) { const p = P(k); if (!rock(p.x, p.y) || !rock(p.x + rx, p.y + ry) || !rock(p.x - rx, p.y - ry)) ok = false; }
        for (let v = -1; v <= BD && ok; v++) for (let u = -1; u <= BW && ok; u++) { if (v === -1 && u === mid) continue; const q = G(u, v); if (!rock(q.x, q.y)) ok = false; }
        if (!ok) continue;
        const steps = Array.from({ length: L }, (_, k) => P(k));
        stairRun(steps, [fx, fy], { tiles, deco, height, meta, w }, per);
        const floor = [], water = [], cellIn = [], barsAt = [];
        let fount = G(mid, 0);
        for (let v = 0; v < BD; v++) for (let u = 0; u < BW; u++) {
          const q = G(u, v);
          const sym = grid[v][u];
          carveTile(at(q.x, q.y), sym, { tiles, deco, height }, depth);
          if (sym === '~') water.push(q);
          else if (sym === '|') barsAt.push(q);
          else if (sym === 'c') cellIn.push(q);
          else if (sym === '.' || sym === 'F') floor.push(q);
          if (sym === 'F') fount = q;
        }
        // 牢：c の床のつながり（上下左右）ごとに 1 つ。格子は、そのとなりの |
        const cells = [];
        const seen = new Set();
        for (const c0 of cellIn) {
          const key = (p) => `${p.x},${p.y}`;
          if (seen.has(key(c0))) continue;
          const inside = [];
          const st = [c0];
          seen.add(key(c0));
          while (st.length) {
            const p = st.pop();
            inside.push(p);
            for (const q of cellIn) if (!seen.has(key(q)) && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) === 1) { seen.add(key(q)); st.push(q); }
          }
          const bars = barsAt.filter((b) => inside.some((p) => Math.abs(b.x - p.x) + Math.abs(b.y - p.y) === 1));
          cells.push({ ...boxOf(inside), open: false, bars, inside, cellar: true });
        }
        for (let v = -1; v <= BD; v++) for (let u = -1; u <= BW; u++) { const q = G(u, v); used[at(q.x, q.y)] = 1; }
        for (const p of steps) { used[at(p.x, p.y)] = 1; used[at(p.x + rx, p.y + ry)] = 1; used[at(p.x - rx, p.y - ry)] = 1; }
        return { ...boxOf([...floor, ...water, ...cellIn]), cx: fount.x, cy: fount.y, steps, cells, depth, tiles: [...steps, ...floor, ...cellIn], dir: [fx, fy], entrances: [{ x: ex, y: ey }],
          water: water.length ? [boxOf(water)] : [], walks: floor, bridges: [], cross: [], note: K.note };
      }
    }
  }
  return null;
}

/**
 * トンネルの地下（大・入口 2 つ）：入口 A の下り階段 → 長いトンネル（長さ 12〜20・幅 K.BD。行の中身は K.row）→ 入口 B の上り階段。
 *   B は、A と同じ側（トンネルの上を戻る）か、反対側（トンネルが岩の下をくぐる）。橋・通り抜けは K.every マスごと。
 *   A・B どちらも、始まりから歩いて行ける床から
 */
function carveTunnel({ w, h, tiles, deco, start, stairs, height, used, rnd, BM, meta }, K) {
  const at = (x, y) => y * w + x;
  const L = BM.stairLen ?? 3;
  const depth = BM.depth ?? 6;
  const per = depth / L;
  const BD = K.BD ?? 4;
  const every = K.every ?? 5;
  const rock = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && !notRock(deco[at(x, y)]) && !used[at(x, y)];
  const reach = reachFrom(w, h, tiles, start);
  const surf = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.FLOOR && height[at(x, y)] === 0 && reach[at(x, y)] && !used[at(x, y)] && !(stairs && stairs.x === x && stairs.y === y) && !(start && start.x === x && start.y === y);
  const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const cand = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (!surf(x, y)) continue;
    for (const [fx, fy] of DIRS) if (rock(x + fx, y + fy)) cand.push([x, y, fx, fy]);
  }
  shuffle(cand, rnd);
  const lens = [20, 18, 16, 14, 12];
  for (const [ex, ey, fx, fy] of cand) {
    for (const rs of shuffle([1, -1], rnd)) {
      const rx = -fy * rs, ry = fx * rs;
      const G = (u, v) => ({ x: ex + fx * (L + 1 + v) + rx * (u - 1), y: ey + fy * (L + 1 + v) + ry * (u - 1) });
      for (const Lw of lens) {
        const uB = Lw - 2;
        for (const mode of shuffle(['same', 'far'], rnd)) {
          const SB = mode === 'same' ? { x: ex + rx * (uB - 1), y: ey + ry * (uB - 1) } : G(uB, BD + L);
          if (!surf(SB.x, SB.y)) continue;
          const stA = Array.from({ length: L }, (_, k) => ({ x: ex + fx * (k + 1), y: ey + fy * (k + 1) }));
          const stB = mode === 'same' ? Array.from({ length: L }, (_, k) => ({ x: SB.x + fx * (k + 1), y: SB.y + fy * (k + 1) })) : Array.from({ length: L }, (_, k) => G(uB, BD + L - 1 - k));
          const exitA = G(1, -1), exitB = mode === 'same' ? G(uB, -1) : G(uB, BD);
          const isExit = (q) => (q.x === exitA.x && q.y === exitA.y) || (q.x === exitB.x && q.y === exitB.y);
          let ok = true;
          for (const p of [...stA, ...stB]) {
            if (isExit(p)) continue;
            if (!rock(p.x, p.y) || !rock(p.x + rx, p.y + ry) || !rock(p.x - rx, p.y - ry)) { ok = false; break; }
          }
          for (let v = -1; v <= BD && ok; v++) for (let u = -1; u <= Lw && ok; u++) { const q = G(u, v); if (!isExit(q) && !rock(q.x, q.y)) ok = false; }
          if (!ok) continue;
          // 掘る
          stairRun(stA, [fx, fy], { tiles, deco, height, meta, w }, per);
          stairRun(stB, mode === 'same' ? [fx, fy] : [-fx, -fy], { tiles, deco, height, meta, w }, per);
          const crossU = new Set();
          for (let u = 3; u < Lw - 1; u += every) crossU.add(u);
          const walks = [], bridges = [], cross = [], canal = [];
          for (let u = 0; u < Lw; u++) for (let v = 0; v < BD; v++) {
            const q = G(u, v);
            const sym = K.row(v, crossU.has(u));
            carveTile(at(q.x, q.y), sym, { tiles, deco, height }, depth);
            if (sym === 'water') canal.push({ ...q, u });
            else if (sym === 'bridge') bridges.push(q);
            else if (sym === 'floor') { walks.push(q); if (crossU.has(u) && K.row(v, false) !== 'floor') cross.push(q); }
          }
          for (let v = -1; v <= BD; v++) for (let u = -1; u <= Lw; u++) { const q = G(u, v); used[at(q.x, q.y)] = 1; }
          for (const p of [...stA, ...stB]) { used[at(p.x, p.y)] = 1; used[at(p.x + rx, p.y + ry)] = 1; used[at(p.x - rx, p.y - ry)] = 1; }
          used[at(SB.x, SB.y)] = 1;
          // 水路の区切り（橋と橋のあいだ）ごとの四角
          const water = [];
          let run = [];
          for (let u = 0; u <= Lw; u++) {
            if (u < Lw && canal.some((c) => c.u === u)) { run.push(u); continue; }
            if (run.length) water.push(boxOf(canal.filter((c) => run.includes(c.u))));
            run = [];
          }
          const um = Math.floor(Lw / 2) + (crossU.has(Math.floor(Lw / 2)) ? 1 : 0);
          const c = G(um, BD - 1);
          return { ...boxOf([...walks, ...bridges, ...canal]), cx: c.x, cy: c.y, steps: [...stA, ...stB], cells: [], depth, tiles: [...stA, ...stB, ...walks, ...bridges], dir: [fx, fy],
            entrances: [{ x: ex, y: ey }, { x: SB.x, y: SB.y }], water, bridges, cross, walks, axis: rx ? 'ew' : 'ns', mode, note: K.note };
        }
      }
    }
  }
  return null;
}
