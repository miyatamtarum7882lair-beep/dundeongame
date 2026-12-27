// File: tools/map-tour.mjs
// マップめぐり（2026-12-24）：ステージのマップを、ひとつずつ同じ条件（同じ種・同じ立ち位置）で撮る。景色（天候・時刻・光）を直す前と後を見くらべる
//   node tools/map-tour.mjs --out 出す先 [--maps dungeon:stone,meadow:forest]（無ければ全部。ステージの名前だけなら、そのステージ全部）
//     [--views a,b,c]（a：いちばん大きな部屋の手前・b：2 番目の部屋・c：始まりの場所・s：光の差しこむ所・w：窓の前・u：地下・h：高い所の手前の面がよく見える所・j：段か梯子の前・k：置き物の種類が多い所・l：水ぎわ） [--seed 7] [--sec 1.2] [--girls 2]
//     [--floor 3]（階。時刻が変わる。最後の階・階で決まるマップには効かない） [--grid]（まわりの地図の文字）
//     [--hud]（画面の表示も入れて撮る。ふつうは、マップだけ）
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './proof/harness.mjs';

/** ステージごとのマップ：[見出し, 階, 地形]。城（brothel）は、階の番号がマップの順 */
export const TOUR = {
  dungeon: [['stone', 2], ['prison', 2], ['bath', 2], ['library', 2], ['boss', 5, null]],
  meadow: [['meadow', 2], ['forest', 2], ['riverside', 2], ['flowerField', 2], ['boss', 5, null]],
  district: [['plaza', 2], ['club', 2], ['rain', 2], ['tavern', 2], ['slum', 2], ['casino', 5, null]],
  mansion: [['hall', 1, null], ['bath', 2], ['shrine', 2], ['lab', 2], ['library', 2], ['garden', 2], ['greenhouse', 2], ['ballroom', 2], ['music', 2], ['chapel', 2], ['punish', 2], ['kitchen', 2], ['laundry', 2], ['portrait', 2], ['clock', 2], ['dining', 2], ['throne', 6, null]],
  brothel: [['gate', 1, null], ['servants', 2, null], ['academy', 3, null], ['greatHall', 4, null], ['gallery', 5, null], ['milkery', 6, null], ['overlook', 7, null], ['corridor', 8, null], ['mirrorHall', 9, null], ['throne', 10, null]],
  east: [['onsen', 2], ['inn', 2], ['apothecary', 2], ['sakura', 2], ['lakeside', 2], ['pavilion', 5, null]],
  academy: [['classWing', 2], ['clinicLab', 2], ['gymField', 2], ['poolBeach', 2], ['canteen', 2], ['bookMusic', 2], ['dormShrine', 2], ['councilRoom', 5, null]],
  base: [['camp', 0, null]]
};

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const has = (n) => args.includes(`--${n}`);
if (process.argv[1]?.endsWith('map-tour.mjs')) await main();

