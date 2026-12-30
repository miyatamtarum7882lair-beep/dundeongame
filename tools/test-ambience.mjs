// File: tools/test-ambience.mjs
// 環境音（2026-12-28。core/ambience.js・data/ambience.js・docs/ambience.md）：表と録音がそろっている・合成音が無い・場面の替わり方・拘束中は小さく
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { AMB_FILES, AMB_FROM, AMBIENCE, GATE_AMB, UNDER_AMB, ambienceOf } from '../src/data/ambience.js';
import { STAGES } from '../src/data/stages.js';
import { HAVENS } from '../src/data/havens.js';
import { UG_KINDS } from '../src/data/undergroundKinds.js';
import { ambienceSpots, bedPlace, deepK, gateNear, gatePlace, shotPlace } from '../src/dungeon/ambienceSpots.js';
import { DECO, TILE } from '../src/dungeon/tiles.js';
import { ATMOS } from '../src/data/atmosphere.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { AmbiencePlayer } from '../src/core/ambience.js';
import { AudioEngine } from '../src/core/audio.js';
import { CREDIT_HEAD, CUTS, WHERE, creditText, urlOf } from './ambience-sources.mjs';

// ---- 1. 録音：表・ファイル・切り方・出典が、1 つずつそろう ----
const DIR = 'public/assets/ambience', files = fs.readdirSync(DIR).map((f) => f.replace(/\.ogg$/, '')).sort();
const names = Object.keys(AMB_FILES).sort();
assert.deepEqual(files, names, '置いてある録音と、表（AMB_FILES）が同じ');
assert.deepEqual(CUTS.map((c) => c.id).sort(), names, 'どの録音も、切り方がある');
for (const c of CUTS) {
  const w = WHERE[c.src];
  assert.ok(w, `${c.id}：元の録音の出どころ`);
  assert.ok(/^(CC0|Public Domain)/.test(w.lic), `${c.id}：使ってよい録音（${w.lic}）`);
  assert.ok(urlOf(c.src).startsWith('https://archive.org/download/') && !/undefined|null/.test(urlOf(c.src)), `${c.id}：取りに行ける所`);
  assert.ok(w.title && w.by && !w.by.includes('@'), `${c.id}：題名・録った人（連絡先は書かない）`);
}
const credits = fs.readFileSync('public/assets/CREDITS.md', 'utf8');
assert.ok(credits.includes(CREDIT_HEAD) && credits.includes(creditText().trim()), '出典の一覧が新しい（node tools/ambience-build.mjs --credits）');
const total = files.reduce((n, f) => n + fs.statSync(`${DIR}/${f}.ogg`).size, 0);
assert.ok(total < 24e6, `合計 24 MB まで（${(total / 1e6).toFixed(1)} MB）`);
for (const f of files) assert.equal(fs.readFileSync(`${DIR}/${f}.ogg`).subarray(0, 4).toString(), 'OggS', `${f}：録音のファイル`);

// ---- 2. 合成の環境音は、もう無い（利用者の決まり：本物の音だけ） ----
assert.ok(!Object.keys(SE_TABLE).some((id) => /^amb[A-Z]/.test(id)), '効果音の表に、合成の環境音が無い');
const player = fs.readFileSync('src/core/ambience.js', 'utf8');
assert.ok(!/createOscillator|noiseBuffer|getChannelData|createPeriodicWave/.test(player), '環境音のしくみは、音を作らない');

