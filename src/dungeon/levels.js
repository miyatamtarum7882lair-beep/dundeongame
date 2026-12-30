// File: src/dungeon/levels.js
// 床の高さ（見た目。2026-12-02）：遠近の画面で、高い床・低い床・階段を立体に描くための高さ。
//   屋敷：map.height（-1 低い・0・1 高い）。回廊の手すり（DECO.RAIL）は、回廊と同じ高さの縁
//   ステージ 1 の吹き抜けの大広間：高さの表は無いが、2 階の回廊（DECO.BALCONY）と手すりを 1 とみる
//   階段（DECO.STEPS）：まわりの床のいちばん高い所から、いちばん低い所へ下りる段（stairAt）
//   2026-12-03：大階段・踊り場・梯子（dungeon/terrainRelief.js）。段・梯子の向きと高さは、作るときに決めて map.stairMeta に持つ
//     （まわりの床から推し量ると、ひらけた床の中の長い階段では、横へ下りる段に見えてしまう）。梯子（DECO.LADDER）は、高い台の壁に立てかける
//   上れるか（climbOk）：段・梯子の上なら、その上の高さまで。行き先が段なら、その下の高さから。梯子からは、立てかけた台の上へ
import { inMap } from './gridMath.js';
import { TILE, DECO } from './tiles.js';

const balconyMaps = new WeakMap();
function hasBalcony(map) {
  let v = balconyMaps.get(map);
  if (v === undefined) {
    v = Boolean(map.deco?.some?.((d) => d === DECO.BALCONY));
    balconyMaps.set(map, v);
  }
  return v;
}

/** 高さのある階か */
export function hasLevels(map) {
  return Boolean(map && (map.height || hasBalcony(map)));
}

/** 1 段の高さ（ワールドの量）。cfg：balance.render.persp */
export function levelH(map, cfg) {
  return map?.height ? cfg?.stepH ?? 30 : cfg?.balconyH ?? 40;
}

/** そのマスの見た目の高さ（-1・0・1）。階段は、そのマスの高さの表の値（stairAt で段にする） */
export function levelAt(map, x, y) {
  if (!map || !inMap(map, x, y)) return 0;
  const i = y * map.w + x;
  const d = map.deco[i];
  if (map.height) {
    const h = map.height[i];
    if (d === DECO.RAIL && h <= 0) {
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) if (inMap(map, x + dx, y + dy) && map.height[(y + dy) * map.w + x + dx] > 0 && map.deco[(y + dy) * map.w + x + dx] !== DECO.STEPS) return 1;
    }
    return h;
  }
  if (!hasBalcony(map)) return 0;
  return d === DECO.BALCONY || d === DECO.RAIL ? 1 : 0;
}

const walk = (map, x, y) => inMap(map, x, y) && map.tiles[y * map.w + x] !== TILE.WALL;

/** 梯子のマスか（2026-12-03） */
export function ladderAt(map, x, y) {
  if (!map || !inMap(map, x, y) || map.deco[y * map.w + x] !== DECO.LADDER) return null;
  const m = map.stairMeta?.get?.(y * map.w + x);
  return m?.ladder ? m : null;
}

/**
 * 階段のマス：{ top, bot, dx, dy }（top・bot は高さ。dx, dy は低い側の向き）。段でなければ null
 *   梯子も同じ形（ladder: true。dx, dy は、台と反対の向き）
 */
