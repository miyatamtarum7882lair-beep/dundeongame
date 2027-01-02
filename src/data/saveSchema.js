// File: src/data/saveSchema.js
import { PROFILE } from './balance/profile.js';
import { HERO_LEVEL_MAX } from './balance/battle.js';
import { MANA } from './balance/mana.js';
import { selectedWeapon } from './weapons.js';

import { restoreHeroWeb } from './heroNodes.js';

export const SAVE_VERSION = 23;   // v23（2026-12-31）：エロ仲間のしくみの削除（core/storage.js の dropLewdAllies）
// v22：夢の地図・取り戻しの蜜・命中でたまる必殺・階のスキル選択
// v17（2026-11-28）：敵のスキルウェブの周回。1 周目の上限を超えて貯まっていた点は、上限までにそろえる（core/storage.js）
// v16 まで：   // v16（2026-11-27）：アイテム・スキル・レリック・レアスキルの作り直し、盗品のクエストの削除（core/storage.js の fitReworkedRun）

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
  finisher: ['KeyT'],         // 必殺技・必殺魔法（溜め。2026-12-08）
  wait: ['Space'],            // 向きだけ変える操作は Shift＋方向（イベントの shift で判定）
  interact: ['KeyE'],
  inspect: ['KeyV'],          // カーソルの先の子を調べる
  struggle: ['Enter', 'NumpadEnter'],   // 左クリックも struggle として届く
  log: ['KeyL'],
  map: ['Tab'],
  menu: ['KeyM'],             // ステータス（ステージ中だけ）
  pause: ['Escape'],
  selfPress: ['KeyH'],        // 拘束中に押し付ける（右クリック長押しと同じ。2026-12-09：スキル 2 の F と分けた）
  breath: ['KeyN'],          // 深呼吸（2026-12-09。勇者のウェブで覚える。ターンを使わない）
  beg: ['KeyB']               // おねだり（命乞い）の窓を開く
};

