// File: src/ui/dungeonRealism.js
// ステージ 1（地下迷宮）のマップの作りこみ（2026-12-17）：1 マップずつ。まずは「石の回廊」（terrain: stone）
//   ・段の面の石積み（reliefFaceArt）：高台の手前・横の面を、のっぺりした一色ではなく、色むらと面取りのある切り石に
//   ・水たまり：床のぬれ（床の絵に）と、水面の映りこみ（画面に。キャラ・壁・燭台が上下逆に映る。遠い側ほど よく映す）。
//     歩くと波紋、ときどき天井からの しずくの波紋
//   ・光の差しこみ：天井の割れ目から、斜めの光の柱（体積のある光・中の筋・舞うほこり）と、床の光だまり
//   ・古い鏡：部屋の奥の壁に、金の額の鏡。前に立つキャラが左右逆に映る（鏡の奥ほど小さく）。ガラスのくもり・照りが流れる
//   映りこみは、平らな鏡の決まりどおり：床の水面なら「高さ h の点 → 高さ −h の点」、壁の鏡なら「鏡の面で前後を折り返した点」を、同じカメラで写す
import { TILE, DECO } from '../dungeon/generate.js';
import { stairAt } from '../dungeon/levels.js';
import { tileHash } from './mapRealism.js';
import { spanAt } from './span3d.js';
import { chasmAt } from './stage1Craft.js';
import { torchAt, solidAt } from './dungeon3d.js';
import { cryptPropAt, roomDeco } from './crypt3d.js';

const canMake = () => typeof document !== 'undefined';
const cache = new Map();
function art(key, w, h, paint) {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  paint(c.getContext('2d'));
  cache.set(key, c);
  return c;
}
function heartPath(g, cx, cy, s) {
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.closePath();
}

/**
 * マップごとの作りこみ（無ければ null）。puddle・shaft・mirror：部屋ごとに出る割合／underPuddle：地下の通路のマスに水たまりが出る割合
 *   face：段の面の絵（stone 切り石／brick 牢の荒い石積み／tile 浴場の釉薬のタイル／books 本棚）。stone・mortar：その色
 *   water・sheen：水たまりの色と照り／waterCap・caustic：地下の水面の色と、水底のゆらめき／canalWall：水路のふちの石
 *   beam：光の色／shaftBars：高窓の鉄格子から差す（床の光に格子の影）／mist：湯気の中の光（ほこりのかわりに、ゆっくり上る湯気）／dust：舞うほこりの数
 *   shaftPer：大きな部屋は、この広さごとに光の柱を 1 本ふやす（4 本まで）／okDeco：水たまり・光を置いてよい床の飾り
 *   bridge：地下の橋の形（ui/span3d.js）／hot：地下の湯から湯気が立つ
 */
const LOOKS = {
  // 2026-12-18：石の回廊の地上は乾いた石の回廊（水たまりは出さない）。水は地下（地下水路・地下貯水槽）だけ
  stone: { puddle: 0, underPuddle: 0.2, shaft: 0.62, mirror: 0.3, face: 'stone', stone: ['#56476e', '#4c3e64', '#5e4e78', '#463a5c'], mortar: '#2a2038', water: '20,10,40', sheen: '190,160,235', beam: '255,224,244', bridge: 'stone' },
  // 牢獄の区画：天井から水がしたたる、じめじめした牢。光は高窓の鉄格子から、青白く。鏡は無い
  prison: { puddle: 0.5, underPuddle: 0.25, shaft: 0.55, mirror: 0, face: 'brick', stone: ['#4a4458', '#423c50', '#544c62', '#3c3648'], mortar: '#1a1622', water: '14,12,24', sheen: '176,168,214', beam: '222,218,255', shaftBars: true,
    waterCap: ['#26303c', '#28283a', '#1a1828'], caustic: '150,196,176', canalWall: '#3a3446', canalNorth: '#4a4458', bridge: 'iron' },
  // 霧の浴場：床はどこもぬれている（湯気の床の上にも）。湯気に差す、やわらかい光。脱衣所の姿見
  bath: { puddle: 0.95, underPuddle: 0.35, shaft: 0.5, mirror: 0.5, face: 'tile', stone: ['#ecd2de', '#f4dce6', '#e2c4d4', '#efd6e2'], mortar: '#b8949e', water: '70,24,60', sheen: '255,206,234', beam: '255,236,246', mist: true, hot: true,
    okDeco: [DECO.STEAM], waterCap: ['#3c2a5e', '#4a2c64', '#2c1e48'], caustic: '255,168,222', canalWall: '#b48aa2', canalNorth: '#caa2b8', bridge: 'lacquer' },
  // 崩れた書庫：紙が傷むので水は無い。高窓から、金色のほこりの舞う光
  library: { puddle: 0, underPuddle: 0, shaft: 0.85, mirror: 0, face: 'books', stone: ['#6e4a2e', '#5e3e26', '#7a5434', '#523620'], mortar: '#24160c', water: '20,10,30', sheen: '230,200,170', beam: '255,224,170', dust: 44,
    okDeco: [DECO.BOOKS], bridge: 'wood' },
  // 吹き抜けの大広間（最後の階）：高い天窓から、何本もの光の柱。大きな姿見
  boss: { puddle: 0, underPuddle: 0, shaft: 1, shaftPer: 40, mirror: 0.6, face: 'stone', stone: ['#5c4c7a', '#524470', '#665684', '#4a3e66'], mortar: '#2a2038', water: '20,10,40', sheen: '200,170,240', beam: '255,218,238', dust: 30, bridge: 'stone' }
};
export function realismOf(map) {
  if (!map || map.stageId !== 'dungeon' || map.look) return null;
  return LOOKS[map.terrain] ?? null;
}

// ---------------- 段の面の石積み ----------------
/**
 * 高台の手前・横の面に貼る絵（幅 T・高さ 2 段ぶん）。段の数の半分だけ重ねて貼る（stories）。
 *   左右のはしでつながる（となりのマスと続く）。切り石ごとに色むら・上と左の面取りの光・下と右の陰・欠け・苔
 */
export function reliefFaceArt(look, T, RH) {
  if (!canMake() || !look) return null;
  const H = Math.round(RH * 2);
  if (look.face === 'brick') return art(`reliefB:${look.stone.join()}:${T}:${H}`, T, H, (g) => brickFace(g, look, T, H));
  if (look.face === 'tile') return art(`reliefT:${look.stone.join()}:${T}:${H}`, T, H, (g) => tileFace(g, look, T, H));
  if (look.face === 'books') return art(`reliefK:${look.stone.join()}:${T}:${H}`, T, H, (g) => booksFace(g, look, T, H));
  return art(`relief:${look.stone.join()}:${T}:${H}`, T, H, (g) => {
    g.fillStyle = look.mortar;
    g.fillRect(0, 0, T, H);
    const rows = 4;
    const rh = H / rows;
    const bw = T / 2;
    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      const off = r % 2 ? bw / 2 : 0;
      for (let k = -1; k < 3; k++) {
        const x0 = off + k * bw;
        const v = tileHash(r, k + 7, 9101);
        const col = look.stone[Math.floor(v * look.stone.length)];
        for (const sx of [x0, x0 - T, x0 + T]) {   // 左右のはしで、つながるように
          if (sx + bw < 0 || sx > T) continue;
          const ax = sx + 1, ay = y0 + 1, w = bw - 2, h = rh - 2;
          g.fillStyle = col;
          g.fillRect(ax, ay, w, h);
          // 石の面の、ゆるいふくらみ（まん中が少し明るい）
          const gr = g.createLinearGradient(0, ay, 0, ay + h);
          gr.addColorStop(0, 'rgba(255,240,255,0.10)');
          gr.addColorStop(0.5, 'rgba(255,240,255,0.02)');
          gr.addColorStop(1, 'rgba(10,0,20,0.22)');
          g.fillStyle = gr;
          g.fillRect(ax, ay, w, h);
          g.fillStyle = 'rgba(255,236,255,0.28)';   // 上と左の面取り
          g.fillRect(ax, ay, w, 1);
          g.fillStyle = 'rgba(255,236,255,0.14)';
          g.fillRect(ax, ay, 1, h);
          g.fillStyle = 'rgba(8,0,18,0.5)';   // 下と右の陰
          g.fillRect(ax, ay + h - 1.5, w, 1.5);
          g.fillStyle = 'rgba(8,0,18,0.3)';
          g.fillRect(ax + w - 1, ay, 1, h);
          for (let d = 0; d < 6; d++) {   // ざらつき
            const px = ax + tileHash(r * 9 + d, k, 9102) * w;
            const py = ay + tileHash(k * 5 + d, r, 9103) * h;
            g.fillStyle = d % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.18)';
            g.fillRect(px, py, 1.5, 1);
          }
          if (v > 0.78) {   // 欠け（角が落ちて、奥の暗さ）
            g.fillStyle = 'rgba(10,0,20,0.55)';
            g.beginPath(); g.moveTo(ax + w, ay); g.lineTo(ax + w - 5, ay); g.lineTo(ax + w, ay + 4); g.closePath(); g.fill();
          }
        }
      }
    }
    // 下の段の目地に、苔と桃色の小さな花（下ほど湿る）
    for (let d = 0; d < 7; d++) {
      const px = tileHash(d, 3, 9104) * T;
      const py = H - 1 - tileHash(3, d, 9105) * rh * 0.8;
      g.fillStyle = d % 3 === 0 ? 'rgba(255,140,200,0.55)' : 'rgba(90,120,80,0.45)';
      g.fillRect(px, py, d % 3 === 0 ? 1.5 : 2.5, 1.5);
    }
    const wet = g.createLinearGradient(0, H * 0.55, 0, H);
    wet.addColorStop(0, 'rgba(10,0,24,0)');
    wet.addColorStop(1, 'rgba(10,0,24,0.28)');
    g.fillStyle = wet;
    g.fillRect(0, H * 0.55, T, H * 0.45);
  });
}

