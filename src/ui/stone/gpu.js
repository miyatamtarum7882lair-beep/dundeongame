// File: src/ui/stone/gpu.js
// 石の迷宮の見た目：GPU で描く壁と、階段
//   drawWallPersp と同じ絵を、GPU にためる面として出す。影（乗算）は、面の色に影の色を掛けて表す（2D の乗算と同じ色になる）。
//   面の光（上ほど明るい）は、面を高さで 3 段に分けて、角ごとの色で。角の暗いすじ（幅 3）は、面を横に分けて
import { SHADE_RGB, drawCandelabra } from './light.js';
import { cached, solidAt, sunkAt, RISE, rgb, overWater } from '../dungeon3d.js';
import { canMake } from '../../core/util.js';
import { glSceneActive, glQuad } from '../glScene.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { floorAlong, levelH } from '../../dungeon/levels.js';
import { shelfFaceTile, shelfCapTile } from './persp.js';
import { faceTile, FACE_VARIANTS, capTile, CAP_VARIANTS, paintCapEdge, torchAt } from './walls.js';
import { tileHash } from '../mapRealism.js';

export const SHADE01 = (k) => { const m = (c) => (255 - (255 - c) * Math.max(0, Math.min(1, k))) / 255; return [m(SHADE_RGB[0]), m(SHADE_RGB[1]), m(SHADE_RGB[2])]; };
export const mulC = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
export const LIGHT_STOPS = [[0, 0], [0.55, 0.12], [0.88, 0.32], [1, 0.55]];
const SCONCE_LV = 12;
/** 燭台の絵（炎のゆらぎを SCONCE_LV 段に。body：金具と炎・glow：足し合わせる光）。2 倍の細かさで、64×64（論理） */
function sconceSprite(lv, part) {
  const f = 0.8 + (0.4 * lv) / (SCONCE_LV - 1);
  return cached(`sconceGL:${part}:${lv}`, 128, 128, (g) => {
    g.scale(2, 2);
    const cx = 32, cy = 32;
    if (part === 'fancy') { drawCandelabra(g, cx, cy, Math.asin(Math.max(-1, Math.min(1, (f - 1) / 0.14))) / 9, 0); return; }   // 三本の枝の燭台（屋敷・娼館）：光もいっしょに
    if (part === 'glow') {
      const glow = g.createRadialGradient(cx, cy, 1, cx, cy, 22 * f);
      glow.addColorStop(0, 'rgba(255,150,210,0.55)');
      glow.addColorStop(1, 'rgba(255,120,190,0)');
      g.fillStyle = glow;
      g.fillRect(cx - 24, cy - 24, 48, 48);
      return;
    }
    g.fillStyle = '#2a2030';
    g.fillRect(cx - 5, cy + 6, 10, 3);
    g.fillRect(cx - 1, cy + 9, 2, 6);
    g.fillStyle = '#c9a25f';
    g.fillRect(cx - 4, cy + 4, 8, 3);
    g.fillStyle = '#ffe6a8';
    g.fillRect(cx - 4, cy + 4, 8, 1);
    const h = 9 * f;
    g.fillStyle = '#ff5fae';
    g.beginPath(); g.moveTo(cx, cy - h); g.quadraticCurveTo(cx + 5, cy - 1, cx, cy + 4); g.quadraticCurveTo(cx - 5, cy - 1, cx, cy - h); g.fill();
    g.fillStyle = '#ffd6ec';
    g.beginPath(); g.moveTo(cx, cy - h * 0.55); g.quadraticCurveTo(cx + 2.5, cy, cx, cy + 3); g.quadraticCurveTo(cx - 2.5, cy, cx, cy - h * 0.55); g.fill();
  });
}

/**
 * GPU で壁を描く（glScene が使えるときだけ。描けたら true）。引数は drawWallPersp と同じ
 *   topAt(x, y)（2026-12-28）：となりの壁の上面の高さ。自分より低ければ（本棚・天井の高い広間のとなりのふつうの壁）、その上に見える面も描く。
 *     前は「となりも壁だから」と描かず、上面だけが宙に浮いて、奥が見えていた
 */
