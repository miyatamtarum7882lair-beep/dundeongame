// File: src/data/saveSchema.js
import { ENEMIES } from './enemies.js';
import { RACE_ABILITIES, isAbilityAvailable } from './raceAbilities.js';
import { selectedWeapon } from './weapons.js';

export const SAVE_VERSION = 15;

const defaultRaceAbilities = Object.fromEntries(ENEMIES.map((enemy) => [
  enemy.id,
  Object.fromEntries(
    RACE_ABILITIES
      .filter((ability) => isAbilityAvailable(ability, enemy))
      .map((ability) => [ability.id, { level: 0, progress: 0 }])
  )
]));

export const DEFAULT_KEY_BINDINGS = {
  up: ['ArrowUp', 'KeyW', 'Numpad8'],
  down: ['ArrowDown', 'KeyS', 'Numpad2'],
  left: ['ArrowLeft', 'KeyA', 'Numpad4'],
  right: ['ArrowRight', 'KeyD', 'Numpad6'],
  upLeft: ['Numpad7'],
  upRight: ['Numpad9'],
  downLeft: ['Numpad1'],
  downRight: ['Numpad3'],
  weaponSwitch: ['KeyQ'],
  guard: ['KeyG'],
  skill1: ['Digit1', 'KeyR'], // 左上のスキルの枠 1〜5（技能で覚えたとき）
  skill2: ['Digit2', 'KeyF'],
  skill3: ['Digit3', 'KeyC'],
  skill4: ['Digit4', 'KeyX'],
  skill5: ['Digit5', 'KeyZ'],
  wait: ['Space'],            // 向きだけ変える操作は Shift＋方向（イベントの shift で判定）
  interact: ['KeyE'],
  struggle: ['Enter', 'NumpadEnter'],   // 左クリックも struggle として届く
  log: ['KeyL'],
  map: ['Tab'],
  menu: ['KeyM'],             // ステータス（ステージ中だけ）
  pause: ['Escape']
};

