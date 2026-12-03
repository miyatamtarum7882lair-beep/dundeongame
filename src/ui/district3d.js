// File: src/ui/district3d.js
// ステージ 3（淫魔の繁華街）を、遠近の見下ろしで描く（2026-12-02。ui/perspective.js・dungeonView.drawPersp）。
//   床は、いままでの絵（districtView.drawDistrictFloor）を真上から裏の絵に描いて、遠近で貼る
//   外の街区（広場・裏通り・スラム）の壁：2 階建ての建物。正面は街区ごとの作り込んだ壁（districtWalls）を 2 段に重ね、上に屋上
//   中の街区（クラブ・酒場・カジノ）の壁：部屋の壁と、天井
//   家具（噴水・屋台・カウンター・ソファ・テーブル・樽・小屋・がらくた・がれき）：種類ごとの高さの箱。上面は、いままでの真上からの絵
//   まだ見ていない外の街区の奥は、建物の屋根が並ぶ（見たマスの近くだけ）
import { TILE, DECO } from '../dungeon/generate.js';
import { drawDistrictWall, drawDistrictCeiling, districtIndoor } from './districtView.js';
import { shadeQuad, faceLight, drawFaceTrap, faceLightTrap } from './dungeon3d.js';

const canMake = () => typeof document !== 'undefined';
const scratch = {};
/** 使い回しの小さな絵（T×T。slot ごとに 1 枚）に、マスの絵を描いて返す（すぐに貼ること。同じ slot で次に呼ぶと描きかわる） */
export function paintTile(T, x, y, fn, slot = 'a', h = T) {
  if (!scratch[slot]) scratch[slot] = document.createElement('canvas');
  const c = scratch[slot];
  if (c.width !== T || c.height !== h) { c.width = T; c.height = h; }
  const g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, T, h);
  g.setTransform(1, 0, 0, 1, -x * T, -y * T);
  fn(g);
  return c;
}

// 家具の高さ（マスに対する割合）と、手前の面の色
const FURN = {
  [DECO.FOUNTAIN]: { h: 0.32, face: '#8a7fa8' },
  [DECO.STALL]: { h: 0.95, face: '#5a3a2a' },
  [DECO.COUNTER]: { h: 0.62, face: '#6a3e22' },
  [DECO.SOFA]: { h: 0.42, face: '#8a1c5e' },
  [DECO.TTABLE]: { h: 0.5, face: '#5e3c22' },
  [DECO.CTABLE]: { h: 0.5, face: '#7a5c1c' },
  [DECO.BARREL]: { h: 0.72, face: '#6a4422' },
  [DECO.SHACK_WALL]: { h: 1.35, face: null },
  [DECO.JUNK]: { h: 0.45, face: '#4e4436' },
  [DECO.RUBBLE]: { h: 0.55, face: '#6e604f' }
};

/** 屋台の日よけの布（桃色と白のしま。奥ほど影） */
const awnCache = new Map();
function awning(T) {
  let c = awnCache.get(T);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = T;
  c.height = T;
  const g = c.getContext('2d');
  for (let k = 0; k < 4; k++) {
    g.fillStyle = k % 2 ? '#ffffff' : '#ff6fb5';
    g.fillRect((T * k) / 4, 0, T / 4 + 0.5, T);
  }
  const gr = g.createLinearGradient(0, 0, 0, T);
  gr.addColorStop(0, 'rgba(60,0,30,0.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0.1)');
  g.fillStyle = gr;
  g.fillRect(0, 0, T, T);
  awnCache.set(T, c);
  return c;
}

/** 建物を描くマスか（外の街区：壁か、マップの外。見たマスの近くだけ） */
export function buildingAt(map, x, y, terrain) {
  const inside = x >= 0 && y >= 0 && x < map.w && y < map.h;
  if (inside) {
    if (map.tiles[y * map.w + x] !== TILE.WALL) return false;
    if (FURN[map.deco[y * map.w + x]]) return false;
    if (map.explored[y * map.w + x]) return true;
  }
  if (districtIndoor(terrain)) return false;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const xx = x + dx;
    const yy = y + dy;
    if (xx >= 0 && yy >= 0 && xx < map.w && yy < map.h && map.explored[yy * map.w + xx] && map.tiles[yy * map.w + xx] !== TILE.WALL) return true;
  }
  return false;
}

/** 平らな面（高さ h）に、T×T の絵を細切れで貼る */
function paintFlat(g, P, src, x0, y0, T, h) {
  for (let k = 0; k < 4; k++) {
    const ya = y0 + (k * T) / 4;
    const yb = y0 + ((k + 1) * T) / 4;
    const p0 = P.ground(x0, ya, h);
    const p1 = P.ground(x0 + T, ya, h);
    const p2 = P.ground(x0, yb, h);
    P.quad(g, src, 0, (k * T) / 4, T, T / 4, p0, p1, { x: p2.x, y: p2.y + 0.6 });
  }
}

