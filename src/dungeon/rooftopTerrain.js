// File: src/dungeon/rooftopTerrain.js
// ステージ「淫魔の繁華街」の「屋上のネオン」（2026-12-31）。districtTerrains.js の BUILDERS から呼ぶ
//   ビルの屋上が並ぶ。まん中に広い大通りの谷（南北）、屋上のあいだに細い谷間。谷間は、向こうが見えるが、歩けない（落ちるしくみは無い）
//   屋上から屋上へは、幅 2 の渡り板だけ。どの屋上へも行けるように、渡り板をかけてから、回り道を何本か足す
//   返すのは { rooms, start, info }。info.rooftop：{ roofs: [{ x, y, w, h, tone, kind }], planks: [{ x, y, w, h, dir（'h' 東西・'v' 南北） }], avenue: [x0, x1] }（絵は ui/rooftop/）
import { shuffle } from '../core/util.js';
import { TILE, DECO } from './tiles.js';
import { tools, tryEdit, pruneFrom } from './terrainKit.js';

const EDGE = 3;     // 地図のふちの、谷の幅
const PLANK = 2;    // 渡り板の幅

/** 列を、縦に屋上へ割る：[{ y, h }]。n 棟・あいだに gap マス */
function split(top, bottom, n, gaps, lo, rnd) {
  const total = bottom - top + 1 - gaps.reduce((a, b) => a + b, 0), hs = Array.from({ length: n }, () => lo);
  for (let left = total - lo * n; left > 0; left--) hs[Math.floor(rnd() * n)]++;
  let y = top;
  return hs.map((v, k) => { const q = { y, h: v }; y += v + (gaps[k] ?? 0); return q; });
}

