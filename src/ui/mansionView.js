// File: src/ui/mansionView.js
// ステージ 4「夢見の屋敷」の床と壁（2026-12-01。data/mansionRooms.js・dungeon/mansionRooms.js）。dungeonView から呼ぶ
//   部屋ごとに床の色と模様が変わる（玄関ホールの赤絨毯・客室の薔薇色・大食堂の大理石の市松・大浴場のタイル・研究室の石・書庫の板・庭園の芝・社の石畳）
//   廊下は寄せ木。壁は、壁紙（深い葡萄色に、細い縦縞）と腰板
import { MANSION_ROOMS, MANSION_CORRIDOR } from '../data/mansionRooms.js';
import { getSpriteSheet, isMirrored, frameAt } from './spriteSheet.js';
import { drawShrineFloor } from './shrine3d.js';
import { drawLibraryFloor, drawDeskFlat } from './library3d.js';
import { drawBathFloor } from './bath3d.js';
import { drawChapelFloor } from './chapel3d.js';
import { drawGardenFloor } from './garden3d.js';
import { drawGreenhouseFloor } from './greenhouse3d.js';
import { drawBallroomFloor } from './ballroom3d.js';
import { drawMusicFloor } from './music3d.js';
import { drawDiningFloor } from './dining3d.js';
import { drawKitchenFloor } from './kitchen3d.js';
import { drawLaundryFloor } from './laundry3d.js';
import { drawLabFloor } from './lab3d.js';
import { drawClockFloor } from './clock3d.js';
import { drawPortraitFloor } from './portrait3d.js';
import { drawDormFloor } from './dorm3d.js';
import { drawPunishFloor } from './punish3d.js';
import { drawManorFloor } from './manor3d.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { hashRoom } from './cellHash.js';
import { persp } from './perspective.js';
import { TILE, DECO } from '../dungeon/tiles.js';

const STAIRS = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];

