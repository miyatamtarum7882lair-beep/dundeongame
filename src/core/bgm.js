// File: src/core/bgm.js
// BGM（2026-12-15：全部の曲を 1 から作り直し）。public/assets/bgm/<曲ID>.(ogg|mp3|wav) があればそれをループ再生し、無ければ合成の曲を鳴らす。
//   曲ID：title（タイトル）／explore（探索）／bound（拘束中）／limit（限界）／boss（ボスの階）。ステージごとに <曲ID>_<ステージID>。
//   拠点は explore / bound（ステージ名なし）。曲の切り替えはクロスフェード。音量は AudioEngine の bgmBus（設定の BGM 音量）に従う。
//
//   楽譜は data/bgmSongs.js（和音は名前・旋律は音名で。読み方は core/bgmTheory.js）。ここは、楽器と鳴らし方：
//     楽器ごとに左右に置き、共有の響き（リバーブ：作った残響）へ送る。旋律にはこだま
//     はじく音（ハープ・ギター・チェンバロ・ピチカート・ウッドベース）は、弦の物理（カープラス・ストロング）で前もって作った音
//     エレピ・チェレスタ・オルゴールは FM、弦・聖歌隊・オルガンは、のこぎり波をフィルタで整えた音
//   拘束中は、同じ和音から鼓動と吐息の曲に（boundSong）。限界は、旋律の無い暗い曲に（limitSong）
//   mood（堕ち度 0〜1）が深いほど、パッドが厚く甘くなり、吐息が増え、探索中にも鼓動が混じる
import { BGM_SONGS } from '../data/bgmSongs.js';
import { buildPlan, stepInPlan, bassMidi, parseMelody } from './bgmTheory.js';
import { hasAudioFile } from './audioFiles.js';

export { BGM_SONGS, parseMelody };

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const ALL_ROLES = ['lead', 'counter', 'pad', 'arp', 'comp', 'bass', 'drums', 'extra'];

// 役ごとの左右と響きの量（曲の reverb にかける）
const ROLE = {
  lead: { pan: 0.1, rev: 1 }, counter: { pan: -0.25, rev: 1 }, pad: { pan: 0, rev: 1.1 }, arp: { pan: -0.2, rev: 0.9 },
  comp: { pan: 0.22, rev: 0.7 }, bass: { pan: 0, rev: 0.15 }, drums: { pan: 0, rev: 0.4 }, extra: { pan: 0.3, rev: 1.2 }
};

// 弦をはじく音（カープラス・ストロング）：bright 明るさ（はじめの雑音の濃さ）・t60 響きの長さ（秒）・len 作る長さ（秒）
const KS = {
  harp: { bright: 0.55, t60: 2.6, len: 2.8 },
  guitar: { bright: 0.42, t60: 2.0, len: 2.2 },
  harpsi: { bright: 0.72, t60: 3.2, len: 2.4 },
  pizz: { bright: 0.5, t60: 0.6, len: 0.8 },
  upright: { bright: 0.28, t60: 1.2, len: 1.4 },
  koto: { bright: 0.8, t60: 1.9, len: 2.2 }   // 箏（東洋の町。2026-12-15）：明るく、すっと消える
};

/**
 * 拘束中の編曲（2026-12-15）：同じ和音で、鼓動（ドクン・ドクン）・刻む低音・細かい分散和音・聖歌隊の吐息。
 *   旋律は遠くで小さく（責められて、ぼんやりしていく）。ジャズの街は、ノリはそのまま速く（keepGroove）
 */
function boundSong(base) {
  const b = base.bound ?? {};
  const keep = Boolean(b.keepGroove);
  const meter = base.meter ?? 4;
  const pat = meter === 3 ? [0, 1, 2, 1, 3, 2, 0, 1, 2, 4, 3, 2] : [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 4, 3, 2, 1, 2];
  const eighths = Array.from({ length: meter * 2 }, (_, i) => [i * 2, i % 2 ? 'o' : 'r', 2]);
  return {
    ...base,
    sections: Object.fromEntries(Object.entries(base.sections).filter(([id]) => id !== 'I').map(([id, s]) => [id, { ...s, play: null }])),
    form: (base.form ?? []).filter((id) => id !== 'I'), loopFrom: 0,
    lead: base.lead ? { ...base.lead, gain: base.lead.gain * 0.55 } : null,
    counter: null,
    pad: { inst: 'choir', gain: 0.011 },
    arp: b.arp ?? { inst: KS[base.arp?.inst] ? base.arp.inst : 'harp', gain: 0.042, oct: 0, pattern: pat },
    comp: keep ? base.comp : null,
    bass: keep ? base.bass : { inst: 'synth', gain: 0.085, pattern: eighths },
    drums: keep ? base.drums : { style: 'heart', gain: 1 },
    heart: keep,   // ノリを残すときも、鼓動を重ねる
    breath: true,
    reverb: (base.reverb ?? 0.3) + 0.1,
    echo: base.echo ? { ...base.echo, wet: base.echo.wet + 0.1 } : { time: 1, fb: 0.3, wet: 0.3 }
  };
}

/** 限界（2026-12-01 → 2026-12-15 作り直し）：旋律が消え、ゆっくりの鼓動・暗い聖歌隊・低くうなる音・落ちていく鈴 */
function limitSong(base) {
  const meter = base.meter ?? 4;
  const per = meter * 4;
  const fall = Array.from({ length: per }, (_, i) => (i % 4 === 0 ? Math.max(0, 4 - i / 4) : 'r'));
  return {
    ...base,
    sections: Object.fromEntries(Object.entries(base.sections).filter(([id]) => id !== 'I').map(([id, s]) => [id, { ...s, play: null }])),
    form: (base.form ?? []).filter((id) => id !== 'I'), loopFrom: 0,
    lead: null, counter: null, comp: null, swing: 0,
    pad: { inst: 'choir', gain: 0.016, dark: true },
    arp: { inst: 'celesta', gain: 0.03, oct: 12, pattern: fall },
    bass: { inst: 'synth', gain: 0.09, pattern: [[0, 'r', per]] },
    drums: { style: 'heartSlow', gain: 1 },
    breath: true, reverb: 0.6, echo: { time: 1, fb: 0.5, wet: 0.45 }, drip: 0
  };
}

