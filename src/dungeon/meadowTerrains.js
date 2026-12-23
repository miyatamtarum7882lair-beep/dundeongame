// File: src/dungeon/meadowTerrains.js
// ステージ 2（甘い香りの草原）の地形（2026-11-21。docs/stage2/design.md 10 章）。generate.js から呼ぶ。
//   階ごとに、草原・森・川辺のどれか（balance.stages.meadow.terrains の重み）。最後の階は、決まった形のボスの庭園
//   草原：野原と小道（generate.js の buildMeadow）＋行き止まり。草むらは小さいのが少しだけ
//   森（2026-11-23）：幅 2〜3 の曲がりくねった獣道で、空き地をつなぐ。ところどころに木が 1 本立っていて（通れるが見えない）、
//        道が曲がるので、見通しが少し悪い。わき道（すぐ途切れる）と、森の奥への小さなくぼみ（行き止まり）
//   川辺：野原と小道を、蛇行する川が横切る。橋は 2〜3 本。川は通れないが、向こう岸は見える（DECO.WATER の壁）
//   お花畑（2026-11-23）：広い野原が一面の花。花の生け垣（DECO.HEDGE の壁）が野原の中に何本も立っていて、
//        歩く道は曲がるが、生け垣は低いので遠くまで見える（見られている）。どこを歩いても甘い香り（1 歩ずつは弱い）
import { TILE, DECO } from './generate.js';
import { bfsDistances } from './gridMath.js';

const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** (x, y) のまわり 8 マスの、通れるマスの数 */
export function openAround8(tiles, w, h, x, y) {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < w && ny < h && tiles[ny * w + nx] !== TILE.WALL) n += 1;
  }
  return n;
}

/**
 * 階段を降りるときに見せる地形の候補（2026-11-23）：重みのくじで、重ならないように n 個
 */
export function pickTerrainChoices(terrains, n = 2, rnd = Math.random) {
  const pool = { ...(terrains ?? {}) };
  const out = [];
  while (out.length < n) {
    const id = pickTerrain(pool, rnd);
    if (!id) break;
    out.push(id);
    delete pool[id];
  }
  return out;
}

/**
 * お花畑の、花の生け垣（2026-11-23）：野原の中に、まっすぐな生け垣を何本か（T.hedges）。
 *   道（DECO.PATH）・野原の真ん中のまわりには立てない。立てて床がつながらなくなるなら、立てない
 */
export function addHedges({ w, h, tiles, deco, rnd, ri, rooms, T }) {
  const H = T.hedges;
  const walk = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  const start = rooms[0];
  if (!start) return 0;
  let total = 0;
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL) total += 1;
  let made = 0;
  for (const r of rooms) {
    const want = ri(H.perRoom[0], H.perRoom[1]) + (r.rx >= 7 ? 1 : 0);
    for (let tries = 0, n = 0; n < want && tries < want * 12; tries++) {
      const horiz = rnd() < 0.5;
      const len = ri(H.len[0], H.len[1]);
      const x0 = r.cx + ri(-r.rx + 1, r.rx - 1) - (horiz ? Math.floor(len / 2) : 0);
      const y0 = r.cy + ri(-r.ry + 1, r.ry - 1) - (horiz ? 0 : Math.floor(len / 2));
      const cells = [];
      let ok = true;
      for (let i = 0; i < len && ok; i++) {
        const x = horiz ? x0 + i : x0;
        const y = horiz ? y0 : y0 + i;
        const k = y * w + x;
        if (x < 3 || y < 3 || x > w - 4 || y > h - 4 || tiles[k] === TILE.WALL || deco[k] === DECO.PATH) ok = false;
        else if (rooms.some((o) => Math.abs(x - o.cx) <= 1 && Math.abs(y - o.cy) <= 1)) ok = false;
        else cells.push(k);
      }
      if (!ok || cells.length < H.len[0]) continue;
      const before = cells.map((k) => [tiles[k], deco[k]]);
      for (const k of cells) { tiles[k] = TILE.WALL; deco[k] = DECO.HEDGE; }
      const dist = bfsDistances(w, h, walk, start.cx, start.cy);
      let reach = 0;
      for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && dist[k] >= 0) reach += 1;
      if (reach !== total - cells.length) {   // 分断した：やめる
        cells.forEach((k, i) => { tiles[k] = before[i][0]; deco[k] = before[i][1]; });
        continue;
      }
      total -= cells.length;
      n += 1;
      made += 1;
    }
  }
  return made;
}