/** 床（部屋の種類ごと）と、床の置き物 */
//   sprites（2026-12-02。遠近）：false なら、立つ置き物（鳥居・椅子）を床に描かない（立てた絵で、別に描く）
export function drawMansionFloor(view, g, map, exp, x, y, stairs, time, sprites = true) {
  const T = view.B.tile.size;
  const px = x * T;
  const py = y * T;
  const i = y * map.w + x;
  const k = exp.mansion?.kindMap?.[i] ?? 0;
  const room = k ? MANSION_ROOMS[k - 1] : null;
  const deco = map.deco[i];
  // 2026-12-03：その部屋をまるごと広げた階（theme）では、通路も、その部屋の床（入った瞬間に、どの階か分かる）
  const rid = room?.id ?? (!sprites && exp.mansion?.theme ? exp.mansion.theme : null);
  if (rid === 'shrine' && !sprites) drawShrineFloor(g, exp, map, x, y, T, stairs);   // 狐の社（中庭。2026-12-03）：苔の芝・参道・花
  else if (rid === 'library' && !sprites) { drawLibraryFloor(g, exp, map, x, y, T, stairs); return; }   // 書庫（2026-12-03）：網代の寄せ木・深紅の絨毯・散らばった本
  else if (rid === 'bath' && !sprites) { drawBathFloor(g, exp, map, x, y, T, stairs, time); return; }
  else if (rid === 'chapel' && !sprites) { drawChapelFloor(g, exp, map, x, y, T, stairs, time); return; }   // 礼拝堂（2026-12-03）：石畳・通路の絨毯・ステンドグラスの光
  else if (rid === 'garden' && !sprites) { drawGardenFloor(g, exp, map, x, y, T, stairs, time); return; }
  else if (rid === 'greenhouse' && !sprites) { drawGreenhouseFloor(g, exp, map, x, y, T, stairs, time); return; }   // 温室（2026-12-03）：濡れた石畳・蔓・南国の花
  else if (rid === 'music' && !sprites) { drawMusicFloor(g, exp, map, x, y, T, stairs, time); return; }   // 音楽室（2026-12-03）：矢筈張り・五線の敷物・月の光
  else if (rid === 'dining' && !sprites) { drawDiningFloor(g, exp, map, x, y, T, stairs, time); return; }   // 大食堂（2026-12-03）：大理石の市松・深紅の絨毯
  else if (rid === 'kitchen' && !sprites) { drawKitchenFloor(g, exp, map, x, y, T, stairs, time); return; }   // 厨房（2026-12-03）：クリームと桃色の市松・粉砂糖・苺
  else if (rid === 'laundry' && !sprites) { drawLaundryFloor(g, exp, map, x, y, T, stairs, time); return; }   // 洗濯場（2026-12-03）：濡れた石畳・すのこ・泡
  else if (rid === 'lab' && !sprites) { drawLabFloor(g, exp, map, x, y, T, stairs, time); return; }   // 魔女の研究室（2026-12-03）：敷石・白墨・魔法陣
  else if (rid === 'clock' && !sprites) { drawClockFloor(g, exp, map, x, y, T, stairs, time); return; }   // 時計塔（2026-12-03）：板張り・文字盤の象嵌・振り子の溝
  else if (rid === 'portrait' && !sprites) { drawPortraitFloor(g, exp, map, x, y, T, stairs, time); return; }   // 肖像画の回廊（2026-12-03）：磨いた寄せ木・深紅の絨毯
  else if (rid === 'dorm' && !sprites) { drawDormFloor(g, exp, map, x, y, T, stairs, time); return; }   // メイドの寮（2026-12-03）：板の床・編みこみの敷物・着替えの床
  else if (rid === 'punish' && !sprites) { drawPunishFloor(g, exp, map, x, y, T, stairs, time); return; }   // お仕置き部屋（2026-12-03）：葡萄色の石畳・ビロードの台（罠は隠れたまま）
  else if (rid === 'ballroom' && !sprites) { drawBallroomFloor(g, exp, map, x, y, T, stairs, time); return; }   // 舞踏室（2026-12-03）：寄せ木と金の象嵌・巡るスポット・深紅の縁   // 庭園（2026-12-03）：縞の芝・砂利道・薔薇の花壇   // 大浴場（2026-12-03）：濡れた大理石・縁石・浅い湯・湯気
  else if (room?.grass) view.drawMeadowFloor(g, x, y, deco, stairs);   // 庭園：芝と花壇
  else if (!sprites && (!room || room.id === 'hall' || room.id === 'guest')) {   // 2026-12-08：廊下・玄関ホール・客室（ui/manor3d.js）：矢筈張りと絨毯・大理石・薔薇色の絨毯・敷物・月明かり・戸口の敷居
    drawManorFloor(g, exp, map, x, y, T, room?.id ?? null);
    if (stairs) for (let s = 0; s < STAIRS.length; s++) { g.fillStyle = STAIRS[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
  else {
    const P = room ?? MANSION_CORRIDOR;
    const even = (x + y) % 2 === 0;
    g.fillStyle = P.checker ? (even ? P.floor[0] : P.floor[1]) : even ? P.floor[0] : P.floor[1];
    g.fillRect(px, py, T, T);
    if (!room) {
      // 寄せ木：斜めの板目
      g.fillStyle = 'rgba(0, 0, 0, 0.18)';
      for (let s = 0; s < 4; s++) g.fillRect(px + (s * 16 + (y % 2) * 8) % T, py, 1, T);
    } else if (room.id === 'hall' || room.id === 'guest') {
      // 絨毯：ふちの金の線と、真ん中の小さな菱形
      g.fillStyle = room.line;
      g.globalAlpha = 0.25;
      g.fillRect(px, py, T, 2);
      g.fillRect(px, py, 2, T);
      if (even) {
        const cx = px + T / 2;
        const cy = py + T / 2;
        g.beginPath();
        g.moveTo(cx, cy - 7); g.lineTo(cx + 7, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 7, cy);
        g.closePath();
        g.fill();
      }
      g.globalAlpha = 1;
    } else if (room.id === 'bath') {
      // タイル：細い目地
      g.fillStyle = 'rgba(255, 255, 255, 0.18)';
      for (let s = 0; s < T; s += 16) { g.fillRect(px + s, py, 1, T); g.fillRect(px, py + s, T, 1); }
    } else if (room.id === 'library') {
      g.fillStyle = 'rgba(0, 0, 0, 0.2)';
      for (let s = 0; s < T; s += 12) g.fillRect(px, py + s, T, 1);
    } else if (room.id === 'shrine') {
      // 石畳と、ところどころ苔
      g.fillStyle = 'rgba(0, 0, 0, 0.2)';
      g.fillRect(px + 2, py + 2, T / 2 - 3, T / 2 - 3);
      g.fillRect(px + T / 2 + 1, py + T / 2 + 1, T / 2 - 3, T / 2 - 3);
      if (hashRoom(x, y, 3) < 0.25) { g.fillStyle = 'rgba(110, 160, 80, 0.35)'; g.fillRect(px + hashRoom(x, y, 4) * (T - 10), py + hashRoom(x, y, 5) * (T - 8), 10, 6); }
    } else if (room.id === 'lab') {
      g.fillStyle = 'rgba(155, 107, 255, 0.07)';
      g.fillRect(px, py, T, T);
    }
    if (stairs) for (let s = 0; s < STAIRS.length; s++) { g.fillStyle = STAIRS[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
  if (deco === DECO.STEAM) view.drawSteam(g, x, y, time);
  else if (deco === DECO.BOOKS) view.drawBooks(g, x, y);
  else if (deco === DECO.RUNE) drawRune(g, map, x, y, T, time);
  else if (deco === DECO.TORII) { if (sprites) drawTorii(g, x, y, T, time); }
  else if (deco === DECO.BED) { if (!persp.useGL) drawBed(g, x, y, T); }   // 低いベッドは、立体で（2026-12-31。ui/bed3d.js）
  else if (deco === DECO.CHAIR) { if (sprites) drawChair(g, x, y, T); }
  else if (deco === DECO.CONFESS) drawConfess(g, x, y, T);
  else if (deco === DECO.DRESS) drawDress(g, x, y, T);
  else if (deco === DECO.VINE) drawVine(g, x, y, T);
  else if (deco === DECO.PENDULUM) drawPendulum(g, x, y, T, time);
  else if (deco === DECO.GLASS) drawGlass(g, x, y, T, time);
  else if (deco === DECO.DANCE) drawDance(g, x, y, T, time);
}

/** 食堂の椅子：赤い座面と、背もたれ */
function drawChair(g, x, y, T) {
  const px = x * T;
  const py = y * T;
  g.fillStyle = '#5a2a20';
  g.fillRect(px + 16, py + 10, T - 32, 8);
  g.fillStyle = '#a8324a';
  g.fillRect(px + 14, py + 20, T - 28, T - 34);
  g.fillStyle = '#c9a24a';
  g.fillRect(px + 14, py + 20, T - 28, 2);
}
/** 告解室：格子の小部屋（床に、金の縁） */
function drawConfess(g, x, y, T) {
  const px = x * T;
  const py = y * T;
  g.fillStyle = 'rgba(90, 50, 30, 0.75)';
  g.fillRect(px + 4, py + 4, T - 8, T - 8);
  g.strokeStyle = '#ffe6a0';
  g.lineWidth = 2;
  g.strokeRect(px + 4, py + 4, T - 8, T - 8);
  g.fillStyle = 'rgba(255, 230, 160, 0.35)';
  for (let s = 10; s < T - 8; s += 8) g.fillRect(px + s, py + 8, 2, T - 16);
}
/** 着替えの床：脱ぎ捨てたメイド服とヘッドドレス */
function drawDress(g, x, y, T) {
  const px = x * T;
  const py = y * T;
  g.fillStyle = '#1e1a2a';
  g.beginPath(); g.moveTo(px + T / 2, py + 14); g.lineTo(px + T - 12, py + T - 10); g.lineTo(px + 12, py + T - 10); g.closePath(); g.fill();
  g.fillStyle = '#ffffff';
  g.fillRect(px + T / 2 - 8, py + 22, 16, 18);
  g.fillRect(px + T / 2 - 10, py + 8, 20, 5);
}
/** 蔓：床を這う緑の蔓と、小さな葉 */
function drawVine(g, x, y, T) {
  const px = x * T;
  const py = y * T;
  g.strokeStyle = '#3f7d34';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(px + 4, py + T - 10);
  g.bezierCurveTo(px + T * 0.3, py + 10, px + T * 0.6, py + T - 6, px + T - 4, py + 12);
  g.stroke();
  g.fillStyle = '#6fb04f';
  for (const [a, b] of [[0.3, 0.45], [0.6, 0.6], [0.8, 0.3]]) { g.beginPath(); g.ellipse(px + T * a, py + T * b, 5, 3, 0.6, 0, Math.PI * 2); g.fill(); }
}
/** 振り子の床：金の弧が、ゆっくり行き来する */
function drawPendulum(g, x, y, T, time) {
  const px = x * T;
  const py = y * T;
  g.fillStyle = 'rgba(201, 162, 74, 0.12)';
  g.fillRect(px, py, T, T);
  const a = Math.sin(time * 1.2) * 0.6;
  g.strokeStyle = 'rgba(255, 211, 107, 0.6)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(px + T / 2, py + 2);
  g.lineTo(px + T / 2 + Math.sin(a) * T * 0.4, py + T * 0.75);
  g.stroke();
  g.fillStyle = '#ffd36b';
  g.beginPath(); g.arc(px + T / 2 + Math.sin(a) * T * 0.4, py + T * 0.75, 5, 0, Math.PI * 2); g.fill();
}
/** ステンドグラスの光：色の付いた、やわらかい光のまだら */
function drawGlass(g, x, y, T, time) {
  const cols = ['rgba(255, 120, 160, 0.22)', 'rgba(120, 180, 255, 0.22)', 'rgba(255, 220, 120, 0.22)', 'rgba(170, 120, 255, 0.22)'];
  g.fillStyle = cols[(x * 7 + y * 3) % cols.length];
  g.globalAlpha = 0.8 + 0.2 * Math.sin(time * 0.5 + x);
  g.fillRect(x * T + 4, y * T + 4, T - 8, T - 8);
  g.globalAlpha = 1;
}
/** ダンスフロア：金の縁の寄せ木と、ゆっくり回る光の点 */
function drawDance(g, x, y, T, time) {
  const px = x * T;
  const py = y * T;
  g.strokeStyle = 'rgba(255, 211, 107, 0.25)';
  g.lineWidth = 1;
  g.strokeRect(px + 2, py + 2, T - 4, T - 4);
  const p = (time * 0.15 + (x * 13 + y * 7) * 0.031) % 1;
  g.fillStyle = `rgba(255, 230, 160, ${0.18 * Math.sin(Math.PI * p)})`;
  g.beginPath(); g.arc(px + T / 2, py + T / 2, 10, 0, Math.PI * 2); g.fill();
}

/** 魔法陣：3×3 の真ん中を中心に、紫の円と星。ゆっくり回る（点滅させない） */
function drawRune(g, map, x, y, T, time) {
  // 魔法陣の真ん中（まわり 8 マスが、ぜんぶ魔法陣のマス）にだけ、大きく描く
  const isRune = (a, b) => map.decoAt?.(a, b) === DECO.RUNE;
  g.save();
  g.fillStyle = 'rgba(155, 107, 255, 0.14)';
  g.fillRect(x * T, y * T, T, T);
  let center = true;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!isRune(x + dx, y + dy)) center = false;
  if (center) {
    const cx = x * T + T / 2;
    const cy = y * T + T / 2;
    g.translate(cx, cy);
    g.rotate(time * 0.25);
    g.strokeStyle = 'rgba(201, 166, 255, 0.75)';
    g.lineWidth = 2;
    g.shadowColor = '#9b6bff';
    g.shadowBlur = 10;
    for (const r of [T * 1.35, T * 1.05]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    g.beginPath();
    for (let k = 0; k <= 5; k++) {
      const a = (k * 2 * Math.PI * 2) / 5 - Math.PI / 2;
      const p = [Math.cos(a) * T * 1.05, Math.sin(a) * T * 1.05];
      if (k) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]);
    }
    g.stroke();
  }
  g.restore();
}

/** 鳥居：朱の柱と笠木（床に立つ。足もとに、狐火のような小さな灯り） */
function drawTorii(g, x, y, T, time) {
  const px = x * T;
  const py = y * T;
  g.save();
  const glow = g.createRadialGradient(px + T / 2, py + T - 8, 2, px + T / 2, py + T - 8, T * 0.6);
  glow.addColorStop(0, `rgba(255, 140, 80, ${0.35 + 0.1 * Math.sin(time * 1.5)})`);
  glow.addColorStop(1, 'rgba(255, 140, 80, 0)');
  g.fillStyle = glow;
  g.fillRect(px - T * 0.2, py, T * 1.4, T);
  g.fillStyle = '#c8322a';
  g.fillRect(px + 10, py + 14, 6, T - 16);
  g.fillRect(px + T - 16, py + 14, 6, T - 16);
  g.fillStyle = '#1e1414';
  g.fillRect(px + 4, py + 8, T - 8, 5);
  g.fillStyle = '#c8322a';
  g.fillRect(px + 7, py + 18, T - 14, 4);
  g.restore();
}

/** ベッド：天蓋つきの、ふかふかのベッド（床） */
function drawBed(g, x, y, T) {
  const px = x * T;
  const py = y * T;
  g.save();
  g.fillStyle = '#7a3f5f';
  g.fillRect(px + 4, py + 6, T - 8, T - 10);
  g.fillStyle = '#ffe6f2';
  g.fillRect(px + 7, py + 14, T - 14, T - 22);
  g.fillStyle = '#ffffff';
  g.fillRect(px + 10, py + 10, T - 20, 8);
  g.fillStyle = '#ff9fd0';
  g.fillRect(px + 7, py + T / 2, T - 14, T / 2 - 8);
  g.restore();
}

/** 壁：壁紙と腰板。置き物の壁（大釜・社・生け垣）は、それぞれ */
export function drawMansionWall(view, g, map, x, y, face, time) {
  const T = view.B.tile.size;
  const d = map.deco[y * map.w + x];
  if (d === DECO.HEDGE) return view.drawMeadowHedge(g, x, y, time);
  if (d === DECO.CAULDRON) return drawCauldron(g, x, y, T, time);
  if (d === DECO.SHRINE) return drawShrine(g, x, y, T);
  if (d === DECO.PEW || d === DECO.PIANO || d === DECO.COG || d === DECO.LEAF || d === DECO.SHEET || d === DECO.WARDROBE || d === DECO.BED) return drawProp(g, map, x, y, T, d, time, face);
  if (d === DECO.ALTAR || d === DECO.GLAMP || d === DECO.CANDELA || d === DECO.HARP || d === DECO.TUB || d === DECO.GCLOCK || d === DECO.BUST || d === DECO.HCAGE) { g.fillStyle = d === DECO.ALTAR ? '#e8e0ea' : '#2a2a30'; g.fillRect(x * T + 6, y * T + 10, T - 12, T - 18); g.fillStyle = '#ff6fae'; g.fillRect(x * T + T / 2 - 4, y * T + T / 2 - 4, 8, 8); return undefined; }   // 祭壇・街灯（平らな見下ろし）
  if (d === DECO.DESK) { g.fillStyle = (x + y) % 2 ? '#4f3220' : '#472d1c'; g.fillRect(x * T, y * T, T, T); drawDeskFlat(g, x, y, T); return undefined; }   // 書庫の読書机（平らな見下ろし）
  if (d === DECO.PORTRAIT) { drawMansionWall(view, g, { ...map, deco: { [y * map.w + x]: 0 }, w: map.w }, x, y, face, time); return face ? drawPortrait(g, x, y, T, time) : undefined; }   // 上から見た面（天板）には描かない
  const px = x * T;
  const py = y * T;
  if (face) {
    g.fillStyle = '#3a1830';
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(255, 190, 220, 0.08)';
    for (let s = 4; s < T; s += 10) g.fillRect(px + s, py + 14, 2, T - 30);
    g.fillStyle = '#5a2a48';
    g.fillRect(px, py, T, 14);
    g.fillStyle = '#c9a24a';
    g.fillRect(px, py + 14, T, 2);
    g.fillStyle = '#4a2a20';
    g.fillRect(px, py + T - 16, T, 16);
    g.fillStyle = '#6a4030';
    g.fillRect(px, py + T - 16, T, 2);
  } else {
    g.fillStyle = (x + y) % 2 ? '#4a2440' : '#45213c';
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(201, 162, 74, 0.18)';
    g.fillRect(px, py, T, 1);
  }
}

/** 屋敷の置き物（壁のマス）：床の上に描く（下の床は、廊下の色） */
function drawProp(g, map, x, y, T, d, time, face, noBg = false) {
  const px = x * T;
  const py = y * T;
  g.save();
  if (!noBg) {
    g.fillStyle = (x + y) % 2 ? '#3d2a2f' : '#39272c';
    g.fillRect(px, py, T, T);
  }
  if (d === DECO.PEW) {
    g.fillStyle = '#6b4226'; g.fillRect(px + 2, py + 18, T - 4, 14);
    g.fillStyle = '#4a2c18'; g.fillRect(px + 2, py + 10, T - 4, 8); g.fillRect(px + 4, py + 32, 4, 14); g.fillRect(px + T - 8, py + 32, 4, 14);
  } else if (d === DECO.PIANO) {
    g.fillStyle = '#141018'; g.fillRect(px + 2, py + 8, T - 4, T - 20);
    g.fillStyle = '#ffffff'; g.fillRect(px + 4, py + T - 18, T - 8, 6);
    g.fillStyle = '#141018'; for (let s = 8; s < T - 6; s += 7) g.fillRect(px + s, py + T - 18, 3, 4);
  } else if (d === DECO.COG) {
    g.translate(px + T / 2, py + T / 2); g.rotate(time * 0.3);
    g.fillStyle = '#8a7040';
    for (let k = 0; k < 8; k++) { g.rotate(Math.PI / 4); g.fillRect(-4, -T * 0.42, 8, 10); }
    g.beginPath(); g.arc(0, 0, T * 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3a3440'; g.beginPath(); g.arc(0, 0, T * 0.1, 0, Math.PI * 2); g.fill();
  } else if (d === DECO.LEAF) {
    g.fillStyle = '#3f7d34';
    for (const [a, b, r] of [[0.3, 0.6, 0.6], [0.7, 0.5, -0.5], [0.5, 0.3, 0.1]]) { g.beginPath(); g.ellipse(px + T * a, py + T * b, T * 0.3, T * 0.14, r, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#7a4a2a'; g.fillRect(px + T / 2 - 6, py + T - 14, 12, 12);
  } else if (d === DECO.SHEET) {
    g.fillStyle = '#5a4a3a'; g.fillRect(px, py + 6, T, 2);
    g.fillStyle = (x % 2) ? '#f4f0ea' : '#e8f0f8';
    const sway = Math.sin(time * 1.3 + x) * 2;
    g.beginPath(); g.moveTo(px + 2, py + 8); g.lineTo(px + T - 2, py + 8); g.lineTo(px + T - 2 + sway, py + T - 4); g.lineTo(px + 2 + sway, py + T - 4); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0, 0, 0, 0.08)'; g.fillRect(px + T / 2, py + 8, 2, T - 12);
  } else if (d === DECO.WARDROBE) {
    g.fillStyle = '#5a3a24'; g.fillRect(px + 4, py + 2, T - 8, T - 6);
    g.fillStyle = '#7a5434'; g.fillRect(px + 7, py + 6, T / 2 - 9, T - 14); g.fillRect(px + T / 2 + 2, py + 6, T / 2 - 9, T - 14);
    g.fillStyle = '#c9a24a'; g.fillRect(px + T / 2 - 4, py + T / 2, 3, 6); g.fillRect(px + T / 2 + 1, py + T / 2, 3, 6);
  } else if (d === DECO.BED) {
    g.fillStyle = '#6b4226'; g.fillRect(px + 4, py + 4, T - 8, T - 8);
    g.fillStyle = '#f4ecf0'; g.fillRect(px + 7, py + 8, T - 14, T / 2 - 10); g.fillRect(px + 7, py + T / 2 + 2, T - 14, T / 2 - 10);
    g.fillStyle = '#c87aa0'; g.fillRect(px + 7, py + 14, T - 14, 6); g.fillRect(px + 7, py + T / 2 + 8, T - 14, 6);
  }
  g.restore();
}

/**
 * 肖像画（2026-12-03 作り直し）：金の額縁に、肩を出したドレスの貴婦人。指先を唇にあてている。
 *   kiss：投げキッスを構えている（片目をつむり、手のひらを差し出して、ハートが浮かぶ）
 *   前は、頭の丸と三角のドレスの影だけで、屋敷の高い壁では額縁と中身がずれて見えた。
 *   絵は 60×80 の箱に、2 倍の細かさで一度だけ描いて取っておく（portraitArt）
 */
const portraitCache = gpuCache(new Map());
/**
 * 肖像画の絵（60×80 の額縁）。girl：描かれている子（口がチャームポイントの子。2026-12-04）。
 *   その子のドット絵が読めていれば、額縁の中に胸から上を描く。まだなら読みに行き、そのあいだは、いままでの貴婦人の絵
 */
export function portraitArt(kiss = false, girl = null) {
  const pose = kiss ? 'kiss' : 'idle';
  const made = girl ? portraitCache.get(`${pose}:${girl}`) : null;   // もう描いてあれば、その子のシートは要らない（2026-12-27）
  if (made) return made;
  const sheet = girl && typeof document !== 'undefined' ? getSpriteSheet(girl) : null;   // まだなら、読みに行く
  const key = `${pose}:${sheet ? girl : ''}`;
  let c = portraitCache.get(key);
  if (c || typeof document === 'undefined') return c ?? null;
  c = document.createElement('canvas');
  const K = 2;
  c.width = 60 * K;
  c.height = 80 * K;
  const g = c.getContext('2d');
  g.scale(K, K);
  if (sheet) paintGirlPortrait(g, kiss, sheet); else paintPortrait(g, kiss);
  portraitCache.set(key, c);
  return c;
}

/** 口の子の肖像（2026-12-04）：金の額縁・桃色の幕・その子のドット絵（胸から上）。構えると、唇とハート */
function paintGirlPortrait(g, kiss, sheet) {
  g.fillStyle = '#7a5418'; g.fillRect(0, 0, 60, 80);
  const fr = g.createLinearGradient(0, 0, 60, 80);
  fr.addColorStop(0, '#ffe7a0'); fr.addColorStop(0.5, '#c9a24a'); fr.addColorStop(1, '#8a6420');
  g.fillStyle = fr; g.fillRect(1, 1, 58, 78);
  g.fillStyle = '#6a4614'; g.fillRect(5, 5, 50, 70);
  const bg = g.createRadialGradient(30, 28, 2, 30, 40, 44);
  bg.addColorStop(0, kiss ? '#c23a7a' : '#8a2a5e'); bg.addColorStop(0.6, '#4a1238'); bg.addColorStop(1, '#22081a');
  g.fillStyle = bg; g.fillRect(6, 6, 48, 68);
  g.save();
  g.beginPath(); g.rect(6, 6, 48, 68); g.clip();
  // 幕のひだ
  g.fillStyle = 'rgba(255,120,180,0.12)';
  for (let i = 0; i < 6; i++) g.fillRect(7 + i * 8, 6, 3, 68);
  // その子（胸から上を、1.2 倍で）
  const { frameW, frameH } = sheet.meta;
  const f0 = sheet.meta.tags.idle?.from ?? 0;
  // 耳・羽の余白（2026-12-08。padTop・広いコマ）を除いた、体の部分の割合で切り取る
  const pad = sheet.meta.padTop ?? 0;
  const bodyH = frameH - pad;
  const sw = Math.round(bodyH * (64 / 96) * 0.625);
  const sh = Math.round(bodyH * 0.52);
  const [x0, y0] = frameAt(sheet, f0);
  const sx = x0 + Math.round((frameW - sw) / 2);
  const sy = y0 + Math.round(pad + bodyH * 0.04);
  const k = 1.2 / (sheet.meta.scale ?? 1);   // 細かいシート（scale > 1）は、64×96 のときと同じ大きさに
  g.imageSmoothingEnabled = k < 1;
  const turn = isMirrored(sheet, f0);   // 枠のまん中（x = 30）で、左右に返す
  if (turn) { g.save(); g.translate(60, 0); g.scale(-1, 1); }
  g.drawImage(sheet.image, sx, sy, sw, sh, 30 - sw * k / 2, 8, sw * k, sh * k);
  if (turn) g.restore();
  g.imageSmoothingEnabled = true;
  // 下のほうを、幕の色に溶かす
  const fade = g.createLinearGradient(0, 56, 0, 74);
  fade.addColorStop(0, 'rgba(34,8,26,0)'); fade.addColorStop(1, 'rgba(34,8,26,0.85)');
  g.fillStyle = fade; g.fillRect(6, 56, 48, 18);
  if (kiss) {
    // 構え：口もとから、唇とハート
    g.fillStyle = 'rgba(255,79,122,0.95)';
    g.beginPath();
    g.moveTo(40, 30); g.bezierCurveTo(42, 27, 45, 27.5, 46, 29); g.bezierCurveTo(47, 27.5, 50, 27, 52, 30);
    g.bezierCurveTo(49, 34, 43, 34, 40, 30); g.fill();
    g.fillStyle = '#ffe0ea';
    g.font = 'bold 6px sans-serif';
    g.fillText('♥', 42, 22); g.fillText('♥', 48, 40);
  }
  g.restore();
  // 額縁の下の、唇の紋章
  g.fillStyle = '#ffd36b';
  g.beginPath(); g.ellipse(30, 77.2, 5, 2.2, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e0314f';
  g.beginPath(); g.ellipse(30, 77.2, 3, 1.2, 0, 0, Math.PI * 2); g.fill();
}

function paintPortrait(g, kiss) {
  const SKIN = '#f8d9cc';
  const SKIN_SH = '#e7b3a6';
  const HAIR = '#5c2238';
  const HAIR_HI = '#8e3a5a';
  const DRESS = '#c8226a';
  const DRESS_HI = '#ff5c9a';
  const path = (pts) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) (p.length === 4 ? g.quadraticCurveTo(...p) : p.length === 6 ? g.bezierCurveTo(...p) : g.lineTo(...p)); g.closePath(); };
  // 額縁（金。外の縁・内の面取り・内側の細い線）
  g.fillStyle = '#7a5418'; g.fillRect(0, 0, 60, 80);
  const fr = g.createLinearGradient(0, 0, 60, 80);
  fr.addColorStop(0, '#ffe7a0'); fr.addColorStop(0.5, '#c9a24a'); fr.addColorStop(1, '#8a6420');
  g.fillStyle = fr; g.fillRect(1, 1, 58, 78);
  g.fillStyle = '#6a4614'; g.fillRect(5, 5, 50, 70);
  // 背景：ワイン色の幕に、桃色のやわらかい光
  const bg = g.createRadialGradient(30, 30, 2, 30, 40, 42);
  bg.addColorStop(0, '#7a2a52'); bg.addColorStop(0.6, '#3e1230'); bg.addColorStop(1, '#22081a');
  g.fillStyle = bg; g.fillRect(6, 6, 48, 68);
  g.save();
  g.beginPath(); g.rect(6, 6, 48, 68); g.clip();
  // 後ろ髪（肩まで、波打って流れる）
  g.fillStyle = HAIR;
  path([[17, 26], [14, 10, 30, 9], [46, 10, 43, 26], [48, 40, 50, 52], [52, 60, 44, 62], [40, 50, 41, 40], [30, 46, 19, 40], [20, 50, 16, 62], [8, 60, 10, 52], [12, 40, 17, 26]]);
  g.fill();
  // 首・肩・胸元（肌）
  g.fillStyle = SKIN;
  g.fillRect(26.5, 38, 7, 10);
  path([[6, 80], [7, 62, 16, 57], [24, 53, 27, 46], [33, 46], [36, 53, 44, 57], [53, 62, 54, 80]]);
  g.fill();
  g.fillStyle = SKIN_SH;
  g.fillRect(26.5, 42, 7, 2);   // あごの影
  // 鎖骨のやわらかい影
  g.strokeStyle = 'rgba(200,120,120,0.45)'; g.lineWidth = 0.6;
  g.beginPath(); g.moveTo(20, 57); g.quadraticCurveTo(25, 55.5, 28.5, 56.5); g.moveTo(40, 57); g.quadraticCurveTo(35, 55.5, 31.5, 56.5); g.stroke();
  // ドレス（肩を出した、ハートの形の胸元）
  const dr = g.createLinearGradient(0, 62, 0, 80);
  dr.addColorStop(0, DRESS_HI); dr.addColorStop(1, '#7e1040');
  g.fillStyle = dr;
  path([[8, 80], [9, 70, 12, 66], [19, 62, 25, 64.5], [28.5, 66, 30, 69], [31.5, 66, 35, 64.5], [41, 62, 48, 66], [51, 70, 52, 80]]);
  g.fill();
  // 胸のふくらみ（ドレスの上の肌に、やわらかい影と谷間）
  g.strokeStyle = 'rgba(190,110,110,0.55)'; g.lineWidth = 0.7;
  g.beginPath(); g.moveTo(30, 62.5); g.quadraticCurveTo(29.6, 66, 30, 68.5); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.beginPath(); g.moveTo(21, 62); g.quadraticCurveTo(24, 60.5, 27, 62); g.moveTo(33, 62); g.quadraticCurveTo(36, 60.5, 39, 62); g.stroke();
  // ドレスのふちのフリル（白）
  g.strokeStyle = '#ffd6e8'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(12, 66); g.quadraticCurveTo(19, 61.6, 25, 64.4); g.quadraticCurveTo(28.5, 66, 30, 68.6); g.quadraticCurveTo(31.5, 66, 35, 64.4); g.quadraticCurveTo(41, 61.6, 48, 66); g.stroke();
  // 首飾り（真珠と、小さなハート）
  g.fillStyle = '#fff4fa';
  for (let k = 0; k <= 6; k++) { const t = k / 6; g.beginPath(); g.arc(25 + 10 * t, 50.5 + Math.sin(t * Math.PI) * 3.2, 0.7, 0, Math.PI * 2); g.fill(); }
  heartAt(g, 30, 55.2, 2.2, '#ff3d7f');
  // 顔（ほっそりした卵形）
  g.fillStyle = SKIN;
  path([[21, 28], [21, 18, 30, 17], [39, 18, 39, 28], [39, 36, 34, 40], [30, 43.5, 26, 40], [21, 36, 21, 28]]);
  g.fill();
  // 前髪（斜めに流して、片側に長い房）
  g.fillStyle = HAIR;
  path([[19, 30], [18, 14, 31, 13], [43, 14, 41, 31], [38, 22, 33, 20.5], [29, 25, 23, 25], [21, 28, 19, 30]]);
  g.fill();
  g.strokeStyle = HAIR_HI; g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(24, 16.5); g.quadraticCurveTo(30, 14.6, 36, 16.5); g.stroke();
  // 横の房（頬にかかる）
  g.fillStyle = HAIR;
  path([[21, 26], [18.5, 36, 21, 46], [22, 38, 23, 30]]); g.fill();
  path([[39, 26], [41.5, 36, 39, 46], [38, 38, 37, 30]]); g.fill();
  // 髪飾り（薔薇）
  g.fillStyle = '#ff4f8f'; g.beginPath(); g.arc(39.5, 17.5, 2.4, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffc2da'; g.beginPath(); g.arc(39.2, 17.2, 1, 0, Math.PI * 2); g.fill();
  // 頬の赤み
  g.fillStyle = 'rgba(255,110,150,0.35)';
  g.beginPath(); g.ellipse(24.6, 33.4, 2.4, 1.3, 0, 0, Math.PI * 2); g.ellipse(35.4, 33.4, 2.4, 1.3, 0, 0, Math.PI * 2); g.fill();
  // 目：伏せたまつげ（色っぽく）／投げキッス：片目をつむる
  const lash = (x, closed) => {
    g.strokeStyle = '#2a0a18'; g.lineWidth = 0.9; g.lineCap = 'round';
    if (closed) {
      g.beginPath(); g.moveTo(x - 2.6, 29.2); g.quadraticCurveTo(x, 31.2, x + 2.6, 29.2); g.stroke();
    } else {
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, 29.6, 2.4, 1.3, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#c23a7a'; g.beginPath(); g.arc(x, 29.8, 1.2, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(x + 0.2, 29, 0.6, 0.6);
      g.beginPath(); g.moveTo(x - 2.8, 29.2); g.quadraticCurveTo(x, 27.6, x + 2.8, 29.2); g.stroke();   // まぶた
    }
    g.beginPath(); g.moveTo(x + (x < 30 ? -2.6 : 2.6), 29.2); g.lineTo(x + (x < 30 ? -3.6 : 3.6), 28.2); g.stroke();   // 目じりのまつげ
    g.strokeStyle = 'rgba(42,10,24,0.6)'; g.lineWidth = 0.5;
    g.beginPath(); g.moveTo(x - 2.4, 26.3); g.quadraticCurveTo(x, 25.4, x + 2.4, 26.6); g.stroke();   // 眉
  };
  lash(25.6, true);
  lash(34.4, !kiss);
  // 唇（ふっくら。投げキッスでは、すぼめて）
  g.fillStyle = '#e0245e';
  if (kiss) {
    g.beginPath(); g.ellipse(30, 37.4, 1.8, 1.5, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(29.2, 36.6, 0.8, 0.5);
  } else {
    path([[27, 37.2], [28.4, 35.8, 30, 36.6], [31.6, 35.8, 33, 37.2], [30, 39.4, 27, 37.2]]);
    g.fill();
    g.strokeStyle = '#9a1240'; g.lineWidth = 0.4;
    g.beginPath(); g.moveTo(27.4, 37.3); g.quadraticCurveTo(30, 37.9, 32.6, 37.3); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(30.6, 37.8, 1, 0.5);
  }
  // 手（指先を唇に／投げキッス：手のひらを差し出す）
  g.fillStyle = SKIN;
  g.strokeStyle = SKIN_SH; g.lineWidth = 0.5;
  if (kiss) {
    path([[44, 80], [45, 62, 44, 48], [43, 42, 46, 38], [49, 37, 50, 39], [50, 43, 48, 47], [48, 62, 50, 80]]);
    g.fill(); g.stroke();
    // 指先（そろえて、上へ）
    for (const [fx, fy] of [[45.4, 36.4], [47, 35.8], [48.6, 36.2]]) { g.beginPath(); g.ellipse(fx, fy, 0.8, 1.6, 0.15, 0, Math.PI * 2); g.fill(); }
    heartAt(g, 50.5, 26, 4.2, '#ff3d7f');
    heartAt(g, 46, 20, 2.4, '#ff9fc6');
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(52.4, 23.6, 0.8, 0.8);
  } else {
    path([[43, 80], [44, 64, 41, 50], [38.6, 44, 34.6, 40], [33.4, 39, 33.8, 37.6], [35, 37, 36.4, 38.4], [40, 41.6, 45, 46], [47.6, 62, 48, 80]]);
    g.fill(); g.stroke();
    g.fillStyle = '#ff6fa6'; g.fillRect(33.6, 37.4, 0.9, 0.9);   // 爪の色
  }
  g.restore();
  // 額縁の内側の、細い光の線
  g.strokeStyle = 'rgba(255,236,170,0.75)'; g.lineWidth = 0.8;
  g.strokeRect(5.5, 5.5, 49, 69);
}

function heartAt(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y + r * 0.62);
  g.bezierCurveTo(x - r * 1.15, y - r * 0.05, x - r * 0.62, y - r * 0.95, x, y - r * 0.42);
  g.bezierCurveTo(x + r * 0.62, y - r * 0.95, x + r * 1.15, y - r * 0.05, x, y + r * 0.62);
  g.fill();
}

/** 平らな画面の肖像画：壁のマスの中に、額縁ごと */
function drawPortrait(g, x, y, T, time, kiss = false) {
  const art = portraitArt(kiss);
  if (!art) return;
  const px = x * T;
  const py = y * T;
  const w = T - 20;
  const h = w * (80 / 60);
  g.save();
  g.imageSmoothingEnabled = true;
  g.drawImage(art, px + 10, py + Math.max(2, (T - h) / 2), w, Math.min(h, T - 4));
  g.restore();
}

/** 大釜：黒い鍋と、紫の湯気（ゆっくり立ちのぼる） */
function drawCauldron(g, x, y, T, time, noBg = false) {
  const px = x * T;
  const py = y * T;
  g.save();
  if (!noBg) { g.fillStyle = '#2e2440'; g.fillRect(px, py, T, T); }
  g.fillStyle = '#151018';
  g.beginPath();
  g.ellipse(px + T / 2, py + T * 0.62, T * 0.38, T * 0.3, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#9b6bff';
  g.beginPath();
  g.ellipse(px + T / 2, py + T * 0.45, T * 0.3, T * 0.09, 0, 0, Math.PI * 2);
  g.fill();
  for (let k = 0; k < 3; k++) {
    const p = (time * 0.4 + k / 3) % 1;
    g.globalAlpha = 0.5 * (1 - p);
    g.fillStyle = '#c9a6ff';
    g.beginPath();
    g.arc(px + T / 2 + Math.sin(time + k * 2) * 6, py + T * 0.4 - p * T * 0.5, 4 + 6 * p, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/** 社：小さな祠（屋根と、狐の面） */
function drawShrine(g, x, y, T, noBg = false) {
  const px = x * T;
  const py = y * T;
  g.save();
  if (!noBg) { g.fillStyle = '#6b6256'; g.fillRect(px, py, T, T); }
  g.fillStyle = '#7a4a2a';
  g.fillRect(px + 10, py + 22, T - 20, T - 26);
  g.fillStyle = '#2a1a14';
  g.beginPath();
  g.moveTo(px + 2, py + 24); g.lineTo(px + T / 2, py + 4); g.lineTo(px + T - 2, py + 24);
  g.closePath();
  g.fill();
  g.fillStyle = '#fff6e8';
  g.beginPath();
  g.arc(px + T / 2, py + 38, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#c8322a';
  g.fillRect(px + T / 2 - 4, py + 36, 2, 2);
  g.fillRect(px + T / 2 + 2, py + 36, 2, 2);
  g.restore();
}

/**
 * 遠近（2026-12-02。ui/mansion3d.js）：立つ置き物の絵（下の床なし）。描いたら、立てる高さの倍率を返す（無ければ 0）
 *   壁の置き物（長椅子・ピアノ・歯車・大きな葉・干したシーツ・衣装棚・ベッド・大釜・社）と、床の置き物（鳥居・椅子）
 */
export function drawMansionSprite(g, map, x, y, T, time) {
  const d = map.deco[y * map.w + x];
  const wall = map.tiles[y * map.w + x] === TILE.WALL;
  if (wall && (d === DECO.PEW || d === DECO.PIANO || d === DECO.COG || d === DECO.LEAF || d === DECO.SHEET || d === DECO.WARDROBE || d === DECO.BED)) {
    drawProp(g, map, x, y, T, d, time, true, true);
    return d === DECO.WARDROBE ? 1.7 : d === DECO.SHEET || d === DECO.LEAF ? 1.5 : d === DECO.COG ? 1.35 : d === DECO.PIANO ? 1.15 : 0.95;
  }
  if (wall && d === DECO.CAULDRON) { drawCauldron(g, x, y, T, time, true); return 1.1; }
  if (wall && d === DECO.SHRINE) { drawShrine(g, x, y, T, true); return 1.5; }
  if (!wall && d === DECO.TORII) { drawTorii(g, x, y, T, time); return 1.9; }
  if (!wall && d === DECO.CHAIR) { drawChair(g, x, y, T); return 1.0; }
  return 0;
}

export { TILE };
