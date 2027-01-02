// File: src/core/storage.js
import { bustSize } from '../data/balance/profile.js';
import { saveSchema, SAVE_VERSION, createDefaultSave, newRunHero } from '../data/saveSchema.js';
import { restoreHeroWeb, HERO_IDS } from '../data/heroNodes.js';
import { B } from '../data/balance.js';
import { settleLapPoints, stageOfPoints } from '../battle/skillTree.js';
import { heroStartLevel, heroCapacityBonus } from '../battle/heroBonus.js';
import { ITEMS } from '../data/shopCatalog.js';
import { RUN_SKILLS_BY_ID, weaponTechIds } from '../data/runSkills.js';
import { RELICS } from '../data/relics.js';
import { techStartLevel } from '../data/weapons.js';

const SAVE_KEY = 'dungeonGame.save';
const BROKEN_KEY = 'dungeonGame.save.broken';
const CHARM_POINTS_KEY = 'dungeonGame.charmPoints.v1';
const DEBOUNCE_MS = 500;

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * 2026-11-24 の作り直し（アイテム・スキル・レリック・レアスキル）の前のセーブを、今のしくみに合わせる。何度呼んでも同じ
 *   ・消したアイテムの個数を消す（盗まれる候補に入って、止まっていた）
 *   ・消したスキルを消す。冒険の途中なら、武器技を持たせる
 *   ・常に効く技能・持ち物の装飾品を、レリックとして持たせる（runSkills の回数とそろえる）
 *   ・冒険の外なら、レアスキルは持っていない
 */
export function fitReworkedRun(data) {
  const p = data.persistent;
  const run = data.currentRun;
  if (isPlainObject(p?.consumables)) for (const id of Object.keys(p.consumables)) if (!ITEMS[id]) delete p.consumables[id];
  if (p) delete p.stolenItems;   // 2026-11-27：盗品のクエスト（買い戻し）は削除
  if (!isPlainObject(run)) return;
  delete run.fencedGear;
  delete run.loot;
  const inRun = Boolean(run.entryHero);
  if (isPlainObject(run.runSkills)) {
    for (const id of Object.keys(run.runSkills)) if (!RUN_SKILLS_BY_ID[id] || id === 'levelRestore') delete run.runSkills[id];
    if (Array.isArray(run.skillSlots)) run.skillSlots = run.skillSlots.filter((id) => RUN_SKILLS_BY_ID[id]?.active);
    // 常に効く技能：レリックの一覧にも
    run.relics = Array.isArray(run.relics) ? run.relics.filter((r) => RELICS[r?.id] || RUN_SKILLS_BY_ID[r?.id]) : [];
    for (const [id, n] of Object.entries(run.runSkills)) {
      if (RUN_SKILLS_BY_ID[id].active || RUN_SKILLS_BY_ID[id].trait) continue;
      const have = run.relics.filter((r) => r.id === id).length;
      for (let k = have; k < n; k++) run.relics.push({ id });
    }
  }
  // 持ち物の装飾品：レリックに
  if (Array.isArray(run.relicBag)) {
    run.relics ??= [];
    for (const r of run.relicBag) if (RELICS[r?.id]) run.relics.push({ id: r.id });
    run.relicBag = [];
  }
  // 冒険の途中：武器技が無ければ持たせる
  if (inRun && isPlainObject(run.hero)) {
    run.runSkills ??= {};
    const w = run.hero.weapon ?? 'sword';
    const techs = weaponTechIds(w);
    if (!techs.some((id) => run.runSkills[id] > 0)) {
      const lv = Math.min(B.runSkills.levels.weaponMax, techStartLevel(p, w));
      for (const id of techs) run.runSkills[id] = lv;
    }
  }
  if (!inRun && p) p.rareEquip = null;
}

// 作り直し（docs/rework-plan.md）で撤廃した成長のデータを、古いセーブから消す
function dropRemovedGrowth(data) {
  for (const key of ['raceAbilities', 'enemyPerks', 'learnedSkills']) delete data.persistent?.[key];
}

