// File: src/ui/menu/settingsPage.js
// 設定：音量・見た目・操作・セーブデータ
import { profileSetting } from './profileSetting.js';
import { card, rowGrid, el, button, UI_SCALES, UI_SCALE_NAMES } from '../uiKit.js';
import { isFullscreen, toggleFullscreen, isApp, quitGame } from '../../core/shell.js';
import { hasRestartBackup, restoreBeforeRestart } from '../../core/restart.js';
import { saveNow, exportSaveText, importSaveText, replaceSave } from '../../core/storage.js';
import { keepText, writeKeepText } from '../../core/runKeep.js';
import { buildInventoryDebug } from '../inventoryDebug.js';
import { DEBUG_ENABLED } from '../../core/debugFlag.js';

/** 設定：音量・見た目・操作・セーブデータ */
export function createSettingsPage({ o, B, fit, save, body, openKeys, render }) {
  let debugBagOpen = false;    // 設定：所持金・アイテムのデバッグ欄を開いているか

  /** 音量 */
  function soundCard({ s }) {
    const sound = card('音量');
    const row = rowGrid(sound, { form: true });
    for (const [key, label] of [['master', '全体'], ['bgm', 'BGM'], ['se', '効果音'], ['voice', '声'], ['amb', '環境音']]) {
      const test = { master: o.onTestSe, se: o.onTestSe, voice: o.onTestVoice }[key];
      const wrap = el('div', '', { display: 'grid', gridTemplateColumns: '1fr 48px 64px', gap: '10px', alignItems: 'center', width: '100%', maxWidth: '560px' });
      const r = el('input', '', { width: '100%' });
      r.type = 'range';
      r.min = '0';
      r.max = '1';
      r.step = '0.05';
      r.value = String(s.volume[key] ?? 1);
      const out = el('span', `${Math.round((s.volume[key] ?? 1) * 100)}%`, { textAlign: 'right' });
      r.addEventListener('input', () => {
        s.volume[key] = Number(r.value);
        out.textContent = `${Math.round(s.volume[key] * 100)}%`;
        o.onVolume(s.volume);
      });
      r.addEventListener('change', () => {
        o.onSettings();
        test?.();
      });
      wrap.append(r, out, test ? button('試聴', () => test(), { small: true }) : el('span'));
      row(label, wrap, undefined, { voice: '拘束されているときと、耳元で流れ続ける、録音の声です。', amb: '雨・風・虫の声・人のざわめきなど、その場所の音です。' }[key] ?? null);
    }
    body.append(sound);
  }

  /** 文字の大きさ */
  function viewCard({ s }) {

    const view = card('表示');
    const vrow = rowGrid(view, { form: true });
    const scaleSel = el('select', '', { padding: '6px', fontSize: '15px' });
    for (const k of Object.keys(UI_SCALES)) {
      const opt = el('option', UI_SCALE_NAMES[k]);
      opt.value = k;
      scaleSel.append(opt);
    }
    scaleSel.value = s.uiScale ?? 'large';
    scaleSel.addEventListener('change', () => { s.uiScale = scaleSel.value; fit(); o.onSettings(); });
    vrow('文字の大きさ', scaleSel);
    vrow('胸の大きさ', profileSetting(save, () => o.onSettings()));
    body.append(view);
  }

  /** 強さ：吸われる経験値・演出の頻度・拘束の長さ */
  function tuneCard({ s }) {

    // 強さの設定
    const tune = card('強さ', { help: '脱出のクリック数と、与えるダメージは変わらない。' });
    const trow = rowGrid(tune, { form: true });
    s.tuning ??= { drainMul: 1, showFreq: 'normal', bindLen: 1 };
    const pick = (opts, value, onChange) => {
      const sel = el('select', '', { padding: '6px', fontSize: '15px' });
      for (const [v, l] of opts) {
        const opt = el('option', l);
        opt.value = String(v);
        sel.append(opt);
      }
      sel.value = String(value);
      sel.addEventListener('change', () => { onChange(sel.value); o.onSettings(); });
      return sel;
    };
    trow('吸われる経験値', pick(B.tuning.drainMuls.map((v) => [v, `×${v}${v === 1 ? '（標準）' : ''}`]), s.tuning.drainMul ?? 1, (v) => { s.tuning.drainMul = Number(v); }));
    trow('演出の頻度', pick([['low', '少なめ'], ['normal', '標準'], ['high', '多め']], s.tuning.showFreq ?? 'normal', (v) => { s.tuning.showFreq = v; }), undefined, '見せつけなど、大きな演出の起こりやすさ。');
    trow('拘束の長さ', pick(B.tuning.bindLens.map((v) => [v, `×${v}${v === 1 ? '（標準）' : ''}`]), s.tuning.bindLen ?? 1, (v) => { s.tuning.bindLen = Number(v); }), undefined, '長いほど、我慢がゆっくり削られる。');
    body.append(tune);
  }

  /** 画面・操作：長押し・選択肢の時間・全画面・終了 */
  function screenCard({ s }) {

    // 画面（2026-12-09）：全画面の切り替え・ゲームの終了。マウスだけでもできるように（F11・ウィンドウの × に頼らない）
    const scr = card('画面・操作');
    const srow = rowGrid(scr, { form: true });
    srow('キー', button('キーを変える', () => openKeys(), { small: true }));
    // はじめての案内（2026-12-28。data/firstTips.js）
    const tipWrap = el('div', '', { display: 'flex', alignItems: 'center', gap: '14px' });
    const tipOn = el('input');
    tipOn.type = 'checkbox';
    tipOn.checked = s.tips.on !== false;
    tipOn.addEventListener('change', () => { s.tips.on = tipOn.checked; o.onSettings(); });
    const again = button('はじめから出し直す', () => {
      s.tips = { on: true, seen: {} };
      tipOn.checked = true;
      again.textContent = '読んだ案内を、また出します';
      again.disabled = true;
      o.onSettings();
    }, { small: true });
    tipWrap.append(tipOn, again);
    srow('はじめての案内', tipWrap, undefined, 'はじめての場面で 1 回だけ出る案内。');
    // 長押しの長さ（攻撃準備・敵を調べる）：マウスの操作がゆっくりでも、移動のクリックが長押しにならないように
    const holdSel = el('select', '', { padding: '6px' });
    for (const [v, l] of [['short', '短い'], ['normal', '標準'], ['long', '長い']]) {
      const opt = el('option', l);
      opt.value = v;
      holdSel.append(opt);
    }
    holdSel.value = s.holdSpeed ?? 'normal';
    holdSel.addEventListener('change', () => { s.holdSpeed = holdSel.value; o.onSettings(); });
    srow('長押しの長さ', holdSel, undefined, 'クリックが長押しになってしまうときは、長くする。');
    // 選択肢の制限時間（2026-12-09）：敵の技の選択肢・おかわりの誘い。マウスでボタンまで動かす時間がほしいとき。止めると、答えるまで待ってくれる
    const decSel = el('select', '', { padding: '6px' });
    const DEC = [[1.5, '短め'], [1, '標準'], [0.5, '長め（2 倍）'], [0, '止める（答えるまで待つ）']];
    for (const [v, l] of DEC) {
      const opt = el('option', l);
      opt.value = String(v);
      decSel.append(opt);
    }
    const curDec = Number(s.decisionTimerScale ?? 1);
    decSel.value = String(DEC.reduce((a, b) => (Math.abs(b[0] - curDec) < Math.abs(a[0] - curDec) ? b : a))[0]);
    decSel.addEventListener('change', () => { s.decisionTimerScale = Number(decSel.value); o.onSettings(); });
    srow('選択肢の制限時間', decSel, undefined, '誘いに答えるまでの時間。');
    const fs = el('input');
    fs.type = 'checkbox';
    isFullscreen().then((on) => { fs.checked = on; });
    fs.addEventListener('change', () => { toggleFullscreen().then((on) => { fs.checked = on; }); });
    srow('全画面（F11）', fs);
    if (isApp()) {
      // 押し間違いで終わらないように、2回押し（3 秒で戻る）
      let armed = null;
      const quit = button('セーブして終了', () => {
        if (!armed) {
          quit.textContent = 'もう一度押すと終了します';
          armed = setTimeout(() => { armed = null; quit.textContent = 'セーブして終了'; }, 3000);
          return;
        }
        clearTimeout(armed);
        saveNow(save);
        quitGame();
      }, { small: true });
      quit.style.justifySelf = 'start';
      srow('ゲームの終了', quit);
    }
    body.append(scr);
  }

  /** 演出の入り切り */
  function fxCard({ s }) {

    const fx = card('演出');
    const frow = rowGrid(fx, { form: true });
    const sel = el('select', '', { padding: '6px' });
    for (const [v, l] of [['full', 'すべて'], ['reduced', '控えめ'], ['off', 'なし']]) {
      const opt = el('option', l);
      opt.value = v;
      sel.append(opt);
    }
    sel.value = s.flashback;
    sel.addEventListener('change', () => { s.flashback = sel.value; o.onSettings(); });
    frow('フラッシュバック', sel);
    for (const [key, label] of [['screenShake', '画面の揺れ'], ['kissMarks', 'キスマーク'], ['spatialAudio', '立体音響'], ['showMinimap', 'ミニマップ'], ['lowMpHeartbeat', '我慢が少ないときの鼓動']]) {
      const c = el('input');
      c.type = 'checkbox';
      c.checked = s[key] !== false;
      c.addEventListener('change', () => { s[key] = c.checked; o.onSettings(); });
      frow(label, c);
    }
    const fineC = el('input');   // 2026-12-30：core/renderScale.js
    fineC.type = 'checkbox';
    fineC.checked = s.mapFine !== false;
    fineC.addEventListener('change', () => { s.mapFine = fineC.checked; o.onSettings(); });
    frow('マップとキャラを細かく描く', fineC, undefined, '切ると粗くなり、動きが軽くなります。');
    const lensC = el('input');   // 2026-12-24：data/lens.js の表
    lensC.type = 'checkbox';
    lensC.checked = s.mapLens !== false;
    lensC.addEventListener('change', () => { s.mapLens = lensC.checked; o.onSettings(); });
    frow('遠くのぼけと灯りのにじみ', lensC, undefined, '遠くの景色をぼかし、灯りをにじませます。切ると、くっきり見えて、動きも少し軽くなります。');
    body.append(fx);
  }

  /** セーブデータの書き出しと読み込み */
  function saveCard() {

    // セーブデータ（2026-12-04）：ファイルに書き出す・読み込む（長く遊んだデータの控え）
    const sv = card('セーブデータ');
    sv.append(el('div', isApp() ? 'セーブは、このアプリの中に 1 つだけです。壊れたときに戻せるよう、ときどき書き出してください。' : 'セーブは、このブラウザの中に 1 つだけです。履歴の消去で消えることがあるので、ときどき書き出してください。', { fontSize: '13px', color: '#cbbbd0', marginBottom: '8px' }));
    const svMsg = el('div', '', { fontSize: '13px', marginTop: '8px', minHeight: '18px' });
    const svRow = el('div', '', { display: 'flex', gap: '10px', flexWrap: 'wrap' });
    svRow.append(button('ファイルに書き出す', () => {
      try {
        const blob = new Blob([exportSaveText(save, { runKeep: keepText(save) })], { type: 'application/json' });
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const a = el('a');
        a.href = URL.createObjectURL(blob);
        a.download = `mdungeon-save-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        svMsg.style.color = '#9fe3ff';
        svMsg.textContent = `書き出しました（${a.download}）`;
      } catch (e) {
        svMsg.style.color = '#ff8fa8';
        svMsg.textContent = `書き出せませんでした：${e.message}`;
      }
    }));
    const file = el('input');
    file.type = 'file';
    file.accept = '.json,application/json';
    file.style.display = 'none';
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      file.value = '';
      if (!f) return;
      try {
        const next = importSaveText(await f.text());
        const runs = next.persistent?.runCount ?? 0;
        if (!window.confirm(`「${f.name}」を読み込みます。
今のセーブは、このファイルの中身で上書きされます（元に戻せません）。

読み込むと、ゲームが最初から読み込み直されます。よろしいですか？
（ファイルの記録：冒険 ${runs} 回）`)) return;
        const { runKeep, ...body2 } = next;   // 途中の冒険の続き（2026-12-28）：付いていれば置きかえる・無ければ、いまの控えを捨てる
        replaceSave(body2);
        writeKeepText(runKeep);
        location.reload();
      } catch (e) {
        svMsg.style.color = '#ff8fa8';
        svMsg.textContent = `読み込めませんでした：${e.message}`;
      }
    });
    svRow.append(button('ファイルから読み込む', () => file.click()), file);
    if (hasRestartBackup()) svRow.append(button('「はじめから」の前に戻す', () => {
      if (!window.confirm('「はじめから」の直前の控えに戻します。今のセーブは上書きされます。戻しますか？')) return;
      try {
        restoreBeforeRestart();
        location.reload();
      } catch (e) {
        svMsg.style.color = '#ff8fa8';
        svMsg.textContent = `戻せませんでした（${e.message}）`;
      }
    }));
    sv.append(svRow, svMsg);
    body.append(sv);
  }

  /** デバッグ：所持金・アイテム・装備 */
  function debugCard() {

    // デバッグ：所持金・アイテム・装備を自由に変更（開いたまま操作できるよう、折りたたみ）
    const dbg = card('');
    const det = el('details');
    det.open = debugBagOpen;
    det.addEventListener('toggle', () => { debugBagOpen = det.open; });
    det.append(el('summary', 'デバッグ：所持金・アイテム・装備を変更する', { cursor: 'pointer', color: '#ffb9dc', fontWeight: 'bold' }));
    det.append(buildInventoryDebug(save, B, () => {
      o.onSettings();
      const top = body.scrollTop;
      render();
      body.scrollTop = top;
    }));
    dbg.append(det);
    if (DEBUG_ENABLED) body.append(dbg);
  }

  // ---- 設定 ----
  function renderSettings() {
    const s = save.settings;
    soundCard({ s });
    viewCard({ s });
    tuneCard({ s });
    screenCard({ s });
    fxCard({ s });
    saveCard();
    debugCard();
  }

  return { renderSettings };
}