export function drawWallGL(map, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, shelf = false, WH = 110, faceImg: faceOver = null, capImg: capOver = null, torch = true, trim = null, topAt = null, whole = false, cut = 1, rim = null } = {}) {
  if (!canMake() || !glSceneActive()) return false;
  const x0 = x * T - cam.x;
  const x1 = x0 + T;
  const y0 = y * T - cam.y;
  const y1 = y0 + T;
  const face = (map.openAt ? map.openAt(x, y + 1) : map.tileAt(x, y + 1) !== TILE.WALL) || overWater(map, x, y + 1) || (sunkAt(map, x, y + 1) && !sunkAt(map, x, y));
  const up = !sunkAt(map, x, y);   // 地上の壁：となりが地下の物なら、床が開いているのと同じ
  const westOpen = !solidAt(map, x - 1, y) || (up && sunkAt(map, x - 1, y));
  const eastOpen = !solidAt(map, x + 1, y) || (up && sunkAt(map, x + 1, y));
  const lowOf = (dx, dy, open) => { const h = open || !topAt ? WH : topAt(x + dx, y + dy); return h < WH - 1 ? h : null; };
  const lowW = lowOf(-1, 0, westOpen), lowE = lowOf(1, 0, eastOpen), lowS = lowOf(0, 1, face);
  const showW = (westOpen || lowW != null) && P.tx < x0;
  const showE = (eastOpen || lowE != null) && P.tx > x1;
  const tall = Math.max(1, Math.round(WH / RISE));
  const faceImg = faceOver ?? (shelf ? shelfFaceTile(T, x, y) : faceTile(T, Math.floor(tileHash(x, y, 22) * FACE_VARIANTS), tall));
  const reps = (faceOver || shelf) && !whole ? tall : 1;   // 石積みは、壁の高さぶんの 1 枚。壁紙・本棚は、段の数だけ重ねる
  const fw = faceImg.width;
  const fh = faceImg.height * reps * cut;   // whole：差しかえた絵も、高さぶんの 1 枚・cut：床へ沈む途中（上から、その割合だけ見える）。女の子の蜜室（2026-12-30）
  const dimC = dim ? SHADE01(0.55) : [1, 1, 1];
  const col = (c) => [c[0], c[1], c[2], alpha];
  const G = (wx, wy, h) => P.ground(wx, wy, h);
  // 横の面
  const side = (sx, shade, [bn, bs]) => {
    const c = col(mulC(SHADE01(shade), dimC));
    const n = bn === bs ? 1 : 6;   // 段のわき：坂に沿って、細かく分ける
    for (let k = 0; k < n; k++) {
      const u0 = k / n, u1 = (k + 1) / n, base = Math.min(bn + (bs - bn) * u0, bn + (bs - bn) * u1), ya = y0 + T * u0, yb = y0 + T * u1;
      glQuad(faceImg, G(sx, ya, WH), G(sx, yb, WH), G(sx, yb, base), G(sx, ya, base), fw * u0, 0, fw * u1, fh * (1 - base / WH), c);
    }
  };
  // となりが高い床（回廊・高台）なら、その床の高さから上だけ（2026-12-28。前は、床の下の分まで床の上に重なって、のこぎりの歯のように見えた）。段なら、坂のとおり（段の下の側で、壁とのあいだに床が見えていた）
  const floorH = (dx) => (map.height || map.deco?.[y * map.w + x + dx] === DECO.BALCONY ? floorAlong(map, x + dx, y).map((v) => Math.min(WH - 8, v * levelH(map, null))) : [0, 0]);
  if (showW) side(x0, 0.4, lowW != null ? [lowW, lowW] : floorH(-1));
  if (showE) side(x1, 0.35, lowE != null ? [lowE, lowE] : floorH(1));
  // 上面
  const capImg = capOver ?? (shelf ? shelfCapTile(T, x, y) : capTile(T, Math.floor(tileHash(x, y, 21) * CAP_VARIANTS)));
  const cA = G(x0, y0, WH), cB = G(x1, y0, WH), cC = G(x1, y1, WH), cD = G(x0, y1, WH);
  glQuad(capImg, cA, cB, cC, cD, 0, 0, capImg.width, capImg.height, col(dimC));
  {
    const deep = (dx, dy) => { const xx = x + dx; const yy = y + dy; return xx < 0 || yy < 0 || xx >= map.w || yy >= map.h || (map.tileAt(xx, yy) === TILE.WALL && !map.edge[yy * map.w + xx]); };
    const m = (!solidAt(map, x, y - 1) ? 1 : 0) | (westOpen ? 2 : 0) | (eastOpen ? 4 : 0) | (deep(0, -1) ? 8 : 0) | (deep(-1, 0) ? 16 : 0) | (deep(1, 0) ? 32 : 0) | (!face && deep(0, 1) ? 64 : 0) | (shelf ? 128 : 0);
    if (m & 127) glQuad(cached(`capEdge:${T}:${m}`, T, T, (cg) => paintCapEdge(cg, m, T)), cA, cB, cC, cD, 0, 0, T, T, col(dimC));
  }
  if (lowS != null) {
    const a = col(dimC), b = col(mulC(SHADE01(0.25), dimC));
    glQuad(faceImg, G(x0, y1, WH), G(x1, y1, WH), G(x1, y1, lowS), G(x0, y1, lowS), 0, 0, fw, fh * (1 - lowS / WH), [a, a, b, b]);
  }
  if (face) {
    // 横の分け目：角の暗いすじ（幅 3。ワールドの量）
    const edgeK = SHADE01(0.7);
    const inner = (dx) => (map.openAt ? !map.openAt(x + dx, y + 1) : map.tileAt(x + dx, y + 1) === TILE.WALL);   // 部屋の隅：となりの壁が手前へ出ている所だけ（2026-12-29。前は、低い置き物・柱のとなりにも黒いすじが立ち、壁の継ぎ目が空いて見えた）
    const wEdge = westOpen || inner(-1);
    const eEdge = eastOpen || inner(1);
    const xs = [[x0, x0 + 3, wEdge], [x0 + 3, x1 - 3, false], [x1 - 3, x1, eEdge]];
    for (let b = 0; b < LIGHT_STOPS.length - 1; b++) {
      const [t0, k0] = LIGHT_STOPS[b];
      const [t1, k1] = LIGHT_STOPS[b + 1];
      const h0 = WH * (1 - t0), h1 = WH * (1 - t1);
      const v0 = fh * t0, v1 = fh * t1;
      const l0 = mulC(SHADE01(k0), dimC), l1 = mulC(SHADE01(k1), dimC);
      for (const [a, bx, edge] of xs) {
        const u0 = ((a - x0) / T) * fw, u1 = ((bx - x0) / T) * fw;
        const e = edge ? edgeK : [1, 1, 1];
        const top = col(mulC(l0, e)), bot = col(mulC(l1, e));
        glQuad(faceImg, G(a, y1, h0), G(bx, y1, h0), G(bx, y1, h1), G(a, y1, h1), u0, v0, u1, v1, [top, top, bot, bot]);
      }
    }
    const tl = G(x0, y1, WH), tr = G(x1, y1, WH);
    // 上のふちの光（faceLight の白いすじ）
    const hl = [1, 0.882, 0.961, 0.10 * alpha];
    glQuad(null, tl, tr, G(x1, y1, WH - 4), G(x0, y1, WH - 4), 0, 0, 0, 0, hl);
    // 天板の手前のふち（画面にまっすぐな帯）
    const rimC = rim ? [1, 3, 5].map((k) => parseInt(rim.slice(k, k + 2), 16) / 255) : shelf ? [0x8a / 255, 0x5a / 255, 0x38 / 255] : [0x8f / 255, 0x7c / 255, 0xc4 / 255];
    const s = tl.s;
    glQuad(null, { x: tl.x, y: tl.y - 2 * s }, { x: tr.x, y: tl.y - 2 * s }, { x: tr.x, y: tl.y + s }, { x: tl.x, y: tl.y + s }, 0, 0, 0, 0, col(mulC(rimC, dimC)));
    trim?.();   // 壁の出っぱり（2026-12-27）：燭台は、その前にかかる
    if (!shelf && torch && torchAt(map, x, y)) glSconce(G(x0 + T / 2, y1, Math.min(WH * 0.62, 112)), time, x * 31 + y, faceOver != null, col(dimC));
  } else trim?.();
  return true;
}

