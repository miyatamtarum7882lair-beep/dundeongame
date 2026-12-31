// File: src/ui/brothel3d.js
// 最後のステージ「淫魔城」（2026-12-05：大娼館からリワーク）を、遠近の見下ろしで描く（2026-12-02。ui/perspective.js・dungeonView.drawPersp）。
//   壁：黒紫の石積み・桃色の垂れ幕（ハートの紋章）・ステンドグラスの細い窓・金の線の腰帯。上面は暗い紫。ところどころ桃色の灯り
//   鏡張りの壁：壁の手前の面に、金の枠の鏡がはまる（光の筋がゆっくり流れる）。大きな姿見は、壁より背が高く、上にハート
//   寝室の扉（閉じている）：立った両開きの扉（奥ほど小さい）。黒紫の木に、黒い鉄の帯
import { RISE } from './dungeon3d.js';
import { winSky } from './atmosphere.js';   // 窓の外の空は、その階の時刻（2026-12-24）
import { glSceneActive, glSceneFlush } from './glScene.js';
import { tileHash } from './mapRealism.js';
import { canMake } from '../core/util.js';
import { artCache } from './drawKit.js';
import { drawGapScreen } from './gapScreen.js';
import { GAP_BASE_H } from './gapBase.js';
import { drawHedgeBox } from './relief/hedge.js';
import { ROOM_WALLS, BARE, NO_DADO, stoneCourses, dado, leafLayer } from './brothelWalls.js';
import { torchAt } from './stone/walls.js';
import { nearHearth } from '../dungeon/hearths.js';
import { mirrorGlass } from './realism/mirrorRoom.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { drawWallPersp } from './stone/persp.js';
import { drawWallGL } from './stone/gpu.js';

const cached = artCache();

/** 生け垣の上面（2026-12-06：紫の石ではなく、こんもりした葉） */
function hedgeCap(T) {
  return cached(`bHedgeCap:${T}`, T, T, (g) => {
    g.fillStyle = '#122c16';   // 2026-12-31：芝より暗く（同じ明るさだと、上を歩けそうに見える）
    g.fillRect(0, 0, T, T);
    leafLayer(g, T, T, 1, 70, ['#163419', '#1c4020', '#102613'], 4, 3321);
    leafLayer(g, T, T, 2, 36, ['#2f5c2c', '#396831', '#255326'], 4, 3322);
    for (let k = 0; k < 2; k++) {
      g.fillStyle = k ? '#b98fa5' : '#b04370';
      g.beginPath(); g.arc(8 + tileHash(k, 1, 3323) * (T - 16), 8 + tileHash(k, 2, 3324) * (T - 16), 3, 0, Math.PI * 2); g.fill();
    }
  });
}

/**
 * 蔦の格子（2026-12-06：城門前の生け垣のすき間）。壁と同じ高さの、木の格子に蔦が這ったついたて。
 *   葉のすき間（透明）から、向こうが見える。上のふちは、葉がこぼれて不ぞろい
 */
