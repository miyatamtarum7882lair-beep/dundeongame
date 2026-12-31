// File: src/ui/stone/persp.js
// 石の迷宮の見た目：遠近で描く壁・鉄格子・手すり
//   P：persp（カメラ）。座標は寄っていない画面の座標（ワールド − カメラ）。cam：{ x, y }（カメラ）
//   壁は、高さ WH の箱：上面（天板）・手前の面（南）・横の面（カメラの側に向いているときだけ）
import { cached, RISE, solidAt, sunkAt, overWater } from '../dungeon3d.js';
import { tileHash } from '../mapRealism.js';
import { drawShelfFace, faceTile, FACE_VARIANTS, capTile, CAP_VARIANTS, paintCapEdge, torchAt } from './walls.js';
import { canMake } from '../../core/util.js';
import { poly, leaning } from '../drawKit.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { shadeQuad, drawFaceTrap, faceLightTrap, drawSconce } from './light.js';

const SL = 4;   // 遠近で貼るときの、細切れの数（ゆがみを小さく）

export function shelfCapTile(T, x, y) {
  return cached(`shelfcap:${T}:${x},${y}`, T, T, (g) => {
    g.fillStyle = '#4a2c1c';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#6b4128';
    g.fillRect(2, 2, T - 4, T - 4);
    g.fillStyle = 'rgba(255,220,180,0.12)';
    for (let i = 0; i < 4; i++) g.fillRect(4, 8 + i * 14, T - 8, 1);
    const cols = ['#c2446f', '#4f6fc2', '#7fae4f', '#d4a24f', '#9c5fc2', '#e8e0d0'];
    const nStack = 1 + Math.floor(tileHash(x, y, 301) * 2);
    for (let k = 0; k < nStack; k++) {
      const sx = 6 + Math.floor(tileHash(x, y, 310 + k) * (T - 30));
      const sy = 10 + Math.floor(tileHash(x, y, 320 + k) * (T - 30));
      const nb = 2 + Math.floor(tileHash(x, y, 330 + k) * 3);
      for (let b = 0; b < nb; b++) {
        g.fillStyle = cols[Math.floor(tileHash(x, y, 340 + k * 5 + b) * cols.length)];
        g.fillRect(sx + (b % 2), sy - b * 4, 18, 4);
        g.fillStyle = '#f3e6cf';
        g.fillRect(sx + (b % 2) + 1, sy - b * 4 + 1, 16, 1);
      }
    }
  });
}
export function shelfFaceTile(T, x, y) {
  return cached(`shelfface:${T}:${x},${y}`, T, RISE, (g) => drawShelfFace(g, x, y, 0, 0, T));
}

/** 平らな面（高さ h）を、細切れの平行四辺形で貼る：src の (0..T, 0..T) を、[x0, x0+T]×[y0, y0+T] へ */
//   2026-12-04：外形で切りぬいて貼る（perspective.flat。遠くの壁の上面のギザギザを無くした）
function paintFlat(g, P, src, x0, y0, T, h) {
  P.flat(g, src, 0, 0, T, T, x0, y0, x0 + T, y0 + T, h, SL);
}

