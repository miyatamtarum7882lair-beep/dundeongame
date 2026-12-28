// File: tools/se-notes.mjs
// 効果音の合成に「高さのちがう音の並び（テレレレ……）」があるかを調べる（2026-12-29。利用者「敵の技の、テレレレーみたいな電子音をはずしてください」）
//   node tools/se-notes.mjs            … 3 音以上の並びがある音を、使っている所つきで出す（ブラウザは使わない。数秒）
//   node tools/se-notes.mjs 音ID …     … その音の、並びの中身（高さ Hz @ 秒）
//   しくみ：合成の関数に、記録するだけの偽の AudioContext を渡し、高さの決まった音（140〜4500 Hz・0.07 秒以上・ほとんど滑らない）を集めて、
//           0.45 秒以内に、半音以上ちがう高さへ移る音が、いくつ続くかを数える。息・水音・滑る音・声（hum）・金属の当たる音（4500 Hz より上）は、数えない
//   見張り：tools/test-skill-voice.mjs（敵の技・敵の側の音に、3 音以上の並びが無いこと）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYNTH } from '../src/core/audio.js';
import { SE_TABLE } from '../src/data/seTable.js';

/** 合成 name の、高さの決まった音の並び：{ run いちばん長い並び, notes [{ t, f, g }] } */
export function notesOf(name, params = {}) {
  const osc = [];
  const node = (kind) => {
    const o = { kind, f: [], g: [], to: [] };
    const param = (arr) => ({
      value: 0, setValueAtTime(v, t) { arr.push([t, v]); }, linearRampToValueAtTime(v, t) { arr.push([t, v]); }, exponentialRampToValueAtTime(v, t) { arr.push([t, v]); },
      setTargetAtTime(v, t) { arr.push([t, v]); }, setValueCurveAtTime() {}, cancelScheduledValues() {}
    });
    o.frequency = param(o.f); o.gain = param(o.g);
    for (const k of ['Q', 'detune', 'pan', 'playbackRate', 'delayTime', 'threshold', 'offset', 'knee', 'ratio', 'attack', 'release']) o[k] = param([]);
    o.connect = (x) => { o.to.push(x); return x; };
    o.disconnect = () => {};
    o.start = (t) => { o.from = t; };
    o.stop = (t) => { o.till = t; };
    if (kind === 'osc') osc.push(o);
    return o;
  };
  const make = (kind) => () => node(kind);
  const ctx = {
    currentTime: 0, sampleRate: 44100, createOscillator: make('osc'), createGain: make('gain'), createBiquadFilter: make('filter'), createBufferSource: make('buffer'), createStereoPanner: make('pan'),
    createWaveShaper: make('shaper'), createDelay: make('delay'), createConvolver: make('convolver'), createDynamicsCompressor: make('comp'), createConstantSource: make('constant'),
    createBuffer: () => ({ getChannelData: () => new Float32Array(10), duration: 1 }), createPeriodicWave: () => ({})
  };
  SYNTH[name]({ ctx, out: node('out'), t0: 0, rate: 1, noiseBuffer: { duration: 3 }, sources: [], end: 0, params, grains: null });

  const all = [];
  for (const o of osc) {
    if (!o.f.length) continue;                                                  // ゆらす役（高さは定数）
    const env = o.to.find((x) => x.kind === 'gain' && x.g.length);
    if (!env) continue;                                                         // 声（hum）は、口の形の濾波器を通る
    const f = o.f[0][1];
    const slide = Math.abs(Math.log2(o.f.at(-1)[1] / f));
    if (f < 140 || f > 4500 || (o.till ?? 0) - (o.from ?? 0) - 0.05 < 0.07 || slide > 0.17) continue;
    all.push({ t: o.from, f, g: Math.max(...env.g.map((x) => x[1])) });
  }
  all.sort((a, b) => a.t - b.t);
  const top = Math.max(0, ...all.map((n) => n.g));
  const notes = [];                                                             // 出だしが同じ音は、いちばん強い 1 つにまとめる
  for (const n of all) {
    if (n.g < top * 0.25) continue;
    const last = notes.at(-1);
    if (last && n.t - last.t < 0.035) { if (n.g > last.g) { last.g = n.g; last.f = n.f; } } else notes.push({ ...n });
  }
  let run = notes.length ? 1 : 0, best = run;
  for (let i = 1; i < notes.length; i++) {
    const moved = Math.abs(12 * Math.log2(notes[i].f / notes[i - 1].f)) >= 0.8;
    run = moved && notes[i].t - notes[i - 1].t < 0.45 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return { run: best, notes };
}

/** 音 ID の並び。乱数で変わる音もあるので、何度か調べて、いちばん長いもの。録音だけの音は 0 */
export function runOf(id, params = {}, tries = 4) {
  const synth = SE_TABLE[id]?.synth;
  if (!SYNTH[synth]) return { run: 0, notes: [] };
  let best = { run: 0, notes: [] };
  for (let i = 0; i < tries; i++) { const r = notesOf(synth, params); if (r.run >= best.run) best = r; }
  return best;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const show = (r) => r.notes.slice(0, 12).map((n) => `${Math.round(n.f)}@${n.t.toFixed(2)}`).join(' ');
  const ids = process.argv.slice(2);
  if (ids.length) for (const id of ids) { const r = runOf(id); console.log(`${id}  並び ${r.run}  ${show(r)}`); }
  else {
    const where = new Map();
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]));
    for (const f of walk('src')) {
      if (!f.endsWith('.js') || /seTable|seTrim|audio\.js|[sS]ynth/.test(f)) continue;
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/'(\w+)'/g)) if (SE_TABLE[m[1]]) (where.get(m[1]) ?? where.set(m[1], new Set()).get(m[1])).add(path.basename(f, '.js'));
    }
    const rows = Object.keys(SE_TABLE).map((id) => [id, runOf(id)]).filter(([, r]) => r.run >= 3).sort((a, b) => b[1].run - a[1].run);
    for (const [id, r] of rows) console.log(`${id}  並び ${r.run}  ${show(r)}\n     ← ${[...(where.get(id) ?? [])].slice(0, 8).join('・') || '使っていない'}`);
    console.log(`3 音以上の並びがある音：${rows.length}`);
  }
}
