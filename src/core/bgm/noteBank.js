// File: src/core/bgm/noteBank.js
// BGM の音の作り置き（2026-12-28）。曲に出てくる音を、曲の始めに書き出しておき、録音のように部品 2 つ（源と音量）で鳴らす
//   前は、鳴らすたびに発振器を組み立てていた。1 音の部品を増やせず、音が細かった。戦闘の音と重なると、部品が多すぎて途切れもした（docs/bgm.md）
//   ・OfflineAudioContext（別のスレッド）で、先に出てくる音から、かたまり（batchSec 秒ぶん）ごとに並べて書き出す
//   ・書き出した音は、楽器ごとの大きさの差をそろえる（LEVEL）。低い音は少し大きく、高い音は少し小さく（耳の感じ方に合わせて）
//   ・覚えておくのは、いま鳴っている曲と、その前の何曲か（keepSec 秒まで）
//   間に合わなかった音は、鳴らす側（core/bgm.js）が、その場で組み立てる
import { INST, Kit, NOTE, soundSec } from './instruments.js';
import { PERC, timpani } from './percussion.js';

const GAP = 0.03;
const LEVEL = 0.14;   // そろえる大きさ（いちばん鳴っている 60 ミリ秒の RMS）

/** 音の札。len は 16 分の数（のばす楽器だけ、長さごとに別の音） */
export const noteKey = (inst, midi, len) => (inst === 'timpani' || INST[inst]?.ring ? `${inst}|${midi}` : `${inst}|${midi}|${len}`);

function secOf(inst, dur) {
  if (inst === 'timpani') return 1.55;
  return PERC[inst] ? PERC[inst].sec : soundSec(inst, dur);
}
/** 書き出す細かさ（1 秒の点の数。0 は、鳴らす側と同じ）。低音と下じきは粗くてよい。メモリと、書き出しの時間のため */
function rateOf(inst) {
  const I = INST[inst];
  return I ? I.sr ?? (I.bass ? 24000 : 32000) : 0;
}
/** 1 音を、台の上に組み立てる（書き出しでも、その場でも同じ） */
export function buildNote(k, inst, midi, t, dur) {
  if (inst === 'timpani') return timpani(k, NOTE(midi), t);
  if (PERC[inst]) return PERC[inst].play(k, t);
  return (INST[inst] ?? INST.warm).play(k, NOTE(midi), t, dur, midi);
}

/** いちばん鳴っている所の大きさ（60 ミリ秒ずつ） */
function loudest(chs, from, to, sr) {
  const w = Math.max(64, Math.floor(sr * 0.06));
  let best = 0;
  for (let i = from; i < to; i += w >> 1) {
    let s = 0;
    const e = Math.min(to, i + w);
    for (const d of chs) for (let j = i; j < e; j += 2) s += d[j] * d[j];
    best = Math.max(best, s / (((e - i) >> 1) * chs.length + 1));
  }
  return Math.sqrt(best);
}

export class NoteBank {
  constructor({ audio, cfg }) {
    this.audio = audio;
    this.cfg = cfg;
    this.level = new Map();  // 楽器 → そろえる倍率（作り置きが間に合わなかった音を、その場で鳴らすときの大きさに）
    this.map = new Map();    // 札 → { buf, off, sec, k }（曲ごとの札には、曲の速さも入る）
    this.queue = [];
    this.running = 0;        // いま書き出している、かたまりの数
    this.total = 0;
    this.hold = new Set();   // いま鳴っている曲の札（覚えすぎても、これは捨てない）
  }

  get busy() { return this.running > 0; }

  get on() { return Boolean(globalThis.window?.OfflineAudioContext) && this.cfg.bank !== false; }

