// File: src/dungeon/domainGround.js
// 女の子の蜜室で、マップそのものを変える・元に戻す（2026-12-30。docs/girl-domains.md）
//   9×9 の中の壁を開き、床を蜜室の床にし、置き物を立てる。閉じると、もとの地図に戻る（変えたマスだけを覚えておく）
//   変えない所：階段・段と梯子・高さのちがう床・吹き抜け・名所・しくみのある置き物（噴水・大釜・社 など）。
//     高さのちがう床のとなりの壁も、開けない（がけの横が、がらんどうに見えてしまう）
//   大きさ：r がいまの半径・R が印（kinds）の枠の半径。ふつうは同じ（9×9）。「こぼれるほど、広がる」子は、枠だけ大きく取って、r を 1 マスずつ変える（resizeDomainGround）
//   画面は知らない。描くほう（ui/domain/）は、map.domains の印（kinds・props・at・end・rev）を見る
import { TILE, DECO } from './tiles.js';
import { levelAt, stairAt } from './levels.js';
import { chebyshev } from './gridMath.js';
import { flatRows } from './landRows.js';

/** 蜜室の中のマスの印（zone.kinds）。NONE は、もとのまま残した所 */
export const DOM = { NONE: 0, FLOOR: 1, OPENED: 2, WALL: 3, PROP: 4 };

const KEEP_WALL = new Set([DECO.VOID, DECO.FOUNTAIN, DECO.CAULDRON, DECO.SHRINE, DECO.BARS, DECO.MIRROR, DECO.ALTAR, DECO.CAMP, DECO.TABLE, DECO.RAIL, DECO.RUBBLE, DECO.YASHIRO]);
const WET = new Set([DECO.LAKE, DECO.WATER, DECO.FLOATLAMP, DECO.BOAT]);
const KEEP_FLOOR = new Set([DECO.STEPS, DECO.LADDER, DECO.BALCONY, DECO.ROOMDOOR]);
const N8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];   // 北から右まわり
/** 置き物の並べ方（まん中からのずれ）。子ごとに、どれか 1 つ */
const LAYOUTS = [
  [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, -4]],
  [[-2, -3], [2, -3], [-4, 0], [4, 0], [-2, 3], [2, 3]],
  [[-3, -2], [3, -2], [-3, 2], [3, 2], [-1, -4], [1, -4]],
  [[-4, -3], [4, -3], [0, -3], [-3, 3], [3, 3]],
  [[-1, -3], [1, -3], [-3, 0], [3, 0], [-3, 4], [3, 4]]
];

const inRect = (o, x, y) => x >= o.x && y >= o.y && x < o.x + (o.w ?? 1) && y < o.y + (o.h ?? 1);

/** そのマスを、蜜室でどう扱うか*/
function kindAt(map, x, y) {
  if (!map.inBounds(x, y)) return DOM.NONE;
  const i = y * map.w + x, d = map.deco[i], t = map.tiles[i];
  if (levelAt(map, x, y) !== 0 || t === TILE.STAIRS || KEEP_FLOOR.has(d) || KEEP_WALL.has(d) || stairAt(map, x, y)) return DOM.NONE;
  if (map.frames?.has(i) || map.landmarks.some((o) => inRect(o, x, y)) || map.scenery.some((o) => inRect(o, x, y))) return DOM.NONE;
  if (t !== TILE.WALL) return DOM.FLOOR;
  if (x < 1 || y < 1 || x >= map.w - 1 || y >= map.h - 1) return DOM.WALL;   // 地図のふち
  for (const [dx, dy] of N8) {
    const nx = x + dx, ny = y + dy;
    if (levelAt(map, nx, ny) !== 0 || stairAt(map, nx, ny) || map.decoAt(nx, ny) === DECO.VOID) return DOM.WALL;
  }
  return DOM.OPENED;
}

