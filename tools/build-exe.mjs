// File: tools/build-exe.mjs
// game.exe を作る（Electron）：npm run exe
//   1. vite build で dist/ を作る（package.json の exe が先に実行する）
//   2. dist/ と electron/main.cjs だけを詰めて、release/game-win32-x64/game.exe にする
//   素材の元（public/ など）・作業用のフォルダ・ツールは入れない
import { packager } from '@electron/packager';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');   // 日本語のフォルダ名でも正しく
if (!fs.existsSync(path.join(root, 'dist', 'index.html'))) {
  console.error('dist/ がありません。先に npm run build を実行してください');
  process.exit(1);
}
// 入れるのは：package.json・electron/・dist/ だけ（ほかは全部はずす）
const keep = /^\/(package\.json|electron(\/.*)?|dist(\/.*)?)$/;
const out = await packager({
  dir: root,
  name: 'game',
  executableName: 'game',
  platform: 'win32',
  arch: 'x64',
  out: path.join(root, 'release'),
  overwrite: true,
  asar: true,
  prune: true,
  ignore: (p) => p !== '' && !keep.test(p.replace(/\\/g, '/')),
  appCopyright: '',
  win32metadata: { ProductName: 'M_dangeon', FileDescription: 'M_dangeon' }
});
// 使わない言語のファイルは消す（日本語と英語だけ残す。約 45MB 小さくなる）
for (const dir of out) {
  const loc = path.join(dir, 'locales');
  for (const f of fs.readdirSync(loc)) if (!['ja.pak', 'en-US.pak'].includes(f)) fs.rmSync(path.join(loc, f));
}
console.log('できました：', out.map((d) => path.join(d, 'game.exe')).join(', '));
