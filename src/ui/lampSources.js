// File: src/ui/lampSources.js
// 街・東洋の町・学園の灯り（2026-12-24。ui/atmosphere.js の光の場に渡す）
//   ・壁の絵の中の、窓・ネオン・提灯：壁の絵を実際に描いて、光っている所（明るくて色の濃い点）を読み取る（faceGlow）。
//     絵の決め方（どのマスに窓があるか）をここに写さないので、絵を直しても、光の場所はずれない
//   ・置き物の灯り（屋台・卓・噴水・机のランプ）：PROP
//   ・足した灯り：建物の壁の腕つきの街灯（BRACKET）・卓の上に吊った灯り（HANG）。絵もここで描く（lampRow）
//   ぬれた路面（A.wet）では、灯りが手前へ長くのびて映る
import { tileHash } from './mapRealism.js';
import { gpuCache } from './gpuReset.js';
import { canMake } from '../core/util.js';
import { glSceneActive, glQuad, glFx } from './glScene.js';
import { poly } from './drawKit.js';
import { meltAt } from './wallMelt.js';
import { districtIndoor, drawDistrictWall } from './districtView.js';
import { wallBusy, wallBare } from './districtWalls.js';
import { isleLook, setIsleMood } from './isle/tint.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { domainCovers } from './domain/cover.js';
import { hasRoomFace, lampBlocked, paintFaceProbe } from './academy/rooms.js';
import { academyLamps } from './academy/life.js';
import { isAcademy } from './academy3d.js';
import { isEast } from './east3d.js';
import { eastLights } from './east/lights.js';
import { shopFloor } from './east/shopWall.js';
import { ownFace } from './cityFaces.js';
import { arcadeLights } from './arcade/roof.js';
import { rooftopLights } from './rooftop/edge.js';

// ---------------- 壁の絵の、光っている所 ----------------
const glowCache = new WeakMap();   // map → Map(マス → { u, v, col, k } | null)
let probe = null;
const PER_FRAME = 10;   // 1 コマに読み取る枚数（歩いて新しい壁が見えても、止まらない）
const budget = { t: -1, n: 0 };
/** 壁の絵（T×T）の光っている所：u・v（0〜1）・色・強さ（0〜1）。光っていなければ null */
export function faceGlow(map, x, y, T, paint, time) {
  let m = glowCache.get(map);
  if (!m) { m = new Map(); glowCache.set(map, m); }
  const i = y * map.w + x;
  if (m.has(i)) return m.get(i);
  if (budget.t !== time) { budget.t = time; budget.n = 0; }
  if (budget.n >= PER_FRAME) return null;
  budget.n++;
  if (!probe) { probe = document.createElement('canvas'); probe.width = probe.height = 64; }
  const g = probe.getContext('2d', { willReadFrequently: true });
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.clearRect(0, 0, 64, 64);
  g.setTransform(1, 0, 0, 1, -x * T, -y * T);
  g.save();
  try { paint(g); } finally { g.restore(); }
  const d = g.getImageData(0, 0, 64, 64).data;
  let n = 0, su = 0, sv = 0, r = 0, gg = 0, b = 0;
  for (let py = 0; py < 64; py += 2) for (let px = 0; px < 64; px += 2) {
    const o = (py * 64 + px) * 4;
    const R = d[o], G = d[o + 1], B = d[o + 2];
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    if (mx < 214 || mx - mn < 62) continue;   // 明るくて、色が濃い点だけ（白い漆喰・石は数えない）
    n++; su += px; sv += py; r += R; gg += G; b += B;
  }
  const frac = n / 1024;
  const out = frac < 0.03 ? null : { u: su / n / 64, v: sv / n / 64, col: `${Math.round(r / n)},${Math.round(gg / n)},${Math.round(b / n)}`, k: Math.min(1, 0.35 + frac * 3.2) };
  m.set(i, out);
  return out;
}

