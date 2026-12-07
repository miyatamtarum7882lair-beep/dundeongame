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
  long: ['kissSample']
};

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

/** その素材があるか */
export const hasGrains = (rig, src) => Boolean(rig?.grains?.[src]?.length);
