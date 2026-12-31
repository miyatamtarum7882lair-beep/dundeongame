// File: src/ui/east/shopWall.js
// 薬屋・茶屋の、店の中の壁（2026-12-31）：漆喰に、百味だんす・薬の壺の棚・お品書き・腰板。上は、太い梁と、暗い小屋組み
//   前は、店の中（板の間・畳）に面した壁も、外の壁（軒の瓦・格子窓・外の看板）のままで、中にいるのに、外に見えた
//   絵は 1 マス 64 × 236（壁の高さぶん）を、種類ごとに 1 枚だけ
import { DECO, TILE } from '../../dungeon/tiles.js';
import { floorDeco } from '../arcade/fronts.js';
import { art } from '../dungeonRealism.js';
import { tileHash } from '../mapRealism.js';

export const SHOPS = new Set(['apothecary', 'lakeside']);   // 店の中の壁を描くマップ
const W = 64, H = 236, BEAM = 116;
const inside = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h;
const boards = (map, x, y) => inside(map, x, y) && map.tiles[y * map.w + x] !== TILE.WALL && (map.deco[y * map.w + x] === DECO.PLANK || map.deco[y * map.w + x] === DECO.TATAMI);
const FURN = new Set([DECO.KUSURI, DECO.ZATAKU, DECO.BARREL]);
/** 店の中の床か（板の間・畳と、そこに置いた棚・卓） */
export const shopFloor = (map, x, y, terrain) => SHOPS.has(terrain) && (boards(map, x, y) || (inside(map, x, y) && FURN.has(map.deco[y * map.w + x]) && (boards(map, x, y + 1) || boards(map, x - 1, y) || boards(map, x + 1, y))));
/** 掛け行灯のある壁か（光の場へ。ui/east/fixtures.js） */
export const shopLamp = (x, y) => tileHash(x, y, 9921) < 0.3;

