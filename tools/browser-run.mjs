// 1 回の画面テストで起動した子プロセスと、専用の一時プロファイルだけを片付ける。
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const windows = process.platform === 'win32';

function stop(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  // 普段使うブラウザや並行テストを巻き込まないよう、起動した PID のツリーだけを対象にする。
  if (windows) {
    const taskkill = path.join(process.env.SystemRoot || 'C:/Windows', 'System32', 'taskkill.exe');
    const result = spawnSync(taskkill, ['/T', '/F', '/PID', String(child.pid)], {
      windowsHide: true, stdio: 'ignore', timeout: 5000,
    });
    if (result.status === 0) return;
  } else {
    try { process.kill(-child.pid, 'SIGKILL'); return; } catch { /* 終了済みの場合もある */ }
  }
  child.kill('SIGKILL');
}

export function browserRun(prefix) {
  if (!['mdcheck-', 'mdproof-', 'mdungeon-smoke-'].includes(prefix)) throw new Error('不明なテスト名');
  const temp = fs.realpathSync(os.tmpdir());
  const profile = fs.mkdtempSync(path.join(temp, prefix));
  const original = fs.lstatSync(profile, { bigint: true });
  const children = [];
  let closing;
  let browserSocket;
  let done = false;

  async function start(exe, args, options) {
    if (closing || done) throw new Error('テストは終了済み');
    const child = spawn(exe, args, { ...options, detached: !windows, windowsHide: true });
    const exited = new Promise(resolve => child.once('close', resolve));
    children.unshift({ child, exited });
    await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('spawn', resolve);
    });
    return child;
  }

  // ポート 0 では、ブラウザが選んだ接続先を専用フォルダから取得できる。
  // 指定ポートの既存ブラウザに終了指示を送ることはしない。
  async function startBrowser(exe, args, port = 0) {
    await start(exe, [
      '--user-data-dir=' + profile, '--remote-debugging-port=' + port, ...args,
    ], { stdio: 'ignore' });
    if (port) return port;
    const file = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 200; i++) {
      if (fs.existsSync(file)) {
        const [number, endpoint] = fs.readFileSync(file, 'utf8').split(/\r?\n/);
        if (/^\d{1,5}$/.test(number) && /^\/devtools\/browser\/[a-f0-9-]+$/i.test(endpoint)) {
          browserSocket = 'ws://127.0.0.1:' + number + endpoint;
          return Number(number);
        }
      }
      // Edge の起動プロセスが先に終了しても、引き継ぎ先を待つ。
      await delay(100);
    }
    throw new Error('テスト用ブラウザの起動を確認できません');
  }

  async function requestBrowserExit() {
    if (!browserSocket) return;
    const socket = new WebSocket(browserSocket);
    await new Promise(resolve => {
      const timer = setTimeout(() => { socket.close(); resolve(); }, 5000);
      const end = () => { clearTimeout(timer); resolve(); };
      socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
      socket.onclose = socket.onerror = end;
    });
    // ファイルの保存が終わる前にプロセスを止めない。
    await Promise.race([children[0].exited, delay(2500, null, { ref: false })]);
  }

  function stopChildren() {
    for (const { child } of children) {
      try { stop(child); } catch (e) { console.warn('テスト用プロセスの停止失敗', e.code); }
    }
  }

  function removeOnce() {
    const current = fs.lstatSync(profile, { bigint: true, throwIfNoEntry: false });
    if (!current) return;
    if (!current.isDirectory() || current.dev !== original.dev || current.ino !== original.ino ||
        path.dirname(fs.realpathSync(profile)) !== temp) throw new Error('一時フォルダの入れ替わりを検出');
    // Windows はブラウザ終了後もしばらくファイルをロックする。
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
  }

  // Edge・Chrome は、起動したプロセスから別のプロセスへ引き継ぐことがあり、PID のツリーでは止まらない。
  // 専用フォルダの名前は、この回だけのものなので、それを使っているプロセスだけを止める（2026-12-24）
  function stopByProfile() {
    const tag = path.basename(profile);
    if (windows) {
      spawnSync('powershell', ['-NoProfile', '-Command',
        `Get-CimInstance Win32_Process -Filter "Name='msedge.exe' or Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${tag}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`],
      { windowsHide: true, stdio: 'ignore', timeout: 20000 });
    } else spawnSync('pkill', ['-f', tag], { stdio: 'ignore', timeout: 5000 });
  }

  // PC が混んでいると、ロックが removeOnce の待ち（約 7 秒）より長く残る。その間だけ、間をあけてやり直す。
  async function removeWhenUnlocked() {
    for (let i = 0; i < 5; i++) {
      try { removeOnce(); return; } catch (e) {
        if (!['EPERM', 'EBUSY', 'EACCES', 'ENOTEMPTY'].includes(e.code)) return;   // 最後の remove() が知らせる
        if (i === 0) stopByProfile();
        await delay(1000);
      }
    }
  }

  function remove() {
    try {
      removeOnce();
    } catch (e) {
      console.warn('テスト用フォルダを残しました', profile, e.code ?? e.message);
      if (!process.exitCode) process.exitCode = 1;
    }
  }

  function finish() {
    if (done) return;
    done = true;
    process.off('exit', onExit);
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', terminate);
    remove();
  }
  function onExit() { stopChildren(); finish(); }
  function interrupt() { void close().finally(() => process.exit(130)); }
  function terminate() { void close().finally(() => process.exit(143)); }
  process.once('exit', onExit);
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', terminate);

  function close() {
    return closing ??= (async () => {
      try { await requestBrowserExit(); } catch { /* プロセス単位の停止に進む */ }
      stopChildren();
      await Promise.race([Promise.all(children.map(c => c.exited)), delay(5000, null, { ref: false })]);
      await removeWhenUnlocked();
      finish();
    })();
  }
  return { profile, start, startBrowser, close };
}
