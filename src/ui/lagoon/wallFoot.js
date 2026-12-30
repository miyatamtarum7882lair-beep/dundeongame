// File: src/ui/lagoon/wallFoot.js
// 壁の根もと（2026-12-31）：手前の壁が溶けても、根もとの低い台だけは残る。ここから先へは行けない、と分かるように
//   温室は、ガラスの足もとの細い花壇（ガラスごしにも見える）。運河の家と月の水殿は、厚い壁の切り口
//   前は、溶けたガラスの下に、部屋と同じ床の絵が見えて、歩いて出られる所に見えた
import { TILE, DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { glQuad } from '../glScene.js';
import { box, fade } from '../relief/paintKit.js';
import { withK } from '../relief/shapes.js';
import { lagoonFace } from './walls.js';

const FOOT = { glassHouse: 22, canalRow: 30, moonPalace: 30 };   // 台の高さ（px）。家と御殿は、腰板（walls.js）の高さ
const N4 = [[0, -1], [0, 1], [-1, 0], [1, 0]];

/** 辺のふち石：開いている辺（北 1・南 2・西 4・東 8）に */
function curb(g, T, mask, w, c, hi) {
  if (mask & 1) { box(g, c, 0, 0, T, w); box(g, hi, 0, w - 1.6, T, 1.6); }
  if (mask & 4) { box(g, c, 0, 0, w, T); box(g, hi, w - 1.6, 0, 1.6, T); }
  if (mask & 8) { box(g, c, T - w, 0, w, T); box(g, hi, T - w, 0, 1.6, T); }
  if (mask & 2) { box(g, c, 0, T - w, T, w); box(g, hi, 0, T - w, T, 1.8); }
}
/** 花壇：土と、しげった葉と、小さな花 */
const bed = (T, mask, v) => art(`lagoon:bed:${T}:${mask}:${v}`, T, T, (g) => {
  box(g, '#2a3444', 0, 0, T, T);
  for (let i = 0; i < 34; i++) {
    const a = hash(i, v, 701) * T, b = hash(i, v, 702) * T, q = 4 + 4 * hash(i, v, 703);
    g.fillStyle = ['#33685c', '#457f6c', '#5c9a80', '#28544e'][i % 4];
    g.beginPath(); g.ellipse(a, b, q, q * 0.55, hash(i, v, 704) * 3, 0, Math.PI * 2); g.fill();
  }
  for (let i = 0; i < 8; i++) {
    const a = 9 + hash(i, v, 705) * (T - 18), b = 9 + hash(i, v, 706) * (T - 18), c = [['#ffa9ca', '#ffe2ee'], ['#fff3f9', '#ffd9a0'], ['#d6bcff', '#f3e8ff']][(i + v) % 3];
    g.fillStyle = 'rgba(12,20,40,0.4)'; g.beginPath(); g.arc(a, b + 2, 4, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 5; k++) { g.fillStyle = c[0]; g.beginPath(); g.arc(a + Math.cos(k * 1.257) * 2.7, b + Math.sin(k * 1.257) * 2.7, 2.2, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = c[1]; g.fillRect(a - 1, b - 1, 2.2, 2.2);
  }
  curb(g, T, mask, 9, '#d3d8ec', '#ffffff');
});
/** 厚い壁の切り口：漆喰の白いふちと、中のつまった石（床の敷石とまちがえないように、目地は描かない） */
const stub = (T, mask, v) => art(`lagoon:stub:${T}:${mask}:${v}`, T, T, (g) => {
  box(g, '#675e8a', 0, 0, T, T);
  for (let i = 0; i < 40; i++) box(g, i % 2 ? 'rgba(210,200,232,0.16)' : 'rgba(40,28,80,0.16)', hash(i, v, 707) * (T - 6), hash(i, v, 709) * (T - 3), 3 + 4 * hash(i, v, 710), 2);
  fade(g, 0, 0, T, T, 'rgba(24,16,56,0)', 'rgba(24,16,56,0.16)');
  curb(g, T, mask, 6, '#d9d2e8', '#fbf8ff');
});

/** 壁 1 マスの根もと。x0・y0：カメラからの位置。K：濃さと色 { alpha, tint } */
export function lagoonWallFoot(P, map, x, y, T, x0, y0, terrain, K) {
  const h = FOOT[terrain];
  if (!h || P.ground(x0, y0 + T).z <= 24) return;
  const open = N4.map(([dx, dy]) => { const a = x + dx, b = y + dy, i = b * map.w + a; return a >= 0 && b >= 0 && a < map.w && b < map.h && !(map.tiles[i] === TILE.WALL && map.deco[i] === DECO.NONE); });
  const x1 = x0 + T, y1 = y0 + T, G = (a, b, z) => P.ground(a, b, z), col = (k) => withK([k, k, k, 1], K);
  const side = (im, a, b, k) => glQuad(im, G(...a, h), G(...b, h), G(...b, 0), G(...a, 0), 0, im.height - h, im.width, im.height, col(k));
  if (open[2] && P.tx < x0) side(lagoonFace(T, x, y, terrain, true), [x0, y0], [x0, y1], 0.66);
  if (open[3] && P.tx > x1) side(lagoonFace(T, x, y, terrain, true), [x1, y1], [x1, y0], 0.72);
  if (open[1]) side(lagoonFace(T, x, y, terrain), [x0, y1], [x1, y1], 1);
  const mask = (open[0] ? 1 : 0) + (open[1] ? 2 : 0) + (open[2] ? 4 : 0) + (open[3] ? 8 : 0), v = Math.floor(hash(x, y, 708) * 3);
  const im = (terrain === 'glassHouse' ? bed : stub)(T, mask, v);
  glQuad(im, G(x0, y0, h), G(x1, y0, h), G(x1, y1, h), G(x0, y1, h), 0, 0, im.width, im.height, col(1));
}
