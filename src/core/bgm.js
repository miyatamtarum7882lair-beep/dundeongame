// File: src/core/bgm.js
// BGM。public/assets/bgm/<曲ID>.(ogg|mp3|wav) があればそれをループ再生し、無ければ合成のループを鳴らす。
// 曲ID: explore（探索） / bound（拘束中）。ステージごとに曲が変わる：<曲ID>_<ステージID>（例 explore_meadow.ogg）。
//   ステージ1（dungeon）と拠点は、これまでどおり explore / bound。ファイルが無ければ、ステージごとの合成のループ（STAGE_STYLES）
// 曲の切り替えはクロスフェード。音量は AudioEngine の bgmBus（設定の BGM 音量）に従う。
//
// 合成のループ（仮の BGM）
//   explore  ゆっくりした甘い和音のパッドと、鈴のような分散和音、ときどき吐息
//   bound    同じ和音で速く、鼓動のような低音が刻む
// mood（堕ち度 0〜1）が深いほど、和音が厚く甘くなり、吐息が増え、探索中にも鼓動が混じる
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

// 和音（MIDI ノート）。4小節で1周
const CHORDS = [
  { root: 38, tones: [62, 65, 69, 72, 76] },   // Dm9
  { root: 34, tones: [58, 62, 65, 69, 74] },   // B♭maj7
  { root: 31, tones: [55, 58, 62, 65, 69] },   // Gm9
  { root: 33, tones: [57, 61, 64, 67, 70] }    // A7(♭9)
];

const TRACKS = {
  explore: { bpm: 68, pad: 0.05, arp: 0.022, bass: 0.07, beat: 0, breath: true, arpEvery: 2 },
  bound: { bpm: 96, pad: 0.045, arp: 0.03, bass: 0.05, beat: 0.22, breath: false, arpEvery: 1 }
};

// ステージごとの曲の味つけ（合成のループ）。chords：和音の進行／track：曲ごとの上書き／padType・padCutoff：パッドの音色／hat：裏拍の刻み
const STAGE_STYLES = {
  // ステージ2：甘い香りの草原。明るい長調で、笛のような分散和音と、そよ風の吐息
  meadow: {
    chords: [
      { root: 41, tones: [65, 69, 72, 76, 79] },   // Fmaj9
      { root: 38, tones: [62, 65, 69, 72, 76] },   // Dm9
      { root: 34, tones: [58, 62, 65, 69, 72] },   // B♭maj9
      { root: 36, tones: [60, 65, 67, 70, 74] }    // C9sus4
    ],
    track: { explore: { bpm: 78, arp: 0.03, arpEvery: 1, pad: 0.04 }, bound: { bpm: 100, arp: 0.034 } },
    padType: 'sine', padCutoff: 2200
  },
  // ステージ3：淫魔の繁華街。夜のラウンジ。少し速く、ジャズの和音と、裏拍の刻み
  district: {
    chords: [
      { root: 33, tones: [57, 60, 64, 67, 71] },   // Am9
      { root: 38, tones: [62, 66, 69, 72, 76] },   // D9
      { root: 31, tones: [55, 59, 62, 66, 69] },   // Gmaj9
      { root: 40, tones: [64, 68, 71, 74, 79] }    // E7(#9)
    ],
    track: { explore: { bpm: 92, bass: 0.09, arp: 0.018, beat: 0.06 }, bound: { bpm: 112, beat: 0.24 } },
    padType: 'sawtooth', padCutoff: 900, hat: 0.02
  },
  // ステージ4：鏡の迷宮。ガラスのように澄んだ、少し不安な響き（オルゴール）
  mirror: {
    chords: [
      { root: 37, tones: [61, 65, 68, 72, 75] },   // D♭maj9
      { root: 34, tones: [58, 61, 65, 68, 73] },   // B♭m9
      { root: 30, tones: [54, 58, 61, 65, 70] },   // G♭maj9
      { root: 32, tones: [56, 60, 63, 66, 70] }    // A♭7
    ],
    track: { explore: { bpm: 66, pad: 0.05, arp: 0.03, bass: 0.05 }, bound: { bpm: 96 } },
    padType: 'sine', padCutoff: 1400, musicBox: true
  },
  // ステージ5：夢魔の寝室。とてもゆっくり。夢の中のオルゴールと、ぼやけたパッド
  boudoir: {
    chords: [
      { root: 39, tones: [63, 67, 70, 74, 77] },   // E♭maj9
      { root: 36, tones: [60, 63, 67, 70, 74] },   // Cm9
      { root: 32, tones: [56, 60, 63, 67, 74] },   // A♭maj7(#11)
      { root: 34, tones: [58, 63, 65, 70, 72] }    // B♭sus
    ],
    track: { explore: { bpm: 54, pad: 0.06, arp: 0.026, bass: 0.05 }, bound: { bpm: 84 } },
    padType: 'triangle', padCutoff: 800, musicBox: true
  }
};

