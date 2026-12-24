// File: tools/browser-check.mjs
// ゲームを本物のブラウザ（Chrome・画面なし）で動かして、不具合が無いかを確かめる。
//   npm run dev と同じ開発サーバーを立て、Chrome を DevTools Protocol で操作する。
//   1. タイトル → 拠点 → ダンジョンに入る
//   2. 新しい子を一人ずつ隣に出して、技を順に使わせる（拘束・誘い・看板の攻めも）。たまっていくもの（カモ度など）も動かす
//   3. キャラ設定画面を開く。髪型・髪の色を変える
//   その間のエラー（例外・console.error・読み込みに失敗したファイル）を集め、画面を保存する
//
//   node tools/browser-check.mjs [--out <フォルダ>] [--girls thiefChan,kissDevil]
//   Chrome の場所は CHROME 環境変数で変えられる
import { browserRun } from './browser-run.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const OUT = opt('out', path.join(os.tmpdir(), 'm_dangeon_browser_check'));
const GIRLS = String(opt('girls', 'thiefChan,kissDevil,peachGal,jitoMaid,sweetOnee,fallenSister,fallenDancer,pinkBreathImp,bustSuccubus,plumpGal')).split(',');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const VITE_PORT = 5199;
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const note = (kind, text) => { problems.push({ kind, text }); console.log(`  ✗ ${kind}: ${text}`); };

const session = browserRun('mdcheck-');
try {
  await checkGame();
} finally {
  await session.close();
}

