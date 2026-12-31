// File: src/dungeon/lagoonTerrains.js
// ステージ「花ひらく水の都」の区画（2026-12-30。docs/new-girls-3/water-city.md）。districtTerrains.js の BUILDERS から呼ぶ。
//   どの区画も、水（DECO.LAKE）の上に島を並べ、島と島のあいだを水路で切る。出口は水路の正面に見えているが、橋は遠回り。
//   水路のそばに「岸の子」を 1 人ずつ置く（info.shores）。その子の蜜室が水の上に開くと、花の床を通ってまっすぐ渡れる（battle/combatShoreBloom.js）
//   決まり
//     ・橋（と葉・板）だけで、かならず出口まで行ける。行き止まりの島は作らない（花が閉じたとき、取り残されるため）
//     ・花の開く所（水路のまん中から 5 マス）には、置き物も橋も置かない
//     ・つながらない床は、水に戻す（壁に戻すと、水の上に建物が立つ）
//   だんだん高くなる（2026-12-30。info.land）：どの島も、まん中の数行が石段で、進むほど高くなる。出口が、いちばん高い
//     ・高さは行だけで決まる。水路と、その両岸・橋・回り道の島は、ひとつの高さ（花は、どこに咲いても、ひとつの高さに収まる）
//     ・石段の行では、水も段々の滝になって落ちる。となりの行へは、いつも歩いて行ける（段差で止まる所・飛び降りる所は無い）
//     ・石段の行には、置き物・舟・柱を置かない
//     ・まん中の 2 つの島と、御殿の前庭には、石段の上に 9 行の広場がある（2026-12-31）：ふつうの蜜室は、そこに、まるごと開く。前は、どこも岸だけで、半分が水の上だった
//     ・舟の宿だけは平ら：つながれた舟は、みな同じ水に浮いているので、段にすると、舟が坂に乗ってしまう
//   睡蓮の庭（lilyGarden）：丸い芝の島と、大きな丸い葉の道。島のまん中に、滝にはさまれた石段
//   水上の市場（floatMarket）：小さな島と橋が多い。岸に、屋台の小舟
//   運河の家並み（canalRow）：坂の町。まっすぐな水路と、通り抜けられる家（中にも段がある）
//   噴水の宮（fountainCourt）：白い石畳の広場と噴水。大階段の両わきに、滝
//   硝子の温室（glassHouse）：ガラスの壁に囲まれた、段々の花壇と、細い水路
//   舟の宿（boatInn）：つながれた大きな舟から舟へ、板を渡る
//   月の水殿（moonPalace）：最後の階。御殿へ上がっていく池。S の字の大きな橋か、まんなかの小島 2 つと花 3 つ
import { TILE, DECO } from './tiles.js';
import { floorConnected } from './terrainKit.js';
import { bfsDistances, shutsLane } from './gridMath.js';

/** 花（9×9。まん中から 4 マス）のために、置き物を置かない広さ：5 マスより遠くに */
const CLEAR = 5;
/** 岸の、平らな行の数（回り道の橋と島・花が、ここに収まる）・はじまりと出口のまわりの平らな行の数 */
const BANK = 4, START = 4, GOAL = 3;
/** まん中の 2 つの島の、石段の上の広場（2026-12-31）：蜜室（9×9）が、水の上ではなく、まるごと島の上に開ける行の数。水路の岸の行も、この中 */
const PLAZA = 9;

/**
 * 進む向き（u：0 が入口がわ）と、横（v）で書くための道具。
 * north：南から北へ（正面に出口が見える）。そうでなければ東西で、どちらから始まるかはくじ
 */
function ground({ w, h, tiles, deco, rnd, ri }, north) {
  const U = north ? h : w, V = north ? w : h;
  const flip = !north && rnd() < 0.5;
  const at = (u, v) => (north ? { x: v, y: h - 1 - u } : { x: flip ? w - 1 - u : u, y: v });
  const id = (u, v) => { const p = at(u, v); return p.y * w + p.x; };
  const inside = (u, v) => u > 0 && v > 0 && u < U - 1 && v < V - 1;
  const isleOf = new Uint8Array(w * h);   // 島の番号（1〜。橋・葉・水は 0）
  tiles.fill(TILE.WALL);
  deco.fill(DECO.LAKE);
  const floor = (u, v, d, isle = 0) => { if (!inside(u, v)) return; const k = id(u, v); tiles[k] = TILE.FLOOR; deco[k] = d; if (isle) isleOf[k] = isle; };
  const solid = (u, v, d = DECO.NONE) => { if (!inside(u, v)) return; const k = id(u, v); tiles[k] = TILE.WALL; deco[k] = d; isleOf[k] = 0; };
  const isFloor = (u, v) => inside(u, v) && tiles[id(u, v)] !== TILE.WALL;
  const decoAt = (u, v) => (inside(u, v) ? deco[id(u, v)] : DECO.LAKE);
  const isWater = (u, v) => !isFloor(u, v) && decoAt(u, v) === DECO.LAKE;
  const paint = (u, v, d) => { if (isFloor(u, v)) deco[id(u, v)] = d; };
  const rect = (u0, u1, v0, v1, fn) => { for (let u = u0; u <= u1; u++) for (let v = v0; v <= v1; v++) fn(u, v); };
  const oval = (uc, vc, ru, rv, fn) => rect(Math.floor(uc - ru), Math.ceil(uc + ru), Math.floor(vc - rv), Math.ceil(vc + rv), (u, v) => {
    if (((u - uc) / (ru + 0.5)) ** 2 + ((v - vc) / (rv + 0.5)) ** 2 <= 1) fn(u, v);
  });
  /** 部屋の一覧に入れる四角（地図の向きに直す） */
  const room = (u0, u1, v0, v1, extra = {}) => {
    const a = at(u0, v0), b = at(u1, v1);
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), rw = Math.abs(a.x - b.x) + 1, rh = Math.abs(a.y - b.y) + 1;
    const c = at(Math.round((u0 + u1) / 2), Math.round((v0 + v1) / 2));
    return { x, y, w: rw, h: rh, cx: c.x, cy: c.y, ...extra };
  };
  return { U, V, w, h, tiles, deco, rnd, ri, north, at, id, inside, isleOf, floor, solid, isFloor, isWater, decoAt, paint, rect, oval, room, keep: [], rooms: [], isles: [], canals: [] };
}

