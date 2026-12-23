// Muse が .js.txt として届けた更新版を、元の .js へ一括で差し替える道具。
//
// 使い方（M_dangeon のルートで）:
//   node tools/apply-muse-txt.mjs          … 何が差し替わるか一覧だけ表示（変更なし）
//   node tools/apply-muse-txt.mjs --apply  … 実際に差し替える
//
// 安全策:
// - 対象は src/ 配下の *.js.txt だけ。対応する .js が無いものは、新規ファイルとして
//   そのまま .js の名前で置く（2026-12-23 拡張。ユーザーの指示。見張り道具とそろえた）。
// - .js の方が .js.txt より新しい場合は、差し替え後に手で編集した可能性があるため止める
//   （上書きしてよいと分かっているときだけ --force を付ける）。
// - 差し替え前の .js は tools/out/muse-txt-backup/<日時>/ の下に同じ相対パスで残す
//   （tools/out/ は .gitignore 済みなので、コミットに混ざらない）。
// - 差し替えが済んだ .js.txt は削除する（残すと次回また候補に出るため）。

import { readdir, stat, copyFile, rename, mkdir } from 'node:fs/promises';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const srcDir = join(root, 'src');
const apply = process.argv.includes('--apply');
const force = process.argv.includes('--force');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const backupDir = join(root, 'tools', 'out', 'muse-txt-backup', stamp);

async function walk(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(p));
    else if (entry.name.endsWith('.js.txt')) out.push(p);
  }
  return out;
}

const candidates = await walk(srcDir);
if (candidates.length === 0) {
  console.log('src/ 配下に .js.txt はありません。差し替え待ちのファイルはありません。');
  process.exit(0);
}

let blocked = 0;
for (const txt of candidates) {
  const js = txt.slice(0, -'.txt'.length);
  const rel = relative(root, js);
  let jsStat = null;
  try {
    jsStat = await stat(js);
  } catch {
    jsStat = null; // 対応する .js が無い＝新規ファイル
  }
  const txtStat = await stat(txt);
  if (!jsStat) {
    if (!apply) {
      console.log(`- ${rel}: 新規ファイルとして置きます（${txtStat.size} bytes）`);
      continue;
    }
    await rename(txt, js);
    console.log(`- ${rel}: 新規ファイルとして置きました（${txtStat.size} bytes）`);
    continue;
  }
  if (!force && jsStat.mtimeMs > txtStat.mtimeMs) {
    console.log(`- ${rel}: .js の方が新しいので止めました（手編集を上書きしないため）。上書きしてよければ --force`);
    blocked++;
    continue;
  }
  if (!apply) {
    console.log(`- ${rel}: 差し替え候補（${jsStat.size} → ${txtStat.size} bytes）`);
    continue;
  }
  const backup = join(backupDir, rel);
  await mkdir(dirname(backup), { recursive: true });
  await copyFile(js, backup);
  await rename(txt, js);
  console.log(`- ${rel}: 差し替えました（元は tools/out/muse-txt-backup/${stamp}/${rel}）`);
}

if (!apply) {
  console.log('\nまだ何も変更していません。実行するには --apply を付けてください。');
} else if (blocked === 0) {
  console.log('\n完了。次に依頼文を最新化するなら: node tools/sprite-prompts.mjs');
}