// ---- 3. マップの表 ----
const beds = new Set(CUTS.filter((c) => !c.shot).map((c) => c.id)), used = new Set();
for (const [st, maps] of Object.entries(ATMOS)) for (const id of Object.keys(maps)) {
  assert.ok(AMBIENCE[st]?.[id], `${st}/${id}：どのマップにも環境音がある`);
}
for (const [st, maps] of Object.entries(AMBIENCE)) {
  assert.ok(ATMOS[st], `${st}：景色の表にあるステージ`);
  for (const [id, [bed, shots = []]] of Object.entries(maps)) {
    const at = `${st}/${id}`;
    assert.ok(ATMOS[st][id], `${at}：景色の表にあるマップ`);
    for (const now of ['day', 'night']) {
      const on = bed.filter(([, , o]) => !o?.at || o.at === now), sum = on.reduce((n, b) => n + b[1], 0);
      assert.ok(on.length >= 1 && on.length <= 3, `${at}：流す録音は 1〜3 本（${on.length}）`);
      assert.ok(sum >= 0.6 && sum <= 1.6, `${at}：合わせた大きさが、ほどほど（${sum.toFixed(2)}）`);
      assert.equal(new Set(on.map((b) => b[0])).size, on.length, `${at}：同じ録音を 2 回流さない`);
    }
    for (const [b, gain, o] of bed) { used.add(b); assert.ok(beds.has(b), `${at}：${b} は、輪の録音`); assert.ok(gain > 0 && gain <= 1); if (o?.lp) assert.ok(o.lp >= 500); }
    for (const [s, gain, every] of shots) {
      for (const x of [].concat(s)) { used.add(x); assert.ok(AMB_FILES[x] && !beds.has(x), `${at}：${x} は、単発の録音`); }
      assert.ok(gain > 0 && gain <= 0.5, `${at}：単発は小さく（${gain}）`);
      assert.ok(every[0] >= 6 && every[1] > every[0] * 1.5, `${at}：間があいて、そろわない（${every}）`);
    }
    // 雨の降るマップは、雨の音がする。降っていないマップは、しない
    const wet = (ATMOS[st][id].rain ?? 0) > 0 || id === 'rain', rain = bed.some(([b]) => ['rainRoof', 'rainStreet', 'storm'].includes(b));
    assert.equal(rain, wet, `${at}：雨の景色と、雨の音が合う`);
    // 外の夜だけのもの・昼だけのもの
    for (const [b, , o] of bed) if (['crickets', 'bellInsects', 'frogs'].includes(b) && bed.some(([x]) => ['birds', 'birdsBrook', 'cicadas'].includes(x)) && st !== 'mansion') assert.equal(o?.at, 'night', `${at}：昼の鳥・セミと、夜の虫が、いっしょに鳴かない`);
  }
}
assert.deepEqual(names.filter((n) => !used.has(n)), [], '使っていない録音が無い');

// 昼と夜：ステージ 2 は、西日の 1 階は鳥、月夜の 4 階は虫
const mapOf = (st, id) => (st === 'isle' ? (id === 'gallery' ? { camp: {} } : { look: 'isle' }) : st === 'mansion' ? { mansionLook: id } : st === 'brothel' ? { castleLook: id } : { stageId: st, terrain: id });
const day = new Set(), night = new Set();
for (const st of Object.keys(ATMOS)) for (const id of Object.keys(ATMOS[st])) for (let fl = 1; fl <= 5; fl++) { const a = ambienceOf(mapOf(st, id), fl); assert.ok(a?.beds.length, `${st}/${id} の ${fl} 階で鳴る`); assert.ok(a.key.startsWith(`${st}:${id}`)); (a.key.endsWith(':day') ? day : night).add(a.key); }
const ids = (st, id, fl) => ambienceOf(mapOf(st, id), fl).beds.map((b) => b.id);
assert.ok(ids('meadow', 'meadow', 1).includes('birds') && !ids('meadow', 'meadow', 1).includes('crickets'), '西日の草原は、鳥');
assert.ok(ids('meadow', 'meadow', 4).includes('crickets') && !ids('meadow', 'meadow', 4).includes('birds'), '月夜の草原は、虫');
assert.equal(ambienceOf(null, 1), null, 'マップが無ければ、鳴らさない');