/** まん中 (cx, cy) に開くと、どうなるか。from：その子のいるマス（ここからつながる壁だけを開く）。床でなければ null */
export function surveyDomain(map, cx, cy, r, from) {
  const n = 2 * r + 1, kinds = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) kinds[y * n + x] = kindAt(map, cx - r + x, cy - r + y);
  const seen = new Uint8Array(n * n), q = [[from.x - cx + r, from.y - cy + r]];
  if (chebyshev(cx, cy, from.x, from.y) > r || kinds[q[0][1] * n + q[0][0]] !== DOM.FLOOR) return null;
  seen[q[0][1] * n + q[0][0]] = 1;
  for (let k = 0; k < q.length; k++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = q[k][0] + dx, y = q[k][1] + dy, i = y * n + x;
    if (x < 0 || y < 0 || x >= n || y >= n || seen[i] || (kinds[i] !== DOM.FLOOR && kinds[i] !== DOM.OPENED)) continue;
    seen[i] = 1;
    q.push([x, y]);
  }
  for (let i = 0; i < kinds.length; i++) if (kinds[i] === DOM.OPENED && !seen[i]) kinds[i] = DOM.WALL;
  let wet = 0;   // 水だったマス（川・湖・水路）
  for (const [x, y] of q) if (kinds[y * n + x] === DOM.OPENED && WET.has(map.deco[(cy - r + y) * map.w + cx - r + x])) wet += 1;
  return { cx, cy, r, n, kinds, floor: q.length, wet };
}

const NEAR_HERO = 4;   // まん中が主人公から 1 マス離れるのは、床が 4 マス減るのと同じ重さ
/**
 * 広く開けて、主人公が真ん中に近いまん中を選ぶ（その子のまわり 2 マスまで。その子と主人公は、中に入れる）。せまければ null
 *   2026-12-31：前は、その子の足もとに近い所を選んでいたので、主人公がふちにいて、すぐ外へ出てしまった
 *   段々の地面（水の都）では、石段にかからない所だけ：1 つの蜜室は、ぜんぶ同じ高さ
 *   maxWet：水の上へはみ出してよい割合。前は、岸にいる子が、半分以上水の上に開いていた（2026-12-31）
 * @param {{ x, y }} from その子 @param {{ x, y }} hero 主人公 @param deep 主人公を、まん中からこのマス数より内側に入れる（ふちに置くと、1 歩で出られてしまう）
 */
export function planDomain(map, from, hero, { r = 4, minFloor = 30, deep = r, maxWet = Infinity } = {}) {
  let best = null, top = -Infinity;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const cx = from.x + dx, cy = from.y + dy;
    if ((hero && chebyshev(cx, cy, hero.x, hero.y) > deep) || !flatRows(map, cy - r, cy + r)) continue;
    if ((map.domains ?? []).some((z) => z.live && chebyshev(z.cx, z.cy, cx, cy) <= z.r + r + 1)) continue;   // 蜜室どうしは、重ならない
    const s = surveyDomain(map, cx, cy, r, from);
    const own = Math.max(Math.abs(dx), Math.abs(dy)), far = hero ? chebyshev(cx, cy, hero.x, hero.y) : own;
    const score = s && s.wet <= maxWet * s.floor ? s.floor - s.wet - NEAR_HERO * far - 0.5 * own : -Infinity;
    if (score > top) { top = score; best = s; }
  }
  return best && best.floor >= minFloor ? best : null;
}

const cellOf = (z, x, y) => (Math.abs(x - z.cx) <= z.r && Math.abs(y - z.cy) <= z.r ? (y - z.cy + z.R) * z.n + (x - z.cx + z.R) : -1);
/** そのマスの、蜜室での印（外なら NONE） */
export const domainKind = (z, x, y) => { const i = cellOf(z, x, y); return i < 0 ? DOM.NONE : z.kinds[i]; };
/** そのマスをおおう、開いている蜜室 */
export const domainAt = (map, x, y) => map?.domains?.find((z) => z.live && cellOf(z, x, y) >= 0) ?? null;

/** ここをふさいでも、まわりの道がつながったままか（まわり 8 マスの歩ける所が、ひと続き） */
function keepsPath(open, x, y) {
  let runs = 0;
  for (let k = 0; k < 8; k++) if (open(x + N8[k][0], y + N8[k][1]) && !open(x + N8[(k + 1) % 8][0], y + N8[(k + 1) % 8][1])) runs += 1;
  return runs <= 1;
}

/** 印を、いまの大きさの分だけ切り出す（奪い合いで、同じ場所を開きなおすとき） */
export function domainKinds(z) {
  const n = 2 * z.r + 1, kinds = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) kinds[y * n + x] = domainKind(z, z.cx - z.r + x, z.cy - z.r + y);
  return { cx: z.cx, cy: z.cy, r: z.r, n, kinds, floor: z.floor };
}