/** 牢の荒い石積み：大きく不ぞろいな石・深い目地・鉄の輪と、そこから垂れる錆・しみ出した水の筋 */
function brickFace(g, look, T, H) {
  g.fillStyle = look.mortar;
  g.fillRect(0, 0, T, H);
  const rows = 3;
  const rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    // 石の幅は、行ごとに不ぞろい（2〜3 個。はしでつながる）
    const n = 2 + (r % 2);
    const cuts = [0];
    for (let k = 1; k < n; k++) cuts.push(Math.round((k / n + (tileHash(r, k, 9111) - 0.5) * 0.18) * T));
    cuts.push(T);
    const off = r % 2 ? Math.round(T * 0.3) : 0;
    for (let k = 0; k < n; k++) {
      const v = tileHash(r, k, 9112);
      const col = look.stone[Math.floor(v * look.stone.length)];
      const w = cuts[k + 1] - cuts[k] - 3;
      for (const sx of [cuts[k] + off, cuts[k] + off - T]) {
        const ax = sx + 1.5, ay = y0 + 1.5, hh = rh - 3;
        if (ax > T || ax + w < 0) continue;
        g.fillStyle = col;
        g.beginPath();   // 角の欠けた、いびつな石
        g.moveTo(ax + 2, ay); g.lineTo(ax + w - 1, ay + 1); g.lineTo(ax + w, ay + hh - 2); g.lineTo(ax + w - 3, ay + hh); g.lineTo(ax + 1, ay + hh - 1); g.lineTo(ax, ay + 3); g.closePath();
        g.fill();
        const gr = g.createLinearGradient(0, ay, 0, ay + hh);
        gr.addColorStop(0, 'rgba(235,225,255,0.12)');
        gr.addColorStop(1, 'rgba(0,0,10,0.3)');
        g.fillStyle = gr;
        g.fill();
        g.fillStyle = 'rgba(230,220,255,0.2)';
        g.fillRect(ax + 2, ay, w - 3, 1);
        for (let d = 0; d < 9; d++) {   // あばた
          g.fillStyle = d % 3 ? 'rgba(0,0,8,0.25)' : 'rgba(255,255,255,0.07)';
          g.fillRect(ax + tileHash(r * 7 + d, k, 9113) * w, ay + tileHash(k * 3 + d, r, 9114) * hh, 2, 1.5);
        }
      }
    }
  }
  // 鉄の輪（上の段）と、そこから垂れる錆
  const rx = T * (0.3 + 0.4 * tileHash(5, 5, 9115));
  const rust = g.createLinearGradient(0, rh * 0.6, 0, H);
  rust.addColorStop(0, 'rgba(150,70,40,0.5)');
  rust.addColorStop(1, 'rgba(120,50,30,0)');
  g.fillStyle = rust;
  g.fillRect(rx - 2, rh * 0.6, 4, H * 0.7);
  g.fillRect(rx + 3, rh * 0.8, 2, H * 0.4);
  g.strokeStyle = '#2a2430';
  g.lineWidth = 2.2;
  g.beginPath(); g.ellipse(rx, rh * 0.62, 4.5, 5.5, 0, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(190,180,210,0.45)';
  g.lineWidth = 0.8;
  g.beginPath(); g.ellipse(rx, rh * 0.62, 4.5, 5.5, 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
  g.fillStyle = '#2a2430';
  g.fillRect(rx - 2, rh * 0.62 - 7.5, 4, 3);
  // しみ出した水の筋（下ほど濃く、ぬれて光る）
  for (let k = 0; k < 3; k++) {
    const x = tileHash(k, 9, 9116) * T;
    const wg = g.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, 'rgba(10,6,20,0)');
    wg.addColorStop(1, 'rgba(10,6,20,0.35)');
    g.fillStyle = wg;
    g.fillRect(x, H * (0.2 + 0.3 * tileHash(9, k, 9117)), 2.5, H);
    g.fillStyle = 'rgba(200,200,255,0.12)';
    g.fillRect(x + 0.5, H * 0.75, 1, H * 0.25);
  }
  const wet = g.createLinearGradient(0, H * 0.5, 0, H);
  wet.addColorStop(0, 'rgba(6,4,16,0)');
  wet.addColorStop(1, 'rgba(6,4,16,0.4)');
  g.fillStyle = wet;
  g.fillRect(0, H * 0.5, T, H * 0.5);
}
/** 浴場の釉薬のタイル：白桃色の四角いタイル（照りと目地）。上に桃色の帯とハートのタイル、下は湯気の水滴とぬれ */
function tileFace(g, look, T, H) {
  g.fillStyle = look.mortar;
  g.fillRect(0, 0, T, H);
  const n = 4;
  const s = T / n;
  const rows = Math.ceil(H / s);
  for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
    const x = c * s, y = r * s;
    const band = r === 1;
    const v = tileHash(r, c, 9121);
    g.fillStyle = band ? (c % 2 ? '#e88ab4' : '#f4a6c8') : look.stone[Math.floor(v * look.stone.length)];
    g.fillRect(x + 1, y + 1, s - 2, s - 2);
    const gr = g.createLinearGradient(x, y, x + s, y + s);   // 釉薬の照り（左上が明るい）
    gr.addColorStop(0, 'rgba(255,255,255,0.45)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.08)');
    gr.addColorStop(1, 'rgba(120,60,90,0.18)');
    g.fillStyle = gr;
    g.fillRect(x + 1, y + 1, s - 2, s - 2);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(x + 2.5, y + 2.5, s * 0.3, 1);
    if (band && c % 2 === 0) { g.fillStyle = '#fff0f6'; heartPath(g, x + s / 2, y + s / 2, s * 0.2); g.fill(); }
  }
  // 湯気の水滴（下ほど多い）と、ぬれた照り
  for (let d = 0; d < 16; d++) {
    const x = tileHash(d, 1, 9122) * T, y = H * (0.35 + 0.65 * tileHash(1, d, 9123));
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillRect(x, y, 1.2, 1.6);
    g.fillStyle = 'rgba(120,60,90,0.25)';
    g.fillRect(x, y + 1.6, 1.2, 0.8);
  }
  const wet = g.createLinearGradient(0, H * 0.6, 0, H);
  wet.addColorStop(0, 'rgba(160,80,120,0)');
  wet.addColorStop(1, 'rgba(160,80,120,0.22)');
  g.fillStyle = wet;
  g.fillRect(0, H * 0.6, T, H * 0.4);
}
/** 本棚の面：木の枠と棚板。背表紙（色・幅・高さ・金の帯がばらばら。ところどころ傾き、抜けた所） */
function booksFace(g, look, T, H) {
  g.fillStyle = look.mortar;
  g.fillRect(0, 0, T, H);
  const shelves = 3;
  const sh = H / shelves;
  const COL = ['#8a2a3a', '#2e4a6e', '#3a5a3a', '#6a3a6a', '#a8743a', '#c24a7a', '#4a3a2a', '#2a5a5a', '#9a5a2a'];
  for (let r = 0; r < shelves; r++) {
    const y1 = (r + 1) * sh - 3;   // 棚板の上
    const ib = g.createLinearGradient(0, r * sh, 0, y1);   // 棚の奥の暗さ
    ib.addColorStop(0, '#120a06');
    ib.addColorStop(1, '#24160c');
    g.fillStyle = ib;
    g.fillRect(2, r * sh, T - 4, sh - 3);
    let x = 3;
    let k = 0;
    while (x < T - 4) {
      const bw = 2.5 + tileHash(r, k, 9131) * 3.5;
      if (x + bw > T - 3) break;
      if (tileHash(k, r, 9132) < 0.07) { x += bw + 1; k++; continue; }   // 抜けた所
      const bh = sh * (0.62 + 0.3 * tileHash(r * 3, k, 9133));
      const col = COL[Math.floor(tileHash(k, r * 5, 9134) * COL.length)];
      const lean = tileHash(r, k * 7, 9135) < 0.08 ? 2.5 : 0;
      g.save();
      g.translate(x + bw / 2, y1);
      if (lean) g.rotate(0.22);
      g.fillStyle = col;
      g.fillRect(-bw / 2, -bh, bw, bh);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(-bw / 2, -bh, 0.8, bh);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(bw / 2 - 0.8, -bh, 0.8, bh);
      if (tileHash(k, r, 9136) < 0.55) { g.fillStyle = 'rgba(230,190,90,0.8)'; g.fillRect(-bw / 2, -bh + 2.5, bw, 1); g.fillRect(-bw / 2, -4, bw, 1); }
      g.restore();
      x += bw + (lean ? 2 : 0.4);
      k++;
    }
    // 棚板
    g.fillStyle = '#7a5434';
    g.fillRect(0, y1, T, 3);
    g.fillStyle = 'rgba(255,220,170,0.35)';
    g.fillRect(0, y1, T, 0.8);
  }
  // 枠の柱（左右）
  for (const x of [0, T - 2.5]) {
    g.fillStyle = '#5e3e26';
    g.fillRect(x, 0, 2.5, H);
    g.fillStyle = 'rgba(255,220,170,0.2)';
    g.fillRect(x, 0, 0.8, H);
  }
}