/** 箱（高さ H）：横の面（カメラ側）・上面（cap）・手前の面（face。高さ 1 段ぶんの絵を、stories 段に重ねる） */
//   baseW・baseE・baseS（2026-12-03）：その面の下の端の高さ（となりの台の上まで。ふつうは 0）
export function drawBox(g, P, x0, y0, T, H, { cap, face, faceColor, sideColor, sideImg = null, showW, showE, showS, stories = 1, inset = 0, baseW = 0, baseE = 0, baseS = 0, lit = false }) {
  const ax = x0 + inset;
  const bx = x0 + T - inset;
  const ay = y0 + inset;
  const by = y0 + T - inset;
  const side = (sx, b0 = 0) => {
    if (b0 >= H) return;
    const a = P.ground(sx, ay, H), b = P.ground(sx, by, H), c = P.ground(sx, by, b0), d = P.ground(sx, ay, b0);
    if (sideImg) {   // 2026-12-03：横の面も壁の絵で（黒い板にしない）。影は乗算で
      const n = Math.max(1, stories);
      const seg = (H - b0) / n;
      for (let r = 0; r < n; r++) for (let k = 0; k < 4; k++) {
        const ya = ay + ((by - ay) * k) / 4;
        const yb = ay + ((by - ay) * (k + 1)) / 4;
        const hT = H - r * seg;
        P.quad(g, sideImg, (sideImg.width * k) / 4, 0, sideImg.width / 4, sideImg.height, P.ground(sx, ya, hT), (({ x, y }) => ({ x: x + 0.6, y }))(P.ground(sx, yb, hT)), P.ground(sx, ya, hT - seg - 0.5));
      }
      shadeQuad(g, [a, b, c, d], sx === ax ? 0.72 : 0.62);
      return;
    }
    g.fillStyle = sideColor;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill();
  };
  if (showW && P.tx < ax) side(ax, baseW);
  if (showE && P.tx > bx) side(bx, baseE);
  if (cap) {
    if (inset) {
      for (let k = 0; k < 4; k++) {
        const ya = ay + ((by - ay) * k) / 4;
        const yb = ay + ((by - ay) * (k + 1)) / 4;
        P.quad(g, cap, 0, (T * k) / 4, T, T / 4, P.ground(ax, ya, H), P.ground(bx, ya, H), (({ x, y }) => ({ x, y: y + 0.6 }))(P.ground(ax, yb, H)));
      }
    } else paintFlat(g, P, cap, x0, y0, T, H);
  }
  if (showS && baseS < H) {
    const tl = P.ground(ax, by, H);
    const br = P.ground(bx, by, baseS);
    if (face) {
      // 台形で（2026-12-03：上ほど外へ広がる。四角だと、画面の右の壁の右に、床の黒が透けた）
      const tr = P.ground(bx, by, H);
      const bl = P.ground(ax, by, baseS);
      drawFaceTrap(g, face, tl, tr, bl, br, stories);
      if (lit) faceLightTrap(g, tl, tr, bl, br, tl.s);   // 上ほど明るく、足もとは陰る（2026-12-03）
    } else {
      const tr = P.ground(bx, by, H);
      const bl = P.ground(ax, by, baseS);
      g.fillStyle = faceColor;
      g.beginPath();
      g.moveTo(tl.x, tl.y);
      g.lineTo(tr.x, tr.y);
      g.lineTo(br.x, br.y);
      g.lineTo(bl.x, bl.y);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(tl.x, tl.y, br.x - tl.x, Math.max(1, 2 * tl.s));
      const ao = g.createLinearGradient(0, br.y - 8 * tl.s, 0, br.y);
      ao.addColorStop(0, 'rgba(0,0,0,0)');
      ao.addColorStop(1, 'rgba(0,0,0,0.45)');
      g.fillStyle = ao;
      g.fillRect(tl.x, br.y - 8 * tl.s, br.x - tl.x, 8 * tl.s);
    }
  }
}

/**
 * 繁華街の壁・家具 1 マス（遠近）。view：DungeonView（屋上・街の壁の絵を借りる）
 *   WH：建物の高さ（外は 2 段・中は 1 段半）
 */