async function main() {
  const out = path.resolve(opt('out', 'tools/out/map-tour'));
  fs.mkdirSync(out, { recursive: true });
  const want = String(opt('maps', Object.keys(TOUR).join(','))).split(',').filter(Boolean);
  const plan = new Map();
  for (const w of want) {
    const [st, id] = w.split(':');
    if (!TOUR[st]) { console.log(`  ✗ ステージが無い：${st}`); continue; }
    const list = TOUR[st].filter((m) => !id || m[0] === id);
    if (!list.length) console.log(`  ✗ マップが無い：${w}`);
    plan.set(st, [...(plan.get(st) ?? []), ...list]);
  }
  const views = String(opt('views', 'a,b')).split(',');
  const seed = Number(opt('seed', '7'));
  const sec = Number(opt('sec', '1.2'));
  const girls = Number(opt('girls', '0'));
  const H = await launch();
  let bad = 0;
  try {
    for (const [stage, list] of plan) {
      const p = await H.open({ seed, stage: stage === 'base' ? null : stage, warmSec: 1.5, outDir: out });
      for (const [id, floor0, terrain = id] of list) {
        const floor = terrain == null ? floor0 : Number(opt('floor', floor0));   // --floor：階（時刻が変わる）
        const spots = stage === 'base' ? await p.run(`${p.G} const f = ex.map.camp?.fire; return { a: { x: ex.hero.tx, y: ex.hero.ty }, b: f && { x: f.x - 3, y: f.y + 2 } };`) : await p.run(`${p.G}
          const run = g.save.currentRun; window.__vt.seed(${seed});
          for (let t = 0; t < 40; t++) { if (t) run.seed = (run.seed + 7919) >>> 0; run.nextTerrain = ${JSON.stringify(terrain)}; ex.startFloor(${floor}); if (!ex.map.theme?.id) break; }
          const m = ex.map;
          ex.units = ex.units.filter((u) => u.kind !== 'enemy'); ex.refresh?.();
          const W = (x, y) => m.isWalkable(x, y) && (!m.height || m.heightAt(x, y) === 0);
          const near = (x, y) => { let best = null; for (let yy = 1; yy < m.h - 1; yy++) for (let xx = 1; xx < m.w - 1; xx++) { if (!W(xx, yy)) continue; const d = Math.hypot(xx - x, yy - y); if (!best || d < best.d) best = { x: xx, y: yy, d }; } return best && { x: best.x, y: best.y }; };
          const rooms = (m.rooms ?? []).slice().sort((a, b) => b.w * b.h - a.w * a.h);
          const spot = (r) => r && near(r.x + r.w / 2, r.y + r.h * 0.72);
          const o = { a: spot(rooms[0]) ?? { x: ex.hero.tx, y: ex.hero.ty }, b: spot(rooms[1]), c: { x: ex.hero.tx, y: ex.hero.ty }, d: spot(rooms[2]), e: spot(rooms[3]), f: spot(rooms[4]) };
          const R = { ...await import('/src/ui/dungeonRealism.js'), ...await import('/src/ui/realism/places.js') };
          const L = R.realismOf(m); const sh = R.shaftsOf(m, L, g.B.tile.size).find((s) => !s.under);
          if (sh) o.s = near(sh.tx, sh.ty + 2);
          const W2 = await import('/src/ui/windowLight.js'); const PC = g.B.render.persp; g.renderOnce?.();
          const wl = W2.windowsOf(m, ex, { T: g.B.tile.size, WH: m.dcfg?.layout === 'district' ? PC.cityWallH : ex.mansion ? PC.mansionWallH : PC.brothelWallH }).all;
          const wb = wl.map((w) => ({ w, n: wl.filter((q) => q.y === w.y && Math.abs(q.x - w.x) < 9).length + (w.add ? 2 : 0) + (W(w.x, w.y + 3) && W(w.x, w.y + 5) ? 3 : 0) })).sort((p, q) => q.n - p.n)[0];
          if (wb) o.w = near(wb.w.x, wb.w.y + 5);
          const U = m.under; if (U) { const q = (U.walks ?? U.tiles ?? []).filter((t) => m.heightAt(t.x, t.y) < 0); if (q.length) o.u = q[q.length >> 1]; }
          // h・j（2026-12-27）：高低差の見える所
          { const L2 = await import('/src/dungeon/levels.js'); const top = (x, y) => (x < 0 || y < 0 || x >= m.w || y >= m.h ? 0 : L2.standTop(m, x, y));
            const wall = (x, y) => m.tiles[y * m.w + x] === 0 && !(m.height?.[y * m.w + x] > 0);
            let bh = null, bj = null;
            for (let y = 6; y < m.h - 2; y++) for (let x = 6; x < m.w - 6; x++) {
              if (!W(x, y) || L2.stairAt(m, x, y)) continue;
              let n = 0, st = 0;
              for (let yy = y - 5; yy <= y - 1; yy++) for (let xx = x - 6; xx <= x + 6; xx++) {
                const t = top(xx, yy); if (t > 0 && !wall(xx, yy)) { if (yy + 1 < y && top(xx, yy + 1) < t && !wall(xx, yy + 1)) n += t; else if (top(xx - 1, yy) < t || top(xx + 1, yy) < t) n += t * 0.4; }
                if (L2.stairAt(m, xx, yy)?.top > 0 && Math.abs(xx - x) <= 4) st += 1;
              }
              let front = 0; for (let k = 1; k <= 2; k++) if (top(x, y - k) > 0 || wall(x, y - k)) front++;
              const sc = n - front * 3;
              if (n > 3 && (!bh || sc > bh.sc)) bh = { x, y, sc };
              const sj = Math.min(st, 3) * 6 + n * 0.5 - front * 3;
              if (st && (!bj || sj > bj.sc)) bj = { x, y, sc: sj };
            }
            if (bh) o.h = bh; if (bj && !(bh && Math.abs(bj.x - bh.x) + Math.abs(bj.y - bh.y) < 4)) o.j = bj; }
          { // k・l（2026-12-27）：置き物の多い所・水ぎわ
            const D3 = await import('/src/ui/district3d.js'); const { DECO } = await import('/src/dungeon/tiles.js'); const wet = new Set([DECO.LAKE, DECO.ONSEN, DECO.POOLW, DECO.WATER]);
            let bk = null, bl = null;
            for (let y = 6; y < m.h - 2; y++) for (let x = 6; x < m.w - 6; x++) {
              if (!W(x, y)) continue;
              const kinds = new Map(); let n = 0, edge = 0;
              for (let yy = y - 5; yy <= y; yy++) for (let xx = x - 5; xx <= x + 5; xx++) {
                const d = m.decoAt(xx, yy);
                if (wet.has(d)) { if (!wet.has(m.decoAt(xx, yy - 1))) edge += 2; if (!wet.has(m.decoAt(xx - 1, yy)) || !wet.has(m.decoAt(xx + 1, yy))) edge++; } else if (d && m.tiles[yy * m.w + xx] === 0 && D3.furnOf(d)) { kinds.set(d, (kinds.get(d) ?? 0) + 1); n++; }
              }
              let front = 0; for (let k = 1; k <= 2; k++) if (m.tiles[(y + k) * m.w + x] === 0) front++;
              const sk = kinds.size * 5 + Math.min(n, 14) - front * 4;
              if (n && (!bk || sk > bk.sc)) bk = { x, y, sc: sk };
              if (edge && (!bl || edge - front * 4 > bl.sc)) bl = { x, y, sc: edge - front * 4 };
            }
            if (bk) o.k = bk; if (bl) o.l = bl; }
          o.info = m.terrain + ' ' + (m.mansionLook ?? '') + (m.castleLook ?? '') + ' ' + m.w + 'x' + m.h;
          return o;`);
        if (!spots) { console.log(`  ✗ ${stage}:${id} 作れない`); bad++; continue; }
        for (const v of views) {
          const q = spots[v];
          if (!q) continue;
          if (stage === 'base') { if (v !== 'a') await p.run(`${p.G} ex.hero.moveTo(${q.x}, ${q.y}); ex.hero.fromX = ${q.x}; ex.hero.fromY = ${q.y}; ex.refresh?.(); return 1;`); } else {
            await p.run(`${p.G} ex.hero.moveTo(${q.x}, ${q.y}); ex.hero.fromX = ${q.x}; ex.hero.fromY = ${q.y}; ex.units = ex.units.filter((u) => u.kind !== 'enemy'); ex.refresh?.();
              for (let k = 0; k < ${girls}; k++) { const f = ex.freeNear(ex.hero.tx + (k % 2 ? -2 : 2), ex.hero.ty - 2 - k); const sp = [...new Set(g.save.currentRun.roster ?? [])][k]; const u = f && ex.spawnEnemy?.(sp ?? ['thiefChan', 'peachGal', 'jitoMaid'][k % 3], f.x, f.y); if (u) u.stunTurns = 99; }
              return 1;`);
          }
          await p.step(sec);
          if (has('grid')) console.log(`  ${stage}:${id} ${v}\n` + await p.run(`${p.G} const m = ex.map; const S3 = await import('/src/ui/span3d.js'); const L = await import('/src/dungeon/levels.js'); const hx = ex.hero.tx, hy = ex.hero.ty; let o = '';
            for (let y = hy - 8; y <= hy + 5; y++) { let s = ''; for (let x = hx - 14; x <= hx + 14; x++) { const sp = S3.spanAt(m, x, y); const h = m.height ? m.heightAt(x, y) : 0; s += x === hx && y === hy ? 'H' : sp ? (sp.own > 0 ? 'B' : 'b') : L.stairAt(m, x, y) ? 's' : !m.isWalkable(x, y) ? (m.decoAt(x, y) ? 'd' : '#') : h > 0 ? h : h < 0 ? 'u' : '.'; } o += '    ' + s + ' ' + y + '\\n'; } return o;`));   // まわりの地図（# 壁・d 置き物の壁・B 橋・s 段・数字 高さ・u 地下）
          if (has('hud')) await p.shot(`${stage}_${id}_${v}`, { scale: 2 / 3 });
          else {   // マップだけ（画面の表示・知らせは入れない）：ドットの層をそのまま
            const url = await p.run(`${p.G} g.worldCover.off = true; g.renderOnce(); g.worldCover.off = false; return document.querySelector('canvas').toDataURL('image/jpeg', 0.92);`);
            if (typeof url !== 'string') { bad++; console.log(`  ✗ ${stage}:${id} ${v} 絵が作れない`, url); for (const e of p.problems.slice(-3)) console.log(`    ${e.kind}: ${e.text}`); continue; }
            fs.writeFileSync(path.join(out, `${stage}_${id}_${v}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
          }
        }
        console.log(`  ${stage}:${id} ${spots.info ?? ''}`);
      }
      if (p.problems.length) { bad += p.problems.length; for (const q of p.problems.slice(0, 6)) console.log(`  ✗ ${q.kind}: ${q.text}`); p.problems.length = 0; }
    }
  } finally { await H.close(); }
  if (bad) process.exitCode = 1;
}