// 2026-12-31：別の子と ID が重なっていた技（保健の先生・狐巫女・尾の口のサキュバス）の、記録の名前をそろえる。何度呼んでも同じ
const MOVED_SKILLS = { hipDropNurse: ['hn', 'hdn'], bosomMiko: ['bm', 'bmk'], tailMaw: ['tm', 'tmw'] };
//   2026-12-31：外した 4 つの技（舐めあげ・ファンサ・糸引き・懐のぬくもり）は、その子の代わりの技の記録にする
const SWAPPED_SKILLS = { lcLick: 'lcBag', fiCall: 'fiLight', ssString: 'ssWhisper', bmkBosom: 'bmkSuzu' };
const SWAPPED_GIRLS = ['lickClerk', 'fanserviceIdol', 'stringSensei', 'bosomMiko'];
function renameMovedSkills(data) {
  const fix = (v, from, to) => {
    const name = (s) => { const t = from ? s.replace(new RegExp(`^${from}(?=[A-Z])`), to) : s; return SWAPPED_SKILLS[t] ?? t; };
    if (typeof v === 'string') return name(v);
    if (Array.isArray(v)) return v.map((x) => fix(x, from, to));
    if (!isPlainObject(v)) return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [name(k), fix(x, from, to)]));
  };
  const walk = (o) => {
    for (const [k, v] of Object.entries(o)) {
      if ((MOVED_SKILLS[k] || SWAPPED_GIRLS.includes(k)) && v && typeof v === 'object') o[k] = fix(v, ...(MOVED_SKILLS[k] ?? []));
      else if (isPlainObject(v)) walk(v);
    }
  };
  if (isPlainObject(data.persistent)) walk(data.persistent);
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

// v19：階の控えはその時点から続ける。通常セーブだけ、旧版の開始レベルを解消する。
function migrateLevelLife(data, keepLevel) {
  const p = data.persistent;
  const run = data.currentRun;
  if (!isPlainObject(p)) return;
  delete p.heroTrain;
  delete p.heroPowerDrained;
  delete p.heroPower;
  if (!keepLevel) delete p.heroReturnLevel;
  for (const key of ['maxHpBonus', 'trainUnlimited', 'startLevel']) delete p.debugSettings?.[key];
  const convertUpgrades = (up) => {
    if (!isPlainObject(up)) return;
    delete up.heroPower;
    if (up.maxHp) up.maxMana = Math.max(up.maxMana ?? 0, up.maxHp);
    delete up.maxHp;
  };
  convertUpgrades(p.baseUpgrades);
  if (Array.isArray(p.spillNodePending)) for (const node of p.spillNodePending) convertUpgrades(node?.prev);
  if (Array.isArray(p.spillWebPending)) p.spillWebPending = p.spillWebPending.filter((id) => id !== 'heroPower').map((id) => id === 'maxHp' ? 'maxMana' : id);
  if (Array.isArray(p.spillStatPending)) p.spillStatPending = p.spillStatPending.filter((s) => ['rp', 'resist'].includes(s?.kind));
  if (!isPlainObject(run)) return;
  for (const h of [run.hero, run.entryHero]) {
    if (!isPlainObject(h)) continue;
    for (const key of ['hp', 'maxHp', 'hpLevel', 'upHp']) delete h[key];
    if (!keepLevel) {
      h.level = h.startLevel = heroStartLevel(p, B);
      h.exp = 0;
    }
    if (h !== run.hero) continue;
    const { mp, mana } = heroCapacityBonus(p, B);
    h.maxMana = B.mana.max + mana;
    h.upMana = mana;
    if (!keepLevel || (data.version ?? 0) < 18) h.mana = h.maxMana;
    const base = newRunHero(p, B.battle.levelUp, h.level);
    h.maxMp = keepLevel && Number.isFinite(h.maxMp)
      ? Math.max(1, h.maxMp - (h.upMp ?? 0) + mp) : base.maxMp + mp;
    h.upMp = mp;
    h.mp = Math.min(h.mp ?? h.maxMp, h.maxMp);
  }
}

