// File: src/core/grainBank.js
// 2026-12-02：本物の録音を、細かい粒に刻んで鳴らす（グラニュラー）。合成音の「湿り・唇・吸い付き・肉」に混ぜて、生々しくする。
//   素材（assets/se。出典は assets/CREDITS.md）：
//     kiss  … kissLayer01〜13（短いキス 13 本）
//     smack … lipSmack（唇が離れる音が、何十回も）
//     suck  … vacuumSample（吸い付いて吸い上げる、長い録音）
//     long  … kissSample（ゆっくりしたキス）
//   読み込んだ録音から、音が立ち上がる所（onsets）と、鳴っている所（active）を拾っておき、そこから切り出す
//   録音が無い・まだ読めていないときは、何も鳴らさない（合成音だけになる）

export const GRAIN_POOLS = {
  kiss: Array.from({ length: 13 }, (_, i) => `kissLayer${String(i + 1).padStart(2, '0')}`),
  smack: ['lipSmack'],
  suck: ['vacuumSample'],
  long: ['kissSample'],
  // 2026-12-29：からだと水と風の録音（assets/se/mat*.ogg。作り方：node tools/ambience-build.mjs --se）。clip() で、つなげたまま鳴らす
  heart: ['matHeart1', 'matHeart2', 'matHeart3', 'matHeart4'],
  breathOut: ['matBreathOut1', 'matBreathOut2', 'matBreathOut3'],
  breathIn: ['matBreathIn1', 'matBreathIn2', 'matBreathIn3'],
  drink: ['matSuck1', 'matSuck2'],
  drinkLong: ['matSuck3'],
  cloth: ['matCloth'], gurgle: ['matGurgle'], bubbles: ['matBubble'],
  whoosh: ['matWhoosh1', 'matWhoosh2'], swish: ['matSwish1', 'matSwish2'],
  bell: ['templeBell']   // 2026-12-31：沈む鐘（環境音の、三井寺の鐘。下の loadBorrowed）
};
/** SE_TABLE に無い、材料だけの録音（core/audio.js の preload が読む） */
export const MATERIAL_IDS = Object.values(GRAIN_POOLS).flat().filter((id) => id.startsWith('mat'));

/**
 * 環境音の録音から借りる材料（2026-12-31）：三井寺の鐘の、はじめの 3.4 秒だけ（19 秒ぜんぶを置いておくと、場所を取る）
 *   利用者が聞き比べで選んだ「沈む鐘」（synth/drainParts.js の sinkBell）。読めなくても、代わりの合成で鳴る
 */
export async function loadBorrowed(ctx, buffers, root = '') {
  try {
    const r = await fetch(`${root}assets/ambience/templeBell.ogg`);
    if (!r.ok || (r.headers.get('content-type') ?? '').includes('text/html')) return;
    const b = await ctx.decodeAudioData(await r.arrayBuffer()), n = Math.min(b.length, Math.round(b.sampleRate * 3.4)), cut = ctx.createBuffer(1, n, b.sampleRate), d = cut.getChannelData(0);
    for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] += x[i] / b.numberOfChannels; }
    buffers.set('templeBell', cut);
  } catch { /* 無くても鳴る */ }
}

/** 録音の、音が立ち上がる所・鳴っている所（秒）。win 秒ごとの大きさで見る */
export function analyzeBuffer(buffer, { win = 0.005, activeRatio = 0.12, onsetRatio = 0.3, rise = 1.6 } = {}) {
  const sr = buffer.sampleRate;
  const d = buffer.getChannelData(0);
  const n = Math.max(1, Math.floor(sr * win));
  const rms = [];
  for (let i = 0; i + n <= d.length; i += n) {
    let s = 0;
    for (let k = 0; k < n; k++) s += d[i + k] * d[i + k];
    rms.push(Math.sqrt(s / n));
  }
  const peak = Math.max(1e-6, ...rms);
  const active = [];
  const onsets = [];
  let prev = 0;
  let lastOnset = -1;
  for (let w = 0; w < rms.length; w++) {
    const r = rms[w];
    const t = w * win;
    if (r >= peak * activeRatio) active.push(t);
    if (r >= peak * onsetRatio && r >= prev * rise && t - lastOnset > 0.03) { onsets.push(Math.max(0, t - 0.003)); lastOnset = t; }
    prev = r;
  }
  return { buffer, peak, active: active.length ? active : [0], onsets: onsets.length ? onsets : [0] };
}

