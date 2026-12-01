// File: src/core/bgm.js
// BGM。public/assets/bgm/<曲ID>.(ogg|mp3|wav) があればそれをループ再生し、無ければ合成の曲を鳴らす。
//   曲ID：explore（探索）／bound（拘束中）／boss（ボスの階。曲を持つステージだけ）。ステージごとに <曲ID>_<ステージID>（例 explore_meadow.ogg）。
//   拠点は explore / bound（ステージ名なし）。
// 曲の切り替えはクロスフェード。音量は AudioEngine の bgmBus（設定の BGM 音量）に従う。
//
// 合成の曲（2026-11-21：ステージごとの専用曲）。SONGS に、ステージごとの 8 小節の曲を書く
//   和音（chords：1 小節に 1 つ）・旋律（melody：音名:長さ。長さは 8 分音符の数。r は休み）・楽器・低音・打楽器・テンポ
//   bound（拘束中）は同じ曲を速く、鼓動を重ねて。boss は別の曲（草原：姫の舞踏会のワルツ）
//   mood（堕ち度 0〜1）が深いほど、パッドが厚く甘くなり、吐息が増え、探索中にも鼓動が混じる
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);

// 音名 → MIDI（C4 = 60）。例 'F#4' 'Bb5'
const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midiOf(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`bgm: bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

/** 旋律の文字列 → [{ at, midi, len }]（at・len は 8 分音符の数）。合計の長さも返す */
export function parseMelody(text) {
  const out = [];
  let at = 0;
  for (const tok of text.trim().split(/\s+/)) {
    const [name, n] = tok.split(':');
    const len = Number(n ?? 1);
    if (name !== 'r') out.push({ at, midi: midiOf(name), len });
    at += len;
  }
  return { notes: out, steps: at };
}

const ch = (root, tones) => ({ root, tones });

// ---- ステージごとの曲 ----
//   meter：1 小節の拍（4 か 3）。1 拍 = 8 分音符 2 つ
//   bpm：{ explore, bound, boss }／lead：旋律の楽器（harp・flute・sax・koto・musicBox・violin）・leadGain
//   arp：分散和音 { inst, every（8 分音符いくつごと）, gain, up（オクターブ）}／comp：和音の刻み { inst, steps, gain }
//   bass：{ pattern: [[8 分の位置, 'r'|'f'|'t'|'o'|'walk', 長さ]], gain }（r 根音・f 5 度・t 3 度・o 上の根音・walk 歩くベース）
//   drums：{ kick, hat, snap, tom, block：鳴らす 8 分の位置 }・drip（水滴の確率）・gong（何小節ごと）・swing（裏の 8 分を遅らせる割合）
//   pad：{ type, cutoff, gain, choir }／echo：旋律のこだま { time（拍）, fb, wet }
const SONGS = {
  // 拠点：いつもの、ゆっくりした甘い和音（旋律なし。鈴の分散和音）
  base: {
    meter: 4, bpm: { explore: 68, bound: 96 },
    chords: [ch(38, [62, 65, 69, 72, 76]), ch(34, [58, 62, 65, 69, 74]), ch(31, [55, 58, 62, 65, 69]), ch(33, [57, 61, 64, 67, 70])],
    arp: { inst: 'bell', every: 2, gain: 0.022, up: 12, random: true },
    bass: { pattern: [[0, 'r', 3.6], [4, 'r', 3.6]], gain: 0.07 },
    pad: { type: 'triangle', cutoff: 1400, gain: 0.05 }, breath: true
  },

  // ステージ 1：桃色の地下迷宮。ホ短調（フリギアの半音で、妖しく）、ゆっくり。ハープの旋律がこだまして、ときどき水滴
  //   拠点の曲（ニ短調）とは、和音も音色も重ならないように
  dungeon: {
    meter: 4, bpm: { explore: 72, bound: 102 },
    chords: [
      ch(40, [64, 67, 71, 74, 78]), ch(41, [65, 69, 72, 76, 79]), ch(33, [57, 60, 64, 67, 71]), ch(35, [59, 63, 66, 69, 72]),
      ch(40, [64, 67, 71, 74, 78]), ch(36, [60, 64, 67, 71, 76]), ch(41, [65, 69, 72, 76, 79]), ch(35, [59, 63, 66, 69, 71])
    ],
    melody: 'B4:2 E5 G5 F#5:2 E5:2  r:2 A5 G5 F5:2 E5:2  C5:3 B4 A4:2 C5:2  B4:6 D#5:2  B4:2 E5 G5 B5:2 A5:2  G5:3 F#5 E5:2 B4:2  C5:2 E5:2 A5:2 G5 F5  F#5:4 D#5:2 B4:2',
    lead: 'harp', leadGain: 0.1,
    bass: { pattern: [[0, 'r', 3], [5, 'f', 3]], gain: 0.07 },
    drums: { kick: [0, 5], drip: 0.14 },
    pad: { type: 'sine', cutoff: 700, gain: 0.018 }, echo: { time: 1.5, fb: 0.38, wet: 0.45 }
  },

  // ステージ 2：甘い香りの草原。ヘ長調、明るくのどか。笛の旋律と、はずむ低音・シェイカー
  meadow: {
    meter: 4, bpm: { explore: 84, bound: 108, boss: 138 },
    chords: [
      ch(41, [65, 69, 72, 76, 79]), ch(38, [62, 65, 69, 72, 76]), ch(34, [58, 62, 65, 69, 72]), ch(36, [60, 65, 67, 70, 74]),
      ch(41, [65, 69, 72, 76, 79]), ch(33, [57, 60, 64, 67, 72]), ch(34, [58, 62, 65, 69, 72]), ch(36, [60, 65, 67, 70, 74])
    ],
    melody: 'C5:2 F5:2 G5 A5 G5:2  F5:3 E5 D5:2 r:2  D5:2 F5:2 A5:2 G5 F5  G5:6 r:2  C5:2 F5:2 G5 A5 C6:2  A5:3 G5 E5:2 C5:2  D5:2 F5 G5 A5:2 Bb5:2  A5:2 G5:2 F5:4',
    lead: 'flute', leadGain: 0.09,
    arp: { inst: 'harp', every: 1, gain: 0.012, up: 0 },
    bass: { pattern: [[0, 'r', 2], [3, 'f', 1], [4, 'r', 2], [6, 't', 2]], gain: 0.065 },
    drums: { kick: [0, 4], hat: [1, 3, 5, 7], shaker: true },
    pad: { type: 'sine', cutoff: 2200, gain: 0.018 }, echo: { time: 0.75, fb: 0.25, wet: 0.25 },
    // ボスの階：姫の舞踏会。ト短調のワルツ（ズン・チャッ・チャ）、バイオリンの旋律
    boss: {
      meter: 3,
      chords: [
        ch(31, [55, 58, 62, 67]), ch(38, [54, 57, 60, 62]), ch(31, [55, 58, 62, 67]), ch(36, [55, 60, 63, 67]),
        ch(29, [57, 60, 63, 65]), ch(34, [58, 62, 65, 70]), ch(39, [58, 63, 67, 70]), ch(38, [57, 60, 62, 66])
      ],
      melody: 'D5:2 G5 A5 Bb5:2  A5:4 F#5:2  G5:2 Bb5 D6 G6:2  Eb6:3 D6 C6:2  C6:2 A5 C6 Eb6:2  D6:4 Bb5:2  G5:2 Bb5:2 Eb6 D6  C6:2 A5:2 F#5:2',
      lead: 'violin', leadGain: 0.075,
      comp: { inst: 'pluck', steps: [2, 4], gain: 0.03 },
      bass: { pattern: [[0, 'r', 2]], gain: 0.08 },
      drums: { kick: [0] },
      pad: { type: 'sawtooth', cutoff: 1200, gain: 0.014 }, echo: { time: 1, fb: 0.2, wet: 0.2 }
    }
  },

  // ステージ 3：淫魔の繁華街。イ短調のジャズ、夜のラウンジ。サックスの旋律・エレピの刻み・歩くベース・スウィング
  district: {
    meter: 4, bpm: { explore: 96, bound: 120 },
    chords: [
      ch(33, [57, 60, 64, 67, 71]), ch(38, [62, 66, 69, 72, 76]), ch(31, [55, 59, 62, 66, 69]), ch(40, [56, 59, 62, 67, 68]),
      ch(33, [57, 60, 64, 67, 71]), ch(29, [53, 57, 60, 64, 67]), ch(35, [57, 59, 62, 65, 69]), ch(40, [56, 59, 62, 64, 68])
    ],
    melody: 'E5:2 G5 A5 C6:3 B5  A5:4 r:2 F#5 A5  B5:2 A5 G5 D5:4  G#5:2 F5 E5 D5:2 B4:2  E5:2 G5 A5 E6:3 D6  C6:4 A5:2 G5:2  F5:2 A5:2 D6:2 C6 B5  G#5:6 r:2',
    lead: 'sax', leadGain: 0.075,
    comp: { inst: 'epiano', steps: [3, 7], gain: 0.02 },
    bass: { pattern: [[0, 'walk', 2], [2, 'walk', 2], [4, 'walk', 2], [6, 'walk', 2]], gain: 0.085 },
    drums: { kick: [0], hat: [0, 2, 3, 4, 6, 7], snap: [2, 6] }, swing: 0.33,
    pad: { type: 'sawtooth', cutoff: 800, gain: 0.012 }, echo: { time: 0.75, fb: 0.2, wet: 0.2 }
  },

  // ステージ 4：夢見の屋敷（2026-12-01）。ト短調の 3 拍子のメヌエット。オルゴールの旋律と、弦のような聖歌隊のパッド。打楽器はごく控えめに
  mansion: {
    meter: 3, bpm: { explore: 76, bound: 100 },
    chords: [
      ch(31, [55, 58, 62, 67, 70]), ch(26, [57, 62, 66, 69, 72]), ch(31, [55, 58, 62, 67, 70]), ch(27, [55, 58, 63, 67, 70]),
      ch(24, [55, 60, 63, 67, 72]), ch(26, [54, 57, 62, 66, 69]), ch(31, [55, 58, 62, 65, 70]), ch(26, [54, 57, 60, 62, 66])
    ],
    melody: 'D6:2 Bb5 G5:3  A5 Bb5 C6 D6:2 r  Eb6:2 D6 C6 Bb5 A5  Bb5:4 G5:2  C6:2 Eb6 D6 C6 Bb5  A5:2 F#5 G5 A5 D5  G5 A5 Bb5 C6 Bb5 A5  G5:6',
    lead: 'musicBox', leadGain: 0.085,
    arp: { inst: 'harp', every: 3, gain: 0.012, up: -12 },
    bass: { pattern: [[0, 'r', 3], [3, 'f', 1.5], [4.5, 'f', 1.5]], gain: 0.055 },
    pad: { type: 'triangle', cutoff: 900, gain: 0.022, choir: true }, echo: { time: 1.2, fb: 0.32, wet: 0.35 }
  },

  // ステージ 5：大娼館 桃源楼。東洋の五音音階。琴の旋律（長い音はトレモロ）・手太鼓と木魚・ときどき銅鑼
  brothel: {
    meter: 4, bpm: { explore: 72, bound: 100 },
    chords: [
      ch(37, [61, 65, 68, 72, 75]), ch(34, [58, 61, 65, 68, 73]), ch(30, [54, 58, 61, 65, 70]), ch(32, [56, 60, 63, 66, 70]),
      ch(37, [61, 65, 68, 72, 75]), ch(34, [58, 61, 65, 68, 73]), ch(30, [54, 58, 61, 65, 70]), ch(32, [56, 60, 63, 68, 72])
    ],
    melody: 'Ab5:2 F5 Eb5 Db5:2 Eb5:2  F5:3 Ab5 Bb5:2 Ab5:2  Bb5:2 Ab5:2 F5:2 Eb5:2  Eb5:6 r:2  Db6:2 Bb5 Ab5 F5:2 Ab5:2  Bb5:3 Ab5 F5:2 Db5:2  Eb5:2 F5:2 Ab5:2 Bb5 Ab5  F5:4 Eb5:2 Db5:2',
    lead: 'koto', leadGain: 0.085,
    arp: { inst: 'koto', every: 4, gain: 0.014, up: -12 },
    bass: { pattern: [[0, 'r', 4], [6, 'f', 2]], gain: 0.06 },
    drums: { tom: [0, 3, 6], block: [4], gong: 8 },
    pad: { type: 'sine', cutoff: 1400, gain: 0.02 }, echo: { time: 1, fb: 0.3, wet: 0.3 }
  }
};

// 旋律を前もって読む（曲ごと・ボスの曲も）
for (const s of Object.values(SONGS)) for (const v of [s, s.boss].filter(Boolean)) {
  if (!v.melody) continue;
  const m = parseMelody(v.melody);
  const want = v.chords.length * (v.meter ?? s.meter) * 2;
  if (m.steps !== want) throw new Error(`bgm: melody length ${m.steps} != ${want}`);
  v.melodyNotes = m.notes;
}

/** その曲の設定（ボスの曲は、ステージの曲の上に重ねる） */
function songFor(stage, mode) {
  const base = SONGS[stage] ?? SONGS.base;
  // 限界（2026-12-01）：旋律が消え、二つずつ打つ鼓動のような低い太鼓・暗いのこぎりの和音・ゆっくり落ちていく鈴。テンポは拘束の曲の 4 分の 3
  if (mode === 'limit') {
    return { ...base, melody: null, melodyNotes: null, lead: null, comp: null, swing: 0, breath: true,
      arp: { inst: 'bell', every: 1, gain: 0.016, up: 12, random: true },
      drums: { kick: [0, 1, 4, 5] },
      bass: { pattern: [[0, 'r', 7.6]], gain: 0.09 },
      pad: { type: 'sawtooth', cutoff: 760, gain: 0.05, choir: true },
      echo: { time: 1, fb: 0.5, wet: 0.5 },
      bpm: { limit: Math.round((base.bpm?.bound ?? 100) * 0.75) } };
  }
  if (mode === 'boss' && base.boss) return { ...base, drums: null, arp: null, comp: null, melody: null, melodyNotes: null, swing: 0, breath: false, ...base.boss };
  return base;
}

export const BGM_SONGS = SONGS;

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
    this.want = null;          // 鳴らしたい曲ID（explore / bound）
    this.current = null;       // { id, gain, source?, synth? }
    this.fading = [];
    this.buffers = new Map();  // 曲ID → AudioBuffer | null（無かった）
    this.loading = new Set();
    this.timer = null;
    this.mood = 0;
    // 状況で重ねる音（曲がファイルでも合成でも、上から重ねる）
    //   binders 拘束している人数 / group こすり合わせの最大人数 / stage5 永続段階 V があるか
    this.layers = { binders: 0, group: 0, stage5: false, threat: 0 };   // threat：危険度 0〜1（2026-11-29。緊張の層）
    this.layerOut = null;
    this.layerClock = null;
    this.stage = null;         // いまのステージ（曲とファイル名）。null は拠点
    this.boss = false;         // ボスの階（ボスの曲があるステージだけ）
    this.limit = false;        // 限界（2026-12-01。combat.limitOn）：曲が限界の曲になる
  }

  // 限界（我慢が尽きた）の曲に切り替える／戻す
  setLimit(on) {
    if (this.limit === Boolean(on)) return;
    this.limit = Boolean(on);
    this.sync();
  }

  // ステージを変える（null は拠点の曲）
  setStage(stageId) {
    this.stage = SONGS[stageId] && stageId !== 'base' ? stageId : null;
    this.boss = false;
    this.sync();
  }

  // ボスの階か（探索中の曲が、ボスの曲になる）
  setBoss(on) {
    this.boss = Boolean(on);
    this.sync();
  }

  /** いま鳴らす曲の種類（explore / bound / boss） */
  mode(id = this.want) {
    if (this.limit && id) return 'limit';   // 限界：探索中でも拘束中でも、限界の曲
    if (id === 'explore' && this.boss && SONGS[this.stage]?.boss) return 'boss';
    return id;
  }

  // 実際に鳴らす曲ID（ステージごと）
  trackId(id = this.want) {
    if (!id) return null;
    const m = this.mode(id);
    return this.stage ? `${m}_${this.stage}` : m;
  }

  song() {
    return songFor(this.stage, this.mode() ?? 'explore');
  }

  // 状況で重ねる音。拘束中に人数が増えるほど甘い鈴が、4人がかりのこすり合わせでは吐息と瞬く音が、
  // 永続段階 V では低い鼓動と下降する鐘が重なる
  setLayers(layers) {
    this.layers = { ...this.layers, ...layers };
    if (this.layerActive()) this.ensureTimer();
  }

  layerActive() {
    const L = this.layers;
    return L.binders >= 2 || L.group >= 3 || L.stage5 || L.threat >= (this.cfg.threatFrom ?? 0.3);
  }

  // 堕ち度（0〜1）。合成の曲の甘さに反映する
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
      const mode = this.mode();
      const song = songFor(this.stage, mode);
      const bpm = song.bpm?.[mode] ?? song.bpm?.explore ?? 72;
      const sps = 60 / bpm / 2;   // 8 分音符 1 つの秒
      // 旋律のこだま（ディレイ）
      const lead = ctx.createGain();
      lead.connect(gain);
      if (song.echo) {
        const delay = ctx.createDelay(2);
        delay.delayTime.value = Math.min(1.9, song.echo.time * sps * 2);
        const fb = ctx.createGain();
        fb.gain.value = song.echo.fb;
        const wet = ctx.createGain();
        wet.gain.value = song.echo.wet;
        lead.connect(delay);
        delay.connect(fb).connect(delay);
        delay.connect(wet).connect(gain);
        entry.echoNodes = [delay, fb, wet];
      }
      entry.synth = { song, mode, sps, lead, nextStep: ctx.currentTime + 0.1, step: 0 };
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
      for (const n of cur.echoNodes ?? []) n.disconnect();
      this.fading = this.fading.filter((f) => f !== cur);
    }, (this.cfg.fadeSec + 2.5) * 1000);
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
    // ファイルが見つかったら、合成の曲から差し替える
    if (buffer && this.current?.id === id && this.current.synth) this.fadeOutCurrent();
    this.sync();
  }

  ensureTimer() {
    if (this.timer) return;
    this.timer = window.setInterval(() => this.schedule(), 100);
  }

  // 合成の曲：先読みして、8 分音符ごとに音を予約する
  schedule() {
    const ctx = this.audio.ctx;
    if (ctx && this.audio.bgmBus) this.scheduleLayers(ctx);
    const list = [this.current, ...this.fading].filter((e) => e?.synth && !e.done);
    if (!ctx || list.length === 0) return;
    for (const entry of list) {
      const s = entry.synth;
      if (entry.stopping && s.nextStep > ctx.currentTime + this.cfg.fadeSec) continue;
      while (s.nextStep < ctx.currentTime + 0.35) {
        this.playStep(entry, s.step, s.nextStep, s.sps);
        s.step += 1;
        s.nextStep += s.sps;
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
    const chords = this.song().chords;
    const chord = chords[bar % chords.length];
    // 拘束の人数（2〜4人）：高い鈴が甘く重なり、小節の頭に薄いパッド
    if (L.binders >= 2) {
      const k = Math.min(1, (L.binders - 1) / 3);
      const tone = chord.tones[(beat + bar) % chord.tones.length] + 24;
      this.bell(out, NOTE(tone), t, 0.012 + 0.014 * k);
      if (L.binders >= 3) this.bell(out, NOTE(tone - 5), t + spb / 2, 0.01 + 0.01 * k);
      if (inBar === 0) for (const n of chord.tones.slice(-2)) this.pad(out, NOTE(n + 12), t, spb * 4, 0.012 + 0.016 * k, { type: 'triangle', cutoff: 1400 });
    }
    // こすり合わせの人数（3〜4人）：吐息と、瞬くような音
    if (L.group >= 3) {
      const k = Math.min(1, (L.group - 2) / 2);
      if (inBar === 2 && (L.group >= 4 || bar % 2 === 0)) this.breath(out, t, spb * 1.6);
      if (Math.random() < 0.35 + 0.3 * k) this.bell(out, NOTE(chord.tones[(beat * 3) % chord.tones.length] + 31), t + spb * 0.25, 0.008 + 0.01 * k);
    }
    // 危険度（2026-11-29）：刻む小さな音（8 分）・小節の頭に、低くこもった不協のパッド・高いと、低い太鼓。
    //   永続段階 V の鼓動と重ならないように、そのときは太鼓を鳴らさない
    const from = this.cfg.threatFrom ?? 0.3;
    if (L.threat >= from) {
      const k = Math.min(1, (L.threat - from) / (1 - from));
      this.tick(out, t, 0.008 + 0.018 * k, true);
      this.tick(out, t + spb / 2, 0.005 + 0.012 * k, true);
      if (inBar === 0) {
        const root = chord.tones[0] - 12;
        this.pad(out, NOTE(root), t, spb * 4, 0.012 + 0.02 * k, { type: 'sawtooth', cutoff: 420 + 380 * k });
        this.pad(out, NOTE(root + 1), t, spb * 4, 0.006 + 0.012 * k, { type: 'sawtooth', cutoff: 420 + 380 * k });   // 半音ぶつけて、落ち着かない
      }
      if (k >= 0.55 && !L.stage5 && (inBar === 0 || (inBar === 2 && k >= 0.8))) this.tom(out, t, 0.05 + 0.08 * k);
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

  /** 8 分音符 1 つ分の音を予約する */
  playStep(entry, step, t0, sps) {
    const { song, mode, lead } = entry.synth;
    const out = entry.gain;
    const meter = song.meter ?? 4;
    const perBar = meter * 2;
    const bar = Math.floor(step / perBar);
    const inBar = step % perBar;
    const chord = song.chords[bar % song.chords.length];
    const nextChord = song.chords[(bar + 1) % song.chords.length];
    const mood = this.mood;
    const bound = mode === 'bound';
    const t = t0 + (song.swing && inBar % 2 === 1 ? sps * song.swing : 0);   // スウィング：裏の 8 分を遅らせる

    // パッド：小節の頭で、和音をゆっくり。堕ち度が深いほど厚く甘い
    if (inBar === 0 && song.pad) {
      const voices = mood > 0.5 ? chord.tones : chord.tones.slice(0, 4);
      const P = { ...song.pad, cutoff: (song.pad.cutoff ?? 1400) * (bound ? 1.4 : 1) };
      for (const n of voices) this.pad(out, NOTE(n), t, sps * perBar * 1.02, (song.pad.gain ?? 0.04) * (1 + 0.4 * mood), P);
      const breathEvery = mood > 0.6 ? 1 : mood > 0.3 ? 2 : 4;
      if ((song.breath || mood > 0.6) && bar % breathEvery === breathEvery - 1) this.breath(out, t + sps * meter, sps * meter);
    }

    // 旋律（拘束中は少し控えめに、裏で鼓動）
    const loop = song.chords.length * perBar;
    if (song.melodyNotes) {
      const at = step % loop;
      for (const n of song.melodyNotes) {
        if (n.at !== at) continue;
        this.voice(song.lead, lead, NOTE(n.midi), t, n.len * sps, (song.leadGain ?? 0.045) * (bound ? 0.8 : 1), sps);
      }
    }

    // 分散和音
    const A = song.arp;
    if (A && inBar % A.every === 0) {
      if (!(A.random && Math.random() < 0.18)) {
        const i = A.random ? (step + bar) % chord.tones.length : (inBar / A.every) % chord.tones.length;
        const tone = chord.tones[A.random ? (step * 2 + (bar % 2)) % chord.tones.length : i] + (A.up ?? 0);
        this.voice(A.inst, out, NOTE(tone), t, sps * A.every * 2, A.gain * (bound ? 1.2 : 1), sps);
      }
    }

    // 和音の刻み（エレピ・ワルツのチャッ・チャ）
    if (song.comp?.steps.includes(inBar)) {
      for (const n of chord.tones.slice(0, 4)) this.voice(song.comp.inst, out, NOTE(n), t, sps * 1.4, song.comp.gain, sps);
    }

    // 低音
    for (const [at, kind, len] of song.bass?.pattern ?? []) {
      if (at !== inBar) continue;
      let midi = chord.root;
      if (kind === 'f') midi = chord.root + 7;
      else if (kind === 't') midi = chord.tones[1] - 24 >= chord.root ? chord.tones[1] - 24 : chord.tones[1] - 12;
      else if (kind === 'o') midi = chord.root + 12;
      else if (kind === 'walk') {
        const beat = inBar / 2;
        midi = [chord.root, chord.root + 3 + ((chord.tones[1] - chord.root) % 12 === 4 ? 1 : 0), chord.root + 7, nextChord.root + ((nextChord.root > chord.root) ? -1 : 1)][beat] ?? chord.root;
      }
      this.bass(out, NOTE(midi), t, len * sps, song.bass.gain);
    }

    // 打楽器
    const D = song.drums;
    if (D) {
      if (D.kick?.includes(inBar)) this.thump(out, t, bound ? 0.16 : 0.1);
      if (D.hat?.includes(inBar)) this.tick(out, t, D.shaker ? 0.012 : 0.016, D.shaker);
      if (D.snap?.includes(inBar)) this.snap(out, t, 0.04);
      if (D.tom?.includes(inBar)) this.tom(out, t, 0.12);
      if (D.block?.includes(inBar)) this.block(out, t, 0.04);
      if (D.gong && inBar === 0 && bar % D.gong === 0) this.gong(out, t, 0.05);
      if (D.drip && inBar === 3 && Math.random() < D.drip) this.drip(out, t + sps * Math.random(), 0.03);
    }

    // 鼓動：拘束中は拍ごとに。堕ち度が深いと、探索中にも小さく
    if (inBar % 2 === 0) {
      const beatNo = inBar / 2;
      if (bound && (beatNo === 0 || beatNo === 2)) {
        this.thump(out, t, 0.22);
        this.thump(out, t + sps * 0.56, 0.15);
      } else if (!bound && mood > 0.4 && beatNo === 0) {
        this.thump(out, t, 0.08 + 0.12 * mood);
        this.thump(out, t + sps * 0.6, (0.08 + 0.12 * mood) * 0.7);
      }
    }
  }

  /** 楽器ごとの音 */
  voice(inst, out, f, t, dur, gain, sps) {
    switch (inst) {
      case 'harp': return this.harp(out, f, t, gain);
      case 'flute': return this.flute(out, f, t, dur, gain);
      case 'sax': return this.sax(out, f, t, dur, gain);
      case 'koto': return this.koto(out, f, t, dur, gain, sps);
      case 'violin': return this.violin(out, f, t, dur, gain);
      case 'epiano': return this.epiano(out, f, t, gain);
      case 'pluck': return this.pluck(out, f, t, gain);
      case 'musicBox': return this.bell(out, f, t, gain);
      default: return this.bell(out, f, t, gain);
    }
  }

  /** 発振器ひとつ（エンベロープ・ビブラート・フィルタ付き） */
  osc(out, { type = 'sine', f, t, dur, gain, attack = 0.01, release = null, vib = null, filter = null, detune = 0, bend = null }) {
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = detune;
    if (bend) {
      o.detune.setValueAtTime(detune + bend.cents, t);
      o.detune.linearRampToValueAtTime(detune, t + bend.sec);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    if (release == null) {
      g.gain.setValueAtTime(gain, t + Math.max(attack, dur - 0.06));
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.08);
    } else g.gain.exponentialRampToValueAtTime(0.0001, t + release);
    let node = o;
    if (filter) {
      const fl = ctx.createBiquadFilter();
      fl.type = filter.type ?? 'lowpass';
      fl.frequency.value = filter.f;
      fl.Q.value = filter.q ?? 0.7;
      node.connect(fl);
      node = fl;
    }
    node.connect(g).connect(out);
    if (vib) {
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = vib.hz;
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(vib.cents, t + (vib.delay ?? 0.2));
      lfo.connect(lg).connect(o.detune);
      lfo.start(t);
      lfo.stop(t + (release ?? dur) + 0.12);
    }
    o.start(t);
    o.stop(t + (release ?? dur) + 0.12);
  }

  harp(out, f, t, gain) {
    this.osc(out, { type: 'triangle', f, t, dur: 1.4, gain, attack: 0.004, release: 1.4 });
    this.osc(out, { type: 'sine', f: f * 2, t, dur: 0.6, gain: gain * 0.3, attack: 0.003, release: 0.6 });
  }

  flute(out, f, t, dur, gain) {
    this.osc(out, { type: 'sine', f, t, dur, gain, attack: 0.06, vib: { hz: 5, cents: 8, delay: 0.25 } });
    this.osc(out, { type: 'triangle', f: f * 2, t, dur, gain: gain * 0.12, attack: 0.08 });
    this.noiseBurst(out, t, 0.08, gain * 0.25, 3200);   // 息の音
  }

  sax(out, f, t, dur, gain) {
    this.osc(out, { type: 'sawtooth', f, t, dur, gain, attack: 0.05, vib: { hz: 5.5, cents: 14, delay: 0.3 }, filter: { f: Math.min(2600, f * 4), q: 1.2 } });
    this.osc(out, { type: 'square', f: f / 2, t, dur, gain: gain * 0.15, attack: 0.06, filter: { f: 900 } });
  }

  koto(out, f, t, dur, gain, sps) {
    // はじく：少し高い音から落ちる。長い音は、トレモロで弾きなおす
    const n = dur >= sps * 4 ? Math.floor(dur / (sps / 2)) : 1;
    for (let i = 0; i < n; i++) {
      const k = n > 1 ? 0.55 * (1 - i / n) + 0.25 : 1;
      this.osc(out, { type: 'sawtooth', f, t: t + i * (sps / 2), dur: 0.9, gain: gain * k, attack: 0.003, release: 0.9, filter: { f: 2400 }, bend: { cents: 35, sec: 0.05 } });
      this.osc(out, { type: 'triangle', f, t: t + i * (sps / 2), dur: 1.1, gain: gain * k * 0.6, attack: 0.003, release: 1.1 });
    }
  }

  violin(out, f, t, dur, gain) {
    this.osc(out, { type: 'sawtooth', f, t, dur, gain, attack: 0.09, vib: { hz: 6, cents: 16, delay: 0.18 }, filter: { f: 2200, q: 0.9 } });
    this.osc(out, { type: 'sawtooth', f, t, dur, gain: gain * 0.6, attack: 0.12, detune: 9, filter: { f: 1800 } });
  }

  epiano(out, f, t, gain) {
    this.osc(out, { type: 'sine', f, t, dur: 1.2, gain, attack: 0.005, release: 1.2 });
    this.osc(out, { type: 'sine', f: f * 2, t, dur: 0.3, gain: gain * 0.35, attack: 0.003, release: 0.3 });
  }

  pluck(out, f, t, gain) {
    this.osc(out, { type: 'triangle', f, t, dur: 0.35, gain, attack: 0.004, release: 0.35, filter: { f: 1800 } });
  }

  pad(out, f, t, dur, gain, P = {}) {
    const ctx = this.audio.ctx;
    const filt = ctx.createBiquadFilter();
    filt.type = P.choir ? 'bandpass' : 'lowpass';
    filt.frequency.value = P.choir ? 900 : (P.cutoff ?? 1400);
    if (P.choir) filt.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + dur * 0.35);
    g.gain.linearRampToValueAtTime(gain * 0.7, t + dur * 0.8);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    filt.connect(g).connect(out);
    for (const detune of P.choir ? [-12, 0, 12] : [-7, 7]) {
      const osc = ctx.createOscillator();
      osc.type = P.choir ? 'sawtooth' : P.type ?? 'triangle';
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
    g.gain.linearRampToValueAtTime(gain, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.2, dur));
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

  /** 短いノイズ（息・打楽器） */
  noiseBurst(out, t, dur, gain, f, type = 'bandpass', q = 1) {
    const ctx = this.audio.ctx;
    if (!this.audio.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.audio.noiseBuffer;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = f;
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(out);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  // 刻み（ハイハット・シェイカー）
  tick(out, t, gain, shaker = false) {
    this.noiseBurst(out, t, shaker ? 0.09 : 0.06, gain, shaker ? 6000 : 7000, shaker ? 'bandpass' : 'highpass', shaker ? 1.5 : 0.7);
  }

  // 指鳴らし（ジャズ）
  snap(out, t, gain) {
    this.noiseBurst(out, t, 0.05, gain, 2200, 'bandpass', 3);
    this.osc(out, { type: 'sine', f: 1800, t, dur: 0.03, gain: gain * 0.3, attack: 0.002, release: 0.04 });
  }

  // 手太鼓
  tom(out, t, gain) {
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(105, t + 0.25);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.36);
    this.noiseBurst(out, t, 0.04, gain * 0.3, 900, 'lowpass');
  }

  // 木魚
  block(out, t, gain) {
    this.osc(out, { type: 'sine', f: 1100, t, dur: 0.08, gain, attack: 0.002, release: 0.08 });
    this.osc(out, { type: 'triangle', f: 1650, t, dur: 0.05, gain: gain * 0.4, attack: 0.002, release: 0.05 });
  }

  // 銅鑼（遠くで、長く）
  gong(out, t, gain) {
    for (const [f, a] of [[98, 1], [147.5, 0.5], [211, 0.35], [302, 0.2]]) this.osc(out, { type: 'sine', f, t, dur: 3.5, gain: gain * a, attack: 0.02, release: 3.5, vib: { hz: 3, cents: 6, delay: 0.5 } });
  }

  // 水滴（地下迷宮）
  drip(out, t, gain) {
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(800, t);
    o.frequency.exponentialRampToValueAtTime(1900, t + 0.04);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.22);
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
