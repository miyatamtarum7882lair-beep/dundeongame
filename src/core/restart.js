// File: src/core/restart.js
// 「はじめから」だけで初期能力を買い直す。確定するまでは戦績も残高も動かさない。
import { B } from '../data/balance.js';
import { createDefaultSave } from '../data/saveSchema.js';
import { FINAL_STAGE_ID } from '../data/stages.js';
import { flushSave, importSaveText, replaceSave } from './storage.js';
import { dropKeep, keepText, writeKeepText } from './runKeep.js';

const BACKUP = 'dungeonGame.save.before-restart';
const keys = Object.keys(B.restart.bonus);

function count(n) {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('戦績か初期能力の数が正しくありません');
  return n;
}

export function nextCost(rank) {
  const { first, step } = B.restart.cost;
  return first + count(rank) * step;
}

export function innateCost(innate) {
  const { first, step } = B.restart.cost;
  return count(keys.reduce((sum, key) => {
    const n = count(innate?.[key] ?? 0);
    return sum + n * first + step * n * (n - 1) / 2;
  }, 0));
}

export function restartReport(p) {
  const P = B.restart.points;
  const clears = count(p.clearCount ?? 0);
  const defeats = count(p.stats?.defeatCount ?? 0);
  const met = Object.values(p.metThisPlay ?? {}).filter(Boolean).length;
  const castle = p.stageClears?.[FINAL_STAGE_ID] > 0;
  const rows = [
    ['クリア', `${clears} 回`, clears * P.clear],
    ['負け', `${defeats} 回`, defeats * P.defeat],
    ['出会った子', `${met} 人`, met * P.met],
    ['淫魔城', castle ? 'クリア' : '未クリア', castle ? P.castle : 0]
  ];
  const points = count(rows.reduce((sum, r) => sum + r[2], 0));
  const available = count(count(p.rp ?? 0) + points);
  return { rows, clears, defeats, met, castle, points, available, budget: count(available + innateCost(p.innate)) };
}

function today() {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

export function hasRestartBackup() {
  try { return !!localStorage.getItem(BACKUP); } catch { return false; }
}

/** 控えの読み込みはファイルからの読み込みと同じく、直後にページを再読み込みする。 */
export function restoreBeforeRestart() {
  const raw = localStorage.getItem(BACKUP);
  if (!raw) throw new Error('はじめからの前の控えがありません');
  const { runKeep, ...body } = importSaveText(raw);
  replaceSave(body);
  writeKeepText(runKeep);
}

/** 画面を開いた時点の遊びだけを閉じる。二度押しや古い画面からの確定は受け付けない。 */
export function prepareRestart(save) {
  if (save.sandboxBackup) throw new Error('回想中は始め直せません');
  const p = save.persistent;
  const report = restartReport(p);
  const start = (allocation = p.innate) => {
    if (save.persistent !== p) throw new Error('すでに新しい遊びが始まっています');
    const next = createDefaultSave();
    const np = next.persistent;
    for (const key of keys) np.innate[key] = count(allocation?.[key] ?? 0);
    const cost = innateCost(np.innate);
    if (cost > report.budget) throw new Error('雪辱ポイントが足りません');
    np.rp = report.budget - cost;
    next.settings = structuredClone(save.settings);
    for (const key of ['codex', 'comboCodex', 'characterProfiles', 'girlLooks', 'charmPoints', 'debugSettings', 'plays']) {
      if (p[key] != null) np[key] = structuredClone(p[key]);
    }
    const { clears, defeats, met, castle, points } = report;
    np.plays.push({ date: today(), clears, defeats, met, castle, points });

    // 途中の階と元のセーブを一つの控えにする。容量不足なら遊びを切り替えない。
    const runKeep = keepText(save);
    const prev = localStorage.getItem(BACKUP);
    localStorage.setItem(BACKUP, JSON.stringify(runKeep ? { ...save, runKeep } : save));
    if (!flushSave(next)) {
      if (prev === null) localStorage.removeItem(BACKUP);
      else localStorage.setItem(BACKUP, prev);
      throw new Error('新しいセーブを保存できません。空き容量を確かめてください');
    }
    dropKeep();
    // 各画面と戦闘が同じ save を参照するため、外側は置き換えない。
    for (const key of Object.keys(save)) if (!(key in next)) delete save[key];
    Object.assign(save, next);
  };
  return { report, start };
}
