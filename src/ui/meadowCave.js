// File: src/ui/meadowCave.js
// ステージ 2（甘い香りの草原）のマップの作りこみ（2026-12-18）：地形ごとの、土と岩の見た目
//   ・caveWallArt：地下のほら穴・洞窟・小川の壁、窪地（すり鉢）の内がわの壁（levels3d.drawPitPersp の wallArt）。
//     上に草のふち → 表土 → 地層の帯 → 下ほど岩。木の根が垂れ、下のほうに苔と、桃色に光るきのこ
//   ・earthFaceArt：高台・段々・岩の塔の手前と横の面（drawBox の face）。上に草のふち、下ほど岩
//   ・drawCaveFloor：地下の床（真上から）。しめった土・小石・根・苔（地形ごと：川辺は砂利、森は落ち葉と根、お花畑は花びら）
//   どの絵も、左右のはしでつながる（となりのマスと続く）
import { tileHash } from './mapRealism.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる

const canMake = () => typeof document !== 'undefined';
const cache = gpuCache(new Map());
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

/**
 * 地形ごとの色。soil：表土（上から下へ）／band：地層の帯／rock：岩（下のほう）／stone：埋まった石／root：根／moss：苔／
 *   floor：地下の床の土／grit：床の小石・砂利／wet：ぬれた筋（川辺）／roots：根の多さ／bulbs：球根（お花畑）
 */
const CAVE = {
  meadow: { soil: ['#5e4028', '#4c3220', '#3e2a1c'], band: ['#7a5636', '#6a4a30', '#58402c'], rock: '#463c4e', stone: ['#6a6070', '#5a5262', '#7a7080'], root: '#2e1e12', moss: '58,110,60', floor: ['#4a3624', '#44321f', '#503a27'], grit: ['#6e6070', '#7a6a58', '#5c5048'], roots: 0.6 },
  forest: { soil: ['#4e3420', '#3e2818', '#30200f'], band: ['#644630', '#56402a', '#4a3424'], rock: '#3c3444', stone: ['#5e5666', '#4e4858', '#6e6676'], root: '#24160c', moss: '50,104,58', floor: ['#3e2c1c', '#38281a', '#443020'], grit: ['#5c4e40', '#6a5a46', '#4e4238'], roots: 1.4 },
  riverside: { soil: ['#504236', '#40342a', '#342a22'], band: ['#6a5c4c', '#5c5042', '#4e4438'], rock: '#3a3c4c', stone: ['#646a7a', '#545a6a', '#7a8090'], root: '#2a1e14', moss: '46,112,92', floor: ['#4a4438', '#423c32', '#52493c'], grit: ['#7a7884', '#8a8478', '#64626e'], roots: 0.5, wet: true },
  flowerField: { soil: ['#66462c', '#543822', '#442e1c'], band: ['#86603e', '#765236', '#62462e'], rock: '#4a4050', stone: ['#726876', '#625a68', '#82788a'], root: '#341f12', moss: '74,120,64', floor: ['#56402a', '#4e3a26', '#5c442e'], grit: ['#7a6a58', '#86745e', '#6a5c4c'], roots: 0.4, bulbs: true }
};
export const caveLookOf = (terrain) => CAVE[terrain] ?? CAVE.meadow;

/** 左右のはしでつながるように、x と x ± T に描く */
function wrap(g, T, x, w, fn) {
  fn(x);
  if (x - w < 0) fn(x + T);
  if (x + w > T) fn(x - T);
}

/**
 * 土と岩の面（幅 T・高さ H）。top：上のふち（草）を描くか／deep：面の上の端の深さ（地下の壁は 0 から。地層の帯の位置をそろえる）
 *   rockFrom：この割合より下は岩がちに
 */