export const saveSchema = {
  version: SAVE_VERSION,
  settings: {
    keyBindings: DEFAULT_KEY_BINDINGS,
    decisionTimerScale: 1.0,      // 0.5〜2.0。制限時間の減る速さ。0 で「タイマー停止」
    mouseSensitivity: 1.0,
    volume: { master: 1.0, bgm: 0.8, se: 1.0 },
    flashback: 'full',            // 'full' | 'reduced' | 'off'
    flashbackZoom: 1.0,           // 0.5〜2.0
    kissMarks: true,
    spatialAudio: true,
    screenShake: true,
    integerScaleOnly: false,
    codexShowNumbers: true,       // 敵図鑑でカモ度の数値を表示する
    showMinimap: true,
    // 強さの設定（脱出に必要なクリック数・与えるダメージには触れない）
    tuning: { drainMul: 1.0, showFreq: 'normal', bindLen: 1.0 },
    uiScale: 'large',             // 'normal' | 'large' | 'xlarge'（メニュー・パネルの大きさ）
    charmCenterTransparency: 0.4,
    charmInnerRatio: 0.68,
    charmSizeMul: null        // 拘束中のチャームポイントの表示の大きさ（null なら balance.charm.sizeMul）
  },
  persistent: {
    runCount: 0,
    clearCount: 0,
    rp: 0,
    unlocks: [],
    stats: {
      climaxCount: 0, allyClimaxCount: 0, defeatCount: 0,
      fullDefeatCount: 0, betrayalCount: 0, begCount: 0,
      acceptCount: 0, timeoutCount: 0, requestAcceptCount: 0   // v12 誘惑を受け入れた回数（堕ち度）
    },
    raceAbilities: defaultRaceAbilities,
    enemyLevels: {},
    learnedSkills: {},   // 敵種族ID → 習得した特殊攻撃IDの配列（種族単位で共有）。上位技の永続習得もここ
    skillEvolution: {},  // v12 敵種族ID → 技ID → { manual, timeout, progress, evolved }（技ごとの進化）
    conditioning: {},    // v12 蓄積デバフID → { stage, onsetKeys, recovery }（永続段階 I〜IV）
    learning: {          // v6.6
      markScore: {},          // 種族ID → 0〜100
      lastDefeatSkill: {}     // 種族ID → { skillId, run, floor }
    },
    codex: {             // v6.6 敵図鑑
      entries: {}   // 種族ID → { seen, encounters, kills, defeats, charms, begs, firstSeenRun, seenSkills }
    },
    debuffs: {
      loseHabit: { byRace: {} },
      fallHabit: { stage: 0 },
      touchHabit: { count: 0, stage: 0 },
      beggingHabit: { stage: 0 },
      allyTarget: { mage: 0, priest: 0 },
      levelLeakHabit: { count: 0, stage: 0 },   // レベル漏れ癖（レベルが下がった回数）
      edgeHabit: { progress: 0, stage: 0 },     // 焦らさせ癖（経験値が濃くなった量で溜まる）
      rubGazeHabit: { progress: 0, stage: 0 },  // 見とれ癖（擦り付け合いに見とれた秒数で溜まる）
      duoMarks: {}                               // 連携行動の永続デバフ（段取りの id → 段。data/duoPlays.js）
    },
    resistances: { mouth: 0, bust: 0, hip: 0, foot: 0, hand: 0 },
    consumables: { soothingIncense: 0, purifyingDrop: 0, manaVial: 0, charmAmulet: 0, lurePerfume: 0 },
    // 防具（data/equipment.js）。その冒険だけ。武器は currentRun.hero.weaponItem、装飾品は currentRun.relics / relicBag
    equipment: { armor: null },
    stolenItems: [],   // v14 盗まれたアイテム { id, raceId }（行商ちゃんの店で買い戻せる）
    tributes: {},      // v14 種族ID → 貢いだお金の累計
    events: {},        // イベントの進み具合 ID → { n, seen, done }（data/events.js）
    awakened: {},      // 目覚めた敵の力 ID → true（data/awakenings.js。永続）
    baseUpgrades: {},  // v14 拠点の強化 id → 段階
    heroPowerDrained: 0,       // v15 敵に吸われた「勇者の力の解放」の段（拠点のレベルもどし薬で戻せる）
    selectedWeapon: 'sword',   // v15 次の冒険に持っていく武器（data/weapons.js。剣のほかは拠点の強化で開放）
    tacticWeights: {
      whisper: 1.0, tradeOffer: 1.0, pickpocket: 1.0,
      decoy: 1.0, scentField: 1.0, hostageTalk: 1.0, charmAlly: 1.0
    },
    revengeEnemies: [],   // { id, species, level, stolenSkills, stolenItems, registeredAtRun }
    characterProfiles: {}, // 敵ID・仲間ID → { cx, cy, rx, ry, intro } など
    charmPoints: {},   // { [speciesId]: [{ attr, cx, cy, zoom }] } チャームポイントの数だけ
    // v13 デバッグ設定。ランをまたいで残る（敗北・クリアで新しいランになっても戻らない）
    debugSettings: { priestCompanion: true, enemySpawnWeights: {}, startLevel: 1, maxHpBonus: 0, maxMpBonus: 0 },
    drainedBy: {},    // 吸われた経験値の行き先（種族ID → 累計）
    comboCodex: {},   // 図鑑：組み合わせ技の試練で見つけた固有の組み合わせ技（技ID → 回数）
    stageClears: {},  // ステージごとのクリア回数（ステージID → 回数）。次のステージが解放される
    corruptionShift: 0,   // 堕ち度の点数の増減（堕落の蜜・清めの聖水）
    edgeMastery: {},  // 焦らしの腕前（種族ID → { level, xp }）。焦らすほど上手くなる
    enemyPerks: {},   // 敵の永続能力（種族ID → { lifetimeLevels, slots: [{ id, level }] }）。ゲームをまたいで残る
    pairBonds: {}     // v13 敵どうしの絆（チャームポイントのこすり合わせ）。'a|b' → { count, completed, lastAt }
  },
  currentRun: {
    seed: 0, dungeon: 1, floor: 1, floorState: {}, gold: 0,
    stageId: 'dungeon',     // ステージ（data/stages.js）。拠点で選ぶ
    kills: 0,               // この冒険で倒した敵の数（何体かごとに、技能を選べる）
    runSkills: {},          // この冒険だけの技能（data/runSkills.js の ID → 取った回数）
    runSkillOffer: null,    // 選んでいる最中の技能の候補
    entryHero: null,        // ステージに入ったときのレベル・経験値（技能「取り戻す」）
    skillSlots: [],         // 覚えたスキル（押して使う技能）の、左上の枠の順
    skillCd: {},            // スキルのクールダウン（ID → 残りターン）
    erosion: 0,
    floorTheme: null,       // いまの階が特別な階なら { id, attr }（data/floorThemes.js）
    floorMarkRp: 0,         // 必殺技の印の床：帰りにもらえる雪辱ポイント
    expDensity: 0,          // 経験値の濃さ（上限なし。MP が少ないときに技を受けると濃くなる）
    defeatHistory: [],
    // weapon：持っていった武器（sword / fist / spear / bow / staff。冒険の中では持ち替えない）。weaponPlus：砥石で上げた +
    hero: { hp: 100, maxHp: 100, mp: 800, maxMp: 800, level: 1, hpLevel: 1, exp: 0, regretStacks: 0, weapon: 'sword', weaponPlus: 0 },
    relics: [],             // v15 着けている装飾品（data/relics.js。呪いを含む。2 枠）{ id }
    relicBag: [],           // 持っている装飾品（枠が埋まっていた。ステータス画面で付け替える）{ id, known }
    pursuer: null,          // v15 前の階でいちばん吸った子（次の階で追ってくる）
    allies: {
      mage: { status: 'ACTIVE', hp: 120, mp: 150, charmGauge: 0 },
      priest: { status: 'ACTIVE', hp: 120, mp: 150, charmGauge: 0, turnCounter: 0 }
    },
    inventory: [],
    pendingRescue: [],
    pendingAmbush: null,
    buffs: [],
    climaxCount: 0,
    afterglowTurns: 0,
    heroStatus: { gauges: {}, statuses: [], grace: {}, quiet: {} },   // v12 蓄積デバフのゲージと一時状態
    runStats: { expLost: 0, climaxes: 0, peakLevel: 0 }   // v12 このランで吸われた経験値など（敗北の回想）
  }
};