/** 遠近の壁（WH：高さ。ワールドの量） */
//   faceImg / capImg（2026-12-02）：手前の面・上面の絵を差しかえる（大娼館の壁紙 など）
export function drawWallPersp(g, map, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, shelf = false, WH = 110, faceImg: faceOver = null, capImg = null, torch = true, whole = false, rim = null } = {}) {
  if (!canMake()) return;
  const x0 = x * T - cam.x;
  const x1 = x0 + T;
  const y0 = y * T - cam.y;
  const y1 = y0 + T;
  const face = (map.openAt ? map.openAt(x, y + 1) : map.tileAt(x, y + 1) !== TILE.WALL) || overWater(map, x, y + 1) || (sunkAt(map, x, y + 1) && !sunkAt(map, x, y));
  const up = !sunkAt(map, x, y);   // 地上の壁：となりが地下の物なら、床が開いているのと同じ
  const westOpen = !solidAt(map, x - 1, y) || (up && sunkAt(map, x - 1, y));
  const eastOpen = !solidAt(map, x + 1, y) || (up && sunkAt(map, x + 1, y));
  const showW = westOpen && P.tx < x0;
  const showE = eastOpen && P.tx > x1;
  const tall = Math.max(1, Math.round(WH / RISE));   // 壁の高さが、絵の何段ぶんか
  const faceImg = faceOver ?? (shelf ? shelfFaceTile(T, x, y) : faceTile(T, Math.floor(tileHash(x, y, 22) * FACE_VARIANTS), tall));
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  // 横の面（奥から手前へ、細切れ）。手前の面より暗い
  // 2026-12-03：壁が高くなったので、模様は縦に繰り返す（引き伸ばさない）。段の数
  const reps = (faceOver || shelf) && !whole ? tall : 1;   // 石積みは、壁の高さぶんの 1 枚（2026-12-27）
  const side = (sx, shade) => {
    P.side(g, faceImg, sx, y0, y1, WH, 0, { reps, n: SL, sw: whole ? faceImg.width : T, sh: faceImg.height });   // 2026-12-04：外形で切りぬいて（下の辺のギザギザを無くした）
    // 横の面の影：黒を重ねず、乗算で（壁の色を残したまま暗く）
    shadeQuad(g, [P.ground(sx, y0, WH), P.ground(sx, y1, WH), P.ground(sx, y1, 0), P.ground(sx, y0, 0)], shade);
  };
  if (showW) side(x0, 0.4);
  if (showE) side(x1, 0.35);
  // 上面（天板）
  paintFlat(g, P, capImg ?? (shelf ? shelfCapTile(T, x, y) : capTile(T, Math.floor(tileHash(x, y, 21) * CAP_VARIANTS))), x0, y0, T, WH);
  {
    const deep = (dx, dy) => { const xx = x + dx; const yy = y + dy; return xx < 0 || yy < 0 || xx >= map.w || yy >= map.h || (map.tileAt(xx, yy) === TILE.WALL && !map.edge[yy * map.w + xx]); };
    const m = (!solidAt(map, x, y - 1) ? 1 : 0) | (westOpen ? 2 : 0) | (eastOpen ? 4 : 0) | (deep(0, -1) ? 8 : 0) | (deep(-1, 0) ? 16 : 0) | (deep(1, 0) ? 32 : 0) | (!face && deep(0, 1) ? 64 : 0) | (shelf ? 128 : 0);
    if (m & 127) paintFlat(g, P, cached(`capEdge:${T}:${m}`, T, T, (cg) => paintCapEdge(cg, m, T)), x0, y0, T, WH);
  }
  // 手前の面（南。同じ奥行きなので、ただの四角）
  if (face) {
    const tl = P.ground(x0, y1, WH);
    const tr = P.ground(x1, y1, WH);
    const bl = P.ground(x0, y1, 0);
    const br = P.ground(x1, y1, 0);
    drawFaceTrap(g, faceImg, tl, tr, bl, br, reps);
    faceLightTrap(g, tl, tr, bl, br, tl.s);
    g.fillStyle = rim ?? (shelf ? '#8a5a38' : '#8f7cc4');
    g.fillRect(tl.x, tl.y - 2 * tl.s, tr.x - tl.x, 3 * tl.s);
    const ew = 3 * tl.s;
    const ewb = 3 * bl.s;
    const inner = (dx) => (map.openAt ? !map.openAt(x + dx, y + 1) : map.tileAt(x + dx, y + 1) === TILE.WALL);   // 部屋の隅だけ（ui/stone/gpu.js と同じ）
    if (westOpen || inner(-1)) shadeQuad(g, [tl, { x: tl.x + ew, y: tl.y }, { x: bl.x + ewb, y: bl.y }, bl], 0.7);
    if (eastOpen || inner(1)) shadeQuad(g, [{ x: tr.x - ew, y: tr.y }, tr, br, { x: br.x - ewb, y: br.y }], 0.7);
    if (!shelf && torch && torchAt(map, x, y)) {
      const f = P.ground(x0 + T / 2, y1, Math.min(WH * 0.62, 112));
      g.save();
      g.translate(f.x, f.y);
      g.scale(f.s, f.s);
      drawSconce(g, 0, 0, time, x * 31 + y, faceOver != null);
      g.restore();
    }
  }
  // 見えていない壁は暗く（2026-12-03：前は、手前の面が無い壁でも「手前の面のぶん」まで黒く塗っていて、
  //   すぐ前の壁に黒い縦の帯が出ていた。いまは、描いた面だけを、黒ではなく影の色で）
  if (dim) {
    const D = 0.55;
    shadeQuad(g, [P.ground(x0, y0, WH), P.ground(x1, y0, WH), P.ground(x1, y1, WH), P.ground(x0, y1, WH)], D);
    if (face) shadeQuad(g, [P.ground(x0, y1, WH), P.ground(x1, y1, WH), P.ground(x1, y1, 0), P.ground(x0, y1, 0)], D);
    if (showW) shadeQuad(g, [P.ground(x0, y0, WH), P.ground(x0, y1, WH), P.ground(x0, y1, 0), P.ground(x0, y0, 0)], D);
    if (showE) shadeQuad(g, [P.ground(x1, y0, WH), P.ground(x1, y1, WH), P.ground(x1, y1, 0), P.ground(x1, y0, 0)], D);
  }
  g.restore();
}

