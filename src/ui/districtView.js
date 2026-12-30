// File: src/ui/districtView.js
// ステージ 3（淫魔の繁華街）の街区の描画（2026-11-28。dungeon/districtTerrains.js）。dungeonView.js から呼ぶ。
//   床：石畳・ダンスフロア・クラブの通路・ソファの席・軒下・水たまり・酒場の板の床・路地・小屋・がれき・カジノの絨毯
//   壁：噴水・屋台・カウンター・ソファ・酒場のテーブル・カジノのテーブル・樽・小屋の壁・がらくた・がれき（壊せる）・建物
//   上に重ねる：スポットライト（クラブ）・賭けのイベントの印・雨（雨の裏通り）
import { drawRichDistrictWall } from './districtWalls.js';
import { drawEastWall, drawEastCeiling, isEast } from './east3d.js';
import { isAcademy } from './academy3d.js';
import { isLagoon } from './lagoon3d.js';
import { drawLagoonWall } from './lagoon/walls.js';
import { ACADEMY_INDOOR } from '../dungeon/academyTerrains.js';
import { hashStreet } from './cellHash.js';
import { DECO } from '../dungeon/tiles.js';
import { drawAcademyWall, drawAcademyCeiling } from './academy/walls.js';

const STAIR_SHADES = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];
const NEON = ['#ff5fd2', '#b46bff', '#ff8fe0', '#7f9cff', '#ffd36b'];
const INDOOR = new Set(['club', 'tavern', 'casino', 'inn', ...ACADEMY_INDOOR]);   // inn：東洋の町の宿（2026-12-15）・サキュバス学園の中の区画（2026-12-19）

/** 中の街区（屋根の下）か */
export function districtIndoor(terrain) {
  return INDOOR.has(terrain);
}

function fill(g, px, py, T, a, b, x, y) {
  g.fillStyle = (x + y) % 2 === 0 ? a : b;
  g.fillRect(px, py, T, T);
}

