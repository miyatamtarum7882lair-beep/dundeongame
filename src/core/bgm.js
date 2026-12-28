// File: src/core/bgm.js
// BGM（2026-12-28：全部の曲を、マップごとに 1 から作り直し）。public/assets/bgm/<曲ID>.(ogg|mp3|wav) があればそれをループ再生し、無ければ合成の曲を鳴らす。
//   曲ID：title（タイトル）／explore（探索）／bound（拘束中）／limit（限界）／boss（ボスの階）。<曲ID>_<ステージID>_<マップID>（無ければ <曲ID>_<ステージID>）。
//   拠点は explore / bound（ステージ名なし）。曲の切り替えはクロスフェード。音量は AudioEngine の bgmBus（設定の BGM 音量）に従う。
//
//   楽譜 data/bgm/*.js → 編曲 core/bgm/arrange.js（16 分ごとの音の並び）→ ここが、先の分を予約して鳴らす
//     楽器 core/bgm/instruments.js・打楽器 percussion.js。曲の始めに書き出しておき（noteBank.js）、録音のように部品 2 つで鳴らす。間に合わなかった音だけ、その場で組み立てる
//     役ごとに左右に置き、曲の部屋の響き（ROOMS）へ送る。旋律には、左右に行き来するこだま
//   同じマップの探索 ⇄ 拘束中は、同じ和音の所から続ける（前は、拘束されるたびに頭から鳴り直していた）
//   mood（堕ち度 0〜1）が深いほど、声と吐息が重なり、探索中にも鼓動が混じる
import { BGM_SONGS } from '../data/bgmSongs.js';
import { BGM_TRIM } from '../data/bgm/trim.js';
import { stepInPlan, parseMelody } from './bgmTheory.js';
import { hasAudioFile } from './audioFiles.js';
import { resolveSong as songOf, compile, scoreOf } from './bgm/arrange.js';
import { INST, Kit, NOTE } from './bgm/instruments.js';
import { PERC } from './bgm/percussion.js';
import { NoteBank, buildNote } from './bgm/noteBank.js';

export { BGM_SONGS, parseMelody, compile };
export const resolveSong = (stage, mode, map = null, boss = false) => songOf(stage, mode, map, boss);