// ---------------- 置き物の灯り ----------------
//   h：灯りの高さ・r：光だまりの広さ（マス）・each：まとまりの何マスに 1 つか（1 なら全部）・floor：床の飾り
const PROP = {
  [DECO.STALL]: { h: 74, r: 2.2, col: '255,196,120', i: 0.7, glow: 0.1, dy: 1.1, each: 1 },
  [DECO.FOUNTAIN]: { h: 10, r: 2, col: '255,160,214', i: 0.4, glow: 0.035, each: 2 },
  [DECO.FLOATLAMP]: { h: 16, r: 2.1, col: '255,190,150', i: 0.62, glow: 0.1, each: 1 },   // 水の都（2026-12-30）：蓮の灯籠・舟の灯り
  [DECO.BOAT]: { h: 34, r: 1.7, col: '255,206,150', i: 0.4, glow: 0.05, each: 1 },
  [DECO.YASHIRO]: { h: 50, r: 2, col: '255,180,110', i: 0.7, glow: 0.12, dy: 1.1, each: 1 },
  [DECO.SLIME]: { h: 0, r: 1.3, col: '255,130,205', i: 0.35, glow: 0.05, each: 2, floor: true },
  [DECO.CSTAGE]: { h: 0, r: 1.7, col: '255,120,210', i: 0.45, glow: 0.05, each: 2, floor: true },
  [DECO.DANCE]: { h: 0, r: 1.5, col: '196,130,255', i: 0.3, glow: 0.035, each: 3, floor: true }
};

// ---------------- 足した灯り ----------------
/** 建物の壁の、腕つきの灯り：rate マスあたり・kind 形（none は、絵の無い、窓からもれる光）・col 光・k 光の強さ（無ければ 1。白い壁の町は、弱めないと白く飛ぶ）・h 高さ・only(x, y) 掛けてよい所 */
const BRACKET = {
  plaza: { rate: 0.13, kind: 'gas', col: '255,206,146' },
  rain: { rate: 0.09, kind: 'gas', col: '255,190,130' },
  slum: { rate: 0.12, kind: 'bulb', col: '255,186,104' },
  onsen: { rate: 0.12, kind: 'chochin', col: '255,150,88' },
  apothecary: { rate: 0.08, kind: 'chochin', col: '255,164,96' },
  sakura: { rate: 0.1, kind: 'chochin', col: '255,150,120' },
  lakeside: { rate: 0.1, kind: 'chochin', col: '255,170,104' },
  pavilion: { rate: 0.1, kind: 'chochin', col: '255,150,96' },
  gymField: { rate: 0.09, kind: 'globe', col: '255,232,196' },
  poolBeach: { rate: 0.1, kind: 'globe', col: '255,232,196' },
  dormShrine: { rate: 0.1, kind: 'globe', col: '255,222,176' },
  councilRoom: { rate: 0.09, kind: 'gas', col: '255,190,130', k: 0.8 },   // 生徒会室の壁の灯り（2026-12-31）
  canalRow: { rate: 0.2, kind: 'none', col: '255,204,164', k: 0.46, h: 78 },   // 2026-12-31：窓のまん中に、灯りがぶら下がっていた
  moonPalace: { rate: 0.3, kind: 'globe', col: '255,216,190', k: 0.55, only: (x) => x % 3 === 0 }   // 円柱の所だけ（ui/lagoon/walls.js の lagoonFace）
};
/** 卓の上に吊った灯り：deco の、まとまりごとに 1 つ */
const HANG = {
  tavern: { decos: [DECO.TTABLE, DECO.COUNTER], kind: 'shade', col: '255,186,104', h: 142 },
  casino: { decos: [DECO.CTABLE], kind: 'crystal', col: '255,214,150', h: 150 },
  canteen: { decos: [DECO.TDESK, DECO.CAFETBL, DECO.KCOUNTER], kind: 'pendant', col: '255,222,176', h: 142 },
  inn: { decos: [DECO.ZATAKU], kind: 'andon', col: '255,206,146', h: 138 }
};
const placed = new WeakMap();
/** そのマップの足した灯り：Map(行 → [{ x, y, kind, col, h, wall }]) */
export function lampSpots(map, terrain) {
  let P = placed.get(map);
  if (P) return P;
  P = { rows: new Map(), all: [] };
  const add = (L) => { P.all.push(L); if (!P.rows.has(L.y)) P.rows.set(L.y, []); P.rows.get(L.y).push(L); };
  const B = BRACKET[terrain];
  if (B) for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
    const i = y * map.w + x;
    const shack = map.deco[i] === DECO.SHACK_WALL;   // スラムの小屋の壁にも、裸電球
    // 2026-12-31：窓・看板・貼り紙のある壁には掛けない（窓のまん中に、街灯がぶら下がっていた）。そのぶん、無地の壁に多めに
    const busy = !shack && (wallBusy(terrain, x, y) || lampBlocked(map, terrain, x, y)), rate = (B.rate * 1.6) / (shack ? 1 : wallBare(terrain));
    if (map.tiles[i] !== TILE.WALL || (map.deco[i] && !shack) || busy || map.tiles[i + map.w] === TILE.WALL || (B.only && !B.only(x, y)) || tileHash(x, y, 9971) >= rate) continue;
    if (map.height && (map.height[i] || map.height[i + map.w])) continue;
    if (P.all.some((q) => Math.abs(q.x - x) + Math.abs(q.y - y) < 5)) continue;
    add({ x, y, kind: B.kind, col: B.col, h: shack ? 66 : B.h ?? 104, wall: true, k: B.k ?? 1 });
  }
  const H = HANG[terrain];
  if (H) {
    const seen = new Uint8Array(map.w * map.h);
    for (let i = 0; i < seen.length; i++) {
      if (seen[i] || !H.decos.includes(map.deco[i]) || map.tiles[i] !== TILE.WALL) continue;
      const group = [i];
      seen[i] = 1;
      for (let k = 0; k < group.length && group.length < 40; k++) for (const d of [1, -1, map.w, -map.w]) { const j = group[k] + d; if (j >= 0 && j < seen.length && !seen[j] && map.deco[j] === map.deco[i] && map.tiles[j] === TILE.WALL) { seen[j] = 1; group.push(j); } }
      const xs = group.map((j) => j % map.w), ys = group.map((j) => Math.floor(j / map.w));
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      for (let y = y0 + ((y1 - y0) % 3 >> 1); y <= y1; y += 3) for (let x = x0 + ((x1 - x0) % 3) / 2; x <= x1; x += 3) {
        if (P.all.some((q) => Math.abs(q.x - x) + Math.abs(q.y - y) < 2.6)) continue;
        add({ x, y, kind: H.kind, col: H.col, h: H.h, wall: false });
      }
    }
  }
  placed.set(map, P);
  return P;
}