export function buildRooftop({ w, h, tiles, deco, rnd, ri, T }) {
  const { carve, isFloor, rect } = tools(w, h, tiles, deco);
  const R = T.rooftop ?? {};
  const av = ri(...(R.avenue ?? [6, 7])), ax0 = Math.floor((w - av) / 2) + ri(-3, 3), ax1 = ax0 + av - 1;
  const [gLo, gHi] = R.gap ?? [3, 4], top = EDGE, bottom = h - 1 - EDGE;
  const floorAt = (x, y) => isFloor(x, y) && deco[y * w + x] === DECO.ROOFTOP;

  // 1. 屋上：大通りの左右に 2 列ずつ。列ごとに、縦の割り方を変える
  const roofs = [];
  for (const [xa, xb, side] of [[EDGE, ax0 - 1, 0], [ax1 + 1, w - 1 - EDGE, 1]]) {
    const g = ri(gLo, gHi), span = xb - xa + 1 - g, a = Math.round(span * (0.42 + 0.16 * rnd()));
    for (const [cx, cw, col] of [[xa, a, side * 2], [xa + a + g, span - a, side * 2 + 1]]) {
      const n = rnd() < (R.four ?? 0.3) ? 4 : 3, gaps = Array.from({ length: n - 1 }, () => ri(gLo, gHi));
      for (const q of split(top, bottom, n, gaps, 6, rnd)) {
        const cut = [ri(0, 1), ri(0, 1)];   // 左右のふちを、少し引っこめる
        roofs.push({ x: cx + cut[0], y: q.y, w: cw - cut[0] - cut[1], h: q.h, col, kind: '', tone: 0 });
      }
    }
  }
  roofs.forEach((r, k) => { r.id = k; rect(r.x, r.y, r.w, r.h, DECO.ROOFTOP); });
  // 角を欠いて、L の形に（小さい屋上は、そのまま）
  for (const r of roofs) if (r.w >= 10 && r.h >= 8 && rnd() < (R.notch ?? 0.5)) {
    const nw = ri(3, 4), nh = ri(2, 3), nx = rnd() < 0.5 ? r.x : r.x + r.w - nw, ny = rnd() < 0.5 ? r.y : r.y + r.h - nh;
    for (let y = ny; y < ny + nh; y++) for (let x = nx; x < nx + nw; x++) { tiles[y * w + x] = TILE.WALL; deco[y * w + x] = DECO.NONE; }
    r.notch = { x: nx, y: ny, w: nw, h: nh };
  }

  // 2. 渡り板：となりの屋上どうしの、まっすぐに向かいあう所
  const planks = [], links = [];
  const spanOf = (a, b) => {   // かけられる所ぜんぶ
    const out = [];
    if (b.x > a.x + a.w - 1) for (let y = Math.max(a.y, b.y) + 1; y + PLANK < Math.min(a.y + a.h, b.y + b.h); y++) {
      const ends = [];
      for (let k = 0; k < PLANK; k++) { let x0 = a.x + a.w - 1; while (x0 > a.x && !floorAt(x0, y + k)) x0--; let x1 = b.x; while (x1 < b.x + b.w - 1 && !floorAt(x1, y + k)) x1++; ends.push([x0 + 1, x1 - 1]); }
      if (ends[0][0] === ends[1][0] && ends[0][1] === ends[1][1] && ends[0][1] - ends[0][0] + 1 <= av + 3) out.push({ x: ends[0][0], y, w: ends[0][1] - ends[0][0] + 1, h: PLANK, dir: 'h' });
    } else if (b.y > a.y + a.h - 1) for (let x = Math.max(a.x, b.x) + 1; x + PLANK < Math.min(a.x + a.w, b.x + b.w); x++) {
      const ends = [];
      for (let k = 0; k < PLANK; k++) { let y0 = a.y + a.h - 1; while (y0 > a.y && !floorAt(x + k, y0)) y0--; let y1 = b.y; while (y1 < b.y + b.h - 1 && !floorAt(x + k, y1)) y1++; ends.push([y0 + 1, y1 - 1]); }
      if (ends[0][0] === ends[1][0] && ends[0][1] === ends[1][1] && ends[0][1] - ends[0][0] + 1 <= av + 3) out.push({ x, y: ends[0][0], w: PLANK, h: ends[0][1] - ends[0][0] + 1, dir: 'v' });
    }
    return out;
  };
  for (const a of roofs) for (const b of roofs) if ((b.col === a.col + 1 && b.y < a.y + a.h && a.y < b.y + b.h) || (b.col === a.col && b.id === a.id + 1)) links.push({ a, b, wide: a.col === 1 && b.col === 2 });
  const parent = roofs.map((_, k) => k), find = (k) => { while (parent[k] !== k) k = parent[k] = parent[parent[k]]; return k; };
  const clear = (p) => planks.every((q) => p.x > q.x + q.w + 1 || q.x > p.x + p.w + 1 || p.y > q.y + q.h + 1 || q.y > p.y + p.h + 1);
  const lay = (l) => {
    const spots = shuffle(spanOf(l.a, l.b), rnd).filter(clear);
    if (!spots.length) return false;
    const p = spots[0];
    rect(p.x, p.y, p.w, p.h, DECO.BRIDGE);
    planks.push(p);
    return true;
  };
  const rest = [];
  for (const l of shuffle(links, rnd)) { const i = find(l.a.id), j = find(l.b.id); if (i !== j && lay(l)) parent[i] = j; else rest.push(l); }
  let extra = ri(...(R.loops ?? [3, 5]));
  for (const l of shuffle(rest, rnd)) { if (extra <= 0) break; if (lay(l)) extra--; }

  // 3. 始まりは、南のほうの屋上。行けない所（板のかからなかった屋上）は、谷にもどす
  const south = shuffle(roofs.filter((r) => r.y + r.h > h * 0.62), rnd), home = south.reduce((a, b) => (b.y + b.h > a.y + a.h ? b : a), south[0] ?? roofs[0]);
  const start = { x: home.x + (home.w >> 1), y: home.y + home.h - 3 };
  if (!isFloor(start.x, start.y)) { start.x = home.x + (home.w >> 1); start.y = home.y + (home.h >> 1); }
  pruneFrom(w, h, tiles, deco, start.x, start.y);
  const live = roofs.filter((r) => floorAt(r.x + (r.w >> 1), r.y + (r.h >> 1)));

  // 4. 置き物。渡り板の口・始まりのまわりは、空けておく
  const at = (x, y) => y * w + x, keep = new Set();
  const hold = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) keep.add(at(x, y)); };
  hold(start.x - 2, start.y - 2, start.x + 2, start.y + 2);
  for (const p of planks) if (p.dir === 'h') hold(p.x - 2, p.y - 1, p.x + p.w + 1, p.y + p.h); else hold(p.x - 1, p.y - 2, p.x + p.w, p.y + p.h + 1);
  const put = (cells, d) => {
    if (cells.some(([x, y]) => !floorAt(x, y) || keep.has(at(x, y)))) return false;
    if (!tryEdit(w, h, tiles, deco, (set) => { for (const [x, y] of cells) set(x, y, TILE.WALL, d); })) return false;
    for (const [x, y] of cells) hold(x - 1, y - 1, x + 1, y + 1);   // 置き物どうしは、1 マス空ける
    return true;
  };
  const row = (x, y, n, dx = 1, dy = 0) => Array.from({ length: n }, (_, k) => [x + dx * k, y + dy * k]);
  const tries = (n, fn) => { for (let k = 0; k < n; k++) if (fn()) return true; return false; };
  const kinds = [];
  const kindOf = () => { if (!kinds.length) kinds.push(...shuffle(['sign', 'tank', 'plant', 'sign', 'heli'], rnd)); return kinds.pop(); };
  live.forEach((r) => {
    r.kind = r === home ? 'plant' : kindOf();
    r.tone = Math.floor(rnd() * 4);
    if (r.kind === 'heli' && (r.w < 9 || r.h < 8 || r.notch)) r.kind = 'sign';
    if (r.kind === 'heli') { r.pad = { x: r.x + r.w / 2, y: r.y + r.h / 2, r: Math.min(r.w, r.h) / 2 - 1.2 }; hold(Math.floor(r.pad.x - r.pad.r), Math.floor(r.pad.y - r.pad.r), Math.ceil(r.pad.x + r.pad.r) - 1, Math.ceil(r.pad.y + r.pad.r) - 1); }
    if (r.kind === 'sign') tries(12, () => { const n = Math.min(ri(3, 5), r.w - 3); return put(row(ri(r.x + 1, r.x + r.w - 1 - n), r.y, n), DECO.SIGNBACK); });   // 看板は、北のふちに。こちらからは、裏側が見える
    if (r.kind === 'tank') tries(12, () => { const x = ri(r.x + 1, r.x + r.w - 3), y = ri(r.y, r.y + Math.max(0, (r.h >> 1) - 2)); return put([[x, y], [x + 1, y]], DECO.WATERTANK); });
    const units = r.kind === 'heli' ? 1 : r.kind === 'plant' ? ri(2, 3) : ri(1, 2);
    for (let k = 0; k < units; k++) tries(14, () => {
      const n = ri(2, 3);
      if (rnd() < 0.62) return put(row(ri(r.x + 1, Math.max(r.x + 1, r.x + r.w - 1 - n)), ri(r.y + 1, r.y + r.h - 2), n), DECO.ACUNIT);
      return put(row(ri(r.x + 1, r.x + r.w - 2), ri(r.y + 1, Math.max(r.y + 1, r.y + r.h - 2 - n)), n, 0, 1), DECO.VENTPIPE);
    });
  });

  // 5. 残りの壁は、ぜんぶ谷間（向こうが見える）
  for (let k = 0; k < tiles.length; k++) if (tiles[k] === TILE.WALL && deco[k] === DECO.NONE) deco[k] = DECO.ROOFGAP;
  const rooms = live.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, cx: r.x + (r.w >> 1), cy: r.y + (r.h >> 1), roof: true }));
  return { rooms, start, info: { rooftop: { roofs: live, planks: planks.filter((p) => isFloor(p.x, p.y)), avenue: [ax0, ax1] } } };
}
