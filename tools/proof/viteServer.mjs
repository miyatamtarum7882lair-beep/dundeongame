// File: tools/proof/viteServer.mjs
// 確かめる道具（proof・fps-sweep）用の開発サーバー（2026-12-22）
//   ファイルを見張らない（watch: null）・HMR なし：測っているあいだに src を直しても、開いているページが読み直されない。
//   はじめに読んだときのコードのまま、最後まで測る（前は、途中で直すと、そこから先の回が、タイトルからやり直しになっていた）
//   使い方：node tools/proof/viteServer.mjs <port>
import { createServer } from 'vite';

const port = Number(process.argv[2]) || 5173;
const server = await createServer({
  server: { port, strictPort: true, hmr: false, watch: null },
  clearScreen: false,
  logLevel: 'info'
});
await server.listen();
server.printUrls();
const stop = async () => { await server.close(); process.exit(0); };
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
