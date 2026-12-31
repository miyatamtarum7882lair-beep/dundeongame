// File: src/app/runFlow.js
// 冒険の流れ（2026-12-27。src/main.js から切り出し）：タイトル・敗北の回想と夢・撤退・ステージクリア・片付け
import { heroWebNotice } from '../ui/heroWebNotice.js';
import { CORRUPTION } from '../data/corruption.js';
import { scheduleSave, saveNow, hasSavedGame } from '../core/storage.js';
import { inUnfinishedRun, readKeep } from '../core/runKeep.js';
import { castleLevelOf } from '../data/brothelFloors.js';
import { stageOf, gateAfterClear, gateAfterDefeat, FINAL_STAGE_ID } from '../data/stages.js';
import { openStageClearView } from '../ui/stageClearView.js';
import { B } from '../data/balance.js';
import { openRestart } from '../ui/restartView.js';
import { openTitleScreen } from '../ui/titleScreen.js';
import { isApp, quitGame } from '../core/shell.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';
import { openDreamView } from '../ui/dreamView.js';
import { themeOf } from '../data/enemyThemes.js';
import { withSpriteFallback } from '../ui/girlArt.js';
import { applyDream } from '../battle/dream.js';
import { app } from './state.js';
import { floatLog, audio, battleFx, bgm, clock, combat, exploration, save, kissMarks, bodyMarks, sensual, loadEnemyPortrait } from './core.js';
import { atBase } from './scene.js';
import { crest, recapView, webToast, girlGrowth } from './battleViews.js';
import {
  kneadFx, kickFx, tentacleFx, otamaFx, sealTagFx, ringStrokeFx, syringeFx, tipScratchFx, academyFx, slimeSleeveFx, offerDrainFx, densityGauge,
  densityFeed, heroWebHud, hudBarFx, defenseShield, lossAudio, drainAudio
} from './gaugeViews.js';
import { effects } from './mapViews.js';
import { showBaseCamp, resumeStage } from './camp.js';
import { openMenu } from './menus.js';
import { endDefeatSkip } from './holdButtons.js';

export function refreshCorruption() {
  if (crest.refresh()) {
    floatLog.pushKind('corruptionUp', { name: CORRUPTION.names[crest.state.level] });
    if (crest.state.level >= CORRUPTION.max) floatLog.push({ text: '堕ちきった……守りはもう無くて、吸われる経験値がいちばん多い', color: 'pink', mark: '♥', importance: 'major' });
    audio.playSE('conditionPermanent');
  }
  bgm.setMood(crest.state.mood);
}

recapView.onClose = () => {
  if (!pendingAfterDefeat) audio.playSE('uiClose');   // 2026-12-11（夢へ続くときは、夢の音が鳴る）
  clock.resume('recap');
  effects.liftBlackout();   // 回想を閉じたら、暗転が明ける
  if (pendingAfterDefeat) showDefeatDream();
};

combat.on('defeatRecap', (info) => {
  if (!exploration.arena && combat.defeated) app.runEndTitle = 'ゲームオーバー';
  // 敗北のあとは、回想 → 夢 → 拠点（模擬戦の敗北は除く）。相手がいない負け（raceId が無い）は、夢を飛ばして拠点へ
  if (!exploration.arena && combat.defeated) pendingAfterDefeat = { raceId: combat.defeated.raceId };
  if (!exploration.arena && combat.defeated) app.pendingConsole = true;   // 拠点で、仲間が心配して慰めてくれる（2026-12-03）
  clock.pause('recap');
  endDefeatSkip();   // 回想が出たら、早回しと消音をやめる
  const gate = !exploration.arena && combat.defeated ? gateAfterDefeat(save.persistent) : null;
  if (gate?.opened) floatLog.push({ text: '淫魔城の門が開いた！', color: 'gold', mark: '★', importance: 'major' });
  recapView.show({ ...info, gate });
  if (!exploration.arena) audio.playSE('musicBox');   // 2026-12-11：回想が開く（ゆっくり下りるオルゴール）
  refreshCorruption();
});
combat.on('persist', () => {
  refreshCorruption();
  save.currentRun.buffs = combat.buffs.serialize();
  save.currentRun.afterglowTurns = combat.climax.serialize().afterglowTurns;
  scheduleSave(save);
});

