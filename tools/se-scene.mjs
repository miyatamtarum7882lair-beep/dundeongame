// File: tools/se-scene.mjs
// 効果音を「場面ごと」に確かめる（2026-12-31）：本物のゲームで、その場面に鳴る効果音を書き留め、同じ合成・同じ仕上げで 1 本に混ぜて書き出し、埋もれている音を数える
//   1 つずつ測る道具（tools/se-render.mjs・se-level.mjs）では、「重なって、混ざって聞こえる」が分からないため
//   node tools/se-scene.mjs                      … 場面の一覧
//   node tools/se-scene.mjs hit bound            … その場面を書き留めて、混ぜて、測る（all で全部。長いので 3〜4 つずつ）
//     --out 先のフォルダ（wav・png・json を置く。ふだんは tools/out/se-scene） --tag 名前（ファイルの名前の後ろに付ける。before・after など）
//     --rec だけ書き留める（json）／--mix 書き留めた json から混ぜる（ゲームは開かない）／--seed 数／--brief 表を短く
//     --page … 先のフォルダにある before・after の wav を、並べて聞く 1 枚（聞き比べ.html）を作る。場面ごとの大きさも、前と後を出す（弱くなっていないか）
//     環境変数 PROOF_ROOT=フォルダ：そのフォルダの src で動かす（直す前の写しと、同じ道具で比べる）
//   表の見かた：時刻・音の名前・大きさ（dB。仕上げの前）・鳴っている所・帯・埋もれている割合と、埋もれさせている音。× は、同じ音の重なりなどで鳴らなかったもの
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './proof/harness.mjs';
import { SCENE_GROUPS, SE_SCENES } from './se/scenes.mjs';
import { comparePage } from './se/comparePage.mjs';
import { loudnessOf } from './se/loudness.mjs';
import { BAND_EDGES, mixInPage, wavOf } from './se/mixPage.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const has = (n) => args.includes(`--${n}`);
const WITH = new Set(['out', 'tag', 'seed']);
const names = args.filter((a, i) => !a.startsWith('--') && !WITH.has(args[i - 1]?.slice(2)));
if (has('page')) { writePage(path.resolve(opt('out', 'tools/out/se-scene'))); process.exit(0); }
if (!names.length) { for (const s of SE_SCENES) console.log(`${s.id.padEnd(10)} ${s.title}`); process.exit(0); }
const list = names.includes('all') ? SE_SCENES : names.map((n) => SE_SCENES.find((s) => s.id === n) ?? (() => { throw new Error(`そんな場面は無い：${n}`); })());
const OUT = path.resolve(opt('out', 'tools/out/se-scene')), TAG = opt('tag', 'now'), SEED = Number(opt('seed', 5));
fs.mkdirSync(OUT, { recursive: true });
const fileOf = (s, ext) => path.join(OUT, `${s.id}-${TAG}.${ext}`);

/** 前と後を、並べて聞くページ（フォルダにある物だけを並べる） */
function writePage(dir) {
  const read = (id, tag) => { try { return JSON.parse(fs.readFileSync(path.join(dir, `${id}-${tag}.json`), 'utf8')); } catch { return null; } };
  const wav = (id, tag) => (fs.existsSync(path.join(dir, `${id}-${tag}.wav`)) ? `${id}-${tag}.wav` : null);
  const groups = SCENE_GROUPS.map(([name, ids]) => ({
    name,
    items: ids.map((id) => {
      const s = SE_SCENES.find((x) => x.id === id), b = read(id, 'before')?.sum, a = read(id, 'after')?.sum;
      return { title: s.title, before: s.events && !s.before ? null : wav(id, 'before'), after: wav(id, 'after'), note: b && a && !s.events ? `鳴る音 ${b.played} → ${a.played}・同時に ${b.liveMax} → ${a.liveMax}` : '' };
    }).filter((x) => x.before || x.after)
  })).filter((g) => g.items.length);
  const file = path.join(dir, '聞き比べ.html');
  fs.writeFileSync(file, comparePage(groups));
  console.log(`書いた：${file}（${groups.reduce((n, g) => n + g.items.length, 0)} 場面）\n大きさ（耳の感じ方に合わせた dB。いちばん大きい 0.4 秒／1.5 秒）：前 → 後`);
  for (const x of groups.flatMap((g) => g.items)) if (x.before && x.after) {
    const [b, a] = [x.before, x.after].map((f) => loudnessOf(path.join(dir, f)));
    console.log(`  ${b.peak} → ${a.peak}（${a.peak >= b.peak ? '+' : ''}${(a.peak - b.peak).toFixed(1)}）／${b.long} → ${a.long}（${a.long >= b.long ? '+' : ''}${(a.long - b.long).toFixed(1)}）  ${x.title}`);
  }
}

