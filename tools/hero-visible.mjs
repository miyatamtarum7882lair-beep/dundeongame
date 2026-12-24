// File: tools/hero-visible.mjs
// 主人公の見え方をはかる（2026-12-24）：マップのいろいろな所に立たせて、手前の壁・木・建物に、体の何割が隠れているかを数字にする
//   node tools/hero-visible.mjs [--maps dungeon:stone,meadow]（無ければ全部。map-tour.mjs と同じ名前） [--seed 7] [--spots 40] [--shot 出す先]（いちばん見えない所の絵） [--json 出す先]
//   はかり方：主人公の体の所に、白い四角・黒い四角を描いて、できあがった画面の差を見る（差が大きいほど、よく見えている）。
//     くらべる元は、同じ四角を、壁を全部描いたあとに描いたもの（＝何にも隠れていないとき）。明かり・にじみは、どちらも同じにかかる
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './proof/harness.mjs';
import { TOUR } from './map-tour.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const seed = Number(opt('seed', '7')), spots = Number(opt('spots', '40')), shot = opt('shot', null);
if (shot) fs.mkdirSync(shot, { recursive: true });
const plan = [];
for (const w of String(opt('maps', Object.keys(TOUR).filter((k) => k !== 'base').join(','))).split(',')) {
  const [st, id] = w.split(':');
  const list = (TOUR[st] ?? []).filter((m) => !id || m[0] === id);
  if (list.length) plan.push([st, list]); else console.log(`  ✗ マップが無い：${w}`);
}
const H = await launch();
const all = [];
let bad = 0;
try {
  for (const [stage, list] of plan) {
    const p = await H.open({ seed, stage, warmSec: 1, outDir: shot ?? '.' });
    for (const [id, floor, terrain = id] of list) {
      const r = await p.run(`${p.G}
        const run = g.save.currentRun; window.__vt.seed(${seed});
        for (let t = 0; t < 40; t++) { if (t) run.seed = (run.seed + 7919) >>> 0; run.nextTerrain = ${JSON.stringify(terrain)}; ex.startFloor(${floor}); if (!ex.map.theme?.id) break; }
        const m = ex.map, V = g.dungeonView, T = g.B.tile.size, h = ex.hero;
        ex.units = ex.units.filter((u) => u.kind !== 'enemy');
        const D = await import('/src/dungeon/generate.js').catch(() => ({}));
        const STAIRS = D.TILE?.STAIRS ?? 2;
        const wall = (x, y) => x < 0 || y < 0 || x >= m.w || y >= m.h || !m.isWalkable(x, y);
        const cand = [];
        for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
          // 出口のマスは、次の階へ進んでしまう。手前に人が立っている所は、壁のせいではない（輪郭で補う。ui/heroOutline.js）
          if (wall(x, y) || m.tiles[y * m.w + x] === STAIRS || (m.height && m.heightAt(x, y) !== 0) || ex.units.some((u) => u !== h && Math.abs(u.tx - x) <= 1 && u.ty >= y && u.ty <= y + 2)) continue;
          let n = 0;   // 手前（南）に壁がどれだけあるか
          for (let dy = 1; dy <= 5; dy++) for (let dx = -2; dx <= 2; dx++) if (wall(x + dx, y + dy)) n += dy <= 3 ? 2 : 1;
          if (n) cand.push({ x, y, n, r: ((x * 7349 + y * 9151 + ${seed} * 31) % 1009) / 1009 });
        }
        cand.sort((a, b) => a.r - b.r);
        const pick = cand.slice(0, ${spots});
        // 主人公の所に描く四角（体の大きさ）
        const mark = { col: null, m: null, again: false };
        const body = V.drawUnitBody, lights = V.lightsPersp;
        const box = (c) => { c.save(); c.setTransform(mark.m); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = mark.col; c.fillRect(-13, -84, 26, 80); c.restore(); };
        V.drawUnitBody = function (c, d, v, e, time) {
          if (d.unit !== h) return body.call(this, c, d, v, e, time);
          const t = c.getTransform(); t.translateSelf(v.x, v.y); mark.m = t;
          void c.canvas;   // ためた壁を、先に貼る
          return box(c);
        };
        const cv = document.querySelector('canvas');
        V.lightsPersp = function (...a) { if (mark.again && mark.m) box(cv.getContext('2d')); return lights.apply(this, a); };
        const small = document.createElement('canvas'); const sg = small.getContext('2d', { willReadFrequently: true });
        const grab = (R) => { sg.clearRect(0, 0, small.width, small.height); sg.drawImage(cv, R.x, R.y, R.w, R.h, 0, 0, small.width, small.height); return sg.getImageData(0, 0, small.width, small.height).data; };
        g.worldCover.off = true; const lens = g.save.settings.mapLens; g.save.settings.mapLens = false;
        m.explored.fill(1);
        const settle = () => { for (let k = 0; k < 2; k++) g.renderOnce(); };
        const out = [];
        for (const q of pick) {
          h.moveTo(q.x, q.y); h.fromX = q.x; h.fromY = q.y; ex.refresh?.(); m.explored.fill(1); ex.camera.snap(ex.heroFeet(), m);
          mark.col = '#fff'; mark.again = false; settle();
          const t = mark.m; if (!t) continue;
          const a = new DOMPoint(-13, -84).matrixTransform(t), b = new DOMPoint(13, -4).matrixTransform(t);
          const R = { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
          small.width = 13; small.height = 40;
          const im = {};
          for (const again of [false, true]) for (const col of ['#fff', '#000']) { mark.col = col; mark.again = again; g.renderOnce(); im[(again ? 'r' : 'n') + col] = grab(R).slice(); }
          let N = 0, D = 0, hid = 0, cnt = 0;
          for (let i = 0; i < im['n#fff'].length; i += 4) { let n = 0, d = 0; for (let c = 0; c < 3; c++) { n += im['n#fff'][i + c] - im['n#000'][i + c]; d += im['r#fff'][i + c] - im['r#000'][i + c]; } N += n; D += d; if (d > 30) { cnt++; if (n < d * 0.5) hid++; } }
          out.push({ x: q.x, y: q.y, see: D ? N / D : 1, hid: cnt ? hid / cnt : 0 });
        }
        V.drawUnitBody = body; V.lightsPersp = lights; g.save.settings.mapLens = lens;
        out.sort((a, b) => a.see - b.see);
        const pics = [];
        for (const o of out.slice(0, ${shot ? 2 : 0})) { h.moveTo(o.x, o.y); h.fromX = o.x; h.fromY = o.y; ex.refresh?.(); m.explored.fill(1); ex.camera.snap(ex.heroFeet(), m); settle(); pics.push(cv.toDataURL('image/jpeg', 0.9)); }
        g.worldCover.off = false;
        return { pics, n: out.length, all: out, info: (m.terrain ?? '') + (m.castleLook ?? '') };`);
      if (!r) { bad++; console.log(`  ✗ ${stage}:${id} はかれない`, JSON.stringify(p.problems.slice(0, 2))); p.problems.length = 0; continue; }
      const mean = r.all.reduce((s, o) => s + o.see, 0) / Math.max(1, r.n);
      const low = r.all.filter((o) => o.see < 0.8).length;
      all.push({ map: `${stage}:${id}`, n: r.n, mean, low, worst: r.all.slice(0, 5) });
      console.log(`  ${`${stage}:${id}`.padEnd(20)} 平均 ${(mean * 100).toFixed(0).padStart(3)}%  8割未満 ${String(low).padStart(2)}/${r.n}  低い順 ${r.all.slice(0, 4).map((o) => `${(o.see * 100).toFixed(0)}%(${o.x},${o.y})`).join(' ')}`);
      for (const [k, url] of r.pics.entries()) fs.writeFileSync(path.join(shot, `${stage}_${id}_${k}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
      if (p.problems.length) { bad += p.problems.length; console.log('  ✗', JSON.stringify(p.problems.slice(0, 2))); p.problems.length = 0; }
    }
  }
} finally { await H.close(); }
const mean = all.reduce((s, o) => s + o.mean, 0) / Math.max(1, all.length);
console.log(`合わせて ${all.length} マップ：平均 ${(mean * 100).toFixed(1)}%・8 割未満 ${all.reduce((s, o) => s + o.low, 0)}/${all.reduce((s, o) => s + o.n, 0)} か所`);
if (opt('json', null)) fs.writeFileSync(opt('json'), JSON.stringify(all));
if (bad) process.exitCode = 1;
