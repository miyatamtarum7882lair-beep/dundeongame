// File: src/dungeon/columns.js
// 柱とアーチを立てる（2026-12-28）。形と立て方の表は data/columns.js、描くのは ui/relief/columns.js
//   床のマスのまん中に、柱を 1 本。そのマスは、壁と同じで歩けない・弾も通らないが、向こうは見える（FloorMap.columns）。
//   tiles は床のまま（床の絵・となりの壁の絵を変えないため）。歩けるかは FloorMap.tileAt・isWalkable が答える
//   決まり
//     ・階ができあがったあと、その階だけのくじ（seed と階から作る）で置く。ほかのくじは使わないので、部屋・女の子・宝の場所は変わらない
//     ・まわり 8 マスが、同じ高さの歩ける床の所だけ（edge は、片がわに水や壁があってもよい）。道を切ることはない（keepsPath）
//     ・段・梯子・扉・橋・始まり・階段・女の子・しかけの場所には立てない（spotsOf）
import { TILE, DECO } from './tiles.js';
import { mulberry32 } from '../core/util.js';
import { COLUMN_STYLES, columnPlanOf } from '../data/columns.js';

const N8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];   // 北から右まわり
/** 柱を立てない床の飾り（しくみのある所・上に物が乗っている所） */
const NO_DECO = new Set([DECO.STEPS, DECO.LADDER, DECO.DOOR, DECO.ROOMDOOR, DECO.BRIDGE, DECO.PUDDLE, DECO.SLIME, DECO.CSTAGE, DECO.BED, DECO.CHAIR, DECO.RUNE, DECO.CONFESS, DECO.TORII, DECO.ARCH, DECO.PENDULUM, DECO.STONES, DECO.EBUTAI, DECO.VEIL, DECO.BOOTH, DECO.SHACK]);
const MAX_LIST = 48;   // これより長い場所の一覧は、床の広がり（置き場所ではない）とみなす

/** いろいろな入れ物から、場所（{ x, y }。四角は除く）を集める */
function spotsOf(roots) {
  const out = new Set(), seen = new Set();
  const walk = (o, d) => {
    if (!o || typeof o !== 'object' || d > 5 || seen.has(o) || ArrayBuffer.isView(o)) return;
    seen.add(o);
    if (Array.isArray(o)) {
      if (o.length > MAX_LIST && typeof o[0]?.x === 'number') return;
      for (const v of o) walk(v, d + 1);
      return;
    }
    if (o instanceof Map || o instanceof Set) return;
    if (Number.isInteger(o.x) && Number.isInteger(o.y) && o.w == null) out.add(`${o.x},${o.y}`);
    for (const k of Object.keys(o)) walk(o[k], d + 1);
  };
  for (const r of roots) walk(r, 0);
  return out;
}

/**
 * 低い壁・柵・風車を、柱の入れ物へ。m：となりへ続く向き（北 1・東 2・南 4・西 8。壁が切れ目なくつながるように）・look：種類 → 形（data/columns.js の posts）
 */
function seatPosts({ w, posts, cols, look, ri, height, mills }) {
  const kind = new Map(posts.map((p) => [p.y * w + p.x, p.kind])), low = (i, j) => { const k = kind.get(j); return k && k !== 'mill' && (height?.[i] ?? 0) === (height?.[j] ?? 0); };   // 高さのちがうとなりへは、つづけない
  for (const p of posts) {
    const i = p.y * w + p.x, m = (low(i, i - w) ? 1 : 0) | (low(i, i + 1) ? 2 : 0) | (low(i, i + w) ? 4 : 0) | (low(i, i - 1) ? 8 : 0);
    const mill = p.kind === 'mill' ? mills.find((q) => p.x >= q.x && p.x < q.x + 2 && p.y >= q.y && p.y < q.y + 2) ?? null : null;
    cols.set(i, { x: p.x, y: p.y, style: look[p.kind] ?? look.wall, v: ri(0, 5), cut: 1, post: p.kind, m, ...(mill ? { mill: { x: mill.x, y: mill.y } } : null) });
  }
}