// ---------------- 絵 ----------------
const artC = gpuCache(new Map());
/** 灯りの絵（28×34。灯りのまん中は (14, 20)） */
function lampArt(kind) {
  let c = artC.get(kind);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = 28;
  c.height = 34;
  const g = c.getContext('2d');
  const box = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const glow = (r, col) => { const gr = g.createRadialGradient(14, 20, 0, 14, 20, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = gr; g.fillRect(0, 6, 28, 28); };
  if (kind === 'gas') {   // ガス灯：黒い鉄の腕と、六角のほや
    box(2, 5, 13, 2, '#241c2c'); box(2, 5, 2, 9, '#241c2c'); box(5, 9, 6, 1, '#3a3044'); box(13, 6, 2, 4, '#241c2c');
    glow(14, 'rgba(255,214,150,0.5)');
    box(9, 10, 10, 2, '#2c2236'); box(10, 12, 8, 13, '#ffdf9c'); box(12, 13, 4, 10, '#fffbe6'); box(9, 25, 10, 2, '#2c2236'); box(13, 27, 2, 2, '#2c2236'); box(10, 12, 1, 13, '#4a3a50'); box(17, 12, 1, 13, '#4a3a50');
  } else if (kind === 'bulb') {   // 裸電球：垂れた電線
    g.strokeStyle = '#1c1620'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(2, 3); g.quadraticCurveTo(9, 10, 14, 12); g.stroke();
    glow(13, 'rgba(255,196,110,0.55)');
    box(12, 11, 4, 4, '#4a3c34'); g.fillStyle = '#ffd98c'; g.beginPath(); g.arc(14, 19, 4.6, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fffbe2'; g.beginPath(); g.arc(13.4, 18.4, 2.4, 0, Math.PI * 2); g.fill();
  } else if (kind === 'chochin') {   // 提灯：黒い枠と、赤い紙に、ハートの紋
    box(3, 4, 12, 2, '#2a1c1c'); box(13, 5, 2, 5, '#2a1c1c');
    glow(14, 'rgba(255,150,90,0.5)');
    box(10, 9, 8, 2, '#1c1416'); const lg = g.createLinearGradient(7, 0, 21, 0); lg.addColorStop(0, '#a82c30'); lg.addColorStop(0.45, '#ff8a5a'); lg.addColorStop(1, '#9c2830');
    g.fillStyle = lg; g.beginPath(); g.ellipse(14, 19, 7.4, 8.6, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(80,10,20,0.3)'; for (let k = 0; k < 5; k++) g.fillRect(7, 13 + k * 3, 14, 1);
    g.fillStyle = '#fff0d8'; for (const [x, y, w] of [[11, 17, 2], [15, 17, 2], [11, 18, 6], [12, 19, 4], [13, 20, 2]]) g.fillRect(x, y, w, 1);
    box(10, 27, 8, 2, '#1c1416');
  } else if (kind === 'globe') {   // 学校の外灯：白い丸
    box(3, 8, 9, 2, '#6a7080'); box(11, 8, 6, 3, '#4c5262');
    glow(13, 'rgba(255,240,210,0.5)');
    g.fillStyle = '#fff2d2'; g.beginPath(); g.arc(14, 18, 6.6, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(12.6, 16.6, 3, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(140,130,150,0.35)'; g.fillRect(9, 22, 10, 2);
  } else if (kind === 'shade') {   // 真鍮の笠
    glow(15, 'rgba(255,190,100,0.5)');
    box(13, 0, 2, 9, '#2a1c14'); g.fillStyle = '#9a6a2c'; g.beginPath(); g.moveTo(11, 8); g.lineTo(17, 8); g.lineTo(25, 18); g.lineTo(3, 18); g.fill(); box(3, 17, 22, 2, '#e0b058'); box(6, 11, 4, 1, 'rgba(255,240,200,0.5)');
    g.fillStyle = '#fff0b8'; g.beginPath(); g.ellipse(14, 20, 6, 3.4, 0, 0, Math.PI * 2); g.fill();
  } else if (kind === 'crystal') {   // 小さなシャンデリア：金の輪と、しずくの硝子
    glow(15, 'rgba(255,220,160,0.5)');
    box(13, 0, 2, 10, '#caa04a'); box(5, 12, 18, 2, '#e8c062'); box(8, 10, 12, 2, '#b88a34');
    for (let k = 0; k < 5; k++) { box(6 + k * 4, 8, 1, 4, '#fff4d8'); g.fillStyle = k % 2 ? '#ffd0ea' : '#fff8e8'; g.beginPath(); g.moveTo(5 + k * 4, 15); g.lineTo(8 + k * 4, 15); g.lineTo(6.5 + k * 4, 20 + (k === 2 ? 4 : 0)); g.fill(); }
  } else if (kind === 'pendant') {   // 食堂の丸い笠
    glow(14, 'rgba(255,226,180,0.45)');
    box(13, 0, 2, 11, '#5a5460'); g.fillStyle = '#e8dccc'; g.beginPath(); g.ellipse(14, 18, 10, 8, 0, Math.PI, Math.PI * 2); g.fill(); box(4, 17, 20, 2, '#c87a5a'); g.fillStyle = '#fff6d8'; g.beginPath(); g.ellipse(14, 20, 6, 3, 0, 0, Math.PI * 2); g.fill();
  } else {   // andon：四角い紙の行灯
    glow(14, 'rgba(255,214,150,0.5)');
    box(13, 0, 2, 8, '#2a1c14'); box(6, 8, 16, 2, '#3a2418'); box(7, 10, 14, 15, '#ffe6b4'); box(10, 12, 8, 10, '#fff8e0'); box(13, 10, 1, 15, '#5a3a26'); box(7, 17, 14, 1, '#5a3a26'); box(6, 25, 16, 2, '#3a2418');
  }
  artC.set(kind, c);
  return c;
}

/** 足した灯りの絵（1 行ぶん。壁のあと・キャラの前に、壁の灯り／キャラのあとに、吊った灯り）。主人公のそばの吊り灯は、薄く */
export function lampRow(g, map, terrain, y, { T, P, camX, camY, hero, fade = 1, wall, time = 0 }) {
  if (!canMake() || fade <= 0) return;
  const list = lampSpots(map, terrain).rows.get(y);
  if (!list) return;
  for (const L of list) {
    if (L.wall !== wall || L.kind === 'none') continue;
    const i = L.y * map.w + Math.round(L.x);
    if (!map.explored[i] || domainCovers(map, Math.round(L.x), L.y)) continue;
    const q = L.wall ? P.ground((L.x + 0.5) * T - camX, (L.y + 1) * T + 3 - camY, L.h) : P.ground((L.x + 0.5) * T - camX, (L.y + 0.5) * T - camY, L.h);
    if (q.z <= 60) continue;
    const im = lampArt(L.kind);
    const s = q.s * 1.15;
    const near = !L.wall && hero && Math.abs(hero.x - L.x) < 1.6 && hero.y < L.y + 0.6 && hero.y > L.y - 3;
    // 2026-12-24：手前の壁の灯りは、その壁といっしょに、主人公のまわりだけ溶ける（ui/wallMelt.js）
    glFx(L.y, L.wall ? 0 : 1, 0);   // 吊り灯のひもも、手前の行なら、姿の所をくり抜く（2026-12-31）
    const a = fade * (L.wall ? (glSceneActive() ? 1 : meltAt(q.x, q.y, L.y, 0)) : near ? 0.28 : Math.max(0.4, meltAt(q.x, q.y, L.y, 0)));   // 主人公より手前に下がる灯りも、薄く
    const vis = map.visible[i] || map.visible[Math.min(map.visible.length - 1, i + map.w)] ? 1 : 0.62;
    const x0 = q.x - 14 * s, y0 = q.y - 20 * s, x1 = q.x + 14 * s, y1 = q.y + 14 * s;
    const front = hero ? Math.max(0, Math.min(1, 1 - (L.y - hero.y - 0.4) / 1.4)) : 1;   // 主人公より手前に下がる灯りのひもは、消す（画面の下から上へ、太い線が横切っていた。2026-12-31）
    if (!L.wall && front > 0.02) {   // 吊りひも
      const t = P.ground((L.x + 0.5) * T - camX, (L.y + 0.5) * T - camY, L.h + 170);
      const w = Math.max(1, 1.4 * q.s);
      const cord = [{ x: t.x - w / 2, y: t.y }, { x: t.x + w / 2, y: t.y }, { x: q.x + w / 2, y: y0 + 2 }, { x: q.x - w / 2, y: y0 + 2 }];   // ひもの上は、天井の点から（前は灯りの真上へ、まっすぐ。2026-12-27）
      if (glSceneActive()) glQuad(null, ...cord, 0, 0, 0, 0, [0.14, 0.1, 0.12, a * front]);
      else { g.save(); g.globalAlpha *= a * front; poly(g, cord, '#241a1e'); g.restore(); }
    }
    const sw = L.kind === 'chochin' ? 1.7 * s * Math.sin(time * 1.4 + L.x * 1.7 + L.y) : 0;   // 軒の提灯は、下のはしだけ、ゆっくりゆれる（4.5 秒。2026-12-31）
    if (glSceneActive()) glQuad(im, { x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1 + sw, y: y1 }, { x: x0 + sw, y: y1 }, 0, 0, 28, 34, [vis, vis, vis, a]);
    else { g.save(); g.globalAlpha *= a; g.imageSmoothingEnabled = false; g.drawImage(im, x0, y0, x1 - x0, y1 - y0); g.restore(); }
    glFx();
  }
}

/** 拠点の灯り：星の火（床に、ゆれる広い明かり）・星の灯り・東屋・祠・星のびんと小舟・星の木・開いている門・魔法陣。at(wx, wy, h)：画面の点 */
export function campLights(map, { T, at, k, time }) {
  const C = map.camp, out = [];
  if (!C) return out;
  setIsleMood(C.mood);
  const L = isleLook(), rgb = (c) => c.map(Math.round).join(',');
  const hv = C.mood ? 0.72 : 1;   // ボス戦の前の部屋：小さな島なので、弱める
  const fire = rgb(L.fire), lamp = rgb(L.lamp);
  const put = (x, y, h, r, ry, i, col, glow) => { const q = at(x * T, y * T, h); if (q.z == null || q.z > 1) out.push({ x: q.x, y: q.y, r: T * r * q.s * k, ry: T * ry * q.s * k, i, col, glow }); };
  if (C.fire) {
    const fl = 1 + 0.03 * Math.sin(time * 1.7) + 0.02 * Math.sin(time * 2.9 + 1);
    put(C.fire.x + 0.5, C.fire.y + 0.7, 0, 4.4 * fl, 2.6 * fl, 0.4 * hv, fire, 0.05 * hv);
    put(C.fire.x + 0.5, C.fire.y + 0.5, 60, 1.5 * fl, 1.5 * fl, 0.5 * hv, fire, 0.1 * hv);
  }
  for (const s of C.structures ?? []) {
    const cx = s.x + (s.w ?? 1) / 2, y1 = s.y + (s.h ?? 1);
    if (s.kind === 'lamp') { put(cx, s.y + 0.8, 0, 2.3, 1.4, 0.38, lamp, 0.03); put(cx, s.y + 0.5, 113, 1.1, 1.1, 0.2, lamp, 0.05); }
    else if (s.kind === 'shrine') put(cx, y1, 20, 2.4, 1.3, 0.4, '255,196,222', 0.06);
    else if (s.kind === 'candelabra') put(cx, y1, 20, 1.8, 1.2, 0.6, '255,170,200', 0.1);
    else if (s.kind === 'pavilion') put(cx, y1 + 0.1, 24, 1.6, 1.1, 0.18, lamp, 0.01);
    else if (s.kind === 'starTree') put(cx, s.y + 0.5, 108, 1, 1, 0.08, lamp, 0.01);
    else if (s.kind === 'starJar') put(cx, s.y + 0.6, 26, 1.3, 1, 0.3, lamp, 0.05);
    else if (s.kind === 'boat') put(cx, s.y + 1, 120, 1.2, 1.2, 0.4, lamp, 0.1);
  }
  for (const f of C.fixtures ?? []) if (f.kind === 'door' && f.open) put(f.x + 0.5, f.y + 1, 40, 1.5, 1.4, 0.4 * hv, hexRgb(f.color), 0.1 * hv);
  for (const c of C.circles ?? []) put(c.x + 0.5, c.y + 0.5, 0, 1.8, 1.1, 0.6, '255,150,220', 0.1);
  return out;
}
const hexRgb = (h) => { const n = parseInt(String(h ?? '#ff9dcc').slice(1, 7), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };

/** その点のまわり 4 マスの、床の見え方（見えている床 1・見た床 0.5・壁と見ていない所 0）を、なめらかに混ぜる */
function floorLit(map, wx, wy) {
  const x0 = Math.floor(wx - 0.5), y0 = Math.floor(wy - 0.5), u = wx - 0.5 - x0, v = wy - 0.5 - y0;
  const at = (x, y) => { const i = y * map.w + x; return x < 0 || y < 0 || x >= map.w || y >= map.h || !map.explored[i] || map.tiles[i] === TILE.WALL ? 0 : map.visible[i] ? 1 : 0.5; };
  return (at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - v) + (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * v;
}

// ---------------- 光の一覧 ----------------
/** 光の場に渡す灯り。view：壁の絵を借りる DungeonView（drawCityWall） */
export function lampLights(map, terrain, { T, xa, xb, ya, yb, camX, camY, P, zoom, k, time, A, WH, view, hero = null, fadeY = () => 1, cover = null }) {   // cover：手前の壁に隠れる度合い（学園。view/lights.js の academyCover）
  const out = [];
  if (!canMake()) return out;
  const at = (wx, wy, h = 0) => zoom(P.ground(wx - camX, wy - camY, h));
  const indoor = districtIndoor(terrain);
  // 遠くで消えていく壁・主人公の手前で溶けている壁の灯りは、弱く（光だけが宙に浮かない）
  const far = (x, y) => {
    const f = fadeY(y);
    if (!hero || y <= hero.y) return f;
    const q = P.ground((x + 0.5) * T - camX, (y + 1) * T - camY, 90);
    return f * Math.max(0.22, meltAt(q.x, q.y, y, 0));
  };
  const story = indoor ? WH * 0.85 : WH / 2;
  const pool = (wx, wy, r, col, i, glow, s1 = 1) => {
    const f = at(wx, wy);
    out.push({ x: f.x, y: f.y, r: T * r * f.s * k * s1, ry: T * r * 0.56 * f.s * k * s1, i, col, glow });
    if (A.wet > 0.05 && !indoor) {   // ぬれた路面：灯りが、手前へ長くのびて映る。南に続く地面の長さまで（2026-12-31：前は、手前の家の壁にも映っていた）
      const tx = Math.floor(wx / T);
      let n = 0;
      for (let ty = Math.floor(wy / T); n < 3 && ty < map.h && map.tiles[ty * map.w + tx] !== TILE.WALL; ty++) n++;
      if (n) {
        const L = Math.min(1.7, n * 0.6), w = at(wx, wy + T * L * 0.53);
        out.push({ x: w.x, y: w.y, r: T * 0.42 * w.s * k, ry: T * L * w.s * k, i: 0.1, col, glow: 0.3 * A.wet * i });
      }
    }
  };
  for (let y = Math.max(0, ya - 2); y <= Math.min(map.h - 1, yb + 1); y++) for (let x = Math.max(0, xa - 2); x <= Math.min(map.w - 1, xb + 2); x++) {
    const i = y * map.w + x;
    if (!map.explored[i] || domainCovers(map, x, y)) continue;
    const d = map.deco[i];
    const wall = map.tiles[i] === TILE.WALL;
    const vis = (map.visible[i] ? 1 : 0.62) * (wall ? far(x, y) : fadeY(y));
    if (vis < 0.03) continue;
    const Pr = PROP[d];
    if (Pr && Boolean(Pr.floor) === !wall && (x + y * 2) % Pr.each === 0) {
      const fl = 1 + 0.05 * Math.sin(time * 2.1 + x * 3 + y);
      pool((x + 0.5) * T, (y + (Pr.dy ?? 0.5)) * T, Pr.r * fl, Pr.col, Pr.i * vis, Pr.glow * vis);
      if (Pr.h > 20) { const w = at((x + 0.5) * T, (y + 0.9) * T, Pr.h); out.push({ x: w.x, y: w.y, r: T * 1.1 * w.s * k, i: 0.7 * vis, col: Pr.col, glow: 0.12 * vis }); }
      continue;
    }
    if (!wall || y + 1 >= map.h || map.tiles[i + map.w] === TILE.WALL || ownFace(terrain)) continue;   // 自分の壁の絵のマップは、灯りも自分で並べる
    if (d && d !== DECO.BBOARD && d !== DECO.SHACK_WALL && d !== DECO.SHOP && d !== DECO.DOOR) continue;
    if (map.height && map.height[i] < 0) continue;
    if (isEast(terrain) && shopFloor(map, x, y + 1, terrain)) continue;   // 店の中の壁には、外の窓が無い（掛け行灯は、ui/east/fixtures.js）
    const room = hasRoomFace(map, terrain, x, y), face = indoor ? WH * 0.85 : WH;   // room：学園の部屋の壁（1 枚で、高さいっぱい。2026-12-31）
    const G = faceGlow(map, x, y, T, (g) => { if (!(room && paintFaceProbe(g, map, T, face, x, y, terrain)) && !drawDistrictWall(g, T, x, y, d, true, terrain, 1.7)) view?.drawCityWall(g, x, y, true, 1.7); }, time);
    if (!G) continue;
    const wx = (x + G.u) * T;
    const hw = d === DECO.SHACK_WALL ? T * 1.35 * (1 - G.v) : (room ? face : story) * (1 - G.v);
    const w = at(wx, (y + 1) * T, hw);
    const kw = cover ? G.k * (1 - cover(wx, (y + 1) * T, hw, room)) : G.k, kf = cover ? G.k * (1 - cover(wx, (y + 1.5) * T, 0)) : G.k;
    if (kw > 0.01) out.push({ x: w.x, y: w.y, r: T * 1.05 * w.s * k, i: 0.72 * kw * vis, col: G.col, glow: 0.12 * kw * vis });
    if (!indoor && !room && d !== DECO.SHACK_WALL) { const w2 = at(wx, (y + 1) * T, hw + story); out.push({ x: w2.x, y: w2.y, r: T * 0.95 * w2.s * k, i: 0.6 * G.k * vis, col: G.col, glow: 0.08 * G.k * vis }); }   // 2 階の同じ窓
    if (kf > 0.01) pool(wx, (y + 1.5) * T, 1.75, G.col, 0.5 * kf * vis, 0.055 * kf * vis);
  }
  if (isAcademy(terrain)) academyLamps(map, { xa, xb, ya, yb, T, at, k, hero, time, fadeY, A, cover }, out);   // 学園の灯り（読書灯・机のランプ・照明塔・杭の提灯・中庭の空）
  if (A.sweep) for (let cy = Math.floor((ya - 2) / 7); cy <= Math.floor((yb + 2) / 7); cy++) for (let cx = Math.floor((xa - 2) / 8); cx <= Math.floor((xb + 2) / 8); cx++) {
    // クラブの照明：桃色・青・紫の光の丸が、フロアをゆっくりめぐる（点滅はしない）
    for (let n = 0; n < 3; n++) {
      const s0 = tileHash(cx, cy, 9981 + n);
      const wx = (cx + 0.5 + 0.42 * Math.sin(time * (0.32 + 0.2 * s0) + s0 * 9 + n * 3)) * 8, wy = (cy + 0.5 + 0.4 * Math.cos(time * (0.26 + 0.18 * s0) + s0 * 5 + n * 2)) * 7;
      const vis = floorLit(map, wx, wy);   // 壁ぎわで、なめらかに弱まる（2026-12-31：前は、壁のマスに入ると、1 コマで消えていた）
      if (vis < 0.02) continue;
      const col = ['255,150,220', '150,172,255', '208,150,255'][Math.floor(s0 * 3 + n) % 3];   // うすめの色で（主人公の髪と服が、桃色に染まっていた）
      const f = at(wx * T, wy * T);
      out.push({ x: f.x, y: f.y, r: T * 2.3 * f.s * k, ry: T * 1.3 * f.s * k, i: 0.7 * vis, col, glow: 0.3 * vis });
    }
  }
  for (const L of lampSpots(map, terrain).all) {
    if (L.x < xa - 3 || L.x > xb + 3 || L.y < ya - 3 || L.y > yb + 2) continue;
    const i = L.y * map.w + Math.round(L.x);
    if (!map.explored[i] || domainCovers(map, Math.round(L.x), L.y)) continue;
    const vis = (map.visible[i] ? 1 : 0.62) * (L.wall ? far(L.x, L.y) : fadeY(L.y));
    if (vis < 0.03) continue;
    const lk = L.k ?? 1;
    const fl = 1 + 0.03 * Math.sin(time * 5 + L.x * 7) + (L.kind === 'bulb' ? 0.05 * Math.sin(time * 11 + L.y) : 0);
    const w = L.wall ? at((L.x + 0.5) * T, (L.y + 1) * T + 3, L.h) : at((L.x + 0.5) * T, (L.y + 0.5) * T, L.h - 6);
    out.push({ x: w.x, y: w.y, r: T * 1.6 * w.s * k * fl, i: 0.95 * vis * lk, col: L.col, glow: 0.3 * vis * lk });
    pool((L.x + 0.5) * T, (L.y + (L.wall ? 1.55 : 0.8)) * T, L.wall ? 2.5 : 2.9, L.col, 0.85 * vis * lk, 0.09 * vis * lk, fl);
  }
  if (terrain === 'rooftop') rooftopLights(out, map, { T, xa, xb, ya, yb, at, pool, k, dimOf: (x, y) => fadeY(y) });   // 屋上のネオンの、灯りの綱・ネオン管（2026-12-31）
  if (terrain === 'arcade') arcadeLights(out, map, { T, xa, xb, ya, yb, at, pool, k, dimOf: (x, y) => (map.tiles[y * map.w + x] === TILE.WALL ? far(x, y) : fadeY(y)) });   // アーケード通りの、吊り灯・店の灯り（2026-12-31）
  if (isEast(terrain)) eastLights(out, map, terrain, { T, xa, xb, ya, yb, at, pool, k, time, hero, dimOf: (x, y) => (map.tiles[y * map.w + x] === TILE.WALL ? far(x, y) : fadeY(y)) });   // 東洋の町の、提灯の綱・七輪・桟橋の灯り（2026-12-31）
  return out;
}
