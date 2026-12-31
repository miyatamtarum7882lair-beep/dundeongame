// File: src/ui/street3d.js
// ステージ 3「淫魔の繁華街」の、外の街区（噴水の広場・雨の裏通り・スラム街）の作りこみ（2026-12-08）
//   前は、道が 2 色の市松だけ・屋上が暗い四角だけ・噴水が青い箱だった
//   道（真上から。dungeonView.tileSlot で、マスごとに覚えておく）：
//     車道：濡れた小舗石（石を 1 つずつ）・ネオンの映りこみ・マンホール（ハートの浮き彫り）・散らばったチラシと花びら
//     歩道：建物に面したマスは、四角い敷石の歩道。車道との境に縁石と、ときどき雨水の格子
//     広場：噴水を中心にした扇の石畳と、桃色の大理石の輪
//     スラム：ぬかるんだ土・わだち・石ころ・空き缶・板切れ・水たまり
//   屋上（真上から）：防水の屋根・ふちの手すり・室外機・給水塔・天窓（桃色の灯り）・換気の煙突・植木鉢
//   噴水（立体）：ハートの台座の 2 段の噴水。縁石・水面のさざ波・水の幕・しぶき・水中の桃色の灯り
//   提灯の綱（立体）：細い通りの上に、建物から建物へ渡した、ハートの提灯の綱（主人公の真上は薄く）
import { isEast, drawEastFloor, drawEastRoof, EAST_FURN } from './east3d.js';
import { cellBox } from './cellBox.js';
import { meltLayer } from './meltLayer.js';
import { isAcademy, ACADEMY_FURN } from './academy3d.js';
import { isLagoon, LAGOON_FURN } from './lagoon3d.js';
import { drawLagoonFloor } from './lagoon/floors.js';
import { drawLagoonRoof } from './lagoon/walls.js';
import { inMap } from '../dungeon/gridMath.js';
import { hashStreet } from './cellHash.js';
import { decoHeart, poly as fillPoly } from './drawKit.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { domainCovers } from './domain/cover.js';
import { drawAcademyFloor } from './academy/floors.js';
import { drawAcademyRoof } from './academy/walls.js';
import { dimPen } from './dimPen.js';
import { drawEastString, drawTreeStrings } from './east/strings.js';
import { ARCADE_FURN } from './arcade/props.js';
import { drawArcadeFloor } from './arcade/floor.js';
import { drawArcadeRoof } from './arcade/roofTop.js';
import { ROOFTOP_FURN } from './rooftop/props.js';
import { drawRooftopFloor } from './rooftop/floor.js';

const OUTDOOR = new Set(['plaza', 'rain', 'slum', 'arcade', 'rooftop']);
const NO_SPAN = new Set(['plaza', 'arcade', 'rooftop']);   // 綱と渡り廊下をかけない街区（アーケード通りは、ガラス屋根の下・屋上のネオンは、建物の上。2026-12-31）
// 家具（建物ではない壁）
const FURN = new Set([DECO.FOUNTAIN, DECO.STALL, DECO.COUNTER, DECO.SOFA, DECO.TTABLE, DECO.CTABLE, DECO.BARREL, DECO.SHACK_WALL, DECO.JUNK, DECO.RUBBLE, ...Object.keys(EAST_FURN).map(Number), ...Object.keys(ACADEMY_FURN).map(Number), ...Object.keys(LAGOON_FURN).map(Number), ...Object.keys(ARCADE_FURN).map(Number), ...Object.keys(ROOFTOP_FURN).map(Number)]);
// 東洋の町（2026-12-15）：提灯の綱を渡す街区（渡り廊下はかけない）
const EAST_SPANS = new Set(['onsen', 'apothecary', 'sakura']);
const ROADLIKE = new Set([DECO.NONE, DECO.ROAD, DECO.EAVES, DECO.PUDDLE]);

/** 建物の壁か（地図の外も建物） */
export function streetBuildingAt(map, x, y) {
  if (!inMap(map, x, y)) return true;
  const i = y * map.w + x;
  return map.tiles[i] === TILE.WALL && !FURN.has(map.deco[i]) && map.deco[i] !== DECO.HEDGE;   // 金網のフェンス（2026-12-10）は建物でない
}
const roadAt = (map, x, y) => inMap(map, x, y) && map.tiles[y * map.w + x] !== TILE.WALL && ROADLIKE.has(map.deco[y * map.w + x]);
/** 歩道（建物に、上下左右で面した道） */
const walkAt = (map, x, y) => roadAt(map, x, y) && (streetBuildingAt(map, x, y - 1) || streetBuildingAt(map, x, y + 1) || streetBuildingAt(map, x - 1, y) || streetBuildingAt(map, x + 1, y));

// ================= 道（真上から） =================

/** 外の街区の道。描いたら true（ほかの床・中の街区は false：いままでの絵） */
export function drawStreetTile(g, map, T, x, y, deco, terrain, info) {
  if (isEast(terrain)) return drawEastFloor(g, map, T, x, y, deco, terrain);   // 東洋の町（ui/east3d.js）
  if (isLagoon(terrain)) return drawLagoonFloor(g, map, T, x, y, deco, terrain);   // 花ひらく水の都（ui/lagoon3d.js）
  if (isAcademy(terrain)) return drawAcademyFloor(g, map, T, x, y, deco, terrain, info);   // サキュバス学園（ui/academy3d.js）
  if (terrain === 'club' && deco === DECO.CLUB) { drawClubTile(g, T, x * T, y * T, x, y); return true; }
  if (terrain === 'club' && deco === DECO.BOOTH) { drawVelvet(g, T, x * T, y * T, x, y); return true; }
  if (terrain === 'casino' && deco === DECO.CARPET) { drawCasinoCarpet(g, T, x * T, y * T, x, y); return true; }
  if (!OUTDOOR.has(terrain)) return false;
  const px = x * T;
  const py = y * T;
  if (terrain === 'rooftop' && drawRooftopFloor(g, map, T, x, y, deco)) return true;   // 屋上と渡り板（2026-12-31）
  if (terrain === 'arcade' && drawArcadeFloor(g, map, T, x, y, deco)) return true;   // 通りと店の中（2026-12-31）。裏道は、下の石畳
  const high = map.height?.[y * map.w + x] > 0;   // 台・橋の上：輪の石畳とマンホールは、地面だけ（2026-12-31）
  if (deco === DECO.PAVE && high) { drawSidewalk(g, map, T, px, py, x, y, false, terrain); return true; }
  if (deco === DECO.PAVE) { drawPlazaStone(g, T, px, py, x, y, info?.fountain ?? null); return true; }
  if (deco === DECO.LANE || deco === DECO.DEBRIS) { drawMud(g, T, px, py, x, y, deco === DECO.DEBRIS); return true; }
  if (deco === DECO.FOUNTAIN) { drawPlazaStone(g, T, px, py, x, y, info?.fountain ?? null); return true; }   // 噴水の下（噴水は、立体で）
  if (!ROADLIKE.has(deco)) return false;   // 水たまりの下も、まわりと同じ道（水は ui/realism/puddles.js。2026-12-31：前は黒い四角に、丸い水が乗っていた）
  const wet = terrain === 'rain';
  if (walkAt(map, x, y)) drawSidewalk(g, map, T, px, py, x, y, wet, terrain);
  else drawCobbles(g, T, px, py, x, y, wet, terrain, high);
  if (deco === DECO.EAVES) {
    // 軒下：上の建物の影。雨が当たらず、乾いている
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(px, py, T, T * 0.45);
    g.fillStyle = 'rgba(255,200,140,0.10)';
    g.fillRect(px, py + T * 0.45, T, 3);
  }
  return true;
}

