// File: src/ui/span3d.js
// 立体の橋（2026-12-10）：高さの表から「両がわが低い 1 マス幅の通り道」を見つけて、箱ではなく橋に描く。
//   ・渡り廊下（両端の塔を結ぶ高い通路）：アーチの橋脚。アーチのあいだから、奥の床・キャラが見える
//   ・奈落の裂け目の橋（高さ 0。両がわが深い穴）：穴の壁のかわりに、アーチの橋の面。アーチの下は、底の闇
//   橋の形はステージ・マップごと（style）：stone 石橋／iron 鉄の渡り廊下／lacquer 朱塗りの太鼓橋／wood 木の橋／
//     rope 綱の吊り橋（草原）／steel ネオンの鉄橋（街区）／marble 大理石の回廊橋（屋敷）／rose 薔薇色の大理石（淫魔城）
//   奥の手すりは床といっしょに（drawSpanPersp）、手前の手すりはキャラのあと（drawSpanFrontRow）に描く
import { levelAt, stairAt } from '../dungeon/levels.js';
import { tileHash } from './mapRealism.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { canMake } from '../core/util.js';
import { heartPath } from './voidScenery.js';
import { leaning } from './drawKit.js';
import { inMap } from '../dungeon/gridMath.js';
import { TILE } from '../dungeon/tiles.js';
import { cellBox } from './cellBox.js';
import { meltLayer } from './meltLayer.js';
import { topKind } from './wallMelt.js';

const cache = gpuCache(new Map());
/**
 * 橋の 1 マスを、主人公・女の子の体の所だけ溶かして描く（2026-12-31。橋の下・奥にいる子が、桁や手すりに隠れて見えなかった）
 *   橋の上にいる子の穴は、同じ高さなので、あかない（ui/wallMelt.js の topKind）
 */
function meltSpan(g, P, sp, x, y, T, cam, RH, alpha, draw) {
  const lo = Math.min(0, sp.own, sp.n ?? 0, sp.s ?? 0, sp.w ?? 0, sp.e ?? 0);
  const box = cellBox(P, x, y, T, cam.x, cam.y, { mx: 0.5, back: 0.5, front: 0.5, h0: lo * RH - 20, h1: sp.own * RH + 100 });
  meltLayer(g, box, y, alpha, (gg, a) => { gg.save(); if (a < 1) gg.globalAlpha *= a; draw(gg); gg.restore(); }, 0, topKind(sp.own));
}
function art(key, w, h, paint) {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  paint(g);
  cache.set(key, c);
  return c;
}

/** 形ごとの色（face：橋の面・dark：目地・影・light：ふちの光・deck：床・rail：手すり・cap：笠木・lamp：灯の色 rgb） */
/** 石橋（地下水路の、苔の石橋も。2026-12-31） */
const isStone = (style) => style === 'stone' || style === 'moss';
export const SPAN_STYLES = {
  stone: { face: '#5c4b78', faceLo: '#3a2e52', dark: '#241a34', light: '#a796d8', deck: '#5a4c70', deckLine: '#3a2e4e', rail: '#76649a', cap: '#a596cc', lamp: '255,140,205', kind: 'baluster' },
  moss: { face: '#5c727c', faceLo: '#35474f', dark: '#16222a', light: '#c2d6da', deck: '#667c86', deckLine: '#2c3c45', rail: '#6d858e', cap: '#a7bdc2', lamp: '255,170,205', kind: 'baluster' },   // 地下水路（2026-12-31）
  iron: { face: '#3c3644', faceLo: '#26212c', dark: '#141018', light: '#9a90ae', deck: '#3a3442', deckLine: '#1c1822', rail: '#5c5468', cap: '#8a809c', lamp: '255,90,150', kind: 'bars', rivets: true },
  lacquer: { face: '#a8283e', faceLo: '#6a1424', dark: '#3a0a14', light: '#ff9aa8', deck: '#8a5a3a', deckLine: '#5a3620', rail: '#c0304a', cap: '#ffd36b', lamp: '255,170,120', kind: 'giboshi' },
  wood: { face: '#6e4a2e', faceLo: '#4a2e1a', dark: '#24160c', light: '#c99a6a', deck: '#8a6040', deckLine: '#4e321e', rail: '#7a5434', cap: '#b8885a', lamp: '255,190,120', kind: 'post' },
  rope: { face: '#6e4a2e', faceLo: '#4a2e1a', dark: '#24160c', light: '#c99a6a', deck: '#8e6a44', deckLine: '#4e321e', rail: '#7a5434', cap: '#d8b884', lamp: '255,200,140', kind: 'rope' },
  steel: { face: '#3a3e52', faceLo: '#22253a', dark: '#10121e', light: '#9aa4d0', deck: '#34384c', deckLine: '#1a1c2a', rail: '#555a74', cap: '#ff4fa3', lamp: '255,80,170', kind: 'neon', rivets: true },
  marble: { face: '#e6d8e6', faceLo: '#b8a2bc', dark: '#6a5070', light: '#fff6fc', deck: '#ecdcea', deckLine: '#c4aac4', rail: '#f2e6f0', cap: '#d8b060', lamp: '255,214,150', kind: 'baluster' },
  rose: { face: '#c46a96', faceLo: '#8a3a64', dark: '#4a1430', light: '#ffd6ec', deck: '#d08aaa', deckLine: '#9a4a72', rail: '#e9a0c4', cap: '#ffd36b', lamp: '255,120,190', kind: 'heart' }
};

const spanCache = new WeakMap();

/**
 * 橋のマスか：{ dir: 'ew'（東西にのびる。北と南が低い）|'ns', own, lo: [手前・奥 / 西・東 の低い側の高さ] }。橋でなければ null
 *   高さの表は動かないので、地図ごとに覚えておく
 */