// 通常デバフ（一時的な状態異常・蓄積デバフのゲージ・凝縮・余韻・行動不能）を、すべて消す。ダンジョンに入るとき（永続デバフは残る）
export function clearNormalDebuffs() {
  combat.conditions.reset();
  save.currentRun.condenseBy = null;
  save.currentRun.afterglowTurns = 0;
  combat.climax.restore({ afterglowTurns: 0 });
  combat.stunTurns = 0;
  combat.escapeInvulnTurns = 0;
  exploration.refresh();
}
// 拠点へ戻る（ダンジョンの途中で撤退）
export function retreatToBase() {
  if (atBase()) return null;
  if (save.sandboxBackup) return '回想の最中は戻れない';
  const why = exploration.retreatToBase();
  if (why) floatLog.push({ text: why, color: 'red', mark: '◇' });
  return why;
}
exploration.on('retreat', () => {
  combat.clearChoice?.();
  floatLog.push({ text: '拠点へ戻った', color: 'gold', mark: '▲', importance: 'major' });
  app.runEndTitle = '撤退';
  bgm.play('explore');
  showBaseCamp();
});
exploration.on('stageClear', ({ stageId, count }) => {
  if (count === 1 && gateAfterClear(save.persistent, stageId)?.opened) floatLog.push({ text: `${stageOf(FINAL_STAGE_ID).name}の門が開いた！`, color: 'gold', mark: '★', importance: 'major' });
});
let dreamOn = false;   // 淫魔城を抜けても、夢が続いた（クリアの画面の、最後の行の音が変わる）
exploration.on('dreamGoesOn', () => { dreamOn = true; });
// ステージクリア（2026-11-22）：その場で止めて、クリアの演出。閉じたら、冒険を片付けて（finish）拠点へ
exploration.on('dungeonClear', (info) => {
  const st = stageOf(info.stageId);
  const gate = info.first ? gateAfterClear(save.persistent, info.stageId) : null;
  floatLog.push({ text: `${st.name}をクリアした！`, color: 'gold', mark: '★', importance: 'major' });
  combat.clearChoice?.();
  clock.pause('stageClear');
  bgm.play(null);
  const rows = [
    { label: '抜けた階', value: `${info.floors} 階` },
    { label: 'いまのレベル', value: `Lv ${info.level.toLocaleString()}` },
    ...(info.startLevel ? [{ label: '吸われたレベル', value: `${Math.max(0, info.startLevel - info.level).toLocaleString()} 段` }] : []),
    { label: '果てた回数', value: `${info.climaxes} 回` },
    { label: '持ち帰った所持金', value: `${info.gold.toLocaleString()} G` },
    { label: '雪辱ポイント', value: `+${info.rp}` },
    ...(gate ? [{ label: '淫魔城の門', value: gate.lines.join('\n') }] : [])
  ];
  openStageClearView({
    name: st.name, head: st.final ? '最終ステージ' : null, rows, unlock: info.ending ?? (gate?.opened ? `${stageOf(FINAL_STAGE_ID).name}の門が開いた！` : null),
    unlockSe: dreamOn ? 'dreamSink' : !info.ending && gate?.opened ? 'castleGate' : 'uiUnlock',   // 2026-12-31：前は、どれも同じ音
    fontFamily: B.ui.fontFamily, autoSec: 14,
    playSe: (id, o) => audio.playSE(id, o),
    onDone: () => {
      dreamOn = false;
      app.runEndTitle = `${st.name}をクリア`;
      clock.resume('stageClear');
      info.finish?.();
      bgm.play('explore');
      showBaseCamp();
    }
  });
});

// ---- タイトル画面と拠点画面 ----
/** 続きの階の呼び名（「淫魔城 第2階層（上の階）」「草原 3階」） */
function keptPlace({ stageId, floor, data }) {
  const st = stageOf(stageId);
  if (data.currentRun?.haven === floor) return `${st.name} セーフティルーム`;
  if (stageId !== 'brothel') return `${st.name} ${floor}階`;
  const { tier, level } = castleLevelOf(data.currentRun, floor);
  return `${st.name} 第${tier.no}階層${level === 'lower' ? '（下の階）' : level === 'upper' ? '（上の階）' : ''}`;
}
/** 題名から拠点へ。冒険の途中で閉じていたら、撤退として片付けてから（余ったお金・レリックは、雪辱ポイントに。前は、黙って消えていた。2026-12-28） */
function startFromCamp() {
  if (!inUnfinishedRun(save)) { showBaseCamp(); return; }
  if (exploration.retreatToBase()) showBaseCamp();   // 戻れないわけが返ってきたとき（題名の画面では、ふつう無い）も、拠点へは行く
}

