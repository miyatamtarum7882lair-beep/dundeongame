// File: tools/ambience-tour.mjs
// 環境音めぐり（2026-12-28。docs/ambience.md）：本物の時計でゲームを開き、マップをひとつずつ回って、鳴っている環境音の大きさを、その場の曲とくらべる
//   node tools/ambience-tour.mjs [--maps dungeon,meadow:forest]（無ければ全部。2 分ほど）
//   画面は 1 秒 5 コマだけ描く（絵の重さで、音の読みこみが遅れないように）。入り・ゆれは切って、表どおりの大きさを測る
//   --draw：ふつうに描きながら（音の途切れを見るとき）
//   見る所：どのマップでも読めて鳴る・曲より 5〜16 デシベル小さい・単発の音も鳴る・エラーが無い
import { launch } from './proof/harness.mjs';
import { TOUR } from './map-tour.mjs';

const args = process.argv.slice(2), i = args.indexOf('--maps');
const plan = (i >= 0 ? args[i + 1].split(',') : Object.keys(TOUR)).map((w) => { const [st, id] = w.split(':'); return [st, TOUR[st].filter((m) => !id || m[0] === id)]; }).sort((a, b) => (b[0] === 'base') - (a[0] === 'base'));   // 拠点は、はじめに居る所なので、先に
const H = await launch({ width: 640, height: 360, realTime: true });
let bad = 0;
try {
  const p = await H.live();
  await p.run(`for (const b of document.querySelectorAll('button')) if (b.textContent.match(/冒険を始める|続きから/)) b.click(); return 1;`);
  await p.sleep(2500);
  if (!args.includes('--draw')) await p.run(`${p.G} window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 200); g.ambience.C = { ...g.ambience.C, inSec: 0.3, outSec: 0.3, driftLow: 1 }; return 1;`);
  // 耳の感じ方に合わせた大きさ（K 特性）を、環境音の道と、曲の道で測る
  await p.run(`${p.G} const A = g.audio, x = A.ctx; const tap = (n) => { const s = x.createBiquadFilter(), h = x.createBiquadFilter(), a = [0, 1].map(() => { const q = x.createAnalyser(); q.fftSize = 32768; return q; }), sp = x.createChannelSplitter(2); s.type = 'highshelf'; s.frequency.value = 1500; s.gain.value = 4; h.type = 'highpass'; h.frequency.value = 38; const st = x.createGain(); st.channelCount = 2; st.channelCountMode = 'explicit'; n.connect(st).connect(s).connect(h).connect(sp); a.forEach((q, k) => sp.connect(q, k)); return a; };
    const taps = { amb: tap(A.ambDuck), bgm: tap(A.bgmCalm) }, d = new Float32Array(32768);
    window.__level = (k) => { let e = 0; for (const q of taps[k]) { q.getFloatTimeDomainData(d); let s = 0; for (const v of d) s += v * v; e += s / d.length; } return e; };
    c.gainMp?.(0); return 1;`);
  for (const [stage, list] of plan) {
    if (stage !== 'base') { await p.run(`${p.G} g.enterStage('${stage}'); return 1;`); await p.sleep(700); }
    for (const [id, floor, terrain = id] of list) {
      if (stage !== 'base') await p.run(`${p.G} const run = g.save.currentRun; for (let t = 0; t < 40; t++) { if (t) run.seed = (run.seed + 7919) >>> 0; run.nextTerrain = ${JSON.stringify(terrain)}; ex.startFloor(${floor}); if (!ex.map.theme?.id) break; } ex.units = ex.units.filter((u) => u.kind !== 'enemy'); ex.refresh?.(); return 1;`);
      const r = await p.run(`${p.G} const a = g.ambience, wait = (ms) => new Promise((r) => setTimeout(r, ms)); await wait(500); const key = a.scene?.key, want = a.scene?.beds.length ?? 0;
        let ms = 0; for (; ms < 8000 && a.beds.size < want; ms += 50) await wait(50);
        await wait(700); let am = 0, bg = 0; for (let k = 0; k < 3; k++) { await wait(400); am += __level('amb') / 3; bg += __level('bgm') / 3; }
        const db = (v) => -0.691 + 10 * Math.log10(v + 1e-12); const shots = (a.scene?.shots ?? []).map((s) => [s.id, a.playShot(s)]);
        return { key, ms, beds: [...a.beds].map(([n, b]) => n + ' ' + b.level.toFixed(2)), want, amb: db(am), bgm: db(bg), shots, state: g.audio.ctx.state };`);
      const off = r && (r.beds.length !== r.want || !r.want || r.shots.some((s) => !s[1]) || r.state !== 'running' || r.amb < -60);
      if (!r || off) bad++;
      console.log(`${off || !r ? '✗ ' : ''}${stage}:${id}`.padEnd(22), r ? `${r.key?.padEnd(26)} 環境音 ${r.amb.toFixed(0)}・曲 ${r.bgm.toFixed(0)}（差 ${(r.amb - r.bgm).toFixed(0)}）・読みこみ ${r.ms} ms・${r.beds.join(' ／ ')}${r.shots.length ? `・単発 ${r.shots.map((s) => s[0] + (s[1] ? '' : '✗')).join(' ')}` : ''}` : '答えが無い');
    }
  }
  console.log(`音の途切れ ${await p.run(`${p.G} return g.audio.ctx.playbackStats?.underrunEvents ?? '（測れない）';`)} 回`);
  for (const q of p.problems) { bad++; console.log(`✗ ${q.kind}: ${q.text}`); }
} finally { await H.close(); }
process.exit(bad ? 1 : 0);