export class BgmPlayer {
  /**
   * @param {object} o
   * @param {import('./audio.js').AudioEngine} o.audio
   * @param {object} o.B balance
   */
  constructor({ audio, B }) {
    this.audio = audio;
    this.B = B;
    this.cfg = B.bgm;
    this.want = null;          // 鳴らしたい曲ID
    this.current = null;       // { id, gain, source?, synth? }
    this.fading = [];
    this.buffers = new Map();  // 曲ID → AudioBuffer | null（無かった）
    this.loading = new Set();
    this.timer = null;
    this.mood = 0;
    // 状況で重ねる音（曲がファイルでも合成でも、上から重ねる）
    //   binders 拘束している人数 / group こすり合わせの最大人数 / stage5 永続段階 V があるか
    this.layers = { binders: 0, group: 0, stage5: false };
    this.layerOut = null;
    this.layerClock = null;
    this.stage = null;         // いまのステージ（曲の味つけとファイル名）
  }

  // ステージを変える（null・dungeon は、これまでどおりの曲）
  setStage(stageId) {
    this.stage = STAGE_STYLES[stageId] ? stageId : null;
    this.sync();
  }

  // 実際に鳴らす曲ID（ステージごと）
  trackId(id = this.want) {
    if (!id) return null;
    return this.stage ? `${id}_${this.stage}` : id;
  }

  style() {
    return STAGE_STYLES[this.stage] ?? null;
  }

  // 状況で重ねる音。拘束中に人数が増えるほど甘い鈴が、4人がかりのこすり合わせでは吐息と瞬く音が、
  // 永続段階 V では低い鼓動と下降する鐘が重なる
  setLayers(layers) {
    this.layers = { ...this.layers, ...layers };
    if (this.layerActive()) this.ensureTimer();
  }

  layerActive() {
    const L = this.layers;
    return L.binders >= 2 || L.group >= 3 || L.stage5;
  }

  // 堕ち度（0〜1）。合成のループの甘さに反映する
  setMood(mood) {
    this.mood = Math.max(0, Math.min(1, mood ?? 0));
  }

  // 曲を切り替える。null で止める
  play(id) {
    this.want = id;
    this.sync();
  }

