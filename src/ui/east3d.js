// File: src/ui/east3d.js
// ステージ「東洋の町」の見た目（2026-12-15。dungeon/eastTerrains.js）。繁華街と同じ描き方（ui/district3d.js）に差しこむ
//   床（真上から）：石畳・飛び石・苔・花びらの小道・白い砂利・畳・縁側の板・砂浜・桟橋・舞台の板・土の道・路地の小石
//   建物の正面：町家（白い漆喰と格子）・湯屋（板壁と簾）・宿の障子と襖（中）・薬屋（看板）・茶屋（簾と赤い布）・楼閣（朱の柱と金の帯）
//   屋根（真上から）：瓦。楼閣は金の飾り
//   置き物：湯船の湯・湖と池（平ら。床と同じ高さ）・岩・竹の垣・座卓・薬草の棚（箱）・桜・石灯籠・浜の日傘（立体）
import { EAST_TERRAINS, EAST_INDOOR } from '../dungeon/eastTerrains.js';
import { drawLanternPersp } from './shrine3d.js';
import { SAKURA_BOX, drawSakuraPersp } from './sakura3d.js';
import { FAIR_FURN } from './east/stalls.js';
import { drawGroveFloor } from './east/groveFloor.js';
import { drawGroveRoof } from './east/grove.js';
import { drawHomeRoof } from './east/hut.js';
import { WOODS } from './east/woods.js';
import { breezeAt, breezePetals } from './east/breeze.js';
import { cellBox } from './cellBox.js';
import { meltLayer } from './meltLayer.js';
import { dimPen } from './dimPen.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { hash } from './cellHash.js';
import { DECO } from '../dungeon/tiles.js';
import { groundUnder, paintEastGround, stageSkirt } from './east/ground.js';

export { EAST_TERRAINS };

/** 東洋の町の街区か */
export const isEast = (terrain) => EAST_TERRAINS.has(terrain);
/** 東洋の町の中の街区（宿の座敷） */
/** 動く絵（湯・湖）。ほかの東洋の町の絵は、時刻で変わらない（district3d.tileArt の描き比べを省く・床の層で覚えた絵を貼る。2026-12-15 軽くする） */
export const eastAnimDeco = (deco) => deco === DECO.ONSEN || deco === DECO.LAKE;
export const eastStill = (terrain, deco) => isEast(terrain) && !eastAnimDeco(deco);

export const eastIndoor = (terrain) => EAST_INDOOR.has(terrain);

/**
 * 建物でない壁（district3d.js の FURN に足す）：h 高さ（マスに対する割合）・face 手前の面の色
 *   flat：平ら（床の絵だけ。立体にしない）／prop：立体の置き物（drawEastPropPersp）／art：手前の面も絵で
 */
export const EAST_FURN = {
  ...FAIR_FURN,   // 屋台・手水鉢（2026-12-31。ui/east/stalls.js）
  [DECO.ONSEN]: { h: 0, flat: true },
  [DECO.LAKE]: { h: 0, flat: true },
  [DECO.ROCK]: { h: 0.3, face: '#5e5a64' },
  [DECO.BAMBOO]: { h: 1.15, art: true, side: '#3e5a2a' },
  [DECO.ZATAKU]: { h: 0.24, face: '#3a1c14' },
  [DECO.KUSURI]: { h: 0.78, art: true, side: '#4a3020' },
  [DECO.SAKURA]: { h: 0, prop: true },
  [DECO.LANTERN]: { h: 0, prop: true },
  [DECO.PARASOL]: { h: 0, prop: true }
};

// ================= 床（真上から） =================

function speck(g, px, py, T, x, y, k, n, col, s = 2) {
  g.fillStyle = col;
  for (let i = 0; i < n; i++) g.fillRect(px + Math.floor(hash(x, y, k + i) * (T - s)), py + Math.floor(hash(x, y, k + 40 + i) * (T - s)), s, s);
}

/** 石畳：大きな切り石を 2 枚ずつ、行ごとにずらす */
function slabs(g, T, px, py, x, y, base = ['#6b6570', '#635d68', '#716b76']) {
  g.fillStyle = '#3e3a44';
  g.fillRect(px, py, T, T);
  const half = T / 2;
  for (let r = 0; r < 2; r++) {
    const off = ((y * 2 + r) % 2) * (T / 4);
    for (let c = -1; c < 3; c++) {
      const sx = px + c * half + off;
      const x0 = Math.max(px, sx + 1); const x1 = Math.min(px + T, sx + half - 1);
      if (x1 <= x0) continue;
      g.fillStyle = base[Math.floor(hash(x * 3 + c, y * 2 + r, 7) * base.length)];
      g.fillRect(x0, py + r * half + 1, x1 - x0, half - 2);
      g.fillStyle = 'rgba(255,240,250,0.06)';
      g.fillRect(x0, py + r * half + 1, x1 - x0, 2);
    }
  }
  speck(g, px, py, T, x, y, 300, 5, 'rgba(0,0,0,0.18)');
}

function moss(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#34482f' : '#314430';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 310, 10, 'rgba(120,160,90,0.35)', 3);
  speck(g, px, py, T, x, y, 330, 6, 'rgba(20,30,16,0.35)', 3);
  if (hash(x, y, 350) < 0.5) petals(g, px, py, T, x, y, 2);
}

function petals(g, px, py, T, x, y, n) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = hash(x, y, 360 + i) < 0.5 ? 'rgba(255,190,215,0.9)' : 'rgba(255,225,238,0.85)';
    g.beginPath();
    g.ellipse(px + 4 + hash(x, y, 370 + i) * (T - 8), py + 4 + hash(x, y, 380 + i) * (T - 8), 2.6, 1.6, hash(x, y, 390 + i) * 3, 0, Math.PI * 2);
    g.fill();
  }
}

