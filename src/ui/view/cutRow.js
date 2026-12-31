// File: src/ui/view/cutRow.js
// 溶けた壁の、切り口（2026-12-28）：主人公より手前の行の壁は、主人公のまわりだけ溶ける（ui/wallMelt.js）。主人公の行の壁は溶けない。
//   壁は箱の上面と、床に面した側しか描かないので、壁のかたまりの中は空。前は、溶けた所から中がのぞけて、上面だけが宙に浮き、
//   その下に、奥の地面・夕焼けのもや・となりの壁の切れはしが見えた。
//   溶ける行と溶けない行の境目に、中のつまった面を 1 枚立てる。歩いているあいだは、行のあいだで入れ替わる（穴の効き方と同じ式）
import { persp } from '../perspective.js';
import { glFx, glQuad } from '../glScene.js';
import { clamp01 } from '../../core/util.js';
import { tileHash } from '../mapRealism.js';
import { seenDist } from '../voidScenery.js';
import { art } from '../dungeonRealism.js';
import { paintFace } from '../relief/faceArt.js';
import { sectionOf } from '../relief/styles.js';
import { stoneLookOf } from '../terrains/stoneLook.js';
import { buildingAt, furnOf } from '../district3d.js';
import { mansionTallAt } from '../mansion3d.js';
import { gardenTopAt, gardenCorridorWallAt, HEDGE_H } from '../garden3d.js';
import { castlePropAt } from '../castle3d.js';
import { isLagoon, lagoonGlass } from '../lagoon3d.js';
import { groveCut } from '../east/grove.js';
import { groveAt, WOODS } from '../east/woods.js';
import { TILE, DECO } from '../../dungeon/tiles.js';

const FAR = 4;   // 見た所から何マスまで、部屋のあいだの上面があるか（ui/voidScenery.js の R）
/** #rrggbb → GPU の色（k：明るさ） */
const hex01 = (c, k) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255) * k);

/** (x, y) → 中のつまった壁の、上面の高さ（0：床・置き物・まだ描いていない所） */
function massTop(view, F) {
  const { map, exp, PC, WH, mansion, brothel, city, cityT, wallHs } = F;
  if (F.outdoorCity) return (x, y) => (buildingAt(map, x, y, cityT) ? wallHs : 0);
  const H = view.voidWH(map, PC, WH, mansion, brothel, exp);
  return (x, y) => {
    const cx = Math.max(0, Math.min(map.w - 1, x)), cy = Math.max(0, Math.min(map.h - 1, y)), out = Math.max(Math.abs(x - cx), Math.abs(y - cy)), i = cy * map.w + cx;
    if (seenDist(map, cx, cy) + out > FAR) return 0;
    if (out) return H;
    const d = map.deco[i];
    if (map.tiles[i] !== TILE.WALL || map.height?.[i] < 0) return 0;
    if (mansion ? d && !mansionTallAt(map, exp, x, y) : city ? furnOf(d) || d === DECO.HEDGE || d === DECO.DOMPROP : d && d !== DECO.SHELF && d !== DECO.MIRROR) return 0;
    if (brothel && castlePropAt(map, x, y)) return 0;
    if (!map.explored[i] || !map.edge[i]) return H;
    return mansion ? gardenTopAt(exp, map, x, y, wallHs) : city ? wallHs : F.topAt?.(x, y) ?? H;
  };
}

/** 地下の仕切り・柱・本棚（2026-12-31）：(x, y) → 中のつまった物の高さ（0：床・まだ見ていない所） */
function massLow(view, F) {
  const { map, PC, WH, city } = F;
  return (x, y) => {
    if (x < 0 || y < 0 || x >= map.w || y >= map.h) return 0;
    const i = y * map.w + x, d = map.deco[i];
    if (map.tiles[i] !== TILE.WALL || !(map.height?.[i] < 0) || !map.explored[i] || (d && d !== DECO.SHELF)) return 0;
    const wb = -map.height[i] * F.RH;
    return (city ? wb : Math.min(WH, wb)) * (d === DECO.SHELF ? PC.shelfK ?? 0.6 : 1);
  };
}

/** 切り口の面：積んだ石の絵を、1 マスの高さごとに重ねる。上ほど明るく、足もとほど暗い。上のはしに、明るいふち（ここで切れている、と分かるように）。base：足もとの高さ・k：明るさ */
function sectionFace(img, x0, x1, wy, h, T, line, a, base = 0, k = 1, kr = k) {   // kr：右のはしの明るさ（k は左）
  const G = (x, z) => persp.ground(x, wy, base + z), lit = (z) => (0.3 + 0.52 * (z / h) ** 1.2) * k, R = Math.max(1, Math.round(img.height / T)), u = img.height / R;   // R：縦に何段ぶんの絵か（2026-12-31。段ごとに違う絵）
  for (let top = h, n = 0; top > 0; top -= T, n = (n + 1) % R) {
    const bot = Math.max(0, top - T), c = (z, m) => { const q = lit(z) * m; return [q, q, q, a]; }, r = kr / k;
    glQuad(img, G(x0, top), G(x1, top), G(x1, bot), G(x0, bot), 0, n * u, img.width, (n + (top - bot) / T) * u, [c(top, 1), c(top, r), c(bot, r), c(bot, 1)]);
  }
  const c = [...line.map((v) => v * k), a], d = [...line.map((v) => v * kr), a];
  glQuad(null, G(x0, h), G(x1, h), G(x1, h - 4), G(x0, h - 4), 0, 0, 0, 0, [c, d, d, c]);
}