const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
function base(g, post) {
  box(g, '#c6b69c', 0, 0, W, H);
  for (let k = 0; k < 150; k++) box(g, k % 2 ? 'rgba(255,250,232,0.2)' : 'rgba(96,70,46,0.13)', tileHash(k, 1, 9922) * W, tileHash(k, 2, 9922) * H, 1 + 2 * tileHash(k, 3, 9922), 1);
  const up = g.createLinearGradient(0, 0, 0, BEAM);   // 小屋組みの暗がり
  up.addColorStop(0, 'rgba(24,12,14,0.86)'); up.addColorStop(1, 'rgba(24,12,14,0.3)');
  g.fillStyle = up; g.fillRect(0, 0, W, BEAM);
  box(g, '#2e1c13', 0, 44, W, 7); box(g, 'rgba(255,214,160,0.12)', 0, 44, W, 1.4);
  box(g, '#40291b', 0, BEAM - 4, W, 13); box(g, 'rgba(255,220,170,0.22)', 0, BEAM - 4, W, 1.8); box(g, 'rgba(0,0,0,0.4)', 0, BEAM + 9, W, 4);
  if (post) { box(g, '#3c2518', 0, 0, 7, H); box(g, 'rgba(255,220,170,0.16)', 0, 0, 1.6, H); box(g, 'rgba(0,0,0,0.3)', 7, 0, 2, H); }
  box(g, '#5a3b27', 0, 206, W, 30); for (let k = 0; k < 5; k++) box(g, 'rgba(24,12,6,0.45)', k * 13, 206, 1.4, 30); box(g, '#7b553a', 0, 204, W, 3.4);   // 腰板
  const foot = g.createLinearGradient(0, H - 26, 0, H); foot.addColorStop(0, 'rgba(0,0,0,0)'); foot.addColorStop(1, 'rgba(10,4,6,0.5)');
  g.fillStyle = foot; g.fillRect(0, H - 26, W, 26);
}
const DRESS = {
  drawers(g) {   // 百味だんす：小さな引き出しの並び
    box(g, 'rgba(0,0,0,0.35)', 3, 134, 60, 100); box(g, '#4a2d1c', 2, 130, 60, 103);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) {
      const x = 4.6 + c * 14.1, y = 133 + r * 14;
      box(g, tileHash(c, r, 9923) < 0.5 ? '#80543a' : '#8c5e40', x, y, 12.8, 12.6); box(g, 'rgba(255,222,176,0.26)', x, y, 12.8, 1.4); box(g, 'rgba(20,8,4,0.4)', x, y + 11.2, 12.8, 1.4);
      box(g, '#efe3c6', x + 3, y + 3.4, 6.8, 3); box(g, 'rgba(90,50,40,0.8)', x + 4, y + 4.4, 4.6, 0.9); g.fillStyle = '#e0b45c'; g.beginPath(); g.arc(x + 6.4, y + 8.8, 1.2, 0, Math.PI * 2); g.fill();
    }
  },
  jars(g) {   // 薬の壺の棚と、下げた薬草
    for (let r = 0; r < 3; r++) {
      const y = 160 + r * 24;
      box(g, 'rgba(0,0,0,0.3)', 2, y + 3, 60, 3); box(g, '#6a4229', 1, y, 62, 3.6); box(g, 'rgba(255,220,170,0.25)', 1, y, 62, 1);
      for (let c = 0; c < 4; c++) {
        const h = tileHash(c, r, 9924), x = 9 + c * 15, t = 11 + 5 * h, col = ['#8fb0a0', '#c98aa2', '#d8c49a', '#7f8fb8', '#b07a56'][Math.floor(h * 4.99)];
        g.fillStyle = col; g.beginPath(); g.ellipse(x, y - t / 2, 5, t / 2, 0, 0, Math.PI * 2); g.fill(); box(g, 'rgba(255,255,255,0.35)', x - 2.6, y - t * 0.78, 1.4, t * 0.46); box(g, '#efe3c6', x - 3.2, y - t - 1, 6.4, 2.4);
      }
    }
    for (let k = 0; k < 4; k++) { const x = 11 + k * 14, c = ['#6f8d4e', '#a8864a', '#8a6a9a', '#5a7a54'][k]; box(g, '#cdb78c', x - 0.6, 124, 1.2, 5); g.fillStyle = c; g.beginPath(); g.moveTo(x - 1.4, 128); g.lineTo(x + 1.4, 128); g.lineTo(x + 5, 142); g.lineTo(x - 5, 142); g.closePath(); g.fill(); }
  },
  menu(g) {   // 茶屋のお品書きの札と、湯のみの棚
    for (let k = 0; k < 4; k++) { const x = 9 + k * 13; box(g, 'rgba(60,34,20,0.35)', x + 1.4, 136, 8.4, 36); box(g, k % 2 ? '#f6ead0' : '#ffe0e8', x, 134.6, 8.4, 36); for (let r = 0; r < 5; r++) box(g, 'rgba(110,40,50,0.75)', x + 3, 139 + r * 6, 2.6, 3.4); }
    box(g, 'rgba(0,0,0,0.3)', 2, 193, 60, 3); box(g, '#6a4229', 1, 190, 62, 3.6);
    for (let c = 0; c < 5; c++) { const x = 8 + c * 12; box(g, ['#d8e4dc', '#e6c4cc', '#c8d2e4'][c % 3], x - 3, 182, 6, 8); box(g, 'rgba(90,70,80,0.35)', x + 1, 182, 2, 8); }
  },
  plain() {}
};
const lampOn = (g) => {   // 掛け行灯
  const gr = g.createRadialGradient(32, 150, 3, 32, 150, 34); gr.addColorStop(0, 'rgba(255,206,130,0.55)'); gr.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = gr; g.fillRect(0, 112, W, 76);
  box(g, '#3a2418', 24, 132, 16, 3); box(g, '#ffd79a', 25, 135, 14, 24); box(g, '#fff4d2', 28, 139, 8, 15); for (const x of [25, 31.4, 38]) box(g, '#5a3a26', x, 135, 1.2, 24); box(g, '#5a3a26', 25, 146, 14, 1.2); box(g, '#3a2418', 24, 158, 16, 3);
};
const wall = (kind, post, lamp) => art(`eastshop:${kind}:${post ? 1 : 0}:${lamp ? 1 : 0}`, W, H, (g) => { base(g, post); DRESS[kind](g); if (lamp) lampOn(g); });
const doubled = new WeakMap();
/** 外の壁の絵（1 階ぶん）を、2 階ぶんに重ねた絵（中と外の面が、同じマスにあるとき）。もとの絵は、階ごとに作り直されるので、もとの絵にくっつけて覚える */
function twice(im) {
  let c = doubled.get(im);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = im.width; c.height = im.height * 2;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0); g.drawImage(im, 0, im.height);
  doubled.set(im, c);
  return c;
}

/**
 * そのマスの、店の中に面した壁。無ければ null。west：西の面が見えているか
 *   返り値 { s, w, e：中に面した辺・face(外の絵)・side(外の絵)：貼る絵（どちらも、壁の高さぶん） }
 */
export function shopWall(map, x, y, terrain, west) {
  if (terrain === 'arcade') {   // アーケード通り（2026-12-31）：絵は ui/arcade/fronts.js。ここでは、店の中に面した辺だけを知らせる
    const at = (dx, dy) => floorDeco(map, x + dx, y + dy) === DECO.SHOPIN, s = at(0, 1), w = at(-1, 0), e = at(1, 0);
    return s || w || e ? { s, w, e, face: (im) => im, side: (im) => im } : null;
  }
  if (!SHOPS.has(terrain)) return null;
  const s = shopFloor(map, x, y + 1, terrain), w = shopFloor(map, x - 1, y, terrain), e = shopFloor(map, x + 1, y, terrain);
  if (!s && !w && !e) return null;
  const h = tileHash(x, y, 9925), lamp = shopLamp(x, y);
  const kind = lamp ? 'plain' : terrain === 'lakeside' ? (h < 0.4 ? 'menu' : 'plain') : h < 0.42 ? 'drawers' : h < 0.78 ? 'jars' : 'plain';
  return {
    s, w, e,
    face: (im) => (s ? wall(kind, x % 2 === 0, lamp) : im && twice(im)),
    side: (im) => ((west ? w : e) ? wall('plain', y % 2 === 0, false) : im && twice(im))
  };
}