function paintEarth(g, T, H, C, seed, { top = true, rockFrom = 0.55, tower = false } = {}) {
  // 1. 土の地（上 → 下：表土 → 岩）
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, C.soil[0]);
  gr.addColorStop(Math.min(0.5, rockFrom * 0.6), C.soil[1]);
  gr.addColorStop(rockFrom, C.soil[2]);
  gr.addColorStop(1, C.rock);
  g.fillStyle = gr;
  g.fillRect(0, 0, T, H);
  // 2. 地層の帯（ゆるく波打つ。周期は T なので、となりのマスと続く）
  const nb = Math.max(2, Math.round(H / 34));
  for (let b = 0; b < nb; b++) {
    const y0 = H * (0.14 + (0.8 * (b + tileHash(b, seed, 7101) * 0.6)) / nb);
    const th = 3 + 7 * tileHash(b, seed, 7102);
    const ph = tileHash(b, seed, 7103) * Math.PI * 2;
    const amp = 1.5 + 3 * tileHash(b, seed, 7104);
    g.fillStyle = C.band[b % C.band.length];
    g.globalAlpha = 0.55;
    g.beginPath();
    for (let x = 0; x <= T; x += 2) { const yy = y0 + Math.sin((x / T) * Math.PI * 2 + ph) * amp; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); }
    for (let x = T; x >= 0; x -= 2) g.lineTo(x, y0 + th + Math.sin((x / T) * Math.PI * 2 + ph + 0.7) * amp);
    g.closePath();
    g.fill();
    g.globalAlpha = 0.35;   // 帯の上のふちの光
    g.strokeStyle = 'rgba(255,230,200,0.5)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= T; x += 2) { const yy = y0 + Math.sin((x / T) * Math.PI * 2 + ph) * amp; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); }
    g.stroke();
    g.globalAlpha = 1;
  }
  // 3. 土のざらつき
  for (let k = 0; k < Math.round((T * H) / 40); k++) {
    const x = tileHash(k, seed, 7111) * T, y = tileHash(seed, k, 7112) * H;
    g.fillStyle = k % 3 ? 'rgba(0,0,0,0.16)' : 'rgba(255,230,200,0.08)';
    g.fillRect(x, y, 1.5, 1.5);
  }
  // 4. 埋まった石（下ほど多く。角ばった小石と、ときどき大きめの岩。上に光、下に陰）
  const ns = Math.round(H / 18) + (tower ? 5 : 0);
  for (let k = 0; k < ns; k++) {
    const t = Math.pow(tileHash(k, seed, 7121), 0.6);
    const y = H * (0.14 + 0.84 * t);
    const big = tileHash(k, seed, 7125) < 0.12;
    const r = (big ? 5 + 4 * tileHash(seed, k, 7122) : 1.6 + 2.6 * tileHash(seed, k, 7122)) * (tower ? 1.25 : 1);
    const x = tileHash(k, seed, 7123) * T;
    const col = C.stone[k % C.stone.length];
    const nv = 5 + (k % 3);
    const pts = [];
    for (let j = 0; j < nv; j++) { const an = (j / nv) * Math.PI * 2 + tileHash(k, j, 7126) * 0.5; const rr = r * (0.75 + 0.4 * tileHash(j, k, 7127)); pts.push([Math.cos(an) * rr * 1.3, Math.sin(an) * rr * 0.85]); }
    wrap(g, T, x, r * 1.4, (sx) => {
      g.fillStyle = 'rgba(10,0,16,0.3)';   // 石のまわりの陰（土にめりこむ）
      g.beginPath(); pts.forEach(([px, py], j) => (j ? g.lineTo(sx + px * 1.12, y + py * 1.12 + 0.8) : g.moveTo(sx + px * 1.12, y + py * 1.12 + 0.8))); g.closePath(); g.fill();
      g.fillStyle = col;
      g.beginPath(); pts.forEach(([px, py], j) => (j ? g.lineTo(sx + px, y + py) : g.moveTo(sx + px, y + py))); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,245,235,0.13)';   // 上の面の光
      g.beginPath(); g.moveTo(sx + pts[nv - 1][0] * 0.8, y + pts[nv - 1][1] * 0.8); for (const [px, py] of pts.slice(Math.floor(nv / 2))) g.lineTo(sx + px * 0.8, y + Math.min(py, 0) * 0.8); g.closePath(); g.fill();
    });
  }
  // 5. 球根（お花畑：表土の中に、白っぽい球根と細いひげ根）
  if (C.bulbs) {
    for (let k = 0; k < 3; k++) {
      const x = tileHash(k, seed, 7131) * T, y = H * (0.1 + 0.25 * tileHash(seed, k, 7132));
      if (y > H - 6) continue;
      wrap(g, T, x, 6, (sx) => {
        g.strokeStyle = 'rgba(230,210,190,0.45)';
        g.lineWidth = 0.8;
        for (let j = 0; j < 4; j++) { g.beginPath(); g.moveTo(sx, y + 3); g.lineTo(sx + (j - 1.5) * 2.5, y + 8 + j); g.stroke(); }
        g.fillStyle = '#d8c4b0';
        g.beginPath(); g.ellipse(sx, y, 3.6, 3, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#9ac070';
        g.fillRect(sx - 0.6, y - 7, 1.2, 5);
      });
    }
  }
  // 6. 木の根（上から垂れる。細くなりながら、ゆらゆらと下へ。枝分かれ）
  const nr = Math.round((tower ? 1 : 2) * C.roots + tileHash(seed, 9, 7141) * 1.5);
  for (let k = 0; k < nr; k++) {
    const x0 = tileHash(k, seed, 7142) * T;
    const len = H * (0.3 + 0.5 * tileHash(seed, k, 7143)) * (tower ? 0.5 : 1);
    const w0 = 1.5 + 2.5 * tileHash(k, 5, 7144) * C.roots;
    wrap(g, T, x0, 12, (sx) => {
      let x = sx, y = 0, w = w0;
      g.strokeStyle = C.root;
      g.lineCap = 'round';
      for (let s = 0; s < 14 && y < len; s++) {
        const nx = x + Math.sin(s * 1.3 + k * 2.1) * 2.6, ny = y + len / 14;
        g.lineWidth = Math.max(0.6, w);
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        if (s % 4 === 2) {   // ひげ根
          g.lineWidth = Math.max(0.5, w * 0.4);
          const d = tileHash(k, s, 7145) < 0.5 ? -1 : 1;
          g.beginPath(); g.moveTo(nx, ny); g.quadraticCurveTo(nx + d * 5, ny + 3, nx + d * 7, ny + 9); g.stroke();
        }
        x = nx; y = ny; w *= 0.9;
      }
      g.strokeStyle = 'rgba(255,220,180,0.16)';   // 根の照り
      g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(sx - 0.6, 0); g.lineTo(sx - 0.6 + Math.sin(1.3) * 2, len * 0.3); g.stroke();
    });
  }
  // 7. ぬれた筋（川辺：水のしみ出し）
  if (C.wet) {
    for (let k = 0; k < 3; k++) {
      const x = tileHash(k, seed, 7151) * T;
      const y0 = H * (0.2 + 0.3 * tileHash(seed, k, 7152));
      const wg = g.createLinearGradient(0, y0, 0, H);
      wg.addColorStop(0, 'rgba(160,190,220,0)');
      wg.addColorStop(0.3, 'rgba(160,190,220,0.16)');
      wg.addColorStop(1, 'rgba(120,150,190,0.08)');
      g.fillStyle = wg;
      wrap(g, T, x, 4, (sx) => g.fillRect(sx - 1.5, y0, 3, H - y0));
    }
  }
  // 8. 苔（下のほうに、かたまりで）
  for (let k = 0; k < Math.round(H / 30) + 1; k++) {
    const x = tileHash(k, seed, 7161) * T, y = H * (0.6 + 0.38 * tileHash(seed, k, 7162));
    const r = 4 + 7 * tileHash(k, 2, 7163);
    wrap(g, T, x, r, (sx) => {
      const mg = g.createRadialGradient(sx, y, 0, sx, y, r);
      mg.addColorStop(0, `rgba(${C.moss},0.55)`);
      mg.addColorStop(1, `rgba(${C.moss},0)`);
      g.fillStyle = mg;
      g.fillRect(sx - r, y - r, r * 2, r * 2);
    });
  }
  // 9. 下の陰（床と接するところ）
  const ao = g.createLinearGradient(0, H * 0.8, 0, H);
  ao.addColorStop(0, 'rgba(8,0,14,0)');
  ao.addColorStop(1, 'rgba(8,0,14,0.4)');
  g.fillStyle = ao;
  g.fillRect(0, H * 0.8, T, H * 0.2);
  // 10. 上のふち：草（濃い緑の帯・上へ伸びる葉・垂れる草）
  if (top) {
    g.fillStyle = '#2e5a2a';
    g.fillRect(0, 0, T, 4);
    g.fillStyle = '#4a8a3a';
    g.fillRect(0, 0, T, 1.5);
    for (let k = 0; k < 9; k++) {   // 垂れる草
      const x = ((k + tileHash(k, seed, 7171)) / 9) * T;
      const len = 4 + 8 * tileHash(seed, k, 7172);
      g.strokeStyle = k % 2 ? '#3e7a34' : '#2c5a28';
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(x, 3); g.quadraticCurveTo(x + 2, 3 + len * 0.6, x + 1, 3 + len); g.stroke();
    }
  }
  // 11. 桃色に光るきのこ（地下の壁の足もと。ときどき）
  if (!tower && H > 90 && tileHash(seed, 4, 7181) < 0.55) {
    const x = 6 + tileHash(seed, 5, 7182) * (T - 12);
    const y = H - 5;
    const glow = g.createRadialGradient(x, y - 4, 0, x, y - 4, 14);
    glow.addColorStop(0, 'rgba(255,140,210,0.4)');
    glow.addColorStop(1, 'rgba(255,140,210,0)');
    g.fillStyle = glow;
    g.fillRect(x - 14, y - 18, 28, 28);
    for (const [dx, s] of [[-3, 1], [2, 0.75], [5, 0.55]]) {
      g.fillStyle = '#f0d6e4';
      g.fillRect(x + dx - 0.6 * s, y - 5 * s, 1.2 * s, 5 * s);
      g.fillStyle = '#ff7ac0';
      g.beginPath(); g.ellipse(x + dx, y - 5 * s, 3.2 * s, 2 * s, 0, Math.PI, 0); g.fill();
      g.fillStyle = 'rgba(255,240,250,0.9)';
      g.fillRect(x + dx - 1 * s, y - 6 * s, 1 * s, 1 * s);
    }
  }
}

