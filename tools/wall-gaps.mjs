// File: tools/wall-gaps.mjs
// 壁のすき間さがし（2026-12-28）：壁と壁・壁と天井（部屋のあいだの上面）のあいだに、何も描かれていない穴が無いかを、全マップで調べる
//   node tools/wall-gaps.mjs [--maps mansion:garden,meadow] [--out 出す先] [--spots 10] [--min 0.05（％）] [--floor 3] [--seed 7] [--cells（いちばん広いすき間のまわりのマスを書き出す）]
//     [--scale 1.5]（ドット層の細かさ。1080p の画面と同じにするとき。ふつうは 1）
//   調べ方：壁のマスの足もとの床を、目立つ色で 2 通りに塗って描く。壁がふさがっていれば、その床は見えない。色の変わった画素＝すき間
//     木・家具・水・吹き抜け・格子など、足もとが見えてよいマスは塗らない。主人公のまわりの溶ける穴・灯り・霧・キャラは止めて描く
//   出す先に、すき間の広い所から順に、赤く塗った絵を置く
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './proof/harness.mjs';
import { TOUR } from './map-tour.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const out = path.resolve(opt('out', 'tools/out/wall-gaps')), SPOTS = Number(opt('spots', 10)), MIN = Number(opt('min', 0.05)), seed = Number(opt('seed', 7)), shots = Number(opt('shots', 2)), K = Number(opt('scale', 1));
fs.mkdirSync(out, { recursive: true });
const plan = [];
for (const w of String(opt('maps', Object.keys(TOUR).filter((s) => s !== 'base').join(','))).split(',')) { const [st, id] = w.split(':'); for (const m of TOUR[st] ?? []) if (!id || m[0] === id) plan.push([st, ...m]); }