export function stairAt(map, x, y) {
  if (!hasLevels(map) || !inMap(map, x, y)) return null;
  const i = y * map.w + x;
  const meta = map.stairMeta?.get?.(i);   // 2026-12-03：作るときに決めた段・梯子
  if (meta && (map.deco[i] === DECO.STEPS || map.deco[i] === DECO.LADDER)) return meta;
  if (map.deco[i] !== DECO.STEPS || map.tiles[i] === TILE.STAIRS) return null;
  const own = levelAt(map, x, y);
  const nb = [];
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
    if (!walk(map, x + dx, y + dy)) continue;
    const n = levelAt(map, x + dx, y + dy);   // 2026-12-02：続く階段（地下室）のため、となりの段も、その高さで
    nb.push({ dx, dy, h: n });
  }
  // 2026-12-02（丘の 2 段）：低いとなりがあれば「自分 → いちばん低いとなり」、なければ「いちばん高いとなり → 自分」
  const lower = nb.filter((n) => n.h < own);
  const top = lower.length ? own : Math.max(own, ...nb.map((n) => n.h));
  const bot = lower.length ? Math.min(...lower.map((n) => n.h)) : own;
  if (top === bot) return null;
  const lows = nb.filter((n) => n.h === bot);
  if (!lows.length) {   // 自分がいちばん低い：高い側の反対へ下りる
    const hi = nb.find((n) => n.h === top);
    return { top, bot, dx: -hi.dx, dy: -hi.dy };
  }
  // 反対側が高い向きを選ぶ（まっすぐな階段に）
  const best = lows.find((n) => nb.some((m) => m.dx === -n.dx && m.dy === -n.dy && m.h === top)) ?? lows[0];
  return { top, bot, dx: best.dx, dy: best.dy };
}

const underSets = new WeakMap();
/** 掘った地下（map.under。dungeon/relief/cellar.js・underground.js）のマスか。階段も入る。すり鉢・窪地は、地下ではない（2026-12-29） */
export function underAt(map, x, y) {
  const U = map?.under;
  if (!U || !inMap(map, x, y)) return false;
  let set = underSets.get(U);
  if (!set) underSets.set(U, set = new Set([...(U.tiles ?? []), ...(U.steps ?? [])].map((q) => q.y * map.w + q.x)));
  return set.has(y * map.w + x);
}

const underMasks = new WeakMap();
/**
 * 掘った地下のうち、上に地面がかぶさっている所（床・水・柱・置き物。入口の段は入らない）：{ mask（マスごとに 0・1）, cells（番号の並び）}。地下が無ければ null
 *   見た目に使う：地上からは見えない所（ui/dungeonView.js の hideUnder）・石の床を敷く所
 */
export function underMask(map) {
  const U = map?.under;
  if (!U || !map.height) return null;
  let m = underMasks.get(U);
  if (!m) {
    const mask = new Uint8Array(map.w * map.h), cells = [], depth = U.depth ?? 6;
    const steps = new Set((U.steps ?? []).map((q) => q.y * map.w + q.x));
    for (let y = Math.max(0, U.y - 1); y <= Math.min(map.h - 1, U.y + U.h); y++) for (let x = Math.max(0, U.x - 1); x <= Math.min(map.w - 1, U.x + U.w); x++) {
      const i = y * map.w + x;
      if (map.height[i] <= -depth && !steps.has(i)) { mask[i] = 1; cells.push(i); }
    }
    underMasks.set(U, m = { mask, cells });
  }
  return m;
}
/** 掘った地下のマスか（段も・水や柱のマスも） */
export const inUnder = (map, x, y) => underAt(map, x, y) || Boolean(inMap(map, x, y) && underMask(map)?.mask[y * map.w + x]);

/** そのマスに立ったときの、いちばん高い所（段なら段の上） */
export function standTop(map, x, y) {
  const st = stairAt(map, x, y);
  return st ? st.top : levelAt(map, x, y);
}

/** そのマスへ入るのに要る高さ（段なら段の下） */
export function standLow(map, x, y) {
  const st = stairAt(map, x, y);
  return st ? st.bot : levelAt(map, x, y);
}

/** 壁ぎわのマス (x, y) の床の高さ（段の数。地面より下は 0）：[北のはし, 南のはし]。段なら、坂のとおり（横の壁・土台を、段に沿わせる。2026-12-28） */
export function floorAlong(map, x, y) {
  const st = stairAt(map, x, y);
  const [n, s] = !st ? [levelAt(map, x, y), levelAt(map, x, y)] : st.ladder || !st.dy ? [st.bot, st.bot] : st.dy > 0 ? [st.top, st.bot] : [st.bot, st.top];
  return [Math.max(0, n), Math.max(0, s)];
}

