// File: tools/maps/boxSweep.mjs
// 2D で描く置き物の絵が、決めた四角の外へ出ていないか、全部のマップで調べる（2026-12-31）
//   四角の外へ描くと、人がうしろに立ったときに、はしがまっすぐ切れる・壁の絵が上に貼られる（ui/meltLayer.js・ui/glScene.js の glInBox）。
//   npm run smoke も同じ調べ方をするが、1 ステージにつき 1 階だけ。大きい桜のはみ出しは、たまにしか見つからなかった
//   node tools/maps/boxSweep.mjs [mansion,brothel] [--spots 12] [--seed 11] [--reps 1]
//     ステージを分けて、3 つほど同時に走らせると早い（1 ステージ 20〜60 秒）。見つかったら、最後に「どの絵・何 px・どのマップ」を出して、1 で終わる
import { launch } from '../proof/harness.mjs';
import { TOUR } from '../map-tour.mjs';

const args = process.argv.slice(2);
const num = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? Number(args[i + 1]) : d; };
const stages = (args[0] && !args[0].startsWith('--') ? args[0] : Object.keys(TOUR).filter((s) => s !== 'base').join(',')).split(',');
const seed = num('seed', 11), spots = num('spots', 12), reps = num('reps', 1);
const wrong = stages.filter((s) => !TOUR[s] || s === 'base');
if (wrong.length) { console.log(`ステージが無い：${wrong.join('、')}（${Object.keys(TOUR).filter((s) => s !== 'base').join('・')}）`); process.exit(1); }

const found = new Map();   // 描いた所 → { 回数, 最大の px, マップ }
let stood = 0, maps = 0;
const t0 = Date.now();
const H = await launch({ width: 1280, height: 720 });
try {
  let p = null;
  for (const stage of stages) {
    if (!p) p = await H.open({ seed, stage, outDir: 'tools/out/box-sweep', warmSec: 0.6 });
    else { await p.run(`${p.G} g.enterStage('${stage}'); return 1;`); await p.step(0.4, { fps: 15 }); await new Promise((r) => setTimeout(r, 1200)); await p.step(0.4, { fps: 15 }); }
    for (const [id, floor, terrain = id] of TOUR[stage]) for (let r = 0; r < reps; r++) {
      // 背の高い置き物の多い所から、離れた所を選ぶ
      const pts = await p.run(`${p.G} const run = g.save.currentRun; window.__vt.seed(${seed + r * 31});
        for (let t = 0; t < 40; t++) { if (t) run.seed = (run.seed + 7919 + ${r}) >>> 0; run.nextTerrain = ${JSON.stringify(terrain)}; ex.startFloor(${floor}); if (!ex.map.theme?.id) break; }
        const m = ex.map; const { MELT_PROPS } = await import('/src/ui/meltLayer.js'); const list = [];
        for (let y = 2; y < m.h - 2; y++) for (let x = 2; x < m.w - 2; x++) {
          if (!m.isWalkable(x, y)) continue;
          let k = Math.random();
          for (let yy = y - 5; yy <= y + 4; yy++) for (let xx = x - 7; xx <= x + 7; xx++) { const d = m.decoAt(xx, yy); if (d) k += MELT_PROPS.has(d) ? 3 : m.tiles[yy * m.w + xx] === 0 ? 1 : 0; }
          list.push({ x, y, k });
        }
        list.sort((a, b) => b.k - a.k); const out = [];
        for (const q of list) if (out.length < ${spots} && out.every((o) => Math.abs(o.x - q.x) + Math.abs(o.y - q.y) > 4)) out.push(q);
        g.glSceneDebug.checkBox = true; return out;`);
      maps += 1;
      for (const q of pts) {
        await p.run(`${p.G} ex.hero.moveTo(${q.x}, ${q.y}); ex.hero.fromX = ${q.x}; ex.hero.fromY = ${q.y}; ex.units = ex.units.filter((u) => u.kind !== 'enemy'); ex.refresh?.(); return 1;`);
        await p.step(0.3, { fps: 10 });
        stood += 1;
      }
      for (const [where, n, px] of await p.run(`${p.G} const b = g.glSceneDebug.boxOut, o = [...b].map(([k, v]) => [k, v.n, v.px]); b.clear(); return o;`)) {
        const a = found.get(where) ?? { n: 0, px: 0, at: new Set() };
        a.n += n; a.px = Math.max(a.px, px); a.at.add(`${stage}:${id}`);
        found.set(where, a);
      }
    }
  }
  console.log(`マップ ${maps}・立った所 ${stood}・${Math.round((Date.now() - t0) / 1000)} 秒${p.problems.length ? `・画面のエラー ${p.problems.length}` : ''}`);
  for (const [where, a] of [...found].sort((x, y) => y[1].px - x[1].px)) console.log(`✗ ${a.px} px（${a.n} 回）　${where}　［${[...a.at].join(' ')}］`);
  console.log(found.size ? '四角を広げる（ui/cellBox.js に渡す mx・h1 など）' : 'はみ出しは無し');
  process.exitCode = found.size || p.problems.length ? 1 : 0;
} finally { await H.close(); }
process.exit();