const IVY_H = 152;
function ivyScreen(T, v) {
  return cached(`bIvy:${T}:${v}`, T, IVY_H, (g) => {
    const H = IVY_H;
    // 木の格子（ななめに交差）
    g.strokeStyle = '#4a3020';
    g.lineWidth = 2;
    for (let d = -H; d < T + H; d += 14) {
      g.beginPath(); g.moveTo(d, 6); g.lineTo(d + H, H + 6); g.stroke();
      g.beginPath(); g.moveTo(d + H, 6); g.lineTo(d, H + 6); g.stroke();
    }
    g.strokeStyle = 'rgba(255,220,180,0.18)';
    g.lineWidth = 1;
    for (let d = -H; d < T + H; d += 14) { g.beginPath(); g.moveTo(d + 1, 6); g.lineTo(d + H + 1, H + 6); g.stroke(); }
    // 両はしの柱と、上の横木
    g.fillStyle = '#3a2418';
    g.fillRect(0, 4, 3, H); g.fillRect(T - 3, 4, 3, H);
    g.fillRect(0, 8, T, 3);
    // 這う蔦（つる）
    g.strokeStyle = '#2a4a22';
    g.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      let x = tileHash(k, v, 3331) * T;
      g.moveTo(x, H);
      for (let y = H; y > 0; y -= 8) { x += (tileHash(k, y, 3332 + v) - 0.5) * 8; g.lineTo(Math.max(1, Math.min(T - 1, x)), y); }
      g.stroke();
    }
    // 葉のかたまり：下ほど密に、上ほどまばら（すき間から奥が見える）
    for (let k = 0; k < 150; k++) {
      const ly = Math.pow(tileHash(v, k, 3334), 0.75) * H;
      const lx = tileHash(k, v, 3335) * T;
      if (tileHash(Math.floor(lx / 9), Math.floor(ly / 9), 3336 + v) < 0.42) continue;   // 穴（ここは透ける）
      g.fillStyle = ['#1d4a22', '#2f6a34', '#3e8a40', '#4f9a4a'][k % 4];
      g.beginPath(); g.ellipse(lx, ly, 3 + tileHash(k, 1, 3337) * 2.5, 2.2, tileHash(k, 2, 3338) * Math.PI, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 3; k++) {   // ばら
      const rx = 5 + tileHash(k, v, 3339) * (T - 10);
      const ry = 16 + tileHash(v, k, 3340) * (H - 40);
      g.fillStyle = k === 1 ? '#ffd6ec' : '#ff5f9e';
      g.beginPath(); g.arc(rx, ry, 3, 0, Math.PI * 2); g.fill();
    }
    // 下は、根もとの暗さ
    const gr = g.createLinearGradient(0, H, 0, H - 40);
    gr.addColorStop(0, 'rgba(0,12,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = gr;
    g.fillRect(0, 0, T, H);
    g.globalCompositeOperation = 'source-over';
  });
}

/** 蔦の格子 1 マス（城門前の生け垣のすき間。2026-12-06）：マスのまん中に立つ、透けるついたて。2026-12-29：足もとは、胸の高さの生け垣（前は土の床のままで、抜け道に見えた） */
export function drawIvyScreenPersp(g, map, x, y, T, P, cam, { alpha = 1, screenAlpha = alpha, dim = false, WH = 184 } = {}) {
  if (!canMake()) return;
  const v = Math.floor(tileHash(x, y, 33) * 4), base = GAP_BASE_H.gate, k = dim ? 0.5 : 1;
  const x0 = x * T - cam.x, y0 = y * T - cam.y;
  const open = (dx, dy) => map.tileAt(x + dx, y + dy) !== TILE.WALL, low = (dx, dy) => (open(dx, dy) ? 0 : null);
  drawHedgeBox(g, P, x0, y0, T, x, y, { kind: 'rose', H: base, base: { w: low(-1, 0), e: low(1, 0), s: map.decoAt?.(x, y + 1) === DECO.HEDGE ? null : 0 }, alpha, tint: [k, k, k] });   // s：手前の壁が溶けても、面が抜けないように
  drawGapScreen(g, P, ivyScreen(T, v), { x0, y0, T, H: WH, base: base - 4, ew: open(0, -1) || open(0, 1), alpha: screenAlpha, k });
}

/** 吹き抜けの下の部屋の壁の絵（2026-12-06。ui/dungeonView.castleVoidPersp）：部屋の種類の壁（tall 段ぶんの高さの 1 枚） */
export function castleFaceImg(T, v, style, tall = 2) { return canMake() ? roomWall(T, v, style, tall) : null; }

/**
 * 部屋ごとの壁（2026-12-05。ui/castleView.castleWallStyle）：style ごとの手前の面。stone・banner はいつもの石積み
 *   velvet 寝室の垂れ布・curtain 嬌声の寝所（布の向こうの影）・tile 浴場のタイル・gold 宝物庫・cell 地下牢（鉄の輪と鎖）
 *   board 教室（黒板）・glass 礼拝堂（大きなステンドグラス）・flesh 肉の壁・womb 胎内の膜・tank 搾りの間（桃色の液のタンク）
 */
function roomWall(T, v, style, tall = 1, bare = false) {
  const st = ROOM_WALLS[style] ? style : 'stone', H = RISE * tall;
  return cached(`bWall:${st}:${T}:${tall}:${v}${bare ? 'b' : ''}${st === 'window' ? `:${winSky.id}` : ''}`, T, H, (g) => {
    if (!BARE.has(st)) stoneCourses(g, T, H, v);
    if (!NO_DADO.has(st)) dado(g, T, H);
    ROOM_WALLS[st]({ g, T, H, v, style: st, bare });
  });
}
/** 壁の面に飾り（鏡・燭台）が掛かるマスの、下地の種類：窓・黒板・棚の絵の上に、重ねて掛けない（2026-12-31） */
const PLAIN = { window: 'stone', glass: 'stone', board: 'stone', gold: 'stone', banner: 'stone' };
const capOf = (T, style) => (style === 'flesh' || style === 'womb' ? fleshCap(T) : style === 'hedge' ? hedgeCap(T) : capTop(T));   // 生け垣の上は、葉（2026-12-06）
/** 通り口のアーチの上の壁の絵（2026-12-31。ui/view/archWall.js）：となりの壁と同じ種類の、飾りの無い面と、上面 */
export const castleArchArt = (T, v, style, tall) => (canMake() ? { img: roomWall(T, v, PLAIN[style] ?? style, tall, true), cap: capOf(T, style) } : null);
/** 肉の壁の上面（2026-12-05） */
function fleshCap(T) {
  return cached(`bCapFlesh:${T}`, T, T, (g) => {
    g.fillStyle = '#5a1428';
    g.fillRect(0, 0, T, T);
    for (let i = 0; i < 30; i++) {
      g.fillStyle = tileHash(i, 1, 3501) < 0.5 ? 'rgba(30,0,10,0.3)' : 'rgba(255,150,190,0.12)';
      g.fillRect(Math.floor(tileHash(i, 2, 3502) * T), Math.floor(tileHash(i, 3, 3503) * T), 3, 3);
    }
  });
}

function capTop(T) {
  return cached(`bCap:${T}`, T, T, (g) => {
    g.fillStyle = '#1e1226';
    g.fillRect(0, 0, T, T);
    for (let i = 0; i < 50; i++) {
      g.fillStyle = tileHash(i, 1, 1901) < 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(220,170,255,0.05)';
      g.fillRect(Math.floor(tileHash(i, 2, 1902) * T), Math.floor(tileHash(i, 3, 1903) * T), 2, 2);
    }
  });
}

/** 壁 1 マス（鏡も） */
export function drawBrothelWallPersp(g, map, x, y, T, P, cam, { time = 0, alpha = 1, dim = false, WH = 120, grand = false, style = 'stone', reflect = null, trim = null, topAt = null } = {}) {
  if (!canMake()) return;
  const v = Math.floor(tileHash(x, y, 31) * 6);
  const mirror = map.decoAt?.(x, y) === DECO.MIRROR, hung = mirror || torchAt(map, x, y) || nearHearth(map, x, y);
  // 2026-12-04：GPU が使えれば、壁は GPU にためる（ui/glScene.js）。鏡は 2D のまま（ためた壁を貼ってから、上に）
  const opts = { time, alpha, dim, WH, trim, topAt, torch: style !== 'hedge', whole: true, faceImg: roomWall(T, v, hung ? PLAIN[style] ?? style : style, Math.max(1, Math.round(WH / RISE)), hung), capImg: capOf(T, style) };   // 部屋ごとの壁（2026-12-05）
  if (!(glSceneActive() && drawWallGL(map, x, y, T, P, cam, opts))) drawWallPersp(g, map, x, y, T, P, cam, opts);
  if (!mirror) return;
  // 鏡（2026-12-05 から）：床に向いた面に、金の枠。大きな姿見は、壁より背が高い。2026-12-31：東と西の面にも（前は、技がはね返るのに見えなかった）
  const x0 = x * T - cam.x, x1 = x0 + T, yN = y * T - cam.y, yF = yN + T + 0.5;
  const open = (dx, dy) => map.tileAt(x + dx, y + dy) !== TILE.WALL;
  const top = grand ? WH * 1.35 : WH * 0.86, bot = grand ? 2 : WH * 0.18;
  const faces = [];
  if (open(-1, 0) && P.tx < x0) faces.push((u, h) => P.ground(x0 - 0.5, yN + u, h));
  if (open(1, 0) && P.tx > x1) faces.push((u, h) => P.ground(x1 + 0.5, yF - 0.5 - u, h));
  if (open(0, 1)) faces.push((u, h) => P.ground(x0 + u, yF, h));
  if (!faces.length) return;
  glSceneFlush(g);
  faces.forEach((at, k) => {
    const south = k === faces.length - 1 && open(0, 1);
    drawMirrorFace(g, at, { T, top, bot, x, y, time, alpha, dim, grand: grand && south, reflect: south ? reflect : null, side: !south, tx: P.tx - (x0 + T / 2) });
  });
}

/** 鏡 1 枚：at(u, h) は、鏡の掛かる面の点（u：面の左からの長さ・h：高さ） */
function drawMirrorFace(g, at, { T, top, bot, x, y, time, alpha, dim, grand, reflect, side, tx }) {
  const quad = (l, r, hT, hB) => [at(l, hT), at(r, hT), at(r, hB), at(l, hB)];
  const path = (q) => { g.beginPath(); g.moveTo(q[0].x, q[0].y); for (let i = 1; i < 4; i++) g.lineTo(q[i].x, q[i].y); g.closePath(); };
  const outer = quad(6, T - 6, top, bot), inner = quad(10, T - 10, top - 4, bot + 4);
  if (outer.some((q) => q.z != null && q.z <= 1)) return;
  const s0 = outer[0].s;
  g.save();
  if (alpha < 1) g.globalAlpha *= alpha;
  g.fillStyle = 'rgba(8,0,12,0.4)';   // 壁に落ちる、枠の影
  path(outer.map((q) => ({ x: q.x + 3 * s0, y: q.y + 4 * s0 })));
  g.fill();
  const frame = g.createLinearGradient(0, Math.min(outer[0].y, outer[1].y), 0, Math.max(outer[2].y, outer[3].y));
  frame.addColorStop(0, '#ffe6a0'); frame.addColorStop(0.3, '#d9a441'); frame.addColorStop(1, '#8a5f1e');
  g.fillStyle = frame;
  path(outer);
  g.fill();
  g.save();
  path(inner);
  g.clip();
  mirrorGlass(g, at, { T, l: 10, r: T - 10, top: top - 4, bot: bot + 4, x, y, tx, side });   // 映った部屋（ui/realism/mirrorRoom.js）
  g.restore();
  if (reflect && !dim) reflect(g, inner);   // 2026-12-18：前に立つキャラが映る（ui/realism/mirrors.reflectMirrorUnits）
  // 光の筋（ゆっくり流れる）
  const k = ((time * 0.16 + tileHash(x, y, 3)) % 1.8) - 0.4;
  g.save();
  path(inner);
  g.clip();
  g.fillStyle = 'rgba(255,240,255,0.2)';
  const lx = 10 + k * (T - 20) * 1.4;   // 鏡の面の上の位置（前は、鏡を囲む四角のはばから決めていて、画面の端の鏡ほど、ずれていた。2026-12-27）
  path([at(lx, top - 4), at(lx + 9, top - 4), at(lx - 11, bot + 4), at(lx - 20, bot + 4)]);
  g.fill();
  g.restore();
  g.strokeStyle = 'rgba(255,240,255,0.35)';   // ガラスのふちの、面取りの光
  g.lineWidth = Math.max(0.6, s0);
  path(inner);
  g.stroke();
  if (grand) {
    const hx = (outer[0].x + outer[1].x) / 2;
    const hy = Math.min(outer[0].y, outer[1].y);
    g.fillStyle = '#ff4f9a';
    g.fillRect(hx - 6 * s0, hy - 10 * s0, 5 * s0, 5 * s0);
    g.fillRect(hx + 1 * s0, hy - 10 * s0, 5 * s0, 5 * s0);
    g.fillRect(hx - 4 * s0, hy - 5 * s0, 8 * s0, 4 * s0);
  }
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.5)'; path(outer); g.fill(); }
  g.restore();
}

