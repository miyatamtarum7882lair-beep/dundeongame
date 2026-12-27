// File: src/ui/academy/props.js
// サキュバス学園の見た目：立体の置き物（社・鳥居）
import { poly, decoHeart } from '../drawKit.js';
import { DECO } from '../../dungeon/tiles.js';
import { meltLayer } from '../meltLayer.js';
import { cellBox } from '../cellBox.js';
import { drawShrineHallPersp } from '../shrine3d.js';

/** 鳥居：柱 2 本（xl・xr）と、笠木・貫。柱のあいだを歩ける */
function drawTorii(g, P, xl, xr, yc, alpha) {
  const G = (x, h) => P.ground(x, yc, h);
  const RED = '#d4362a', DARK = '#8e1c16';
  const H = 150;
  g.save();
  g.globalAlpha *= alpha;
  for (const x of [xl, xr]) {
    const s = P.ground(x + 4, yc + 3, 0);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(s.x, s.y, 12 * s.s, 5 * s.s, 0, 0, Math.PI * 2); g.fill();
    poly(g, [G(x - 7, 10), G(x + 7, 10), G(x + 7, 0), G(x - 7, 0)], '#2a2a30');   // 根もとの黒
    poly(g, [G(x - 5.5, H), G(x + 5.5, H), G(x + 5.5, 10), G(x - 5.5, 10)], RED);
    poly(g, [G(x + 2, H), G(x + 5.5, H), G(x + 5.5, 10), G(x + 2, 10)], DARK);
  }
  poly(g, [G(xl - 14, 118), G(xr + 14, 118), G(xr + 14, 106), G(xl - 14, 106)], RED);    // 貫
  poly(g, [G(xl - 14, 109), G(xr + 14, 109), G(xr + 14, 106), G(xl - 14, 106)], DARK);
  const mx = (xl + xr) / 2;
  poly(g, [G(mx - 9, 142), G(mx + 9, 142), G(mx + 9, 118), G(mx - 9, 118)], '#2a1414');   // 額
  poly(g, [G(mx - 7, 140), G(mx + 7, 140), G(mx + 7, 120), G(mx - 7, 120)], '#d8b04a');
  const hc = G(mx, 130);
  decoHeart(g, hc.x, hc.y, 5 * hc.s, '#e0457a');
  poly(g, [G(xl - 26, 158), G(xr + 26, 158), G(xr + 22, 142), G(xl - 22, 142)], RED);    // 島木
  poly(g, [G(xl - 32, 168), G(xr + 32, 168), G(xr + 26, 158), G(xl - 26, 158)], '#2a2a30');   // 笠木（黒）
  g.restore();
}

/** 立体の置き物（社・鳥居）を描く。描いたら true。主人公が後ろにいると透ける */
export function drawAcademyPropPersp(view, g, map, x, y, T, P, cam, time, alpha, dim) {
  const d = map.deco[y * map.w + x];
  if (d !== DECO.YASHIRO && d !== DECO.TORIIP) return false;
  const at = (xx, yy) => map.decoAt?.(xx, yy) === d;
  // 主人公・女の子が後ろにいると、その姿の所だけ溶ける（ui/meltLayer.js。2026-12-24）
  const put = (box, draw) => meltLayer(g, box, y, alpha, draw, dim ? 0.4 : 0);
  if (d === DECO.TORIIP) {
    // 西の柱のマスで、まるごと 1 つ（東の柱は、3 マス東）
    let xr = -1;
    for (let k = 2; k <= 4; k++) if (at(x + k, y)) { xr = x + k; break; }
    if (xr >= 0 && !at(x - 2, y) && !at(x - 3, y) && !at(x - 4, y)) {
      put(cellBox(P, (x + xr) / 2, y, T, cam.x, cam.y, { mx: (xr - x) / 2 + 1.2, h1: 260 }), (c, a) => drawTorii(c, P, (x + 0.5) * T - cam.x, (xr + 0.5) * T - cam.x, (y + 0.6) * T - cam.y, a));
    }
  } else if (!at(x, y + 1) && !at(x - 1, y)) {
    // 社：かたまりの南西のマスで、まるごと 1 つ。屋敷の社の絵を、かたまりの幅に合わせて大きく
    let bw = 1, bh = 1;
    while (at(x + bw, y)) bw++;
    while (at(x, y - bh)) bh++;
    const C = { x: (x + bw / 2) * T - cam.x, y: (y + 1 - bh / 2) * T - cam.y };
    const k = Math.max(1, (bw * T) / 108);
    const kh = k * 0.68;   // 高さは、ひかえめに（そのままだと、屋根が 2 階建ての寮より高く、画面の上へはみ出す）
    const PS = { ...P, tx: C.x + (P.tx - C.x) / k, ground: (wx, wy, h = 0) => P.ground(C.x + (wx - C.x) * k, C.y + (wy - C.y) * k, h * kh) };
    put(cellBox(P, x + (bw - 1) / 2, y - (bh - 1) / 2, T, cam.x, cam.y, { mx: (bw + 1) / 2, back: (bh + 1) / 2, front: (bh + 1) / 2, h1: 200 * kh + 20 }), (c, a) => drawShrineHallPersp(c, PS, C.x - T / 2, C.y - T / 2, T, time, a));
  }
  return true;
}
