// File: src/core/seBake.js
// 合成音の作り置き（2026-12-25。core/audio.js の playSE から）：音がぶつぶつ途切れるのを直す、いちばんの柱
//   前は、鳴らすたびに発振器・フィルタを何十も組み立てて、そのまま鳴らしていた。戦闘で重なると、部品が 600 をこえて、
//   音のスレッドが 10ms ぶんの音を 10ms で作れず、途切れていた（測った値は docs/se-master.md）。組み立てているうちに鳴り始めの時刻もすぎて、出だしも欠けていた
//   → 一度書き出した音（OfflineAudioContext。別のスレッドで作られる）を、録音のように部品 1 つで鳴らす。はじめて鳴る音は：
//       部品に余裕があるとき（鳴っている部品が liveMax まで）… その場で組み立てて鳴らし、裏で同じ音を書き出しておく
//       混んでいるとき … 先に書き出してから鳴らす（ふつう 0.02〜0.1 秒おくれる。途切れるよりよい）
//   ・同じ音に聞こえないように、1 つの音につき variants 通り（乱数の違うもの）を作り、鳴らすたびに選ぶ。高さと大きさの揺らぎは、これまでどおり playSE が付ける
//   ・params（技の強さなど）が違えば、別の音として作る。小数は 0.1 きざみに丸める（少しずつ違う値で、作り置きが増えすぎない）
//   ・合計が maxSec 秒をこえたら、長く鳴っていない音から捨てる
//   数値は balance.audio.bake。ブラウザに OfflineAudioContext が無いとき（テスト）は、何もしない＝その場で鳴らす

/** params を、作り置きの札に使える形に丸める（鳴らす音も、丸めた値で作る） */
export function bakeParams(params) {
  const out = {};
  for (const k of Object.keys(params ?? {}).sort()) {
    const v = params[k];
    if (v === undefined || v === null) continue;
    if (typeof v !== 'number') out[k] = v;
    else if (!Number.isFinite(v)) continue;
    else if (Number.isInteger(v)) out[k] = Math.abs(v) <= 20 ? v : Number(v.toPrecision(2));
    else out[k] = Math.abs(v) < 10 ? Math.round(v * 10) / 10 : Number(v.toPrecision(2));
  }
  return out;
}

export const bakeKey = (id, params) => `${id}|${JSON.stringify(params)}`;

// ---- 長さと部品の数だけを調べる、にせの音の台（音は作らない。1 回 0.2ms くらい）----
const noop = () => {};
const PARAM = new Proxy({}, { get: (_o, k) => (k === 'value' ? 0 : noop), set: () => true });
const NODE = new Proxy({}, { get: (_o, k) => (k === 'connect' ? (x) => x : k === 'start' || k === 'stop' || k === 'disconnect' ? noop : PARAM), set: () => true });
const dryContext = (ctx) => new Proxy({}, { get: (_o, k) => (k === 'currentTime' ? 0 : k === 'sampleRate' ? ctx.sampleRate : k === 'createBuffer' ? (...a) => ctx.createBuffer(...a) : () => NODE) });

/**
 * @param {object} engine AudioEngine（ctx・B を読む）
 * @param {(o: { ctx, out, id, params, t0, sources }) => { end: number, fixed: boolean } | null} build
 *   音を組み立てる（その場の合成と同じもの）。end：長さ（秒）／fixed：高さの揺らぎをかけない音（合図の音）
 */