/** 寝室の扉（閉じている）：立った両開きの扉。2026-12-05：淫魔城の、黒紫の木に黒い鉄の飾り（上がとがったアーチ） */
function doorSprite(T) {
  return cached(`bDoor2:${T}`, T, 96, (g) => {
    g.fillStyle = '#2a0818';
    g.fillRect(2, 0, T - 4, 96);
    g.fillStyle = '#c9a24a';
    g.fillRect(2, 0, T - 4, 4);
    for (const dx of [6, T / 2 + 1]) {
      const gr = g.createLinearGradient(dx, 0, dx + T / 2 - 7, 0);
      gr.addColorStop(0, '#5a2a5e');
      gr.addColorStop(1, '#3a1a40');
      g.fillStyle = gr;
      g.fillRect(dx, 6, T / 2 - 7, 88);
      g.fillStyle = '#16101a';   // 黒い鉄の帯
      g.fillRect(dx, 24, T / 2 - 7, 3);
      g.fillRect(dx, 70, T / 2 - 7, 3);
      g.fillStyle = '#ff8fc0';
      g.fillRect(dx + 4, 12, T / 2 - 15, 2);
      g.strokeStyle = 'rgba(255,143,192,0.35)';
      g.lineWidth = 1;
      g.strokeRect(dx + 4, 20, T / 2 - 15, 30);
      g.strokeRect(dx + 4, 56, T / 2 - 15, 30);
    }
    g.fillStyle = '#ffd36b';
    g.fillRect(T / 2 - 6, 50, 3, 8);
    g.fillRect(T / 2 + 3, 50, 3, 8);
    // 扉の上のハート
    g.fillStyle = '#ff4f9a';
    g.fillRect(T / 2 - 5, 1, 4, 3); g.fillRect(T / 2 + 1, 1, 4, 3);
  });
}
/** 扉は、壁と同じ、正面の面（前は、カメラを向いた四角の絵で、画面の端では、かたむいて見える壁とのあいだに、すき間ができていた。2026-12-27） */
//   ew：東西にのびる板（南を向く）か、南北にのびる板か（2026-12-31：東と西の壁の扉が、通路と平行に立っていた）
export function drawRoomDoorPersp(g, x, y, T, P, cam, { alpha = 1, dim = false, ew = true } = {}) {
  drawGapScreen(g, P, doorSprite(T), { x0: x * T - cam.x, y0: y * T - cam.y, T, H: 130, ew, alpha, k: dim ? 0.5 : 1 });
}