// ---------------- 置き場所（地図ごとに 1 回） ----------------
const placeCache = new WeakMap();
function floorOk(map, x, y, look = null) {
  if (x < 1 || y < 1 || x >= map.w - 1 || y >= map.h - 1) return false;
  const i = y * map.w + x;
  if (map.tiles[i] !== TILE.FLOOR || (map.deco[i] && !look?.okDeco?.includes(map.deco[i]))) return false;
  if (map.height && map.height[i] !== 0) return false;
  return !stairAt(map, x, y) && !spanAt(map, x, y) && !chasmAt(map, x, y);
}
function inDeco(d, x, y) {
  if (!d) return false;
  if (d.type === 'rug') return x >= d.x0 - 1 && x < d.x1 + 1 && y >= d.y0 - 1 && y < d.y1 + 1;
  if (d.type === 'circle') return Math.hypot(x + 0.5 - d.cx, y + 0.5 - d.cy) <= d.r + 1.2;
  return false;
}
function places(map, look, T) {
  let P = placeCache.get(map);
  if (P && P.T === T) return P;
  P = { T, puddles: [], shafts: [], mirrors: new Map(), water: [], sun: null };
  { const r0 = map.rooms?.[0] ?? { x: 1, y: 1 }; P.sun = { x: -T * (0.3 + 0.45 * tileHash(r0.x, r0.y, 9308)) * (tileHash(r0.y, r0.x, 9309) < 0.5 ? 1 : -1), y: -T * (0.8 + 0.3 * tileHash(r0.x, 3, 9310)) }; }   // 階ごとの光の向き
  placeUnder(map, look, T, P);
  const rooms = (map.rooms ?? []).filter((r) => !r.blocker && r.w >= 3 && r.h >= 3);
  rooms.forEach((room, ri) => {
    const rd = roomDeco(map, room);
    const okN = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!floorOk(map, x + dx, y + dy, look)) return false; return true; };
    // 水たまり（浴場のように、どこもぬれている所は、部屋に 2〜3 つ）
    const h = tileHash(room.x, room.y, 9201);
    const n = !look.puddle ? 0 : look.puddle >= 0.9 ? (h < 0.5 ? 3 : 2) : h < look.puddle * 0.4 ? 2 : h < look.puddle ? 1 : 0;
    for (let k = 0; k < n; k++) {
      for (let t = 0; t < 10; t++) {
        const tx = room.x + 1 + Math.floor(tileHash(room.x + k * 7 + t, room.y + ri, 9202) * Math.max(1, room.w - 2));
        const ty = room.y + 1 + Math.floor(tileHash(room.x + ri, room.y + k * 5 + t, 9203) * Math.max(1, room.h - 2));
        if (!okN(tx, ty) || inDeco(rd, tx, ty) || P.puddles.some((p) => Math.abs(p.tx - tx) < 3 && Math.abs(p.ty - ty) < 3)) continue;
        const s = tileHash(tx, ty, 9204);
        const cx = (tx + 0.5 + (tileHash(tx, ty, 9205) - 0.5) * 0.3) * T;
        const cy = (ty + 0.5 + (tileHash(ty, tx, 9206) - 0.5) * 0.3) * T;
        const blobs = [{ dx: 0, dy: 0, rx: T * (0.62 + 0.25 * s), ry: T * (0.4 + 0.14 * s) }];
        const m = 2 + Math.floor(tileHash(tx, ty, 9207) * 3);
        for (let b = 0; b < m; b++) {
          const a = tileHash(tx + b, ty, 9208) * Math.PI * 2;
          const d = T * (0.3 + 0.25 * tileHash(tx, ty + b, 9209));
          blobs.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.65, rx: T * (0.22 + 0.22 * tileHash(b, tx, 9210)), ry: T * (0.16 + 0.14 * tileHash(ty, b, 9211)) });
        }
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const b of blobs) { x0 = Math.min(x0, cx + b.dx - b.rx); x1 = Math.max(x1, cx + b.dx + b.rx); y0 = Math.min(y0, cy + b.dy - b.ry); y1 = Math.max(y1, cy + b.dy + b.ry); }
        P.puddles.push({ tx, ty, cx, cy, blobs, x0, x1, y0, y1, seed: s, drip: 2.5 + 4 * tileHash(ty, tx, 9212), under: false, lv: 0 });
        break;
      }
    }
    // 光の差しこみ（広めの部屋。shaftPer：大きな部屋ほど本数をふやす）
    const nShaft = room.w * room.h >= 16 && tileHash(room.x, room.y, 9301) < look.shaft ? Math.min(4, 1 + (look.shaftPer ? Math.floor((room.w * room.h) / look.shaftPer) : 0)) : 0;
    for (let ns = 0; ns < nShaft; ns++) {
      for (let t = 0; t < 14; t++) {
        const tx = room.x + 1 + Math.floor(tileHash(room.x + t + ns * 31, room.y, 9302) * Math.max(1, room.w - 2));
        const ty = room.y + 1 + Math.floor(tileHash(room.x, room.y + t + ns * 17, 9303) * Math.max(1, room.h - 2));
        if (!floorOk(map, tx, ty, look) || P.shafts.some((q) => Math.abs(q.tx - tx) + Math.abs(q.ty - ty) < 4)) continue;
        const s = tileHash(tx, ty, 9304);
        P.shafts.push({ tx, ty, wx: (tx + 0.5) * T, wy: (ty + 0.5) * T, w: T * (0.62 + 0.3 * s), d: T * (0.42 + 0.2 * tileHash(ty, tx, 9305)), lean: { x: P.sun.x * (0.94 + 0.12 * tileHash(tx, 1, 9306)), y: P.sun.y * (0.94 + 0.12 * tileHash(1, ty, 9307)) }, seed: s * 100, under: false, lv: 0 });   // 光は同じ空から：階の中の柱は、ほぼ平行
        break;
      }
    }
    // 古い鏡（部屋の奥の壁。前が 3 マス以上ひらけている所）
    if (tileHash(room.x, room.y, 9401) < look.mirror) {
      const y = room.y - 1;
      const cand = [];
      for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
        if (y < 1 || map.tiles[y * map.w + x] !== TILE.WALL || !solidAt(map, x, y) || map.deco[y * map.w + x]) continue;
        if (torchAt(map, x, y) || cryptPropAt(map, x, y)) continue;
        if (map.height && map.height[y * map.w + x] !== 0) continue;
        if (!(floorOk(map, x, y + 1, look) && floorOk(map, x, y + 2, look) && floorOk(map, x, y + 3, look))) continue;
        if (torchAt(map, x - 1, y) && torchAt(map, x + 1, y)) continue;
        cand.push(x);
      }
      if (cand.length) {
        const x = cand[Math.floor(tileHash(room.x, room.y, 9402) * cand.length)];
        P.mirrors.set(y * map.w + x, { x, y, v: Math.floor(tileHash(x, y, 9403) * 2) });
      }
    }
  });
  placeCache.set(map, P);
  return P;
}
/**
 * 地下（map.under。dungeon/terrainRelief.js）の水と光：水路・水槽の水面（四角）・通路の小さな水たまり・天井の格子から差しこむ光
 *   水面は、通路より WATER_DROP だけ低い
 */
function placeUnder(map, look, T, P) {
  const U = map.under;
  if (!U || !U.depth) return;
  const lv = -U.depth;
  for (const r of U.water ?? []) {
    P.water.push({ rect: r, x0: r.x * T, x1: (r.x + r.w) * T, y0: r.y * T, y1: (r.y + r.h) * T, tx: r.x + (r.w >> 1), ty: r.y + (r.h >> 1), lv, axis: r.w >= r.h ? 'ew' : 'ns', seed: tileHash(r.x, r.y, 9220), under: true, kind: U.kind, flow: Boolean(U.flow) });
  }
  // 通路の水たまり（1 マス幅の通路にも入るよう、小さめ・通路の向きに長く）
  const walks = U.walks ?? [];
  const isWalk = (x, y) => walks.some((q) => q.x === x && q.y === y);
  for (const q of walks) {
    if (tileHash(q.x, q.y, 9221) >= (look.underPuddle ?? 0)) continue;
    if (P.puddles.some((p) => Math.abs(p.tx - q.x) + Math.abs(p.ty - q.y) < 3)) continue;
    const ew = isWalk(q.x - 1, q.y) || isWalk(q.x + 1, q.y);
    const s = tileHash(q.x, q.y, 9222);
    const cx = (q.x + 0.5) * T, cy = (q.y + 0.5) * T;
    const blobs = [{ dx: 0, dy: 0, rx: T * (ew ? 0.42 + 0.12 * s : 0.3), ry: T * (ew ? 0.22 : 0.36 + 0.1 * s) }];
    blobs.push({ dx: (ew ? 0.28 : 0.06) * T * (s < 0.5 ? -1 : 1), dy: (ew ? 0.05 : 0.22) * T, rx: T * 0.2, ry: T * 0.14 });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const b of blobs) { x0 = Math.min(x0, cx + b.dx - b.rx); x1 = Math.max(x1, cx + b.dx + b.rx); y0 = Math.min(y0, cy + b.dy - b.ry); y1 = Math.max(y1, cy + b.dy + b.ry); }
    P.puddles.push({ tx: q.x, ty: q.y, cx, cy, blobs, x0, x1, y0, y1, seed: s, drip: 2 + 3 * tileHash(q.y, q.x, 9223), under: true, lv });
  }
  // 天井の格子から差しこむ光：トンネル（水路・回廊）は 2〜3 か所（橋・通り抜けと通路）・部屋は水のまん中（水の無い部屋は、捧げの泉の上）。地下室は無し
  const spots = U.shape === 'tunnel' ? [...[...(U.bridges ?? []), ...(U.cross ?? [])].filter((_, k) => k % 2 === 0), ...walks.filter((q) => tileHash(q.x, q.y, 9224) < 0.06)].slice(0, 3)
    : U.shape === 'chamber' ? (U.water?.[0] ? [{ x: U.water[0].x + (U.water[0].w >> 1), y: U.water[0].y + (U.water[0].h >> 1) }] : [{ x: U.cx, y: U.cy }]) : [];
  for (const q of spots) {
    const s = tileHash(q.x, q.y, 9225);
    P.shafts.push({ tx: q.x, ty: q.y, wx: (q.x + 0.5) * T, wy: (q.y + 0.5) * T, w: T * 0.55, d: T * 0.42, lean: { x: -T * (0.15 + 0.15 * s), y: -T * (0.3 + 0.15 * s) }, seed: s * 100, under: true, lv, grate: true });
  }
}
export function puddlesOf(map, look, T) { return look ? places(map, look, T).puddles : []; }
export function waterOf(map, look, T) { return look ? places(map, look, T).water : []; }
export function shaftsOf(map, look, T) { return look ? places(map, look, T).shafts : []; }
export function mirrorAt(map, look, T, x, y) { return look ? places(map, look, T).mirrors.get(y * map.w + x) ?? null : null; }

