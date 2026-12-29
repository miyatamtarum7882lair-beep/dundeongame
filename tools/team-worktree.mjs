// File: tools/team-worktree.mjs
// 二人（二つの AI）で同時に進めるための、別の作業場所（git worktree）を作る（2026-12-29。docs/teamwork.md）
//   npm run worktree -- add codex/tune-sound   … となりに M_dangeon-codex-tune-sound を作り、その名前のブランチを切って、動く形に整える
//   npm run worktree -- setup                  … いまいる作業場所を整えるだけ（Codex のアプリが作った worktree で、はじめに 1 回）
//   npm run worktree -- list                   … いまある作業場所と、コミットしていない変更の数
//   npm run worktree -- remove codex/tune-sound … 片づける（コミットしていない変更があれば、消さずに止まる。ブランチは残す）
//   整える：部品は npm ci で入れる。git に入れていない録音（public/assets/stream/voice）は、もとの場所から写す
//     リンク（ジャンクション）は使わない：作業場所を消したときに、リンクの先の本物まで消えることがある
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();   // 進み具合の表示は出さない
/** もとの場所（いちばんはじめの worktree） */
const MAIN = path.resolve(git(HERE, 'worktree', 'list', '--porcelain').split('\n')[0].replace(/^worktree /, ''));
const LOCAL = ['public/assets/stream/voice'];   // git に入れていないが、ゲームが鳴らす物

const [cmd, name] = process.argv.slice(2);
const die = (msg) => { console.error(msg); process.exit(1); };
const dirOf = (branch) => path.join(path.dirname(MAIN), `${path.basename(MAIN)}-${branch.replace(/[\\/]/g, '-')}`);
const okName = (n) => /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/.test(n ?? '') || die('ブランチの名前を、英小文字・数字・- で（例：codex/tune-sound）');
const changes = (d) => git(d, 'status', '--porcelain').split('\n').filter(Boolean).length;

function setup(dir) {
  if (path.resolve(dir) === MAIN) die('ここは、もとの場所です。整える必要はありません');
  if (!fs.existsSync(path.join(dir, 'node_modules'))) {
    console.log('部品を入れる（npm ci）…');
    const r = spawnSync('npm ci --prefer-offline --no-audit --no-fund', { cwd: dir, shell: true, stdio: 'inherit' });
    if (r.status !== 0) die('npm ci が失敗した');
  }
  for (const d of LOCAL) {
    const from = path.join(MAIN, d), to = path.join(dir, d);
    if (fs.existsSync(from) && !fs.existsSync(to)) { console.log(`写す：${d}`); fs.cpSync(from, to, { recursive: true }); }
  }
  console.log(`整った：${dir}\n  動かす：npx vite --port 5174　確かめる：npm run check:quick`);
}

if (cmd === 'add') {
  okName(name);
  const dir = dirOf(name);
  if (fs.existsSync(dir)) die(`もうある：${dir}`);
  const n = changes(MAIN);
  if (n) console.log(`注意：もとの場所に、コミットしていない変更が ${n} 件ある。新しい作業場所には入らない（さいごのコミットから始まる）`);
  const has = spawnSync('git', ['-C', MAIN, 'rev-parse', '--verify', '--quiet', `refs/heads/${name}`]).status === 0;
  git(MAIN, 'worktree', 'add', ...(has ? [dir, name] : ['-b', name, dir]));
  setup(dir);
} else if (cmd === 'setup') setup(HERE);
else if (cmd === 'list') {
  for (const block of git(MAIN, 'worktree', 'list', '--porcelain').split('\n\n')) {
    const dir = /^worktree (.+)$/m.exec(block)?.[1];
    if (dir) console.log(`${/^branch refs\/heads\/(.+)$/m.exec(block)?.[1] ?? '（ブランチなし）'}　変更 ${changes(dir)} 件　${dir}`);
  }
} else if (cmd === 'remove') {
  okName(name);
  const dir = dirOf(name);
  if (!fs.existsSync(dir)) die(`見つからない：${dir}`);
  if (changes(dir)) die(`コミットしていない変更がある。消さなかった：${dir}`);
  // git に入れていない物（work/ の元絵など）が残っていたら、消さない
  const left = git(dir, 'status', '--porcelain', '--ignored').split('\n').filter((l) => l.startsWith('!!')).map((l) => l.slice(3).replace(/^"|"$/g, '')).filter((f) => !/^(node_modules|dist|release|tools\/out|public\/assets\/stream\/voice)\//.test(f));
  if (left.length) die(`git に入れていない物が残っている。消さなかった：\n  ${left.join('\n  ')}`);
  // 部品と写した録音は、git が知らない物なので、先に消す（もとの場所の物は、別にある）
  for (const d of ['node_modules', ...LOCAL]) {
    const p = path.join(dir, d);
    if (!fs.existsSync(p)) continue;
    if (fs.lstatSync(p).isSymbolicLink()) die(`リンクになっている。手で外すこと：${p}`);
    fs.rmSync(p, { recursive: true, force: true });
  }
  git(MAIN, 'worktree', 'remove', dir);
  console.log(`片づけた：${dir}（ブランチ ${name} は残っている）`);
} else die('使い方：npm run worktree -- add 名前 ／ setup ／ list ／ remove 名前');