  // AudioEngine のロック解除後や、曲の要求が変わったときに呼ぶ
  sync() {
    const ctx = this.audio.ctx;
    if (!ctx || !this.audio.bgmBus) return;
    const id = this.trackId();
    if (this.current?.id === id) return;
    if (id && !this.buffers.has(id)) {
      void this.load(id);
      if (!this.cfg.synthWhileLoading) return;
    }
    this.fadeOutCurrent();
    if (!id) return;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + this.cfg.fadeSec);
    gain.connect(this.audio.bgmBus);
    const entry = { id, gain };
    const buffer = this.buffers.get(id);
    if (buffer) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(gain);
      src.start();
      entry.source = src;
    } else {
      const st = this.style();
      const base = TRACKS[this.want] ?? TRACKS.explore;
      entry.synth = { track: { ...base, ...(st?.track?.[this.want] ?? {}) }, chords: st?.chords ?? CHORDS, style: st, nextBeat: ctx.currentTime + 0.1, beat: 0 };
      this.ensureTimer();
    }
    this.current = entry;
  }

  fadeOutCurrent() {
    const cur = this.current;
    if (!cur) return;
    const ctx = this.audio.ctx;
    const t = ctx.currentTime;
    cur.gain.gain.cancelScheduledValues(t);
    cur.gain.gain.setValueAtTime(cur.gain.gain.value, t);
    cur.gain.gain.linearRampToValueAtTime(0.0001, t + this.cfg.fadeSec);
    cur.stopping = true;
    this.fading.push(cur);
    window.setTimeout(() => {
      try { cur.source?.stop(); } catch { /* 停止済み */ }
      cur.gain.disconnect();
      this.fading = this.fading.filter((f) => f !== cur);
    }, (this.cfg.fadeSec + 0.2) * 1000);
    this.current = null;
  }

  async load(id) {
    if (this.loading.has(id)) return;
    this.loading.add(id);
    let buffer = null;
    for (const ext of this.B.audio.fileExts) {
      try {
        const res = await fetch(`assets/bgm/${id}.${ext}`);
        if (!res.ok || (res.headers.get('content-type') ?? '').includes('text/html')) continue;
        buffer = await this.audio.ctx.decodeAudioData(await res.arrayBuffer());
        break;
      } catch {
        // 次の拡張子へ
      }
    }
    this.buffers.set(id, buffer);
    this.loading.delete(id);
    // ファイルが見つかったら、合成のループから差し替える
    if (buffer && this.current?.id === id && this.current.synth) this.fadeOutCurrent();
    this.sync();
  }

  ensureTimer() {
    if (this.timer) return;
    this.timer = window.setInterval(() => this.schedule(), 100);
  }

  // 合成のループ：先読みして、拍ごとに音を予約する
  schedule() {
    const ctx = this.audio.ctx;
    if (ctx && this.audio.bgmBus) this.scheduleLayers(ctx);
    const list = [this.current, ...this.fading].filter((e) => e?.synth && !e.done);
    if (!ctx || list.length === 0) return;
    for (const entry of list) {
      if (entry.stopping && entry.synth.nextBeat > ctx.currentTime + this.cfg.fadeSec) continue;
      const s = entry.synth;
      const spb = 60 / s.track.bpm;
      while (s.nextBeat < ctx.currentTime + 0.35) {
        this.playBeat(entry, s.beat, s.nextBeat, spb);
        s.beat += 1;
        s.nextBeat += spb;
      }
    }
  }

  scheduleLayers(ctx) {
    if (!this.layerActive()) {
      this.layerClock = null;
      return;
    }
    if (!this.layerOut) {
      this.layerOut = ctx.createGain();
      this.layerOut.gain.value = this.cfg.layerGain ?? 0.9;
      this.layerOut.connect(this.audio.bgmBus);
    }
    const spb = 60 / (this.cfg.layerBpm ?? 76);
    this.layerClock ??= { next: ctx.currentTime + 0.1, beat: 0 };
    const c = this.layerClock;
    while (c.next < ctx.currentTime + 0.35) {
      this.playLayerBeat(c.beat, c.next, spb);
      c.beat += 1;
      c.next += spb;
    }
  }

  playLayerBeat(beat, t, spb) {
    const out = this.layerOut;
    const L = this.layers;
    const bar = Math.floor(beat / 4);
    const inBar = beat % 4;
    const chords = this.style()?.chords ?? CHORDS;
    const chord = chords[bar % chords.length];
    // 拘束の人数（2〜4人）：高い鈴が甘く重なり、小節の頭に薄いパッド
    if (L.binders >= 2) {
      const k = Math.min(1, (L.binders - 1) / 3);
      const tone = chord.tones[(beat + bar) % chord.tones.length] + 24;
      this.bell(out, NOTE(tone), t, 0.012 + 0.014 * k);
      if (L.binders >= 3) this.bell(out, NOTE(tone - 5), t + spb / 2, 0.01 + 0.01 * k);
      if (inBar === 0) for (const n of chord.tones.slice(-2)) this.pad(out, NOTE(n + 12), t, spb * 4, 0.012 + 0.016 * k);
    }
    // こすり合わせの人数（3〜4人）：吐息と、瞬くような音
    if (L.group >= 3) {
      const k = Math.min(1, (L.group - 2) / 2);
      if (inBar === 2 && (L.group >= 4 || bar % 2 === 0)) this.breath(out, t, spb * 1.6);
      if (Math.random() < 0.35 + 0.3 * k) this.bell(out, NOTE(chord.tones[(beat * 3) % chord.tones.length] + 31), t + spb * 0.25, 0.008 + 0.01 * k);
    }
    // 永続段階 V：低い鼓動と、2小節ごとに下降する鐘
    if (L.stage5) {
      if (inBar === 0 || inBar === 2) {
        this.thump(out, t, 0.12);
        this.thump(out, t + spb * 0.3, 0.08);
      }
      if (inBar === 0 && bar % 2 === 0) {
        const top = chord.tones[chord.tones.length - 1] + 12;
        [0, 3, 7].forEach((d, i) => this.bell(out, NOTE(top - d), t + i * spb * 0.5, 0.016));
      }
    }
  }

  playBeat(entry, beat, t, spb) {
    const tr = entry.synth.track;
    const st = entry.synth.style;
    const chords = entry.synth.chords ?? CHORDS;
    const bar = Math.floor(beat / 4);
    const inBar = beat % 4;
    const chord = chords[bar % chords.length];
    const out = entry.gain;
    const mood = this.mood;
    this.padStyle = st;   // パッドの音色（ステージごと）
    // 繁華街：裏拍の刻み（ハイハットのような、短いノイズ）
    if (st?.hat) this.tick(out, t + spb / 2, st.hat);
    // 寝室：小節の頭に、オルゴールの高い一音
    if (st?.musicBox && inBar === 0) this.bell(out, NOTE(chord.tones[chord.tones.length - 1] + 24), t + spb * 0.5, 0.014);
    // パッド：小節の頭で、和音をゆっくり鳴らす。堕ち度が深いほど厚く甘い
    if (inBar === 0) {
      const voices = mood > 0.5 ? chord.tones : chord.tones.slice(0, 4);
      for (const n of voices) this.pad(out, NOTE(n), t, spb * 4.1, tr.pad * (1 + 0.4 * mood));
      const breathEvery = mood > 0.6 ? 1 : mood > 0.3 ? 2 : 4;
      if ((tr.breath || mood > 0.6) && bar % breathEvery === breathEvery - 1) this.breath(out, t + spb * 2, spb * 2);
    }
    // 堕ち度が深いと、探索中にも小さな鼓動が混じる
    if (tr.beat === 0 && mood > 0.4 && inBar === 0) {
      this.thump(out, t, 0.08 + 0.12 * mood);
      this.thump(out, t + spb * 0.3, (0.08 + 0.12 * mood) * 0.7);
    }
    // 低音
    if (inBar === 0 || inBar === 2) this.bass(out, NOTE(chord.root), t, spb * 1.8, tr.bass);
    // 鼓動（拘束中）
    if (tr.beat > 0) {
      this.thump(out, t, tr.beat);
      this.thump(out, t + spb * 0.28, tr.beat * 0.7);
    }
    // 鈴の分散和音
    const steps = tr.arpEvery === 1 ? 2 : 1;
    for (let i = 0; i < steps; i++) {
      if (Math.random() < 0.18) continue;
      const tone = chord.tones[(beat * 2 + i * 3 + (bar % 2)) % chord.tones.length] + 12;
      this.bell(out, NOTE(tone), t + (i * spb) / steps, tr.arp);
    }
  }

  pad(out, f, t, dur, gain) {
    const ctx = this.audio.ctx;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = this.padStyle?.padCutoff ?? 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(gain * 0.7, t + dur * 0.8);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    filt.connect(g).connect(out);
    for (const detune of [-7, 7]) {
      const osc = ctx.createOscillator();
      osc.type = this.padStyle?.padType ?? 'triangle';
      osc.frequency.value = f;
      osc.detune.value = detune;
      osc.connect(filt);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  bass(out, f, t, dur, gain) {
    const ctx = this.audio.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  bell(out, f, t, gain) {
    const ctx = this.audio.ctx;
    for (const [mul, amp, dur] of [[1, 1, 0.9], [2.76, 0.3, 0.4]]) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = f * mul;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain * amp, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    }
  }

  // 短いノイズの刻み（繁華街のハイハット）
  tick(out, t, gain) {
    const ctx = this.audio.ctx;
    if (!this.audio.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.audio.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    src.connect(filt).connect(g).connect(out);
    src.start(t);
    src.stop(t + 0.08);
  }

  thump(out, t, gain) {
    const ctx = this.audio.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(80, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  breath(out, t, dur) {
    const ctx = this.audio.ctx;
    if (!this.audio.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.audio.noiseBuffer;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1500, t);
    filt.frequency.exponentialRampToValueAtTime(700, t + dur);
    filt.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.025, t + dur * 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(out);
    src.start(t);
    src.stop(t + dur + 0.05);
  }
}
