// File: src/ui/gpuReset.js
// GPU が落ちて戻ったとき（2026-12-18）：覚えておいた絵を、ぜんぶ捨てて描き直させる。
//   Windows では、重い描画・ほかのアプリ・ドライバーの都合で、GPU がときどきリセットされる。そのとき、ブラウザは
//   GPU で持っていたキャンバスの中身を消す（透明になる）。覚えておいた絵（床のページ・壁や樽の絵・ウェブのオーブ など）が
//   空のまま使われ続けて、マップだけ真っ黒になっていた（HUD は毎コマ描くので見える。F5 で直るが、冒険が終わってしまう）。
//   画面のキャンバスに contextrestored（WebGL は webglcontextrestored）が来たら、登録した覚え場所をぜんぶ空にする。
//   覚え場所を作るときは gpuCache(new Map()) ・ gpuWeakCache() で包むか、onGpuReset で空にする処理を足す。
//   willReadFrequently で作ったキャンバス（GPU を使わない）と、毎回描き直すキャンバスは、消えても困らないので、包まなくてよい。
const hooks = new Set();
let epoch = 0;
let lastAt = -1;

/** 何回、GPU が戻ったか（覚えた絵に、作ったときの回数を持たせて比べる所で使う） */
export function gpuEpoch() {
  return epoch;
}

/** GPU が戻ったときに呼ぶ処理を足す（返り値は、渡した関数） */
export function onGpuReset(fn) {
  hooks.add(fn);
  return fn;
}

/** Map（や clear を持つ物）を、GPU が戻ったら空にする */
export function gpuCache(m) {
  hooks.add(() => m.clear());
  return m;
}

/** WeakMap の代わり（get・set・has・delete）。GPU が戻ったら、中身ごと作り直す */
export function gpuWeakCache() {
  let w = new WeakMap();
  hooks.add(() => { w = new WeakMap(); });
  return {
    get: (k) => w.get(k),
    set: (k, v) => { w.set(k, v); return w; },
    has: (k) => w.has(k),
    delete: (k) => w.delete(k)
  };
}

/** 覚えた絵を、ぜんぶ捨てる（同じコマで何度も来たら 1 回だけ） */
export function gpuResetNow(reason = '') {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (lastAt >= 0 && now - lastAt < 50) return false;
  lastAt = now;
  epoch += 1;
  for (const fn of hooks) {
    try { fn(reason); } catch (err) { console.warn('gpuReset', err); }
  }
  if (typeof console !== 'undefined') console.info(`GPU が戻ったので、覚えた絵を描き直す（${reason}）`);
  return true;
}

/** 画面のキャンバスを見張る：中身が消えて戻ったら、覚えた絵を捨てる */
export function watchGpuCanvas(canvas, reason = '2d') {
  if (!canvas?.addEventListener) return;
  canvas.addEventListener('contextrestored', () => gpuResetNow(reason));
}
