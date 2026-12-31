// File: tools/proof/viteServer.mjs
// 確かめる道具（proof・fps-sweep）用の開発サーバー（2026-12-22）
//   ファイルを見張らない（watch: null）・HMR なし：測っているあいだに src を直しても、開いているページが読み直されない。
//   はじめに読んだときのコードのまま、最後まで測る（前は、途中で直すと、そこから先の回が、タイトルからやり直しになっていた）
//   PROOF_WATCH=1 のときだけ見張る：Chrome を開いたまま、絵を直しては撮る、をくり返すとき（ページは、開き直すまで変わらない。2026-12-28）
//   使い方：node tools/proof/viteServer.mjs <port>
//   PROOF_SPRITES=フォルダ のとき、そこにあるドット絵のシートを、いまの絵のかわりに出す（組み込む前の絵を、ゲームの中で見る。2026-12-30）
//   PROOF_ROOT=フォルダ のとき、そのフォルダの src で動かす（2026-12-31。直す前の写しと、同じ道具で比べる。写しの中には、何も書かない）
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';

const port = Number(process.argv[2]) || 5173;
const trial = process.env.PROOF_SPRITES && path.resolve(process.env.PROOF_SPRITES);
const swap = { name: 'trial-sprites', configureServer(s) {
  s.middlewares.use((req, res, next) => {
    const m = /\/assets\/sprites\/([\w.-]+\.(png|json))(\?|$)/.exec(req.url ?? ''), file = m && path.join(trial, m[1]);
    if (!file || !fs.existsSync(file)) return next();
    res.setHeader('Content-Type', m[2] === 'png' ? 'image/png' : 'application/json');
    res.end(fs.readFileSync(file));
  });
} };
const other = process.env.PROOF_ROOT && path.resolve(process.env.PROOF_ROOT);
const names = (dir) => { try { return fs.readdirSync(path.join(other, 'public', 'assets', dir)); } catch { return []; } };
const server = await createServer({
  ...(other ? { root: other, configFile: false, base: './', cacheDir: path.resolve('node_modules/.vite-other'), define: { __AUDIO_FILES__: JSON.stringify({ se: names('se'), bgm: names('bgm') }), __PORTRAIT_FILES__: 'null' } } : {}),
  plugins: trial ? [swap] : [],
  server: { port, strictPort: true, hmr: false, watch: process.env.PROOF_WATCH ? undefined : null },
  clearScreen: false,
  logLevel: 'info'
});
await server.listen();
server.printUrls();
const stop = async () => { await server.close(); process.exit(0); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
