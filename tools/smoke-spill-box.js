// File: tools/smoke-spill-box.js
// ブラウザの中で動かす確かめ（tools/smoke-browser.mjs が読んで、ステージの中で実行する。2026-12-19）：
//   こぼれた雫・ドレインスライム（ui/dungeonView.js の spillBodiesPersp → drawGoo・drawSlimeSpill）を 1 つずつ、裏のキャンバスに描いて、
//   色のついた画素の外形を測り、spillBox（GPU にためた面を、貼らずに済ませる四角。ui/glScene.js の glRaw2D）に収まっているかを見る。
//   四角より外に描くと、そこにあった壁が、雫の上に貼られてしまう。雫の絵を大きくしたら、SPILL_BOX も広げること。
//   雫は、包みを外して描くので、glSceneDebug.checkBox では追えない（だから、画素で測る）。
//   返す値：{ worst（いちばん外まで描いた所。px。負なら四角の中）, rows（種類ごと）, errs, drawn }
const { drawSpillGround, spillBox } = await import('/src/ui/view/spills.js');
const { persp } = await import('/src/ui/perspective.js');
const g0 = window.__game;
const view = g0.dungeonView;
const ex = g0.exploration;
const T = g0.B.tile.size;
const W = g0.B.render.logicalWidth, H = g0.B.render.logicalHeight;
const cv = document.createElement('canvas');
cv.width = W; cv.height = H;
const c = cv.getContext('2d', { willReadFrequently: true });
const bboxOf = () => {
  const d = c.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    const o = y * W * 4;
    for (let x = 0; x < W; x++) if (d[o + x * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return [x0, y0, x1, y1];
};
// 平らな床のマス（主人公のマス）に、雫を 1 つ置いたつもりで描く。段のあるマップでも、高さ 0 の所を使う
const h = ex.hero;
const map = { w: ex.map.w, h: ex.map.h, explored: { [h.ty * ex.map.w + h.tx]: 1 } };   // height が無い：どのマスも高さ 0
const res = new Map();
const errs = [];
const KINDS = [
  ['exp 小', { kind: 'exp', size: 1 }], ['exp 中', { kind: 'exp', size: 2 }], ['exp 大', { kind: 'exp', size: 3 }], ['exp 特大', { kind: 'exp', size: 4 }],
  ['exp 特大・媚薬', { kind: 'exp', size: 4, potion: true }], ['npc', { kind: 'npc', size: 2 }], ['skill', { kind: 'skill' }], ['node', { kind: 'node', color: '#7fd8ff' }],
  ['rare', { kind: 'rare' }], ['rp', { kind: 'rp' }], ['mpMax', { kind: 'mpMax' }], ['slime', { kind: 'exp', size: 3, slime: true }], ['slime 特大', { kind: 'exp', size: 4, slime: true }]
];
// part：'body' 平らな床の雫（本体だけ）／'ground' 高さのある床の雫（床の部分も、同じ四角の中に描く）
for (const part of ['body', 'ground']) for (const [label0, proto] of KINDS) {
  const label = label0 + '（' + (part === 'body' ? '本体' : '床の部分も') + '）';
  const r = { n: 0, out: -1e9 };
  res.set(label, r);
  try {
    for (const seed of [0.11, 3.7, 6.2, 9.9]) for (const [ox, oy] of [[0, 0], [-5, 3], [5, -3]]) {
      const s = { ...proto, x: h.tx, y: h.ty, seed };
      const camX = (h.tx + 0.5) * T - persp.tx + ox * T, camY = (h.ty + 0.5) * T - persp.ty + oy * T;
      // 落ちた直後（べちゃっと伸びる 1.2 秒）と、落ち着いたあと
      for (const dt of [0, 0.02, 0.09, 0.2, 0.45, 0.8, 1.3, 4.1, 9.7]) {
        const time = 20 + dt;
        c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0; c.clearRect(0, 0, W, H);
        view.spillBodiesPersp(c, { spills: [s], map }, h.ty, camX, camY, time);
        const q = persp.ground((h.tx + 0.5) * T - camX, h.ty * T + T * 0.7 - camY, 0);
        if (part === 'ground') {
          // 高さのある床では、床の水たまり・しぶき・光も、同じ四角の中に描く（寝かせて）。ここでは、寝かせずに重ねて、広いほうで測る
          c.save();
          c.translate(q.x, q.y); c.scale(q.s, q.s); c.translate(-((h.tx + 0.5) * T), -(h.ty * T + T * 0.7));
          drawSpillGround(c, s, T, time, 0);
          c.restore();
        }
        const bb = bboxOf();
        if (bb[2] < 0) continue;
        const box = spillBox(q, T, part === 'ground');
        const d = [box[0] - bb[0], box[1] - bb[1], bb[2] - box[2], bb[3] - box[3]];
        const edge = [bb[0] <= 0, bb[1] <= 0, bb[2] >= W - 1, bb[3] >= H - 1];   // 画面の端で切れた辺は、数えない
        r.n += 1;
        d.forEach((v, i) => { if (!edge[i]) r.out = Math.max(r.out, Math.round(v)); });
      }
    }
  } catch (e) { errs.push(`${label}: ${e.message}`); }
}
const rows = [...res.entries()].map(([k, r]) => ({ kind: k, n: r.n, out: r.out }));
return { worst: rows.reduce((w, r) => (r.n ? Math.max(w, r.out) : w), -1e9), rows, errs, drawn: rows.filter((r) => r.n).length };