const HOME_FLOOR = { arcade: DECO.ARCADE, rooftop: DECO.ROOFTOP, plaza: DECO.PAVE, rain: DECO.ROAD, slum: DECO.LANE, club: DECO.CLUB, tavern: DECO.TAVERN, casino: DECO.CARPET };
const NOT_UNDER = new Set([DECO.PUDDLE, DECO.EAVES, DECO.SLIME, DECO.DANCE, DECO.CSTAGE, DECO.DEBRIS]);
/**
 * 立体の置き物の下の床（2026-12-31）：まわりの床と同じ絵と、足もとのやわらかい影。
 *   前は、昔の平らな絵（屋台・卓・長椅子）が下に残っていて、立体の置き物のまわりから、はみ出して見えた
 *   plain(d)：道の絵が無い床（酒場の板など）を描く
 */
export function drawFurnGround(g, map, T, x, y, terrain, info, plain) {
  if (terrain === 'rooftop') { drawRooftopFloor(g, map, T, x, y, map.deco[y * map.w + x] === DECO.ROOFGAP ? DECO.ROOFGAP : DECO.ROOFTOP); return; }   // 屋上と、ビルの谷間（2026-12-31）：マスの形の影は付けない
  const votes = new Map();
  for (const [dx, dy, w] of [[0, 1, 3], [1, 0, 3], [-1, 0, 3], [0, -1, 2], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]]) {
    const k = (y + dy) * map.w + x + dx;
    if (!inMap(map, x + dx, y + dy) || map.tiles[k] !== TILE.FLOOR || map.height?.[k] || NOT_UNDER.has(map.deco[k])) continue;
    votes.set(map.deco[k], (votes.get(map.deco[k]) ?? 0) + w);
  }
  let best = HOME_FLOOR[terrain] ?? DECO.NONE, top = 0;
  for (const [d, n] of votes) if (n > top) { best = d; top = n; }
  if (!drawStreetTile(g, map, T, x, y, best, terrain, info)) plain(best);
  const cx = (x + 0.5) * T, cy = (y + 0.5) * T, gr = g.createRadialGradient(cx, cy, T * 0.2, cx, cy, T * 0.74);
  gr.addColorStop(0, 'rgba(6,2,12,0.62)'); gr.addColorStop(1, 'rgba(6,2,12,0)');
  g.fillStyle = gr;
  g.fillRect(x * T, y * T, T, T);
}

let mudFog = null;
/** 貧民街の、まだ見ていない地面（2026-12-31）：歩ける所と同じ土を、暗く。前は屋根の並ぶ街の絵で、土の路地のとなりで床が切れて見えた */
export function fogMud(g, x, y, w, h) {
  if (!mudFog) {
    const N = 8, T = 64, c = document.createElement('canvas');
    c.width = c.height = N * T;
    const cg = c.getContext('2d');
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) drawMud(cg, T, i * T, j * T, i, j, false);
    cg.fillStyle = 'rgba(14,8,20,0.62)';
    cg.fillRect(0, 0, N * T, N * T);
    mudFog = g.createPattern(c, 'repeat');
  }
  g.fillStyle = mudFog;
  g.fillRect(x, y, w, h);
}

/** 濡れた小舗石（車道）：石を 1 つずつ。行ごとにずらす */
function drawCobbles(g, T, px, py, x, y, wet, terrain, high = false) {
  const slum = terrain === 'slum';
  g.fillStyle = slum ? '#1e1a1c' : '#1a1424';   // 目地
  g.fillRect(px, py, T, T);
  const SH = 8;    // 石の高さ
  const SW = 11;   // 石の幅
  for (let r = 0; r < T / SH; r++) {
    const wy = y * (T / SH) + r;
    const off = (wy % 2) * (SW / 2);
    for (let cx = -SW; cx < T + SW; cx += SW) {
      const sx = px + cx + off;
      const k = hashStreet(x * 13 + Math.round((cx + off) / SW), wy, 71);
      const base = slum ? [58, 50, 52] : [52, 42, 70];
      const v = (k - 0.5) * 16;
      g.fillStyle = `rgb(${base[0] + v | 0},${base[1] + v | 0},${base[2] + v | 0})`;
      const x0 = Math.max(px, sx + 1); const x1 = Math.min(px + T, sx + SW - 1);
      if (x1 <= x0) continue;
      g.fillRect(x0, py + r * SH + 1, x1 - x0, SH - 2);
      // 石の上の、ぬれた照り
      g.fillStyle = wet ? 'rgba(200,190,255,0.10)' : 'rgba(255,230,250,0.05)';
      g.fillRect(x0, py + r * SH + 1, x1 - x0, 1);
    }
  }
  // ネオンの映りこみ（縦にのびる、にじんだ光）
  const h = hashStreet(x, y, 5);
  if (h < (wet ? 0.32 : 0.16)) {
    const col = hashStreet(x, y, 6) < 0.5 ? '255,95,210' : hashStreet(x, y, 7) < 0.5 ? '170,120,255' : '255,211,107';
    const cx = px + T * (0.25 + 0.5 * hashStreet(x, y, 8));
    const gr = g.createLinearGradient(0, py, 0, py + T);
    gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.5, `rgba(${col},${wet ? 0.26 : 0.16})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(cx - 5, py, 10, T);
    g.fillRect(cx - 2, py, 4, T);
  }
  // マンホール（ハートの浮き彫り）
  if (!high && hashStreet(x, y, 91) < 0.035) {
    const cx = px + T / 2; const cy = py + T / 2;
    g.fillStyle = '#121018'; g.beginPath(); g.arc(cx, cy, T * 0.34, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3a3448'; g.beginPath(); g.arc(cx, cy, T * 0.31, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2a2436'; g.lineWidth = 1.5;
    for (let k = 1; k < 3; k++) { g.beginPath(); g.arc(cx, cy, T * 0.31 * k / 3, 0, Math.PI * 2); g.stroke(); }
    decoHeart(g, cx, cy, 5, '#5a4a6e');
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(cx - 4, cy - 5, T * 0.2, Math.PI * 1.1, Math.PI * 1.6); g.lineTo(cx, cy); g.fill();
  }
  litter(g, T, px, py, x, y, wet);
}

/** 歩道：四角い敷石・建物と反対の辺に縁石・ときどき雨水の格子 */
function drawSidewalk(g, map, T, px, py, x, y, wet, terrain) {
  const slum = terrain === 'slum';
  g.fillStyle = slum ? '#2a2426' : '#2e2640';
  g.fillRect(px, py, T, T);
  const S = T / 2;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const k = hashStreet(x * 2 + i, y * 2 + j, 81);
    const b = slum ? [66, 58, 58] : [72, 62, 92];
    const v = (k - 0.5) * 14;
    g.fillStyle = `rgb(${b[0] + v | 0},${b[1] + v | 0},${b[2] + v | 0})`;
    g.fillRect(px + i * S + 1, py + j * S + 1, S - 2, S - 2);
    g.fillStyle = 'rgba(255,240,255,0.06)';
    g.fillRect(px + i * S + 1, py + j * S + 1, S - 2, 1);
    if (k < 0.12) { g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px + i * S + 4, py + j * S + 6); g.lineTo(px + i * S + S * 0.6, py + j * S + S * 0.5); g.lineTo(px + i * S + S - 5, py + j * S + S - 3); g.stroke(); }   // ひび
  }
  if (wet) { g.fillStyle = 'rgba(150,170,255,0.06)'; g.fillRect(px, py, T, T); }
  // 縁石：となりが車道（歩道でない道）の辺
  const curb = (dx, dy) => roadAt(map, x + dx, y + dy) && !walkAt(map, x + dx, y + dy);
  const C = 5;
  const curbCol = slum ? '#5a5250' : '#8a7ea0';
  g.fillStyle = curbCol;
  if (curb(0, 1)) { g.fillRect(px, py + T - C, T, C); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(px, py + T - 1, T, 1); g.fillStyle = curbCol; }
  if (curb(0, -1)) { g.fillRect(px, py, T, C); }
  if (curb(1, 0)) { g.fillRect(px + T - C, py, C, T); }
  if (curb(-1, 0)) { g.fillRect(px, py, C, T); }
  // 雨水の格子（縁石のそば）
  if ((curb(0, 1) || curb(0, -1)) && hashStreet(x, y, 93) < 0.12) {
    const gy = curb(0, 1) ? py + T - C - 9 : py + C + 1;
    g.fillStyle = '#0e0a14'; g.fillRect(px + T / 2 - 12, gy, 24, 8);
    g.fillStyle = '#4a4258'; for (let k = 0; k < 6; k++) g.fillRect(px + T / 2 - 11 + k * 4, gy + 1, 2, 6);
  }
  litter(g, T, px, py, x, y, wet);
}

/** 散らばったチラシ・花びら・吸い殻（ほどほどに） */
function litter(g, T, px, py, x, y, wet) {
  const h = hashStreet(x, y, 101);
  if (h < 0.07) {
    // 店のチラシ（桃色・ハート）
    const cx = px + T * (0.2 + 0.6 * hashStreet(x, y, 102)); const cy = py + T * (0.2 + 0.6 * hashStreet(x, y, 103));
    g.save(); g.translate(cx, cy); g.rotate((hashStreet(x, y, 104) - 0.5) * 1.6);
    g.fillStyle = wet ? '#c87aa8' : '#ffb0d8'; g.fillRect(-6, -8, 12, 16);
    decoHeart(g, 0, -2, 3, '#ff3d9a');
    g.fillStyle = 'rgba(80,20,60,0.6)'; g.fillRect(-4, 4, 8, 1); g.fillRect(-4, 6, 6, 1);
    g.restore();
  } else if (h < 0.17) {
    for (let k = 0; k < 3; k++) {
      g.fillStyle = k % 2 ? 'rgba(255,170,210,0.75)' : 'rgba(255,120,180,0.65)';
      g.beginPath(); g.ellipse(px + T * hashStreet(x, y, 110 + k), py + T * hashStreet(x, y, 120 + k), 3, 1.8, hashStreet(x, y, 130 + k) * 3, 0, Math.PI * 2); g.fill();
    }
  }
}

/** 広場：噴水を中心にした扇の石畳と、桃色の大理石の輪 */
function drawPlazaStone(g, T, px, py, x, y, f) {
  g.fillStyle = '#2c2440';
  g.fillRect(px, py, T, T);
  const cx = f ? (f.x + 0.5) * T : px + T / 2;
  const cy = f ? (f.y + 0.5) * T : py + T / 2;
  // マスの中を、小さな升に分けて、升ごとに「中心からの距離の輪」と「角度」で石を決める
  const N = 8;
  const cell = T / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const wx = px + (i + 0.5) * cell; const wy = py + (j + 0.5) * cell;
    const dx = wx - cx; const dy = wy - cy;
    const d = Math.hypot(dx, dy);
    const ring = Math.floor(d / (T * 0.34));
    const per = Math.max(6, Math.round((2 * Math.PI * d) / (T * 0.42)));
    const seg = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * per);
    const k = hashStreet(ring, seg, 141);
    let r = 62 + (k - 0.5) * 16; let gg = 52 + (k - 0.5) * 14; let b = 86 + (k - 0.5) * 16;
    g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`;
    g.fillRect(px + i * cell, py + j * cell, cell + 0.5, cell + 0.5);
  }
  // 目地（輪の線と、放射の線）：升の色の境目を、少し暗く
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.strokeStyle = 'rgba(20,10,30,0.45)'; g.lineWidth = 1;
  const d0 = Math.hypot(px + T / 2 - cx, py + T / 2 - cy);
  const r0 = Math.max(0, Math.floor((d0 - T) / (T * 0.34)));
  for (let ring = r0; ring < r0 + 6; ring++) { g.beginPath(); g.arc(cx, cy, ring * T * 0.34, 0, Math.PI * 2); g.stroke(); }
  // 桃色の大理石の輪（噴水のまわりと、少し外）：なめらかな弧で
  if (f) {
    for (const [rr, w, col] of [[3.25, 0.36, 'rgba(176,96,146,0.95)'], [3.25, 0.06, 'rgba(255,214,236,0.5)'], [6.0, 0.16, 'rgba(150,86,130,0.9)']]) {
      g.strokeStyle = col; g.lineWidth = w * T;
      g.beginPath(); g.arc(cx, cy, rr * T, 0, Math.PI * 2); g.stroke();
    }
  }
  g.restore();
  // ところどころ、ハートの象嵌（輪の上）
  if (f && hashStreet(x, y, 151) < 0.08) decoHeart(g, px + T / 2, py + T / 2, 5, 'rgba(255,140,200,0.35)');
  g.fillStyle = 'rgba(255,230,250,0.04)';
  g.fillRect(px, py, T, T);
}