/** 地下・窪地の内がわの壁（幅 T・高さ D：地面の高さ 0 から D 下まで）。v：模様の種類（0〜2） */
export function caveWallArt(terrain, T, D, v = 0) {
  if (!canMake() || D < 4) return null;
  const C = caveLookOf(terrain);
  const H = Math.round(D);
  return art(`caveWall:${terrain}:${T}:${H}:${v}`, T, H, (g) => paintEarth(g, T, H, C, 31 + v * 17 + H, { top: true, rockFrom: H > 120 ? 0.42 : 0.7 }));
}

/** 高台・段々・岩の塔の手前と横の面（幅 T・高さ lv 段ぶん）。v：模様の種類 */
export function earthFaceArt(terrain, T, RH, lv, v = 0) {
  if (!canMake() || lv <= 0) return null;
  const C = caveLookOf(terrain);
  const H = Math.round(RH * lv);
  const tower = lv >= 5;
  return art(`earthFace:${terrain}:${T}:${H}:${v}`, T, H, (g) => paintEarth(g, T, H, C, 77 + v * 13 + H, { top: true, rockFrom: tower ? 0.25 : 0.6, tower }));
}

/** 地下の床 1 マス（真上から。x, y はマス）。地形ごとの土・小石・根・苔・ときどき光るきのこ */
export function drawCaveFloor(g, terrain, x, y, T, dim = false) {
  if (!canMake()) return;
  const v = Math.floor(tileHash(x, y, 7201) * 4);
  g.drawImage(caveFloorArt(terrain, T, v), x * T, y * T);
  if (dim) { g.fillStyle = 'rgba(0,4,0,0.5)'; g.fillRect(x * T, y * T, T, T); }
}
function caveFloorArt(terrain, T, v) {
  const C = caveLookOf(terrain);
  return art(`caveFloor:${terrain}:${T}:${v}`, T, T, (g) => {
    g.fillStyle = C.floor[v % C.floor.length];
    g.fillRect(0, 0, T, T);
    // 土のむら（大きな、やわらかいしみ）
    for (let k = 0; k < 4; k++) {
      const cx = tileHash(k, v, 7211) * T, cy = tileHash(v, k, 7212) * T, r = T * (0.2 + 0.25 * tileHash(k, 9, 7213));
      const mg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      mg.addColorStop(0, k % 2 ? 'rgba(0,0,0,0.14)' : 'rgba(255,230,200,0.07)');
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = mg;
      g.fillRect(0, 0, T, T);
    }
    // ざらつき・小石（川辺は砂利が多い）
    const n = C.wet ? 70 : 40;
    for (let k = 0; k < n; k++) {
      const px = tileHash(k, v, 7221) * T, py = tileHash(v, k, 7222) * T;
      const r = (C.wet ? 1 + 2 * tileHash(k, 3, 7223) : 0.8 + 1.4 * tileHash(k, 3, 7223));
      g.fillStyle = C.grit[k % C.grit.length];
      g.beginPath(); g.ellipse(px, py, r * 1.2, r, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,245,235,0.16)';
      g.fillRect(px - r * 0.5, py - r * 0.6, Math.max(0.6, r * 0.6), Math.max(0.6, r * 0.4));
    }
    // 根（森：床をはう太い根）
    if (C.roots >= 1 && v % 2 === 0) {
      g.strokeStyle = C.root;
      g.lineCap = 'round';
      g.lineWidth = 3.5;
      const y0 = T * (0.25 + 0.5 * tileHash(v, 1, 7231));
      g.beginPath(); g.moveTo(0, y0); g.bezierCurveTo(T * 0.3, y0 - 6, T * 0.6, y0 + 8, T, y0 + 2); g.stroke();
      g.strokeStyle = 'rgba(255,220,180,0.14)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, y0 - 1.2); g.bezierCurveTo(T * 0.3, y0 - 7, T * 0.6, y0 + 7, T, y0 + 0.8); g.stroke();
    }
    // 落ち葉（森）・花びら（お花畑）
    if (terrain === 'forest' || C.bulbs) {
      for (let k = 0; k < 5; k++) {
        const px = tileHash(k, v, 7241) * T, py = tileHash(v, k, 7242) * T;
        g.fillStyle = C.bulbs ? (k % 2 ? 'rgba(255,170,210,0.7)' : 'rgba(255,220,236,0.6)') : (k % 2 ? 'rgba(120,80,40,0.7)' : 'rgba(150,100,50,0.6)');
        g.beginPath(); g.ellipse(px, py, 2.6, 1.5, tileHash(k, v, 7243) * 3, 0, Math.PI * 2); g.fill();
      }
    }
    // 苔のかたまり
    for (let k = 0; k < 2; k++) {
      const cx = tileHash(k, v, 7251) * T, cy = tileHash(v, k, 7252) * T, r = 5 + 6 * tileHash(k, v, 7253);
      const mg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      mg.addColorStop(0, `rgba(${C.moss},0.5)`);
      mg.addColorStop(1, `rgba(${C.moss},0)`);
      g.fillStyle = mg;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    // 光るきのこ（4 枚に 1 枚）
    if (v === 3) {
      const cx = T * 0.7, cy = T * 0.35;
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, 12);
      glow.addColorStop(0, 'rgba(255,140,210,0.45)');
      glow.addColorStop(1, 'rgba(255,140,210,0)');
      g.fillStyle = glow;
      g.fillRect(cx - 12, cy - 12, 24, 24);
      for (const [dx, dy, s] of [[0, 0, 1], [4, 2, 0.7], [-3, 3, 0.6]]) {
        g.fillStyle = '#ff7ac0';
        g.beginPath(); g.arc(cx + dx, cy + dy, 2.6 * s, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,240,250,0.9)';
        g.fillRect(cx + dx - 0.8 * s, cy + dy - 1 * s, 1 * s, 1 * s);
      }
    }
  });
}