/** 林の切り口（2026-12-31。竹林の小道・縁日の参道）：壁の高さぶんの、幹の絵。足もとほど暗い */
function woodsFace(img, x0, x1, wy, h, a) {
  const G = (x, z) => persp.ground(x, wy, z), N = 4, c = (k) => { const q = 0.92 - 0.5 * k; return [q, q, q, a]; };
  for (let k = 0; k < N; k++) glQuad(img, G(x0, h * (1 - k / N)), G(x1, h * (1 - k / N)), G(x1, h * (1 - (k + 1) / N)), G(x0, h * (1 - (k + 1) / N)), 0, (img.height * k) / N, img.width, (img.height * (k + 1)) / N, [c(k / N), c(k / N), c((k + 1) / N), c((k + 1) / N)]);
}
/** 生け垣の切り口：暗い葉のかたまりと、中の枝 */
const hedgeCut = (T) => art(`cutHedge:${T}`, T, T, (g) => {
  g.fillStyle = '#12240f'; g.fillRect(0, 0, T, T);
  g.strokeStyle = '#3a2a1c'; g.lineWidth = 1.6;
  for (let k = 0; k < 5; k++) { const x = T * tileHash(k, 1, 6101); g.beginPath(); g.moveTo(x, T); g.quadraticCurveTo(x + (tileHash(k, 2, 6101) - 0.5) * 22, T * 0.5, x + (tileHash(k, 3, 6101) - 0.5) * 30, 0); g.stroke(); }
  for (let k = 0; k < 46; k++) { g.fillStyle = ['#1d3a1a', '#28501f', '#17301a'][k % 3]; g.beginPath(); g.ellipse(T * tileHash(k, 4, 6101), T * tileHash(k, 5, 6101), 4.6, 2.2, tileHash(k, 6, 6101) * 3, 0, Math.PI * 2); g.fill(); }
});

/** 庵と社の切り口（2026-12-31）：土壁と、中の横木（前は、林と同じ深い緑の板だった） */
const homeCut = (T) => art(`cutHome:${T}`, T, T, (g) => {
  g.fillStyle = '#8c6f54'; g.fillRect(0, 0, T, T);
  for (let k = 0; k < 44; k++) { g.fillStyle = k % 2 ? 'rgba(58,38,24,0.32)' : 'rgba(222,190,146,0.28)'; g.fillRect(T * tileHash(k, 1, 6401) - 4, T * tileHash(k, 2, 6401), 4 + 9 * tileHash(k, 3, 6401), 1.8); }
  g.fillStyle = '#573c28'; g.fillRect(0, T * 0.4, T, T * 0.16); g.fillStyle = 'rgba(255,222,176,0.26)'; g.fillRect(0, T * 0.4, T, 1.8); g.fillStyle = 'rgba(20,10,6,0.4)'; g.fillRect(0, T * 0.56, T, 2.4);
});

/** 本棚の切り口（地下の書庫）：暗い棚板と、本の小口 */
const shelfCut = (T) => art(`cutShelf:${T}`, T, T, (g) => {
  g.fillStyle = '#1c120c'; g.fillRect(0, 0, T, T);
  for (let r = 0; r < 2; r++) {
    const y = (T / 2) * r;
    for (let x = 1, k = 0; x < T - 3; k++) {
      const bw = 4 + tileHash(k, r, 6203) * 5, bh = T * (0.3 + 0.1 * tileHash(k, r, 6204));
      g.fillStyle = ['#4a3426', '#57402c', '#3e2c22', '#5a4636'][Math.floor(tileHash(k, r, 6205) * 4)];
      g.fillRect(x, y + T * 0.44 - bh, bw, bh);
      x += bw + 1.2;
    }
    g.fillStyle = '#3a2618'; g.fillRect(0, y + T * 0.44, T, T * 0.06);
  }
});

/** 水の都の白い家と御殿の切り口：漆喰の中の、うす紫の石積み（2026-12-31：前は、2 色の板で、焦げ茶の 1 枚に見えた） */
const lagoonCut = (T) => art(`cutLagoon:${T}`, T, T, (g) => {
  g.fillStyle = '#7b7299'; g.fillRect(0, 0, T, T);
  for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) {
    const w = T / 2, h = T / 4, x = c * w + (r % 2) * (w / 2);
    g.fillStyle = ['#b9b0d0', '#c4bbda', '#aea5c7'][Math.floor(tileHash(c + 3, r, 6301) * 3)]; g.fillRect(x + 1.2, r * h + 1.2, w - 2.4, h - 2.4);
    g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x + 1.2, r * h + 1.2, w - 2.4, 1.4);
    g.fillStyle = 'rgba(60,48,100,0.25)'; g.fillRect(x + 1.2, r * h + h - 4, w - 2.4, 2.6);
  }
});