export const saveSchema = {
  version: SAVE_VERSION,
  settings: {
    bustSize: PROFILE.standard,
    keyBindings: DEFAULT_KEY_BINDINGS,
    decisionTimerScale: 1.0,      // 0.5〜2.0。制限時間の減る速さ。0 で「タイマー停止」
    mouseSensitivity: 1.0,
    volume: { master: 1.0, bgm: 0.8, se: 1.0, voice: 1.0, amb: 0.8 },   // voice：耳元・拘束中の録音の声（2026-12-28。前は se に入っていた）・amb：環境音（2026-12-28）
    flashback: 'full',            // 'full' | 'reduced' | 'off'
    flashbackZoom: 1.0,           // 0.5〜2.0
    kissMarks: true,
    spatialAudio: true,
    screenShake: true,
    integerScaleOnly: false,
    codexShowNumbers: true,       // 敵図鑑でカモ度の数値を表示する
    showMinimap: true,
    tips: { on: true, seen: {} },   // はじめての案内（2026-12-28。core/firstTips.js）：読んだ札の id（前から遊んでいる人は all）
    dockAll: false,               // 拠点の用事を、はじめての冒険の前から全部並べる（2026-12-28。ui/baseDock.js）
    mapFine: true,                // マップを画面と同じ細かさで描く（2026-12-30。core/renderScale.js）
    mapLens: true,                // 遠くのぼけと灯りのにじみ（2026-12-24。data/lens.js）
    holdSpeed: 'normal',          // 'short' | 'normal' | 'long'：長押し（攻撃準備・敵を調べる）とみなすまでの長さ（2026-12-09。balance.aim.holdSpeedMul）
    fullscreen: false,            // 全画面で遊んでいたか。アプリでは、次に起動したときも全画面で始める（2026-12-09）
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
    plays: [],          // 「はじめから」で閉じた記録。再集計しない
    metThisPlay: {},    // 図鑑は引き継ぐので、今回会った子だけ別に記録
    innate: { maxMp: 0, maxMana: 0, manaRegen: 0, attack: 0, defense: 0 },
    awakenings: 0, dreamLoops: 0,
    unlocks: [],
    stats: {
      climaxCount: 0, allyClimaxCount: 0, defeatCount: 0,
      fullDefeatCount: 0, betrayalCount: 0, begCount: 0,
      acceptCount: 0, timeoutCount: 0, requestAcceptCount: 0   // v12 誘惑を受け入れた回数（堕ち度）
    },
    enemyLevels: {},
    skillEvolution: {},  // v12 敵種族ID → 技ID → { manual, timeout, progress, evolved }（技ごとの進化）
    weak: {},            // 永続デバフ「◯◯に弱い」の % （data/weaknesses.js。battle/weakness.js）
    conditioning: {},    // v12 蓄積デバフID → { stage, onsetKeys, recovery }（永続段階 I〜IV）
    learning: {          // v6.6
      markScore: {},          // 種族ID → 0〜100
      lastDefeatSkill: {}     // 種族ID → { skillId, run, floor }
    },
    codex: {             // v6.6 敵図鑑
      entries: {}   // 種族ID → { seen, encounters, kills, defeats, charms, begs, firstSeenRun, seenSkills }
    },
    debuffs: {
      // 前の癖（負け癖・レベル漏れ癖・焦らさせ癖・見とれ癖・連携の印）は外した。永続デバフは persistent.weak（◯◯に弱い）
    },
    resistances: { mouth: 0, bust: 0, hip: 0, foot: 0, hand: 0 },
    consumables: { purifyingDrop: 0, manaVial: 0, dreamMap: 0, levelHoney: 0, purityWater: 0 },
    // 防具（data/equipment.js）。その冒険だけ。武器は currentRun.hero.weaponItem、レリックは currentRun.relics / relicBag
    equipment: { armor: null },
    tributes: {},      // v14 種族ID → 貢いだお金の累計
    events: {},        // イベントの進み具合 ID → { n, seen, done }（元の data/events.js は消えた。古いセーブとの互換のために残す）
    domainPlans: {},   // 蜜室の間取り（battle/domainPlan.js）：子 → { door, floor, inner } の点。ゲームをまたいで残る
    skillTrees: {},    // 敵ごとのスキルツリー（battle/skillTree.js）：{ pts: { charm, cruel, tease }, complete }。ゲームをまたいで残る
    girlLooks: {},     // 子ごとの見た目（data/girlLooks.js）：{ style: 髪型ID, hairColor: '#rrggbb' | null }。キャラ設定画面で選ぶ
    awakened: {},      // 目覚めた敵の力 ID → true（元の data/awakenings.js は消えた。古いセーブとの互換のために残す）
    baseUpgrades: {},  // v14 拠点の強化 id → 段階
    // 同行する仲間（2026-12-03。battle/combatCompanion.js）：join 次の冒険に連れていく・lost さらわれて戻らなかった（もう、いない）・purifyReady 僧侶ちゃんのお祈り
    companions: { priest: { join: false, lost: false, purifyReady: true, kegare: 0 }, mage: { join: false, lost: false, kegare: 0 }, monk: { join: false, lost: false, kegare: 0 } },   // monk：武闘家ちゃん（2026-12-04）   // kegare：穢れ（0〜100）
    selectedWeapon: 'sword',   // v15 次の冒険に持っていく武器（data/weapons.js。剣のほかは拠点の強化で開放）
    tacticWeights: {
      whisper: 1.0, tradeOffer: 1.0, pickpocket: 1.0,
      decoy: 1.0, scentField: 1.0, hostageTalk: 1.0, charmAlly: 1.0
    },
    revengeEnemies: [],   // { id, species, level, stolenSkills, stolenItems, registeredAtRun }
    characterProfiles: {}, // 敵ID・仲間ID → { cx, cy, rx, ry, intro } など
    charmPoints: {},   // { [speciesId]: [{ attr, cx, cy, zoom }] } チャームポイントの数だけ
    // v13 デバッグ設定。ランをまたいで残る（敗北・クリアで新しいランになっても戻らない）
    debugSettings: { priestCompanion: true, enemySpawnWeights: {}, maxMpBonus: 0 },
    drainedBy: {},    // 吸われた経験値の行き先（種族ID → 累計）
    comboCodex: {},   // 図鑑：組み合わせ技の試練で見つけた固有の組み合わせ技（技ID → 回数）
    stageClears: {},  // ステージごとのクリア回数（ステージID → 回数）。通常ステージの過半数、または負けの回数で淫魔城へ
    corruptionShift: 0,   // 堕ち度の点数の増減（堕落の蜜・清めの聖水）
    edgeMastery: {},  // 焦らしの腕前（種族ID → { level, xp }）。焦らすほど上手くなる
    pairBonds: {}     // v13 敵どうしの絆（チャームポイントのこすり合わせ）。'a|b' → { count, completed, lastAt }
  },
  currentRun: {
    seed: 0, dungeon: 1, floor: 1, floorState: {}, gold: 0,
    earnedRp: 0,        // 結果に出す、今回の冒険の獲得分
    stageId: 'dungeon',     // ステージ（data/stages.js）。拠点で選ぶ
    castleCast: null,       // 淫魔城に来ている子と、地図ごとの顔ぶれ（battle/castleCall.js の castlePlan）
    kills: 0,               // この冒険で倒した敵の数（何体かごとに、技能を選べる）
    honeyTaken: false,      // 持ち込み・入手で 1 回。使ったり盗まれたりしても次の冒険まで補充しない
    runSkills: {},          // この冒険だけの技能（data/runSkills.js の ID → 取った回数）
    runSkillOffer: null,    // 選んでいる最中の技能の候補
    skillQueue: [],          // 複数の選択が重なったら順に出す
    skillFloor: 1,           // 階のスキルを出したいちばん奥の階
    entryHero: null,        // ステージに入ったときのレベル・経験値（技能「取り戻す」）
    skillSlots: [],         // 覚えたスキル（押して使う技能）の、左上の枠の順
    skillCopied: {},        // 敵に写し取られているスキル（ID → 残りターン）
    skillTaken: {},         // 補習で取り上げられたスキル（2026-12-05）
    runSkillOfferTitle: null,
    yielded: 0,             // 身を委ねる（2026-12-08）：この冒険で委ねた・迷って引き返した回数
    yieldBacked: 0,
    yieldBackedTotal: 0,
    yieldHinted: false,
    pirateCargo: [],        // 女海賊の積み荷（2026-12-05）
    temptMemory: {},        // 誘いの記憶
    erosion: 0,
    floorTheme: null,       // いまの階が特別な階なら { id, attr }（data/floorThemes.js）
    floorMarkRp: 0,         // 必殺技の印の床：帰りにもらえる雪辱ポイント
    expDensity: 0,          // 経験値の濃さ（上限なし。MP が少ないときに技を受けると濃くなる）
    defeatHistory: [],
    // weapon：持っていった武器（sword / fist / spear / bow / staff。冒険の中では持ち替えない）。weaponPlus：砥石で上げた +
    hero: { mp: 800, maxMp: 800, mana: MANA.max, maxMana: MANA.max, level: 1, exp: 0, regretStacks: 0, weapon: 'sword', weaponPlus: 0 },
    relics: [],             // v15 着けている装飾品（data/relics.js。呪いを含む。2 枠）{ id }
    relicBag: [],           // （使っていない。2026-11-24 にレリックへまとめた）{ id, known }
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
  persistent.weak = {};
  for (const k of Object.keys(persistent.resistances ?? {})) persistent.resistances[k] = Math.max(0, persistent.resistances[k] ?? 0);
}

export function createDefaultSave() {
  const save = structuredClone(saveSchema);
  restoreHeroWeb(save.persistent);
  return save;
}

/** 新しい冒険は満タンから。吸われたままのレベルを持ち帰ったときだけ開始値が変わる。 */
export function newRunHero(persistent, levelUp, startLevel = HERO_LEVEL_MAX) {
  const hero = structuredClone(saveSchema.currentRun.hero);
  const d = persistent?.debugSettings ?? {};
  const level = Math.min(HERO_LEVEL_MAX, Math.max(1, Math.round(startLevel)));
  hero.level = level;
  hero.startLevel = level;   // 冒険を始めたレベル（ドレインの上限が、これに比例する）
  hero.maxMp = Math.max(0, hero.maxMp + (level - 1) * levelUp.mp + (d.maxMpBonus ?? 0));   // 拠点の強化（我慢の器・魔力の器）は economy.applyBaseStats で足す
  hero.mp = hero.maxMp;
  hero.weapon = selectedWeapon(persistent);   // 拠点で選んだ武器（開放されていなければ剣）
  hero.weaponPlus = 0;
  return hero;
}
