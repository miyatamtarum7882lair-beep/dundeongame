// File: tools/proof/virtualTime.js
// 確認用の「止められる時計」（2026-12-21）。ページのどのスクリプトよりも先に、ブラウザの中で動く（tools/proof/harness.mjs が差しこむ）。
//   時計は、はじめから 0 で止まっている。step(ms) を呼んだ分だけ、1 コマ（1/60 秒）ずつ進む。
//   → 「場面を始めてから 0.30 秒後の絵」が、何度撮っても同じになる（乱数も、種から作る）。
//   読みこみのあいだ：時計は 0 のまま。コマ（requestAnimationFrame）もタイマーも、ためておく（最初の step で、動きだす）。
//   置きかえるもの：performance.now・Date.now・new Date()・requestAnimationFrame・setTimeout・setInterval・Math.random・AudioContext.currentTime
//   待つもの（終わるまで、つぎのコマへ進まない）：絵・fetch・decode・IndexedDB（ほかの通信は、harness.mjs が見て待つ）
//   置きかえないもの：CSS のアニメーション・画像や音の読みこみ・WebSocket（本物の時間で進む）
(() => {
  if (window.__vt) return;
  const realNow = performance.now.bind(performance);
  const RealDate = Date;
  const realInterval = window.setInterval.bind(window);
  const realTimeout = window.setTimeout.bind(window);
  const EPOCH = 1798000000000;   // いつ撮っても同じ日付
  let started = false;
  let vt = 0;        // 見せる時刻（ms）
  const now = () => vt;
  const due0 = () => vt;
  void realNow;
  performance.now = now;
  class FakeDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(EPOCH + now()); }
    static now() { return Math.floor(EPOCH + now()); }
  }
  window.Date = FakeDate;

  // ---- 音の時計 ----
  // AudioContext.currentTime は、本物の時間で進む。曲や音の段取り（つぎの小節を、いつ用意するか）が、これを見て乱数を引くので、止めた時計に合わせる。
  //   音そのものは、確認では聞かない（Chrome は、音を消して立てている）
  try {
    if (window.BaseAudioContext) Object.defineProperty(window.BaseAudioContext.prototype, 'currentTime', { configurable: true, get() { return vt / 1000; } });
  } catch (e) { /* 置きかえられないブラウザ：そのまま */ }

  // ---- 乱数 ----
  // 乱数の列は 2 本：
  //   x：コマ・タイマー・場面の式の中（ゲームの進み）で引く分
  //   y：それ以外（絵が届いたときの処理など、本物の時間で、順番の決まらないところ）で引く分
  //   → 読みこみの順が変わっても、ゲームの進みの乱数は、ずれない
  let x = 1;
  let y = 2;
  let depth = 0;   // 0 より大きい：コマ・タイマー・場面の式の中
  const seed = (n) => { x = (Number(n) >>> 0) || 1; y = ((Number(n) ^ 0x9e3779b9) >>> 0) || 2; };
  let rolls = 0;   // x を引いた回数（2 回の撮影が、どこでずれたかを探すとき）
  Math.random = () => {
    if (depth > 0) { rolls++; x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }
    y ^= y << 13; y >>>= 0; y ^= y >>> 17; y ^= y << 5; y >>>= 0; return y / 4294967296;
  };

  // ---- タイマー ----
  let nextId = 1;
  const timers = new Map();   // id → { due, fn, args, every, order }
  const addTimer = (fn, ms, args, every) => {
    const id = nextId++;
    const wait = Math.max(0, Number(ms) || 0);
    timers.set(id, { due: due0() + wait, fn, args, every: every ? Math.max(1, wait) : 0, order: id });
    return id;
  };
  window.setTimeout = (fn, ms, ...args) => addTimer(fn, ms, args, false);
  window.setInterval = (fn, ms, ...args) => addTimer(fn, ms, args, true);
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  const call = (fn, args) => { depth++; try { if (typeof fn === 'function') fn(...args); } catch (e) { console.error(e); } finally { depth--; } };
  const fireTimers = () => {
    for (let guard = 0; guard < 2000; guard++) {
      const t = due0();
      let pick = null;
      let pickId = 0;
      for (const [id, tm] of timers) if (tm.due <= t && (!pick || tm.due < pick.due || (tm.due === pick.due && tm.order < pick.order))) { pick = tm; pickId = id; }
      if (!pick) return;
      if (pick.every) pick.due += pick.every; else timers.delete(pickId);
      call(pick.fn, pick.args);
    }
  };
  void realInterval;   // 読みこみ中は、タイマーも止めておく（本物の時間で通すと、読みこみの速さで、鳴った回数が変わる）

  // ---- コマ ----
  let rafId = 1;
  let rafQ = new Map();
  window.requestAnimationFrame = (fn) => { const id = rafId++; rafQ.set(id, fn); return id; };
  window.cancelAnimationFrame = (id) => { rafQ.delete(id); };
  const fireFrame = () => {
    const q = rafQ;
    rafQ = new Map();
    for (const fn of q.values()) call(fn, [vt]);
  };

  // ---- 読みこみ待ち ----
  // 絵（Image）・fetch・createImageBitmap が終わるまで、つぎのコマへ進まない：「頼んだコマのつぎのコマには、もう届いている」と決まるので、
  //   読みこみの速さ（1 回目は遅く、2 回目からは速い）で、絵や乱数の順番が変わらない
  let pending = 0;
  const done = () => { pending = Math.max(0, pending - 1); };
  const srcDesc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true, enumerable: true,
    get() { return srcDesc.get.call(this); },
    set(v) {
      pending++;
      let once = false;
      const fin = () => { if (!once) { once = true; done(); } };
      this.addEventListener('load', fin, { once: true });
      this.addEventListener('error', fin, { once: true });
      srcDesc.set.call(this, v);
    }
  });
  const track = (fn) => fn && ((...a) => { pending++; const p = fn(...a); Promise.resolve(p).then(done, done); return p; });
  if (window.fetch) window.fetch = track(window.fetch.bind(window));
  if (window.createImageBitmap) window.createImageBitmap = track(window.createImageBitmap.bind(window));
  // 約束を返す読みこみ：絵の decode・音の decodeAudioData・音の play
  const trackMethod = (proto, name) => {
    const orig = proto?.[name];
    if (typeof orig !== 'function') return;
    proto[name] = function (...a) { pending++; let p; try { p = orig.apply(this, a); } catch (e) { done(); throw e; } Promise.resolve(p).then(done, done); return p; };
  };
  trackMethod(HTMLImageElement.prototype, 'decode');
  trackMethod(window.BaseAudioContext?.prototype, 'decodeAudioData');
  trackMethod(HTMLMediaElement.prototype, 'play');
  trackMethod(window.Response?.prototype, 'arrayBuffer');
  trackMethod(window.Response?.prototype, 'json');
  trackMethod(window.Response?.prototype, 'blob');
  trackMethod(window.Response?.prototype, 'text');
  // IndexedDB（差しかえた立ち絵の置き場）：返事が来るまで、つぎのコマへ進まない
  const trackRequest = (proto, name) => {
    const orig = proto?.[name];
    if (typeof orig !== 'function') return;
    proto[name] = function (...a) {
      const req = orig.apply(this, a);
      if (req && typeof req.addEventListener === 'function') {
        pending++;
        let once = false;
        const fin = () => { if (!once) { once = true; realTimeout(done, 0); } };   // 返事を受けた側の続き（then）が走ってから、数を戻す
        for (const ev of ['success', 'error', 'blocked']) req.addEventListener(ev, fin);
      }
      return req;
    };
  };
  for (const name of ['open', 'deleteDatabase']) trackRequest(window.IDBFactory?.prototype, name);
  for (const name of ['get', 'getAll', 'getAllKeys', 'getKey', 'put', 'add', 'delete', 'clear', 'count', 'openCursor']) { trackRequest(window.IDBObjectStore?.prototype, name); trackRequest(window.IDBIndex?.prototype, name); }
  const realWait = (ms) => new Promise((r) => realTimeout(r, ms));
  const settle = async () => {
    for (let i = 0; i < 1500 && pending > 0; i++) await realWait(4);   // 長くて 6 秒
    if (pending > 0) pending = 0;   // 届かない読みこみ：あきらめて進む
  };

  const yieldReal = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  window.__vt = {
    get started() { return started; },
    get now() { return vt; },
    get pending() { return pending; },
    get rolls() { return rolls; },
    /** 場面の式の中：ゲームの進みの乱数を使う（harness.mjs の run が、式の前後で呼ぶ） */
    enter() { depth++; },
    leave() { depth = Math.max(0, depth - 1); },
    settle,
    seed,
    /** 読みこみが済んだ：ここから先は、step だけで進む。残っているタイマーは、残り時間をそのままに、止まった時計へ移す */
    start() {
      if (started) return;
      started = true;
    },
    /** ms だけ進める（1 コマ frameMs ずつ：タイマー → コマ）。コマのあいだに、本物の用事（読みこみ・入力）を 1 回ずつ通す */
    async step(ms, frameMs = 1000 / 60) {
      this.start();
      const n = Math.max(1, Math.round(ms / frameMs));
      const d = depth;
      for (let i = 0; i < n; i++) {
        vt += frameMs;
        depth = 0;
        fireTimers();
        fireFrame();
        await yieldReal();   // ← ここで通る本物の用事（絵が届いた、など）は、y の乱数
        if (pending > 0) { await settle(); await yieldReal(); }
      }
      depth = d;
      return n;
    }
  };
})();
