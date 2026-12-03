// File: src/ui/mansion3d.js
// ステージ 4「夢見の屋敷」を、遠近の見下ろしで描く（2026-12-02。ui/perspective.js・dungeonView.drawPersp）。
//   床：部屋ごとの床（mansionView.drawMansionFloor）を真上から裏の絵に描いて、遠近で貼る。湯船は一段低い水面
//   壁：壁紙と腰板の手前の面（肖像画も）と、天井の色の上面の、背の高い箱
//   置き物：長椅子・ピアノ・歯車・大きな葉・干したシーツ・衣装棚・ベッド・大釜・社・鳥居・椅子は、立てた絵（奥ほど小さい・足もとに影）
//   本棚・手すり・生け垣は、ステージ 1・2 の立体を使う
import { TILE, DECO } from '../dungeon/generate.js';
import { drawMansionWall, drawMansionSprite, portraitArt } from './mansionView.js';
import { paintTile, drawBox } from './district3d.js';
import { drawFaceTrap } from './dungeon3d.js';
import { drawWallPersp, drawRailPersp, drawSconce, torchAt, shadeQuad } from './dungeon3d.js';
import { drawHedgePersp } from './meadow3d.js';
import { liftAt } from '../dungeon/levels.js';
import { shrineWallAt, drawShrineWall, drawToriiPersp, drawLanternPersp, drawSakuraPersp, drawShrineHallPersp } from './shrine3d.js';

/** 狐の社の立体の置き物（2026-12-03。ui/shrine3d.js）：鳥居（床）・社・石灯籠・桜（壁） */
const SHRINE_PROPS = new Set([DECO.TORII, DECO.SHRINE, DECO.LANTERN, DECO.SAKURA]);
function drawShrinePropPersp(view, g, map, x, y, T, P, cam, time, alpha, dim) {
  const d = map.deco[y * map.w + x];
  const PC = view.B.render.persp;
  // 高台（社の奥の半分）の上に立つ：鳥居は自分のマス、壁の置き物は手前（南）の床の高さ
  const lift = Math.max(0, liftAt(map, x, d === DECO.TORII ? y : y + 1, PC));
  const PL = lift ? { ...P, ground: (wx, wy, h = 0) => P.ground(wx, wy, h + lift) } : P;
  // 主人公が後ろ（北）・下にいると、透ける（姿を隠さない）
  const hp = view.heroPos;
  const wide = d === DECO.TORII || d === DECO.SAKURA ? 1.8 : 0.8;
  const behind = hp && Math.abs(hp.x - x) <= wide && hp.y <= y + 0.2 && hp.y >= y - (d === DECO.LANTERN ? 1.2 : 2.4);
  const a = alpha * (behind ? 0.42 : 1);
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  g.save();
  if (dim) g.filter = 'brightness(0.6)';
  if (d === DECO.TORII) drawToriiPersp(g, PL, x0, y0, T, time, a);
  else if (d === DECO.SHRINE) drawShrineHallPersp(g, PL, x0, y0, T, time, a);
  else if (d === DECO.LANTERN) drawLanternPersp(g, PL, x0, y0, T, time, a);
  else drawSakuraPersp(g, PL, x0, y0, T, time, a, x * 7 + y * 13);
  g.restore();
}

const canMake = () => typeof document !== 'undefined';

/** 立てた絵の置き物か（壁の置き物と、床の鳥居・椅子） */
export function mansionSpriteAt(map, x, y) {
  const i = y * map.w + x;
  const d = map.deco[i];
  if (map.tiles[i] === TILE.WALL) return d === DECO.PEW || d === DECO.PIANO || d === DECO.COG || d === DECO.LEAF || d === DECO.SHEET || d === DECO.WARDROBE || d === DECO.BED || d === DECO.CAULDRON || d === DECO.SHRINE;
  return d === DECO.TORII || d === DECO.CHAIR;
}
const isProp = (map, x, y) => mansionSpriteAt(map, x, y) || map.deco[y * map.w + x] === DECO.LANTERN || map.deco[y * map.w + x] === DECO.SAKURA;