// 水晶が古い道具として除かれる前に、所持分と店頭の売れ残りを地図にする。
function migrateItemsAndFinisher(data) {
  const p = data.persistent;
  const items = p?.consumables;
  if (isPlainObject(items)) {
    items.dreamMap = (items.dreamMap ?? 0) + (items.trapSight ?? 0);
    delete items.trapSight;
    items.levelHoney ??= 0;
  }
  const run = data.currentRun;
  const slots = run?.merchantStock?.slots;
  if (Array.isArray(slots)) for (const slot of slots) {
    if (slot?.kind === 'item' && slot.id === 'trapSight') slot.id = 'dreamMap';
  }
  // v21 までの満タンは 150 から「溜めの呼吸」で短縮。冒険中の割合は切り捨てて保つ。
  if (Number.isFinite(run?.finGauge)) {
    const oldMax = Math.round(150 * Math.max(0.5, 1 - 0.05 * (p?.baseUpgrades?.finCharge ?? 0)));
    const max = B.heroFinisher.max;
    run.finGauge = Math.max(0, Math.min(max, Math.floor(run.finGauge * max / oldMax)));
  }
}

// v23（2026-12-31）：エロ仲間のしくみは無くなり、4 人は敵の女の子になった。育てた記録・連れていた子・冒険の中の値を、だまって外す（階の控えも、ここを通る）
const LEWD_RUN_KEYS = ['lewdAllies', 'lewdStacks', 'lewdInvasionDone', 'lewdReleaseFloor', 'loverVow', 'gyaruPhotosRun', 'chinaPointUntil', 'chinaLeakUntil', 'chinaBoneless', 'senseHotUntil', 'banterSeen', 'banterNext'];
function dropLewdAllies(data) {
  if (isPlainObject(data.persistent)) {
    delete data.persistent.lewdAllies;
    if (isPlainObject(data.persistent.stats?.climaxKinds)) delete data.persistent.stats.climaxKinds.allyHand;   // 「味方の手で、こっそり果てる」は、もう無い
  }
  if (isPlainObject(data.currentRun)) for (const k of LEWD_RUN_KEYS) delete data.currentRun[k];
}