export function spanAt(map, x, y) {
  if (!map?.height || !inMap(map, x, y)) return null;
  let c = spanCache.get(map);
  if (!c) { c = new Map(); spanCache.set(map, c); }
  const k = y * map.w + x;
  if (c.has(k)) return c.get(k);
  let v = null;
  if (map.tiles[k] !== TILE.WALL && !stairAt(map, x, y)) {
    const own = levelAt(map, x, y);
    // 2026-12-18 ステージ 2：木の上の吊り橋（高さ 5 以上）は、両がわの木（壁のマス）も低い側に数える
    const canopy = ['meadow', 'district', 'east', 'academy'].includes(map.stageId) && own >= 5;   // 2026-12-18 ステージ 3：屋根の上の渡り橋も（両がわの建物）
    const low = (xx, yy) => {
      if (canopy && inMap(map, xx, yy) && map.tiles[yy * map.w + xx] === TILE.WALL && !map.height[yy * map.w + xx]) return 0;
      if (!inMap(map, xx, yy) || map.tiles[yy * map.w + xx] === TILE.WALL || stairAt(map, xx, yy)) return null;
      const h = levelAt(map, xx, yy);
      return own - h >= 2 ? h : null;
    };
    const n = low(x, y - 1), s = low(x, y + 1);
    const w = low(x - 1, y), e = low(x + 1, y);
    if (n != null && s != null && !(w != null && e != null)) v = { dir: 'ew', own, n, s };
    else if (w != null && e != null && !(n != null && s != null)) v = { dir: 'ns', own, w, e };
  }
  c.set(k, v);
  return v;
}

/** 床の高さ 0 の橋の床（真上からの絵）。dungeonView.floor3d から */
export function drawSpanDeck(g, style, sp, x, y, T) {
  if (!canMake()) return;
  const S = SPAN_STYLES[style] ?? SPAN_STYLES.stone;
  g.drawImage(deckImg(style, S, sp.dir, Math.floor(tileHash(x, y, 4401) * 4), T), x * T, y * T, T, T);
}

function deckImg(style, S, dir, v, T) {
  return art(`spanDeck:${style}:${dir}:${v}:${T}`, T, T, (g) => {
    const ew = dir === 'ew';
    g.fillStyle = S.deck;
    g.fillRect(0, 0, T, T);
    // 板・敷石：橋の向きに直交する継ぎ目
    g.strokeStyle = S.deckLine;
    g.lineWidth = 1.5;
    const across = isStone(style) || style === 'marble' || style === 'rose' ? 16 : style === 'iron' || style === 'steel' ? 8 : 10;
    for (let k = 0; k <= T; k += across) {
      g.beginPath();
      if (ew) { g.moveTo(k + 0.5, 0); g.lineTo(k + 0.5, T); } else { g.moveTo(0, k + 0.5); g.lineTo(T, k + 0.5); }
      g.stroke();
    }
    if (isStone(style) || style === 'marble' || style === 'rose') {   // 敷石は互い違いに
      for (let k = 0; k < T; k += across) {
        const off = ((k / across) % 2) * (T / 4);
        g.beginPath();
        if (ew) { g.moveTo(k, T / 2 + off - T / 8); g.lineTo(k + across, T / 2 + off - T / 8); } else { g.moveTo(T / 2 + off - T / 8, k); g.lineTo(T / 2 + off - T / 8, k + across); }
        g.stroke();
      }
    }
    if (style === 'iron' || style === 'steel') {   // 鉄の格子の床
      g.strokeStyle = 'rgba(0,0,0,0.4)';
      g.lineWidth = 1;
      for (let k = 2; k < T; k += 4) { g.beginPath(); if (ew) { g.moveTo(0, k); g.lineTo(T, k); } else { g.moveTo(k, 0); g.lineTo(k, T); } g.stroke(); }
    }
    for (let k = 0; k < 30; k++) {   // ざらつき
      g.fillStyle = k % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      g.fillRect(tileHash(k, v, 4402) * T, tileHash(v, k, 4403) * T, 2, 2);
    }
    // 両ふちの縁石（手すりの足もと）
    g.fillStyle = S.dark;
    if (ew) { g.fillRect(0, 0, T, 5); g.fillRect(0, T - 5, T, 5); } else { g.fillRect(0, 0, 5, T); g.fillRect(T - 5, 0, 5, T); }
    g.fillStyle = S.light;
    g.globalAlpha = 0.35;
    if (ew) { g.fillRect(0, 5, T, 1); g.fillRect(0, T - 6, T, 1); } else { g.fillRect(5, 0, 1, T); g.fillRect(T - 6, 0, 1, T); }
    g.globalAlpha = 1;
    if (style === 'rose' && v % 2 === 0) {   // 床のハートの象嵌
      g.fillStyle = 'rgba(255,214,236,0.55)';
      heartPath(g, T / 2, T / 2, 7);
      g.fill();
    }
  });
}

/**
 * 橋 1 マス（床・奥の手すり・橋の面）。P：persp。cam：{ x, y }（マスの絵のカメラ）。RH：1 段の高さ
 *   opt：{ style, dim, cap（高い橋の床の絵。無ければ橋の床の絵）, fill（裂け目の底：abyss/spring/books/oubliette）, time, alpha（濃さ）}
 */
