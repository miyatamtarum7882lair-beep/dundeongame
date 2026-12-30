// File: src/ui/domain/layer.js
// DungeonView のメソッド：女の子の蜜室を、マップそのものとして描く（2026-12-30。docs/girl-domains.md）
//   床は 1 枚の大きな絵（floors.js）・壁は高さぶんの 1 枚（walls.js）・置き物は立てた絵（props.js）。見た目の表は looks.js
//   地図は、開いた・閉じたその時に変わっている（dungeon/domainGround.js）。絵は、子ごとの広がり方（data/domainStages.js の SPREADS）で 1 マスずつ変わっていくので、
//   まだ届いていないマスは、描くあいだだけ地図を「もとのまま」に見せる（domainFrame。描き終えたら、かならず戻す）
//   壁だった所は、蜜室の壁になってから、床へ沈む。閉じるときは、逆の順で
//   大きさの変わる蜜室（z.swell）：枠（z.R）いっぱいの控えを持ち、広がった・縮んだ 1 周だけを、時刻をずらして塗りかえる（relayout）。壁の塗りかわり（W）は、床（K）と別に持つ
//   重ねた蜜室（z.guest）：その子の側の半分だけ、上に重ねて塗りかえる。奪った蜜室（z.over）：前の蜜室の絵の上に、広がっていく
import { persp } from '../perspective.js';
import { viewZoom } from '../viewZoom.js';
import { glFx, glQuad } from '../glScene.js';
import { gpuCache } from '../gpuReset.js';
import { drawShape } from '../fxShapes.js';
import { drawWallGL } from '../stone/gpu.js';
import { drawWallPersp } from '../stone/persp.js';
import { drawFloorOcclusion } from '../stone/floor.js';
import { drawTreePersp } from '../meadow3d.js';
import { DOM, domainKind, sweepDomains } from '../../dungeon/domainGround.js';
import { DOMAIN_OPEN } from '../../data/domainLooks.js';
import { domainStageOf, spreadDelay } from '../../data/domainStages.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { clamp01, nowSec, smooth } from '../../core/util.js';
import { S, css, isHex, light, rgbOf, rnd } from './kit.js';
import { lookOfZone } from './looks.js';
import { floorSheet } from './floors.js';
import { wallCap, wallFace } from './walls.js';
import { FOOT, PROP_H, PROP_W, propArt } from './props.js';
import { setCover } from './cover.js';
import { bloomK, bloomSheet, drawBloom, wasWater } from '../lagoon/flower.js';

const CLOSE_K = 0.5;       // 閉じるときは、開くときの、この割合の時間で
const SWEEP = 1.6;         // 閉じてから、この秒で片づける
const RING = 0.3;          // 広がる・縮む 1 周が、ひとまわりする秒
const HOLD = 0.004;        // ふちの壁だった所が、床になりはじめるまでの、変わりぐあい（もとの壁を、ちらっと見せない）
const WET = new Set(['goo', 'water', 'wet']);   // 泡の浮く床
/** 灯りになる置き物：高さ・広さ（マス）・明るさ */
const LIT = { candelabra: [84, 1.7, 0.7], candles: [50, 1.6, 0.65], lamp: [86, 1.8, 0.7], lamppost: [116, 2, 0.75], lantern: [70, 1.7, 0.7], andon: [44, 1.6, 0.65], neonsign: [80, 1.8, 0.7], crystal: [46, 1.5, 0.55], orb: [72, 1.6, 0.6], spot: [96, 1.9, 0.7], cauldron: [60, 1.5, 0.55], flask: [60, 1.4, 0.5] };

const arts = gpuCache(new Map());   // 蜜室の番号 → 絵（GPU が落ちたら、描き直す）
const uis = new WeakMap();   // 蜜室（map.domains の 1 つ）→ 描くための控え
let nextId = 1;

/** マスごとの、変わりはじめるまでの秒（ふちの壁 r + 1 まで） */
function delaysOf(z, species, from, hero) {
  const R = z.R + 1, n = 2 * R + 1, d = new Float32Array(n * n), kind = domainStageOf(species).spread;
  const o = { gx: (from?.x ?? z.cx) - z.cx, gy: (from?.y ?? z.cy) - z.cy, hx: (hero?.x ?? z.cx) - z.cx, hy: (hero?.y ?? z.cy) - z.cy, s: (z.cx * 7 + z.cy * 13) % 97 };
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) d[(y + R) * n + x + R] = spreadDelay(kind, x, y, z.r, o, DOMAIN_OPEN.spread);
  return d;
}
/** 重ねた子の側のマスか（まん中を通る、ゆるい波の線で分ける） */
const guestSide = (g, x, y) => x * g.dir.x + y * g.dir.y + 0.7 * Math.sin((x * g.dir.y - y * g.dir.x) * 1.25) > 0.1;