// ---- 4. 鳴らし方（つくりものの AudioContext） ----
const makeAudio = () => {
  const log = [];
  const param = (v = 0) => ({ value: v, aim: v, setTargetAtTime(x, t, c) { this.aim = x; log.push(['aim', x, c]); }, cancelScheduledValues() {}, setValueAtTime(x) { this.value = x; } });
  const node = (type, more = {}) => ({ type, connect(x) { this.to = x; return x; }, disconnect() { this.off = true; }, gain: param(1), frequency: param(), Q: param(), pan: param(), playbackRate: param(1), ...more });
  const src = () => node('src', { start(t, at) { this.started = at ?? 0; log.push(['start', this.buffer.id, this.loop ?? false]); }, stop(t) { this.stopped = t; log.push(['stop', this.buffer.id]); this.onended?.(); } });
  const ctx = { currentTime: 0, createGain: () => node('gain'), createBiquadFilter: () => node('biquad'), createStereoPanner: () => node('pan'), createBufferSource: src, decodeAudioData: async (ab) => ({ id: ab.id, duration: 40 }) };
  return { ctx, ambBus: node('bus'), duck: [], setAmbDuck(k) { this.duck.push(k); }, log };
};
const settle = async () => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
{
  const audio = makeAudio(), asked = []; let r = 0.5;
  const p = new AmbiencePlayer({ audio, B, rand: () => r, load: async (id) => { asked.push(id); if (id === 'bad') throw new Error('404'); return { id }; } });
  const A = { key: 'a', beds: [{ id: 'cave', gain: 0.8 }, { id: 'river', gain: 0.4, lp: 900 }], shots: [{ id: 'owl1', of: ['owl1', 'owl2'], gain: 0.4, every: [10, 20] }] };
  p.setScene(A); p.update(0.016); await settle();
  assert.deepEqual([...p.beds.keys()].sort(), ['cave', 'river'], '読めたら、流れ始める');
  assert.ok(audio.log.filter((l) => l[0] === 'start').every((l) => l[2] === true), '輪にして流す');
  assert.equal(p.beds.get('river').lp.frequency.aim, 900, '壁の向こうの音は、こもる');
  assert.ok(Math.abs(p.beds.get('cave').level - 0.8 * B.audio.ambience.gain) < 1e-9, '大きさ＝表 × 全体');
  assert.deepEqual(asked.sort(), ['cave', 'owl1', 'owl2', 'river'], '単発も、先に読んでおく');
  // 単発：間をおいて、1 つだけ
  const shots = () => audio.log.filter((l) => l[0] === 'start' && !l[2]).length;
  for (let t = 0; t < 7; t += 0.1) p.update(0.1);
  assert.equal(shots(), 0, 'はじめの間');
  for (let t = 0; t < 4; t += 0.1) p.update(0.1);
  assert.equal(shots(), 1, '1 つ鳴る');
  // 拘束中：小さく・単発は足さない
  for (let t = 0; t < 60; t += 0.5) p.update(0.5, { duck: B.audio.ambience.duck.bound });
  assert.equal(audio.duck.at(-1), B.audio.ambience.duck.bound); assert.equal(audio.duck.length, 1, '変わったときだけ、伝える');
  assert.equal(shots(), 1, '拘束中は、単発を足さない');
  p.update(0.1); assert.equal(audio.duck.at(-1), 1, '放されたら、もとの大きさ');
  // 場面が替わる：同じ録音は、止めずに続ける
  const cave = p.beds.get('cave').src;
  p.setScene({ key: 'b', beds: [{ id: 'cave', gain: 0.3 }, { id: 'gale', gain: 0.5 }], shots: [] }); await settle();
  assert.equal(p.beds.get('cave').src, cave, '両方の場面にある録音は、切れずに続く');
  assert.ok(!p.beds.has('river') && p.beds.has('gale'), '要らない音は消え、新しい音が入る');
  // 読めない録音があっても、ほかは鳴る
  const warn = console.warn; console.warn = () => {};
  p.setScene({ key: 'c', beds: [{ id: 'bad', gain: 1 }, { id: 'pot', gain: 1 }], shots: [] }); await settle(); console.warn = warn;
  assert.ok(p.beds.has('pot') && !p.beds.has('bad'));
  // 覚えておく録音の数：いまの場面のほかは keep 本まで
  for (let i = 0; i < 12; i++) { p.setScene({ key: `m${i}`, beds: [{ id: `x${i}`, gain: 1 }], shots: [] }); await settle(); }
  assert.ok([...p.buffers.values()].filter(Boolean).length <= B.audio.ambience.keep + 2, `使わない録音を手放す（${p.buffers.size}）`);
  p.setScene(null); assert.equal(p.beds.size, 0, '題名の画面では、消える');
}
{
  // 読んでいるあいだに場面が替わったら、前の場面の音は始めない
  const audio = makeAudio(), wait = {};
  const p = new AmbiencePlayer({ audio, B, rand: () => 0.5, load: (id) => new Promise((ok) => { wait[id] = () => ok({ id }); }) });
  p.setScene({ key: 'a', beds: [{ id: 'cave', gain: 1 }], shots: [] }); p.setScene({ key: 'b', beds: [{ id: 'river', gain: 1 }], shots: [] });
  wait.cave(); wait.river(); await settle();
  assert.deepEqual([...p.beds.keys()], ['river']);
}
{
  // さわる前（音がまだ使えない）でも、落ちない。さわったら鳴る
  const audio = makeAudio(), ctx = audio.ctx; audio.ctx = null;
  const p = new AmbiencePlayer({ audio, B, load: async (id) => ({ id }) });
  p.setScene({ key: 'a', beds: [{ id: 'cave', gain: 1 }], shots: [] }); p.update(0.1); assert.equal(p.beds.size, 0);
  audio.ctx = ctx; p.update(0.1); await settle(); p.update(0.1); assert.equal(p.beds.size, 1);
}
{
  // 音量の「環境音」だけで変わる。効果音を黙らせる場面では、いっしょに黙る
  const a = new AudioEngine(B); a.ctx = {}; const g = () => ({ gain: { value: 1 } });
  for (const k of ['master', 'seBus', 'bgmBus', 'clearBus', 'voiceBus', 'ambBus', 'ambDuck']) a[k] = g();
  a.volumeSet = false; a.setVolume({ amb: 0.3 }); assert.equal(a.ambBus.gain.value, 0.3); assert.equal(a.seBus.gain.value, a.volume.se, '効果音は、そのまま');
}