/** 床 */
export function drawDistrictFloor(g, T, x, y, deco, terrain, stairs, time) {
  const px = x * T;
  const py = y * T;
  switch (deco) {
    case DECO.PAVE: {
      fill(g, px, py, T, '#3d3550', '#393149', x, y);
      g.fillStyle = 'rgba(255,220,240,0.07)';
      g.fillRect(px, py, T, 2);
      g.fillRect(px, py, 2, T);
      if (hashStreet(x, y, 3) < 0.12) { g.fillStyle = 'rgba(255,150,210,0.12)'; g.fillRect(px + 8, py + 8, T - 16, T - 16); }
      break;
    }
    case DECO.DANCE: {
      const on = Math.sin(time * 2.2 + (x * 0.9 + y * 1.3)) > 0.6 && hashStreet(x, y, 5) < 0.4;
      fill(g, px, py, T, '#2e1640', '#25112f', x, y);
      g.fillStyle = on ? NEON[Math.floor(hashStreet(x, y, 6) * NEON.length)] : 'rgba(255,255,255,0.05)';
      g.globalAlpha = on ? 0.35 : 1;
      g.fillRect(px + 4, py + 4, T - 8, T - 8);
      g.globalAlpha = 1;
      break;
    }
    case DECO.CLUB: fill(g, px, py, T, '#33224a', '#2c1d41', x, y); break;   // 2026-12-24：床を明るく（照明の色が乗る。前は、ほとんど黒で、何を当てても暗いままだった）
    case DECO.CSTAGE: {   // 地下のクラブのステージ（2026-11-29）：黒いつやの板と、ふちの桃色の灯り
      fill(g, px, py, T, '#2a1030', '#26102c', x, y);
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(px, py + 2, T, 2);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(px, py + T / 2, T, 1);
      const beat = 0.6 + 0.4 * Math.sin(time * 4 + x * 0.9);
      g.fillStyle = `rgba(255,95,210,${(0.35 * beat).toFixed(3)})`;
      g.fillRect(px + 4, py + T - 6, T - 8, 3);
      g.fillStyle = `rgba(255,242,168,${(0.6 * beat).toFixed(3)})`;
      for (let k = 0; k < 3; k++) g.fillRect(px + 8 + k * 20, py + T - 6, 3, 3);
      break;
    }
    case DECO.SLIME: {   // 粘液の溜まり場（2026-11-30）：黒くつやのある粘液。桃色の照り返しと、ふつふつ上がる泡
      fill(g, px, py, T, '#252036', '#221d31', x, y);
      g.fillStyle = 'rgba(22,6,22,0.88)';
      g.beginPath();
      g.ellipse(px + T / 2, py + T / 2, T * 0.56, T * 0.5, 0, 0, Math.PI * 2);
      g.fill();
      const gl = 0.5 + 0.5 * Math.sin(time * 1.6 + x * 0.7 + y * 0.4);
      g.fillStyle = `rgba(255,79,163,${(0.2 + 0.16 * gl).toFixed(3)})`;
      g.beginPath();
      g.ellipse(px + T * (0.35 + 0.2 * hashStreet(x, y, 3)), py + T * 0.4, T * 0.22, T * 0.08, -0.3, 0, Math.PI * 2);
      g.fill();
      for (let k = 0; k < 2; k++) {
        const u = (time * (0.5 + 0.3 * hashStreet(x, y, 11 + k)) + hashStreet(x, y, 13 + k)) % 1;
        g.strokeStyle = `rgba(255,140,200,${(0.55 * (1 - u)).toFixed(3)})`;
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(px + T * (0.25 + 0.5 * hashStreet(x, y, 15 + k)), py + T * (0.6 - 0.25 * u), 2 + 4 * u, 0, Math.PI * 2);
        g.stroke();
      }
      break;
    }
    case DECO.BOOTH: {
      fill(g, px, py, T, '#3a1532', '#34122d', x, y);
      g.fillStyle = 'rgba(255,120,200,0.08)';
      g.fillRect(px + T / 2 - 3, py + T / 2 - 3, 6, 6);
      break;
    }
    case DECO.TAVERN: case DECO.PLANK: case DECO.SHACK: {
      const base = deco === DECO.TAVERN ? ['#6a4630', '#644129'] : deco === DECO.PLANK ? ['#553825', '#4f3421'] : ['#43342a', '#3e3026'];
      g.fillStyle = base[y % 2];
      g.fillRect(px, py, T, T);
      g.fillStyle = 'rgba(0,0,0,0.22)';
      for (let i = 1; i < 3; i++) g.fillRect(px, py + (T / 3) * i, T, 2);
      g.fillRect(px + ((y % 2) ? T * 0.3 : T * 0.7), py, 2, T);
      break;
    }
    case DECO.LANE: case DECO.DEBRIS: {
      fill(g, px, py, T, '#3b3127', '#372d23', x, y);
      g.fillStyle = '#4c4033';
      for (let i = 0; i < 3; i++) g.fillRect(px + Math.floor(hashStreet(x, y, i) * (T - 6)), py + Math.floor(hashStreet(x, y, i + 9) * (T - 6)), 4, 3);
      if (deco === DECO.DEBRIS) {
        g.fillStyle = '#6a5a48';
        for (let i = 0; i < 5; i++) g.fillRect(px + Math.floor(hashStreet(x, y, i + 20) * (T - 8)), py + Math.floor(hashStreet(x, y, i + 30) * (T - 8)), 6, 5);
      }
      break;
    }
    case DECO.CARPET: {
      fill(g, px, py, T, '#5a1233', '#53102f', x, y);
      g.fillStyle = 'rgba(255,211,107,0.06)';
      g.beginPath();
      g.moveTo(px + T / 2, py + 8); g.lineTo(px + T - 8, py + T / 2); g.lineTo(px + T / 2, py + T - 8); g.lineTo(px + 8, py + T / 2);
      g.closePath();
      g.fill();
      break;
    }
    default: {
      // 道路（雨の裏通り・広場の通り）：濡れたアスファルトにネオンの映り込み
      const wet = terrain === 'rain';
      fill(g, px, py, T, wet ? '#252036' : '#2b2238', wet ? '#221d31' : '#271f33', x, y);
      if (hashStreet(x, y, 5) < (wet ? 0.3 : 0.15)) {
        g.fillStyle = hashStreet(x, y, 6) < 0.5 ? 'rgba(255,95,210,0.16)' : 'rgba(160,110,255,0.14)';
        g.beginPath();
        g.ellipse(px + T * (0.3 + 0.4 * hashStreet(x, y, 7)), py + T * (0.4 + 0.3 * hashStreet(x, y, 8)), T * 0.28, T * 0.1, 0, 0, Math.PI * 2);
        g.fill();
      }
      if (deco === DECO.EAVES) {
        // 軒下：上の建物の影。雨が当たらず、乾いている
        g.fillStyle = 'rgba(0,0,0,0.32)';
        g.fillRect(px, py, T, T * 0.45);
        g.fillStyle = 'rgba(255,200,140,0.10)';
        g.fillRect(px, py + T * 0.45, T, 3);
      } else if (deco === DECO.PUDDLE) {
        // 水たまり：広めで、雨粒の輪が広がる
        g.fillStyle = 'rgba(120,160,255,0.28)';
        g.beginPath();
        g.ellipse(px + T / 2, py + T * 0.55, T * 0.42, T * 0.22, 0, 0, Math.PI * 2);
        g.fill();
        const r = ((time * 1.3 + hashStreet(x, y, 9)) % 1);
        g.strokeStyle = `rgba(220,235,255,${(0.5 * (1 - r)).toFixed(3)})`;
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(px + T * (0.35 + 0.3 * hashStreet(x, y, 10)), py + T * 0.55, T * 0.3 * r, T * 0.12 * r, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
  }
  if (!stairs) return;
  // 出口：夜の街の、光るゲート
  g.fillStyle = '#ffd36b';
  g.globalAlpha = 0.5 + 0.3 * Math.sin(time * 4);
  g.fillRect(px + 6, py + 6, T - 12, T - 12);
  g.globalAlpha = 1;
  for (let i = 0; i < STAIR_SHADES.length; i++) {
    g.fillStyle = STAIR_SHADES[i];
    g.fillRect(px + 8 + i * 3, py + 8 + i * 13, T - 16 - i * 6, 9);
  }
}

/** 壁。face：下が床（手前の面が見える）。描いたら true（建物の壁は dungeonView の drawCityWall に任せる：false） */
export function drawDistrictWall(g, T, x, y, deco, face, terrain, time) {
  if (isLagoon(terrain)) return drawLagoonWall(g, T, x, y, deco, face, terrain);   // 花ひらく水の都（ui/lagoon3d.js。2026-12-30）
  if (isEast(terrain)) return drawEastWall(g, T, x, y, deco, face, terrain, time);   // 東洋の町（ui/east3d.js）
  if (isAcademy(terrain) && drawAcademyWall(g, T, x, y, deco, face, terrain, time)) return true;   // サキュバス学園（ui/academy3d.js）
  const px = x * T;
  const py = y * T;
  const under = (a, b) => fill(g, px, py, T, a, b, x, y);
  switch (deco) {
    case DECO.FOUNTAIN: {
      under('#3d3550', '#393149');
      g.fillStyle = '#8a7fa8';
      g.fillRect(px, py, T, T);
      g.fillStyle = '#4fa8e0';
      g.fillRect(px + 3, py + 3, T - 6, T - 6);
      const w = Math.sin(time * 2 + x * 1.7 + y) * 0.5 + 0.5;
      g.fillStyle = `rgba(190,235,255,${(0.25 + 0.3 * w).toFixed(3)})`;
      g.fillRect(px + 6 + w * 6, py + 10, T - 24, 3);
      g.fillStyle = 'rgba(255,160,220,0.18)';
      g.fillRect(px + 8, py + T - 14 - w * 4, T - 20, 3);
      return true;
    }
    case DECO.STALL: {
      under('#3d3550', '#393149');
      g.fillStyle = '#5a3a2a';
      g.fillRect(px + 2, py + T * 0.45, T - 4, T * 0.5);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = i % 2 ? '#ffffff' : '#ff6fb5';
        g.fillRect(px + 2 + i * ((T - 4) / 4), py + 4, (T - 4) / 4 + 1, T * 0.32);
      }
      g.fillStyle = '#ffd36b';
      g.globalAlpha = 0.6 + 0.3 * Math.sin(time * 3 + x);
      g.fillRect(px + T / 2 - 3, py + T * 0.55, 6, 6);
      g.globalAlpha = 1;
      return true;
    }
    case DECO.COUNTER: {
      under(terrain === 'tavern' ? '#6a4630' : '#2e1640', terrain === 'tavern' ? '#644129' : '#25112f');
      g.fillStyle = '#7a4a2a';
      g.fillRect(px, py + T * 0.35, T, T * 0.6);
      g.fillStyle = '#a8703f';
      g.fillRect(px, py + T * 0.3, T, 6);
      const c = ['#ff8fe0', '#7fdcff', '#ffd36b'][Math.floor(hashStreet(x, y, 2) * 3)];
      g.fillStyle = c;
      g.fillRect(px + 8 + hashStreet(x, y, 3) * 20, py + 6, 6, 14);
      return true;
    }
    case DECO.SOFA: {
      under('#3a1532', '#34122d');
      g.fillStyle = '#b02a7a';
      g.fillRect(px + 1, py + 6, T - 2, T - 10);
      g.fillStyle = '#d0459a';
      g.fillRect(px + 3, py + T * 0.5, T - 6, T * 0.3);
      return true;
    }
    case DECO.TTABLE: {
      under('#6a4630', '#644129');
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(px + 4, py + T * 0.7, T - 8, 6);
      g.fillStyle = '#8a5a34';
      g.fillRect(px + 3, py + 8, T - 6, T * 0.55);
      g.fillStyle = '#a8703f';
      g.fillRect(px + 3, py + 8, T - 6, 5);
      if (hashStreet(x, y, 4) < 0.5) { g.fillStyle = '#ffe9b0'; g.fillRect(px + 12, py + 14, 8, 10); g.fillStyle = '#ffffff'; g.fillRect(px + 12, py + 13, 8, 3); }
      return true;
    }
    case DECO.CTABLE: {
      under('#5a1233', '#53102f');
      g.fillStyle = '#b8902f';
      g.fillRect(px + 1, py + 6, T - 2, T - 12);
      // 2026-12-08：ラシャの毛並み・金の線・ハートの賭けの輪・カードとチップの山
      {
        const fx = px + 4; const fy = py + 9; const fw = T - 8; const fh = T - 18;
        const gr = g.createRadialGradient(fx + fw / 2, fy + fh / 2, 2, fx + fw / 2, fy + fh / 2, fw * 0.7);
        gr.addColorStop(0, '#2a8a58'); gr.addColorStop(1, '#17563a');
        g.fillStyle = gr; g.fillRect(fx, fy, fw, fh);
        g.strokeStyle = 'rgba(255,230,160,0.55)'; g.lineWidth = 1; g.strokeRect(fx + 3, fy + 3, fw - 6, fh - 6);
        const cx = fx + fw / 2; const cy = fy + fh / 2;
        g.strokeStyle = 'rgba(255,230,160,0.7)'; g.beginPath(); g.arc(cx, cy, 8, 0, Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(255,111,174,0.75)'; g.beginPath(); g.moveTo(cx, cy + 5); g.bezierCurveTo(cx - 7, cy, cx - 4, cy - 6, cx, cy - 2.5); g.bezierCurveTo(cx + 4, cy - 6, cx + 7, cy, cx, cy + 5); g.fill();
        const v = hashStreet(x, y, 7);
        if (v < 0.5) {   // 伏せたカード 2 枚
          g.fillStyle = '#ffffff'; g.fillRect(fx + 5, fy + 6, 8, 11); g.fillRect(fx + 9, fy + 8, 8, 11);
          g.fillStyle = '#c8285a'; g.fillRect(fx + 10, fy + 9, 6, 9);
          g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(fx + 12, fy + 12, 2, 3);
        }
        if (v > 0.3) {   // チップの山（2 つ）
          for (const [ox, n, c] of [[fw - 12, 3, '#ff3d7f'], [fw - 22, 2, '#ffd36b']]) {
            for (let k = 0; k < n; k++) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.beginPath(); g.ellipse(fx + ox + 1, fy + fh - 8 - k * 2 + 1, 4, 2.5, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(fx + ox, fy + fh - 8 - k * 2, 4, 2.5, 0, 0, Math.PI * 2); g.fill(); }
          }
        }
      }
      return true;
    }
    case DECO.BARREL: {
      under('#6a4630', '#644129');
      g.fillStyle = '#7a4f2a';
      g.fillRect(px + 8, py + 6, T - 16, T - 10);
      g.fillStyle = '#3a2a1a';
      g.fillRect(px + 8, py + 12, T - 16, 3);
      g.fillRect(px + 8, py + T - 14, T - 16, 3);
      return true;
    }
    case DECO.SHACK_WALL: {
      if (face) {
        g.fillStyle = '#5a4634';
        g.fillRect(px, py, T, T);
        g.fillStyle = '#3e3024';
        for (let i = 0; i < 4; i++) g.fillRect(px + i * (T / 4), py, 2, T);
        g.fillStyle = '#2a2018';
        g.fillRect(px, py + T - 6, T, 6);
      } else {
        // トタン屋根
        g.fillStyle = (x + y) % 2 ? '#4a4a52' : '#44444c';
        g.fillRect(px, py, T, T);
        g.fillStyle = '#5c5c66';
        for (let i = 0; i < 3; i++) g.fillRect(px, py + 6 + i * 12, T, 2);
        if (hashStreet(x, y, 8) < 0.2) { g.fillStyle = '#7a4a3a'; g.fillRect(px + 10, py + 10, 14, 10); }
      }
      return true;
    }
    case DECO.JUNK: case DECO.RUBBLE: {
      under('#3b3127', '#372d23');
      const cols = deco === DECO.RUBBLE ? ['#8a7a66', '#6e604f', '#a89880'] : ['#5a4a3a', '#6a5a4a', '#4a5a5a'];
      for (let i = 0; i < 6; i++) {
        g.fillStyle = cols[i % 3];
        const s = 8 + Math.floor(hashStreet(x, y, i + 40) * 10);
        g.fillRect(px + Math.floor(hashStreet(x, y, i + 50) * (T - s)), py + 4 + Math.floor(hashStreet(x, y, i + 60) * (T - s - 4)), s, s - 2);
      }
      if (deco === DECO.RUBBLE) {
        // 壊せるしるし：ひびの光
        g.strokeStyle = `rgba(255,214,236,${(0.45 + 0.25 * Math.sin(time * 3 + x)).toFixed(3)})`;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(px + T * 0.3, py + 6); g.lineTo(px + T * 0.5, py + T * 0.45); g.lineTo(px + T * 0.4, py + T * 0.6); g.lineTo(px + T * 0.65, py + T - 6);
        g.stroke();
      }
      return true;
    }
    default:
      break;
  }
  if (face && drawRichDistrictWall(g, T, x, y, terrain, time)) return true;   // 2026-11-29：街区ごとに作り込んだ壁（ui/districtWalls.js）
  if (!INDOOR.has(terrain)) return false;
  // 屋内の壁：クラブは黒い壁にネオン管、酒場は板張り、カジノは金の壁紙
  if (face) {
    const c = terrain === 'club' ? ['#34224a', '#281a3a'] : terrain === 'tavern' ? ['#4a3020', '#3a2418'] : ['#4a1a30', '#3a1426'];
    g.fillStyle = c[0];
    g.fillRect(px, py, T, T);
    g.fillStyle = c[1];
    g.fillRect(px, py + T - 6, T, 6);
    if (terrain === 'club' && hashStreet(x, y, 40) < 0.5) {
      g.globalAlpha = 0.7 + 0.3 * Math.sin(time * (2 + hashStreet(x, y, 42) * 3) + x);
      g.fillStyle = NEON[Math.floor(hashStreet(x, y, 41) * NEON.length)];
      g.fillRect(px + 4, py + 18, T - 8, 3);
      g.globalAlpha = 1;
    } else if (terrain === 'tavern') {
      g.fillStyle = '#2e1c12';
      for (let i = 1; i < 4; i++) g.fillRect(px + i * (T / 4), py, 2, T - 6);
      if (hashStreet(x, y, 43) < 0.15) { g.fillStyle = '#ffd36b'; g.globalAlpha = 0.7; g.fillRect(px + T / 2 - 4, py + 10, 8, 10); g.globalAlpha = 1; }
    } else if (terrain === 'casino') {
      g.fillStyle = 'rgba(255,211,107,0.3)';
      for (let i = 0; i < 3; i++) g.fillRect(px + 6 + i * 14, py + 6, 4, T - 16);
    }
  } else drawDistrictCeiling(g, T, x, y, terrain, false);
  return true;
}

/** 屋内の天井（見ていない所・壁の奥） */
export function drawDistrictCeiling(g, T, x, y, terrain, unseen) {
  if (isEast(terrain)) { drawEastCeiling(g, T, x, y, unseen); return; }
  if (isAcademy(terrain)) { drawAcademyCeiling(g, T, x, y, unseen, terrain); return; }
  const px = x * T;
  const py = y * T;
  const c = terrain === 'club' ? ['#0e0814', '#110a18'] : terrain === 'tavern' ? ['#2a1a10', '#2e1e13'] : ['#2a0a1a', '#2e0c1d'];
  g.fillStyle = (x + y) % 2 ? c[0] : c[1];
  g.fillRect(px, py, T, T);
  if (unseen) {
    g.fillStyle = 'rgba(4, 0, 10, 0.45)';
    g.fillRect(px, py, T, T);
  }
}

/** 床の上・キャラの下：スポットライト・賭けのイベントの印 */
export function drawDistrictUnder(g, exp, T, time) {
  const d = exp.district;
  if (!d) return;
  // スポットライト（クラブ）：光の輪。中に入ると見つかる
  for (const l of d.lights ?? []) {
    const cx = l.x * T;
    const cy = l.y * T;
    const r = l.r * T;
    g.save();
    g.globalCompositeOperation = 'lighter';
    const grad = g.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    grad.addColorStop(0, 'rgba(255,244,190,0.42)');
    grad.addColorStop(0.75, 'rgba(255,200,240,0.22)');
    grad.addColorStop(1, 'rgba(255,200,240,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255,240,180,0.55)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, r * 0.96, 0, Math.PI * 2);
    g.stroke();
  }
  // 賭けのイベントの印（見たことのあるマス）
  const map = exp.map;
  for (const gm of d.gambles ?? []) {
    if (gm.done) continue;
    const spot = gm.kind === 'show' ? gm.seat : gm;
    if (!spot || !map.explored?.[spot.y * map.w + spot.x]) continue;
    const cx = spot.x * T + T / 2;
    const cy = spot.y * T + T * 0.7;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3 + spot.x);
    const col = gm.kind === 'seal' ? '255,211,107' : gm.kind === 'show' ? '255,143,224' : gm.kind === 'bait' ? '255,230,120' : '184,168,255';
    g.strokeStyle = `rgba(${col},${(0.45 + 0.4 * pulse).toFixed(3)})`;
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(cx, cy, T * 0.46, T * 0.2, 0, 0, Math.PI * 2);
    g.stroke();
    if (gm.kind === 'seal') {
      // 宝箱
      g.fillStyle = '#8a5a24';
      g.fillRect(cx - 14, cy - 26, 28, 20);
      g.fillStyle = '#ffd36b';
      g.fillRect(cx - 14, cy - 26, 28, 5);
      g.fillRect(cx - 3, cy - 20, 6, 8);
      if (gm.progress > 0) {
        g.fillStyle = `rgba(255,211,107,${(0.3 + 0.3 * pulse).toFixed(3)})`;
        g.beginPath();
        g.arc(cx, cy - 16, 22 + gm.progress * 3, 0, Math.PI * 2);
        g.fill();
      }
    } else if (gm.kind === 'show') {
      // 見物のマス：ハートの座布団
      g.fillStyle = `rgba(255,143,224,${(0.5 + 0.3 * pulse).toFixed(3)})`;
      g.font = `bold ${Math.round(T * 0.5)}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♥', cx, cy - 8);
    }
  }
}

/** いちばん上（キャラのあと）：雨 */
export function drawDistrictOver(g, exp, T, camX, camY, lw, lh, time) {
  const d = exp.district;
  if (!d || d.terrain !== 'rain') return;
  g.save();
  g.strokeStyle = 'rgba(190,210,255,0.35)';
  g.lineWidth = 1.5;
  g.beginPath();
  const n = 140;
  for (let i = 0; i < n; i++) {
    const sx = (hashStreet(i, 1, 70) * (lw + 80) + time * 60) % (lw + 80) - 40;
    const sy = (hashStreet(i, 2, 71) * lh + time * (520 + hashStreet(i, 3, 72) * 200)) % (lh + 40) - 20;
    const x = camX + sx;
    const y = camY + sy;
    g.moveTo(x, y);
    g.lineTo(x - 5, y + 16);
  }
  g.stroke();
  g.fillStyle = 'rgba(40,50,90,0.12)';
  g.fillRect(camX, camY, lw, lh);
  g.restore();
}