/** 階の地形を選ぶ（くじ。重みは terrains[id].weight） */
export function pickTerrain(terrains, rnd) {
  const list = Object.entries(terrains ?? {}).filter(([, t]) => (t.weight ?? 1) > 0);
  if (!list.length) return null;
  const total = list.reduce((s, [, t]) => s + (t.weight ?? 1), 0);
  let r = rnd() * total;
  for (const [id, t] of list) { r -= t.weight ?? 1; if (r < 0) return id; }
  return list.at(-1)[0];
}

/** つながっていない床を、森に戻す */
function pruneUnreachable(w, h, tiles, deco, sx, sy) {
  const dist = bfsDistances(w, h, (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL, sx, sy);
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && dist[k] < 0) { tiles[k] = TILE.WALL; deco[k] = deco[k] === DECO.WATER ? DECO.WATER : DECO.NONE; }
}

/**
 * 行き止まり：道や野原のふちから、幅 1 の袋小路を森へ掘る（ほかの床にはつながらない）。掘った袋小路の一覧
 *   奥のマスは、まわり 8 マスで通れるのが 1 つだけ（お尻シーフの「行き止まり」）
 */
export function addDeadEnds({ w, h, tiles, deco, rnd, ri, n, len }) {
  const out = [];
  const inside = (x, y) => x > 1 && y > 1 && x < w - 2 && y < h - 2;
  const isWall = (x, y) => !inside(x, y) || tiles[y * w + x] === TILE.WALL;
  // 掘り始めの候補：床で、隣（4 方向）に森があるマス
  const starts = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    if (tiles[y * w + x] === TILE.WALL || deco[y * w + x] === DECO.WATER) continue;
    if (DIRS4.some(([dx, dy]) => isWall(x + dx, y + dy))) starts.push({ x, y });
  }
  for (let tries = 0; out.length < n && tries < n * 60 && starts.length; tries++) {
    const s = starts[ri(0, starts.length - 1)];
    const dirs = DIRS4.filter(([dx, dy]) => isWall(s.x + dx, s.y + dy));
    if (!dirs.length) continue;
    const [dx, dy] = dirs[ri(0, dirs.length - 1)];
    const L = ri(len[0], len[1]);
    const cells = [];
    let ok = true;
    for (let i = 1; i <= L && ok; i++) {
      const x = s.x + dx * i;
      const y = s.y + dy * i;
      if (!inside(x, y)) { ok = false; break; }
      // 掘るマスの横・先が森であること（ほかの床にくっつかない）
      const side = dx ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
      if (!isWall(x, y) || side.some(([ox, oy]) => !isWall(x + ox, y + oy)) || !isWall(x + dx, y + dy)) ok = false;
      if (ok) cells.push({ x, y });
    }
    if (!ok || cells.length < len[0]) continue;
    for (const c of cells) { tiles[c.y * w + c.x] = TILE.FLOOR; deco[c.y * w + c.x] = DECO.PATH; }
    const end = cells.at(-1);
    if (openAround8(tiles, w, h, end.x, end.y) > 2) {   // 斜めにほかの床があった：やめる
      for (const c of cells) { tiles[c.y * w + c.x] = TILE.WALL; deco[c.y * w + c.x] = DECO.NONE; }
      continue;
    }
    const xs = cells.map((c) => c.x);
    const ys = cells.map((c) => c.y);
    out.push({ x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1,
      cx: end.x, cy: end.y, rx: 0, ry: 0, deadEnd: true, end: { x: end.x, y: end.y }, mouth: { x: s.x, y: s.y } });
  }
  return out;
}