/** 本物のゲームで、その場面に鳴らそうとした効果音を書き留める */
async function record(H, s) {
  if (s.events) return { id: s.id, title: s.title, sec: s.sec, events: (TAG === 'before' && s.before ? s.before : s.events).map(([t, id, o]) => [t, id, { exact: true, ...o }]) };   // 並べて聞くだけ
  const p = await H.open({ seed: SEED, stage: s.stage ?? 'dungeon', warmSec: 0.6, outDir: OUT });
  const run = (code) => p.run(`${p.G} const u = window.__u, us = window.__us; const lab = window.__lab; ${code}; return 1;`);
  const near = s.near ?? [[1, 0]];
  await p.run(`${p.G} const L = await import('/src/battle/fxLab.js'); window.__lab = (v, id) => L.fxLabSkill(c, v, id);
    ex.units = ex.units.filter((x) => x.kind === 'hero'); ex.enemiesAct = (a, done) => done?.();
    const h = ex.hero, all = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, y]) => ex.walk(h.tx + x, h.ty + y)), want = ${JSON.stringify(near)};
    window.__us = want.map((w, i) => all.find(([x, y]) => x === w[0] && y === w[1] && !window['__t' + x + y]) ?? all[i]).filter(Boolean).map(([dx, dy]) => { const e = ex.spawnEnemy('${s.who ?? 'kissDevil'}', h.tx + dx, h.ty + dy, 30); e.appearFx = null; e.dormant = false; e.noticed = true; e.hp = e.maxHp = 1e9; e.setDir?.(-dx, -dy); return e; });
    window.__u = window.__us[0]; h.setDir(window.__u.tx - h.tx, window.__u.ty - h.ty); ex.refresh?.(); return window.__us.length;`);
  await p.step(0.6, { fps: 30 });
  await p.run(`${p.G} window.__se = []; const a = g.audio, put = (id, o) => { window.__se.push([window.__vt.now, id, JSON.parse(JSON.stringify(o ?? {}))]); a.seCalls = (a.seCalls ?? 0) + 1; return true; };
    a.playSE = (id, o) => put(id, o); a.playHandle = (id, o) => { put(id, { ...o, handle: true }); return { fade() {}, setPan() {}, setPos() {}, stopped: true }; }; return 1;`);
  if (s.prep) await run(s.prep);
  let t0 = null;
  if (s.wait) {
    for (let i = 0; i < (s.waitSec ?? 30) * 10; i++) {
      if (s.tick) await run(s.tick);
      await p.step(0.1, { fps: 30 });
      t0 = await p.run(`${p.G} return (${s.wait}) ? window.__vt.now : null;`);
      if (t0 != null) break;
    }
    if (t0 == null) throw new Error(`${s.id}：待っても、その場面にならない`);
    const m = /'(\w+)'/.exec(s.wait)?.[1];   // 待っていた音があれば、その音の時刻から
    if (m) t0 = await p.run(`return window.__se.find((e) => e[1] === '${m}')[0];`);
  }
  if (s.lead) await p.step(s.lead, { fps: 30 });
  if (t0 == null || s.lead) t0 = await p.run('return window.__vt.now;');
  if (s.go) await run(s.go);
  t0 += ((s.skip ?? 0) - (s.back ?? 0)) * 1000;
  const now = await p.run('return window.__vt.now;');
  await p.step(Math.max(0.1, s.sec - (now - t0) / 1000), { fps: 30 });
  const ev = await p.run('return window.__se;');
  const events = ev.filter(([t]) => t >= t0 - 1 && t < t0 + s.sec * 1000).map(([t, id, o]) => [Math.max(0, (t - t0) / 1000), id, o]);
  const bad = p.problems.filter((q) => q.kind !== '読み込み失敗');
  if (bad.length) console.log(`  （${s.id} の問題：${JSON.stringify(bad).slice(0, 300)}）`);
  p.problems.length = 0;
  return { id: s.id, title: s.title, sec: s.sec, events };
}

