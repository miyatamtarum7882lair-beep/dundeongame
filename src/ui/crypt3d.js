// File: src/ui/crypt3d.js
// ステージ 1（桃色の地下迷宮）の作りこみ（2026-12-08）
//   壁の飾り：手前の面に、桃色の旗・燭台の窪み・鎖・桃色の水晶・高い所の格子の小窓・花の蔦・ハートの浮き彫り
//     2026-12-29：「閉ざされた扉」はやめた。人の大きさの扉で、下から光がもれていて、入れる部屋に見えた。壁の飾りに、入口に見える物（人の大きさの扉・暗いアーチ）は置かない
//     絵は 1 度だけ作って（2 倍の細かさ）、壁の手前の面に貼る（GPU でも 2D でも）。窪みのろうそく・水晶は、ゆらめく光を足す
//   床の飾り：大きな部屋の古い絨毯・桃色の魔法陣・花びら・溶けたろうそく・水たまり・小石・壁ぎわの苔・排水の格子
//     床は、覚えた絵（tileSlot）に描くので、毎フレームは描かない
import { tileHash } from './mapRealism.js';
import { glQuad, glSceneActive } from './glScene.js';
import { solidAt } from './dungeon3d.js';
import { canMake } from '../core/util.js';
import { artCache } from './drawKit.js';
import { TILE } from '../dungeon/tiles.js';
import { torchAt } from './stone/walls.js';
import { domainCovers } from './domain/cover.js';
import { SHADE01 } from './stone/gpu.js';
import { swayAt } from './life/where.js';
import { winSky } from './atmosphere.js';   // 小窓の向こうの空も、その階の時刻（2026-12-31：前は、いつも桃色の夕焼けだった）

const PH = 212;   // 飾りを貼る高さ（ワールドの量）。天井の高い広間でも、下から PH まで。2026-12-15：176 → 212（壁を人より高くした：balance persp.dungeonWallH）
const OFF = PH - 176;   // 176 の高さで描いた飾りを、床からの高さはそのままに、下へずらす量（旗と小窓は除く：旗は上から吊る・小窓は、人の頭より高い所）
const SC = 2;     // 絵の細かさ
const art = artCache(SC);

function heartPath(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.25, cy + s * 0.05, cx - s * 0.85, cy - s * 0.95, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.85, cy - s * 0.95, cx + s * 1.25, cy + s * 0.05, cx, cy + s * 0.9);
  g.closePath();
}

// ---------------- どの壁に、どの飾り ----------------
const KINDS = ['banner', 'alcove', 'chains', 'crystal', 'window', 'ivy', 'relief'];
const WEIGHTS = {
  def: [22, 18, 10, 14, 8, 16, 12],
  prison: [8, 14, 30, 10, 20, 8, 10],
  bath: [10, 16, 4, 22, 4, 30, 14],
  library: [30, 22, 2, 10, 10, 8, 18],
  aqueduct: [0, 14, 16, 6, 16, 36, 12],   // 地下水路（2026-12-31）：旗は掛けない。蔦・鎖・小窓
};
const propCache = new WeakMap();
function eligible(map, x, y) {
  if (map.terrain === 'fungus') return false;   // 自然の岩肌（2026-12-31）
  if (x < 1 || y < 0 || x >= map.w - 1 || y >= map.h - 1) return false;
  if (map.tileAt(x, y) !== TILE.WALL || !solidAt(map, x, y) || map.decoAt?.(x, y)) return false;
  const open = map.openAt ? map.openAt(x, y + 1) : map.tileAt(x, y + 1) !== TILE.WALL;
  if (!open) return false;
  if (map.height && map.height[y * map.w + x] < 0) return false;   // 地下室の中の仕切り
  return !torchAt(map, x, y);
}
function pick(map, x, y) {
  if (!eligible(map, x, y)) return -1;
  if (tileHash(x, y, 1301) >= 0.45) return -1;
  if (tileHash(x - 1, y, 1301) < 0.45 && eligible(map, x - 1, y)) return -1;   // となり合わない
  const W = WEIGHTS[map.terrain] ?? WEIGHTS.def;
  const sum = W.reduce((a, b) => a + b, 0);
  let r = tileHash(x, y, 1302) * sum;
  for (let k = 0; k < W.length; k++) { r -= W[k]; if (r < 0) return k; }
  return 0;
}
/** 横の面（通路の壁）の飾り。dir：-1 西の面・1 東の面 */
function eligibleSide(map, x, y, dir) {
  if (x < 1 || y < 1 || x >= map.w - 1 || y >= map.h - 1) return false;
  if (map.tileAt(x, y) !== TILE.WALL || !solidAt(map, x, y) || map.decoAt?.(x, y)) return false;
  if (map.tileAt(x + dir, y) === TILE.WALL || map.terrain === 'fungus') return false;
  if (map.height && (map.height[y * map.w + x] < 0 || map.height[y * map.w + x + dir] !== 0)) return false;   // 段の上・地下室は、つけない
  return true;
}
const SIDE_KINDS = [0, 1, 2, 3, 5, 6, 5, 0], WET_SIDES = [5, 1, 2, 5, 5, 6, 5, 3];   // 小窓は横の面にはつけない（ivy・banner を多めに）
const sideCache = new WeakMap();
function cryptSideAt(map, x, y, dir) {
  let c = sideCache.get(map);
  if (!c) { c = new Int8Array(map.w * map.h * 2).fill(-2); sideCache.set(map, c); }
  const i = (y * map.w + x) * 2 + (dir > 0 ? 1 : 0);
  if (i < 0 || i >= c.length) return null;
  if (c[i] === -2) {
    let k = -1;
    const hs = (yy) => tileHash(x * 2 + (dir > 0 ? 1 : 0), yy, 1305);
    if (eligibleSide(map, x, y, dir) && hs(y) < 0.4 && !(hs(y - 1) < 0.4 && eligibleSide(map, x, y - 1, dir))) k = (map.terrain === 'aqueduct' ? WET_SIDES : SIDE_KINDS)[Math.floor(tileHash(x, y, 1306 + dir) * SIDE_KINDS.length)];
    c[i] = k;
  }
  return c[i] < 0 ? null : KINDS[c[i]];
}
/** 壁の飾り（なければ null） */
export function cryptPropAt(map, x, y) {
  let c = propCache.get(map);
  if (!c) { c = new Int8Array(map.w * map.h).fill(-2); propCache.set(map, c); }
  const i = y * map.w + x;
  if (i < 0 || i >= c.length) return null;
  if (c[i] === -2) c[i] = pick(map, x, y);
  return c[i] < 0 ? null : KINDS[c[i]];
}