/**
 * 森（2026-11-23）：幅 2〜3 の曲がりくねった獣道で、空き地をつなぐ（1 マス幅の迷路ではない）。見通しが少し悪い：
 *   ・道は、まっすぐ向かわずに揺れながら進む（曲がり角の先が見えない）
 *   ・幅 3 の道や空き地のふちに、ときどき木が 1 本（壁。まわりは通れるが、向こうが見えない）
 *   ・つなぐ道は、空き地の近い順の木（全部つながる）＋ 少しの輪。わき道は、すぐ途切れる（幅 2）
 *   ・行き止まり：森の奥への、小さなくぼみ（幅 1・2〜4 マス。お尻シーフの待ち伏せ・イベント用）
 *   返すのは、部屋（空き地）と行き止まりの一覧
 */
export function buildForest({ w, h, tiles, deco, rnd, ri, T }) {
  const lo = 2;
  const hiX = w - 3;
  const hiY = h - 3;
  const carve = (x, y, d = DECO.PATH) => {
    if (x < lo || y < lo || x > hiX || y > hiY) return;
    const k = y * w + x;
    if (tiles[k] === TILE.WALL) deco[k] = d;
    tiles[k] = TILE.FLOOR;
  };
  // 幅 bw の刷毛で塗る（2：右下へ 2×2、3：まわり 3×3）
  const brush = (x, y, bw) => {
    const o = bw === 3 ? -1 : 0;
    for (let dy = 0; dy < bw; dy++) for (let dx = 0; dx < bw; dx++) carve(x + o + dx, y + o + dy);
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // 1. 空き地（広場）。重ならないように、森じゅうに散らす
  const rooms = [];
  const C = T.clearings ?? { min: 6, max: 8, rMin: 2, rMax: 3 };
  const n = ri(C.min, C.max);
  for (let tries = 0; rooms.length < n && tries < n * 60; tries++) {
    const r = ri(C.rMin, C.rMax);
    const cx = ri(r + 3, w - r - 4);
    const cy = ri(r + 3, h - r - 4);
    if (rooms.some((o) => Math.abs(o.cx - cx) < o.rx + r + 5 && Math.abs(o.cy - cy) < o.ry + r + 4)) continue;
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r + r * 0.6) carve(x, y, DECO.NONE);
    }
    rooms.push({ x: cx - r, y: cy - r, w: r * 2 + 1, h: r * 2 + 1, cx, cy, rx: r, ry: r, clearing: true });
  }
  // 2. 獣道：a から b へ、揺れながら（まっすぐ向かわない）。幅は道ごとに 2 か 3
  const W = T.trailWidth ?? [2, 3];
  const wobble = T.wobble ?? 0.35;
  const trail = (ax, ay, bx, by, { bw = ri(W[0], W[1]), maxSteps = 400, stopAt = null } = {}) => {
    let x = ax;
    let y = ay;
    let dir = null;
    for (let i = 0; i < maxSteps; i++) {
      brush(x, y, bw);
      if (stopAt && i >= stopAt) return;
      if (!stopAt && Math.abs(x - bx) <= 1 && Math.abs(y - by) <= 1) return;
      const toward = Math.abs(bx - x) > Math.abs(by - y) ? [Math.sign(bx - x), 0] : [0, Math.sign(by - y)];
      // 曲がり：ときどき横へそれる。それた向きは、しばらく続く（ゆるいカーブ）
      if (!dir || rnd() < 0.3) dir = rnd() < wobble ? (toward[0] ? [0, rnd() < 0.5 ? -1 : 1] : [rnd() < 0.5 ? -1 : 1, 0]) : toward;
      if (stopAt == null && rnd() < 0.5) dir = toward;   // 向かう先へは、ちゃんと近づく
      x = clamp(x + dir[0], lo + 1, hiX - 1);
      y = clamp(y + dir[1], lo + 1, hiY - 1);
    }
  };
  // 空き地を、近い順の木でつなぐ（全部つながる）＋ 輪
  const inTree = [0];
  const edges = [];
  while (inTree.length < rooms.length) {
    let best = null;
    for (const i of inTree) for (let j = 0; j < rooms.length; j++) {
      if (inTree.includes(j)) continue;
      const d = Math.abs(rooms[i].cx - rooms[j].cx) + Math.abs(rooms[i].cy - rooms[j].cy);
      if (!best || d < best.d) best = { i, j, d };
    }
    inTree.push(best.j);
    edges.push([best.i, best.j]);
  }
  const loops = Math.round(rooms.length * (T.loopRate ?? 0.35));
  for (let k = 0; k < loops; k++) {
    const i = ri(0, rooms.length - 1);
    const near = rooms.map((r, j) => ({ j, d: Math.abs(r.cx - rooms[i].cx) + Math.abs(r.cy - rooms[i].cy) })).filter((o) => o.j !== i).sort((p, q) => p.d - q.d);
    const pick = near[ri(1, Math.min(2, near.length - 1))] ?? near[0];
    if (pick && !edges.some(([p, q]) => (p === i && q === pick.j) || (p === pick.j && q === i))) edges.push([i, pick.j]);
  }
  for (const [i, j] of edges) trail(rooms[i].cx, rooms[i].cy, rooms[j].cx, rooms[j].cy);
  // 3. わき道：道のふちから、森へ少し入って途切れる（幅 2）
  const S = T.spurs ?? { min: 4, max: 7, len: [5, 10] };
  const floorCells = () => { const out = []; for (let y = lo + 1; y < hiY; y++) for (let x = lo + 1; x < hiX; x++) if (tiles[y * w + x] !== TILE.WALL) out.push({ x, y }); return out; };
  const ns = ri(S.min, S.max);
  for (let k = 0, cells = floorCells(); k < ns && cells.length; k++) {
    const c = cells[ri(0, cells.length - 1)];
    const [dx, dy] = DIRS4[ri(0, 3)];
    trail(c.x, c.y, c.x + dx * 30, c.y + dy * 30, { bw: 2, stopAt: ri(S.len[0], S.len[1]) });
  }
  // 4. 木を 1 本：まわり 8 マスがみな床（広い道・空き地のふち）なら、ときどき。空き地の真ん中は空けておく
  //    1 本ずつ、まわりが全部床のところにだけ置くので、道は切れない
  const treeRate = T.trees ?? 0.06;
  for (let y = lo + 1; y < hiY; y++) for (let x = lo + 1; x < hiX; x++) {
    if (tiles[y * w + x] === TILE.WALL || rnd() >= treeRate) continue;
    if (openAround8(tiles, w, h, x, y) < 8) continue;
    if (rooms.some((r) => Math.abs(x - r.cx) <= 1 && Math.abs(y - r.cy) <= 1)) continue;
    tiles[y * w + x] = TILE.WALL;
    deco[y * w + x] = DECO.NONE;
  }
  // 花畑（空き地の中に、少し）
  const F = T.flowers ?? { min: 1, max: 2 };
  const nf = ri(F.min, F.max);
  for (let i = 0; i < nf && rooms.length; i++) {
    const r = rooms[ri(0, rooms.length - 1)];
    for (let y = r.cy - 1; y <= r.cy + 1; y++) for (let x = r.cx - 1; x <= r.cx + 1; x++) if (tiles[y * w + x] !== TILE.WALL && (x !== r.cx || y !== r.cy)) deco[y * w + x] = DECO.FLOWER;
  }
  pruneUnreachable(w, h, tiles, deco, rooms[0].cx, rooms[0].cy);
  // 5. 行き止まり：森の奥への、小さなくぼみ（幅 1）。奥のマスは、まわり 8 マスで通れるのが 1 つ
  const DE = T.hollows ?? { min: 8, max: 11, len: [2, 4] };
  const deadEnds = addDeadEnds({ w, h, tiles, deco, rnd, ri, n: ri(DE.min, DE.max), len: DE.len });
  return { rooms, deadEnds };
}