  /** 曲に出てくる音を頼む。jobs：[{ key, inst, midi, dur }]（出てくる順）。now：いまから鳴らす曲（false は、手のあいたときの用意） */
  ask(jobs, now = true) {
    if (!this.on) return;
    if (now) this.hold = new Set(jobs.map((j) => j.key));
    const fresh = jobs.filter((j) => {
      const e = this.map.get(j.key);
      if (!e) return true;
      this.map.delete(j.key);   // 新しい順に並べなおす（古いものから捨てるため）
      this.map.set(j.key, e);
      return false;
    });
    this.queue = fresh;
    while (this.running < 2 && this.queue.length) void this.pump();   // 2 つずつ、並べて書き出す
  }

  get(key) { return this.map.get(key) ?? null; }

  async pump() {
    this.running += 1;
    try {
      while (this.queue.length) {
        const batch = this.take();
        try { await this.render(batch); } catch (err) {
          console.warn('bgm: 音の書き出しに失敗', err);
          this.queue = [];
        }
      }
    } finally { this.running -= 1; }
  }

  /** 同じ台（サンプルレート・チャンネル数）で書き出せる音を、batchSec 秒ぶん取り出す。はじめの音に合わせる */
  take() {
    const kind = (j) => `${rateOf(j.inst)}:${(INST[j.inst] ?? PERC[j.inst])?.ch ?? 1}`;
    const want = kind(this.queue[0]), out = [], rest = [];
    let sec = 0;
    for (const j of this.queue) {
      if (kind(j) === want && sec < (this.cfg.batchSec ?? 14) && !(this.map.has(j.key))) { out.push(j); sec += secOf(j.inst, j.dur) + GAP; } else if (!this.map.has(j.key)) rest.push(j);
    }
    this.queue = rest;
    return out;
  }

  async render(batch) {
    if (!batch.length) return;
    const full = this.audio.ctx.sampleRate ?? 44100;
    const sr = Math.min(full, rateOf(batch[0].inst) || full), ch = (INST[batch[0].inst] ?? PERC[batch[0].inst])?.ch ?? 1;
    let at = 0.01;
    const list = batch.map((j) => { const sec = secOf(j.inst, j.dur), o = { j, at, sec }; at += sec + GAP; return o; });
    const off = new window.OfflineAudioContext(ch, Math.ceil(at * sr), sr);
    const out = off.createGain();
    out.connect(off.destination);
    for (const o of list) buildNote(new Kit(off, out, this.audio.noiseBuffer), o.j.inst, o.j.midi, o.at, o.j.dur);
    const buf = await off.startRendering();
    const chs = Array.from({ length: ch }, (_, i) => buf.getChannelData(i));
    for (const o of list) {
      const a = Math.floor(o.at * sr), b = Math.min(buf.length, Math.floor((o.at + o.sec) * sr));
      const P = PERC[o.j.inst];
      const tilt = P || o.j.inst === 'timpani' ? 1 : Math.pow(NOTE(o.j.midi) / 440, -0.12);
      const rms = loudest(chs, a, b, sr), k = rms > 1e-5 ? (LEVEL / rms) * tilt * (P?.lv ?? 1) : 0;
      this.level.set(o.j.inst, k);
      if (this.map.has(o.j.key)) continue;
      // 1 音ずつ、切り分けて持つ（かたまりのまま持つと、中の 1 音でも残っているあいだ、全部がメモリに残る）
      const one = this.audio.ctx.createBuffer(ch, Math.max(1, b - a), sr);
      chs.forEach((d, i) => one.getChannelData(i).set(d.subarray(a, b)));
      this.map.set(o.j.key, { buf: one, off: 0, sec: (b - a) / sr, k });
      this.total += o.sec;
    }
    this.trim();
  }

  /** 覚えすぎたら、長く使っていない音から捨てる */
  trim() {
    const most = this.cfg.keepSec ?? 420;
    if (this.total <= most) return;
    for (const [key, e] of this.map) {
      if (this.total <= most) break;
      if (this.hold.has(key)) continue;
      this.map.delete(key);
      this.total -= e.sec;
    }
  }

  clear() { this.map.clear(); this.queue = []; this.total = 0; }
}