/**
 * 島 4 つと水路 3 本の割りつけ（u の向きに一列）。canal は [最小, 最大]
 *   stairs：島の石段の行の数（0 なら平ら）・bank：岸の平らな行の数・plaza：まん中の島の、石段の上の広場の行の数
 *   turns：橋のある側が、入れかわる回数 [最小, 最大]。斜めに歩けるので、入れかわるほど回り道が長い（橋だけで 70〜90 歩になるように、区画ごとに決めた）
 */
function lineUp(G, { n = 4, canal = [4, 6], margin = 2, jitter = 1, turns = [1, 2], stairs = 3, bank = BANK, plaza = PLAZA } = {}) {
  const { U, V, ri, rnd } = G;
  const wide = Array.from({ length: n - 1 }, () => ri(...canal));
  const land = U - margin * 2 - wide.reduce((a, b) => a + b, 0);
  const low = (i) => (i ? bank : START), high = (i) => (i === n - 1 ? GOAL : i ? Math.max(plaza, bank) : bank);   // 石段の下と上の、平らな行
  const len = Array.from({ length: n }, (_, i) => (stairs ? low(i) + stairs + high(i) : Math.floor(land / n)));   // 石段と両岸の、いる行をとってから、余りを配る
  for (let k = land - len.reduce((a, b) => a + b, 0); k > 0; k--) len[ri(0, n - 1)] += 1;
  const mid = Math.floor(V / 2);
  const flips = new Set(turns[0] >= n - 2 ? [1, 2] : ri(...turns) >= 2 ? [1, 2] : [ri(1, n - 2)]);
  let u = margin, side = rnd() < 0.5 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    G.isles.push({ i, u0: u, u1: u + len[i] - 1, uc: u + Math.floor(len[i] / 2), vc: mid + ri(-jitter, jitter) });
    u += len[i];
    if (i < n - 1) { G.canals.push({ i, u0: u, c: wide[i] }); u += wide[i]; }
  }
  for (const r of G.isles) {   // 石段：下の岸と、上の広場のあいだ
    const len = r.u1 - r.u0 + 1, lo = low(r.i), hi = high(r.i), rows = Math.min(stairs, len - lo - hi);
    if (rows > 0) climbAt(r, r.u0 + lo + Math.floor((len - lo - hi - rows) / 2), rows);
  }
  for (const c of G.canals) {
    if (flips.has(c.i)) side = -side;
    c.vc = Math.round((G.isles[c.i].vc + G.isles[c.i + 1].vc) / 2);
    c.uc = c.u0 + 2;   // 花のまん中：幅 4〜6 のどれでも、両岸に 1 マス以上かかる
    c.side = side;     // 橋のある側
  }
}

/** 島 r の、u から rows 行を石段に */
const climbAt = (r, u, rows) => { r.climb = { u0: u, u1: u + rows - 1 }; };
/** 石段の行か */
const onStairs = (G, u) => G.isles.some((r) => r.climb && u >= r.climb.u0 && u <= r.climb.u1);
/**
 * 石段の形：島の石段の行を、石に。まん中から half より外は、水（段々の滝）に戻す。wings：[内, 外] の両わきにも、石段を残す
 */
function carveStairs(G, r, half, { wings = null, d = DECO.MARBLE } = {}) {
  if (!r.climb) return;
  G.rect(r.climb.u0, r.climb.u1, 1, G.V - 2, (u, v) => {
    if (!G.isFloor(u, v)) return;
    const a = Math.abs(v - r.vc);
    if (a <= half || (wings && a >= wings[0] && a <= wings[1])) G.paint(u, v, d); else G.solid(u, v, DECO.LAKE);
  });
}

/** 花の開く所と、入口・出口のまわり・石段には、物を置かない */
const isClear = (G, u, v) => !onStairs(G, u) && G.canals.every((c) => Math.max(Math.abs(u - c.uc), Math.abs(v - c.vc)) > CLEAR) && G.keep.every((k) => Math.max(Math.abs(u - k.u), Math.abs(v - k.v)) > (k.r ?? 2));

