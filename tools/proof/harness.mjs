// File: tools/proof/harness.mjs
// 撮り直せる確認（2026-12-21）：開発サーバーと Chrome（画面なし）を立てて、止められる時計（virtualTime.js）でゲームを動かし、決まった時刻の絵を撮る。
//   使うのは tools/proof.mjs。場面は tools/proof/scenes.mjs。
import { browserRun } from '../browser-run.mjs';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** ページの中の式の頭に付ける：g・ex・c */
export const G = 'const g = window.__game; const ex = g.exploration; const c = g.combat;';

/** 空いているポートを 1 つ（前の確認の Chrome が、まだ閉じきっていないことがあるので、毎回、空きを探す） */
const freePort = () => new Promise((resolve, reject) => { const srv = net.createServer(); srv.once('error', reject); srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); }); });

export async function launch({ vitePort = 0, cdpPort = 0, width = 1920, height = 1080, realTime = false, chromePath = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' } = {}) {
  if (!vitePort) vitePort = await freePort();
  const session = browserRun('mdproof-');
  try {
    return await connect(session, { vitePort, cdpPort, width, height, realTime, chromePath });
  } catch (error) {
    await session.close();
    throw error;
  }
}

async function connect(session, { vitePort, cdpPort, width, height, realTime, chromePath }) {
  // 2026-12-22：ファイルを見張らない開発サーバー（viteServer.mjs）。測っているあいだに src を直しても、ページが読み直されない
  const vite = await session.start(process.execPath, [path.join(HERE, 'viteServer.mjs'), String(vitePort)], { cwd: path.join(HERE, '..', '..'), stdio: ['ignore', 'pipe', 'pipe'] });
  let viteLog = '';
  vite.stdout.on('data', (d) => { viteLog += d; });
  vite.stderr.on('data', (d) => { viteLog += d; });
  // 「Local」では見ない：失敗の文にも、フォルダの名前（AppData/Local）が入っていて、立っていないのに進んでいた（2026-12-25）
  for (let i = 0; i < 80 && !/localhost:/.test(viteLog); i++) await sleep(250);
  if (!/localhost:/.test(viteLog)) throw new Error(`開発サーバーが立たない（ポート ${vitePort}）：${viteLog.slice(-300)}`);

  cdpPort = await session.startBrowser(chromePath, ['--headless=new', `--window-size=${width},${height}`,
    '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check', 'about:blank'], cdpPort);
  let target = null;
  for (let i = 0; i < 80 && !target; i++) {
    await sleep(250);
    try { target = (await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* まだ */ }
  }
  if (!target) throw new Error('Chrome に接続できない');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0;
  const pending = new Map();
  const problems = [];
  const inflight = new Set();   // 通信中の読みこみ（絵・スクリプト・fetch。音と動画の流しこみは数えない）
  const note = (kind, text) => { problems.push({ kind, text }); };
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Network.requestWillBeSent') { if (!['Media', 'WebSocket', 'EventSource'].includes(m.params.type) && !/^(data|blob):/.test(m.params.request.url)) inflight.add(m.params.requestId); return; }
    if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') { inflight.delete(m.params.requestId); return; }
    if (m.method === 'Runtime.exceptionThrown') note('例外', m.params.exceptionDetails.exception?.description?.split('\n').slice(0, 3).join(' / ') ?? m.params.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(m.params.type)) note('console.error', m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400 && !/favicon/.test(m.params.response.url)) note('読み込み失敗', `${m.params.response.status} ${m.params.response.url}`);
  });
  const send = (method, params = {}) => new Promise((resolve) => { const id = ++seq; pending.set(id, resolve); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  if (!realTime) await send('Page.addScriptToEvaluateOnNewDocument', { source: fs.readFileSync(path.join(HERE, 'virtualTime.js'), 'utf8') });   // realTime：本物の時計のまま（音の途切れや、重さを見るとき）

  /** ページの中で式を評価する（返り値は JSON にできる値） */
  async function run(expr) {
    const r = await send('Runtime.evaluate', { expression: `(async () => { window.__vt?.enter(); try { ${expr} } finally { window.__vt?.leave(); } })()`, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) note('場面の式', `${r.result.exceptionDetails.exception?.description?.split('\n')[0]} ← ${expr.slice(0, 90)}`);
    return r.result?.result?.value;
  }
  const mouse = (type, x, y, buttons) => send('Input.dispatchMouseEvent', { type, x, y, button: buttons || type !== 'mouseMoved' ? 'left' : 'none', buttons, clickCount: 1 });

  /**
   * 場面をひとつ、まっさらなページから始める。返り値 p：場面の中で使う道具
   *   p.step(秒)・p.shot(名前, { clip })・p.run(式)・p.press/move/release(x, y)・p.key(字, コード)・p.t（場面を始めてからの秒）
   */
  async function open({ seed = 1, stage = 'dungeon', warmSec = 4, outDir, prefix = '', clip = null, scale = 0.5, tips = false, coarse = Boolean(process.env.PROOF_COARSE) }) {   // tips：はじめての案内を出す（ふだんは出さない。絵が変わり、途中で止まるため）
    // 前の場面のセーブを残さない：前のページが、閉じるときにセーブを書くので、先に、書けないようにしてから消す
    //   （別のページへ移ってから消すと、閉じる処理が、あとから書くことがある）
    await run('try { Storage.prototype.setItem = () => {}; localStorage.clear(); sessionStorage.clear(); } catch (e) {} return 1;');
    await send('Page.navigate', { url: `http://localhost:${vitePort}/${tips ? '' : '?tips=off'}` });
    inflight.clear();
    for (let i = 0; i < 120 && !(await run('return Boolean(window.__game && window.__vt)')); i++) await sleep(250);
    for (let i = 0; i < 400 && inflight.size > 0; i++) await sleep(10);
    await sleep(400);   // 読みこみの残りが落ち着くまで（時計は、まだ 0 のまま）
    await run(`window.__vt.seed(${seed}); window.__vt.start(); return 1;`);
    if (coarse) await run("window.__game.save.settings.mapFine = false; window.dispatchEvent(new Event('resize')); return 1;");   // マップを 1280×720 で（2026-12-30。設定「細かく描く」を切ったとき。環境変数 PROOF_COARSE=1 でも）
    // 1 コマずつ進める。コマのあとに、通信中の読みこみ（あとから読むスクリプトも）が終わるまで待つ：
    //   「頼んだコマのつぎのコマには、もう届いている」と決まるので、読みこみの速さで、できごとのコマがずれない
    const FRAME = 1000 / 60;
    const idle = async () => {
      let waited = false;
      for (let i = 0; i < 1500 && inflight.size > 0; i++) { waited = true; await sleep(2); }
      if (inflight.size > 0) inflight.clear();   // 終わらない通信：あきらめて進む
      if (waited) await run('await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); }); await window.__vt.settle(); return 1;');
    };
    // fps：1 秒のコマ数（ふつうは 60。30 や 144 で進めると、コマ数に左右される動き・粒の出方が分かる）
    const stepRaw = async (sec, fps = 60) => {
      const frame = fps === 60 ? FRAME : 1000 / fps;
      const n = Math.max(1, Math.round((sec * 1000) / frame));
      for (let i = 0; i < n; i++) { await run(`await window.__vt.step(${frame}, ${frame}); return 1;`); await idle(); }
    };
    await stepRaw(0.5);
    await run(`for (const b of document.querySelectorAll('button')) if (b.textContent.match(/冒険を始める|続きから/)) b.click(); return true;`);
    await stepRaw(1.5);   // 題名から拠点へ
    let t = 0;
    const shots = [];
    const p = {
      G,
      get t() { return t; },
      shots,
      /** 乱数を、種から作り直す（場面の大事なところの直前に） */
      seed: (n = seed) => run(`window.__vt.seed(${n}); return 1;`),
      problems,
      run,
      async step(sec, { fps = 60 } = {}) { await stepRaw(sec, fps); t += sec; },
      async shot(name, o = {}) {
        const c = o.clip ?? clip ?? { x: 0, y: 0, width, height };
        const r = await send('Page.captureScreenshot', { format: 'png', clip: { ...c, scale: o.scale ?? scale } });
        const file = path.join(outDir, `${prefix}${name}.png`);
        fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
        shots.push({ name: `${prefix}${name}`, file, t });
        return file;
      },
      press: (x, y) => mouse('mousePressed', x, y, 1),
      move: (x, y, held = true) => mouse('mouseMoved', x, y, held ? 1 : 0),
      release: (x, y) => mouse('mouseReleased', x, y, 0),
      async key(key, code, vk) {
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk });
        await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
      }
    };
    if (stage) {
      await run(`${G} window.__vt.seed(${seed}); g.enterStage(${JSON.stringify(stage)}); return 1;`);   // 階を作る直前に、種を入れ直す（拠点までの読みこみの順で、乱数の順がずれても、階は同じになる）
      // 階の絵が読みこまれるまで：はじめの数コマで、絵を頼ませて、本物の時間で待つ。それから、決まった長さだけ進める
      await p.step(0.25);
      await sleep(1500);
      // 入口の技能選択で時刻が止まるため、冒険中の場面では先頭を選ぶ。
      if (await run(`${G} return g.clock.reasons.has('runSkill');`)) await p.key('1', 'Digit1', 49);
      await p.step(warmSec - 0.25);
      await sleep(300);
      await run(`window.__vt.seed(${seed}); return 1;`);
      t = 0;
    }
    return p;
  }

  /** 本物の時計で、ゲームを開く（realTime: true のとき）。題名の画面から、拠点へ */
  async function live() {
    await send('Page.navigate', { url: `http://localhost:${vitePort}/?tips=off` });
    for (let i = 0; i < 120 && !(await run('return Boolean(window.__game)')); i++) await sleep(250);
    await sleep(800);
    await mouse('mousePressed', 5, 5, 1); await mouse('mouseReleased', 5, 5, 0);   // 音は、1 回さわってから鳴る
    const shot = async (file, scale = 0.5) => { const r = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale } }); fs.writeFileSync(file, Buffer.from(r.result.data, 'base64')); };
    return { run, G, shot, sleep, problems };
  }

  /** ゲームを始めずに、src のファイルだけを使えるページ（曲を書き出して測る道具 bgm-render.mjs 用） */
  async function blank() {
    await send('Page.navigate', { url: `http://localhost:${vitePort}/src/core/bgmTheory.js` });
    await sleep(300);
    return { run };
  }

  async function close() {
    try { ws.close(); } catch { /* もう閉じている */ }
    await session.close();
  }
  return { open, live, blank, close, problems, width, height };
}
