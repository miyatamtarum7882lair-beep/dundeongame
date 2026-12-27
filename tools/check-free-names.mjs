// File: tools/check-free-names.mjs
// 名前の渡し忘れ・取り込みの間違いを、動かさずに見つける（2026-12-04。2026-12-27：調べ方を作り直した）
//   node tools/check-free-names.mjs [ファイル…]   渡さなければ、src/ の全ファイル。npm run test:logic のはじめにも流れる
//   違反（終了コード 1）
//     1. どこにも宣言が無く、ブラウザの組み込みでもない名前を使っている（切り出したファイルへの、渡し忘れ）
//     2. 取り込んだ名前を、相手のファイルが書き出していない・相手のファイルが無い
//     3. const・取り込んだ名前へ代入している（動かすと必ず落ちる。画面をまたいで変わる値は src/app/state.js の app に）
//     4. 同じ名前を、同じ所で 2 回宣言している・自分自身を取り込んでいる
//   知らせだけ：使っていない取り込み
import fs from 'node:fs';
import path from 'node:path';
import { analyze, lineOf, sourceFiles } from './code/scope.mjs';

/** ブラウザ・ワーカーの組み込み（Node にもあるものは globalThis から） */
const BROWSER = new Set(`window document navigator location localStorage sessionStorage indexedDB history screen self caches
  requestAnimationFrame cancelAnimationFrame requestIdleCallback cancelIdleCallback getComputedStyle matchMedia devicePixelRatio innerWidth innerHeight
  Worker Image Audio HTMLElement HTMLCanvasElement HTMLImageElement Element Node KeyboardEvent MouseEvent PointerEvent CustomEvent
  OffscreenCanvas ImageData ImageBitmap createImageBitmap Path2D DOMMatrix DOMPoint FontFace CanvasRenderingContext2D WebGL2RenderingContext
  AudioContext webkitAudioContext OfflineAudioContext AudioWorkletNode MediaRecorder SpeechSynthesisUtterance speechSynthesis
  FileReader File ResizeObserver MutationObserver IntersectionObserver alert confirm prompt postMessage undefined NaN Infinity
  __AUDIO_FILES__ __PORTRAIT_FILES__`.split(/\s+/));   // さいごの行は、vite.config.js の define
const known = (name) => BROWSER.has(name) || name in globalThis;

const cache = new Map();
const read = (file) => { if (!cache.has(file)) cache.set(file, analyze(file)); return cache.get(file); };
const resolve = (from, spec) => path.posix.normalize(path.posix.join(path.posix.dirname(from), spec.replace(/\?.*$/, '')));
/** file が、name を書き出しているか（export * の先も見る） */
function hasExport(file, name, seen = new Set()) {
  if (seen.has(file)) return false;
  seen.add(file);
  return read(file).exports.some((e) => e.name === name || (e.name === '*' && e.from?.startsWith('.') && hasExport(resolve(file, e.from), name, seen)));
}

const given = process.argv.slice(2).map((f) => f.replaceAll('\\', '/'));
const targets = given.length ? given : sourceFiles('src').sort();
let bad = 0;
let unused = 0;
for (const file of targets) {
  const a = read(file);
  const notes = [];
  for (const [name, at] of a.free) if (!known(name)) notes.push(`${lineOf(a.src, at[0])} 行目：宣言の無い名前 ${name}`);
  for (const w of a.constWrites) notes.push(`${lineOf(a.src, w.at)} 行目：${w.kind === 'import' ? '取り込んだ名前' : 'const'} ${w.name} へ代入している`);
  for (const t of a.twice) notes.push(`${lineOf(a.src, t.at)} 行目：${t.name} を 2 回宣言している`);
  for (const i of [...a.imports, ...a.exports.filter((e) => e.from).map((e) => ({ from: e.from, imported: e.name === '*' ? '*' : e.imported }))]) {
    if (!i.from.startsWith('.')) continue;
    const to = resolve(file, i.from);
    if (to === file) { notes.push(`自分自身を取り込んでいる ${i.from}`); continue; }
    if (!fs.existsSync(to)) notes.push(`相手のファイルが無い ${i.from}`);
    else if (i.imported && i.imported !== '*' && /\.m?js$/.test(to) && !hasExport(to, i.imported)) notes.push(`${i.from} は ${i.imported} を書き出していない`);
  }
  for (const n of notes) console.log(`${file}：${n}`);
  if (notes.length) bad += 1;
  else if (given.length) console.log(`${file}：ok`);
  for (const i of a.imports) if (i.local && !i.local.refs && !a.exports.some((e) => !e.from && e.name === i.local.name)) { unused += 1; console.log(`  （知らせ）${file}：使っていない取り込み ${i.local.name}`); }
}
console.log(`check-free-names：${targets.length} ファイルを確認、違反 ${bad} 件${unused ? `・使っていない取り込み ${unused} 件` : ''}`);
process.exit(bad ? 1 : 0);