/** 舟つき場：水路の両岸の、花がかかる所をかならず床に（丸い島でも、岸がまっすぐになる） */
function landings(G, d, half = 2) {
  for (const c of G.canals) {
    G.rect(c.u0 - 2, c.u0 - 1, c.vc - half, c.vc + half, (u, v) => G.floor(u, v, d, c.i + 1));
    G.rect(c.u0 + c.c, c.u0 + c.c + 1, c.vc - half, c.vc + half, (u, v) => G.floor(u, v, d, c.i + 2));
  }
}

/** 水の上だけに床を張る（橋・葉・板） */
const span = (G, u0, u1, v0, v1, d) => G.rect(Math.min(u0, u1), Math.max(u0, u1), Math.min(v0, v1), Math.max(v0, v1), (u, v) => { if (G.isWater(u, v)) G.floor(u, v, d); });

/** 回り道の橋：水路の横へ出て、小さな島を通って戻る。out：島の中心からの遠さ・deep：小さな島の奥行き。橋も小さな島も、岸の平らな行（BANK）に収まる */
function detour(G, c, { out, deep, d, bridge, shape = null, wide = 3, back = 0 }) {   // back：水ぎわから橋までの行（舟の宿だけ。舟は、はしが細い）
  const a = G.isles[c.i], b = G.isles[c.i + 1], s = c.side;
  const v0 = c.vc + s * out, v1 = c.vc + s * (out + deep - 1);
  const uA = c.u0 - wide - back, uB = c.u0 + c.c + back;
  const lo = Math.min(v0, v1), hi = Math.max(v0, v1);
  const put = (u, v) => { if (!G.isles[0].climb || (u >= uA - 1 && u <= uB + wide)) G.floor(u, v, d); };   // 段々の区画では、岸の平らな行だけに
  if (shape) shape(uA - 1, uB + wide, lo, hi, put);
  else G.rect(uA - 1, uB + wide, lo, hi, (u, v) => { if (!((u === uA - 1 || u === uB + wide) && (v === lo || v === hi))) put(u, v); });
  span(G, uA, uA + wide - 1, a.vc, v0, bridge);
  span(G, uB, uB + wide - 1, b.vc, v0, bridge);
  c.sideIsle = { u0: uA - 1, u1: uB + wide, v0: lo, v1: hi };
  G.rooms.push(G.room(uA - 1, uB + wide, lo, hi, { sideIsle: true }));
}

/** 歩ける島の上に、1 マスの置き物（道がつながったままなら置く）。gap：ほかの物とのあいだ */
function furnish(G, d, n, gap, { on = null, isle = null } = {}) {
  const { w, h, tiles, deco, rnd } = G;
  const cells = [];
  G.rect(1, G.U - 2, 1, G.V - 2, (u, v) => {
    const k = G.id(u, v);
    if (!G.isFloor(u, v) || !isClear(G, u, v) || (isle != null && G.isleOf[k] !== isle) || (on ? !on.includes(deco[k]) : deco[k] === DECO.REDCARPET)) return;   // 赤い絨毯の上には置かない（2026-12-31。御殿の通り道のまん中に、植木鉢が立った）
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const e = G.decoAt(u + a, v + b); return e === DECO.BRIDGE || e === DECO.PLANK; })) return;   // 橋の口をふさがない
    if (shutsLane((a, b) => G.isFloor(a, b), u, v)) return;   // 家の戸口・1 マス幅の道をふさがない（2026-12-31）
    cells.push({ u, v });
  });
  const out = [];
  G.props ??= [];
  while (cells.length && out.length < n) {
    const c = cells.splice(Math.floor(rnd() * cells.length), 1)[0];
    if (G.props.some((p) => Math.max(Math.abs(p.u - c.u), Math.abs(p.v - c.v)) < gap)) continue;
    const k = G.id(c.u, c.v), was = [tiles[k], deco[k], G.isleOf[k]];
    G.solid(c.u, c.v, d);
    if (!floorConnected(w, h, tiles)) { [tiles[k], deco[k], G.isleOf[k]] = was; continue; }
    out.push(c);
    G.props.push(c);
  }
  return out;
}

/** 水の上の物（つながれた小舟・浮かぶ灯り）。near：岸から何マスまで。花の開く所には置かない */
function afloat(G, d, n, gap, near = [1, 2]) {
  const cells = [];
  const shore = (u, v, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (G.isFloor(u + a, v + b)) return true; return false; };
  G.rect(1, G.U - 2, 1, G.V - 2, (u, v) => { if (G.isWater(u, v) && isClear(G, u, v) && shore(u, v, near[1]) && (near[0] <= 1 || !shore(u, v, near[0] - 1))) cells.push({ u, v }); });
  G.floats ??= [];
  let made = 0;
  while (cells.length && made < n) {
    const c = cells.splice(Math.floor(G.rnd() * cells.length), 1)[0];
    if (G.floats.some((p) => Math.max(Math.abs(p.u - c.u), Math.abs(p.v - c.v)) < gap)) continue;
    G.solid(c.u, c.v, d);
    G.floats.push(c);
    made += 1;
  }
}