const inView = (p, xa, xb, ya, yb) => p.tx >= xa - 2 && p.tx <= xb + 2 && p.ty >= ya - 2 && p.ty <= yb + 2;

// ---------------- 水たまり ----------------
/** 床の絵（真上から。ワールドの座標）に：まわりの湿り・水の暗さ */
export function drawPuddleFloor(g, map, look, T, xa, xb, ya, yb) {
  if (!canMake() || !look) return;
  for (const p of puddlesOf(map, look, T)) {
    if (p.under || !inView(p, xa, xb, ya, yb) || !map.explored[p.ty * map.w + p.tx]) continue;
    wetPatch(g, p, look, map.visible[p.ty * map.w + p.tx] ? 1 : 0.55);
  }
}
function wetPatch(g, p, look, vis) {
  g.save();
  g.fillStyle = `rgba(6,0,16,${(0.16 * vis).toFixed(3)})`;   // 湿り（石が濃く見える）
  g.beginPath();
  for (const b of p.blobs) { g.moveTo(p.cx + b.dx + b.rx * 1.3, p.cy + b.dy); g.ellipse(p.cx + b.dx, p.cy + b.dy, b.rx * 1.3, b.ry * 1.35, 0, 0, Math.PI * 2); }
  g.fill();
  g.fillStyle = `rgba(${look.water},${(0.5 * vis).toFixed(3)})`;
  g.beginPath();
  for (const b of p.blobs) { g.moveTo(p.cx + b.dx + b.rx, p.cy + b.dy); g.ellipse(p.cx + b.dx, p.cy + b.dy, b.rx, b.ry, 0, 0, Math.PI * 2); }
  g.fill();
  g.restore();
}
/** 地下の床のマス（sx, sy）の絵に、そのマスにかかる水たまりのぬれを（低い床の絵。dungeonView.levelsRowPersp の capOf から） */
export function drawPuddleCap(g, map, look, T, sx, sy) {
  if (!canMake() || !look || !map.under) return;
  for (const p of puddlesOf(map, look, T)) {
    if (!p.under || Math.abs(p.tx - sx) > 1 || Math.abs(p.ty - sy) > 1) continue;
    g.save();
    g.beginPath(); g.rect(sx * T, sy * T, T, T); g.clip();
    wetPatch(g, p, look, 1);
    g.restore();
  }
}

/** 水面が通路より低い量（地下の水路・水槽。ワールドの高さ） */
export const WATER_DROP = 14;

const ripples = [];   // { x, y（ワールド）, t0, big }
const lastTile = new Map();
function inPuddle(p, wx, wy, k = 1.05) {
  for (const b of p.blobs) {
    const dx = (wx - p.cx - b.dx) / (b.rx * k);
    const dy = (wy - p.cy - b.dy) / (b.ry * k);
    if (dx * dx + dy * dy <= 1) return true;
  }
  return false;
}
/** 水面の形（画面の点の列）：水たまりはブロブ、水路・水槽は四角。hw：水面の高さ */
function patchPath(g, P, p, camX, camYt, hw) {
  g.beginPath();
  if (p.rect) {
    const q = [P.ground(p.x0 - camX, p.y0 - camYt, hw), P.ground(p.x1 - camX, p.y0 - camYt, hw), P.ground(p.x1 - camX, p.y1 - camYt, hw), P.ground(p.x0 - camX, p.y1 - camYt, hw)];
    q.forEach((a, k) => (k ? g.lineTo(a.x, a.y) : g.moveTo(a.x, a.y)));
    g.closePath();
    return;
  }
  for (const b of p.blobs) {
    const N = 18;
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * Math.PI * 2;
      const q = P.ground(p.cx + b.dx + Math.cos(a) * b.rx - camX, p.cy + b.dy + Math.sin(a) * b.ry - camYt, hw);
      if (k === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y);
    }
    g.closePath();
  }
}

/**
 * 水面の映りこみ（画面に。床を貼ったあと、壁・キャラの前）：水たまり・地下の水路と水槽。
 *   ctx：{ map, look, P, T, RH, camX, camY, camYt, time, WH, units: [{ unit, v, q, fx, fy, hf }]（fx・fy：足もとの、カメラからの座標。hf：立っている床の高さ）, under（主人公が地下にいる）, fade }
 *   平らな鏡の決まり：水面の高さ hw に対して、高さ h の点は 2hw − h に映る
 */
