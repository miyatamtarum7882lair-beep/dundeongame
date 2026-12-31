// File: src/dungeon/terrains/windmill.js
// 風車の丘（2026-12-31。ステージ 2 甘い香りの草原）：石垣で段々になった丘と、麦畑。いちばん高い所に、回る風車
//   歩き方：高い所からは遠くまで見える（いまの高さの決まり：+highSee）。段は、どこからでも飛び降りられるが、上るのは石段だけ（dungeon/levels.js）
//   高さは 1 段が 2（石垣の高さ 60px）。石段は 2 マスで 1 段ぶん・幅 2 マス
//   麦畑は、いまの草むら（DECO.GRASS。中にいる子は、近くまで見えない）。色だけ金色に（ui/terrains/）
import { TILE, DECO } from '../tiles.js';
import { shuffle } from '../../core/util.js';
import { pruneFrom } from '../terrainKit.js';
import { climbOk } from '../levels.js';
import { bankRooms, isFloor, D4 } from './kit.js';

const STEP = 2;   // 石垣 1 段の高さ

export function buildWindmill({ w, h, tiles, deco, rnd, ri, T }) {
  const C = T.hills, at = (x, y) => y * w + x, floor = isFloor(w, h, tiles);
  const height = new Int8Array(w * h), stairMeta = new Map(), posts = [];
  const wave = (n) => Array.from({ length: n }, (_, k) => ({ a: 1 / (k + 1.6), f: (k + 1) * (0.9 + 0.5 * rnd()), p: rnd() * Math.PI * 2 }));
  const wobble = (W, t) => W.reduce((s, q) => s + q.a * Math.sin(t * q.f + q.p), 0);

  // 1. 外がわの森のふち（ゆるい波）と、ところどころの木立
  const E = [wave(4), wave(4), wave(4), wave(4)];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const m = [x - (4 + 1.6 * wobble(E[0], y / 6)), w - 1 - x - (4 + 1.6 * wobble(E[1], y / 6)), y - (4 + 1.4 * wobble(E[2], x / 7)), h - 1 - y - (4 + 1.4 * wobble(E[3], x / 7))];
    if (Math.min(...m) > 0) tiles[at(x, y)] = TILE.FLOOR;
  }

  // 2. 丘：だ円の重なり。まん中へ行くほど高い
  const hills = [], want = ri(...C.n);
  for (let k = 0; k < 300 && hills.length < want; k++) {
    const tier = hills.length ? ri(1, C.tiers) : C.tiers, rx = 4.5 + tier * 2.6 + rnd() * 1.6, ry = rx * (0.66 + 0.14 * rnd());
    const cx = ri(Math.ceil(rx) + 5, w - Math.ceil(rx) - 6), cy = ri(Math.ceil(ry) + 5, h - Math.ceil(ry) - 6);
    if (hills.some((o) => Math.hypot((o.cx - cx) / (o.rx + rx), (o.cy - cy) / (o.ry + ry)) < 0.86)) continue;
    hills.push({ cx, cy, rx, ry, tier, W: wave(4) });
  }
  for (const H of hills) for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) {
    if (!floor(x, y)) continue;
    const dx = (x - H.cx) / H.rx, dy = (y - H.cy) / H.ry, d = Math.hypot(dx, dy) * (1 + 0.09 * wobble(H.W, Math.atan2(dy, dx)));
    if (d < 1) height[at(x, y)] = Math.max(height[at(x, y)], STEP * Math.min(H.tier, 1 + Math.floor((1 - d) * H.tier * 1.08)));
  }
  // 細い出っぱり・1 マスのくぼみをならす（石垣が、のこぎりの歯にならないように）
  for (let pass = 0; pass < 3; pass++) for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) {
    if (!floor(x, y)) continue;
    const v = height[at(x, y)], nb = D4.filter(([dx, dy]) => floor(x + dx, y + dy)).map(([dx, dy]) => height[at(x + dx, y + dy)]);
    const up = nb.filter((q) => q > v).length, low = nb.filter((q) => q < v).length;
    if (up >= 3) height[at(x, y)] = v + STEP; else if (low >= 3) height[at(x, y)] = v - STEP;
  }
  // となりとの差は、1 段まで
  for (let pass = 0, again = true; pass < 8 && again; pass++) { again = false; for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (floor(x, y)) for (const [dx, dy] of D4) if (floor(x + dx, y + dy) && height[at(x, y)] > height[at(x + dx, y + dy)] + STEP) { height[at(x, y)] = height[at(x + dx, y + dy)] + STEP; again = true; } }

  // 3. 風車：丘のてっぺんに 1 つずつ（いちばん高い丘と、あと 1 つ）。足もとの 2×2 マスには入れない
  const taken = new Set(), mark = (x, y, r = 0) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) taken.add(at(x + dx, y + dy)); };
  const mills = [];
  for (const H of [...hills].sort((a, b) => b.tier - a.tier).slice(0, ri(...C.mills))) {
    const top = height[at(H.cx, H.cy)];
    let best = null;
    for (let y = H.cy - 4; y <= H.cy + 3; y++) for (let x = H.cx - 5; x <= H.cx + 4; x++) {
      let ok = true;
      for (let dy = -1; dy <= 2 && ok; dy++) for (let dx = -1; dx <= 2; dx++) if (!floor(x + dx, y + dy) || height[at(x + dx, y + dy)] !== top) { ok = false; break; }
      if (ok) { const d = Math.hypot(x + 0.5 - H.cx, y + 2.5 - H.cy); if (!best || d < best.d) best = { x, y, d }; }
    }
    if (!best) continue;
    mills.push({ x: best.x, y: best.y, w: 2, h: 2, lv: top, v: mills.length });
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) posts.push({ x: best.x + dx, y: best.y + dy, kind: 'mill' });
    for (let dy = -1; dy <= 3; dy++) for (let dx = -1; dx <= 2; dx++) taken.add(at(best.x + dx, best.y + dy));
  }

  // 4. 石段：高い所のまとまりごとに、南から 1 本・ほかの向きから 1〜2 本
  const stairCells = new Set();
  const flight = (x, y, ux, uy) => {   // (x, y)：下の段。そこから (ux, uy) へ上る
    const lo = height[at(x, y)];
    for (let k = 0; k < STEP; k++) { const i = at(x + ux * k, y + uy * k); deco[i] = DECO.STEPS; height[i] = lo + k + 1; stairMeta.set(i, { top: lo + k + 1, bot: lo + k, dx: -ux, dy: -uy }); stairCells.add(i); }
  };
  const flat = (x, y, v) => floor(x, y) && height[at(x, y)] === v && !stairCells.has(at(x, y)) && !taken.has(at(x, y));
  const canFlight = (x, y, ux, uy) => {   // 石段の下・手前・上が、どれも平らで空いているか
    const lo = height[at(x, y)];
    for (let k = -1; k < STEP; k++) if (!flat(x + ux * k, y + uy * k, lo)) return false;
    return flat(x + ux * STEP, y + uy * STEP, lo + STEP) && flat(x + ux * (STEP + 1), y + uy * (STEP + 1), lo + STEP);
  };
  const seen = new Uint8Array(w * h), decks = [];
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || !height[i] || tiles[i] === TILE.WALL) continue;
    const v = height[i], cells = [i];
    seen[i] = 1;
    for (let k = 0; k < cells.length; k++) for (const [dx, dy] of D4) { const j = cells[k] + dx + dy * w; if (!seen[j] && tiles[j] !== TILE.WALL && height[j] === v) { seen[j] = 1; cells.push(j); } }
    decks.push({ v, cells });
  }
  const made = [];
  for (const D of decks.sort((a, b) => a.v - b.v)) {
    if (D.cells.length < 3) { for (const i of D.cells) height[i] = D.v - STEP; continue; }
    const spots = [];
    for (const i of D.cells) { const x = i % w, y = (i - x) / w; for (const [ux, uy] of D4) if (canFlight(x - ux * STEP, y - uy * STEP, ux, uy)) spots.push({ x: x - ux * STEP, y: y - uy * STEP, ux, uy }); }
    shuffle(spots, rnd);
    spots.sort((a, b) => (a.uy === -1 ? 0 : 1) - (b.uy === -1 ? 0 : 1));   // 南から上る石段（カメラから、段が見える）を先に
    const own = [], n = D.cells.length > 60 ? 3 : D.cells.length > 24 ? 2 : 1;
    for (const s of spots) {
      if (own.length >= n) break;
      if (own.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < (own.length > 1 ? 7 : 9) || (o.ux === s.ux && o.uy === s.uy && own.length < 2 && spots.some((q) => q.ux !== o.ux || q.uy !== o.uy) && s.uy === -1 && rnd() < 0.7)) || !canFlight(s.x, s.y, s.ux, s.uy)) continue;
      const wide = [[s.uy, s.ux], [-s.uy, -s.ux]].map(([px, py]) => ({ x: s.x + px, y: s.y + py })).filter((q) => canFlight(q.x, q.y, s.ux, s.uy) && height[at(q.x, q.y)] === height[at(s.x, s.y)]);
      flight(s.x, s.y, s.ux, s.uy);
      if (wide.length) flight(wide[0].x, wide[0].y, s.ux, s.uy);
      own.push(s); made.push(s);
      for (const q of [s, wide[0]]) if (q) { mark(q.x - s.ux, q.y - s.uy, 1); mark(q.x + s.ux * STEP, q.y + s.uy * STEP, 1); }
    }
  }
  // 石段が 1 本も入らなかった高い所は、上に乗っている段・石段・風車ごと、1 段下げる（上れない丘を残さない。上の石段だけが、宙に残らないように）
  const like = () => ({ w, h, tiles, deco, height, stairMeta });
  const home = (() => {   // もとになる場所：いちばん広い、低い地面の、まん中に近い所（丘に囲まれた小さな所を、もとにしない）
    const lab = new Uint8Array(w * h);
    let best = [];
    for (let i = 0; i < lab.length; i++) {
      if (lab[i] || height[i] || tiles[i] === TILE.WALL) continue;
      const cells = [i];
      lab[i] = 1;
      for (let k = 0; k < cells.length; k++) for (const [dx, dy] of D4) { const j = cells[k] + dx + dy * w; if (!lab[j] && tiles[j] !== TILE.WALL && !height[j]) { lab[j] = 1; cells.push(j); } }
      if (cells.length > best.length) best = cells;
    }
    const p = best.map((i) => ({ x: i % w, y: Math.floor(i / w) })).filter((q) => !stairCells.has(at(q.x, q.y)) && !taken.has(at(q.x, q.y)));
    return p.sort((a, b) => Math.hypot(a.x - w / 2, a.y - h * 0.62) - Math.hypot(b.x - w / 2, b.y - h * 0.62))[0] ?? { x: w >> 1, y: h >> 1 };
  })();
  const reachFrom = (s) => {
    const m = like(), got = new Uint8Array(w * h), q = [s];
    got[at(s.x, s.y)] = 1;
    while (q.length) { const c = q.pop(); for (const [dx, dy] of D4) { const x = c.x + dx, y = c.y + dy; if (!floor(x, y) || got[at(x, y)] || posts.some((p) => p.x === x && p.y === y) || !climbOk(m, c.x, c.y, x, y)) continue; got[at(x, y)] = 1; q.push({ x, y }); } }
    return got;
  };
  for (let pass = 0; pass < 6; pass++) {
    const got = reachFrom(home);
    let bad = 0;
    for (let i = 0; i < got.length; i++) {
      if (tiles[i] === TILE.WALL || got[i] || posts.some((p) => at(p.x, p.y) === i)) continue;
      const st = stairMeta.get(i);
      if (st && st.bot < STEP) { height[i] = 0; deco[i] = DECO.NONE; stairMeta.delete(i); stairCells.delete(i); bad += 1; } else if (st) { st.top -= STEP; st.bot -= STEP; height[i] -= STEP; bad += 1; } else if (height[i] > 0) { height[i] = Math.max(0, height[i] - STEP); bad += 1; }
    }
    for (const q of mills) if (q.lv > 0 && !got[at(q.x, q.y + 2)]) { q.lv -= STEP; for (let y = q.y; y < q.y + 2; y++) for (let x = q.x; x < q.x + 2; x++) height[at(x, y)] = q.lv; }
    if (!bad) break;
  }

  // 閉じた低い所（飛び降りたら、もどれない所）：石段を 1 本。入らなければ、まわりの高さまで埋める
  const backTo = (s) => {   // s へ歩いて行けるマス
    const m = like(), got = new Uint8Array(w * h), q = [s];
    got[at(s.x, s.y)] = 1;
    while (q.length) { const c = q.pop(); for (const [dx, dy] of D4) { const x = c.x + dx, y = c.y + dy; if (!floor(x, y) || got[at(x, y)] || posts.some((p) => p.x === x && p.y === y) || !climbOk(m, x, y, c.x, c.y)) continue; got[at(x, y)] = 1; q.push({ x, y }); } }
    return got;
  };
  for (let pass = 0; pass < 24; pass++) {
    const got = backTo(home), shut = [];
    for (let i = 0; i < got.length; i++) if (tiles[i] !== TILE.WALL && !got[i] && !posts.some((p) => at(p.x, p.y) === i)) shut.push(i);
    if (!shut.length) break;
    const up = shuffle(shut.flatMap((i) => D4.map(([ux, uy]) => ({ x: i % w, y: Math.floor(i / w), ux, uy }))), rnd).find((s) => canFlight(s.x, s.y, s.ux, s.uy) && got[at(s.x + s.ux * STEP, s.y + s.uy * STEP)]);
    if (up) { flight(up.x, up.y, up.ux, up.uy); made.push(up); mark(up.x - up.ux, up.y - up.uy, 1); mark(up.x + up.ux * STEP, up.y + up.uy * STEP, 1); continue; }
    const low = Math.min(...shut.map((i) => height[i]));
    for (const i of shut) if (height[i] === low && !stairCells.has(i)) height[i] += STEP;
  }

  // 5. 麦畑：平らな所に、四角く
  const fields = [], wantF = ri(...C.fields);
  for (let k = 0; k < 400 && fields.length < wantF; k++) {
    const fw = ri(...C.fieldW), fh = ri(...C.fieldH), x = ri(5, w - fw - 6), y = ri(5, h - fh - 6), v = height[at(x, y)];
    let n = 0;
    for (let yy = y; yy < y + fh; yy++) for (let xx = x; xx < x + fw; xx++) if (flat(xx, yy, v)) n += 1;
    if (n < fw * fh * 0.92 || fields.some((f) => x < f.x + f.w + 2 && f.x < x + fw + 2 && y < f.y + f.h + 2 && f.y < y + fh + 2)) continue;
    for (let yy = y; yy < y + fh; yy++) for (let xx = x; xx < x + fw; xx++) if (flat(xx, yy, v)) deco[at(xx, yy)] = DECO.GRASS;
    fields.push({ x, y, w: fw, h: fh });
  }

  // 6. 小道：石段から石段へ・風車の戸口へ（いちばん近い道すじを、土の道に）
  const keys = [home, ...made.map((s) => ({ x: s.x - s.ux, y: s.y - s.uy })), ...mills.map((m) => ({ x: m.x, y: m.y + 2 }))].filter((p) => floor(p.x, p.y));
  const m0 = like(), solid = new Set(posts.map((p) => at(p.x, p.y)));
  const trail = (a, b) => {
    const from = new Int32Array(w * h).fill(-1), q = [at(a.x, a.y)];
    from[q[0]] = q[0];
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % w, y = (i - x) / w;
      if (x === b.x && y === b.y) { for (let j = i; from[j] !== j; j = from[j]) if (deco[j] !== DECO.STEPS) deco[j] = DECO.PATH; return; }
      for (const [dx, dy] of (k % 2 ? D4 : [...D4].reverse())) { const j = i + dx + dy * w; if (from[j] >= 0 || !floor(x + dx, y + dy) || solid.has(j) || !climbOk(m0, x, y, x + dx, y + dy)) continue; from[j] = i; q.push(j); }
    }
  };
  for (let k = 1; k < keys.length; k++) { const b = keys[k]; const a = keys.slice(0, k).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0]; trail(a, b); }

  // 7. 木の柵・低い石垣：麦畑のふちと、丘の上のふちに、切れ切れに（通り道をふさがない）
  const open = (x, y) => floor(x, y) && !solid.has(at(x, y));
  const N8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
  const freeRun = (x, y) => { let runs = 0; for (let k = 0; k < 8; k++) if (!open(x + N8[k][0], y + N8[k][1]) && open(x + N8[(k + 1) % 8][0], y + N8[(k + 1) % 8][1])) runs += 1; return runs <= 1; };
  const fence = (x, y, kind) => {
    const i = at(x, y);
    if (!open(x, y) || stairCells.has(i) || deco[i] === DECO.PATH || deco[i] === DECO.STEPS || taken.has(i) || (x === home.x && y === home.y)) return;
    if (N8.some(([dx, dy]) => stairCells.has(at(x + dx, y + dy)) || deco[at(x + dx, y + dy)] === DECO.PATH)) return;
    posts.push({ x, y, kind }); solid.add(i);
  };
  for (const f of fields) {
    const kind = rnd() < 0.6 ? 'fence' : 'wall';
    for (const [x0, y0, dx, dy, n] of [[f.x - 1, f.y - 1, 1, 0, f.w + 2], [f.x - 1, f.y + f.h, 1, 0, f.w + 2], [f.x - 1, f.y, 0, 1, f.h], [f.x + f.w, f.y, 0, 1, f.h]]) {
      if (rnd() < 0.3) continue;
      const gap = ri(1, Math.max(1, n - 3));
      for (let k = 0; k < n; k++) if (k !== gap && k !== gap + 1) { const x = x0 + dx * k, y = y0 + dy * k; if (floor(x, y) && height[at(x, y)] === height[at(f.x, f.y)]) fence(x, y, kind); }
    }
  }
  for (const D of decks) for (const i of D.cells) {   // 高い所の、ふちの石垣（低い笠石）
    const x = i % w, y = (i - x) / w;
    if (height[i] !== D.v || !D4.some(([dx, dy]) => floor(x + dx, y + dy) && height[at(x + dx, y + dy)] < D.v && !stairCells.has(at(x + dx, y + dy)))) continue;
    if (Math.sin(x * 0.7 + y * 0.9 + D.v * 2.1) > 0.35 && freeRun(x, y)) fence(x, y, 'wall');
  }
  // 置いてみて、行けない所・もどれない所ができたら、その柵を外す
  for (let pass = 0, again = true; pass < 4 && again; pass++) {
   again = false;
   const all = reachFrom(home), back = backTo(home);
   for (let i = 0; i < all.length; i++) if (tiles[i] !== TILE.WALL && !(all[i] && back[i]) && !solid.has(i)) {
    const x = i % w, y = (i - x) / w;
    for (let k = posts.length - 1; k >= 0; k--) if (posts[k].kind !== 'mill' && Math.abs(posts[k].x - x) <= 2 && Math.abs(posts[k].y - y) <= 2) { solid.delete(at(posts[k].x, posts[k].y)); posts.splice(k, 1); again = true; }
   }
  }
  pruneFrom(w, h, tiles, deco, home.x, home.y);

  // 8. 部屋の一覧（始まりの場所になる 6 か所と、あとの床）
  const rooms = [{ x: home.x - 3, y: home.y - 3, w: 7, h: 6, cx: home.x, cy: home.y }];
  for (let k = 0; k < 200 && rooms.length < 6; k++) { const x = ri(7, w - 8), y = ri(7, h - 8); if (open(x, y) && !height[at(x, y)] && deco[at(x, y)] !== DECO.GRASS && N8.every(([dx, dy]) => open(x + dx, y + dy)) && rooms.every((r) => Math.hypot(r.cx - x, r.cy - y) > 12)) rooms.push({ x: x - 3, y: y - 3, w: 7, h: 6, cx: x, cy: y }); }
  const spare = bankRooms({ w, h, tiles, rooms, maxW: 9, maxH: 7, skip: (x, y) => solid.has(at(x, y)) }).map((r) => ({ ...r, cx: r.x + (r.w >> 1), cy: r.y + (r.h >> 1) }));
  return { rooms: [...rooms, ...spare], bridges: [], height, stairMeta, posts, mills, fields };
}