// タイトル：ゲームを始める・設定。ゲームを始める → 拠点。冒険の途中で閉じていたら、続きから（2026-12-28）
// 拠点：装備・アイテム・ステータス・図鑑・強化・チャームポイント設定・デバッグ・設定、そして「ダンジョンに入る」。
// ゲームオーバー・ダンジョンクリアのあとも、拠点に戻る。
export function showTitleScreen() {
  // 2026-12-15：タイトルを作り直し（ui/titleScreen.js）。動く背景・並んだ女の子・これまでの記録
  app.closeTitle();
  app.titleActive = true;
  clock.pause('title');
  bgm.setTitle(true);   // 2026-12-15：タイトルの曲
  const kept = readKeep(save);
  const existing = !!kept || hasSavedGame();
  const T = openTitleScreen({
    B, save,
    title: 'ダンジョンゲーム',
    subtitle: '魔王を倒した勇者は、サキュバスの夢に囚われた',
    buttons: [
      ...(kept
        ? [['続きから', () => { if (!resumeStage()) startFromCamp(); }, true, `${keptPlace(kept)}の始めから`], ['拠点から始める', startFromCamp, false, '途中の冒険は、撤退になります']]
        : [[existing ? '続きから' : '冒険を始める', startFromCamp, true]]),
      ...(existing ? [['はじめから', (titleRoot) => openRestart({ save, B, titleRoot, onStart: showBaseCamp })]] : []),
      ['設定', () => openMenu('settings')],
      ...(isApp() ? [['ゲームを終了', () => { saveNow(save); quitGame(); }]] : [])   // 2026-12-09：マウスだけでも終われるように（アプリのときだけ）
    ]
  });
  app.closeTitle = () => {
    if (!app.titleActive) return;
    app.titleActive = false;
    T.close();
    clock.resume('title');
    bgm.setTitle(false);
    app.closeTitle = () => {};
  };
}

/** 拠点へ戻るとき：冒険の画面に残った演出を消す（ui/stageFlow.js の showBaseCamp から） */
export function clearRunFx() {
  battleFx.items.length = 0;   // 話している最中の吹き出しも（2026-12-31）
  kissMarks.clearNow();
  bodyMarks.clearNow();   // 画面に残ったキスマークは、拠点に戻ったら消す（2026-11-28）
  sensual.clear();   // 吐息・汗・つや（2026-12-15）
  kneadFx.clearMarks();   // 指のあと
  kickFx.clear();   // 金的の脚・揺れ
  tentacleFx.clear();   // 触手（2026-12-17）
  otamaFx.clear();   // おたま肥大
  sealTagFx.clear(); ringStrokeFx.clear(); syringeFx.clear(); tipScratchFx.clear();   // 東洋の町の子の札・指わっか・注射・カリカリ（2026-12-15）
  academyFx.clear();   // 学園の子の演出（2026-12-18）
  slimeSleeveFx.clear();
  offerDrainFx.clear();
  densityFeed.clear(); app.feedLead = null;   // 「◯◯のウェブ」の玉（2026-12-31。模擬戦のあと、面影の間に残っていた）
  densityGauge.resetLevel();   // 拠点へ戻ったら、経験値の濃さは 0（管もすぐ細く）
}
/** 冒険の終わりの全体図（スキルウェブの進み）を出す前に：知らせの演出を消す（ui/stageFlow.js から） */
export function clearRecapFx() {
  webToast.clear();
  densityFeed.clear(); app.feedLead = null;
  heroWebHud.clearOuts();
  heroWebNotice.card = null;
  audio.setNodeMuffle(0);
  clock.slowFor(0, 1);
  sensual.clear();
  girlGrowth.clear();
  hudBarFx.reset();
  defenseShield.reset();
  lossAudio.reset();
  drainAudio.reset();
}

// ---- 敗北のあと：回想 → 夢 → 拠点 ----
let pendingAfterDefeat = null;   // { raceId }（相手がいなければ raceId は無い）

function showDefeatDream() {
  const after = pendingAfterDefeat;
  pendingAfterDefeat = null;
  const raceId = after?.raceId;
  if (!raceId || !ENEMIES_BY_ID[raceId]) {
    showBaseCamp();
    return;
  }
  app.titleActive = true;
  clock.pause('dream');
  audio.playSE('dreamFloat');   // 2026-12-11：夢が開く
  openDreamView({
    name: ENEMIES_BY_ID[raceId].name,
    theme: themeOf(raceId),
    portrait: withSpriteFallback(loadEnemyPortrait)(raceId),   // 一枚絵が無い子は、ドット絵で（2026-12-08）
    fontFamily: B.ui.fontFamily,
    playSe: (id) => audio.playSE(id),
    onChoose: (choice) => {
      const notes = applyDream(save.persistent, B, raceId, choice);
      if (choice !== 'refuse') audio.playSE('fallSting', { params: { k: choice === 'again' ? 1 : 0.7 } });
      scheduleSave(save);
      return notes;
    },
    onDone: () => {
      clock.resume('dream');
      app.titleActive = false;
      showBaseCamp();
    }
  });
}
