// File: src/dungeon/stairHalls.js
// 淫魔城の 2 枚の階：大階段の吹き抜け・柱・上の階の吹き抜け
import { TILE, DECO } from './tiles.js';
import { castleHallLink } from './castleLayout.js';

/**
 * 淫魔城の大階段（2026-12-05 作り直し）：西と東のはし。幅 5 マス・10 段。1 マス 1 段
 *   yTop：北の踊り場の行／yBot：南の踊り場の行。下の階は南から北へ上り、北の踊り場に立つと上の階へ。
 *   上の階は同じマスに、北の踊り場から南へ下りる段。南の踊り場に立つと、下の階の南の踊り場へ
 */
const STAIR_HALL = { width: 5, steps: 10 };
export function castleStairHallPlan(w, h, level) {
  const W = STAIR_HALL.width;
  const yTop = Math.floor(h / 2) - Math.floor(STAIR_HALL.steps / 2) - 1;
  const yBot = yTop + STAIR_HALL.steps + 1;
  return [
    { side: 'west', x0: 2, x1: 2 + W - 1, yTop, yBot, level, cx: 2 + Math.floor(W / 2) },
    { side: 'east', x0: w - 2 - W, x1: w - 3, yTop, yBot, level, cx: w - 2 - W + Math.floor(W / 2) }
  ];
}
export function carveStairHall({ w, h, tiles, deco, rooms, sh, grid = null }) {
  const at = (x, y) => y * w + x;
  const pil = new Set(rooms.flatMap((r) => (r.pillars ?? []).map((q) => at(q.x, q.y))));   // 柱は残す
  const fl = (x, y) => { if (x > 0 && y > 0 && x < w - 1 && y < h - 1 && !pil.has(at(x, y))) { tiles[at(x, y)] = TILE.FLOOR; deco[at(x, y)] = DECO.NONE; } };
  // 階段の吹き抜け（まわりは壁にもどす：ほかの通路が横から入らないように）
  for (let y = sh.yTop - 1; y <= sh.yBot + 1; y++) for (let x = sh.x0 - 1; x <= sh.x1 + 1; x++) {
    if (x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1) continue;
    tiles[at(x, y)] = TILE.WALL; deco[at(x, y)] = DECO.NONE;
  }
  for (let y = sh.yTop; y <= sh.yBot; y++) for (let x = sh.x0; x <= sh.x1; x++) fl(x, y);
  // 出入り口：下の階は南の踊り場から南へ、上の階は北の踊り場から北へ（階段と同じ幅 5）。そのあと、いちばん近い部屋へ
  const down = sh.level === 'lower';
  const ey = down ? sh.yBot + 3 : sh.yTop - 3;
  for (let y = Math.min(ey, down ? sh.yBot + 1 : sh.yTop - 1); y <= Math.max(ey, down ? sh.yBot + 1 : sh.yTop - 1); y++) for (let x = sh.x0; x <= sh.x1; x++) fl(x, y);
  // 2026-12-08：城の棟の間取り（dungeon/castleLayout.js）：踊り場の外から、まっすぐ回廊へ（幅 3）
  if (grid) { castleHallLink({ w, h, tiles, deco, sh, y: down ? sh.yBot + 1 : sh.yTop - 3 }); return; }
  const target = [...rooms].filter((r) => !r.atrium && !r.blocker)
    .sort((a, b) => Math.hypot(a.x + a.w / 2 - sh.cx, a.y + a.h / 2 - ey) - Math.hypot(b.x + b.w / 2 - sh.cx, b.y + b.h / 2 - ey))[0];
  if (!target) return;
  const tx = Math.max(1, Math.min(w - 2, Math.floor(target.x + target.w / 2)));
  const ty = Math.max(1, Math.min(h - 2, Math.floor(target.y + target.h / 2)));
  for (let x = Math.min(sh.cx, tx); x <= Math.max(sh.cx, tx); x++) { fl(x, ey); fl(x, ey + 1); }
  for (let y = Math.min(ey, ty); y <= Math.max(ey, ty); y++) { fl(tx, y); fl(tx + 1, y); }
}
export function stairHallHeights({ w, height, deco, meta, tallMask, sh }) {
  const at = (x, y) => y * w + x;
  const N = STAIR_HALL.steps;
  const up = sh.level === 'lower';
  for (let x = sh.x0; x <= sh.x1; x++) {
    height[at(x, sh.yTop)] = up ? N : 0;
    height[at(x, sh.yBot)] = up ? 0 : -N;
    for (let i = 1; i <= N; i++) {   // i 行目（北から）
      const y = sh.yTop + i;
      const top = up ? N - i + 1 : -(i - 1);
      const bot = top - 1;
      deco[at(x, y)] = DECO.STEPS;
      height[at(x, y)] = top;
      meta.set(at(x, y), { top, bot, dx: 0, dy: 1 });
    }
  }
  if (up) for (let y = sh.yTop - 1; y <= sh.yBot + 1; y++) for (let x = sh.x0 - 1; x <= sh.x1 + 1; x++) {
    if (x >= 0 && x < w && y >= 0) tallMask[at(x, y)] = 1;
  }
}

/** 柱（2026-12-05）：中くらい以上の四角い部屋の、内側 2 マスの四隅。下の階と上の階で同じ所（上の階では、吹き抜けの四隅を通って下まで） */
export function placeCastlePillars({ w, tiles, deco, rooms }) {
  for (const r of rooms) {
    if (r.blocker || r.shape || r.w < 9 || r.h < 8) continue;
    r.pillars = [[r.x + 2, r.y + 2], [r.x + r.w - 3, r.y + 2], [r.x + 2, r.y + r.h - 3], [r.x + r.w - 3, r.y + r.h - 3]].map(([x, y]) => ({ x, y }));
    for (const q of r.pillars) { tiles[q.y * w + q.x] = TILE.WALL; deco[q.y * w + q.x] = DECO.NONE; }
  }
}

