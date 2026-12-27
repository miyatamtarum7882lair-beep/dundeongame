// File: src/ui/encore/stage.js
// 「おかわりの誘い」の舞台（2026-12-27）：まわりを暗くして、二人だけを残す。二人のあいだに、ハートの糸
//   前は、画面いっぱいの桃色と、まん中の札で、二人が見えなかった。いまは、マップの上の二人が、そのまま場面になる
import { clamp01, easeInOut } from '../../core/util.js';
import { heart, slimHeart } from '../drawKit.js';

/** a と b をつなぐ、たるんだ糸の上の点（t は 0〜1。sag は、まん中の下がり） */
export function threadPoint(a, b, sag, t) {
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2 + sag * 2;
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y };
}

/** 糸（a から b へ、from〜to の割合だけ描く） */
export function strokeThread(g, a, b, sag, { color, glow, width, alpha = 1, from = 0, to = 1 }) {
  const path = () => {
    g.beginPath();
    for (let i = 0; i <= 18; i++) {
      const p = threadPoint(a, b, sag, from + (to - from) * (i / 18));
      if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y);
    }
    g.stroke();
  };
  const base = g.globalAlpha;
  g.lineCap = 'round';
  g.strokeStyle = glow;
  g.globalAlpha = base * alpha * 0.28;
  g.lineWidth = width * 4;
  path();
  g.strokeStyle = color;
  g.globalAlpha = base * alpha;
  g.lineWidth = width;
  path();
  g.globalAlpha = base;
}

/** まわりを暗くする（二人のところだけ、明るく残す） */
export function drawSpotlight(g, { w, h, at, heat, alpha }) {
  const r = 700;
  const v = g.createRadialGradient(at.x, at.y, 0, at.x, at.y, r);
  const clear = 150 - 26 * heat;   // 段が進むほど、せばまる
  v.addColorStop(0, 'rgba(24, 4, 28, 0)');
  v.addColorStop(clear / r, 'rgba(24, 4, 28, 0)');
  v.addColorStop((clear + 150) / r, `rgba(26, 4, 30, ${0.46 + 0.14 * heat})`);
  v.addColorStop(1, `rgba(14, 2, 20, ${0.8 + 0.08 * heat})`);
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
  g.restore();
}

/** 二人のまわりの、桃色の明かりと、のぼっていくハート */
function drawWarmth(g, { at, heat, time, color }) {
  g.save();
  const base = g.globalAlpha;
  g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(at.x, at.y + 20, 10, at.x, at.y + 20, 210);
  glow.addColorStop(0, `rgba(255, 96, 176, ${0.13 + 0.09 * heat})`);
  glow.addColorStop(1, 'rgba(255, 96, 176, 0)');
  g.fillStyle = glow;
  g.fillRect(at.x - 220, at.y - 200, 440, 440);
  g.globalCompositeOperation = 'source-over';
  const n = 9 + Math.round(9 * heat);
  for (let i = 0; i < n; i++) {
    const ph = (time * (0.16 + 0.03 * (i % 4)) + i * 0.381966) % 1;
    const side = i % 2 ? 1 : -1;
    const x = at.x + side * (110 + (i * 37) % 130) + Math.sin(time * 1.2 + i * 2) * 10;
    const y = at.y + 120 - ph * 260;
    g.globalAlpha = base * Math.sin(ph * Math.PI) * 0.7;
    g.fillStyle = i % 3 ? '#ff7fbe' : color;
    slimHeart(g, x, y, 8 + (i % 4) * 3);
  }
  g.restore();
}

/**
 * @param {object} o
 * @param {{ x: number, y: number }} o.girl 女の子の胸もと（画面の座標）
 * @param {{ x: number, y: number }} o.hero
 * @param {number} o.heat  0〜1：どれだけ迫られているか
 * @param {number} o.pull  -1（離れようとしている）〜 1（応じようとしている）
 * @param {number|null} o.pluck ふりきろうとしてからの秒数（糸が、ぴんと張る）
 */
export function drawEncoreStage(g, { w, h, girl, hero, heat, pull, pluck, time, color, alpha }) {
  const at = { x: (girl.x + hero.x) / 2, y: (girl.y + hero.y) / 2 };
  drawSpotlight(g, { w, h, at, heat, alpha });
  g.save();
  g.globalAlpha = alpha;
  drawWarmth(g, { at, heat, time, color });
  // 糸：迫られるほど太く、短く張る。離れようとすると、細く、うすくなる
  const k = pluck == null ? 0 : Math.exp(-pluck * 3.2);
  const sag = 26 - 12 * heat - 10 * Math.max(0, -pull) - 30 * k * Math.cos(pluck == null ? 0 : pluck * 15);
  const strong = clamp01(0.55 + 0.35 * heat + 0.3 * pull);
  strokeThread(g, girl, hero, sag, { color: '#ffb8dc', glow: color, width: 2 + 1.6 * heat + 0.8 * Math.max(0, pull), alpha: strong });
  // 糸をつたう、ハート：女の子から、主人公へ
  const n = 3 + Math.round(4 * heat);
  const base = g.globalAlpha;
  for (let i = 0; i < n; i++) {
    const ph = (time * (0.32 + 0.22 * heat + 0.12 * Math.max(0, pull)) + i / n) % 1;
    const p = threadPoint(girl, hero, sag, easeInOut(ph));
    g.globalAlpha = base * strong * Math.min(1, Math.sin(ph * Math.PI) * 2);
    g.fillStyle = i % 2 ? '#ff4fa3' : '#ffd6ec';
    heart(g, p.x, p.y, 7 + 3 * heat);
  }
  g.restore();
}