const db = (v) => Math.pow(10, v / 20);
/** 曲の大きさの直し（デシベル）。測っていない場面は、同じマップの探索の曲のものを借りる */
const trimOf = (key) => BGM_TRIM[key] ?? BGM_TRIM[key.replace(/:\w+$/, ':explore')] ?? {};
// 役ごとの左右と、響きへ送る量・人の手のゆらぎ（秒）
const ROLE = {
  lead: { pan: 0.06, rev: 1, late: 0.005 }, double: { pan: -0.18, rev: 1.1, late: 0.008 }, counter: { pan: -0.32, rev: 1, late: 0.008 }, pad: { pan: 0, rev: 0.9, late: 0 }, arp: { pan: -0.34, rev: 0.9, late: 0.005 }, arp2: { pan: 0.34, rev: 0.9, late: 0.005 },
  comp: { pan: 0.22, rev: 0.7, late: 0.004 }, bass: { pan: 0, rev: 0.1, late: 0.002 }, drums: { pan: 0, rev: 0.35, late: 0.001 }, sigh: { pan: 0.28, rev: 1.3, late: 0 }
};
/** 部屋の響き：sec 長さ・pre はじめの間（秒）・hi はじめの明るさ・lo おわりの明るさ・curve 消え方・early 近い壁の返り [秒, 大きさ] */
const ROOMS = {
  dry: { sec: 0.35, pre: 0.004, hi: 0.5, lo: 0.2, curve: 4, early: [[0.011, 0.4], [0.019, 0.3]] },
  room: { sec: 0.9, pre: 0.008, hi: 0.6, lo: 0.2, curve: 3.4, early: [[0.013, 0.5], [0.021, 0.4], [0.034, 0.25]] },
  chamber: { sec: 1.6, pre: 0.014, hi: 0.62, lo: 0.18, curve: 3.2, early: [[0.018, 0.4], [0.031, 0.35], [0.047, 0.2]] },
  hall: { sec: 2.5, pre: 0.022, hi: 0.6, lo: 0.14, curve: 3.1, early: [[0.027, 0.3], [0.043, 0.26], [0.066, 0.18]] },
  cathedral: { sec: 4, pre: 0.035, hi: 0.52, lo: 0.1, curve: 2.8, early: [[0.041, 0.2], [0.073, 0.18]] },
  cave: { sec: 3, pre: 0.028, hi: 0.36, lo: 0.07, curve: 2.6, early: [[0.05, 0.4], [0.094, 0.3], [0.151, 0.22]] },
  open: { sec: 1.2, pre: 0.02, hi: 0.5, lo: 0.12, curve: 4.4, early: [[0.09, 0.2], [0.17, 0.12]] }
};
const LIVE = 0.2;   // その場で組み立てる音の大きさ（まだ 1 度も書き出していない楽器。書き出した音は、noteBank がそろえる）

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
    this.map = null;           // いまのマップ（曲。2026-12-28）
    this.boss = false;         // ボスの階（ボスの曲があるステージだけ）
    this.limit = false;        // 限界（combat.limitOn）：曲が限界の曲になる
    this.title = false;        // タイトル画面（2026-12-15：タイトルの曲）
    this.bank = new NoteBank({ audio, cfg: this.cfg });
    this.rooms = new Map();    // 部屋の響き（名前 → { input }）
    this.bus = null;           // 全部の曲の通り道（まとめるコンプ）
    this.place = null;         // さっきまで鳴っていた曲の場所 { family, bar, at }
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
    this.map = null;
    this.boss = false;
    this.wait = Boolean(this.stage);   // 階ができる（setFloor）までは、前の曲のまま（ステージの代表の曲が、一瞬だけ鳴らないように）
    if (!this.wait) this.sync();
  }

  /** 階に着いた（2026-12-28）：マップの曲・ボスの階ならボスの曲 */
  setFloor({ map = null, boss = false } = {}) {
    this.map = map;
    this.boss = Boolean(boss);
    this.wait = false;
    this.sync();
  }

  // ボスの階か（探索中の曲が、ボスの曲になる）
  setBoss(on) {
    this.boss = Boolean(on);
    this.wait = false;
    this.sync();
  }

  /** いま鳴らす曲の種類（title / explore / bound / limit / boss） */
  mode(id = this.want) {
    if (this.title && id) return 'title';
    if (this.limit && id) return 'limit';   // 限界：探索中でも拘束中でも、限界の曲
    if (id === 'explore' && this.bossSong()) return 'boss';
    return id;
  }

  bossSong() { return this.boss && Boolean(BGM_SONGS[this.stage]?.boss); }

  /** 曲のあるマップの名前（無いマップは、ステージの代表の曲） */
  mapId() { return scoreOf(this.stage ?? 'base', this.map, this.bossSong()).id; }

  // 実際に鳴らす曲ID（ステージ・マップごと）
  trackId(id = this.want) {
    if (!id) return null;
    const m = this.mode(id);
    if (m === 'title') return 'title';
    if (!this.stage) return m;
    return m === 'boss' ? `boss_${this.stage}` : `${m}_${this.stage}_${this.mapId()}`;
  }

  /** いまの曲（楽譜と設計図） */
  songNow() { return songOf(this.stage ?? 'base', this.mode() ?? 'explore', this.map, this.bossSong()); }

  /** いまの曲の主音 { pc, maj }（技のふしを、曲と同じ調で鳴らす。ui/gameAudio.js） */
  tonic() { return this.songNow().tonic; }

  /** いまの曲の設計図（状況で重ねる音が、和音を使う） */
  song() { return this.songNow().plan; }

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
    if (this.wait && this.want && !this.title && this.current) return;   // 階ができるまで、待つ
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
    gain.connect(this.ensureBus(ctx));
    const entry = { id, gain, level: 1 };
    const buffer = this.buffers.get(id);
    if (buffer) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(gain);
      src.start();
      entry.source = src;
      this.fadeIn(entry, ctx.currentTime);
    } else {
      const song = this.songNow();
      const sps = 60 / song.bpm / 4;   // 16 分音符 1 つの秒
      const per = song.plan.perBar;
      entry.family = this.familyOf();
      entry.trim = trimOf(song.key);
      entry.level = db(entry.trim.all ?? 0);
      // 同じマップの、別の場面から：同じ和音の所（4 小節の区切り）から
      let step = 0;
      const P = this.place;
      if (P && P.family === entry.family && ctx.currentTime - P.at < (this.cfg.resumeSec ?? 90)) {
        const body = song.plan.bars.length - song.plan.introBars;
        step = (song.plan.introBars + ((P.bar - (P.bar % 4)) % body)) * per;
      }
      const ev = compile(song);
      entry.ch = this.makeChannels(ctx, entry, song, sps);
      entry.synth = { song, plan: song.plan, ev, mode: this.mode(), sps, step, nextStep: ctx.currentTime + 0.1, since: ctx.currentTime, waiting: this.bank.on };
      this.askNotes(entry);
      if (!entry.synth.waiting) this.fadeIn(entry, ctx.currentTime);
      this.ensureTimer();
    }
    this.current = entry;
  }

  familyOf() { return this.title ? 'title' : `${this.stage ?? 'base'}:${this.mapId()}`; }

  fadeIn(entry, t) {
    entry.gain.gain.cancelScheduledValues?.(t);
    entry.gain.gain.setValueAtTime(0.0001, t);
    entry.gain.gain.linearRampToValueAtTime(entry.level, t + this.cfg.fadeSec);
  }

  /** この曲に出てくる音を、いま鳴らす所から順に、書き出してもらう */
  askNotes(entry) {
    const { ev, plan, sps, step } = entry.synth;
    const n = plan.loopSteps;
    const first = (j) => (j.at >= step ? j.at - step : j.at + n - step);
    this.bank.ask([...ev.jobs].sort((a, b) => first(a) - first(b)).map((j) => ({ key: j.key, inst: j.inst, midi: j.midi, dur: j.len * sps })));
    const need = plan.perBar * 2;
    entry.synth.need = ev.jobs.filter((j) => first(j) < need).map((j) => j.key);
  }

  /** 全部の曲の通り道：音の山をならして、まとめる */
  ensureBus(ctx) {
    if (this.bus?.ctx === ctx) return this.bus.node;
    const node = ctx.createGain();
    if (ctx.createDynamicsCompressor) {
      const c = ctx.createDynamicsCompressor();
      const G = this.cfg.glue ?? {};
      c.threshold.value = G.threshold ?? -22;
      c.ratio.value = G.ratio ?? 2.2;
      c.knee.value = 18;
      c.attack.value = 0.02;
      c.release.value = 0.28;
      node.connect(c).connect(this.audio.bgmBus);
    } else node.connect(this.audio.bgmBus);
    this.bus = { ctx, node };
    this.rooms.clear();
    return node;
  }

  /** 部屋の響き。曲が使っているあいだだけ、つないでおく */
  roomOf(ctx, name) {
    const R = ROOMS[name] ?? ROOMS.hall;
    let r = this.rooms.get(name);
    if (!r) {
      const input = ctx.createGain(), out = ctx.createGain();
      if (ctx.createConvolver && ctx.createBuffer) {
        const conv = ctx.createConvolver(), sr = ctx.sampleRate ?? 44100, len = Math.floor(sr * R.sec);
        const ir = ctx.createBuffer(2, len, sr);
        for (let c = 0; c < 2; c++) {
          const d = ir.getChannelData(c), from = Math.floor(sr * R.pre), up = sr * 0.02;
          let lp = 0;
          for (let i = from; i < len; i++) {
            const u = (i - from) / (len - from);
            lp += (Math.random() * 2 - 1 - lp) * (R.hi + (R.lo - R.hi) * Math.sqrt(u));   // 後ろほど、こもる
            d[i] = lp * Math.pow(1 - u, R.curve) * Math.min(1, (i - from) / up);
          }
          for (const [s, a] of R.early) { const i = Math.floor(sr * (s + c * 0.0037)); if (i < len) d[i] += a * (c ? 0.9 : 1); }
        }
        conv.buffer = ir;
        input.connect(conv).connect(out);
      } else input.connect(out);
      r = { input, out, users: 0 };
      this.rooms.set(name, r);
    }
    if (r.users === 0) r.out.connect(this.bus.node);
    r.users += 1;
    return r;
  }

  /** 役ごとの通り道：音量 → 左右 → 曲の音量。響きへも送る。旋律とため息には、左右に行き来するこだま */
  makeChannels(ctx, entry, song, sps) {
    const room = this.roomOf(ctx, song.room ?? 'hall');
    entry.room = room;
    entry.nodes = [];
    const ch = {};
    // 響きへは、曲ごとの栓を通す（消えていく曲の響きも、いっしょに小さく）
    const wet = ctx.createGain();
    wet.gain.value = song.wet ?? 0.3;
    const verb = ctx.createGain();
    verb.gain.value = 0;
    entry.verb = verb;
    wet.connect(verb).connect(room.input);
    entry.nodes.push(wet, verb);
    // 弾み（house の「ンッ」）：拍の頭で、下じきと刻みをくぼませる
    const duck = ctx.createGain();
    duck.connect(entry.gain);
    entry.duck = duck;
    entry.nodes.push(duck);
    const lane = (role, pan, R, to, k = role) => {
      const g = ctx.createGain();
      g.gain.value = db(entry.trim[k] ?? 0);   // 役ごとの大きさを、どの曲も同じつり合いに（data/bgm/trim.js。tools/bgm-render.mjs --fix で測って書く）
      let node = g;
      if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; entry.nodes.push(p); }
      node.connect(to);
      if (R.rev) { const send = ctx.createGain(); send.gain.value = R.rev; node.connect(send).connect(wet); entry.nodes.push(send); }
      entry.nodes.push(g);
      ch[role] = g;
      return g;
    };
    for (const role of Object.keys(ROLE)) lane(role, ROLE[role].pan, ROLE[role], song.pump && ['pad', 'arp', 'arp2', 'comp'].includes(role) ? duck : entry.gain, role === 'arp2' ? 'arp' : role);
    ch.lane = (p) => { const q = Math.round((p ?? 0) * 4) / 4, key = `d${q}`; return q ? ch[key] ?? lane(key, q, ROLE.drums, entry.gain, 'drums') : ch.drums; };   // 打楽器は、1 つずつ場所がある
    const echo = song.echo ?? 0.16;
    if (echo && ctx.createDelay) {
      const T = Math.min(1.9, sps * (song.echoAt ?? (song.plan.meter === 3 ? 4 : 3)));
      const a = ctx.createDelay(2), b = ctx.createDelay(2), fb = ctx.createGain(), w = ctx.createGain(), lp = ctx.createBiquadFilter();
      a.delayTime.value = T; b.delayTime.value = T;
      fb.gain.value = Math.min(0.5, 0.2 + echo * 0.5);
      w.gain.value = echo;
      lp.type = 'lowpass';
      lp.frequency.value = 3200;
      const side = (p) => { if (!ctx.createStereoPanner) return w; const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(w); entry.nodes.push(n); return n; };
      ch.lead.connect(lp);
      ch.sigh.connect(lp);
      lp.connect(a);
      a.connect(side(-0.6));
      a.connect(b);
      b.connect(side(0.6));
      b.connect(fb).connect(a);
      w.connect(entry.gain);
      w.connect(wet);
      entry.nodes.push(a, b, fb, w, lp);
    }
    return ch;
  }

  fadeOutCurrent() {
    const cur = this.current;
    if (!cur) return;
    const ctx = this.audio.ctx;
    const t = ctx.currentTime;
    const S = cur.synth;
    if (S && cur.family) this.place = { family: cur.family, bar: Math.max(0, Math.floor(stepInPlan(S.plan, S.step) / S.plan.perBar) - S.plan.introBars), at: t };
    const sec = this.cfg.fadeSec;
    for (const g of [cur.gain, cur.verb]) {
      if (!g) continue;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0.0001, t + sec);
    }
    cur.stopping = true;
    this.fading.push(cur);
    window.setTimeout(() => {
      try { cur.source?.stop(); } catch { /* 停止済み */ }
      cur.gain.disconnect();
      for (const n of cur.nodes ?? []) n.disconnect();
      if (cur.room && --cur.room.users === 0) window.setTimeout(() => { if (cur.room.users === 0) cur.room.out.disconnect(); }, 3000);
      this.fading = this.fading.filter((f) => f !== cur);
    }, (sec + 3) * 1000);
    this.current = null;
  }

  async load(id) {
    if (this.loading.has(id)) return;
    this.loading.add(id);
    let buffer = null;
    const names = [id, id.split('_').slice(0, 2).join('_')];   // マップの曲が無ければ、ステージの曲
    for (const name of new Set(names)) {
      for (const ext of this.B.audio.fileExts) {
        if (buffer || !hasAudioFile('bgm', `${name}.${ext}`)) continue;
        try {
          const res = await fetch(`assets/bgm/${name}.${ext}`);
          if (!res.ok || (res.headers.get('content-type') ?? '').includes('text/html')) continue;
          buffer = await this.audio.ctx.decodeAudioData(await res.arrayBuffer());
        } catch {
          // 次の拡張子へ
        }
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
      if (s.waiting) {   // はじめの 2 小節の音がそろうまで待つ（長くても waitSec）
        if (entry.stopping) continue;
        if (ctx.currentTime - s.since < (this.cfg.waitSec ?? 1.2) && !s.need.every((k) => this.bank.get(k))) continue;
        s.waiting = false;
        s.nextStep = ctx.currentTime + 0.08;
        this.fadeIn(entry, ctx.currentTime);
      }
      if (entry.verb && !entry.verbOn) { entry.verbOn = true; if (!entry.stopping) { entry.verb.gain.setValueAtTime(0.0001, ctx.currentTime); entry.verb.gain.linearRampToValueAtTime(entry.level, ctx.currentTime + this.cfg.fadeSec); } }
      if (entry.stopping && s.nextStep > ctx.currentTime + this.cfg.fadeSec) continue;
      // 間に合わなかった分（画面の処理が長く止まった・タブが隠れていた）は、鳴らさずに飛ばす。拍は、ずらさない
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
    this.readyBound();
  }

  /** 探索中：拘束されたときの曲の音も、手のあいたときに書き出しておく（切り替わりで、待たせない） */
  readyBound() {
    const cur = this.current;
    if (!cur?.synth || cur.readied || !this.bank.on || this.bank.busy || cur.synth.mode === 'bound' || cur.synth.mode === 'limit' || this.title) return;
    if (this.audio.ctx.currentTime - cur.synth.since < 6) return;
    cur.readied = true;
    const song = songOf(this.stage ?? 'base', 'bound', this.map, this.bossSong());
    const sps = 60 / song.bpm / 4;
    this.bank.ask(compile(song).jobs.map((j) => ({ key: j.key, inst: j.inst, midi: j.midi, dur: j.len * sps })), false);
  }

  /** 16 分音符 1 つ分の音を予約する */
  playStep(entry, step, t0, sps) {
    const { song, plan, ev } = entry.synth;
    const s = stepInPlan(plan, step);
    const inBar = s % plan.perBar;
    const swing = song.swing && inBar % 4 === 2 ? sps * 2 * song.swing : 0;   // スウィング：裏の 8 分を遅らせる
    for (const e of ev.steps[s]) {
      if (e.deep > this.mood) continue;
      const R = ROLE[e.role] ?? ROLE.drums;
      const t = t0 + swing + e.dt + Math.random() * R.late * 2;
      const out = e.perc ? entry.ch.lane(PERC[e.inst]?.pan) : entry.ch[e.role];
      this.playNote(out, e, t, e.len * sps, e.g * (0.93 + Math.random() * 0.14));
      if (song.pump && e.inst === 'house') {
        const g = entry.duck.gain;
        g.setValueAtTime(1 - song.pump, t);
        g.linearRampToValueAtTime(1, t + sps * 3.2);
      }
    }
    // 状況で重ねる音も、曲の拍に合わせて
    if (inBar % 4 === 0 && entry === this.current && this.layerActive()) {
      const bar = plan.bars[Math.floor(s / plan.perBar)];
      this.playLayerBeat(Math.floor(s / 4), t0, sps * 4, bar.chords[0], inBar / 4, Math.floor(s / plan.perBar));
    }
  }

  /** 1 音：書き出してあれば、部品 2 つで。無ければ、その場で組み立てる */
  playNote(out, e, t, dur, g) {
    const ctx = this.audio.ctx;
    const amp = ctx.createGain();
    const b = this.bank.get(e.key);
    const damp = INST[e.inst]?.damp;
    if (b) {
      if (!b.k) return;
      const src = ctx.createBufferSource();
      src.buffer = b.buf;
      const v = g * b.k;
      amp.gain.value = 0;
      amp.gain.setValueAtTime(v, t);
      let sec = b.sec;
      if (damp && dur + 0.14 < sec) {
        amp.gain.setValueAtTime(v, t + dur);
        amp.gain.linearRampToValueAtTime(0.0001, t + dur + 0.12);
        sec = dur + 0.13;
      }
      src.connect(amp).connect(out);
      src.start(t, b.off, sec);
      return;
    }
    amp.gain.value = g * (this.bank.level.get(e.inst) ?? LIVE * (PERC[e.inst]?.lv ?? 1));
    amp.connect(out);
    buildNote(new Kit(ctx, amp, this.audio.noiseBuffer), e.inst, e.midi, t, dur);
  }

  // ---------------- 状況で重ねる音 ----------------

  scheduleLayers(ctx) {
    if (!this.layerActive() || this.current?.synth) { this.layerClock = null; return; }   // 合成の曲のときは、playStep が拍に合わせて鳴らす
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

  layerBus() {
    const ctx = this.audio.ctx;
    if (this.layerOut?.ctx !== ctx) {
      const node = ctx.createGain();
      node.gain.value = this.cfg.layerGain ?? 0.9;
      node.connect(this.ensureBus(ctx));
      this.layerOut = { ctx, node };
    }
    return this.layerOut.node;
  }

  /** 1 拍ぶん。chord：いまの和音・inBar：小節の何拍目・bar：何小節目 */
  playLayerBeat(beat, t, spb, chord = null, inBar = beat % 4, bar = Math.floor(beat / 4)) {
    const out = this.layerBus();
    const L = this.layers;
    chord ??= this.song().chords[bar % this.song().chords.length];
    const note = (inst, midi, at, dur, g) => this.playNote(out, { inst, midi, key: `L|${inst}|${midi}` }, at, dur, g);
    const hit = (inst, at, g) => this.playNote(out, { inst, midi: 0, key: `p|${inst}` }, at, 0.1, g * 0.45);
    // 拘束の人数（2〜4人）：高い鈴が甘く重なり、小節の頭に薄い声
    if (L.binders >= 2) {
      const k = Math.min(1, (L.binders - 1) / 3);
      const tone = chord.tones[(beat + bar) % chord.tones.length] + 24;
      note('celesta', tone, t, 0.5, 0.06 + 0.07 * k);
      if (L.binders >= 3) note('celesta', tone - 5, t + spb / 2, 0.5, 0.05 + 0.05 * k);
      if (inBar === 0) for (const n of chord.tones.slice(-2)) note('oo', n, t, spb * 3, 0.07 + 0.08 * k);
    }
    // こすり合わせの人数（3〜4人）：吐息と、瞬くような音
    if (L.group >= 3) {
      const k = Math.min(1, (L.group - 2) / 2);
      if (inBar === 2 && (L.group >= 4 || bar % 2 === 0)) hit('sigh', t, 0.9);
      if (Math.random() < 0.35 + 0.3 * k) note('glock', chord.tones[(beat * 3) % chord.tones.length] + 24, t + spb * 0.25, 0.4, 0.04 + 0.05 * k);
    }
    // 危険度：刻む小さな音・小節の頭に、低くこもった不協の弦・高いと、低い太鼓
    const from = this.cfg.threatFrom ?? 0.3;
    if (L.threat >= from) {
      const k = Math.min(1, (L.threat - from) / (1 - from));
      hit('shaker', t, 0.35 + 0.5 * k);
      hit('egg', t + spb / 2, 0.3 + 0.4 * k);
      if (inBar === 0) {
        const root = 36 + (chord.pc ?? chord.tones[0] % 12);
        note('arco', root, t, spb * 3, 0.16 + 0.2 * k);
        note('arco', root + 1, t, spb * 3, 0.06 + 0.12 * k);   // 半音ぶつけて、落ち着かない
      }
      if (k >= 0.55 && !L.stage5 && (inBar === 0 || (inBar === 2 && k >= 0.8))) hit('tomL', t, 0.4 + 0.5 * k);
    }
    // 永続段階 V：低い鼓動と、2 小節ごとに下降する鐘
    if (L.stage5) {
      if (inBar === 0 || inBar === 2) { hit('heart', t, 0.8); hit('heart', t + spb * 0.3, 0.55); }
      if (inBar === 0 && bar % 2 === 0) {
        const top = chord.tones[chord.tones.length - 1] + 12;
        [0, 3, 7].forEach((d, i) => note('celesta', top - d, t + i * spb * 0.5, 0.6, 0.08));
      }
    }
  }
}
export { NOTE };
