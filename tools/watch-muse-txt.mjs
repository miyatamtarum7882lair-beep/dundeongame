// Muse が .js.txt として届けた更新版を、置かれたら自動で元の .js へ差し替える常駐道具。
//
// 使い方（M_dangeon のルートで、VS Code のターミナルを1つ開いて）:
//   node tools/watch-muse-txt.mjs
// 止めるときは Ctrl+C。VS Code のフォルダを開いたときに自動起動させる設定は
// 別途 .vscode/tasks.json に書く（初回だけ VS Code が自動タスクの許可を聞いてくる）。
//
// 安全策（apply-muse-txt.mjs と同じ考え方）:
// - 対象は src/ 配下の *.js.txt だけ。対応する .js が無いものは、新規ファイルとして
//   そのまま .js の名前で置く（2026-12-23 拡張。ユーザーの指示。duoPinchFx.js.txt が
//   差し替えられず残った件を受けて）。
// - 書き込み途中のファイルを掴まないよう、サイズと更新時刻が
//   2回続けて同じになってから差し替える。
// - .js の方が .js.txt より新しい場合は、手編集を上書きしないよう差し替えず、
//   その旨を1回だけ表示する（手動で apply-muse-txt.mjs --force を使う）。
// - 差し替え前の .js は tools/out/muse-txt-backup/<日時>/ の下に残す。

import { readdir, stat, copyFile, rename, mkdir } from 'node:fs/promises';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const srcDir = join(root, 'src');
const seen = new Map(); // txt path -> "size:mtimeMs"（安定確認用）
const warned = new Set();

async function walk(dir) {
  const out = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(p));
    else if (entry.name.endsWith('.js.txt')) out.push(p);
  }
  return out;
}

async function tick() {
  const candidates = await walk(srcDir);
  const alive = new Set(candidates);
  for (const key of seen.keys()) if (!alive.has(key)) seen.delete(key);
  for (const key of warned) if (!alive.has(key)) warned.delete(key);

  for (const txt of candidates) {
    const js = txt.slice(0, -'.txt'.length);
    const rel = relative(root, js);
    let txtStat;
    try {
      txtStat = await stat(txt);
    } catch {
      continue; // 消えた直後
    }
    let jsStat = null;
    try {
      jsStat = await stat(js);
    } catch {
      jsStat = null; // 対応する .js が無い＝新規ファイル
    }
    if (jsStat && jsStat.mtimeMs > txtStat.mtimeMs) {
      if (!warned.has(txt)) {
        warned.add(txt);
        console.log(`- ${rel}: .js の方が新しいので自動差し替えしません（手編集保護）。上書きするなら node tools/apply-muse-txt.mjs --apply --force`);
      }
      continue;
    }
    const sig = `${txtStat.size}:${txtStat.mtimeMs}`;
    if (seen.get(txt) !== sig) {
      seen.set(txt, sig); // まだ書き込み途中かもしれない。次の巡回で安定を確認する
      continue;
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const backup = join(root, 'tools', 'out', 'muse-txt-backup', stamp, rel);
    try {
      if (jsStat) {
        await mkdir(dirname(backup), { recursive: true });
        await copyFile(js, backup);
      }
      await rename(txt, js);
      seen.delete(txt);
      console.log(jsStat
        ? `- ${rel}: 自動で差し替えました（${jsStat.size} → ${txtStat.size} bytes、元は tools/out/muse-txt-backup/${stamp}/${rel}）`
        : `- ${rel}: 新規ファイルとして置きました（${txtStat.size} bytes）`);
    } catch (err) {
      console.log(`- ${rel}: 差し替えに失敗しました（${err.code ?? err.message}）。次の巡回で再試行します`);
    }
  }
}

console.log('src/ 配下の .js.txt を見張っています。置かれたら自動で .js に差し替えます。止めるには Ctrl+C。');
await tick();
setInterval(() => { tick().catch(() => {}); }, 2000);
