// File: src/ui/fx/numbers.js
// 戦闘の演出（ui/battleFx.js）：数字：減った我慢・吸われた経験値・失った能力のアイコン
import { drawShape } from '../fxShapes.js';
import { clamp01 } from '../../core/util.js';
import { easeOut } from './ease.js';

export const STYLE_COLORS = { enemy: '#ffffff', hero: '#ff6b8a', heal: '#9bffb8', mp: '#8fe3ff', info: '#ffd36b', exp: '#b77cff', maxMp: '#c9a0ff', maxMana: '#bd9aff', resist: '#d6dcef' };
// 失った能力のアイコン（2026-11-30）：数字の左に、その能力の印を出す（我慢・経験値・我慢の最大値・最大魔力・耐性）
export const STYLE_ICON = { mp: 'patience', exp: 'exp', maxMp: 'maxMp', maxMana: 'maxMana', resist: 'resist' };
const ATTR_CHAR = { mouth: '口', bust: '胸', hip: '尻', foot: '足', hand: '手' };

function shieldPath(g, s) {
  g.beginPath();
  g.moveTo(0, -s);
  g.quadraticCurveTo(s * 0.9, -s * 0.85, s * 0.9, -s * 0.55);
  g.quadraticCurveTo(s * 0.85, s * 0.45, 0, s);
  g.quadraticCurveTo(-s * 0.85, s * 0.45, -s * 0.9, -s * 0.55);
  g.quadraticCurveTo(-s * 0.9, -s * 0.85, 0, -s);
  g.closePath();
}