/** 遠近の鉄格子：タイルの中ほどの横一列に、鉄の棒が立つ */
export function drawBarsPersp(g, map, x, y, T, P, cam, { dim = false, base = 0, h = null } = {}) {
  if (base) { const P0 = P; P = { ...P0, ground: (wx, wy, hh = 0) => P0.ground(wx, wy, hh + base) }; }   // 地下室の格子（2026-12-02）
  // 2026-12-15：牢の鉄格子らしく、人より高く（前は腰の高さで、柵に見えた）。太い角の格子・上下と中ほどの横木・鋲・錆の筋・床の影
  const x0 = x * T - cam.x;
  const yb = y * T - cam.y + T * 0.72;
  const hb = h ?? T * 3.05;   // 約 195（主人公は約 170）。壁の低いステージは h で
  g.save();
  // 床に落ちる格子の影（奥へ、ななめに）
  {
    const a = P.ground(x0, yb, 0); const b = P.ground(x0 + T, yb, 0);
    const c = P.ground(x0 + T + 6, yb - T * 0.55, 0); const d = P.ground(x0 + 6, yb - T * 0.55, 0);
    g.fillStyle = 'rgba(8,2,14,0.22)';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill();
  }
  const rail = (h, w) => {
    const a = P.ground(x0, yb, h);
    const b = P.ground(x0 + T, yb, h);
    g.fillStyle = '#211c29';
    g.fillRect(a.x, a.y - w * a.s, b.x - a.x, w * a.s);
    g.fillStyle = '#7a7092';
    g.fillRect(a.x, a.y - w * a.s, b.x - a.x, Math.max(1, a.s * 1.2));
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(a.x, a.y, b.x - a.x, Math.max(1, a.s * 1.5));
    // 鋲
    g.fillStyle = '#a79cc0';
    for (let i = 0; i < 6; i++) { const q = P.ground(x0 + 4 + i * ((T - 8) / 5), yb, h - w / 2); g.fillRect(q.x - 1.2 * q.s, q.y - 1.2 * q.s, 2.4 * q.s, 2.4 * q.s); }
  };
  const n = 6;
  for (let i = 0; i < n; i++) {
    const bx = x0 + 4 + i * ((T - 8) / (n - 1)) - 3;
    const top = P.ground(bx, yb, hb);
    const bot = P.ground(bx, yb, 0);
    const w = 6 * bot.s;
    const gr = g.createLinearGradient(bot.x, 0, bot.x + w, 0);
    gr.addColorStop(0, '#2c2638');
    gr.addColorStop(0.3, '#b4aad0');
    gr.addColorStop(0.55, '#6c6286');
    gr.addColorStop(1, '#1a1622');
    // 錆の筋（格子ごとに決まった位置）：下ほど濃い
    const rh = tileHash(x * 7 + i, y, 1501);
    const ry0 = top.y + (bot.y - top.y) * (0.35 + 0.4 * rh);
    const rg = g.createLinearGradient(0, ry0, 0, bot.y);
    rg.addColorStop(0, 'rgba(150,70,50,0)');
    rg.addColorStop(1, 'rgba(150,70,50,0.55)');
    leaning(g, top, bot, () => {
      g.fillStyle = gr;
      g.fillRect(bot.x, top.y, w, bot.y - top.y);
      g.fillStyle = rg;
      g.fillRect(bot.x + w * 0.25, ry0, w * 0.5, bot.y - ry0);
    });
    // 根もとの台座（床に埋めた鉄）
    g.fillStyle = '#16121c';
    g.fillRect(bot.x - w * 0.3, bot.y - 4 * bot.s, w * 1.6, 4 * bot.s);
  }
  rail(hb, 8);
  rail(hb * 0.52, 6);
  rail(16, 7);
  if (dim) {
    poly(g, P.front(x0, x0 + T, yb, hb + 8), 'rgba(0,0,0,0.5)');
  }
  g.restore();
}