/** 素材の帳（AudioEngine が、読み込みのあとに作る） */
export function buildGrainBank(buffers) {
  const bank = {};
  for (const [pool, ids] of Object.entries(GRAIN_POOLS)) {
    const list = ids.map((id) => buffers.get(id)).filter(Boolean).map((b) => analyzeBuffer(b));
    if (list.length) bank[pool] = list;
  }
  return bank;
}

/**
 * 粒を鳴らす。rig：合成音の台（synthParts と同じ）。
 *   src：素材（kiss・smack・suck・long）／at：'onset'（立ち上がりから。ちゅっ・ぴちゃの粒）か 'active'（鳴っている途中から。吸い上げの続き）
 *   start・dur：この時間のあいだに count 粒／len：1 粒の長さ（秒）／rate：再生の速さ（低いほど、重く・粘る）
 *   filter・f・q：粒の色（bandpass・lowpass・highpass）／gain：大きさ
 * @returns {number} 鳴らした粒の数（素材が無ければ 0）
 */
export function grains(rig, { src = 'kiss', at = 'onset', start = 0, dur = 0.1, count = 3, len = [0.02, 0.06], rate = [0.85, 1.25], gain = 0.1, filter = null, f = 1200, q = 0.9, spread = 1 } = {}) {
  const pool = rig.grains?.[src];
  if (!pool?.length || !(count > 0)) return 0;
  const { ctx, out, t0 } = rig;
  const r0 = rig.rate ?? 1;
  let made = 0;
  for (let i = 0; i < count; i++) {
    const a = pool[Math.floor(Math.random() * pool.length)];
    const list = at === 'active' ? a.active : a.onsets;
    const off = list[Math.floor(Math.random() * list.length)] + (at === 'active' ? Math.random() * 0.01 : 0);
    const L = len[0] + Math.random() * (len[1] - len[0]);
    const pr = (rate[0] + Math.random() * (rate[1] - rate[0])) * r0;
    const t = t0 + start + (count > 1 ? (i / (count - 1)) * dur * spread * (0.75 + 0.5 * Math.random()) : Math.random() * dur * 0.3);
    const srcNode = ctx.createBufferSource();
    srcNode.buffer = a.buffer;
    srcNode.playbackRate.value = pr;
    const g = ctx.createGain();
    g.gain.value = 0;   // 2026-12-07：始まる前は無音（プチッを防ぐ）
    const peak = gain * (0.7 + 0.5 * Math.random()) / Math.max(0.2, a.peak * 3);   // 録音の大きさをそろえる
    const atk = Math.min(0.004, L * 0.15);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + atk);
    g.gain.setValueAtTime(peak, t + L * 0.6);
    g.gain.linearRampToValueAtTime(0, t + L);
    let node = srcNode;
    if (filter) {
      const fl = ctx.createBiquadFilter();
      fl.type = filter;
      fl.frequency.value = f;
      fl.Q.value = q;
      node.connect(fl);
      node = fl;
    }
    node.connect(g).connect(out);
    const need = L * pr + 0.02;
    srcNode.start(t, Math.min(Math.max(0, off), Math.max(0, a.buffer.duration - need)), need);
    rig.sources.push(srcNode);
    rig.end = Math.max(rig.end, t - t0 + L + 0.03);
    made += 1;
  }
  return made;
}