/** 失った能力の印（中心 0,0・大きさ s） */
export function drawLossIcon(g, icon, s, color, attr) {
  g.save();
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  switch (icon) {
    case 'patience':   // 我慢：水色のハートと、しずく
      drawShape(g, 'heart', s * 1.05, color);
      g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(s * 0.28, -s * 0.12, s * 0.16, s * 0.24, 0.4, 0, Math.PI * 2); g.fill();
      break;
    case 'exp':   // 経験値：紫の星
      drawShape(g, 'star', s * 1.1, color);
      break;
    case 'maxMp':   // 我慢の最大値：ひびの入ったハート
      drawShape(g, 'heart', s * 1.05, color);
      g.strokeStyle = 'rgba(40, 0, 30, 0.95)';
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(-s * 0.05, -s * 0.55); g.lineTo(s * 0.15, -s * 0.15); g.lineTo(-s * 0.12, s * 0.15); g.lineTo(s * 0.08, s * 0.55); g.stroke();
      break;
    case 'maxMana':   // 魔力の器
      g.beginPath();
      g.moveTo(0, -s); g.lineTo(s * 0.7, 0); g.lineTo(0, s); g.lineTo(-s * 0.7, 0);
      g.closePath();
      g.stroke();
      g.fillStyle = color;
      g.fill();
      break;
    case 'resist':   // 耐性：塗りつぶした盾と、大きなひび・部位の字（2026-12-02：細い線だけで見えなかった）
      shieldPath(g, s * 1.1);
      g.lineWidth = 3.5;
      g.stroke();
      g.fillStyle = color;
      g.fill();
      if (attr && ATTR_CHAR[attr]) {
        g.font = `bold ${Math.round(s * 0.95)}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#2a2240';
        g.fillText(ATTR_CHAR[attr], -s * 0.12, s * 0.05);
      }
      g.strokeStyle = '#ff2d6a';
      g.lineWidth = 2.6;
      g.beginPath(); g.moveTo(s * 0.15, -s * 0.85); g.lineTo(s * 0.4, -s * 0.2); g.lineTo(s * 0.12, s * 0.15); g.lineTo(s * 0.38, s * 0.7); g.stroke();
      break;
    default:
      break;
  }
  g.restore();
}

/** 数字が重なったときの、ずらす先（左右・上へ、交互に） */
//   2026-12-22：近い順。数字は昇るので、出てから消えるまでの場所で、重ならない所を選ぶ（BattleFx.damageSlot）
export const DAMAGE_SLOTS = [[0, 0], [-48, -8], [48, -8], [-74, -20], [74, -20], [-38, -50], [38, -50], [-112, -46], [112, -46], [0, -80], [-76, -84], [76, -84], [0, 44], [-60, 40], [60, 40]];
/** 数字が、出てから t（0〜1）で、どれだけ昇ったか */
export const damageRise = (it, t) => (it.style?.rise ?? (it.icon && it.big ? 20 : 48)) * (1 - Math.pow(1 - t, 2));   // 失った能力（アイコンつき）は、あまり昇らない（並んだものが重ならないように）
/** 数字の幅の半分（目安。測らない：描く前に決めるので） */
export const damageHalfW = (it) => { let n = 0; for (const ch of String(it.text)) n += ch.charCodeAt(0) < 256 ? 0.62 : 1; return (n * (it.style?.size ?? (it.big ? 30 : 24))) / 2 + (it.icon ? 18 : 0) + 3; };
/** 数字が顔にかかるのを、ほかの数字と重なるのにくらべて、どれだけ嫌うか（2026-12-23） */
export const FACE_COST = 0.6;

export function drawDamage(g, it, t) {
  const rise = damageRise(it, t);
  const pop = t < 0.12 ? 0.6 + (t / 0.12) * 0.6 : 1.2 - 0.2 * clamp01((t - 0.12) / 0.1);
  const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
  g.save();
  g.translate(it.x + it.dx, it.y - rise);
  g.scale(pop, pop);
  g.globalAlpha = alpha;
  g.font = it.font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 5;
  g.strokeStyle = 'rgba(0, 0, 0, 0.9)';
  g.fillStyle = it.color;
  g.strokeText(it.text, 0, 0);
  g.fillText(it.text, 0, 0);
  if (it.icon) {
    const w = g.measureText(it.text).width;
    const s = (it.big ? 15 : 12) * (1 + 0.15 * Math.max(0, 1 - t * 4));
    g.translate(-w / 2 - s - 6, 0);
    drawLossIcon(g, it.icon, s, it.color, it.attr);
  }
  g.restore();
}

// 敵が吸い取った経験値。量が多いほど大きく、濃く、ハートが増える
/** 蜜室で増えた数の、右肩の「×2」（2026-12-31。ui/domain/plate.js の札と、同じ色・同じ書き方）。w：数字の幅の半分・size：数字の大きさ */
export function drawRoomTag(g, room, w, size) {
  const s = Math.max(15, size * 0.5), x = w + s * 0.35, y = -size * 0.62;
  g.save();
  g.translate(x, y);
  g.rotate(-0.06);
  g.font = `900 ${s}px ${room.font ?? 'sans-serif'}`;
  const tw = g.measureText(room.text).width, pw = tw + s * 0.7, ph = s * 1.18;
  g.beginPath(); g.roundRect(-s * 0.35, -ph / 2, pw, ph, ph / 2);
  g.fillStyle = room.color; g.fill();
  g.lineWidth = Math.max(1.5, s * 0.1); g.strokeStyle = '#ffffff'; g.stroke();
  g.textAlign = 'left'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.lineWidth = s * 0.2; g.strokeStyle = 'rgba(60, 0, 36, 0.75)';
  g.strokeText(room.text, 0, s * 0.05);
  g.fillStyle = '#ffffff'; g.fillText(room.text, 0, s * 0.05);
  g.restore();
}

export function drawExpGain(g, it, t) {
  const st = it.style;
  const popIn = Math.min(1, it.age / 0.16);
  const pop = (0.5 + 0.5 * popIn) * (1 + (1 - popIn) * 0.5 * st.t);
  const rise = st.rise * easeOut(t);
  const shake = st.t > 0.6 && it.age < 0.35 ? Math.sin(it.age * 80) * 3 * st.t : 0;
  g.save();
  g.translate(it.x + shake, it.y - rise);
  g.scale(pop, pop);
  g.globalAlpha = Math.max(0, Math.min(1, (1 - t) / 0.3));
  g.font = it.font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 4 + st.size * 0.12;
  g.strokeStyle = st.outline === 'rgba(255, 240, 250, 0.95)' ? 'rgba(90, 0, 45, 0.95)' : st.outline;
  g.strokeText(it.text, 0, 0);
  g.shadowColor = st.glow;
  g.shadowBlur = 6 + 22 * st.t;
  g.fillStyle = st.color;
  g.fillText(it.text, 0, 0);
  g.shadowBlur = 0;
  if (st.t > 0.6) {
    g.lineWidth = 1.5;
    g.strokeStyle = st.outline;
    g.strokeText(it.text, 0, 0);
  }
  if (st.hearts > 0) {
    const w = g.measureText(it.text).width / 2 + st.size * 0.45;
    const beat = 1 + 0.15 * Math.sin(it.age * 14);
    for (let i = 0; i < st.hearts; i++) {
      const side = i === 0 ? -1 : 1;
      g.save();
      g.translate(side * w, -st.size * 0.05);
      g.scale(beat, beat);
      drawShape(g, 'heart', st.size * 0.36, st.color);
      g.restore();
    }
  }
  if (it.room) drawRoomTag(g, it.room, g.measureText(it.text).width / 2 + (st.hearts > 0 ? st.size * 0.7 : 0), st.size);
  g.restore();
}

// レベルを吸われる（2026-12-12）：主人公の頭から「Lv」の玉が抜け出し、その子の部位へ吸いこまれていく。吸いこまれるほど速く・小さく
export function drawLevelSuck(g, it) {
  const { from, to } = it;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  for (const p of it.tokens) {
    const local = it.age - p.delay;
    if (local < 0) continue;
    // 抜け出す（頭の上で、ふわっと浮く）→ 吸いこまれる（加速）
    const lift = Math.min(1, local / it.liftSec);
    const k = Math.max(0, Math.min(1, (local - it.liftSec) / it.flySec));
    if (k >= 1) continue;
    const tr = k * k * (1.6 - 0.6 * k);
    const x = from.x + p.ox * (1 - tr) + dx * tr + Math.sin(k * Math.PI * 2 + p.phase) * 10 * (1 - k);
    const y = from.y - 26 * easeOut(lift) * (1 - tr) + dy * tr - Math.sin(k * Math.PI) * it.arc;
    const sc = (0.55 + 0.45 * easeOut(lift)) * (1 - 0.7 * tr);
    g.globalAlpha = Math.min(1, lift * 2) * (k > 0.85 ? (1 - k) / 0.15 : 1);
    // 後ろに引く光の尾
    if (k > 0.02) {
      g.strokeStyle = it.color;
      g.globalAlpha *= 0.55;
      g.lineWidth = 5 * sc;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x, y);
      const bk = Math.max(0, k - 0.12);
      const bt = bk * bk * (1.6 - 0.6 * bk);
      g.lineTo(from.x + p.ox * (1 - bt) + dx * bt, from.y - 26 * (1 - bt) + dy * bt - Math.sin(bk * Math.PI) * it.arc);
      g.stroke();
      g.globalAlpha /= 0.55;
    }
    g.save();
    g.translate(x, y);
    g.scale(sc, sc);
    g.shadowColor = it.color;
    g.shadowBlur = 14;
    g.font = it.font;
    const w = g.measureText(p.text).width + 18;
    g.fillStyle = 'rgba(60, 0, 40, 0.78)';
    g.beginPath();
    if (g.roundRect) g.roundRect(-w / 2, -13, w, 26, 13);
    else g.rect(-w / 2, -13, w, 26);
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = it.color;
    g.lineWidth = 2;
    g.stroke();
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
    g.strokeText(p.text, 0, 1);
    g.fillStyle = p.gold ? '#ffe27a' : '#ffffff';
    g.fillText(p.text, 0, 1);
    g.restore();
  }
  g.restore();
}

export const lvFont = (n) => (n >= 5 ? 15 : n >= 2 ? 17 : 19);