export function drawPuddleReflections(g, ctx) {
  const { map, look, P, T, camX, camYt, time, WH, units } = ctx;
  if (!canMake() || !look) return;
  const RH = ctx.RH ?? 30;
  const under = Boolean(ctx.under);
  const pud = puddlesOf(map, look, T).filter((p) => p.under === under);
  const wat = under ? waterOf(map, look, T) : [];
  if (!pud.length && !wat.length) return;
  // 歩くと波紋（水たまりのマスへ入ったとき）
  for (const d of units) {
    const u = d.unit;
    const key = u.tx * 4096 + u.ty;
    if (lastTile.get(u.id) === key) continue;
    lastTile.set(u.id, key);
    const wx = (u.tx + 0.5) * T, wy = (u.ty + 0.5) * T;
    for (const p of pud) if (Math.abs(p.tx - u.tx) <= 2 && Math.abs(p.ty - u.ty) <= 2 && inPuddle(p, wx, wy, 1.2)) { ripples.push({ x: wx, y: wy, t0: time, big: true }); ripples.push({ x: wx, y: wy, t0: time + 0.18, big: false }); break; }
  }
  if (lastTile.size > 400) lastTile.clear();
  for (let i = ripples.length - 1; i >= 0; i--) if (time - ripples[i].t0 > 1.6 || ripples[i].t0 - time > 1) ripples.splice(i, 1);
  for (const p of [...wat, ...pud]) {
    const i0 = p.ty * map.w + p.tx;
    if (!map.explored[i0]) continue;
    const vis = map.visible[i0];
    const base = p.lv * RH;   // 立っている床の高さ
    const hw = p.rect ? base - WATER_DROP : base;   // 水面
    const a0 = P.ground(p.x0 - camX, p.y0 - camYt, hw);
    const a1 = P.ground(p.x1 - camX, p.y1 - camYt, hw);
    if ((a0.z != null && a0.z <= 1) || (a1.z != null && a1.z <= 1)) continue;
    if (a1.y < -40 || a0.y > 4000 || a1.x < -400 || a0.x > 4000) continue;
    const fade = (ctx.fade ? ctx.fade(p.ty) : 1) * (vis ? 1 : 0.45);
    if (fade <= 0) continue;
    g.save();
    if (fade < 1) g.globalAlpha *= fade;
    patchPath(g, P, p, camX, camYt, hw);
    g.clip();
    const top = P.ground((p.x0 + p.x1) / 2 - camX, p.y0 - camYt, hw);
    const bot = P.ground((p.x0 + p.x1) / 2 - camX, p.y1 - camYt, hw);
    const bx0 = Math.min(a0.x, P.ground(p.x0 - camX, p.y1 - camYt, hw).x) - 4;
    const bx1 = Math.max(a1.x, P.ground(p.x1 - camX, p.y0 - camYt, hw).x) + 4;
    const by0 = top.y - 4, bh = bot.y - top.y + 8;
    // 1. 水面の照り（遠い側ほど、よく映す）
    const gr = g.createLinearGradient(0, top.y, 0, bot.y);
    gr.addColorStop(0, `rgba(${look.sheen},${p.rect ? 0.22 : 0.34})`);
    gr.addColorStop(0.55, `rgba(${look.sheen},0.10)`);
    gr.addColorStop(1, `rgba(${look.sheen},0.03)`);
    g.fillStyle = gr;
    g.fillRect(bx0, by0, bx1 - bx0, bh);
    if (vis) {
      // 2. 奥の壁（手前を向いた面）と燭台：高さ h → 2hw − h
      const tyMin = Math.floor(p.y0 / T) - 5, tyMax = Math.floor(p.y0 / T);
      const txMin = Math.floor(p.x0 / T) - 1, txMax = Math.floor((p.x1 - 1) / T) + 1;
      for (let y = tyMin; y <= tyMax; y++) {
        if (y < 0 || y + 1 >= map.h) continue;
        for (let x = Math.max(0, txMin); x <= Math.min(map.w - 1, txMax); x++) {
          const i = y * map.w + x;
          const j = i + map.w;
          if (map.tiles[i] !== TILE.WALL || map.deco[i] === 10 || !map.explored[i]) continue;
          if (map.tiles[j] === TILE.WALL && map.deco[j] !== 10) continue;
          const yw = (y + 1) * T - camYt;
          const hb = under ? base : 0;               // 壁の足もと
          const hTop = under ? 0 : WH * 0.9;          // 壁の上（地下は、地上の床の高さまで）
          const r0 = 2 * hw - hb, r1 = 2 * hw - hTop;
          const q0 = P.ground(x * T - camX, yw, r0), q1 = P.ground((x + 1) * T - camX, yw, r0);
          const q2 = P.ground((x + 1) * T - camX, yw, r1), q3 = P.ground(x * T - camX, yw, r1);
          const wg = g.createLinearGradient(0, q0.y, 0, q3.y);
          wg.addColorStop(0, 'rgba(70,56,100,0.5)');
          wg.addColorStop(0.6, 'rgba(40,30,64,0.32)');
          wg.addColorStop(1, 'rgba(20,10,40,0)');
          g.fillStyle = wg;
          g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.lineTo(q2.x, q2.y); g.lineTo(q3.x, q3.y); g.closePath(); g.fill();
          g.strokeStyle = 'rgba(14,6,26,0.35)';   // 目地の横線（壁の石積みが、さかさに）
          g.lineWidth = 1;
          g.beginPath();
          for (let hh = 24; hh < (hTop - hb) * 0.8; hh += 24) { const a = P.ground(x * T - camX, yw, r0 - hh), b = P.ground((x + 1) * T - camX, yw, r0 - hh); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
          g.stroke();
          if (!under && torchAt(map, x, y)) {
            const f = P.ground(x * T + T / 2 - camX, yw, 2 * hw - Math.min(WH * 0.6, 110));
            const flick = 1 + 0.08 * Math.sin(time * 9 + x * 31 + y) + 0.05 * Math.sin(time * 15.3 + x * 7);
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.translate(f.x + Math.sin(time * 2.3 + x) * 1.2 * f.s, f.y);
            g.scale(1, 2.6);
            const R = 14 * f.s * flick;
            const rg = g.createRadialGradient(0, 0, 0, 0, 0, R);
            rg.addColorStop(0, 'rgba(255,200,230,0.75)');
            rg.addColorStop(0.35, 'rgba(255,140,200,0.4)');
            rg.addColorStop(1, 'rgba(255,120,190,0)');
            g.fillStyle = rg;
            g.fillRect(-R, -R, R * 2, R * 2);
            g.restore();
          }
        }
      }
      // 3. キャラ（水面で上下に折り返す。奥の子から）
      const near = units.filter((d) => d.fx + camX > p.x0 - T * 0.9 && d.fx + camX < p.x1 + T * 0.9 && d.fy + camYt > p.y0 - T * 3.2 && d.fy + camYt < p.y1 + T * 0.6 && Math.abs(d.hf - base) < RH * 1.5);
      near.sort((a, b) => a.fy - b.fy);
      for (const d of near) {
        const qr = P.ground(d.fx, d.fy, 2 * hw - d.hf);
        if (qr.z != null && qr.z <= 1) continue;
        g.save();
        g.globalAlpha *= p.rect ? 0.55 : 0.62;
        const wob = Math.sin(time * (p.rect ? 3.1 : 2.2) + p.seed * 9 + d.fy * 0.02) * (p.rect ? 1.6 : 0.8) * qr.s;
        g.translate(qr.x + wob, qr.y);
        g.scale(qr.s, -qr.s * 0.94);
        g.translate(-qr.x, -qr.y);
        d.v.x = qr.x; d.v.y = qr.y;
        d.v.noShadow = true;
        try { d.v.draw(g); } finally { d.v.noShadow = false; }
        g.restore();
      }
    }
    // 4. 水の色（映りこみを沈める）・ゆらぐ照りの筋
    g.fillStyle = `rgba(${look.water},${p.rect ? 0.12 : 0.16})`;
    g.fillRect(bx0, by0, bx1 - bx0, bh);
    g.save();
    g.globalCompositeOperation = 'lighter';
    if (p.rect) {
      // 流れる水：流れの向きに、明るい筋がゆっくり流れる（水槽は、ゆらぐだけ）
      const flow = p.flow;
      const ew = p.axis === 'ew';
      const len = ew ? p.x1 - p.x0 : p.y1 - p.y0;
      const wid = ew ? p.y1 - p.y0 : p.x1 - p.x0;
      for (let k = 0; k < Math.max(6, Math.round(len / T) * 4); k++) {
        const lane = (0.15 + 0.7 * tileHash(k, Math.round(p.seed * 99), 9231)) * wid;
        const sp = flow ? 26 + 18 * tileHash(k, 7, 9232) : 0;
        const along = (((tileHash(k, 3, 9233) * len + time * sp) % len) + len) % len;
        const sl = T * (0.25 + 0.3 * tileHash(k, 5, 9234));
        const a = (0.14 + 0.1 * Math.sin(time * 1.7 + k * 1.3)) * (flow ? 1 : 0.7);
        const wx0 = ew ? p.x0 + along : p.x0 + lane, wy0 = ew ? p.y0 + lane : p.y0 + along;
        const qa = P.ground(wx0 - camX, wy0 - camYt, hw), qb = P.ground((ew ? wx0 + sl : wx0) - camX, (ew ? wy0 : wy0 + sl) - camYt, hw);
        g.strokeStyle = `rgba(255,232,250,${a.toFixed(3)})`;
        g.lineWidth = Math.max(1, 1.3 * qa.s);
        g.beginPath(); g.moveTo(qa.x, qa.y); g.lineTo(qb.x, qb.y); g.stroke();
      }
    } else {
      for (let k = 0; k < 3; k++) {
        const yy = top.y + (bot.y - top.y) * (0.2 + 0.25 * k) + Math.sin(time * 0.9 + k * 2 + p.seed * 5) * 1.5;
        g.fillStyle = `rgba(255,230,250,${(0.05 + 0.03 * Math.sin(time * 1.3 + k)).toFixed(3)})`;
        g.fillRect(bx0 + (bx1 - bx0) * (0.15 + 0.1 * k), yy, (bx1 - bx0) * (0.4 - 0.08 * k), Math.max(1, top.s * 1.2));
      }
    }
    g.restore();
    // 5. 波紋（歩いた所・天井からのしずく）。水たまりだけ
    if (!p.rect) {
      const drip = (time + p.seed * 7) % p.drip;
      const rs = ripples.filter((r) => r.x > p.x0 - T && r.x < p.x1 + T && r.y > p.y0 - T && r.y < p.y1 + T && time >= r.t0);
      if (drip < 1.4) {
        const n = Math.floor((time + p.seed * 7) / p.drip);
        const b = p.blobs[0];
        rs.push({ x: p.cx + (tileHash(n, p.tx, 9501) - 0.5) * b.rx * 1.2, y: p.cy + (tileHash(p.ty, n, 9502) - 0.5) * b.ry * 1.2, t0: time - drip, big: false });
      }
      for (const r of rs) {
        const age = time - r.t0;
        for (let w = 0; w < (r.big ? 3 : 2); w++) {
          const a2 = age - w * 0.22;
          if (a2 <= 0) continue;
          const R = (r.big ? T * 0.75 : T * 0.45) * Math.min(1, a2 / 1.1) ** 0.7;
          const al = (r.big ? 0.55 : 0.4) * Math.max(0, 1 - a2 / 1.25) * (1 - w * 0.25);
          if (al <= 0.01) continue;
          g.strokeStyle = `rgba(255,226,246,${al.toFixed(3)})`;
          g.lineWidth = Math.max(1, 1.3 * top.s);
          g.beginPath();
          for (let k = 0; k <= 20; k++) {
            const a = (k / 20) * Math.PI * 2;
            const q = P.ground(r.x + Math.cos(a) * R - camX, r.y + Math.sin(a) * R * 0.9 - camYt, hw);
            if (k === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y);
          }
          g.stroke();
        }
      }
    }
    g.restore();
    // 6. ふちの光（遠い側の水ぎわに、細い照り）
    g.save();
    if (fade < 1) g.globalAlpha *= fade;
    g.strokeStyle = 'rgba(255,232,250,0.22)';
    g.lineWidth = Math.max(1, top.s);
    g.beginPath();
    if (p.rect) {
      const a = P.ground(p.x0 - camX, p.y0 - camYt + 1, hw), b = P.ground(p.x1 - camX, p.y0 - camYt + 1, hw);
      g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
    } else {
      const b = p.blobs[0];
      for (let k = 0; k <= 12; k++) {
        const a = Math.PI + (k / 12) * Math.PI * 0.95 + 0.05;
        const q = P.ground(p.cx + b.dx + Math.cos(a) * b.rx * 0.98 - camX, p.cy + b.dy + Math.sin(a) * b.ry * 0.98 - camYt, hw);
        if (k === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y);
      }
    }
    g.stroke();
    g.restore();
    if (p.rect && look.hot) hotSteam(g, P, p, camX, camYt, hw, time, fade);
  }
}
/** 地下の湯の湯気（水面から、やわらかい白桃色のかたまりが、ゆらぎながら上って消える） */
function hotSteam(g, P, p, camX, camYt, hw, time, fade) {
  const n = Math.max(4, Math.round(((p.x1 - p.x0) * (p.y1 - p.y0)) / (48 * 48)) * 3);
  g.save();
  if (fade < 1) g.globalAlpha *= fade;
  for (let k = 0; k < n; k++) {
    const per = 4 + 3 * tileHash(k, 1, 9261);
    const ph = ((time + tileHash(k, 2, 9262) * per) % per) / per;   // 0 → 1：上りながら消える
    const wx = p.x0 + (p.x1 - p.x0) * tileHash(k, 3, 9263) + Math.sin(time * 0.6 + k) * 6;
    const wy = p.y0 + (p.y1 - p.y0) * tileHash(k, 4, 9264);
    const q = P.ground(wx - camX, wy - camYt, hw + ph * 70);
    if (q.z != null && q.z <= 1) continue;
    const R = (10 + 18 * ph) * q.s;
    const al = 0.26 * Math.sin(ph * Math.PI);
    const rg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R);
    rg.addColorStop(0, `rgba(255,236,246,${al.toFixed(3)})`);
    rg.addColorStop(1, 'rgba(255,236,246,0)');
    g.fillStyle = rg;
    g.fillRect(q.x - R, q.y - R, R * 2, R * 2);
  }
  g.restore();
}

