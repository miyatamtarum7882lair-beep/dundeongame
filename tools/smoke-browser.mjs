// File: tools/smoke-browser.mjs
// 実際のゲームを、ブラウザで起動して確かめる（2026-12-04）。npm run smoke
//   ロジックのテスト（run-tests.mjs）では通らない、画面描画・UI・main.js のイベント配線を通す。
//   1. vite の開発サーバーを立てる → 2. Edge / Chrome を見えない状態で開く（DevTools の口で操る。追加の部品は要らない）
//   3. タイトル → 「冒険を始める」→ 拠点 → ステージごとに入って、主人公を数十歩動かす（敵の番・戦闘・演出が回る）
//   4. そのあいだのエラー（例外・console.error）を集めて、あれば失敗。画面を tools/out/smoke/ に撮る
//   ブラウザの場所：環境変数 SMOKE_BROWSER（無ければ、Edge・Chrome のふつうの場所を探す）
//   引数：--stages dungeon,meadow（既定は全ステージ）・--steps 40（1 ステージで歩く数）・--keep（ブラウザを閉じない）・--self-check（わざと例外を起こして、拾えるか確かめる）
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tools', 'out', 'smoke');
const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : def; };
const STAGES = arg('stages', 'dungeon,meadow,district,mansion,brothel').split(',').filter(Boolean);
const STEPS = Number(arg('steps', 40));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 空いているポート（前の回のブラウザ・サーバーが残っていても、ぶつからない） */
const freePort = () => new Promise((resolve) => { const srv = net.createServer(); srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); }); });
/** 子プロセスを、その子ごと止める（ブラウザは中で何本も立つ） */
function killTree(p) {
  if (!p?.pid || p.exitCode != null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(p.pid)], { stdio: 'ignore' });
  else { try { process.kill(-p.pid, 'SIGKILL'); } catch { try { p.kill('SIGKILL'); } catch {} } }
}

function findBrowser() {
  const cands = [
    process.env.SMOKE_BROWSER,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  ].filter(Boolean);
  return cands.find((p) => fs.existsSync(p)) ?? null;
}

/** 子プロセスの出力に、ある文字が出るまで待つ */
function waitOutput(proc, re, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`待ちきれなかった：${re}`)), ms);
    const on = (d) => { if (re.test(String(d))) { clearTimeout(t); resolve(); } };
    proc.stdout?.on('data', on);
    proc.stderr?.on('data', on);
  });
}

async function fetchJson(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); } catch {}
    await sleep(250);
  }
  throw new Error(`つながらない：${url}`);
}

/** DevTools の口（WebSocket）。send(method, params) → 結果。on(event, fn) */
function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const wait = new Map();
  const subs = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && wait.has(m.id)) { const { resolve, reject } = wait.get(m.id); wait.delete(m.id); m.error ? reject(new Error(m.error.message)) : resolve(m.result); }
    else if (m.method) for (const fn of subs.get(m.method) ?? []) fn(m.params);
  };
  return {
    open: new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }),
    send: (method, params = {}) => new Promise((resolve, reject) => { const k = ++id; wait.set(k, { resolve, reject }); ws.send(JSON.stringify({ id: k, method, params })); }),
    on: (method, fn) => subs.set(method, [...(subs.get(method) ?? []), fn]),
    close: () => ws.close()
  };
}