const recs = [];
if (has('mix')) for (const s of list) recs.push(JSON.parse(fs.readFileSync(fileOf(s, 'json'), 'utf8')));
else {
  const H = list.some((s) => !s.events) ? await launch({ width: 640, height: 360 }) : null;   // 絵は見ないので、小さく（音は変わらない）
  try {
    for (const s of list) {
      const r = await record(H, s);
      fs.writeFileSync(fileOf(s, 'json'), JSON.stringify(r));
      recs.push(r);
      if (has('rec')) console.log(`${s.id}：${r.events.length} 音`);
    }
  } finally { await H?.close(); }
}
if (has('rec')) process.exit(0);

/** 絵の色：ドレインの役（あれば）・そのほか */
let roles = {};
try { ({ DRAIN_ROLE: roles = {} } = await import(new URL('../src/data/drainSounds.js', import.meta.url))); } catch { /* 役の表が無い（直す前） */ }
const HUE = { pull: 330, take: 45, lose: 200, small: 130 };
const hues = Object.fromEntries(Object.entries(roles).map(([id, r]) => [id, HUE[r] ?? 220]));

const H2 = await launch({ width: 800, height: 600, realTime: true });
const sums = [];
try {
  const page = await H2.blank();
  for (const [i, r] of recs.entries()) {
    const arg = { events: r.events.filter((e) => !e[2]?.handle), sec: r.sec, seed: SEED * 7919 + 13, edges: BAND_EDGES, pngOf: hues };
    const m = await page.run(`return await (${mixInPage.toString()})(${JSON.stringify(arg)});`);
    if (!m) { console.log(`${r.id}：混ぜられなかった ${JSON.stringify(H2.problems.splice(0)).slice(0, 400)}`); continue; }
    fs.writeFileSync(fileOf(list[i], 'wav'), wavOf(m.pcm));
    if (m.png) fs.writeFileSync(fileOf(list[i], 'png'), Buffer.from(m.png, 'base64'));
    const did = m.rows.filter((x) => x.did), on = did.reduce((a, x) => a + (x.on ?? 0), 0), hid = did.reduce((a, x) => a + (x.hid ?? 0), 0);
    const sum = { id: r.id, tried: m.rows.length, played: did.length, liveMax: Math.max(...m.live), liveMean: +(m.live.reduce((a, b) => a + b, 0) / m.live.length).toFixed(1), hidden: +(100 * hid / Math.max(0.01, on)).toFixed(0), buried: did.filter((x) => x.on > 0 && x.hid / x.on > 0.5).length, peak: m.peak, loud: Math.max(...m.curve) };
    sums.push(sum);
    console.log(`\n■ ${r.id}「${r.title}」 鳴らそうとした ${sum.tried}・鳴った ${sum.played}・同時に ${sum.liveMax}（平均 ${sum.liveMean}）・埋もれている時間 ${sum.hidden}%・半分以上埋もれた音 ${sum.buried}・山 ${sum.peak}・大きさ ${sum.loud} dB`);
    const band = (b) => (b ?? []).map((k) => (BAND_EDGES[k] >= 1000 ? `${BAND_EDGES[k] / 1000}k` : BAND_EDGES[k])).join('/');
    if (!has('brief')) for (const x of m.rows) console.log(x.did ? `  ${x.t.toFixed(2)}  ${x.id.padEnd(18)} ${String(x.db).padStart(6)} dB  ${x.from.toFixed(2)}〜${x.to.toFixed(2)}  ${band(x.bands).padEnd(14)} 埋 ${String(Math.round((100 * x.hid) / Math.max(0.01, x.on))).padStart(3)}%  ${x.hid / x.on > 0.3 ? `← ${x.by.join('・')}` : ''}` : `  ${x.t.toFixed(2)}  ${x.id.padEnd(18)} ×`);
    fs.writeFileSync(fileOf(list[i], 'json'), JSON.stringify({ ...r, rows: m.rows, sum }));
  }
} finally { await H2.close(); }
console.log(`\n場面・鳴った数・同時（最大／平均）・埋もれ %・半分以上埋もれた音\n${sums.map((s) => `  ${s.id.padEnd(9)} ${String(s.played).padStart(3)}  ${String(s.liveMax).padStart(3)} / ${String(s.liveMean).padEnd(4)}  ${String(s.hidden).padStart(3)}%  ${s.buried}`).join('\n')}`);
process.exit(0);