/** 1 つの蜜室を描くための控え。地図の変わった後のようすも、開いているあいだに覚えておく（閉じたあとの絵に使う） */
function unitOf(map, z) {
  let U = uis.get(z);
  if (U) return U;
  const over = z.over ? uis.get(z.over) : null, N = (2 * z.R + 3) ** 2, K = new Float32Array(N);
  U = { id: nextId++, z, P: lookOfZone(z), cells: [], byRow: null, delay: delaysOf(z, z.species, z.from, z.hero), K, W: K, rev: z.rev, on: 0, done: 0, size: z.r, guest: null, before: new Map(over?.cells.map((c) => [c.i, c])) };
  if (z.swell) Object.assign(U, { W: new Float32Array(N), t: { floor: spans(N), wall: spans(N) }, held: new Uint8Array(N) });
  takeStock(map, U);
  uis.set(z, U);
  return U;
}
/** 変わりはじめる時刻・もとへ戻りはじめる時刻（マスごと） */
const spans = (n) => ({ a: new Float64Array(n).fill(Infinity), e: new Float64Array(n).fill(Infinity) });
/** いまの地図から、蜜室のマスを覚え直す（開いたとき・大きさや濃い床が変わったとき）。縮んで外れたマスは、戻っていく絵のために残す（live: false） */
function takeStock(map, U) {
  const { z } = U, org = new Map(z.undo.map((u) => [u.i, u])), old = new Map(U.cells.map((c) => [c.i, c]));
  for (const c of U.cells) c.live = false;
  for (let y = z.cy - z.r; y <= z.cy + z.r; y++) for (let x = z.cx - z.r; x <= z.cx + z.r; x++) {
    const kind = domainKind(z, x, y), i = y * map.w + x;
    if (kind !== DOM.FLOOR && kind !== DOM.OPENED && kind !== DOM.PROP) continue;
    let c = old.get(i);
    if (!c) U.cells.push(c = { x, y, sx: x - z.cx + z.R, sy: y - z.cy + z.R, i, visible: 1 });
    c.org = org.get(i) ?? c.org;
    c.was = U.before.get(i) ?? c.org;   // was：開く前の姿（奪ったときは、前の蜜室）・org：閉じたあとの姿
    Object.assign(c, { live: true, kind, tile: map.tiles[i], deco: map.deco[i], v: z.props.find((p) => p.x === x && p.y === y)?.v ?? 0 });
  }
  U.cells.sort((a, b) => a.i - b.i);
  U.byRow = groupRows(U.cells);
  U.wetCells = null;
  U.rev = z.rev;
}
/** 大きさの変わる蜜室：いまの半径に合わせて、マスごとの時刻を決める。はじめは、ふつうの広がり方。あとは、1 周ずつ、ぐるりと */
function relayout(U, first) {
  const { z } = U, R = z.R + 1, n = 2 * R + 1, { floor, wall } = U.t;
  for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
    const i = (y + R) * n + x + R, d = Math.max(Math.abs(x), Math.abs(y)), late = RING * (Math.atan2(y, x) / (2 * Math.PI) + 0.5);
    for (const [S, inside] of [[floor, d <= z.r], [wall, d <= z.r + 1]]) {
      const has = S.a[i] < Infinity && S.e[i] === Infinity;
      if (inside === has) continue;
      if (inside) { if (S === floor) U.held[i] = !first && U.W[i] > 0.5 ? 1 : 0; S.a[i] = first ? z.at + U.delay[i] : z.sizedAt + late; S.e[i] = Infinity; } else S.e[i] = z.sizedAt + late;
    }
  }
}
/** 重ねた子の分の控え：色と絵は、その子のもの。GK は、その子の側のマスの、塗りかわりぐあい */
function guestOf(U) {
  const g = U.z.guest;
  if (!g) return null;
  if (U.guest?.g !== g) {
    const R = U.z.R + 1, n = 2 * R + 1, side = new Uint8Array(n * n);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) side[(y + R) * n + x + R] = guestSide(g, x, y) ? 1 : 0;
    U.guest = { id: nextId++, g, z: U.z, P: lookOfZone(g), cells: U.cells, side, delay: delaysOf(U.z, g.species, g.from, null), K: new Float32Array(n * n), on: 0 };
  }
  return U.guest;
}
function groupRows(cells) {
  const m = new Map();
  for (const c of cells) { if (!m.has(c.y)) m.set(c.y, []); m.get(c.y).push(c); }
  return m;
}
/** 絵：床 1 枚・壁の面 4 種・壁の上面 */
function artOf(U, H = 0) {
  let A = arts.get(U.id);
  if (!A || A.rev !== U.z.rev) {
    const list = (ok) => U.cells.filter(ok).map((c) => ({ x: c.sx, y: c.sy })), deep = list((c) => c.deco === DECO.DOMDEEP), props = list((c) => c.kind === DOM.PROP), key = JSON.stringify([deep, props]);
    if (!A) {
      if (arts.size > 7) arts.delete(arts.keys().next().value);
      arts.set(U.id, A = { cap: wallCap(U.P), faces: new Map() });
    }
    if (A.key !== key) A.floor = U.z.shore ? bloomSheet((U.g ?? U.z).species, U.P, U.z.n, deep, props) : floorSheet(U.P, U.z.n, deep, props);   // 濃い床・置き物が変わったときだけ、床の絵を描き直す
    Object.assign(A, { key, rev: U.z.rev });
  }
  if (H && !A.faces.has(H)) A.faces.set(H, [0, 1, 2, 3].map((v) => wallFace(U.P, H, v)));
  return A;
}