// ---------------- 壁の飾りの絵（幅 T・高さ PH。上が 0、床が PH） ----------------
function wallShadow(g, x, y, w, h, a = 0.35) {
  g.fillStyle = `rgba(10,2,18,${a})`;
  g.fillRect(x + 3, y + 3, w, h);
}
function paintBanner(g, T, v) {
  const cols = [['#c2367a', '#7e1c4c', '#e86aa6'], ['#7a2c84', '#45174e', '#a65ab4'], ['#d4507e', '#8a2448', '#f08cb0']][v % 3];
  const bw = 40;
  const x0 = (T - bw) / 2;
  const top = 22;
  const bot = 124;
  // 壁に落ちる影
  g.fillStyle = 'rgba(10,2,18,0.35)';
  g.beginPath(); g.moveTo(x0 + 4, top + 3); g.lineTo(x0 + bw + 4, top + 3); g.lineTo(x0 + bw + 4, bot + 3); g.lineTo(x0 + bw / 2 + 4, bot - 10 + 3); g.lineTo(x0 + 4, bot + 3); g.closePath(); g.fill();
  // 布（ひだ：縦の明暗）
  const gr = g.createLinearGradient(x0, 0, x0 + bw, 0);
  for (let k = 0; k <= 6; k++) gr.addColorStop(k / 6, k % 2 ? cols[1] : cols[0]);
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(x0, top); g.lineTo(x0 + bw, top); g.lineTo(x0 + bw, bot); g.lineTo(x0 + bw / 2, bot - 12); g.lineTo(x0, bot); g.closePath(); g.fill();
  // 下ほど暗い
  const sh = g.createLinearGradient(0, top, 0, bot);
  sh.addColorStop(0, 'rgba(255,220,240,0.12)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(20,0,20,0.35)');
  g.fillStyle = sh; g.fill();
  // 金の縁どり
  g.strokeStyle = '#e8c070'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(x0 + 3, top + 4); g.lineTo(x0 + 3, bot - 4); g.lineTo(x0 + bw / 2, bot - 15); g.lineTo(x0 + bw - 3, bot - 4); g.lineTo(x0 + bw - 3, top + 4); g.stroke();
  // 紋章：ハート（翼つき・冠つき・唇）
  const cx = T / 2; const cy = 62;
  if (v % 3 === 1) {   // 翼
    g.fillStyle = '#f4d690';
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(cx + s * 6, cy - 2);
      g.quadraticCurveTo(cx + s * 18, cy - 14, cx + s * 17, cy - 2);
      g.quadraticCurveTo(cx + s * 14, cy, cx + s * 16, cy + 4);
      g.quadraticCurveTo(cx + s * 10, cy + 3, cx + s * 6, cy + 4); g.closePath(); g.fill();
    }
  }
  heartPath(g, cx, cy, 9);
  g.fillStyle = '#f4d690'; g.fill();
  heartPath(g, cx, cy, 6.5);
  g.fillStyle = v % 3 === 2 ? '#ff6aa8' : cols[1]; g.fill();
  if (v % 3 === 0) {   // 冠
    g.fillStyle = '#f4d690';
    g.beginPath(); g.moveTo(cx - 7, cy - 12); g.lineTo(cx - 7, cy - 19); g.lineTo(cx - 3.5, cy - 15); g.lineTo(cx, cy - 21); g.lineTo(cx + 3.5, cy - 15); g.lineTo(cx + 7, cy - 19); g.lineTo(cx + 7, cy - 12); g.closePath(); g.fill();
  }
  // 下の飾り：小さいハートの列
  for (let k = 0; k < 3; k++) { heartPath(g, cx - 10 + k * 10, 92, 2.6); g.fillStyle = 'rgba(244,214,144,0.8)'; g.fill(); }
  // 房（ふさ）
  g.fillStyle = '#e8c070';
  for (const fx of [x0, x0 + bw / 2, x0 + bw]) {
    const fy = fx === x0 + bw / 2 ? bot - 12 : bot;
    g.fillRect(fx - 1, fy, 2, 4);
    g.beginPath(); g.moveTo(fx - 2.5, fy + 4); g.lineTo(fx + 2.5, fy + 4); g.lineTo(fx + 1.5, fy + 12); g.lineTo(fx - 1.5, fy + 12); g.closePath(); g.fill();
  }
  // 竿と金具
  g.fillStyle = 'rgba(10,2,18,0.4)'; g.fillRect(x0 - 5, top - 1, bw + 12, 4);
  const rod = g.createLinearGradient(0, top - 4, 0, top);
  rod.addColorStop(0, '#fbe4a0'); rod.addColorStop(1, '#9a7030');
  g.fillStyle = rod; g.fillRect(x0 - 6, top - 4, bw + 12, 4);
  g.fillStyle = '#f4d690';
  g.beginPath(); g.arc(x0 - 7, top - 2, 3, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(x0 + bw + 7, top - 2, 3, 0, Math.PI * 2); g.fill();
}
function stoneArch(g, x0, y0, w, h, r) {
  g.beginPath();
  g.moveTo(x0, y0 + h);
  g.lineTo(x0, y0 + r);
  g.arc(x0 + w / 2, y0 + r, w / 2, Math.PI, 0);
  g.lineTo(x0 + w, y0 + h);
  g.closePath();
}
function paintAlcove(g, T, v) {
  const w = 36; const x0 = (T - w) / 2; const y0 = 70; const h = 72;
  // 石の枠（迫石）
  g.save();
  stoneArch(g, x0 - 5, y0 - 5, w + 10, h + 5, (w + 10) / 2);
  g.fillStyle = '#7d6aa6'; g.fill();
  g.strokeStyle = 'rgba(20,8,30,0.6)'; g.lineWidth = 1;
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI + (k / 8) * Math.PI;
    const cx = x0 + w / 2; const cy = y0 + w / 2;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * (w / 2), cy + Math.sin(a) * (w / 2)); g.lineTo(cx + Math.cos(a) * (w / 2 + 5), cy + Math.sin(a) * (w / 2 + 5)); g.stroke();
  }
  g.restore();
  // 中（暗い奥・ろうそくの暖かい光）
  stoneArch(g, x0, y0, w, h, w / 2);
  const gr = g.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, '#1c0c22'); gr.addColorStop(1, '#3a1830');
  g.fillStyle = gr; g.fill();
  g.save(); g.clip();
  const glow = g.createRadialGradient(T / 2, y0 + h - 14, 2, T / 2, y0 + h - 14, 34);
  glow.addColorStop(0, 'rgba(255,170,120,0.55)'); glow.addColorStop(0.5, 'rgba(255,110,160,0.2)'); glow.addColorStop(1, 'rgba(255,110,160,0)');
  g.fillStyle = glow; g.fillRect(x0, y0, w, h);
  // 奥のハートの彫りもの
  heartPath(g, T / 2, y0 + 22, 6); g.strokeStyle = 'rgba(255,180,210,0.45)'; g.lineWidth = 1.2; g.stroke();
  g.restore();
  // 敷居
  g.fillStyle = '#8c7ab4'; g.fillRect(x0 - 6, y0 + h, w + 12, 5);
  g.fillStyle = 'rgba(255,240,255,0.25)'; g.fillRect(x0 - 6, y0 + h, w + 12, 1);
  g.fillStyle = 'rgba(10,2,18,0.45)'; g.fillRect(x0 - 6, y0 + h + 5, w + 12, 3);
  // ろうそく（桃色・クリーム）。炎は小さく（光は、あとで足す）
  const cs = v % 2 ? [[-10, 16, '#f6d8e6'], [0, 26, '#ff9cc8'], [10, 12, '#f6d8e6']] : [[-9, 22, '#ff9cc8'], [2, 14, '#f6d8e6'], [11, 18, '#ffb8d8']];
  const base = y0 + h;
  for (const [dx, ch, c] of cs) {
    const cx = T / 2 + dx;
    g.fillStyle = c; g.fillRect(cx - 3, base - ch, 6, ch);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(cx - 3, base - ch, 1.5, ch);
    g.fillStyle = 'rgba(120,40,80,0.25)'; g.fillRect(cx + 1.5, base - ch, 1.5, ch);
    // 垂れた蝋
    g.fillStyle = c; g.fillRect(cx - 3.6, base - ch, 7.2, 2.5);
    g.fillRect(cx + 1, base - ch + 2, 2, 5);
    g.fillRect(cx - 3, base - ch + 2, 1.6, 3);
    g.fillStyle = '#2a1420'; g.fillRect(cx - 0.4, base - ch - 3, 0.8, 3);
    g.fillStyle = '#ffd890';
    g.beginPath(); g.moveTo(cx, base - ch - 9); g.quadraticCurveTo(cx + 2.4, base - ch - 4, cx, base - ch - 2.5); g.quadraticCurveTo(cx - 2.4, base - ch - 4, cx, base - ch - 9); g.fill();
    g.fillStyle = '#fff6e0'; g.fillRect(cx - 0.6, base - ch - 5, 1.2, 2);
  }
  // 敷居の上の蝋だまり
  g.fillStyle = 'rgba(255,200,225,0.7)'; g.fillRect(x0 + 4, base - 1.5, w - 8, 1.5);
}
function link(g, x, y, horiz) {
  g.strokeStyle = '#4a4260'; g.lineWidth = 2.6;
  g.beginPath(); if (horiz) g.ellipse(x, y, 3.2, 1.8, 0, 0, Math.PI * 2); else g.ellipse(x, y, 1.8, 3.2, 0, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#b8b0d0'; g.lineWidth = 0.9;
  g.beginPath(); if (horiz) g.ellipse(x, y - 0.6, 3.2, 1.8, 0, Math.PI, Math.PI * 2); else g.ellipse(x - 0.6, y, 1.8, 3.2, Math.PI / 2, Math.PI, Math.PI * 2); g.stroke();
}
function paintChains(g, T, v) {
  const L = 16; const R = T - 16; const ry = 50;
  // 壁の金具
  for (const x of [L, R]) {
    g.fillStyle = 'rgba(10,2,18,0.4)'; g.fillRect(x - 5, ry - 4, 12, 12);
    g.fillStyle = '#4a4258'; g.fillRect(x - 6, ry - 6, 12, 12);
    g.fillStyle = '#6e6684'; g.fillRect(x - 6, ry - 6, 12, 2);
    g.fillStyle = '#2a2436'; for (const [a, b] of [[-4, -4], [3, -4], [-4, 3], [3, 3]]) g.fillRect(x + a, ry + b, 1.5, 1.5);
  }
  // 垂れさがる鎖（たるみ）
  const n = 11;
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const x = L + (R - L) * t;
    const y = ry + 4 + Math.sin(t * Math.PI) * (v % 2 ? 26 : 18);
    link(g, x, y, k % 2 === 0);
  }
  // 片方から下がる鎖と、枷（桃色のリボンが結んである）
  const hx = v % 2 ? L : R;
  for (let k = 0; k < 8; k++) link(g, hx, ry + 9 + k * 5.5, k % 2 === 1);
  const cy = ry + 9 + 8 * 5.5 + 4;
  g.strokeStyle = '#2e2838'; g.lineWidth = 3.6;
  g.beginPath(); g.ellipse(hx, cy + 4, 6, 4.5, 0, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#9a92b0'; g.lineWidth = 1;
  g.beginPath(); g.ellipse(hx, cy + 3.4, 6, 4.5, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
  // リボン
  const bx = hx; const by = ry + 6;
  g.fillStyle = '#ff6aa8';
  g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - 7, by - 4); g.lineTo(bx - 7, by + 4); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + 7, by - 4); g.lineTo(bx + 7, by + 4); g.closePath(); g.fill();
  g.fillRect(bx - 1, by, 2, 12);
  g.fillStyle = '#ffb0d0'; g.fillRect(bx - 1.5, by - 1.5, 3, 3);
}
function paintCrystal(g, T, v) {
  const cx = T / 2 + (v % 2 ? -4 : 5); const cy = 128;
  // 割れた壁（ひび）
  g.strokeStyle = 'rgba(14,4,22,0.75)'; g.lineWidth = 1.2;
  let n = 0;
  const r = () => tileHash(v, n++, 1311);
  for (let k = 0; k < 6; k++) {
    let x = cx; let y = cy - 4; const a = -Math.PI * (0.1 + 0.8 * (k / 5)) + (r() - 0.5) * 0.3;
    g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 4; j++) { x += Math.cos(a + (r() - 0.5) * 0.8) * (6 + r() * 6); y += Math.sin(a + (r() - 0.5) * 0.8) * (6 + r() * 6); g.lineTo(x, y); }
    g.stroke();
  }
  // 割れ目の奥の暗がり
  g.fillStyle = '#14061a';
  g.beginPath(); g.ellipse(cx, cy + 2, 15, 9, 0, 0, Math.PI * 2); g.fill();
  // 光のにじみ
  const halo = g.createRadialGradient(cx, cy - 10, 2, cx, cy - 10, 30);
  halo.addColorStop(0, 'rgba(255,120,200,0.45)'); halo.addColorStop(1, 'rgba(255,120,200,0)');
  g.fillStyle = halo; g.fillRect(cx - 32, cy - 42, 64, 64);
  // 水晶（角柱）
  const prisms = [[-0.35, 30, 6], [-0.05, 40, 7.5], [0.3, 26, 6], [-0.65, 18, 4.5], [0.6, 16, 4.5]];
  for (const [a, len, wd] of prisms) {
    const ang = -Math.PI / 2 + a;
    const ex = cx + Math.cos(ang) * len; const ey = cy + Math.sin(ang) * len;
    const nx = Math.cos(ang + Math.PI / 2) * wd; const ny = Math.sin(ang + Math.PI / 2) * wd;
    const tipx = cx + Math.cos(ang) * (len + wd * 1.4); const tipy = cy + Math.sin(ang) * (len + wd * 1.4);
    // 暗い面
    g.fillStyle = '#a02a6c';
    g.beginPath(); g.moveTo(cx + nx, cy + ny); g.lineTo(ex + nx, ey + ny); g.lineTo(tipx, tipy); g.lineTo(ex, ey); g.lineTo(cx, cy); g.closePath(); g.fill();
    // 明るい面
    const gr = g.createLinearGradient(cx, cy, tipx, tipy);
    gr.addColorStop(0, '#e0509a'); gr.addColorStop(1, '#ffc0e4');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(cx - nx, cy - ny); g.lineTo(ex - nx, ey - ny); g.lineTo(tipx, tipy); g.lineTo(ex, ey); g.lineTo(cx, cy); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,240,250,0.8)'; g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(ex, ey); g.lineTo(tipx, tipy); g.stroke();
  }
  // 根もとの石くず
  g.fillStyle = '#5a4a7a';
  for (let k = 0; k < 6; k++) g.fillRect(cx - 16 + r() * 32, cy + 4 + r() * 6, 2 + r() * 3, 2 + r() * 2);
}
const WIN_Y = PH - 158;   // 小窓のまん中（床から 158。主人公の頭より高い）
/** 高い所の、鉄格子の小窓：0 石の輪の丸窓・1 四角い窓（石の台つき）。向こうは、桃色の薄明かり */
function paintWindow(g, T, v) {
  const cx = T / 2, cy = WIN_Y, round = v % 2 === 0;
  const hole = (grow) => { g.beginPath(); if (round) g.arc(cx, cy, 17 + grow, 0, Math.PI * 2); else g.rect(cx - 18 - grow, cy - 15 - grow, 36 + grow * 2, 30 + grow * 2); };
  // 石の枠（迫石の目地・上の光・下の影）
  g.save(); g.translate(2, 3); hole(7); g.fillStyle = 'rgba(10,2,18,0.35)'; g.fill(); g.restore();
  hole(7); g.fillStyle = '#6c5a94'; g.fill();
  g.strokeStyle = 'rgba(20,8,30,0.5)'; g.lineWidth = 1; g.stroke();
  if (round) for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17); g.lineTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24); g.stroke(); }
  else for (const [ax, ay, bx, by] of [[-25, -15, -18, -15], [18, -15, 25, -15], [-25, 0, -18, 0], [18, 0, 25, 0], [0, -22, 0, -15], [-25, 15, -18, 15], [18, 15, 25, 15]]) { g.beginPath(); g.moveTo(cx + ax, cy + ay); g.lineTo(cx + bx, cy + by); g.stroke(); }
  // 窓の奥
  g.save(); hole(0); g.clip();
  const sky = g.createLinearGradient(0, cy - 17, 0, cy + 17);
  sky.addColorStop(0, winSky.sky[0]); sky.addColorStop(0.55, winSky.sky[1]); sky.addColorStop(1, winSky.sky[2]);
  g.fillStyle = sky; g.fillRect(cx - 20, cy - 20, 40, 40);
  g.fillStyle = 'rgba(8,2,16,0.55)'; g.fillRect(cx - 20, cy - 20, 40, 8);   // 上のふちの影
  // 縦の格子と、横の帯
  for (let k = -2; k <= 2; k++) { const x = cx + k * 7.4; g.fillStyle = '#17101f'; g.fillRect(x - 1.2, cy - 20, 3.6, 40); g.fillStyle = '#6e6684'; g.fillRect(x - 1.6, cy - 20, 2.4, 40); g.fillStyle = '#b0a6c8'; g.fillRect(x - 1.4, cy - 20, 0.8, 40); }
  g.fillStyle = '#17101f'; g.fillRect(cx - 20, cy - 0.6, 40, 4.2); g.fillStyle = '#6e6684'; g.fillRect(cx - 20, cy - 1.6, 40, 3.4); g.fillStyle = '#b0a6c8'; g.fillRect(cx - 20, cy - 1.6, 40, 0.9);
  g.restore();
  hole(0); g.strokeStyle = 'rgba(20,8,30,0.7)'; g.lineWidth = 1.6; g.stroke();
  if (round) { heartPath(g, cx, cy, 5.5); g.fillStyle = '#d8b060'; g.fill(); heartPath(g, cx, cy, 3.4); g.fillStyle = '#7e1c4c'; g.fill(); return; }   // 帯のまん中の、ハートの留め金
  // 窓の台と、たれた布・小さな花
  g.fillStyle = '#8a78b4'; g.fillRect(cx - 27, cy + 20, 54, 5); g.fillStyle = 'rgba(255,245,255,0.45)'; g.fillRect(cx - 27, cy + 20, 54, 1.2); g.fillStyle = 'rgba(10,2,18,0.45)'; g.fillRect(cx - 25, cy + 25, 50, 3);
  for (let k = 0; k < 5; k++) { const x = cx - 17 + k * 8 + (k % 2) * 2; g.fillStyle = k % 2 ? '#3a6a44' : '#2a5236'; g.beginPath(); g.ellipse(x, cy + 19, 4.4, 2.6, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = k % 2 ? '#ffb0d6' : '#ff6fb0'; g.beginPath(); g.arc(x + 1, cy + 17, 1.9, 0, Math.PI * 2); g.fill(); }
}
function paintIvy(g, T, v) {
  let n = 0;
  const r = () => tileHash(v, n++, 1331);
  const strands = 5 + Math.floor(r() * 3);
  for (let s = 0; s < strands; s++) {
    const x0 = 4 + r() * (T - 8);
    const len = 50 + r() * 80;
    let x = x0;
    g.strokeStyle = '#2b4a30'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(x, 0);
    const pts = [];
    for (let y = 0; y <= len; y += 6) { x = x0 + Math.sin(y * 0.08 + s) * 3; g.lineTo(x, y); pts.push([x, y]); }
    g.stroke();
    for (const [px, py] of pts) {
      if (r() < 0.75) {
        const side = r() < 0.5 ? -1 : 1;
        g.fillStyle = r() < 0.5 ? '#3f7a4a' : '#2f6038';
        g.beginPath(); g.ellipse(px + side * 3.5, py + 1, 3.6, 2.2, side * 0.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(180,240,180,0.25)'; g.fillRect(px + side * 3.5 - 1, py, 2, 0.8);
      }
      if (r() < 0.1) {
        const fx = px + (r() - 0.5) * 6; const fy = py + 2;
        for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2; g.fillStyle = p % 2 ? '#ffb0d6' : '#ff7ab6'; g.beginPath(); g.arc(fx + Math.cos(a) * 1.8, fy + Math.sin(a) * 1.8, 1.4, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#ffe36b'; g.fillRect(fx - 0.6, fy - 0.6, 1.2, 1.2);
      }
    }
  }
}
function paintRelief(g, T, v) {
  const w = 44; const h = 44; const x0 = (T - w) / 2; const y0 = 56;
  wallShadow(g, x0, y0, w, h, 0.4);
  const gr = g.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, '#a495c8'); gr.addColorStop(1, '#6a5a92');
  g.fillStyle = gr; g.fillRect(x0, y0, w, h);
  g.fillStyle = 'rgba(255,240,255,0.3)'; g.fillRect(x0, y0, w, 1.5); g.fillRect(x0, y0, 1.5, h);
  g.fillStyle = 'rgba(10,2,18,0.4)'; g.fillRect(x0, y0 + h - 1.5, w, 1.5); g.fillRect(x0 + w - 1.5, y0, 1.5, h);
  g.strokeStyle = 'rgba(40,20,60,0.5)'; g.lineWidth = 1; g.strokeRect(x0 + 4, y0 + 4, w - 8, h - 8);
  const cx = T / 2; const cy = y0 + h / 2 + 1;
  // 彫った形：翼のハート／ハートを抱く手／唇
  const carve = (path) => {
    g.save(); g.translate(0.8, 0.8); path(); g.fillStyle = 'rgba(255,240,255,0.35)'; g.fill(); g.restore();
    path(); g.fillStyle = '#54457a'; g.fill();
  };
  if (v % 3 === 0) {
    for (const s of [-1, 1]) carve(() => { g.beginPath(); g.moveTo(cx + s * 5, cy - 3); g.quadraticCurveTo(cx + s * 18, cy - 16, cx + s * 18, cy - 2); g.quadraticCurveTo(cx + s * 13, cy + 1, cx + s * 15, cy + 6); g.quadraticCurveTo(cx + s * 9, cy + 4, cx + s * 5, cy + 5); g.closePath(); });
    carve(() => heartPath(g, cx, cy, 8));
  } else if (v % 3 === 1) {
    carve(() => heartPath(g, cx, cy - 2, 11));
    g.strokeStyle = '#54457a'; g.lineWidth = 1.5;
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 14, cy - 2 + Math.sin(a) * 14); g.lineTo(cx + Math.cos(a) * 18, cy - 2 + Math.sin(a) * 18); g.stroke(); }
  } else {
    carve(() => { g.beginPath(); g.moveTo(cx - 14, cy); g.quadraticCurveTo(cx - 6, cy - 9, cx, cy - 4); g.quadraticCurveTo(cx + 6, cy - 9, cx + 14, cy); g.quadraticCurveTo(cx, cy + 12, cx - 14, cy); g.closePath(); });
    g.strokeStyle = 'rgba(255,240,255,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - 12, cy); g.quadraticCurveTo(cx, cy + 3, cx + 12, cy); g.stroke();
  }
  // 桃色の差し色（溝に残った顔料）
  g.fillStyle = 'rgba(255,110,180,0.22)'; g.fillRect(x0 + 4, y0 + 4, w - 8, h - 8);
}
const PAINT = { banner: paintBanner, alcove: paintAlcove, chains: paintChains, crystal: paintCrystal, window: paintWindow, ivy: paintIvy, relief: paintRelief };
/** ゆれる飾り（下のはしだけ。2026-12-31。幅と速さは data/mapLife.js の sway）。水晶・浮き彫り・小窓・窪みは動かない */
const SWAYS = { banner: 1, ivy: 0.7, chains: 0.8 };
const VARS = { banner: 3, alcove: 2, chains: 2, crystal: 2, window: 2, ivy: 4, relief: 3 };
const keyOf = (kind, v, T) => `crypt:${kind}:${v}:${T}${kind === 'window' ? `:${winSky.id}` : ''}`;
/** 小窓からさす光の色：空の、いちばん下の色を明るく */
const skyGlow = () => { const c = winSky.sky[2]; return [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.55 + 255 * 0.45)).join(','); };
function propImg(kind, v, T) {
  return art(keyOf(kind, v, T), T, PH, (g) => {
    g.save();
    if (kind !== 'banner' && kind !== 'window') g.translate(0, OFF);
    PAINT[kind](g, T, v);
    g.restore();
    // 下ほど暗い（壁の面の光に合わせる）
    g.globalCompositeOperation = 'source-atop';
    const sh = g.createLinearGradient(0, 0, 0, PH);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.6, 'rgba(10,2,20,0.08)'); sh.addColorStop(1, 'rgba(10,2,20,0.4)');
    g.fillStyle = sh; g.fillRect(0, 0, T, PH);
  });
}
function dimImg(img, key, k = 0.55) {
  return art(key + ':dim' + k, img.width / SC, img.height / SC, (g) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = 'multiply';
    const c = SHADE01(k);
    g.fillStyle = `rgb(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)})`;
    g.fillRect(0, 0, img.width, img.height);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(img, 0, 0);
  });
}
function glowImg(col) {
  return art(`crypt:glow:${col}`, 32, 32, (g) => {
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, `rgba(${col},0.9)`); gr.addColorStop(0.4, `rgba(${col},0.3)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  });
}

/**
 * 壁の飾りを、手前の面に（壁を描いたすぐあとに呼ぶ）。GPU の面がたまっているときは GPU に
 */
export function drawCryptPropPersp(g, map, x, y, T, P, cam, opt = {}) {
  if (!canMake()) return;
  const x0 = x * T - cam.x;
  if (P.tx < x0) drawSideProp(g, map, x, y, T, P, cam, -1, opt);
  else if (P.tx > x0 + T) drawSideProp(g, map, x, y, T, P, cam, 1, opt);
  drawFrontProp(g, map, x, y, T, P, cam, opt);
}
// 横の面の影（壁と同じ）。dim のときは、さらに暗く
const SIDE_K = 0.4;
function drawSideProp(g, map, x, y, T, P, cam, dir, { alpha = 1, dim = false, time = 0 }) {
  const kind = cryptSideAt(map, x, y, dir);
  if (!kind) return;
  const v = Math.floor(tileHash(x, y, 1307) * VARS[kind]);
  const img = propImg(kind, v, T);
  const sx = (dir < 0 ? x * T : (x + 1) * T) - cam.x + (dir < 0 ? -0.5 : 0.5);
  const ya = y * T - cam.y; const yb = ya + T;
  const sw = SWAYS[kind] ? swayAt(map, x * 2 + dir, y, time, SWAYS[kind]) : 0;
  if (glSceneActive()) {
    const k = SHADE01(SIDE_K); const kd = dim ? SHADE01(0.55) : [1, 1, 1];
    const c = [k[0] * kd[0], k[1] * kd[1], k[2] * kd[2], alpha];
    const n = 4;
    for (let j = 0; j < n; j++) {
      const y0 = ya + (T * j) / n; const y1 = ya + (T * (j + 1)) / n;
      const u0 = dir < 0 ? (img.width * j) / n : img.width * (1 - j / n);
      const u1 = dir < 0 ? (img.width * (j + 1)) / n : img.width * (1 - (j + 1) / n);
      glQuad(img, P.ground(sx, y0, PH), P.ground(sx, y1, PH), P.ground(sx, y1 + sw, 0), P.ground(sx, y0 + sw, 0), u0, 0, u1, img.height, c);
    }
  } else {
    const key = keyOf(kind, v, T);
    let im = dimImg(img, key, SIDE_K);
    if (dim) im = dimImg(im, key + ':s', 0.55);
    g.save();
    if (alpha < 1) g.globalAlpha = alpha;
    P.side(g, im, sx, ya, yb, PH, 0, { reps: 1, n: 4 });
    g.restore();
  }
  if (dim || (kind !== 'alcove' && kind !== 'crystal')) return;
  const q = P.ground(sx, ya + T / 2, kind === 'alcove' ? 30 : 48);
  const R = (kind === 'alcove' ? 18 : 26) * q.s;
  const a = kind === 'alcove' ? 0.4 + 0.05 * Math.sin(time * 2.6 + y) : 0.3 + 0.1 * Math.sin(time * 1.1 + y * 0.7);
  const gi = glowImg(kind === 'alcove' ? '255,190,140' : '255,120,200');
  if (glSceneActive()) glQuad(gi, { x: q.x - R, y: q.y - R }, { x: q.x + R, y: q.y - R }, { x: q.x + R, y: q.y + R }, { x: q.x - R, y: q.y + R }, 0, 0, gi.width, gi.height, [1, 1, 1, a * alpha], 'add');
  else { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * alpha; g.drawImage(gi, q.x - R, q.y - R, R * 2, R * 2); g.restore(); }
}
/**
 * 雨の日の小窓（2026-12-31。牢獄）：窓の中に、ななめの細い雨。窓の下の壁に、ぬれた筋と、それを伝って落ちる光るしずく（6〜10 秒で床へ）
 *   外の雨の音が、窓から聞こえるように見せる
 */
function rainyWindow(g, P, x0, y1, T, time, seed, a) {
  const gl = glSceneActive(), at = (dx, h) => P.ground(x0 + T / 2 + dx, y1 + 0.4, h);
  const bar = (dx0, h0, dx1, h1, w, rgb, k) => {   // 上から下へ、細い帯
    const p = at(dx0, h0), q = at(dx1, h1), hw = (w * p.s) / 2;
    if (gl) glQuad(null, { x: p.x - hw, y: p.y }, { x: p.x + hw, y: p.y }, { x: q.x + hw, y: q.y }, { x: q.x - hw, y: q.y }, 0, 0, 0, 0, [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, k * a]);
    else { g.save(); g.globalAlpha *= k * a; g.strokeStyle = `rgb(${rgb.join(',')})`; g.lineWidth = hw * 2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke(); g.restore(); }
  };
  const H = PH - WIN_Y;
  for (let k = 0; k < 6; k++) {
    const u = (time * (1.5 + 0.5 * tileHash(k, seed, 9761)) + tileHash(seed, k, 9762)) % 1, dx = -11 + 22 * tileHash(k, seed + Math.floor(time * 1.5), 9763);
    bar(dx + 2, H + 13 - 24 * u, dx, H + 6 - 24 * u, 1, [206, 220, 250], 0.55);
  }
  for (let k = 0; k < 2; k++) {
    const dx = (k ? 9 : -8) + 5 * (tileHash(seed, k, 9764) - 0.5), len = 62 + 26 * tileHash(k, seed, 9765), top = H - 26;
    bar(dx, top, dx + 1, top - len, 5, [16, 12, 30], 0.3);
    bar(dx - 1.5, top, dx - 0.5, top - len, 1, [190, 206, 240], 0.2);
    const per = 6 + 4 * tileHash(seed, k + 4, 9766), u = ((time + 9 * tileHash(k, seed, 9767)) % per) / per, h = top - (top - 2) * u ** 1.4;
    bar(dx + Math.sin(h * 0.12) * 1.2, h + 4, dx + Math.sin(h * 0.12) * 1.2, h, 2.2, [226, 236, 255], 0.85);
  }
}
function drawFrontProp(g, map, x, y, T, P, cam, { alpha = 1, dim = false, time = 0 }) {
  const kind = domainCovers(map, x, y) ? null : cryptPropAt(map, x, y);
  if (!kind) return;
  const v = Math.floor(tileHash(x, y, 1303) * VARS[kind]);
  const img = propImg(kind, v, T);
  const x0 = x * T - cam.x;
  const y1 = (y + 1) * T - cam.y + 0.5;   // 面の、ほんの少し手前
  const sw = SWAYS[kind] ? swayAt(map, x, y, time, SWAYS[kind]) : 0;
  const tl = P.ground(x0, y1, PH), tr = P.ground(x0 + T, y1, PH), br = P.ground(x0 + T + sw, y1, 0), bl = P.ground(x0 + sw, y1, 0);
  if (tl.s <= 0) return;
  const gl = glSceneActive();
  if (gl) {
    const k = dim ? SHADE01(0.55) : [1, 1, 1];
    glQuad(img, tl, tr, br, bl, 0, 0, img.width, img.height, [k[0], k[1], k[2], alpha]);
  } else {
    g.save();
    if (alpha < 1) g.globalAlpha = alpha;
    P.board(g, dim ? dimImg(img, keyOf(kind, v, T)) : img, x0, x0 + T, y1, PH);
    g.restore();
  }
  if (kind === 'window' && winSky.rain) rainyWindow(g, P, x0, y1, T, time, x * 7 + y, (dim ? 0.5 : 1) * alpha);
  if (dim) return;
  // ゆらめく光（窪みのろうそく・水晶の脈・小窓の明かり）
  const lights = kind === 'alcove' ? [[T / 2, OFF + 70 + 72 - 26, 22, '255,190,140', 0.5 + 0.06 * Math.sin(time * 2.6 + x) + 0.04 * Math.sin(time * 4.3 + y)]]
    : kind === 'crystal' ? [[T / 2 + (v % 2 ? -4 : 5), OFF + 128 - 18, 30, '255,120,200', 0.4 + 0.12 * Math.sin(time * 1.1 + x * 0.7)]]
    : kind === 'window' ? [[T / 2, WIN_Y, 26, skyGlow(), 0.26 + 0.06 * Math.sin(time * 1.1 + x)]]
    : null;
  if (!lights) return;
  for (const [lx, ly, lr, col, a] of lights) {
    const { x: cx, y: cy, s } = P.ground(x0 + lx, y1, PH - ly); const R = lr * s;   // 飾りの絵の、その所に（前は、面の左上からの割合で決めていて、画面の端の飾りほど、光がずれていた。2026-12-27）
    const gi = glowImg(col);
    if (gl) glQuad(gi, { x: cx - R, y: cy - R }, { x: cx + R, y: cy - R }, { x: cx + R, y: cy + R }, { x: cx - R, y: cy + R }, 0, 0, gi.width, gi.height, [1, 1, 1, a * alpha], 'add');
    else { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * alpha; g.drawImage(gi, cx - R, cy - R, R * 2, R * 2); g.restore(); }
  }
}

/** 床に落ちる、飾りの光（窪みのろうそく・水晶）。床の絵（平らな面）に */
export function drawCryptPools(g, map, x0, x1, y0, y1, T, time) {
  if (!canMake()) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let y = Math.max(0, y0 - 2); y <= Math.min(map.h - 1, y1 + 1); y++) {
    for (let x = Math.max(0, x0 - 2); x <= Math.min(map.w - 1, x1 + 2); x++) {
      const i = y * map.w + x;
      if (!map.explored[i] || domainCovers(map, x, y)) continue;
      const kind = cryptPropAt(map, x, y);
      if (kind !== 'alcove' && kind !== 'crystal') continue;
      const vis = map.visible[i] ? 1 : 0.4;
      const col = kind === 'alcove' ? '255,170,130' : '255,110,190';
      const f = kind === 'alcove' ? 1 + 0.03 * Math.sin(time * 2.6 + x) : 1 + 0.06 * Math.sin(time * 1.1 + x * 0.7);
      const cx = x * T + T / 2; const cy = (y + 1) * T + T * 0.2;
      const R = T * 1.8 * f;
      const gr = g.createRadialGradient(cx, cy, 2, cx, cy, R);
      gr.addColorStop(0, `rgba(${col},${(0.2 * vis).toFixed(3)})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(cx - R, cy - R * 0.7, R * 2, R * 1.4);
    }
  }
  g.restore();
}