/** その階の、柱の表の名前（ステージ:マップ） */
const mapIdOf = (F) => (F.variant ? F.variant.id : F.mansion ? F.terrain ?? (F.mansion.throne ? 'throne' : 'hall') : F.terrain);

export function raiseColumns(F) {
  const { w, h, tiles, deco, rooms, start, stairs, seed, floor, stageId, brothel, mansion, relief, castleHeight } = F;
  const posts = F.own?.posts ?? [];   // 形を自分で決める地形の、低い壁・柵・風車（2026-12-31。dungeon/terrains/）：柱と同じ入れ物で持つ（歩けない・向こうは見える・蜜室におおわれると、しまわれる）
  const plan = columnPlanOf(stageId, mapIdOf(F)) ?? (posts.length ? { style: null, plans: [] } : null);
  if (!plan) return;
  const rnd = mulberry32((seed ^ Math.imul(floor + 7, 0x51ab3c17)) >>> 0);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const height = castleHeight ?? relief?.height ?? mansion?.height ?? null;
  const at = (x, y) => y * w + x;
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const hOf = (x, y) => height?.[at(x, y)] ?? 0;
  const land = F.dist0?.info?.land;   // 水の都の、段々の地面（2026-12-30）：石段の行と、そのとなりの行には立てない・高さのちがう所へは渡さない
  const onSteps = (y) => Boolean(land?.some((s) => y >= s.y - 1 && y <= s.y + s.rows));
  const terrace = (y) => land?.filter((s) => y < s.y).length ?? 0;
  const cols = new Map();   // マスの番号 → 柱
  if (posts.length) seatPosts({ w, posts, cols, look: plan.posts ?? {}, ri, height: F.own.height, mills: F.own.mills ?? [] });
  const links = [];
  // district1：繁華街の賭けの場所・席（2026-12-29。前は、ただの印の F.district を渡していて、うたた寝の子や舞台の子が、まれに柱の中にいた）
  const spots = spotsOf([F.enemySpawns, F.specialTiles, F.dist0, F.district1, mansion, brothel, relief && { ...relief, height: null, used: null }, F.bossGarden, F.deadEnds, F.bridges, F.prisonCells]);
  const open = (x, y) => inside(x, y) && tiles[at(x, y)] !== TILE.WALL && !cols.has(at(x, y));
  const far = (p, x, y, d) => !p || Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) > d;
  /** ここを柱でふさいでも、まわりの道がつながったままか（まわり 8 マスの歩ける所が、ひと続き） */
  const keepsPath = (x, y) => {
    let runs = 0;
    for (let k = 0; k < 8; k++) {
      const a = open(x + N8[k][0], y + N8[k][1]), b = open(x + N8[(k + 1) % 8][0], y + N8[(k + 1) % 8][1]);
      if (!a && b) runs += 1;
    }
    return runs <= 1;
  };
  // ボスの席の前（2026-12-31）：左右 2 マス・席の 2 マス奥（玉座と、そのうしろの通り道）から 7 マス手前までは空ける。前は、待っているボスと玉座の真ん前に、柱が立つことがあった
  const seat = F.bossGarden?.bossSpot ?? mansion?.throne ?? brothel?.throne ?? F.dist0?.info?.bossSpot ?? null;
  const beforeSeat = (x, y) => Boolean(seat) && Math.abs(x - seat.x) <= 2 && y >= seat.y - 2 && y <= seat.y + 7;
  const off = new Set((plan.off ?? []).map((k) => DECO[k]));   // この床には立てない（庭園の石の道）
  const blocked = (x, y) => !inside(x, y) || tiles[at(x, y)] === TILE.WALL;
  /** 入口（両わきが壁の、せまい所）の、まっすぐ正面か：部屋に入る所の前には立てない */
  const atDoor = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
    for (let k = 1; k <= 4; k++) {
      const nx = x + dx * k, ny = y + dy * k;
      if (blocked(nx, ny)) return false;
      if (blocked(nx + dy, ny + dx) && blocked(nx - dy, ny - dx)) return true;
      if (k <= 3 && ((blocked(nx + dy, ny + dx) && !blocked(nx - dy, ny - dx) && blocked(nx - dy * 2, ny - dx * 2)) || (blocked(nx - dy, ny - dx) && !blocked(nx + dy, ny + dx) && blocked(nx + dy * 2, ny + dx * 2)))) return true;
    }
    return false;
  });
  const legal = (x, y, near = false) => {
    if (!inside(x, y) || !open(x, y) || tiles[at(x, y)] !== TILE.FLOOR || NO_DECO.has(deco[at(x, y)]) || off.has(deco[at(x, y)]) || spots.has(`${x},${y}`) || beforeSeat(x, y)) return false;
    const hh = hOf(x, y);
    if (hh < 0 || onSteps(y) || !far(start, x, y, 2) || !far(stairs, x, y, 2)) return false;
    if (F.dist0?.info?.shores?.some((b) => !far({ x: b.cx, y: b.cy }, x, y, 5))) return false;   // 水の都：花の開く所には立てない
    let free = 0;
    for (const [dx, dy] of N8) {
      const nx = x + dx, ny = y + dy;
      if (cols.has(at(nx, ny))) return false;
      const ok = open(nx, ny);
      if (ok && (hOf(nx, ny) !== hh || deco[at(nx, ny)] === DECO.STEPS || deco[at(nx, ny)] === DECO.LADDER || deco[at(nx, ny)] === DECO.DOOR || deco[at(nx, ny)] === DECO.ROOMDOOR || deco[at(nx, ny)] === DECO.BRIDGE)) return false;
      if (ok) free += 1;
    }
    if (atDoor(x, y)) return false;
    return near ? free >= 5 && keepsPath(x, y) : free === 8;
  };
  const styleOf = (p) => (p.style && COLUMN_STYLES[p.style] ? p.style : plan.style);
  const add = (x, y, style) => {
    const st = COLUMN_STYLES[style];
    const c = { x, y, style, v: ri(0, 5), cut: st.broken && rnd() < st.broken ? 0.28 + rnd() * 0.5 : 1 };
    cols.set(at(x, y), c);
    return c;
  };
  const clearBetween = (a, b) => {
    const dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y);
    for (let x = a.x + dx, y = a.y + dy; x !== b.x || y !== b.y; x += dx, y += dy) if (!open(x, y) || hOf(x, y) !== hOf(a.x, a.y)) return false;
    return true;
  };
  const linked = new Set();
  const join = (a, b, style) => {
    if (!a || !b || a === b || (a.x !== b.x && a.y !== b.y)) return;
    if (a.cut < 1 || b.cut < 1 || hOf(a.x, a.y) !== hOf(b.x, b.y) || terrace(a.y) !== terrace(b.y)) return;   // 折れた柱には、何も渡っていない
    const L = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (L < 2 || L > 8 || !clearBetween(a, b)) return;
    const [p, q] = a.x + a.y < b.x + b.y ? [a, b] : [b, a];
    const key = `${p.x},${p.y},${q.x},${q.y}`;
    if (linked.has(key)) return;
    linked.add(key);
    links.push({ x0: p.x, y0: p.y, x1: q.x, y1: q.y, style, h: hOf(p.x, p.y), v: ri(0, 5) });
  };
  /** 並びに立てて、となりどうしをつなぐ（closed：輪） */
  const row = (pts, p, closed = false) => {
    const style = styleOf(p);
    const made = pts.map(([x, y]) => (legal(x, y) ? add(x, y, style) : null));
    if (p.link) for (let k = 0; k + 1 < made.length + (closed ? 1 : 0); k++) join(made[k], made[(k + 1) % made.length], style);
    return made.filter(Boolean).length;
  };
  const marks = (a, b, step) => {   // a..b を、step くらいの間隔で割る（両はしに寄せて、左右対称に）
    const n = Math.max(1, Math.round((b - a) / step)), near = (k) => Math.round(a + ((b - a) * k) / n);
    return b <= a ? [a] : [...new Set(Array.from({ length: n + 1 }, (_, k) => (k * 2 > n ? a + b - near(n - k) : near(k))))];   // 後ろの半分は、前の半分の鏡うつし（2026-12-31：0.5 の切り上げで、1 マスずれていた）
  };

  // ---- 前からの 1 マスの壁の柱（淫魔城） ----
  if (plan.pillars) {
    const old = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (tiles[at(x, y)] !== TILE.WALL || deco[at(x, y)] !== DECO.NONE) continue;
      if (N8.every(([dx, dy]) => tiles[at(x + dx, y + dy)] !== TILE.WALL && deco[at(x + dx, y + dy)] !== DECO.STEPS && hOf(x + dx, y + dy) === hOf(x + 1, y)) && hOf(x + 1, y) >= 0) old.push([x, y]);
    }
    for (const [x, y] of old) { tiles[at(x, y)] = TILE.FLOOR; if (height) height[at(x, y)] = hOf(x + 1, y); add(x, y, plan.style); }
    const near = (c, dx, dy) => { for (let k = 2; k <= 6; k++) { const o = cols.get(at(c.x + dx * k, c.y + dy * k)); if (o) return { o, k }; if (!open(c.x + dx * k, c.y + dy * k)) return null; } return null; };
    for (const c of [...cols.values()]) {   // せまい間隔の向きに、つなぐ
      const e = near(c, 1, 0), s = near(c, 0, 1), wd = near(c, -1, 0), n = near(c, 0, -1);
      const kx = Math.min(e?.k ?? 99, wd?.k ?? 99), ky = Math.min(s?.k ?? 99, n?.k ?? 99);
      if (e && kx <= ky) join(c, e.o, plan.style);
      if (s && ky < kx) join(c, s.o, plan.style);
    }
  }

  // ---- 部屋ごとの立て方 ----
  const decoIds = (list) => new Set((list ?? []).map((k) => DECO[k]));
  const count = new Map();
  const roomPlans = { aisle: aisle, line: line, ring: ring, corners: corners, scatter: scatter };
  const under = (r) => hOf(r.x + (r.w >> 1), r.y + (r.h >> 1)) < 0;
  for (const r of rooms) {
    if (under(r)) continue;
    for (const p of plan.plans) {
      const fn = roomPlans[p.k];
      if (!fn || (p.min && (Math.max(r.w, r.h) < Math.max(...p.min) || Math.min(r.w, r.h) < Math.min(...p.min)))) continue;
      if (p.max && (count.get(p) ?? 0) >= p.max) continue;
      if (p.p != null && rnd() >= p.p) continue;
      if (p.on && !decoIds(p.on).has(deco[at(r.x + (r.w >> 1), r.y + (r.h >> 1))])) continue;
      const n = fn(r, p);
      if (n >= 2 || (p.k === 'scatter' && n)) { count.set(p, (count.get(p) ?? 0) + 1); if (p.k !== 'scatter') break; }   // 1 つの部屋に、立て方は 1 つ（ばらばらの柱だけは、重ねてよい）
    }
  }
  function aisle(r, p) {
    const flat = p.vertical ? false : r.w >= r.h;
    const inset = p.inset ?? 2;
    const L = flat ? r.w : r.h, S = flat ? r.h : r.w;
    const lo = S >= inset * 2 + 4 ? inset : Math.max(1, Math.floor((S - 4) / 2));
    const m = marks(1, L - 2, p.step ?? 3);
    let n = 0;
    for (const s of [lo, S - 1 - lo]) n += row(m.map((q) => (flat ? [r.x + q, r.y + s] : [r.x + s, r.y + q])), p);
    return n;
  }
  function line(r, p) {
    const flat = r.w >= r.h;
    const m = marks(2, (flat ? r.w : r.h) - 3, p.step ?? 3), s = (flat ? r.h : r.w) >> 1;
    return row(m.map((q) => (flat ? [r.x + q, r.y + s] : [r.x + s, r.y + q])), p);
  }
  function ring(r, p) {
    const i = Math.min(p.inset ?? 2, Math.floor((Math.min(r.w, r.h) - 5) / 2));
    const x0 = r.x + i, x1 = r.x + r.w - 1 - i, y0 = r.y + i, y1 = r.y + r.h - 1 - i;
    const mx = marks(x0, x1, p.step ?? 4), my = marks(y0, y1, p.step ?? 4);
    const pts = [...mx.map((x) => [x, y0]), ...my.slice(1, -1).map((y) => [x1, y]), ...[...mx].reverse().map((x) => [x, y1]), ...my.slice(1, -1).reverse().map((y) => [x0, y])];
    return row(pts, p, true);
  }
  function corners(r, p) {
    const x0 = r.x + 1, x1 = r.x + r.w - 2, y0 = r.y + 1, y1 = r.y + r.h - 2;
    return row([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], p, true);
  }
  function scatter(r, p) {
    let n = 0;
    for (let k = 0; k < 30 && n < (p.n ?? 3); k++) {
      const x = r.x + ri(1, r.w - 2), y = r.y + ri(1, r.h - 2);
      if (!legal(x, y) || [...cols.values()].some((c) => Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) < 4)) continue;
      add(x, y, styleOf(p));
      n += 1;
    }
    return n;
  }

  // ---- 床の種類ごとの立て方 ----
  for (const p of plan.plans) {
    if (p.k !== 'grid' && p.k !== 'edge' && p.k !== 'gate') continue;
    const on = decoIds(p.on), style = styleOf(p), step = p.step ?? 4, max = p.max ?? 8;
    const isOn = (x, y) => inside(x, y) && tiles[at(x, y)] !== TILE.WALL && on.has(deco[at(x, y)]);
    if (p.k === 'grid') {
      let best = [];
      for (let oy = 0; oy < step; oy += 1) for (let ox = 0; ox < step; ox += 1) {   // いちばん多く立てられる、ずらし方
        const list = [];
        for (let y = oy; y < h; y += step) for (let x = ox; x < w; x += step) if (isOn(x, y) && legal(x, y)) list.push([x, y]);
        if (list.length > best.length) best = list;
      }
      const keep = best.length <= max ? best : best.map((q) => [q, rnd()]).sort((a, b) => a[1] - b[1]).slice(0, max).map((q) => q[0]);
      const made = keep.filter(([x, y]) => legal(x, y)).map(([x, y]) => add(x, y, style));
      if (p.link) for (const c of made) { join(c, cols.get(at(c.x + step, c.y)), style); if (!links.some((l) => l.y0 === l.y1 && l.y0 === c.y && l.x0 === c.x)) join(c, cols.get(at(c.x, c.y + step)), style); }
    } else if (p.k === 'edge') {
      const by = new Set(p.by.filter((k) => k !== 'WALL').map((k) => DECO[k]));
      const wall = p.by.includes('WALL');
      const isBy = (x, y) => inside(x, y) && ((by.has(deco[at(x, y)]) && !on.has(deco[at(x, y)])) || (wall && tiles[at(x, y)] === TILE.WALL && !deco[at(x, y)]));
      const cand = [];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        if (!isOn(x, y)) continue;
        const side = N8.findIndex(([dx, dy], k) => k % 2 === 0 && (isBy(x + dx, y + dy) || (isBy(x + dx * 2, y + dy * 2) && isOn(x + dx, y + dy))));
        if (side >= 0) cand.push({ x, y, side, key: side % 4 === 0 ? y * 1000 + x : x * 1000 + y + 5e6 });
      }
      cand.sort((a, b) => a.side - b.side || a.key - b.key);
      let n = 0, last = null;
      for (const c of cand) {
        if (n >= max) break;
        const flat = c.side % 4 === 0;
        const same = last && last.side === c.side && (flat ? last.y === c.y : last.x === c.x);
        const gap = same ? (flat ? c.x - last.x : c.y - last.y) : 99;
        if (gap < step || !legal(c.x, c.y, true) || [...cols.values()].some((o) => o !== last?.col && Math.max(Math.abs(o.x - c.x), Math.abs(o.y - c.y)) < Math.min(3, step))) continue;
        const col = add(c.x, c.y, style);
        if (p.link && same && gap <= step + 1) join(last.col, col, style);
        last = { ...c, col };
        n += 1;
      }
    } else {   // gate：まっすぐな道をまたぐ 1 対（柱は、道の両わき）
      const list = [];
      for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
        if (!isOn(x, y)) continue;
        for (const flat of [true, false]) {   // flat：道は南北に通る。柱は東西に並ぶ
          const [ux, uy] = flat ? [1, 0] : [0, 1];
          if (isOn(x - ux, y - uy)) continue;   // 道の、いちばん西（北）のマスから数える
          let wd = 1;
          while (wd <= 4 && isOn(x + ux * wd, y + uy * wd)) wd += 1;
          if (wd > 4) continue;
          if (![-2, -1, 1, 2].every((k) => isOn(x + uy * k, y + ux * k) && isOn(x + ux * (wd - 1) + uy * k, y + uy * (wd - 1) + ux * k))) continue;
          const a = [x - ux, y - uy], b = [x + ux * wd, y + uy * wd];
          if (legal(...a, true) && legal(...b, true)) list.push({ a, b, flat, o: rnd() * 0.5 + (flat ? 0 : 0.35) });
        }
      }
      list.sort((p1, p2) => p1.o - p2.o);
      const done = [];
      for (const q of list) {
        if (done.length >= max) break;
        if (done.some((d) => Math.max(Math.abs(d.a[0] - q.a[0]), Math.abs(d.a[1] - q.a[1])) < step)) continue;
        if (!legal(...q.a, true) || !legal(...q.b, true)) continue;
        const a = add(...q.a, style), b = add(...q.b, style);
        a.cut = b.cut = 1;
        join(a, b, style);
        done.push(q);
      }
    }
  }

  // ---- 通路に渡すアーチ（壁から壁へ。歩ける所はふさがない） ----
  const arches = [];
  const PT = plan.portal;
  if (PT) {
    const wallDeco = decoIds(['NONE', ...(PT.walls ?? [])]);
    const styles = [PT.style].flat();
    const solid = (x, y) => inside(x, y) && tiles[at(x, y)] === TILE.WALL && wallDeco.has(deco[at(x, y)]);
    const plain = (x, y) => open(x, y) && tiles[at(x, y)] === TILE.FLOOR && hOf(x, y) === 0 && !NO_DECO.has(deco[at(x, y)]) && !cols.has(at(x, y));
    const cand = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) for (const flat of [true, false]) {   // flat：東西に渡す（南北の通路）
      const [ux, uy] = flat ? [1, 0] : [0, 1];
      if (!plain(x, y) || !solid(x - ux, y - uy)) continue;
      let n = 1;
      while (n <= PT.wide && plain(x + ux * n, y + uy * n)) n += 1;
      if (n > PT.wide || !solid(x + ux * n, y + uy * n)) continue;
      const wide = (s) => { let o = 0; for (const k of [-1, n]) if (open(x + ux * k + uy * s, y + uy * k + ux * s)) o += 1; return o; };
      const through = (s) => { for (let k = 0; k < n; k++) if (!plain(x + ux * k + uy * s, y + uy * k + ux * s)) return false; return true; };
      if (!through(1) || !through(-1)) continue;
      const mouth = (wide(1) === 2 && wide(-1) === 0) || (wide(-1) === 2 && wide(1) === 0);
      const mid = wide(1) === 0 && wide(-1) === 0;
      if (mouth || mid) cand.push({ x0: x, y0: y, x1: x + ux * (n - 1), y1: y + uy * (n - 1), flat, o: rnd() + (mouth ? 0 : 0.6) + (flat ? 0 : 0.25) });
    }
    cand.sort((a, b) => a.o - b.o);
    const most = Math.round((w * h) / 260);
    for (const c of cand) {
      if (arches.length >= most) break;
      if (arches.some((a) => Math.max(Math.abs(a.x0 - c.x0), Math.abs(a.y0 - c.y0)) < PT.gap)) continue;
      if (rnd() >= PT.p) continue;
      arches.push({ x0: c.x0, y0: c.y0, x1: c.x1, y1: c.y1, flat: c.flat, style: styles[ri(0, styles.length - 1)], v: ri(0, 5) });
    }
  }
  F.columns = { list: [...cols.values()], links, arches };
}
