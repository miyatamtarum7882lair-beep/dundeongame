// File: src/ui/academy/floors.js
// サキュバス学園の見た目：床（真上から）とプールの水
import { speck, boards, petals, slabs, gravel, sand, ebutai, isAcademy } from '../academy3d.js';
import { INFO, dAt, onDeco, stairsAtM, M, underDeco, GROUND_OF, lookAt } from './where.js';
import { hash } from '../cellHash.js';
import { DECO } from '../../dungeon/tiles.js';
import { decoHeart } from '../drawKit.js';
import { sandCell, stillWaterCell } from './water.js';

const PAVE_COLS = ['#8c8890', '#84808a', '#938f99'];

/** 廊下：あたたかい灰色のリノリウム。大きな板の継ぎ目と、夕日のつや */
function hallway(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#8e887c' : '#8a8478';
  g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(40,34,30,0.2)';
  g.fillRect(px, py, T, 1); g.fillRect(px, py, 1, T);
  g.fillRect(px + T / 2, py, 1, T); g.fillRect(px, py + T / 2, T, 1);
  g.fillStyle = 'rgba(255,214,170,0.07)';
  g.beginPath(); g.moveTo(px + T * 0.1, py + T); g.lineTo(px + T * 0.45, py); g.lineTo(px + T * 0.7, py); g.lineTo(px + T * 0.35, py + T); g.closePath(); g.fill();
  speck(g, px, py, T, x, y, 900, 4, 'rgba(0,0,0,0.12)');
}

const classFloor = (g, T, px, py, x, y) => boards(g, T, px, py, x, y, ['#4e3722', '#9c764c', '#946f47', '#a47e52']);

/** 体育館：つやのある明るい板（縦）。コートの線は、体育館の中の決まった場所に */
function gymFloor(g, T, px, py, x, y) {
  boards(g, T, px, py, x, y, ['#8a6a40', '#cfa368', '#c79b60', '#d7ab70'], true);
  g.fillStyle = 'rgba(255,250,230,0.08)';
  g.fillRect(px, py + T * 0.15, T, T * 0.2);
  const G = INFO?.gym;
  if (!G || x < G.x + 4 || x >= G.x + G.w || y < G.y || y >= G.y + G.h) return;
  const cx0 = (G.x + 5) * T, cx1 = (G.x + G.w - 1) * T, cy0 = (G.y + 1) * T, cy1 = (G.y + G.h - 1) * T;
  const mx = (cx0 + cx1) / 2, my = (cy0 + cy1) / 2;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.beginPath(); g.rect(cx0, cy0, cx1 - cx0, cy1 - cy0); g.stroke();
  g.beginPath(); g.moveTo(mx, cy0); g.lineTo(mx, cy1); g.stroke();
  for (const s of [-1, 1]) {
    const ex = s < 0 ? cx0 : cx1;
    const a0 = s < 0 ? -Math.PI / 2 : Math.PI / 2;
    g.beginPath(); g.rect(s < 0 ? ex : ex - T * 3, my - T * 1.5, T * 3, T * 3); g.stroke();
    g.beginPath(); g.arc(ex - s * T * 3, my, T * 1.5, a0, a0 + Math.PI); g.stroke();
    g.beginPath(); g.arc(ex, my, Math.min(T * 4.6, (cy1 - cy0) / 2 - T * 0.3), a0, a0 + Math.PI); g.stroke();
  }
  g.strokeStyle = 'rgba(255,130,175,0.9)';
  g.beginPath(); g.arc(mx, my, T * 1.6, 0, Math.PI * 2); g.stroke();
  g.restore();
}