/** スラム：ぬかるんだ土・わだち・石ころ・空き缶・板切れ・水たまり */
function drawMud(g, T, px, py, x, y, debris) {
  g.fillStyle = (x + y) % 2 ? '#3a3026' : '#362c23';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 14; k++) {
    g.fillStyle = hashStreet(x * 7 + k, y, 161) < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(120,100,80,0.12)';
    g.fillRect(px + Math.floor(hashStreet(k, x, 162 + y) * (T - 4)), py + Math.floor(hashStreet(y, k, 163 + x) * (T - 3)), 4, 3);
  }
  // わだち（2 本）
  g.fillStyle = 'rgba(20,14,10,0.3)';
  const vert = (x + y * 3) % 2 === 0;
  if (vert) { g.fillRect(px + T * 0.28, py, 4, T); g.fillRect(px + T * 0.66, py, 4, T); }
  else { g.fillRect(px, py + T * 0.3, T, 4); g.fillRect(px, py + T * 0.68, T, 4); }
  // 水たまり（動かない。濁った水に、桃色の灯りが映る）
  if (hashStreet(x, y, 171) < 0.14) {
    const cx = px + T * (0.3 + 0.4 * hashStreet(x, y, 172)); const cy = py + T * (0.35 + 0.3 * hashStreet(x, y, 173));
    g.fillStyle = 'rgba(30,24,40,0.85)'; g.beginPath(); g.ellipse(cx, cy, T * 0.26, T * 0.13, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,111,174,0.22)'; g.beginPath(); g.ellipse(cx - 3, cy - 1, T * 0.12, T * 0.04, 0, 0, Math.PI * 2); g.fill();
  }
  // 石ころ・空き缶・板切れ
  for (let k = 0; k < 4; k++) { g.fillStyle = '#5a4e40'; g.fillRect(px + Math.floor(hashStreet(x, y, 180 + k) * (T - 6)), py + Math.floor(hashStreet(x, y, 190 + k) * (T - 6)), 4, 3); }
  if (hashStreet(x, y, 201) < 0.1) { g.fillStyle = '#8a8a9a'; g.save(); g.translate(px + T * 0.6, py + T * 0.4); g.rotate(hashStreet(x, y, 202) * 3); g.fillRect(-3, -5, 6, 10); g.fillStyle = '#ff6fae'; g.fillRect(-3, -2, 6, 3); g.restore(); }
  if (debris || hashStreet(x, y, 211) < 0.08) {
    g.fillStyle = '#6a5038';
    g.save(); g.translate(px + T * (0.3 + 0.4 * hashStreet(x, y, 212)), py + T * (0.3 + 0.4 * hashStreet(x, y, 213))); g.rotate(hashStreet(x, y, 214) * 3);
    g.fillRect(-14, -3, 28, 6); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(-14, 1, 28, 2);
    g.restore();
  }
  if (debris) for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#6a5a48' : '#7a6a56'; g.fillRect(px + Math.floor(hashStreet(x, y, i + 220) * (T - 8)), py + Math.floor(hashStreet(x, y, i + 230) * (T - 8)), 7, 5); }
}