/** 永続デバフをすべて消す（デバッグ）：癖・負け癖・蓄積デバフの永続段階・下がった耐性 */
export function wipePermanentDebuffs(persistent) {
  persistent.debuffs = structuredClone(saveSchema.persistent.debuffs);
  persistent.conditioning = {};
  for (const k of Object.keys(persistent.resistances ?? {})) persistent.resistances[k] = Math.max(0, persistent.resistances[k] ?? 0);
}

export function createDefaultSave() {
  return structuredClone(saveSchema);
}

/** 新しいランの主人公。startLevel：夢の中の勇者のレベル（デバッグ設定の開始レベルが 2 以上なら、そちら）。最大HP/MPの上乗せも反映する */
export function newRunHero(persistent, levelUp, startLevel = 1) {
  const hero = structuredClone(saveSchema.currentRun.hero);
  const d = persistent?.debugSettings ?? {};
  const level = Math.max(1, Math.round(startLevel));   // 開始レベルは、勇者の力の解放で決まる（デバッグで上書きしない）
  hero.level = level;
  hero.hpLevel = level;
  hero.maxHp = Math.max(1, hero.maxHp + (level - 1) * levelUp.hp + (d.maxHpBonus ?? 0));
  hero.maxMp = Math.max(0, hero.maxMp + (level - 1) * levelUp.mp + (d.maxMpBonus ?? 0));   // 拠点の強化（魔力の器・体力の器）は economy.applyBaseStats で足す
  hero.hp = hero.maxHp;
  hero.mp = hero.maxMp;
  hero.weapon = selectedWeapon(persistent);   // 拠点で選んだ武器（開放されていなければ剣）
  hero.weaponPlus = 0;
  return hero;
}
