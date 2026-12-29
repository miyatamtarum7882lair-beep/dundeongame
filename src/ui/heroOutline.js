// File: src/ui/heroOutline.js
// 主人公の輪郭（2026-12-22）：手前に立っている子に、主人公の頭が隠れたとき（小さくされた・高い床の子が手前にいる）、頭と肩の、隠れた所だけに、細い輪郭を出す。
//   ふつうは、すぐ手前の子の上に頭が出ているので、出ない（足だけの線を出しても、主人公だと分からなかった）。名札のほうが顔にかかるのは、dungeonView.layoutOverlays の faceClear
//   女の子の絵は、透かさない（絵を薄くしないで、主人公の居場所と向きだけ分かるように）。
//   描き方：主人公の形を 8 方向へずらして塗り、もとの形を抜くと、ふちだけが残る。それを、手前の子の形で切り抜いて、重ねる。
//   数値は data/balance/view.js の render.heroOutline
let cvs = null;

/** 論理 w × h の絵を 3 枚。K：画面の細かさ（論理 1 に何画素か。2026-12-30） */
function surfaces(w, h, K) {
  if (!cvs) cvs = [0, 1, 2].map(() => document.createElement('canvas'));
  return cvs.map((c) => {
    if (c.width < w * K) c.width = Math.ceil(w * K);
    if (c.height < h * K) c.height = Math.ceil(h * K);
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
    x.clearRect(0, 0, c.width, c.height);
    x.imageSmoothingEnabled = false;
    x.setTransform(K, 0, 0, K, 0, 0);
    return x;
  });
}

/** その子の体の四角（足もと q から。描く大きさは q.s） */
export function bodyRect(q, B, k = 1) {
  const w = B.tile.spriteW * 0.42 * q.s * k;
  const h = B.tile.spriteH * q.s * k;
  return { x0: q.x - w / 2, x1: q.x + w / 2, y0: q.y - h, y1: q.y };
}

/** 主人公の頭の四角（体の四角の、上から head 割） */
export function headRect(q, B, k = 1) {
  const r = bodyRect(q, B, k);
  return { ...r, y1: r.y0 + (r.y1 - r.y0) * B.render.heroOutline.head };
}

/** 手前の子のうち、主人公の頭に重なっている子。list：描いた順（奥 → 手前）の { unit, v, q }。返り値 { list, share（主人公の頭の何割に重なったか。子ごとの最大） } */
export function occludersOf(hero, list, B) {
  const h = headRect(hero.q, B, hero.k ?? 1);
  const area = Math.max(1, (h.x1 - h.x0) * (h.y1 - h.y0));
  const from = list.findIndex((d) => d.unit === hero.unit);
  const out = [];
  let share = 0;
  for (const d of list.slice(from + 1)) {
    if (d.unit.kind === 'prop' || d.unit.cloaked || d.unit.fallK > 0) continue;
    const r = bodyRect(d.q, B);
    const w = Math.min(h.x1, r.x1) - Math.max(h.x0, r.x0);
    const y = Math.min(h.y1, r.y1) - Math.max(h.y0, r.y0);
    if (w <= 0 || y <= 0) continue;
    out.push(d);
    share = Math.max(share, (w * y) / area);
  }
  return { list: out, share };
}

/** 主人公の頭が、手前の子の顔と重なっているか（小さくされたとき）。輪郭を引くと、その子の顔にかかるので、頭の上の印にする。重なっている子のうち、いちばん高い頭の y。無ければ null */
export function faceBlockTop(hero, list, B) {
  const C = B.render.heroOutline;
  const h = headRect(hero.q, B, hero.k ?? 1);
  const cx = (h.x0 + h.x1) / 2;
  const cy = (h.y0 + h.y1) / 2;
  const H = B.tile.spriteH;
  const hit = list.some((d) => Math.hypot(cx - d.q.x, cy - (d.q.y - H * d.q.s * C.faceY)) < H * d.q.s * C.faceR);
  return hit ? Math.min(...list.map((d) => bodyRect(d.q, B).y0)) : null;
}

function drawMark(g, x, y, s, C) {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.beginPath();
  g.moveTo(-7, -9);
  g.lineTo(0, -5);
  g.lineTo(7, -9);
  g.lineTo(0, 2);
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(20, 30, 60, 0.85)';
  g.stroke();
  g.fillStyle = C.color;
  g.fill();
  g.restore();
}