/** GPU で燭台（fp：画面の点 persp.ground。fancy：三本の枝。c：色） */
export function glSconce(fp, time, seed, fancy, c) {
  const f = 1 + 0.12 * Math.sin(time * 9 + seed) + 0.08 * Math.sin(time * 15.3 + seed * 2);
  const lv = Math.max(0, Math.min(SCONCE_LV - 1, Math.round(((f - 0.8) / 0.4) * (SCONCE_LV - 1))));
  const r = 32 * fp.s;
  const q = [{ x: fp.x - r, y: fp.y - r }, { x: fp.x + r, y: fp.y - r }, { x: fp.x + r, y: fp.y + r }, { x: fp.x - r, y: fp.y + r }];
  if (fancy) { glQuad(sconceSprite(lv, 'fancy'), ...q, 0, 0, 128, 128, c); return; }
  glQuad(sconceSprite(lv, 'body'), ...q, 0, 0, 128, 128, c);
  glQuad(sconceSprite(lv, 'glow'), ...q, 0, 0, 128, 128, c, 'add');
}

/**
 * 遠近の下り階段（出口。2026-12-15）：床に開いた口から、奥へ石の段が下りていく。
 *   前は床に平らな絵で、遠近の画面では床の模様に見えた。口の四角で切りぬき、その中に
 *   奥の壁・横の壁・段（深いほど暗い）と、下から昇る桃色の光。口のまわりは縁石。
 *   x0, y0：マスの左上（カメラを引いた座標）
 */
