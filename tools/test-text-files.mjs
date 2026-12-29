// File: tools/test-text-files.mjs
// 文字の形の確かめ（2026-12-29）：コード・表・書類が、UTF-8（BOM なし）・LF で、文字が化けていないこと。
//   Windows PowerShell 5.1 の Set-Content などで書くと、日本語が化けたり BOM が付いたりする。何人もの AI で書くので、機械で見つける
//   見るのは、git が知っているファイルと、新しく作ったコード（src・tools・docs・electron とルートの設定）だけ。資料は読まない（凍結したパックと、エディターの設定も見ない）
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', ['-C', ROOT, '-c', 'core.quotepath=off', ...a], { encoding: 'utf8', maxBuffer: 1e8 }).split('\0').filter(Boolean);
if (!fs.existsSync(path.join(ROOT, '.git'))) { console.log('test-text-files：git の外なので、飛ばす'); process.exit(0); }

const TEXT = /\.(js|mjs|cjs|css|html|json|md|csv|txt)$/;
const CRLF_OK = /\.(bat|cmd|ps1)$/;
const tracked = git('ls-files', '-z');
const fresh = git('ls-files', '-z', '--others', '--exclude-standard', '--', 'src', 'tools', 'docs', 'electron', 'AGENTS.md', 'CLAUDE.md');
const files = [...new Set([...tracked, ...fresh])].filter((f) => TEXT.test(f) && !/^(mdungeon_pack|\.vscode)\//.test(f) && fs.existsSync(path.join(ROOT, f)));

/** 化けた日本語によく出る並び（UTF-8 を、日本語の Windows の文字コードで読み違えたもの） */
const BROKEN = /\uFFFD|繧[ｰ-ﾟ]|縺[ｰ-ﾟ�]|譁[・ｰ-ﾟ]|(?:[繧縺][^\s]){6}/;
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const bad = [];
for (const f of files) {
  const buf = fs.readFileSync(path.join(ROOT, f));
  let s;
  try { s = utf8.decode(buf); } catch { bad.push(`${f}：UTF-8 でない`); continue; }
  if (s.charCodeAt(0) === 0xFEFF) bad.push(`${f}：BOM が付いている`);
  if (s.includes('\r\n') && !CRLF_OK.test(f)) bad.push(`${f}：改行が CRLF`);
  if (f !== 'tools/test-text-files.mjs') {
    const at = s.split('\n').findIndex((l) => BROKEN.test(l));
    if (at >= 0) bad.push(`${f}:${at + 1}：文字が化けている`);
  }
}
assert.deepEqual(bad, [], `直す：\n${bad.join('\n')}`);

// 決まりの書類：Codex が読む上限（32 KiB）より十分小さく、書いてある場所と命令が、本当にある
{
  const s = fs.readFileSync(path.join(ROOT, 'AGENTS.md'), 'utf8');
  assert.ok(Buffer.byteLength(s) < 16 * 1024, `AGENTS.md は短く（いま ${Buffer.byteLength(s)} バイト。上限 16 KiB）`);
  assert.equal(fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8').trim(), '@AGENTS.md', 'CLAUDE.md は、AGENTS.md を読むだけ');
  const scripts = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts;
  for (const doc of ['AGENTS.md', 'docs/teamwork.md']) {
    const t = fs.readFileSync(path.join(ROOT, doc), 'utf8');
    for (const m of t.matchAll(/\]\(([^)#]+)\)/g)) if (!/^https?:/.test(m[1])) assert.ok(fs.existsSync(path.resolve(ROOT, path.dirname(doc), m[1])), `${doc}：リンク先がある：${m[1]}`);
    for (const m of t.matchAll(/npm run ([\w:-]+)/g)) assert.ok(scripts[m[1]], `${doc}：命令がある：${m[1]}`);
    for (const m of t.matchAll(/tools\/[\w-]+\.mjs/g)) assert.ok(fs.existsSync(path.join(ROOT, m[0])), `${doc}：道具がある：${m[0]}`);
  }
  assert.ok(Buffer.byteLength(fs.readFileSync(path.join(ROOT, 'AI_HANDOFF_CURRENT.md'))) < 90 * 1024, 'AI_HANDOFF_CURRENT.md が長い：古いログを docs/handoff/ へ移す（docs/teamwork.md）');
}
console.log(`text files: ok（${files.length} ファイル）`);