/**
 * 水路・水槽の水面の絵（真上から・T × T・毎フレーム）。暗い水に、底のゆらめき。流れは描かない（流れの筋は映りこみの中で）
 *   使い回しのキャンバス（persp.flat ですぐに貼る）
 */
let waterCv = null;
export function waterCapArt(look, T, x, y, time) {
  if (!canMake()) return null;
  waterCv ??= document.createElement('canvas');
  if (waterCv.width !== T) { waterCv.width = T; waterCv.height = T; }
  const g = waterCv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  const wc = look.waterCap ?? ['#2c3a6e', '#33306a', '#241c4c'];
  const gr = g.createLinearGradient(0, 0, 0, T);
  gr.addColorStop(0, wc[0]);
  gr.addColorStop(0.5, wc[1]);
  gr.addColorStop(1, wc[2]);
  g.fillStyle = gr;
  g.fillRect(0, 0, T, T);
  // 水底のゆらめく光（となりのマスとつながるよう、ワールドの座標で）
  for (let k = 0; k < 5; k++) {
    const wx = x * T + ((tileHash(x, y, 9241 + k) * T + Math.sin(time * 0.7 + k) * 6) % T);
    const wy = y * T + tileHash(y, x, 9246 + k) * T + Math.cos(time * 0.6 + k * 2) * 4;
    const R = T * (0.18 + 0.12 * tileHash(k, x, 9251));
    const rg = g.createRadialGradient(wx - x * T, wy - y * T, 0, wx - x * T, wy - y * T, R);
    rg.addColorStop(0, `rgba(${look.caustic ?? '170,200,255'},${(0.16 + 0.07 * Math.sin(time * 1.3 + k + x)).toFixed(3)})`);
    rg.addColorStop(1, `rgba(${look.sheen},0)`);
    g.fillStyle = rg;
    g.fillRect(0, 0, T, T);
  }
  return waterCv;
}

// ---------------- 光の差しこみ ----------------
/** 床の光だまり（床の絵に。足し合わせ） */
export function drawShaftPools(g, map, look, T, xa, xb, ya, yb, time) {
  if (!canMake() || !look) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const s of shaftsOf(map, look, T)) {
    if (s.under || !inView(s, xa, xb, ya, yb) || !map.explored[s.ty * map.w + s.tx]) continue;
    const vis = map.visible[s.ty * map.w + s.tx] ? 1 : 0.4;
    const br = (0.9 + 0.1 * Math.sin(time * 0.35 + s.seed)) * vis;
    const w = s.w * 0.62, d = s.d * 0.62;
    g.save();
    g.translate(s.wx, s.wy);
    g.scale(1, d / w);
    const R = w * 1.55;
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
    gr.addColorStop(0, `rgba(${look.beam},${(0.3 * br).toFixed(3)})`);
    gr.addColorStop(0.45, `rgba(${look.beam},${(0.18 * br).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${look.beam},0)`);
    g.fillStyle = gr;
    g.fillRect(-R, -R, R * 2, R * 2);
    g.restore();
    // 割れ目の形の、くっきりした光（ふちは少しぼける）
    g.fillStyle = `rgba(${look.beam},${(0.12 * br).toFixed(3)})`;
    for (const k of [1, 0.82]) { g.beginPath(); g.ellipse(s.wx, s.wy, w * k, d * k, 0, 0, Math.PI * 2); g.fill(); }
    if (look.shaftBars) {   // 高窓の鉄格子の影（縦の格子 4 本と、横の桟 1 本）
      g.save();
      g.globalCompositeOperation = 'source-over';
      g.beginPath(); g.ellipse(s.wx, s.wy, w * 1.05, d * 1.05, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = `rgba(8,4,20,${(0.32 * br).toFixed(3)})`;
      for (let j = -2; j <= 1; j++) g.fillRect(s.wx + (j + 0.5) * w * 0.42 - 2, s.wy - d * 1.1, 4, d * 2.2);
      g.fillRect(s.wx - w * 1.1, s.wy - 2, w * 2.2, 3.5);
      g.restore();
    }
  }
  g.restore();
}