const planCache = new Map();
/** その場面の曲（楽譜と設計図）。mode：title・explore・bound・limit・boss */
export function resolveSong(stage, mode) {
  const key = `${stage ?? 'base'}:${mode}`;
  if (planCache.has(key)) return planCache.get(key);
  const base = BGM_SONGS[stage] ?? BGM_SONGS.base;
  let song;
  if (mode === 'title') song = BGM_SONGS.title;
  else if (mode === 'boss' && base.boss) song = { ...base, swing: 0, breath: false, drip: 0, ...base.boss };
  else if (mode === 'bound') song = boundSong(base);
  else if (mode === 'limit') song = { ...limitSong(base), bpm: { limit: Math.round((base.bpm?.bound ?? 100) * 0.72) } };
  else song = base;
  const out = { ...song, plan: buildPlan(song) };
  planCache.set(key, out);
  return out;
}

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
    this.current = null;       // { id, gain, source?, synth?, ch? }
    this.fading = [];
    this.buffers = new Map();  // 曲ID → AudioBuffer | null（無かった）
    this.loading = new Set();
    this.timer = null;
    this.mood = 0;
    // 状況で重ねる音（曲がファイルでも合成でも、上から重ねる）
    //   binders 拘束している人数 / group こすり合わせの最大人数 / stage5 永続段階 V があるか / threat 危険度 0〜1（緊張の層）
    this.layers = { binders: 0, group: 0, stage5: false, threat: 0 };
    this.layerOut = null;
    this.layerClock = null;
    this.stage = null;         // いまのステージ（曲とファイル名）。null は拠点
    this.boss = false;         // ボスの階（ボスの曲があるステージだけ）
    this.limit = false;        // 限界（combat.limitOn）：曲が限界の曲になる
    this.title = false;        // タイトル画面（2026-12-15：タイトルの曲）
    this.ks = new Map();       // はじく音の作り置き
    this.rev = null;           // 共有の響き
  }

  // 限界（我慢が尽きた）の曲に切り替える／戻す
  setLimit(on) {
    if (this.limit === Boolean(on)) return;
    this.limit = Boolean(on);
    this.sync();
  }

  // タイトル画面の曲（2026-12-15）
  setTitle(on) {
    if (this.title === Boolean(on)) return;
    this.title = Boolean(on);
    this.sync();
  }

  // ステージを変える（null は拠点の曲）
  setStage(stageId) {
    this.stage = BGM_SONGS[stageId] && stageId !== 'base' && stageId !== 'title' ? stageId : null;
    this.boss = false;
    this.sync();
  }

  // ボスの階か（探索中の曲が、ボスの曲になる）
  setBoss(on) {
    this.boss = Boolean(on);
    this.sync();
  }

  /** いま鳴らす曲の種類（title / explore / bound / limit / boss） */
  mode(id = this.want) {
    if (this.title && id) return 'title';
    if (this.limit && id) return 'limit';   // 限界：探索中でも拘束中でも、限界の曲
    if (id === 'explore' && this.boss && BGM_SONGS[this.stage]?.boss) return 'boss';
    return id;
  }

  // 実際に鳴らす曲ID（ステージごと）
  trackId(id = this.want) {
    if (!id) return null;
    const m = this.mode(id);
    if (m === 'title') return 'title';
    return this.stage ? `${m}_${this.stage}` : m;
  }

  /** いまの曲の設計図（状況で重ねる音が、和音を使う） */
  song() {
    return resolveSong(this.stage, this.mode() ?? 'explore').plan;
  }

  // 状況で重ねる音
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
      const song = resolveSong(this.stage, mode);
      const bpm = song.bpm?.[mode] ?? song.bpm?.explore ?? 72;
      const sps = 60 / bpm / 4;   // 16 分音符 1 つの秒
      entry.ch = this.makeChannels(ctx, entry, song, sps);
      entry.synth = { song, plan: song.plan, mode, sps, nextStep: ctx.currentTime + 0.1, step: 0 };
      this.ensureTimer();
    }
    this.current = entry;
  }

  /** 共有の響き（作った残響）。一度だけ作る */
  ensureReverb(ctx) {
    if (this.rev?.ctx === ctx) return this.rev;
    const input = ctx.createGain();
    const out = ctx.createGain();
    out.gain.value = 0.85;
    if (ctx.createConvolver && ctx.createBuffer) {
      const conv = ctx.createConvolver();
      const sr = ctx.sampleRate ?? 44100;
      const len = Math.floor(sr * 2.6);
      const ir = ctx.createBuffer(2, len, sr);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const u = i / len;
          lp += (Math.random() * 2 - 1 - lp) * (0.6 - 0.45 * u);   // 後ろほど、こもる
          d[i] = i < sr * 0.012 ? 0 : lp * Math.pow(1 - u, 3.2);
        }
      }
      conv.buffer = ir;
      input.connect(conv).connect(out);
    } else input.connect(out);
    out.connect(this.audio.bgmBus);
    this.rev = { ctx, input, out };
    return this.rev;
  }

  /** 役ごとの通り道：音量 → 左右 → 曲の音量。響きへも送る。旋律には、こだま */
  makeChannels(ctx, entry, song, sps) {
    const rev = this.ensureReverb(ctx);
    const ch = {};
    entry.nodes = [];
    for (const role of ALL_ROLES) {
      const R = ROLE[role];
      const g = ctx.createGain();
      const pan = song[role]?.pan ?? R.pan;
      let node = g;
      if (ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        g.connect(p);
        node = p;
      }
      node.connect(entry.gain);
      const send = ctx.createGain();
      send.gain.value = (song.reverb ?? 0.3) * R.rev;
      g.connect(send).connect(rev.input);
      entry.nodes.push(g, node, send);
      ch[role] = g;
    }
    if (song.echo) {
      const delay = ctx.createDelay(2);
      delay.delayTime.value = Math.min(1.9, song.echo.time * sps * 4);
      const fb = ctx.createGain();
      fb.gain.value = song.echo.fb;
      const wet = ctx.createGain();
      wet.gain.value = song.echo.wet;
      ch.lead.connect(delay);
      delay.connect(fb).connect(delay);
      delay.connect(wet).connect(entry.gain);
      entry.nodes.push(delay, fb, wet);
    }
    return ch;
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
      for (const n of cur.nodes ?? []) n.disconnect();
      this.fading = this.fading.filter((f) => f !== cur);
    }, (this.cfg.fadeSec + 3) * 1000);
    this.current = null;
  }

  async load(id) {
    if (this.loading.has(id)) return;
    this.loading.add(id);
    let buffer = null;
    for (const ext of this.B.audio.fileExts) {
      if (!hasAudioFile('bgm', `${id}.${ext}`)) continue;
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
    this.timer = window.setInterval(() => this.schedule(), 100);   // 100ms ごとに、aheadSec 先までを予約する
  }

  // 合成の曲：先読みして、16 分音符ごとに音を予約する
  schedule() {
    const ctx = this.audio.ctx;
    if (ctx && this.audio.bgmBus) this.scheduleLayers(ctx);
    const list = [this.current, ...this.fading].filter((e) => e?.synth && !e.done);
    if (!ctx || list.length === 0) return;
    for (const entry of list) {
      const s = entry.synth;
      if (entry.stopping && s.nextStep > ctx.currentTime + this.cfg.fadeSec) continue;
      // 間に合わなかった分（画面の処理が長く止まった・タブが隠れていた）は、鳴らさずに飛ばす。拍は、ずらさない
      //   2026-12-25：前は、すぎた音をまとめて一度に鳴らしていて、「ブツッ」というかたまりになっていた
      const soon = ctx.currentTime + 0.03;
      if (s.nextStep < soon) {
        const n = Math.ceil((soon - s.nextStep) / s.sps);
        s.step += n;
        s.nextStep += n * s.sps;
      }
      // 2026-12-25：0.3 秒先まで → aheadSec。階の切り替わりなどで画面が 0.5 秒くらい止まると、曲が途切れていた
      //   一度に作りすぎると、こんどは画面が止まるので、余裕があるときは 1 回に 4 つまで
      const ahead = this.cfg.aheadSec ?? 0.3;
      for (let i = 0; s.nextStep < ctx.currentTime + ahead && (i < 4 || s.nextStep < ctx.currentTime + 0.3); i++) {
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
    if (c.next < ctx.currentTime + 0.03) {   // 間に合わなかった拍は、飛ばす（上の曲と同じ）
      const n = Math.ceil((ctx.currentTime + 0.03 - c.next) / spb);
      c.beat += n;
      c.next += n * spb;
    }
    while (c.next < ctx.currentTime + (this.cfg.layerAheadSec ?? 0.35)) {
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
      if (inBar === 0) for (const n of chord.tones.slice(-2)) this.padVoice('warm', out, NOTE(n + 12), t, spb * 4, 0.012 + 0.016 * k);
    }
    // こすり合わせの人数（3〜4人）：吐息と、瞬くような音
    if (L.group >= 3) {
      const k = Math.min(1, (L.group - 2) / 2);
      if (inBar === 2 && (L.group >= 4 || bar % 2 === 0)) this.breath(out, t, spb * 1.6);
      if (Math.random() < 0.35 + 0.3 * k) this.bell(out, NOTE(chord.tones[(beat * 3) % chord.tones.length] + 31), t + spb * 0.25, 0.008 + 0.01 * k);
    }
    // 危険度：刻む小さな音・小節の頭に、低くこもった不協のパッド・高いと、低い太鼓
    const from = this.cfg.threatFrom ?? 0.3;
    if (L.threat >= from) {
      const k = Math.min(1, (L.threat - from) / (1 - from));
      this.hat(out, t, 0.008 + 0.018 * k, 'shaker');
      this.hat(out, t + spb / 2, 0.005 + 0.012 * k, 'shaker');
      if (inBar === 0) {
        const root = chord.tones[0] - 12;
        this.drone(out, NOTE(root), t, spb * 4, 0.012 + 0.02 * k, 420 + 380 * k);
        this.drone(out, NOTE(root + 1), t, spb * 4, 0.006 + 0.012 * k, 420 + 380 * k);   // 半音ぶつけて、落ち着かない
      }
      if (k >= 0.55 && !L.stage5 && (inBar === 0 || (inBar === 2 && k >= 0.8))) this.tom(out, t, 0.05 + 0.08 * k);
    }
    // 永続段階 V：低い鼓動と、2 小節ごとに下降する鐘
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

  /** 16 分音符 1 つ分の音を予約する */
  playStep(entry, step, t0, sps) {
    const { song, plan, mode } = entry.synth;
    const ch = entry.ch;
    const s = stepInPlan(plan, step);
    const barIdx = Math.floor(s / plan.perBar);
    const inBar = s % plan.perBar;
    const bar = plan.bars[barIdx];
    const chord = [...bar.chords].reverse().find((c) => c.start <= inBar) ?? bar.chords[0];
    const nextChord = plan.bars[(barIdx + 1) % plan.bars.length].chords[0];
    const on = (role) => Boolean(song[role]) && (!bar.sec.play || bar.sec.play.includes(role));
    const mood = this.mood;
    const swing = song.swing && inBar % 4 === 2 ? sps * 2 * song.swing : 0;   // スウィング：裏の 8 分を遅らせる
    const t = t0 + swing;
    const rnd = () => 0.88 + Math.random() * 0.24;   // 強さの、人の手のゆらぎ
    const accent = inBar === 0 ? 1.08 : inBar % 4 === 0 ? 1 : 0.92;
    const secStep = bar.barInSec * plan.perBar + inBar;

    // パッド：和音が変わるところで、ゆっくり。堕ち度が深いほど厚く甘い
    if (on('pad') && chord.start === inBar) {
      const end = bar.chords.find((c) => c.start > inBar)?.start ?? plan.perBar;
      const len = (end - inBar) * sps * 1.04;
      const voices = mood > 0.5 ? [...chord.tones, chord.tones[0] + 12] : chord.tones;
      const gain = song.pad.gain * (1 + 0.4 * mood) * (mode === 'bound' ? 1.15 : 1);
      for (const n of voices) this.padVoice(song.pad.inst, ch.pad, NOTE(song.pad.dark ? n - 12 : n), t, len, gain);
    }
    // 吐息：小節の 2 拍目のあと（堕ち度が深いほど、たびたび）
    if (inBar === 0) {
      const every = mood > 0.6 ? 1 : mood > 0.3 ? 2 : 4;
      if ((song.breath || mood > 0.6) && barIdx % every === every - 1) this.breath(ch.extra, t + sps * plan.perBar * 0.5, sps * plan.perBar * 0.5);
    }

    // 旋律・対旋律
    if (on('lead')) for (const n of bar.sec.lines.melody?.get(secStep) ?? []) this.voice(song.lead.inst, ch.lead, n.midi + (song.lead.oct ?? 0), t, n.len * sps, song.lead.gain * accent);
    if (on('counter')) for (const n of bar.sec.lines.counter?.get(secStep) ?? []) this.voice(song.counter.inst, ch.counter, n.midi, t, n.len * sps, song.counter.gain);

    // 分散和音
    if (on('arp')) {
      const p = song.arp.pattern[inBar % song.arp.pattern.length];
      if (p !== 'r' && p != null) {
        const tones = chord.tones;
        const midi = tones[p % tones.length] + 12 * Math.floor(p / tones.length) + (song.arp.oct ?? 0);
        this.voice(song.arp.inst, ch.arp, midi, t, sps * 4, song.arp.gain * rnd() * accent);
      }
    }

    // 和音の刻み（エレピ・ギターのストローク・ワルツのチャッ・チャ）
    if (on('comp') && song.comp.at.includes(inBar)) {
      const C = song.comp;
      const up = C.strum && song.comp.at.indexOf(inBar) % 2 === 1;   // 裏はアップ・ストローク（上から）
      const tones = chord.tones.slice(0, 4);
      const order = up ? [...tones].reverse() : tones;
      order.forEach((n, i) => this.voice(C.inst, ch.comp, n, t + (C.strum ?? 0) * i + Math.random() * 0.004, (C.len ?? 3) * sps, C.gain * rnd() * (up ? 0.75 : 1)));
    }

    // 低音
    if (on('bass')) {
      for (const [at, kind, len] of song.bass.pattern) {
        if (at !== inBar) continue;
        let midi;
        if (kind === 'walk') {
          const beat = Math.floor(inBar / 4);
          const third = 36 + ((chord.pc + chord.iv[1]) % 12);
          const fifth = bassMidi(chord, 'f');
          const r = bassMidi(chord);
          const nr = bassMidi(nextChord);
          midi = [r, third < r ? third + 12 : third, fifth < r ? fifth + 12 : fifth, nr + (nr > r ? -1 : 1)][beat] ?? r;
        } else if (kind === 'app') {
          const nr = bassMidi(nextChord);
          midi = nr - 1;
        } else midi = bassMidi(chord, kind);
        this.bassNote(song.bass.inst, ch.bass, midi, t, len * sps, song.bass.gain * accent);
      }
    }

    // 打楽器
    if (on('drums')) this.drumStep(song.drums, ch.drums, inBar, plan.perBar, bar, barIdx, t, sps);
    // 拘束中でノリを残す曲にも、鼓動
    if (song.heart && (inBar === 0 || inBar === plan.perBar / 2)) {
      this.thump(ch.drums, t, 0.16);
      this.thump(ch.drums, t + sps * 1.1, 0.11);
    }
    // 鼓動：堕ち度が深いと、探索中にも小さく
    if (mode === 'explore' && mood > 0.4 && inBar === 0 && song.drums?.style !== 'heart') {
      this.thump(ch.drums, t, 0.06 + 0.1 * mood);
      this.thump(ch.drums, t + sps * 1.2, (0.06 + 0.1 * mood) * 0.7);
    }
    // 水滴（地下迷宮）
    if (song.drip && on('extra') && inBar === 6 && Math.random() < song.drip) this.drip(ch.extra, t + sps * 4 * Math.random(), 0.03 + 0.02 * Math.random());
  }

  /** 打楽器の型ごと（16 分の位置 inBar・1 小節の 16 分の数 per） */
  drumStep(D, out, inBar, per, bar, barIdx, t, sps) {
    const g = D.gain ?? 1;
    const last = bar.last;   // 部分の最後の小節：少しだけ、おかず
    const B2 = bar.sec.id === 'B';
    switch (D.style) {
      case 'heart':   // ドクン・ドクン（拍の頭と、少しあと）
        if (inBar === 0 || (per === 16 && inBar === 8)) {
          this.thump(out, t, 0.2 * g);
          this.thump(out, t + sps * 1.1, 0.14 * g);
        }
        break;
      case 'heartSlow':   // 限界：ゆっくりの鼓動
        if (inBar === 0) {
          this.thump(out, t, 0.24 * g);
          this.thump(out, t + sps * 1.3, 0.16 * g);
        }
        break;
      case 'lofi':
        if (inBar === 0 || inBar === 7 || inBar === 10) this.kick(out, t, (inBar === 0 ? 0.22 : 0.15) * g, true);
        if (inBar === 4 || inBar === 12) this.rim(out, t, 0.05 * g);
        if (inBar % 2 === 0 || (last && inBar >= 12)) this.hat(out, t, (inBar % 4 === 2 ? 0.02 : 0.012) * g, 'closed');
        break;
      case 'cave':
        if (inBar === 0) this.kick(out, t, 0.18 * g, true);
        if (inBar === 10 && B2) this.kick(out, t, 0.1 * g, true);
        if (inBar === 12 && barIdx % 2 === 1) this.rim(out, t, 0.025 * g);
        break;
      case 'meadow':
        if (inBar === 0 || inBar === 8 || inBar === 7) this.kick(out, t, (inBar === 7 ? 0.1 : 0.2) * g, false);
        if (inBar % 2 === 0) this.hat(out, t, (inBar % 4 === 2 ? 0.022 : 0.013) * g, 'shaker');
        if (B2 && (inBar === 4 || inBar === 12)) this.tamb(out, t, 0.035 * g);
        if (inBar === 4 || inBar === 12) this.snap(out, t, 0.03 * g);
        if (last && inBar >= 12 && inBar % 1 === 0) this.hat(out, t, 0.016 * g, 'shaker');
        break;
      case 'swing':   // ライド（チーン・チキ）・足のハイハット・ブラシ・指鳴らし
        if ([0, 4, 6, 8, 12, 14].includes(inBar)) this.ride(out, t, (inBar % 4 === 2 ? 0.018 : 0.026) * g);
        if (inBar === 4 || inBar === 12) { this.hat(out, t, 0.016 * g, 'pedal'); this.brush(out, t, 0.035 * g); this.snap(out, t + 0.005, 0.025 * g); }
        if (inBar === 0 || inBar === 8) this.kick(out, t, 0.08 * g, true);
        if (last && (inBar === 10 || inBar === 14)) this.brush(out, t, 0.025 * g);
        break;
      case 'waltz':
        if (inBar === 0) this.kick(out, t, 0.2 * g, false);
        if (inBar === 4 || inBar === 8) { this.hat(out, t, 0.014 * g, 'closed'); if (B2) this.tamb(out, t, 0.025 * g); }
        break;
      case 'minuet':
        if (inBar === 0 && barIdx % 2 === 0) this.triangle(out, t, 0.02 * g);
        if (inBar === 4 || inBar === 8) this.hat(out, t, 0.008 * g, 'shaker');
        break;
      case 'castle':
        if (inBar === 0) this.timpani(out, t, 0.2 * g, 38 + ((bar.chords[0].bass - 2 + 12) % 12));   // D2〜C#3
        if (last && (inBar === 8 || inBar === 10)) this.timpani(out, t, 0.1 * g, 38);
        if (inBar === 0 && barIdx % 4 === 0) this.toll(out, t, 0.035 * g);
        break;
      case 'east':   // 東洋の町：遠い太鼓（頭）と、拍子木（4 拍目）
        if (inBar === 0) this.kick(out, t, 0.16 * g, true);
        if (inBar === 8 && B2) this.kick(out, t, 0.1 * g, true);
        if (inBar === 12 || (last && inBar === 14)) this.rim(out, t, 0.032 * g);
        break;
      case 'taiko':   // 楼閣の庭：大太鼓（ドン・ドドン）と縁打ち。部分の最後は連打
        if (inBar === 0 || inBar === 8) this.timpani(out, t, (inBar === 0 ? 0.22 : 0.17) * g, 38);
        if (inBar === 6 || inBar === 10) this.timpani(out, t, 0.11 * g, 38);
        if (inBar === 4 || inBar === 12) this.rim(out, t, 0.04 * g);
        if (last && inBar >= 12) this.timpani(out, t, 0.09 * g, 41);
        break;
      default:
        break;
    }
  }

  // ---------------- 楽器 ----------------

  /** 音ごとの音量：はじめは 0（予約の前の 1 サンプルが、素の音量 1 で鳴ってしまわないように） */
  silentGain(ctx) {
    const g = ctx.createGain();
    g.gain.value = 0;
    return g;
  }

  /** 楽器ごとの音（midi で） */
  voice(inst, out, midi, t, dur, gain) {
    const f = NOTE(midi);
    switch (inst) {
      case 'harp': case 'guitar': case 'harpsi': case 'pizz': case 'upright': case 'koto': return this.pluck(inst, out, midi, t, dur, gain);
      case 'celesta': return this.fmBell(out, f, t, gain, { ratio: 4, index: 2.2, idxSec: 0.12, decay: 1.9, partial: 0.22 });
      case 'musicBox': return this.fmBell(out, f, t, gain, { ratio: 5.4, index: 1.6, idxSec: 0.08, decay: 1.4, partial: 0.3 });
      case 'vibes': return this.vibes(out, f, t, dur, gain);
      case 'epiano': return this.epiano(out, f, t, dur, gain);
      case 'glass': return this.glass(out, f, t, dur, gain);
      case 'flute': return this.flute(out, f, t, dur, gain);
      case 'violin': return this.bowed(out, f, t, dur, gain, { cutoff: 3400, attack: 0.1, vib: 16 });
      case 'cello': return this.bowed(out, f, t, dur, gain, { cutoff: 1500, attack: 0.16, vib: 12 });
      case 'strings': return this.bowed(out, f, t, dur, gain, { cutoff: 2200, attack: 0.25, vib: 8, ens: true });
      case 'sax': return this.sax(out, f, t, dur, gain);
      default: return this.fmBell(out, f, t, gain, { ratio: 3, index: 1, idxSec: 0.1, decay: 1, partial: 0 });
    }
  }

  /** 発振器ひとつ（エンベロープ・ビブラート・フィルタ付き）。release を渡すと、のばさずに減衰 */
  osc(out, { type = 'sine', f, t, dur, gain, attack = 0.01, release = null, rel = 0.12, vib = null, filter = null, detune = 0 }) {
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = detune;
    const g = this.silentGain(ctx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    let end;
    if (release == null) {
      g.gain.setValueAtTime(gain, t + Math.max(attack, dur - rel * 0.5));
      g.gain.linearRampToValueAtTime(0.0001, t + dur + rel);
      end = t + dur + rel;
    } else {
      g.gain.exponentialRampToValueAtTime(0.0001, t + release);
      end = t + release;
    }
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
      const lg = this.silentGain(ctx);
      lfo.frequency.value = vib.hz;
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(vib.cents, t + (vib.delay ?? 0.2));
      lfo.connect(lg).connect(o.detune);
      lfo.start(t);
      lfo.stop(end + 0.05);
    }
    o.start(t);
    o.stop(end + 0.05);
    return { o, g };
  }

  /** はじく音の作り置き（カープラス・ストロング）。{ buf, rate } */
  ksBuffer(kind, midi) {
    const key = `${kind}:${midi}`;
    if (this.ks.has(key)) return this.ks.get(key);
    const ctx = this.audio.ctx;
    const P = KS[kind];
    const sr = ctx.sampleRate ?? 44100;
    const f = NOTE(midi);
    const N = Math.max(2, Math.round(sr / f - 0.5));
    const len = Math.floor(sr * P.len);
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < N && i < len; i++) {
      prev += P.bright * (Math.random() * 2 - 1 - prev);
      d[i] = prev;
    }
    const loss = Math.pow(10, -3 / (P.t60 * f));
    let peak = 0;
    for (let i = N; i < len; i++) {
      d[i] = loss * 0.5 * (d[i - N] + d[i - N - 1 < 0 ? 0 : i - N - 1]);
      peak = Math.max(peak, Math.abs(d[i]));
    }
    for (let i = 0; i < N && i < len; i++) peak = Math.max(peak, Math.abs(d[i]));
    const k = peak > 0 ? 0.9 / peak : 1;
    for (let i = 0; i < len; i++) d[i] *= k;
    const out = { buf, rate: ((N + 0.5) * f) / sr };
    if (this.ks.size > 400) this.ks.delete(this.ks.keys().next().value);
    this.ks.set(key, out);
    return out;
  }

  pluck(kind, out, midi, t, dur, gain) {
    const ctx = this.audio.ctx;
    if (!ctx.createBuffer) return;
    const { buf, rate } = this.ksBuffer(kind, midi);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.silentGain(ctx);
    const hold = kind === 'harpsi' || kind === 'pizz' ? Math.min(buf.duration, Math.max(0.25, dur * 1.2)) : buf.duration;
    g.gain.setValueAtTime(gain, t);
    g.gain.setValueAtTime(gain, t + Math.max(0.01, hold - 0.08));
    g.gain.linearRampToValueAtTime(0.0001, t + hold);
    let node = src;
    if (kind === 'upright' || kind === 'pizz') {   // 胴の、ふくよかさ
      const fl = ctx.createBiquadFilter();
      fl.type = 'lowpass';
      fl.frequency.value = kind === 'upright' ? 900 : 2600;
      src.connect(fl);
      node = fl;
    }
    node.connect(g).connect(out);
    src.start(t);
    src.stop(t + hold + 0.02);
    if (kind === 'upright') this.osc(out, { type: 'sine', f: NOTE(midi), t, dur: 0.5, gain: gain * 0.45, attack: 0.01, release: 0.7 });   // 低い芯
  }

  /** FM の鈴（チェレスタ・オルゴール）：変調が速く消えて、きらっと鳴ってから澄んだ音に */
  fmBell(out, f, t, gain, { ratio, index, idxSec, decay, partial }) {
    const ctx = this.audio.ctx;
    const car = ctx.createOscillator();
    car.frequency.value = f;
    const mod = ctx.createOscillator();
    mod.frequency.value = f * ratio;
    const mg = this.silentGain(ctx);
    mg.gain.setValueAtTime(f * index, t);
    mg.gain.exponentialRampToValueAtTime(Math.max(0.01, f * 0.04), t + idxSec);
    mod.connect(mg).connect(car.frequency);
    const g = this.silentGain(ctx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    car.connect(g).connect(out);
    car.start(t); mod.start(t);
    car.stop(t + decay + 0.05); mod.stop(t + decay + 0.05);
    if (partial > 0) this.osc(out, { type: 'sine', f: f * 2, t, dur: 0.5, gain: gain * partial, attack: 0.003, release: decay * 0.35 });
  }

  /** ビブラフォン：やわらかい鍵盤と、ゆれる音量（トレモロ） */
  vibes(out, f, t, dur, gain) {
    const ctx = this.audio.ctx;
    const g = this.silentGain(ctx);
    const hold = Math.max(1.2, Math.min(2.6, dur + 0.8));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + hold);
    const trem = ctx.createGain();
    trem.gain.value = 0.75;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.2;
    const lg = this.silentGain(ctx);
    lg.gain.value = 0.25;
    lfo.connect(lg).connect(trem.gain);
    g.connect(trem).connect(out);
    for (const [mul, amp] of [[1, 1], [4, 0.12], [10, 0.03]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f * mul;
      const pg = this.silentGain(ctx);
      pg.gain.setValueAtTime(amp, t);
      if (mul > 1) pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(pg).connect(g);
      o.start(t);
      o.stop(t + hold + 0.05);
    }
    lfo.start(t);
    lfo.stop(t + hold + 0.05);
  }

  /** エレピ（FM。たたいた瞬間のきらめきと、まるい余韻） */
  epiano(out, f, t, dur, gain) {
    const ctx = this.audio.ctx;
    const hold = Math.max(0.6, Math.min(2.2, dur + 0.5));
    const car = ctx.createOscillator();
    car.frequency.value = f;
    const mod = ctx.createOscillator();
    mod.frequency.value = f;
    const mg = this.silentGain(ctx);
    mg.gain.setValueAtTime(f * 1.4, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.15, t + 0.7);
    mod.connect(mg).connect(car.frequency);
    const g = this.silentGain(ctx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(gain * 0.35, t + Math.min(hold, 0.9));
    g.gain.exponentialRampToValueAtTime(0.0001, t + hold);
    car.connect(g).connect(out);
    car.start(t); mod.start(t);
    car.stop(t + hold + 0.05); mod.stop(t + hold + 0.05);
    this.osc(out, { type: 'sine', f: f * 7, t, dur: 0.06, gain: gain * 0.08, attack: 0.002, release: 0.08 });   // 鍵の、こつっ
  }

  /** グラスハーモニカ：ふわっと立ち上がる、澄んだ、少し震える音 */
  glass(out, f, t, dur, gain) {
    this.osc(out, { type: 'sine', f, t, dur, gain, attack: 0.07, rel: 0.6, vib: { hz: 4.6, cents: 9, delay: 0.3 } });
    this.osc(out, { type: 'sine', f: f * 2.01, t, dur, gain: gain * 0.18, attack: 0.1, rel: 0.4 });
    this.osc(out, { type: 'triangle', f: f * 3, t, dur: Math.min(dur, 0.3), gain: gain * 0.05, attack: 0.02, rel: 0.2 });
  }

  /** フルート：息の音と、遅れてかかるビブラート */
  flute(out, f, t, dur, gain) {
    this.osc(out, { type: 'sine', f, t, dur, gain, attack: 0.06, rel: 0.12, vib: { hz: 5.2, cents: 9, delay: 0.28 } });
    this.osc(out, { type: 'triangle', f: f * 2, t, dur, gain: gain * 0.1, attack: 0.08, rel: 0.1 });
    this.noise(out, t, Math.min(dur, 0.12), gain * 0.3, f * 2, 'bandpass', 2);   // 吹きはじめの息
    this.noise(out, t, dur, gain * 0.06, f * 3, 'bandpass', 4, 0.08);   // のびる息
  }

  /** 弓でひく弦（バイオリン・チェロ・弦の合奏） */
  bowed(out, f, t, dur, gain, { cutoff, attack, vib, ens = false }) {
    const det = ens ? [-10, 0, 10] : [-5, 5];
    for (const d of det) this.osc(out, { type: 'sawtooth', f, t, dur, gain: gain / det.length * 1.6, attack, rel: 0.25, detune: d, vib: { hz: 5.4 + d * 0.02, cents: vib, delay: 0.2 }, filter: { f: Math.min(cutoff, f * 6), q: 0.6 } });
    if (!ens) this.noise(out, t, Math.min(dur, 0.15), gain * 0.12, 2500, 'bandpass', 1.5);   // 弓の、かすれ
  }

  /** サックス：開いていくフィルタ（息が強まる）と、少しのうなり */
  sax(out, f, t, dur, gain) {
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5;
    const lg = this.silentGain(ctx);
    lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(13, t + 0.3);
    lfo.connect(lg).connect(o.detune);
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.Q.value = 2.2;
    fl.frequency.setValueAtTime(f * 1.5, t);
    fl.frequency.linearRampToValueAtTime(Math.min(4200, f * 5), t + 0.08);
    fl.frequency.linearRampToValueAtTime(Math.min(3000, f * 3.5), t + Math.max(0.1, dur));
    const form = ctx.createBiquadFilter();
    form.type = 'peaking';
    form.frequency.value = 1400;
    form.Q.value = 1.4;
    form.gain.value = 6;
    const g = this.silentGain(ctx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.04);
    g.gain.setValueAtTime(gain * 0.9, t + Math.max(0.05, dur - 0.05));
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.1);
    o.connect(fl).connect(form).connect(g).connect(out);
    o.start(t); lfo.start(t);
    o.stop(t + dur + 0.15); lfo.stop(t + dur + 0.15);
    this.noise(out, t, Math.min(dur, 0.1), gain * 0.2, 1800, 'bandpass', 1.2);
  }

  /** パッドの 1 音 */
  padVoice(inst, out, f, t, dur, gain) {
    const ctx = this.audio.ctx;
    const g = this.silentGain(ctx);
    const atk = Math.min(dur * 0.4, inst === 'organ' ? 0.08 : 0.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + atk);
    g.gain.setValueAtTime(gain, t + dur * 0.8);
    g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.4);
    const end = t + dur + 0.45;
    const oscs = [];
    const add = (type, mul, det, amp = 1) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mul;
      o.detune.value = det;
      const og = ctx.createGain();
      og.gain.value = amp;
      oscs.push(o);
      return o.connect(og);
    };
    if (inst === 'choir') {
      // 「あー」の声：3 つの共鳴（フォルマント）
      const sum = ctx.createGain();
      for (const det of [-8, 8]) add('sawtooth', 1, det).connect(sum);
      for (const [ff, q, a] of [[750, 6, 1], [1150, 7, 0.6], [2600, 9, 0.25]]) {
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = ff;
        bp.Q.value = q;
        const bg = ctx.createGain();
        bg.gain.value = a * 2.2;
        sum.connect(bp).connect(bg).connect(g);
      }
    } else if (inst === 'organ') {
      for (const [mul, amp] of [[1, 0.6], [2, 0.4], [3, 0.22], [4, 0.14], [0.5, 0.3]]) add('sine', mul, 0, amp).connect(g);
    } else if (inst === 'strings') {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, t);
      lp.frequency.linearRampToValueAtTime(2000, t + dur * 0.5);
      lp.frequency.linearRampToValueAtTime(1200, t + dur);
      lp.connect(g);
      for (const det of [-11, 0, 11]) add('sawtooth', 1, det, 0.5).connect(lp);
    } else {   // warm
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1300;
      lp.connect(g);
      for (const det of [-7, 7]) add('triangle', 1, det).connect(lp);
      add('sine', 0.5, 0, 0.4).connect(lp);
    }
    g.connect(out);
    for (const o of oscs) { o.start(t); o.stop(end); }
  }

  /** 低音 */
  bassNote(inst, out, midi, t, dur, gain) {
    if (inst === 'upright' || inst === 'pizz') return this.pluck(inst, out, midi, t, dur, gain * 1.3);
    const f = NOTE(midi);
    if (inst === 'synth') {   // 刻む低音（拘束中・限界）：のこぎり波をこもらせて
      this.osc(out, { type: 'sawtooth', f, t, dur: Math.max(0.12, dur * 0.9), gain: gain * 0.7, attack: 0.008, rel: 0.06, filter: { f: 380, q: 2 } });
      this.osc(out, { type: 'sine', f, t, dur: Math.max(0.12, dur * 0.9), gain: gain * 0.6, attack: 0.008, rel: 0.06 });
      return;
    }
    if (inst === 'organ') {
      this.osc(out, { type: 'sine', f, t, dur, gain, attack: 0.05, rel: 0.3 });
      this.osc(out, { type: 'sine', f: f * 2, t, dur, gain: gain * 0.35, attack: 0.05, rel: 0.3 });
      return;
    }
    // round：まるい低音（倍音を少し足して、小さなスピーカーでも聞こえるように）
    const ctx = this.audio.ctx;
    const g = this.silentGain(ctx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(gain * 0.55, t + Math.min(0.4, dur));
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.25, dur) + 0.1);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    lp.connect(g).connect(out);
    for (const [type, mul, amp] of [['sine', 1, 1], ['triangle', 2, 0.22]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f * mul;
      const og = ctx.createGain();
      og.gain.value = amp;
      o.connect(og).connect(lp);
      o.start(t);
      o.stop(t + Math.max(0.25, dur) + 0.15);
    }
  }

  /** 低くうなる音（危険度の層） */
  drone(out, f, t, dur, gain, cutoff) {
    for (const d of [-7, 7]) this.osc(out, { type: 'sawtooth', f, t, dur, gain: gain / 2, attack: dur * 0.3, rel: dur * 0.2, detune: d, filter: { f: cutoff } });
  }

  /** 短い雑音（息・打楽器）。sus：のばす（息の音を音の長さだけ） */
  noise(out, t, dur, gain, f, type = 'bandpass', q = 1, sus = 0) {
    const ctx = this.audio.ctx;
    if (!this.audio.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.audio.noiseBuffer;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = Math.min(16000, f);
    filt.Q.value = q;
    const g = this.silentGain(ctx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + (sus ? sus : 0.004));
    if (sus) {
      g.gain.setValueAtTime(gain, t + Math.max(sus, dur - 0.05));
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
    } else g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(out);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.08);
  }

  // ---- 打楽器 ----
  kick(out, t, gain, soft) {
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    const g = this.silentGain(ctx);
    o.frequency.setValueAtTime(soft ? 95 : 120, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (soft ? 0.32 : 0.26));
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.36);
    if (!soft) this.noise(out, t, 0.02, gain * 0.25, 3000, 'highpass');
  }

  hat(out, t, gain, kind = 'closed') {
    if (kind === 'shaker') return this.noise(out, t, 0.08, gain, 6500, 'bandpass', 1.4, 0.025);
    if (kind === 'pedal') return this.noise(out, t, 0.05, gain, 8000, 'highpass', 0.7);
    return this.noise(out, t, 0.045, gain, 9000, 'highpass', 0.7);
  }

  ride(out, t, gain) {
    this.noise(out, t, 0.5, gain, 7000, 'bandpass', 2.5);
    for (const [m, a] of [[1, 1], [1.48, 0.6], [2.31, 0.4]]) this.osc(out, { type: 'sine', f: 3100 * m, t, dur: 0.4, gain: gain * 0.12 * a, attack: 0.002, release: 0.6 });
  }

  brush(out, t, gain) {
    this.noise(out, t, 0.22, gain, 3500, 'bandpass', 0.8, 0.03);
  }

  rim(out, t, gain) {
    this.osc(out, { type: 'triangle', f: 1700, t, dur: 0.03, gain, attack: 0.001, release: 0.05 });
    this.noise(out, t, 0.03, gain * 0.5, 2500, 'bandpass', 3);
  }

  snap(out, t, gain) {
    this.noise(out, t, 0.05, gain, 2200, 'bandpass', 3);
    this.osc(out, { type: 'sine', f: 1800, t, dur: 0.03, gain: gain * 0.3, attack: 0.002, release: 0.04 });
  }

  tamb(out, t, gain) {
    this.noise(out, t, 0.16, gain, 9500, 'bandpass', 3);
    for (const d of [0, 0.012, 0.025]) this.osc(out, { type: 'sine', f: 5200 + d * 20000, t: t + d, dur: 0.1, gain: gain * 0.1, attack: 0.001, release: 0.12 });
  }

  triangle(out, t, gain) {
    for (const [m, a] of [[1, 1], [2.76, 0.5], [5.4, 0.25]]) this.osc(out, { type: 'sine', f: 2400 * m, t, dur: 1.2, gain: gain * a, attack: 0.002, release: 1.6 });
  }

  timpani(out, t, gain, midi) {
    const ctx = this.audio.ctx;
    const f = NOTE(midi);
    const o = ctx.createOscillator();
    const g = this.silentGain(ctx);
    o.frequency.setValueAtTime(f * 1.06, t);
    o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 1.5);
    this.osc(out, { type: 'sine', f: f * 1.5, t, dur: 0.6, gain: gain * 0.25, attack: 0.01, release: 0.7 });
    this.noise(out, t, 0.06, gain * 0.3, 400, 'lowpass');
  }

  // 遠い鐘（城）
  toll(out, t, gain) {
    for (const [f, a, d] of [[196, 1, 4], [392, 0.5, 3], [466, 0.35, 2.4], [587, 0.25, 2], [880, 0.15, 1.2]]) this.osc(out, { type: 'sine', f, t, dur: d, gain: gain * a, attack: 0.004, release: d });
  }

  tom(out, t, gain) {
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    const g = this.silentGain(ctx);
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(105, t + 0.25);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.36);
    this.noise(out, t, 0.04, gain * 0.3, 900, 'lowpass');
  }

  // 水滴（地下迷宮）
  drip(out, t, gain) {
    const ctx = this.audio.ctx;
    const o = ctx.createOscillator();
    const g = this.silentGain(ctx);
    o.type = 'sine';
    o.frequency.setValueAtTime(800 + Math.random() * 300, t);
    o.frequency.exponentialRampToValueAtTime(1900 + Math.random() * 500, t + 0.04);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.22);
  }

  // 鼓動（ドクン）
  thump(out, t, gain) {
    const ctx = this.audio.ctx;
    const osc = ctx.createOscillator();
    const g = this.silentGain(ctx);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(80, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.16);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  bell(out, f, t, gain) {
    this.fmBell(out, f, t, gain, { ratio: 2.76, index: 0.6, idxSec: 0.2, decay: 0.9, partial: 0 });
  }

  // 吐息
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
    const g = this.silentGain(ctx);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.022, t + dur * 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(out);
    src.start(t);
    src.stop(t + dur + 0.05);
  }
}