function gravel(g, T, px, py, x, y) {
  g.fillStyle = '#8a8690';
  g.fillRect(px, py, T, T);
  // 熊手の筋（横の波）
  g.strokeStyle = 'rgba(60,56,70,0.35)';
  g.lineWidth = 1.5;
  for (let k = 0; k < 4; k++) {
    const yy = py + 6 + k * (T / 4);
    g.beginPath();
    g.moveTo(px, yy);
    for (let i = 1; i <= 4; i++) g.quadraticCurveTo(px + (i - 0.5) * (T / 4), yy + (i % 2 ? 2 : -2), px + i * (T / 4), yy);
    g.stroke();
  }
  speck(g, px, py, T, x, y, 400, 10, 'rgba(255,255,255,0.18)', 2);
}

function tatami(g, T, px, py, x, y) {
  const vert = (Math.floor(x / 1) + Math.floor(y / 1)) % 2 === 0;
  g.fillStyle = '#9c9660';
  g.fillRect(px, py, T, T);
  // い草の目
  g.fillStyle = 'rgba(60,60,20,0.18)';
  for (let k = 0; k < T; k += 4) { if (vert) g.fillRect(px + k, py, 1, T); else g.fillRect(px, py + k, T, 1); }
  g.fillStyle = 'rgba(255,255,220,0.07)';
  if (vert) g.fillRect(px, py, T / 2, T); else g.fillRect(px, py, T, T / 2);
  // 縁（へり）：濃い紫
  g.fillStyle = '#3a2440';
  if (vert) { g.fillRect(px, py, 3, T); g.fillRect(px + T - 3, py, 3, T); }
  else { g.fillRect(px, py, T, 3); g.fillRect(px, py + T - 3, T, 3); }
}

function boards(g, T, px, py, x, y, cols, vertical = false) {
  g.fillStyle = cols[0];
  g.fillRect(px, py, T, T);
  const n = 4;
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[1 + (Math.floor(hash(x, y, 420 + i) * (cols.length - 1)))];
    if (vertical) g.fillRect(px + i * (T / n) + 1, py, T / n - 2, T);
    else g.fillRect(px, py + i * (T / n) + 1, T, T / n - 2);
  }
  g.fillStyle = 'rgba(255,240,220,0.08)';
  for (let i = 0; i < n; i++) { if (vertical) g.fillRect(px + i * (T / n) + 1, py, 2, T); else g.fillRect(px, py + i * (T / n) + 1, T, 2); }
}

function sand(g, T, px, py, x, y, map) {
  g.fillStyle = (x + y) % 2 ? '#c9b48a' : '#c4ae84';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 440, 14, 'rgba(120,96,60,0.25)', 2);
  speck(g, px, py, T, x, y, 470, 6, 'rgba(255,250,235,0.5)', 1);
  if (hash(x, y, 490) < 0.08) { g.fillStyle = '#f0d8e0'; g.beginPath(); g.arc(px + T * 0.6, py + T * 0.4, 3, 0, Math.PI * 2); g.fill(); }   // 貝がら
  // 波打ち際：湖のすぐ南は、濡れて暗い
  if (map && map.decoAt?.(x, y - 1) === DECO.LAKE) {
    const gr = g.createLinearGradient(0, py, 0, py + T * 0.6);
    gr.addColorStop(0, 'rgba(60,70,90,0.55)');
    gr.addColorStop(1, 'rgba(60,70,90,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T, T * 0.6);
  }
}