/** 変わりぐあい（0 もとのまま 〜 1 すっかり蜜室）。d：そのマスが変わりはじめるまでの秒・end：閉じはじめた時刻（開いているあいだは null） */
function shift(at, end, d, now) {
  const open = at - now > 3 ? 1 : clamp01((now - at - d) / DOMAIN_OPEN.fade);
  return end == null ? open : Math.min(open, clamp01(1 - (now - end - (DOMAIN_OPEN.spread - d) * CLOSE_K) / DOMAIN_OPEN.fade));
}
/** 蜜室のマス (x, y) の、K の番号 */
const at = (z, x, y) => (y - z.cy + z.R + 1) * (2 * z.R + 3) + x - z.cx + z.R + 1;
const at0 = at;   // domainLights は、同じ名前の引数（点を画面へ写す）を受けとる
/** 賽の目の、点の並び */
const PIPS = [[[0, 0]], [[-0.5, -0.5], [0.5, 0.5]], [[-0.5, -0.5], [0, 0], [0.5, 0.5]], [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]], [[-0.5, -0.5], [0.5, -0.5], [0, 0], [-0.5, 0.5], [0.5, 0.5]], [[-0.5, -0.6], [0.5, -0.6], [-0.5, 0], [0.5, 0], [-0.5, 0.6], [0.5, 0.6]]];
/** そのマスは、いま蜜室か（縮んで外れたマス・閉じた蜜室なら、もとへ戻るところ） */
const alive = (U, c) => U.z.live && c.live;
/** 1 コマの初めに、マスごとの変わりぐあいを決める */
function progress(map, U, now) {
  const { z } = U, end = z.live ? null : z.end ?? now;
  if (z.swell) {
    if (U.rev !== z.rev || U.laid == null) relayout(U, U.laid == null);
    U.laid = true;
    U.size = z.sizedAt ? z.sizedFrom + (z.r - z.sizedFrom) * smooth(clamp01((now - z.sizedAt) / 0.5)) : z.r;   // 光の広さも、なめらかに
    const ratio = (S, i) => Math.min(clamp01((now - S.a[i]) / DOMAIN_OPEN.fade), clamp01(1 - (now - S.e[i]) / DOMAIN_OPEN.fade));
    for (let i = 0; i < U.K.length; i++) {
      const shut = end == null || z.heir ? 1 : shift(z.at, end, U.delay[i], now);
      U.K[i] = Math.min(shut, Math.max(ratio(U.t.floor, i), U.held[i] && U.t.floor.e[i] === Infinity ? HOLD : 0));
      U.W[i] = Math.min(shut, ratio(U.t.wall, i));
    }
  } else for (let i = 0; i < U.K.length; i++) U.K[i] = shift(z.at, end, U.delay[i], now);
  if (U.rev !== z.rev && z.live) takeStock(map, U);
  U.on = shift(z.at, end, DOMAIN_OPEN.spread * 0.5, now);
  U.done = shift(z.at, end, DOMAIN_OPEN.spread, now);
  const G = guestOf(U);
  if (!G) return;
  for (let i = 0; i < G.K.length; i++) G.K[i] = G.side[i] ? shift(G.g.at, G.g.end, G.delay[i], now) : 0;
  G.on = shift(G.g.at, G.g.end, DOMAIN_OPEN.spread * 0.5, now);
}

/** 壁のふちの印を、蜜室のまわりだけ作り直す（FloorMap.computeEdges と同じ決め方） */
function edgesAround(map, z, keep) {
  const R = z.R + 2;
  for (let y = Math.max(0, z.cy - R); y <= Math.min(map.h - 1, z.cy + R); y++) for (let x = Math.max(0, z.cx - R); x <= Math.min(map.w - 1, z.cx + R); x++) {
    const i = y * map.w + x;
    if (map.tiles[i] !== TILE.WALL || map.deco[i] === DECO.WATER || map.deco[i] === DECO.FOUNTAIN) continue;
    let near = 0;
    for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (map.openAt(x + dx, y + dy)) { near = 1; break; }
    if (map.edge[i] === near) continue;
    keep.push(i, map.edge[i]);
    map.edge[i] = near;
  }
}

