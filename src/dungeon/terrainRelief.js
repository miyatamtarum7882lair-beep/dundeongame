// File: src/dungeon/terrainRelief.js
// 狩り場の起伏（2026-12-02）：屋敷のほかの階にも、高さのある地形を足す（dungeon/levels.js・ui/levels3d.js で立体に）。
//   高台（dais）：部屋の中の、一段高い台。上る段（DECO.STEPS）は台の奥（女の子の後ろ）。台の手前のふちに、上から撃つ子（狙撃台。exploration.setupRelief）
//   2026-12-03：大きな立体構造（高台・段々の広間・すり鉢の闘技場・階段ピラミッド・中二階・渡り廊下）。小さな窪地は、やめた
//   挟み撃ちの通路（ambush）：両側が壁の、まっすぐで長い通路。まん中まで来ると、両端から女の子が現れる（exploration.checkAmbush）
//   部屋のふちから 1 マス内側に置くので、部屋の通り抜けはふさがない。階段・始まりのマスには置かない
import { TILE, DECO } from './generate.js';

let OK_DECO = null;   // generate.js と互いに読み込むので、使うときに作る

/**
 * @returns {{ height: Int8Array|null, daises: Array, hollows: Array, ambushes: Array }}
 */
export function addRelief({ w, h, tiles, deco, rooms, start, stairs, rnd, ri, R, stageId = 'dungeon', baseHeight = null, onlyBasement = false, forceBasement = false }) {
  OK_DECO ??= new Set([DECO.NONE, DECO.GRASS, DECO.FLOWER, DECO.PATH, DECO.ROAD, DECO.PAVE, DECO.LANE, DECO.PLANK]);   // 街区の石畳・路地・板張りも
  const out = { height: null, daises: [], hollows: [], ambushes: [], hills: [], halls: [], tallMask: null, basement: null, structures: [] };
  if (!R) return out;
  const height = baseHeight ? Int8Array.from(baseHeight) : new Int8Array(w * h);   // 屋敷：もとの高さに重ねる
  const used = new Uint8Array(w * h);
  const at = (x, y) => y * w + x;
  const isStart = (x, y) => (start && start.x === x && start.y === y) || (stairs && stairs.x === x && stairs.y === y);
  const plain = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.FLOOR && OK_DECO.has(deco[at(x, y)]) && !used[at(x, y)] && !isStart(x, y);
  // 四角（x0, y0, rw, rh）とまわり 1 マスが、ぜんぶふつうの床
  const fits = (x0, y0, rw, rh) => {
    for (let y = y0 - 1; y <= y0 + rh; y++) for (let x = x0 - 1; x <= x0 + rw; x++) if (!plain(x, y)) return false;
    return true;
  };
  const mark = (x0, y0, rw, rh) => { for (let y = y0 - 1; y <= y0 + rh; y++) for (let x = x0 - 1; x <= x0 + rw; x++) used[at(x, y)] = 1; };
  // 地下室（2026-12-02 に作り直し）：部屋のふちから、岩の中へ 1 マス幅の下り階段（1 マスで 2 段ずつ・stairLen マス）を掘り、
  //   その先に、6 段低い地下室を掘る。地下室の奥の壁ぞいに牢（2 マスずつ・鉄格子）。捧げの泉は、地下室のまん中（exploration.placeFountain）
  const BM = R.basement ?? {};
  if ((forceBasement && (BM[stageId] ?? 0) > 0) || rnd() < (BM[stageId] ?? 0)) out.basement = carveCellar({ w, h, tiles, deco, rooms, start, stairs, height, used, rnd, BM });
  if (onlyBasement) { if (out.basement || baseHeight) out.height = height; return out; }   // 屋敷：地下室だけ（高さは、屋敷の高さに重ねる）
  const order = [...rooms].filter((r) => r.w >= 6 && r.h >= 5).sort(() => rnd() - 0.5);
  const place = (r, minW, maxW, minH, maxH) => {
    for (let k = 0; k < 8; k++) {
      const rw = ri(minW, Math.min(maxW, r.w - 3));
      const rh = ri(minH, Math.min(maxH, r.h - 3));
      if (rw < minW || rh < minH) return null;
      const x0 = r.x + 1 + ri(0, Math.max(0, r.w - rw - 2));
      const y0 = r.y + 1 + ri(0, Math.max(0, r.h - rh - 2));
      if (fits(x0, y0, rw, rh)) return { x: x0, y: y0, w: rw, h: rh };
    }
    return null;
  };
  // 2026-12-03：大きな立体構造（前の、意味の薄い小さな窪地はやめた）。部屋の大きい順に、種類が続かないように選ぶ
  //   dais 高台／terrace 段々の広間（奥へ 1→2→3 段）／arena すり鉢の闘技場（外周 -1・中 -2）／ziggurat 階段ピラミッド（2〜3 段）／
  //   mezzanine 中二階（奥と横の壁ぞいの L 字・2 段。端に 2 マスの階段）／bridge 渡り廊下（両端の高台を、高い通路でつなぐ）
  //   どれも部屋のふちから 1 マス内側（まわりは高さ 0 のまま）なので、部屋の通り抜けはふさがない。高い所の手前のふちは、狙撃の位置（perch）
  const ST = R.structures ?? {};
  const W0 = ST.weights?.[stageId] ?? { dais: 1, terrace: 1, arena: 1, ziggurat: 1, mezzanine: 1, bridge: 1 };
  const nWant = rnd() < (ST.chance?.[stageId] ?? 0.9) ? ri(ST.min?.[stageId] ?? 1, ST.max?.[stageId] ?? 3) : 0;
  const setH = (x, y, v) => { height[at(x, y)] = v; };
  const step = (x, y, v) => { deco[at(x, y)] = DECO.STEPS; if (v != null) height[at(x, y)] = v; };
  const BUILD = {
    dais(r) {
      const q = place(r, 4, R.daisMaxW ?? 7, 3, R.daisMaxH ?? 4);
      if (!q) return null;
      for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) setH(x, y, 1);
      const steps = [{ x: q.x + Math.floor(q.w / 2), y: q.y }];
      if (q.w >= 5) steps.push({ x: rnd() < 0.5 ? q.x : q.x + q.w - 1, y: q.y + Math.floor(q.h / 2) });
      for (const p of steps) step(p.x, p.y);
      const perch = [];
      for (let x = q.x; x < q.x + q.w; x++) if (!steps.some((p) => p.x === x && p.y === q.y + q.h - 1)) perch.push({ x, y: q.y + q.h - 1 });
      return { ...q, steps, perch };
    },
    terrace(r) {
      const q = place(r, 5, 9, 4, 7);
      if (!q) return null;
      const L = q.h >= 6 ? 3 : 2;   // 段の数（南から 1・2・3）
      const bandH = Math.floor(q.h / L);
      const steps = [];
      let topSouth = q.y;
      for (let k = 1; k <= L; k++) {
        const y0 = k === L ? q.y : q.y + q.h - k * bandH;      // その段の、いちばん北の行（いちばん上の段は、奥の壁ぎわまで）
        const y1 = q.y + q.h - (k - 1) * bandH - 1;            // いちばん南の行（一つ下の段に面する）
        for (let y = y0; y <= y1; y++) for (let x = q.x; x < q.x + q.w; x++) setH(x, y, k);
        const sx = k % 2 ? q.x + 1 : q.x + q.w - 2;            // 段はジグザグ
        step(sx, y1, k);
        steps.push({ x: sx, y: y1 });
        topSouth = y1;
      }
      const perch = [];
      for (let x = q.x; x < q.x + q.w; x++) if (!steps.some((p) => p.x === x && p.y === topSouth)) perch.push({ x, y: topSouth });
      return { ...q, steps, perch, levels: L };
    },
    arena(r) {
      const q = place(r, 6, 9, 5, 7);
      if (!q) return null;
      for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) {
        const inner = x > q.x && y > q.y && x < q.x + q.w - 1 && y < q.y + q.h - 1;
        setH(x, y, inner ? -2 : -1);
      }
      // 外周の角から下りて、中の角から上る（角なら、段の向きが外 → 中になる）
      const steps = [{ x: q.x, y: q.y }, { x: q.x + q.w - 1, y: q.y + q.h - 1 }, { x: q.x + q.w - 2, y: q.y + 1 }, { x: q.x + 1, y: q.y + q.h - 2 }];
      for (const p of steps) step(p.x, p.y);
      return { ...q, steps, perch: [], sunken: true };
    },
    ziggurat(r) {
      const q = place(r, 5, 9, 5, 8);
      if (!q) return null;
      const L = Math.min(3, Math.floor((Math.min(q.w, q.h) + 1) / 2));
      const steps = [];
      for (let k = 0; k < L; k++) {
        for (let y = q.y + k; y < q.y + q.h - k; y++) for (let x = q.x + k; x < q.x + q.w - k; x++) setH(x, y, k + 1);
        // 輪ごとに、角を変える（ぐるっと回って上る）
        const c = [[q.x + k, q.y + q.h - 1 - k], [q.x + q.w - 1 - k, q.y + k], [q.x + q.w - 1 - k, q.y + q.h - 1 - k], [q.x + k, q.y + k]][k % 4];
        steps.push({ x: c[0], y: c[1] });
      }
      for (const p of steps) step(p.x, p.y);
      const top = L - 1;
      const perch = [];
      for (let x = q.x + top; x < q.x + q.w - top; x++) {
        const y = q.y + q.h - 1 - top;
        if (!steps.some((p) => p.x === x && p.y === y)) perch.push({ x, y });
      }
      return { ...q, steps, perch, levels: L };
    },
    mezzanine(r) {
      const q = place(r, 6, 9, 5, 7);
      if (!q) return null;
      // 北の帯（2 行）と、西の帯（2 列）。高さ 2。端に 2 マスの階段（2 → 1 → 0）
      for (let y = q.y; y < q.y + 2; y++) for (let x = q.x; x < q.x + q.w - 2; x++) setH(x, y, 2);
      for (let y = q.y; y < q.y + q.h - 2; y++) for (let x = q.x; x < q.x + 2; x++) setH(x, y, 2);
      const steps = [
        { x: q.x + q.w - 2, y: q.y + 1, v: 2 }, { x: q.x + q.w - 1, y: q.y + 1, v: 1 },   // 北の帯の東の端
        { x: q.x + 1, y: q.y + q.h - 2, v: 2 }, { x: q.x + 1, y: q.y + q.h - 1, v: 1 }     // 西の帯の南の端
      ];
      for (const p of steps) step(p.x, p.y, p.v);
      const perch = [];
      for (let x = q.x + 2; x < q.x + q.w - 2; x++) perch.push({ x, y: q.y + 1 });
      for (let y = q.y + 2; y < q.y + q.h - 2; y++) perch.push({ x: q.x + 1, y });
      return { ...q, steps: steps.map(({ x, y }) => ({ x, y })), perch };
    },
    bridge(r) {
      const q = place(r, 8, 11, 3, 5);
      if (!q) return null;
      const my = q.y + Math.floor(q.h / 2);
      for (let y = q.y; y < q.y + q.h; y++) for (const x of [q.x, q.x + 1, q.x + q.w - 2, q.x + q.w - 1]) setH(x, y, 1);
      for (let x = q.x + 2; x < q.x + q.w - 2; x++) setH(x, my, 1);
      const steps = [{ x: q.x, y: q.y + q.h - 1 }, { x: q.x + q.w - 1, y: q.y }, { x: q.x + Math.floor(q.w / 2), y: my }];   // 両端の高台と、通路のまん中
      for (const p of steps) step(p.x, p.y);
      const perch = [];
      for (let x = q.x + 2; x < q.x + q.w - 2; x++) if (x !== q.x + Math.floor(q.w / 2)) perch.push({ x, y: my });
      return { ...q, steps, perch };
    }
  };
  const rooms2 = [...order].sort((a, b) => b.w * b.h - a.w * a.h + (rnd() - 0.5) * 6);
  const usedKinds = new Map();
  for (const r of rooms2) {
    if (out.structures.length >= nWant) break;
    // その部屋に、重みで種類を選ぶ（使った種類は選ばれにくく）。置けなければ、ほかの種類も試す
    const kinds = Object.entries(W0).filter(([, v]) => v > 0).map(([k, v]) => [k, v * Math.pow(0.25, usedKinds.get(k) ?? 0) * rnd()]).sort((a, b) => b[1] - a[1]).map(([k]) => k);
    for (const kind of kinds) {
      const got = BUILD[kind]?.(r);
      if (!got) continue;
      mark(got.x, got.y, got.w, got.h);
      usedKinds.set(kind, (usedKinds.get(kind) ?? 0) + 1);
      const o = { kind, ...got, room: r };
      out.structures.push(o);
      if (got.perch?.length) out.daises.push(o);   // 狙撃の位置（exploration.setupRelief）
      if (kind === 'ziggurat') out.hills.push(o);
      break;
    }
  }
  if (out.structures.length || out.basement) out.height = height;
  // 天井の高い広間（2026-12-02）：大きな部屋のまわりの壁を高く（見た目だけ。ui の壁の高さ ×wallMul）。まん中にシャンデリア
  const tallP = R.tall?.[stageId] ?? 0;
  if (tallP > 0 && rnd() < tallP) {
    const big = rooms.filter((r) => r.w >= (R.tall?.minW ?? 7) && r.h >= (R.tall?.minH ?? 6)).sort((a, b) => b.w * b.h - a.w * a.h);
    const picks = big.slice(0, ri(1, Math.min(2, big.length)));
    if (picks.length) {
      const mask = new Uint8Array(w * h);
      for (const r of picks) {
        for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) {
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          if (tiles[at(x, y)] === TILE.WALL) mask[at(x, y)] = 1;
        }
        out.halls.push({ x: r.x, y: r.y, w: r.w, h: r.h, cx: r.x + Math.floor(r.w / 2), cy: r.y + Math.floor(r.h / 2) });
      }
      out.tallMask = mask;
    }
  }
  // 挟み撃ちの通路：部屋の外の、両脇が壁のまっすぐな床（minLen マス以上）
  const inRoom = (x, y) => rooms.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const wall = (x, y) => x < 0 || y < 0 || x >= w || y >= h || tiles[at(x, y)] === TILE.WALL;
  // 幅 2 の通路も（両脇 2 マス以内に壁）
  const side = (x, y, dx, dy) => wall(x + dx, y + dy) || wall(x + 2 * dx, y + 2 * dy);
  const corridor = (x, y, horiz) => tiles[at(x, y)] === TILE.FLOOR && !inRoom(x, y) && !isStart(x, y) && (horiz ? side(x, y, 0, -1) && side(x, y, 0, 1) : side(x, y, -1, 0) && side(x, y, 1, 0));
  const runs = [];
  const minLen = R.ambushMinLen ?? 7;
  for (const horiz of [true, false]) {
    const A = horiz ? h : w;
    const L = horiz ? w : h;
    for (let a = 1; a < A - 1; a++) {
      let run = [];
      for (let b = 0; b <= L; b++) {
        const x = horiz ? b : a;
        const y = horiz ? a : b;
        if (b < L && corridor(x, y, horiz)) { run.push({ x, y }); continue; }
        if (run.length >= minLen) runs.push({ tiles: run, horiz });
        run = [];
      }
    }
  }
  runs.sort((p, q) => q.tiles.length - p.tiles.length);
  const nAmb = rnd() < (R.ambushChance ?? 0.6) ? ri(1, R.ambushMax ?? 2) : 0;
  for (const run of runs) {
    if (out.ambushes.length >= nAmb) break;
    if (out.ambushes.some((o) => o.tiles.some((t) => run.tiles.some((u) => Math.abs(t.x - u.x) + Math.abs(t.y - u.y) <= 3)))) continue;
    const n = run.tiles.length;
    out.ambushes.push({ tiles: run.tiles, horiz: run.horiz, a: run.tiles[0], b: run.tiles[n - 1], mid: run.tiles.slice(Math.floor(n / 3), Math.ceil((2 * n) / 3)) });
  }
  return out;
}