function stones(g, T, px, py, x, y) {
  gravel(g, T, px, py, x, y);
  for (let i = 0; i < 2; i++) {
    const cx = px + T * (0.3 + 0.4 * i) + (hash(x, y, 500 + i) - 0.5) * 8;
    const cy = py + T * (0.32 + 0.36 * ((i + x + y) % 2)) + (hash(x, y, 510 + i) - 0.5) * 6;
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.beginPath(); g.ellipse(cx + 2, cy + 3, T * 0.2, T * 0.15, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#77727e';
    g.beginPath(); g.ellipse(cx, cy, T * 0.2, T * 0.15, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.beginPath(); g.ellipse(cx - 3, cy - 3, T * 0.1, T * 0.06, 0, 0, Math.PI * 2); g.fill();
  }
}

function earth(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#5c4c3e' : '#58483b';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 520, 8, 'rgba(30,20,14,0.35)', 3);
  speck(g, px, py, T, x, y, 540, 5, 'rgba(200,170,140,0.18)', 2);
}

function cobbles(g, T, px, py, x, y) {
  g.fillStyle = '#2e2a32';
  g.fillRect(px, py, T, T);
  const S = T / 5;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    const v = hash(x * 5 + c, y * 5 + r, 560);
    g.fillStyle = v < 0.33 ? '#5a5560' : v < 0.66 ? '#544f5a' : '#615c68';
    g.beginPath();
    g.ellipse(px + c * S + S / 2 + (r % 2) * 2, py + r * S + S / 2, S * 0.44, S * 0.38, 0, 0, Math.PI * 2);
    g.fill();
  }
}

function ebutai(g, T, px, py, x, y, map) {
  boards(g, T, px, py, x, y, ['#7a5434', '#b08458', '#a87c50', '#b88c60'], true);
  const edge = (dx, dy) => map?.decoAt?.(x + dx, y + dy) !== DECO.EBUTAI;
  g.fillStyle = '#b8323a';
  if (edge(0, -1)) g.fillRect(px, py, T, 4);
  if (edge(0, 1)) g.fillRect(px, py + T - 4, T, 4);
  if (edge(-1, 0)) g.fillRect(px, py, 4, T);
  if (edge(1, 0)) g.fillRect(px + T - 4, py, 4, T);
}

/** 地面の型（置き物の下・NONE の床）：街区ごと */
function groundOf(terrain) {
  return terrain === 'sakura' ? 'moss' : terrain === 'lakeside' ? 'sand' : terrain === 'inn' ? 'tatami' : terrain === 'apothecary' ? 'earth' : terrain === 'pavilion' ? 'gravel' : 'slabs';
}
function ground(g, T, px, py, x, y, kind, map) {
  if (kind === 'moss') moss(g, T, px, py, x, y);
  else if (kind === 'sand') sand(g, T, px, py, x, y, map);
  else if (kind === 'tatami') tatami(g, T, px, py, x, y);
  else if (kind === 'earth') earth(g, T, px, py, x, y);
  else if (kind === 'gravel') gravel(g, T, px, py, x, y);
  else slabs(g, T, px, py, x, y);
}

/** 床 1 マス（真上から）。東洋の町の街区なら true */
export function drawEastFloor(g, map, T, x, y, deco, terrain) {
  if (!isEast(terrain)) return false;
  if (deco === DECO.LADDER || deco === DECO.STEPS || (!deco && WOODS.has(terrain))) deco = groundUnder(map, x, y, terrain);   // はしご・段の足もと：まわりと同じ床（2026-12-31。前は、砂利の庭のはしごの下に、畳があった）
  if (WOODS.has(terrain) && drawGroveFloor(g, map, T, x, y, deco, terrain)) return true;   // 竹林の小道・縁日の参道（2026-12-31）
  if (paintEastGround(g, map, T, x, y, deco, terrain)) { if (terrain === 'sakura') stageSkirt(g, map, T, x, y, deco); return true; }   // 苔・砂・土・畳・桟橋（2026-12-31。ui/east/ground.js）
  const px = x * T;
  const py = y * T;
  switch (deco) {
    case DECO.PAVE: slabs(g, T, px, py, x, y); break;
    case DECO.STONES: stones(g, T, px, py, x, y); break;
    case DECO.MOSS: moss(g, T, px, py, x, y); break;
    case DECO.PETALS: earth(g, T, px, py, x, y); petals(g, px, py, T, x, y, 7); break;
    case DECO.GRAVEL: gravel(g, T, px, py, x, y); break;
    case DECO.TATAMI: tatami(g, T, px, py, x, y); break;
    case DECO.PLANK: boards(g, T, px, py, x, y, ['#2e1c14', '#6e4a32', '#684530', '#74503a']); break;
    case DECO.SAND: sand(g, T, px, py, x, y, map); break;
    case DECO.BRIDGE: {   // 桟橋・橋：横板。すき間から水
      g.fillStyle = '#1e3048';
      g.fillRect(px, py, T, T);
      for (let i = 0; i < 5; i++) { g.fillStyle = hash(x, y * 5 + i, 600) < 0.5 ? '#7a5a3c' : '#70523a'; g.fillRect(px + 2, py + i * (T / 5) + 1, T - 4, T / 5 - 3); }
      g.fillStyle = '#3a2a1c'; g.fillRect(px, py, 3, T); g.fillRect(px + T - 3, py, 3, T);
      break;
    }
    case DECO.EBUTAI: ebutai(g, T, px, py, x, y, map); break;
    case DECO.ROAD: earth(g, T, px, py, x, y); break;
    case DECO.LANE: cobbles(g, T, px, py, x, y); break;
    case DECO.BARREL: ground(g, T, px, py, x, y, groundOf(terrain), map); break;
    default: ground(g, T, px, py, x, y, groundOf(terrain), map);
  }
  return true;
}

// ================= 置き物の上面・建物の正面 =================

function water(g, T, px, py, x, y, time, hot) {
  if (hot) {
    // 湯：白く濁った、桜色の照りの湯。ゆらぐ光と、立ちのぼる湯気
    g.fillStyle = (x + y) % 2 ? '#9ccfc8' : '#98cbc4';
    g.fillRect(px, py, T, T);
    const w = 0.5 + 0.5 * Math.sin(time * WATER_W + x * 1.3 + y * 0.7);
    g.fillStyle = `rgba(255,200,225,${(0.18 + 0.14 * w).toFixed(3)})`;
    g.beginPath(); g.ellipse(px + T * (0.3 + 0.3 * hash(x, y, 610)), py + T * 0.5, T * 0.3, T * 0.1, 0.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(px + 6 + w * 8, py + 12, T * 0.35, 2);
    const u = (time / 3 + hash(x, y, 620)) % 1;
    g.fillStyle = `rgba(255,245,250,${(0.22 * (1 - u)).toFixed(3)})`;
    g.beginPath(); g.ellipse(px + T * (0.3 + 0.4 * hash(x, y, 630)), py + T * (0.7 - 0.5 * u), T * (0.15 + 0.15 * u), T * (0.08 + 0.06 * u), 0, 0, Math.PI * 2); g.fill();
    return;
  }
  // 湖・池：夜の深い青。月の照り返しと、さざ波
  g.fillStyle = (x + y) % 2 ? '#1e3a5c' : '#1c3756';
  g.fillRect(px, py, T, T);
  const w = 0.5 + 0.5 * Math.sin(time * WATER_W + x * 0.9 + y * 1.7);
  g.strokeStyle = `rgba(190,220,255,${(0.12 + 0.18 * w).toFixed(3)})`;
  g.lineWidth = 1.5;
  for (let k = 0; k < 2; k++) {
    const yy = py + T * (0.3 + 0.4 * k) + 3 * Math.sin(time * WATER_W + x + k);
    g.beginPath(); g.moveTo(px + 6 + k * 10, yy); g.quadraticCurveTo(px + T / 2, yy - 3, px + T - 6 - k * 6, yy); g.stroke();
  }
  if (hash(x, y, 640) < 0.12) { g.fillStyle = `rgba(255,190,215,${(0.6 + 0.3 * w).toFixed(3)})`; g.beginPath(); g.ellipse(px + T * 0.5, py + T * 0.5, 3, 2, time * (Math.PI / WATER_LOOP), 0, Math.PI * 2); g.fill(); }   // 浮いた花びら
}

/**
 * 湯・湖の 1 マス（2026-12-15 軽くする）：動きは WATER_LOOP 秒でひと回り。WATER_FPS コマに分けた絵を、模様 WATER_VAR 通り × コマで覚えて貼る
 *   （前は、見えている湯のマスごとに、毎フレーム楕円を描いていた。露天風呂で重かった）
 */
const WATER_LOOP = 6;
const WATER_W = (Math.PI * 2) / WATER_LOOP;
const WATER_FPS = 8;
const WATER_VAR = 4;
const waterFrames = gpuCache(new Map());
function waterCached(g, T, px, py, x, y, time, hot) {
  if (typeof document === 'undefined') { water(g, T, px, py, x, y, time, hot); return; }
  const par = (x + y) & 1;
  const v = Math.floor(hash(x, y, 650) * WATER_VAR);
  const vx = v * 2 + par;   // 代わりのマス（同じ市松の色・模様 v）
  const vy = v * 3;
  const fN = WATER_LOOP * WATER_FPS;
  const f = Math.floor(time * WATER_FPS) % fN;
  const key = `${hot ? 1 : 0}:${T}:${vx}:${f}`;
  let c = waterFrames.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = T; c.height = T;
    const gc = c.getContext('2d');
    gc.save();
    gc.beginPath(); gc.rect(0, 0, T, T); gc.clip();
    water(gc, T, 0, 0, vx, vy, f / WATER_FPS, hot);
    gc.restore();
    waterFrames.set(key, c);
  }
  g.drawImage(c, px, py);
}

function rockTop(g, T, px, py, x, y) {
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath(); g.ellipse(px + T / 2 + 3, py + T / 2 + 4, T * 0.42, T * 0.34, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#6a6672';
  g.beginPath(); g.ellipse(px + T / 2, py + T / 2, T * 0.42, T * 0.34, hash(x, y, 650), 0, Math.PI * 2); g.fill();
  g.fillStyle = '#7c7884';
  g.beginPath(); g.ellipse(px + T * 0.42, py + T * 0.42, T * 0.24, T * 0.16, 0.4, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(90,130,80,0.45)';
  g.beginPath(); g.ellipse(px + T * 0.62, py + T * 0.6, T * 0.12, T * 0.07, 0, 0, Math.PI * 2); g.fill();   // 苔
}

function bambooArt(g, T, px, py, x, y, face) {
  if (!face) {
    g.fillStyle = '#2a3a1e';
    g.fillRect(px, py, T, T);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#6a9a48' : '#5a8a3e';
      g.beginPath(); g.arc(px + 5 + i * (T - 10) / 5, py + T / 2, 4.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c8e0a0'; g.beginPath(); g.arc(px + 5 + i * (T - 10) / 5, py + T / 2, 2, 0, Math.PI * 2); g.fill();
    }
    return;
  }
  g.fillStyle = '#24321a';
  g.fillRect(px, py, T, T);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const sx = px + 1 + i * (T / n);
    const sw = T / n - 2;
    const gr = g.createLinearGradient(sx, 0, sx + sw, 0);
    gr.addColorStop(0, '#4e7a34'); gr.addColorStop(0.4, '#7aae52'); gr.addColorStop(1, '#3e6428');
    g.fillStyle = gr;
    g.fillRect(sx, py, sw, T);
    g.fillStyle = 'rgba(30,50,20,0.7)';
    const nodeY = py + T * (0.3 + 0.2 * hash(x * n + i, y, 660));
    g.fillRect(sx, nodeY, sw, 2);
    g.fillRect(sx, nodeY + T * 0.45, sw, 2);
  }
  // 縄の結び
  g.fillStyle = '#3a2416';
  g.fillRect(px, py + T * 0.22, T, 3);
  g.fillRect(px, py + T * 0.72, T, 3);
}

function kusuriArt(g, T, px, py, x, y, face) {
  if (!face) {
    g.fillStyle = '#4a3020';
    g.fillRect(px + 2, py + 6, T - 4, T - 12);
    for (let i = 0; i < 4; i++) { g.fillStyle = ['#6a8a4a', '#a8764a', '#c86a8a', '#8a9a5a'][i]; g.fillRect(px + 6 + i * (T - 12) / 4, py + 12, (T - 12) / 4 - 3, T - 24); }
    return;
  }
  // 木の棚：干した薬草の束と、薬の袋
  g.fillStyle = '#2a1a12';
  g.fillRect(px, py, T, T);
  g.fillStyle = '#6a4630';
  g.fillRect(px + 2, py + 2, 4, T - 2); g.fillRect(px + T - 6, py + 2, 4, T - 2);
  g.fillRect(px, py + 4, T, 4); g.fillRect(px, py + T * 0.55, T, 4);
  for (let i = 0; i < 4; i++) {
    const bx = px + 10 + i * (T - 20) / 3;
    g.fillStyle = ['#5e8a44', '#9a7a42', '#c07a92', '#7a9a50'][(i + x + y) % 4];
    g.beginPath(); g.moveTo(bx - 5, py + 8); g.lineTo(bx + 5, py + 8); g.lineTo(bx + 2, py + T * 0.45); g.lineTo(bx - 2, py + T * 0.45); g.closePath(); g.fill();
    g.fillStyle = '#e8d8b8';
    g.fillRect(bx - 5, py + T * 0.6, 10, T * 0.3);
    g.fillStyle = '#b8323a';
    g.fillRect(bx - 5, py + T * 0.6, 10, 3);
  }
}

/** 縦書きの 1 文字（暖簾・看板） */
function glyph(g, ch, cx, cy, size, col) {
  g.save();
  g.fillStyle = col;
  g.font = `bold ${size}px serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, cx, cy);
  g.restore();
}

/** 町家の 1 段（白い漆喰の上・格子の下） */
function machiya(g, T, px, py, x, y, opt = {}) {
  const plaster = opt.plaster ?? '#c9bcae';
  const wood = opt.wood ?? '#4a2e20';
  g.fillStyle = plaster;
  g.fillRect(px, py, T, T * 0.42);
  g.fillStyle = 'rgba(0,0,0,0.08)';
  g.fillRect(px, py + T * 0.3, T, T * 0.12);
  // 梁
  g.fillStyle = wood;
  g.fillRect(px, py, T, 4);
  g.fillRect(px, py + T * 0.42, T, 5);
  // 柱（マスの端）
  if (x % 2 === 0) g.fillRect(px, py, 4, T);
  // 虫籠窓（上の段の、細い縦の窓）
  if (hash(x, y, 700) < 0.6) {
    g.fillStyle = '#2a1a14';
    g.fillRect(px + T * 0.25, py + 9, T * 0.5, T * 0.2);
    g.fillStyle = plaster;
    for (let k = 1; k < 5; k++) g.fillRect(px + T * 0.25 + k * (T * 0.5) / 5 - 1, py + 9, 2, T * 0.2);
    if (hash(x, y, 701) < 0.5) { g.fillStyle = 'rgba(255,190,120,0.35)'; g.fillRect(px + T * 0.25, py + 9, T * 0.5, T * 0.2); }
    if (hash(x, y, 703) < (opt.up ?? 0)) {   // 灯った窓（2026-12-31）：格子の奥の、行灯の明かり。前は、どの窓も暗く、閉まった町に見えた
      const gr = g.createLinearGradient(0, py + 9, 0, py + 9 + T * 0.2);
      gr.addColorStop(0, '#ffb259'); gr.addColorStop(1, '#ffd98c');
      g.fillStyle = gr; g.fillRect(px + T * 0.25, py + 9, T * 0.5, T * 0.2);
      g.fillStyle = '#4a2c1c'; for (let k = 1; k < 5; k++) g.fillRect(px + T * 0.25 + k * (T * 0.5) / 5 - 1, py + 9, 2, T * 0.2);
    }
  }
  // 下：格子
  g.fillStyle = '#2a1810';
  g.fillRect(px, py + T * 0.42 + 5, T, T * 0.58 - 5);
  const lit = hash(x, y, 702) < (opt.lit ?? 0.45);
  if (lit) { g.fillStyle = 'rgba(255,170,110,0.45)'; g.fillRect(px + 4, py + T * 0.48, T - 8, T * 0.44); }
  g.fillStyle = opt.lattice ?? '#6a4228';
  for (let k = 0; k < 8; k++) g.fillRect(px + 2 + k * (T / 8), py + T * 0.46, 3, T * 0.5);
}

/** 赤い提灯（建物の正面に下がる） */
function hangLantern(g, cx, cy, s, col = '#d8443e', ch = null) {
  g.fillStyle = '#2a1810';
  g.fillRect(cx - 1, cy - s * 1.3, 2, s * 0.5);
  const gr = g.createRadialGradient(cx, cy, 1, cx, cy, s * 1.8);
  gr.addColorStop(0, 'rgba(255,160,120,0.4)'); gr.addColorStop(1, 'rgba(255,120,100,0)');
  g.fillStyle = gr;
  g.fillRect(cx - s * 1.8, cy - s * 1.8, s * 3.6, s * 3.6);
  g.fillStyle = col;
  g.beginPath(); g.ellipse(cx, cy, s * 0.75, s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,230,200,0.35)';
  g.beginPath(); g.ellipse(cx - s * 0.25, cy - s * 0.2, s * 0.22, s * 0.6, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2a1810';
  g.fillRect(cx - s * 0.5, cy - s - 1, s, 2); g.fillRect(cx - s * 0.5, cy + s - 1, s, 2);
  if (ch) glyph(g, ch, cx, cy + 1, s * 0.9, '#2a1010');
}

const FACES = {
  // 湯屋：濃い板壁・簾・湯気の出る格子窓。ときどき「ゆ」の木の看板（2026-12-29：暖簾は、入れる店に見えたので、やめた）
  onsen(g, T, px, py, x, y) {
    g.fillStyle = '#3e281c';
    g.fillRect(px, py, T, T);
    g.fillStyle = '#4a3022';
    for (let k = 0; k < 6; k++) g.fillRect(px + k * (T / 6) + 1, py, T / 6 - 2, T);
    g.fillStyle = '#2a1a12'; g.fillRect(px, py, T, 5);
    const v = hash(x, y, 710);
    if (v < 0.25) {
      // 軒から下がる、丸い木の看板（桜色。「ゆ」）。壁の面は、縦に 1.7 倍ほど伸びて貼られるので、縦をつぶして描く
      const R = T * 0.25;
      g.fillStyle = '#c8a070'; g.fillRect(px + T / 2 - R * 0.6, py + 4, 1.6, T * 0.24); g.fillRect(px + T / 2 + R * 0.6 - 1.6, py + 4, 1.6, T * 0.24);
      g.save(); g.translate(px + T / 2, py + T * 0.36); g.scale(1, 0.62);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(2, 4, R + 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8a5a34'; g.beginPath(); g.arc(0, 0, R + 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e07aa0'; g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.ellipse(-R * 0.3, -R * 0.5, R * 0.45, R * 0.22, -0.5, 0, Math.PI * 2); g.fill();
      glyph(g, 'ゆ', 0, 1, T * 0.32, '#fff4f8');
      g.restore();
    } else if (v < 0.7) {
      g.fillStyle = '#c8b084';
      g.fillRect(px + 8, py + 10, T - 16, T * 0.36);
      g.fillStyle = 'rgba(80,50,30,0.5)';
      for (let k = 0; k < 6; k++) g.fillRect(px + 8, py + 12 + k * (T * 0.36) / 6, T - 16, 1);
      g.fillStyle = 'rgba(255,255,255,0.2)';
      g.beginPath(); g.ellipse(px + T / 2, py + 10, T * 0.3, 6, 0, 0, Math.PI * 2); g.fill();   // 湯気
    }
  },
  apothecary(g, T, px, py, x, y) {
    machiya(g, T, px, py, x, y, { lit: 0.55, up: 0.45 });
    const v = hash(x, y, 720);
    if (v < 0.2) {
      // 看板（縦の板に「薬」）
      g.fillStyle = '#2a1a10'; g.fillRect(px + T / 2 - 9, py + 6, 18, T * 0.4);
      g.fillStyle = '#d8c090'; g.fillRect(px + T / 2 - 7, py + 8, 14, T * 0.4 - 4);
      glyph(g, '薬', px + T / 2, py + 6 + T * 0.2, 13, '#2a1010');
    } else if (v < 0.34) {
      // 竿に干した、薬草の束（2026-12-29：前は藍の暖簾。入れる店に見えた）
      const y0 = py + T * 0.47;
      g.fillStyle = '#7a8a44'; g.fillRect(px + 5, y0, T - 10, 2.6); g.fillStyle = 'rgba(255,255,220,0.35)'; g.fillRect(px + 5, y0, T - 10, 0.8);
      for (let k = 0; k < 4; k++) {
        const bx = px + 11 + k * ((T - 22) / 3), len = T * (0.2 + 0.06 * hash(x + k, y, 722)), c = ['#6a8a4a', '#a8864a', '#8a6a9a', '#5a7a54'][(k + Math.floor(hash(x, y, 723) * 4)) % 4];
        g.fillStyle = c;
        for (const d of [-0.34, 0, 0.34]) { g.beginPath(); g.moveTo(bx - 1, y0 + 2); g.lineTo(bx + 1, y0 + 2); g.lineTo(bx + d * len * 0.9 + 2.6, y0 + len); g.lineTo(bx + d * len * 0.9 - 2.6, y0 + len); g.closePath(); g.fill(); }
        g.fillStyle = '#e6d0a0'; g.fillRect(bx - 2.4, y0 + 5, 4.8, 2);
        g.fillStyle = k % 2 ? 'rgba(255,180,214,0.9)' : 'rgba(255,240,200,0.8)'; for (const d of [-0.3, 0.05, 0.36]) { g.beginPath(); g.arc(bx + d * len * 0.8, y0 + len * 0.86, 1.5, 0, Math.PI * 2); g.fill(); }
      }
    } else if (v < 0.42) hangLantern(g, px + T / 2, py + T * 0.62, 7);
  },
  sakura(g, T, px, py, x, y) {
    machiya(g, T, px, py, x, y, { lit: 0.6, up: 0.4 });
    if (hash(x, y, 730) < 0.3) hangLantern(g, px + T / 2, py + T * 0.6, 7, hash(x, y, 731) < 0.5 ? '#d8443e' : '#ff8fb8');
  },
  lakeside(g, T, px, py, x, y) {
    // 茶屋：板壁と簾、赤い布の縁台の旗
    g.fillStyle = '#5a3e2a';
    g.fillRect(px, py, T, T);
    g.fillStyle = '#c8ac78';
    g.fillRect(px + 4, py + 8, T - 8, T * 0.6);
    g.fillStyle = 'rgba(70,46,26,0.45)';
    for (let k = 0; k < 10; k++) g.fillRect(px + 4, py + 9 + k * (T * 0.6) / 10, T - 8, 1);
    g.fillStyle = '#2a1a12'; g.fillRect(px, py, T, 6);
    const v = hash(x, y, 740);
    if (v < 0.22) {
      g.fillStyle = '#c83a3a'; g.fillRect(px + T / 2 - 6, py + 6, 12, T * 0.5);
      glyph(g, '茶', px + T / 2, py + 6 + T * 0.18, 11, '#fff0e0');
    } else if (v < 0.36) hangLantern(g, px + T / 2, py + T * 0.55, 7, '#ff8fb8');
  },
  pavilion(g, T, px, py, x, y) {
    // 楼閣：白い壁・朱の柱・金の帯・花頭窓
    g.fillStyle = '#d8cdbf';
    g.fillRect(px, py, T, T);
    g.fillStyle = '#b8323a';
    g.fillRect(px, py, T, 6);
    g.fillRect(px, py + T - 10, T, 10);
    if (x % 2 === 0) g.fillRect(px, py, 7, T);
    g.fillStyle = '#d8b04a';
    g.fillRect(px, py + 6, T, 3);
    const win = (m) => { g.beginPath(); g.moveTo(px + T * (0.3 + m), py + T * (0.75 - m * 0.75)); g.lineTo(px + T * (0.3 + m), py + T * (0.38 + m * 0.5)); g.quadraticCurveTo(px + T * 0.5, py + T * (0.12 + m * 1.5), px + T * (0.7 - m), py + T * (0.38 + m * 0.5)); g.lineTo(px + T * (0.7 - m), py + T * (0.75 - m * 0.75)); g.closePath(); g.fill(); };
    if (hash(x, y, 750) < 0.62) {
      g.fillStyle = '#5a1c1c'; win(-0.03);
      g.fillStyle = '#2a1a14'; win(0);
      if (hash(x, y, 751) < 0.68) {   // 灯った花頭窓（2026-12-31。前は 1 つも灯らず、だれもいない建物に見えた）
        const gr = g.createLinearGradient(0, py + T * 0.2, 0, py + T * 0.74);
        gr.addColorStop(0, '#ff9f4a'); gr.addColorStop(0.6, '#ffc46a'); gr.addColorStop(1, '#ffe39a');
        g.fillStyle = gr; win(0.04);
        g.fillStyle = 'rgba(74,34,22,0.85)'; for (const u of [0.42, 0.5, 0.58]) g.fillRect(px + T * u - 0.8, py + T * 0.24, 1.6, T * 0.49); g.fillRect(px + T * 0.33, py + T * 0.5, T * 0.34, 1.6);
      } else { g.fillStyle = 'rgba(255,170,190,0.28)'; win(0.04); }
    }
  },
  // 宿の座敷（中）：木の腰板の上の、障子の窓と、ときどき桜の絵の掛け軸
  //   2026-12-29：前は、床までの障子と、引き手のある襖。開けて入れる戸に見えた
  inn(g, T, px, py, x, y) {
    const scroll = !innShojiAt(x, y), sill = T * 0.66, h = sill - 4;
    g.fillStyle = '#5a3a24';
    g.fillRect(px, py, T, T);
    if (scroll) {
      g.fillStyle = '#d8c6a4';   // 砂壁
      g.fillRect(px + 3, py + 4, T - 6, h);
      for (let k = 0; k < 40; k++) { g.fillStyle = k % 2 ? 'rgba(255,250,235,0.35)' : 'rgba(110,80,50,0.18)'; g.fillRect(px + 4 + hash(x + k, y, 768) * (T - 9), py + 5 + hash(x, y + k, 769) * (h - 3), 1.4, 1); }
      const w = T * 0.42, x0 = px + (T - w) / 2, y1 = py + 4 + h * 0.9;
      g.fillStyle = 'rgba(60,30,20,0.3)'; g.fillRect(x0 + 2, py + 8, w, y1 - py - 6);
      g.fillStyle = '#b8567e'; g.fillRect(x0, py + 7, w, y1 - py - 7);
      g.fillStyle = '#f8f0e0'; g.fillRect(x0 + 3, py + 12, w - 6, y1 - py - 18);
      g.fillStyle = '#6a4028'; g.fillRect(x0 - 3, py + 5, w + 6, 2.4); g.fillRect(x0 - 3, y1 - 1, w + 6, 3);
      g.strokeStyle = 'rgba(90,60,40,0.8)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x0 + 5, y1 - 8); g.quadraticCurveTo(x0 + w * 0.4, py + h * 0.55, x0 + w - 5, py + 15); g.stroke();
      for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? 'rgba(240,130,180,0.9)' : 'rgba(255,180,210,0.9)'; g.beginPath(); g.arc(x0 + 6 + hash(x, y, 770 + k) * (w - 12), py + 15 + hash(x, y, 780 + k) * (h * 0.55), 2 + 1.4 * hash(x, y, 790 + k), 0, Math.PI * 2); g.fill(); }
    } else {
      g.fillStyle = '#efe4cf';
      g.fillRect(px + 3, py + 4, T - 6, h);
      g.fillStyle = 'rgba(255,200,150,0.18)';
      g.fillRect(px + 3, py + 4, T - 6, h);
      g.fillStyle = '#6a4630';
      for (let k = 1; k < 3; k++) g.fillRect(px + 3 + k * (T - 6) / 3 - 1, py + 4, 2, h);
      for (let k = 1; k < 3; k++) g.fillRect(px + 3, py + 4 + k * h / 3 - 1, T - 6, 2);
    }
    // 窓の台と、腰板（横の板。となりへ続く）
    g.fillStyle = '#8a6040'; g.fillRect(px, py + sill, T, 3.4); g.fillStyle = 'rgba(255,230,190,0.4)'; g.fillRect(px, py + sill, T, 1);
    const b0 = sill + 3.4, bh = (T - 5 - b0) / 2;
    for (let k = 0; k < 2; k++) { g.fillStyle = k ? '#4a2e1c' : '#553622'; g.fillRect(px, py + b0 + k * bh, T, bh - 1); g.fillStyle = 'rgba(255,220,170,0.12)'; g.fillRect(px, py + b0 + k * bh, T, 1); }
    g.fillStyle = '#2a1810';
    g.fillRect(px, py + T - 5, T, 5);
  }
};

/** 宿の座敷の壁が、障子の窓か（掛け軸の壁でない。ui/windowLight.js） */
export const innShojiAt = (x, y) => hash(x, y, 760) >= 0.28;

/** 置き物の上面・建物の正面（face）。描いたら true */
export function drawEastWall(g, T, x, y, deco, face, terrain, time) {
  if (!isEast(terrain)) return false;
  const px = x * T;
  const py = y * T;
  switch (deco) {
    case DECO.ONSEN: waterCached(g, T, px, py, x, y, time, true); return true;
    case DECO.LAKE: waterCached(g, T, px, py, x, y, time, false); return true;
    case DECO.ROCK: ground(g, T, px, py, x, y, groundOf(terrain)); rockTop(g, T, px, py, x, y); return true;
    case DECO.BAMBOO: bambooArt(g, T, px, py, x, y, face); return true;
    case DECO.KUSURI: if (!face) earth(g, T, px, py, x, y); kusuriArt(g, T, px, py, x, y, face); return true;
    case DECO.ZATAKU: {
      tatami(g, T, px, py, x, y);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px + 8, py + 10, T - 12, T - 14);
      g.fillStyle = '#4a2218'; g.fillRect(px + 5, py + 7, T - 12, T - 16);
      g.fillStyle = '#6a3424'; g.fillRect(px + 5, py + 7, T - 12, 3);
      g.fillStyle = '#e8e0d0'; g.beginPath(); g.arc(px + T * 0.4, py + T * 0.42, 4, 0, Math.PI * 2); g.fill();   // 湯のみ
      g.fillStyle = '#c86a8a'; g.fillRect(px + T * 0.55, py + T * 0.36, 8, 6);   // お菓子
      return true;
    }
    case DECO.SAKURA: case DECO.LANTERN: case DECO.PARASOL: case DECO.BARREL:
      ground(g, T, px, py, x, y, groundOf(terrain));
      if (deco === DECO.BARREL) { g.fillStyle = '#6a4422'; g.beginPath(); g.arc(px + T / 2, py + T / 2, T * 0.32, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2a1a10'; g.lineWidth = 2; g.stroke(); }
      return true;
    default: break;
  }
  // 建物
  if (face) {
    (FACES[terrain] ?? FACES.sakura)(g, T, px, py, x, y);
    const foot = g.createLinearGradient(0, py + T - 14, 0, py + T);
    foot.addColorStop(0, 'rgba(0,0,0,0)');
    foot.addColorStop(1, 'rgba(0,0,0,0.4)');
    g.fillStyle = foot;
    g.fillRect(px, py + T - 14, T, 14);
    return true;
  }
  if (eastIndoor(terrain)) { drawEastCeiling(g, T, x, y, false); return true; }
  drawEastRoof(g, T, x, y, false, time, null);
  return true;
}

/** 中の街区（宿）の天井：竿縁の板天井 */
export function drawEastCeiling(g, T, x, y, unseen) {
  const px = x * T;
  const py = y * T;
  g.fillStyle = (x + y) % 2 ? '#3a281c' : '#36251a';
  g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (let k = 1; k < 4; k++) g.fillRect(px, py + k * (T / 4), T, 1);
  g.fillStyle = '#2a1a12';
  if (x % 2 === 0) g.fillRect(px, py, 3, T);
  if (unseen) { g.fillStyle = 'rgba(4,0,10,0.45)'; g.fillRect(px, py, T, T); }
}

/** 瓦の屋根（真上から）。map があれば、ふちに軒（となりが建物でない辺） */
export function drawEastRoof(g, T, x, y, unseen, time, map) {
  if (WOODS.has(map?.terrain)) { if (!drawHomeRoof(g, map, T, x, y, unseen)) drawGroveRoof(g, T, x, y, unseen, map.terrain); return; }   // 林・庵・社（2026-12-31）
  const px = x * T;
  const py = y * T;
  const pav = map?.terrain === 'pavilion';
  // 瓦：平瓦の溝（暗い）と、丸瓦の筋（明るい・つや）が、南北にまっすぐ並ぶ。横に、瓦の重なりの段
  g.fillStyle = pav ? '#23262f' : '#262a33';
  g.fillRect(px, py, T, T);
  const N = 4;
  const w = T / N;
  for (let c = 0; c < N; c++) {
    const sx = px + c * w;
    const gr = g.createLinearGradient(sx, 0, sx + w * 0.62, 0);
    gr.addColorStop(0, pav ? '#3a3f4e' : '#3c4150');
    gr.addColorStop(0.45, pav ? '#5a6074' : '#5c6274');
    gr.addColorStop(1, pav ? '#343846' : '#363a48');
    g.fillStyle = gr;
    g.fillRect(sx + w * 0.19, py, w * 0.62, T);
    g.fillStyle = 'rgba(210,220,250,0.14)';
    g.fillRect(sx + w * 0.36, py, 2, T);
  }
  g.fillStyle = 'rgba(0,0,0,0.32)';
  for (let r = 1; r < 4; r++) g.fillRect(px, py + r * (T / 4) - 1, T, 2);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  for (let r = 0; r < 4; r++) g.fillRect(px, py + r * (T / 4) + 1, T, 1);
  // 棟（屋根の 4 マスごとに、横の棟）
  if (y % 4 === 0) {
    g.fillStyle = pav ? '#d8b04a' : '#262a36';
    g.fillRect(px, py + T / 2 - 3, T, 6);
    if (pav && x % 3 === 0) { g.fillStyle = '#f0d070'; g.beginPath(); g.arc(px + T / 2, py + T / 2, 5, 0, Math.PI * 2); g.fill(); }
  }
  if (map) {
    const open = (dx, dy) => { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= map.w || yy >= map.h) return false; return map.tiles[yy * map.w + xx] !== 0 || EAST_FURN[map.deco[yy * map.w + xx]]; };
    g.fillStyle = pav ? '#b8323a' : '#1e212c';
    if (open(0, -1)) g.fillRect(px, py, T, 5);
    if (open(0, 1)) g.fillRect(px, py + T - 5, T, 5);
    if (open(-1, 0)) g.fillRect(px, py, 5, T);
    if (open(1, 0)) g.fillRect(px + T - 5, py, 5, T);
  }
  if (!unseen && hash(x, y, 800) < 0.04) {   // 屋根の上の、桜の花びら
    petals(g, px, py, T, x, y, 3);
  }
  if (unseen) { g.fillStyle = 'rgba(4,0,10,0.35)'; g.fillRect(px, py, T, T); }
}

// ================= 立体の置き物 =================

/** 浜の日傘（和傘）：細い柄と、桃色と白の傘 */
function drawParasolPersp(g, P, x0, y0, T, time, alpha, seed) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  g.save();
  g.globalAlpha *= alpha;
  const sh = P.ground(cx + 6, cy + 6, 0);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath(); g.ellipse(sh.x, sh.y, 40 * sh.s, 14 * sh.s, 0, 0, Math.PI * 2); g.fill();
  const b = P.ground(cx, cy, 0), t = P.ground(cx, cy, 96);
  g.strokeStyle = '#5a3a24';
  g.lineWidth = Math.max(1.5, 3 * b.s);
  g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(t.x, t.y); g.stroke();
  const apex = P.ground(cx, cy, 112);
  const N = 12;
  const R = 46;
  const rim = [];
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2;
    rim.push(P.ground(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.9, 84));
  }
  const cols = (seed % 2) ? ['#e86a9a', '#fff0f4'] : ['#c83a4a', '#ffe8ec'];
  const order = rim.map((p, k) => ({ p, q: rim[(k + 1) % N], k })).sort((a, b) => a.p.y + a.q.y - (b.p.y + b.q.y));
  for (const { p, q, k } of order) {
    g.fillStyle = cols[k % 2];
    g.beginPath(); g.moveTo(apex.x, apex.y); g.lineTo(p.x, p.y); g.lineTo(q.x, q.y); g.closePath(); g.fill();
  }
  g.strokeStyle = 'rgba(90,40,50,0.5)';
  g.lineWidth = 1;
  for (const p of rim) { g.beginPath(); g.moveTo(apex.x, apex.y); g.lineTo(p.x, p.y); g.stroke(); }
  g.fillStyle = '#5a3a24';
  g.beginPath(); g.arc(apex.x, apex.y, 3 * apex.s, 0, Math.PI * 2); g.fill();
  g.restore();
}

/** 立体の置き物（桜・石灯籠・日傘）を描く。描いたら true。主人公・女の子の所だけ溶ける（ui/meltLayer.js。2026-12-24） */
export function drawEastPropPersp(view, g, map, x, y, T, P, cam, time, alpha, dim) {
  const d = map.deco[y * map.w + x];
  if (d !== DECO.SAKURA && d !== DECO.LANTERN && d !== DECO.PARASOL) return false;
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const tree = d === DECO.SAKURA, seed = x * 7 + y * 13, gust = tree ? breezeAt(map, x, y, time) : null;
  meltLayer(g, cellBox(P, x, y, T, cam.x, cam.y, tree ? SAKURA_BOX : { mx: 1.25, back: 1.25, front: 1.25, h1: 230 }), y, alpha, (c, a) => {
    if (d === DECO.LANTERN) drawLanternPersp(c, P, x0, y0, T, time, a);
    else if (tree) drawSakuraPersp(c, P, x0, y0, T, time, a, seed, gust);
    else drawParasolPersp(c, P, x0, y0, T, time, a, x + y);
  }, dim ? 0.22 : 0);   // いま見えていない所の木も、桃色のまま（2026-12-31。0.4 だと、灰色の雲に見えた）
  if (gust) { g.save(); g.globalAlpha *= alpha; breezePetals(dim ? dimPen(g, 0.78) : g, P, x0 + T / 2, y0 + T / 2, gust, seed); g.restore(); }   // 風で散る花びらは、木の四角の外まで飛ぶ（中で描くと、四角のはしで消えた）
  return true;
}

/** 床・水・岩の部品（2026-12-19：サキュバス学園 ui/academy3d.js でも使う） */
export const EAST_PARTS = { speck, slabs, moss, petals, gravel, boards, sand, ebutai, rockTop, waterCached, glyph };