/** グラウンドの楕円の内がわ（芝）・外がわ（土）で切り抜いて描く：前は、マスの階段の形で、芝とトラックがぶつかっていた */
function inTrack(g, T, px, py, inner, draw) {
  const K = INFO?.track;
  if (!K) return;
  const rx = (inner ? K.rx - 2.5 : K.rx + 0.5) * T, ry = (inner ? K.ry - 1.5 : K.ry + 0.5) * T, cx = (K.x + 0.5) * T, cy = (K.y + 0.5) * T;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); if (!inner) g.rect(cx - rx * 3, cy - ry * 3, rx * 6, ry * 6);
  g.clip(inner ? 'nonzero' : 'evenodd');
  draw();
  g.restore();
  g.save();   // さかい目の縁石
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.strokeStyle = 'rgba(30,16,12,0.34)'; g.lineWidth = 5; g.beginPath(); g.ellipse(cx, cy + 1.4, rx, ry, 0, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = inner ? '#e6dccb' : '#cdb79c'; g.lineWidth = 2.6; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.stroke();
  g.restore();
}
/** グラウンドの芝の白線：まん中の丸とハート・まん中の線・外の四角・両はしの四角 */
function pitchLines(g, T, px, py) {
  const K = INFO?.track;
  if (!K) return;
  const cx = (K.x + 0.5) * T, cy = (K.y + 0.5) * T, a = (K.rx - 2.5) * T * 0.8, b = (K.ry - 1.5) * T * 0.56, r = Math.min(b * 0.62, T * 1.9), pw = Math.min(a * 0.3, T * 2.4), ph = b * 1.15;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.62)'; g.lineWidth = 3;
  g.strokeRect(cx - a, cy - b, a * 2, b * 2);
  g.beginPath(); g.moveTo(cx, cy - b); g.lineTo(cx, cy + b); g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  g.strokeRect(cx - a, cy - ph / 2, pw, ph); g.strokeRect(cx + a - pw, cy - ph / 2, pw, ph);
  g.beginPath(); g.arc(cx - a + pw, cy, ph * 0.26, -Math.PI / 2, Math.PI / 2); g.stroke(); g.beginPath(); g.arc(cx + a - pw, cy, ph * 0.26, Math.PI / 2, Math.PI * 1.5); g.stroke();
  decoHeart(g, cx, cy, 9, 'rgba(255,170,200,0.85)');
  g.restore();
}
/** トラック：れんが色のゴム。レーンの線は、グラウンドの楕円に沿う */
function track(g, T, px, py, x, y) {
  trackBase(g, T, px, py, x, y);
  if (INFO?.track) { inTrack(g, T, px, py, true, () => lawn(g, T, px, py, x, y, 'gymField', true)); inTrack(g, T, px, py, false, () => yard(g, T, px, py, x, y, true)); }
}
function trackBase(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#a5523e' : '#a04e3b';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 905, 10, 'rgba(60,20,14,0.25)', 2);
  speck(g, px, py, T, x, y, 925, 6, 'rgba(255,200,180,0.16)', 2);
  const K = INFO?.track;
  if (!K) return;
  const cx = (K.x + 0.5) * T, cy = (K.y + 0.5) * T;
  const ox = (K.rx + 0.5) * T, oy = (K.ry + 0.5) * T, ix = (K.rx - 2.5) * T, iy = (K.ry - 1.5) * T;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 2;
  for (const f of [0.03, 0.35, 0.67, 0.97]) { g.beginPath(); g.ellipse(cx, cy, ix + (ox - ix) * f, iy + (oy - iy) * f, 0, 0, Math.PI * 2); g.stroke(); }
  g.restore();
}

/** プールサイド：水色がかった滑り止めのタイル。プールのふちは白い縁石 */
function poolDeck(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#a9b5bf' : '#a5b1bb';
  g.fillRect(px, py, T, T);
  for (let k = 0; k < 4; k++) {
    g.fillStyle = 'rgba(255,255,255,0.16)';
    g.fillRect(px + k * (T / 4), py, 1, T); g.fillRect(px, py + k * (T / 4), T, 1);
    g.fillStyle = 'rgba(40,60,80,0.1)';
    g.fillRect(px + k * (T / 4) + 1, py, 1, T); g.fillRect(px, py + k * (T / 4) + 1, T, 1);
  }
  if (hash(x, y, 930) < 0.3) { g.fillStyle = 'rgba(60,110,150,0.16)'; g.beginPath(); g.ellipse(px + T * (0.3 + 0.4 * hash(x, y, 931)), py + T * (0.3 + 0.4 * hash(x, y, 932)), T * 0.22, T * 0.12, hash(x, y, 933) * 3, 0, Math.PI * 2); g.fill(); }
  const pw = (dx, dy) => dAt(x + dx, y + dy) === DECO.POOLW;
  g.fillStyle = '#eef4f8';
  if (pw(0, 1)) g.fillRect(px, py + T - 7, T, 7);
  if (pw(0, -1)) g.fillRect(px, py, T, 7);
  if (pw(1, 0)) g.fillRect(px + T - 7, py, 7, T);
  if (pw(-1, 0)) g.fillRect(px, py, 7, T);
  g.fillStyle = 'rgba(70,150,200,0.5)';
  if (pw(0, 1)) g.fillRect(px, py + T - 2, T, 2);
  if (pw(0, -1)) g.fillRect(px, py, T, 2);
  if (pw(1, 0)) g.fillRect(px + T - 2, py, 2, T);
  if (pw(-1, 0)) g.fillRect(px, py, 2, T);
}

