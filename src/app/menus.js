// File: src/app/menus.js
// メニューとステータス（2026-12-27。src/main.js から切り出し）
import { openStatusView } from '../ui/statusView.js';
import { B } from '../data/balance.js';
import { scheduleSave } from '../core/storage.js';
import { attackPower, fullBladeMul } from '../battle/heroBonus.js';
import { collectDebuffs } from '../ui/debuffPanel.js';
import { ITEM_IDS, ITEMS } from '../data/shopCatalog.js';
import { honeyPlan, mapReadable } from '../battle/items.js';
import { openDebugLoadoutView } from '../ui/debugLoadoutView.js';
import { snapshot } from '../ui/heroStatus.js';
import { statBars, statDiffs } from '../ui/statBars.js';
import { openGuideView } from '../ui/guideView.js';
import { openGameMenu } from '../ui/gameMenu.js';
import { openTitleDebugPanel } from '../ui/titleDebugPanel.js';
import { app } from './state.js';
import { combat, audio, floatLog, clock, save, loadEnemyPortrait, applyKeys, timeMode, exploration, fitScreen } from './core.js';
import { atBase } from './scene.js';
import { openBaseOverlay, refreshBaseHero, statusEnv, rebuildBaseKeepHero } from './camp.js';
import { retreatToBase } from './runFlow.js';
import { endRecollection, startRecollection, startFxLab } from './recollection.js';
import { pushExploreAction, debugAction } from './playInput.js';

/** あきらめる（ステータスの 2 回押しで確定。2026-12-15：上のメニューから移した）。できなければ、理由 */
function giveUpNow() {
  if (atBase()) return '拠点では使えない';
  const why = combat.giveUpBlocked();
  if (why) { audio.playSE('uiDeny'); floatLog.push({ text: `あきらめられない（${why}）`, color: 'red', mark: '◇' }); return why; }
  if (clock.paused) clock.togglePause('esc');
  if (!combat.giveUp()) floatLog.push({ text: 'あきらめられなかった……', color: 'red', mark: '◇' });
  return null;
}

let pendingItemTurn = false;

// ---- メニューの画面（ひとつずつ独立）：ステータス（ステージ中の M・姿見）・図鑑（本棚）・回想部屋（水晶）・織り直しの祭壇・設定（オルゴール・タイトル）----
// ---- ステータス：マップを少しぼかして、その上に（ui/statusView.js）----
let statusView = null;
export function openStatus({ tab = null } = {}) {
  if (combat.bound) return;   // 拘束中は、ステータスを開かない（設定は開ける。openMenu）
  if (statusView?.isOpen() || app.gameMenu?.isOpen()) return;
  clock.resume('esc');   // 一時停止から開いた：ここで選んだこと（アイテム・拠点へ戻る）が、止まったままにならないように
  clock.pause('status');
  audio.playSE('heartPop');   // 2026-12-11：開く音
  statusView = openStatusView({
    save, B, tab: tab ?? (atBase() ? 'gear' : null),   // 拠点ではアイテムを使えないので、装備のタブで開く
    resistanceOf: (attr) => combat.eco.resistanceOf(attr),
    retreat: atBase() ? null : () => retreatToBase(),
    inSandbox: () => Boolean(save.sandboxBackup),
    endRecollection,
    onChange: () => scheduleSave(save),
    // 2026-12-15：上のメニュー（☰）・左の攻撃力と耐性・右上の永続デバフ・左上のアイテムを、ステータスへ
    items: () => statusItems(),
    skillMana: (id) => combat.skillMana(id),
    useItem: (id) => pushExploreAction({ action: 'item', itemId: id, source: 'pointer' }),
    defenseRows: () => combat.heroDefenseParts(),   // 防御力の内訳（2026-12-29）
    defenseOff: () => combat.defenseOff(),
    limitReading: () => combat.limitOn() || combat.climax.isClimax() ? combat.limitReading() : null,
    attackNow: () => {
      const blade = fullBladeMul(save, B);
      return { atk: attackPower(save, B) * combat.eco.attackMul() * blade, mul: blade };
    },
    debuffs: () => collectDebuffs(save.persistent, B).filter((d) => !String(d.id).startsWith('mark:')),   // 負けの証は、別の欄に
    giveUp: atBase() || exploration.haven ? null : () => giveUpNow(),   // セーフティルームには、身を任せる相手がいない
    toggleLog: () => { audio.playSE('uiTab'); floatLog.toggleHistory(); },
    toggleMap: () => {
      if (!mapReadable(exploration)) {
        floatLog.push({ text: '地図の心得を失っている', color: 'gold', mark: '◇' });
        return false;
      }
      audio.playSE('uiTab');
      save.settings.showMinimap = !save.settings.showMinimap;
      scheduleSave(save);
      return save.settings.showMinimap;
    },
    mapOn: () => Boolean(save.settings.showMinimap && mapReadable(exploration)),
    onClose: () => {
      audio.playSE('uiClose');
      statusView = null;
      clock.resume('status');
      scheduleSave(save);
    }
  });
}

