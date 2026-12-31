// File: src/core/runKeep.js
// 冒険の続き（2026-12-28）：階を始めるたびに、その瞬間の控えを 1 つだけ持つ。途中でゲームを閉じても、題名の「続きから」で、その階の始めから遊べる
//   控えるもの：冒険の記録（currentRun）・残る記録（persistent）・ターンとゲーム内の時間（「あと何ターン」は通し番号で持っているので、そろえないと何百ターンも延びる）
//   控えないもの：設定（いまのもの）・チャームポイント（別に保存）・デバッグの設定・戦闘の側の演出の値（階をまたいで意味のあるものは、currentRun に入っている）
//   両方いっしょに控える：片方だけ戻すと、宝箱やウェブの進みを、閉じて開くだけで二重にもらえてしまう
//   いつ使えるか：いまのセーブが、その冒険の途中のとき（種が同じ）だけ。拠点に戻る・入り直すと、冒険の記録が新品になるので、古い控えは勝手に使えなくなる
//     負けたとき・クリアしたときは、拠点に戻る前に捨てる（閉じて、やり直せないように）
//   使う側：ui/stageFlow.js の resumeStage・app/camp.js（控える・捨てる）・app/runFlow.js（題名のボタン）。テスト：tools/test-run-keep.mjs
import { importSaveText, saveNow } from './storage.js';

const KEEP_KEY = 'dungeonGame.runKeep';

/** 冒険の途中か（ステージに入ったときのレベルが残っている） */
export const inUnfinishedRun = (save) => Boolean(save?.currentRun?.entryHero && save.currentRun.seed);

/** 階の始めの控えを取る（dungeon/explore/floorStart.js の startFloor の頭で。floor：これから始める階） */
export function keepFloor(save, exploration, floor) {
  if (save.sandboxBackup || !inUnfinishedRun(save)) return false;   // 回想・模擬戦・冒険の外は、控えない
  if (!saveNow(save)) return false;   // いまのセーブも、同じ冒険の途中にそろえる（保存できないときは、控えも取らない）
  const { charmPoints, debugSettings, ...persistent } = save.persistent;
  try {
    localStorage.setItem(KEEP_KEY, JSON.stringify({
      version: save.version, floor, clock: { turnCount: exploration.turnCount ?? 0, time: exploration.time ?? 0, nextUnitId: exploration.nextUnitId ?? 1 },
      persistent, currentRun: save.currentRun
    }));
    return true;
  } catch (error) {
    console.error('冒険の続きを控えられませんでした（容量不足の可能性）', error);
    dropKeep();   // 古い階の控えを、いまの階のつもりで使わないように
    return false;
  }
}

export function dropKeep() {
  try { localStorage.removeItem(KEEP_KEY); } catch { /* 保存領域が使えない */ }
}

/** いまのセーブの冒険の、続き。無ければ null。{ stageId, floor, clock, data }（data：いまの版にそろえたセーブ） */
export function readKeep(save) {
  if (save.sandboxBackup || !inUnfinishedRun(save)) return null;
  try {
    const raw = localStorage.getItem(KEEP_KEY);
    const kept = raw ? JSON.parse(raw) : null;
    if (!kept || kept.currentRun?.seed !== save.currentRun.seed || kept.currentRun?.stageId !== save.currentRun.stageId) return null;
    const floor = Math.floor(Number(kept.floor));
    if (!(floor >= 1)) return null;
    const data = importSaveText(raw, { keepLevel: true });
    return { stageId: data.currentRun.stageId, floor, clock: kept.clock ?? {}, data };
  } catch (error) {
    console.warn('冒険の続きを読めません', error);
    return null;
  }
}

/** 控えた瞬間に戻す。save は画面じゅうで同じものを持っているので、中身だけを入れ替える */
export function applyKeep(save, exploration, kept) {
  const { charmPoints, debugSettings } = save.persistent;
  save.persistent = { ...kept.data.persistent, charmPoints, debugSettings };
  save.currentRun = kept.data.currentRun;
  exploration.turnCount = kept.clock.turnCount ?? 0;
  exploration.time = kept.clock.time ?? 0;
  exploration.nextUnitId = Math.max(exploration.nextUnitId ?? 1, kept.clock.nextUnitId ?? 1);   // 前の階の子の番号と、かぶらないように
}

/** セーブの書き出しに、続きも入れる（中身の文字のまま）。無ければ null */
export function keepText(save) {
  return readKeep(save) ? localStorage.getItem(KEEP_KEY) : null;
}

/** 読み込んだセーブに付いていた続きに、置きかえる（付いていなければ、いまの控えは捨てる） */
export function writeKeepText(text) {
  if (typeof text !== 'string') { dropKeep(); return; }
  try { localStorage.setItem(KEEP_KEY, text); } catch { dropKeep(); }
}