/** 白いタイル（保健室・理科室・調理室・更衣室） */
function tileFloor(g, T, px, py, x, y) {
  g.fillStyle = '#b9bcc6';
  g.fillRect(px, py, T, T);
  const h = T / 2;
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const v = hash(x * 2 + c, y * 2 + r, 940);
    g.fillStyle = v < 0.08 ? '#d6c2cc' : v < 0.5 ? '#c9ccd5' : '#c4c7d1';
    g.fillRect(px + c * h + 1, py + r * h + 1, h - 2, h - 2);
    g.fillStyle = 'rgba(255,255,255,0.2)';
    g.fillRect(px + c * h + 1, py + r * h + 1, h - 2, 2);
  }
}

/** 赤い絨毯：ふちは金の線（となりが絨毯でない辺） */
function redCarpet(g, T, px, py, x, y) {
  g.fillStyle = (x + y) % 2 ? '#8a1c34' : '#861a32';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 945, 12, 'rgba(0,0,0,0.14)', 2);
  speck(g, px, py, T, x, y, 965, 8, 'rgba(255,150,180,0.08)', 2);
  if ((x + y) % 2 === 0) decoHeart(g, px + T / 2, py + T / 2, T * 0.08, 'rgba(255,170,190,0.16)');
  const e = (dx, dy) => dAt(x + dx, y + dy) !== DECO.REDCARPET && !stairsAtM(x + dx, y + dy) && !onDeco(x + dx, y + dy, DECO.REDCARPET);   // 階段のマス（飾りが無い）と、絨毯の上の置き物（机・本棚）へは、金のふちを引かない
  g.fillStyle = '#d8b04a';
  if (e(0, -1)) g.fillRect(px, py + 3, T, 2);
  if (e(0, 1)) g.fillRect(px, py + T - 5, T, 2);
  if (e(-1, 0)) g.fillRect(px + 3, py, 2, T);
  if (e(1, 0)) g.fillRect(px + T - 5, py, 2, T);
}

/** グラウンドの土。inner：トラックの切り抜きの中（もう 1 回トラックを描かない） */
function yard(g, T, px, py, x, y, inner = false) {
  g.fillStyle = (x + y) % 2 ? '#9a8062' : '#967b5d';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 970, 10, 'rgba(60,44,28,0.22)', 2);
  speck(g, px, py, T, x, y, 990, 7, 'rgba(255,236,200,0.2)', 2);
  if (hash(x, y, 995) < 0.1) { g.fillStyle = 'rgba(60,44,28,0.18)'; g.beginPath(); g.ellipse(px + T * 0.5, py + T * 0.55, T * 0.3, T * 0.07, hash(x, y, 996) * 3, 0, Math.PI * 2); g.fill(); }
  const K = INFO?.track;   // トラックのふちのマス：楕円の中は、トラック
  if (!inner && K && nearTrack(x, y, K.rx + 0.5, K.ry + 0.5)) inTrack2(g, T, px, py, x, y);
}
/** そのマスを、楕円のふちが通りそうか */
const nearTrack = (x, y, rx, ry) => { const K = INFO.track, q = Math.hypot((x - K.x) / rx, (y - K.y) / ry); return q > 0.7 && q < 1.4; };
function inTrack2(g, T, px, py, x, y) {   // 土のマスに、はみ出したトラック
  const K = INFO.track;
  g.save(); g.beginPath(); g.rect(px, py, T, T); g.clip(); g.beginPath(); g.ellipse((K.x + 0.5) * T, (K.y + 0.5) * T, (K.rx + 0.5) * T, (K.ry + 0.5) * T, 0, 0, Math.PI * 2); g.clip(); trackBase(g, T, px, py, x, y); g.restore();
  inTrack(g, T, px, py, false, () => {});
}