/** 地下のクラブの床：黒い鏡のようなタイル（2 マスで 1 枚）・ネオンの映りこみ・グラスの跡 */
function drawClubTile(g, T, px, py, x, y) {
  g.fillStyle = '#1a1230';   // 2026-12-24：床を明るい紫に（前は、ほとんど黒で、照明の色を当てても見えなかった）
  g.fillRect(px, py, T, T);
  const S = T / 2;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const k = hashStreet(x * 2 + i, y * 2 + j, 401);
    g.fillStyle = k < 0.5 ? '#3a2a56' : '#443064';
    g.fillRect(px + i * S + 1, py + j * S + 1, S - 2, S - 2);
    // つや（斜めの光）
    g.fillStyle = 'rgba(255,255,255,0.04)';
    g.beginPath(); g.moveTo(px + i * S + 1, py + j * S + S - 1); g.lineTo(px + i * S + S * 0.45, py + j * S + 1); g.lineTo(px + i * S + S * 0.6, py + j * S + 1); g.lineTo(px + i * S + 1 + S * 0.15, py + j * S + S - 1); g.closePath(); g.fill();
  }
  // 床に映るネオン（桃色・紫の、にじんだ縦の帯）
  if (hashStreet(x, y, 411) < 0.3) {
    const col = hashStreet(x, y, 412) < 0.5 ? '255,95,210' : '150,110,255';
    const cx = px + T * (0.2 + 0.6 * hashStreet(x, y, 413));
    const gr = g.createLinearGradient(0, py, 0, py + T);
    gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.5, `rgba(${col},0.18)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(cx - 6, py, 12, T);
  }
  // こぼれたグラスの輪・紙吹雪
  if (hashStreet(x, y, 421) < 0.08) { g.strokeStyle = 'rgba(255,150,210,0.25)'; g.lineWidth = 1.5; g.beginPath(); g.arc(px + T * 0.6, py + T * 0.4, 6, 0, Math.PI * 2); g.stroke(); }
  for (let k = 0; k < 2; k++) if (hashStreet(x, y, 430 + k) < 0.25) { g.fillStyle = ['#ff5fd2', '#ffd36b', '#b46bff'][k % 3]; g.fillRect(px + T * hashStreet(x, y, 440 + k), py + T * hashStreet(x, y, 450 + k), 3, 2); }
}
/** カジノの絨毯：深紅の地に、金の唐草の格子（2 マスで 1 つの模様）・トランプの印（ハートが多め）・落ちたチップ */
function drawCasinoCarpet(g, T, px, py, x, y) {
  g.fillStyle = '#4e0e2a';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 18; k++) { g.fillStyle = hashStreet(x * 3 + k, y, 501) < 0.5 ? 'rgba(0,0,0,0.1)' : 'rgba(255,160,200,0.04)'; g.fillRect(px + Math.floor(hashStreet(k, x, 502 + y) * (T - 3)), py + Math.floor(hashStreet(y, k, 503 + x) * (T - 2)), 3, 2); }
  // 金の唐草の格子（ななめの格子。マスの四すみで、となりとつながる）
  g.strokeStyle = 'rgba(217,164,65,0.45)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(px, py + T / 2); g.lineTo(px + T / 2, py); g.lineTo(px + T, py + T / 2); g.lineTo(px + T / 2, py + T); g.closePath(); g.stroke();
  g.strokeStyle = 'rgba(217,164,65,0.22)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(px + 8, py + T / 2); g.lineTo(px + T / 2, py + 8); g.lineTo(px + T - 8, py + T / 2); g.lineTo(px + T / 2, py + T - 8); g.closePath(); g.stroke();
  // 唐草の渦（菱の 4 つの頂点）
  g.fillStyle = 'rgba(217,164,65,0.4)';
  for (const [ax, ay] of [[px + T / 2, py], [px, py + T / 2], [px + T, py + T / 2], [px + T / 2, py + T]]) { g.beginPath(); g.arc(ax, ay, 3, 0, Math.PI * 2); g.fill(); }
  // まん中の印：ハート（多め）・ダイヤ・スペード・クラブ
  const cx = px + T / 2; const cy = py + T / 2;
  const m = (x * 5 + y * 3) % 6;
  if (m <= 2) decoHeart(g, cx, cy, 6, 'rgba(255,111,174,0.55)');
  else if (m === 3) { g.fillStyle = 'rgba(255,211,107,0.5)'; g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 5, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 5, cy); g.closePath(); g.fill(); }
  else if (m === 4) { g.fillStyle = 'rgba(20,0,10,0.55)'; g.beginPath(); g.moveTo(cx, cy - 7); g.bezierCurveTo(cx + 9, cy - 1, cx + 5, cy + 6, cx, cy + 2); g.bezierCurveTo(cx - 5, cy + 6, cx - 9, cy - 1, cx, cy - 7); g.fill(); g.fillRect(cx - 1, cy + 1, 2, 6); }
  else { g.fillStyle = 'rgba(20,0,10,0.55)'; for (const [ox, oy] of [[0, -3], [-3.5, 1.5], [3.5, 1.5]]) { g.beginPath(); g.arc(cx + ox, cy + oy, 3, 0, Math.PI * 2); g.fill(); } g.fillRect(cx - 1, cy + 1, 2, 6); }
  // 落ちたチップ
  if (hashStreet(x, y, 511) < 0.06) {
    const qx = px + T * (0.2 + 0.6 * hashStreet(x, y, 512)); const qy = py + T * (0.2 + 0.6 * hashStreet(x, y, 513));
    const c = ['#ff3d7f', '#ffd36b', '#ffffff', '#8a6aff'][Math.floor(hashStreet(x, y, 514) * 4)];
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(qx + 1, qy + 2, 6, 4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = c; g.beginPath(); g.ellipse(qx, qy, 6, 4, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)'; g.setLineDash([2, 2]); g.lineWidth = 1; g.beginPath(); g.ellipse(qx, qy, 4.5, 3, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  }
}
/** ソファの席の床：深い葡萄色のビロード（毛足）と、金のふち */
function drawVelvet(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#3a1232' : '#36102e';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 16; k++) { g.fillStyle = hashStreet(x * 3 + k, y, 461) < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,140,200,0.05)'; g.fillRect(px + Math.floor(hashStreet(k, x, 462 + y) * (T - 3)), py + Math.floor(hashStreet(y, k, 463 + x) * (T - 2)), 3, 2); }
  if ((x + y) % 2 === 0) decoHeart(g, px + T / 2, py + T / 2, 4, 'rgba(255,120,200,0.14)');
}

// ================= 屋上（真上から） =================

/**
 * 屋上の 1 マス。map があれば、ふちの手すり（となりが建物でない辺）
 *   bare：真上から描いた立体の置き物（室外機・煙突・給水塔・鉢など）を描かない。遠近の画面では、屋根に貼った絵に見え、手前の暗がりに輪だけが大きく浮くため（2026-12-31）。天窓は平らなので残す
 */
export function drawRoofTile(g, T, x, y, unseen, time, map, bare = false) {
  if (map?.terrain === 'arcade') { drawArcadeRoof(g, T, x, y, unseen, map); return; }   // アーケード通りの店の屋根（2026-12-31）
  if (map && isEast(map.terrain)) { drawEastRoof(g, T, x, y, unseen, time, map); return; }   // 瓦の屋根（ui/east3d.js）
  if (map && isLagoon(map.terrain)) { drawLagoonRoof(g, T, x, y, unseen, map.terrain); return; }   // 水の都の家・温室・水殿（ui/lagoon/walls.js）
  if (map && isAcademy(map.terrain)) { drawAcademyRoof(g, T, x, y, unseen, time, map); return; }   // 校舎の屋上（ui/academy3d.js）
  const px = x * T;
  const py = y * T;
  // 防水の屋根（大きな板の継ぎ目）
  g.fillStyle = (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? '#1c1526' : '#1f1829';
  g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,255,255,0.025)';
  for (let k = 0; k < 6; k++) g.fillRect(px + Math.floor(hashStreet(x, y, 240 + k) * (T - 6)), py + Math.floor(hashStreet(x, y, 250 + k) * (T - 4)), 6, 3);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  if (x % 2 === 0) g.fillRect(px, py, 1, T);
  if (y % 2 === 0) g.fillRect(px, py, T, 1);
  // ふちの手すり（壁の上の縁）
  if (map) {
    const open = (dx, dy) => !streetBuildingAt(map, x + dx, y + dy);
    g.fillStyle = '#3a2d52';
    if (open(0, -1)) g.fillRect(px, py, T, 4);
    if (open(0, 1)) g.fillRect(px, py + T - 4, T, 4);
    if (open(-1, 0)) g.fillRect(px, py, 4, T);
    if (open(1, 0)) g.fillRect(px + T - 4, py, 4, T);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    if (open(0, -1)) g.fillRect(px, py + 4, T, 2);
    if (open(-1, 0)) g.fillRect(px + 4, py, 2, T);
  }
  const r = hashStreet(x, y, 50);
  const cx = px + T / 2; const cy = py + T / 2;
  if (bare && (r < 0.25 || r >= 0.31)) {
    // 置き物なし
  } else if (r < 0.1) {
    // 屋上の看板（ネオンの文字の枠。ゆらぐ）
    const cols = ['#ff5fd2', '#b46bff', '#ff8fe0', '#7f9cff', '#ffd36b'];
    const c = cols[Math.floor(hashStreet(x, y, 51) * cols.length)];
    g.fillStyle = '#120c1a'; g.fillRect(px + 8, py + 18, T - 16, 14);
    g.globalAlpha = (unseen ? 0.35 : 0.8) * (0.75 + 0.25 * Math.sin(time * 2 + y));
    g.strokeStyle = c; g.lineWidth = 2; g.strokeRect(px + 9, py + 19, T - 18, 12);
    decoHeart(g, cx, py + 25, 3.5, c);
    g.globalAlpha = 1;
  } else if (r < 0.19) {
    // 室外機（ファンの格子）
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(px + 14, py + 20, 30, 24);
    g.fillStyle = '#4a4458'; g.fillRect(px + 12, py + 16, 30, 24);
    g.fillStyle = '#2a2436'; g.beginPath(); g.arc(px + 27, py + 28, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#6a6478'; g.lineWidth = 1;
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4 + 0.3; g.beginPath(); g.moveTo(px + 27 - Math.cos(a) * 8, py + 28 - Math.sin(a) * 8); g.lineTo(px + 27 + Math.cos(a) * 8, py + 28 + Math.sin(a) * 8); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(px + 12, py + 16, 30, 2);
  } else if (r < 0.25) {
    // 給水塔（丸い木の樽と、脚の影）
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(cx + 5, cy + 6, 18, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5a3e2a'; g.beginPath(); g.arc(cx, cy, 16, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#3a2618'; g.lineWidth = 1.5;
    for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(cx, cy, 16 * k / 4, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = '#2a1a10'; g.beginPath(); g.moveTo(cx, cy - 18); g.lineTo(cx + 6, cy - 6); g.lineTo(cx - 6, cy - 6); g.closePath(); g.fill();
  } else if (r < 0.31) {
    // 天窓（下の店の桃色の灯り）
    g.fillStyle = '#2a2036'; g.fillRect(px + 12, py + 14, T - 24, T - 28);
    const gr = g.createLinearGradient(px, py + 14, px, py + T - 14);
    gr.addColorStop(0, unseen ? 'rgba(255,140,200,0.25)' : 'rgba(255,150,210,0.6)'); gr.addColorStop(1, unseen ? 'rgba(200,100,200,0.15)' : 'rgba(200,110,220,0.4)');
    g.fillStyle = gr; g.fillRect(px + 15, py + 17, T - 30, T - 34);
    g.fillStyle = '#2a2036'; g.fillRect(cx - 1, py + 17, 2, T - 34); g.fillRect(px + 15, cy - 1, T - 30, 2);
  } else if (r < 0.37) {
    // 換気の煙突（2 本）
    for (const [ox, oy] of [[-10, -6], [8, 6]]) {
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(cx + ox + 3, cy + oy + 4, 7, 5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#6a6070'; g.beginPath(); g.arc(cx + ox, cy + oy, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1a1420'; g.beginPath(); g.arc(cx + ox, cy + oy, 3.5, 0, Math.PI * 2); g.fill();
    }
  } else if (r < 0.41) {
    // 植木鉢と、小さな花（屋上の庭）
    for (let k = 0; k < 3; k++) {
      const ox = px + 12 + k * 16; const oy = py + 20 + (k % 2) * 14;
      g.fillStyle = '#7a4a3a'; g.fillRect(ox, oy, 10, 10);
      g.fillStyle = '#3a6a3a'; g.beginPath(); g.arc(ox + 5, oy + 3, 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = k % 2 ? '#ff6fae' : '#ffd0e6'; g.beginPath(); g.arc(ox + 5, oy + 2, 2.4, 0, Math.PI * 2); g.fill();
    }
  }
  if (unseen) { g.fillStyle = 'rgba(4, 0, 10, 0.45)'; g.fillRect(px, py, T, T); }
}

// ================= 噴水（立体） =================

/** 噴水：まん中（fx, fy）の、半径 fr マスの。x0, y0：まん中のマスの左上（カメラからの、ワールドの量） */
export function drawFountainPersp(g, P, x0, y0, T, fr, time, { alpha = 1, dim = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  const R = (fr + 0.45) * T;
  const RIM = 10;
  const RIM_H = 24;
  const WATER = 15;
  // カメラから見える側の半分（2026-12-31：前は、いつも真南の半分だけを描いていて、横から見ると、縁の片側が欠けていた）
  const face = Math.atan2(P.ty + P.D - cy, P.tx - cx), S0 = face - Math.PI / 2, S1 = face + Math.PI / 2, N1 = S1 + Math.PI;
  const ring = (r, h, a0 = 0, a1 = Math.PI * 2, n = 40) => {
    const pts = [];
    for (let k = 0; k <= n; k++) { const a = a0 + ((a1 - a0) * k) / n; pts.push(P.ground(cx + Math.cos(a) * r, cy + Math.sin(a) * r, h)); }
    return pts;
  };
  const poly = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };
  const band = (r0, h0, r1, h1, a0, a1, fill, n = 24) => poly([...ring(r0, h0, a0, a1, n), ...ring(r1, h1, a0, a1, n).reverse()], fill);
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g = dimPen(g);
  // 足もとの影
  poly(ring(R + 6, 0), 'rgba(0,0,0,0.28)');
  // 内側の奥の壁（水面から縁の上まで）
  band(R - RIM, WATER, R - RIM, RIM_H, S1, N1, '#5a4a6e');
  // 縁石の上面（ぜんぶ）
  band(R, RIM_H, R - RIM, RIM_H, 0, Math.PI * 2, '#b8a8c8', 40);
  // 水面：桃色の灯りのにじむ、深い水
  poly(ring(R - RIM, WATER), '#3a1e4e');
  {
    const c = P.ground(cx, cy, WATER);
    const e = P.ground(cx + R - RIM, cy, WATER);
    const rx = Math.abs(e.x - c.x);
    const gr = g.createRadialGradient(c.x, c.y, 2, c.x, c.y, rx);
    gr.addColorStop(0, 'rgba(255,120,200,0.55)'); gr.addColorStop(0.6, 'rgba(200,90,200,0.25)'); gr.addColorStop(1, 'rgba(120,60,160,0)');
    g.save();
    g.beginPath(); ring(R - RIM, WATER).forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.clip();
    g.fillStyle = gr; g.fillRect(c.x - rx, c.y - rx, rx * 2, rx * 2);
    // さざ波（輪が広がる）
    g.strokeStyle = 'rgba(255,220,240,0.35)'; g.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      const u = (time * 0.35 + k / 3) % 1;
      const pts = ring(T * 0.9 + u * (R - RIM - T * 0.9), WATER, 0, Math.PI * 2, 32);
      g.globalAlpha = alpha * (1 - u) * 0.8;
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
    }
    g.globalAlpha = alpha;
    // 水に沈んだ、ハートの灯り（底で光る）
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.4;
      const q = P.ground(cx + Math.cos(a) * (R - RIM - 14), cy + Math.sin(a) * (R - RIM - 14), WATER);
      const tw = 0.6 + 0.4 * Math.sin(time * 2 + k);
      decoHeart(g, q.x, q.y, 3.2 * q.s, `rgba(255,170,220,${(0.5 * tw).toFixed(3)})`);
    }
    g.restore();
  }
  // 台座の柱と、下の大きな受け皿（水の幕が落ちる）
  const col = (r, h0, h1, a, b) => { band(r, h0, r, h1, S0, S1, b); poly(ring(r, h1), a); };
  // 落ちる水の幕：縦の筋が、上から下へ、だんだん速く流れ続ける（1.1 秒で 1 周）。落ちた所には、白い泡の輪
  const curtain = (r0, h0, r1, h1, n, a) => {
    poly([...ring(r0, h0, S0, S1, 20), ...ring(r1, h1, S0, S1, 20).reverse()], `rgba(222,214,255,${(a * 0.4).toFixed(3)})`);
    const at = (an, t) => P.ground(cx + Math.cos(an) * (r0 + (r1 - r0) * t), cy + Math.sin(an) * (r0 + (r1 - r0) * t), h0 + (h1 - h0) * t);
    g.lineCap = 'round';
    for (let k = 0; k < n; k++) {
      const an = S0 + ((k + 0.2 + 0.6 * hashStreet(k, n, 64)) / n) * Math.PI;
      for (let j = 0; j < 2; j++) {
        const u = (time / 1.1 + hashStreet(k, n, 61) + j / 2) % 1, t0 = u * (0.5 + 0.5 * u), p0 = at(an, t0), p1 = at(an, Math.min(1, t0 + 0.28 + 0.3 * hashStreet(k, j, 65)));
        g.strokeStyle = `rgba(255,250,255,${(a * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (0.3 + 0.6 * hashStreet(k, j, 62))).toFixed(3)})`;
        g.lineWidth = (1 + 1.5 * hashStreet(k, j, 66)) * p0.s;
        g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
      }
    }
    g.lineCap = 'butt';
    for (let k = 0; k < n; k++) {
      const an = S0 + ((k + 0.5) / n) * Math.PI, r = r1 + 2.5 * Math.sin(time * 2.6 + k * 2.1), q = P.ground(cx + Math.cos(an) * r, cy + Math.sin(an) * r, h1 + 0.5);
      g.fillStyle = `rgba(255,255,255,${(a * (0.55 + 0.3 * Math.sin(time * 3.1 + k * 1.7))).toFixed(3)})`;
      g.beginPath(); g.ellipse(q.x, q.y, (3.4 + 2.4 * hashStreet(k, n, 63)) * q.s, (1.3 + 0.8 * hashStreet(n, k, 63)) * q.s, 0, 0, Math.PI * 2); g.fill();
    }
  };
  col(T * 0.32, WATER, 44, '#d8c8e0', '#9a8aae');
  // 下の受け皿：外へ広がる皿の側面（手前の半分）と、皿の中の水
  const B1 = T * 1.15;
  band(T * 0.45, 40, B1, 52, S0, S1, '#a898bc');
  poly(ring(B1, 52), '#c8b8d8');
  poly(ring(B1 - 5, 52), '#6a3a7a');
  poly(ring(B1 - 8, 52.5), 'rgba(255,150,210,0.35)');
  curtain(B1 + 1, 51, B1 + 8, WATER, 46, 0.62);   // 下の受け皿から
  // 上の柱と、小さな受け皿
  col(T * 0.18, 52, 80, '#e0d0e8', '#a898bc');
  const B2 = T * 0.55;
  band(T * 0.22, 76, B2, 86, S0, S1, '#b0a0c4');
  poly(ring(B2, 86), '#d8c8e0');
  poly(ring(B2 - 4, 86.5), '#7a4a8a');
  curtain(B2 + 1, 85, B2 + 5, 53, 26, 0.5);   // 上の受け皿から
  // てっぺんの、桃色の大理石のハート
  {
    const p = P.ground(cx, cy, 104);
    const s = 13 * p.s;
    decoHeart(g, p.x, p.y + s * 0.2, s, '#ff8fc0');
    decoHeart(g, p.x - s * 0.25, p.y - s * 0.05, s * 0.35, 'rgba(255,235,245,0.7)');
    g.strokeStyle = '#c84a8a'; g.lineWidth = Math.max(1, 1.2 * p.s);
    g.beginPath(); g.moveTo(p.x, p.y + s * 1.1); g.lineTo(p.x, P.ground(cx, cy, 86).y); g.stroke();
  }
  // しぶき：ハートの上から、上の皿・下の皿へ落ちる水の粒
  for (let k = 0; k < 22; k++) {
    const a = (k / 22) * Math.PI * 2;
    const u = (time * 0.9 + (k * 0.618) % 1) % 1;
    const far = k % 2 ? B2 - 4 : B1 - 8;
    const h0 = 112; const h1 = k % 2 ? 87 : 53;
    const r = far * u;
    const h = h0 + 26 * Math.sin(Math.PI * u * 0.9) - (h0 - h1) * u * u;
    const q = P.ground(cx + Math.cos(a) * r, cy + Math.sin(a) * r, h);
    g.fillStyle = k % 3 === 0 ? 'rgba(255,180,220,0.85)' : 'rgba(235,240,255,0.8)';
    g.fillRect(q.x - 1.2 * q.s, q.y - 1.2 * q.s, 2.4 * q.s, 2.4 * q.s);
  }
  // 手前の縁（外の側面と、縁の上面の手前の半分）：水の手前のふちを隠す
  band(R, 0, R, RIM_H, S0, S1, '#8a7aa2', 32);
  band(R, RIM_H, R - RIM, RIM_H, S0, S1, '#c0b0d0', 32);
  // 縁の上の、ハートの飾り（等間隔）
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const q = P.ground(cx + Math.cos(a) * (R - RIM / 2), cy + Math.sin(a) * (R - RIM / 2), RIM_H + 0.5);
    decoHeart(g, q.x, q.y, 2.6 * q.s, 'rgba(255,111,174,0.75)');
  }
  g.restore();
}

// ================= 提灯の綱（立体） =================

const spanCache = new WeakMap();
/**
 * 細い通りの上に渡す綱（2026-12-08）。{ v: [{x, y0, y1}], h: [{y, x0, x1}] }：v は南北に渡す（東西の通りの上）・h は東西に渡す
 *   両はしが建物の壁で、間が 2〜5 マスの道。だいたい 5 マスに 1 本
 */
export function streetSpans(map, terrain) {
  let s = spanCache.get(map);
  if (s) return s;
  s = { v: [], h: [], byRow: new Map() };
  if ((OUTDOOR.has(terrain) && !NO_SPAN.has(terrain)) || EAST_SPANS.has(terrain)) {
    const roofed = EAST_SPANS.has(terrain) ? (i) => map.deco[i] === DECO.PLANK || map.deco[i] === DECO.TATAMI || Boolean(map.height?.[i]) : () => false;   // 東洋の町：店の板の間・座敷・台と橋のあるマスには、綱を渡さない（2026-12-31）
    const floorAt = (x, y) => inMap(map, x, y) && map.tiles[y * map.w + x] !== TILE.WALL && !roofed(y * map.w + x);
    // 2026-12-31：場所は、階ごとに変える（前は、座標だけで決めていて、どの階でも同じ所に渡っていた）。始まりのすぐ手前には渡さない（はじめの姿が隠れる）
    const r0 = map.rooms?.[0] ?? { x: 1, y: 1 }, sd = (r0.x * 31 + r0.y * 17 + (map.stairs?.x ?? 0) * 7 + (map.stairs?.y ?? 0) * 13) % 997;
    const st = map.start, atStart = (xa, xb, ya, yb) => Boolean(st) && xb >= st.x - 4 && xa <= st.x + 4 && yb >= st.y && ya <= st.y + 5;
    // 貧民街は、小屋の壁にも、電線とひもを掛ける（渡り廊下は、建物にだけ）
    const shackAt = (x, y) => terrain === 'slum' && inMap(map, x, y) && map.deco[y * map.w + x] === DECO.SHACK_WALL;
    const holds = (x, y) => streetBuildingAt(map, x, y) || shackAt(x, y);
    for (let x = 1; x < map.w - 1; x++) for (let y = 1; y < map.h - 1; y++) {
      if (!holds(x, y - 1) || !floorAt(x, y)) continue;
      let y1 = y;
      while (floorAt(x, y1 + 1)) y1++;
      const len = y1 - y + 1;
      if (len >= 2 && len <= 5 && holds(x, y1 + 1) && hashStreet(x + sd, y, 301) < 0.2 && !atStart(x, x, y, y1) && !s.v.some((q) => Math.abs(q.y0 - y) < 3 && Math.abs(q.x - x) < 4)) s.v.push({ x, y0: y, y1, shack: shackAt(x, y - 1) || shackAt(x, y1 + 1) });
      y = y1;
    }
    for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
      if (!holds(x - 1, y) || !floorAt(x, y)) continue;
      let x1 = x;
      while (floorAt(x1 + 1, y)) x1++;
      const len = x1 - x + 1;
      if (len >= 2 && len <= 5 && holds(x1 + 1, y) && hashStreet(x + sd, y, 311) < 0.2 && !atStart(x, x1, y, y) && !s.h.some((q) => Math.abs(q.x0 - x) < 3 && Math.abs(q.y - y) < 4)) s.h.push({ y, x0: x, x1, shack: shackAt(x - 1, y) || shackAt(x1 + 1, y) });
      x = x1;
    }
    for (const q of s.v) { const r = q.y1; if (!s.byRow.has(r)) s.byRow.set(r, []); s.byRow.get(r).push({ kind: 'v', ...q }); }
    for (const q of s.h) { if (!s.byRow.has(q.y)) s.byRow.set(q.y, []); s.byRow.get(q.y).push({ kind: 'h', ...q }); }
  }
  spanCache.set(map, s);
  return s;
}

const BULB = ['#ff6fb5', '#fff0c8', '#c89bff', '#ff9fd0'];
const CLOTH = ['#d8c8d4', '#c884a4', '#8a96c4', '#e4d8b8', '#a0b8a8'];   // 洗濯物
const SHACK_H = 64 * 1.35;   // 小屋の高さ（ui/district3d.js の FURN）
/** その行に下がる綱を描く（行のキャラのあと）。hero：主人公のマス（真上は薄く） */
export function drawSpansRow(g, map, terrain, row, T, P, camX, camY, time, hero, WH) {
  const s = streetSpans(map, terrain);
  if (terrain === 'sakura') drawTreeStrings(g, map, row, { terrain, T, P, camX, camY, time, hero });   // 桜から桜へ、ぼんぼりの綱（2026-12-31。ui/east/strings.js）
  const list = s.byRow.get(row);
  if (!list) return;
  const SAG = 14;
  for (const q of list) {
    const H = q.shack ? SHACK_H + 40 : Math.min(WH * 0.92, 118);
    if (!map.explored[q.kind === 'v' ? q.y0 * map.w + q.x : q.y * map.w + q.x0]) continue;
    if (q.kind === 'v' ? domainCovers(map, q.x, q.y0) || domainCovers(map, q.x, q.y1) : domainCovers(map, q.x0, q.y) || domainCovers(map, q.x1, q.y)) continue;   // 女の子の蜜室の上には、綱を渡さない
    let a, b;
    if (q.kind === 'v') { a = { x: (q.x + 0.5) * T, y: q.y0 * T }; b = { x: (q.x + 0.5) * T, y: (q.y1 + 1) * T }; }
    else { a = { x: q.x0 * T, y: (q.y + 0.5) * T }; b = { x: (q.x1 + 1) * T, y: (q.y + 0.5) * T }; }
    const under = hero && (q.kind === 'v' ? Math.abs(hero.x - q.x) <= 1 && hero.y >= q.y0 - 1 && hero.y <= q.y1 + 0.5 : Math.abs(hero.y - q.y) <= 1.2 && hero.x >= q.x0 - 1 && hero.x <= q.x1 + 1);
    const vis = map.visible[q.kind === 'v' ? q.y0 * map.w + q.x : q.y * map.w + q.x0];
    if (isEast(terrain)) { drawEastString(g, map, q.kind === 'v' ? { ...q, y: q.y1 } : q, { terrain, T, P, camX, camY, time, hero, vis: vis ? 1 : 0.6 }); continue; }   // 東洋の町は、紙の提灯の綱（2026-12-31。ui/east/strings.js）
    // 2026-12-10：ところどころ、綱でなく屋根つきの渡り廊下（建物と建物をつなぐ空中の橋。窓が桃色に灯る）
    if (!isEast(terrain) && !q.shack && hashStreet(q.x ?? q.x0, q.y ?? q.y0, 321) < (terrain === 'slum' ? 0.3 : 0.45)) {
      // 2026-12-24：下をくぐる主人公・女の子の所だけ溶ける（ui/meltLayer.js。前は、渡り廊下ごと 0.3 に薄くしていて、足もとが隠れていた）
      const v = q.kind === 'v';
      const box = cellBox(P, v ? q.x : (q.x0 + q.x1) / 2, v ? (q.y0 + q.y1) / 2 : q.y, T, camX, camY, { mx: v ? 0.3 : (q.x1 - q.x0) / 2 + 0.3, back: v ? (q.y1 - q.y0) / 2 + 0.3 : 0.3, front: v ? (q.y1 - q.y0) / 2 + 0.3 : 0.3, h1: WH * 1.1 });
      meltLayer(g, box, row + 1, vis ? 1 : 0.55, (c, al) => {
        c.save();
        c.globalAlpha *= al;
        if (v) skyBridge(c, P, (q.x + 0.18) * T - camX, q.y0 * T - camY, (q.x + 0.82) * T - camX, (q.y1 + 1) * T - camY, WH, time, false, terrain, q.x + q.y0);
        else skyBridge(c, P, q.x0 * T - camX, (q.y + 0.2) * T - camY, (q.x1 + 1) * T - camX, (q.y + 0.8) * T - camY, WH, time, true, terrain, q.x0 + q.y);
        c.restore();
      });
      continue;
    }
    g.save();
    g.globalAlpha = (under ? 0.35 : 1) * (vis ? 1 : 0.5);
    const N = 16;
    const pt = (t) => P.ground(a.x + (b.x - a.x) * t - camX, a.y + (b.y - a.y) * t - camY, H - SAG * 4 * t * (1 - t));
    if (q.shack) for (const e of [a, b]) {   // 小屋の屋根に立てた、綱の棒
      const p0 = P.ground(e.x - camX, e.y - camY, SHACK_H - 6), p1 = P.ground(e.x - camX, e.y - camY, H + 3);
      g.strokeStyle = '#3a2c22'; g.lineWidth = Math.max(1.5, 3 * p1.s);
      g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
    }
    // 綱
    g.strokeStyle = 'rgba(30,16,36,0.9)';
    g.lineWidth = Math.max(1, 1.2 * pt(0.5).s);
    g.beginPath();
    for (let k = 0; k <= N; k++) { const p = pt(k / N); if (k) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); }
    g.stroke();
    // 提灯・電球（ハートの形の提灯と、丸い電球を交互に）
    const n = Math.max(3, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / (T * 0.45)));
    for (let k = 1; k < n; k++) {
      const p = pt(k / n);
      if (q.shack && k % 4 !== 2) {   // 貧民街の洗濯物：すそが、ゆっくりゆれる
        const w = (5 + 2.5 * hashStreet(k, q.x ?? q.x0, 331)) * p.s, h = (13 + 7 * hashStreet(k, q.y ?? q.y0, 332)) * p.s, sw = Math.sin(time * 1.25 + k * 1.1 + (q.x ?? q.y)) * 2.6 * p.s;
        fillPoly(g, [{ x: p.x - w, y: p.y }, { x: p.x + w, y: p.y }, { x: p.x + w + sw, y: p.y + h }, { x: p.x - w + sw, y: p.y + h }], CLOTH[Math.floor(hashStreet(k, (q.x ?? q.x0) + (q.y ?? q.y0), 333) * CLOTH.length)]);
        fillPoly(g, [{ x: p.x + w * 0.35, y: p.y }, { x: p.x + w, y: p.y }, { x: p.x + w + sw, y: p.y + h }, { x: p.x + w * 0.35 + sw, y: p.y + h }], 'rgba(20,10,30,0.22)');
        g.fillStyle = '#e8d8b0'; for (const o of [-0.7, 0.55]) g.fillRect(p.x + w * o, p.y - 1.5 * p.s, 1.6 * p.s, 4 * p.s);
        continue;
      }
      const c = BULB[(k + (q.x ?? q.x0) + (q.y0 ?? q.y)) % BULB.length];
      const tw = 0.75 + 0.25 * Math.sin(time * 2.4 + k * 1.7 + (q.x ?? q.y));
      g.globalCompositeOperation = 'lighter';
      const gr = g.createRadialGradient(p.x, p.y + 5 * p.s, 0, p.x, p.y + 5 * p.s, 14 * p.s);
      gr.addColorStop(0, c + '66'); gr.addColorStop(1, c + '00');
      g.fillStyle = gr;
      g.globalAlpha = (under ? 0.35 : 1) * (vis ? 1 : 0.5) * tw;
      g.fillRect(p.x - 14 * p.s, p.y + 5 * p.s - 14 * p.s, 28 * p.s, 28 * p.s);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = (under ? 0.35 : 1) * (vis ? 1 : 0.5);
      g.strokeStyle = 'rgba(30,16,36,0.9)'; g.lineWidth = Math.max(1, p.s);
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y + 3 * p.s); g.stroke();
      if (k % 2) decoHeart(g, p.x, p.y + 7 * p.s, 4.2 * p.s, c);
      else { g.fillStyle = c; g.beginPath(); g.arc(p.x, p.y + 6 * p.s, 3 * p.s, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(p.x - 1.2 * p.s, p.y + 4.5 * p.s, 1.4 * p.s, 1.4 * p.s);
    }
    g.restore();
  }
}

/** 渡り廊下：x0..x1, y0..y1（カメラの座標）。ew：東西にのびる（手前の長い面が見える） */
function skyBridge(g, P, x0, y0, x1, y1, WH, time, ew, terrain, seed) {
  const zb = WH * 0.5, zt = WH * 0.8, zr = WH * 0.9;
  const slum = terrain === 'slum';
  const wall = slum ? '#4a3a30' : '#2a2034';
  const wallSide = slum ? '#3a2c24' : '#1e1628';
  const roof = slum ? '#5a5060' : '#3a2d52';
  const quad = (a, b, c, d, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill(); };
  const G = (x, y, z) => P.ground(x, y, z);
  // 底（手前のふちの下側の厚み）
  quad(G(x0, y1, zb), G(x1, y1, zb), G(x1, y1, zb - 6), G(x0, y1, zb - 6), '#120a18');
  // 横の面（カメラ側だけ）
  const sideFace = (x) => {
    quad(G(x, y0, zt), G(x, y1, zt), G(x, y1, zb), G(x, y0, zb), wallSide);
    if (!ew) windows(x, true);
  };
  const windows = (fixed, alongY) => {
    const L = alongY ? y1 - y0 : x1 - x0;
    const n = Math.max(2, Math.round(L / 30));
    for (let k = 0; k < n; k++) {
      const u0 = (k + 0.22) / n, u1 = (k + 0.78) / n;
      const lit = 0.6 + 0.4 * Math.sin(time * 1.3 + k * 2.1 + seed);
      const col = (k + seed) % 3 === 0 ? `rgba(200,160,255,${(0.55 * lit).toFixed(3)})` : `rgba(255,120,190,${(0.65 * lit).toFixed(3)})`;
      const z0 = zb + (zt - zb) * 0.3, z1 = zb + (zt - zb) * 0.8;
      const p = (u, z) => alongY ? G(fixed, y0 + (y1 - y0) * u, z) : G(x0 + (x1 - x0) * u, fixed, z);
      quad(p(u0, z1), p(u1, z1), p(u1, z0), p(u0, z0), col);
      if ((k + seed) % 4 === 1) { const c = p((u0 + u1) / 2, (z0 + z1) / 2); g.fillStyle = '#2a1430'; g.beginPath(); g.ellipse(c.x, c.y + 1 * c.s, 2.2 * c.s, 4 * c.s, 0, 0, Math.PI * 2); g.fill(); }   // 窓の中の人影
    }
  };
  if (P.tx < x0) sideFace(x0);
  if (P.tx > x1) sideFace(x1);
  // 手前の面
  quad(G(x0, y1, zt), G(x1, y1, zt), G(x1, y1, zb), G(x0, y1, zb), wall);
  if (ew) windows(y1, false);
  g.fillStyle = slum ? 'rgba(255,200,150,0.25)' : 'rgba(255,111,181,0.8)';   // 床の線（ネオン）
  { const a = G(x0, y1, zb + 2), b = G(x1, y1, zb + 2); g.fillRect(a.x, a.y - 1.2 * a.s, b.x - a.x, 1.6 * a.s); }
  // 屋根（ゆるい切り妻：棟は中央）
  if (ew) {
    const ym = (y0 + y1) / 2;
    quad(G(x0 - 3, y0 - 2, zt), G(x1 + 3, y0 - 2, zt), G(x1 + 3, ym, zr), G(x0 - 3, ym, zr), roof);
    quad(G(x0 - 3, ym, zr), G(x1 + 3, ym, zr), G(x1 + 3, y1 + 3, zt), G(x0 - 3, y1 + 3, zt), slum ? '#6a6070' : '#4a3a66');
  } else {
    const xm = (x0 + x1) / 2;
    quad(G(x0 - 3, y0, zt), G(xm, y0, zr), G(xm, y1, zr), G(x0 - 3, y1, zt), roof);
    quad(G(xm, y0, zr), G(x1 + 3, y0, zt), G(x1 + 3, y1, zt), G(xm, y1, zr), slum ? '#6a6070' : '#4a3a66');
    quad(G(x0 - 3, y1, zt), G(xm, y1, zr), G(x1 + 3, y1, zt), G(x0 - 3, y1, zt), roof);
  }
  // 屋根の板の継ぎ目と、棟の照り（雨の街は、ぬれて光る）
  {
    const L = ew ? x1 - x0 : y1 - y0, n = Math.max(2, Math.round(L / 20)), seam = (a, b, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); };
    const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      if (ew) { const x = x0 + (x1 - x0) * u; seam(G(x, ym, zr), G(x, y1 + 3, zt), 'rgba(0,0,0,0.3)', 1.2); seam(G(x, y0 - 2, zt), G(x, ym, zr), 'rgba(0,0,0,0.3)', 1.2); }
      else { const y = y0 + (y1 - y0) * u; seam(G(xm, y, zr), G(x1 + 3, y, zt), 'rgba(0,0,0,0.3)', 1.2); seam(G(xm, y, zr), G(x0 - 3, y, zt), 'rgba(0,0,0,0.3)', 1.2); }
    }
    const a = ew ? G(x0 - 3, ym, zr) : G(xm, y0, zr), b = ew ? G(x1 + 3, ym, zr) : G(xm, y1, zr);
    seam(a, b, terrain === 'rain' ? 'rgba(206,214,255,0.55)' : 'rgba(255,230,250,0.28)', Math.max(1, 1.6 * b.s));
  }
  // ふちのハートの小さなネオン（真ん中）
  if (!slum) {
    const c = ew ? G((x0 + x1) / 2, y1 + 3, zt + 4) : G((x0 + x1) / 2, y1, zr + 6);
    const tw = 0.7 + 0.3 * Math.sin(time * 2 + seed);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha *= tw;
    decoHeart(g, c.x, c.y, 5 * c.s, '#ff6fb5');
    g.globalCompositeOperation = 'source-over';
  }
}