/** 仕上げ：入口・出口・岸の子の立つ所。つながらない床は水に戻す */
function finish(G, { start, stairs, info = {} }) {
  const { w, h, tiles, deco } = G;
  const s = G.at(start.u, start.v), e = G.at(stairs.u, stairs.v);
  const dist = bfsDistances(w, h, (x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x] !== TILE.WALL, s.x, s.y);
  for (let k = 0; k < tiles.length; k++) if (tiles[k] !== TILE.WALL && dist[k] < 0) { tiles[k] = TILE.WALL; deco[k] = DECO.LAKE; G.isleOf[k] = 0; }
  // 岸の子：入口がわの岸の、水ぎわ。橋と反対の側に寄せる（橋へ回る人は、近づかなくてすむ）
  const shores = G.canals.map((c) => {
    const p = G.at(c.u0 - 1, c.vc - (c.side || 1) * 2), z = G.at(c.uc, c.vc);
    return { x: p.x, y: p.y, cx: z.x, cy: z.y, isle: c.i + 1 };
  });
  for (const r of G.isles) G.rooms.push(G.room(r.u0, r.u1, r.v0 ?? r.vc - 5, r.v1 ?? r.vc + 5, { isle: r.i + 1 }));
  // 段々の地面（ui/landProfile.js）：石段の行のまとまりを、手前（南）から順に
  const land = G.isles.filter((r) => r.climb).map((r) => ({ y: G.at(r.climb.u1, 0).y, rows: r.climb.u1 - r.climb.u0 + 1 }));
  return { rooms: G.rooms, start: s, info: { stairs: e, shores, isleOf: G.isleOf, lagoon: true, north: G.north, ...(land.length ? { land } : {}), ...(G.pads ? { pads: G.pads } : {}), ...info } };
}

const lampsBy = (G, n) => afloat(G, DECO.FLOATLAMP, n, 4, [1, 2]);

// ---------------------------------------------------------------- 睡蓮の庭
function buildLilyGarden(o) {
  const G = ground(o, true);
  const { ri, rnd } = G;
  lineUp(G, { canal: [4, 5] });
  for (const r of G.isles) {
    const half = ri(6, 7);
    r.v0 = r.vc - half; r.v1 = r.vc + half;
    for (const [a, b] of [[r.u0, r.climb.u0 - 1], [r.climb.u1 + 1, r.u1]]) G.oval((a + b) / 2, r.vc, (b - a) / 2, half, (u, v) => G.floor(u, v, DECO.MOSS, r.i + 1));   // 下の庭と、上の庭
    G.rect(r.climb.u0, r.climb.u1, r.vc - 3, r.vc + 3, (u, v) => G.floor(u, v, DECO.MARBLE, r.i + 1));
    G.rect(r.u0, r.u1, r.vc - 1, r.vc + 1, (u, v) => G.floor(u, v, DECO.MARBLE, r.i + 1));   // まんなかの石の小道
    for (const u of [r.climb.u0 - 1, r.climb.u1 + 1]) G.rect(u, u, r.vc - 2, r.vc + 2, (a, v) => G.paint(a, v, DECO.MARBLE));   // 石段の、上と下の口
  }
  landings(G, DECO.MARBLE);
  // 回り道は、大きな丸い葉の道：岸から葉へ、葉から葉へ
  for (const c of G.canals) {
    const s = c.side, a = G.isles[c.i], b = G.isles[c.i + 1];
    const out = 12, uA = c.u0 - 2, uB = c.u0 + c.c + 1, um = Math.round((uA + uB) / 2);   // 葉は、岸の平らな行の中に
    const pad = (u, v, r) => { G.oval(u, v, r, r, (x, y) => { if (G.isWater(x, y)) G.floor(x, y, DECO.LILYPAD); }); (G.pads ??= []).push({ ...G.at(u, v), r }); };   // pads：葉の丸い絵を、マスの目に関係なく描くため（ui/lagoon/shore.js）
    pad(uA, a.vc + s * 8, 2);
    pad(uB, b.vc + s * 8, 2);
    pad(uA, c.vc + s * out, 2);
    pad(uB, c.vc + s * out, 2);
    pad(um, c.vc + s * (out + 1), 3);
    c.sideIsle = { u0: um - 3, u1: um + 3, v0: c.vc + s * (out + 1) - 3, v1: c.vc + s * (out + 1) + 3 };
    G.rooms.push(G.room(um - 3, um + 3, c.sideIsle.v0, c.sideIsle.v1, { sideIsle: true }));
  }
  for (const r of G.isles) for (const s of [-1, 1]) if (rnd() < 0.75) { const pu = rnd() < 0.5 ? r.climb.u0 - 2 : r.climb.u1 + 2, pv = r.vc + s * 4; G.oval(pu, pv, 1, 1, (u, v) => G.paint(u, v, DECO.PETALS)); }
  const start = { u: G.isles[0].u0 + 1, v: G.isles[0].vc }, stairs = { u: G.isles[3].u1 - 1, v: G.isles[3].vc };
  G.keep.push({ ...start, r: 3 }, { ...stairs, r: 2 });
  furnish(G, DECO.PLANTER, ri(8, 11), 3, { on: [DECO.MOSS] });
  furnish(G, DECO.VANITY, 1, 4, { on: [DECO.MOSS] });
  furnish(G, DECO.WFOUNT, 1, 4, { on: [DECO.MOSS] });
  lampsBy(G, ri(10, 14));
  return finish(G, { start, stairs });
}