// 水の都の、窓と硝子の壁（2026-12-30）：外から家の中の床が見えるのが正しいので、落とさない。絵は置くので、穴が無いかは目で見る
const CLEAR = new Set(['lagoon:canalRow', 'lagoon:glassHouse']);
const H = await launch({ width: 1280, height: 720 });
let bad = 0, p = null, now = null;
try {
  for (const [stage, id, floor0, terrain = id] of plan) {
    if (!p) p = await H.open({ seed, stage, warmSec: 1, outDir: out });
    else if (now !== stage) { await p.run(`${p.G} g.enterStage('${stage}'); return 1;`); await p.step(0.4, { fps: 15 }); await new Promise((r) => setTimeout(r, 1000)); await p.step(0.4, { fps: 15 }); }
    now = stage;
    const floor = terrain == null ? floor0 : Number(opt('floor', floor0));
    const r = await p.run(`${p.G}
      const run = g.save.currentRun;
      for (let t = 0; t < 40; t++) { window.__vt.seed(${seed} + t); run.seed = (4242 + (${seed} - 7) * 104729 + t * 7919) >>> 0; run.nextTerrain = ${JSON.stringify(terrain)}; ex.startFloor(${floor}); if (!ex.map.theme?.id) break; }
      const m = ex.map, V = g.dungeonView, T = g.B.tile.size, K = ${K}, lw = g.B.render.logicalWidth * K, lh = g.B.render.logicalHeight * K;
      ex.units = ex.units.filter((u) => u === ex.hero);
      const { TILE, DECO } = await import('/src/dungeon/tiles.js');
      const D3 = await import('/src/ui/district3d.js'), M3 = await import('/src/ui/mansion3d.js'), C3 = await import('/src/ui/castle3d.js'), ME = await import('/src/ui/meadow3d.js');
      const st = m.stageId, layout = m.dcfg?.layout, open = new Set([DECO.WATER, DECO.VOID, DECO.RAIL, DECO.BARS, DECO.BARREL, DECO.FOUNTAIN, DECO.MIRROR]);
      // 足もとが見えてはいけない壁か
      const solid = (x, y) => { const i = y * m.w + x, d = m.deco[i]; if (m.tiles[i] !== TILE.WALL || open.has(d) || (m.height && m.height[i] < 0)) return false;
        if (st === 'meadow') return d === DECO.HEDGE && m.terrain !== 'forest';
        if (layout === 'district') return !D3.furnOf(d) && d !== DECO.HEDGE;
        if (layout === 'mansion') return M3.mansionWallGLAt(m, ex, x, y) || (!d && !M3.mansionSpriteAt(m, x, y));
        if (layout === 'brothel') return !C3.castlePropAt(m, x, y) && d !== DECO.HEDGE;
        return d !== DECO.HEDGE; };
      m.explored.fill(1); m.visible.fill(1); const keepVis = m.visible;
      const cv = window.__gapCv ??= Object.assign(document.createElement('canvas'), { width: lw, height: lh }), cx = cv.getContext('2d', { willReadFrequently: true });
      const S = { paint: null }; window.__gapS = S;
      const sv = { drawGround: V.drawGround, drawAirLayer: V.drawAirLayer, drawLightLayer: V.drawLightLayer, heroOutlinePass: V.heroOutlinePass, drawScreenMarks: V.drawScreenMarks, meltHoles: V.meltHoles, unitsPersp: V.unitsPersp, farBlur: V.farBlur, frameSky: V.frameSky };
      const nop = () => {};
      Object.assign(V, { drawAirLayer: nop, drawLightLayer: nop, heroOutlinePass: nop, drawScreenMarks: nop, meltHoles: () => [], unitsPersp: nop, farBlur(F) { F.lensK = 0; return nop; } });
      V.drawGround = function (F) { const gf = this.floorCanvas.getContext('2d'); gf.fillStyle = S.paint; for (let y = Math.max(0, F.ya); y <= Math.min(m.h - 1, F.yb); y++) for (let x = Math.max(0, F.xa); x <= Math.min(m.w - 1, F.xb); x++) if (solid(x, y)) gf.fillRect(x * T, y * T, T, T); return sv.drawGround.call(this, F); };
      const frame = (paint) => { S.paint = paint; cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.clearRect(0, 0, lw, lh); cx.setTransform(K, 0, 0, K, 0, 0); V.draw(cx, ex, { x: 0, y: 0 }); return cx.getImageData(0, 0, lw, lh); };
      // 立ち位置：歩ける所から、たがいに遠い順に
      const W = []; for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) if (m.isWalkable(x, y) && (!m.height || m.heightAt(x, y) >= 0)) W.push([x, y]);
      const far = new Float32Array(W.length).fill(1e9), pick = []; let k = 0; const h0 = [ex.hero.tx, ex.hero.ty]; k = Math.max(0, W.findIndex((q) => q[0] === h0[0] && q[1] === h0[1]));
      while (pick.length < Math.min(${SPOTS}, W.length)) { pick.push(W[k]); let b = 0; for (let i = 0; i < W.length; i++) { far[i] = Math.min(far[i], Math.hypot(W[i][0] - W[k][0], (W[i][1] - W[k][1]) * 1.2)); if (far[i] > far[b]) b = i; } k = b; }
      const res = [];
      try { for (const [x, y] of pick) {
        const hr = ex.hero; hr.moveTo(x, y); hr.fromX = x; hr.fromY = y; ex.camera.snap(ex.heroFeet(), m); V.views.get(hr.id) && Object.assign(V.views.get(hr.id), { vert: null, vertEnd: null, slip: null, cell: null, seen: null }); V.camLift = null; V.cellarK = 0;
        frame('#ff0000'); V.cellarK = 0; const a = frame('#ff0000').data, a2 = frame('#ff0000').data, im = frame('#00ff00'), b = im.data; let n = 0;
        for (let i = 0; i < b.length; i += 4) { const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]), e = Math.abs(a[i] - a2[i]) + Math.abs(a[i + 1] - a2[i + 1]); if (d > 90 && e < 40) { n++; b[i] = 255; b[i + 1] = 0; b[i + 2] = 0; } }
        cx.setTransform(1, 0, 0, 1, 0, 0); cx.putImageData(im, 0, 0);
        res.push({ x, y, pct: (n / (lw * lh)) * 100, url: n ? cv.toDataURL('image/png') : null });
      } } finally { for (const n in sv) if (Object.hasOwn(V, n)) delete V[n]; }
      res.sort((p, q) => q.pct - p.pct);
      const N = Object.fromEntries(Object.entries(DECO).map(([a, b]) => [b, a.slice(0, 6)])), q0 = res[0], cells = [];
      for (let y = q0.y - 3; y <= q0.y + 6; y++) { let s = String(y).padStart(3) + ' '; for (let x = q0.x - 5; x <= q0.x + 5; x++) { const i = y * m.w + x, inn = x >= 0 && y >= 0 && x < m.w && y < m.h; s += (inn ? (m.tiles[i] === TILE.WALL ? '#' : '.') + (m.edge[i] ? 'e' : ' ') + (m.deco[i] ? N[m.deco[i]] : '') + (m.height?.[i] || '') + (m.tallMask?.[i] ? 'T' : '') : '-').padEnd(10); } cells.push(s); }
      return { cells, info: m.w + 'x' + m.h, list: res.map((q) => [q.x, q.y, +q.pct.toFixed(3)]), pics: res.slice(0, ${shots}).filter((q) => q.pct >= ${MIN}).map((q) => ({ x: q.x, y: q.y, url: q.url })) };`);
    if (!r) { bad++; console.log(`  ✗ ${stage}:${id} 調べられない`, p.problems.slice(-1).map((q) => q.text).join()); continue; }
    const hit = r.list.filter((q) => q[2] >= MIN), clear = CLEAR.has(`${stage}:${id}`); if (hit.length && !clear) bad++;
    console.log(`${hit.length ? (clear ? '△' : '✗') : '○'} ${stage}:${id}（${r.info}）　${hit.length && clear ? '窓ごしの床（絵で確かめる）　' : ''}${hit.length ? hit.map(([x, y, v]) => `${x},${y} ${v.toFixed(2)}%`).join('　') : 'すき間なし'}`);
    if (hit.length && args.includes('--cells')) console.log(r.cells.join('\n'));
    r.pics.forEach((q, i) => fs.writeFileSync(path.join(out, `${stage}_${id}_${i}.png`), Buffer.from(q.url.split(',')[1], 'base64')));
  }
  for (const q of H.problems.slice(0, 5)) console.log(`  エラー ${q.kind}: ${q.text}`);
} finally { await H.close(); }
process.exitCode = bad ? 1 : 0;