export function drawSpanPersp(g, P, map, x, y, T, cam, RH, opt = {}) {
  if (!canMake()) return;
  const sp = spanAt(map, x, y);
  if (sp) meltSpan(g, P, sp, x, y, T, cam, RH, opt.alpha ?? 1, (gg) => paintSpan(gg, P, map, sp, x, y, T, cam, RH, opt));
}
function paintSpan(g, P, map, sp, x, y, T, cam, RH, opt) {
  const style = opt.style ?? 'stone';
  const S0 = SPAN_STYLES[style] ?? SPAN_STYLES.stone;
  const S = opt.dim ? dimStyle(S0) : S0;
  const x0 = x * T - cam.x, y0 = y * T - cam.y, x1 = x0 + T, y1 = y0 + T;
  const H = sp.own * RH;
  g.save();
  // 床（高い橋だけ。高さ 0 の橋は、床の絵で描いてある）
  if (sp.own > 0) {
    const img = deckImg(style, S0, sp.dir, Math.floor(tileHash(x, y, 4401) * 4), T);
    P.flat(g, img, 0, 0, T, T, x0, y0, x1, y1, H, 4);
    if (opt.dim) shade(g, [P.ground(x0, y0, H), P.ground(x1, y0, H), P.ground(x1, y1, H), P.ground(x0, y1, H)], 'rgba(0,0,0,0.45)');
  }
  if (sp.dir === 'ew') {
    railLine(g, P, x0, y0 + 4, x1, y0 + 4, H, S, style, { endA: !spanAt(map, x - 1, y), endB: !spanAt(map, x + 1, y), back: true, seed: x });
    const hBot = sp.s * RH;
    const clipY = sp.s < 0 ? rimLineY(P, map, x, y + 1, T, cam) : null;
    if (clipY != null) { g.save(); g.beginPath(); g.rect(-4000, -4000, 12000, 4000 + clipY); g.clip(); }
    archFace(g, P, { ax: x0, ay: y1, bx: x1, by: y1 }, H, hBot, S, style, { dark: hBot < 0, fill: opt.fill, time: opt.time ?? 0, endA: !spanAt(map, x - 1, y), endB: !spanAt(map, x + 1, y) });
    if (clipY != null) g.restore();
  } else {
    // 南北にのびる橋：見えている横の面（西・東）
    if (P.tx < x0) archFace(g, P, { ax: x0, ay: y0, bx: x0, by: y1 }, H, sp.w * RH, S, style, { dark: sp.w < 0, fill: opt.fill, time: opt.time ?? 0, side: 0.78, endA: !spanAt(map, x, y - 1), endB: !spanAt(map, x, y + 1) });
    if (P.tx > x1) archFace(g, P, { ax: x1, ay: y0, bx: x1, by: y1 }, H, sp.e * RH, S, style, { dark: sp.e < 0, fill: opt.fill, time: opt.time ?? 0, side: 0.7, endA: !spanAt(map, x, y - 1), endB: !spanAt(map, x, y + 1) });
  }
  g.restore();
}

/** 手前の手すり（キャラのあと。その行の橋ぜんぶ） */
export function drawSpanFrontRow(g, P, map, y, xa, xb, T, cam, RH, styleOf, alphaOf = null) {
  if (!canMake() || !map?.height || y < 0 || y >= map.h) return;
  for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
    const i = y * map.w + x;
    if (!map.explored[i]) continue;
    const sp = spanAt(map, x, y);
    if (!sp) continue;
    const style = styleOf(x, y);
    const S = map.visible[i] ? SPAN_STYLES[style] ?? SPAN_STYLES.stone : dimStyle(SPAN_STYLES[style] ?? SPAN_STYLES.stone);
    const x0 = x * T - cam.x, y0 = y * T - cam.y, x1 = x0 + T, y1 = y0 + T;
    const H = sp.own * RH;
    meltSpan(g, P, sp, x, y, T, cam, RH, alphaOf ? alphaOf(x, y) : 1, (gg) => {
      if (sp.dir === 'ew') { railLine(gg, P, x0, y1 - 4, x1, y1 - 4, H, S, style, { endA: !spanAt(map, x - 1, y), endB: !spanAt(map, x + 1, y), seed: x + 7 }); return; }
      railLine(gg, P, x0 + 4, y0, x0 + 4, y1, H, S, style, { endA: !spanAt(map, x, y - 1), endB: !spanAt(map, x, y + 1), seed: y });
      railLine(gg, P, x1 - 4, y0, x1 - 4, y1, H, S, style, { endA: !spanAt(map, x, y - 1), endB: !spanAt(map, x, y + 1), seed: y + 3 });
    });
  }
}

/** 穴の壁（北）を描かないか：北どなりが橋（levels の穴の 1 マス） */
export function spanAbove(map, x, y) {
  const sp = spanAt(map, x, y - 1);
  return Boolean(sp && sp.dir === 'ew');
}

function dimStyle(S) {
  const d = (c) => {
    if (!c.startsWith('#')) return c;
    const n = parseInt(c.slice(1), 16);
    const k = 0.55;
    return `rgb(${Math.round(((n >> 16) & 255) * k)},${Math.round(((n >> 8) & 255) * k)},${Math.round((n & 255) * k)})`;
  };
  const out = {};
  for (const [k, v] of Object.entries(S)) out[k] = typeof v === 'string' && v.startsWith('#') ? d(v) : v;
  return out;
}

function shade(g, pts, col) {
  g.fillStyle = col;
  g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const q of pts.slice(1)) g.lineTo(q.x, q.y); g.closePath(); g.fill();
}

/** 裂け目の南のふち（高さ 0 の床が始まる行）の画面の y。そこより下の橋の面は、ふちに隠れる */
function rimLineY(P, map, x, y, T, cam) {
  let ry = y;
  while (ry < map.h && map.tiles[ry * map.w + x] !== TILE.WALL && levelAt(map, x, ry) < 0 && !stairAt(map, x, ry)) ry++;
  return P.ground(x * T - cam.x, ry * T - cam.y, 0).y;
}

