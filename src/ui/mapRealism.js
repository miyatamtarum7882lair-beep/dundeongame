// File: src/ui/mapRealism.js
// マップを、少しリアルに見せる重ね描き（2026-11-29）。どのステージの床・壁の上にも、うすく重ねる。
//   ・床の質感：粒・石のすき間・ひび・しみ（地形ごとに 12 通りを 1 度だけ作って、使い回す）
//   ・壁ぎわの影：壁に接した床が、壁の側から暗くなる（奥行き）
//   ・明かり：主人公のまわりがほんのり暖かく明るく、遠くほど暗い（地形ごとの空気の色）

/** マスごとの決まった乱数（0〜1） */
export function tileHash(x, y, k = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(k | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// 地形ごとの明かり：dark（遠くの暗さの色）・a（いちばん暗いところ）・warm（主人公のまわりの暖かい光の色と強さ）
const MOOD = {
  dungeon: { dark: '8,4,20', a: 0.42, warm: '255,190,150', w: 0.08 },
  meadow: { dark: '12,22,8', a: 0.18, warm: '255,240,190', w: 0.05 },
  city: { dark: '10,0,22', a: 0.22, warm: '255,170,210', w: 0.09 },   // 繁華街は、もともと夜で暗いので、うすく
  dream: { dark: '20,0,30', a: 0.3, warm: '255,190,240', w: 0.07 },
  brothel: { dark: '20,0,10', a: 0.4, warm: '255,180,150', w: 0.1 }
};

/** 明かり（画面の座標で。主人公のまわりは明るく、遠くほど暗い・ふちはさらに暗い） */
export function drawLighting(g, mood, hx, hy, lw, lh, T, time = 0) {
  const M = MOOD[mood] ?? MOOD.dungeon;
  const flick = 1 + 0.03 * Math.sin(time * 7.3) + 0.02 * Math.sin(time * 13.1);   // たいまつのような、ゆらぎ
  const inner = T * 3.2 * flick;
  const outer = Math.max(lw, lh) * 0.78;
  g.save();
  const dark = g.createRadialGradient(hx, hy, inner, hx, hy, outer);
  dark.addColorStop(0, `rgba(${M.dark},0)`);
  dark.addColorStop(0.55, `rgba(${M.dark},${(M.a * 0.55).toFixed(3)})`);
  dark.addColorStop(1, `rgba(${M.dark},${M.a.toFixed(3)})`);
  g.fillStyle = dark;
  g.fillRect(0, 0, lw, lh);
  // 主人公のまわりの暖かい光（足し合わせ）
  g.globalCompositeOperation = 'lighter';
  const warm = g.createRadialGradient(hx, hy, 4, hx, hy, inner * 1.15);
  warm.addColorStop(0, `rgba(${M.warm},${(M.w * flick).toFixed(3)})`);
  warm.addColorStop(1, `rgba(${M.warm},0)`);
  g.fillStyle = warm;
  g.fillRect(hx - inner * 1.2, hy - inner * 1.2, inner * 2.4, inner * 2.4);
  g.restore();
}

// ---------------- 明かりの地図（2026-12-03）：部屋は暗く、燭台・シャンデリア・主人公の手もとだけが明るい ----------------
//   lights：画面の座標の明かり { x, y, r（半径）, ry（縦の半径。床に落ちる光は横長）, i（強さ 0〜1）, col（色 'r,g,b'）, glow（色の足し合わせの強さ） }
//   暗さは黒ではなく、その場所の色の夜（DARK）。明かりのところだけ、くり抜く
const DARK = {
  dungeon: { dark: '14,6,30', a: 0.66 },
  brothel: { dark: '26,4,22', a: 0.6 },
  mansion: { dark: '22,6,28', a: 0.62 }
};
let lightCanvas = null;
export function drawLightMap(g, mood, lights, lw, lh, time = 0) {
  if (typeof document === 'undefined') return;
  const M = DARK[mood] ?? DARK.dungeon;
  lightCanvas ??= document.createElement('canvas');
  const c = lightCanvas;
  if (c.width !== lw || c.height !== lh) { c.width = lw; c.height = lh; }
  const lg = c.getContext('2d');
  lg.setTransform(1, 0, 0, 1, 0, 0);
  lg.globalCompositeOperation = 'source-over';
  lg.clearRect(0, 0, lw, lh);
  lg.fillStyle = `rgba(${M.dark},${M.a})`;
  lg.fillRect(0, 0, lw, lh);
  // 明かりのところを、くり抜く（重なるほど明るい）
  lg.globalCompositeOperation = 'destination-out';
  for (const L of lights) {
    if (L.x < -L.r || L.y < -L.r || L.x > lw + L.r || L.y > lh + L.r) continue;
    const ry = L.ry ?? L.r;
    lg.save();
    lg.translate(L.x, L.y);
    lg.scale(1, ry / L.r);
    const gr = lg.createRadialGradient(0, 0, 0, 0, 0, L.r);
    gr.addColorStop(0, `rgba(0,0,0,${Math.min(1, L.i).toFixed(3)})`);
    gr.addColorStop(0.45, `rgba(0,0,0,${(Math.min(1, L.i) * 0.62).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    lg.fillStyle = gr;
    lg.fillRect(-L.r, -L.r, L.r * 2, L.r * 2);
    lg.restore();
  }
  g.save();
  g.drawImage(c, 0, 0);
  // 明かりの色（桃色・暖色）を、足し合わせで
  g.globalCompositeOperation = 'lighter';
  for (const L of lights) {
    if (!L.glow || L.x < -L.r || L.y < -L.r || L.x > lw + L.r || L.y > lh + L.r) continue;
    const f = 1 + 0.05 * Math.sin(time * 8 + L.x * 0.01) + 0.03 * Math.sin(time * 13.7 + L.y * 0.02);
    const r = L.r * 0.8 * f;
    const ry = (L.ry ?? L.r) * 0.8 * f;
    g.save();
    g.translate(L.x, L.y);
    g.scale(1, ry / r);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, `rgba(${L.col ?? '255,150,200'},${L.glow.toFixed(3)})`);
    gr.addColorStop(1, `rgba(${L.col ?? '255,150,200'},0)`);
    g.fillStyle = gr;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
  }
  // 画面のふち：少しだけ暗く（目の焦点）
  g.globalCompositeOperation = 'source-over';
  const v = g.createRadialGradient(lw / 2, lh * 0.6, Math.min(lw, lh) * 0.45, lw / 2, lh * 0.6, Math.max(lw, lh) * 0.8);
  v.addColorStop(0, `rgba(${M.dark},0)`);
  v.addColorStop(1, `rgba(${M.dark},0.35)`);
  g.fillStyle = v;
  g.fillRect(0, 0, lw, lh);
  g.restore();
}