/**
 * 上の階の吹き抜け（2026-12-05 作り直し 2）：中くらい以上の部屋の内側（ふちから 2 マスは回廊）を、下の階が見える吹き抜けに。
 *   柱は残す。縦に長ければ、まん中の行に橋。横に長ければ、まん中の列にも橋
 * @returns {{ x0, y0, x1, y1, room }[]}
 */
export function carveAtriums({ w, tiles, deco, rooms }) {
  if (rooms.some((r) => r.castleGrid)) return carveGridAtriums({ w, tiles, deco, rooms });
  const out = [];
  const big = (r) => r.w >= 8 && r.h >= 7;
  const small = rooms.filter((r) => !r.blocker && !r.shape && !big(r) && r.w >= 5 && r.h >= 5);
  const nBig = rooms.filter((r) => !r.blocker && !r.shape && big(r)).length;
  // 小さい部屋（寝室など）も、ひとつおきに小さな吹き抜けに。合わせて 4 つ以上になるまでは、みな
  const smallPick = new Set(small.filter((r, k) => k % 2 === 0 || nBig + Math.ceil(small.length / 2) < 4));
  for (const r of rooms) {
    if (r.blocker || r.shape || !(big(r) || smallPick.has(r))) continue;
    const ins = big(r) ? 2 : 1;
    const x0 = r.x + ins; const x1 = r.x + r.w - 1 - ins;
    const y0 = r.y + ins; const y1 = r.y + r.h - 1 - ins;
    if (x1 - x0 < 2 || y1 - y0 < 2) continue;
    const bridgeY = big(r) && y1 - y0 + 1 >= 7 ? Math.floor((y0 + y1) / 2) : null;
    const bridgeX = big(r) && x1 - x0 + 1 >= 12 ? Math.floor((x0 + x1) / 2) : null;
    const pil = new Set((r.pillars ?? []).map((q) => q.y * w + q.x));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * w + x;
      if (pil.has(k) || y === bridgeY || x === bridgeX) continue;
      tiles[k] = TILE.WALL;
      deco[k] = DECO.VOID;
    }
    r.atrium = true;
    r.atriumBridge = bridgeX != null || bridgeY != null;   // 橋がまん中を渡る（大シャンデリアは、橋の上に吊る。ui/dungeonView.chandeliersOf）
    r.structure = 'atrium';   // 立体構造は置かない
    out.push({ x0, y0, x1, y1, bridgeY, bridgeX, room: { x: r.x, y: r.y, w: r.w, h: r.h } });
  }
  return out;
}

/**
 * 上の階の吹き抜け（2026-12-08 作り直し 3。dungeon/castleLayout.js の間取り）：大きな広間（openAbove）だけ、ふちから 2 マスを回廊に残して、まん中を大きく吹き抜けに。
 *   小さな部屋は、ふつうの部屋のまま（小さな穴は、やめた）。列柱は吹き抜けの縁に立つ（下の階から通っている）。
 *   橋：向かい合う 2 辺に出入り口がある広間だけ、その出入り口どうしを結ぶ橋を 1 本（短く渡れるほう。大きな吹き抜けは幅 3）
 */
function carveGridAtriums({ w, tiles, deco, rooms }) {
  const out = [];
  for (const r of rooms) {
    if (!r.openAbove) continue;
    const x0 = r.x + 2; const x1 = r.x + r.w - 3; const y0 = r.y + 2; const y1 = r.y + r.h - 3;
    if (x1 - x0 < 2 || y1 - y0 < 2) continue;
    const midX = r.x + Math.floor(r.w / 2); const midY = r.y + Math.floor(r.h / 2);
    const ns = r.doors?.includes('n') && r.doors?.includes('s');
    const we = r.doors?.includes('w') && r.doors?.includes('e');
    const h0 = ((r.x * 73856093) ^ (r.y * 19349663)) >>> 0;
    const want = (h0 % 100) < 35;   // 3 割ほどの広間に橋（のこりは、まわりの回廊を歩く。吹き抜けを大きく見せる）
    let bridgeX = null; let bridgeY = null;
    if (want && (ns || we)) {
      if (ns && (!we || (y1 - y0) <= (x1 - x0))) bridgeX = midX; else bridgeY = midY;
    }
    const bw = () => 0;   // 橋は幅 1（細い渡り廊下。吹き抜けを、ふさがない）
    const onBridge = (x, y) => (bridgeX != null && Math.abs(x - bridgeX) <= bw(x1 - x0 + 1)) || (bridgeY != null && Math.abs(y - bridgeY) <= bw(y1 - y0 + 1));
    const pil = new Set((r.pillars ?? []).map((q) => q.y * w + q.x));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const k = y * w + x;
      if (pil.has(k) || onBridge(x, y)) continue;
      tiles[k] = TILE.WALL;
      deco[k] = DECO.VOID;
    }
    r.atrium = true;
    r.structure = 'atrium';
    out.push({ x0, y0, x1, y1, bridgeY, bridgeX, room: { x: r.x, y: r.y, w: r.w, h: r.h } });
  }
  return out;
}

/** 吹き抜けのとなりか */
export function nearVoid(map, x, y, r = 1) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const xx = x + dx; const yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) continue;
    if (map.deco[yy * map.w + xx] === DECO.VOID) return true;
  }
  return false;
}