// ---------------------------------------------------------------- 水上の市場
function buildFloatMarket(o) {
  const G = ground(o, true);
  const { ri, rnd } = G;
  lineUp(G, { canal: [4, 5], jitter: 1, turns: [2, 2] });
  for (const r of G.isles) {
    const half = ri(4, 5);
    r.v0 = r.vc - half; r.v1 = r.vc + half;
    G.rect(r.u0, r.u1, r.v0, r.v1, (u, v) => { const cu = u === r.u0 || u === r.u1, cv = v === r.v0 || v === r.v1; if (!(cu && cv)) G.floor(u, v, DECO.MARBLE, r.i + 1); });
    G.rect(r.u0 + 2, r.u1 - 2, r.vc - 2, r.vc + 2, (u, v) => G.paint(u, v, DECO.PAVE));
    carveStairs(G, r, 3);
  }
  landings(G, DECO.MARBLE);
  for (const c of G.canals) detour(G, c, { out: 10, deep: 5, d: DECO.BOATDECK, bridge: DECO.BRIDGE });
  // 売り場の小さな島：橋の無い側に。となりの島へは渡れない（近道にしない）が、橋を 2 本かけて、行き止まりにもしない
  for (const r of G.isles) {
    for (const s of [-1, 1]) {
      if (G.canals.some((c) => (c.i === r.i || c.i === r.i - 1) && c.side === s) || rnd() < 0.2) continue;
      const a = r.vc + s * 9, b = r.vc + s * 12;
      G.rect(r.u0, r.u1, Math.min(a, b), Math.max(a, b), (u, v) => { if (!((u === r.u0 || u === r.u1) && (v === a || v === b))) G.floor(u, v, onStairs(G, u) ? DECO.MARBLE : DECO.BOATDECK); });   // 下と上の筏を、石段でつなぐ
      for (const u of [r.u0 + 1, r.u1 - 2]) span(G, u, u + 1, r.vc, a, DECO.BRIDGE);
      G.rooms.push(G.room(r.u0, r.u1, Math.min(a, b), Math.max(a, b), { sideIsle: true }));
    }
  }
  const start = { u: G.isles[0].u0 + 1, v: G.isles[0].vc }, stairs = { u: G.isles[3].u1 - 1, v: G.isles[3].vc };
  G.keep.push({ ...start, r: 3 }, { ...stairs, r: 2 });
  furnish(G, DECO.PLANTER, ri(4, 6), 4, { on: [DECO.MARBLE] });
  furnish(G, DECO.DAYBED, ri(1, 2), 5, { on: [DECO.BOATDECK] });
  furnish(G, DECO.VANITY, 1, 4);
  afloat(G, DECO.BOAT, ri(14, 18), 3, [1, 1]);
  lampsBy(G, ri(6, 9));
  return finish(G, { start, stairs });
}

// ---------------------------------------------------------------- 運河の家並み
function buildCanalRow(o) {
  const G = ground(o, true);
  const { ri, rnd } = G;
  lineUp(G, { canal: [4, 6], jitter: 0, turns: [1, 1], stairs: 2 });   // 家の中を平らに近くするため、石段は 2 行
  const houses = [];
  for (const r of G.isles) {
    const half = 8;
    r.v0 = r.vc - half; r.v1 = r.vc + half;
    G.rect(r.u0, r.u1, r.v0, r.v1, (u, v) => G.floor(u, v, DECO.MARBLE, r.i + 1));
    G.rect(r.u0, r.u1, r.vc - 1, r.vc + 1, (u, v) => G.paint(u, v, DECO.PAVE));
    // 家：まんなかの通りの両わき。岸から 2 マス以上離して、花の開く所にかからないように。通り側と、水路側に戸口
    for (const s of [-1, 1]) {
      const u0 = r.u0 + 2, u1 = r.u1 - 2, a = r.vc + s * 4, b = r.vc + s * 8;
      const lo = Math.min(a, b), hi = Math.max(a, b);
      if (u1 - u0 < 4) continue;
      G.rect(u0, u1, lo, hi, (u, v) => { if (u === u0 || u === u1 || v === lo || v === hi) G.solid(u, v, DECO.NONE); else G.floor(u, v, DECO.PARLOR, r.i + 1); });
      const um = Math.round((u0 + u1) / 2), vm = r.vc + s * 6;
      G.floor(um, a, DECO.PARLOR, r.i + 1);
      const back = rnd() < 0.5 ? u0 : u1;
      G.floor(back, vm, DECO.PARLOR, r.i + 1);
      houses.push(G.room(u0 + 1, u1 - 1, lo + 1, hi - 1, { house: true }));
    }
  }
  for (const r of G.isles) G.rect(r.climb.u0, r.climb.u1, r.vc - 3, r.vc + 3, (u, v) => G.paint(u, v, DECO.MARBLE));   // 通りの石段
  landings(G, DECO.PAVE);
  for (const c of G.canals) detour(G, c, { out: 11, deep: 4, d: DECO.MARBLE, bridge: DECO.BRIDGE });
  const start = { u: G.isles[0].u0 + 1, v: G.isles[0].vc }, stairs = { u: G.isles[3].u1 - 1, v: G.isles[3].vc };
  G.keep.push({ ...start, r: 3 }, { ...stairs, r: 2 });
  for (const c of G.canals) for (const q of [c.i, c.i + 1]) for (const s of [-1, 1]) G.keep.push({ u: q === c.i ? c.u0 - 1 : c.u0 + c.c, v: G.isles[q].vc + s * 6, r: 1 });   // 家と水路のあいだの通り
  furnish(G, DECO.PLANTER, ri(6, 9), 3, { on: [DECO.MARBLE] });
  furnish(G, DECO.DAYBED, ri(2, 3), 6, { on: [DECO.PARLOR] });
  furnish(G, DECO.VANITY, ri(1, 2), 4, { on: [DECO.PARLOR] });
  afloat(G, DECO.BOAT, ri(5, 7), 5, [1, 1]);
  lampsBy(G, ri(8, 11));
  G.rooms.push(...houses);
  return finish(G, { start, stairs });
}

