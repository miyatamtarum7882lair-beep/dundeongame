// File: src/core/bgm/arrange.js
// BGM の編曲（2026-12-28）：楽譜（data/bgm/*.js）を、鳴らせる形（音の並び）にする
//   1. songOf：曲の札（ステージ・マップ・場面）→ 楽譜。拘束中・限界は、そのマップの曲の同じ和音から作る
//   2. compile：楽譜 → 16 分ごとの音の並び（events）。何の楽器で・どの高さで・どのくらい
//        部分ごとの厚さ（form の数字 1〜4）で、鳴らす役を増やしていく：
//          1 旋律・下じき・分散和音 ／ 2 ＋低音・刻み・太鼓 ／ 3 ＋対旋律・太鼓の飾り ／ 4 ＋旋律のハモり
//        対旋律は、和音の 3 度と 7 度をなめらかにつなぐ（書いてあれば、それを使う）
//        部分の最後の小節には、おかずと、ふくらむシンバル
import { BGM_SONGS } from '../../data/bgmSongs.js';
import { buildPlan, bassMidi } from '../bgmTheory.js';
import { INST } from './instruments.js';
import { noteKey } from './noteBank.js';
import { DRUMS, FILLS, ARPS, COMPS, BASSES } from './grooves.js';

/** 役ごとの大きさ（デシベル。曲の mix で足し引き） */
export const MIX = { lead: 0, counter: -8, double: -9, pad: -15, arp: -10, comp: -12, bass: -3.5, drums: 3, sigh: -9, heart: -2 };
const ROLES_AT = [
  ['pad', 'arp', 'drums'], ['lead', 'pad', 'arp', 'drums'], ['lead', 'pad', 'arp', 'comp', 'bass', 'drums'],
  ['lead', 'pad', 'arp', 'comp', 'bass', 'drums', 'counter'], ['lead', 'pad', 'arp', 'comp', 'bass', 'drums', 'counter', 'double']
];
const LEVEL_DB = [-2.5, -1.8, -0.8, 0, 0.8];
const VEL = { X: 1, x: 0.8, o: 0.52, ',': 0.28 };
const db = (v) => Math.pow(10, v / 20);

/** 曲の楽譜（なければ、ステージの代表の曲 → 拠点の曲） */
export function scoreOf(stage, map = null, boss = false) {
  const S = BGM_SONGS[stage] ?? BGM_SONGS.base;
  if (boss && S.boss) return { score: S.boss, theme: S.theme, id: 'boss' };
  const id = map && S.maps?.[map] ? map : S.main ?? Object.keys(S.maps)[0];
  return { score: S.maps[id], theme: S.theme, id };
}

/** 3 拍子か 4 拍子の、ステージの主題。調をずらして借りる（T） */
function themeSection(score, theme) {
  const T = theme?.[score.meter ?? 4];
  if (!T) return null;
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const pc = (n) => (PC[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? 11 : 0)) % 12;
  let shift = (pc(score.T ?? theme.key) - pc(theme.key) + 12) % 12;
  if (shift > 6) shift -= 12;
  return { chords: T[0], melody: T[1], counter: T[2], shift };
}