// ---- 5. 音の出どころ（2026-12-29。dungeon/ambienceSpots.js）：噴水の水は噴水から ----
{
  for (const [id, F] of Object.entries(AMB_FROM)) {
    assert.ok(AMB_FILES[id], `${id}：録音の名前`);
    for (const d of F.of ?? []) assert.ok(DECO[d] > 0, `${id}：${d} は、置き物の名前`);
    assert.ok(F.of || F.edge || F.fire || F.sky, `${id}：場所がある（雨・風は、地下で遠くなるだけ）`);
    if (beds.has(id) && (F.of || F.edge || F.fire)) assert.ok(F.wide >= 0.2 && F.wide <= 0.7, `${id}：向きは、ほどほど`);
  }
  const w = 41, h = 41, C = B.audio.ambience.place, map = { w, h, tiles: new Uint8Array(w * h).fill(TILE.FLOOR), deco: new Uint8Array(w * h), visible: new Uint8Array(w * h).fill(1) };
  const put = (x, y, d) => { map.deco[y * w + x] = DECO[d]; map.tiles[y * w + x] = TILE.WALL; };
  put(20, 10, 'FOUNTAIN'); put(21, 10, 'FOUNTAIN'); put(5, 30, 'SHELF');
  assert.ok([1, 2].includes(ambienceSpots(map, 'brook').length), 'まとまりは、間引く');
  const at = (x, y) => bedPlace(map, 'brook', x, y, C);
  assert.ok(at(14, 10).pan > 0.4 && at(27, 10).pan < -0.4, '画面の右にある噴水は、右から');
  assert.ok(Math.abs(at(20, 16).pan) < 0.1, '正面なら、真ん中から');
  assert.ok(at(20, 11).k > at(20, 16).k && at(20, 16).k > at(20, 38).k, '近いほど大きい');
  assert.ok(at(20, 38).k >= AMB_FROM.brook.wide * 0.99 && at(20, 11).k <= 1.45, '離れても消えない・すぐそばでも大きすぎない');
  map.visible.fill(0); assert.equal(at(20, 20).lp, C.hideHz, '見えない所の水は、こもる'); map.visible.fill(1);
  assert.equal(bedPlace(map, 'rainStreet', 20, 20, C), null, '雨は、どこからともなく');
  const page = shotPlace(map, 'page1', 10, 30, C, () => 0.5);
  assert.ok(page.pan < -0.3 && page.k <= C.shotPeak, '本のページは、本棚から');
  assert.equal(shotPlace(map, 'page1', 38, 2, C, () => 0.5), null, '本棚が遠ければ、くじ');
  // 地下（30, 29）〜（32, 31）と、その入口の段（30, 28）。地下の水は（32, 30）
  map.height = new Int8Array(w * h); map.under = { kind: 'waterway', depth: 6, x: 30, y: 29, w: 3, h: 3, tiles: [], steps: [{ x: 30, y: 28 }] }; map.tiles[0] = TILE.WALL;
  for (let y = 29; y <= 31; y++) for (let x = 30; x <= 32; x++) { map.height[y * w + x] = -6; map.under.tiles.push({ x, y }); }
  map.height[28 * w + 30] = -3;
  put(32, 30, 'WATER');
  const M2 = { ...map };   // 場所は、マップごとに覚えている
  assert.deepEqual([deepK(M2, 20, 20), deepK(M2, 30, 30)], [0, 1], '地上 0・地下 1');
  assert.ok(deepK(M2, 30, 28) > 0 && deepK(M2, 30, 28) < 1, '段の上では、あいだ');
  for (const id of ['birds', 'rainStreet']) {
    const cellar = bedPlace(M2, id, 30, 30, C);
    assert.ok(cellar.k <= C.underMul + 1e-9 && Math.abs(cellar.lp - C.underHz) < 1e-6, `地下では、地上の音が遠い（${id}）`);
  }
  assert.ok(bedPlace(M2, 'brook', 31, 30, C, true).pan > 0.1 && bedPlace(M2, 'brook', 31, 30, C, true).lp > C.underHz, '地下の水は、地下の水から');
  assert.ok(bedPlace(M2, 'brook', 25, 10, C).pan < 0, '地上では、噴水から（地下の水は、足もとから鳴らない）');
  const shelf = shotPlace(M2, 'page1', 30, 30, C, () => 0.5);
  assert.ok(!shelf || shelf.lp <= C.underHz + 1e-6, '地上の本棚の音は、地下では上から');
  // 地下の音の表：どの地下にも 1〜2 本。地上の表と合わせても、同じ録音は 1 本
  assert.deepEqual(Object.keys(UNDER_AMB).sort(), Object.keys(UG_KINDS).sort(), 'どの地下にも、地下の音がある');
  for (const [k, list] of Object.entries(UNDER_AMB)) {
    const sum = list.reduce((n, b) => n + b[1], 0);
    assert.ok(list.length >= 1 && list.length <= 2 && list.every(([b, v]) => beds.has(b) && v > 0 && v <= 0.8) && sum >= 0.25 && sum <= 1.1, `${k}：地下の音は、ほどほど（${sum.toFixed(2)}）`);
    if (UG_KINDS[k].flow) assert.ok(list.some(([b]) => ['brook', 'river', 'hotSpring', 'lapping'].includes(b)), `${k}：流れる水の音がする`);
  }
  for (const [t, kind] of [['stone', 'waterway'], ['stone', 'cellar'], ['bath', 'hotRiver']]) {
    const top = ambienceOf(mapOf('dungeon', t), 2), low = ambienceOf({ ...mapOf('dungeon', t), under: { kind } }, 2);
    assert.equal(new Set(low.beds.map((b) => b.id)).size, low.beds.length, `${t}/${kind}：同じ録音を 2 回流さない`);
    for (const b of top.beds) { const q = low.beds.find((o) => o.id === b.id); assert.ok(Math.abs(q.gain * (q.deep?.[0] ?? 1) - b.gain) < 1e-9, `${t}/${kind}：地上の大きさは、変わらない（${b.id}）`); }
    for (const [id, gain] of UNDER_AMB[kind]) { const q = low.beds.find((o) => o.id === id); assert.ok(Math.abs(q.gain * q.deep[1] - gain) < 1e-9, `${t}/${kind}：地下の大きさ（${id}）`); }
  }
  // 鳴らす側：向きと近さが、録音ごとの道に伝わる
  const audio = makeAudio(), p = new AmbiencePlayer({ audio, B, rand: () => 0.5, load: async (id) => ({ id }) });
  p.setScene({ key: 'a', beds: [{ id: 'brook', gain: 1 }, { id: 'cave', gain: 1 }], shots: [] });
  let pan = 0.6; const place = { bed: (id) => (id === 'brook' ? { pan, k: 0.7, lp: 5000 } : null), shot: () => null };
  p.update(0.1, { place }); await settle();
  const bed = p.beds.get('brook');
  assert.ok(bed.pan.pan.aim === 0.6 && bed.near.gain.aim === 0.7 && bed.lp.frequency.aim === 5000, '始まったときから、その場所で');
  assert.equal(p.beds.get('cave').pan.pan.aim, 0);
  pan = -0.6; p.update(0.2, { place }); assert.equal(bed.pan.pan.aim, -0.6, '歩くと、向きが変わる');
  p.update(0.2); assert.ok(bed.pan.pan.aim === 0 && bed.near.gain.aim === 1, '場所を教えなければ、どこからともなく');
  // 地下の音は、下りるにつれて入り、上がると消える
  p.setScene({ key: 'u', beds: [{ id: 'river', gain: 0.6, deep: [0, 1] }], shots: [] }); await settle();
  let down = 0; const dig = { bed: () => null, shot: () => null, under: () => down };
  const river = () => p.beds.get('river').near.gain.aim;
  p.update(0.2, { place: dig }); assert.equal(river(), 0, '地上では、鳴らない');
  down = 0.5; p.update(0.2, { place: dig }); assert.equal(river(), 0.5);
  down = 1; p.update(0.2, { place: dig }); assert.equal(river(), 1, '地下では、鳴る');
  down = 0; p.update(0.2, { place: dig }); assert.equal(river(), 0);
}

