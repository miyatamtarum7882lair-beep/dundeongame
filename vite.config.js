// File: vite.config.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
// 開発サーバーが見張る場所（2026-12-23）：ゲームに要る所だけ。前は、素材のフォルダや work/（1 万 7 千ファイル）まで見張っていて、最初の画面が出るまで 40 秒かかっていた。
//   ルートに、ゲームが読む場所を足したら、ここにも足す（足さないと、直しても画面が自動で変わらない）
const WATCH = new Set(['', 'src', 'public', 'index.html', 'sprite-check.html', 'vite.config.js', 'package.json']);
const topOf = (file) => path.relative(ROOT, file).split(/[\\/]/)[0];

// 音のファイルの一覧（2026-12-25。src/core/audioFiles.js）：無いファイルを 1500 回もたずねないように、名前だけを渡す。
//   開発サーバーを動かしたまま音を足したときは、サーバーを起動し直す
const assetFiles = (dir) => { try { return fs.readdirSync(path.join(ROOT, 'public', 'assets', dir)); } catch { return []; } };

export default defineConfig(({ command }) => ({
  base: './',
  define: {
    __AUDIO_FILES__: JSON.stringify({ se: assetFiles('se'), bgm: assetFiles('bgm') }),
    // 同梱の一枚絵（src/ui/portraitLoader.js）：ビルドのときだけ。開発中は、足した絵がすぐ出るように、たずねて探す
    __PORTRAIT_FILES__: command === 'build' ? JSON.stringify(assetFiles('portraits')) : 'null'
  },
  server: { port: 5173, watch: { ignored: (file) => !WATCH.has(topOf(file)) } }
}));