/** 録音の一部の大きさ（耳によく届く 500 Hz〜3 kHz の RMS ÷ その録音の山） */
function loudAt(a, from, sec) {
  const d = a.buffer.getChannelData(0), sr = a.buffer.sampleRate / 2;   // 1 つおきに見れば足りる
  const i0 = 2 * Math.max(0, Math.floor(from * sr)), i1 = Math.min(d.length, 2 * Math.ceil((from + sec) * sr));
  const kh = 1 / (1 + (2 * Math.PI * 500) / sr), kl = 1 - Math.exp((-2 * Math.PI * 3000) / sr);
  let sum = 0, n = 0, hp = 0, lp = 0, old = d[i0] ?? 0;
  for (let i = i0; i < i1; i += 2) { hp = kh * (hp + d[i] - old); old = d[i]; lp += kl * (hp - lp); sum += lp * lp; n += 1; }
  return Math.sqrt(sum / Math.max(1, n)) / Math.max(0.03, a.peak);
}
const USUAL = new WeakMap();
/** 切り出す場所による大きさのむらを、ならす倍率（2026-12-31。clip の even）。長い録音は、場所によって 5 dB も違い、吸われた大きさの段が、入れかわって聞こえていた */
function evenOut(pool, a, from, sec) {
  let usual = USUAL.get(pool);
  if (!usual) {
    const each = Math.ceil(18 / pool.length);   // 全部は見ない（はじめの 1 回だけ、合わせて 18 か所）
    const all = pool.flatMap((x) => Array.from({ length: each }, (_, i) => loudAt(x, (x.buffer.duration * (i + 0.5)) / each, 0.3))).sort((p, q) => p - q);
    USUAL.set(pool, usual = all[Math.floor(all.length / 2)]);
  }
  return Math.max(0.45, Math.min(2.2, usual / Math.max(1e-4, loudAt(a, from, sec))));
}

/**
 * 録音を、刻まずに、つなげたまま鳴らす（2026-12-29）。息・鼓動・吸いこむ音は、粒にすると細かい縞（ざらざら）が出て、機械の音に聞こえるため
 *   from：どこから（秒。'any' はどこからでも）／rate → rateTo：再生の速さ（高さも変わる）／gain：同じ大きさの正弦波と、だいたい同じ
 *   attack・release：入りと消え／lp → lpTo・hp：こもり（Hz）／pan：左右（−1〜1）／even：切り出した所の大きさのむらを、ならす（'any' のとき）
 * @returns {number} 鳴らした長さ（秒。素材が無ければ 0）
 */
export function clip(rig, { src, start = 0, dur = null, from = 0, rate = 1, rateTo = null, gain = 0.2, attack = 0.01, release = 0.08, lp = null, lpTo = null, hp = null, q = 0.7, pan = 0, even = false } = {}) {
  const pool = rig.grains?.[src];
  if (!pool?.length || !(gain > 0)) return 0;
  const { ctx, out, t0 } = rig, a = pool[Math.floor(Math.random() * pool.length)], r = rig.rate ?? 1;
  const r0 = rate * r, r1 = (rateTo ?? rate) * r, mean = (r0 + r1) / 2, room = a.buffer.duration - 0.01;
  const base = from === 'any' ? 0 : from, L = Math.min(dur ?? Infinity, (room - base) / mean);
  if (!(L > 0.02)) return 0;
  const off = from === 'any' ? Math.random() * Math.max(0, room - L * mean) : base;
  const t = Math.max(0, t0 + start), s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = a.buffer;
  s.playbackRate.setValueAtTime(r0, t);
  if (r1 !== r0) s.playbackRate.linearRampToValueAtTime(r1, t + L);
  const peak = ((gain * 0.7) / Math.max(0.03, a.peak)) * (even ? evenOut(pool, a, off, L * mean) : 1), up = Math.min(attack, L * 0.9), down = Math.min(release, L - up);
  g.gain.value = 0;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + up);
  g.gain.setValueAtTime(peak, t + L - down);
  g.gain.linearRampToValueAtTime(0, t + L);
  let node = s;
  for (const [type, f0, f1] of [['highpass', hp, null], ['lowpass', lp, lpTo]]) {
    if (!f0) continue;
    const fl = ctx.createBiquadFilter();
    fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0 * r, t);
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1 * r, t + L);
    node = node.connect(fl);
  }
  node = node.connect(g);
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; node = node.connect(p); }
  node.connect(out);
  s.start(t, off);
  s.stop(t + L + 0.02);
  rig.sources.push(s);
  rig.end = Math.max(rig.end, start + L + 0.02);
  return L;
}

/** その素材があるか */
export const hasGrains = (rig, src) => Boolean(rig?.grains?.[src]?.length);