// ---- 夢の門の向こうの音（2026-12-31）：どのステージの門にもある・いちばん近い門 1 つだけ・遠いほど小さい ----
{
  for (const st of STAGES) assert.ok(AMB_FILES[GATE_AMB[st.id]], `${st.id} の門の音`);
  const door = (stageId, x) => ({ kind: 'door', stageId, x, y: 3 });
  const isle = { look: 'isle', camp: { mood: null, fixtures: [door('dungeon', 4), door('meadow', 7), { kind: 'board', x: 9, y: 3 }] } };
  assert.equal(gateNear(isle, 20, 12), null, '遠ければ、鳴らない');
  assert.equal(gateNear({ ...isle, look: 'stone' }, 4, 4), null, '拠点と、ボス戦の前の部屋だけ');
  const g = gateNear(isle, 5, 5), plain = ambienceOf(isle), S = ambienceOf(isle, 1, g);
  assert.equal(g.stage, 'dungeon');
  assert.equal(S.beds.length, plain.beds.length + 1);
  assert.notEqual(S.key, plain.key);
  assert.ok(S.beds.at(-1).gain <= 0.5 && S.beds.at(-1).lp <= 2000, '門の向こうなので、小さく、こもる');
  const P = B.audio.ambience.place, near = gatePlace(g, 4, 4, P), far = gatePlace(g, 7, 6, P);
  assert.ok(near.k > far.k && far.k > 0 && far.pan < 0, '近いほど大きく、門のある側から');
  for (const id of Object.keys(HAVENS)) {
    const h = { look: 'isle', camp: { mood: HAVENS[id], fixtures: [door(id, 9)] } }, q = ambienceOf(h, 1, gateNear(h, 9, 9)), b = ambienceOf(h);
    assert.equal(q.beds.length + q.shots.length, b.beds.length + b.shots.length + 1, `${id} の部屋の門`);
  }
}

// ---- 6. ゲームの乱数を使わない（同じ種の結果を変えない） ----
assert.ok(!/from '\.\/(rng|util|random)/.test(player), 'ゲームの乱数を読みこまない');
console.log(`環境音 ok（${names.length} 本・${(total / 1e6).toFixed(1)} MB・昼の場面 ${day.size}・夜の場面 ${night.size}）`);