async function main() {
  const browser = findBrowser();
  if (!browser) { console.log('smoke: Edge / Chrome が見つからない（SMOKE_BROWSER で場所を指定できる）'); process.exit(2); }
  fs.mkdirSync(OUT, { recursive: true });
  const procs = [];
  const errors = [];
  let profile = null;
  const cleanup = () => {
    for (const p of procs) killTree(p);
    procs.length = 0;
    // Edge・Chrome は、起動したプロセスから別のプロセスへ引き継ぐことがある：使い捨ての設定フォルダの名前で見分けて、残りも止める
    if (profile && process.platform === 'win32') {
      const tag = path.basename(profile);
      spawnSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match '${tag}' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`], { stdio: 'ignore' });
    } else if (profile) spawnSync('pkill', ['-f', path.basename(profile)], { stdio: 'ignore' });
    if (profile) { try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} profile = null; }
  };
  const VITE_PORT = await freePort();
  const CDP_PORT = await freePort();
  process.on('exit', cleanup);
  try {
    // 1. 開発サーバー
    const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
    const vite = spawn(process.execPath, [viteBin, '--port', String(VITE_PORT), '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
    procs.push(vite);
    await waitOutput(vite, /ready|Local:/i, 30000);
    // 2. ブラウザ（見えない状態・使い捨ての設定フォルダ）
    profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mdungeon-smoke-'));
    const br = spawn(browser, [
      '--headless=new', `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${profile}`, '--window-size=1280,720',
      '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--no-default-browser-check', 'about:blank'
    ], { stdio: 'ignore', detached: process.platform !== 'win32' });
    procs.push(br);
    const targets = await fetchJson(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const page = targets.find((t) => t.type === 'page');
    const c = cdp(page.webSocketDebuggerUrl);
    await c.open;
    c.on('Runtime.exceptionThrown', (p) => errors.push(`例外：${p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text}`));
    c.on('Runtime.consoleAPICalled', (p) => { if (p.type === 'error') errors.push(`console.error：${p.args.map((a) => a.value ?? a.description ?? '').join(' ')}`); });
    c.on('Log.entryAdded', (p) => { if (p.entry.level === 'error' && !/favicon/.test(p.entry.url ?? '')) errors.push(`ログ：${p.entry.text} ${p.entry.url ?? ''}`); });
    await c.send('Runtime.enable');
    await c.send('Log.enable');
    await c.send('Page.enable');
    const evalJs = async (expr) => {
      const r = await c.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`評価に失敗：${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
      return r.result.value;
    };
    const shot = async (name) => {
      const r = await c.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(r.data, 'base64'));
    };
    const step = (label) => console.log(`  ${label}${errors.length ? `（エラー ${errors.length}）` : ''}`);

    // 3. タイトル
    await c.send('Page.navigate', { url: `http://localhost:${VITE_PORT}/` });
    for (let i = 0; i < 60 && !(await evalJs('Boolean(window.__game)').catch(() => false)); i++) await sleep(500);
    if (!(await evalJs('Boolean(window.__game)'))) throw new Error('ゲームが起動しない（window.__game が無い）');
    await sleep(1500);
    await shot('0-title');
    if (process.argv.includes('--self-check')) await evalJs(`setTimeout(() => { throw new Error('smoke self-check'); }, 0); true`);   // 拾えるかの確かめ（わざと例外を起こす）
    step('タイトル');
    const clicked = await evalJs(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('冒険を始める')); if (b) b.click(); return Boolean(b); })()`);
    if (!clicked) throw new Error('「冒険を始める」が無い');
    await sleep(1500);
    await shot('1-base');
    step('拠点');
    // 設定（セーブデータの欄まで開いて撮る）→ 閉じる
    await evalJs(`(() => { window.__game.openMenu('settings'); return true; })()`);
    await sleep(600);
    await evalJs(`(() => { const h = [...document.querySelectorAll('*')].find((x) => x.children.length === 0 && x.textContent === 'セーブデータ'); h?.scrollIntoView({ block: 'center' }); return Boolean(h); })()`).then((ok) => { if (!ok) errors.push('設定に「セーブデータ」の欄が無い'); });
    await sleep(300);
    await shot('1-settings');
    await evalJs(`(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`);
    await sleep(400);
    step('設定');
    // チャームポイントの編集画面（ui/charmArt.js）→ Esc で閉じる
    await evalJs(`(() => { window.__game.openCharmEditor(); return true; })()`);
    await sleep(1200);
    await shot('1-charm-editor');
    await evalJs(`(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; })()`);
    await sleep(400);
    step('チャームポイントの編集');
    // 4. ステージごと
    for (const [k, st] of STAGES.entries()) {
      await evalJs(`(() => { const g = window.__game; g.save.currentRun.hero.level = Math.max(g.save.currentRun.hero.level ?? 1, 300); g.enterStage('${st}'); return true; })()`);
      await sleep(1500);
      // 歩く：開いている向きへ（選択・演出の最中は待つ）。戦闘・敵の番・演出が回る
      const walked = await evalJs(`(async () => {
        const g = window.__game; const ex = g.exploration; const dirs = [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
        let n = 0;
        for (let i = 0; i < ${STEPS}; i++) {
          if (g.combat.defeated || g.recapView?.active?.()) break;
          const d = dirs[(i + Math.floor(Math.random() * 3)) % dirs.length];
          try { if (ex.doMove(d[0], d[1], false)) n++; } catch (e) { console.error('doMove: ' + (e && e.stack || e)); break; }
          await new Promise((r) => setTimeout(r, 120));
        }
        return n;
      })()`);
      await sleep(1200);
      await shot(`${2 + k}-${st}`);
      step(`${st}：${walked} 歩`);
      // 出てきた画面（選択・回想など）を閉じる
      await evalJs(`(() => { const g = window.__game; if (g.recapView?.active?.()) g.recapView.clear(); return true; })()`);
    }
    if (process.argv.includes('--keep')) { console.log('  --keep：ブラウザを開いたまま（Ctrl+C で終わる）'); await new Promise(() => {}); }
    c.close();
  } catch (e) {
    errors.push(`進められなかった：${e.message}`);
  } finally {
    cleanup();
  }
  console.log(`画面：${path.relative(ROOT, OUT)}`);
  if (errors.length) {
    console.log(`smoke: エラー ${errors.length} 件`);
    for (const e of [...new Set(errors)].slice(0, 30)) console.log(`  - ${e.slice(0, 400)}`);
    process.exit(1);
  }
  console.log('smoke: ok');
  process.exit(0);
}

main();