// ---------------- 床の飾り（覚えた床の絵に、1 度だけ） ----------------
const roomCache = new WeakMap();
/** 部屋ごとの飾り：絨毯（rug）・魔法陣（circle）・なし */
export function roomDeco(map, room) {
  let m = roomCache.get(map);
  if (!m) { m = new Map(); roomCache.set(map, m); }
  let d = m.get(room);
  if (d === undefined) {
    d = null;
    if (!room.blocker && room.w >= 6 && room.h >= 5 && !['bath', 'library', 'aqueduct', 'fungus'].includes(map.terrain)) {
      const h = tileHash(room.x, room.y, 1341);
      if (h < 0.4 && room.w >= 7) d = { type: 'rug', x0: room.x + 2, y0: room.y + 2, x1: room.x + room.w - 2, y1: room.y + room.h - 2, pal: Math.floor(tileHash(room.x, room.y, 1342) * 3) };
      else if (h < 0.7) d = { type: 'circle', cx: room.x + room.w / 2, cy: room.y + room.h / 2, r: Math.min(room.w, room.h) / 2 - 1.2 };
      if (d?.type === 'rug' && (d.x1 - d.x0 < 3 || d.y1 - d.y0 < 2)) d = null;
      // 段（高台・窪地）・階段・置き物のかかる部屋には敷かない（段の縁で、絵が切れて見える）
      if (d) {
        const bx0 = d.type === 'rug' ? d.x0 : Math.floor(d.cx - d.r - 0.5), bx1 = d.type === 'rug' ? d.x1 - 1 : Math.ceil(d.cx + d.r);
        const by0 = d.type === 'rug' ? d.y0 : Math.floor(d.cy - d.r - 0.5), by1 = d.type === 'rug' ? d.y1 - 1 : Math.ceil(d.cy + d.r);
        const h0 = map.height ? map.height[by0 * map.w + bx0] : 0;
        for (let yy = by0; yy <= by1 && d; yy++) for (let xx = bx0; xx <= bx1; xx++) {
          const i = yy * map.w + xx;
          if (map.tiles[i] !== TILE.FLOOR || map.deco[i] || (map.height && map.height[i] !== h0)) { d = null; break; }
        }
      }
    }
    m.set(room, d);
  }
  return d;
}
const RUG = [['#6a1e44', '#8e2a5a', '#d8a850'], ['#3e1e5a', '#5a2e7e', '#d8a850'], ['#7a2438', '#a03650', '#e8c070']];