// ---------------------------------------------------------------- 噴水の宮
function buildFountainCourt(o) {
  const G = ground(o, true);
  const { ri } = G;
  lineUp(G, { canal: [4, 5], jitter: 1, turns: [1, 1] });
  for (const r of G.isles) {
    const half = r.i === 1 || r.i === 2 ? 12 : 6;   // まん中の 2 つは広く：大階段・滝・両わきの石段の、3 本の道
    r.v0 = r.vc - half; r.v1 = r.vc + half;
    const cut = 3;
    G.rect(r.u0, r.u1, r.v0, r.v1, (u, v) => {
      const du = Math.min(u - r.u0, r.u1 - u), dv = Math.min(v - r.v0, r.v1 - v);
      if (du + dv >= cut) G.floor(u, v, DECO.MARBLE, r.i + 1);
    });
    carveStairs(G, r, 3, { wings: [8, 12] });
  }
  landings(G, DECO.PAVE);
  G.rect(1, G.U - 2, 1, G.V - 2, (u, v) => { if (!isClear(G, u, v) && !onStairs(G, u)) G.paint(u, v, DECO.PAVE); });   // 花の開く所は、石畳の色を変える
  for (const c of G.canals) {
    detour(G, c, { out: 15, deep: 5, d: DECO.MARBLE, bridge: DECO.BRIDGE, shape: (u0, u1, v0, v1, put) => G.oval((u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2 + 1.3, (v1 - v0) / 2 + 0.4, put) });
  }
  const start = { u: G.isles[0].u0 + 1, v: G.isles[0].vc }, stairs = { u: G.isles[3].u1 - 1, v: G.isles[3].vc };
  G.keep.push({ ...start, r: 3 }, { ...stairs, r: 2 });
  // 滝の下の噴水：通り道のまんなかは空けて、両わきに 1 つずつ
  G.props = [];
  for (const r of G.isles.slice(1, 3)) for (const s of [-1, 1]) { const u = r.climb.u0 - 2, v = r.vc + s * 6; if (G.isFloor(u, v) && isClear(G, u, v)) { G.solid(u, v, DECO.WFOUNT); G.props.push({ u, v }); } }
  for (const r of G.isles.slice(1, 3)) for (const s of [-1, 1]) for (const u of [r.climb.u0 - 2, r.climb.u1 + 4]) if (G.decoAt(u, r.vc + s * 12) === DECO.MARBLE) { G.solid(u, r.vc + s * 12, DECO.PLANTER); G.props.push({ u, v: r.vc + s * 12 }); }
  furnish(G, DECO.PLANTER, ri(3, 5), 4, { on: [DECO.PAVE] });
  lampsBy(G, ri(9, 12));
  for (const r of G.isles.slice(1, 3)) for (const s of [-1, 1]) G.rooms.push(G.room(r.u0, r.u1, r.vc + (s > 0 ? 6 : -12), r.vc + (s > 0 ? 12 : -6), { wing: true }));
  return finish(G, { start, stairs });
}

// ---------------------------------------------------------------- 硝子の温室
function buildGlassHouse(o) {
  const G = ground(o, true);
  const { V, ri } = G;
  lineUp(G, { canal: [4, 5], margin: 3, jitter: 0, turns: [2, 2], bank: 3 });   // 回り道の島が無いので、岸は 3 行
  const v0 = 3, v1 = V - 4, uEnd = G.isles[3].u1;
  // 細い水路が、温室のはしからはしまで。橋は、右のはしか左のはしに 1 本ずつ
  for (const r of G.isles) {
    r.v0 = v0; r.v1 = v1;
    G.rect(r.u0, r.u1, v0, v1, (u, v) => G.floor(u, v, DECO.TILEF, r.i + 1));
    G.rect(r.u0, r.u1, r.vc - 1, r.vc + 1, (u, v) => G.paint(u, v, DECO.MARBLE));
    G.rect(r.climb.u0, r.climb.u1, r.vc - 3, r.vc + 3, (u, v) => G.paint(u, v, DECO.MARBLE));
    for (const s of [-1, 1]) for (const [m, d] of [[6, DECO.MOSS], [11, DECO.MOSS], [8.5, DECO.PETALS]]) G.rect(r.climb.u0 - (d === DECO.MOSS ? 1 : 0), r.climb.u1, Math.ceil(r.vc + s * m - 1), Math.floor(r.vc + s * m + 1), (u, v) => G.paint(u, v, d));   // 石段の両わきは、段々の花壇
  }
  // まわりのガラスの壁（建物の壁として描く。向こうの空が見える：ui/lagoon/walls.js）
  G.rect(G.isles[0].u0 - 1, uEnd + 1, v0 - 1, v1 + 1, (u, v) => { if (u < G.isles[0].u0 || u > uEnd || v < v0 || v > v1) G.solid(u, v, DECO.NONE); });
  landings(G, DECO.MARBLE);
  for (const c of G.canals) {
    const a = c.side > 0 ? v1 - 3 : v0 + 1;
    span(G, c.u0, c.u0 + c.c - 1, a, a + 2, DECO.BRIDGE);
  }
  const start = { u: G.isles[0].u0 + 1, v: G.isles[0].vc }, stairs = { u: uEnd - 1, v: G.isles[3].vc };
  G.keep.push({ ...start, r: 3 }, { ...stairs, r: 2 });
  for (const c of G.canals) { const a = c.side > 0 ? v1 - 2 : v0 + 2; G.keep.push({ u: c.u0 - 1, v: a, r: 2 }, { u: c.u0 + c.c, v: a, r: 2 }); }
  // 植えこみの列
  G.props = [];
  for (const r of G.isles) for (const s of [-1, 1]) for (const u of [r.climb.u0 - 1, r.climb.u1 + 1]) for (const dv of [5, 7, 10, 12]) {
    const v = r.vc + s * dv;
    if (!G.isFloor(u, v) || !isClear(G, u, v)) continue;
    const k = G.id(u, v), was = [G.tiles[k], G.deco[k]];
    G.solid(u, v, DECO.PLANTER);
    if (!floorConnected(G.w, G.h, G.tiles)) { [G.tiles[k], G.deco[k]] = was; G.isleOf[k] = r.i + 1; } else G.props.push({ u, v });
  }
  furnish(G, DECO.WFOUNT, 1, 3);
  furnish(G, DECO.DAYBED, ri(1, 2), 3);
  furnish(G, DECO.VANITY, 1, 3);
  afloat(G, DECO.FLOATLAMP, ri(5, 7), 4, [1, 1]);
  return finish(G, { start, stairs, info: { glass: true } });
}

// ---------------------------------------------------------------- 舟の宿
function buildBoatInn(o) {
  const G = ground(o, false);
  const { ri } = G;
  lineUp(G, { canal: [4, 5], jitter: 1, stairs: 0 });
  // 大きな舟：横腹を並べてつないである（舳先は横の向き）。はしほど細い
  for (const r of G.isles) {
    const half = 7, mid = (r.u0 + r.u1) / 2, wide = (r.u1 - r.u0) / 2;
    r.v0 = r.vc - half; r.v1 = r.vc + half;
    G.rect(r.u0, r.u1, r.v0, r.v1, (u, v) => {
      const dv = Math.abs(v - r.vc), k = dv <= 3 ? 1 : Math.sqrt(Math.max(0, 1 - ((dv - 3) / (half - 2.4)) ** 2));
      if (Math.abs(u - mid) <= wide * k + 0.2) G.floor(u, v, DECO.BOATDECK, r.i + 1);
    });
    G.rect(r.uc - 1, r.uc + 1, r.vc - 3, r.vc + 3, (u, v) => G.paint(u, v, DECO.REDCARPET));
  }
  landings(G, DECO.BOATDECK);
  // 小さな舟：舳先は進む向き。板を渡って乗る
  for (const c of G.canals) {
    detour(G, c, { out: 10, deep: 5, d: DECO.BOATDECK, bridge: DECO.PLANK, back: 1, shape: (u0, u1, v0, v1, put) => {
      const vm = (v0 + v1) / 2;
      for (let u = u0 - 1; u <= u1 + 1; u++) for (let v = v0; v <= v1; v++) { const e = Math.min(u - (u0 - 1), u1 + 1 - u); if (Math.abs(v - vm) <= 0.6 + e) put(u, v); }
    } });
  }
  const start = { u: G.isles[0].u0 + 1, v: G.isles[0].vc }, stairs = { u: G.isles[3].u1 - 1, v: G.isles[3].vc };
  G.keep.push({ ...start, r: 3 }, { ...stairs, r: 2 });
  furnish(G, DECO.DAYBED, ri(5, 7), 4);
  furnish(G, DECO.VANITY, ri(1, 2), 4);
  furnish(G, DECO.PLANTER, ri(3, 5), 4);
  afloat(G, DECO.BOAT, ri(4, 6), 5, [1, 2]);
  lampsBy(G, ri(12, 16));
  return finish(G, { start, stairs });
}

// ---------------------------------------------------------------- 月の水殿（最後の階）
function buildMoonPalace(o) {
  const G = ground(o, true);
  const { V, ri } = G;
  const vc = Math.floor(V / 2), c = 5;
  // 入口の岸・小島 2 つ・御殿の前庭。あいだに水路 3 本。[奥行き, 半分の幅, 石段の始まり]
  let u = 2;
  [[10, 7, 4], [10, 3, 2], [10, 3, 2], [15, 12, 3]].forEach(([len, half, at], i) => {
    const u0 = u, u1 = u + len - 1, r = { i, u0, u1, uc: Math.round((u0 + u1) / 2), vc, v0: vc - half, v1: vc + half };
    u = u1 + 1 + c;
    climbAt(r, u0 + at, 3);
    G.isles.push(r);
    if (i === 1 || i === 2) G.oval((u0 + u1) / 2, vc, 4.5, 3, (a, v) => G.floor(a, v, DECO.MARBLE, i + 1));
    else G.rect(u0, u1, r.v0, r.v1, (u, v) => { const cu = i ? u === u0 : u === u0 || u === u1, cv = v === r.v0 || v === r.v1; if (!(cu && cv)) G.floor(u, v, DECO.MARBLE, i + 1); });
    if (i < 3) G.canals.push({ i, u0: u1 + 1, c, uc: u1 + 3, vc, side: i % 2 ? 1 : -1 });
    if (i === 0 || i === 3) carveStairs(G, r, i ? 5 : 3);   // 御殿の前の大階段。両わきは滝
  });
  const [a, i1, i2, b] = G.isles;
  // 三日月を 2 つつないだ、S の字の橋（幅 3）：入口の岸 → 片側の弧 → 1 つめの小島を通って反対がわへ → 大きな弧 → 御殿の前庭
  //   輪にすると、斜めに歩けるぶん、花を渡るのと同じ歩数になる（近道にならない）
  const side = G.rnd() < 0.5 ? 1 : -1, rv = Math.floor(V / 2) - 4;
  G.canals.forEach((q, i) => { q.side = i ? -side : side; });
  const arc = (u0, u1, s, bow) => {   // u0 から u1 へ、横に rv ふくらんだ弧（bow：ふくらみの始まりの幅）
    for (let t = 0; t <= 1; t += 0.01) {
      const u = u0 + (u1 - u0) * t, v = vc + s * (bow(t));
      G.rect(Math.round(u) - 1, Math.round(u) + 1, Math.round(v) - 1, Math.round(v) + 1, (x, y) => { if (G.isWater(x, y)) G.floor(x, y, DECO.BRIDGE); });
    }
  };
  const m1 = i1.u0 + 6, m2 = i2.u0 + 6;   // 横へ渡る橋は、小島の上の、平らな行に
  arc(a.u1 - 1, m1, side, (t) => 6 + (rv - 6) * Math.sin(t * Math.PI / 2));
  arc(m1, b.u0 + 1, -side, (t) => rv - (rv - 10) * (1 - Math.cos(t * Math.PI / 2)));
  span(G, m1 - 1, m1 + 1, vc - rv, vc + rv, DECO.BRIDGE);
  // 2 つめの小島から、大きな弧へ（花が閉じても、取り残されない）
  for (let k = 1; k <= rv + 1; k++) { const v = vc - side * k; if ([-1, 0, 1].every((d) => G.decoAt(m2 + d, v) === DECO.BRIDGE && G.isFloor(m2 + d, v))) break; span(G, m2 - 1, m2 + 1, v, v, DECO.BRIDGE); }
  landings(G, DECO.MARBLE);
  // 御殿：前庭の奥に、白い壁。門のところが出口
  G.rect(b.u1 + 1, b.u1 + 3, vc - 12, vc + 12, (u, v) => G.solid(u, v, DECO.NONE));
  for (const s of [-1, 1]) G.rect(b.climb.u1 + 1, b.u1, vc + Math.min(s * 11, s * 12), vc + Math.max(s * 11, s * 12), (u, v) => G.solid(u, v, DECO.NONE));   // 両わきの翼
  G.rect(b.u0, b.u1, vc - 1, vc + 1, (u, v) => G.paint(u, v, DECO.REDCARPET));
  G.rect(a.u0, a.u1, vc - 1, vc + 1, (u, v) => G.paint(u, v, DECO.PAVE));
  const start = { u: a.u0 + 1, v: vc }, stairs = { u: b.u1, v: vc };
  G.keep.push({ ...start, r: 3 }, { ...stairs, r: 2 });
  G.props = [];
  for (const s of [-1, 1]) for (const [r, du, dv] of [[b, 7, 8], [b, 11, 5], [a, 1, 5]]) { const u = r.u0 + du, v = vc + s * dv; if (G.isFloor(u, v) && isClear(G, u, v)) { G.solid(u, v, dv === 8 ? DECO.WFOUNT : DECO.PLANTER); G.props.push({ u, v }); } }
  furnish(G, DECO.PLANTER, ri(3, 4), 3, { isle: 4 });
  afloat(G, DECO.FLOATLAMP, ri(16, 20), 4, [1, 3]);
  return finish(G, { start, stairs, info: { palace: true } });
}

export const LAGOON_BUILDERS = { lilyGarden: buildLilyGarden, floatMarket: buildFloatMarket, canalRow: buildCanalRow, fountainCourt: buildFountainCourt, glassHouse: buildGlassHouse, boatInn: buildBoatInn, moonPalace: buildMoonPalace };
/** 花ひらく水の都の区画（地形の名前） */
export const LAGOON_TERRAINS = new Set(Object.keys(LAGOON_BUILDERS));