const nearZone = (z, o) => o.x0 <= z.cx + z.r + 1 && o.x1 >= z.cx - z.r - 1 && o.y0 <= z.cy + z.r + 1 && o.y1 >= z.cy - z.r - 1;
/** 柱と、柱に渡したもの：蜜室にかかるものは、しまっておく（入れ物ごと取りかえる：描くほうの控えが、変わったと分かる） */
function cutColumns(map, z) {
  const inZ = (o) => cellOf(z, o.x, o.y) >= 0, near = (o) => nearZone(z, o);
  const cols = [...(map.columns ?? [])].filter(([, c]) => inZ(c)), links = map.columnLinks.filter(near), arches = map.arches.filter(near);
  if (cols.length) { map.columns = new Map([...map.columns].filter(([, c]) => !inZ(c))); if (!map.columns.size) map.columns = null; }
  if (links.length) map.columnLinks = map.columnLinks.filter((l) => !near(l));
  if (arches.length) map.arches = map.arches.filter((o) => !near(o));
  z.cut.cols.push(...cols); z.cut.links.push(...links); z.cut.arches.push(...arches);
}
/** しまった柱を、戻す。all でなければ、いまの大きさにかからないものだけ。戻した柱のマスを shut へ */
function putColumns(map, z, shut, all) {
  const back = (key, stay) => { const list = z.cut[key].filter((o) => all || !stay(o)); z.cut[key] = z.cut[key].filter((o) => !list.includes(o)); return list; };
  const cols = back('cols', ([, c]) => cellOf(z, c.x, c.y) >= 0), links = back('links', (o) => nearZone(z, o)), arches = back('arches', (o) => nearZone(z, o));
  if (cols.length) { map.columns = new Map([...(map.columns ?? []), ...cols]); for (const [, c] of cols) shut.push({ x: c.x, y: c.y }); }
  if (links.length) map.columnLinks = [...map.columnLinks, ...links];
  if (arches.length) map.arches = [...map.arches, ...arches];
}
/** 印が床のマスを、その子の床にする。変えたマスの一覧 */
function takeCells(map, z, ok = () => true) {
  const cells = [];
  for (let y = z.cy - z.r; y <= z.cy + z.r; y++) for (let x = z.cx - z.r; x <= z.cx + z.r; x++) {
    const k = domainKind(z, x, y);
    if ((k !== DOM.FLOOR && k !== DOM.OPENED) || !ok(x, y)) continue;
    const i = y * map.w + x;
    z.undo.push({ i, tile: map.tiles[i], deco: map.deco[i], explored: map.explored[i] });
    map.tiles[i] = TILE.FLOOR;
    map.deco[i] = DECO.DOMAIN;
    cells.push({ x, y });
  }
  return cells;
}
/** 置き物を立てる：道をふさがない所にだけ */
function putProps(map, z, busy, layout) {
  const open = (x, y) => map.isWalkable(x, y), inside = (x, y) => cellOf(z, x, y) >= 0;
  for (const [dx, dy] of LAYOUTS[layout % LAYOUTS.length]) {
    const x = z.cx + dx, y = z.cy + dy, k = domainKind(z, x, y), i = y * map.w + x;
    if ((k !== DOM.FLOOR && k !== DOM.OPENED) || busy(x, y) || !keepsPath(open, x, y)) continue;
    if (N8.some(([ax, ay]) => (!inside(x + ax, y + ay) && open(x + ax, y + ay)) || map.tiles[(y + ay) * map.w + x + ax] === TILE.STAIRS)) continue;   // 外への出口・階段の前は、あけておく
    map.tiles[i] = TILE.WALL;
    map.deco[i] = DECO.DOMPROP;
    z.kinds[cellOf(z, x, y)] = DOM.PROP;
    z.props.push({ x, y, v: z.props.length ? Math.max(...z.props.map((p) => p.v)) + 1 : 0 });
  }
}
/** 濃い床：いくつかの、つながったかたまり。cells のうち share の割合 */
export function deepenDomain(map, z, cells, share, rnd = Math.random) {
  const ok = new Set(cells.map((c) => c.y * map.w + c.x)), done = [];
  let left = Math.round(cells.length * share);
  for (let guard = 0; left > 0 && guard < 40; guard++) {
    let { x, y } = cells[Math.floor(rnd() * cells.length)];
    for (let s = 0; s < 6 && left > 0; s++) {
      const i = y * map.w + x;
      if (ok.has(i) && map.deco[i] === DECO.DOMAIN) { map.deco[i] = DECO.DOMDEEP; done.push(i); left -= 1; }
      const [dx, dy] = N8[Math.floor(rnd() * 8)];
      if (cellOf(z, x + dx, y + dy) >= 0) { x += dx; y += dy; }
    }
  }
  return done;
}