/**
 * 地下室を掘る（2026-12-02）。部屋のふちのマス e から、向き f へ：階段 L マス（高さ 0, -2, -4 …）→ 地下室（幅 BW・奥行き BD。高さ -depth）
 *   地下室の奥の 2 列：牢の中（いちばん奥）と、鉄格子・仕切りの列。牢は 2 マスずつ（3 列ごとに仕切りの壁）
 * @returns {object|null} { x, y, w, h（地下室の四角）, cx, cy（泉）, steps, cells, depth, tiles（地下室と階段のマス） }
 */
function carveCellar({ w, h, tiles, deco, rooms, start, stairs, height, used, rnd, BM }) {
  const at = (x, y) => y * w + x;
  const L = BM.stairLen ?? 3;
  const depth = BM.depth ?? 6;
  const per = depth / L;   // 1 マスで下りる段の数
  const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const rock = (x, y) => x >= 1 && y >= 1 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && !used[at(x, y)];
  const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const cand = [...rooms].filter((r) => r.w >= 3 && r.h >= 3 && !r.hall && !(start && inRect(r, start.x, start.y))).sort(() => rnd() - 0.5);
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
  for (const BW of [8, 5]) {
    const BD = BW === 8 ? 6 : 5;
    const mid = Math.floor(BW / 2);
    for (const r of cand) {
      for (const [fx, fy] of [...DIRS].sort(() => rnd() - 0.5)) {
        const rx = -fy;   // 右の向き
        const ry = fx;
        // 部屋のふちのまん中のマス
        const ex = fx ? (fx > 0 ? r.x + r.w - 1 : r.x) : r.x + Math.floor(r.w / 2);
        const ey = fy ? (fy > 0 ? r.y + r.h - 1 : r.y) : r.y + Math.floor(r.h / 2);
        if (tiles[at(ex, ey)] !== TILE.FLOOR || (stairs && stairs.x === ex && stairs.y === ey) || (start && !reach[at(ex, ey)])) continue;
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
          steps.push(p);
        }
        const cells = [];
        const cellar = [];
        for (let v = 0; v < BD; v++) for (let u = 0; u < BW; u++) {
          const q = G(u, v);
          const k = at(q.x, q.y);
          const part = u % 3 === 2;   // 仕切りの列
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