/** 遠近の手すり（石の欄干）。横に続く手すりと、縦に続く手すり */
export function drawRailPersp(g, map, x, y, T, P, cam, { dim = false, base = 0 } = {}) {
  const rail = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.RAIL;
  if (base) { const P0 = P; P = { ...P0, ground: (wx, wy, hh = 0) => P0.ground(wx, wy, hh + base) }; }   // 台の上（回廊の高さ）に立つ
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const h = T * 0.55;
  g.save();
  const post = (wx, wy) => {
    const top = P.ground(wx, wy, h);
    const bot = P.ground(wx, wy, 0);
    const w = 7 * bot.s;
    const gr = g.createLinearGradient(bot.x - w / 2, 0, bot.x + w / 2, 0);
    gr.addColorStop(0, '#d79bb8');
    gr.addColorStop(0.4, '#f6d2e2');
    gr.addColorStop(1, '#a8668a');
    leaning(g, top, bot, () => { g.fillStyle = gr; g.fillRect(bot.x - w / 2, top.y, w, bot.y - top.y); });
  };
  const coping = (ax, ay, bx, by) => {
    const a = P.ground(ax, ay, h);
    const b = P.ground(bx, by, h);
    g.strokeStyle = '#b77596';
    g.lineWidth = 8 * a.s;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    g.strokeStyle = '#f9dbe8';
    g.lineWidth = 2 * a.s;
    g.beginPath(); g.moveTo(a.x, a.y - 3 * a.s); g.lineTo(b.x, b.y - 3 * b.s); g.stroke();
  };
  if ((rail(0, -1) || rail(0, 1)) && !rail(-1, 0) && !rail(1, 0)) {
    const bal = (dx) => map.decoAt?.(x + dx, y) === DECO.BALCONY;
    const cx = x0 + T / 2 + (bal(-1) ? -1 : bal(1) ? 1 : 0) * T * 0.28;
    post(cx, y0 + T * 0.3);
    post(cx, y0 + T * 0.8);
    coping(cx, y0, cx, y0 + T);
  } else {
    const yb = y0 + T * 0.7;
    for (let i = 0; i < 4; i++) post(x0 + 4 + i * ((T - 8) / 3), yb);
    coping(x0, yb, x0 + T, yb);
  }
  if (dim) {
    poly(g, P.front(x0, x0 + T, y0 + T * 0.7, h + 5), 'rgba(0,0,0,0.45)');
  }
  g.restore();
}

/** 遠近の燭台の明かり（画面の座標で、足し合わせ）と昇る粒 */
export function drawTorchGlowPersp(g, map, xa, xb, ya, yb, T, P, cam, time, WH = 110, alphaOf = () => 1) {
  if (!canMake()) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let y = ya; y <= yb; y++) {
    for (let x = xa; x <= xb; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      const i = y * map.w + x;
      if (!map.explored[i] || !map.visible[i] || !torchAt(map, x, y)) continue;
      const al = alphaOf(x, y);   // 手前で溶けている壁・遠くの端の燭台は、光も弱く（2026-12-24）
      if (al <= 0.02) continue;
      g.globalAlpha = al;
      const seed = x * 31 + y;
      const f = 1 + 0.07 * Math.sin(time * 9 + seed) + 0.05 * Math.sin(time * 15.3 + seed * 2);
      const c = P.ground(x * T - cam.x + T / 2, (y + 1) * T - cam.y, Math.min(WH * 0.62, 112));   // 燭台と同じ高さ（2026-12-15：壁を高くしたので）
      const R = T * 1.8 * f * c.s;
      const gr = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, R);
      gr.addColorStop(0, 'rgba(255,150,205,0.18)');
      gr.addColorStop(1, 'rgba(255,150,205,0)');
      g.fillStyle = gr;
      g.fillRect(c.x - R, c.y - R, R * 2, R * 2);
      for (let k = 0; k < 4; k++) {
        const life = 3.2;
        const t = (time + tileHash(x, y, 900 + k) * life) % life;
        const u = t / life;
        const sx = c.x + ((tileHash(x, y, 910 + k) - 0.5) * T * 1.2 + Math.sin(time * 1.3 + k * 2) * 6) * c.s;
        const sy = c.y + (T * 0.5 - u * T * 1.6) * c.s;
        g.fillStyle = `rgba(255,190,225,${(Math.sin(u * Math.PI) * 0.55).toFixed(3)})`;
        g.fillRect(Math.round(sx), Math.round(sy), 2, 2);
      }
    }
  }
  g.restore();
}
