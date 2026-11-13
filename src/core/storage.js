// File: src/core/storage.js
import { saveSchema, SAVE_VERSION, createDefaultSave, newRunHero } from '../data/saveSchema.js';
import { B } from '../data/balance.js';
import { heroStartLevel } from '../battle/heroBonus.js';
import { migratePerkIds } from '../battle/enemyPerks.js';
import { ENEMIES } from '../data/enemies.js';
import { RACE_ABILITIES, isAbilityAvailable } from '../data/raceAbilities.js';

const SAVE_KEY = 'dungeonGame.save';
const BROKEN_KEY = 'dungeonGame.save.broken';
const CHARM_POINTS_KEY = 'dungeonGame.charmPoints.v1';
const DEBOUNCE_MS = 500;

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function migrateRaceAbilities(data) {
  const old = data.persistent?.raceAbilities;
  if (!isPlainObject(old)) return;
  const isOldShape = Object.values(old).some((value) =>
    isPlainObject(value) && typeof value.level === 'number'
  );
  if (!isOldShape) return;

  const next = {};
  for (const enemy of ENEMIES) {
    next[enemy.id] = {};
    for (const ability of RACE_ABILITIES) {
      const previous = old[ability.id];
      if (previous && isAbilityAvailable(ability, enemy)) {
        next[enemy.id][ability.id] = {
          level: previous.level ?? 0,
          progress: previous.progress ?? 0
        };
      }
    }
  }
  data.persistent.raceAbilities = next;
}

// 保存データの上に、足りない初期値だけを補う。
// 保存側にしかないキー（辞書型の中身など）は、そのまま残す。
export function deepMerge(defaults, saved) {
  if (Array.isArray(defaults)) {
    return Array.isArray(saved) ? saved : structuredClone(defaults);
  }
  if (isPlainObject(defaults)) {
    if (!isPlainObject(saved)) return structuredClone(defaults);
    const out = {};
    for (const key of Object.keys(defaults)) {
      out[key] = deepMerge(defaults[key], saved[key]);
    }
    for (const key of Object.keys(saved)) {
      if (!(key in out)) out[key] = saved[key];
    }
    return out;
  }
  if (saved === undefined) return defaults;
  if (defaults !== null && typeof saved !== typeof defaults) return defaults;
  return saved;
}

// 将来のバージョン変換はここに足す
export function migrate(data) {
  if (!isPlainObject(data)) throw new Error('セーブデータの形式が不正です');
  if (typeof data.version === 'number' && data.version > SAVE_VERSION) {
    throw new Error('新しい版のセーブデータです。ゲームを更新してください');
  }
  const previousVersion = data.version ?? 0;
  if (previousVersion < 8) migrateRaceAbilities(data);
  if (previousVersion < 9 && isPlainObject(data.currentRun?.hero)) {
    const hero = data.currentRun.hero;
    const bonus = 140;
    hero.maxMp = (typeof hero.maxMp === 'number' ? hero.maxMp : 160) + bonus;
    hero.mp = Math.min(hero.maxMp, (typeof hero.mp === 'number' ? hero.mp : 160) + bonus);
  }
  // v13：デバッグ設定（僧侶の同行・出現頻度）を、ランではなく永続側へ移す
  if (previousVersion < 13 && isPlainObject(data.currentRun?.debugOptions)) {
    data.persistent ??= {};
    data.persistent.debugSettings = { ...(data.persistent.debugSettings ?? {}), ...data.currentRun.debugOptions };
    delete data.currentRun.debugOptions;
  }
  // v15：剣の型・拳の型は無くなった（武器の熟練へ）。払った雪辱ポイントを戻す。持ち替えの武器（斧・槍・グローブ）は剣に
  if (previousVersion < 15 && isPlainObject(data.persistent?.baseUpgrades)) {
    const up = data.persistent.baseUpgrades;
    let refund = 0;
    for (const id of ['swordForm', 'fistForm']) {
      for (let lv = 0; lv < (up[id] ?? 0); lv++) refund += 30 + lv * 25;
      delete up[id];
    }
    if (refund) data.persistent.rp = (data.persistent.rp ?? 0) + refund;
  }
  if (previousVersion < 15 && isPlainObject(data.currentRun?.hero)) {
    const h = data.currentRun.hero;
    if (!['sword', 'fist', 'spear', 'bow', 'staff'].includes(h.weapon)) h.weapon = 'sword';
    h.weaponPlus = h.mainWeapon?.plus ?? 0;
    delete h.mainWeapon;
    delete h.glove;
  }
  migratePerkIds(data.persistent);   // 消した永続能力を、新しいものへ置き換える
  data.version = SAVE_VERSION;
  return data;
}

