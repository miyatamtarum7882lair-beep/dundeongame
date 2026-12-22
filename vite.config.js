// File: vite.config.js
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
// 開発サーバーが見張る場所（2026-12-23）：ゲームに要る所だけ。前は、素材のフォルダや work/（1 万 7 千ファイル）まで見張っていて、最初の画面が出るまで 40 秒かかっていた。
//   ルートに、ゲームが読む場所を足したら、ここにも足す（足さないと、直しても画面が自動で変わらない）
const WATCH = new Set(['', 'src', 'public', 'index.html', 'sprite-check.html', 'vite.config.js', 'package.json']);
const topOf = (file) => path.relative(ROOT, file).split(/[\\/]/)[0];

export default defineConfig({
  base: './',
  server: { port: 5173, watch: { ignored: (file) => !WATCH.has(topOf(file)) } }
});