export function migrate(data, { keepLevel = false } = {}) {
  if (!isPlainObject(data)) throw new Error('セーブデータの形式が不正です');
  if (typeof data.version === 'number' && data.version > SAVE_VERSION) {
    throw new Error('新しい版のセーブデータです。ゲームを更新してください');
  }
  const previousVersion = data.version ?? 0;
  if (previousVersion < 22) migrateItemsAndFinisher(data);
  dropRemovedGrowth(data);
  renameMovedSkills(data);
  // v16：作り直しの前のセーブを、今のしくみに合わせる（何度呼んでも同じだが、版で分けておく）
  if (previousVersion < 16) fitReworkedRun(data);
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
  // v17：敵のスキルウェブに周回ができた。前の版で、1 周目の上限を超えて貯まっていた点は、上限までにそろえる（いきなり 2 周目・3 周目にならない）
  if (previousVersion < 17 && isPlainObject(data.persistent?.skillTrees)) {
    const cap = B.skillTree.stageNeed.reduce((a, b) => a + b, 0);
    for (const st of Object.values(data.persistent.skillTrees)) {
      if (!isPlainObject(st?.pts)) continue;
      for (const k of Object.keys(st.pts)) if (typeof st.pts[k] === 'number') st.pts[k] = Math.min(st.pts[k], cap);
    }
  }
  // 2026-12-02：1 つのゾーンだけが周を先に進んでいた点は、遅れているゾーンへ回す（外周が開かないままにならないように。毎回見る）
  if (isPlainObject(data.persistent?.skillTrees)) {
    for (const st of Object.values(data.persistent.skillTrees)) if (isPlainObject(st?.pts) && settleLapPoints(st, B)) st.complete = Boolean(st.complete) || Object.values(st.pts).length >= 3 && ['charm', 'cruel', 'tease'].every((b) => stageOfPoints(st.pts[b] ?? 0, B).stage >= B.skillTree.completeAt);
  }
  // 2026-12-28：声の音量を、効果音から分けた。前のセーブでは、聞こえる大きさが変わらないように、効果音の音量を引き継ぐ
  if (isPlainObject(data.settings)) data.settings.bustSize = bustSize(data.settings.bustSize);
  const vol = data.settings?.volume;
  if (isPlainObject(vol) && vol.voice === undefined && typeof vol.se === 'number') vol.voice = vol.se;
  if (isPlainObject(vol) && vol.amb === undefined && typeof vol.se === 'number') vol.amb = Math.min(vol.se, createDefaultSave().settings.volume.amb);   // 環境音（2026-12-28）：効果音を消している人に、急に鳴り出さないように
  // 2026-12-28：はじめての案内（core/firstTips.js）は、前から遊んでいる人には出さない
  if (isPlainObject(data.settings) && !data.settings.tips && (data.persistent?.runCount ?? 0) > 0) data.settings.tips = { on: true, seen: { all: true } };
  // v18：我慢（mp）とは別に魔力を持つ。階の控えにも同じ読みかえを通す。
  if (isPlainObject(data.currentRun)) {
    delete data.currentRun.skillCd;
    const h = data.currentRun.hero;
    if (isPlainObject(h)) {
      if (previousVersion < 18 || !Number.isFinite(h.maxMana) || h.maxMana <= 0) h.maxMana = B.mana.max;
      h.mana = previousVersion < 18 || !Number.isFinite(h.mana) ? h.maxMana : Math.max(0, Math.min(h.mana, h.maxMana));
    }
  }
  if (previousVersion < 19) migrateLevelLife(data, keepLevel);
  if (previousVersion < 20) {
    const p = data.persistent ??= {};
    restoreHeroWeb(p);
    const run = data.currentRun;
    if (run?.entryHero || run?.heroWebStart) run.heroWebStart = [...HERO_IDS];
    // 階の控えでも、消費済みの量を回復せずに上限の差だけを反映する。
    const h = run?.hero;
    if (isPlainObject(h)) {
      const { mp, mana } = heroCapacityBonus(p, B);
      h.maxMp = Math.max(1, (h.maxMp ?? 1) - (h.upMp ?? 0) + mp);
      h.maxMana = Math.max(1, h.maxMana - (h.upMana ?? 0) + mana);
      h.upMp = mp;
      h.upMana = mana;
      h.mp = Math.min(h.maxMp, h.mp ?? h.maxMp);
      h.mana = previousVersion < 18 ? h.maxMana : Math.min(h.maxMana, h.mana ?? h.maxMana);
    }
  }
  if (previousVersion < 21 && isPlainObject(data.persistent)) {
    const p = data.persistent;
    p.plays = [];
    p.innate = structuredClone(saveSchema.persistent.innate);
    p.metThisPlay = Object.fromEntries(Object.entries(p.codex?.entries ?? {}).filter(([, e]) => e?.seen).map(([id]) => [id, true]));
    // 旧版で床に預けた分は 1 度だけ返す。拾い直し用の印も消しておく。
    if (Array.isArray(p.spillStatPending)) {
      for (const s of p.spillStatPending) if (s?.kind === 'rp' && Number.isFinite(s.amt) && s.amt > 0) p.rp = (p.rp ?? 0) + s.amt;
      p.spillStatPending = p.spillStatPending.filter((s) => s?.kind === 'resist');
    }
    if (data.currentRun?.spiteLast?.kind === 'rp') data.currentRun.spiteLast = null;
    if (data.currentRun?.spillStatFloor) delete data.currentRun.spillStatFloor;
  }
  if (previousVersion < 23) dropLewdAllies(data);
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

export function hasSavedGame() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; }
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

let saveLocked = false;   // 読み込んだセーブに差し替えたあとは、このページでは保存しない（再読み込みで反映。閉じるときの保存で上書きしないように）

