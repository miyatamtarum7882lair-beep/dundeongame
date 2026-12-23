// File: src/ui/battleFx.js
// 戦闘の演出。Combat の 'fx' イベントを受けて、高解像度層に描く。座標はワールド座標（ドット層と同じ）。
//
// 種類（e.type）:
//   damage / slash / impact / sparks / poof / sparkle / ring / breath   … 従来の演出
//   hearts / bindHeartWave / stream / heartProjectile / kiss            … HeartFx・KissMarkLayer へ渡す
//   tint / shake                                                       … 画面の桃色の膜・揺れ
//   burst     一点から飛び散る粒子（shape: heart/star/petal/note/ribbon/lips/bubble/fluff/streak/dot）
//   swirl     中心のまわりを回る粒子（r0 → r1。吸い込み・広がり）
//   flow      from から to へ流れる粒子
//   cloud     色つきの霧・吐息
//   glyph     足元の魔法陣（style: heart/ribbon/fox/star）
//   telegraph 予告線 / tileMark 予告マス / beam 光線（セクシービーム。伸びて、ゆらめいて、細くなって消える）
//   callout   大きな文字 / bubble 吹き出し
//   wash      画面全体の色（mode: edge/full） / speedLines 集中線 / flash 閃光
//   swallow   冒険者を丸呑みにする触手（ui/swallowFx.js）
import { clamp01, pick, rand } from '../core/util.js';
import { viewZoom } from './viewZoom.js';
import { drawShape, drawShapeAt, drawGlyphCore } from './fxShapes.js';
import { expPopupStyle, expPopupText } from './expPopupStyle.js';
import { FONT, isStrongText, isOnomaText } from './fonts.js';   // 書体（2026-12-16）：女の子の言葉・オノマトペ・強い言葉
import { drawOnoma, onomaPose } from './onoma.js';
import { drawSwallow, SWALLOW } from './swallowFx.js';   // 冒険者を丸呑みにする触手（2026-12-17）