/** ステータスのアイテムの札（2026-12-15）：持っている物を先に。使えない理由も */
function statusItems() {
  const have = save.persistent.consumables ?? {};
  const list = ITEM_IDS.filter((id) => !ITEMS[id].passive).map((id) => {
    const it = ITEMS[id];
    const n = have[id] ?? 0;
    const why = atBase() ? '冒険の最中にだけ使える' : combat.eco.itemBlocked(id);
    const plan = id === 'levelHoney' && n > 0 && !atBase() ? honeyPlan(combat.hs, B) : null;
    const preview = plan?.gain ? plan.text : '';
    return { id, icon: it.icon ?? '◇', name: it.name, desc: it.desc, preview, n, ok: !why, why };
  });
  return [...list.filter((x) => x.n > 0), ...list.filter((x) => x.n <= 0)];
}

// ---- デバッグの装備棚（拠点）：武器・防具・装飾品を自由に選ぶ ----
export function openDebugArmory() {
  audio.playSE('heartPop');
  openBaseOverlay('debugArmory', (done) => openDebugLoadoutView({
    B, save,
    apply: () => { refreshBaseHero(); scheduleSave(save); },
    status: () => { const s = snapshot(save, B, statusEnv()); return statBars(statDiffs(s, s, { all: true })); },
    onClose: done
  }));
}

// ---- 遊び方：ゲームの仕組みの Q&A（ui/guideView.js・本文は data/guide.js）。拠点でも、冒険の一時停止からでも ----
let guideView = null;
export function openGuide(topic = null) {
  if (guideView || app.gameMenu?.isOpen()) return;
  audio.playSE('heartPop');
  clock.pause('guide');
  guideView = openGuideView({ B, save, topic, onClose: () => { guideView = null; clock.resume('guide'); audio.playSE('uiClose'); } });
}

/** 声の音量の試聴：拘束中の録音を、3 秒だけ */
let voiceTimer = null;
function testVoice(on = true) {
  clearTimeout(voiceTimer);
  const play = (level) => audio.setStream('voiceTest', 'assets/stream/voice/bind_tempt.mp3', level, { fadeSec: 0.3 });
  play(on ? B.audio.bindVoice.gain : 0);
  if (on) voiceTimer = setTimeout(() => play(0), 3000);
}

export function openMenu(tab = 'settings') {
  if (combat.bound && tab !== 'settings') return;   // 拘束中に開けるのは、設定だけ（声が流れているのは、そのときなので。2026-12-28）
  if (app.gameMenu?.isOpen()) return;
  clock.pause('menu');
  audio.playSE('heartPop');   // 2026-12-11：開く音
  app.gameMenu = openGameMenu({
    save, B, tab,
    loadPortrait: loadEnemyPortrait,
    onVolume: (volume) => audio.setVolume(volume),
    onSettings: () => {
      applyKeys();
      audio.setSpatialEnabled(save.settings.spatialAudio);
      fitScreen();
      scheduleSave(save);
    },
    onTestSe: () => audio.playSE('heartPop'),
    onTestVoice: testVoice,
    resistanceOf: (attr) => combat.eco.resistanceOf(attr),
    attackMul: () => combat.eco.attackMul(),
    densityExpMul: () => combat.densityExpMul(),
    canUseItem: (id) => combat.eco.canUseItem(id) && timeMode.mode === 'TURN' && !atBase(),
    useItem: (id) => {
      if (atBase() || timeMode.mode !== 'TURN') return { ok: false, message: '冒険の最中にだけ使える' };
      const res = combat.eco.useItem(id);
      if (res.ok) pendingItemTurn = true;
      return res;
    },
    startRecollection,
    startFxLab,
    inSandbox: () => Boolean(save.sandboxBackup),
    endRecollection,
    runDebug: (id, opts) => {
      const res = debugAction(id, opts);
      floatLog.push({ text: res.message, color: res.ok ? 'cyan' : 'red', mark: '◇' });
      return res;
    },
    openDebugSettings: atBase() ? () => {
      const editor = openTitleDebugPanel({ save, B, resistOffset: (a) => combat.eco.resistOffset(a), resistClamp: (v) => combat.eco.clampResistShown(v), onClose: (ch) => { scheduleSave(save); editor.remove(); if (ch?.companions && exploration.base) rebuildBaseKeepHero(); } });
      Object.assign(editor.style, { position: 'fixed', zIndex: '960' });
      document.body.append(editor);
    } : null,
    onClose: () => {
      audio.playSE('uiClose');
      app.gameMenu = null;
      testVoice(false);
      clock.resume('menu');
      if (exploration.base) refreshBaseHero();   // 拠点で強化した最大MP・開始レベルなどを、すぐに反映
      scheduleSave(save);
      // アイテムを使ったら、1ターン経つ
      if (pendingItemTurn) {
        pendingItemTurn = false;
        if (!combat.bound && !exploration.phaseBusy()) exploration.doWait();
      }
    }
  });
}