/** 立てた絵：マスの手前寄りに立てる。奥ほど小さい */
function drawSpritePersp(g, map, x, y, T, P, cam, time, { alpha = 1, dim = false } = {}) {
  let k = 0;
  const img = paintTile(T, x, y, (gs) => { k = drawMansionSprite(gs, map, x, y, T, time); }, 'sprite');
  if (!k) return;
  if (dim) {   // 見えていない：絵だけを暗く
    const gs = img.getContext('2d');
    gs.setTransform(1, 0, 0, 1, 0, 0);
    gs.globalCompositeOperation = 'source-atop';
    gs.fillStyle = 'rgba(0,0,0,0.5)';
    gs.fillRect(0, 0, img.width, img.height);
    gs.globalCompositeOperation = 'source-over';
  }
  const q = P.ground(x * T + T / 2 - cam.x, y * T + T * 0.82 - cam.y);
  const w = T * q.s;
  const h = T * q.s * k;
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  // 足もとの影
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(q.x + 3 * q.s, q.y, w * 0.42, w * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.drawImage(img, q.x - w / 2, q.y - h, w, h);
  g.restore();
}

/** 屋敷の 1 マス（壁・置き物）を遠近で。WH：壁の高さ */
export function drawMansionPersp(view, g, map, exp, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, WH = 120, base = 0 } = {}) {
  if (!canMake()) return;
  const i = y * map.w + x;
  const d = map.deco[i];
  if (SHRINE_PROPS.has(d)) { drawShrinePropPersp(view, g, map, x, y, T, P, cam, time, alpha, dim); return; }
  if (mansionSpriteAt(map, x, y)) { drawSpritePersp(g, map, x, y, T, P, cam, time, { alpha, dim }); return; }
  if (map.tiles[i] !== TILE.WALL) return;
  if (d === DECO.WATER || d === DECO.TABLE) return;   // 床の段で描く（湯船・お茶の席）
  if (d === DECO.HEDGE) { drawHedgePersp(g, map, x, y, T, P, cam, { alpha, dim }); return; }
  if (d === DECO.SHELF) { drawWallPersp(g, map, x, y, T, P, cam, { time, alpha, dim, shelf: true, WH: WH * 0.8 }); return; }
  if (d === DECO.RAIL) { drawRailPersp(g, map, x, y, T, P, cam, { dim, base }); return; }   // base：回廊の縁の台の上に立つ
  // 壁紙の壁
  const wallAt = (dx, dy) => {
    const xx = x + dx;
    const yy = y + dy;
    if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) return true;
    const k = yy * map.w + xx;
    return map.tiles[k] === TILE.WALL && !isProp(map, xx, yy) && map.deco[k] !== DECO.WATER && map.deco[k] !== DECO.TABLE && map.deco[k] !== DECO.HEDGE && map.deco[k] !== DECO.RAIL;
  };
  const southOpen = !wallAt(0, 1);
  // 肖像画（2026-12-03）：壁の模様には入れない（高い壁で縦に伸びて、額縁と中身・天板の絵がずれていた）。あとで、手前の面に額縁ごと立てる
  const portrait = d === DECO.PORTRAIT;
  const wallMap = portrait ? { ...map, deco: { [i]: 0 }, w: map.w } : map;
  // 狐の社の中庭を囲む壁は、土塀（2026-12-03。屋敷の壁紙とは別）
  const court = shrineWallAt(exp, map, x, y);
  const faceAll = paintTile(T, x, y, (gs) => (court ? drawShrineWall(gs, x, y, T, true) : drawMansionWall(view, gs, wallMap, x, y, true, time)), 'face');
  const face = southOpen ? faceAll : null;
  const cap = paintTile(T, x, y, (gs) => (court ? drawShrineWall(gs, x, y, T, false) : drawMansionWall(view, gs, wallMap, x, y, false, time)), 'cap');
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  drawBox(g, P, x * T - cam.x, y * T - cam.y, T, WH, { cap, face, sideColor: '#2a1024', sideImg: faceAll, showW: !wallAt(-1, 0), showE: !wallAt(1, 0), showS: southOpen, lit: true });
  // 三本の枝の燭台（2026-12-03）：ところどころの壁に。明かり（dungeonView の明かりの地図）の元
  if (portrait && southOpen) {
    // 構えている（投げキッスの前）：片目をつむって、手のひらを差し出す。額のまわりが桃色に光る
    const pu = exp?.mansion?.portraitUnits?.find((u) => u.tx === x && u.ty === y);
    const kiss = pu?.prop?.aim != null;
    const art = portraitArt(kiss);
    if (art) {
      const fy = (y + 1) * T - cam.y + 0.5;
      const ax = x * T - cam.x + 10;
      const bx = (x + 1) * T - cam.x - 10;
      const ph = (bx - ax) * (80 / 60);
      const hb = Math.min(WH * 0.3, 56);
      const ht = hb + ph;
      const tl = P.ground(ax, fy, ht), tr = P.ground(bx, fy, ht), bl = P.ground(ax, fy, hb), br = P.ground(bx, fy, hb);
      if (kiss) {
        const k = 0.6 + 0.4 * Math.sin(time * 14);
        g.save();
        g.shadowColor = '#ff2d86';
        g.shadowBlur = 22 * tl.s * k;
        g.fillStyle = 'rgba(255,60,140,0.5)';
        g.fillRect(tl.x - 2, tl.y - 2, tr.x - tl.x + 4, bl.y - tl.y + 4);
        g.restore();
      }
      g.save();
      g.imageSmoothingEnabled = true;
      drawFaceTrap(g, art, tl, tr, bl, br, 1);
      g.restore();
      // 額の下の影（壁から少し浮いている）
      g.fillStyle = 'rgba(30,0,20,0.35)';
      g.fillRect(bl.x + 2 * bl.s, bl.y, br.x - bl.x - 2 * bl.s, 3 * bl.s);
    }
  }
  if (southOpen && torchAt(map, x, y) && !portrait && !court) {
    const f = P.ground(x * T + T / 2 - cam.x, (y + 1) * T - cam.y, Math.min(WH * 0.55, 104));
    g.save();
    g.translate(f.x, f.y);
    g.scale(f.s, f.s);
    drawSconce(g, 0, 0, time, x * 31 + y, true);
    g.restore();
  }
  if (dim) {   // 見えていない壁：描いた面だけを、影の色で（2026-12-03：前は手前の面が無くても四角く塗り、前の壁に黒い帯が出ていた）
    const x0 = x * T - cam.x;
    const x1 = x0 + T;
    const y0 = y * T - cam.y;
    const y1 = y0 + T;
    const G = (wx, wy, h) => P.ground(wx, wy, h);
    shadeQuad(g, [G(x0, y0, WH), G(x1, y0, WH), G(x1, y1, WH), G(x0, y1, WH)], 0.5);
    if (southOpen) shadeQuad(g, [G(x0, y1, WH), G(x1, y1, WH), G(x1, y1, 0), G(x0, y1, 0)], 0.5);
    if (!wallAt(-1, 0) && P.tx < x0) shadeQuad(g, [G(x0, y0, WH), G(x0, y1, WH), G(x0, y1, 0), G(x0, y0, 0)], 0.5);
    if (!wallAt(1, 0) && P.tx > x1) shadeQuad(g, [G(x1, y0, WH), G(x1, y1, WH), G(x1, y1, 0), G(x1, y0, 0)], 0.5);
  }
  g.restore();
}