/** 芝：刈りあとのしま。裏庭には花びら。グラウンドには白線（inner：トラックの切り抜きの中） */
function lawn(g, T, px, py, x, y, terrain, inner = false) {
  g.fillStyle = Math.floor(x / 2) % 2 ? '#46703a' : '#416a36';
  g.fillRect(px, py, T, T);
  speck(g, px, py, T, x, y, 1000, 12, 'rgba(140,190,100,0.3)', 2);
  speck(g, px, py, T, x, y, 1020, 8, 'rgba(20,40,16,0.3)', 2);
  if (terrain === 'dormShrine' && hash(x, y, 1030) < 0.35) petals(g, px, py, T, x, y, 2);
  if (terrain !== 'gymField' || !INFO?.track) return;
  if (!inner && nearTrack(x, y, INFO.track.rx - 2.5, INFO.track.ry - 1.5)) {   // 芝のマスに、はみ出したトラック
    const K = INFO.track;
    g.save(); g.beginPath(); g.rect(px, py, T, T); g.clip(); g.beginPath(); g.rect(px - 9, py - 9, T + 18, T + 18); g.ellipse((K.x + 0.5) * T, (K.y + 0.5) * T, (K.rx - 2.5) * T, (K.ry - 1.5) * T, 0, 0, Math.PI * 2); g.clip('evenodd'); trackBase(g, T, px, py, x, y); g.restore();
    inTrack(g, T, px, py, true, () => {});
  }
  pitchLines(g, T, px, py);
}

function pier(g, T, px, py, x, y) {
  g.fillStyle = '#1e3048';
  g.fillRect(px, py, T, T);
  for (let i = 0; i < 5; i++) { g.fillStyle = hash(x, y * 5 + i, 600) < 0.5 ? '#7a5a3c' : '#70523a'; g.fillRect(px + 2, py + i * (T / 5) + 1, T - 4, T / 5 - 3); }
  g.fillStyle = '#3a2a1c'; g.fillRect(px, py, 3, T); g.fillRect(px + T - 3, py, 3, T);
}