export function drawDistrictPersp(view, g, map, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, terrain = null, WH = 128 } = {}) {
  if (!canMake()) return;
  const inside = x >= 0 && y >= 0 && x < map.w && y < map.h;
  const i = y * map.w + x;
  const deco = inside ? map.deco[i] : 0;
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const wallAt = (dx, dy) => {
    const xx = x + dx;
    const yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) return true;
    return map.tiles[yy * map.w + xx] === TILE.WALL && !FURN[map.deco[yy * map.w + xx]];
  };
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  const F = FURN[deco];
  if (F) {
    // 家具：真上からの絵を上面に、種類ごとの高さの箱
    const H = T * F.h;
    const sameAt = (dx, dy) => map.decoAt?.(x + dx, y + dy) === deco && map.tileAt(x + dx, y + dy) === TILE.WALL;
    if (deco === DECO.SHACK_WALL) {
      // 小屋の壁：トタン屋根の上面と、板の壁
      const face = paintTile(T, x, y, (gs) => drawDistrictWall(gs, T, x, y, deco, true, terrain, time), 'face');
      const capRoof = paintTile(T, x, y, (gs) => drawDistrictWall(gs, T, x, y, deco, false, terrain, time), 'cap');
      drawBox(g, P, x0, y0, T, H, { cap: capRoof, face, sideColor: '#3e3024', showW: !sameAt(-1, 0), showE: !sameAt(1, 0), showS: !sameAt(0, 1) });
    } else {
      const cap = paintTile(T, x, y, (gs) => drawDistrictWall(gs, T, x, y, deco, false, terrain, time), 'cap');
      drawBox(g, P, x0, y0, T, H, { cap, faceColor: F.face, sideColor: F.face, showW: true, showE: true, showS: true, inset: deco === DECO.BARREL ? 8 : deco === DECO.FOUNTAIN ? 0 : 2 });
      if (deco === DECO.STALL) {
        // 屋台：しま模様の日よけ。奥の高い所から、手前へ斜めに張り出す（布の面）。手前のふちは、波形のたれ
        const p0 = P.ground(x0 - 2, y0 + T * 0.2, H + T * 0.55);
        const p1 = P.ground(x0 + T + 2, y0 + T * 0.2, H + T * 0.55);
        const p2 = P.ground(x0 - 2, y0 + T * 1.12, H + T * 0.12);
        P.quad(g, awning(T), 0, 0, T, T, p0, p1, p2);
        const f0 = p2;
        const f1 = P.ground(x0 + T + 2, y0 + T * 1.12, H + T * 0.12);
        const drop = 9 * f0.s;
        for (let k = 0; k < 8; k++) {
          const ax = f0.x + ((f1.x - f0.x) * k) / 8;
          const w = (f1.x - f0.x) / 8;
          g.fillStyle = Math.floor(k / 2) % 2 ? '#ffffff' : '#ff6fb5';
          g.beginPath();
          g.moveTo(ax, f0.y);
          g.lineTo(ax + w, f0.y);
          g.quadraticCurveTo(ax + w / 2, f0.y + drop * 2, ax, f0.y);
          g.fill();
        }
        // 柱（手前の 2 本）
        g.fillStyle = '#5a3a2a';
        for (const px of [x0 + 3, x0 + T - 5]) {
          const t = P.ground(px, y0 + T * 1.08, H + T * 0.12);
          const b = P.ground(px, y0 + T * 1.08, 0);
          g.fillRect(t.x, t.y, 3 * t.s, b.y - t.y);
        }
      }
    }
    if (dim) { const a = P.ground(x0, y0, H), b = P.ground(x0 + T, y0 + T, 0); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y); }
    g.restore();
    return;
  }
  // 建物・部屋の壁
  const indoor = districtIndoor(terrain);
  const H = indoor ? WH * 0.85 : WH;
  const southOpen = !wallAt(0, 1);
  const faceImg = southOpen ? paintTile(T, x, y, (gs) => {
    if (!drawDistrictWall(gs, T, x, y, inside ? deco : 0, true, terrain, time)) view.drawCityWall(gs, x, y, true, time);
  }, 'face') : null;
  const cap = paintTile(T, x, y, (gs) => (indoor ? drawDistrictCeiling(gs, T, x, y, terrain, false) : view.drawRooftop(gs, x, y, false, time)), 'cap');
  drawBox(g, P, x0, y0, T, H, { cap, face: faceImg, sideColor: indoor ? '#120a18' : '#1c1428', showW: !wallAt(-1, 0), showE: !wallAt(1, 0), showS: southOpen, stories: indoor ? 1 : 2 });
  if (!indoor && southOpen) {
    // 屋上のふち（手すりの光）
    const a = P.ground(x0, y0 + T, H);
    const b = P.ground(x0 + T, y0 + T, H);
    g.fillStyle = '#3a2d52';
    g.fillRect(a.x, a.y - 3 * a.s, b.x - a.x, 3 * a.s);
  }
  if (dim) {
    const a = P.ground(x0, y0, H), b = P.ground(x0 + T, y0 + T, 0);
    g.fillStyle = 'rgba(4,0,10,0.5)';
    g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
  }
  g.restore();
}
