// File: tools/smoke-camp-box.js
// ブラウザの中で動かす確かめ（tools/smoke-browser.mjs が読んで、拠点で実行する。2026-12-19）：
//   拠点の置き物（ui/camp3d.js・ui/baseFixtures3d.js）を 1 つずつ、裏のキャンバスに描いて、色のついた画素の外形を測り、
//   camp3d の campItemBox（GPU にためた面を、貼らずに済ませる四角。ui/glScene.js の glRaw2D・glInBox）に収まっているかを見る。
//   四角より外に描くと、そこにあった木や壁が、置き物の上に貼られてしまう。置き物の絵を大きくしたら、CAMP_BOX も広げること。
//   返す値：{ worst（いちばん外まで描いた所。px。負なら四角の中）, rows（種類ごと）, errs }
const m = await import('/src/ui/camp3d.js');
const fx = await import('/src/ui/baseFixtures3d.js');
const { persp } = await import('/src/ui/perspective.js');
const map = window.__game.exploration.map;
const C = map.camp;
const T = window.__game.B.tile.size;
const W = window.__game.B.render.logicalWidth, H = window.__game.B.render.logicalHeight;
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
const res = new Map();
const errs = [];
const test = (label, camp, row, cx, cy, boxArgs) => {
  const r = res.get(label) ?? { n: 0, out: -1e9 };
  res.set(label, r);
  for (const [ox, oy] of [[0, 0], [-4, 2.5], [4, -2.5]]) for (const time of [0.3, 3.9, 11.3]) {
    const camX = cx * T - persp.tx + ox * T, camY = cy * T - persp.ty + oy * T;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
    m.drawCampRow(c, persp, { camp, w: map.w, h: map.h, visible: map.visible }, row, camX, camY, T, time, null);
    const bb = bboxOf();
    if (bb[2] < 0) continue;
    const box = m.campItemBox((wx, wy, h = 0) => persp.ground(wx - camX, wy - camY, h), T, ...boxArgs);
    const d = [box[0] - bb[0], box[1] - bb[1], bb[2] - box[2], bb[3] - box[3]];
    const edge = [bb[0] <= 0, bb[1] <= 0, bb[2] >= W - 1, bb[3] >= H - 1];   // 画面の端で切れた辺は、数えない
    r.n += 1;
    d.forEach((v, i) => { if (!edge[i]) r.out = Math.max(r.out, Math.round(v)); });
  }
};
const only = (over) => ({ ...C, invasion: 0, structures: [], fixtures: [], circles: [], fire: null, ...over });
const safe = (label, fn) => { try { fn(); } catch (e) { errs.push(`${label}: ${e.message}`); } };
const st0 = (C.structures ?? []).find((s) => s.kind === 'station') ?? { kind: 'station', x: 12, y: 10, w: 1, h: 1 };
const structs = [...(C.structures ?? []),
  ...['canopy', 'heartArch', 'candelabra'].filter((k) => !(C.structures ?? []).some((s) => s.kind === k)).map((kind) => ({ kind, x: 12, y: 10, w: kind === 'candelabra' ? 1 : 3, h: kind === 'canopy' ? 2 : 1 })),
  { ...st0, kegare: 3 }, { ...st0, lost: true }];
for (const s of structs) for (const inv of [0, 5]) {
  const w = s.w ?? 1, h = s.h ?? 1;
  const label = `${s.kind}${s.variant ? ':' + s.variant : ''}${s.kegare ? '（穢れ）' : s.lost ? '（形見）' : ''}`;
  safe(label, () => test(label, only({ invasion: inv, structures: [s] }), s.y + h - 1, s.x + w / 2, s.y + h / 2, [s.x, s.y, s.x + w, s.y + h, m.CAMP_BOX[s.kind] ?? m.CAMP_BOX.other]));
}
const f0 = (C.fixtures ?? [])[0] ?? { x: 12, y: 10 };
const fixtures = [...(C.fixtures ?? []), ...[...fx.FIXTURE_KINDS].filter((k) => !(C.fixtures ?? []).some((f) => f.kind === k)).map((kind) => ({ kind, x: f0.x, y: f0.y, id: st0.id }))];
const doorOf = (f) => (f.final ? '淫魔城の門' : f.kind);
for (const f of fixtures) safe(doorOf(f), () => test(doorOf(f), only({ fixtures: [f] }), f.y, f.x + 0.5, f.y + 0.5, [f.x, f.y, f.x + 1, f.y + 1, m.fixtureBox(f)]));
for (const ci of (C.circles ?? []).slice(0, 1)) safe('circle', () => test('circle', only({ circles: [ci] }), ci.y, ci.x + 0.5, ci.y + 0.5, [ci.x, ci.y, ci.x + 1, ci.y + 1, m.CAMP_BOX.circle]));
const rows = [...res.entries()].map(([k, r]) => ({ kind: k, n: r.n, out: r.out }));
return { worst: rows.reduce((w, r) => (r.n ? Math.max(w, r.out) : w), -1e9), rows, errs, drawn: rows.filter((r) => r.n).length };