export const domainLayerMethods = {
  /**
   * 1 コマの初めに：蜜室ごとの、マスの変わりぐあいを決めて、まだ届いていない（もう引いた）マスの地図を「見えている姿」に差しかえる
   * @returns {(() => void) | null} 描き終えたら、かならず呼ぶ（差しかえた所を、もとに戻す）
   */
  domainFrame(map) {
    this._dom = null;
    setCover(null);
    if (!map?.domains?.length) return null;
    const now = nowSec();
    sweepDomains(map, now, SWEEP);
    if (!map.domains.length) return null;
    const units = [], swap = [], edges = [];
    const put = (i, tile, deco, explored, visible) => { swap.push(i, map.tiles[i], map.deco[i], map.explored[i], map.visible[i]); map.tiles[i] = tile; map.deco[i] = deco; map.explored[i] = explored; map.visible[i] = visible; };
    for (const z of map.domains) { const U = unitOf(map, z); progress(map, U, now); units.push(U); }
    for (const U of units) {   // 奪われた蜜室：奪った子の床が、すっかりかぶさるまで、下に見えている
      const V = U.z.heir && uis.get(U.z.heir);
      if (!V) continue;
      const Z = U.z, w = 2 * Z.R + 3, swell = U.W !== U.K;
      for (let i = 0; i < U.K.length; i++) {
        const x = (i % w) - Z.R - 1 + Z.cx, y = Math.floor(i / w) - Z.R - 1 + Z.cy, in2 = Math.max(Math.abs(x - V.z.cx), Math.abs(y - V.z.cy)) <= V.z.R + 1, j = in2 ? at(V.z, x, y) : -1;
        U.K[i] = j >= 0 && V.K[j] < 1 ? (swell ? U.K[i] : 1) : 0;
        if (swell) U.W[i] = j >= 0 && V.W[j] < 1 ? U.W[i] : 0;
      }
      U.on = 1 - V.on; U.done = V.on > 0 ? 0 : 1; U.heir = V;
    }
    for (const U of units) {
      const { z } = U;
      if (z.heir) continue;
      const bud = z.shore && bloomK(z, now) < 1;   // 水の都の花：咲ききるまで、花の下は水のまま（ui/lagoon/flower.js）
      let changed = false;
      for (const c of U.cells) {
        if (map.tiles[c.i] === TILE.STAIRS) continue;   // 蜜室の中に、あとから現れた階段（ボスの出口）は、いつもそのまま見せる
        const k = U.K[at(z, c.x, c.y)];
        if (bud && wasWater(c.was) && c.kind !== DOM.PROP) { if (alive(U, c)) { put(c.i, c.was.tile, c.was.deco, map.explored[c.i], map.visible[c.i]); changed = true; } } else if (alive(U, c)) { c.visible = map.visible[c.i]; if (k <= 0 && c.was) { put(c.i, c.was.tile, c.was.deco, map.explored[c.i], map.visible[c.i]); changed = true; } }
        else if (k > 0 && (map.tiles[c.i] !== c.tile || map.deco[c.i] !== c.deco)) { put(c.i, c.tile, c.deco, 1, c.visible); changed = true; }
      }
      if (changed) edgesAround(map, z, edges);
    }
    units.sort((a, b) => Number(b.z.live) - Number(a.z.live));
    const kOf = (U, x, y) => U.K[at(U.z, x, y)];
    const wOf = (U, x, y) => U.W[at(U.z, x, y)], any = (U, x, y) => Math.max(kOf(U, x, y), wOf(U, x, y));
    const unitAt = (x, y) => { let first = null; for (const U of units) if (Math.max(Math.abs(x - U.z.cx), Math.abs(y - U.z.cy)) <= U.z.R + 1) { if (any(U, x, y) > 0) return U; first ??= U; } return first; };
    this._dom = { units, unitAt, kOf, wOf };
    setCover(map, (x, y) => { const U = unitAt(x, y); return U ? any(U, x, y) : 0; });
    return () => {
      setCover(null);
      for (let n = edges.length - 2; n >= 0; n -= 2) map.edge[edges[n]] = edges[n + 1];
      for (let n = swap.length - 5; n >= 0; n -= 5) { const i = swap[n]; map.tiles[i] = swap[n + 1]; map.deco[i] = swap[n + 2]; map.explored[i] = swap[n + 3]; map.visible[i] = swap[n + 4]; }
    };
  },

  // ---------------- 床 ----------------
  /** 床：もとの床と影の上に、蜜室の床を貼る。広がるふちは光る（view/floorLayer.js から） */
  domainFloor(F, g) {
    if (!this._dom) return;
    const { map, T, xa, xb, ya, yb } = F;
    for (const U of [...this._dom.units].reverse()) {   // 消えていく蜜室が先（奪った子の床が、その上に広がる）
      const { z, P } = U, G = U.guest?.on > 0 ? U.guest : null;
      if (z.cx + z.R < xa || z.cx - z.R > xb || z.cy + z.R < ya || z.cy - z.R > yb) continue;
      const sheet = artOf(U).floor, sheet2 = G && artOf(G).floor;
      g.save();
      if (z.shore) this.domainBloom(F, g, U, sheet, sheet2);
      else for (const c of U.cells) {
        const { x, y } = c, k = this._dom.kOf(U, x, y);
        if (k <= 0 || x < xa || x > xb || y < ya || y > yb || !map.explored[c.i] || map.tiles[c.i] === TILE.STAIRS) continue;
        g.globalAlpha = 1 - (1 - k) ** 2;
        g.drawImage(sheet, c.sx * S, c.sy * S, S, S, x * T, y * T, T, T);
        if (k < 1) { g.globalAlpha = 0.5 * Math.sin(Math.PI * k); g.fillStyle = light(P.col, 0.45); g.fillRect(x * T, y * T, T, T); }
        const gk = G ? G.K[at(z, x, y)] : 0;
        if (gk > 0) {   // 重ねた子の側
          g.globalAlpha = k * (1 - (1 - gk) ** 2);
          g.drawImage(sheet2, c.sx * S, c.sy * S, S, S, x * T, y * T, T, T);
          if (gk < 1) { g.globalAlpha = 0.5 * Math.sin(Math.PI * gk); g.fillStyle = light(G.P.col, 0.45); g.fillRect(x * T, y * T, T, T); }
        }
        g.globalAlpha = 1;
        drawFloorOcclusion(g, map, x, y, T);
        if (!map.visible[c.i]) { g.fillStyle = 'rgba(10,3,22,0.5)'; g.fillRect(x * T, y * T, T, T); }
      }
      if (!U.heir) { this.domainEdge(F, g, U); this.domainDie(F, g, U); this.domainFloorLife(F, g, U); }
      g.restore();
    }
  },

  /** 水の都の、岸の子の蜜室：床は、水の上に咲いた花 1 輪（ui/lagoon/flower.js） */
  domainBloom(F, g, U, sheet, sheet2) {
    const { map, T, xa, xb, ya, yb } = F, { z, P } = U;
    drawBloom(g, map, z, sheet, sheet2, sheet2 ? U.cells.map((c) => [c.x, c.y, U.guest.K[at(z, c.x, c.y)]]) : null, light(P.col, 0.5));
    if (bloomK(z) < 1) return;
    g.fillStyle = 'rgba(10,3,22,0.5)';
    for (const c of U.cells) if (!map.visible[c.i] && c.x >= xa && c.x <= xb && c.y >= ya && c.y <= yb) g.fillRect(c.x * T, c.y * T, T, T);
  },

  /** 外の床と地続きの所：ふちに、淡い光の線（歩いて出入りできる所） */
  domainEdge(F, g, U) {
    const { map, T } = F, { z } = U, G = U.guest;
    if (U.done < 1) return;
    if (!z.shore) this.domainRim(F, g, U);
    if (!(G?.on > 0)) return;
    // 重ねた蜜室の、つなぎ目：二人の色の、光の線
    const half = (x, y) => G.side[at(z, x, y)];
    for (const [w, col, a] of [[9, G.P.col, 0.3], [3.4, light(G.P.glow, 0.4), 0.9]]) {
      g.globalAlpha = a * G.on;
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      for (const c of U.cells) {
        if (!map.visible[c.i]) continue;
        const X = c.x * T, Y = c.y * T, h = half(c.x, c.y);
        if (c.sx < z.n - 1 && half(c.x + 1, c.y) !== h) { g.moveTo(X + T, Y); g.lineTo(X + T, Y + T); }
        if (c.sy < z.n - 1 && half(c.x, c.y + 1) !== h) { g.moveTo(X, Y + T); g.lineTo(X + T, Y + T); }
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  },
  /** ふちの、淡い光の線 */
  domainRim(F, g, U) {
    const { map, T } = F, { z } = U;
    g.strokeStyle = css(U.P.glow, 0.6 + 0.15 * Math.sin(F.time * 1.4));
    g.lineWidth = 3;
    g.beginPath();
    for (const c of U.cells) {
      if (!map.visible[c.i] || !alive(U, c)) continue;
      const out = (dx, dy) => Math.max(Math.abs(c.x + dx - z.cx), Math.abs(c.y + dy - z.cy)) > z.r && map.isWalkable(c.x + dx, c.y + dy);
      const X = c.x * T, Y = c.y * T;
      if (out(0, -1)) { g.moveTo(X, Y + 2); g.lineTo(X + T, Y + 2); }
      if (out(0, 1)) { g.moveTo(X, Y + T - 2); g.lineTo(X + T, Y + T - 2); }
      if (out(-1, 0)) { g.moveTo(X + 2, Y); g.lineTo(X + 2, Y + T); }
      if (out(1, 0)) { g.moveTo(X + T - 2, Y); g.lineTo(X + T - 2, Y + T); }
    }
    g.stroke();
  },

  /** 賽の目（z.dice）：床の少し手前に、出た目と倍率が残る */
  domainDie(F, g, U) {
    const D = U.z.dice, { map, T } = F;
    if (!D || !map.visible[D.at.y * map.w + D.at.x]) return;
    const k = clamp01((nowSec() - U.z.at - 1.6) / 0.3) * (U.z.live ? 1 : U.on), good = D.mul >= 1.5, col = good ? '#ffd36b' : '#cfe6ff', s = T * 0.62;
    if (k <= 0) return;
    g.save();
    g.translate((D.at.x + 0.5) * T, (D.at.y + 0.5) * T);
    g.globalAlpha = 0.9 * k;
    g.fillStyle = 'rgba(40,8,34,0.5)';
    g.beginPath(); g.arc(0, 0, T * 0.98, 0, Math.PI * 2); g.fill();
    g.strokeStyle = col; g.lineWidth = 3;
    g.stroke();
    g.beginPath(); g.roundRect(-s, -s * 1.05, s * 2, s * 1.42, 9);
    g.fillStyle = '#fff8fb'; g.fill();
    g.lineWidth = 2.5; g.strokeStyle = '#ff8fc0'; g.stroke();
    for (const [px, py] of PIPS[D.k]) { g.beginPath(); g.arc(px * s * 0.95, (-0.34 + py * 0.62) * s, T * (D.k ? 0.085 : 0.14), 0, Math.PI * 2); g.fillStyle = D.k ? '#5a2a50' : '#ff4f8a'; g.fill(); }
    g.font = `900 ${Math.round(T * 0.42)}px sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 5; g.strokeStyle = 'rgba(40,8,34,0.85)';
    g.strokeText(`×${D.mul}`, 0, s * 0.92); g.fillStyle = col; g.fillText(`×${D.mul}`, 0, s * 0.92);
    g.restore();
  },

  /** 床の動き：水と粘液は、泡がふくらんで輪になって消える。ほかは、小さな光がゆっくり浮かぶ */
  domainFloorLife(F, g, U) {
    const { map, T, time } = F, { P, z } = U, wetAll = WET.has(P.floor), wetDeep = WET.has(P.deep) || P.deep === 'pool';
    if (U.on < 1) return;
    const cells = U.wetCells ??= U.cells.filter((c) => c.live && c.kind !== DOM.PROP && (wetAll || (wetDeep && c.deco === DECO.DOMDEEP)));
    const wet = cells.length > 3, list = wet ? cells : U.cells;
    for (let i = 0; i < (wet ? 16 : 9); i++) {
      const cyc = time * (wet ? 0.34 + 0.2 * rnd(i, 51) : 0.17 + 0.06 * rnd(i, 51)) + rnd(i, 52), n = Math.floor(cyc), u = cyc - n;
      const c = list[Math.floor(rnd(i * 7 + n, z.cx + z.cy) * list.length)];
      if (!map.visible[c.i] || this._dom.kOf(U, c.x, c.y) < 1) continue;
      const x = c.x * T + T * (0.2 + 0.6 * rnd(n, i)), y = c.y * T + T * (0.25 + 0.5 * rnd(i, n));
      if (!wet) { g.save(); g.translate(x, y - 10 * u); g.globalAlpha = 0.6 * Math.sin(Math.PI * u); const Q = U.guest?.K[at(z, c.x, c.y)] >= 1 ? U.guest.P : P; drawShape(g, Q.air, 5 + 3 * rnd(i, 3), light(Q.glow, 0.5)); g.restore(); continue; }
      const R = 5 + 8 * rnd(i, n + 3);
      if (u < 0.7) {   // ふくらむ泡
        const r = R * Math.sqrt(u / 0.7);
        g.globalAlpha = 0.85;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
        g.fillStyle = css(P.shine, 0.28); g.fill();
        g.lineWidth = 1.6; g.strokeStyle = css(P.shine, 0.85); g.stroke();
        g.beginPath(); g.arc(x - r * 0.35, y - r * 0.4, r * 0.22, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
      } else {   // はじけて、輪になる
        const q = (u - 0.7) / 0.3;
        g.globalAlpha = 0.7 * (1 - q);
        g.lineWidth = 2; g.strokeStyle = P.shine;
        g.beginPath(); g.arc(x, y, R * (1 + 1.3 * q), 0, Math.PI * 2); g.stroke();
      }
    }
    g.globalAlpha = 1;
  },

  // ---------------- 壁 ----------------
  /** そのマスの壁は、蜜室の壁か：{ U, k } / 置き物のマスは { prop: true }（domainRow で描く）/ ちがえば null */
  domainSkin(F, x, y) {
    const { map } = F, U = this._dom?.unitAt(x, y);
    if (!U || !map.inBounds(x, y)) return null;
    const i = y * map.w + x, k = this._dom.wOf(U, x, y);
    if (map.tiles[i] !== TILE.WALL) return null;
    if (map.deco[i] === DECO.DOMPROP) return { prop: true, k: 1 };
    if (U.z.shore) return null;   // 水の都の岸の花（2026-12-31）：花は床に開く。そばの家の壁は、家のまま（前は、角だけ、星空の黒い箱になっていた）
    return k > 0 && !map.deco[i] && !map.height?.[i] && map.explored[i] && map.edge[i] && !F.meadow ? { U, k } : null;
  },
  /** 壁 1 マス：base（もとの描き方）と入れかわる。入れかわりの途中は、上に重ねて濃くしていく */
  domainOver(F, x, y, base) {
    const s = this._dom && this.domainSkin(F, x, y);
    if (!s || s.k < 1) base.call(this, F, x, y);
    if (s && !s.prop) this.domainWall(F, x, y, s);
    const G = s && !s.prop ? s.U.guest : null, gk = G?.on > 0 ? G.K[at(s.U.z, x, y)] : 0;
    if (gk > 0) this.domainWall(F, x, y, { U: G, k: s.k * gk });   // 重ねた子の側の壁
  },
  /** 蜜室の壁 1 マス。cut：沈んでいく途中の、見えている高さの割合 */
  domainWall(F, x, y, { U, k }, cut = 1) {
    const { map, T, cam, time, gm } = F, i = y * map.w + x, H = F.topAt?.(x, y) ?? F.wallHs, A = artOf(U, H);
    const alpha = F.wallA(i) * k;
    if (alpha <= 0.01) return;
    const o = { time, alpha, dim: !map.visible[i], WH: H * cut, cut, faceImg: A.faces.get(H)[Math.floor(rnd(x, y) * 4)], capImg: A.cap, whole: true, torch: false, rim: U.P.trim, topAt: cut < 1 || F.under ? null : F.topAt ?? null };
    F.fxWall(i, y);
    if (!F.gl || !drawWallGL(map, x, y, T, persp, cam, o)) { F.glFlush(); drawWallPersp(gm, map, x, y, T, persp, cam, o); }
    glFx();
  },

  // ---------------- 置き物・沈む壁（行ごと。壁のあと・キャラの前に） ----------------
  domainRow(F, y) {
    if (!this._dom) return;
    const { map, T, camX, camYt, cam, gm, time } = F;
    for (const U of this._dom.units) {
      for (const c of U.byRow.get(y) ?? []) {
        const k = this._dom.kOf(U, c.x, c.y);
        if (k <= 0 || c.x < F.xa - 1 || c.x > F.xb + 1) continue;
        const was = alive(U, c) ? c.was : c.org;
        if (c.kind !== DOM.FLOOR && was?.tile === TILE.WALL && was.deco !== DECO.DOMPROP && !wasWater(was) && k < 1 && !U.heir && !U.z.shore) {   // 壁だった所：蜜室の壁になって、床へ沈む
          const left = 1 - smooth(k);
          if (F.meadow) { if (F.gl) F.AL.fxLow(y); drawTreePersp(gm, map, c.x, y, T, persp, cam, { alpha: left, dim: false, time }); glFx(); }
          else if (left > 0.02) this.domainWall(F, c.x, y, { U, k: 1 }, left);
        }
        if (c.kind !== DOM.PROP) continue;
        const G = U.guest, gk = G?.on > 0 ? G.K[at(U.z, c.x, c.y)] : 0, up = U.heir ? 1 - U.heir.K[at(U.z, c.x, c.y)] : k;   // 重ねた子の側：置き物が、入れかわる・奪われた蜜室：引っこむ
        if (gk < 0.5) this.domainProp(F, U, c, smooth(up * (1 - 2 * gk))); else this.domainProp(F, G, c, smooth(up * (2 * gk - 1)));
      }
    }
    glFx();
  },
  /** 置き物 1 つ：主人公を向いた 1 枚の絵（遠近は persp.front / board。上から見ても、形は変わらない） */
  domainProp(F, U, c, k) {
    if (k <= 0.01) return;
    const { map, T, camX, camYt, gm } = F;
    const im = propArt(U.P, c.v), cx = (c.x + 0.5) * T - camX, wy = (c.y + 0.72) * T - camYt, hw = (PROP_W / 2) * (T / S), top = FOOT * (T / S) * k, bot = -(PROP_H - FOOT) * (T / S) * k;
    if (persp.ground(cx, wy, 0).z <= 24) return;
    if (F.gl) {
      const a = F.wallA(c.i), d = map.visible[c.i] ? 1 : 0.55;
      F.AL.fxLow(c.y);
      glQuad(im, ...persp.front(cx - hw, cx + hw, wy, top, bot), 0, 0, im.width, im.height, [d, d, d, a]);
      return;
    }
    gm.save();
    gm.globalAlpha *= F.propA(c.i);
    persp.board(gm, im, cx - hw, cx + hw, wy, top, bot);
    gm.restore();
  },

  // ---------------- 光・空気 ----------------
  /** 明かりの一覧に、蜜室の光と、灯りになる置き物を足す（view/lights.js から） */
  domainLights(out, { T, at, k }) {
    for (const U of this._dom?.units ?? []) {
      const { z, P } = U, on = U.on, f = at((z.cx + 0.5) * T, (z.cy + 0.5) * T), G = U.guest;
      if (on <= 0 || !Number.isFinite(f.x)) continue;
      const dim = P.dim ?? 0, col = rgbOf(light(isHex(P.glow) ? P.glow : '#ffe0f0', 0.45));
      out.push({ x: f.x, y: f.y, r: T * (U.size + 2.6) * f.s * k, ry: T * (U.size + 2.2) * 0.62 * f.s * k, i: (1 - 0.55 * dim) * (z.shore ? 0.55 : 1) * on, col, glow: 0.05 * on });
      if (G?.on > 0) {   // 重ねた子の側に、その子の色の光
        const q = at((z.cx + 0.5 + G.g.dir.x * 2.4) * T, (z.cy + 0.5 + G.g.dir.y * 2.4) * T);
        if (Number.isFinite(q.x)) out.push({ x: q.x, y: q.y, r: T * (z.r + 0.4) * q.s * k, ry: T * z.r * 0.62 * q.s * k, i: 0.6 * G.on * on, col: rgbOf(light(isHex(G.P.glow) ? G.P.glow : '#ffe0f0', 0.3)), glow: 0.06 * G.on * on });
      }
      z.props.forEach((p) => {
        const Q = G?.K[at0(z, p.x, p.y)] >= 0.5 ? G.P : P, L = LIT[Q.props[p.v % Q.props.length]];
        if (!L) return;
        const q = at((p.x + 0.5) * T, (p.y + 0.72) * T, L[0]);
        out.push({ x: q.x, y: q.y, r: T * L[1] * q.s * k, i: L[2] * on, col: rgbOf(light(Q.bloom, 0.5)), glow: 0.14 * on });
      });
    }
  },
  /** 明かりのあと：舞う粒と、主人公が中にいるあいだの、画面のふちの色 */
  domainAir(F) {
    if (!this._dom || F.under) return;
    const { g, map, T, camX, camYt, lw, lh, time, hr } = F;
    for (const U of this._dom.units) {
      const { z, P } = U, on = U.done;
      if (on <= 0) continue;
      g.save();
      viewZoom.transform(g);
      const motes = z.swell ? Math.round(6 + 0.2 * (2 * U.size + 1) ** 2) : 22;   // せまいうちは、少なく
      for (let i = 0; i < motes; i++) {
        const cyc = time * (0.09 + 0.05 * rnd(i, 31)) + rnd(i, 32), n = Math.floor(cyc), u = cyc - n;
        const c = U.cells[Math.floor(rnd(i * 5 + n, z.cx) * U.cells.length)];
        if (!map.visible[c.i] || this._dom.kOf(U, c.x, c.y) <= 0) continue;
        const Q = U.guest?.K[at(z, c.x, c.y)] >= 1 ? U.guest.P : P;
        const wx = (c.x + rnd(n, i)) * T + 16 * Math.sin(time * 0.8 + i), wy = (c.y + rnd(i, n)) * T, q = persp.ground(wx - camX, wy - camYt, Q.air === 'petal' || Q.air === 'feather' ? 150 * (1 - u) : 14 + 130 * u);
        if (q.z <= 40 || q.x < -20 || q.x > lw + 20) continue;
        g.save();
        g.translate(q.x, q.y);
        g.rotate(0.5 * Math.sin(time * 0.9 + i * 2));
        g.globalAlpha = 0.75 * on * Math.sin(Math.PI * u);
        drawShape(g, Q.air, (4 + 3.5 * rnd(i, 33)) * q.s, i % 3 ? light(Q.glow, 0.35) : light(Q.bloom, 0.25));
        g.restore();
      }
      g.restore();
      const far = Math.max(Math.abs(hr.x - z.cx), Math.abs(hr.y - z.cy)), inK = on * clamp01(U.size + 1 - far);
      if (inK <= 0.01) continue;
      const v = g.createRadialGradient(lw / 2, lh * 0.52, lh * 0.42, lw / 2, lh * 0.52, lw * 0.62);
      v.addColorStop(0, css(P.col, 0));
      v.addColorStop(1, css(P.col, 0.3 * inK));
      g.fillStyle = v;
      g.fillRect(0, 0, lw, lh);
    }
  }
};