/** 庭園の階の、中が葉のかたまりの所：植え込み・通路の背の高い生け垣・まだ見えていない奥（塀はれんがのまま） */
const gardenLeafAt = (exp, map, x, y) => {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return exp?.mansion?.theme === 'garden';
  const i = y * map.w + x, d = map.deco[i];
  return d === DECO.HEDGE || (!d && exp?.mansion?.theme === 'garden' && (!map.explored[i] || !map.edge[i] || gardenCorridorWallAt(exp, map, x, y)));
};

/** 1 行ぶん（その行の壁のあと、キャラの前に） */
export function drawCutRow(view, F, y) {
  const hp = view.heroPos;
  const low = F.cellarK > 0.5;
  if (!hp || !F.gl || F.meadow || F.isle || (low && !F.under)) return;
  const a = clamp01(y + 1 - hp.y) - clamp01(y - hp.y);
  if (a <= 0.01) return;
  const { map, exp, T, camX, camYt } = F, top = low ? F.massLow ??= massLow(view, F) : F.massTop ??= massTop(view, F), wy = (y + 1) * T - camYt;
  const kind = F.mansion ? 'mansion' : F.brothel ? 'brothel' : F.city ? 'city' : 'dungeon';
  const lag = isLagoon(F.cityT);
  if (lag && lagoonGlass(F.cityT)) return;   // 硝子の温室：ガラスは、中がつまっていない
  const hedge = F.brothel && view._castle?.theme === 'garden' && !low;   // 城門前の庭：生け垣の中は、葉と枝（2026-12-31）
  const K = F.brothel ? 0.8 : 1;   // 暗い城の中では、控えめに
  glFx(y, 0, F.farFog(y));
  for (let x = F.xa; x <= F.xb; x++) {
    const h = Math.min(top(x, y), top(x, y + 1));   // となりより高い分は、壁の側で面を描いてある
    if (!h) continue;
    const x0 = x * T - camX;
    if (!low && WOODS.has(F.cityT) && groveAt(map, x, y)) woodsFace(groveCut(map, x, y), x0, x0 + T, wy, h, a);
    else if (!low && WOODS.has(F.cityT)) sectionFace(homeCut(T), x0, x0 + T, wy, h, T, [0.62, 0.5, 0.36], a);
    else if (hedge) sectionFace(hedgeCut(T), x0, x0 + T, wy, h, T, [0.16, 0.3, 0.14], a);
    else if (!low && F.mansion && map.deco[y * map.w + x] === DECO.SHELF) sectionFace(shelfCut(T), x0, x0 + T, wy, h, T, [0.44, 0.3, 0.2], a);   // 書庫の、壁いっぱいの本棚（2026-12-31。前は、本棚の中が石積みだった）
    else if (!low && F.mansion && h <= HEDGE_H.tall && gardenLeafAt(exp, map, x, y)) sectionFace(hedgeCut(T), x0, x0 + T, wy, h, T, [0.2, 0.38, 0.17], a);   // 庭園の生け垣（2026-12-31。同じく）
    else if (low && map.deco[y * map.w + x] === DECO.SHELF) sectionFace(shelfCut(T), x0, x0 + T, wy, h, T, [0.34, 0.24, 0.16], a, map.height[y * map.w + x] * F.RH, K);
    else if (stoneLookOf(map)?.sect) sectionFace(stoneLookOf(map).sect(T, x), x0, x0 + T, wy, h, T, [0.44, 0.38, 0.32], a, low ? map.height[y * map.w + x] * F.RH : 0, K);   // 光るきのこの洞：土と石（2026-12-31）
    else if (!lag || low) {
      const S = sectionOf(view.reliefAt(map, exp, x, y, kind, F.RH || 30));
      // 学園（2026-12-31）：床からはなれた、かたまりの奥ほど暗く（部屋のあいだの広い壁が、大きな 1 枚の壁に見えないように）
      const open = (q) => !top(q, y) || !top(q, y + 1), deep = (e) => (open(e - 1) || open(e) ? 1 : open(e - 2) || open(e + 1) ? 0.74 : open(e - 3) || open(e + 2) ? 0.55 : 0.44);   // e：マスの境目
      sectionFace(art(`cutSec:${S.id}:${T}`, T, T, (g) => paintFace(g, T, T, S)), x0, x0 + T, wy, h, T, hex01(S.line, 0.62), a, low ? map.height[y * map.w + x] * F.RH : 0, S.deep && !low ? deep(x) : K, S.deep && !low ? deep(x + 1) : K);
    } else sectionFace(lagoonCut(T), x0, x0 + T, wy, h, T, [0.86, 0.8, 0.94], a);
  }
  glFx();
}