// ハートの弾ける絵（2026-12-12。public/assets/fx/heart_burst_01〜04.png。依頼文：docs/fx/mark-prompts.md）。無ければ、粒のハートで代わりに
let heartBurstImages = [];
export async function loadHeartBurstImages() {
  const load = (url) => new Promise((resolve) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = () => resolve(null); im.src = url; });
  heartBurstImages = (await Promise.all(Array.from({ length: 8 }, (_, i) => load(`assets/fx/heart_burst_${String(i + 1).padStart(2, '0')}.png`)))).filter(Boolean);
}
const STYLE_COLORS = { enemy: '#ffffff', hero: '#ff6b8a', heal: '#9bffb8', mp: '#8fe3ff', info: '#ffd36b', exp: '#b77cff', maxMp: '#c9a0ff', guard: '#ffb38a', resist: '#d6dcef', rp: '#b8f5d8' };
// 失った能力のアイコン（2026-11-30）：数字の左に、その能力の印を出す（我慢・経験値・我慢の最大値・部位への抵抗・耐性・雪辱ポイント）
const STYLE_ICON = { mp: 'patience', exp: 'exp', maxMp: 'maxMp', guard: 'guard', resist: 'resist', rp: 'rp' };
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
    case 'guard':   // 部位への抵抗：盾と、部位の字
      shieldPath(g, s);
      g.stroke();
      g.fillStyle = color;
      g.fill();
      if (attr && ATTR_CHAR[attr]) {
        g.font = `bold ${Math.round(s * 1.05)}px sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#4a1630';
        g.fillText(ATTR_CHAR[attr], 0, s * 0.05);
      }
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
    case 'rp':   // 雪辱ポイント：丸いメダルの上の、白い雪の結晶（2026-12-02：細い線だけで見えなかった）
      g.beginPath();
      g.arc(0, 0, s * 1.05, 0, Math.PI * 2);
      g.lineWidth = 3.5;
      g.stroke();
      g.fillStyle = color;
      g.fill();
      g.strokeStyle = '#1d4a3a';
      g.lineWidth = Math.max(2, s * 0.18);
      g.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3 + Math.PI / 2;
        const r = s * 0.72;
        g.beginPath(); g.moveTo(-Math.cos(a) * r, -Math.sin(a) * r); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke();
        for (const sg of [1, -1]) {   // 枝
          const bx = Math.cos(a) * r * 0.55 * sg;
          const by = Math.sin(a) * r * 0.55 * sg;
          for (const d of [0.6, -0.6]) {
            g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a + d) * r * 0.32 * sg, by + Math.sin(a + d) * r * 0.32 * sg); g.stroke();
          }
        }
      }
      break;
    default:
      break;
  }
  g.restore();
}

function makeParticles(n, speedLo, speedHi, sizeLo, sizeHi, colors, base = 0, spread = Math.PI * 2) {
  return Array.from({ length: n }, () => {
    const a = base + (Math.random() - 0.5) * spread;
    const s = rand(speedLo, speedHi);
    return {
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      size: rand(sizeLo, sizeHi),
      color: colors[Math.floor(Math.random() * colors.length)]
    };
  });
}

// ---- 描画（it.age は経過秒、t は 0〜1 の進み具合）----
/** 数字が重なったときの、ずらす先（左右・上へ、交互に） */
//   2026-12-22：近い順。数字は昇るので、出てから消えるまでの場所で、重ならない所を選ぶ（BattleFx.damageSlot）
const DAMAGE_SLOTS = [[0, 0], [-48, -8], [48, -8], [-74, -20], [74, -20], [-38, -50], [38, -50], [-112, -46], [112, -46], [0, -80], [-76, -84], [76, -84], [0, 44], [-60, 40], [60, 40]];
/** 数字が、出てから t（0〜1）で、どれだけ昇ったか */
const damageRise = (it, t) => (it.style?.rise ?? (it.icon && it.big ? 20 : 48)) * (1 - Math.pow(1 - t, 2));   // 失った能力（アイコンつき）は、あまり昇らない（並んだものが重ならないように）
/** 数字の幅の半分（目安。測らない：描く前に決めるので） */
const damageHalfW = (it) => { let n = 0; for (const ch of String(it.text)) n += ch.charCodeAt(0) < 256 ? 0.62 : 1; return (n * (it.style?.size ?? (it.big ? 30 : 24))) / 2 + (it.icon ? 18 : 0) + 3; };
/** 数字が顔にかかるのを、ほかの数字と重なるのにくらべて、どれだけ嫌うか（2026-12-23） */
const FACE_COST = 0.6;

function drawDamage(g, it, t) {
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

function drawSlash(g, it, t) {
  const p = 1 - Math.pow(1 - clamp01(t * 1.6), 3);
  g.save();
  g.globalAlpha = 0.35 * (1 - t);
  g.strokeStyle = '#dff2ff';
  g.lineCap = 'round';
  g.lineWidth = 12 * (1 - t) + 2;
  g.beginPath();
  g.arc(it.cx, it.cy, it.r, it.base - 1.0, it.base - 1.0 + 2.0 * p);
  g.stroke();
  g.restore();
}

function drawImpact(g, it, t) {
  const s = (0.6 + 0.7 * t) * it.size;
  g.save();
  g.translate(it.x, it.y);
  g.rotate(it.rot);
  g.globalAlpha = 0.45 * (1 - t);
  g.fillStyle = it.color;
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? s : s * 0.38;
    const a = (i * Math.PI) / 8;
    if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  g.restore();
}

function drawParticles(g, it, t) {
  g.save();
  g.globalAlpha = it.alpha * (1 - t);
  for (const p of it.parts) {
    const x = it.x + p.vx * it.age;
    const y = it.y + p.vy * it.age + 0.5 * it.gravity * it.age * it.age;
    g.fillStyle = p.color;
    g.beginPath();
    g.arc(x, y, p.size * (1 - t * 0.5), 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawBreath(g, it) {
  g.save();
  g.fillStyle = it.color;
  for (const p of it.puffs) {
    const local = it.age - p.d;
    if (local < 0 || local > p.life) continue;
    const k = local / p.life;
    g.globalAlpha = 0.3 * (1 - k);
    g.beginPath();
    g.arc(it.x + p.vx * local, it.y + p.vy * local, p.r0 + (p.r1 - p.r0) * k, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawRing(g, it, t) {
  // shrink（2026-12-01）：外から内へ、しぼむ輪（ため）。r → r1
  const r = it.shrink ? it.r + ((it.r1 ?? 10) - it.r) * t * t : 10 + (it.r - 10) * (1 - Math.pow(1 - t, 2));
  g.save();
  g.translate(it.x, it.y);
  g.scale(1, it.squash);
  g.globalAlpha = it.alpha * (it.shrink ? Math.min(1, t * 4) * (1 - t * 0.5) : 1 - t);
  if (it.glow) g.globalCompositeOperation = 'lighter';
  g.strokeStyle = it.color;
  g.lineWidth = it.width * (1 - t) + 1;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.stroke();
  if (it.fill) {
    g.globalAlpha = it.alpha * 0.25 * (1 - t);
    g.fillStyle = it.color;
    g.fill();
  }
  g.restore();
}

// ---- 追加の演出（粒子・魔法陣・文字など）----
const easeOut = (t) => 1 - Math.pow(1 - t, 2);
const fadeInOut = (t, inT = 0.12, outT = 0.35) =>
  Math.max(0, Math.min(1, t / Math.max(1e-6, inT), (1 - t) / Math.max(1e-6, outT)));

function partAlpha(local, life, fadeIn) {
  const k = local / life;
  return Math.max(0, Math.min(1, fadeIn > 0 ? local / fadeIn : 1, (1 - k) / 0.45));
}

function drawMotes(g, it) {
  g.save();
  if (it.glow) g.globalCompositeOperation = 'lighter';
  const m = g.getTransform();
  for (const p of it.parts) {
    const local = it.age - p.delay;
    if (local < 0 || local > p.life) continue;
    const dragK = it.drag > 0 ? (1 - Math.exp(-it.drag * local)) / it.drag : local;
    const x = it.x + p.vx * dragK + Math.sin(local * p.swayHz + p.phase) * p.sway;
    const y = it.y + p.vy * dragK + 0.5 * it.gravity * local * local;
    const shape = p.shape ?? it.shape;
    g.globalAlpha = partAlpha(local, p.life, it.fadeIn) * it.alpha;
    const s = p.size * (it.grow ? 1 + it.grow * (local / p.life) : 1 - 0.35 * (local / p.life));
    drawShapeAt(g, m, shape, x, y, shape === 'streak' ? Math.atan2(p.vy * Math.exp(-it.drag * local) + it.gravity * local, p.vx) : p.rot + p.spin * local, s, p.color);
  }
  g.restore();
}

function drawSwirl(g, it) {
  g.save();
  if (it.glow) g.globalCompositeOperation = 'lighter';
  const m = g.getTransform();
  for (const p of it.parts) {
    const local = it.age - p.delay;
    if (local < 0 || local > p.life) continue;
    const k = local / p.life;
    const r = it.r0 + (it.r1 - it.r0) * easeOut(k);
    const a = p.angle + it.turns * Math.PI * 2 * k * it.dirSign;
    const x = it.x + Math.cos(a) * r;
    const y = it.y + Math.sin(a) * r * it.squash - it.rise * k;
    g.globalAlpha = Math.max(0, Math.sin(k * Math.PI)) * it.alpha;
    drawShapeAt(g, m, p.shape ?? it.shape, x, y, Math.sin(a) * 0.4, p.size, p.color);
  }
  g.restore();
}

function drawFlow(g, it) {
  g.save();
  if (it.glow) g.globalCompositeOperation = 'lighter';
  const dx = it.to.x - it.from.x;
  const dy = it.to.y - it.from.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const m = g.getTransform();
  for (const p of it.parts) {
    const local = it.age - p.delay;
    if (local < 0 || local > p.life) continue;
    const k = local / p.life;
    const tr = it.ease ? easeOut(k) : k;
    const side = Math.sin(k * Math.PI * p.waves + p.phase) * it.wobble + p.offset;
    const x = it.from.x + dx * tr + nx * side;
    const y = it.from.y + dy * tr + ny * side - Math.sin(k * Math.PI) * it.arc * p.arcMul;
    const shape = p.shape ?? it.shape;
    g.globalAlpha = Math.max(0, Math.min(1, k / 0.12, (1 - k) / 0.25)) * it.alpha;
    drawShapeAt(g, m, shape, x, y, shape === 'streak' ? Math.atan2(dy, dx) : p.rot + p.spin * local, p.size * (0.7 + 0.5 * Math.sin(k * Math.PI)), p.color);
  }
  g.restore();
}

/** 演出の、置き場所（ワールドの座標）：中心のあるものは中心、両端しか無いものは、着く先 */
function anchorOf(it) {
  if (it.x != null) return { x: it.x, y: it.y };
  if (it.cx != null) return { x: it.cx, y: it.cy };
  return it.to ?? it.from ?? { x: 0, y: 0 };
}

function drawCloud(g, it) {
  const sc = it.sc ?? 1;   // 奥行きの大きさ（遠近のとき。drawWorldPersp）
  g.save();
  for (const p of it.puffs) {
    const local = it.age - p.delay;
    if (local < 0 || local > p.life) continue;
    const k = local / p.life;
    const tr = easeOut(Math.min(1, k * 1.25));
    const x = it.from.x + (it.to.x - it.from.x) * tr + p.ox * k * sc;
    const y = it.from.y + (it.to.y - it.from.y) * tr + (p.oy - p.lift) * k * sc;
    const r = (p.r0 + (p.r1 - p.r0) * k) * sc;
    g.globalAlpha = it.alpha * Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.9;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, p.color);
    grad.addColorStop(0.55, `${p.color}99`);
    grad.addColorStop(1, `${p.color}00`);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawGlyph(g, it, t) {
  const appear = easeOut(Math.min(1, it.age / 0.25));
  const alpha = it.alpha * fadeInOut(t, 0.15, 0.3);
  const r = it.r * (0.7 + 0.3 * appear);
  const spin = it.age * it.spin;
  g.save();
  g.translate(it.x, it.y);
  g.scale(1, it.squash);
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = alpha;
  const grad = g.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.05);
  grad.addColorStop(0, `${it.color}00`);
  grad.addColorStop(0.8, `${it.color}33`);
  grad.addColorStop(1, `${it.color}00`);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, r * 1.05, 0, Math.PI * 2);
  g.fill();
  // 光のにじみ（2026-12-08）：前は shadowBlur をつけたまま、目盛り・紋様まで全部ぼかしていて、重なると 1 コマ 10ms 以上かかった。
  //   太く薄い輪を重ねて、にじみに見せる（'lighter' なので、重なると明るくなる）
  g.strokeStyle = it.color;
  g.globalAlpha = alpha * 0.16;
  g.lineWidth = 16;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.stroke();
  g.globalAlpha = alpha * 0.28;
  g.lineWidth = 8;
  g.stroke();
  g.globalAlpha = alpha;
  g.lineWidth = 3;
  g.stroke();
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  g.stroke();
  // 外周の目盛りと小さな印（回転）
  g.save();
  g.rotate(spin);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.save();
    g.translate(Math.cos(a) * r * 0.91, Math.sin(a) * r * 0.91);
    g.rotate(a + Math.PI / 2);
    if (i % 3 === 0) drawShape(g, it.mark, r * 0.07, it.color);
    else {
      g.fillStyle = it.color;
      g.fillRect(-1, -r * 0.04, 2, r * 0.08);
    }
    g.restore();
  }
  g.restore();
  g.rotate(-spin * 0.6);
  g.strokeStyle = it.sub;
  drawGlyphCore(g, it.style, r);
  g.restore();
}

/**
 * 鎖・リード・操り糸・鞭（2026-12-17）：その子の手（from）から、のびていく（0.3 秒）。たるんで、ゆっくり揺れる。
 *   拍のたびに、くいっと張って（たるみが消える）、先が少し引かれる。鞭は、拍の前にしなって振りかぶり、拍で床を打つ（主人公には当てない）
 *   chain：桃色の輪をつないだ鎖と、先にハートの留め具／thread：光る細い糸と、きらめき／whip：しなる革ひも
 */
function drawTether(g, it, t) {
  const T = it.age;
  const grow = Math.min(1, T / 0.3);
  const fade = Math.min(1, (it.life - T) / 0.3);
  if (fade <= 0) return;
  let tug = 0;   // 拍のあと、0.25 秒で張って、ゆるむ
  let wind = 0;  // 鞭：拍の前の振りかぶり
  for (const b of it.beats ?? []) {
    const d = T - b;
    if (d >= 0 && d < 0.35) tug = Math.max(tug, Math.sin(Math.PI * Math.min(1, d / 0.35)));
    if (d < 0 && d > -0.35) wind = Math.max(wind, 1 + d / 0.35);
  }
  const whip = it.style === 'whip';
  const f = it.from;
  const pull = whip ? 0 : 7 * tug;   // 先が、その子のほうへ引かれる
  const dx0 = it.to.x - f.x, dy0 = it.to.y - f.y;
  const len0 = Math.hypot(dx0, dy0) || 1;
  const to = { x: it.to.x - (dx0 / len0) * pull, y: it.to.y - (dy0 / len0) * pull };
  const dx = to.x - f.x, dy = to.y - f.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;   // 横向き
  // たるみ：下へ。張ると消える。鞭は、振りかぶりで上へ大きく弧を描き、打つ瞬間にまっすぐ
  let sag = (whip ? 0.18 : 0.22) * len * (1 - 0.9 * tug) + 4 * Math.sin(T * 2.4);
  if (whip) sag = -0.5 * len * wind + (1 - tug) * 0.12 * len;
  const mx = (f.x + to.x) / 2 + (whip ? nx * sag : 0);
  const my = (f.y + to.y) / 2 + (whip ? ny * sag : sag);
  const pt = (u) => {
    const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    return { x: a * f.x + b * mx + c * to.x, y: a * f.y + b * my + c * to.y };
  };
  const U = grow;
  g.save();
  g.globalAlpha *= fade;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (it.style === 'chain') {
    const n = Math.max(6, Math.round(len / 9));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      if (u > U) break;
      const p = pt(u);
      const q = pt(Math.min(1, u + 0.01));
      const ang = Math.atan2(q.y - p.y, q.x - p.x);
      g.save();
      g.translate(p.x, p.y);
      g.rotate(ang);
      const flat = i % 2 === 0;
      g.strokeStyle = 'rgba(90, 20, 60, 0.55)';
      g.lineWidth = 3.4;
      g.beginPath(); g.ellipse(0, 0, 5.2, flat ? 3.1 : 1.3, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = it.color;
      g.lineWidth = 2.2;
      g.beginPath(); g.ellipse(0, 0, 5.2, flat ? 3.1 : 1.3, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255, 240, 250, 0.85)';
      g.lineWidth = 0.9;
      g.beginPath(); g.ellipse(0, -0.4, 4.2, flat ? 2.2 : 0.8, 0, Math.PI * 1.1, Math.PI * 1.8); g.stroke();
      g.restore();
    }
    if (U >= 1) {   // 首もとの、ハートの留め具（張るたびに、ちょっと揺れる）
      const p = pt(1);
      g.save();
      g.translate(p.x, p.y + 4);
      g.rotate(0.25 * Math.sin(T * 6) * (0.3 + tug));
      g.fillStyle = it.color;
      g.strokeStyle = 'rgba(90, 20, 60, 0.7)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(0, 6); g.bezierCurveTo(-8, 0, -5, -7, 0, -3); g.bezierCurveTo(5, -7, 8, 0, 0, 6);
      g.fill(); g.stroke();
      g.restore();
    }
  } else {
    // 糸・鞭：外の光 → 色 → 白い芯
    const path = () => {
      g.beginPath();
      const steps = 24;
      for (let i = 0; i <= steps; i++) {
        const p = pt((i / steps) * U);
        if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y);
      }
    };
    const thin = it.style === 'thread';
    g.globalCompositeOperation = thin ? 'lighter' : 'source-over';
    g.strokeStyle = thin ? 'rgba(255, 180, 230, 0.35)' : 'rgba(70, 20, 50, 0.6)';
    g.lineWidth = thin ? 5 : 5.5;
    path(); g.stroke();
    g.strokeStyle = it.color;
    g.lineWidth = thin ? 1.6 : 3.2;
    path(); g.stroke();
    g.strokeStyle = 'rgba(255, 245, 252, 0.8)';
    g.lineWidth = thin ? 0.7 : 1;
    path(); g.stroke();
    if (thin) {   // 糸の上を、きらめきが流れる
      for (let k = 0; k < 3; k++) {
        const p = pt(((T * 0.8 + k / 3) % 1) * U);
        g.fillStyle = 'rgba(255, 255, 255, 0.9)';
        g.beginPath(); g.arc(p.x, p.y, 1.8, 0, Math.PI * 2); g.fill();
      }
    }
    if (whip && tug > 0.05) {   // 打った所：小さなハートの火花（床）
      const p = pt(1);
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = 'rgba(255, 214, 236, ' + (0.8 * tug).toFixed(3) + ')';
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k - 2) * 0.5;
        const r = 6 + 14 * tug;
        g.beginPath(); g.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.6, 1.8, 0, Math.PI * 2); g.fill();
      }
    }
  }
  g.restore();
}

/** 光線：外のにじみ・色の帯・白い芯の三重。伸びる→ゆらめく→細くなって消える。流れるハートと、撃った所・当たった所の光 */
function drawBeam(g, it, t) {
  const dx = it.to.x - it.from.x;
  const dy = it.to.y - it.from.y;
  const len = Math.hypot(dx, dy) || 1;
  const grow = Math.min(1, t / 0.12);
  const out = t > 0.6 ? Math.max(0, 1 - (t - 0.6) / 0.4) : 1;
  const fade = out * (it.alpha ?? 1);   // alpha（2026-12-23）：うすい光
  const wob = 1 + 0.12 * Math.sin(it.age * 60) + 0.06 * Math.sin(it.age * 23);
  const w = it.width * wob * (0.35 + 0.65 * out);
  const L = len * grow;
  g.save();
  g.translate(it.from.x, it.from.y);
  g.rotate(Math.atan2(dy, dx));
  g.globalCompositeOperation = 'lighter';
  // 外のにじみ
  g.globalAlpha = 0.35 * fade;
  g.fillStyle = it.color;
  g.fillRect(0, -w * 1.3, L, w * 2.6);
  // 色の帯
  g.globalAlpha = 0.85 * fade;
  const band = g.createLinearGradient(0, -w * 0.7, 0, w * 0.7);
  band.addColorStop(0, `${it.color}00`);
  band.addColorStop(0.5, it.color);
  band.addColorStop(1, `${it.color}00`);
  g.fillStyle = band;
  g.fillRect(0, -w * 0.7, L, w * 1.4);
  // 白い芯
  g.globalAlpha = fade;
  g.fillStyle = '#ffffff';
  g.fillRect(0, -w * 0.18, L, w * 0.36);
  // 流れるハート
  g.globalAlpha = 0.9 * fade;
  g.fillStyle = '#ffe3f2';
  const step = 46;
  const shift = (it.age * 520) % step;
  g.font = `bold ${Math.round(10 + w * 0.6)}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let x = shift; x < L - 8; x += step) g.fillText('♥', x, Math.sin(x * 0.08 + it.age * 20) * w * 0.4);
  // 撃った所（胸元）と、当たった所の光
  for (const [px, r] of [[0, w * 1.6], [L, w * (1.8 + 0.6 * Math.sin(it.age * 40))]]) {
    const gl = g.createRadialGradient(px, 0, 0, px, 0, r * 1.6);
    gl.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    gl.addColorStop(0.4, `${it.color}cc`);
    gl.addColorStop(1, `${it.color}00`);
    g.fillStyle = gl;
    g.beginPath();
    g.arc(px, 0, r * 1.6, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawTelegraph(g, it, t) {
  const dx = it.to.x - it.from.x;
  const dy = it.to.y - it.from.y;
  const len = Math.hypot(dx, dy) || 1;
  const pulse = 0.65 + 0.35 * Math.sin(it.age * 18);
  g.save();
  g.translate(it.from.x, it.from.y);
  g.rotate(Math.atan2(dy, dx));
  g.globalAlpha = it.alpha * fadeInOut(t, 0.1, 0.25) * pulse;
  g.globalCompositeOperation = 'lighter';
  const grad = g.createLinearGradient(0, 0, len, 0);
  grad.addColorStop(0, `${it.color}00`);
  grad.addColorStop(0.3, `${it.color}88`);
  grad.addColorStop(1, `${it.color}ee`);
  g.fillStyle = grad;
  g.fillRect(0, -it.width / 2, Math.max(0, len - 14), it.width);
  // 流れる山形
  g.fillStyle = it.color;
  const step = 34;
  const shift = (it.age * 140) % step;
  for (let x = shift; x < len - 20; x += step) {
    g.beginPath();
    g.moveTo(x, -it.width * 0.9);
    g.lineTo(x + 10, 0);
    g.lineTo(x, it.width * 0.9);
    g.lineTo(x + 5, 0);
    g.closePath();
    g.fill();
  }
  g.beginPath();
  g.moveTo(len, 0);
  g.lineTo(len - 22, -it.width * 1.4);
  g.lineTo(len - 22, it.width * 1.4);
  g.closePath();
  g.fill();
  g.restore();
}

function drawTileMark(g, it, t) {
  const half = it.size / 2;
  const pulse = 0.55 + 0.45 * Math.sin(it.age * 14);
  g.save();
  g.translate(it.x, it.y);
  g.scale(1, 0.55);
  g.globalAlpha = it.alpha * fadeInOut(t, 0.1, 0.3) * pulse;
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = `${it.color}44`;
  g.fillRect(-half, -half, it.size, it.size);
  g.strokeStyle = it.color;
  g.lineWidth = 4;
  const c = half * 0.45;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    g.beginPath();
    g.moveTo(sx * half, sy * (half - c));
    g.lineTo(sx * half, sy * half);
    g.lineTo(sx * (half - c), sy * half);
    g.stroke();
  }
  g.restore();
}

function drawCallout(g, it, t) {
  const pop = it.age < 0.14 ? 0.4 + (it.age / 0.14) * 0.9 : 1.3 - 0.3 * Math.min(1, (it.age - 0.14) / 0.12);
  const rise = it.rise * easeOut(t);
  if (it.onoma) {   // オノマトペらしい言葉（2026-12-16）：桃色のオノマトペの書体で
    drawOnoma(g, it.text, it.x, it.y - rise, { size: it.size, alpha: Math.max(0, Math.min(1, (1 - t) / 0.3)) * (it.dim ?? 1), scale: pop, rot: Math.sin(it.age * 9) * it.wobble });
    return;
  }
  g.save();
  g.translate(it.x, it.y - rise);
  g.rotate(Math.sin(it.age * 9) * it.wobble);
  g.scale(pop, pop);
  g.globalAlpha = Math.max(0, Math.min(1, (1 - t) / 0.3)) * (it.dim ?? 1);
  g.font = it.font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 7;
  g.strokeStyle = 'rgba(30, 6, 26, 0.92)';
  g.strokeText(it.text, 0, 0);
  g.shadowColor = it.color;
  g.shadowBlur = 16;
  g.fillStyle = it.color;
  g.fillText(it.text, 0, 0);
  g.shadowBlur = 0;
  g.lineWidth = 1.5;
  g.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  g.strokeText(it.text, 0, 0);
  g.restore();
}

/** オノマトペ（2026-12-16。fx の type: 'onoma'）：技の拍ごと・金的・もみほぐし */
function drawOnomaItem(g, it) {
  if (it.age < 0) return;
  const p = onomaPose(it.age, it.life, it.rise);
  drawOnoma(g, it.text, it.x, it.y + p.dy, { size: it.size, strong: it.strong, alpha: p.alpha * (it.dim ?? 1), scale: p.scale, rot: it.rot });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// 吹き出しの文字送り（2026-11-30）：左から右へ、1 秒に BUBBLE_CPS 文字。出たばかりの文字は、ふわっと浮かぶ
const BUBBLE_CPS = 20;
function drawBubble(g, it, t) {
  const pop = it.age < 0.12 ? 0.6 + (it.age / 0.12) * 0.4 : 1;
  g.save();
  g.translate(it.x, it.y - 6 * easeOut(Math.min(1, it.age / 0.3)));
  g.scale(pop, pop);
  g.globalAlpha = Math.max(0, Math.min(1, (1 - t) / 0.18)) * (it.dim ?? 1);
  g.font = it.font;
  const w = Math.min(it.maxW, g.measureText(it.text).width) + 26;
  const h = Math.max(34, Math.round((it.px ?? 17) * 2));
  const paper = 'rgba(255, 250, 253, 0.95)';
  roundRect(g, -w / 2, -h - 12, w, h, 14);
  g.fillStyle = paper;
  g.fill();
  g.lineWidth = 2.5;
  g.strokeStyle = it.color;
  g.stroke();
  g.beginPath();
  g.moveTo(-8, -13.5);
  g.lineTo(0, 0);
  g.lineTo(8, -13.5);
  g.closePath();
  g.fillStyle = paper;
  g.fill();
  g.beginPath();
  g.moveTo(-8, -12);
  g.lineTo(0, 0);
  g.lineTo(8, -12);
  g.stroke();
  g.fillStyle = '#3a1834';
  g.textBaseline = 'middle';
  const chars = [...String(it.text ?? '')];
  const shown = it.age * BUBBLE_CPS;
  if (shown >= chars.length) {
    g.textAlign = 'center';
    g.fillText(it.text, 0, -h / 2 - 12, it.maxW);
  } else {
    // 吹き出しの大きさは最初から全文ぶん。文字は左端から順に（長い文は、全文の幅で縮めたまま）
    const full = g.measureText(it.text).width;
    const sx = full > it.maxW ? it.maxW / full : 1;
    g.save();
    g.translate(-Math.min(full, it.maxW) / 2, -h / 2 - 12);
    g.scale(sx, 1);
    g.textAlign = 'left';
    const n = Math.floor(shown);
    const done = chars.slice(0, n).join('');
    g.fillText(done, 0, 0);
    if (n < chars.length) {
      const f = shown - n;
      g.globalAlpha *= f;
      g.fillText(chars[n], g.measureText(done).width, 3 * (1 - f));
    }
    g.restore();
  }
  g.restore();
}

// 敵が吸い取った経験値。量が多いほど大きく、濃く、ハートが増える
function drawExpGain(g, it, t) {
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
  g.restore();
}

// ハートが弾ける（絵）：ぽんと大きくなって、ふわっと広がりながら消える
function drawHeartBurst(g, it, t) {
  const im = it.image;
  if (!im) return;
  const pop = t < 0.18 ? 0.35 + 0.85 * easeOut(t / 0.18) : 1.2 + 0.25 * (t - 0.18);
  const s = it.size * pop;
  g.save();
  g.globalAlpha = Math.max(0, Math.min(1, (1 - t) / 0.45)) * it.alpha;
  g.translate(it.x, it.y);
  g.rotate(it.rot);
  g.drawImage(im, -s / 2, -s / 2, s, s);
  g.restore();
}

// レベルを吸われる（2026-12-12）：主人公の頭から「Lv」の玉が抜け出し、その子の部位へ吸いこまれていく。吸いこまれるほど速く・小さく
function drawLevelSuck(g, it) {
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

const DRAWERS = {
  heartBurst: drawHeartBurst,
  levelSuck: drawLevelSuck,
  damage: drawDamage,
  slash: drawSlash,
  impact: drawImpact,
  particles: drawParticles,
  breath: drawBreath,
  ring: drawRing,
  motes: drawMotes,
  swirl: drawSwirl,
  flow: drawFlow,
  cloud: drawCloud,
  glyph: drawGlyph,
  telegraph: drawTelegraph,
  beam: drawBeam,
  tether: drawTether,
  swallow: drawSwallow,
  tileMark: drawTileMark,
  callout: drawCallout,
  onoma: drawOnomaItem,
  bubble: drawBubble,
  expGain: drawExpGain
};

// 足元に描く種類（先に描く）と、文字の種類（最後に描く）
//   2026-12-23：HIT_KINDS は、当たった一瞬の印。キャラの体の上に、そのまま描く（ほかの演出は、体のうしろに見えるように抜く。ui/spriteClear.js）
const GROUND_KINDS = new Set(['glyph', 'tileMark', 'telegraph']);
const lvFont = (n) => (n >= 5 ? 15 : n >= 2 ? 17 : 19);
const TOP_KINDS = new Set(['damage', 'callout', 'bubble', 'expGain', 'onoma']);
const HIT_KINDS = new Set(['impact', 'slash']);
/** 描く順の組：under（床）→ over（体にかかる）→ hit（一瞬の印）→ text（文字） */
export function fxLayerOf(it) {
  if (GROUND_KINDS.has(it.kind)) return 'under';
  if (TOP_KINDS.has(it.kind)) return 'text';
  return HIT_KINDS.has(it.kind) || it.hit ? 'hit' : 'over';
}

const range = (v, lo, hi) => (Array.isArray(v) ? rand(v[0], v[1]) : (v ?? rand(lo, hi)));
const MAX_ITEMS = 240;
// 粒の予算（2026-12-04）：画面に生きている粒（burst・swirl・flow・particles など）がこれに近づくと、新しい演出の粒を減らす（重く・見づらくならないように）
//   budgetFrom 割を越えたら減らし始め、上限で minMul 倍まで。消すのではなく、新しい分を控えめに（音の重なりの抑えと同じ考え）
const PARTICLE_BUDGET = { max: 2400, from: 0.55, minMul: 0.2 };
// 上限を越えたとき、先に消してよい飾り（数字・ふきだし・予告は残す）
const EVICT_FIRST = new Set(['motes', 'particles', 'swirl', 'flow', 'cloud', 'ring', 'sparkle', 'impact', 'speedLines', 'breath', 'fog', 'flash', 'glyph', 'beam', 'slash']);
const partsOf = (it) => (Array.isArray(it.parts) ? it.parts.length : 0);
// 一度に出ている文字・吹き出しの上限（2026-12-02。被りすぎて主人公が見えなくならないように）
const CROWD = { callouts: 5, bubbles: 3 };
const B_ALPHA = 0.8;
// 大きな文字の順番待ち（2026-12-07）：同じあたりに、出たばかりの文字が max 個あれば、待って gap 秒ずつ順に出す。
//   技と絶頂の演出が一度に重ならないように（弾けた瞬間に、絶頂のしかた・擬音・刻まれたもの・技の文字が同時に来る）。
//   maxWait 秒より長く待ったものは、出さずに捨てる（ログには残っている）。pace: false の文字（数え上げの数字など）は待たない
const PACE = { fresh: 0.55, max: 2, live: 3, gap: 0.3, maxWait: 4, rx: 320, ry: 240 };   // live：同じあたりに同時に見えている文字の上限   // 吹き出しの濃さ（2026-12-06：少し透かす。よけずに、その子の頭の上に重ねて出すので）

export class BattleFx {
  // hearts: HeartFx / kissMarks: KissMarkLayer / getCam: () => { x, y } / getSettings: () => settings
  constructor(B, { hearts, kissMarks, getCam, getSettings }) {
    this.B = B;
    this.cfg = B.fx;
    this.fontFamily = B.ui.fontFamily;
    this.hearts = hearts;
    this.kissMarks = kissMarks;
    this.getCam = getCam;
    this.getSettings = getSettings;
    this.items = [];
    this.pending = [];
    this.calloutWait = [];   // 順番待ちの大きな文字（PACE）
    this.paceGap = 0;
    this.shake = null;
    this.tint = null;
    this.sinceTint = Infinity;
    this.washes = [];      // 画面全体の色（drawTint の層）
    this.screen = [];      // 画面に重ねる集中線・閃光（drawScreen の層）
    this.offset = { x: 0, y: 0 };   // 画面の揺れ。ドット層の描画にも渡す
  }

  get reduced() {
    return this.getSettings().flashback === 'reduced';
  }

  // 粒子の数。演出を控えめにする設定では減らす
  n(count) {
    return Math.max(1, Math.round((count ?? 8) * (this.reduced ? 0.4 : 1) * this.budgetMul()));
  }

  /** 生きている粒の数（items の parts の合計。push・update で数え直す） */
  liveParts() {
    return this.partCount ?? 0;
  }

  /** 粒の予算からの倍率：混んでいるほど、新しい演出の粒を減らす（1 〜 minMul） */
  budgetMul() {
    const P = PARTICLE_BUDGET;
    const live = this.liveParts();
    const from = P.max * P.from;
    if (live <= from) return 1;
    return Math.max(P.minMul, 1 - (1 - P.minMul) * Math.min(1, (live - from) / (P.max - from)));
  }

  push(item) {
    if (this.items.length >= MAX_ITEMS) {
      // 上限：いちばん古い飾りから消す（数字・ふきだし・予告は、なるべく残す）
      const k = this.items.findIndex((it) => EVICT_FIRST.has(it.kind));
      const [gone] = this.items.splice(k >= 0 ? k : 0, 1);
      this.partCount = Math.max(0, (this.partCount ?? 0) - partsOf(gone));
    }
    this.items.push(item);
    this.partCount = (this.partCount ?? 0) + partsOf(item);
  }

  /** 画面での大きさの倍率（遠近で、奥ほど小さい） */
  scaleAt(wx, wy) {
    if (!viewZoom.persp.on) return viewZoom.k ?? 1;
    const r = this.toScreenRaw(wx, wy);
    return viewZoom.persp.ground(r.x, r.y).s * (viewZoom.k ?? 1);
  }

  /**
   * 数字の置き場所（2026-12-22）：いま出ている数字と、消えるまで重ならない、いちばん近いずらし先 [ox, oy]。
   *   前は、出た瞬間の、マップの上での近さだけを見ていた（縦に並んだ 2 人の数字が、遠近で寄って、昇るうちに重なっていた）。
   *   どこも空いていなければ、重なりのいちばん少ない所
   *   2026-12-23：主人公と女の子の顔も、よける（だれがどこにいるか、分かるように）。「+○ EXP」の数字も、同じ置き方
   */
  damageSlot(it) {
    const DT = 0.12;
    const track = (d, ox, oy) => {   // これから先の四角（DT 秒ごと。消えかけは数えない）
      const p = this.toScreen(d.x + ox, d.y + oy);
      const s = this.scaleAt(d.x + ox, d.y + oy);
      const hw = damageHalfW(d) * s;
      const hh = (d.style ? d.style.size * 0.55 : d.big ? 17 : 14) * s;
      const out = [];
      for (let a = d.age; a < d.life * 0.85; a += DT) out.push({ x: p.x + (d.dx ?? 0) * s, y: p.y - damageRise(d, a / d.life) * s, hw, hh });
      return out;
    };
    const faces = this.faceRects();
    const live = this.items.filter((d) => (d.kind === 'damage' || d.kind === 'expGain') && d.age < d.life * 0.85 && Math.abs(d.x - it.x) < 420 && Math.abs(d.y - it.y) < 420).map((d) => track(d, 0, 0));
    if (!live.length && !faces.length) return DAMAGE_SLOTS[0];
    let best = DAMAGE_SLOTS[0];
    let least = Infinity;
    for (const slot of DAMAGE_SLOTS) {
      const me = track(it, slot[0], slot[1]);
      let sum = 0;
      for (const o of live) {
        for (let i = 0; i < Math.min(o.length, me.length); i++) {
          const w = o[i].hw + me[i].hw - Math.abs(o[i].x - me[i].x);
          const h = o[i].hh + me[i].hh - Math.abs(o[i].y - me[i].y);
          if (w > 0 && h > 0) sum += w * h;
        }
        if (sum >= least) break;
      }
      for (const f of faces) {
        if (sum >= least) break;
        for (const m of me) {
          const w = Math.min(m.x + m.hw, f.x1) - Math.max(m.x - m.hw, f.x0);
          const h = Math.min(m.y + m.hh, f.y1) - Math.max(m.y - m.hh, f.y0);
          if (w > 0 && h > 0) sum += w * h * FACE_COST;
        }
      }
      if (sum === 0) return slot;
      if (sum < least) { least = sum; best = slot; }
    }
    return best;
  }

  /** 主人公と、見えている女の子の顔のあたり（画面の四角） */
  faceRects() {
    const out = (this.getObstacles?.().girls ?? []).map((o) => { const s = o.s ?? 1; return { x0: o.x - 15 * s, x1: o.x + 15 * s, y0: o.y - 92 * s, y1: o.y - 56 * s }; });
    const h = this.getHero?.();
    if (h) {
      const a = this.toScreen(h.x, h.top);
      const b = this.toScreen(h.x, h.feet);
      const tall = b.y - a.y;
      out.push({ x0: a.x - tall * 0.16, x1: a.x + tall * 0.16, y0: a.y + tall * 0.08, y1: a.y + tall * 0.46 });
    }
    return out;
  }

  // ワールド座標 → 画面の論理座標
  toScreen(wx, wy) {
    return viewZoom.apply(this.toScreenRaw(wx, wy));   // 限界の寄り（2026-12-01。ui/viewZoom.js）
  }

  /** ワールド座標 → 寄っていない画面の座標 */
  toScreenRaw(wx, wy) {
    const cam = this.getCam();
    return { x: wx - Math.round(cam.x + this.offset.x), y: wy - Math.round(cam.y + this.offset.y) };
  }

  handle(e) {
    this.pending.push({ t: e.delay ?? 0, fn: () => this.fire(e) });
  }

  fire(e) {
    const c = this.cfg;
    switch (e.type) {
      case 'damage': {
        // 2026-12-04：たくさん吸われて数字が重なると読めないので、近くにまだ残っている数字があれば、空いている場所へばらす（2026-12-22：damageSlot）
        const it = {
          kind: 'damage', x: e.x, y: e.y, x0: e.x, y0: e.y, dx: rand(-8, 8), text: this.limitLabel && typeof e.text === 'string' ? e.text.replace(/^我慢/, '絶頂ゲージ') : e.text,   // 限界：我慢は絶頂ゲージ（2026-12-01）
          color: STYLE_COLORS[e.style] ?? e.color ?? '#ffffff',
          icon: e.icon ?? STYLE_ICON[e.style] ?? null, attr: e.attr ?? null, big: Boolean(e.big),   // 失った能力のアイコン（2026-11-30）
          font: `bold ${e.big ? 30 : 24}px ${this.fontFamily}`, age: 0, life: e.slow ? 1.7 : e.icon || STYLE_ICON[e.style] === 'maxMp' || e.style === 'guard' || e.style === 'resist' || e.style === 'rp' ? 1.4 : 0.95   // slow：ゆっくり押し当てる子の、じわっと残る数字
        };
        const [ox, oy] = this.damageSlot(it);
        it.x += ox;
        it.y += oy;
        this.push(it);
        break;
      }
      case 'slash': {
        const len = Math.hypot(e.dx, e.dy) || 1;
        this.push({
          kind: 'slash', cx: e.x - (e.dx / len) * 30, cy: e.y - (e.dy / len) * 30,
          r: 58, base: Math.atan2(e.dy, e.dx), age: 0, life: 0.24
        });
        break;
      }
      case 'impact':
        this.push({
          kind: 'impact', x: e.x, y: e.y, size: e.size ?? 34, color: e.color ?? '#fff0b8',
          rot: rand(0, 1), age: 0, life: e.life ?? 0.22
        });
        break;
      case 'sparks':
        this.push({
          kind: 'particles', hit: true, x: e.x, y: e.y, gravity: 380, alpha: 1, age: 0, life: 0.38,
          parts: makeParticles(e.count ?? 8, 90, 240, 2, 4, [e.color ?? '#fff0b8', '#ffffff'])
        });
        break;
      case 'poof':
        this.push({
          kind: 'particles', x: e.x, y: e.y, gravity: -70, alpha: 0.8, age: 0, life: 0.75,
          parts: makeParticles(16, 50, 190, 4, 10, ['#ff9ccf', '#ff5fa8', '#ffffff'])
        });
        break;
      case 'sparkle':
        this.push({
          kind: 'particles', x: e.x, y: e.y, gravity: -20, alpha: 0.9, age: 0, life: 0.95,
          parts: makeParticles(12, 20, 70, 2, 4, [e.color ?? '#ffb3d9', '#ffffff', '#ff7ac0'], -Math.PI / 2, Math.PI)
        });
        break;
      case 'ring':
        this.push({
          kind: 'ring', x: e.x, y: e.y, r: e.r ?? 50, color: e.color ?? '#ffc2e0',
          width: e.width ?? 4, squash: e.squash ?? 1, alpha: e.alpha ?? 0.45,
          fill: e.fill ?? false, glow: e.glow ?? false, shrink: e.shrink ?? false, r1: e.r1, age: 0, life: e.life ?? 0.32
        });
        break;
      case 'breath': {
        const dx = e.to.x - e.from.x;
        const dy = e.to.y - e.from.y;
        const len = Math.hypot(dx, dy) || 1;
        const puffs = Array.from({ length: 9 }, (_, i) => {
          const sp = rand(120, 190);
          return {
            d: i * 0.05, life: 0.65,
            vx: (dx / len) * sp + rand(-20, 20), vy: (dy / len) * sp + rand(-20, 20),
            r0: 8, r1: rand(26, 40)
          };
        });
        this.push({ kind: 'breath', x: e.from.x, y: e.from.y, color: e.color ?? '#ff9ccf', puffs, age: 0, life: 1.1 });
        break;
      }
      case 'expGain': {
        const style = expPopupStyle(e.amount, e.ref, { lowRatio: e.low ?? 0.01, tMax: e.tMax ?? 1 });
        const got = {
          kind: 'expGain', x: e.x, y: e.y, text: expPopupText(e.amount), style,
          font: `900 ${style.size}px ${this.fontFamily}`, age: 0, life: style.life
        };
        const [ox, oy] = this.damageSlot(got);
        got.x += ox;
        got.y += oy;
        this.push(got);
        if (style.t > 0.55) {
          this.fireBurst({
            x: e.x, y: e.y, shapes: ['heart', 'heartLine'], colors: [style.color, '#e6d6ff', '#ff4fa3'],
            count: Math.round(6 + 14 * style.t), speed: [80, 200], size: [5, 10], life: 0.9, gravity: -60, glow: true
          });
        }
        break;
      }
      case 'burst':
        this.fireBurst(e);
        break;
      case 'swirl':
        this.fireSwirl(e);
        break;
      case 'flow':
        this.fireFlow(e);
        break;
      case 'cloud':
        this.fireCloud(e);
        break;
      case 'glyph':
        this.push({
          kind: 'glyph', x: e.x, y: e.y, r: e.r ?? 60, color: e.color ?? '#ff7ac0', sub: e.sub ?? e.color ?? '#ffd6ec',
          style: e.style ?? 'heart', mark: e.mark ?? 'heart', squash: e.squash ?? 0.42, spin: e.spin ?? 1.2,
          alpha: (e.alpha ?? 0.85) * (this.reduced ? 0.6 : 1), age: 0, life: e.life ?? 1.4
        });
        break;
      case 'telegraph':
        this.push({
          kind: 'telegraph', from: e.from, to: e.to, color: e.color ?? '#ff7ac0', width: e.width ?? 10,
          alpha: e.alpha ?? 0.8, age: 0, life: e.life ?? 1.0
        });
        break;
      case 'beam':
        this.push({
          kind: 'beam', from: e.from, to: e.to, color: e.color ?? '#ff3d7a', width: e.width ?? 14, alpha: e.alpha ?? 1,
          age: 0, life: e.life ?? 1.0
        });
        break;
      case 'tether':   // 鎖・リード・操り糸・鞭（2026-12-17。battle/combatSkillOwn.js）。beats：拍の時刻（出てからの秒）
        this.push({
          kind: 'tether', from: e.from, to: e.to, color: e.color ?? '#ff7ac0', style: e.style ?? 'chain', beats: e.beats ?? [],
          age: 0, life: e.life ?? 1.6
        });
        break;
      case 'swallow':   // 冒険者を丸呑みにする触手（2026-12-17。battle/combatNpcAbsorb.js）。x・y：足もと・h：背の高さ・color：その子の色
        this.push({ kind: 'swallow', x: e.x, y: e.y, h: e.h ?? 100, color: e.color ?? '#ff6fb8', age: -(e.delay ?? 0), life: SWALLOW.life });
        break;
      case 'tileMark':
        this.push({
          kind: 'tileMark', x: e.x, y: e.y, size: e.size ?? this.B.tile.size, color: e.color ?? '#ff7ac0',
          alpha: e.alpha ?? 0.8, age: 0, life: e.life ?? 1.0
        });
        break;
      case 'callout': {
        // 2026-12-02：出すぎない。同じ文字はまとめ、重なるなら上へずらし、多すぎるときは古いものから早く消す
        //   2026-12-16：オノマトペらしい言葉は桃色のオノマトペの書体・絶頂にかかわる強い言葉は太い書体で大きく
        const onoma = e.onoma ?? isOnomaText(e.text);
        const strong = !onoma && (e.strong ?? ((e.size ?? 30) >= 20 && isStrongText(e.text)));   // 2026-12-22：20px より小さい説明の札は、太い書体にしない（白いふちで、つぶれて読めなかった）
        const size = Math.round((e.size ?? 30) * (strong ? 1.22 : onoma ? 1.1 : 1));
        const live = this.items.filter((it) => it.kind === 'callout' && it.age < it.life * 0.8);
        if (live.some((it) => it.text === e.text && it.age < it.life * 0.6)) break;
        if (this.calloutWait.some((w) => w.e.text === e.text)) break;
        // 2026-12-07：同じあたりが混んでいれば、順番を待つ（PACE）
        if (e.pace !== false && !e.paced && (this.calloutCrowd(e) >= PACE.max || this.calloutWait.some((w) => this.near(w.e, e)))) {
          this.calloutWait.push({ e, wait: 0 });
          break;
        }
        const w = String(e.text ?? '').length * size * 0.95;
        let y = e.y;
        for (let guard = 0; guard < 5; guard++) {
          const hit = live.find((it) => Math.abs(it.x - e.x) < (w + it.w) / 2 && Math.abs((it.y - it.rise * Math.min(1, it.age / Math.max(0.01, it.life))) - y) < (size + it.size) * 0.6);
          if (!hit) break;
          y = hit.y - hit.rise * Math.min(1, hit.age / Math.max(0.01, hit.life)) - (size + hit.size) * 0.62;
        }
        const MAXC = CROWD.callouts;
        if (live.length >= MAXC) live.sort((a, b) => b.age - a.age).slice(0, live.length - MAXC + 1).forEach((it) => { it.life = Math.min(it.life, it.age + 0.3); });
        this.push({
          kind: 'callout', x: e.x, y, text: e.text, color: e.color ?? '#ff7ac0', w, size, onoma,
          font: strong ? `${size}px ${FONT.strong}` : `bold ${size}px ${this.fontFamily}`, rise: e.rise ?? 34, wobble: e.wobble ?? 0.05,
          age: 0, life: e.life ?? 1.1
        });
        break;
      }
      case 'breathFog': {
        // 吐息の曇り（2026-11-30）：画面のふちが、甘い息で曇る。重なると濃く・長く
        if (this.reduced) break;
        const old = this.screen.find((it) => it.kind === 'fog');
        const k = Math.min(1, (old?.k ?? 0) * (old ? Math.max(0, 1 - old.age / old.life) : 0) + (e.k ?? 0.6));
        if (old) this.screen.splice(this.screen.indexOf(old), 1);
        this.screen.push({ kind: 'fog', k, seed: Math.floor(Math.random() * 100000), age: 0, life: 2.6 + 1.6 * k });
        break;
      }
      case 'onoma': {
        // オノマトペ（2026-12-16）：同じ言葉が近くに出ていれば出さない。多すぎれば古いものから
        const live = this.items.filter((it) => it.kind === 'onoma');
        if (live.some((it) => it.text === e.text && it.age < 0.3 && Math.abs(it.x - e.x) < 50)) break;
        if (live.length >= 6) live.sort((a, b) => b.age - a.age)[0].life = 0;
        this.push({ kind: 'onoma', x: e.x, y: e.y, text: e.text, size: e.size ?? 22, strong: e.strong ?? null, rot: e.rot ?? (Math.random() - 0.5) * 0.26, rise: e.rise ?? 18, age: -(e.delay ?? 0), life: e.life ?? 0.95 });
        break;
      }
      case 'bubble': {
        // ほかの吹き出しと重なるなら、重ならなくなるまで上へ（幅は文字数からの目安）
        const strongB = isStrongText(e.text);   // 絶頂にかかわる言葉は、大きめに（2026-12-16）
        const size = Math.round((e.size ?? 17) * (strongB ? 1.3 : 1));
        const w = Math.min((e.maxW ?? 360) * (strongB ? 1.2 : 1), String(e.text ?? '').length * size) + 26;
        // 2026-12-02：同じ子（ほぼ同じ場所）の前の吹き出しは、すぐ消す。多すぎるときは古いものから
        const liveB = this.items.filter((it) => it.kind === 'bubble' && it.age < it.life * 0.85);
        if (liveB.some((it) => it.text === e.text && it.age < it.life * 0.6)) break;   // 同じ台詞が、まだ出ている（2026-12-04）
        for (const it of liveB) if (Math.abs(it.x - e.x) < 12 && Math.abs(it.y0 - e.y) < 12) it.life = Math.min(it.life, it.age + 0.15);
        const keepB = liveB.filter((it) => it.life > it.age + 0.2);
        if (keepB.length >= CROWD.bubbles) keepB.sort((a, b) => b.age - a.age).slice(0, keepB.length - CROWD.bubbles + 1).forEach((it) => { it.life = Math.min(it.life, it.age + 0.25); });
        // 2026-12-06：ほかの吹き出しと重なっても、上へずらさない（キャラが多いと、上へ行き過ぎて、だれの台詞か分からなかった）。少し透かして、その子の頭の上に
        const y = e.y;
        this.push({
          kind: 'bubble', x: e.x, y, y0: e.y, text: e.text, color: strongB ? '#ff3f9e' : e.color ?? '#ff7ac0', w, px: size, strong: strongB,
          font: `bold ${size}px ${FONT.speech}`, maxW: (e.maxW ?? 360) * (strongB ? 1.2 : 1), age: 0, life: e.life ?? Math.max(2.2, String(e.text ?? '').length / BUBBLE_CPS + 2.4)   // 文字送りのぶん、長く残す（2026-11-30）
        });
        break;
      }
      case 'wash':
        if (this.reduced && e.mode === 'full') break;
        this.washes.push({
          color: e.color ?? '#ff78b4', alpha: (e.alpha ?? 0.2) * (this.reduced ? 0.5 : 1),
          mode: e.mode ?? 'edge', inSec: e.inSec ?? 0.15, age: 0, life: e.life ?? 0.9
        });
        break;
      case 'speedLines':
        if (this.reduced) break;
        this.screen.push({
          kind: 'speedLines', color: e.color ?? '#ffffff', count: e.count ?? 46, alpha: e.alpha ?? 0.55,
          x: e.x, y: e.y, seed: Math.floor(Math.random() * 100000), age: 0, life: e.life ?? 0.45
        });
        break;
      case 'flash':
        if (this.reduced) break;
        this.screen.push({ kind: 'flash', color: e.color ?? '#ffffff', alpha: Math.min(c.flashMaxAlpha ?? 1, e.alpha ?? 0.35), age: 0, life: e.life ?? 0.25 });   // 目に負担がないよう、強さに上限
        break;
      case 'hearts': {
        if (this.reduced) break;
        const s = this.toScreen(e.x, e.y);
        this.hearts.burst({ x: s.x, y: s.y, count: e.count ?? 8, size: e.size ?? 1, color: e.color });
        break;
      }
      case 'bindHeartWave': {
        if (this.reduced) break;
        const s = this.toScreen(e.x, e.y);
        this.hearts.bindHeartWave({ x: s.x, y: s.y, color: e.color });
        break;
      }
      case 'stream': {
        if (this.reduced) break;
        this.hearts.stream({
          from: this.toScreen(e.from.x, e.from.y),
          to: this.toScreen(e.to.x, e.to.y),
          count: e.count ?? 12, size: e.size ?? 0.55, durSec: e.durSec ?? 0.5, arcPx: e.arcPx ?? 60
        });
        break;
      }
      case 'heartProjectile': {
        if (this.reduced) break;
        this.hearts.projectile({
          from: this.toScreen(e.from.x, e.from.y),
          to: this.toScreen(e.to.x, e.to.y),
          durSec: e.durSec ?? 0.8,
          arcPx: e.arcPx ?? 80,
          size: e.size ?? 1
        });
        break;
      }
      case 'heartBurst': {   // 弾けるハート（絵）。x, y：ワールド座標・size：大きさ（px）
        if (this.reduced) break;
        const im = heartBurstImages.length ? pick(heartBurstImages) : null;
        if (im) this.push({ kind: 'heartBurst', x: e.x, y: e.y, size: e.size ?? 180, image: im, rot: rand(-0.25, 0.25), alpha: e.alpha ?? 0.95, age: 0, life: e.life ?? 0.9 });
        else this.fireBurst({ x: e.x, y: e.y, shapes: ['heart', 'heartLine'], colors: ['#ff4fa3', '#ffd6ec', '#ff9fd0'], count: 18, speed: [80, 220], size: [5, 11], life: 0.9, gravity: -40, glow: true });
        break;
      }
      case 'levelSuck': {   // レベルを吸われる：from（主人公の頭）→ to（その子の部位）。levels：吸われた Lv の数字の列
        const levels = (e.levels ?? []).slice(0, 8);
        const tokens = (levels.length ? levels : [null]).map((lv, i) => ({
          text: lv == null ? (e.label ?? 'EXP') : `Lv ${lv}`, gold: lv != null, delay: i * (e.gap ?? 0.13), ox: rand(-18, 18), phase: rand(0, Math.PI * 2)
        }));
        const liftSec = e.liftSec ?? 0.28;
        const flySec = e.flySec ?? 0.55;
        this.push({
          kind: 'levelSuck', from: e.from, to: e.to, tokens, color: e.color ?? '#ff4fa3', arc: e.arc ?? 46, liftSec, flySec,
          font: `900 ${lvFont(levels.length)}px ${this.fontFamily}`, age: 0, life: liftSec + flySec + (tokens.length - 1) * (e.gap ?? 0.13) + 0.05
        });
        break;
      }
      case 'kiss':
        if (this.getSettings().kissMarks !== false) {
          this.kissMarks.stamp({
            target: 'screen'
          });
        }
        break;
      case 'tint':
        if (!this.reduced && this.sinceTint >= c.tintMinSec) {
          this.tint = { age: 0 };
          this.sinceTint = 0;
        }
        break;
      case 'shake':
        if (!this.reduced && this.getSettings().screenShake !== false) {
          const amp = c.shake.px * Math.min(c.shake.maxPower ?? Infinity, e.power ?? 1);   // 目に負担がないよう、強さに上限
          // 揺れの最中に弱い揺れが来ても、強い方を残す
          if (!this.shake || amp >= this.shake.amp * (1 - this.shake.age / c.shake.sec)) {
            this.shake = { age: 0, amp };
          }
        }
        break;
      default:
        break;
    }
  }

  // 一点から飛び散る粒子
  fireBurst(e) {
    const colors = e.colors ?? [e.color ?? '#ff7ac0'];
    const count = this.n(e.count);
    const base = e.angle ?? -Math.PI / 2;
    const spread = e.spread ?? Math.PI * 2;
    const parts = Array.from({ length: count }, () => {
      const a = base + (Math.random() - 0.5) * spread;
      const sp = range(e.speed, 60, 200);
      return {
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: range(e.size, 5, 10), color: pick(colors), shape: e.shapes ? pick(e.shapes) : null,
        rot: rand(0, Math.PI * 2), spin: rand(-1, 1) * (e.spin ?? 3),
        delay: rand(0, e.stagger ?? 0), life: range(e.life, 0.5, 0.9),
        sway: e.sway ?? 0, swayHz: rand(3, 6), phase: rand(0, 6)
      };
    });
    const life = Math.max(...parts.map((p) => p.delay + p.life));
    this.push({
      kind: 'motes', x: e.x, y: e.y, shape: e.shape ?? 'heart', parts,
      gravity: e.gravity ?? 0, drag: e.drag ?? 2.2, glow: e.glow ?? false, grow: e.grow ?? 0,
      fadeIn: e.fadeIn ?? 0.05, alpha: e.alpha ?? 1, age: 0, life
    });
  }

  // 中心のまわりを回る粒子。r0 > r1 なら吸い込まれ、r0 < r1 なら広がる
  fireSwirl(e) {
    const colors = e.colors ?? [e.color ?? '#ff7ac0'];
    const count = this.n(e.count ?? 12);
    const life = e.life ?? 1.0;
    const stagger = e.stagger ?? 0.15;
    const parts = Array.from({ length: count }, (_, i) => ({
      angle: (i / count) * Math.PI * 2 + rand(-0.2, 0.2),
      size: range(e.size, 5, 9), color: pick(colors), shape: e.shapes ? pick(e.shapes) : null,
      delay: rand(0, stagger), life: life * rand(0.8, 1)
    }));
    this.push({
      kind: 'swirl', x: e.x, y: e.y, r0: e.r0 ?? 90, r1: e.r1 ?? 20, turns: e.turns ?? 1.2,
      dirSign: e.clockwise === false ? -1 : 1, squash: e.squash ?? 0.55, rise: e.rise ?? 0,
      shape: e.shape ?? 'heart', glow: e.glow ?? false, alpha: e.alpha ?? 1, parts, age: 0,
      life: life + stagger
    });
  }

  // from から to へ、間をあけて流れていく粒子
  fireFlow(e) {
    const colors = e.colors ?? [e.color ?? '#ff7ac0'];
    const count = this.n(e.count ?? 10);
    const life = e.life ?? 0.6;
    const span = e.spanSec ?? 0.4;
    const parts = Array.from({ length: count }, (_, i) => ({
      delay: (i / count) * span, life: life * rand(0.85, 1.1),
      size: range(e.size, 5, 9), color: pick(colors), shape: e.shapes ? pick(e.shapes) : null,
      waves: rand(1, 2.5), phase: rand(0, 6), offset: rand(-1, 1) * (e.spread ?? 6),
      arcMul: rand(0.7, 1.2), rot: rand(0, 6), spin: rand(-2, 2)
    }));
    this.push({
      kind: 'flow', from: e.from, to: e.to, shape: e.shape ?? 'heart', arc: e.arc ?? 40,
      wobble: e.wobble ?? 10, ease: e.ease ?? true, glow: e.glow ?? false, alpha: e.alpha ?? 1,
      parts, age: 0, life: span + life * 1.1
    });
  }

  // 色つきの霧・吐息
  fireCloud(e) {
    const colors = e.colors ?? [e.color ?? '#ff9ccf'];
    const count = this.n(e.count ?? 10);
    const life = e.life ?? 1.0;
    const span = e.spanSec ?? 0.45;
    const [r0, r1] = e.r ?? [10, 40];
    const puffs = Array.from({ length: count }, (_, i) => ({
      delay: (i / count) * span, life: life * rand(0.8, 1.15), color: pick(colors),
      r0: r0 * rand(0.7, 1.2), r1: r1 * rand(0.75, 1.25),
      ox: rand(-1, 1) * (e.spread ?? 26), oy: rand(-1, 1) * (e.spread ?? 26) * 0.6, lift: rand(0, e.lift ?? 14)
    }));
    this.push({
      kind: 'cloud', from: e.from, to: e.to ?? e.from, puffs, alpha: (e.alpha ?? 0.55) * (this.reduced ? 0.6 : 1),
      age: 0, life: span + life * 1.2
    });
  }

  // dtSec は共通タイマーの値（ポーズ中は 0）
  /** 同じあたり（PACE.rx・ry）か */
  near(a, b) {
    return Math.abs((a.x ?? 0) - (b.x ?? 0)) < PACE.rx && Math.abs((a.y ?? 0) - (b.y ?? 0)) < PACE.ry;
  }

  /** 同じあたりに、出たばかりの大きな文字がいくつあるか */
  calloutCrowd(e) {
    const near = this.items.filter((it) => it.kind === 'callout' && it.age < it.life * 0.85 && this.near(it, e));
    return near.length >= PACE.live ? Infinity : near.filter((it) => it.age < PACE.fresh).length;
  }

  /** 順番待ちの文字を、空いたら古いものから 1 つずつ出す（gap 秒あけて）。待ちすぎたものは捨てる */
  updatePace(dtSec) {
    this.paceGap = Math.max(0, this.paceGap - dtSec);
    for (const w of this.calloutWait) w.wait += dtSec;
    this.calloutWait = this.calloutWait.filter((w) => w.wait <= PACE.maxWait);
    if (this.paceGap > 0) return;
    const i = this.calloutWait.findIndex((w) => this.calloutCrowd(w.e) < PACE.max);
    if (i < 0) return;
    const [w] = this.calloutWait.splice(i, 1);
    this.paceGap = PACE.gap;
    this.fire({ ...w.e, paced: true });
  }

  update(dtSec) {
    const c = this.cfg;
    for (const p of this.pending) p.t -= dtSec;
    const ready = this.pending.filter((p) => p.t <= 0);
    this.pending = this.pending.filter((p) => p.t > 0);
    for (const p of ready) p.fn();
    this.updatePace(dtSec);

    for (const it of this.items) it.age += dtSec;
    this.items = this.items.filter((it) => it.age < it.life);
    this.partCount = this.items.reduce((a, it) => a + partsOf(it), 0);   // 粒の予算（budgetMul）
    for (const w of this.washes) w.age += dtSec;
    this.washes = this.washes.filter((w) => w.age < w.life);
    for (const it of this.screen) it.age += dtSec;
    this.screen = this.screen.filter((it) => it.age < it.life);

    this.sinceTint += dtSec;
    if (this.tint) {
      this.tint.age += dtSec;
      if (this.tint.age >= c.tintSec) this.tint = null;
    }
    if (this.shake) {
      this.shake.age += dtSec;
      if (this.shake.age >= c.shake.sec) this.shake = null;
    }
    if (this.shake) {
      const k = 1 - this.shake.age / c.shake.sec;
      const t = this.shake.age;
      this.offset = { x: Math.sin(t * 90) * this.shake.amp * k, y: Math.cos(t * 73) * this.shake.amp * k * 0.6 };
    } else {
      this.offset = { x: 0, y: 0 };
    }
    // 酔いの揺れ（とろけバニー。main.js が毎フレーム sway に入れる）
    if (this.sway) this.offset = { x: this.offset.x + this.sway.x, y: this.offset.y + this.sway.y };
  }

  // 画面全体の色
  drawWashes(g) {
    if (this.washes.length === 0) return;
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    g.save();
    for (const w of this.washes) {
      const t = w.age / w.life;
      const a = w.alpha * Math.min(1, w.age / Math.max(0.01, w.inSec)) * (1 - t * t);
      if (a <= 0.003) continue;
      g.globalAlpha = a;
      if (w.mode === 'full') {
        g.fillStyle = w.color;
        g.fillRect(0, 0, lw, lh);
        continue;
      }
      // 片側だけ（2026-11-29。遠距離攻撃が当たった向き）：その辺から、画面の 45% まで薄れていく
      if (w.mode === 'left' || w.mode === 'right' || w.mode === 'top' || w.mode === 'bottom') {
        const horiz = w.mode === 'left' || w.mode === 'right';
        const span = (horiz ? lw : lh) * 0.45;
        const x0 = w.mode === 'left' ? 0 : w.mode === 'right' ? lw : 0;
        const y0 = w.mode === 'top' ? 0 : w.mode === 'bottom' ? lh : 0;
        const x1 = w.mode === 'left' ? span : w.mode === 'right' ? lw - span : 0;
        const y1 = w.mode === 'top' ? span : w.mode === 'bottom' ? lh - span : 0;
        const lin = horiz ? g.createLinearGradient(x0, 0, x1, 0) : g.createLinearGradient(0, y0, 0, y1);
        lin.addColorStop(0, w.color);
        lin.addColorStop(1, `${w.color}00`);
        g.fillStyle = lin;
        g.fillRect(0, 0, lw, lh);
        continue;
      }
      const grad = g.createRadialGradient(lw / 2, lh / 2, lh * 0.25, lw / 2, lh / 2, lh * 0.95);
      grad.addColorStop(0, `${w.color}00`);
      grad.addColorStop(1, w.color);
      g.fillStyle = grad;
      g.fillRect(0, 0, lw, lh);
    }
    g.restore();
  }

  // 画面の端を桃色にする膜。ゆっくり出て、一方向に薄れる（点滅しない）
  drawTint(g) {
    this.drawWashes(g);
    if (!this.tint) return;
    const c = this.cfg;
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    const t = this.tint.age / c.tintSec;
    const alpha = c.tintAlpha * (1 - t) * Math.min(1, this.tint.age / 0.15);
    const grad = g.createRadialGradient(lw / 2, lh / 2, lh * 0.3, lw / 2, lh / 2, lh * 0.95);
    grad.addColorStop(0, 'rgba(255, 120, 180, 0)');
    grad.addColorStop(1, `rgba(255, 120, 180, ${alpha})`);
    g.save();
    g.fillStyle = grad;
    g.fillRect(0, 0, lw, lh);
    g.restore();
  }

  // ワールド座標の演出（ダメージ数字・斬撃・火花など）
  //   part（2026-11-24）：'fx' はハート・火花など、'text' は数字と吹き出し（チャームポイントの絵を、そのあいだに描く）。'all' は両方
  //   2026-12-23：'fx' を分けて描くときは 'under'（床）・'over'（体にかかる）・'hit'（当たった一瞬の印）。fxLayerOf
  drawWorld(g, part = 'all') {
    if (viewZoom.persp.on) { this.drawWorldPersp(g, part); return; }
    const cam = this.getCam();
    g.save();
    viewZoom.transform(g);   // 限界の寄り（2026-12-01）
    g.translate(-Math.round(cam.x + this.offset.x), -Math.round(cam.y + this.offset.y));
    if (part !== 'text') {
      if (part !== 'over' && part !== 'hit') for (const it of this.items) if (GROUND_KINDS.has(it.kind)) DRAWERS[it.kind](g, it, it.age / it.life);
      if (part !== 'under') for (const it of this.items) {
        const layer = fxLayerOf(it);
        if (layer !== 'over' && layer !== 'hit') continue;
        if ((part === 'over' || part === 'hit') && layer !== part) continue;
        if (it.kind === 'swallow') {   // 丸呑みの触手：主人公より奥なら、主人公の姿の所は描かない（ワールドの座標で）
          const h = this.getHero?.();
          g.save();
          if (h && h.feet > it.y + 1) { const half = Math.max(18, (h.feet - h.top) * 0.34); g.beginPath(); g.rect(it.x - 4000, it.y - 4000, 8000, 8000); g.rect(h.x - half, h.top - 10, half * 2, h.feet - h.top + 14); g.clip('evenodd'); }
          DRAWERS.swallow(g, it, it.age / it.life);
          g.restore();
          continue;
        }
        DRAWERS[it.kind]?.(g, it, it.age / it.life);
      }
    }
    // 文字（数字・吹き出し）は、半 3D の傾きの縮みを打ち消して、まっすぐ（2026-12-02）
    if (part === 'text' || part === 'all') {
      this.layoutText();   // 2026-12-04：重ならないように並べ直す
      for (const it of this.items) {
        if (!TOP_KINDS.has(it.kind)) continue;
        const q = it.layDy || it.layDim < 1 ? { ...it, y: it.y + (it.layDy ?? 0) / (it.layK ?? 1), dim: Math.min(it.dim ?? 1, it.layDim ?? 1) } : it;
        g.save();
        viewZoom.upright(g, q.x ?? 0, q.y ?? 0);
        DRAWERS[it.kind](g, q, it.age / it.life);
        g.restore();
      }
    }
    g.restore();
  }

  /**
   * 遠近（2026-12-02。ui/perspective.js）：演出の点（x, y・from・to）をカメラで写して、画面の座標で描く。
   *   大きさは変えない（主人公のまわりでは、ほぼ同じ大きさ）。文字は、そのまままっすぐ
   */
  drawWorldPersp(g, part) {
    const P = (pt) => (pt && typeof pt.x === 'number' ? { ...pt, ...this.toScreen(pt.x, pt.y) } : pt);
    const proj = (it) => {
      const at = anchorOf(it);
      const q = this.toScreen(at.x, at.y);
      const o = { ...it, x: q.x, y: q.y };
      if (it.cx != null) { o.cx = q.x; o.cy = q.y; }   // 斬撃（2026-12-23：前は、写していなくて、画面の外に描かれていた）
      if (it.from) o.from = P(it.from);
      if (it.to) o.to = P(it.to);
      return o;
    };
    // 2026-12-02：奥ほど小さく（s）。地面に置くもの（寝た輪・魔法陣・床の印）は、遠近で寝かせる（縦を k 倍）
    const cam3 = viewZoom.persp;
    const LINE_KINDS = new Set(['beam', 'flow', 'telegraph', 'levelSuck', 'tether', 'cloud']);   // 両端の点を写すもの：大きさは変えない
    const draw = (it) => {
      const q = proj(it);
      const at = anchorOf(it);
      const raw = this.toScreenRaw(at.x, at.y);
      if (LINE_KINDS.has(it.kind)) {
        if (it.kind === 'cloud') q.sc = cam3.ground(raw.x, raw.y).s * viewZoom.k;   // 煙：玉の大きさだけ、奥行きに合わせる
        DRAWERS[it.kind]?.(g, q, it.age / it.life);
        return;
      }
      let a0 = cam3.ground(raw.x, raw.y);
      let a1 = cam3.ground(raw.x, raw.y - 1);
      // 2026-12-17：地下室・すり鉢の底（カメラが床まで下りる）：大きさ・寝かせ方は、いまの床の高さ（H）で測る。
      //   前は高さ 0 の床で測っていて、カメラのすぐそばの点になり、しぶき・輪・マスの印が画面いっぱいに大きく出ていた
      const H = this.basePlane?.() ?? 0;
      if (H) {
        const gp = cam3.fromScreen(a0.x, a0.y, H);
        if (gp) { a0 = cam3.ground(gp.x, gp.y, H); a1 = cam3.ground(gp.x, gp.y - 1, H); }
      }
      const sc = a0.s * viewZoom.k;
      const flat = it.kind === 'glyph' || it.kind === 'tileMark' || (it.kind === 'ring' && (it.squash ?? 1) < 1);
      const sq = it.kind === 'tileMark' ? 0.55 : it.squash ?? 1;
      const ky = flat ? ((a0.y - a1.y) / a0.s) / sq : 1;
      g.save();
      if (it.kind === 'swallow') this.clipOutHero(g, q.y);   // 丸呑みの触手（2026-12-17）：主人公より奥なら、主人公の姿の所は描かない（主人公を隠さない）
      g.translate(q.x, q.y);
      g.scale(sc, sc * ky);
      g.translate(-q.x, -q.y);
      DRAWERS[it.kind]?.(g, q, it.age / it.life);
      g.restore();
    };
    g.save();
    for (const layer of ['under', 'over', 'hit']) {
      if (part !== layer && part !== 'fx' && part !== 'all') continue;
      for (const it of this.items) if (fxLayerOf(it) === layer) draw(it);
    }
    if (part === 'text' || part === 'all') {
      // 主人公の体に重なる文字・吹き出しは、薄く（2026-12-02。主人公が見えなくならないように）
      const hr = this.heroRect();
      this.layoutText();   // 2026-12-04：重ならないように並べ直す
      for (const it of this.items) {
        if (!TOP_KINDS.has(it.kind)) continue;
        const q = proj(it);
        if (it.layDy) q.y += it.layDy;
        if (hr && (it.kind === 'callout' || it.kind === 'bubble')) {
          const hw = (it.kind === 'bubble' ? it.w : it.w ?? 120) / 2;
          const yy = it.kind === 'callout' ? q.y - it.rise * Math.min(1, it.age / Math.max(0.01, it.life)) : q.y - 30;
          const over = q.x + hw > hr.x0 && q.x - hw < hr.x1 && yy + 8 > hr.y0 && yy - 8 < hr.y1;
          q.dim = Math.min(over ? 0.35 : 1, it.layDim ?? 1);
        }
        DRAWERS[it.kind](g, q, it.age / it.life);
      }
    }
    g.restore();
  }

  /**
   * 文字の並べ直し（2026-12-04）：大きな文字（callout）と吹き出し（bubble）を、画面の上で重ならないように毎フレーム並べる
   *   ・古いものから順に置き、あとから出たものが、重なった相手（文字・吹き出し・敵の名札）の上へよける（上が詰まっていれば下へ）
   *   ・位置は、すっと移る（layDy を少しずつ寄せる）
   *   ・女の子の体に重なる文字は薄く（layDim）。女の子のドット絵を隠さない
   *   getObstacles（main.js）：{ labels: [{x0,x1,y0,y1}]（名札・HP・予告の札）, girls: [{ x, y, s }]（足もとの画面の座標） }
   */
  layoutText() {
    const items = this.items.filter((it) => it.kind === 'callout' || it.kind === 'bubble');
    if (!items.length) return;
    const ob = this.getObstacles?.() ?? {};
    const persp = viewZoom.persp.on;
    const placed = (ob.labels ?? []).filter(Boolean).map((b) => ({ ...b }));
    const bodies = (ob.girls ?? []).map((o) => { const sc = o.s ?? 1; return { x0: o.x - 26 * sc, x1: o.x + 26 * sc, y0: o.y - 84 * sc, y1: o.y - 6 }; });
    const top = 100;   // これより上は HUD（左上のレベル・経験値、上のまん中の帯）
    const lh = this.B.render.logicalHeight;
    const hits = (r, dy) => placed.find((p) => r.x0 < p.x1 && r.x1 > p.x0 && r.y0 + dy < p.y1 && r.y1 + dy > p.y0);
    items.sort((a, b) => b.age - a.age);
    for (const it of items) {
      const p = this.toScreen(it.x, it.y);
      const k = persp ? 1 : Math.max(0.3, (this.toScreen(it.x + 100, it.y).x - p.x) / 100);
      let r;
      if (it.kind === 'callout') {
        const cy = p.y - it.rise * k * easeOut(it.age / it.life);
        const hw = (it.w ?? 120) * 0.5 * Math.min(1.1, k);
        const hh = it.size * 0.6 * Math.min(1.1, k);
        r = { x0: p.x - hw, x1: p.x + hw, y0: cy - hh, y1: cy + hh };
      } else {
        const hw = it.w * 0.5 * Math.min(1.1, k);
        r = { x0: p.x - hw, x1: p.x + hw, y0: p.y - 46 * k, y1: p.y - 12 * k };
        // 2026-12-06：吹き出しは、よけない（その子の頭の上のまま）。少し透かして、重なった名札・ほかの吹き出しも見えるように
        it.layDy = r.y0 < top ? top - r.y0 : 0;   // 上の HUD にかかるときだけ、下へ
        it.layK = k;
        placed.push({ ...r, y0: r.y0 + it.layDy, y1: r.y1 + it.layDy });
        it.layDim = B_ALPHA;
        continue;
      }
      // よける：上へ。上が HUD にかかるなら、下へ
      let dy = 0;
      for (let g = 0; g < 10; g++) { const h = hits(r, dy); if (!h) break; dy = h.y0 - r.y1 - 3; }
      if (r.y0 + dy < top) {
        dy = 0;
        for (let g = 0; g < 10; g++) { const h = hits(r, dy); if (!h) break; dy = h.y1 - r.y0 + 3; }
        if (r.y1 + dy > lh - 8) dy = 0;
      }
      it.layDy = it.layDy == null || it.age < 0.05 ? dy : it.layDy + (dy - it.layDy) * 0.22;
      if (Math.abs(it.layDy - dy) < 0.5) it.layDy = dy;
      it.layK = k;
      const rr = { x0: r.x0, x1: r.x1, y0: r.y0 + it.layDy, y1: r.y1 + it.layDy };
      placed.push(rr);
      it.layDim = bodies.some((b) => rr.x0 < b.x1 && rr.x1 > b.x0 && rr.y0 < b.y1 && rr.y1 > b.y0) ? 0.45 : 1;
    }
  }

  /** 主人公の足もとが、y（画面）より手前なら、主人公の姿（頭の上から足もとまで）を切り抜く（2026-12-17。丸呑みの触手が、主人公にかからないように） */
  clipOutHero(g, y) {
    const h = this.getHero?.();
    if (!h) return;
    const a = this.toScreen(h.x, h.top);
    const b = this.toScreen(h.x, h.feet);
    if (b.y <= y + 2) return;
    const half = Math.max(18, (b.y - a.y) * 0.34);
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    g.beginPath();
    g.rect(-lw, -lh, lw * 3, lh * 3);
    g.rect(a.x - half, a.y - 10, half * 2, b.y - a.y + 14);
    g.clip('evenodd');
  }

  /** 主人公の体の、画面の四角（getHero：main.js が渡す。ワールドの足もと・頭） */
  heroRect() {
    const h = this.getHero?.();
    if (!h) return null;
    const a = this.toScreen(h.x, h.top);
    const b = this.toScreen(h.x, h.feet);
    const half = Math.max(16, (b.y - a.y) * 0.32);
    return { x0: a.x - half * 0.8, x1: a.x + half * 0.8, y0: a.y + (b.y - a.y) * 0.25, y1: b.y };   // 頭の上の文字は薄めない（顔から足もとだけ）
  }

  // 集中線・閃光。ワールド演出より上、HUD より下に描く
  drawScreen(g) {
    if (this.screen.length === 0) return;
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    g.save();
    for (const it of this.screen) {
      const t = it.age / it.life;
      if (it.kind === 'flash') {
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = it.alpha * (1 - t) * (1 - t);
        g.fillStyle = it.color;
        g.fillRect(0, 0, lw, lh);
        g.globalCompositeOperation = 'source-over';
        continue;
      }
      if (it.kind === 'fog') {
        // 吐息の曇り：ふちに、桃色がかった白いもや（ゆっくり晴れる）
        const a = it.k * Math.min(1, it.age / 0.25) * Math.pow(1 - t, 1.3);
        let seed = it.seed;
        const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
        g.save();
        const edge = g.createRadialGradient(lw / 2, lh / 2, lh * 0.32, lw / 2, lh / 2, lh * 0.9);
        edge.addColorStop(0, 'rgba(255, 228, 240, 0)');
        edge.addColorStop(1, `rgba(255, 228, 240, ${(0.55 * a).toFixed(3)})`);
        g.fillStyle = edge;
        g.fillRect(0, 0, lw, lh);
        for (let i = 0; i < 16; i++) {
          const side = i % 4;
          const u = rnd();
          const x = side === 0 ? u * lw : side === 1 ? lw - rnd() * 60 : side === 2 ? u * lw : rnd() * 60;
          const y = side === 0 ? rnd() * 60 : side === 1 ? u * lh : side === 2 ? lh - rnd() * 60 : u * lh;
          const r = 90 + rnd() * 120 + 20 * Math.sin(it.age * 0.8 + i);
          const blob = g.createRadialGradient(x, y, 4, x, y, r);
          blob.addColorStop(0, `rgba(255, 236, 246, ${(0.45 * a).toFixed(3)})`);
          blob.addColorStop(1, 'rgba(255, 220, 238, 0)');
          g.fillStyle = blob;
          g.beginPath();
          g.arc(x, y, r, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        continue;
      }
      const c = Number.isFinite(it.x) ? this.toScreen(it.x, it.y) : { x: lw / 2, y: lh / 2 };
      const outer = Math.hypot(lw, lh);
      g.globalAlpha = it.alpha * Math.min(1, t / 0.15) * (1 - t);
      g.fillStyle = it.color;
      let seed = it.seed;
      const rnd = () => {
        seed = (seed * 9301 + 49297) % 233280;
        return seed / 233280;
      };
      g.beginPath();   // 2026-12-08：線をまとめて一度に塗る（軽くするため）
      for (let i = 0; i < it.count; i++) {
        const a = rnd() * Math.PI * 2;
        const inner = 150 + rnd() * 160 + 60 * (1 - t);
        const w = 2 + rnd() * 7;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        g.moveTo(c.x + ca * inner, c.y + sa * inner);
        g.lineTo(c.x + ca * outer - sa * w * 4, c.y + sa * outer + ca * w * 4);
        g.lineTo(c.x + ca * outer + sa * w * 4, c.y + sa * outer - ca * w * 4);
        g.closePath();
      }
      g.fill();
    }
    g.restore();
  }
}