/**
 * @param {CanvasRenderingContext2D} g 変換は、キャラを描いたときのもの（論理の座標）
 * @param {{ unit, v, q, k }} hero k：小さくされているときの倍率
 * @param {{ unit, v, q }[]} drawn このコマで描いたキャラ（奥 → 手前）
 * @returns 描いたら true
 */
export function drawHeroOutline(g, hero, drawn, B) {
  const C = B.render.heroOutline;
  if (!C?.enabled || !hero) return false;
  const oc = occludersOf(hero, drawn, B);
  if (oc.share < C.minShare) return false;
  const top = faceBlockTop(hero, oc.list, B);
  if (top != null) { drawMark(g, hero.q.x, top - 4 * hero.q.s, hero.q.s, C); return true; }
  const k = hero.k ?? 1;
  const pad = 6;
  const w = Math.ceil(B.tile.spriteW * hero.q.s * k * 1.5) + pad * 2;
  const h = Math.ceil(B.tile.spriteH * hero.q.s * k * 1.2) + pad * 2;
  const K = g.getTransform().a;   // 画面の細かさ（寄りのぶんも入る）
  const ox = Math.round(hero.q.x - w / 2);
  const oy = Math.round(hero.q.y - h + pad + 4 * hero.q.s);
  const [a, o, m] = surfaces(w, h, K);
  const W = w * K, H = h * K;
  const body = (x, d, kk = 1) => {
    const ns = d.v.noShadow;
    const vx = d.v.x;
    const vy = d.v.y;
    x.save();
    x.translate(d.q.x - ox, d.q.y - oy);
    x.scale(d.q.s * kk, d.q.s * kk);
    d.v.x = 0; d.v.y = 0; d.v.noShadow = true;
    try { d.v.draw(x); } finally { d.v.x = vx; d.v.y = vy; d.v.noShadow = ns; }
    x.restore();
  };
  // 主人公の形（1 色に）
  body(a, hero, k);
  a.globalCompositeOperation = 'source-in';
  a.fillStyle = C.color;
  a.fillRect(0, 0, w, h);
  // ふち：ずらして塗って、もとの形を抜く
  const r = C.width;
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    o.drawImage(a.canvas, 0, 0, W, H, Math.cos(t) * r, Math.sin(t) * r, w, h);
  }
  o.globalCompositeOperation = 'destination-out';
  o.drawImage(a.canvas, 0, 0, W, H, 0, 0, w, h);
  if (C.fill > 0) {   // 中も、ごくうすく
    o.globalCompositeOperation = 'source-over';
    o.globalAlpha = C.fill;
    o.drawImage(a.canvas, 0, 0, W, H, 0, 0, w, h);
    o.globalAlpha = 1;
  }
  // 頭と肩だけ（下は、ぼかして消す）
  {
    const r2 = headRect(hero.q, B, k);
    const y0 = r2.y1 - oy;
    const gr = o.createLinearGradient(0, y0, 0, y0 + (r2.y1 - r2.y0) * 0.5);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,1)');
    o.globalCompositeOperation = 'destination-out';
    o.fillStyle = gr;
    o.fillRect(0, y0, w, h);
  }
  // 手前の子の形で、切り抜く
  for (const d of oc.list) body(m, d);
  // 手前の子の顔には、線をかけない（頭のまわりは、ふちをぼかして抜く）
  m.globalCompositeOperation = 'destination-out';
  for (const d of oc.list) {
    const hr = B.tile.spriteH * d.q.s * C.faceR;
    const cx = d.q.x - ox;
    const cy = d.q.y - oy - B.tile.spriteH * d.q.s * C.faceY;
    const gr = m.createRadialGradient(cx, cy, hr * 0.6, cx, cy, hr);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    m.fillStyle = gr;
    m.beginPath();
    m.arc(cx, cy, hr, 0, Math.PI * 2);
    m.fill();
  }
  o.globalCompositeOperation = 'destination-in';
  o.drawImage(m.canvas, 0, 0, W, H, 0, 0, w, h);
  g.save();
  g.globalAlpha = C.alpha * Math.min(1, (oc.share - C.minShare) / 0.1 + 0.25);
  g.drawImage(o.canvas, 0, 0, W, H, ox, oy, w, h);
  g.restore();
  return true;
}