async function checkGame() {
  // ---- 開発サーバー ----
  const vite = await session.start(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(VITE_PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let viteLog = '';
  vite.stdout.on('data', (d) => { viteLog += d; });
  vite.stderr.on('data', (d) => { viteLog += d; });
  for (let i = 0; i < 60 && !/Local/.test(viteLog); i++) await sleep(250);   // 色の記号がはさまるので、「Local:」では見つからない

  if (!/Local/.test(viteLog)) throw new Error('開発サーバーが起動しない');

  // ---- Chrome ----
  const CDP_PORT = await session.startBrowser(CHROME, ['--headless=new', '--window-size=1600,900',
    '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check', 'about:blank']);
  let target = null;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(250);
    try { target = (await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json()).find((t) => t.type === 'page'); } catch { /* まだ */ }
  }
  if (!target) throw new Error('Chrome に接続できない');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r, { once: true }));
  let seq = 0;
  const pending = new Map();
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      note('例外', `${d.exception?.description?.split('\n').slice(0, 3).join(' / ') ?? d.text}`);
    } else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(m.params.type)) {
      note('console.error', m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    } else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !/favicon/.test(m.params.entry.url ?? '')) {
      note('ログ', `${m.params.entry.text} ${m.params.entry.url ?? ''}`.slice(0, 300));
    } else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400 && !/favicon/.test(m.params.response.url)) {
      note('読み込み失敗', `${m.params.response.status} ${m.params.response.url}`);
    }
  });
  const send = (method, params = {}) => new Promise((resolve) => {
    const id = ++seq;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
  /** ページの中で式を評価する（返り値は JSON にできる値） */
  async function run(expr) {
    const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) note('確認スクリプト', `${r.result.exceptionDetails.exception?.description?.split('\n')[0]} ← ${expr.slice(0, 80)}`);
    return r.result?.result?.value;
  }
  let shot = 0;
  async function screenshot(name) {
    const r = await send('Page.captureScreenshot', { format: 'png' });
    const file = path.join(OUT, `${String(++shot).padStart(2, '0')}_${name}.png`);
    fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
    return file;
  }

  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://localhost:${VITE_PORT}/` });
  for (let i = 0; i < 80 && !(await run('return Boolean(window.__game)')); i++) await sleep(250);
  if (!(await run('return Boolean(window.__game)'))) throw new Error('ゲームが起動しない');
  await sleep(1500);
  console.log('タイトル');
  await screenshot('title');

  // ---- ダンジョンへ ----
  const G = 'const g = window.__game; const ex = g.exploration; const c = g.combat;';
  await run(`${G} g.showBaseCamp(); return true;`);
  await sleep(800);
  await screenshot('base');
  await run(`${G} g.enterStage('dungeon'); return true;`);
  await sleep(1200);
  await run(`for (const b of document.querySelectorAll('button')) if (b.textContent.startsWith('選ばない')) b.click(); return true;`);
  await sleep(800);
  await screenshot('dungeon');
  // 床のトラップ：主人公のまわりに置いて、罠見の水晶で見えるようにする
  await run(`${G}
    const h = ex.hero;
    const ids = ['healSpring', 'pinkGas', 'mimicChest', 'treasure', 'alarmBell', 'warp'];
    const cells = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]].filter(([dx, dy]) => ex.map.isWalkable(h.tx + dx, h.ty + dy));
    ex.floorTraps = cells.map(([dx, dy], i) => ({ x: h.tx + dx, y: h.ty + dy, id: ids[i], revealed: false }));
    g.save.persistent.consumables.trapSight = 1;
    c.eco.useItem('trapSight');
    return true;`);
  await sleep(700);
  await screenshot('floor_traps');
  await run(`${G} ex.floorTraps = []; return true;`);

  /** 技・拘束・誘いの進行を、少しずつ進める（誘いは断る。拘束はしばらく見てから振りほどく） */
  async function settle(sec, { escapeAfter = 3 } = {}) {
    const t0 = Date.now();
    while (Date.now() - t0 < sec * 1000) {
      await sleep(400);
      await run(`${G}
        if (c.choice && !c.choice.prelude) c.resolveChoice('resist');
        if (c.bound && !c.climax.isClimax() && c.bound.elapsed >= ${escapeAfter}) c.escapeBound('escape');
        return true;`);
    }
  }

  for (const id of GIRLS) {
    console.log(`== ${id}`);
    // 拘束・誘い・絶頂を終わらせてから、ほかの敵を片づけ、隣に出す
    for (let i = 0; i < 30; i++) {
      const busy = await run(`${G}
        if (c.choice && !c.choice.prelude) c.resolveChoice('resist');
        if (c.bound && !c.climax.isClimax()) c.escapeBound('escape');
        return Boolean(c.bound || c.choice || c.solo || c.climax.isClimax() || c.director.busy() || c.stage.busy());`);
      if (!busy) break;
      await sleep(500);
    }
    const ok = await run(`${G}
      ex.units = ex.units.filter((u) => u.kind !== 'enemy');
      const h = ex.hero;
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
      let e = null;
      for (const [dx, dy] of spots) {
        if (ex.map.isWalkable(h.tx + dx, h.ty + dy) && !ex.unitAt(h.tx + dx, h.ty + dy)) { e = ex.spawnEnemy('${id}', h.tx + dx, h.ty + dy, 5); break; }
      }
      if (!e) return false;
      e.setDir(h.tx - e.tx, h.ty - e.ty);
      ex.refresh?.();
      c.hs.mp = c.hs.maxMp; c.hs.hp = c.hs.maxHp;
      return true;`);
    if (!ok) { note('確認スクリプト', `${id} を出せる場所が無い`); continue; }
    await sleep(600);
    await screenshot(`${id}_appear`);
    // 技を順番に（通常 → 拘束 → 特殊 → …）
    const n = await run(`${G} const d = (await import('/src/data/enemies.js')).ENEMIES_BY_ID['${id}']; return [d.normalSkill, ...d.bindSkills, ...d.skills].length;`);
    for (let i = 0; i < n; i++) {
      await run(`${G} if (!c.bound && !c.choice && !c.director.busy() && !c.stage.busy()) g.castNextSkill(); return true;`);
      await sleep(700);
      if (i === 1) await screenshot(`${id}_bind`);
      await settle(4.5);
    }
    // ツリーで覚える技も（最上位技まで）：ツリーを伸ばして、技を直接使わせる
    const treeSkills = await run(`${G}
      const { SKILL_TREES } = await import('/src/data/skillTrees.js');
      const t = SKILL_TREES['${id}'];
      return ['charm', 'cruel', 'tease'].flatMap((b) => t?.[b] ?? []).flatMap((x) => x.effects).filter((x) => x.kind === 'skill').map((x) => x.id);`);
    for (const sid of treeSkills ?? []) {
      await run(`${G}
        const { SKILL_DEFS } = await import('/src/data/skills.js');
        const e = ex.units.find((u) => u.speciesId === '${id}');
        if (!e || c.bound || c.choice || c.director.busy() || c.stage.busy()) return false;
        c.hs.mp = c.hs.maxMp;
        e.choiceCooldown = 0;
        if (SKILL_DEFS['${sid}'].category === 'bind') c.startBound(e, '${sid}'); else c.useSkill(e, '${sid}', {});
        return true;`);
      await settle(5);
    }
    // たまっていくもの（状態一覧に出る）
    await run(`${G} for (const k of ['thiefChan.kamo', 'kissDevil.mark', 'peachGal.melt', 'peachGal.friend', 'jitoMaid.watch', 'sweetOnee.relief']) c.setMeter(k, k.endsWith('mark') || k.endsWith('watch') ? 3 : 60); c.girlEach('turnEnd'); return true;`);
    await sleep(500);
    await screenshot(`${id}_meters`);
    // 倒す
    await run(`${G} const e = ex.units.find((u) => u.speciesId === '${id}'); if (e) { e.hp = 1; c.heroAttack(e); } return true;`);
    await settle(2);
  }

  // ---- 完全体の見た目（オーラ・透明化） ----
  console.log('== 完全体');
  await run(`${G}
    const { addTreePoints } = await import('/src/battle/skillTree.js');
    for (const id of ${JSON.stringify(GIRLS)}) addTreePoints(g.save.persistent, id, { charm: 60, cruel: 60, tease: 60 }, g.B);
    ex.units = ex.units.filter((u) => u.kind !== 'enemy');
    const h = ex.hero;
    ${JSON.stringify(GIRLS)}.forEach((id, i) => { const x = h.tx - 2 + i, y = h.ty + 2; if (ex.map.isWalkable(x, y) && !ex.unitAt(x, y)) ex.spawnEnemy(id, x, y, 5); });
    ex.refresh?.();
    c.girlEach('turnEnd');
    return true;`);
  await sleep(1200);
  await screenshot('complete');

  // ---- キャラ設定画面：髪型・髪の色 ----
  console.log('== キャラ設定');
  await run(`${G} g.showBaseCamp(); return true;`);
  await sleep(500);
  for (const id of GIRLS) {
    await run(`${G}
      const { setGirlLook, hairStylesFor } = await import('/src/data/girlLooks.js');
      const st = hairStylesFor('${id}');
      setGirlLook(g.save.persistent, '${id}', { style: st[st.length - 1].id, hairColor: '#ff6fb5' });
      g.openCharmEditor('${id}');
      return true;`);
    await sleep(900);
    await screenshot(`${id}_editor`);
    await run(`for (const b of document.querySelectorAll('button')) if (/閉じる|もどる|戻る/.test(b.textContent)) { b.click(); break; } document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' })); return true;`);
    await sleep(400);
  }

  // ---- 立ち姿の図鑑（チャームポイントを決めた子）----
  console.log('== 図鑑');
  for (const id of GIRLS) {
    await run(`${G}
      const { setCharmPoints, getCharmPoints } = await import('/src/data/charmPoint.js');
      const { recordDefeat } = await import('/src/battle/learning.js');
      const p = g.save.persistent;
      if (!p.charmPoints?.['${id}']?.length) setCharmPoints(p, '${id}', getCharmPoints(p, '${id}', g.B.charm), g.B.charm);
      for (const [f, n] of [[1, 1], [3, 2], [5, 1]]) for (let i = 0; i < n; i++) recordDefeat(p, { causeRaceId: '${id}', skillId: 'normalAttack', defeatType: 'beatenDown', floor: f, stageId: 'dungeon' }, g.B);
      g.openStatueCodex('${id}', () => {});
      return true;`);
    await sleep(900);
    await screenshot(`${id}_codex`);
    await run(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' })); return true;`);
    await sleep(300);
  }

  // ---- 勇者のウェブ（レアスキル）・敗北の回想（ゲームオーバーの選択肢） ----
  console.log('== レアスキル・選択肢');
  await run(`${G}
    const p = g.save.persistent;
    p.rp = 3000;
    p.baseUpgrades = { ...(p.baseUpgrades ?? {}), entryPick: 2 };
    p.rareSkills = { rareReason: true, rareSeal: true };
    p.rareEquip = 'rareSeal';
    g.openHeroWeb({ save: g.save, B: g.B, onClose: () => {} });
    return true;`);
  await sleep(900);
  await screenshot('hero_web_rare');
  await run(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape' })); return true;`);
  await sleep(300);
  await run(`${G}
    g.recapView.show({ raceId: 'kissDevil', name: 'キス小悪魔', skill: 'キス', line: 'ふふ……また来てね♡', expLost: 1234, climaxes: 5, peakLevel: 3000, level: 2800, defeats: 2, weakTo: 1.14, harvest: null, rpGain: 40,
      choice: { rpBase: 40, vowRp: 60, forgetRp: 20, webTotal: 18, forgetKeep: 0.5 }, hints: ['テスト'] });
    return true;`);
  await sleep(1500);
  await screenshot('defeat_choice');
  await run(`document.querySelectorAll('button').forEach((b) => { if (b.textContent.includes('そのまま')) b.click(); }); return true;`);
  await sleep(300);

  // ---- 後片づけ ----
  ws.close();
  console.log(`\n画面：${OUT}（${shot} 枚）`);
  if (problems.length) {
    console.log(`問題 ${problems.length} 件`);
    const uniq = new Map();
    for (const p of problems) uniq.set(`${p.kind}: ${p.text}`, (uniq.get(`${p.kind}: ${p.text}`) ?? 0) + 1);
    for (const [t, k] of uniq) console.log(`  ${k}× ${t}`);
    process.exitCode = 1;
  } else console.log('問題なし');
}