/** 下り階段の口の色（石の地下迷宮・草原の土と木） */
export const STAIRWELL_PAL = {
  stone: { rim: '#4c3f68', wallW: '#3a2d54', wallE: '#30254a', wallN: '#2a2040', riser: [70, 52, 98], tread: [150, 128, 190], capTop: '#8a78b4', capFront: '#4e3f70', capSide: '#3e3160', postTop: '#a898d0', postFront: '#5a4a80', postSide: '#45386a', lip: '#6d5c96' },
  city: { rim: '#3c3850', wallW: '#4a4560', wallE: '#3e3a54', wallN: '#34304a', riser: [84, 78, 104], tread: [150, 146, 172], capTop: '#5a5670', capFront: '#2c2a3a', capSide: '#24222e', postTop: '#ff7ac0', postFront: '#3a2a44', postSide: '#2e2238', lip: '#c8b850' },   // 地下へ下りる口（地下鉄の入り口のような）。段鼻は黄色の滑り止め
  mansion: { rim: '#5a2a3a', wallW: '#4a2232', wallE: '#3e1c2a', wallN: '#341622', riser: [120, 40, 64], tread: [214, 120, 150], capTop: '#f2dce6', capFront: '#a8788e', capSide: '#8a5a70', postTop: '#f0c860', postFront: '#a8803a', postSide: '#806028', lip: '#e8c060' },   // 屋敷：深紅の絨毯の段・白い大理石の手すり・金の親柱
  meadow: { rim: '#5a4024', wallW: '#4a321e', wallE: '#3e2a18', wallN: '#34230f', riser: [92, 62, 36], tread: [168, 128, 84], capTop: '#a07448', capFront: '#5e3e22', capSide: '#4a3019', postTop: '#b8885a', postFront: '#6a4626', postSide: '#52361c', lip: '#8a6038' },
};