/**
 * アーチの面：A → B（ワールド。同じ高さの線）にそって、hTop（床）から hBot（下の床）まで。
 *   床の厚み（桁）＋ アーチの開口。dark：開口の向こうは底の闇（裂け目）。side：横の面の暗さ
 */
function archFace(g, P, L, hTop, hBot, S, style, { dark = false, fill = null, time = 0, side = 1, endA = false, endB = false } = {}) {
  const at = (t, h) => P.ground(L.ax + (L.bx - L.ax) * t, L.ay + (L.by - L.ay) * t, h);
  const slab = style === 'rope' ? 8 : style === 'iron' || style === 'steel' ? 10 : 14;
  if (style === 'rope' && hTop - hBot > 90) { suspension(g, at, hTop, S, L); return; }   // 2026-12-18：高い吊り橋は、下に橋脚の無い、綱で吊った板の橋
  const hs0 = hTop - slab;
  if (hs0 <= hBot + 4) {   // 低すぎる橋：桁だけ
    shade(g, [at(0, hTop), at(1, hTop), at(1, hBot), at(0, hBot)], S.face);
    return;
  }
  const p = style === 'rope' ? 0.04 : style === 'iron' || style === 'steel' ? 0.08 : 0.14;   // 橋脚の幅（両はしで半分ずつ）
  const span = hs0 - hBot;
  const hs = hBot + span * (style === 'lacquer' ? 0.25 : style === 'iron' || style === 'steel' ? 0.62 : 0.45);   // アーチの起点の高さ
  const hc = hs0 - Math.max(4, span * 0.06);                                                                    // アーチの頂の高さ
  const N = 12;
  const arc = [];
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    const t = p + (1 - 2 * p) * u;
    const hh = style === 'iron' || style === 'steel' ? hs + (hc - hs) * Math.min(1, Math.sin(u * Math.PI) * 1.6) : hs + (hc - hs) * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
    arc.push(at(t, hh));
  }
  // 開口の向こう
  if (dark) {
    const top = arc[N >> 1];
    const bot = at(0.5, hBot);
    const gr = g.createLinearGradient(0, top.y, 0, bot.y);
    const glow = fill === 'water' ? 'rgba(70,130,190,0.75)' : fill === 'spring' ? 'rgba(255,120,170,0.55)' : fill === 'books' ? 'rgba(120,70,40,0.7)' : fill === 'oubliette' ? 'rgba(90,20,40,0.7)' : 'rgba(150,40,120,0.55)';
    gr.addColorStop(0, 'rgba(6,0,12,0.96)');
    gr.addColorStop(0.7, 'rgba(14,4,24,0.94)');
    gr.addColorStop(1, glow);
    g.fillStyle = gr;
    g.beginPath();
    const a0 = at(p, hBot);
    g.moveTo(a0.x, a0.y);
    for (const q of arc) g.lineTo(q.x, q.y);
    const a1 = at(1 - p, hBot);
    g.lineTo(a1.x, a1.y);
    g.closePath();
    g.fill();
    if (fill === 'spring' || fill === 'abyss') {   // 底からの、ゆれる光
      const k = 0.5 + 0.5 * Math.sin(time * 1.7 + L.ax * 0.05);
      g.fillStyle = fill === 'spring' ? `rgba(255,170,210,${(0.12 + 0.1 * k).toFixed(3)})` : `rgba(255,90,180,${(0.08 + 0.08 * k).toFixed(3)})`;
      const m = at(0.5, hBot + span * 0.15);
      g.beginPath(); g.ellipse(m.x, m.y, Math.abs(a1.x - a0.x) * 0.35, Math.max(2, span * 0.05 * m.s), 0, 0, Math.PI * 2); g.fill();
    }
  }
  // 橋の面（桁から下。開口を抜いた形）
  const outline = [at(0, hTop), at(1, hTop), at(1, hBot), at(1 - p, hBot), ...arc.slice().reverse(), at(p, hBot), at(0, hBot)];
  const tTop = at(0.5, hTop), tBot = at(0.5, hBot);
  const gr = g.createLinearGradient(0, tTop.y, 0, tBot.y);
  gr.addColorStop(0, S.face);
  gr.addColorStop(1, S.faceLo);
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(outline[0].x, outline[0].y); for (const q of outline.slice(1)) g.lineTo(q.x, q.y); g.closePath(); g.fill();
  g.save();
  g.clip();
  // 石積みの目地・板・鋲
  g.strokeStyle = S.dark;
  g.globalAlpha = 0.55;
  g.lineWidth = Math.max(0.6, tTop.s * 1.1);
  if (isStone(style) || style === 'marble' || style === 'rose') {
    const course = 20;
    let row = 0;
    for (let h = hTop - slab; h > hBot; h -= course, row++) {
      const a = at(0, h), b = at(1, h);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      for (let t = row % 2 ? 0.25 : 0; t < 1; t += 0.5) {
        const c = at(t, h), d = at(t, Math.max(hBot, h - course));
        g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(d.x, d.y); g.stroke();
      }
    }
  } else if (style === 'wood' || style === 'rope' || style === 'lacquer') {
    for (let t = 0.1; t < 1; t += 0.2) {
      const c = at(t, hTop), d = at(t, hBot);
      g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(d.x, d.y); g.stroke();
    }
  } else {   // 鉄：斜めの筋交い
    const a = at(p, hs), b = at(0.5, hs0), c = at(1 - p, hs);
    g.lineWidth = Math.max(1, tTop.s * 3);
    g.beginPath(); g.moveTo(at(0, hBot).x, at(0, hBot).y); g.lineTo(b.x, b.y); g.lineTo(at(1, hBot).x, at(1, hBot).y); g.stroke();
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(c.x, c.y); g.stroke();
  }
  g.globalAlpha = 1;
  if (S.rivets) {
    g.fillStyle = S.light;
    for (let t = 0.06; t < 1; t += 0.11) { const q = at(t, hTop - slab * 0.5); g.fillRect(q.x - tTop.s, q.y - tTop.s, 2 * tTop.s, 2 * tTop.s); }
  }
  // 橋脚の陰（アーチの内がわ）
  for (const t of [p, 1 - p]) {
    const a = at(t, hs), b = at(t, hBot);
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = Math.max(1, a.s * 3);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  if (isStone(style)) stoneFaceDetail(g, at, hTop - slab, hBot, L, side);   // 切り石の色むら・面取り・雨だれ（2026-12-17）
  g.restore();
  if (isStone(style)) voussoirs(g, at, arc, p, hs, hc, N, S, dark);   // 迫石の輪・アーチの奥行き（2026-12-17）
  // アーチの縁（迫石・要石）
  if (style !== 'rope') {
    g.strokeStyle = S.light;
    g.globalAlpha = 0.5;
    g.lineWidth = Math.max(1, tTop.s * 2);
    g.beginPath(); g.moveTo(arc[0].x, arc[0].y); for (const q of arc) g.lineTo(q.x, q.y); g.stroke();
    g.globalAlpha = 1;
    if (isStone(style) || style === 'marble' || style === 'rose') {
      const kq = arc[N >> 1];
      const kw = 5 * kq.s;
      g.fillStyle = style === 'rose' ? '#ffd36b' : S.light;
      g.fillRect(kq.x - kw / 2, kq.y - kw * 1.2, kw, kw * 1.4);
      if (style === 'rose' || isStone(style)) { g.fillStyle = style === 'rose' ? '#ff4fa3' : 'rgba(255,120,190,0.9)'; heartPath(g, kq.x, kq.y - kw * 0.5, kw * 0.38); g.fill(); }
    }
  }
  // 桁（床の厚み）
  shade(g, [at(0, hTop), at(1, hTop), at(1, hTop - slab), at(0, hTop - slab)], S.face);
  // ふちの帯は、面の上の高さで決める（左右の端で奥行きがちがう橋もある。前は左の端の高さの横線で、右の端で、桁から外れていた。2026-12-27）
  const strip = (h1, h0, col) => shade(g, [at(0, h1), at(1, h1), at(1, h0), at(0, h0)], col);
  g.globalAlpha = 0.7;
  strip(hTop, hTop - 1.8, S.light);
  g.globalAlpha = 1;
  strip(hTop - slab + 1.2, hTop - slab - 0.4, S.dark);
  if (isStone(style)) {   // 軒の歯飾り（桁の下の小さな石の並び）と、垂れる蔦と桃色の小花（2026-12-17）
    const hb = hTop - slab;
    for (let t = 0.02; t < 0.98; t += 0.07) {
      const a = at(t, hb), b = at(t + 0.035, hb), c = at(t + 0.035, hb - 4), d = at(t, hb - 4);
      shade(g, [a, b, c, d], S.faceLo);
      shade(g, [a, b, at(t + 0.035, hb - 1), at(t, hb - 1)], 'rgba(255,235,255,0.18)');
      shade(g, [d, c, at(t + 0.035, hb - 5.5), at(t, hb - 5.5)], 'rgba(8,0,18,0.35)');
    }
    ivy(g, at, hb - 4, hBot, L, time);
  }
  if (style === 'steel') {   // 桁のネオンの帯
    strip(hTop - slab * 0.5 + 1.1, hTop - slab * 0.5 - 1.1, 'rgba(255,79,163,0.9)');
  }
  // 端（となりが橋でない）：縦の陰
  for (const [on, t] of [[endA, 0], [endB, 1]]) {
    if (!on) continue;
    const a = at(t, hTop), b = at(t, hBot);
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = Math.max(1, a.s * 2.5);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  if (side < 1) shade(g, outline, `rgba(10,0,20,${(1 - side).toFixed(2)})`);
}

/**
 * 吊り橋の面（2026-12-18。ステージ 2 の木の上の吊り橋）：板の床の厚み（板の小口が並ぶ）・床の下の横木・
 *   床から垂れる蔦と、桃色の小さな花（下は木なので、橋脚は描かない）
 */
function suspension(g, at, hTop, S, L) {
  const slab = 7;
  // 板の小口（床の厚み）
  shade(g, [at(0, hTop), at(1, hTop), at(1, hTop - slab), at(0, hTop - slab)], S.face);
  g.strokeStyle = S.dark;
  g.lineWidth = Math.max(0.6, at(0.5, hTop).s * 1.2);
  for (let t = 0.0625; t < 1; t += 0.125) {
    const a = at(t, hTop), b = at(t, hTop - slab);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  // 床の下の横木（2 本の綱が、板を下から支える）
  g.strokeStyle = S.cap;
  g.lineWidth = Math.max(1, at(0.5, hTop).s * 1.8);
  const r0 = at(0, hTop - slab - 1), r1 = at(1, hTop - slab - 1);
  g.beginPath(); g.moveTo(r0.x, r0.y); g.lineTo(r1.x, r1.y); g.stroke();
  // 床から垂れる蔦（ゆれる）と花
  const tm = performance.now() / 1000;
  for (let k = 0; k < 3; k++) {
    const t = 0.15 + 0.32 * k + 0.1 * tileHash(k, Math.round(L.ax), 4411);
    const len = 18 + 26 * tileHash(Math.round(L.ax), k, 4412);
    const top = at(t, hTop - slab);
    const sway = Math.sin(tm * 1.1 + k * 2 + L.ax * 0.01) * 3 * top.s;
    const bot = at(t, hTop - slab - len);
    g.strokeStyle = 'rgba(70,120,60,0.9)';
    g.lineWidth = Math.max(0.8, top.s * 1.4);
    g.beginPath(); g.moveTo(top.x, top.y); g.quadraticCurveTo(top.x + sway, (top.y + bot.y) / 2, bot.x + sway * 1.6, bot.y); g.stroke();
    for (let j = 1; j <= 3; j++) {   // 葉
      const u = j / 3.4;
      const lx = top.x + (bot.x + sway * 1.6 - top.x) * u + sway * (1 - u) * 0.5, ly = top.y + (bot.y - top.y) * u;
      g.fillStyle = j % 2 ? '#5a9a48' : '#467e3a';
      g.beginPath(); g.ellipse(lx + (j % 2 ? 2 : -2) * top.s, ly, 2.4 * top.s, 1.3 * top.s, j % 2 ? 0.6 : -0.6, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#ff8fc8';   // 先の花
    const fx = bot.x + sway * 1.6, fy = bot.y;
    for (let p = 0; p < 5; p++) { const a = (p / 5) * Math.PI * 2; g.beginPath(); g.arc(fx + Math.cos(a) * 1.8 * top.s, fy + Math.sin(a) * 1.8 * top.s, 1.3 * top.s, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffe6f2';
    g.beginPath(); g.arc(fx, fy, 0.9 * top.s, 0, Math.PI * 2); g.fill();
  }
}

/** 手すり 1 マスぶん（A → B。h0：床の高さ）。back：奥の手すり（少し暗く） */
function railLine(g, P, ax, ay, bx, by, h0, S, style, { endA = false, endB = false, back = false, seed = 0 } = {}) {
  const at = (t, h) => P.ground(ax + (bx - ax) * t, ay + (by - ay) * t, h0 + h);
  const RHt = style === 'rope' ? 26 : style === 'iron' || style === 'steel' ? 30 : style === 'lacquer' ? 26 : 24;
  const s = at(0.5, 0).s;
  g.save();
  if (back) g.globalAlpha *= 0.92;
  const post = (t, w, hgt, col) => {
    const top = at(t, hgt), bot = at(t, 0);
    const pw = w * bot.s;
    leaning(g, top, bot, () => {
      g.fillStyle = col;
      g.fillRect(bot.x - pw / 2, top.y, pw, bot.y - top.y);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(bot.x - pw / 2, top.y, Math.max(1, pw * 0.3), bot.y - top.y);
    });
  };
  const bar = (h, w, col) => {
    const a = at(0, h), b = at(1, h);
    g.strokeStyle = col;
    g.lineWidth = Math.max(1, w * s);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  };
  switch (S.kind) {
    case 'bars': {
      for (let k = 0; k < 6; k++) post((k + 0.5) / 6, 2, RHt, S.rail);
      bar(RHt, 3, S.cap); bar(RHt * 0.5, 2, S.rail);
      if (endA) post(0.02, 4, RHt + 4, S.cap);
      if (endB) post(0.98, 4, RHt + 4, S.cap);
      break;
    }
    case 'giboshi': {
      for (const t of [0.1, 0.5, 0.9]) post(t, 5, RHt, S.rail);
      bar(RHt - 2, 5, S.rail); bar(RHt * 0.45, 3, S.rail);
      for (const t of [0.1, 0.5, 0.9]) { const q = at(t, RHt + 3); g.fillStyle = S.cap; g.beginPath(); g.arc(q.x, q.y, 3.2 * q.s, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'post': {
      for (const t of [0.15, 0.85]) post(t, 5, RHt, S.rail);
      bar(RHt - 1, 4, S.cap); bar(RHt * 0.5, 3, S.rail);
      break;
    }
    case 'rope': {
      for (const t of [0.05, 0.95]) post(t, 4, RHt + 4, S.rail);
      g.strokeStyle = S.cap;
      g.lineWidth = Math.max(1, 2 * s);
      for (const hh of [RHt, RHt * 0.55]) {   // たわむ綱
        const a = at(0.05, hh), m = at(0.5, hh - 7), b = at(0.95, hh);
        g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(m.x, m.y + (m.y - (a.y + b.y) / 2), b.x, b.y); g.stroke();
      }
      break;
    }
    case 'neon': {
      for (let k = 0; k < 3; k++) post((k + 0.5) / 3, 3, RHt, S.rail);
      bar(RHt, 3, S.rail);
      g.save();
      g.globalCompositeOperation = 'lighter';
      bar(RHt - 3, 3, 'rgba(255,79,163,0.85)');
      bar(RHt - 3, 8, 'rgba(255,79,163,0.18)');
      g.restore();
      break;
    }
    case 'heart': {
      bar(2, 6, S.rail);
      for (let k = 0; k < 3; k++) {
        const q = at((k + 0.5) / 3, RHt * 0.5);
        g.strokeStyle = S.rail;
        g.lineWidth = Math.max(1, 2.4 * q.s);
        heartPath(g, q.x, q.y, 6.5 * q.s);
        g.stroke();
      }
      bar(RHt, 6, S.rail); bar(RHt + 1, 2, S.cap);
      break;
    }
    default: {   // 石の欄干：ずんぐりした手すり子と笠木
      for (let k = 0; k < 5; k++) {
        const t = (k + 0.5) / 5;
        const top = at(t, RHt - 4), mid = at(t, RHt * 0.45), bot = at(t, 0);
        const w = 5.5 * bot.s;
        g.fillStyle = S.rail;
        g.beginPath();
        g.moveTo(top.x - w * 0.35, top.y);
        g.lineTo(top.x + w * 0.35, top.y);
        g.quadraticCurveTo(mid.x + w * 0.9, mid.y, bot.x + w * 0.35, bot.y);
        g.lineTo(bot.x - w * 0.35, bot.y);
        g.quadraticCurveTo(mid.x - w * 0.9, mid.y, top.x - w * 0.35, top.y);
        g.fill();
        if (isStone(style)) {   // 手すり子の丸み（左の光・右の陰。2026-12-17）
          g.save();
          g.clip();
          leaning(g, top, bot, () => {
            g.fillStyle = 'rgba(10,0,24,0.32)';
            g.fillRect(bot.x + w * 0.12, top.y, w, bot.y - top.y);
            g.fillStyle = 'rgba(255,240,255,0.22)';
            g.fillRect(bot.x - w * 0.55, top.y, Math.max(1, w * 0.22), bot.y - top.y);
          });
          g.restore();
        }
      }
      bar(RHt - 2, 7, S.rail);
      bar(RHt + 1, 2.5, S.cap);
      bar(3, 6, S.rail);
      if (endA || endB) for (const [on, t] of [[endA, 0.03], [endB, 0.97]]) if (on) post(t, 9, RHt + 6, S.rail);
    }
  }
  // 灯：橋の両はしの親柱の上（裂け目の上の石橋・朱塗りの橋）
  if ((endA || endB) && (isStone(style) || style === 'lacquer' || style === 'rose' || style === 'marble') && !back) {
    for (const [on, t] of [[endA, 0.03], [endB, 0.97]]) {
      if (!on) continue;
      const q = at(t, RHt + 12);
      lantern(g, q.x, q.y, q.s, S.lamp, seed);
    }
  }
  g.restore();
}

/** 親柱の上の小さな灯（水晶の灯籠） */
function lantern(g, x, y, s, rgb, seed) {
  const t = performance.now() / 1000;
  const f = 1 + 0.08 * Math.sin(t * 6 + seed);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const R = 16 * s * f;
  const gr = g.createRadialGradient(x, y, 1, x, y, R);
  gr.addColorStop(0, `rgba(${rgb},0.55)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(x - R, y - R, R * 2, R * 2);
  g.restore();
  g.fillStyle = `rgb(${rgb})`;
  g.beginPath();
  g.moveTo(x, y - 6 * s); g.lineTo(x + 3 * s, y); g.lineTo(x, y + 5 * s); g.lineTo(x - 3 * s, y); g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.fillRect(x - 0.6 * s, y - 3 * s, 1.2 * s, 3 * s);
}

// ---------------- 川の橋（ステージ 2。DECO.BRIDGE。2026-12-10） ----------------
//   川（DECO.WATER の壁）を渡る板の橋を、立体に：床は少し持ち上げ、川の側にアーチの桁、両がわに手すり。
//   back：奥の手すり・橋の面（キャラより先）／front：手前の手すり（キャラのあと）
export function drawRiverBridgePersp(g, P, map, x, y, T, cam, { part = 'back', dim = false, style = 'wood', alpha = 1 } = {}) {
  if (!canMake()) return;
  const water = (dx, dy) => map.decoAt?.(x + dx, y + dy) === 10 && map.tileAt(x + dx, y + dy) === TILE.WALL;   // DECO.WATER
  const bridge = (dx, dy) => map.decoAt?.(x + dx, y + dy) === 11;   // DECO.BRIDGE
  const ns = water(-1, 0) || water(1, 0);   // 左右が川 → 南北に渡る
  const S = dim ? dimStyle(SPAN_STYLES[style] ?? SPAN_STYLES.wood) : SPAN_STYLES[style] ?? SPAN_STYLES.wood;
  const x0 = x * T - cam.x, y0 = y * T - cam.y, x1 = x0 + T, y1 = y0 + T;
  const H = 4, D = -18;
  g.save();
  if (alpha < 1) g.globalAlpha *= alpha;
  if (part === 'back') {
    if (ns) {
      if (P.tx < x0 && water(-1, 0)) archFace(g, P, { ax: x0, ay: y0, bx: x0, by: y1 }, H, D, S, style, { dark: true, fill: 'water', side: 0.75, endA: !bridge(0, -1), endB: !bridge(0, 1) });
      if (P.tx > x1 && water(1, 0)) archFace(g, P, { ax: x1, ay: y0, bx: x1, by: y1 }, H, D, S, style, { dark: true, fill: 'water', side: 0.7, endA: !bridge(0, -1), endB: !bridge(0, 1) });
    } else {
      railLine(g, P, x0, y0 + 4, x1, y0 + 4, H, S, style, { endA: !bridge(-1, 0), endB: !bridge(1, 0), back: true, seed: x });
      if (water(0, 1)) archFace(g, P, { ax: x0, ay: y1, bx: x1, by: y1 }, H, D, S, style, { dark: true, fill: 'water', endA: !bridge(-1, 0), endB: !bridge(1, 0) });
    }
  } else if (ns) {
    railLine(g, P, x0 + 4, y0, x0 + 4, y1, H, S, style, { endA: !bridge(0, -1), endB: !bridge(0, 1), seed: y });
    railLine(g, P, x1 - 4, y0, x1 - 4, y1, H, S, style, { endA: !bridge(0, -1), endB: !bridge(0, 1), seed: y + 3 });
  } else railLine(g, P, x0, y1 - 4, x1, y1 - 4, H, S, style, { endA: !bridge(-1, 0), endB: !bridge(1, 0), seed: x + 7 });
  g.restore();
}

// ---------------- 石橋の作りこみ（2026-12-17。ステージ 1・石の回廊の橋） ----------------
/** 切り石の 1 つずつの色むら・上の面取りの光・下の陰。桁の下から、雨だれの筋 */
function stoneFaceDetail(g, at, hTop, hBot, L, side) {
  const course = 20;
  const key = Math.round(L.ax * 0.37 + L.ay * 0.61);
  let row = 0;
  for (let h = hTop; h > hBot; h -= course, row++) {
    const h1 = Math.max(hBot, h - course);
    for (let t = row % 2 ? -0.25 : 0; t < 1; t += 0.5) {
      const t0 = Math.max(0, t), t1 = Math.min(1, t + 0.5);
      const v = tileHash(key + Math.round(t * 4), row, 4411);
      const a = at(t0, h), b = at(t1, h), c = at(t1, h1), d = at(t0, h1);
      shade(g, [a, b, c, d], v < 0.5 ? `rgba(255,235,255,${(0.02 + 0.08 * v).toFixed(3)})` : `rgba(10,0,22,${(0.04 + 0.16 * (v - 0.5)).toFixed(3)})`);
      shade(g, [a, b, at(t1, h - 1.6), at(t0, h - 1.6)], 'rgba(255,236,255,0.16)');   // 上の面取り
      shade(g, [d, c, at(t1, h1 + 2), at(t0, h1 + 2)], 'rgba(8,0,18,0.22)');   // 下の陰
    }
  }
  // 雨だれの筋（桁の下から、下へ薄れる）
  for (let k = 0; k < 3; k++) {
    const t = 0.1 + 0.8 * tileHash(key, k, 4412);
    const len = (hTop - hBot) * (0.3 + 0.4 * tileHash(k, key, 4413));
    const a = at(t, hTop), b = at(t, hTop - len);
    const w = Math.max(1, (3 + 4 * tileHash(key + k, 1, 4414)) * a.s);
    const gr = g.createLinearGradient(0, a.y, 0, b.y);
    gr.addColorStop(0, 'rgba(14,4,28,0.34)');
    gr.addColorStop(1, 'rgba(14,4,28,0)');
    leaning(g, a, b, () => { g.fillStyle = gr; g.fillRect(b.x - w / 2, a.y, w, b.y - a.y); });
  }
  void side;
}
/** 迫石（アーチのまわりの、放射状に並ぶ石の輪）と、アーチの内がわの奥行きの陰 */
function voussoirs(g, at, arc, p, hs, hc, N, S, dark) {
  const ring = 9;
  const outer = [];
  for (let k = 0; k <= N; k++) {
    const u = k / N;
    const t = p - 0.035 + (1 - 2 * p + 0.07) * u;
    const hh = hs + (hc - hs + ring * 0.55) * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) ;
    outer.push(at(t, Math.min(hh + (k === 0 || k === N ? 0 : ring * 0.45), hc + ring * 0.5)));
  }
  // アーチの内がわの陰（輪の奥行き）
  if (dark) {
    const inner = arc.map((q, k) => {
      const u = k / N;
      return { x: q.x + (u - 0.5) * 2 * 2.5 * q.s, y: q.y + 5 * q.s * Math.sin(u * Math.PI) };
    });
    g.fillStyle = 'rgba(0,0,0,0.42)';
    g.beginPath();
    arc.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
    for (let k = inner.length - 1; k >= 0; k--) g.lineTo(inner[k].x, inner[k].y);
    g.closePath();
    g.fill();
  }
  g.fillStyle = 'rgba(200,180,240,0.16)';
  g.beginPath();
  outer.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  for (let k = arc.length - 1; k >= 0; k--) g.lineTo(arc[k].x, arc[k].y);
  g.closePath();
  g.fill();
  g.strokeStyle = S.dark;
  g.globalAlpha = 0.7;
  g.lineWidth = Math.max(0.8, arc[0].s * 1.1);
  g.beginPath();
  for (let k = 1; k < N; k++) { g.moveTo(arc[k].x, arc[k].y); g.lineTo(outer[k].x, outer[k].y); }
  outer.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  g.stroke();
  g.globalAlpha = 1;
}
/** 桁から垂れる蔦（ゆれる）と、桃色の小花 */
function ivy(g, at, hTop, hBot, L, time) {
  const key = Math.round(L.ax * 0.53 + L.ay * 0.29);
  const n = tileHash(key, 2, 4421) < 0.55 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const t = 0.08 + 0.84 * tileHash(key, k, 4422);
    const len = (hTop - hBot) * (0.18 + 0.3 * tileHash(k, key, 4423));
    const sway = Math.sin(time * 0.9 + key + k) * 2;
    const a = at(t, hTop), b = at(t, hTop - len);
    const s = a.s;
    const bx = b.x + sway * s;
    g.strokeStyle = 'rgba(60,96,62,0.9)';
    g.lineWidth = Math.max(1, 1.6 * s);
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.quadraticCurveTo(a.x + 3 * s, (a.y + b.y) / 2, bx, b.y);
    g.stroke();
    const m = Math.max(3, Math.round((b.y - a.y) / (6 * s)));
    for (let j = 1; j <= m; j++) {
      const u = j / m;
      const x = a.x + (bx - a.x) * u * u + 3 * s * 2 * u * (1 - u), y = a.y + (b.y - a.y) * u;
      g.fillStyle = j % 2 ? 'rgba(84,130,80,0.95)' : 'rgba(60,100,60,0.95)';
      g.beginPath();
      g.ellipse(x + (j % 2 ? 2.2 : -2.2) * s, y, 2.4 * s, 1.4 * s, j % 2 ? 0.5 : -0.5, 0, Math.PI * 2);
      g.fill();
      if (tileHash(key + k, j, 4424) < 0.35) {
        g.fillStyle = 'rgba(255,130,195,0.95)';
        heartPath(g, x, y + 1.5 * s, 1.8 * s);
        g.fill();
      }
    }
  }
}