/** 寮のベッド（床。歩ける）：木の枠・白い布団・桃色の掛け布団・枕は北 */
function dormBed(g, T, px, py, x, y) {
  //   2026-12-31：板 1 枚に見えていたので、頭の板・手前の面（掛け布団のたれと、木の脚）・足もとの影を足した
  const pink = hash(x, y, 1040) < 0.5, F = T - 15;   // F：上の面と、手前の面のさかい
  const sh = g.createLinearGradient(0, py + T - 5, 0, py + T); sh.addColorStop(0, 'rgba(0,0,0,0.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(px + 3, py + T - 5, T - 4, 5);
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(px + T - 5, py + 8, 4, T - 11);
  g.fillStyle = '#5a3a24'; g.fillRect(px + 2, py, T - 6, 8); g.fillStyle = '#a5754e'; g.fillRect(px + 2, py, T - 6, 2.4);   // 頭の板
  g.fillStyle = '#7a5436'; g.fillRect(px + 3, py + 6, T - 8, F - 4);
  g.fillStyle = '#f7f2ee'; g.fillRect(px + 5, py + 7, T - 12, F - 7);
  g.fillStyle = pink ? '#f09ab8' : '#d8a0e0'; g.fillRect(px + 4, py + T * 0.42, T - 10, F - T * 0.42);
  g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(px + 4, py + T * 0.42, T - 10, 4);
  g.fillStyle = pink ? '#c96a90' : '#a870b8'; g.fillRect(px + 4, py + F, T - 10, 8); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(px + 4, py + F, T - 10, 1.4);   // 布団のたれ
  g.fillStyle = 'rgba(0,0,0,0.16)'; for (const q of [0.3, 0.52, 0.74]) g.fillRect(px + T * q, py + F + 1, 1.6, 7);
  g.fillStyle = '#4a2e1c'; g.fillRect(px + 3, py + F + 8, T - 8, 3); g.fillRect(px + 4, py + F + 11, 4, 3); g.fillRect(px + T - 10, py + F + 11, 4, 3);
  g.fillStyle = '#ffffff'; g.fillRect(px + T * 0.26, py + 9, T * 0.48, T * 0.2);
  g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(px + T * 0.26, py + 9 + T * 0.16, T * 0.48, 3);
  decoHeart(g, px + T / 2, py + T * 0.68, T * 0.08, 'rgba(255,255,255,0.7)');
}

export function paintFloor(g, T, x, y, deco, terrain) {
  const px = x * T;
  const py = y * T;
  switch (deco) {
    case DECO.HALLWAY: hallway(g, T, px, py, x, y); break;
    case DECO.CLASSFLOOR: classFloor(g, T, px, py, x, y); break;
    case DECO.GYMFLOOR: gymFloor(g, T, px, py, x, y); break;
    case DECO.TRACK: track(g, T, px, py, x, y); break;
    case DECO.POOLDECK: poolDeck(g, T, px, py, x, y); break;
    case DECO.TILEF: tileFloor(g, T, px, py, x, y); break;
    case DECO.REDCARPET: redCarpet(g, T, px, py, x, y); break;
    case DECO.GROUND: yard(g, T, px, py, x, y); break;
    case DECO.MOSS: lawn(g, T, px, py, x, y, terrain); break;
    case DECO.PAVE: slabs(g, T, px, py, x, y, PAVE_COLS); break;
    case DECO.GRAVEL: gravel(g, T, px, py, x, y); break;
    case DECO.SAND: if (terrain === 'poolBeach' && typeof document !== 'undefined') sandCell(g, T, x, y); else sand(g, T, px, py, x, y, M); break;
    case DECO.BRIDGE: pier(g, T, px, py, x, y); break;
    case DECO.EBUTAI: ebutai(g, T, px, py, x, y, { decoAt: (a, b) => (onDeco(a, b, DECO.EBUTAI) ? DECO.EBUTAI : dAt(a, b)) }); break;
    case DECO.BED: classFloor(g, T, px, py, x, y); dormBed(g, T, px, py, x, y); break;
    default: {
      // 飾りの無い床（階段のマスなど）：となりの床と同じ床に見せる（2026-12-19。生徒会室の絨毯のまん中に、廊下の床が 1 マス見えていた）
      const d = deco === DECO.NONE || deco === DECO.LADDER || deco === DECO.STEPS ? underDeco(x, y, terrain) : GROUND_OF[terrain] ?? DECO.HALLWAY;
      if (d !== deco && d !== DECO.NONE) paintFloor(g, T, x, y, d, terrain); else hallway(g, T, px, py, x, y);
    }
  }
}

/** 床 1 マス（真上から）。サキュバス学園の区画なら true */
export function drawAcademyFloor(g, map, T, x, y, deco, terrain, info) {
  if (!isAcademy(terrain)) return false;
  if (map) lookAt(map, info);
  paintFloor(g, T, x, y, deco, terrain);
  return true;
}

/** プールの 1 マス：水・ふちの影（水面は、プールサイドより低い）。光の網・空の色・コースロープは、あとでまとめて（./water.js） */
export function poolTile(g, T, px, py, x, y) {
  if (typeof document === 'undefined') { g.fillStyle = '#33a9ca'; g.fillRect(px, py, T, T); } else stillWaterCell(g, T, x, y, 'pool');
  const land = (dx, dy) => dAt(x + dx, y + dy) !== DECO.POOLW;
  if (land(0, -1)) {
    // 奥の壁（2026-12-27）：水面がプールサイドより低い。白い縁石・青いタイルの面・水ぎわの線
    g.fillStyle = '#8ccbdc'; g.fillRect(px, py, T, 15);
    g.fillStyle = 'rgba(255,255,255,0.4)'; for (let k = 0; k < 8; k++) g.fillRect(px + k * (T / 8), py + 3, 1, 12);
    g.fillRect(px, py + 8.5, T, 1);
    g.fillStyle = '#2a78ac'; g.fillRect(px, py + 9.5, T, 2.5);
    g.fillStyle = '#ffffff'; g.fillRect(px, py, T, 2.5);
    g.fillStyle = 'rgba(10,40,70,0.35)'; g.fillRect(px, py + 2.5, T, 2.5);
    const gr = g.createLinearGradient(0, py + 15, 0, py + 32);
    gr.addColorStop(0, 'rgba(10,50,90,0.5)'); gr.addColorStop(1, 'rgba(10,50,90,0)');
    g.fillStyle = gr; g.fillRect(px, py + 15, T, 17);
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(px, py + 14.4, T, 1.2);
  }
  for (const [side, x0, x1] of [[-1, px, px + 14], [1, px + T, px + T - 14]]) {
    if (!land(side, 0)) continue;
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, 'rgba(10,50,90,0.45)'); gr.addColorStop(1, 'rgba(10,50,90,0)');
    g.fillStyle = gr; g.fillRect(Math.min(x0, x1), py, 14, T);
    g.fillStyle = '#7fc3d6'; g.fillRect(side < 0 ? px : px + T - 3, py, 3, T);
  }
  if (land(0, 1)) { g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(px, py + T - 3, T, 1.2); }
}