/**
 * 蜜室を開く（地図を変える）
 * @param plan planDomain の答え
 * @param {{ busy: (x, y) => boolean, rnd: () => number, deepShare: number, maxR: number }} o busy：置き物を立ててはいけないマス・deepShare：濃い床の割合・maxR：あとで広がれる半径
 */
export function openDomainGround(map, plan, { busy = () => false, rnd = Math.random, deepShare = 0, layout = 0, maxR = 0, ...info } = {}) {
  const { cx, cy, r } = plan, R = Math.max(r, maxR), n = 2 * R + 1, kinds = new Uint8Array(n * n);
  for (let y = 0; y < plan.n; y++) for (let x = 0; x < plan.n; x++) kinds[(y + R - r) * n + x + R - r] = plan.kinds[y * plan.n + x];
  const z = { ...info, cx, cy, r, R, n, kinds, floor: plan.floor, live: true, rev: 0, props: [], undo: [], cut: { cols: [], links: [], arches: [] } };
  cutColumns(map, z);
  const cells = takeCells(map, z);
  putProps(map, z, busy, layout);
  if (deepShare && cells.length) deepenDomain(map, z, cells, deepShare, rnd);
  map.domains = [...(map.domains ?? []), z];
  map.computeEdges();
  return z;
}

/** 変えたマスを、もとの地図に戻す。ok：戻すマス。ほかのしくみが、あとから変えたマスは、そのまま残す */
function giveBack(map, z, shut, ok = () => true) {
  const keep = [];
  for (const u of z.undo) {
    const x = u.i % map.w, y = Math.floor(u.i / map.w), d = map.deco[u.i];
    if (!ok(x, y)) { keep.push(u); continue; }
    if (d !== DECO.DOMAIN && d !== DECO.DOMDEEP && d !== DECO.DOMPROP) continue;
    if (map.tiles[u.i] !== TILE.STAIRS) map.tiles[u.i] = u.tile;
    map.deco[u.i] = u.deco;
    if (u.tile === TILE.WALL) { map.explored[u.i] = u.explored; shut.push({ x, y }); }
  }
  z.undo = keep;
}

/**
 * 開いている蜜室の大きさを、1 マス変える（「こぼれるほど、広がる」子）。まん中は動かさない
 * @returns {{ x, y }[] | null} 壁や置き物に戻って、立っていられなくなったマス。変えられなければ null
 */