export function drawStairwellPersp(g, P, x0, y0, T, time = 0, { dim = false, seed = 0, pal = null } = {}) {
  const C = { ...STAIRWELL_PAL.stone, ...(pal ?? {}) };
  const G = (x, y, h = 0) => P.ground(x, y, h);
  const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); g.closePath(); g.fill(); };
  const m = 7;                       // 縁石の幅
  const ax = x0 + m, bx = x0 + T - m, ay = y0 + m, by = y0 + T - m;
  const D = 150;                     // 穴の深さ（奥の段の下は闇）
  const N = 7;
  g.save();
  // 縁石：口のまわりの敷石（少し明るい・角に目地）
  poly([G(x0, y0), G(x0 + T, y0), G(x0 + T, y0 + T), G(x0, y0 + T)], C.rim);
  for (const [p, q] of [[[x0, y0], [x0 + T, y0]], [[x0, y0 + T * 0.5], [ax, y0 + T * 0.5]], [[bx, y0 + T * 0.5], [x0 + T, y0 + T * 0.5]], [[x0 + T * 0.5, y0], [x0 + T * 0.5, ay]]]) {
    const a = G(p[0], p[1]); const b = G(q[0], q[1]);
    g.strokeStyle = 'rgba(20,10,34,0.55)'; g.lineWidth = Math.max(1, a.s);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  // 口の中だけに描く
  g.save();
  g.beginPath();
  { const c = [G(ax, ay), G(bx, ay), G(bx, by), G(ax, by)]; g.moveTo(c[0].x, c[0].y); for (const q of c.slice(1)) g.lineTo(q.x, q.y); g.closePath(); }
  g.clip();
  // 奥の闇
  poly([G(ax, ay, 0), G(bx, ay, 0), G(bx, by, -D), G(ax, by, -D)], '#0c0614');
  // 横の壁（内側の面）：カメラから見える側だけ。石積みの目地
  const sideWall = (wx, face) => {
    poly([G(wx, ay, 0), G(wx, by, 0), G(wx, by, -D), G(wx, ay, -D)], face);
    g.strokeStyle = 'rgba(10,4,20,0.5)'; g.lineWidth = 1;
    for (let r = 1; r < 6; r++) { const hh = -r * 24; const p = G(wx, ay, hh); const q = G(wx, by, hh); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
    // 深いほど闇に沈む
    const t = G(wx, ay, 0); const u = G(wx, ay, -D);
    const gr = g.createLinearGradient(0, t.y, 0, u.y);
    gr.addColorStop(0, 'rgba(8,2,16,0)'); gr.addColorStop(1, 'rgba(8,2,16,0.85)');
    poly([G(wx, ay, 0), G(wx, by, 0), G(wx, by, -D), G(wx, ay, -D)], gr);
  };
  if (P.tx > ax + 2) sideWall(ax, C.wallW);
  if (P.tx < bx - 2) sideWall(bx, C.wallE);
  // 奥の壁（こちらを向く面）
  {
    const pts = [G(ax, ay, 0), G(bx, ay, 0), G(bx, ay, -D), G(ax, ay, -D)];
    poly(pts, C.wallN);
    g.strokeStyle = 'rgba(10,4,20,0.55)'; g.lineWidth = 1;
    for (let r = 1; r < 6; r++) { const p = G(ax, ay, -r * 22); const q = G(bx, ay, -r * 22); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); }
  }
  // 段：奥（口のふちのすぐ下）から手前へ下りていく。蹴上げがこちらを向く（手前の深い段は、手前のふちに隠れる）
  const step = (by - ay) / N;
  const rise = step * 1.05;
  for (let k = 0; k < N; k++) {
    const h = -(k + 1) * rise;
    const ty0 = ay + k * step;
    const ty1 = ty0 + step;
    const kk = k / (N - 1);
    // 蹴上げ（奥の段との段差。こちらを向く面）
    poly([G(ax, ty0, h + rise), G(bx, ty0, h + rise), G(bx, ty0, h), G(ax, ty0, h)], rgb(...C.riser, -44 * kk));
    // 踏み面
    poly([G(ax, ty0, h), G(bx, ty0, h), G(bx, ty1, h), G(ax, ty1, h)], rgb(...C.tread.map((v) => v * 0.7), -86 * kk));   // 2026-12-31：床より暗く（前は、踏み板が床の 2 倍も明るく、小さな椅子に見えた）
    // 段の鼻の光・すり減った真ん中
    const a = G(ax, ty0, h + rise); const b = G(bx, ty0, h + rise);
    g.fillStyle = `rgba(240,220,255,${(0.7 * (1 - kk * 0.7)).toFixed(3)})`;
    g.fillRect(a.x, a.y, b.x - a.x, Math.max(1, 1.4 * a.s));
    const m0 = ax + (bx - ax) * 0.3, m1 = ax + (bx - ax) * 0.7;
    poly([G(m0, ty0, h), G(m1, ty0, h), G(m1, ty1, h), G(m0, ty1, h)], `rgba(0,0,0,${(0.08 + 0.05 * tileHash(seed, k, 1601)).toFixed(3)})`);
  }
  // 段の下の闇：手前ほど深く沈む
  {
    const t = G(ax, ay, 0); const u = G(ax, by, -N * rise);
    const gr = g.createLinearGradient(0, t.y, 0, u.y);
    gr.addColorStop(0, 'rgba(8,2,16,0)'); gr.addColorStop(1, 'rgba(8,2,16,0.75)');
    poly([G(ax, ay, 0), G(bx, ay, 0), G(bx, by, -N * rise), G(ax, by, -N * rise)], gr);
  }
  // 下から昇る桃色の光（脈打つ）
  {
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.1 + seed);
    const c = G((ax + bx) / 2, ay + (by - ay) * 0.45, -D * 0.35);
    const r = (bx - ax) * c.s * 1.35;
    const gr = g.createRadialGradient(c.x, c.y, 1, c.x, c.y, r);
    gr.addColorStop(0, `rgba(255,120,190,${(0.55 + 0.18 * pulse).toFixed(3)})`);
    gr.addColorStop(0.5, `rgba(220,80,160,${(0.16 + 0.06 * pulse).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(160,40,120,0)');
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = gr;
    g.fillRect(c.x - r, c.y - r * 1.6, r * 2, r * 2.6);
    g.globalCompositeOperation = 'source-over';
  }
  g.restore();
  // 口のふち：奥のふちは光り、手前のふちは厚い石の段鼻
  {
    const a = G(ax, ay); const b = G(bx, ay);
    g.fillStyle = 'rgba(230,200,255,0.35)';
    g.fillRect(a.x, a.y - Math.max(1, a.s), b.x - a.x, Math.max(1, 1.5 * a.s));
    const c = G(ax, by); const d = G(bx, by);
    g.fillStyle = C.lip;
    g.fillRect(c.x, c.y - 2 * c.s, d.x - c.x, Math.max(1, 2 * c.s));
    g.fillStyle = 'rgba(255,170,220,0.28)';
    g.fillRect(c.x, c.y, d.x - c.x, Math.max(1, 1.5 * c.s));
  }
  // 低い石の囲い（西・東・奥。手前は入り口）：角に柱、上に笠石
  {
    const H = 11, Hp = 19, t = 5;
    const box = (x0b, y0b, x1b, y1b, hh, top, front, side) => {
      if (P.tx > x1b) poly([G(x1b, y0b, hh), G(x1b, y1b, hh), G(x1b, y1b, 0), G(x1b, y0b, 0)], side);
      if (P.tx < x0b) poly([G(x0b, y0b, hh), G(x0b, y1b, hh), G(x0b, y1b, 0), G(x0b, y0b, 0)], side);
      poly([G(x0b, y1b, hh), G(x1b, y1b, hh), G(x1b, y1b, 0), G(x0b, y1b, 0)], front);
      poly([G(x0b, y0b, hh), G(x1b, y0b, hh), G(x1b, y1b, hh), G(x0b, y1b, hh)], top);
    };
    box(ax - t, ay - t, bx + t, ay, H, C.capTop, C.capFront, C.capSide);            // 奥
    box(ax - t, ay, ax, by, H, C.capTop, C.capFront, C.capSide);                    // 西
    box(bx, ay, bx + t, by, H, C.capTop, C.capFront, C.capSide);                    // 東
    for (const [px, py] of [[ax - t - 1, ay - t - 1], [bx - 1, ay - t - 1], [ax - t - 1, by - t], [bx - 1, by - t]]) box(px, py, px + t + 2, py + t + 1, Hp, C.postTop, C.postFront, C.postSide);
    // 手前の柱の上に、小さな桃色の灯
    const fl = 0.9 + 0.1 * Math.sin(time * 1.7 + seed);   // 点滅に見えないように、ゆっくり、少しだけ（2026-12-31）
    for (const px of [ax - t / 2, bx + t / 2]) {
      const q = G(px, by - t / 2, Hp + 4);
      const r = 9 * q.s;
      const gr = g.createRadialGradient(q.x, q.y, 0.5, q.x, q.y, r * 2.4);
      gr.addColorStop(0, `rgba(255,220,240,${(0.9 * fl).toFixed(3)})`); gr.addColorStop(0.3, `rgba(255,120,200,${(0.45 * fl).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,90,180,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(q.x - r * 2.4, q.y - r * 2.4, r * 4.8, r * 4.8); g.globalCompositeOperation = 'source-over';
    }
  }
  // 口から立ちのぼる淡い靄と、小さなハート・光の中のほこり
  {
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const ph = (time * 0.12 + tileHash(seed, i, 1611)) % 1;
      const p = G(ax + (bx - ax) * (0.15 + 0.7 * tileHash(seed, i, 1613)) + Math.sin(time * 0.6 + i * 2) * 4, ay + (by - ay) * (0.2 + 0.6 * tileHash(i, seed, 1615)), -20 + ph * 74);
      g.fillStyle = `rgba(255,214,236,${(0.6 * Math.sin(ph * Math.PI)).toFixed(3)})`;
      g.fillRect(p.x - 0.8 * p.s, p.y - 0.8 * p.s, 1.6 * p.s, 1.6 * p.s);
    }
    for (let i = 0; i < 3; i++) {
      const ph = (time * 0.35 + i / 3 + tileHash(seed, i, 1607)) % 1;
      const p = G(ax + (bx - ax) * (0.25 + 0.5 * tileHash(seed, i, 1609)), ay + (by - ay) * 0.5, ph * 70);
      const al = Math.sin(ph * Math.PI) * 0.5;
      const s = 3.2 * p.s;
      g.fillStyle = `rgba(255,150,210,${al.toFixed(3)})`;
      g.beginPath();
      g.moveTo(p.x, p.y + s * 0.9);
      g.bezierCurveTo(p.x - s * 1.4, p.y - s * 0.1, p.x - s * 0.6, p.y - s * 1.2, p.x, p.y - s * 0.4);
      g.bezierCurveTo(p.x + s * 0.6, p.y - s * 1.2, p.x + s * 1.4, p.y - s * 0.1, p.x, p.y + s * 0.9);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }
  if (dim) poly([G(x0, y0), G(x0 + T, y0), G(x0 + T, y0 + T), G(x0, y0 + T)], 'rgba(0,0,0,0.5)');
  g.restore();
}

/**
 * 遠近の上り階段（淫魔城の出口。2026-12-15）：前は床に平らな絵。奥へ上がる深紅の絨毯の段と、
 *   いちばん上に金のアーチ（中は桃色の光の帳。上の階へ続く）。x0, y0：マスの左上（カメラを引いた座標）
 */
export function drawStairsUpPersp(g, P, x0, y0, T, time = 0, { dim = false, seed = 0, base = 0 } = {}) {
  const G = (x, y, h = 0) => P.ground(x, y, h + base);
  const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); g.closePath(); g.fill(); };
  const m = 6;
  const ax = x0 + m, bx = x0 + T - m, ay = y0 + 4, by = y0 + T - 2;
  const N = 5;
  const step = (by - ay) / N;
  const rise = 9;
  g.save();
  // 床に落ちる影
  poly([G(ax - 2, ay), G(bx + 4, ay), G(bx + 8, by + 3), G(ax + 2, by + 3)], 'rgba(10,0,8,0.3)');
  // 段：奥（高い）から手前へ。箱を重ねる（手前の箱が、奥の箱の下を隠す）
  for (let k = N - 1; k >= 0; k--) {
    const h = (k + 1) * rise;
    const ya = by - (k + 1) * step;
    const yb = by - k * step;
    if (P.tx < ax) poly([G(ax, ya, h), G(ax, yb, h), G(ax, yb, 0), G(ax, ya, 0)], '#4a1024');
    if (P.tx > bx) poly([G(bx, ya, h), G(bx, yb, h), G(bx, yb, 0), G(bx, ya, 0)], '#4a1024');
    poly([G(ax, yb, h), G(bx, yb, h), G(bx, yb, 0), G(ax, yb, 0)], '#7a1838');                 // 蹴上げ
    poly([G(ax, ya, h), G(bx, ya, h), G(bx, yb, h), G(ax, yb, h)], '#c0305a');                 // 踏み面（絨毯）
    poly([G(ax + 4, ya, h), G(bx - 4, ya, h), G(bx - 4, yb, h), G(ax + 4, yb, h)], 'rgba(255,120,170,0.18)');
    const a = G(ax, yb, h); const b = G(bx, yb, h);
    g.fillStyle = '#ffd36b';                                                                       // 金の段鼻
    g.fillRect(a.x, a.y - Math.max(1, a.s), b.x - a.x, Math.max(1, 1.6 * a.s));
    // 絨毯押さえの金の棒
    const c = G(ax + 3, yb, h + 0.5); const d = G(bx - 3, yb, h + 0.5);
    g.fillStyle = 'rgba(255,220,140,0.7)';
    g.fillRect(c.x, c.y, d.x - c.x, Math.max(1, a.s));
  }
  // いちばん上の金のアーチと、光の帳
  {
    const top = N * rise;
    const H = 132;
    const pw = 5;
    const yA = ay + 2;
    const veil = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const wx = ax + pw + (bx - ax - 2 * pw) * t;
      const hh = top + H - 18 + Math.sin(Math.PI * t) * 18;
      veil.push(G(wx, yA, hh));
    }
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.8 + seed);
    const lo = [G(bx - pw, yA, top), G(ax + pw, yA, top)];
    const gTop = veil[Math.floor(n / 2)];
    const gr = g.createLinearGradient(0, gTop.y, 0, lo[0].y);
    gr.addColorStop(0, `rgba(255,190,225,${(0.55 + 0.15 * pulse).toFixed(3)})`);
    gr.addColorStop(0.6, `rgba(255,110,180,${(0.35 + 0.1 * pulse).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(255,90,170,0.12)');
    g.globalCompositeOperation = 'lighter';
    poly([...veil, ...lo], gr);
    // 昇っていく小さなハート
    for (let i = 0; i < 3; i++) {
      const ph = (time * 0.4 + i / 3 + tileHash(seed, i, 1701)) % 1;
      const p = G(ax + (bx - ax) * (0.3 + 0.4 * tileHash(seed, i, 1703)), yA, top + 10 + ph * (H - 30));
      const s = 3 * p.s;
      g.fillStyle = `rgba(255,220,240,${(Math.sin(ph * Math.PI) * 0.8).toFixed(3)})`;
      g.beginPath();
      g.moveTo(p.x, p.y + s * 0.9);
      g.bezierCurveTo(p.x - s * 1.4, p.y - s * 0.1, p.x - s * 0.6, p.y - s * 1.2, p.x, p.y - s * 0.4);
      g.bezierCurveTo(p.x + s * 0.6, p.y - s * 1.2, p.x + s * 1.4, p.y - s * 0.1, p.x, p.y + s * 0.9);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    // 柱（金）とアーチの縁
    for (const px of [ax, bx - pw]) {
      poly([G(px, yA, top + H - 18), G(px + pw, yA, top + H - 18), G(px + pw, yA, top), G(px, yA, top)], '#c9a24a');
      poly([G(px + 1, yA, top + H - 18), G(px + 2.2, yA, top + H - 18), G(px + 2.2, yA, top), G(px + 1, yA, top)], 'rgba(255,240,190,0.7)');
    }
    g.strokeStyle = '#ffd36b';
    g.lineWidth = Math.max(1.5, 4 * gTop.s);
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = G(ax + (bx - ax) * t, yA, top + H - 18 + Math.sin(Math.PI * t) * 22);
      if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
    }
    g.stroke();
    // かなめ石のハート
    const k = G((ax + bx) / 2, yA, top + H + 6);
    const s = 5 * k.s;
    g.fillStyle = '#ff4f9a';
    g.beginPath();
    g.moveTo(k.x, k.y + s * 0.9);
    g.bezierCurveTo(k.x - s * 1.4, k.y - s * 0.1, k.x - s * 0.6, k.y - s * 1.2, k.x, k.y - s * 0.4);
    g.bezierCurveTo(k.x + s * 0.6, k.y - s * 1.2, k.x + s * 1.4, k.y - s * 0.1, k.x, k.y + s * 0.9);
    g.fill();
  }
  if (dim) poly([G(x0, y0, 0), G(x0 + T, y0, 0), G(x0 + T, y0 + T, 0), G(x0, y0 + T, 0)], 'rgba(0,0,0,0.45)');
  g.restore();
}
