// File: src/ui/mansionView.js
// ステージ 4「夢見の屋敷」の床と壁（2026-12-01。data/mansionRooms.js・dungeon/mansionRooms.js）。dungeonView から呼ぶ
//   部屋ごとに床の色と模様が変わる（玄関ホールの赤絨毯・客室の薔薇色・大食堂の大理石の市松・大浴場のタイル・研究室の石・書庫の板・庭園の芝・社の石畳）
//   廊下は寄せ木。壁は、壁紙（深い葡萄色に、細い縦縞）と腰板
import { TILE, DECO } from '../dungeon/generate.js';
import { MANSION_ROOMS, MANSION_CORRIDOR } from '../data/mansionRooms.js';

const STAIRS = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];
const h2 = (x, y, k = 0) => {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(k + 1, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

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
  if (room?.grass) view.drawMeadowFloor(g, x, y, deco, stairs);   // 庭園：芝と花壇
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
      if (h2(x, y, 3) < 0.25) { g.fillStyle = 'rgba(110, 160, 80, 0.35)'; g.fillRect(px + h2(x, y, 4) * (T - 10), py + h2(x, y, 5) * (T - 8), 10, 6); }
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
  else if (deco === DECO.BED) drawBed(g, x, y, T);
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
  if (d === DECO.PORTRAIT) { drawMansionWall(view, g, { ...map, deco: { [y * map.w + x]: 0 }, w: map.w }, x, y, face, time); return drawPortrait(g, x, y, T, time); }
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

/** 肖像画：金の額縁に、ドレスの女性の影。目もとが、かすかに光る */
function drawPortrait(g, x, y, T, time) {
  const px = x * T;
  const py = y * T;
  g.save();
  g.fillStyle = '#c9a24a';
  g.fillRect(px + 8, py + 18, T - 16, T - 26);
  g.fillStyle = '#2a1424';
  g.fillRect(px + 12, py + 22, T - 24, T - 34);
  g.fillStyle = '#8a3a5a';
  g.beginPath(); g.arc(px + T / 2, py + 34, 7, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(px + T / 2 - 10, py + T - 12); g.lineTo(px + T / 2, py + 40); g.lineTo(px + T / 2 + 10, py + T - 12); g.closePath(); g.fill();
  g.fillStyle = `rgba(255, 80, 140, ${0.35 + 0.15 * Math.sin(time * 1.1 + x)})`;
  g.fillRect(px + T / 2 - 4, py + 33, 2, 2);
  g.fillRect(px + T / 2 + 2, py + 33, 2, 2);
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