export function resizeDomainGround(map, z, to, { busy = () => false, rnd = Math.random, deepShare = 0, layout = 0 } = {}) {
  if (!z?.live || Math.abs(to - z.r) !== 1 || to > z.R || to < 1) return null;
  const shut = [], was = z.r, ring = (x, y) => Math.max(Math.abs(x - z.cx), Math.abs(y - z.cy));
  if (to > was) {
    // 外側の 1 周を調べる。いまの床からつながる壁だけを開く
    const cells = [];
    for (let y = z.cy - to; y <= z.cy + to; y++) for (let x = z.cx - to; x <= z.cx + to; x++) if (ring(x, y) === to) cells.push({ x, y, k: kindAt(map, x, y) });
    const on = new Set();
    for (let y = z.cy - was; y <= z.cy + was; y++) for (let x = z.cx - was; x <= z.cx + was; x++) if ([DOM.FLOOR, DOM.OPENED].includes(domainKind(z, x, y))) on.add(`${x},${y}`);
    for (let go = true; go;) {
      go = false;
      for (const c of cells) {
        if (c.on || (c.k !== DOM.FLOOR && c.k !== DOM.OPENED) || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => on.has(`${c.x + dx},${c.y + dy}`))) continue;
        c.on = true; go = true;
        on.add(`${c.x},${c.y}`);
      }
    }
    if (!cells.some((c) => c.on)) return null;   // まわりが、変えられない所ばかり
    z.r = to;
    for (const c of cells) z.kinds[cellOf(z, c.x, c.y)] = c.k === DOM.OPENED && !c.on ? DOM.WALL : c.k;
    cutColumns(map, z);
    const took = takeCells(map, z, (x, y) => ring(x, y) === to);
    putProps(map, z, busy, layout);
    const soft = took.filter((c) => map.deco[c.y * map.w + c.x] === DECO.DOMAIN);
    if (deepShare && soft.length) deepenDomain(map, z, soft, deepShare, rnd);
    z.floor += took.length;
  } else {
    const n0 = z.undo.length;
    giveBack(map, z, shut, (x, y) => ring(x, y) > to);
    for (let y = z.cy - was; y <= z.cy + was; y++) for (let x = z.cx - was; x <= z.cx + was; x++) if (ring(x, y) > to) z.kinds[cellOf(z, x, y)] = DOM.NONE;
    z.r = to;
    z.props = z.props.filter((p) => cellOf(z, p.x, p.y) >= 0);
    z.floor -= n0 - z.undo.length;
    putColumns(map, z, shut, false);
    // 回り道だった所が壁に戻って、残った置き物が道をふさぐなら、片づける
    z.props = z.props.filter((p) => {
      if (keepsPath((x, y) => map.isWalkable(x, y), p.x, p.y)) return true;
      const i = p.y * map.w + p.x;
      map.tiles[i] = TILE.FLOOR;
      map.deco[i] = DECO.DOMAIN;
      z.kinds[cellOf(z, p.x, p.y)] = z.undo.find((u) => u.i === i)?.tile === TILE.WALL ? DOM.OPENED : DOM.FLOOR;
      return false;
    });
  }
  z.rev += 1;
  map.computeEdges();
  return shut;
}

/**
 * 蜜室を閉じる（もとの地図に戻す）
 * @returns {{ x, y }[]} 壁や置き物に戻って、立っていられなくなったマス
 */
export function closeDomainGround(map, z) {
  if (!z?.live) return [];
  z.live = false;
  const shut = [], undo = z.undo;
  giveBack(map, z, shut);
  z.undo = undo;   // 描くほうが、閉じるあいだ、もとの姿を見る
  putColumns(map, z, shut, true);
  map.computeEdges();
  return shut;
}

/**
 * 蜜室を閉じるが、水の上だった床は、橋として残す（水の都の岸の子を、花の上で倒したとき。battle/combatShoreBloom.js）
 *   残した花は map.petalBridges に：描くほうが、その子の花の色で塗る
 */
export function keepDomainGround(map, z) {
  if (!z?.live) return [];
  const wet = z.undo.filter((u) => u.tile === TILE.WALL && (u.deco === DECO.LAKE || u.deco === DECO.WATER));
  const shut = closeDomainGround(map, z), on = new Set();
  for (const u of wet) {
    if (map.tiles[u.i] !== TILE.WALL || map.deco[u.i] !== u.deco) continue;   // ほかのしくみが、あとから変えたマス
    map.tiles[u.i] = TILE.FLOOR;
    map.deco[u.i] = DECO.PETALBR;
    map.explored[u.i] = 1;
    on.add(u.i);
  }
  map.petalBridges = [...(map.petalBridges ?? []), { cx: z.cx, cy: z.cy, r: z.r, species: z.species, cells: on }];
  map.computeEdges();
  return shut.filter((t) => !on.has(t.y * map.w + t.x));
}

/** 描き終えた、閉じた蜜室を捨てる */
export function sweepDomains(map, now, sec = 2) {
  if (map.domains?.some((z) => !z.live && now > (z.end ?? 0) + sec)) map.domains = map.domains.filter((z) => z.live || now <= (z.end ?? 0) + sec);
}

/** 主人公が中にいるあいだ、蜜室は、すみずみまで見える（FloorMap.updateVisibility から） */
export function lightDomain(map, hx, hy) {
  const z = domainAt(map, hx, hy);
  if (!z) return;
  for (let y = z.cy - z.r - 1; y <= z.cy + z.r + 1; y++) for (let x = z.cx - z.r - 1; x <= z.cx + z.r + 1; x++) {
    if (!map.inBounds(x, y)) continue;
    const i = y * map.w + x, out = cellOf(z, x, y) < 0;
    if (out ? map.tiles[i] === TILE.WALL && map.edge[i] : domainKind(z, x, y) !== DOM.NONE) map.visible[i] = 1;
  }
}