function paintRug(g, d, x, y, T) {
  const [base, mid, gold] = RUG[d.pal];
  const X0 = d.x0 * T + 4, Y0 = d.y0 * T + 4, X1 = d.x1 * T - 4, Y1 = d.y1 * T - 4;
  g.save();
  g.beginPath(); g.rect(x * T, y * T, T, T); g.clip();
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(X0 + 2, Y0 + 3, X1 - X0, Y1 - Y0);
  g.fillStyle = base; g.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  // 縁の帯
  g.strokeStyle = gold; g.lineWidth = 3; g.strokeRect(X0 + 6, Y0 + 6, X1 - X0 - 12, Y1 - Y0 - 12);
  g.strokeStyle = mid; g.lineWidth = 6; g.strokeRect(X0 + 13, Y0 + 13, X1 - X0 - 26, Y1 - Y0 - 26);
  // 中の模様：ひし形の格子に小さなハート
  g.save();
  g.beginPath(); g.rect(X0 + 18, Y0 + 18, X1 - X0 - 36, Y1 - Y0 - 36); g.clip();
  const S = 32;
  g.strokeStyle = 'rgba(216,168,80,0.35)'; g.lineWidth = 1;
  for (let k = -40; k < 80; k++) {
    g.beginPath(); g.moveTo(X0 + k * S, Y0); g.lineTo(X0 + k * S + (Y1 - Y0), Y1); g.stroke();
    g.beginPath(); g.moveTo(X0 + k * S, Y0); g.lineTo(X0 + k * S - (Y1 - Y0), Y1); g.stroke();
  }
  for (let yy = Y0 + S / 2; yy < Y1; yy += S) for (let xx = X0 + ((Math.round((yy - Y0 - S / 2) / S) % 2) ? S : S / 2); xx < X1; xx += S) {
    if (xx < x * T - 10 || xx > x * T + T + 10 || yy < y * T - 10 || yy > y * T + T + 10) continue;
    heartPath(g, xx, yy, 4); g.fillStyle = 'rgba(255,140,190,0.5)'; g.fill();
  }
  g.restore();
  // 真ん中の大きなハートの紋章
  const cx = (X0 + X1) / 2; const cy = (Y0 + Y1) / 2;
  heartPath(g, cx, cy, Math.min(X1 - X0, Y1 - Y0) * 0.16);
  g.fillStyle = mid; g.fill(); g.strokeStyle = gold; g.lineWidth = 2; g.stroke();
  // すり切れ（人がよく歩くところ）
  for (let k = 0; k < 5; k++) {
    const sx = x * T + tileHash(x, y, 1350 + k) * T; const sy = y * T + tileHash(x, y, 1360 + k) * T;
    if (sx < X0 || sx > X1 || sy < Y0 || sy > Y1) continue;
    const gr = g.createRadialGradient(sx, sy, 0, sx, sy, 10);
    gr.addColorStop(0, 'rgba(30,10,30,0.25)'); gr.addColorStop(1, 'rgba(30,10,30,0)');
    g.fillStyle = gr; g.fillRect(sx - 10, sy - 10, 20, 20);
  }
  // 房（短い辺）
  g.fillStyle = gold;
  for (const fy of [Y0 - 4, Y1]) for (let fx = X0 + 3; fx < X1 - 2; fx += 5) g.fillRect(fx, fy, 1.5, 4);
  g.restore();
}
function paintCircle(g, d, x, y, T) {
  const cx = d.cx * T; const cy = d.cy * T; const R = d.r * T;
  if (R < T) return;
  g.save();
  g.beginPath(); g.rect(x * T, y * T, T, T); g.clip();
  const glow = (w, a) => { g.strokeStyle = `rgba(255,120,200,${a})`; g.lineWidth = w; };
  // にじむ光
  const gr = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.1);
  gr.addColorStop(0, 'rgba(255,100,180,0.10)'); gr.addColorStop(0.8, 'rgba(255,100,180,0.06)'); gr.addColorStop(1, 'rgba(255,100,180,0)');
  g.fillStyle = gr; g.fillRect(cx - R * 1.2, cy - R * 1.2, R * 2.4, R * 2.4);
  for (const [rr, w] of [[R, 2.5], [R - 9, 1.2], [R * 0.62, 1.5]]) {
    glow(w + 4, 0.12); g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.stroke();
    glow(w, 0.6); g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.stroke();
  }
  // 文字の帯（点と短い線）
  g.fillStyle = 'rgba(255,170,220,0.55)';
  const nr = Math.floor((Math.PI * 2 * (R - 4.5)) / 9);
  for (let k = 0; k < nr; k++) {
    const a = (k / nr) * Math.PI * 2;
    const px = cx + Math.cos(a) * (R - 4.5); const py = cy + Math.sin(a) * (R - 4.5);
    const t = tileHash(k, 0, 1371);
    if (t < 0.4) g.fillRect(px - 1, py - 1, 2, 2);
    else { g.save(); g.translate(px, py); g.rotate(a + Math.PI / 2); g.fillRect(-2.5, -0.6, 5, 1.2); if (t > 0.75) g.fillRect(-0.6, -2.5, 1.2, 5); g.restore(); }
  }
  // 星形（ハートの角を結ぶ）と、真ん中のハート
  glow(1.4, 0.45);
  g.beginPath();
  for (let k = 0; k <= 5; k++) { const a = -Math.PI / 2 + ((k * 2) % 5) * ((Math.PI * 2) / 5); const px = cx + Math.cos(a) * R * 0.62; const py = cy + Math.sin(a) * R * 0.62; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
  g.stroke();
  heartPath(g, cx, cy + R * 0.04, R * 0.2);
  g.fillStyle = 'rgba(255,110,180,0.25)'; g.fill(); glow(1.6, 0.7); g.stroke();
  // 外の小さなハート（星の先）
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + k * ((Math.PI * 2) / 5);
    heartPath(g, cx + Math.cos(a) * R * 0.81, cy + Math.sin(a) * R * 0.81, 5);
    g.fillStyle = 'rgba(255,160,210,0.6)'; g.fill();
  }
  g.restore();
}
const wallN = (map, x, y) => map.tileAt(x, y - 1) === TILE.WALL;
function nearWall(map, x, y) {
  return map.tileAt(x, y - 1) === TILE.WALL || map.tileAt(x - 1, y) === TILE.WALL || map.tileAt(x + 1, y) === TILE.WALL || map.tileAt(x, y + 1) === TILE.WALL;
}
/** 床の飾り（敷石の上に。床の絵を覚えるときに 1 度だけ） */
export function drawCryptFloorDecor(g, map, x, y, T) {
  if (!canMake()) return;
  if (map.tileAt(x, y) !== TILE.FLOOR || map.decoAt?.(x, y)) return;
  const px = x * T; const py = y * T;
  const room = map.roomAt?.(x, y);
  const d = room ? roomDeco(map, room) : null;
  let onRug = false;
  if (d?.type === 'rug' && x >= d.x0 && x < d.x1 && y >= d.y0 && y < d.y1) { paintRug(g, d, x, y, T); onRug = true; }
  if (d?.type === 'circle') paintCircle(g, d, x, y, T);
  let n = 0;
  const r = () => tileHash(x, y, 1400 + n++);
  // 壁ぎわの苔（北の壁の足もと）
  if (wallN(map, x, y) && !onRug && r() < 0.45) {
    for (let k = 0; k < 7; k++) {
      const mx = px + r() * (T - 6); const mh = 2 + r() * 5;
      g.fillStyle = r() < 0.7 ? 'rgba(80,140,96,0.5)' : 'rgba(255,130,190,0.45)';
      g.fillRect(mx, py, 4 + r() * 6, mh);
    }
  }
  if (onRug) return;
  const h = tileHash(x, y, 1390);
  const wall = nearWall(map, x, y);
  if (wall && h < 0.1) {
    // 壁ぎわの小さな灯り（上から見た、丸いろうそく。床に置いた灯りの輪）
    const bx = px + 16 + r() * (T - 32); const by = py + 16 + r() * (T - 32);
    const halo = g.createRadialGradient(bx, by, 1, bx, by, 22);
    halo.addColorStop(0, 'rgba(255,170,150,0.35)'); halo.addColorStop(1, 'rgba(255,120,180,0)');
    g.fillStyle = halo; g.fillRect(bx - 22, by - 22, 44, 44);
    for (const [dx, dy, rr, c] of [[-6, 2, 4.2, '#ff9cc8'], [4, -3, 5, '#f6d8e6'], [6, 6, 3.4, '#ffb8d8']]) {
      g.fillStyle = 'rgba(20,6,20,0.45)'; g.beginPath(); g.arc(bx + dx + 1, by + dy + 1.5, rr, 0, Math.PI * 2); g.fill();
      g.fillStyle = c; g.beginPath(); g.arc(bx + dx, by + dy, rr, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.arc(bx + dx - rr * 0.3, by + dy - rr * 0.3, rr * 0.45, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(bx + dx, by + dy, 1.4, 0, Math.PI * 2); g.fill();
    }
  } else if (wall && h < 0.32) {
    // 小石・崩れたかけら
    for (let k = 0; k < 6; k++) {
      const sx = px + r() * (T - 8); const sy = py + r() * (T - 8); const s = 2 + r() * 4;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(sx + 1, sy + 1.5, s, s * 0.7);
      g.fillStyle = r() < 0.5 ? '#6e5e94' : '#54467a'; g.fillRect(sx, sy, s, s * 0.7);
      g.fillStyle = 'rgba(255,240,255,0.2)'; g.fillRect(sx, sy, s, 1);
    }
  } else if (h > 0.9) {
    // 花びら（どこからか、薔薇の）
    for (let k = 0; k < 5; k++) {
      const sx = px + 6 + r() * (T - 12); const sy = py + 6 + r() * (T - 12);
      g.fillStyle = r() < 0.5 ? '#ff6aa8' : '#ffa0c8';
      g.beginPath(); g.ellipse(sx, sy, 3.2, 1.8, r() * Math.PI, 0, Math.PI * 2); g.fill();
    }
  } else if (h > 0.86 && !room) {
    // 排水の格子（通路）
    const gx = px + T / 2 - 12; const gy = py + T / 2 - 8;
    g.fillStyle = '#120a1a'; g.fillRect(gx, gy, 24, 16);
    g.fillStyle = '#5a4e70'; for (let k = 0; k <= 5; k++) g.fillRect(gx + k * 4.6, gy, 1.6, 16);
    g.strokeStyle = '#6e6288'; g.lineWidth = 1.5; g.strokeRect(gx, gy, 24, 16);
    g.fillStyle = 'rgba(255,120,190,0.12)'; g.fillRect(gx + 2, gy + 2, 20, 12);
  } else if (h > 0.83) {
    // 水たまり（天井からの滴り。桃色の灯りが映る）
    const sx = px + T / 2 + (r() - 0.5) * 16; const sy = py + T / 2 + (r() - 0.5) * 16;
    g.fillStyle = 'rgba(14,8,30,0.55)'; g.beginPath(); g.ellipse(sx, sy, 16 + r() * 6, 8 + r() * 3, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,150,210,0.22)'; g.beginPath(); g.ellipse(sx - 4, sy - 2, 7, 2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(220,210,255,0.3)'; g.fillRect(sx + 3, sy + 1, 5, 1);
  } else if (h > 0.81) {
    // チョークのハートの落書き（誰かの、印）
    heartPath(g, px + T / 2, py + T / 2, 9);
    g.strokeStyle = 'rgba(255,200,230,0.45)'; g.lineWidth = 1.2; g.stroke();
    g.beginPath(); g.moveTo(px + T / 2 - 14, py + T / 2 + 12); g.lineTo(px + T / 2 + 14, py + T / 2 - 10); g.stroke();
    g.fillStyle = 'rgba(255,200,230,0.45)'; g.beginPath(); g.moveTo(px + T / 2 + 16, py + T / 2 - 12); g.lineTo(px + T / 2 + 9, py + T / 2 - 10); g.lineTo(px + T / 2 + 13, py + T / 2 - 5); g.closePath(); g.fill();   // 矢じり（ハートを射ぬく矢）
  }
}

/** 確かめ用：飾りの絵を全部（work/stageshot.mjs --sheet） */
export function cryptPropImages(T = 64) {
  const out = [];
  for (const k of KINDS) for (let v = 0; v < VARS[k]; v++) out.push({ name: `${k}${v}`, img: propImg(k, v, T) });
  return out;
}