/**
 * (x0, y0) から (x1, y1) へ、高さの上で進めるか（2026-12-03。主人公の移動・道さがし）。
 *   低いほうへは、どこからでも（飛び降りる）。高いほうへは、段の上の高さまで。梯子からは、立てかけた台の上へ
 */
export function climbOk(map, x0, y0, x1, y1) {
  if (!hasLevels(map)) return true;
  const s0 = stairAt(map, x0, y0);
  const fromTop = s0 ? s0.top : levelAt(map, x0, y0);
  const toLow = standLow(map, x1, y1);
  if (toLow <= fromTop) return true;
  if (s0?.ladder && x1 - x0 === -s0.dx && y1 - y0 === -s0.dy && toLow <= s0.top) return true;
  return false;
}

/**
 * となり合う 2 マスの子どうしが、高さの上で触れ合えるか（2026-12-09）：こすり合わせ・冒険者の拘束・引きずり。
 *   立てる高さのはば（段なら下〜上）が、1 段以内で重なれば触れ合える。高台の上と下（1 階ぶん）・回廊と下の床は、触れ合えない
 */
export function reachOk(map, x0, y0, x1, y1) {
  if (!hasLevels(map)) return true;
  const tol = map.height ? 1 : 0;   // 回廊（バルコニー）の 1 は、1 階ぶん
  const lo = Math.max(standLow(map, x0, y0), standLow(map, x1, y1));
  const hi = Math.min(standTop(map, x0, y0), standTop(map, x1, y1));
  return lo - hi <= tol;
}

/** 段のマス st の、(dx, dy) の側のふちの高さ（段の下・上の側。横の側なら null） */
const stairRim = (st, dx, dy) => (dx === st.dx && dy === st.dy ? st.bot : dx === -st.dx && dy === -st.dy ? st.top : null);

/**
 * となりのマスへ、段を歩いて移るときの、境目の高さ（2026-12-28）。段が関わらない・段の横から降りる・境目で高さがくいちがう（飛び降りる）なら null
 *   地下室・塔の段は 1 マスで 2 段ぶん下りるので、マスのまん中の高さだけを比べると、段を 1 マス下りるたびに「落ちる」ことになっていた
 */
export function stairWalk(map, x0, y0, x1, y1) {
  if (!hasLevels(map)) return null;
  const dx = x1 - x0, dy = y1 - y0;
  const a = stairAt(map, x0, y0), b = stairAt(map, x1, y1);
  if ((!a && !b) || a?.ladder || b?.ladder) return null;
  if (a && b && dx && dy) {   // 幅のある段を、ななめに
    if (a.dx !== b.dx || a.dy !== b.dy || Math.abs(dx) > 1 || Math.abs(dy) > 1) return null;
    return a.bot === b.top ? a.bot : a.top === b.bot ? a.top : null;
  }
  if (Math.abs(dx) + Math.abs(dy) !== 1) return null;
  const ha = a ? stairRim(a, dx, dy) : levelAt(map, x0, y0), hb = b ? stairRim(b, -dx, -dy) : levelAt(map, x1, y1);
  if (ha == null || hb == null) return a && b && a.dx === b.dx && a.dy === b.dy && a.top === b.top ? (a.top + a.bot) / 2 : null;   // 同じ段を、横へ
  return ha === hb ? ha : null;
}

/** その上に立つキャラ・こぼれの持ち上がる高さ（ワールドの量。低い所はマイナス） */
export function liftAt(map, x, y, cfg) {
  if (!hasLevels(map)) return 0;
  const RH = levelH(map, cfg);
  const st = stairAt(map, x, y);
  if (st) return (st.ladder ? st.bot : (st.top + st.bot) / 2) * RH;   // 梯子のマスは、梯子の足もと（2026-12-28。前は、途中の空中に立っていた。上り下りの動きは dungeon/climbTime.js）
  const lv = levelAt(map, x, y);
  return lv * RH;   // 2026-12-02：低い所も、床の高さそのまま（地下室で浮かないように）
}
