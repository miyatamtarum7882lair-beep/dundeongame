// File: src/core/bgmTheory.js
// BGM の楽譜の読み方（2026-12-15：全部の曲を作り直したときに、書きやすいように。2026-12-28：部分の厚さ（level）・調をずらす（shift））。
//   和音は名前で書く（'Em9' 'Cmaj7' 'D/F#' 'B7b9'）。声部は、前の和音から近い形をえらぶ（なめらかに動く）
//   旋律は「音名:長さ」（長さは 8 分音符の数。0.5 で 16 分音符。r は休み。| は小節の区切り：長さを確かめる）
//   曲は、部分（sections：I 前奏・A・B…）を form の順に並べる。loopFrom から後ろをくり返す（前奏は 1 回だけ）
//   時間の単位は 16 分音符（step）。1 小節 = meter × 4 step

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** 音名 → MIDI（C4 = 60）。例 'F#4' 'Bb5' 'Cb6' */
export function midiOf(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`bgm: bad note ${name}`);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const pcOf = (name) => {
  const m = /^([A-G])([#b]?)$/.exec(name);
  if (!m) throw new Error(`bgm: bad root ${name}`);
  return (NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12;
};

// 和音の種類 → 根音からの半音
const QUALITY = {
  '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
  mM7: [0, 3, 7, 11], 9: [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], m11: [0, 3, 7, 10, 14, 17],
  13: [0, 4, 7, 10, 14, 21], m7b5: [0, 3, 6, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9], aug: [0, 4, 8],
  sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14],
  '7b9': [0, 4, 7, 10, 13], '7#9': [0, 4, 7, 10, 15], 'maj7#11': [0, 4, 7, 11, 18]
};
const QUAL_RE = Object.keys(QUALITY).filter(Boolean).sort((a, b) => b.length - a.length).map((q) => q.replace(/[#]/g, '\\#')).join('|');
const CHORD_RE = new RegExp(`^([A-G][#b]?)(${QUAL_RE})?(?:/([A-G][#b]?))?$`);

/** 和音の名前 → { pc（根音）, iv（根音からの半音）, bass（低音の音の名前の pc）, pcs（含む音の pc） }。shift：半音ずらす */
export function parseChord(sym, shift = 0) {
  const m = CHORD_RE.exec(sym);
  if (!m) throw new Error(`bgm: bad chord ${sym}`);
  const move = (x) => (x + shift + 24) % 12;
  const pc = move(pcOf(m[1]));
  const iv = QUALITY[m[2] ?? ''];
  const bass = m[3] ? move(pcOf(m[3])) : pc;
  return { sym, pc, iv, bass, pcs: [...new Set(iv.map((x) => (pc + x) % 12))] };
}

/**
 * 声部：和音の音を lo〜hi の中に置く。前の声部（prev）があれば、いちばん近い形（転回）をえらぶ
 *   音が 5 つ以上の和音は、5 度（7）を抜いて 4〜5 音に
 */
export function voiceChord(c, prev = null, lo = 55, hi = 79) {
  let ivs = c.iv.length >= 5 ? c.iv.filter((x) => x !== 7) : c.iv;
  ivs = ivs.slice(0, 5);
  const pcs = ivs.map((x) => (c.pc + x) % 12);
  const cands = [];
  // いちばん下の音をえらび、ほかの音はその上の 1 オクターブの中に（密集した形）
  for (const bottom of pcs) {
    for (let b0 = lo; b0 < lo + 12; b0++) {
      if (b0 % 12 !== bottom) continue;
      const out = pcs.map((p) => b0 + ((p - bottom) % 12 + 12) % 12).sort((a, b) => a - b);
      if (out.at(-1) <= hi) cands.push(out);
    }
  }
  if (!cands.length) return pcs.map((p) => lo + ((p - lo) % 12 + 12) % 12).sort((a, b) => a - b);
  if (!prev) {
    const mid = (lo + hi) / 2 - 2;
    return cands.reduce((best, v) => (Math.abs(avg(v) - mid) < Math.abs(avg(best) - mid) ? v : best));
  }
  const cost = (v) => {
    let s = 0;
    for (const n of v) s += Math.min(...prev.map((p) => Math.abs(p - n)));
    return s + Math.abs(avg(v) - avg(prev)) * 0.5;
  };
  return cands.reduce((best, v) => (cost(v) < cost(best) ? v : best));
}
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;

/** 低音の高さ（C2〜B2）。kind：'r' 根音・'f' 5 度・'o' 上の根音・'t' 3 度 */
export function bassMidi(c, kind = 'r') {
  const base = (pc) => 36 + pc;
  if (kind === 'f') return 36 + ((c.pc + 7) % 12);
  if (kind === 'o') return base(c.bass) + 12;
  if (kind === 't') return 36 + ((c.pc + c.iv[1]) % 12);
  return base(c.bass);
}

/** 旋律の文字列 → [{ at, midi, len }]（at・len は 8 分音符の数）。合計の長さ（steps）と、小節ごとの長さ（bars）も返す */
export function parseMelody(text) {
  const out = [];
  const bars = [];
  let at = 0;
  let barStart = 0;
  for (const tok of text.trim().split(/\s+/)) {
    if (tok === '|') { bars.push(at - barStart); barStart = at; continue; }
    const [name, n] = tok.split(':');
    const len = Number(n ?? 1);
    if (!(len > 0) || Math.round(len * 2) !== len * 2) throw new Error(`bgm: bad length ${tok}`);
    if (name !== 'r') out.push({ at, midi: midiOf(name), len });
    at += len;
  }
  bars.push(at - barStart);
  return { notes: out, steps: at, bars };
}

/** 1 小節の和音の書き方 → [{ beats, sym }]。'Am7 D7'（等分）・'Bb/D:2 Eb:1'（拍の数） */
function parseBar(text, meter) {
  const toks = text.trim().split(/\s+/).filter(Boolean);
  const given = toks.map((t) => { const i = t.lastIndexOf(':'); return i > 0 ? { sym: t.slice(0, i), beats: Number(t.slice(i + 1)) } : { sym: t, beats: null }; });
  const fixed = given.reduce((s, g) => s + (g.beats ?? 0), 0);
  const free = given.filter((g) => g.beats == null).length;
  for (const g of given) if (g.beats == null) g.beats = (meter - fixed) / free;
  if (Math.abs(given.reduce((s, g) => s + g.beats, 0) - meter) > 1e-6) throw new Error(`bgm: bar "${text}" is not ${meter} beats`);
  return given;
}

/**
 * 曲の設計図：小節ごとに、どの部分の何小節目か・和音（声部つき）・旋律（16 分の位置ごと）。
 *   song：{ meter, sections: { id: { chords: 'A | B | ...', melody?, counter?, shift? } }, form: ['I', 'A', ...] か [{ id, level }, ...], loopFrom? }
 */
export function buildPlan(song) {
  const meter = song.meter ?? 4;
  const perBar = meter * 4;
  const secs = {};
  for (const [id, s] of Object.entries(song.sections)) {
    const bars = s.chords.split('|').map((b) => parseBar(b, meter));
    const lines = {};
    for (const key of ['melody', 'counter']) {
      if (!s[key]) continue;
      const m = parseMelody(s[key]);
      const want = bars.length * meter * 2;
      if (m.steps !== want) throw new Error(`bgm: ${id}.${key} length ${m.steps} != ${want}`);
      if (m.bars.length > 1) m.bars.forEach((len, i) => { if (len !== meter * 2) throw new Error(`bgm: ${id}.${key} bar ${i + 1} is ${len} eighths`); });
      const at = new Map();
      for (const n of m.notes) {
        const st = Math.round(n.at * 2);
        if (!at.has(st)) at.set(st, []);
        at.get(st).push({ midi: n.midi + (s.shift ?? 0), len: n.len * 2 });
      }
      lines[key] = at;
    }
    secs[id] = { id, bars, lines, shift: s.shift ?? 0, total: bars.length };
  }
  const form = song.form ?? Object.keys(song.sections);
  const loopFrom = song.loopFrom ?? 0;
  const barsOut = [];
  let prev = null;
  let introBars = 0;
  form.forEach((part, fi) => {
    const id = part.id ?? part;
    const s = secs[id];
    if (!s) throw new Error(`bgm: no section ${id}`);
    if (fi < loopFrom) introBars += s.total;
    s.bars.forEach((bar, bi) => {
      let beat = 0;
      const chords = bar.map((g) => {
        const c = parseChord(g.sym, s.shift);
        const tones = voiceChord(c, prev);
        prev = tones;
        const ch = { ...c, start: Math.round(beat * 4), tones, root: bassMidi(c) };
        beat += g.beats;
        return ch;
      });
      barsOut.push({ sec: s, barInSec: bi, last: bi === s.total - 1, chords, sectionStart: bi === 0, level: part.level ?? 3 });
    });
  });
  return {
    meter, perBar, bars: barsOut, introBars,
    loopSteps: barsOut.length * perBar, introSteps: introBars * perBar,
    chords: barsOut.map((b) => b.chords[0])   // 小節の頭の和音（状況で重ねる音が使う）
  };
}

/** step（16 分の通し番号）→ その曲の中の位置（前奏は 1 回だけ。あとはくり返す） */
export function stepInPlan(plan, step) {
  if (step < plan.loopSteps) return step;
  const body = plan.loopSteps - plan.introSteps;
  return plan.introSteps + ((step - plan.introSteps) % body);
}