/** 歩いて行ける野原が、いちばん多い所の野原を 1 つ返す（同じ数なら、先に作った野原の側。野原が無ければ null） */
export function mainClearing(w, h, tiles, rooms) {
  const walk = (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL;
  const seen = new Set();
  let best = null;
  let bestN = 0;
  for (const r of rooms) {
    if (seen.has(r)) continue;
    const dist = bfsDistances(w, h, walk, r.cx, r.cy);
    const group = rooms.filter((o) => o === r || dist[o.cy * w + o.cx] >= 0);
    for (const o of group) seen.add(o);
    if (group.length > bestN) { best = r; bestN = group.length; }
  }
  return best;
}

/**
 * 川辺：野原と小道（すでに掘ってある）を、蛇行する川が横切る。橋を bridges 本かける
 *   川のマスは壁（通れない）で、DECO.WATER（見通しは通す。FloorMap.isOpaque）
 */
export function carveRiver({ w, h, tiles, deco, rnd, ri, rooms, T }) {
  const R = T.river ?? { width: [3, 4], bridges: [2, 3], wander: 0.35 };
  const vertical = w < h;   // 長いほうを横切る
  const len = vertical ? h : w;
  const span = vertical ? w : h;
  let mid = Math.floor(span * (0.4 + rnd() * 0.2));
  const width = ri(R.width[0], R.width[1]);
  const at = (i, j) => (vertical ? (i * w + j) : (j * w + i));   // i：川の流れの向き、j：横切る向き
  const centers = [];
  for (let i = 0; i < len; i++) {
    if (rnd() < R.wander) mid = Math.max(4, Math.min(span - 5 - width, mid + (rnd() < 0.5 ? -1 : 1)));
    centers.push(mid);
    for (let j = mid; j < mid + width; j++) { const k = at(i, j); tiles[k] = TILE.WALL; deco[k] = DECO.WATER; }
  }
  // 橋：川の流れに沿って、等間隔くらいに。橋の両端から、近くの床まで小道を通す
  const nB = ri(R.bridges[0], R.bridges[1]);
  const bridges = [];
  const reach = (i, j0, dir) => { for (let d = 0, j = j0; d < 30 && j > 1 && j < span - 2; d++, j += dir) if (tiles[at(i, j)] !== TILE.WALL) return d; return Infinity; };
  // 両岸の近くに床がある所を、目安の位置 aim のまわり（win）から探す（森の奥に架けて、孤立させない）
  const place = (aim, win) => {
    let i = -1;
    let best = Infinity;
    for (let k = Math.max(3, aim - win); k <= Math.min(len - 4, aim + win); k++) {
      if (bridges.some((o) => Math.abs((vertical ? o.y : o.x) - k) < 6)) continue;
      const cost = Math.max(reach(k, centers[k] - 1, -1), reach(k, centers[k] + width, 1)) + Math.abs(k - aim) * 0.2;
      if (cost < best) { best = cost; i = k; }
    }
    if (i < 0 || best === Infinity) return false;
    const c = centers[i];
    for (let j = c - 1; j <= c + width; j++) {
      const k = at(i, j);
      if (j === c - 1 || j === c + width) { if (tiles[k] === TILE.WALL && deco[k] !== DECO.WATER) { tiles[k] = TILE.FLOOR; deco[k] = DECO.PATH; } continue; }
      tiles[k] = TILE.FLOOR;
      deco[k] = DECO.BRIDGE;
    }
    // 橋のたもとから、両岸の床まで（まっすぐ）
    for (const dir of [-1, 1]) {
      let j = dir < 0 ? c - 2 : c + width + 1;
      for (let guard = 0; guard < span && j > 1 && j < span - 2; guard++, j += dir) {
        const k = at(i, j);
        if (tiles[k] !== TILE.WALL) break;
        tiles[k] = TILE.FLOOR;
        deco[k] = DECO.PATH;
      }
    }
    bridges.push(vertical ? { x: c, y: i } : { x: i, y: c });
    return true;
  };
  for (let b = 0; b < nB; b++) place(Math.max(3, Math.min(len - 4, Math.floor(((b + 0.5) / nB) * len) + ri(-3, 3))), 10);
  for (let tries = 0; bridges.length < R.bridges[0] && tries < 4; tries++) place(ri(3, len - 4), len);   // 足りなければ、川じゅうから
  // 部屋（野原）の真ん中が川に沈んだら、その部屋は外す
  const kept = rooms.filter((r) => deco[r.cy * w + r.cx] !== DECO.WATER && tiles[r.cy * w + r.cx] !== TILE.WALL);
  // 2026-12-23：残すのは、野原がいちばん多くつながっている側（前は、最初の野原の側。そこが川で切り離されていると、大きい側が消えて、野原 1 つ・敵 0 人の階になっていた）
  const main = mainClearing(w, h, tiles, kept);
  if (main) pruneUnreachable(w, h, tiles, deco, main.cx, main.cy);
  const alive = kept.filter((r) => tiles[r.cy * w + r.cx] !== TILE.WALL);   // 向こう岸に取り残された野原は、外す
  return { rooms: alive, bridges: bridges.filter((b) => deco[b.y * w + b.x] === DECO.BRIDGE) };
}

/**
 * ボスの庭園（最後の階。決まった形）：下の入口から花の小道を北へ。堀と橋を渡ると、おひめさまの玉座の広場。階段は玉座の奥
 *   # 森 / . 芝 / , 花 / : 土の道 / ~ 水（堀） / = 橋 / S 始まり / B ボス / > 階段
 */
export const BOSS_GARDEN = [
  '##########################################',
  '##########################################',
  '###############....>....##################',
  '#############.............################',
  '###########,,.............,,##############',
  '##########,,......:B:......,,#############',
  '##########,.......:::.......,#############',
  '##########,,......:::......,,#############',
  '###########,,.....:::.....,,##############',
  '#############.....:::.....################',
  '##############~~~~~=~~~~~~################',
  '#############~~~~~~=~~~~~~~###############',
  '##############~~~~~=~~~~~~################',
  '##########,,......:::......,,#############',
  '########,,,.......:::.......,,,###########',
  '#######,,..,,.....:::.....,,..,,##########',
  '#######,.....,,...:::...,,.....,##########',
  '#######,,.....,,..:::..,,.....,,##########',
  '########,,.....,,.:::.,,.....,,###########',
  '##########,,......:::......,,#############',
  '############,,....:::....,,###############',
  '##############....:::....#################',
  '################..:::..###################',
  '##################:::#####################',
  '##################:S:#####################',
  '##################:::#####################',
  '##########################################',
  '##########################################'
];

/** ボスの庭園を、tiles・deco に描く。{ start, stairs, bossSpot, rooms } */
export function buildBossGarden({ w, h, tiles, deco }) {
  const rows = BOSS_GARDEN;
  const gh = rows.length;
  const gw = rows[0].length;
  const ox = Math.floor((w - gw) / 2);
  const oy = Math.floor((h - gh) / 2);
  const out = { start: null, stairs: null, bossSpot: null };
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const ch = rows[y][x];
    const k = (oy + y) * w + ox + x;
    if (ch === '#') continue;
    if (ch === '~') { deco[k] = DECO.WATER; continue; }
    tiles[k] = TILE.FLOOR;
    deco[k] = ch === ',' ? DECO.FLOWER : ch === ':' || ch === 'S' || ch === 'B' ? DECO.PATH : ch === '=' ? DECO.BRIDGE : DECO.NONE;
    if (ch === 'S') out.start = { x: ox + x, y: oy + y };
    if (ch === 'B') out.bossSpot = { x: ox + x, y: oy + y };
    if (ch === '>') out.stairs = { x: ox + x, y: oy + y };
  }
  // 部屋：玉座の広場（北）と、入口の庭（南）
  out.rooms = [
    { x: ox + 10, y: oy + 2, w: 20, h: 8, cx: ox + 19, cy: oy + 6, rx: 9, ry: 4, clearing: true, throne: true },
    { x: ox + 7, y: oy + 13, w: 26, h: 13, cx: ox + 19, cy: oy + 24, rx: 12, ry: 6, clearing: true, entrance: true }
  ];
  return out;
}