function hull(pts) {
  const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [];
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  const up = [];
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
/** その行に、光の柱があるか */
export function shaftRowHas(map, look, T, y, under = false) {
  return look ? shaftsOf(map, look, T).some((s) => s.ty === y && s.under === under) : false;
}
/**
 * 光の柱（行ごと。その行の壁のあと、キャラの前）：天井の割れ目（高さ Hc）から床の光だまりへ、斜めの光。
 *   体積：上の口と床の口を結んだ外形を、足し合わせで淡く。中に細い筋が数本（ゆっくり明るさが変わる）・舞うほこり
 */
export function drawShaftRow(g, ctx, y) {
  const { map, look, P, T, camX, camYt, time, WH } = ctx;
  if (!canMake() || !look) return;
  const under = Boolean(ctx.under);
  const RH = ctx.RH ?? 30;
  for (const s of shaftsOf(map, look, T)) {
    if (s.ty !== y || s.under !== under || !map.explored[s.ty * map.w + s.tx]) continue;
    // 光の口（天井。地下は、地上の床の高さの格子）と、光が落ちる面（床・水面）の高さ
    const hb = s.lv * RH - (map.deco[s.ty * map.w + s.tx] === 10 ? WATER_DROP : 0);
    const Hc = s.under ? 0 : WH * 1.08;
    const vis = map.visible[s.ty * map.w + s.tx] ? 1 : 0.35;
    const fade = (ctx.fade ? ctx.fade(y) : 1) * vis;
    if (fade <= 0) continue;
    const tcx = s.wx + s.lean.x, tcy = s.wy + s.lean.y;
    const G = (wx, wy, h) => P.ground(wx - camX, wy - camYt, h);
    const corner = (u, v, k) => {   // k：0 天井・1 床
      const w = s.w * (0.5 + 0.12 * k), d = s.d * (0.5 + 0.12 * k);
      const cx = tcx + (s.wx - tcx) * k, cy = tcy + (s.wy - tcy) * k;
      return G(cx + (u - 0.5) * 2 * w, cy + (v - 0.5) * 2 * d, hb + (Hc - hb) * (1 - k));
    };
    const pts = [];
    for (const k of [0, 1]) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) pts.push(corner(u, v, k));
    if (pts.some((q) => q.z != null && q.z <= 1)) continue;
    const top = G(tcx, tcy, Hc), bot = G(s.wx, s.wy, hb);
    const br = (0.85 + 0.15 * Math.sin(time * 0.35 + s.seed)) * fade * (s.under ? 0.6 : 1);   // 地下の格子からの光は、細く淡く
    g.save();
    g.globalCompositeOperation = 'lighter';
    if (s.under) {
      // 地下：床（水面）の光だまりは、ここで（地下の床は、床の絵に描かないので）。格子の影の縞も
      const N = 20;
      const rx = s.w * 0.75, ry = s.d * 0.75;
      g.beginPath();
      for (let j = 0; j <= N; j++) { const a = (j / N) * Math.PI * 2; const q = G(s.wx + Math.cos(a) * rx, s.wy + Math.sin(a) * ry, hb); if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
      g.closePath();
      const pg = g.createRadialGradient(bot.x, bot.y, 0, bot.x, bot.y, rx * bot.s * 1.1);
      pg.addColorStop(0, `rgba(${look.beam},${(0.3 * br).toFixed(3)})`);
      pg.addColorStop(1, `rgba(${look.beam},0)`);
      g.fillStyle = pg;
      g.fill();
      g.save();
      g.clip();
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = `rgba(10,0,24,${(0.18 * br).toFixed(3)})`;
      for (let j = -2; j <= 2; j++) {   // 格子の影
        const a = G(s.wx + j * rx * 0.36, s.wy - ry, hb), b = G(s.wx + j * rx * 0.36, s.wy + ry, hb);
        const bw = Math.max(1, 2.2 * bot.s);
        g.beginPath(); g.moveTo(a.x - bw, a.y); g.lineTo(a.x + bw, a.y); g.lineTo(b.x + bw, b.y); g.lineTo(b.x - bw, b.y); g.closePath(); g.fill();
      }
      g.restore();
    }
    const H0 = hull(pts);
    const gr = g.createLinearGradient(top.x, top.y, bot.x, bot.y);
    gr.addColorStop(0, `rgba(${look.beam},${(0.3 * br).toFixed(3)})`);
    gr.addColorStop(0.55, `rgba(${look.beam},${(0.17 * br).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${look.beam},${(0.09 * br).toFixed(3)})`);
    g.fillStyle = gr;
    g.beginPath(); H0.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.fill();
    // 中の筋（細い光の板が 4 本。ゆっくり明るさが変わる）。鉄格子の窓からは、格子のすき間ごとに、くっきりそろった筋
    const bars = look.shaftBars && !s.under;
    for (let k = 0; k < (bars ? 5 : 4); k++) {
      const u = bars ? 0.1 + 0.2 * k : 0.15 + 0.7 * tileHash(k, s.tx, 9601);
      const wv = bars ? 0.07 : 0.06 + 0.08 * tileHash(s.ty, k, 9602);
      const a = (bars ? 0.13 + 0.03 * Math.sin(time * 0.5 + k) : 0.08 + 0.06 * Math.sin(time * (0.4 + 0.2 * k) + k * 1.7 + s.seed)) * br;
      if (a <= 0.005) continue;
      const q = [corner(u - wv, 0.5, 0), corner(u + wv, 0.5, 0), corner(u + wv * 1.3, 0.5, 1), corner(u - wv * 1.3, 0.5, 1)];
      const sg = g.createLinearGradient(top.x, top.y, bot.x, bot.y);
      sg.addColorStop(0, `rgba(255,240,250,${(a * 1.3).toFixed(3)})`);
      sg.addColorStop(1, 'rgba(255,240,250,0)');
      g.fillStyle = sg;
      g.beginPath(); q.forEach((p, j) => (j ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
    }
    // 湯気の中の光（霧の浴場）：光の中を、やわらかい湯気のかたまりが、ゆっくり上る
    if (look.mist && !s.under) {
      for (let k = 0; k < 9; k++) {
        const per = 6 + 4 * tileHash(k, s.tx, 9621);
        const kk = 1 - ((time + tileHash(k, 1, 9622) * per) % per) / per;   // 下から上へ
        const c0 = corner(0.2 + 0.6 * tileHash(k, s.ty, 9623) + 0.08 * Math.sin(time * 0.4 + k), 0.3 + 0.4 * tileHash(s.ty, k, 9624), kk);
        const R = (14 + 12 * tileHash(k, 5, 9625)) * c0.s;
        const al = 0.12 * Math.sin(kk * Math.PI) * br;
        if (al <= 0.01) continue;
        const rg = g.createRadialGradient(c0.x, c0.y, 0, c0.x, c0.y, R);
        rg.addColorStop(0, `rgba(255,240,248,${al.toFixed(3)})`);
        rg.addColorStop(1, 'rgba(255,240,248,0)');
        g.fillStyle = rg;
        g.fillRect(c0.x - R, c0.y - R, R * 2, R * 2);
      }
    }
    // 舞うほこり（光の中だけ、ゆっくり漂う）
    for (let k = 0; k < (look.dust ?? 22); k++) {
      const u = tileHash(k, s.tx, 9611), v = tileHash(s.ty, k, 9612);
      const sp = 0.012 + 0.02 * tileHash(k, k, 9613);
      const kk = ((tileHash(k, 3, 9614) + time * sp) % 1 + 1) % 1;   // 上から下へ、ゆっくり
      const uu = u + 0.06 * Math.sin(time * 0.5 + k);
      const vv = v + 0.06 * Math.cos(time * 0.43 + k * 1.3);
      const c0 = corner(uu, vv, kk);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * (0.8 + 0.6 * u) + k));
      const edge = Math.min(1, kk / 0.12, (1 - kk) / 0.12);
      const al = 0.6 * tw * edge * br;
      if (al <= 0.02) continue;
      const r = Math.max(0.8, 1.4 * c0.s);
      g.fillStyle = `rgba(255,246,252,${al.toFixed(3)})`;
      g.fillRect(c0.x - r / 2, c0.y - r / 2, r, r);
    }
    // 天井の割れ目（窓）の光
    const R = 26 * top.s;
    const cg = g.createRadialGradient(top.x, top.y, 0, top.x, top.y, R);
    cg.addColorStop(0, `rgba(255,246,252,${(0.45 * br).toFixed(3)})`);
    cg.addColorStop(1, 'rgba(255,246,252,0)');
    g.fillStyle = cg;
    g.fillRect(top.x - R, top.y - R, R * 2, R * 2);
    g.restore();
  }
}
/** 明かりの地図に足す光（床の光だまり・光の柱のなか）。at(wx, wy, h)：画面の点 */
export function shaftLights(map, look, T, xa, xb, ya, yb, at, k, WH, under = false, RH = 30) {
  const out = [];
  if (!look) return out;
  for (const s of shaftsOf(map, look, T)) {
    if (s.under !== Boolean(under) || !inView(s, xa, xb, ya, yb) || !map.explored[s.ty * map.w + s.tx]) continue;
    const vis = map.visible[s.ty * map.w + s.tx] ? 1 : 0.4;
    const hb = s.lv * RH;
    const Hc = s.under ? 0 : WH * 1.08;
    const f = at(s.wx, s.wy, hb);
    out.push({ x: f.x, y: f.y, r: s.w * 1.9 * f.s * k, ry: s.d * 1.9 * f.s * k, i: 0.9 * vis, col: look.beam, glow: 0.1 * vis });
    for (const t of [0.25, 0.5, 0.75]) {   // 光の柱のなか（柱そのものが、闇に沈まないように）
      const m = at(s.wx + s.lean.x * t, s.wy + s.lean.y * t, hb + (Hc - hb) * t);
      out.push({ x: m.x, y: m.y, r: s.w * 1.3 * m.s * k, i: 0.5 * vis, col: look.beam, glow: 0 });
    }
  }
  return out;
}

// ---------------- 古い鏡 ----------------
const MIRROR = { inset: 0.15, h0: 30, h1: 168, arch: 0.5 };
/** 鏡のガラスの外形（壁の面の上の点の列。ワールド：x・高さ） */
function glassOutline(x0, x1, h0, h1, grow = 0) {
  const ax = x0 - grow, bx = x1 + grow;
  const r = (bx - ax) / 2;
  const hs = h1 - r * 0.9 + grow;
  const pts = [[ax, h0 - grow], [bx, h0 - grow], [bx, hs]];
  for (let k = 1; k < 14; k++) {
    const a = (k / 14) * Math.PI;
    pts.push([ax + r + Math.cos(a) * r, hs + Math.sin(a) * r * 0.9]);
  }
  pts.push([ax, hs]);
  return pts;
}
/**
 * 壁の鏡（壁を描いたあと）。ctx：{ map, P, T, camX, camY, camYt, time, units, alpha, dim, heroLight }
 *   鏡の面（壁の南の面）で、前のキャラを前後に折り返して写す（奥ほど小さく・左右逆）
 */
export function drawMirrorPersp(g, ctx, m) {
  const { P, T, camX, camYt, time, units } = ctx;
  if (!canMake()) return;
  const ymR = (m.y + 1) * T - camYt + 0.6;   // 鏡の面（カメラからの座標）
  const xL = m.x * T - camX + T * MIRROR.inset, xR = (m.x + 1) * T - camX - T * MIRROR.inset;
  const W = (pts) => pts.map(([wx, h]) => P.ground(wx, ymR, h));
  const glass = W(glassOutline(xL, xR, MIRROR.h0, MIRROR.h1));
  if (glass.some((q) => q.z != null && q.z <= 1)) return;
  const frame = W(glassOutline(xL, xR, MIRROR.h0, MIRROR.h1, 7));
  const path = (pts) => { g.beginPath(); pts.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); };
  const s = glass[0].s;
  g.save();
  if (ctx.alpha < 1) g.globalAlpha *= ctx.alpha;
  // 額の影（壁に落ちる）
  g.fillStyle = 'rgba(6,0,14,0.45)';
  path(frame.map((q) => ({ x: q.x + 3 * s, y: q.y + 4 * s })));
  g.fill();
  // ガラス：奥の部屋（暗い）
  g.save();
  path(glass);
  g.clip();
  let gy0 = Infinity, gy1 = -Infinity, gx0 = Infinity, gx1 = -Infinity;
  for (const q of glass) { gy0 = Math.min(gy0, q.y); gy1 = Math.max(gy1, q.y); gx0 = Math.min(gx0, q.x); gx1 = Math.max(gx1, q.x); }
  const bg = g.createLinearGradient(0, gy0, 0, gy1);
  bg.addColorStop(0, ctx.dim ? '#0c0814' : '#1a1230');
  bg.addColorStop(0.62, ctx.dim ? '#120c1c' : '#2a1e44');
  bg.addColorStop(1, ctx.dim ? '#16101e' : '#3a2c52');
  g.fillStyle = bg;
  g.fillRect(gx0 - 2, gy0 - 2, gx1 - gx0 + 4, gy1 - gy0 + 4);
  if (!ctx.dim) {
    // 映った床（鏡の奥へ続く床：遠いほど暗い）と、床の目地
    const fl = [P.ground(xL - T * 2, ymR - 1, 0), P.ground(xR + T * 2, ymR - 1, 0), P.ground(xR + T * 2, ymR - T * 5, 0), P.ground(xL - T * 2, ymR - T * 5, 0)];
    const fg = g.createLinearGradient(0, fl[0].y, 0, fl[2].y);
    fg.addColorStop(0, 'rgba(110,90,140,0.55)');
    fg.addColorStop(1, 'rgba(40,28,64,0.2)');
    g.fillStyle = fg;
    path(fl);
    g.fill();
    g.strokeStyle = 'rgba(20,10,34,0.4)';
    g.lineWidth = 1;
    g.beginPath();
    for (let k = 1; k <= 5; k++) { const a = P.ground(xL - T * 2, ymR - k * T * 0.5, 0), b = P.ground(xR + T * 2, ymR - k * T * 0.5, 0); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
    g.stroke();
    // 映ったキャラ（鏡の面で前後に折り返す。鏡から遠い子＝鏡の奥の子から）
    const cx = (xL + xR) / 2;
    const near = units.filter((d) => d.fy > ymR - T * 0.2 && d.fy < ymR + T * 6.5 && Math.abs(d.fx - cx) < T * (1.2 + (d.fy - ymR) / T * 0.45));
    near.sort((a, b) => b.fy - a.fy);
    for (const d of near) {
      const qm = P.ground(d.fx, 2 * ymR - d.fy, 0);
      if (qm.z != null && qm.z <= 1) continue;
      g.save();
      g.globalAlpha *= 0.82;
      g.translate(qm.x, qm.y);
      g.scale(-qm.s, qm.s);   // 左右逆
      g.translate(-qm.x, -qm.y);
      d.v.x = qm.x; d.v.y = qm.y;
      d.v.noShadow = true;
      try { d.v.draw(g); } finally { d.v.noShadow = false; }
      g.restore();
      if (d.unit.kind === 'hero') {   // 主人公の手もとの明かりも映る
        const R = 40 * qm.s;
        g.save();
        g.globalCompositeOperation = 'lighter';
        const lg = g.createRadialGradient(qm.x, qm.y - 30 * qm.s, 0, qm.x, qm.y - 30 * qm.s, R);
        lg.addColorStop(0, 'rgba(255,190,225,0.22)');
        lg.addColorStop(1, 'rgba(255,190,225,0)');
        g.fillStyle = lg;
        g.fillRect(qm.x - R, qm.y - 30 * qm.s - R, R * 2, R * 2);
        g.restore();
      }
    }
    // ガラスの色（ほんのり桃色）・ふちのくもり（古い鏡の銀のはがれ）
    g.fillStyle = 'rgba(255,180,225,0.07)';
    g.fillRect(gx0 - 2, gy0 - 2, gx1 - gx0 + 4, gy1 - gy0 + 4);
    for (let k = 0; k < 9; k++) {
      const u = tileHash(m.x, k, 9701), v = tileHash(k, m.y, 9702);
      const edge = u < 0.5 ? u * 0.3 : 1 - (1 - u) * 0.3;
      const q = P.ground(xL + (xR - xL) * edge, ymR, MIRROR.h0 + (MIRROR.h1 - MIRROR.h0) * v);
      const R = (5 + 7 * tileHash(k, k, 9703)) * q.s;
      const sg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R);
      sg.addColorStop(0, 'rgba(200,180,200,0.22)');
      sg.addColorStop(1, 'rgba(200,180,200,0)');
      g.fillStyle = sg;
      g.fillRect(q.x - R, q.y - R, R * 2, R * 2);
    }
    // 流れる照り（斜めの光の帯）
    const ph = ((time * 0.08 + m.x * 0.13) % 1.6) - 0.3;
    const sx = gx0 + (gx1 - gx0) * ph;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(sx, (gy0 + gy1) / 2);
    g.rotate(-0.5);
    const bw = (gx1 - gx0) * 0.18;
    const sh = g.createLinearGradient(-bw, 0, bw, 0);
    sh.addColorStop(0, 'rgba(255,240,250,0)');
    sh.addColorStop(0.5, 'rgba(255,240,250,0.16)');
    sh.addColorStop(1, 'rgba(255,240,250,0)');
    g.fillStyle = sh;
    g.fillRect(-bw, -(gy1 - gy0), bw * 2, (gy1 - gy0) * 2);
    g.fillStyle = 'rgba(255,240,250,0.06)';
    g.fillRect(bw * 1.4, -(gy1 - gy0), bw * 0.5, (gy1 - gy0) * 2);
    g.restore();
  }
  // ふちの内がわの陰（ガラスの厚み）
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = Math.max(1.5, 4 * s);
  path(glass);
  g.stroke();
  g.restore();
  // 額（金と桃色の飾り）：外形をぬって、ガラスの所を抜く
  g.save();
  g.beginPath();
  frame.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  g.closePath();
  glass.slice().reverse().forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  g.closePath();
  const top = P.ground((xL + xR) / 2, ymR, MIRROR.h1 + 7), bot = P.ground((xL + xR) / 2, ymR, MIRROR.h0 - 7);
  const fgd = g.createLinearGradient(0, top.y, 0, bot.y);
  if (ctx.dim) { fgd.addColorStop(0, '#4a3a24'); fgd.addColorStop(1, '#2e2216'); } else { fgd.addColorStop(0, '#f2d27a'); fgd.addColorStop(0.4, '#c09040'); fgd.addColorStop(0.7, '#e8c066'); fgd.addColorStop(1, '#8a6228'); }
  g.fillStyle = fgd;
  g.fill('evenodd');
  g.strokeStyle = ctx.dim ? 'rgba(0,0,0,0.5)' : 'rgba(90,50,20,0.8)';
  g.lineWidth = Math.max(1, 1.2 * s);
  path(frame);
  g.stroke();
  if (!ctx.dim) {
    g.strokeStyle = 'rgba(255,246,210,0.7)';   // 額の内がわの照り
    g.lineWidth = Math.max(1, 1 * s);
    path(W(glassOutline(xL, xR, MIRROR.h0, MIRROR.h1, 2.5)));
    g.stroke();
  }
  // 額の上の飾り：ハートの宝石
  const crest = P.ground((xL + xR) / 2, ymR, MIRROR.h1 + 9);
  g.fillStyle = ctx.dim ? '#3a2a1c' : '#d8a848';
  heartPath(g, crest.x, crest.y, 11 * crest.s);
  g.fill();
  g.fillStyle = ctx.dim ? '#4a1a34' : '#ff4fa3';
  heartPath(g, crest.x, crest.y + 0.5 * crest.s, 7 * crest.s);
  g.fill();
  if (!ctx.dim) {
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(crest.x - 3 * crest.s, crest.y - 2.5 * crest.s, 1.6 * crest.s, 1.6 * crest.s);
    const gl = 0.25 + 0.12 * Math.sin(time * 1.4 + m.x);
    g.globalCompositeOperation = 'lighter';
    const R = 18 * crest.s;
    const cg = g.createRadialGradient(crest.x, crest.y, 0, crest.x, crest.y, R);
    cg.addColorStop(0, `rgba(255,120,200,${gl.toFixed(3)})`);
    cg.addColorStop(1, 'rgba(255,120,200,0)');
    g.fillStyle = cg;
    g.fillRect(crest.x - R, crest.y - R, R * 2, R * 2);
    g.globalCompositeOperation = 'source-over';
  }
  // 足もとの小さな棚（ろうそく台）
  const sh0 = P.ground(xL - 4, ymR, MIRROR.h0 - 8), sh1 = P.ground(xR + 4, ymR, MIRROR.h0 - 8);
  const sh2 = P.ground(xR + 4, ymR + 7, MIRROR.h0 - 8), sh3 = P.ground(xL - 4, ymR + 7, MIRROR.h0 - 8);
  g.fillStyle = ctx.dim ? '#2a2016' : '#7a5a30';
  path([sh0, sh1, sh2, sh3]);
  g.fill();
  g.fillStyle = ctx.dim ? '#1a120c' : '#4a3018';
  path([sh3, sh2, P.ground(xR + 4, ymR + 7, MIRROR.h0 - 13), P.ground(xL - 4, ymR + 7, MIRROR.h0 - 13)]);
  g.fill();
  g.restore();
}

/** 地下の水面の明かり（明かりの地図に。水が闇に沈まないよう、水面がほんのり光を返す）。主人公が地下にいるときだけ */
export function waterLights(map, look, T, xa, xb, ya, yb, at, k, RH = 30) {
  const out = [];
  for (const p of waterOf(map, look, T)) {
    const r = p.rect;
    const hw = p.lv * RH - WATER_DROP;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if ((x + y) % 2 || x < xa - 2 || x > xb + 2 || y < ya - 2 || y > yb + 1 || !map.explored[y * map.w + x]) continue;
      const q = at((x + 0.5) * T, (y + 0.5) * T, hw);
      out.push({ x: q.x, y: q.y, r: T * 1.25 * q.s * k, ry: T * 0.9 * q.s * k, i: map.visible[y * map.w + x] ? 0.42 : 0.2, col: look.caustic ?? '170,190,255', glow: 0.03 });
    }
  }
  return out;
}
