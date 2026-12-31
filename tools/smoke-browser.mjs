// File: tools/smoke-browser.mjs
// 実際のゲームを、ブラウザで起動して確かめる（2026-12-04）。npm run smoke
//   ロジックのテスト（run-tests.mjs）では通らない、画面描画・UI・src/app のイベント配線を通す。
//   1. vite の開発サーバーを立てる → 2. Edge / Chrome を見えない状態で開く（DevTools の口で操る。追加の部品は要らない）
//   3. タイトル → 「冒険を始める」→ 拠点 → ステージごとに入って、主人公を数十歩動かす（敵の番・戦闘・演出が回る）
//   4. そのあいだのエラー（例外・console.error）を集めて、あれば失敗。画面を tools/out/smoke/ に撮る
//   ブラウザの場所：環境変数 SMOKE_BROWSER（無ければ、Edge・Chrome のふつうの場所を探す）
//   引数：--no-companions（仲間の場面を飛ばす）・--stages dungeon,meadow（既定は全ステージ）・--steps 40（1 ステージで歩く数）・--keep（ブラウザを閉じない）・--self-check（わざと例外を起こして、拾えるか確かめる）
//     --out 出す先（2 本に分けて同時に動かすときは、必ず別の所へ。既定は tools/out/smoke）
//     --max-ms 50（1 コマの処理の時間の上限。遅いコマ 5% の速さがこれを越えたら失敗）
//     --cpu 20（CPU を 20 倍遅くして流す。遅い PC・仮想マシンでだけ落ちるときの再現用。重さの上限は見ない。2026-12-23。--stages , --no-rite と合わせると、拠点の場面だけ）
//   画面が出る・閉じるのは、決まった秒数でなく、出た・閉じたのを確かめて待つ（waitFor・closeScreen。2026-12-23：遅い環境で、文字送りが終わらないうちに Esc を押して、前の画面が残っていた）
//   5. 動きの重さ（2026-12-04）：拠点・ステージごと・演出の多い場面で、1 コマの処理の時間（app/loop.js の perf）とコマの速さを測り、tools/out/smoke/perf.json に書く
import { browserRun } from './browser-run.mjs';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i >= 0 ? process.argv[i + 1] : def; };
const OUT = path.resolve(ROOT, arg('out', 'tools/out/smoke'));
const STAGES = arg('stages', 'dungeon,meadow,district,mansion,brothel,east,academy,lagoon').split(',').filter(Boolean);
const STEPS = Number(arg('steps', 40));
const MAX_MS = Number(arg('max-ms', 50));
const CPU = Math.max(1, Number(arg('cpu', 1)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 空いているポート（前の回のブラウザ・サーバーが残っていても、ぶつからない） */
const freePort = () => new Promise((resolve) => { const srv = net.createServer(); srv.listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); }); });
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
  const errors = [];
  const VITE_PORT = await freePort();
  const session = browserRun('mdungeon-smoke-');
  try {
    // 1. 開発サーバー
    //    2026-12-27：ファイルを見張らない形（proof と同じ）。確かめているあいだに、ほかの人が src を変えると、ページが読み直されて落ちていた
    const vite = await session.start(process.execPath, [path.join(ROOT, 'tools', 'proof', 'viteServer.mjs'), String(VITE_PORT)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    await waitOutput(vite, /localhost:/, 30000);   // 「Local」では見ない：失敗の文にも、フォルダの名前（AppData/Local）が入っている
    // 2. ブラウザ（見えない状態・使い捨ての設定フォルダ）
    const CDP_PORT = await session.startBrowser(browser, [
      '--headless=new', '--window-size=1280,720',
      '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--no-default-browser-check', 'about:blank'
    ]);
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
    if (CPU > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: CPU });
    const evalJs = async (expr) => {
      const r = await c.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`評価に失敗：${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
      return r.result.value;
    };
    // 新規セーブは「夢の選び手」も所持している。実際の入力で入口の選択を済ませてから歩く。
    const chooseStarter = async () => {
      if (!await evalJs("window.__game.clock.reasons.has('runSkill')")) return;
      for (const type of ['keyDown', 'keyUp']) {
        await c.send('Input.dispatchKeyEvent', { type, key: '1', code: 'Digit1', windowsVirtualKeyCode: 49 });
      }
      if (!await waitFor("!window.__game.clock.reasons.has('runSkill')", 3000)) throw new Error('冒険開始時のスキルを選べない');
    };
    const shot = async (name) => {
      const r = await c.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(r.data, 'base64'));
    };
    const T0 = Date.now();
    let shownErrors = 0;
    const step = (label) => {
      console.log(`  ${label}${errors.length ? `（エラー ${errors.length}）` : ''}　[${((Date.now() - T0) / 1000).toFixed(0)} 秒]`);
      for (; shownErrors < errors.length; shownErrors++) console.log(`    ! ${errors[shownErrors].slice(0, 400)}`);   // 途中で止まっても、何が起きたか残るように
    };
    // 条件が成り立つまで待つ（2026-12-23）。遅い環境では、決まった秒数では足りない。成り立ったら true、ms を過ぎたら false
    const waitFor = async (expr, ms = 20000) => {
      const until = Date.now() + ms;
      for (;;) {
        if (await evalJs(`Boolean(${expr})`)) return true;
        if (Date.now() > until) return false;
        await sleep(100);
      }
    };
    /** いま時間を止めている画面の名前（ui/baseActions.js の openBaseOverlay・clock.pause の理由） */
    const pausedBy = () => evalJs(`[...window.__game.clock.reasons].join('・')`);
    const ESC = `(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true })); return true; })()`;   // 実際のキーと同じく body から（window に直接送ると、画面を閉じたあとゲームにも届いてポーズになる）
    /** 開いている画面（reason）を Esc で閉じて、閉じたのを確かめる。文字送りの途中の Esc は早送りだけなので、閉じるまで 3 回まで押す */
    const closeScreen = async (reason) => {
      const gone = `!window.__game.clock.reasons.has('${reason}')`;
      for (let i = 0; i < 3; i++) {
        if (await evalJs(gone)) return true;   // 閉じたあとの Esc は、ポーズになる
        await evalJs(ESC);
        if (await waitFor(gone, 1500)) return true;
      }
      errors.push(`画面（${reason}）が、Esc を 3 回押しても閉じない`);
      return false;
    };
    /** 1 つ選ぶ画面（お礼のスキル・レリックなど。ui/offerCards.js）が開いていたら、選ばないで閉じる。開いたままだと時間が止まって、あとの確認が 0 になる（2026-12-28） */
    const closeOffers = async () => {
      for (let i = 0; i < 4; i++) {
        if (!(await evalJs(`(() => { const b = document.querySelector('.oc-skip') ?? document.querySelector('.oc-card'); b?.click(); return Boolean(b); })()`))) return;
        await sleep(900);
      }
    };
    // 動きの重さ（2026-12-04）：sec 秒のあいだのコマを読む。work：1 コマの処理（ミリ秒）・fps：コマの速さ
    const perfLog = [];
    const measurePerf = async (label, sec = 2.5) => {
      const n0 = await evalJs('window.__game?.perf?.n ?? 0');
      await sleep(sec * 1000);
      const r = await evalJs(`(() => { const p = window.__game?.perf; if (!p) return null; const k = Math.min(600, p.n - ${n0}); const w = [], gp = [];
        for (let i = 1; i <= k; i++) { const j = (p.n - i) % 600; w.push(p.work[j]); gp.push(p.gap[j]); } return { w, gp }; })()`);
      if (!r || !r.w.length) return null;
      const sorted = [...r.w].sort((a, b) => a - b);
      const avg = (a) => a.reduce((t, v) => t + v, 0) / a.length;
      const res = { label, frames: r.w.length, fps: Math.round(1000 / Math.max(1, avg(r.gp))), workAvg: +avg(r.w).toFixed(1), workP95: +sorted[Math.floor(sorted.length * 0.95)].toFixed(1), workMax: +sorted.at(-1).toFixed(1) };
      perfLog.push(res);
      step(`重さ（${label}）：${res.fps} fps・1 コマ 平均 ${res.workAvg} ms・遅いコマ ${res.workP95} ms・最大 ${res.workMax} ms`);
      if (res.workP95 > MAX_MS && CPU === 1) errors.push(`重い（${label}）：遅いコマ 5% が ${res.workP95} ms（上限 ${MAX_MS} ms）`);
      return res;
    };

    // 2026-12-19：四角を決めて描く 2D（ui/glScene.js の glInBox）が、四角の外へ描いていないか（開発版の glSceneDebug.checkBox）。
    //   外へ描くと、GPU にためた壁や木が、その絵の上に貼られる。見つけたら、四角を広げる（ui/cellBox.js・ui/dungeonView.js の unitBox・MANSION_BOX）
    const boxWatch = (on) => evalJs(`(() => { const d = window.__game?.glSceneDebug; if (!d) return false; d.checkBox = ${on ? 'true' : 'false'}; return true; })()`);
    const boxCheck = async (label) => {
      const r = await evalJs(`(() => { const d = window.__game?.glSceneDebug; if (!d?.boxOut) return null; const o = [...d.boxOut].map(([k, v]) => k + ' ×' + v.n + '（' + v.px + ' px）'); d.boxOut.clear(); return o; })()`);
      if (r == null) { errors.push(`四角の確かめ（${label}）：glSceneDebug.boxOut が無い`); return; }
      for (const o of r.slice(0, 6)) errors.push(`四角の外へ描いている（${label}）：${o}`);
    };

    // 3. タイトル
    await c.send('Page.navigate', { url: `http://localhost:${VITE_PORT}/?tips=off` });
    const loadUntil = Date.now() + 180000;   // はじめての読みこみ（遅い PC では 1 分近くかかる）
    while (Date.now() < loadUntil && !(await evalJs('Boolean(window.__game)').catch(() => false))) await sleep(500);
    if (!(await evalJs('Boolean(window.__game)'))) throw new Error('ゲームが起動しない（window.__game が無い）');
    await sleep(1500);
    await shot('0-title');
    if (process.argv.includes('--self-check')) await evalJs(`setTimeout(() => { throw new Error('smoke self-check'); }, 0); true`);   // 拾えるかの確かめ（わざと例外を起こす）
    step('タイトル');
    // 2026-12-27：立ったマスに、たまたま武器・防具が落ちていると、拾う画面が開いて時間が止まり、そのあとの確認がまとめて落ちていた（毎回ちがうマップ）。開いたら「置いていく」で閉じる
    await evalJs(`(() => { window.__leave = 0; setInterval(() => { if (window.__game?.clock.reasons.has('pickup')) { window.__leave++; ${ESC}; } }, 150); return true; })()`);
    const clicked = await evalJs(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.match(/冒険を始める|続きから/)); if (b) b.click(); return Boolean(b); })()`);
    if (!clicked) throw new Error('「冒険を始める」が無い');
    await boxWatch(true);
    await sleep(1500);
    await shot('1-base');
    // 2026-12-06：拠点の別の場所（仲間の東屋・勇者の東屋・魔法陣・庭の舟）も撮る
    for (const [name, x, y] of [['1-camp-pavilions', 20, 15], ['1-camp-west', 4, 15], ['1-camp-circle', 7, 18], ['1-camp-garden', 22, 18]]) {
      await evalJs(`(() => { const ex = window.__game.exploration; const h = ex.hero; h.moveTo(${x}, ${y}); h.fromX = ${x}; h.fromY = ${y}; ex.refresh(); ex.camera.snap(ex.heroFeet(), ex.map); return true; })()`);
      await sleep(700);
      await shot(name);
    }
    // 魔法陣に乗ると、面影の間へ（app/camp.js の baseWarp）。面影の間の魔法陣で、浮島へ戻る
    {
      const stepOn = `(() => { const ex = window.__game.exploration; const c = ex.map.camp.circles[0]; const h = ex.hero; h.moveTo(c.x + 1, c.y); h.fromX = h.tx; h.fromY = h.ty; ex.busySec = 0; ex.doMove(-1, 0, false); return ex.baseRoom; })()`;
      await evalJs(stepOn);
      if (!(await waitFor(`window.__game.exploration.baseRoom === 'gallery'`))) errors.push('浮島の魔法陣に乗っても、面影の間へ移らない');
      await sleep(900);
      await shot('1-warp-gallery');
      await evalJs(stepOn);
      if (!(await waitFor(`window.__game.exploration.baseRoom === 'camp'`))) errors.push('面影の間の魔法陣に乗っても、浮島へ戻らない');
      await sleep(900);
      step('魔法陣（浮島 ↔ 面影の間）');
    }
    await evalJs(`(() => { window.__game.showBaseCamp(); return true; })()`);
    await sleep(600);
    await boxCheck('拠点');
    await boxWatch(false);   // 重さを測るあいだは、確かめを止める（確かめは遅い）
    await measurePerf('拠点');
    await boxWatch(true);
    step('拠点');
    // 2026-12-19：拠点の置き物が、決めた四角（ui/camp3d.js の CAMP_BOX）に収まっているか（tools/smoke-camp-box.js）。
    //   四角の外へ描くと、GPU にためた木や壁が、置き物の上に貼られる（ui/glScene.js の glRaw2D・glInBox）。8 px より内側に収まること
    {
      const code = fs.readFileSync(path.join(ROOT, 'tools', 'smoke-camp-box.js'), 'utf8');
      const r = await evalJs(`(async () => { ${code} })()`);
      for (const e of r.errs) errors.push(`置き物の四角：描けない ${e}`);
      if (r.drawn < 30) errors.push(`置き物の四角：測れた種類が少ない（${r.drawn}）`);
      for (const row of r.rows) if (row.n && row.out > -8) errors.push(`置き物の四角：${row.kind} が、四角の外（または、ふちから 8 px 以内）まで描いている（${row.out} px）。ui/camp3d.js の CAMP_BOX を広げる`);
      step(`拠点の置き物の四角（${r.drawn} 種類・いちばん外でも、ふちから ${-r.worst} px 内側）`);
    }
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
    // 仲間（2026-12-04）：武闘家ちゃんに話しかける → 見た目 → 閉じる。堕ちたことにして、拠点の空いた場所・堕ちた子の立ち姿（一枚絵の設定）・堕ちた子が出てくる場面
    if (!process.argv.includes('--no-companions')) {
      /** 拠点の相手を調べる。前の画面が残っていると、ゲームは調べるのを無視するので（app/camp.js の baseInteract）、それを、調べた先の不具合と取りちがえないように、分けて出す */
      const interact = async (pred) => {
        const by = await pausedBy();
        if (by) errors.push(`前の画面（${by}）が残っていて、調べられない`);
        return evalJs(`(() => { const ex = window.__game.exploration; const u = ex.units.find(${pred}); if (u) ex.emit('baseInteract', u); return Boolean(u); })()`);
      };
      const hasText = (how, text) => `[...document.querySelectorAll('div')].some((d) => d.textContent.${how}('${text}'))`;
      if (!(await interact(`(u) => u.kind === 'buddy' && u.speciesId === 'monk'`))) errors.push('拠点に武闘家ちゃんがいない');
      await sleep(900);
      await shot('1-monk-talk');
      await evalJs(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('見た目を変える')); b?.click(); return Boolean(b); })()`).then((ok) => { if (!ok) errors.push('武闘家ちゃんの「見た目を変える」が無い'); });
      await sleep(600);
      await shot('1-monk-looks');
      await closeScreen('companion:monk');
      await sleep(400);
      await evalJs(`(() => { const g = window.__game; g.debug('fallCompanions'); g.showBaseCamp(); return true; })()`);
      await sleep(1200);
      if (!(await interact(`(u) => u.prop?.kind === 'memento'`))) errors.push('拠点に空いた場所が無い');
      const lastWords = `window.__game.save.persistent.companions.monk.lastWords`;
      if (!(await waitFor(`${lastWords} && [...document.querySelectorAll('div')].some((d) => d.textContent === '「' + ${lastWords} + '」')`))) errors.push('空いた場所の、最後のことばが、最後まで出ない');   // 文字送りが終わるまで
      await sleep(600);
      if (!(await evalJs(hasText('includes', '最後のことば')))) errors.push('空いた場所を調べても、最後のことばの画面が出ない');
      if (!(await evalJs(hasText('startsWith', '――あちら側で、育ったもの')))) errors.push('空いた場所に、堕ちた子のウェブが出ない');
      await shot('1-memento');
      await closeScreen('memento');
      await sleep(400);
      // 2026-12-06：立ち姿は、面影の間（野営地の魔法陣から）
      await evalJs(`(() => { window.__game.exploration.startBase('gallery', { arrive: true }); return true; })()`);
      await sleep(1200);
      await shot('1-gallery');
      if (!(await interact(`(u) => u.kind === 'statue' && u.speciesId === 'fallenMonk'`))) errors.push('堕ちた武闘家ちゃんの立ち姿が無い');
      if (!(await waitFor(hasText('startsWith', 'キャラ設定（一枚絵'), 5000))) errors.push('堕ちた子の立ち姿から、一枚絵の設定が開かない');
      await sleep(1200);
      await shot('1-fallen-charm');
      await closeScreen('charm');
      await sleep(400);
      await evalJs(`(() => { const g = window.__game; g.save.currentRun.hero.level = Math.max(g.save.currentRun.hero.level ?? 1, 300); g.enterStage('dungeon'); return true; })()`);
      await sleep(1500);
      await chooseStarter();
      const fallen = await evalJs(`(async () => {
        const g = window.__game; const ex = g.exploration; const c = g.combat; const h = ex.hero;
        // 見えるマスに置く（freeNear は、壁の向こうを返すことがある）
        let p = null;
        for (let r = 2; r <= 5 && !p; r++) for (let dy = -r; dy <= r && !p; dy++) for (let dx = -r; dx <= r && !p; dx++) { const x = h.tx + dx, y = h.ty + dy; if (ex.map.isWalkable(x, y) && !ex.unitAt(x, y) && ex.map.isVisible(x, y)) p = { x, y }; }
        p ??= ex.freeNear(h.tx + 2, h.ty) ?? ex.freeNear(h.tx, h.ty);
        const e = p ? ex.spawnEnemy('fallenMonk', p.x, p.y) : null;
        if (!e) return false;
        e.fallenCompanion = 'monk';
        for (let i = 0; i < 40; i++) { c.companionFallenTick(0.25); await new Promise((r) => setTimeout(r, 25)); }
        return Boolean(e.fallenMet);
      })()`);
      if (!fallen) errors.push('堕ちた武闘家ちゃんを見つけられない');
      await sleep(800);
      await shot('1-fallen-meet');
      // 献上（2026-12-05）：吸った分を、主のサキュバスへ運んで捧げる
      const offered = await evalJs(`(async () => {
        const g = window.__game; const c = g.combat; const e = g.exploration.units.find((u) => u.fallenCompanion === 'monk');
        if (!e) return 'no fallen';
        const m = c.fallenMistress(e) ?? c.fallenSummonMistress(e);
        if (!m) return 'no mistress';
        const p = g.exploration.freeNear(m.tx, m.ty);
        if (p) e.moveTo(p.x, p.y);
        e.tribute = 5000; e.tributeBind = true;
        for (let i = 0; i < 30 && (g.save.persistent.companions.monk.fallenWeb?.offers ?? 0) === 0; i++) { c.companionFallenAct(e); await new Promise((r) => setTimeout(r, 30)); }
        return (g.save.persistent.companions.monk.fallenWeb?.offers ?? 0) > 0 ? 'ok' : 'not offered';
      })()`);
      if (offered !== 'ok') errors.push('堕ちた武闘家ちゃんが献上しない（' + offered + '）');
      await sleep(1800);
      await shot('1-fallen-offer');
      step('仲間：話す・見た目・空いた場所・堕ちた子の立ち姿・堕ちた子');
      // 野営（2026-12-05）：焚き火で休む（仲間は、まだ堕ちたままなので、いまは主人公だけ）
      const camped = await evalJs(`(() => {
        const g = window.__game; const ex = g.exploration; const c = g.combat; const h = ex.hero;
        ex.units = ex.units.filter((u) => u.kind !== 'enemy');
        const p = ex.freeNear(h.tx, h.ty); if (!p) return 'no spot';
        const u = ex.spawn({ kind: 'prop', speciesId: 'camp', name: '野営の焚き火', spriteId: null, color: '#ffb36b' }, p.x, p.y);
        u.prop = { kind: 'camp', camp: true, x: p.x, y: p.y };
        if (!c.campCanRest()) return 'cannot rest';
        c.campRest(u);
        return ex.units.includes(u) ? 'still there' : 'ok';
      })()`);
      if (camped !== 'ok') errors.push('焚き火で休めない（' + camped + '）');
      await sleep(1500);
      await shot('1-camp');
      await evalJs(`(() => { const g = window.__game; g.debug('restoreCompanions'); g.showBaseCamp(); return true; })()`);
      await sleep(1000);
      // 冒険の終わりのスキルウェブ（2026-12-09。ui/webRecapView.js）：拠点へ戻ると出て、閉じるまで時間が止まる（話しかけられない）。出ていたら閉じる
      if (await evalJs(`window.__game.clock.reasons.has('webRecap')`)) {
        await closeScreen('webRecap');
        await sleep(600);
      }
      // 仲間どうしの会話（2026-12-05）：話しかけると、立ち聞きしてしまう
      await evalJs(`(() => { const p = window.__game.save.persistent; p.companions.mage.kegare = 60; p.companionChat = { speaker: 'mage', listener: 'priest' }; return true; })()`);
      if (!(await interact(`(u) => u.kind === 'buddy' && u.speciesId === 'priest'`))) errors.push('拠点に僧侶ちゃんがいない');
      await sleep(900);
      if (!(await waitFor(hasText('startsWith', '……ふたりが、ひそひそ話している'), 5000))) errors.push('仲間どうしの会話が出ない');
      await shot('1-chat');
      for (let i = 0; i < 60 && (await pausedBy()).includes('companionChat'); i++) { await evalJs(`(() => { const r = [...document.querySelectorAll('div')].find((d) => d.style.position === 'fixed' && (d.textContent.includes('ひそひそ話している（立ち聞き') || d.textContent.includes('……気づかれた'))); r?.click(); return Boolean(r); })()`); await sleep(120); }
      await sleep(400);
      if ((await pausedBy()).includes('companionChat')) errors.push('仲間どうしの会話が閉じない');
      await evalJs(`(() => { const p = window.__game.save.persistent; p.companions.priest.kegare = 0; p.companions.mage.kegare = 0; p.companionChat = null; return true; })()`);
    }
    // だれが時計を止めたか（止まったままだと、あとの検査がまとめて落ちるので、理由と、そのときの検査の名前を残す。2026-12-24）
    await evalJs(`(() => { const c = window.__game.clock; const f = c.pause; window.__pauseLog = []; c.pause = function (r = 'manual') { window.__pauseLog.push(r + '@' + Math.round(performance.now() / 1000) + 's focus=' + document.hasFocus()); return f.call(this, r); }; return true; })()`);
    // 4. ステージごと
    for (const [k, st] of STAGES.entries()) {
      await evalJs(`(() => { const g = window.__game; g.save.currentRun.hero.level = Math.max(g.save.currentRun.hero.level ?? 1, 300); g.enterStage('${st}'); return true; })()`);
      await sleep(1500);
      await chooseStarter();
      // 歩く：開いている向きへ（選択・演出の最中は待つ）。戦闘・敵の番・演出が回る
      const walked = await evalJs(`(async () => {
        const g = window.__game; const ex = g.exploration; const dirs = [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];
        let n = 0;
        for (let i = 0; i < ${STEPS}; i++) {
          if (g.combat.defeated || g.recapView?.active?.()) break;
          // 仲間のお礼で技能の候補が開くと時計が止まる。選択中に直接移動すると、絵がマスに追いつかない。
          if (g.clock.reasons.has('runSkill')) {
            const skip = document.querySelector('.oc-skip');
            skip?.click();
            await new Promise((r) => setTimeout(r, 120));
            continue;
          }
          const d = dirs[(i + Math.floor(Math.random() * 3)) % dirs.length];
          try { if (ex.doMove(d[0], d[1], false)) n++; } catch (e) { console.error('doMove: ' + (e && e.stack || e)); break; }
          await new Promise((r) => setTimeout(r, 120));
        }
        return n;
      })()`);
      await closeOffers();   // 最後の一歩で出たお礼も閉じ、マップが見える状態でクリックを調べる。
      await sleep(1200);
      await shot(`${2 + k}-${st}`);
      await boxCheck(st);
      // 2026-12-19：こぼれた雫が、決めた四角（ui/dungeonView.js の SPILL_BOX）に収まっているか（tools/smoke-spill-box.js。はじめのステージで 1 回）
      if (k === 0) {
        const code = fs.readFileSync(path.join(ROOT, 'tools', 'smoke-spill-box.js'), 'utf8');
        const r = await evalJs(`(async () => { ${code} })()`);
        for (const e of r.errs) errors.push(`雫の四角：描けない ${e}`);
        if (r.drawn < 20) errors.push(`雫の四角：測れた種類が少ない（${r.drawn}）`);
        for (const row of r.rows) if (row.n && row.out > -8) errors.push(`雫の四角：${row.kind} が、四角の外（または、ふちから 8 px 以内）まで描いている（${row.out} px）。ui/dungeonView.js の SPILL_BOX を広げる`);
        step(`雫の四角（${r.drawn} 種類・いちばん外でも、ふちから ${-r.worst} px 内側）`);
      }
      await boxWatch(false);
      await measurePerf(st);
      await boxWatch(true);
      step(`${st}：${walked} 歩`);
      // 2026-12-11：足もとをクリック → 自分のマス（足踏み）。体（胸のあたり）は、奥のマスが空いて歩けるならそのマス（奥へ行きやすく）、
      // ふさがっていれば自分のマス（12-09 の「北の壁へ歩く」を防ぐ）
      const selfClick = await evalJs(`(() => {
        const g = window.__game; const ex = g.exploration; const h = ex.hero; if (!h || g.combat.defeated) return 'skip';
        // 2026-12-24：誘惑の選択が画面を覆っているあいだは、マップを描かない（ui/worldCover.js）ので、前のカメラの床を見て、たまに落ちた。いまのカメラで 1 回描いてから測る
        // 歩いている途中だと、足の絵は、まだ前のマスにある（測ると、必ず 1 マス手前になった）。着いたことにしてから描く
        h.fromX = h.tx; h.fromY = h.ty;
        g.worldCover.off = true; g.renderOnce(); g.worldCover.off = false;
        const fw = g.combat.feetAt(h); const f = g.toScreen(fw.x, fw.y);
        const feet = g.tileAtPointer(f.x, f.y - 4);
        if (feet && feet.unit && feet.unit !== h && feet.unit.ty > h.ty) return 'ok（すぐ手前の子の体が、足もとに重なっている：その子になるのが正しい）';   // 2026-12-26：たまたま手前に立たれると、落ちていた
        if (!(feet && feet.tx === h.tx && feet.ty === h.ty)) return 'feet ' + (feet && feet.tx) + ',' + (feet && feet.ty) + '・主人公 ' + h.tx + ',' + h.ty;
        const t = g.tileAtPointer(f.x, f.y - 40);
        const floor = g.tileAtPointer(f.x, f.y - 40, { self: false });
        const open = floor && !(floor.tx === h.tx && floor.ty === h.ty) && ex.map.isWalkable(floor.tx, floor.ty) && !ex.unitAt(floor.tx, floor.ty);
        const want = open ? floor : { tx: h.tx, ty: h.ty };
        const ok = t && t.tx === want.tx && t.ty === want.ty;
        return (ok ? 'ok' : 'got ' + (t && t.tx) + ',' + (t && t.ty) + '・そこの人 ' + (t && t.unit ? t.unit.kind + ' ' + (t.unit.def?.id ?? '') : 'なし') + '・奥のマスの人 ' + (floor && ex.unitAt(floor.tx, floor.ty)?.kind) + '・歩ける ' + (floor && ex.map.isWalkable(floor.tx, floor.ty))) + '（床だけなら ' + (floor && floor.tx) + ',' + (floor && floor.ty) + '・主人公 ' + h.tx + ',' + h.ty + '）';
      })()`);
      step(`${st}：主人公の足もと・体をクリック（${selfClick}）`);
      if (!String(selfClick).startsWith('ok') && selfClick !== 'skip') errors.push(`${st}：主人公の足もと・体のクリックがおかしい（${selfClick}）`);
      // 淫魔城（2026-12-05）：最後のステージの子を、主人公のまわりに並べて撮る（ドット絵の確認）。--lineup a・b で髪型
      // 比べる用（--depth）：すり鉢の底・地下室の中（どのステージでも。2026-12-05）
      if (process.argv.includes('--depth') && st !== 'brothel') for (const tag of ['pit', 'cellar']) {
        let info = null;
        for (let tries = 0; tries < 10 && !info; tries++) {
          info = await evalJs(`(() => {
            const g = window.__game; const ex = g.exploration; const m = ex.map;
            if (g.combat.defeated) return 'defeated';
            if (${tries} > 0) ex.startFloor(Math.min(2 + (${tries} % 3), 4));
            ex.units = ex.units.filter((u) => u.kind !== 'enemy');
            let c = null;
            if ('${tag}' === 'pit') { const a = (ex.structures ?? []).find((q) => q.kind === 'arena'); if (a) c = (a.room ? null : null) ?? (() => { for (let y = a.y; y < a.y + a.h; y++) for (let x = a.x; x < a.x + a.w; x++) if (m.heightAt(x, y) <= -4 && m.isWalkable(x, y)) return { x, y }; return null; })(); }
            else if (ex.cellar) c = (ex.cellar.tiles ?? []).find((q) => m.heightAt(q.x, q.y) <= -ex.cellar.depth && m.isWalkable(q.x, q.y)) ?? null;
            if (!c) return null;
            ex.hero.moveTo(c.x, c.y); ex.hero.fromX = c.x; ex.hero.fromY = c.y; ex.refresh?.();
            return c.x + ',' + c.y + ' h=' + m.heightAt(c.x, c.y);
          })()`);
        }
        await sleep(2500);
        await shot(`${2 + k}-${st}-depth-${tag}`);
        step(`${st}：${tag}（${info}）`);
      }
      if (st === 'brothel') {
        const n = await evalJs(`(() => {
          const g = window.__game; const ex = g.exploration; const h = ex.hero;
          if (g.combat.defeated) return 0;
          ex.units = ex.units.filter((u) => u.kind !== 'enemy');
          const ids = ['queenSucc', 'dragonMiko', 'crestGal', 'whiteSucc', 'clawFiend', 'pirate', 'bully', 'pinkSaint'];
          let n = 0;
          for (const id of ids) { const c = ex.freeNear(h.tx + (n % 4) - 1, h.ty + (n < 4 ? -2 : 2)); if (!c) continue; const u = ex.spawnEnemy(id, c.x, c.y, 30); if (u) { u.noticed = false; u.lured = false; n++; } }
          ex.refresh?.();
          return n;
        })()`);
        await sleep(1500);
        await shot(`${2 + k}-${st}-lineup`);
        step(`${st}：最後のステージの子を ${n} 人並べた`);
        // 2026-12-06：キャラが多いときの吹き出し（上へずらさず、その子の頭の上に、少し透けて）
        await evalJs(`(() => { const g = window.__game; const ex = g.exploration; ex.units.filter((u) => u.kind === 'enemy').slice(0, 5).forEach((u, i) => g.combat.speak(u, ['ふふ、こっち見て♡', 'つかまえちゃうよ？', 'もう逃げられないね♡', 'ねえ、勇者さま……', 'ぜんぶ、ちょうだい♡'][i], { bubble: true })); return true; })()`);
        await sleep(900);
        await shot(`${2 + k}-${st}-bubbles`);
        // 技の最中の台詞の字幕・紐付け（2026-12-05）
        const said = await evalJs(`(() => {
          const g = window.__game; const c = g.combat; const ex = g.exploration;
          const e = ex.units.find((u) => u.kind === 'enemy' && u.speciesId === 'crestGal') ?? ex.units.find((u) => u.kind === 'enemy');
          if (!e) return 'no girl';
          c.tetherApply(e);
          return c.tethers().length;
        })()`);
        await sleep(700);
        await shot(`${2 + k}-${st}-subtitle`);
        if (!(said >= 1)) errors.push('紐付けられない（' + said + '）');
        step(`${st}：字幕・紐付け（${said}）`);
        // 淫魔城の 10 枚（2026-12-05 作り直し。data/brothelFloors.js）：どの階も撮る
        for (const [F, V] of [[1, 'gate'], [2, 'servants'], [3, 'academy'], [4, 'greatHall'], [5, 'gallery'], [6, 'milkery'], [7, 'overlook'], [8, 'corridor'], [9, 'mirrorHall'], [10, 'throne']]) {
          const where = await evalJs(`(() => {
            const g = window.__game; const ex = g.exploration; const run = g.save.currentRun;
            if (g.combat.defeated) return null;
            run.floor = ${F}; run.brothelTop = 10;
            ex.startFloor(${F});
            ex.units = ex.units.filter((u) => u.kind !== 'enemy');
            const cs = ex.brothel?.castle; if (!cs) return 'no castle';
            const must = { milkery: 'milking' }['${V}'] ?? cs.theme;   // 顔の部屋のそばで撮る
            // 2026-12-05：立体構造（高低差）のある部屋の南側から撮る（置き物と段が写る）。無ければ顔の部屋
            const st0 = (ex.structures ?? []).find((s) => s.room);
            const r = st0?.room ?? cs.rooms.find((q) => q.kind === must) ?? cs.rooms[0];
            const c = st0 ? ex.freeNear(r.x + Math.floor(r.w / 2), r.y + r.h - 1) : ex.freeNear(r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2) + 1);
            if (c) { ex.hero.moveTo(c.x, c.y); ex.hero.fromX = c.x; ex.hero.fromY = c.y; }
            ex.refresh?.();
            return r.kind + (st0 ? ' [' + st0.kind + ']' : '') + ' ' + cs.rooms.map((q) => q.kind).join(',');
          })()`);
          await sleep(1800);
          await shot(`${2 + k}-${st}-room-${V}`);
          step(`${st}：${V}（${where}）`);
        }
        // 淫魔城の描画（2026-12-05）：魔鏡の壁の前・すり鉢の底・地下室の中
        for (const [tag, F] of [['mirror', 9], ['pit', 4], ['cellar', 8]]) {
          let info = null;
          for (let tries = 0; tries < 16 && !info; tries++) {
            info = await evalJs(`(() => {
              const g = window.__game; const ex = g.exploration; const run = g.save.currentRun; const m = ex.map;
              if (g.combat.defeated) return 'defeated';
              run.floor = ${F}; run.brothelTop = 10; if ('${tag}' === 'cellar' && ${tries} === 0) run.seed = 4242; else if (${tries} > 0) run.seed = (run.seed + 7919 * ${tries}) >>> 0;   // 同じ種だと、同じ階しか出ない
              ex.startFloor(${F});
              ex.units = ex.units.filter((u) => u.kind !== 'enemy');
              let c = null;
              if ('${tag}' === 'mirror') {
                for (let y = 2; y < m.h - 2 && !c; y++) for (let x = 2; x < m.w - 2 && !c; x++) if (m.deco[(y - 1) * m.w + x] === 8 /*MIRROR*/ && m.deco[(y - 1) * m.w + x - 1] === 8 && m.isWalkable(x, y) && m.isWalkable(x, y + 1) && !m.heightAt(x, y)) c = { x, y: y + 1 };
              } else if ('${tag}' === 'pit') {
                const a = (ex.structures ?? []).find((q) => q.kind === 'arena');
                if (a) for (let y = a.y; y < a.y + a.h && !c; y++) for (let x = a.x; x < a.x + a.w && !c; x++) if (m.heightAt(x, y) <= -4 && m.isWalkable(x, y)) c = { x, y };
              } else if (ex.cellar) {
                c = (ex.cellar.tiles ?? []).find((q) => m.heightAt(q.x, q.y) <= -ex.cellar.depth && m.isWalkable(q.x, q.y)) ?? null;
              }
              if (!c || !m.isWalkable(c.x, c.y)) return ${tries} === 15 ? 'none cellar=' + Boolean(ex.cellar) + ' v=' + ex.brothelVariant?.id + ' seed=' + run.seed + ' floor=' + run.floor : null;
              ex.hero.moveTo(c.x, c.y); ex.hero.fromX = c.x; ex.hero.fromY = c.y;
              ex.refresh?.();
              return c.x + ',' + c.y + ' h=' + m.heightAt(c.x, c.y);
            })()`);
          }
          await sleep(3500);
          await shot(`${2 + k}-${st}-draw-${tag}`);
          step(`${st}：描画 ${tag}（${info}）`);
        }
        // 2 枚の地図（2026-12-05 作り直し）：下の階の大階段と見張り → 上の階の吹き抜けの縁 → 落とし穴で下の階へ
        // 城門前：生け垣のすき間（2026-12-05）
        const gap = await evalJs(`(() => {
          const g = window.__game; const ex = g.exploration; const run = g.save.currentRun;
          if (g.combat.defeated) return null;
          run.floor = 1; run.brothelTop = 10;
          ex.startFloor(1);
          const m = ex.map; let c = null;
          for (let y = 2; y < m.h - 3 && !c; y++) for (let x = 2; x < m.w - 2 && !c; x++) if (m.decoAt(x, y) === 12 && m.tileAt(x, y) === 0 && m.isWalkable(x, y + 2) && m.isWalkable(x, y + 1) && !ex.unitAt(x, y + 2)) c = { x, y: y + 2 };
          if (!c) return 'no gap';
          ex.hero.moveTo(c.x, c.y); ex.hero.fromX = c.x; ex.hero.fromY = c.y; ex.hero.setDir(0, -1); ex.refresh();
          return 'gap ' + c.x + ',' + (c.y - 2) + ' hedges=' + [...m.deco].filter((d, k) => d === 12 && m.tiles[k] === 0).length;
        })()`);
        await sleep(2200);
        await shot(`${2 + k}-${st}-gate-gap`);
        step(`${st}：城門前の生け垣のすき間（${gap}）`);
        const lv = await evalJs(`(() => {
          const g = window.__game; const ex = g.exploration; const run = g.save.currentRun;
          if (g.combat.defeated) return null;
          run.floor = 2; run.brothelTop = 10;
          ex.startFloor(2);
          const hs = ex.castleLv?.halls; if (!hs) return 'no halls';
          const w = ex.units.find((u) => u.watchPost && u.watchPost.side === 'west');
          const sh = hs[0];
          const x = sh.cx - 1;
          ex.hero.moveTo(x, sh.yBot + 2); ex.hero.fromX = x; ex.hero.fromY = sh.yBot + 2; ex.hero.setDir(0, -1);
          ex.refresh();
          return 'halls ' + hs.map((q) => q.side + '@' + q.x0 + '-' + q.x1 + ',' + q.yTop + '-' + q.yBot).join(' ') + ' watcher=' + (w?.name ?? '-');
        })()`);
        await sleep(2200);
        await shot(`${2 + k}-${st}-grand-stairs`);
        step(`${st}：大階段（${lv}）`);
        // 大階段を歩いて上る（途中・上の近く）→ 上りきると、上の階の同じマス
        for (const [tag, dy] of [['mid', 5], ['top', 1]]) {
          const at = await evalJs(`(() => {
            const g = window.__game; const ex = g.exploration;
            for (const u of ex.units.filter((q) => q.kind === 'enemy')) ex.removeUnit(u);   // 見張りとまわりの子（誘いの選択肢が出ると、上りきるのを待つので。2026-12-10）
            const sh = ex.castleLv.halls[0];
            const x = sh.cx; const y = sh.yTop + ${dy};
            ex.hero.moveTo(x, y); ex.hero.fromX = x; ex.hero.fromY = y; ex.hero.setDir(0, -1); ex.refresh();
            return x + ',' + y + ' h=' + ex.map.heightAt(x, y);
          })()`);
          await sleep(2200);
          await shot(`${2 + k}-${st}-climb-${tag}`);
          step(`${st}：大階段の${tag}（${at}）`);
        }
        const arrived = await evalJs(`(() => {
          const g = window.__game; const ex = g.exploration; const run = g.save.currentRun;
          const sh = ex.castleLv.halls[0];
          const r = ex.doMove(0, -1);
          return 'moved=' + r;
        })()`) + ' ' + (await (async () => { await sleep(2500); return evalJs(`(() => { const ex = window.__game.exploration; const c = ex.combat; const why = ex.castlePending ? ' 待ち：' + JSON.stringify({ paused: [...window.__game.clock.reasons].join('・'), log: (window.__pauseLog ?? []).slice(-4), busy: ex.busySec > 0, phase: Boolean(ex.phaseBusy?.()), enemyPhase: Boolean(ex.enemyPhase), bound: Boolean(c.bound), choice: c.choice?.kind ?? Boolean(c.choice), climax: Boolean(c.climax?.isClimax?.()), defeat: Boolean(c.defeated || ex.defeatSeq) }) : ''; return 'floor ' + window.__game.save.currentRun.floor + ' ' + ex.castleLv?.level + ' at ' + ex.hero.tx + ',' + ex.hero.ty + why; })()`); })());
        await closeOffers();   // 初めて上の階へ進んだときのスキルを閉じ、吹き抜けと落下も確かめる。
        await shot(`${2 + k}-${st}-upper-arrive`);
        step(`${st}：上りきって上の階へ（${arrived}）`);
        if (!String(arrived).includes('upper')) errors.push('大階段を上りきっても上の階にならない（' + arrived + '）');
        await evalJs(`(() => {
          const g = window.__game; const ex = g.exploration;
          const sh = ex.castleLv.halls[0];
          ex.hero.moveTo(sh.cx, sh.yTop + 6); ex.hero.fromX = sh.cx; ex.hero.fromY = sh.yTop + 6; ex.hero.setDir(0, 1); ex.refresh();
          return true;
        })()`);
        await sleep(2000);
        await shot(`${2 + k}-${st}-upper-stairwell`);
        step(`${st}：上の階から、大階段を下りる途中`);
        const up = await evalJs(`(() => {
          const g = window.__game; const ex = g.exploration; const run = g.save.currentRun;
          if (g.combat.defeated) return null;
          const m = ex.map; let c = null;
          for (let y = 1; y < m.h - 1 && !c; y++) for (let x = 1; x < m.w - 1 && !c; x++) if (m.isWalkable(x, y) && m.decoAt(x, y - 1) === 78 && m.decoAt(x, y - 2) === 78) c = { x, y };
          { // いちばん大きな吹き抜けの南の回廊から、北を見る。下の階の子を何人か、その部屋に（撮るため）
            const A = [...(ex.castleLv.atrium ?? [])].sort((p, q) => (q.x1 - q.x0) * (q.y1 - q.y0) - (p.x1 - p.x0) * (p.y1 - p.y0))[0];
            if (A) {
              const cx = Math.floor((A.x0 + A.x1) / 2);
              for (const yy of [A.y1 + 2, A.y1 + 1]) if (m.isWalkable(cx, yy) && !ex.unitAt(cx, yy)) { c = { x: cx, y: yy }; break; }
              const bl = ex.castleBelow(); const lm = bl?.map;
              if (bl) bl.units.filter((u) => u.kind === 'enemy').slice(0, 4).forEach((u, k) => { const x = A.x0 + 1 + k * 2, y = A.y0 + 1 + (k % 2); if (lm.isWalkable(x, y)) { u.tx = x; u.ty = y; u.fromX = x; u.fromY = y; } });
            }
          }
          if (c) { ex.hero.moveTo(c.x, c.y); ex.hero.fromX = c.x; ex.hero.fromY = c.y; ex.hero.setDir(0, -1); ex.refresh(); }
          return 'floor ' + run.floor + ' ' + ex.castleLv?.level + ' edge=' + (c ? c.x + ',' + c.y : '-') + ' atriums=' + (ex.castleLv?.atrium?.length ?? 0) + ' below=' + (ex.castleBelow()?.units.length ?? 0);
        })()`);
        await sleep(2200);
        await shot(`${2 + k}-${st}-atrium`);
        step(`${st}：上の階の吹き抜け（${up}）`);
        const fell = await evalJs(`(() => {
          const g = window.__game; const ex = g.exploration; const run = g.save.currentRun;
          const vs = JSON.stringify(g.dungeonView._voidStat ?? null);
          ex.castlePending = { reason: 'push' }; ex.busySec = 0; ex.castleTick();
          return 'floor ' + run.floor + ' ' + ex.castleLv?.level + ' void=' + vs;
        })()`);
        await sleep(2500);
        await shot(`${2 + k}-${st}-fell`);
        step(`${st}：吹き抜けの縁から押されて下の階へ（${fell}）`);
        if (!String(fell).startsWith('floor 2')) errors.push('落ちても下の階にならない（' + fell + '）');
      }
      // 出てきた画面（選択・回想など）を閉じる
      await evalJs(`(() => { const g = window.__game; if (g.recapView?.active?.()) g.recapView.clear(); return true; })()`);
    }
    // 5. 捧げの儀式（2026-12-04）：冒険者を捕まえさせ、祭壇へ連れていく → あなたの番の帯・地図の印・ミニマップを撮る
    if (!process.argv.includes('--no-rite')) {
      await evalJs(`(() => { const g = window.__game; g.enterStage('dungeon'); return true; })()`);
      await sleep(1500);
      await chooseStarter();
      const rite = await evalJs(`(async () => {
        const g = window.__game; const ex = g.exploration; const c = g.combat; const h = ex.hero;
        const { ADVENTURERS_BY_ID } = await import('/src/data/adventurers.js');
        const free = (x, y) => ex.walk(x, y) && !ex.unitAt(x, y);
        const { bfsDistances } = await import('/src/dungeon/gridMath.js');
        // 冒険者は、主人公から歩いて行ける所に（2026-12-27：近さだけで選ぶと、棚や壁に囲まれた 2〜3 マスの所になって、祭壇を置けないことがあった）
        const near = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), h.tx, h.ty);
        const step = (x, y) => near[y * ex.map.w + x] >= 0 && near[y * ex.map.w + x] < 40;
        let p = null;
        for (let r = 2; r < 6 && !p; r++) for (let dy = -r; dy <= r && !p; dy++) for (let dx = -r; dx <= r && !p; dx++) if (free(h.tx + dx, h.ty + dy) && free(h.tx + dx + 1, h.ty + dy) && step(h.tx + dx, h.ty + dy) && step(h.tx + dx + 1, h.ty + dy)) p = { x: h.tx + dx, y: h.ty + dy };
        if (!p) return 'no spot';
        // 祭壇は、歩いて 5〜12 歩の所に（2026-12-23：直線の近さで選ぶと、壁の向こうになって、連れていける範囲（npcRite.destRange）を越えることがあった）
        const walk = bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), p.x + 1, p.y);
        let al = null;
        for (let d = 5; d <= 12 && !al; d++) for (let i = 0; i < walk.length && !al; i++) if (walk[i] === d && free(i % ex.map.w, Math.floor(i / ex.map.w))) al = { x: i % ex.map.w, y: Math.floor(i / ex.map.w) };
        if (!al) return 'no altar spot';
        ex.partAltars = [{ x: al.x, y: al.y, attr: 'bust', offered: 0 }];
        const a = ex.spawnAdventurer(ADVENTURERS_BY_ID.npcWarrior, p.x, p.y);
        const e = ex.spawnEnemy('nekoMaid', p.x + 1, p.y, 30);
        c.adventurerBind(e, a, { force: true });
        const dest = c.riteDest(e);
        if (!dest) return 'no dest';
        c.npcRiteMark(e, a, dest);
        for (let i = 0; i < 3; i++) c.npcRiteDrag(e, a);
        return 'ok';
      })()`);
      if (rite !== 'ok') errors.push(`捧げの儀式を用意できなかった：${rite}`);
      await sleep(2500);
      await closeOffers();
      await shot('7-rite-drag');
      await evalJs(`(() => { const g = window.__game; const c = g.combat; const a = g.exploration.units.find((u) => u.adv?.rite); if (a) { const r = a.adv.rite; c.npcRiteBegin(r.by, a, r.dest); c.npcRiteTurn(); } return true; })()`);
      await sleep(1500);
      await shot('7-rite-ritual');
      // 儀式を終わらせて、飢えた祭壇（入ると捧げられる範囲）を撮る。主人公が近ければ、そのまま捧げられる場面になる
      await evalJs(`(() => { const g = window.__game; const a = g.exploration.units.find((u) => u.adv?.rite?.phase === 'rite'); if (a) { a.adv.rite.left = 1; g.combat.npcRiteTurn(); } return true; })()`);
      await sleep(2500);
      await shot('7-rite-hunger');
      step('捧げの儀式');
      // 演出の多い場面の重さ：儀式の続き（捕まった冒険者・技の途中）に、濃い煙をかぶせて
      const CLOUDS = `(e) => { const g = window.__game; const c = g.combat; const b = c.body(e);
        for (let i = 0; i < 3; i++) c.fx({ type: 'cloud', from: { x: b.x, y: b.y - 40 }, colors: ['#ffb3d9', '#ffffff'], count: 18, r: [30, 70], spread: 40, life: 3, alpha: 0.9 });
        c.fx({ type: 'burst', x: b.x, y: b.y - 40, shapes: ['heart'], colors: ['#ff4fa3'], count: 40, speed: [10, 60], size: [8, 14], life: 3 });
        return true; }`;
      await evalJs(`(() => { const g = window.__game; const ex = g.exploration;
        const e = ex.units.find((u) => u.kind === 'enemy' && u.hp > 0 && !u.hiding && ex.map.isVisible(u.tx, u.ty)); return e ? (${CLOUDS})(e) : false; })()`);
      await sleep(900);
      await closeOffers();
      await shot('8-fx-busy');
      await boxCheck('ステージのあとの場面');
      await boxWatch(false);
      await measurePerf('演出の多い場面', 1.5);
      // 女の子のドット絵が、煙・技の演出で隠れない（2026-12-04。ui/spriteClear.js）：濃い煙を女の子にかぶせて撮り、体のところの演出の層の濃さを比べる
      //   2026-12-23：新しい階で、動かない子を 1 人だけ置いて測る（前は、儀式の続きの場面で測っていて、吹き出し・擬音がその点に重なると、たまに落ちた）
      const placeGirl = () => evalJs(`(() => {
        const g = window.__game; const ex = g.exploration; const h = ex.hero;
        ex.units = ex.units.filter((u) => u.kind === 'hero');
        ex.enemiesAct = (a, done) => done?.();
        const at = [[2, 0], [-2, 0], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1], [0, 1]].map(([x, y]) => ({ x: h.tx + x, y: h.ty + y })).find((q) => ex.walk(q.x, q.y));
        if (!at) return false;
        const e = ex.spawnEnemy('fallenSister', at.x, at.y, 1); e.dormant = true; e.noticed = true; ex.refresh();
        window.__fxGirl = e;
        window.__fxAlpha = () => {
          const o = g.dungeonView.overlays.find((x) => x.unit === window.__fxGirl); if (!o) return null;
          const cvs = [...document.querySelectorAll('#game canvas, .game canvas')].filter((c) => c.width > 0);   // 演出の層（#game の中の、上の canvas）。前は、ページの最後の canvas（あとから足した小窓）を読んでいた
          const top = cvs[cvs.length - 1]; const ctx = top.getContext('2d'); if (!ctx) return null;
          const k = top.width / g.B.render.logicalWidth;
          const d = ctx.getImageData(Math.round(o.x * k) - 4, Math.round((o.y - 48 * (o.s ?? 1)) * k) - 4, 9, 9).data;
          let a = 0; for (let i = 3; i < d.length; i += 4) a += d[i];
          return Math.round(a / (d.length / 4) / 255 * 100) / 100;
        };
        window.__frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        return true;
      })()`);
      // 階の名前などが消えて、その子の上に何も無くなるまで待つ。暗い階・霧の階（特別な階）は、ずっと膜がかかっているので、階を作り直す
      let clear = false;
      for (let i = 0; i < 4 && !clear; i++) {
        await evalJs(`(() => { const g = window.__game; g.enterStage('dungeon'); return true; })()`);
        await sleep(1500);
        await chooseStarter();
        await closeOffers();
        clear = (await placeGirl()) && (await waitFor('(window.__fxAlpha() ?? 1) < 0.05', 7000));
      }
      if (!clear) errors.push('演出の下の女の子：何もかぶっていない場面を、4 回とも作れなかった');
      else {
        // 大きな粒を、体の真ん中に重ねる
        await evalJs(`(() => { const c = window.__game.combat; const b = c.body(window.__fxGirl); c.fx({ type: 'burst', x: b.x, y: b.y - 40, shapes: ['dot'], colors: ['#ffb3d9', '#ffffff'], count: 70, speed: [4, 40], size: [22, 40], life: 3, gravity: 0 }); return true; })()`);
        await sleep(500);
        const fxA = await evalJs(`(async () => {
          const g = window.__game;
          await window.__frame(); const on = window.__fxAlpha();
          g.spriteClear.enabled = false; await window.__frame(); const off = window.__fxAlpha(); g.spriteClear.enabled = true;
          return { on, off };
        })()`);
        await shot('8-fx-over-girl');   // 測ってから撮る（2026-12-27：PC が混んでいると、撮るあいだに 3 秒の煙が消えていた）
        if (!(fxA.off > 0.15)) errors.push(`演出の下の女の子：煙が、女の子にかかっていない（${fxA.off}）`);
        else if (!(fxA.on < fxA.off * 0.6)) errors.push(`演出が女の子を隠している（体のところの濃さ：抜く ${fxA.on}・抜かない ${fxA.off}）`);
        step(`演出の層の濃さ（女の子の体）：抜く ${fxA.on}・抜かない ${fxA.off}`);
        // 2026-12-23：主人公も・床の予告のマスも・フラッシュバックのあいだも（どれも、体の真ん中の、演出の層の濃さで）
        const both = await evalJs(`(async () => {
          const g = window.__game; const ex = g.exploration; const c = g.combat; const h = ex.hero; const out = {};
          const top = [...document.querySelectorAll('#game canvas, .game canvas')].filter((q) => q.width > 0).pop(); const ctx = top.getContext('2d'); const k = top.width / g.B.render.logicalWidth;
          const at = (o, hgt) => { const d = ctx.getImageData(Math.round(o.x * k) - 4, Math.round((o.y - hgt * 0.45) * k) - 4, 9, 9).data; let a = 0; for (let i = 3; i < d.length; i += 4) a += d[i]; return Math.round(a / (d.length / 4) / 255 * 100) / 100; };
          const hero = () => at(g.dungeonView.heroSpot, g.dungeonView.heroSpot.h);
          const pair = () => { g.renderOnce(); const on = hero(); g.spriteClear.enabled = false; g.renderOnce(); const off = hero(); g.spriteClear.enabled = true; return { on, off }; };
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          g.battleFx.items.length = 0; g.heartFx.items.length = 0; const b = c.body(h);
          c.fx({ type: 'burst', x: b.x, y: b.y - 10, shapes: ['dot'], colors: ['#ffb3d9', '#ffffff'], count: 70, speed: [4, 40], size: [22, 40], life: 3 }); await wait(400); out['粒（主人公）'] = pair();
          g.battleFx.items.length = 0; const tiles = []; for (let y = -3; y <= 1; y++) for (let x = -2; x <= 2; x++) tiles.push({ x: h.tx + x, y: h.ty + y });
          const keep = ex.strikes; ex.strikes = [{ id: 9901, group: 9901, pattern: 'area', label: '確認', tiles, center: { x: h.tx, y: h.ty }, delay: 1, total: 3, color: '#ff4fa3', style: {} }]; out['予告のマス（主人公）'] = pair(); ex.strikes = keep;
          return out;
        })()`);
        for (const [name, v] of Object.entries(both)) {
          if (!(v.off > 0.15)) errors.push(`演出の下のキャラ：${name}：何もかかっていない（${v.off}）`);
          else if (!(v.on < v.off * 0.6)) errors.push(`演出がキャラを隠している：${name}（抜く ${v.on}・抜かない ${v.off}）`);
        }
        step(`演出の層の濃さ：${Object.entries(both).map(([n, v]) => `${n} ${v.on}（抜かない ${v.off}）`).join('・')}`);
        await evalJs(`(() => { const g = window.__game; g.flashbackFx.start({ kind: 'strong', attr: 'bust', mode: 'full', durationSec: 2 }); return true; })()`);
        await sleep(450);
        const keepK = await evalJs(`(() => { const g = window.__game; g.renderOnce(); return g.flashbackFx.strength() > 0.3 && g.spriteClear.debug().count >= 2; })()`);
        await shot('8-flashback');   // 測ってから撮る（2026-12-24：撮るのに時間がかかると、2 秒の演出が先に終わっていた）
        if (!keepK) errors.push('フラッシュバック：キャラを、くっきり描き直していない');
      }
      step('演出の下の女の子');
    }
    if (perfLog.length) fs.writeFileSync(path.join(OUT, 'perf.json'), JSON.stringify({ at: new Date().toISOString(), maxMs: MAX_MS, results: perfLog }, null, 2));
    if (process.argv.includes('--keep')) { console.log('  --keep：ブラウザを開いたまま（Ctrl+C で終わる）'); await new Promise(() => {}); }
    c.close();
  } catch (e) {
    errors.push(`進められなかった：${e.message}`);
  } finally {
    await session.close();
  }
  console.log(`画面：${path.relative(ROOT, OUT)}`);
  if (errors.length) {
    console.log(`smoke: エラー ${errors.length} 件`);
    for (const e of [...new Set(errors)].slice(0, 30)) console.log(`  - ${e.slice(0, 400)}`);
    process.exit(1);
  }
  if (!process.exitCode) console.log('smoke: ok');
}

main();