function storedCharmPoints() {
  try {
    const raw = localStorage.getItem(CHARM_POINTS_KEY);
    if (raw === null) return null;
    const points = JSON.parse(raw);
    return isPlainObject(points) ? points : null;
  } catch {
    return null;
  }
}

function charmPointsFromBackup() {
  try {
    const raw = localStorage.getItem(BROKEN_KEY);
    const data = raw ? JSON.parse(raw) : null;
    return isPlainObject(data?.persistent?.charmPoints) ? data.persistent.charmPoints : null;
  } catch {
    return null;
  }
}

export function saveCharmPointsNow(charmPoints) {
  try {
    localStorage.setItem(CHARM_POINTS_KEY, JSON.stringify(charmPoints ?? {}));
    return true;
  } catch (error) {
    console.error('チャームポイント設定の保存に失敗しました', error);
    return false;
  }
}

function restoreCharmPoints(save) {
  const standalone = storedCharmPoints();
  if (standalone !== null) {
    save.persistent.charmPoints = standalone;
    return;
  }
  const inSave = save.persistent.charmPoints;
  const recovered = Object.keys(inSave).length ? inSave : charmPointsFromBackup() ?? {};
  save.persistent.charmPoints = recovered;
  saveCharmPointsNow(recovered);
}

export function loadSave() {
  let raw = null;
  try {
    raw = localStorage.getItem(SAVE_KEY);
  } catch (error) {
    console.warn('保存領域を読めません。保存なしで開始します', error);
    return createDefaultSave();
  }
  if (!raw) {
    const save = createDefaultSave();
    restoreCharmPoints(save);
    return save;
  }

  try {
    const parsed = JSON.parse(raw);
    const previousVersion = parsed.version ?? 0;
    const migrated = migrate(parsed);
    const save = deepMerge(saveSchema, migrated);
    restoreCharmPoints(save);
    if (previousVersion < SAVE_VERSION) saveNow(save);
    return save;
  } catch (error) {
    console.error('セーブデータを読めなかったため、退避して新規で開始します', error);
    try {
      localStorage.setItem(BROKEN_KEY, raw);
    } catch (backupError) {
      console.error('退避にも失敗しました', backupError);
    }
    const save = createDefaultSave();
    restoreCharmPoints(save);
    return save;
  }
}

export function saveNow(save) {
  try {
    // 回想部屋の模擬戦中は、始める前の状態を保存しておく（模擬戦の結果は残さない）
    if (save.sandboxBackup) {
      localStorage.setItem(SAVE_KEY, save.sandboxBackup);
      return true;
    }
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch (error) {
    console.error('セーブに失敗しました（容量不足の可能性）', error);
    return false;
  }
}

let timerId = null;

// 変更のたびに呼んでよい。最後の変更から 0.5 秒後に保存する
export function scheduleSave(save) {
  if (timerId !== null) clearTimeout(timerId);
  timerId = setTimeout(() => {
    timerId = null;
    saveNow(save);
  }, DEBOUNCE_MS);
}

export function flushSave(save) {
  if (timerId !== null) {
    clearTimeout(timerId);
    timerId = null;
  }
  return saveNow(save);
}

// 冒険の終わり（敗北・クリア・撤退）。夢魔の夢：拠点に戻ると、勇者は毎回同じレベル（勇者の力の解放で上がる）に戻る。
// 所持金は 0 から（余ったお金は、終わるときに雪辱ポイントに換えてある）。拾った武器も、その冒険だけ。
// 敵の種族レベルは戻る（累計で吸った経験値・負け癖・記憶などは残る）
export function resetRun(save) {
  save.currentRun = structuredClone(saveSchema.currentRun);
  save.currentRun.hero = newRunHero(save.persistent, B.battle.levelUp, heroStartLevel(save.persistent, B));
  save.currentRun.gold = 0;
  save.persistent.enemyLevels = {};
  // 部位の装備（拾った物）は、その冒険だけ。敵からの贈り物（呪い）は着けたまま
  const eq = save.persistent.equipment;
  if (eq?.slots) for (const k of Object.keys(eq.slots)) if (eq.slots[k]?.kind === 'gear') eq.slots[k] = null;
  if (eq?.bag) eq.bag = eq.bag.filter((it) => it?.kind !== 'gear');
}

/** ダンジョンに入る：夢の中の勇者を、最初の姿に戻す（レベル・HP・MP・武器） */
export function freshDreamHero(save) {
  save.currentRun.hero = newRunHero(save.persistent, B.battle.levelUp, heroStartLevel(save.persistent, B));
  return save.currentRun.hero;
}

// バックアップ用
export function exportSaveText(save) {
  return JSON.stringify(save, null, 2);
}

export function importSaveText(text) {
  return deepMerge(saveSchema, migrate(JSON.parse(text)));
}