export function createSeBake(engine, build) {
  const bank = new Map();   // 札 → { id, params, list: [{ buffer, fixed }], sec, n, last, skip, making }（古い順に並ぶ）
  const later = [];         // 裏で作るもの（札）。はじめの 1 通りを先に、作り足しはあとに
  let total = 0;            // 作り置きの合計（秒）
  let busy = false;
  let gen = 0;              // clear のたびに増える（作っている途中のものを、捨てる目印）
  const cfg = () => engine.B.audio.bake ?? {};
  const Ctor = () => globalThis.window?.OfflineAudioContext ?? null;
  const on = () => cfg().enabled !== false && Boolean(Ctor());
  const T0 = 0.002;

  /** 札を引く（無ければ作る）。はじめてのときに、長さと部品の数を調べておく */
  function entry(id, params) {
    const key = bakeKey(id, params);
    let e = bank.get(key);
    if (e) return e;
    const sources = [];
    let made = null;
    try { made = build({ ctx: dryContext(engine.ctx), out: NODE, id, params, t0: T0, sources }); } catch { /* 調べられない音は、その場で鳴らす */ }
    e = { key, id, params, list: [], sec: made?.end ?? 0, n: sources.length, last: -1, skip: !made || !(made.end > 0) || made.end > (cfg().maxLenSec ?? 6), making: null };
    bank.set(key, e);
    return e;
  }

  /** 1 通り書き出す。できたら true */
  function make(e) {
    e.making ??= render(e).catch(() => { e.skip = true; return false; }).finally(() => { e.making = null; });
    return e.making;
  }

  async function render(e) {
    const { ctx } = engine;
    const mine = gen;
    const sr = ctx.sampleRate;
    // 長さは、乱数でも少し変わるので、余裕をつけて用意する
    const len = Math.min((cfg().maxLenSec ?? 6) + 1, e.sec * 1.3 + 0.3);
    const off = new (Ctor())(2, Math.ceil(len * sr), sr);
    const out = off.createGain();
    out.connect(off.destination);
    const made = build({ ctx: off, out, id: e.id, params: e.params, t0: T0, sources: [] });
    if (made.end + T0 > len) { e.sec = made.end; return false; }   // 用意した長さに入りきらなかった：次は、長く用意する
    const full = await off.startRendering();
    if (mine !== gen) return false;
    const L = full.getChannelData(0);
    const R = full.getChannelData(1);
    let n = Math.min(full.length, Math.ceil((made.end + T0) * sr));
    while (n > 1 && Math.abs(L[n - 1]) < 1e-5 && Math.abs(R[n - 1]) < 1e-5) n--;   // うしろの無音は、持たない
    const buffer = ctx.createBuffer(2, n, sr);
    const tail = Math.min(n, Math.round(sr * 0.004));
    for (const [c, src] of [[0, L], [1, R]]) {
      const d = buffer.getChannelData(c);
      d.set(src.subarray(0, n));
      for (let i = 0; i < tail; i++) d[n - 1 - i] *= i / tail;   // 終わりは、必ず 0 に
    }
    e.list.push({ buffer, fixed: made.fixed });
    total += buffer.duration;
    trim(e);
    return true;
  }

  function trim(keep) {
    const max = cfg().maxSec ?? 200;
    for (const [key, e] of bank) {
      if (total <= max) break;
      if (e === keep || e.list.length === 0) continue;
      for (const v of e.list) total -= v.buffer.duration;
      bank.delete(key);
    }
  }

  // ---- 裏で作る：1 つずつ。はじめの 1 通りは早めに、作り足しは手が空いたときだけ ----
  function pump() {
    if (busy || later.length === 0) return;
    busy = true;
    const first = later.findIndex((e) => e.list.length === 0);
    const e = later.splice(Math.max(0, first), 1)[0];
    const go = async () => {
      if (!e.skip && bank.get(e.key) === e) await make(e);
      e.waiting = false;
      busy = false;
      pump();
    };
    if (first >= 0) window.setTimeout(go, cfg().gapMs ?? 25);
    else if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: cfg().idleTimeoutMs ?? 3000 });
    else window.setTimeout(go, 200);
  }
  function want(e) {
    if (e.skip || e.waiting || e.making || e.list.length >= (engine.variantsOf?.(e.id) ?? cfg().variants ?? 3)) return;
    if (e.list.length > 0 && total > (cfg().maxSec ?? 200) * 0.6) return;   // 作り足しは、場所に余裕があるときだけ（追い出し合って、作り直しをくり返さない）
    e.waiting = true;
    later.push(e);
    pump();
  }

  return {
    /** 作り置きがあれば { buffer, fixed }、無ければ null。まだ通りが足りなければ、裏で作り足す */
    take(id, params) {
      if (!on()) return null;
      const e = bank.get(bakeKey(id, params));
      if (!e || e.list.length === 0) return null;
      bank.delete(e.key);
      bank.set(e.key, e);   // いちばん新しい所へ
      want(e);
      let i = Math.floor(Math.random() * e.list.length);
      if (e.list.length > 1 && i === e.last) i = (i + 1) % e.list.length;   // 続けて同じものは、鳴らさない
      e.last = i;
      return e.list[i];
    },
    /** その音の部品の数（作り置きの対象でなければ 0） */
    size(id, params) {
      if (!on()) return 0;
      const e = entry(id, params);
      return e.skip ? 0 : e.n;
    },
    /** いますぐ書き出す。できたら（できなくても）終わる約束 */
    now: (id, params) => make(entry(id, params)),
    /** 裏で作っておく */
    want(id, params) { if (on()) want(entry(id, params)); },
    /** 全部捨てる（録音の粒が読めた：粒の入った音で、作り直す） */
    clear() {
      gen += 1;
      bank.clear();
      later.length = 0;
      total = 0;
    },
    stats: () => ({ keys: bank.size, sounds: [...bank.values()].reduce((s, e) => s + e.list.length, 0), sec: Math.round(total), waiting: later.length + (busy ? 1 : 0) })
  };
}