/** 曲の主音：{ pc 0〜11, maj 長調か }。技のふし（core/synth/charm.js）が、曲と濁らない高さで鳴るため（主題の調。T でずらした先） */
function tonicOf(score, theme) {
  const n = score.T ?? theme?.key ?? 'A';
  const pc = ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' ? 11 : 0)) % 12;
  const first = (theme?.[4]?.[0] ?? theme?.[3]?.[0] ?? 'Am').trim().split(/[\s|]/)[0];
  return { pc, maj: !/^[A-G][#b]?m(?!aj)/.test(first) };
}

const parseForm = (form) => form.trim().split(/\s+/).map((x) => ({ id: x.replace(/\d$/, ''), level: Number(/\d$/.exec(x)?.[0] ?? 3) }));

/** 楽譜 → 設計図つきの曲 */
function finish(score, theme) {
  const sections = {};
  for (const key of Object.keys(score)) if (/^[A-H]$/.test(key)) sections[key] = { chords: score[key][0], melody: score[key][1], counter: score[key][2] };
  const T = themeSection(score, theme);
  if (T) sections.T = T;
  let form = parseForm(score.form ?? 'A2 B3 A3 B4');
  form = form.filter((f) => sections[f.id] || f.id === 'I');
  let loopFrom = 0;
  if (form[0]?.id === 'I') {   // 前奏：はじめの部分の、頭の 2 小節（旋律なし）
    const first = sections[form[1].id];
    sections.I = { chords: first.chords.split('|').slice(0, 2).join('|'), shift: first.shift };
    loopFrom = 1;
  }
  const song = { ...score, meter: score.meter ?? 4, sections, form, loopFrom };
  return { ...song, tonic: tonicOf(score, theme), plan: buildPlan(song) };
}

/** 拘束中：同じ和音で、鼓動・刻む低音・細かい分散和音・聖歌隊の声。旋律は遠く（責められて、ぼんやりしていく）。上から半音ずり落ちる「ため息」 */
function boundScore(s) {
  const three = (s.meter ?? 4) === 3;
  const keep = Boolean(s.keepGroove);
  return {
    ...s, bpm: s.bound ?? Math.min(136, Math.max(88, Math.round(s.bpm * 1.18))),
    lead: s.boundLead ?? s.lead, lead2: null, pad: 'oo', arp: [ARPABLE.has(s.arp?.[0]) ? s.arp[0] : 'harp', 'ripple'],
    comp: keep ? s.comp : null, bass: keep ? s.bass : ['synthB', three ? 'drive' : 'eight'], drums: keep ? s.drums : three ? 'heart3' : 'heart', overHeart: keep, fill: 'none', ctr: null, sigh: 'glass',
    mix: { ...s.mix, lead: (s.mix?.lead ?? 0) - 5, pad: 3, bass: keep ? s.mix?.bass ?? 0 : -3.5, arp: 0, drums: keep ? s.mix?.drums ?? 0 : 0 },
    room: s.room === 'dry' ? 'room' : s.room, wet: (s.wet ?? 0.3) + 0.12, echo: 0.34, breath: 2, form: (s.form ?? 'A2 B3').replace(/^I\d\s+/, '').replace(/\d/g, '3'), amb: s.amb
  };
}
const ARPABLE = new Set(['harp', 'guitar', 'koto', 'harpsi', 'celesta', 'musicBox', 'piano', 'felt', 'kalimba', 'pluckSyn']);

/** 限界：旋律が消え、ゆっくりの鼓動・低い聖歌隊・落ちていく鈴 */
function limitScore(s) {
  const three = (s.meter ?? 4) === 3;
  return {
    ...s, bpm: Math.round(boundScore(s).bpm * 0.7), lead: null, lead2: null, ctr: null, comp: null, swing: 0, pad: 'choir', padDown: 12, arp: ['celesta', 'fall'], arpOct: 12, bass: ['sub', 'long'],
    drums: three ? 'heartSlow3' : 'heartSlow', fill: 'none', sigh: 'glass', mix: { pad: 2, arp: -4, bass: -1, drums: 2, sigh: 1 }, room: 'cathedral', wet: 0.55, echo: 0.45, breath: 1, form: (s.form ?? 'A2 B3').replace(/^I\d\s+/, '').replace(/\d/g, '3')
  };
}

const cache = new Map();
/** 場面の曲。mode：title・explore・bound・limit・boss */
export function resolveSong(stage, mode, map = null, boss = false) {
  const title = mode === 'title';
  const { score, theme, id } = title ? { score: BGM_SONGS.title.maps.main, theme: BGM_SONGS.title.theme, id: 'main' } : scoreOf(stage, map, boss || mode === 'boss');
  const m = mode === 'bound' || mode === 'limit' ? mode : 'explore';
  const key = `${title ? 'title' : BGM_SONGS[stage] ? stage : 'base'}:${id}:${m}`;
  let s = cache.get(key);
  if (!s) cache.set(key, (s = { key, mapId: id, ...finish(m === 'bound' ? boundScore(score) : m === 'limit' ? limitScore(score) : score, theme) }));
  return s;
}

/** 旋律のすぐ下の、和音の音（ハモり。3 半音より近い音は、よける） */
function under(midi, chord) {
  for (let d = 3; d <= 9; d++) if (chord.pcs.includes((((midi - d) % 12) + 12) % 12)) return midi - d;
  return midi - 12;
}

/** 対旋律：和音の 3 度・7 度を、近い音でつなぐ */
function guideLine(plan, lo, hi) {
  let prev = (lo + hi) / 2;
  const out = new Map();
  plan.bars.forEach((bar, b) => bar.chords.forEach((c) => {
    const want = [c.iv[1], c.iv[3] ?? c.iv[2], c.iv[4] ?? c.iv[1]].map((x) => (c.pc + x) % 12);
    let best = null;
    for (let n = lo; n <= hi; n++) {
      if (!want.includes(n % 12)) continue;
      const cost = Math.abs(n - prev) + (n % 12 === want[0] ? 0 : 0.6) + (n === prev ? 0.8 : 0);
      if (!best || cost < best.cost) best = { n, cost };
    }
    if (best) { out.set(`${b}:${c.start}`, best.n); prev = best.n; }
  }));
  return out;
}

/**
 * 楽譜 → 音の並び。{ steps: [[音, ...], ...]（16 分ごと）, jobs（作り置きの札。出てくる順） }
 *   音：{ role, inst, midi, len（16 分）, g（大きさ）, key（作り置きの札）, dt（遅らせる 16 分の割合）, deep（堕ち度がこれより深いときだけ） }
 */
export function compile(song) {
  if (song.events) return song.events;
  const { plan } = song, per = plan.perBar, three = plan.meter === 3 ? 3 : 4;
  const steps = Array.from({ length: plan.loopSteps }, () => []);
  const tag = Math.round(song.bpm * 10);
  const jobs = new Map();
  const mixOf = (role) => db((MIX[role] ?? -6) + (song.mix?.[role] ?? 0));
  const add = (at, role, inst, midi, len, g, o = {}) => {
    if (at < 0 || at >= steps.length || !inst) return;
    const perc = o.perc, sustained = !perc && !INST[inst]?.ring && inst !== 'timpani';
    const key = perc ? `p|${inst}` : sustained ? `${noteKey(inst, midi, len)}@${tag}` : noteKey(inst, midi, len);
    steps[at].push({ role, inst, midi, len, g, key, dt: o.dt ?? 0, deep: o.deep ?? 0, perc: Boolean(perc) });
    if (!jobs.has(key)) jobs.set(key, { key, inst, midi, len, at });
  };
  const ctrInst = song.ctr === undefined ? 'cello' : song.ctr;
  const guide = ctrInst ? guideLine(plan, ctrInst === 'cello' ? 48 : 55, ctrInst === 'cello' ? 63 : 70) : null;
  const pat = song.arp ? ARPS[three][song.arp[1]] ?? ARPS[three].eighths : null;
  const comp = song.comp ? COMPS[three][song.comp[1]] : null;
  const bass = song.bass ? BASSES[three][song.bass[1]] : null;
  const lines = DRUMS[song.drums] ?? [];
  const fill = FILLS[song.fill ?? 'soft'][three];
  const drumDb = mixOf('drums');
  plan.bars.forEach((bar, b) => {
    const at0 = b * per, L = bar.level, sec = bar.sec, dyn = db(LEVEL_DB[L] + (sec.id === 'I' ? 6 : 0));   // 前奏は、鳴らす役が少ない分だけ大きく（着いてすぐ、聞こえるように）
    const on = (role) => ROLES_AT[L].includes(role);
    const next = plan.bars[b + 1] ?? plan.bars[plan.introBars];
    // 旋律（B と主題は、2 つめの楽器で）
    const lead = song.lead2 && (sec.id === 'B' || sec.id === 'T' || sec.id === 'D') ? song.lead2 : song.lead;
    const other = lead === song.lead ? song.lead2 ?? song.lead : song.lead;
    for (let s = 0; s < per; s++) {
      const at = at0 + s, secStep = bar.barInSec * per + s;
      const chord = [...bar.chords].reverse().find((c) => c.start <= s) ?? bar.chords[0];
      const accent = s === 0 ? 1.06 : s % 4 === 0 ? 1 : 0.93;
      if (lead && on('lead')) {
        for (const n of sec.lines.melody?.get(secStep) ?? []) {
          const midi = n.midi + (song.oct ?? 0) + (lead === song.lead2 ? song.oct2 ?? 0 : 0);
          add(at, 'lead', lead, midi, n.len, mixOf('lead') * dyn * accent);
          if (on('double') && n.len >= 2) add(at, 'double', other, under(midi, chord), n.len, mixOf('double') * dyn);
        }
      }
      if (ctrInst && on('counter')) {
        const own = sec.lines.counter;
        if (own) for (const n of own.get(secStep) ?? []) add(at, 'counter', ctrInst, n.midi, n.len, mixOf('counter') * dyn);
        else if (guide.has(`${b}:${s}`)) add(at, 'counter', ctrInst, guide.get(`${b}:${s}`), (bar.chords.find((c) => c.start > s)?.start ?? per) - s, mixOf('counter') * dyn);
      }
      // 下じき：和音が変わるところで
      if (song.pad && chord.start === s) {
        const len = (bar.chords.find((c) => c.start > s)?.start ?? per) - s;
        const g = mixOf('pad') * dyn, down = song.padDown ?? 0;
        for (const n of chord.tones) add(at, 'pad', song.pad, n - down, len, g);
        add(at, 'pad', 'oo', chord.tones[0] + 12 - down, len, g * 0.9, { deep: 0.45 });   // 堕ち度が深いと、声が重なる
      }
      if (song.sigh && s === (three === 3 ? 6 : 8)) {   // 半音上から、ずり落ちる
        const top = chord.tones.at(-1) + 12;
        add(at, 'sigh', song.sigh, top + 1, 2, mixOf('sigh') * 0.8);
        add(at + 2, 'sigh', song.sigh, top, per - s - 2, mixOf('sigh') * 0.65);
      }
      if (pat && on('arp') && pat[s] !== '.') {
        const p = Number(pat[s]), tones = chord.tones;
        add(at, s % 4 >= 2 ? 'arp2' : 'arp', song.arp[0], tones[p % tones.length] + 12 * Math.floor(p / tones.length) + (song.arpOct ?? 0), 4, mixOf('arp') * dyn * accent);
      }
      if (comp && on('comp') && comp.at.includes(s)) {
        const i0 = comp.at.indexOf(s), up = comp.strum && i0 % 2 === 1;
        const tones = chord.tones.slice(0, 4);
        (up ? [...tones].reverse() : tones).forEach((n, i) => add(at, 'comp', song.comp[0], n + (song.compOct ?? 0), Math.max(1, Math.round(comp.len)), mixOf('comp') * dyn * (up ? 0.75 : 1) * (s % 8 === 0 ? 1.05 : 0.95), { dt: (comp.strum ?? 0) * i }));
      }
      if (bass && on('bass')) {
        for (const [p, kind, len] of bass) {
          if (p !== s) continue;
          let midi;
          const r = bassMidi(chord), nr = bassMidi(next.chords[0]);
          if (kind === 'w') {
            const third = 36 + ((chord.pc + chord.iv[1]) % 12), fifth = bassMidi(chord, 'f');
            midi = [r, third < r ? third + 12 : third, fifth < r ? fifth + 12 : fifth, nr + (nr > r ? -1 : 1)][Math.floor(s / 4)] ?? r;
          } else midi = kind === 'a' ? nr - 1 : bassMidi(chord, kind);
          add(at, 'bass', song.bass[0], midi + (song.bassOct ?? 0), len, mixOf('bass') * dyn * accent);
        }
      }
      // ティンパニ（曲に timp があるとき）：小節の頭・部分の最後は連打
      if (song.timp && L >= 2) {
        const T = 38 + ((bar.chords[0].bass - 2 + 12) % 12);
        const hit = song.timp === 'war' ? [0, 6, 8].includes(s) : s === 0 && (L >= 3 || b % 2 === 0);
        if (hit) add(at, 'drums', 'timpani', T, 4, db(-5) * dyn * (s ? 0.6 : 1));
        if (bar.last && next.level >= 3 && s >= per - 4) add(at, 'drums', 'timpani', T, 2, db(-9) * (0.6 + 0.12 * (s - per + 4)));
      }
      // 太鼓
      for (const [inst, p, from = 2] of lines) {
        if (L < from || !p) continue;
        const v = VEL[p[(b * per + s) % p.length]];
        if (v) add(at, 'drums', inst, 0, 1, v * drumDb * (L < 2 ? 0.85 : 1), { perc: true });
      }
      if (song.overHeart) { const v = VEL['Xo......Xo......'[s]]; if (v) add(at, 'drums', 'heart', 0, 1, v * db(MIX.heart), { perc: true }); }
      if (bar.last && next.level >= 2) for (const [inst, p, from] of fill) { const v = L >= from ? VEL[p[s]] : 0; if (v) add(at, 'drums', inst, 0, 1, v * drumDb * (inst === 'swell' ? (next.level > L || next.level >= 4 ? 1 : 0.45) : 0.8), { perc: true }); }
      // 吐息：breath 小節に 1 回。堕ち度が深いと、毎小節
      if (s === per / 2) {
        const mine = song.breath && b % song.breath === song.breath - 1;
        add(at, 'drums', 'sigh', 0, 1, db(-6), { perc: true, deep: mine ? 0 : 0.6 });
      }
      if (s === 0 && !/^heart/.test(song.drums ?? '')) { add(at, 'drums', 'heart', 0, 1, db(-9), { perc: true, deep: 0.4 }); add(at + 1, 'drums', 'heart', 0, 1, db(-13), { perc: true, deep: 0.4 }); }   // 鼓動：堕ち度が深いと、小さく
    }
  });
  song.events = { steps, jobs: [...jobs.values()] };
  return song.events;
}