export function saveNow(save) {
  if (saveLocked) return false;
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

/**
 * 冒険の記録（currentRun）を、まっさらな新品に取り替える（2026-12-23）。
 *   前は、ステージに入るときに、値を 1 つずつ選んで消していた。消し忘れた物（封印・必殺ゲージ・足の縛り など 70 ほど）が、
 *   冒険の途中でページを読み直したあと、次の冒険にそのまま残っていた（「あと何ターン」は通し番号なので、読み直すと何百ターンも続いた）。
 *   新しい値を足しても、ここで必ず消える。中身を書き換えずに取り替えるので、前の冒険の演出が遅れて届いても、古いほうに書かれるだけ
 */
export function blankRun(save) {
  save.currentRun = structuredClone(saveSchema.currentRun);
  return save.currentRun;
}

// 冒険の終わり（敗北・クリア・撤退）。持ち帰ったレベルがあればそのまま、なければ上限で拠点に戻る。
// 所持金は 0 から（余ったお金は、終わるときに雪辱ポイントに換えてある）。拾った武器も、その冒険だけ。
// 敵の種族レベルは戻る（累計で吸った経験値・負け癖・記憶などは残る）
export function resetRun(save) {
  const webStart = save.currentRun?.webStart ?? null;   // 2026-12-11：拠点で、この冒険のスキルウェブの進みを見せるまで残す（前はここで消えて、ゲームオーバー・クリアのあとに出なかった）
  blankRun(save).webStart = webStart;
  save.currentRun.hero = newRunHero(save.persistent, B.battle.levelUp, heroCarryLevel(save.persistent, B));
  save.currentRun.gold = 0;
  save.persistent.enemyLevels = {};
  // 防具（拾った物）は、その冒険だけ（武器・装飾品は currentRun ごと新しくなる）
  if (save.persistent.equipment) save.persistent.equipment.armor = null;
  save.persistent.rareEquip = null;   // レアスキルも、その冒険だけ（2026-11-24）
}

/** ダンジョンに入る：夢の中の勇者を、最初の姿に戻す（レベル・魔力・我慢・武器） */
export function freshDreamHero(save, { enter = false } = {}) {
  save.currentRun.hero = newRunHero(save.persistent, B.battle.levelUp, heroCarryLevel(save.persistent, B, { enter }));
  return save.currentRun.hero;
}

/**
 * 吸われたまま持ち帰ったレベル（2026-12-11）：冒険の終わりに、開始レベルより低ければ p.heroReturnLevel に残る。
 *   拠点でも次の冒険でも、そのレベルのまま。僧侶ちゃん（レベルを戻してもらう）・ちからもどし薬で消える
 *   enter：ダンジョンに入るとき。低すぎると入ってすぐ果てるので、B.battle.heroReturn.minEnterLevel より下げない（開始レベルは超えない）
 */
export function heroCarryLevel(persistent, B, { enter = false } = {}) {
  const start = heroStartLevel(persistent, B);
  const ret = Number(persistent?.heroReturnLevel);
  if (!Number.isFinite(ret) || ret >= start) return start;
  const floor = enter ? (B.battle.heroReturn?.minEnterLevel ?? 1) : 1;
  return Math.min(start, Math.max(1, floor, Math.round(ret)));
}

/** 冒険の終わりに、いまのレベルを持ち帰る（開始レベル以上なら、持ち帰らない） */
export function noteHeroReturnLevel(save, B) {
  const p = save.persistent;
  const lv = save.currentRun?.hero?.level;
  if (!Number.isFinite(lv)) return;
  if (lv < heroStartLevel(p, B)) p.heroReturnLevel = Math.max(1, Math.round(lv));
  else delete p.heroReturnLevel;
}

// バックアップ用（2026-12-04：設定の「セーブデータ」から、ファイルに書き出す・読み込む）
//   runKeep：冒険の続き（core/runKeep.js の keepText。2026-12-28）。途中の冒険も、書き出したファイルから続けられるように
export function exportSaveText(save, { runKeep = null } = {}) {
  // 回想部屋の模擬戦中は、始める前の状態（保存されるのと同じもの）を書き出す
  const data = save.sandboxBackup ? JSON.parse(save.sandboxBackup) : save;
  return JSON.stringify(runKeep ? { ...data, runKeep } : data, null, 2);
}

/** ファイルの中身を、今の版のセーブにする。セーブでなければ、理由つきで投げる */
export function importSaveText(text, options) {
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('セーブデータのファイルではありません（読めない形式）'); }
  if (!isPlainObject(data) || !isPlainObject(data.persistent) || !isPlainObject(data.currentRun)) throw new Error('セーブデータのファイルではありません（中身が違う）');
  return deepMerge(saveSchema, migrate(data, options));
}

/** 読み込んだセーブに差し替える（このあと、ページを読み込み直す）。このページでは、もう保存しない */
export function replaceSave(next) {
  localStorage.setItem(SAVE_KEY, JSON.stringify(next));
  saveCharmPointsNow(next.persistent?.charmPoints ?? {});
  saveLocked = true;
}
