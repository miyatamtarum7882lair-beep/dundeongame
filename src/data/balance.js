// File: src/data/balance.js
// すべての暫定値はここに集約する。コードへ直書きしない。値は読み取り専用。
import { ENEMIES } from './enemies.js';
import { ULTIMATE_SKILL_NUMS } from './ultimateSkills.js';
import { applyPatch, REVAMP_NUM_PATCH, REVAMP_NEW_NUMS } from './skillRevamp.js';
import { WAVE9_SKILL_NUMS } from './skillsWave9.js';
import { WAVE10_SKILL_NUMS } from './skillsWave10.js';
import { SIG_SKILL_NUMS } from './skillsSignature.js';
import { DECOY_SKILL_NUMS } from './skillsDecoy.js';
function deepFreeze(obj) {
  for (const value of Object.values(obj)) {
    if (value && typeof value === 'object') deepFreeze(value);
  }
  return Object.freeze(obj);
}

export const B = deepFreeze({
  // ---- 描画 ----
  render: { logicalWidth: 1280, logicalHeight: 720 },
  hires: { maxDpr: 2 },                    // 高解像度層の倍率の上限
  tile: { size: 64, spriteW: 64, spriteH: 96, anchorX: 32, anchorY: 96, overhangPx: 32 },
  sprite: { maxColors: 24 },
  boundPanel: { widthRatio: 0.35 },        // 拘束中の一枚絵パネルの幅
  portrait: {
    maxSide: 4096,                              // 一枚絵の長辺の上限。これ以下は元ファイルのまま保存
    jpegQuality: 0.95,                          // 上限を超えた JPEG を縮小するときの品質
    exts: ['png', 'jpg', 'jpeg', 'webp']        // 標準の絵を探す拡張子の順番
  },
  charm: {
    zoomMin: 1,
    zoomMax: 5,
    zoomStep: 0.05,
    defaultZoom: 2,
    centerTransparency: 0.4,
    innerRatio: 0.68,      // 中心（はっきり見える範囲）の広さ。0〜1
    edgeSharpness: 1.8,    // 大きいほど、中心の外ですぐ消える
    sizePx: 590,           // 拘束中のチャームポイントの絵の大きさ（設定の「表示の大きさ」を掛ける。少し小さめ）
    sizeMul: 1.12,         // 表示の大きさの初期値
    offsetPx: 210,
    sideOffsetPx: 380,     // 左右から拘束されたときの絵の位置（外側へ）
    anchorX: 640,
    anchorY: 360,
    outputPx: 512,         // 絵の解像度（大きく出してもぼやけないように）
    fadeInSec: 0.35
  },
  drainFx: {
    edge: {
      periodSec: 2.6,
      lowMpStart: 0.5,
      lowMpAlpha: 0.16,
      membraneAlpha: 0.10,
      membraneRiseSec: 0.12,
      membraneDecaySec: 0.9,
      capAlpha: 0.22,
      climaxAlpha: 0.20,
      climaxCapAlpha: 0.42,
      color: [255, 95, 170]
    },
    flow: {
      perSec: 7,
      climaxExtraPerSec: 14,
      reachPx: 190,
      lifeSec: 0.9,
      wobblePx: 18,
      maxParticles: 140
    },
    climax: {
      orbitCount: 16,
      orbitRadiusPx: 70,
      orbitSpeed: 1.6,
      burstPerSec: 3,
      burstExtraPerSec: 7,
      burstReachPx: 170
    },
    heartbeat: {
      startRatio: 0.35,
      bpmMin: 60,
      bpmMax: 100,
      climaxBpm: 120
    }
  },
  ui: { fontFamily: '"Noto Sans JP", "Yu Gothic UI", "Hiragino Sans", "Meiryo", sans-serif' },

  // ---- 時間・状態 ----
  decision: { baseSec: 8, speedMin: 0.5, speedMax: 2.0 },   // speed は制限時間の減る速さ
  watchdog: { eventLockSec: 90 },

  // ---- 戦闘 ----
  battle: {
    levelDiffRate: 0.06,
    guardMul: 0.5,
    guardEvade: 0.15,          // 防御中の、回避できる技への回避率の上乗せ
    beatSec: 0.2,
    baseWeights: { move: 3, attack: 3, bind: 2, special: 1, idle: 0.6 },   // idle: 何もしない（様子見）
    comboChance: 0.75,         // 連携技を次の行動で使う確率
    meleeSpecialMul: 2.5,      // 隣でしか使えない必殺技は、隣にいるとき、これだけ選ばれやすい
    idleTalkChance: 0.4,       // 敵が様子見したとき、台詞を言う確率
    drainPerLevel: 0.10,
    // 夢の中の勇者：1 レベルは need + needPerLevel ×（レベル - 1）の経験値（Lv1000 で約 4 万・Lv5000 で約 20 万）。一度に 1 万、2 万と吸われる重さ。
    //   feel：釣り合いの単位。吸われる量・倒したときの経験値・敵の育ち方は、この小さな単位で調整してあり、
    //   「本物の必要経験値 ÷ feel の必要経験値」倍（damage.js の expScale）に換算して、主人公の経験値に効かせる。
    //   吸われて下がるほど 1 レベルが軽くなり、坂を転げ落ちるように下がっていく。ref は、演出と種族の伸びの基準にする「feel 単位のひとかたまり」
    exp: { base: 12, perEnemyLevel: 6, need: 45, needPerLevel: 40, ref: 300, feel: { need: 12, needPerLevel: 0.1 } },
    levelUp: { hp: 1, mp: 1, healRate: 0.1 },   // レベルは「勇者の力の残り」。最大MPはレベル 1 ごとに +1（100 ごとに +100。吸われて下がると減る）。最大HPは増えない（healRate は、上がったとき 1 回だけ）
    nonBindPowerMul: 1.5,   // 拘束技以外（通常・特殊）の技の威力
    mpZeroCapture: true,    // 拘束技以外で MP が 0 になると、その子に拘束されて絶頂する
    heroLevelMax: 9999,     // 主人公のレベルの上限
    drainPerEnemyLevel: 0.012, // 敵のレベル 1 ごとに、ドレインの基礎値が +1.2%（Lv51 で ×1.6）
    drainLevelMulMax: 3.0,     // 上限（Lv168 あたりで ×3）
    mpDrainBase: 140,       // MP の吸収の基礎値（300 → 180 → 140：拘束の外でも、技で MP が尽きると果てるので、さらに緩やかに）。吸われる MP は「この値 × 各技の割合」（主人公の最大MP・レベルには比例しない）
    drainPulseMaxLevels: 2,    // 1 回の吸い上げ（パルス）で失うのは、レベル 2 段ぶんの経験値まで（絶頂の外。combatClimax.drainHeroExp）
    expDrainOutsideMul: 0.4,   // 絶頂の外で吸われる経験値の倍率（絶頂の外は抑えめ。絶頂でまとめて吸われる）
    // 間隔のあるパルス（拘束のリズム・技で果てるシーン）は、間隔に応じて上限が変わる：4 段 × 間隔 ÷ drainPulseRefSec
    drainPulseRefSec: 1.8,
    drainPulseLevelsRange: [1, 12],   // 間隔に応じた上限の、いちばん少ない・多い段数
    drainPulseFocusMul: 3,            // 経験値ドレインが主体の技（経験値を吸う割合が MP より多い）は、絶頂の外でも上限 ×3
    drainPulseClimaxMul: 30,          // 絶頂の最中は、上限を 30 倍に（たくさん吸われる。絶頂の外の上限を下げた分）
    drainPulseClimaxMax: 150,         // 絶頂の最中の上限（1 回で 150 段まで）
    expDrainBase: 100,      // 経験値の吸収の基礎値。吸われる量は「この値 × 各技の割合 × 重なる堕落の倍率」（レベルによる換算はしない）
    regenRate: 0.01,
    hpToMpRate: 0.6,
    climaxHpMul: 0.4,       // 絶頂中の打撃で減る HP の倍率（緩やかに）        // 絶頂以外の打撃は HP を減らさず、最大HP比 × この率 の MP を奪う
    defeatResistDrop: 5,
    touch: { mpRate: 0.08, resistDrop: 3 }
  },
  enemy: {
    // 敵の HP：hpBase ×（1 + 階ごとの増え幅 ×（階 − 1））。増え幅はステージごと（dungeon.hpPerFloor。階の少ないステージほど大きい）。
    //   レベルでは増えない（主人公の攻撃力は weapons.*.attack。攻撃力 55 なら、HP 120 の子は 3 回で倒れる）
    hpBase: 100,
    levelUpHeal: 0.05,        // 吸って育ったとき、1 レベルごとに最大 HP のこれだけ回復（最大 HP は増えない）
    expBase: 30,
    expPerLevel: 12,
    absorbExpMultiplier: 2,
    levelPerFloor: 1,
    climaxHealRate: 0.5,      // 主人公が絶頂したとき、絶頂させた子が最大 HP のこれだけ回復
    abilityPerLevel: 6,
    specialUnlockDrain: 50
  },
  // 技の数値。技の刷新（data/skillRevamp.js）の差分を重ねる
  skills: applyPatch({
    normalAttack: { hpRate: 0.11, range: 1 },
    kissAttack: { hpRate: 0.10, mpRate: 0.05, range: 1 },
    pafuAttack: { hpRate: 0.12, mpRate: 0.04, range: 1 },
    hipAttack: { hpRate: 0.14, range: 1 },
    footRubAttack: { hpRate: 0.09, mpRate: 0.04, range: 1 },
    levelDrainKiss: { mpRate: 0.12, range: 1 },
    onechanPafu: { mpRate: 0.12, range: 1 },
    backRub: { mpRate: 0.12, range: 1 },
    footRub: { mpRate: 0.10, range: 1 },
    footStomp: { mpRate: 0.10, hpRate: 0.04, range: 1 },
    blowKiss: { mpRate: 0.08, range: 4, allyCharm: 8 },
    pinkBreath: { mpRate: 0.06, hpRate: 0.03, range: 1, allyCharm: 12 },
    deepDrainKiss: { mpRate: 0.18, range: 4, windup: true },
    foxPounce: { hpRate: 0.16, mpRate: 0.08, range: 3, windup: true },
    sexyPose: { mpRate: 0.04, range: 3, allyCharm: 10, windup: true },
    drainBerochu: { expRate: 0.05, range: 1, windup: true, allyCharm: 18 },
    // evade: 基本の回避率。主人公の状態（油断・体勢崩しなど）で下がる
    // 小悪魔キトゥン
    kittenTouch: { hpRate: 0.10, mpRate: 0.03, range: 1 },
    kittenKissHold: { mpRate: 0.12, range: 1 },
    kittenTease: { mpRate: 0.02, range: 3, evade: 0.2, allyCharm: 6 },
    kittenBlowKiss: { mpRate: 0.06, range: 4, windup: true, evade: 0.3, allyCharm: 8, carelessBonus: 1.6 },
    kittenDare: { mpRate: 0.04, range: 2, windup: true, allyCharm: 10 },
    kittenFullTemptation: { mpRate: 0.2, expRate: 0.06, range: 1, windup: true, allyCharm: 20 },
    // 黒髪リボンちゃん
    ribbonTouch: { hpRate: 0.10, mpRate: 0.03, range: 1 },
    peachBreathHold: { mpRate: 0.12, range: 1 },
    peachBreath: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    sweetWhisper: { mpRate: 0.02, range: 3, evade: 0.15, allyCharm: 6 },
    closeBreath: { mpRate: 0.09, range: 1, windup: true, allyCharm: 10 },
    supremePeachBreath: { mpRate: 0.16, range: 3, windup: true, evade: 0.1, allyCharm: 18 },
    // ピンク髪きつねちゃん
    foxStep: { hpRate: 0.12, range: 1 },
    foxBackRub: { mpRate: 0.12, range: 1 },
    foxHipAttack: { hpRate: 0.14, mpRate: 0.04, range: 1, windup: true, evade: 0.25, allyCharm: 8 },
    foxPushContest: { hpRate: 0.04, mpRate: 0.03, range: 1, allyCharm: 8 },
    tailFeint: { hpRate: 0.03, range: 1, evade: 0.1 },
    foxHipPress: { hpRate: 0.10, mpRate: 0.2, range: 1, windup: true, allyCharm: 20 },
    // ---- 前半9体 ----
    // backBonus: 主人公の背後からだと吸収が増える / bonusWhen: 主人公がその状態だと吸収が増える / healRate: 回復の割合
    // シーフちゃん
    thiefSlip: { hpRate: 0.08, expRate: 0.006, range: 1 },
    thiefHold: { mpRate: 0.11, range: 1 },
    thiefPeek: { mpRate: 0.02, range: 3, evade: 0.2, allyCharm: 6 },
    heartThief: { mpRate: 0.03, expRate: 0.03, range: 3, windup: true, evade: 0.3, allyCharm: 10 },
    backstabSteal: { hpRate: 0.04, expRate: 0.02, range: 1, backBonus: 2.0, bonusWhen: { status: 'feinted', mul: 1.4 } },
    heartjackMaster: { mpRate: 0.1, expRate: 0.08, range: 2, windup: true, allyCharm: 20 },
    // ミクちゃん
    mikuPechi: { hpRate: 0.09, mpRate: 0.03, range: 1 },
    mikuBegKiss: { mpRate: 0.12, range: 1 },
    mikuPlease: { mpRate: 0.02, range: 3, evade: 0.15, allyCharm: 6 },
    mikuBlowKiss: { mpRate: 0.07, range: 4, windup: true, evade: 0.3, allyCharm: 10 },
    mikuSpecialKiss: { mpRate: 0.2, expRate: 0.04, range: 1, windup: true, allyCharm: 20 },
    // おねだりバニー
    bunnyPunch: { hpRate: 0.10, range: 1 },
    pleadStealKiss: { mpRate: 0.10, range: 1 },
    pleadPlease: { mpRate: 0.03, range: 2, evade: 0.2, allyCharm: 8 },
    sneakyTaste: { mpRate: 0.02, expRate: 0.015, range: 1, bonusWhen: { status: 'hesitant', mul: 1.8 } },
    secretRewardKiss: { mpRate: 0.12, expRate: 0.06, range: 1, windup: true, allyCharm: 18 },
    // 天使ちゃん
    angelTouch: { hpRate: 0.10, mpRate: 0.03, range: 1 },
    angelHug: { mpRate: 0.12, range: 1 },
    holyLullaby: { mpRate: 0.04, range: 5, windup: true, evade: 0.25, allyCharm: 6 },
    sweetBlessing: { mpRate: 0.02, healRate: 0.08, range: 3, allyCharm: 8 },
    mercyEye: { mpRate: 0.03, range: 3, windup: true, evade: 0.2, allyCharm: 10 },
    fallenBlessing: { mpRate: 0.2, expRate: 0.04, range: 3, windup: true, allyCharm: 20 },
    // グラマーバニーさん
    bunnyPress: { hpRate: 0.12, mpRate: 0.03, range: 1 },
    pafuHold: { mpRate: 0.13, range: 1 },
    pafupafu: { mpRate: 0.08, range: 1, windup: true, allyCharm: 12 },
    sweetSqueeze: { mpRate: 0.03, range: 1, allyCharm: 6 },
    gazeLock: { mpRate: 0.02, range: 4, windup: true, evade: 0.25, allyCharm: 8 },
    queensPafu: { mpRate: 0.22, range: 1, windup: true, allyCharm: 22 },
    // 青髪ギャル
    // 青髪ギャル（リワーク：攻めを強く。耐久はそのまま）
    muchiTackle: { hpRate: 0.12, mpRate: 0.06, range: 1 },
    muchiHold: { mpRate: 0.18, range: 1 },
    galPamper: { mpRate: 0.06, range: 1, allyCharm: 10 },
    muchiPress: { hpRate: 0.10, mpRate: 0.1, range: 1, windup: true, evade: 0.15, allyCharm: 14 },
    thighCushion: { mpRate: 0.12, range: 1, windup: true, allyCharm: 14 },
    muchiParadise: { mpRate: 0.32, expRate: 0.06, range: 1, windup: true, allyCharm: 28 },
    // シスターさん
    holyStep: { hpRate: 0.10, mpRate: 0.03, range: 1 },
    sinShackle: { mpRate: 0.11, range: 1 },
    countdown: { mpRate: 0.14, expRate: 0.05, range: 1, windup: true, allyCharm: 16 },
    repent: { mpRate: 0.02, range: 3, windup: true, evade: 0.2, allyCharm: 6 },
    featherConfess: { mpRate: 0.07, range: 5, windup: true, evade: 0.25, allyCharm: 8 },
    judgmentCount: { mpRate: 0.24, expRate: 0.08, range: 1, windup: true, allyCharm: 24 },
    // 夢見のお姉さん
    sleepyTouch: { hpRate: 0.08, mpRate: 0.03, range: 1 },
    lapPillow: { mpRate: 0.11, range: 1 },
    lullaby: { mpRate: 0.03, range: 3, windup: true, allyCharm: 8 },
    dreamPamper: { mpRate: 0.03, range: 1, allyCharm: 6 },
    fluffyDream: { mpRate: 0.06, range: 5, windup: true, evade: 0.25, allyCharm: 8, bonusWhen: { status: 'asleep', mul: 1.8 } },
    eternalLap: { mpRate: 0.22, range: 1, windup: true, allyCharm: 22 },
    // キスハンター
    hunterTouch: { hpRate: 0.10, mpRate: 0.03, range: 1 },
    huntersKiss: { mpRate: 0.12, range: 1 },
    heartMarking: { mpRate: 0.02, range: 6, windup: true, evade: 0.3, allyCharm: 6 },
    hunterDrainKiss: { mpRate: 0.04, expRate: 0.03, range: 1, windup: true, allyCharm: 12, bonusWhen: { status: 'marked', mul: 1.6 } },
    cantEscape: { mpRate: 0.05, range: 4, evade: 0.2, allyCharm: 8, bonusWhen: { status: 'marked', mul: 1.4 } },
    perfectHuntKiss: { mpRate: 0.18, expRate: 0.06, range: 1, windup: true, allyCharm: 22 },
    // ---- 後半9体 ----
    // collectMul: 魔力漏出で漏れた分の、まとめて回収する倍率
    // 小悪魔お嬢さん
    ladyTouch: { hpRate: 0.10, mpRate: 0.03, range: 1 },
    ladysHold: { mpRate: 0.12, range: 1 },
    ladyWarning: { mpRate: 0.03, range: 3, allyCharm: 8 },
    ladyStep: { hpRate: 0.06, mpRate: 0.04, range: 4, windup: true, evade: 0.25, allyCharm: 8 },
    ladyGaze: { mpRate: 0.05, range: 3, windup: true, evade: 0.2, allyCharm: 10, bonusWhen: { status: 'careless', mul: 1.5 } },
    royalTemptation: { mpRate: 0.22, range: 3, windup: true, allyCharm: 22 },
    // 甘やかしレディ
    pamperStep: { hpRate: 0.09, mpRate: 0.04, range: 1 },
    pamperLegHold: { mpRate: 0.12, range: 1 },
    tiredDarling: { mpRate: 0.03, range: 3, allyCharm: 8 },
    gentlePat: { mpRate: 0.03, range: 1, windup: true, allyCharm: 8 },
    sweetShackle: { mpRate: 0.06, range: 1, windup: true, evade: 0.2, allyCharm: 10 },
    supremePamperLeg: { mpRate: 0.24, range: 1, windup: true, allyCharm: 22, bonusWhen: { status: 'dependent', mul: 1.4 } },
    // 怪力バニーさん
    powerPunch: { hpRate: 0.15, range: 1 },
    powerHold: { mpRate: 0.14, range: 1 },
    bunnyRocket: { hpRate: 0.12, mpRate: 0.03, range: 5, windup: true, evade: 0.35, allyCharm: 10, bonusWhen: { status: 'flinch', mul: 1.3 } },
    dokkanHip: { hpRate: 0.14, mpRate: 0.03, range: 1, windup: true, evade: 0.25, allyCharm: 8 },
    contestDare: { hpRate: 0.04, mpRate: 0.04, range: 2, allyCharm: 8 },
    superBunnyRocket: { hpRate: 0.16, mpRate: 0.08, range: 6, windup: true, evade: 0.25, allyCharm: 18 },
    // 銀狐メイドさん
    maidStep: { hpRate: 0.09, mpRate: 0.04, range: 1 },
    manaStomp: { mpRate: 0.13, range: 1 },
    manaLeakProc: { mpRate: 0.02, range: 3, windup: true, evade: 0.2, allyCharm: 6 },
    badManners: { mpRate: 0.03, range: 1, allyCharm: 6 },
    periodicCollect: { mpRate: 0.03, range: 2, windup: true, allyCharm: 12, collectMul: 1.5 },
    totalManaCollect: { mpRate: 0.15, range: 2, windup: true, allyCharm: 22, collectMul: 2.5 },
    // ベルベットバニー
    hipPush: { hpRate: 0.13, range: 1 },
    velvetPress: { mpRate: 0.13, range: 1 },
    heartStamp: { hpRate: 0.08, mpRate: 0.05, range: 1, windup: true, evade: 0.2, allyCharm: 10, bonusWhen: { status: 'cornered', mul: 1.5 } },
    provokeGaze: { mpRate: 0.03, range: 3, evade: 0.2, allyCharm: 8 },
    hipWall: { hpRate: 0.06, mpRate: 0.04, range: 3, windup: true, evade: 0.2, allyCharm: 10 },
    queensPressure: { hpRate: 0.08, mpRate: 0.22, range: 1, windup: true, allyCharm: 22 },
    // ぽしょぽしょ悪魔ちゃん
    sneakyTouch: { hpRate: 0.08, mpRate: 0.04, range: 1 },
    whisperHug: { mpRate: 0.12, range: 1 },
    poshoWhisper: { mpRate: 0.03, range: 3, allyCharm: 8 },
    secretInsult: { mpRate: 0.04, range: 1, windup: true, allyCharm: 8 },
    secretLevelDrain: { mpRate: 0.03, expRate: 0.03, range: 1, windup: true, allyCharm: 12, bonusWhen: { status: 'unfocused', mul: 1.6 } },
    absoluteWhisper: { mpRate: 0.2, expRate: 0.05, range: 1, windup: true, allyCharm: 22 },
    // 魔性のチャイナ娘（elite）
    devilHand: { hpRate: 0.10, mpRate: 0.03, expRate: 0.006, range: 1 },
    demonicHug: { mpRate: 0.12, range: 1 },
    weakSpotFound: { mpRate: 0.03, range: 3, evade: 0.25, allyCharm: 8 },
    mysticHandDrain: { mpRate: 0.04, expRate: 0.06, range: 1, windup: true, allyCharm: 14, bonusWhen: { status: 'weakExposed', mul: 1.5 } },
    zakoPunish: { hpRate: 0.10, mpRate: 0.05, range: 1, windup: true, evade: 0.2, allyCharm: 10 },
    demonicExpHarvest: { mpRate: 0.15, expRate: 0.12, range: 1, windup: true, allyCharm: 24 },
    // 見返りの妖女（elite）
    sakuraPush: { hpRate: 0.12, mpRate: 0.03, range: 1 },
    sakuraHipHold: { mpRate: 0.14, range: 1 },
    sakuraStorm: { mpRate: 0.05, range: 4, windup: true, evade: 0.25, allyCharm: 12 },
    corruptionMark: { mpRate: 0.03, range: 3, windup: true, evade: 0.25, allyCharm: 8 },
    sakuraExpHunt: { mpRate: 0.04, expRate: 0.05, range: 1, windup: true, allyCharm: 14, bonusWhen: { status: 'flowerMark', mul: 1.6 } },
    thousandSakura: { mpRate: 0.24, expRate: 0.06, range: 4, windup: true, allyCharm: 26 },
    // ずるっこ悪魔ちゃん（elite）
    sneakyKick: { hpRate: 0.11, mpRate: 0.03, range: 1 },
    devilLegHold: { mpRate: 0.13, range: 1 },
    footTrap: { range: 3, allyCharm: 4 },
    legDrain: { mpRate: 0.04, expRate: 0.05, range: 1, windup: true, allyCharm: 14, bonusWhen: { status: 'offBalance', mul: 1.5 } },
    fakeCry: { mpRate: 0.02, range: 2, allyCharm: 8 },
    devilsLegTrap: { mpRate: 0.18, expRate: 0.05, range: 1, windup: true, allyCharm: 22 },

    // ---- 追加18体・前半8体（unique）----
    // 金髪メイドさん
    maidChaseStep: { hpRate: 0.1, mpRate: 0.03, range: 1 },
    blondeMaidHold: { mpRate: 0.12, range: 1 },
    pathBlock: { mpRate: 0.03, range: 3, windup: true, evade: 0.3, allyCharm: 8 },
    maidPursuit: { mpRate: 0.02, range: 6, evade: 0.2, allyCharm: 6 },
    silentUrge: { mpRate: 0.06, range: 3, windup: true, evade: 0.2, allyCharm: 10 },
    inescapableMaidHold: { mpRate: 0.2, expRate: 0.05, range: 1, windup: true, allyCharm: 20 },
    // 甘やかしバニー
    bunnyInvite: { hpRate: 0.08, mpRate: 0.04, range: 1 },
    sweetBunnyHold: { mpRate: 0.12, range: 1 },
    rewardWhisper: { mpRate: 0.04, range: 3, evade: 0.25, allyCharm: 8 },
    pamperMagic: { mpRate: 0.02, healRate: 0.06, range: 3, allyCharm: 8 },
    justALittleMore: { mpRate: 0.08, range: 3, windup: true, evade: 0.25, allyCharm: 12, loseHabitBonus: 0.12 },
    supremeRewardHold: { mpRate: 0.2, expRate: 0.05, range: 1, windup: true, allyCharm: 20, loseHabitBonus: 0.12 },
    // ヤンデレちゃん
    loveTouch: { hpRate: 0.1, mpRate: 0.03, range: 1 },
    yandereHipHold: { mpRate: 0.13, range: 1 },
    foundYou: { mpRate: 0.03, range: 6, windup: true, evade: 0.2, allyCharm: 8 },
    whyRunAway: { mpRate: 0.07, range: 4, windup: true, evade: 0.25, allyCharm: 10 },
    obsessiveRecapture: { hpRate: 0.1, mpRate: 0.03, range: 5, windup: true, evade: 0.3, allyCharm: 10 },
    eternalPossession: { mpRate: 0.22, expRate: 0.05, range: 1, windup: true, allyCharm: 22 },
    // 小悪魔メイドさん
    maidMischief: { hpRate: 0.08, mpRate: 0.04, range: 1 },
    devilMaidHold: { mpRate: 0.12, range: 1 },
    rewardOffer: { mpRate: 0.06, range: 4, windup: true, evade: 0.25, allyCharm: 10 },
    serviceKiss: { mpRate: 0.08, expRate: 0.03, range: 1, windup: true, allyCharm: 12 },
    quietMaster: { mpRate: 0.03, range: 3, evade: 0.25, allyCharm: 8 },
    supremeService: { mpRate: 0.2, expRate: 0.06, range: 1, windup: true, allyCharm: 22 },
    // キョンシーちゃん
    hopTouch: { hpRate: 0.1, mpRate: 0.03, range: 1 },
    jiangshiHold: { mpRate: 0.13, range: 1 },
    jiangshiLeap: { hpRate: 0.1, mpRate: 0.03, range: 4, windup: true, evade: 0.3, allyCharm: 10 },
    jiangshiHug: { mpRate: 0.08, range: 1, windup: true, allyCharm: 12 },
    learnedEscape: { mpRate: 0.03, range: 3, evade: 0.2, allyCharm: 8 },
    perfectJiangshiHug: { mpRate: 0.22, expRate: 0.05, range: 1, windup: true, allyCharm: 22 },
    // 白銀の小悪魔
    begTouch: { hpRate: 0.08, mpRate: 0.04, range: 1 },
    silverDevilHold: { mpRate: 0.12, range: 1 },
    pleaseListen: { mpRate: 0.06, range: 4, windup: true, evade: 0.25, allyCharm: 10 },
    sulkyTempt: { mpRate: 0.03, range: 3, evade: 0.25, allyCharm: 8 },
    secondHelping: { mpRate: 0.07, expRate: 0.03, range: 1, windup: true, allyCharm: 12 },
    absoluteBegging: { mpRate: 0.2, expRate: 0.06, range: 1, windup: true, allyCharm: 22 },
    // 無表情サキュバス
    silentSweep: { hpRate: 0.1, mpRate: 0.03, range: 1 },
    silentShackle: { mpRate: 0.13, range: 1 },
    noUse: { mpRate: 0.03, range: 3, evade: 0.2, allyCharm: 8 },
    giveUp: { mpRate: 0.07, range: 3, windup: true, evade: 0.2, allyCharm: 10 },
    blindSpot: { hpRate: 0.1, mpRate: 0.03, range: 1, windup: true, evade: 0.3, allyCharm: 8 },
    totalSurrenderHold: { mpRate: 0.22, expRate: 0.06, range: 1, windup: true, allyCharm: 22 },
    // あまあま猫耳メイド
    catHelp: { hpRate: 0.08, mpRate: 0.04, range: 1 },
    catCareHold: { mpRate: 0.12, range: 1 },
    careRecommend: { mpRate: 0.03, range: 3, evade: 0.25, allyCharm: 8 },
    leaveItToMe: { mpRate: 0.07, range: 3, windup: true, evade: 0.25, allyCharm: 10 },
    masterBreak: { mpRate: 0.04, range: 3, allyCharm: 8, bonusWhen: { status: 'dependent', mul: 1.5 } },
    supremeCatService: { mpRate: 0.2, expRate: 0.05, range: 1, windup: true, allyCharm: 22 },

    // ---- 追加18体・後半10体（elite）----
    // 魔性のお嬢様
    ladyHand: { hpRate: 0.11, mpRate: 0.04, range: 1 },
    demonicKissHug: { mpRate: 0.15, range: 1 },
    charmEye: { mpRate: 0.03, range: 4, windup: true, evade: 0.3, allyCharm: 10 },
    sweetOrder: { mpRate: 0.08, range: 4, windup: true, evade: 0.25, allyCharm: 12 },
    charmCascade: { mpRate: 0.08, expRate: 0.04, range: 1, windup: true, allyCharm: 14, bonusWhen: { status: 'charmed', mul: 1.6 } },
    absoluteCharmEye: { mpRate: 0.24, expRate: 0.06, range: 4, windup: true, allyCharm: 26 },
    // いじわる小悪魔ちゃん
    weakSpotTouch: { hpRate: 0.1, mpRate: 0.03, expRate: 0.01, range: 1 },
    weakAnalysisHold: { mpRate: 0.13, range: 1 },
    weakDiagnosis: { mpRate: 0.03, range: 3, evade: 0.25, allyCharm: 8 },
    weakPointDrain: { mpRate: 0.02, expRate: 0.1, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'weakExposed', mul: 1.5 } },
    weakRevealed: { mpRate: 0.06, expRate: 0.04, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    completeLevelDrain: { mpRate: 0.12, expRate: 0.16, range: 1, windup: true, allyCharm: 26 },
    // 控えめアイドル
    shyStep: { hpRate: 0.09, mpRate: 0.04, range: 1 },
    idolHold: { mpRate: 0.14, range: 1 },
    sexyBeam: { mpRate: 0.05, range: 5, windup: true, evade: 0.3, allyCharm: 10 },
    lookAtMe: { mpRate: 0.08, range: 5, windup: true, evade: 0.25, allyCharm: 12 },
    heartfulEncore: { mpRate: 0.1, range: 5, windup: true, evade: 0.25, allyCharm: 14 },
    centerStage: { mpRate: 0.24, expRate: 0.06, range: 5, windup: true, allyCharm: 26 },
    // 堕落のお姉さん
    sisterTease: { hpRate: 0.11, mpRate: 0.04, range: 1 },
    ruinHipHold: { mpRate: 0.15, range: 1 },
    sweetDealOffer: { mpRate: 0.02, range: 3, windup: true, evade: 0.2, allyCharm: 10 },
    rewardHipAttack: { hpRate: 0.14, mpRate: 0.05, range: 1, windup: true, evade: 0.25, allyCharm: 10, bonusWhen: { status: 'corrupted', mul: 1.5 } },
    justOnceMore: { mpRate: 0.04, range: 3, evade: 0.2, allyCharm: 10 },
    ruinPamperPress: { mpRate: 0.24, expRate: 0.06, range: 1, windup: true, allyCharm: 26 },
    // 桃髪サキュバス
    manaSeekTouch: { hpRate: 0.09, mpRate: 0.05, range: 1 },
    succubusHold: { mpRate: 0.16, range: 1 },
    manaTaste: { mpRate: 0.06, range: 3, evade: 0.25, allyCharm: 10 },
    giveMeMore: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    manaPlunder: { mpRate: 0.16, range: 1, windup: true, evade: 0.2, allyCharm: 16, bonusWhen: { status: 'manaLeak', mul: 1.4 } },
    supremeManaHold: { mpRate: 0.3, expRate: 0.05, range: 1, windup: true, allyCharm: 26 },
    // むちむち小悪魔
    // むちむち小悪魔（リワーク：攻めを強く。耐久はそのまま）
    curvyTouch: { hpRate: 0.11, mpRate: 0.08, range: 1 },
    curvyHipHold: { mpRate: 0.22, range: 1 },
    lookBackTempt: { mpRate: 0.08, range: 5, evade: 0.15, allyCharm: 14 },
    stillWatching: { mpRate: 0.12, range: 5, windup: true, evade: 0.15, allyCharm: 16 },
    gazeHipAttack: { hpRate: 0.14, mpRate: 0.12, expRate: 0.04, range: 1, windup: true, evade: 0.15, allyCharm: 16, gazeBonus: 0.5 },
    gazeHipTrap: { mpRate: 0.34, expRate: 0.1, range: 2, windup: true, allyCharm: 30 },
    // 青髪プリンセス
    princessFingertip: { hpRate: 0.1, mpRate: 0.04, range: 1 },
    princessEmbrace: { mpRate: 0.13, range: 1 },
    quietOrder: { mpRate: 0.03, range: 4, evade: 0.25, allyCharm: 10 },
    giveMeMana: { mpRate: 0.04, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    royalLevy: { mpRate: 0.12, expRate: 0.04, range: 1, windup: true, allyCharm: 16 },
    princessPlunder: { mpRate: 0.26, expRate: 0.06, range: 1, windup: true, allyCharm: 26 },
    // 黒衣のシスター
    quietAdmonish: { hpRate: 0.11, mpRate: 0.04, range: 1 },
    blackPressHold: { mpRate: 0.14, range: 1 },
    pressureNotice: { mpRate: 0.03, range: 4, windup: true, evade: 0.3, allyCharm: 10 },
    willYouResist: { mpRate: 0.08, range: 3, windup: true, evade: 0.2, allyCharm: 12 },
    silentPressure: { hpRate: 0.12, mpRate: 0.06, range: 1, windup: true, evade: 0.25, allyCharm: 12 },
    absolutePressure: { mpRate: 0.26, expRate: 0.06, range: 1, windup: true, allyCharm: 26 },
    // 白銀バニー
    bunnyManaTouch: { hpRate: 0.1, mpRate: 0.05, range: 1 },
    silverCling: { mpRate: 0.14, range: 1 },
    limpHug: { mpRate: 0.07, range: 1, windup: true, evade: 0.25, allyCharm: 12 },
    backOpen: { mpRate: 0.02, range: 4, windup: true, evade: 0.3, allyCharm: 8 },
    expPlease: { mpRate: 0.03, expRate: 0.09, range: 1, windup: true, evade: 0.2, allyCharm: 14, backBonus: 1.8 },
    silverPlunder: { mpRate: 0.2, expRate: 0.12, range: 1, windup: true, allyCharm: 26, backBonus: 1.5 },
    // 強引な桃髪メイド
    maidGuide: { hpRate: 0.08, mpRate: 0.05, range: 2 },
    pinkGazeBind: { mpRate: 0.14, range: 1 },
    faceThisWay: { mpRate: 0.04, range: 4, windup: true, evade: 0.3, allyCharm: 10 },
    lookAwayQ: { mpRate: 0.08, range: 4, windup: true, evade: 0.25, allyCharm: 12 },
    noEscapeMaid: { hpRate: 0.1, mpRate: 0.04, range: 4, windup: true, evade: 0.3, allyCharm: 10 },
    pinkEscort: { mpRate: 0.24, expRate: 0.06, range: 1, windup: true, allyCharm: 26 },
    // いじわる海賊メイド（手）：経験値（お宝）を盗むのが得意
    pirateFingerTwirl: { hpRate: 0.08, mpRate: 0.04, expRate: 0.02, range: 1 },
    treasureGropeHold: { mpRate: 0.13, range: 1 },
    quickPickpocket: { mpRate: 0.03, expRate: 0.1, range: 2, windup: true, evade: 0.3, allyCharm: 10 },
    holdHandsOffer: { mpRate: 0.06, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    tenFingerTease: { mpRate: 0.12, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14 },
    plunderHands: { mpRate: 0.2, expRate: 0.14, range: 1, windup: true, allyCharm: 26 },
    // 甘やかし銀髪メイド（胸）：とことん甘やかして、依存させる
    maidBustWelcome: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    muniServiceHold: { mpRate: 0.15, range: 1 },
    restOffer: { mpRate: 0.06, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    goodBoyPat: { mpRate: 0.05, range: 1, allyCharm: 10 },
    muniSandwich: { mpRate: 0.13, range: 1, windup: true, evade: 0.2, allyCharm: 14 },
    blissfulService: { mpRate: 0.26, expRate: 0.05, range: 1, windup: true, allyCharm: 26 },
    // わるい猫コスプレイヤー（手・口・胸・足）：挑発してイライラさせ、イライラを「解消」させるときに大きく吸う
    catPawPoke: { hpRate: 0.08, mpRate: 0.04, range: 1 },
    softSnareHold: { mpRate: 0.14, range: 1 },
    provokeTaunt: { mpRate: 0.04, range: 4, windup: true, evade: 0.3, allyCharm: 10 },
    toeTeasePoke: { mpRate: 0.06, range: 1, windup: true, evade: 0.25, allyCharm: 10 },
    ventRelief: { mpRate: 0.06, expRate: 0.07, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'fretful', mul: 2.4 } },
    wholeBodySnare: { mpRate: 0.14, expRate: 0.16, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'fretful', mul: 1.6 } },
    // ふわとろ女子大生（胸）：やわらかさと、上手なテクニック
    // ふわとろ女子大生（リワーク：攻めを強く。耐久はそのまま）
    fuwaTouch: { hpRate: 0.08, mpRate: 0.09, range: 1 },
    techniqueHold: { mpRate: 0.22, range: 1 },
    tryMeOffer: { mpRate: 0.12, range: 3, windup: true, evade: 0.15, allyCharm: 16 },
    cleavagePress: { hpRate: 0.1, mpRate: 0.12, range: 1, windup: true, evade: 0.15, allyCharm: 14 },
    techPafu: { mpRate: 0.2, expRate: 0.05, range: 1, windup: true, evade: 0.15, allyCharm: 20 },
    meltDownPafu: { mpRate: 0.38, expRate: 0.09, range: 1, windup: true, allyCharm: 30 },
    // とろけ舌のエルフ魔女（口・胸）：魔力漏出しているほど、味見の吐息で大きく吸う
    witchLick: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    tongueSpellHold: { mpRate: 0.14, range: 1 },
    tasteTestOffer: { mpRate: 0.06, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    okSignCharm: { mpRate: 0.05, range: 4, windup: true, evade: 0.3, allyCharm: 10 },
    lickSpellBreath: { mpRate: 0.08, expRate: 0.03, range: 2, windup: true, evade: 0.25, allyCharm: 14, bonusWhen: { status: 'manaLeak', mul: 2 } },
    grandTasteRitual: { mpRate: 0.24, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'manaLeak', mul: 1.5 } },
    // ベールの踊り子（尻・足）：見とれている間に、こね腰で大きく吸う
    veilHipSway: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    danceHipHold: { mpRate: 0.14, range: 1 },
    privateDanceOffer: { mpRate: 0.05, range: 4, windup: true, evade: 0.3, allyCharm: 12 },
    barefootStep: { hpRate: 0.08, mpRate: 0.07, range: 1, windup: true, evade: 0.25, allyCharm: 10 },
    bellyRollGrind: { mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'gazeLocked', mul: 2.2 } },
    midnightRondo: { mpRate: 0.24, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'gazeLocked', mul: 1.5 } },
    // 取り締まり婦警（胸・足）：服従している相手を、ボディチェックで大きく吸う
    patdownPress: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    arrestHold: { mpRate: 0.15, range: 1 },
    questioningOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    thighCuffLock: { hpRate: 0.06, mpRate: 0.07, range: 1, windup: true, evade: 0.25, allyCharm: 10 },
    bodyCheckPress: { mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'obedient', mul: 2.2 } },
    custodyPress: { mpRate: 0.25, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'obedient', mul: 1.5 } },
    // ひとなつっこい金髪ギャル（胸）：油断している相手を、距離ゼロぱふぱふで大きく吸う
    galHugTouch: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    clingyCuddleHold: { mpRate: 0.15, range: 1 },
    selfieOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    friendlyLeanIn: { mpRate: 0.05, range: 3, windup: true, evade: 0.3, allyCharm: 10 },
    zeroDistancePafu: { mpRate: 0.09, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'careless', mul: 2.2 } },
    bestieMeltdown: { mpRate: 0.26, expRate: 0.06, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'careless', mul: 1.5 } },
    // もちもちおしりのお姉さん（尻）：圧迫されている相手へ、おしりで大きく乗る
    hipBumpDelivery: { hpRate: 0.1, mpRate: 0.04, range: 1 },
    parcelHipHold: { mpRate: 0.14, range: 1 },
    signHereOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    wallHipPin: { hpRate: 0.06, mpRate: 0.07, range: 1, windup: true, evade: 0.25, allyCharm: 10 },
    expressHipDrop: { hpRate: 0.1, mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'cornered', mul: 2.2 } },
    cashOnDeliveryHip: { mpRate: 0.25, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'cornered', mul: 1.5 } },
    // ---- 追加キャラ・第3弾（skillsWave7.js）----
    // 銀髪の吸血鬼（胸・手）：吸血の印がついている相手を、吸血ぱふぱふで大きく吸う
    nightPalmStroke: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    vampireCradleHold: { mpRate: 0.15, range: 1 },
    bloodSampleOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    crimsonBeckon: { mpRate: 0.05, range: 3, windup: true, evade: 0.3, allyCharm: 10 },
    bloodPafuDrain: { mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'bitten', mul: 2.2 } },
    eternalNightFeast: { mpRate: 0.25, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'bitten', mul: 1.5 } },
    // 鞭と爪の魔族のお姉さん（胸・手・口）：焦らしの名人（expDensity.specialists）。鞭の跡がついている相手を、爪と胸で大きく吸う
    clawTrace: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    whipBindHold: { mpRate: 0.14, range: 1 },
    kneelOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    edgeWhipCrack: { hpRate: 0.06, mpRate: 0.06, range: 2, windup: true, evade: 0.25, allyCharm: 10 },
    clawBustPress: { mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'whipped', mul: 2.2 } },
    endlessEdgeLesson: { mpRate: 0.24, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'whipped', mul: 1.5 } },
    // 八重歯ツインテ（手・胸・足）：ドキドキしている相手を、胸押しつけで大きく吸う
    vSignPoke: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    twintailWrapHold: { mpRate: 0.15, range: 1 },
    peaceSignOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    thighhighStomp: { hpRate: 0.08, mpRate: 0.07, range: 1, windup: true, evade: 0.25, allyCharm: 10 },
    fangGrinPress: { mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'flustered', mul: 2.2 } },
    punkRiotSqueeze: { mpRate: 0.25, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'flustered', mul: 1.5 } },
    // ゴーグルの盗賊お姉さん（胸・足）：当たるたびに雪辱ポイントを盗む（traits.thief）。隙だらけの相手を、戦利品ぱふぱふで大きく吸う
    brushPastSquish: { hpRate: 0.08, mpRate: 0.04, range: 1 },
    thighLockFrisk: { mpRate: 0.14, range: 1 },
    stickUpOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    sweepPickpocket: { hpRate: 0.08, mpRate: 0.06, range: 1, windup: true, evade: 0.25, allyCharm: 10 },
    lootPafuPress: { mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'exposed', mul: 2.2 } },
    grandHeistHug: { mpRate: 0.24, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'exposed', mul: 1.5 } },
    // 背中見せの黒髪お姉さん（尻）：目移りしている相手を、背中ごしのヒッププレスで大きく吸う
    glanceBackSway: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    hipSeatHold: { mpRate: 0.15, range: 1 },
    overShoulderOffer: { mpRate: 0.05, range: 4, windup: true, evade: 0.3, allyCharm: 12 },
    chainSwayTease: { mpRate: 0.05, range: 2, windup: true, evade: 0.3, allyCharm: 10 },
    backlessHipPress: { hpRate: 0.06, mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'feinted', mul: 2.2 } },
    goldenBackFinale: { mpRate: 0.25, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'feinted', mul: 1.5 } },
    // 堕ちたシスター淫魔（胸・足・口）：堕落している相手を、胸の祈祷で大きく吸う
    sinfulBlessKiss: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    habitPafuHold: { mpRate: 0.15, range: 1 },
    confessionOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    stockingPrayerStep: { hpRate: 0.08, mpRate: 0.07, range: 1, windup: true, evade: 0.25, allyCharm: 10 },
    fallenBustPrayer: { mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'corrupted', mul: 2.2 } },
    blackMassEmbrace: { mpRate: 0.25, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'corrupted', mul: 1.5 } },
    // ハート目のおっぱいサキュバス（胸・口）：胸がとても強い（胸の技は、ほかの子より強め）。骨抜きの相手を、爆乳プレスで大きく吸う
    heavyBustBounce: { hpRate: 0.1, mpRate: 0.07, range: 1 },
    cleavageCaptureHold: { mpRate: 0.19, range: 1 },
    heartEyeOffer: { mpRate: 0.06, range: 3, windup: true, evade: 0.25, allyCharm: 14 },
    tongueHeartKiss: { mpRate: 0.05, range: 3, windup: true, evade: 0.3, allyCharm: 10 },
    megaBustCrush: { hpRate: 0.08, mpRate: 0.11, expRate: 0.05, range: 1, windup: true, evade: 0.2, allyCharm: 16, bonusWhen: { status: 'limp', mul: 2.3 } },
    infiniteCleavage: { mpRate: 0.3, expRate: 0.08, range: 1, windup: true, allyCharm: 30, bonusWhen: { status: 'limp', mul: 1.6 } },
    // 片目隠れの看護師（胸・手）：MP を回復させてから吸う（技の定義の mpHeal）。診察済みの相手を、胸の採取で大きく吸う
    pulseCheckTouch: { hpRate: 0.06, mpRate: 0.05, range: 1 },
    examBedHold: { mpRate: 0.15, range: 1 },
    checkupOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    healingHands: { mpRate: 0.02, range: 2, windup: true, evade: 0.3, allyCharm: 8 },
    bustSampleDrain: { mpRate: 0.09, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'treated', mul: 2.3 } },
    intensiveCarePafu: { mpRate: 0.28, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'treated', mul: 1.5 } },
    // エナメルの銀髪ギャル（尻）：体勢を崩している相手を、エナメルヒップ潰しで大きく吸う
    enamelHipTap: { hpRate: 0.1, mpRate: 0.04, range: 1 },
    garterHipHold: { mpRate: 0.15, range: 1 },
    lookBackOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    shinyBendOver: { mpRate: 0.05, range: 2, windup: true, evade: 0.3, allyCharm: 10 },
    enamelHipCrush: { hpRate: 0.1, mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'offBalance', mul: 2.2 } },
    patentLeatherCage: { mpRate: 0.25, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'offBalance', mul: 1.5 } },
    // 見習いサキュバス（胸・手）：自信の段階で、威力と失敗の確率が変わる（traits.apprentice）。ためらっている相手を、教わったぱふぱふで大きく吸う
    shakyHandTouch: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    practiceHugHold: { mpRate: 0.15, range: 1 },
    practiceOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    braveBlowKiss: { mpRate: 0.05, range: 3, windup: true, evade: 0.3, allyCharm: 10 },
    learnedPafu: { mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'hesitant', mul: 2.2 } },
    graduationDrain: { mpRate: 0.26, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'hesitant', mul: 1.5 } },
    // 薔薇のゴスロリメイド（胸・口）：依存している相手を、胸のご奉仕で大きく吸う
    roseLipTouch: { hpRate: 0.08, mpRate: 0.05, range: 1 },
    pearlBustHold: { mpRate: 0.15, range: 1 },
    teaTimeOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    thornWhisper: { hpRate: 0.04, mpRate: 0.06, range: 2, windup: true, evade: 0.3, allyCharm: 10 },
    roseBustService: { mpRate: 0.08, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'dependent', mul: 2.2 } },
    eternalRoseGarden: { mpRate: 0.25, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'dependent', mul: 1.5 } },
    // ---- 堕ちた冒険者（第4弾。skillsWave8.js）----
    prayerHandTouch: { hpRate: 0.06, mpRate: 0.05, range: 1 },
    halfWingHold: { mpRate: 0.15, range: 1 },
    prayTogetherOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    fallenHymn: { mpRate: 0.06, range: 3, windup: true, evade: 0.3, allyCharm: 10 },
    halfWingPafu: { mpRate: 0.09, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'vowed', mul: 2.2 } },
    fallenSaintEmbrace: { mpRate: 0.26, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'vowed', mul: 1.5 } },
    stageStepKick: { hpRate: 0.06, mpRate: 0.05, range: 1 },
    encoreThighHold: { mpRate: 0.15, range: 1 },
    frontRowOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    skirtWink: { mpRate: 0.05, range: 4, windup: true, evade: 0.3, allyCharm: 10 },
    thighSandwichLive: { mpRate: 0.09, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'oshi', mul: 2.2 } },
    finaleThighPress: { mpRate: 0.26, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'oshi', mul: 1.5 } },
    nekoPawPunch: { hpRate: 0.06, mpRate: 0.05, range: 1 },
    fluffyBustHold: { mpRate: 0.15, range: 1 },
    peaceNyanOffer: { mpRate: 0.05, range: 3, windup: true, evade: 0.25, allyCharm: 12 },
    pounceLick: { mpRate: 0.07, range: 2, windup: true, evade: 0.25, allyCharm: 10 },
    nekoBustSmother: { mpRate: 0.09, expRate: 0.04, range: 1, windup: true, evade: 0.2, allyCharm: 14, bonusWhen: { status: 'preyMarked', mul: 2.2 } },
    hungryCatFeast: { mpRate: 0.26, expRate: 0.07, range: 1, windup: true, allyCharm: 26, bonusWhen: { status: 'preyMarked', mul: 1.5 } },
    // ---- 強敵17体（skillsWave9.js）----
    ...WAVE9_SKILL_NUMS,
    // ---- 強敵22体（skillsWave10.js）----
    ...WAVE10_SKILL_NUMS,
    ...DECOY_SKILL_NUMS,
    // ---- 最上位技（ultimateSkills.js）----
    ...ULTIMATE_SKILL_NUMS,
    // ---- 技の刷新で新しく作った技 ----
    ...REVAMP_NEW_NUMS,
    // ---- 看板の攻め（skillsSignature.js）----
    ...SIG_SKILL_NUMS
  }, REVAMP_NUM_PATCH),
  // 最上位技：上位技が「改」になり、その子のレベルが minLevel 以上で使ってくる
  ultimate: {
    minLevel: 50,
    advancedEvolveUses: 3,  // 上位技は、これだけ使うと「改」になる
    weightMul: 1.6,         // 使える技の中で、選ばれやすさ
    cooldownTurns: 7,       // 同じ子が次に使えるまで
    charmTurns: 3,          // 受けたあと「魅了」
    bindChance: 0.8,        // 受けたあと、そのまま抱きつかれて拘束される確率
    bindDrainMul: 2.2,      // そのあとの拘束で吸われる量
    condGain: 3,            // 受けたあと、その子の蓄積デバフがどっと溜まる
    resistDrop: 2           // 受けたあと、その部位の耐性が下がる（永続）
  },
  // 後半10体の専用の仕組み（enemyTraits.js）
  traits: {
    charmChainStatuses: ['unfocused', 'weakened', 'manaLeak'],   // 魅了中に当たると連鎖して付く
    weakLearnMul: 0.1,          // いじわる小悪魔ちゃん：盗めた回数ごとに、経験値ドレイン +10%
    confidenceMul: 0.08,        // 控えめアイドル：自信1段ごとに技の威力 +8%
    // ゴーグルの盗賊：技が当たるたびに、雪辱ポイントを盗む（持っている分の rpPct・最低 rpMin。技の steal 倍）。
    //   盗んだ分はその子が持っていて、倒すと returnMul 倍で取り返せる。1体が持てるのは maxLoot まで
    thief: { rpPct: 0.03, rpMin: 1, returnMul: 1.5, maxLoot: 80 },
    // 見習いサキュバス：自信（永続・点数）。points の段階ごとに、威力 powerMul・失敗の確率 fumble
    //   自信がつく：技が当たる land／拘束 bind／選択肢を受け入れてもらう accept／絶頂させる climax／
    //     近く（watchRange マス）で、ほかの子の技が決まるのを見る watch／先輩に教わる taught（×教えの強さ）／組み合わせ技 combo
    //   自信をなくす：選択肢を断られる resist
    apprentice: {
      points: [0, 12, 35, 70, 120],
      powerMul: [0.55, 0.8, 1.0, 1.3, 1.7],
      fumble: [0.45, 0.3, 0.15, 0.05, 0],
      gain: { land: 3, bind: 5, accept: 8, climax: 18, watch: 1, taught: 4, combo: 12 },
      resist: 2,
      watchRange: 4,
      max: 200
    },
    absorbPerStage: 300,        // 桃髪サキュバス：奪ったMPの累計がこの値ごとに1段（最大 memory.max）
    absorbMul: 0.1,
    gazeMax: 3,                 // むちむち小悪魔：視線ロックがこの値で動けなくなる（その隙にヒップアタック。rework.curvy）
    princessEverySec: 3,        // 青髪プリンセス：拘束がこの秒数続くごとに吸収 +12%（拘束ごとに戻る）
    princessMul: 0.12,
    princessMax: 5,
    pressureEverySec: 4,        // 黒衣のシスター：この秒数ごとに重圧が1段（拘束ごとに戻る）
    pressureDrainMul: 0.1,
    pressureEscapeMul: 0.08,
    pressureMax: 4,
    backBindExpMul: 2.0,        // 白銀バニー：背面から拘束すると、経験値も直接吸う
    faceAwayCut: 0.15,          // 強引な桃髪メイド：顔を逸らした回数ごとに、逸らす（回避）上乗せが減る
    sweetDeal: { mp: 0.35, hp: 0.2, resistDrop: 1, grow: 80 },
    giveMpGrow: 1.0             // 自分から差し出した MP のぶん、その子が経験値を得る倍率
  },
  // 追加18体の、敵ごとの記憶（enemyMemory.js）と専用の仕組み
  memory: {
    max: 5,
    yandereEscapeMul: 0.1,      // ヤンデレちゃん：逃げた回数ごとの、その子の拘束の脱出必要数
    jiangshiLearnMul: 0.12,     // キョンシーちゃん：覚えた逃げ方ごとの脱出必要数
    kamoDrainMul: 1.25,
    giveUpSurrender: 0.08,      // 無表情サキュバス：諦めた回数ごとの、拘束開始時の「身を任せ」
    giveUpCap: 0.4,
    acceptGrowExp: 60,          // 自分から受け入れたとき、その子が得る経験値（ご褒美の罠・過保護の罠など）
    maidChorusMul: 1.35,        // メイドが2人以上で拘束すると、声をそろえて吸い上げる
    maidCallRange: 30
  },
  // ずるっこ悪魔ちゃんの罠：仕掛ける範囲・消えるまでのターン数・踏んだときの蓄積
  traps: { radius: 2, lifeTurns: 15, condGain: 1.5, max: 8 },
  // カウントダウンの中断（「集中して中断する」を選んだとき）
  interrupt: { base: 0.6, perLevel: 0.02, min: 0.2, max: 0.9 },
  // 技の進化（v5）。進化した技の威力と、蓄積デバフの増え方
  skillEvolution: { powerMul: 1.3, condMul: 1.5 },
  // 主人公の蓄積デバフ（v4）。値はすべて仮
  conditioning: {
    max: 8,
    warnAt: 3,
    onsetAt: 5,
    dangerAt: 7,
    decayEveryTurns: 8,       // 発生源の敵が近くにいないと、このターン数ごとに1減る
    floorCarry: 0,            // 次の階へ持ち越す割合（0：階が変わると、ゲージは永続段階の下限まで戻る）
    permanentOnsets: 2,       // 別の機会での発症がこの回数で、永続段階が1つ進む（付きやすく）
    defeatOnsets: 2,          // 負けたとき、負かした子の蓄積デバフに刻まれる発症の回数（これだけで永続段階が進む）
    bystanderOnsets: 1,       // 負けたとき、その場にいたほかの子の蓄積デバフに刻まれる発症の回数
    climaxOnset: true,        // 絶頂させられると、拘束役の蓄積デバフに発症が1回刻まれる（その階で1回）
    maxStage: 5,              // V は最終段階（その子ならではの名前と、虜の刻印の効果）
    stageGainMul: 0.2,        // 永続段階1つごとの、ゲージの増え方の上乗せ
    stageFloor: 1,            // 永続段階1つごとの、ゲージの下限
    recoveryNeed: [4, 6, 8, 10, 14],  // 段階 I〜V を1つ下げるのに必要な対抗行動の回数
    // 永続段階 V（虜の刻印）：その子が見えている間、毎ターン MP がその子へ流れ込み（その子が育つ）、見せつけが来やすい
    stage5: { mpLeakRate: 0.03, showOffMul: 2.0 },
    nearRange: 4,
    bindHitGain: 1.5,         // 拘束攻撃を受けるたびに、その子専用の蓄積デバフが増える量
    bindGainPerSec: 0.2,      // 拘束で吸われている間、その子専用の蓄積デバフが1秒ごとに増える量
    climaxGainMul: 4,         // 絶頂中（1秒ごと）は、その子専用の蓄積デバフがこの倍率で多めに溜まる（元 2）
    climaxStartGain: 2.5      // 絶頂した瞬間、拘束役それぞれの専用の蓄積デバフがこれだけ溜まる
  },
  // 力比べ（ピンク髪きつねちゃん）
  contest: { base: 0.55, perLevel: 0.02, offBalancePenalty: 0.15, perGauge: 0.03, min: 0.15, max: 0.85 },
  // 同じチャームポイントで重ねて拘束されているとき、ほかの部位の子の吸う量にも、その強化のこれだけが乗る
  charmTierOthers: { drainShare: 0.6 },
  debuffPanel: {
    // アイコン（右上の永続デバフ・右下の状態アイコン、どちらも同じ大きさ・同じ幅）
    iconSize: 28,
    iconGap: 3,
    perRow: 10,           // 1 行の数（多ければ、永続デバフは下へ・状態アイコンは上へ行を足す）
    columns: 3,           // （拠点などの一覧用）
    chipW: 150,
    chipH: 24,
    gap: 4,
    rowGap: 5,            // 行の間（詰めて表示する）
    maxRows: Infinity,    // 出す数の上限は無し（入りきらないときは縮めて全部出す）
    maxHeightRatio: 0.32, // 画面の高さのこの割合までに収める（多いときは、行を縦に重ねて全部出す）
    minRowStep: 15,       // 重ねるときの、行の間隔の下限（名前が読めるくらい）
    majorFrom: 0.55
  },
  weapons: {
    // ステージに入る前に 1 本選ぶ（冒険の中では持ち替えない）。剣のほかは、雪辱ポイントで開放する（data/weapons.js）
    //   attack：1 回の攻撃力（rollMin〜100% で入る）。敵の HP は enemy.hpBase（100）×階の増え幅
    //   comboRate：攻撃が当たったとき、もう一度自分のターンになる確率（チャームポイントに触れてしまったら止まる。拳は止まらない）
    sword: { name: '剣', attack: 35, comboRate: 0.10, chainMul: 0.15 },                  // 正面と斜め前の 3 マス。連撃が続くほど、一撃ごとに +chainMul
    fist: { name: '拳', attack: 55, comboRate: 0.50 },                // 正面の 1 マス。触れてしまうとダメージは無いが、連撃は止まらない（さわり率は touch・data/touchTiers.js）
    spear: { name: '槍', attack: 33, comboRate: 0.08, farMul: 1.2, pushChance: 0.5 },    // 前 3 マス ＋ 正面 2 マス先。2 マス先は ×farMul、pushChance で 1 マス押し返す
    bow: { name: '弓', attack: 30, comboRate: 0.12, range: 6, nearMul: 0.6, farFrom: 3, farMul: 1.2 },   // 向いている方向の直線、いちばん手前の 1 体。隣は ×nearMul、farFrom マス以上は ×farMul
    staff: { name: '杖', attack: 30, comboRate: 0.05, range: 4, splashMul: 0.5, mpCost: 0.015 },        // 向いている方向の直線、最初の 1 体で弾け、まわりにも ×splashMul。1 発ごとに最大MPの mpCost を使う。触れない
    plusAttack: 4,       // 武器の +1 ごとに、攻撃力 +plusAttack（砥石で上がる）
    rollMin: 0.85        // 1 回のダメージは、攻撃力のこの割合〜100%
  },
  // 階に長くいると：warnTurn で「これ以上いると危ない」と知らせ、階段の場所が分かる（explore.revealStairsTurns）。
  //   それまで援軍は calmMul 倍の間隔（かなり抑える）。surgeTurn からは surgeMul 倍の間隔で、maxEnemies も +surgeMaxAdd
  //   bigTurn で、階段からエリートの大物が追ってくる（主人公の居場所を知っている）
  floorPressure: { warnTurn: 100, surgeTurn: 120, calmMul: 3, surgeMul: 0.3, surgeMaxAdd: 6, bigTurn: 160, bigLevelAdd: 10 },
  // その階でいちばん経験値を吸った子は、階段を降りても匂いを追ってくる（delayTurns ターン後、来た階段から。レベル +levelAdd）。
  //   minDrain：これ以上吸っていないと追ってこない（呪い「見張られの首輪」なら必ず・早く）
  pursuer: { minDrain: 1, delayTurns: 14, collarDelay: 5, levelAdd: 4 },
  // 祭壇：ときどき部屋に置いてある。調べる（上に乗る）と、その階の全域が見える（代償は無し）
  altar: { chance: 0.4 },
  // 床の装身具（data/relics.js）：relicChance で 1 階に 1 つ。cursedChance で呪われている（着けるまで分からない。拠点の「呪いの目利き」で見抜けることがある）
  relics: { relicChance: 0.35, cursedChance: 0.55, appraisePerLevel: 0.3 },
  // 夢魔の夢：拠点に戻るたびに、勇者のレベルは startLevel に戻る。HP 0 か Lv1 で、夢の中で一生を過ごす（敗北）
  //   雪辱ポイントの「勇者の力の解放」1 段ごとに、levelPerUnlock 上がる
  heroDream: { startLevel: 1000, levelPerUnlock: 100 },
  // 床に落ちている物：お金（拾うと所持金）と、ときどき装備（調べると、すぐ装備するか選べる）
  pickups: {
    gold: { min: 3, max: 5, base: 8, perFloor: 4, spread: 0.5 },   // 1 つの山 = (base + perFloor×階) × (1 ± spread)
    equipChance: 0.4,          // 1 階に装備が 1 つ落ちている確率
    shares: { whetstone: 0.25, weapon: 0.35, armor: 0.4 },   // そのうち砥石（いまの武器 +1〜+2）・武器・防具の割合
    plusChance: [0.6, 0.3, 0.1], // 武器の +0 / +1 / +2
    goldPerRp: 5               // 冒険が終わったら、余ったお金 goldPerRp G ごとに雪辱ポイント 1
  },
  damage: { minRate: 0.08, maxRate: 0.34 },
  resist: { floor: -999, floorMin: -60, escapeFloor: -80 },    // floor：耐性の下限。escapeFloor：脱出のクリック数に効くのはここまで。floorMin は記憶の祭壇での緩和後
  escape: {
    baseClicks: 6,            // 拘束からの脱出に必要なクリック数（少なめ）
    debuffDamp: 0.35,         // デバフ・記憶などで増える分を、この割合に弱める（1 で元どおり）
    uniteCoef: [1.0, 1.6, 2.2, 2.8, 3.4],
    backCoef: 1.25,
    minClicks: 4,
    maxClicks: 14,
    clicksPerSec: 5
  },
  bound: {
    // 抜け出した直後：脱出の連打（クリック・Enter）が、移動に化けないよう捨てる。連打が止まって idleSec たつまで（最初は少なくとも sec）
    releaseGuard: { sec: 0.6, idleSec: 0.35 },
    // 壁際の拘束：上下左右のうち壁に面している方向ごとに、吸う量 +perSide（囲める子が少ないぶん。抜け出しのクリック数は変えない）
    wall: { perSide: 0.4, maxMul: 2.4 },
    tickSec: 2,               // 拘束中の1ターン（状態異常・バフの経過）
    moveSec: 0.5,             // 拘束中、まわりの敵が動く間隔（拘束に加わりやすくする）
    pulseSec: 1.2,            // ドレインパルスの基本間隔（拘束役ごとのリズムは bindPatterns.js）
    escalatePerSec: 0.05,     // 拘束が長引くほど、吸われる量が増えていく（1秒ごと +5%）
    escalateMax: 3.0,         // 最大でこの倍率まで（絶頂中も続く）
    joinSkillChance: 0.6,     // 追加で拘束に加わる子が、その子の拘束技として使ってくる確率
    joinSightMargin: 3,       // 拘束中に寄ってくるのは、見えている範囲から このマス数 以内にいる敵だけ
    joinSkillMul: 1.5,        // そのときの、最初の吸い上げの大きさ
    firstPulseDelaySec: 0.6,  // 拘束成立から最初のパルスまで
    pulseStaggerSec: 0.35,    // 拘束役ごとにパルスをずらす間隔
    mpPerSec: 5.6,   // 拘束中は少し控えめ（元 7）
    expBase: 200,
    absorbCap: 3.0,
    backAbsorb: 1.6,          // 背後から拘束されると、吸われる量が多い
    backSurrenderGain: 0.10,
    maxBinders: 5,
    escapeRecoverMp: 8,
    idleSurrenderSec: 2,
    uniteChance: 0.35,
    unitePushback: 0.25,
    surrenderPerIdleSec: 0.05,
    expShareRate: 1.0,
    expDrainPerSec: 0.016,   // 拘束中は少し控えめ（元 0.02）   // 毎秒、経験値の基礎値（battle.expDrainBase）のこの割合を失う（各種倍率が掛かる）
    expDrainMinLevel: 1     // ラン中のレベルの下限（仮置き）
  },
  climax: {
    // 旧設計との互換用。新コントローラの導入後も使用箇所確認までは維持する。
    lowMpRate: 0.2,
    lowMpRateHighErosion: 0.3,
    highErosionThreshold: 50,
    drainSec: 5,
    chargeSec: 1.2,
    drainMul: 1.5,
    hpDamageRate: 0.03,
    afterglowSec: 3,
    noAttackSec: 2.5,
    fallHabitGain: 1,
    maxSec: 15,
    extendPerClimaxSec: 2,
    afterglowTurns: 10,
    afterglowMinTurns: 3,
    afterglowReducePerClimax: 1,
    afterglowDrainRate: 0.1,     // 余韻中に吸われる MP の倍率（技も、見とれ・匂い・漏れなども。combat.afterglowCut）
    // 連続絶頂：解放されてから chainTurns ターン以内にまた絶頂すると、連続絶頂 ×N（豪華な演出）
    //   ボーナス：その絶頂で吸われる量 ×(1 + chainDrainPer×(N−1))（上限 chainDrainCap）・拘束していた子のレベル +chainLevelPer×(N−1)
    chainTurns: 12, chainDrainPer: 0.35, chainDrainCap: 3, chainLevelPer: 3,
    afterglowPerFall: 1,          // 堕ち度 1 段ごとに、余韻のターン数 -1（最低 afterglowFallMin）
    afterglowFallMin: 1,
    drainMultStart: 5.5,      // 絶頂中のドレイン倍率（強め。拘束中の毎秒ドレインが 0.8 倍になった分も込み）
    drainMultEnd: 11,
    tickSec: 1,
    startHpLossRate: 0.12,    // 絶頂の始まりに減る HP（最大HP比。緩やかに）
    extendPerBinderSec: 5,
    extendMaxPerClimaxSec: 5,
    extraBinderDrainMult: 0.5,
    // 絶頂の瞬間の、まとめての吸い上げ（経験値の基礎値 battle.expDrainBase に対する割合）
    startDrain: { expRate: 0.9, perBinder: 0.35, perCount: 0.15, countCap: 1.0, shareMul: 1.2 }
  },
  // 敵どうしの絆（チャームポイントのこすり合わせ）。時間はリアルタイムの秒
  pairBond: {
    // こすり合わせの表示にカーソルを合わせ続けると、拡大して見とれる（pairBondView・pairBond.gazeTick）
    gaze: {
      addSec: 10,             // はじめて見とれたとき、こすり合わせが +10 秒長くなる（そのぶん長く見せつけられる）
      mpPerSec: 0.015,        // 見とれている間、最大MPのこれだけが毎秒抜けて、二人へ（穏やかに）
      expPerSec: 0.08,        // 見とれている間、経験値も抜ける（経験値の基礎値 battle.expDrainBase の割合）
      speedBonus: 0,          // こすり合わせの進み方（長くなるので、速めない）
      drainMul: 1.5,          // 見せつけの吸収 +150%
      condPerSec: 1.2,        // 二人の蓄積デバフ
      powerPerSec: 0.02,      // 見とれているほど、完遂したときの二人の強化が大きくなる（1秒ごと +2%）
      // 見とれている隙に、ほかの子どうしが寄っていって、こすり合わせを始める
      lureFirstSec: 1.5,      // 見とれてから、最初に動き出すまで
      lureEverySec: 1.2,      // 1歩ずつ寄る間隔
      lureRetrySec: 1.0,      // 誰も動けなかったとき、また探すまで
      lureMinK: 0.5,          // これくらい深く見とれていると
      lureDist: 6,            // この距離までの二人が寄っていく
      lureMaxActive: 3,       // 見とれている間は、こすり合わせがここまで同時に起きる
      densityPerSec: 8,       // 見とれている間、経験値が濃くなる（1秒ごと。MP に関係なく）
      densityPerPulse: 12,    // こすり合わせの「ぐっ」のたびに、見とれている深さぶん濃くなる
      // 見とれて延びた秒数（ふつうの長さを超えたぶん）は「見せつけの延長」：beatSec ごとに、二人がぐんぐん強くなる
      overtime: { beatSec: 2, levelPerBeat: 6, hpMulPerBeat: 1.12, powerPerBeat: 0.12, maxBeats: 8 }
    },
    view: { scale: 1.9, artAlpha: 0.72, zoomStartSec: 0.5, zoomFullSec: 1.6, zoomMax: 2.8, gazeStartSec: 1.0 },   // 表示の大きさ・絵の透け具合・見とれるまで
    durationSec: 20,          // 絆が結ばれるまで（上限 20 秒）
    stages: [7, 14],         // 能力上昇 → 負け癖の共有・部位の技の強化
    startChance: 0.3,         // 主人公の1ターンごと、隣り合った二人が始める確率（見えている二人だけ）
    bindStartChance: 0.16,    // 拘束中（1秒あたり）
    sameSpeciesMul: 3.0,      // 同じ子どうし（同じ種族）は、とても始めやすい
    relatedMul: 1.3,          // 関連のある二人（enemyGroups.js）は少し始めやすい
    sameAttrMul: 1.15,        // 違う子でも、同じ部位どうしなら少し始めやすい
    otherMul: 0.6,            // それ以外の組み合わせは、少し起こりにくい
    hiddenStopSec: 4,         // 見えない間は止まり、この秒数見えないと終わる
    watchCondGain: 0.5,       // 見せつけられている間、二人の蓄積デバフが1回ごと（4秒ごと）に増える量
    watchStatusChance: 0.25,  // 段階1以降、目移り（目が離せない）になる確率
    maxActive: 2,
    crowdRef: 5,              // 敵がこの数より多いと、こすり合わせが起こりにくくなる（人数の比の crowdPow 乗）
    crowdPow: 2,
    startCooldownSec: 12,     // ひと組が始まったら、この秒数は新しい組が始まらない（大広間の宴は除く）
    backgroundStartScale: 0.2,
    maxMembers: 4,            // こすり合わせに加われるのは、4人まで（隣にいる子が加わってくる）
    joinChance: 0.35,         // 1回（主人公の1ターン／裏では1秒ごと）に、隣の子が加わってくる確率
    joinSameAttrMul: 2.0,     // 同じチャームポイントの子は、加わりやすい
    memberDrainPer: 0.35,     // 1人増えるごとに、見ているだけで吸われる量 +35%
    memberSpeedPer: 0.15,     // 1人増えるごとに、絆の進む速さ +15%
    sameAttrBonus: 0.3,       // 同じチャームポイントどうし：部位の効果が、同じ部位の人数ぶん強くなる（2人で +30%、4人で +90%）   // 主人公のターンを待たずに、1秒ごとに裏で始まる確率の倍率
    range: 12,                // 主人公からこの距離までの敵だけ（見せるため）
    pulseSec: 4,              // 4 秒ごとに、ぐっと深まる（音・声・見せつけ）
    levelGain: 4,
    powerMul: 1.4,
    skillMul: 1.8,
    completePowerMul: 2.0,   // 完遂した二人の強さ（拘束で吸う量など）
    completeHeal: 0.4,        // 完遂したとき、組のみんなの HP がこれだけ回復（最大HP比。少なめ）
    completeLevelGain: 6,     // 完遂したとき、組のみんなのレベル
    completeFeverTurns: 12,   // 完遂したあと、この敵ターンのあいだ、二人の吸う量がさらに上がる（余韻の高揚）
    completeFeverMul: 1.35,
    twinMul: 1.5,             // 同じ子どうしは、能力上昇・見せつけの吸収がこの倍率で強い
    twinSpeedMul: 1.25,       // 同じ子どうしは、早く絆が結ばれる
    // 見せつけの吸収：見えている間、4 秒ごとに見ているだけで吸われる（二人へ流れ込む）
    watchMpRate: 0.025,
    watchExpRate: 0.05,
    heatRange: 4,             // 熱の伝染：このマス以内の敵も火照って、主人公のもとへ寄ってくる
    twinResonancePerBond: 0.05, // 双子の共鳴：同じ子どうしで絆を結ぶたび、その種族の吸収 +5%（永続・最大5回）
    twinResonanceMax: 5,
    familiarSpeedPerBond: 0.25,   // 前に絆を結んだ二人は早い
    familiarSpeedCap: 1.0,
    weakShareChance: 0.6,     // 4 秒ごとの押し付けで、主人公の弱点を教え合う確率
    weakShareMax: 5,          // 部位ごとに覚えられる段数
    weakShareMul: 0.08,       // 教え合った弱点の部位を責める技が、1段ごとにこれだけ強くなる
    // こすり合わせる部位ごとの効果（同じ部位どうしは満額、違う部位どうしは両方を半分ずつ）
    //   mp/exp 見ているだけで吸われる量  cond 蓄積デバフ  speed 絆の進む速さ  heat 熱が伝わる範囲（マス）
    //   levelGain 能力上昇のレベル  weakChance/weakSteps 弱点を教え合う確率・1回で覚える段  watch 目が離せなくなる確率  unite 完遂後の連携の強さ
    attrEffects: {
      mouth: { exp: 1.6, cond: 1.4, label: 'キス：見ているだけで経験値を吸われる・蓄積デバフが溜まる', short: 'キス：経験値吸収・デバフ↑' },
      bust: { mp: 1.7, watch: 2.0, label: '胸：見ているだけで MP を吸われる・目が離せなくなる', short: '胸：MP吸収・目が離せない' },
      hip: { heat: 2, levelGain: 1.5, label: 'お尻：まわりの子まで火照る・能力上昇が大きい', short: 'お尻：火照り・能力↑' },
      foot: { speed: 1.35, unite: 1.2, label: '脚：絆が早く結ばれる・連携が強くなる', short: '脚：絆が早い・連携↑' },
      hand: { weakChance: 1.5, weakSteps: 2, cond: 1.2, label: '恋人つなぎ：弱点を深く教え合う', short: '恋人つなぎ：弱点を教え合う' }
    }
  },
  // ユナイト攻撃（絆を結んだ二人の連携）
  // 特別な階（data/floorThemes.js・battle/combatFloor.js）。chanceByFloor：何階目に、どれくらいの確率でなるか。weights：種類の出やすさ
  floorThemes: {
    enabled: true,
    chanceByFloor: [0.25, 0.45, 0.5],
    weights: { maidManor: 1, bunnyCasino: 1, comboTrial: 1, edgeCorridor: 1, darkness: 1, attrFloor: 1, bigHall: 1, lureFloor: 1, backCorridor: 1, dojo: 1 },
    themes: {
      maidManor: { comboMul: 2.5, chiefLevel: 6, chiefHpMul: 1.8, dungeon: { enemiesPerFloor: { min: 5, max: 7, perFloor: 1 }, packSize: { min: 2, max: 3 } } },
      bunnyCasino: {
        specialTiles: { kind: 'roulette', count: 9 }, rpJackpot: 25, rpSmall: 8, densityMin: 40, densityPct: 0.5, healMp: 0.3,
        outcomes: [{ id: 'jackpot', w: 0.12 }, { id: 'small', w: 0.25 }, { id: 'density', w: 0.2 }, { id: 'heal', w: 0.15 }, { id: 'rush', w: 0.16 }, { id: 'charm', w: 0.12 }]
      },
      comboTrial: { comboMul: 3, codexRp: 15, dungeon: { packSize: { min: 2, max: 2 }, enemiesPerFloor: { min: 4, max: 6, perFloor: 2 } } },
      edgeCorridor: { edgeSecMul: 2, exitEdgeHabit: 1 },
      darkness: { fovRadius: 3, smellBase: 3, smellPerDensity: 0.012, smellMax: 14 },
      attrFloor: { resistDrop: 30, exitRecover: 4 },
      bigHall: { layout: 'hall', hallW: 40, hallH: 26, rubMul: 3, rubMaxActiveAdd: 2, dungeon: { enemiesPerFloor: { min: 7, max: 9, perFloor: 1 }, packSize: { min: 2, max: 3 }, enemyMinDistance: 6 } },
      lureFloor: { specialTiles: { kind: 'lureMark', count: 10 }, rpPerMark: 6, rushRange: 8 },
      backCorridor: {
        layout: 'corridor', backMul: 2, backPowerMul: 1.2, followChance: 0.25,   // followChance：後ろからついてくる子の割合
        dungeon: { rooms: { min: 9, max: 12, attempts: 160, minSize: 3, maxSize: 5 }, halls: { min: 0, max: 0, minW: 13, maxW: 17, minH: 9, maxH: 12 }, corridorWidth: { min: 1, max: 2 }, extraCorridorRate: 0.2 }
      },
      dojo: { seniorLevel: 6, teachEveryTurns: 3, teachLevel: 1, teachRange: 2, teachRacePts: 2, dungeon: { packSize: { min: 2, max: 2 } } }
    }
  },
  // 組み合わせ技（battle/combatCombo.js・data/comboSkills.js）：ユナイト攻撃の代わり。必殺技と同じくらいの演出と効果
  //   連撃：一撃ごとに MP（mpDrainBase × mpRate ÷ 回数）と経験値（expRate ÷ 回数）を吸い、必殺技と同じく経験値を濃くする（×densityMul）
  //   種類の強さ：固有 uniqueMul・まとまり groupMul・汎用 genericMul
  //   連携拘束：chantEverySec ごとに「せーの♡」で二人そろって吸う（chantMpRate・chantExpRate）。濃さ +chantDensity（焦らしの間は ×chantEdgeDensityMul で、吸わない）
  // 連携行動の段取り（battle/combatDuo.js・data/duoPlays.js）。成功させられると永続デバフが 1 段（最大 maxStage）
  //   その部位の子に吸われる量 +attrPer × 段（いちばん重いもの）／同じ段取りの連携は、さらに +samePer × 段
  duo: { maxStage: 5, attrPer: 0.06, samePer: 0.2 },
  combo: {
    stageSec: 6.5,
    firstHitSec: 1.4,
    spreadSec: 2.8,
    minHits: 6,
    joinHits: 4,
    joinSpreadSec: 1.4,
    bindDelaySec: 1.3,
    mpRate: 0.5,
    expRate: 0.8,
    densityMul: 1.5,
    condMul: 1.5,
    uniqueMul: 1.4,
    groupMul: 1.15,
    genericMul: 1.0,
    bindDrainMul: 1.25,
    chantFirstSec: 1.5,
    chantEverySec: 3.0,
    chantMpRate: 0.09,
    chantExpRate: 0.12,
    chantDensity: 14,
    chantEdgeDensityMul: 1.8,
    // 行動予告：組み合わせ技の印（自分から乗ると ×lureMul で食らい、その二人は組み合わせ技を出しやすくなる）
    intentChance: 0.18,
    intentMaxDist: 2,
    intentPartnerRange: 3,
    lureMul: 1.8,
    uniqueChance: 0.35       // 絆もまとまりも無い、固有の二人が連携する確率
  },
  unite: {
    chance: 0.45,
    partnerRange: 2,          // 相方が主人公からこの距離にいれば
    cooldownTurns: 6,
    mpRate: 0.22,
    expRate: 0.35,
    condGain: 1.2,
    bindDrainMul: 1.3,
    groupChance: 0.2,         // 絆が無くても、同じまとまりの仲間と連携する確率
    groupPowerMul: 0.8,       // 絆の無い連携は、少しだけ弱い
    // 種類ごとの倍率（mp / exp / cond / bindDrain / surrender / noBind / bindDelay）
    effects: {
      chorus: { mp: 1.3, bindDrain: 1.2 },
      rush: { mp: 1.1, surrender: 0.1 },
      whisper: { mp: 1.0, cond: 1.6 },
      doubleDrain: { mp: 1.2, exp: 2.2 },
      judgment: { mp: 1.6, bindDelay: 2.0 },
      command: { mp: 1.0, surrender: 0.3 },
      capture: { mp: 1.0, surrender: 0.25, bindDrain: 1.2 },
      lullaby: { mp: 1.1, surrender: 0.2 },
      gaze: { mp: 1.0, cond: 1.4 },
      kiss: { mp: 1.3 },
      pafu: { mp: 1.2, surrender: 0.15 },
      hipPress: { mp: 1.2 },
      legLock: { mp: 1.1, surrender: 0.15 },
      hand: { mp: 0.9, exp: 1.8 },
      sandwich: { mp: 1.2, bindDrain: 1.15 }
    }
  },
  // ---- お金・貢ぎ・装備・アイテム ----
  economy: {
    killGold: { base: 0, perLevel: 0 },     // 敵を倒しても、お金は落とさない（床に落ちているのを拾う）
    // 盗む技：所持金の割合と、アイテムを1つ盗む確率
    steal: {
      thiefSlip: { gold: 0.08 },
      backstabSteal: { gold: 0.25, item: 0.35 },
      heartThief: { gold: 0.2, item: 0.2 },
      heartjackMaster: { gold: 0.4, item: 0.5 },
      sneakyTaste: { gold: 0.15 },
      quickPickpocket: { gold: 0.15, item: 0.3 },   // 海賊メイド
      plunderHands: { gold: 0.25, item: 0.4 },
      sweepPickpocket: { gold: 0.15, item: 0.3 },   // 盗賊お姉さん
      secretLevelDrain: { gold: 0.1 }
    },
    gearWearPerPulse: 1,         // 拘束の吸収1回ごとに、その部位の装備が溶かされる量
    perfumeTurns: 20,
    perfumeExpMul: 1.5,
    manaVialRate: 0.4,
    incenseDrop: 3
  },
  // 背後からの攻撃：避けにくく、強く、体勢を崩される。演出も大きい
  backAttack: {
    powerMul: 1.6,          // 吸われる量（技の backBonus とは別に掛かる）
    evadeMul: 0.3,          // 特殊技を避ける確率がこの倍率に下がる
    condMul: 1.6,           // その子の蓄積デバフ
    offBalanceTurns: 1,     // 体勢崩し（回避が下がり、次の尻の拘束は背面から）
    comboBindChance: 0.5,   // 背後から当てた子が、次の行動で拘束してくる確率
    flashbackChance: 0.5,   // 背後からの技でフラッシュバックが出る確率
    bindSurrender: 0.25     // 背後から拘束されたとき、最初から身を任せてしまう度合い
  },
  // 拘束しているチャームポイントの種類の数（拘束役みんなのチャームポイントを合わせる）で、特別に強くなる。脱出の回数には影響しない
  // 同じチャームポイントで複数人に拘束される（例：胸の拘束技が二人）と、その部位に大きな強化とデバフ。
  // 口・胸・足のように部位がばらばらなら何も起きない。起こりにくいので強め。脱出の回数には影響しない
  charmTiers: [
    null,
    null,
    // 名前と部位ごとの効果は charmTiers.js / sameAttrEffects。吸われる量は四人でも最大 2 倍
    { level: 1, drainMul: 1.3, condMul: 1.3, soakTurns: 4 },
    { level: 2, drainMul: 1.6, condMul: 1.6, soakTurns: 6 },
    { level: 3, drainMul: 2.0, condMul: 2.0, soakTurns: 8 }
  ],
  // 重ね責めの、部位ごとの効果（level は 1〜3：二人・三人・四人）
  sameAttrEffects: {
    mouth: { touchDrainPerLevel: 0.5 },                                // 唇の封印：触れたときに吸われる量 +50% × level
    bust: { sinkPulses: 6, forcePressSec: 1.5 },                       // (sinkPulses - level) 回で、forcePressSec × level 秒、勝手に押し付ける
    hand: { ledTurnsPerLevel: 3 },                                     // 解放後、攻撃のたびにチャームポイントへ触れてしまうターン数
    hip: { expSqueezePerLevel: 0.35, stunPerLevel: 1 },                // MP の代わりに経験値を搾る割合・解放後に立てないターン数
    foot: { tamedTurnsPerLevel: 4, stumbleChancePerLevel: 0.15, stumbleExpRate: 0.06 }   // 解放後の躾け
  },
  // 同じチャームポイントで拘束されているとき、加わる子も同じ部位で拘束してきやすい
  sameAttrJoin: {
    chanceMul: 2.0,         // その部位の拘束技を持つ子は、加わりやすい
    switchChance: 0.7       // その部位をチャームポイントに持つ子は、その部位で拘束してくる確率
  },
  // なめた擦り付け：主人公をカモだと思っている子が、目の前でチャームポイントをこすり合わせ始める。
  // 攻撃すればすぐやめさせられるのに、見入っていると代償が重くなっていく
  mockRub: {
    chance: 0.3,            // 行動の代わりに始める確率（主人公をなめている子：カモ度が「見慣れ」以上・負け癖・負けたことがある・MP が減っている）
    maxDist: 3,             // 主人公からこのマス以内（目の前）
    callDist: 2,            // この距離の仲間なら、隣まで呼び寄せて始める
    defeatsToMock: 1,       // これだけ負けたことがあると、誰でもなめてくる
    drainMul: 1.8,          // 見ているだけで吸われる量の倍率
    stackPerPulse: 0.5,     // 4 秒ごとに、見入るほど +50%
    condGain: 0.8,          // 4 秒ごとに、二人の蓄積デバフ
    stingAt: 2              // この回数見入ると、「見入ってしまった」
  },
  // フラッシュバックが出た技は「クリティカル」：その技がぐっと強くなる
  critical: {
    powerMul: 1.7,          // 吸われる MP・経験値
    condMul: 1.6,           // その子の蓄積デバフ
    bindMul: 1.5,           // 拘束の始まりで出たとき：その拘束の吸収（絶頂中も）
    touchMul: 1.4,          // チャームポイントに触れたとき：代償
    showOffMul: 1.5         // 見せつけ：抜ける MP・蓄積デバフ
  },
  // フラッシュバックが出る場面（技）
  flashbackScenes: {
    acceptChance: 0.6,      // 誘惑を自分から受け入れたとき
    evolvedChance: 0.35,    // 進化した技を受けたとき
    specialChance: 0.12     // それ以外の特殊技でも、ときどき
  },
  // 敵がチャームポイントを見せつけてくる（フラッシュバックの演出）
  // 経験値を嗅ぐ（combatScent.js）
  // カモ度「いいカモ」の子（combatKamo.js）：見つけると、積極的にすり寄って搾り取りにくる
  kamo: {
    senseRange: 12,         // 見えていなくても、この歩数まで主人公の居場所が分かる
    rushFrom: 3,            // この距離より離れていると、1 ターンに 2 歩すり寄る
    bindMul: 1.6,           // 拘束（搾り取り）の選ばれやすさ
    drainMul: 1.2           // 吸う量
  },
  // 敵どうしの教え合い（combatTeach.js）
  teach: {
    loseWeight: 10,         // 先輩度：種族レベル ＋ 負け癖1段 × これ
    minGap: 5,              // 先輩度がこれだけ違うと、教える／追いつく
    catchUpPer: 0.06,       // 追いつき：種族レベルが、この階のいちばん高い子より 1 低いごとに、伸び +6%
    catchUpMax: 5,          // 最大 ×5
    loseCatchUpChance: 0,   // （使わない：負け癖は、手を出した子だけが上がる）
    gapKPer: 20,            // 教える効き目：差 20 ごとに +1 倍（最大 gapKMax）
    gapKMax: 3,
    // 拘束中
    bindFirstSec: 2.5,      // 拘束されてから、最初に教えるまで
    bindEverySec: 5,
    bindMaxPer: 3,          // 1回の拘束で教える回数
    bindPts: 10,            // 後輩の種族レベルの点数
    bindDrainUp: 0.2,       // 後輩の吸う量 +20%（1回ごと。差が大きいほど多い）
    bindDrainCap: 2.0,
    bindLoseChance: 0,      // （使わない：教え合いで負け癖は上がらない。先輩扱いはそのまま）
    // こすり合わせ中（4 秒ごとに深まるたび）
    rubChance: 0.6,
    rubPts: 8,
    rubLoseChance: 0
  },
  // 絶頂のあとのこすり合わせ（combatTeach.js）：拘束していた子たちが、二人ずつ組になって、吸った経験値を分け合う
  afterRub: {
    enabled: true,
    sec: 12,                // こすり合わせの長さ
    maxDist: 6,             // この距離までの子どうしで組む（隣り合うまで歩み寄る）
    firstShareSec: 1.6,     // 始まってから、最初に分け合うまで
    shares: 4,              // 分け合う回数（始まり ＋ 深まるたび）
    shareRate: 0.3,         // 1回に、相方が吸った分のこれだけをもらう
    minShare: 20,           // 吸った分が少なくても、これだけはあることにする
    racePts: 4              // 分け合うたびの、種族レベルの点数
  },
  // 誘いの印（combatLure.js）：必殺技・後ろを向いて♡。敵の目の前のマスに印を出し、自分から乗ると強く食らう
  lure: {
    enabled: true,
    maxDist: 4,             // この距離までの、見えている子
    finisherChance: 0.16,   // 必殺技を予告する確率（自分から食らいに行かれた回数で上がる）
    backChance: 0.14,       // 「後ろを向いて♡」とお願いしてくる確率（後ろから当てたい技があるとき）
    freqPerLure: 0.6,       // 自分から食らいに行かれた1回ごとに、その子の確率 +60%
    freqMax: 4,             // 最大 ×4
    finisherMul: 3.0,       // 自分から食らいに行った必殺技の威力（クリティカルに上乗せ）
    finisherCondGain: 2,    // その子の蓄積デバフ
    // 必殺技を自分から食らうと、最後の一撃で何かを吸い取られて、その子の力になる（どれか1つ・ときどき2つ）
    steal: {
      extraChance: 0.35,    // もう1つ吸い取られる確率
      rpRate: 0.25,         // 雪辱ポイント：持っている分のこれだけ（最低 rpMin）
      rpMin: 1,
      rpRacePts: 0.5,       //   吸った子の種族レベルの点数（1pt ごと）
      resist: 10,           // 耐性：その子の部位の耐性がこれだけ下がる（永続）。吸った子の永続能力が1段上がる
      levels: 50,           // レベル：これだけ下がる。吸った子は、その経験値を自分のものにする
      weights: { rp: 1, upgrade: 1, resist: 1.2, levels: 1.2 }
    },
    backMul: 2.5,           // お願いされて自分から背中を向けたときの、その技の威力（背後からの強さに上乗せ）
    backCondGain: 1.5,      // その子の蓄積デバフ
    racePts: 6
  },
  // 経験値の濃さ（上限なし）：MP が少ないときに敵の技を受けると、経験値が濃くなっていく。
  //   濃さは絶頂のときにだけ使われる（ふだんのドレインには掛からない）。絶頂した瞬間の濃さを「溜め」にして、
  //   絶頂の間のドレインは、すべてその瞬間の倍率で吸われる。吸われるたびに溜めの climaxPulseUse ずつ濃さが減り、
  //   最後のドレインで残りの濃さを 0 にして、残っていた分 × finalPerDensity の特大のドレイン（暴発では起きない）。
  //   子によって味の好みが違う（data/expTaste.js）
  expDensity: {
    mpAt: 0.3,              // MP がこの割合以下のときに技を受けると、濃くなる
    hitGain: 18,            // 技1回で濃くなる量（多段の技は、段に分けて）
    highMpAt: 0.5,          // MP がこの割合以上なら、濃くなる量 ×highMpMul（どこから濃くなっても）
    highMpMul: 0.15,
    // 必殺技（自分から食らいに行った技・上位技・最上位技）：MP がいくつでも濃くなり、量は ×finisherMul
    finisherMul: 3,
    finisherMpAt: 1,
    lowMpBonus: 1.0,        // MP が少ないほど、さらに濃くなる（MP 0 で +100%）
    // 濃くなりやすい技（技の定義の densify が優先）
    kissMul: 2.5,           // キス
    pafuMul: 2.5,           // ぱふぱふ・抱擁
    blowKissMul: 3.5,       // 投げキッス
    rangedMul: 3.0,         // 遠くから届く技
    breathMul: 1.8,         // 甘い吐息
    specialMul: 1.3,        // そのほかの特殊技
    edgePerSec: 5,          // 焦らし（寸止め）の間も、1秒ごとに濃くなる（人数が多いほど速い）
    // 焦らしの技（予告に「焦らし」と出た技・寸止めの子の溜めている間の技）：果てさせず、ぎりぎりまで吸って、しっかり濃くする
    edgeKeepRate: 0.1,      // MP は最大の 1 割を残して止める（前は「とどめの線」= 3〜5 割で止まっていた）
    edgeHitMul: 2.5,        // 焦らしの技で濃くなる量の倍率（MP がいくつでも濃くなる。MP が多いときの減り方も無し）
    expPer: 0.01,           // 絶頂で吸われる経験値 ×(1 + 濃さ × expPer)（濃さ 100 で ×2）
    decayAboveMul: 20,      // 倍率がこれを超えた分は、時間とともに減衰していく（濃さ 1900 = ×20）
    decayPerSec: 0.06,      // 超えた分の、毎秒これだけの割合が抜ける（約 11 秒で半分）
    finalCumGapSec: 0.55,   // 最後のドレインの、2 回の射精音の間
    climaxPulseUse: 0.05,   // 絶頂中、吸われるたびに減る濃さ（絶頂した瞬間の濃さに対する割合）
    finalLeadSec: 1,        // 最後のドレイン：絶頂の残りがこの秒数になったら始める（絶頂の時間は止めて待つ）
    finalChargeSec: 2.6,    // 溜めの長さ（その子の台詞・鼓動・チャームポイントへ集まる光）
    finalSqueezes: 4,       // そのあと、チャームポイントで絞る回数（最後の 1 回で、残りの濃さを特大で吸う）
    finalSqueezeGapSec: 0.6,
    finalAfterSec: 1.2,     // 出し切ったあと、絶頂を終えるまで
    finalPerDensity: 0.5,
    finalReserve: 0.4,      // 絶頂中の吸い上げでは、絶頂した瞬間の濃さのこれだけは使わずに残す（最後のドレインの分）
    finalMinDensity: 40,    // 最後のドレインは、濃さがこれより薄くても、これだけの濃さとして吸う（濃さ 0 でも起きる）   // 最後のドレイン：残っていた濃さ 1 あたり、経験値の基礎値のこれだけ（さらに、絶頂した瞬間の倍率が掛かる）
    floorKeep: 0.4,         // 階段を降りると、頭が少し冷えて濃さがこれだけ残る（階が多くても、濃さが際限なく溜まらないように）
    layer: 100,             // ゲージ1本ぶん（それを超えると、色が深くなって2本目に入る）
    popupMin: 3,            // これ以上濃くなったときだけ、主人公の上に出す
    // 濃くする専門の子：MP がいくつでも技で濃くする（mpAt）。技で濃くする量 ×hitMul・焦らしの間に濃くする速さ ×edgeMul
    specialists: {
      cosplayer: { mpAt: 1, hitMul: 2.5, edgeMul: 2.5 },
      // 焦らしの名人（鞭と爪の魔族）：焦らしの間に濃くする速さ ×edgeMul・焦らす時間 ×edgeSecMul（いっしょに拘束していれば、ほかの子の焦らしも長くなる）
      whipDemoness: { edgeMul: 2.2, edgeSecMul: 1.8 }
    },
    // 味の好み（焦らし方と、濃さのおいしさ）
    tastes: {
      // holdUntil：この濃さに届くまでは、MP が少なくても果てさせずに焦らす（holdChance で。0 なら焦らさない）
      rich: { holdUntil: 160, holdChance: 0.55, edgeSecMul: 1.8, edgeAtAdd: 0.03, condenseMul: 1.5, edgeMpMul: 1.0, teaseBindMul: 0.4, showOffMul: 1.0, likePer: 0.004 },
      fresh: { holdUntil: 0, holdChance: 0, edgeSecMul: 0.35, edgeAtAdd: -0.04, condenseMul: 0.6, edgeMpMul: 1.6, teaseBindMul: 3.0, showOffMul: 0.6, lightBonus: 0.4, lightUntil: 60 },
      aged: { holdUntil: 120, holdChance: 0.5, edgeSecMul: 1.5, edgeAtAdd: 0.02, condenseMul: 1.2, edgeMpMul: 0.5, teaseBindMul: 0.7, showOffMul: 1.0, likePer: 0.002, perBinderMul: 2.0 },
      sweet: { holdUntil: 90, holdChance: 0.4, edgeSecMul: 1.1, edgeAtAdd: 0, condenseMul: 1.0, edgeMpMul: 1.0, teaseBindMul: 0.8, showOffMul: 1.8, sweetBonus: 0.5, sweetCenter: 100, sweetWidth: 90 }
    }
  },
  scent: {
    mpWeight: 1.0,          // 気配の強さ：MP が減るほど（絶頂が近いほど）。経験値の量には左右されない
    edgeBonus: 0.3,         // 焦らされている間は、気配がいっそう強い
    minScent: 0.3,          // これより弱い気配は、届かない（MP が 7 割を切ると届き始める）
    baseRange: 4,           // 気配が届く距離（歩数）＝ baseRange + rangePerScent × 気配
    rangePerScent: 10,
    // 拘束されていないとき
    teaseAt: 0.5,           // MP がこの割合を切ると、感じ取った子は焦らす（すぐには捕まえず、見せつけや技で MP を削る）
    teaseBindMul: 0.35,     // 焦らすあいだの、拘束の選ばれやすさ
    teaseSpecialMul: 1.6,   // 焦らすあいだの、特殊技の選ばれやすさ
    teaseAttackMul: 0.6,
    teaseShowOffMul: 1.8,   // 焦らすあいだの、見せつけの起こりやすさ
    packAt: 0.2,            // MP がこの割合を切ると、目配せをして集まり、捕まえにくる
    packBindMul: 3.0,       // 集まったときの、拘束の選ばれやすさ
    packJoinRange: 3,       // 誰かが捕まえた瞬間に、そろって加わる距離
    fieldMinRange: 6,       // この距離までの子は、いつでも気配を感じ取る
    // 焦らし：拘束中に MP がこの割合を切ると、敵は経験値を凝縮させるために寸止めする
    forceEdge: true,        // 拘束されたら、絶頂の前に必ず焦らしを挟む（MP 0 で捕まっても、すぐには絶頂しない）
    edgeAt: 0.1,
    edgeAtMax: 0.14,        // 好み・焦らさせ癖で早まっても、ここまで
    edgeSec: 4.5,           // 焦らす秒数（拘束役が1人増えるごとに +edgeSecPerBinder）
    edgeSecPerBinder: 1.0,
    edgeMpMul: 0.18,        // 焦らし役の吸う MP（寸止め。MP は 1 より下がらない）
    edgeExpMul: 0.3,        // 焦らし役の吸う経験値（溜めておくので控えめ）
    roleSec: 1.8,           // 焦らし役を交代する間隔（連携）
    lineEverySec: 1.6,
    condensePerSec: 0.12,   // 凝縮：1秒ごとに、搾り取りで吸われる量 +12%（人数が多いほど速い）
    condensePerBinder: 0.3,
    condenseMax: 1.5,       // 凝縮の上限（×2.5）
    cueMpMul: 4.0           // 合図のあと、全員そろって吸う MP の倍率（一気に絶頂させる）
  },
  // 絶頂の搾り取り（combatSqueeze.js）。MP が尽きると、拘束している子たちが感じ取って吸うのを止め、
  // ためのあと全員が技を繰り出す。最初の一撃で絶頂し、絶頂の間も技を重ねてくる
  squeeze: {
    enabled: true,
    senseSec: 1.5,          // 吸うのを止めて、ためる秒数
    strikeGapSec: 0.45,     // 拘束役が順に技を繰り出す間隔
    firstRate: 1.2,         // 最初の一撃（絶頂の瞬間）で吸われる量（経験値の基礎値 battle.expDrainBase の倍率）
    strikeRate: 0.7,        // 続く一撃
    duringEverySec: 1.4,    // 絶頂の間、技を重ねてくる間隔
    duringRate: 0.45,       // 絶頂の間の一撃（絶頂の倍率が上がるほど増える）
    shareMul: 1.0,          // 吸った経験値のうち、その子の経験値になる割合
    levelDownSeCdSec: 1.0   // 絶頂中にレベルが下がったときの音（射精音）を、続けて鳴らさない間隔
  },
  // 強さの設定（settings.tuning）の選択肢
  tuning: {
    drainMuls: [0.5, 0.75, 1.0, 1.5, 2.0, 3.0],        // 吸われる経験値の倍率
    showFreqs: { low: 0.5, normal: 1.0, high: 1.6 },   // 見せつけ・なめた擦り付けの起こりやすさ、1ターンの大きな演出の数
    bindLens: [0.6, 0.8, 1.0, 1.3, 1.6, 2.0]           // 拘束の長さ（MP が吸われる速さを割る）
  },
  // 堕ちるほど得るもの（fallBlessings.js）。堕ち度の段階 0〜5
  fall: {
    // 堕ち度（data/corruption.js）：ダンジョンに入るたびに 0、絶頂するたびに +1（上限 5）。段ごとに：
    //   drainPerLevel：吸われる量（経験値・MP）+ / capPerLevel：一度に吸われる上限（段数）+
    //   climaxHp：絶頂で減る HP（最大HP比。堕ち度 0〜5）。どの段でも、絶頂で HP は 1 より下がらない（堕ち度で負けにはならない）
    //   HP が 0 になって負けるのは、メニューの「あきらめる」で身を任せたときの絶頂だけ
    drainPerLevel: 0.3,
    mpPerLevel: 0.15,
    capPerLevel: 0.4,
    climaxHp: [0.1, 0.15, 0.2, 0.25, 0.3, 0.35],   // 10% から 5% ずつ増える（堕ち度 5 は 35%）
    rpPerLevel: 0.15,       // 雪辱ポイント：段階ごとに +15%（堕落で +75%）
    breathMpRate: 0.05,     // 甘い呼吸：誘いに乗ると、最大MPのこれだけ戻る
    meltHpMul: 0.85,        // とろけ肌：絶頂で減る HP
    joyGoldPerExp: 0.08,    // 溺れる悦び：吸われた経験値 1 あたりの所持金
    nectarExpMul: 0.8       // 虜の甘露：経験値払いの必要量
  },
  // 行動予告（敵の頭上に、次の行動を出す）
  intent: {
    maxDist: 7,             // この距離までの、見えている敵だけ
    hideMove: true          // 近づくだけ（移動）は出さない
  },
  // 大きな演出の交通整理（showStage.js）
  showStage: {
    perTurn: 1,             // 敵の1ターンに出る大きな演出（見せつけ・選択肢・最上位技・連携・なめた擦り付け）の数
    maxSec: 14,             // 何があっても、この秒数で舞台から降りる
    defaultSec: 2.0,
    gapSec: 0.3,            // 演出と演出のあいだの、ひと呼吸
    showOffSec: 2.2,        // 見せつけの一枚絵が浮かぶまで
    temptSec: 2.4,          // 誘いに乗った／わざと当たったあとの流れ
    uniteSec: 2.6,
    mockRubSec: 1.4
  },
  // 見せつけ返し（battle/combatCounter.js）：主人公の番の始めに、近く（maxDist 以内）の子が構える（chance × 戦い方の styleMul）。同時に maxReady 人まで
  //   構えている子を reach マス以内から攻撃すると（背後からは来ない）、威力が damageMul 倍になり、チャームポイントが目に焼き付く（burnTurns ターン）
  //   焼き付いている間：その子の種族への攻撃 ×burnDamageMul・その子が構えやすい ×burnedMul
  counter: {
    enabled: true,
    chance: 0.28, maxDist: 2, reach: 1, maxReady: 2, cooldownTurns: 5,
    damageMul: 0.25,
    burnTurns: 5, burnDamageMul: 0.75, burnedMul: 1.8,
    burnDelaySec: 1.6,      // 部位のアップが引いてから、画面の端に残像が焼き付くまで
    mpMul: 1.5,             // 見せつけで抜ける MP（showOff.mpRate に対する倍率）
    styleMul: { tease: 2.2, tempter: 1.8, shy: 1.3, caster: 1.0, keep: 1.0, pack: 1.0, cling: 0.9, stalker: 0.8, ambush: 0.8, rush: 0.5, tank: 0.5 }
  },
  showOff: {
    proactive: false,       // 自分の番に見せつけてくる（いまは無し。見せつけ返しに変わった）
    chance: 0.12,           // 見えている敵が、行動の代わりに見せつけてくる確率（proactive のとき）
    maxDist: 6,
    cooldownTurns: 9,       // 同じ子が次に見せつけるまで
    condGain: 1.5,          // その子の蓄積デバフ
    mpRate: 0.06,           // 見とれて抜けていく MP（最大MP比）
    gazeTurns: 2,           // 「目が離せない」
    pullChance: 0.25,       // 見とれて、一歩その子のほうへ近づいてしまう確率
    // 見せつけは「触って？」の誘い：その子の一枚絵が浮かび、見せつけた部位が手招きする
    inviteSec: 5,           // 誘いの一枚絵が出ている秒数
    touchMul: 1.8,          // 誘いに乗って触れたときの、デメリットの倍率（MP・経験値・耐性・蓄積デバフ）
    touchLoseChance: 0.8,   // 誘いに乗って触れたとき、その子への負け癖が進む確率
    touchCharmedTurns: 2,
    // 誘いの連鎖：誘いに乗るたび（この冒険の間）、次の見せつけが来やすく、誘いが長く、代償も重くなる
    chainChancePer: 0.4,    // 見せつけの確率 +40%/回（最大 chainMax 回ぶん）
    chainSecPer: 1.5,       // 誘いの時間 +1.5 秒/回
    chainTouchMulPer: 0.15, // 触れたときの代償 +0.15/回
    chainCooldownPer: 1,    // 同じ子が次に見せつけるまでのターン -1/回
    chainMax: 6,
    chainDelaySec: 1.4      // 誘いに乗ったあと、続けて見せつけてくるまでの秒数（その間、ほかの子は動かない）
  },
  // 見つめてしまう：マウスで敵の上にカーソルを乗せ続ける（gaze.js）
  gaze: {
    graceSec: 3.0,        // カーソルを合わせてから、この秒数は見つめたことにならない（猶予）
    startSec: 1.5,        // この秒数見つめると「目が離せない」
    tickSec: 1.0,         // その後、この秒数ごとに蓄積デバフが進む
    gainPerTick: 0.25,    // 1回に進む量（その子の蓄積デバフ）
    rampPerSec: 0.15,     // 見つめ続けるほど強くなる（1秒ごと +15%）
    rampMax: 2,           // 最大 +200%
    statusTurns: 2,       // 「目が離せない」のターン数（見つめている間は更新され続ける）
    lineChance: 0.3       // 1回ごとに、その子が何か言う確率
  },
  // 絶頂のあとの「おかわりの誘い」：解放した子たちがこちらを向いたまま、もう一度誘ってくる
  encore: {
    // 起こる確率：基本 + 拘束していた子への負け癖・その子の永続デバフの段階・誘いに乗った回数で上がる
    chance: { base: 0.35, perLose: 0.07, perCondStage: 0.06, perInvite: 0.05, max: 0.95 },
    delaySec: 1.2,          // 解放されてから、誘いが来るまで
    timeoutSec: 6,          // 答えないと、受け入れたことになる
    mpKeep: 0.35,           // 受け入れると、戻った MP のうちこれだけしか残らない（すぐ次の絶頂へ）
    drainMul: 1.4,          // 受け入れたあとの拘束は、深く吸われる
    loseHabit: 1,           // 受け入れると、その子への負け癖
    refuseCond: 1.0         // 断っても、その子の蓄積デバフは少し進む
  },
  // 敵の永続能力（enemyPerks.js）。ゲームをまたいで残る
  // 種族レベル（enemyPerks.js の raceLevel・combatRace.js）。ゲームをまたいで残る。1〜1000
  raceLevel: {
    baseNeed: 8,            // 次の種族レベルまでの点数 = baseNeed + needPerTen × (いまのレベル ÷ 10 の切り捨て)
    needPerTen: 2,
    ptsPerHeroLevel: 25,    // 吸った経験値の累計：主人公の「次のレベルまでの経験値」1 本ぶんで、この点数
    climaxPts: 30,          // 絶頂させた（拘束していた子それぞれ）
    rubPts: 20,             // こすり合わせを完遂した（組のみんな）
    temptPts: 10,           // 誘惑が成功した（選択肢で受け入れた・見せつけに触れた・おかわりに応じた）
    gameOverPts: 80,        // ゲームオーバーにした子
    gameOverOtherPts: 30,   // ゲームオーバーのとき、そばにいた子
    ultimateAt: 100,        // この種族レベルで、最上位技がひらく
    needMax: 40,            // 1 レベルに要る点数の上限（上がるほど重くなるが、ここで止まる）
    // 種族レベルの恩恵（HP は変えない）
    drainPerSqrt: 0.02,     // 吸う力（MP・経験値）×(1 + drainPerSqrt × √(種族レベル − 1))：100 で ×1.2、1000 で ×1.63、9999 で ×3.0
    extraSlotsAt: [1000, 2500, 5000, 9999],   // この種族レベルで、永続能力の枠がさらに 1 つずつひらく（5 → 最大 9 枠）
    perkCapFrom: 250,       // この種族レベルから、永続能力の段の上限が上がる
    perkCapPer: 500         //   そこから、この数ごとに +1 段（10 段 → 9999 で 29 段）
  },
  enemyPerks: {
    levelsPerSlot: 50,      // 種族レベル 50 ごとに、1 枠ひらく（すぐに1つ覚える）
    maxSlots: 5,
    bonusSlots: 5,          // 追加枠：レベルでは増えない。こすり合わせを完遂すると、相手から能力を1つもらう
    maxLevel: 10,           // それぞれの能力は 10 段まで
    biasWeight: 4           // その子のチャームポイントに合う能力は、この倍覚えやすい
  },
  // 敗北後の夢（dream.js）
  dream: {
    sweetMpMul: 1.3,        // 甘える：次の冒険の最大MP
    refuseResist: 4,        // 拒む：その子の部位への耐性（永続）
    refuseEnemyLevel: 2,    // 拒む：その子の種族のレベル
    againGold: 150,         // また会いたい：次の冒険の所持金
    againVials: 2,          // また会いたい：魔力の小瓶
    againTribute: 500       // また会いたい：その子に、この額を貢いだのと同じ（吸われる量 +20%）
  },
  // 拘束中に「自分から押し付けてしまう」（selfPress.js）
  selfPress: {
    drainMul: 1.6,          // 押している間、吸われる量（デメリットしかない）
    escapeLossPerSec: 0.12, // 押している間、脱出の進みが毎秒これだけ戻る（必要数に対する割合）
    condPerSec: 0.3,        // 押している間、拘束役の蓄積デバフが毎秒進む
    fxEverySec: 0.45,
    pulseRateMul: 1.3,      // 押し付けている間、ドレインパルスの間隔が詰まる（1.3 倍の速さ）
    // 押し付け続けると、自分から離れられなくなる（絶頂するまで拘束が続く）
    lockSec: 3,             // この秒数、続けて押し付けると
    lockedDrainMul: 2.0,    // 離れられなくなったあとの、吸われる量の上乗せ倍率
    lockedCondMul: 2.5,     // 蓄積デバフの進みの上乗せ倍率
    lockedClimaxMul: 1.6,   // 絶頂の吸い上げの倍率
    lockLose: 1,            // 離れられなくなった瞬間、拘束役それぞれへの負け癖
    lockResistDrop: 4       // 離れられなくなった瞬間、拘束役の部位の耐性が永続で下がる
  },
  // 吸われた経験値の行き先（種族ごとの累計）
  drainedBy: {
    tiers: [300, 1500, 6000],                       // この量を超えるごとに、その子のオーラが濃くなる
    tierNames: ['ほんのり', 'たっぷり', 'あなたで育った子']
  },
  // 雪辱ポイントで得た拠点の強化（永続能力）を、吸われてしまう
  rpDrain: {
    climaxChance: 0.35,     // 絶頂の始まりに、拘束している子に吸われる確率
    defeatCount: 2,         // HP が 0 になって吸い尽くされるとき、吸われる段数
    expPerLevel: 80         // 吸った子が得る経験値（1段ごと）
  },
  // チャームポイントに触れる：見つめ続けると一枚絵が浮かび、チャームポイントをクリックすると触れてしまう（gaze.js / charmTouchView.js）
  charmTouch: {
    showSec: 1.0,          // この秒数見つめると、一枚絵が浮かび上がる
    hideSec: 0.45,         // カーソルが敵からも絵からも外れて、この秒数で消える
    zoneRatio: 0.32,       // チャームポイントの当たり判定の半径（切り抜きの大きさに対する割合）
    mpRate: 0.18,          // 触れた手から吸われる MP（最大MP比）
    expRate: 0.3,          // 吸われる経験値（経験値の基礎値に対する割合）
    resistDrop: 3,         // その部位の耐性が永続で下がる
    condGain: 2.0,         // その子の蓄積デバフ
    charmedTurns: 1,       // 魅了（1ターン動けない）
    touchHabitGain: 2,     // 接触癖の進み
    loseChance: 0.35       // その子への負け癖が進む確率
  },
  // 敵にアイテムを奪われ、その場で使われてしまう
  itemSnatch: {
    chance: 0.12,             // 隣にいる敵が、行動の代わりにポーチを漁る確率
    bindChancePerSec: 0.04,   // 拘束中、1秒ごとに漁られる確率
    cooldownTurns: 8,         // 同じ敵が次に漁るまで
    healRate: 0.2,            // 魔力の小瓶：敵の HP 回復
    mpStealRate: 0.15,        // 魔力の小瓶：口移しで主人公の MP を奪う（最大MP比）
    incenseGain: 2,           // 安らぎの香：その子の匂いに変えて焚かれ、その子の蓄積デバフが増える
    perfumeGain: 1,           // 誘惑の香水：見えている敵みんなの蓄積デバフが増える
    temptTurns: 4,            // 浄めの雫：誘惑受容
    amuletExp: 60             // 身代わりのお守り：キスで穢されて砕かれ、その子が経験値を得る
  },
  // 拘束中のおねだりに「お金を差し出す」（貢ぎ）
  tribute: {
    rate: 0.3,                   // 所持金のこの割合を差し出す
    min: 10,
    escapeGain: 0.45,            // 脱出の進みがこの割合だけ進む
    expPerGold: 1.5,             // 貢いだ額 × この値の経験値を敵が得る（レベルが上がる）
    drainPerGold: 0.0004,        // 貢いだ累計 × この値だけ、その種族の吸収が強くなる
    drainCap: 0.6
  },
  // 拳のさわり率（battle/touchRate.js・data/touchTiers.js）：チャームポイントごとの段階の確率。その子の値は、チャームポイントの平均
  touch: { tierRate: { low: 0.02, mid: 0.04, high: 0.07 } },
  // 盗品の闇取引（battle/combatFence.js）：シーフ系の子が盗んだ装備・アイテムを、行商ちゃんに売って強くなる
  fence: {
    thieves: ['thiefGirl', 'mercenary', 'amaamaOtete', 'whimCat'],   // シーフちゃん・盗賊お姉さん・海賊メイド・気まぐれ猫
    // 盗む技が当たったとき、装備（武器・防具・装飾品）も盗まれる確率
    gearChance: {
      backstabSteal: 0.3, heartThief: 0.25, heartjackMaster: 0.5,            // シーフちゃん
      sweepPickpocket: 0.3, lootPafuPress: 0.35, grandHeistHug: 0.6,         // 盗賊お姉さん
      quickPickpocket: 0.3, plunderHands: 0.45                               // 海賊メイド
    },
    steps: 2,               // 行商ちゃんへ向かう歩数（1 ターン）。盗賊は逃げ足が速い
    price: { weapon: [60, 90, 150, 240], armor: 110, relic: 160 },   // 買い戻しの値段（武器は tier ごと）
    merchantLines: [
      'ご、ごめんなさい勇者さま……商売は、商売なんです……',
      'お代はきっちり……あとで買い戻せるように、とっておきますね……',
      'こ、これ勇者さまの……！ でも、持ち込まれたら断れなくて……'
    ],
    thiefLines: [
      'まいどあり～♡ これで、もっと勝てなくなっちゃうね♡',
      'あんたの装備、いい値で売れたよ♡ お礼に、たっぷり使ってあげる♡',
      '取り返したい？ ふふ、じゃあ……奪い返しにおいで♡'
    ]
  },
  // 技と能力をリワークした子（battle/combatRework.js）。攻めだけ強く、耐久（HP・回避）はそのまま
  rework: {
    whimCat: { pounceRange: 3, pounceEvery: 3, pounceMpRate: 0.1, flusterTurns: 2, chainMpRate: 0.07, carryMoveEvery: 2 },   // 飛びつき・じゃれつき・武器をくわえている間は 2 ターンに 1 回しか動かない
    curvy: { pinTurns: 2, lungeMpRate: 0.16, lockedMul: 1.5 },                                        // 視線の隙のヒップアタック・見とれ狙い
    // 青髪ギャル：むちむち（当たるたびに積もる・叩くと 1 つ剥がれる）・狭い所（まわりの空きが crampedFree 以下）・追いすがりタックル
    gal: { stackMax: 5, stackPer: 0.15, crampedFree: 3, crampedMul: 1.5, dashEvery: 2, dashMpRate: 0.07, dashPin: 0.5 },
    // ふわとろ女子大生：テク上達（技が当たるたびに、この階のあいだ上達）・とろけ狙い（力が抜けている・誘惑されている間）
    jd: { techMax: 10, techPer: 0.08, meltMul: 1.4 }
  },
  // 女の子それぞれの攻め方の、共通のしくみ（battle/combatSignature.js・ui/signatureView.js）
  //   技の setup に kind: 'strike' / 'terrain' / 'push' / 'dark' / 'declare' を書くと使える。種族ごとの常時の性質は data/signatures.js
  //   その子の力が目覚めていると（data/awakenings.js）、演出が豪華になり、setup.awake の数値に置き換わる
  signature: {
    // A 新しい予告：床に刻んで、delay ターン後（主人公の番の終わり）に弾ける。そのマスにいなければ外れ
    strike: {
      mpRate: 0.14,          // 当たったときに吸われる（技ごとに setup.mpRate で上書き）
      delay: 1,              // ふつうの予告：主人公が 1 回動いたら弾ける
      timedDelay: 3,         // 時限の床：3・2・1 で弾ける
      safeR: 3, safeHoles: 3, // 安全地帯：主人公のまわり safeR マスが全部塗られ、ハートの穴 safeHoles 個だけが安全
      waves: 3,              // 順に光る：波の数（1 ターンに 1 つずつ）
      rhythmR: 3,            // リズム（市松が交互に光る）の広さ
      bounceLen: 8, bounces: 1, // 跳ね返る直線：長さと、壁で跳ね返る回数
      landDelay: 2,          // 着地の予告：跳び上がって、2 ターン後に降ってくる
      maxPerOwner: 1         // ひとりが同時に刻める予告の組の数
    },
    // B 地形を変える
    terrain: {
      slick: { turns: 8, n: 7, r: 2, maxSlide: 3, bumpMpRate: 0.1 },          // ぬるぬる床：踏むと、その向きへ滑る（最大 maxSlide マス）。滑った先に女の子がいたら、胸に飛びこむ
      scent: { turns: 6, r: 1, mpRate: 0.05, temptChance: 0.3, temptTurns: 2 }, // 甘い香りの霧：毎ターン 1 マス主人公へ漂う。中にいると吸われ、誘惑される
      sofa: { turns: 14, n: 1, mpRate: 0.12, pinTurns: 1, rearm: 3 },         // 家具（ソファ・ベッド・膝枕）：踏むと座りこんで動けない
      light: { turns: 6, r: 1, mpRate: 0.05, gazeTurns: 1, speed: 1 },        // スポットライト：毎ターン主人公へ寄ってくる。中にいると見とれる
      stage: { turns: 8, r: 2, powerMul: 1.4 },                               // その子の舞台（カーペット・ステージ）：主人公が上にいると、その子の技 ×powerMul
      fence: { turns: 4, hp: 2 }                                              // ハートの柵：通路をふさぐ（叩けば壊せる）
    },
    push: { n: 2, wallMpRate: 0.12, wallPin: 1, bumpMpRate: 0.08 },   // 押し出し：壁に押しつけられたら、壁ドン（吸われて動けない）
    dark: { turns: 4, sight: 2 },                                     // 部屋を暗くする：主人公から sight マスより遠い子の予告が見えない
    // C 絶頂を誘う
    declare: { count: 3, range: 4, resistNeed: 2, cooldown: 14 },     // 絶頂の宣言：その子の技が count 回当たると、一気にとどめ。叩く・離れて耐えると抗える（resistNeed 回）
    lure: {
      edgeMax: 4, edgeHoldMul: 0.6, edgeReleasePer: 0.6,   // 寸止め：当たるたびに焦らしが積もり（そのあいだは弱め）、積もりきると解放（×(1 + per × 積もり)）
      permitPer: 1.2,                                      // 許しのささやき：MP が減るほど技が強い（MP 0 で ×(1 + permitPer)）
      afterglowMul: 1.8, afterglowDashEvery: 3,            // 余韻への追い打ち：余韻のあいだ技が強く、2〜3 マス先から詰めてくる
      syncMul: 1.35                                        // 合わせ技：同じ性質の子が、ふたりとも主人公の隣にいる
    },
    awake: { fxMul: 1.7 },   // 目覚めた子の演出の濃さ
    feat: { pursueMul: 2.5, sayChance: 0.5 },
    // チャームポイント技：当たったあとの、部位ごとの余韻（目覚めた子は、どれも 1 ターン長い）
    charm: {
      mouth: { label: 'キスの刻印（誘惑されやすい）', statuses: [{ id: 'tempted', turns: 2 }] },
      bust: { label: '谷間へ吸い寄せられた', pull: 2, statuses: [{ id: 'limp', turns: 2 }] },
      hip: { label: 'お尻に見とれて、腰くだけ', statuses: [{ id: 'gazeLocked', turns: 2 }, { id: 'pinned', turns: 1 }] },
      foot: { label: '踏みしだかれて、足がもつれる', statuses: [{ id: 'footTamed', turns: 3 }, { id: 'slowed', turns: 2 }] },
      hand: { label: '指を絡められた（攻撃すると触れてしまう）', statuses: [{ id: 'handLed', turns: 3 }] }
    },
    present: { turns: 2, mpRate: 0.18 },   // 見せつけ：そのあいだ叩くと、必ず触れてしまう（深く吸われる）   // 目覚めるまで、看板の攻めを pursueMul 倍選びやすい（目覚めたがって、それを狙ってくる）
  },
  // イベント（data/events.js・battle/combatEvents.js）：ステージをまたいで進む、敵ごとの出来事
  events: {
    minFloor: 2,
    floorChance: 0.4,      // 階ごとに、イベントの場所が 1 つ現れる確率（寝室・隠し金庫・狐の社・行商ちゃん？・採用面接の階）
    weights: { napRoom: 1, thiefVault: 1.4, foxOmikuji: 1, fakeMerchant: 0.8, maidInterview: 0.8, chinaScroll: 0.9, policeCheck: 0.9, confession: 0.9, witchPotion: 0.9 },
    napRoom: { drowsy: 60, maids: [1, 2] },          // 寝室：眠気 +drowsy、添い寝メイドが 1〜2 人
    omikuji: { weights: { daikichi: 0.2, kichi: 0.35, kyou: 0.3, daikyou: 0.15 }, kichiMp: 0.3, focusTurns: 5, daikyouDensity: 40, charmTurns: 2 },
    fakeMerchant: { price: 35, offers: 3 },          // 行商ちゃん？：格安の装飾品（買うと、呪いの装飾品）
    interview: { maids: 2 },                          // 採用面接の階：メイド長と、メイドが maids 人
    apprenticeGain: 4,                                // 見逃すと、見習いサキュバスの自信も増える
    witchPotion: { weights: { good: 0.35, odd: 0.35, bad: 0.3 }, goodTurns: 5, oddDensityMul: 0.5, badDensity: 40, badCharm: 2 },   // 調合台の薬
    whisperTurns: 3,                                  // 内緒話：左右から挟まれて、これだけ過ごす
    // イベントの途中の子は、出やすい（出やすさ ×(1 + perStep × 進んだ回数)。達成したら、ふつうに戻る）
    spawnBoost: { bedroomDevil: { event: 'apprenticeDebut', perStep: 6 } }
  },
  // 目覚めた力（data/awakenings.js）。目覚めた子を倒す・その子の誘惑をはねのけると、雪辱ポイント（力の数 ×）
  awaken: {
    rpKill: 15, rpResist: 4,
    thiefGold: 2, thiefGear: 2, thiefItem: 2,          // 盗賊たち：お金・装備・アイテムを盗む
    fenceBuyBackMul: 3,                               // 目覚めた盗賊に売られた物：買い戻しの値段 ×
    thiefLootMul: 1.5, thiefWarp: [5, 9],             // 大怪盗の手口：盗品を持つ間の技・盗んだら煙玉で消える距離
    mercLoot: 3, mercReturnMul: 0.33,                 // 根こそぎの盗賊：盗む量・上限 ×3。倒しても、戻るのは（ふだんの ×1.5 の）1/3 ＝ 半分
    oteteGoldRate: 0.06, oteteBindSnatchMul: 6,       // 七つの海の手癖：どの技でも所持金のこれだけ・拘束中にポーチを漁る確率 ×
    catStealRange: 2, catPress: 1, catPressMp: 2.5, catFencePressMul: 1.5, catBareMul: 0.35, // 気まぐれ猫（なつき猫の甘え catPressMp・気まぐれの本性 catPress など）
    apprenticeMul: 1.4,                               // 一人前のサキュバス
    napAura: 2, napRange: 2,                          // 深い眠りへの誘い
    commandTurns: 3, commandMul: 1.5,                 // 完璧な采配
    vaultHp: 1.6, vaultLootPer: 50, vaultMax: 0.8,    // 金庫番の執念
    foxStairs: 2, foxMul: 1.3, foxDodge: 0.25,        // 狐の神託・化け狐の変化
    casinoTurns: 2, casinoLoseMul: 2,                 // 仕組まれた賭け
    chinaSealTurns: 2,                                // 秘伝の点穴
    policeSeize: 0.3,                                 // 押収
    tutorCage: 3, tutorWrongMul: 2,                   // 居残り補習
    mirrorMul: 1.4, mirrorTurns: 2,                   // 写し身の極み
    tasteMaxAdd: 3, tastePerMarkAdd: 0.2,             // おかわり自由
    sisterBind: 1.5, sisterMul: 1.2,                  // 祈りの束縛
    witchCharm: 0.35, witchCharmTurns: 2,             // 惚れ薬の調合
    whisperMul: 1.6,                                  // 囁きの重奏
    maidMul: 1.5                                      // ご奉仕の連携
  },
  // 行商ちゃん
  merchant: {
    floorChance: 0.7,
    buyBackMul: 2,
    // 品ぞろえ：階ごとに 5 枠（道具 2・回復・永続デバフの解除・スキル）。売り切れたら、その階はおしまい
    stock: { heal: 90, cure: 160, skill: 140 },
    // 力を呼び戻す：この冒険で吸われたレベルの share を戻す（階ごとに 1 回）
    restore: { share: 0.5, price: 100 }
  },
  // 寄り道：階段を降りるとき、offer 個の部屋から 1 つ選んで次の階へ（拠点の強化「道しるべ」で +1）
  detour: {
    offer: 3,
    spring: { mpRate: 1, hpRate: 1 },                       // 休憩の泉：HP・MP を回復
    merchant: {},                                            // 行商ちゃんの部屋：次の階に行商ちゃんが必ずいる
    temptation: { density: 120, extraEnemies: 2 },           // 誘惑の小部屋：その場でスキルを選べる。濃さ +density、次の階の敵 +extraEnemies
    treasure: { goldMul: 2, extraEnemies: 2 },               // 宝物の間：次の階のお金の山 ×goldMul、装備が必ず 1 つ。敵 +extraEnemies
    quiet: { enemyCut: 0.4, reinforceMul: 1.6 }              // 静かな回廊：次の階の敵 -40%、援軍が来るまで ×1.6
  },
  // 永続デバフ「重なる堕落」（battle/stackedFall.js）：ほかの永続デバフが at の数だけ重なるごとに 1 段。
  //   段ごとに、吸われる経験値が expMul 倍（レベルによる換算の代わり。堕ちているほど、一度に何万も吸われる）
  stackedFall: { at: [3, 6, 10, 15, 20], expMul: [3, 10, 30, 100, 300] },
  // 永続デバフの、女の子どうしの相乗効果（battle/debuffSynergy.js）
  //   系統の共鳴：同じ系統の子から resonanceAt 個以上 → その系統の子が吸う量 +resonancePer × 超えた数（上限 +resonanceCap）
  //   虜の名：同じ系統の別々の thrallAt 人以上 → その系統の子すべて ×thrallMul
  //   噂の共有：刻んだ子の rumorRange マス以内の子 ×rumorMul ／ 連鎖発症：ほかの子の蓄積ゲージ +chainGain
  debuffSynergy: { resonanceAt: 2, resonancePer: 0.15, resonanceCap: 0.75, thrallAt: 3, thrallMul: 1.4, rumorRange: 2, rumorMul: 1.25, chainGain: 2 },
  // 技で果てる「その子のシーン」（battle/combatSolo.js・ui/soloSceneView.js）
  //   startMul：絶頂の瞬間のまとめての吸い上げ（拘束の絶頂に対する倍率）／expPerSec：絶頂中、毎秒吸われる量（経験値の基礎値に対する割合）
  //   shareMul：吸った分のうち、その子が育つ割合／ultimateMul：奥義で果てたときの倍率
  //   sceneSec：画面の段の長さ（見抜き・責め 3 つ・余韻）。クリックで次の段へ
  //   pulsesPerSec：絶頂中、1 秒を何回に分けて吸うか（そのたびに経験値のポップアップと音。音の最短間隔 levelHud.drainSeIntervalSec より間をあける）
  //   kindMul：果て方ごとの吸われる量の倍率（skill 必殺技・combo 連携技・ultimate 奥義・gaze 見とれて果てる・burst 暴発）
  //   burstTurns：焦らされたまま拘束から逃げたとき、「凝縮」が残るターン数（その間に何かが当たると暴発）
  //   burstKeep：暴発のあと（出し切れなかった）。MP は最大の mp までしか戻らない。濃さは最後のドレインが無いので、使い残しが残る
  //   burstSecMul：暴発の絶頂の長さ（ふつうの絶頂に対する倍率。短く、一気に吸われる）／sceneSec.afterBurst：暴発の余韻の段
  //   growMul：絶頂の瞬間の吸い上げのうち、その子が育つ分の倍率（拘束の絶頂に対する）
  //   finish：とどめ。必殺技で MP が最大の below（奥義は ultimate）を切ったら、焦らさずに残りも吸い切って果てさせる
  // 技で果てた絶頂（その子のシーン）：拘束の絶頂より少なく感じたので、毎秒の量（expPerSec 0.7 → 3.0）と、1 回の上限（capPulseSec：上限を決めるときの間隔。長いほど上限が大きい）を大きく
  solo: { startMul: 1.5, expPerSec: 3.0, capPulseSec: 3.0, pulsesPerSec: 2, shareMul: 1.8, kindMul: { skill: 1, combo: 1, ultimate: 1.6, gaze: 1, burst: 2.0 }, burstTurns: 6,
    burstKeep: { mp: 0.5 }, burstSecMul: 0.4,
    burstAfterglowMul: 0.35,   // 暴発の余韻（行動不能になりやすいターン数）：ふつうの絶頂のこれだけ（最低 1 ターン）   // 暴発：MP は半分までしか戻らない（濃さは最後のドレインが無いので、使い残しがそのまま残る）
    // 技で果てさせた子の育ち：レベルは上乗せしない。永続技能を perkGrants 個（果て方ごと）。上位技がまだなら開放（battle/combatSolo.soloGrowth）
    growMul: 2, perkGrants: { skill: 2, combo: 2, ultimate: 3, gaze: 1, burst: 1 },
    finish: { below: 0.3, ultimate: 0.5 },
    sceneSec: { see: 2.6, tease: 2.2, after: 3.0, afterBurst: 1.2 },
    // チャームポイントで吸う（ui/soloSceneView.js）：責め 1 段ごとの寄り tease・余韻の寄り after・いちばん寄ったときの拡大 zoom・部位を置く高さ centerY（画面の割合）
    charmFocus: { tease: 0.18, after: 0.4, zoom: 1.7, centerY: 0.42 } },
  // 演出の早送り：Ctrl を押している間、ゲームの時間が speed 倍で進む（拘束・選択肢の最中は等速）
  fastForward: { speed: 3 },
  // 拠点（雪辱ポイント）
  baseCamp: {
    rpOnDefeat: { base: 10, perFloor: 5, perClimax: 2 },
    rpOnClear: 60
  },
  // 拠点の強化（data/shopCatalog.js の BASE_UPGRADES）の 1 段あたり
  baseUpgradeValues: {
    maxMp: 50, maxHp: 10, expBonus: 0.08,
    entryPick: 1,          // 夢の選び手：入るときのスキルの候補 +1/段（0 段はランダムに 1 つ）
    battleSense: 1,        // 戦いの勘：技能を選べるまでの撃破数 -1/段
    merchantLuck: 0.1,     // 行商ちゃんとの縁：行商ちゃんがいる確率 +10%/段
    pickupLuck: 0.12,      // 落とし物の勘：装備が落ちている確率 +12%/段
    restoreUp: 0.1,        // 呼び戻しの心得：「力を呼び戻す」で戻るレベルの割合 +10%/段
    detourPlus: 1          // 道しるべ：寄り道の選択肢 +1/段
  },
  // その冒険だけの技能（data/runSkills.js）。敵を everyKills 体倒すごとに、offer 個から 1 つ選べる
  runSkills: {
    everyKills: 10,
    offer: 3,
    values: {
      swordCombo: 0.2, fistCombo: 0.15, attackCap: 0.15,
      // 武器の能力（data/weapons.js）
      swordChain: 1, swordEdge: 0.15, fistPower: 0.15, spearReach: 0.2, spearPush: 0.25, spearEdge: 0.15,
      bowRange: 2, bowRapid: 0.15, bowPower: 0.15, staffThrift: 0.3, staffPower: 0.15, staffSplash: 0.25,
      magicRate: 0.22, magicRange: 6, magicCooldown: 10, magicPower: 0.3,
      mpUp: 60, drainGuard: 0.12, coolHead: 0.2, killHeal: 0.05, steadyHand: 0.15, heartGuard: 10,
      quickMind: 0.1,     // 早い立ち直り：スキルのクールダウン -10%/回
      keenEye: 0.05,      // 見切りの目：敵の技を避ける確率 +5%/回
      calmBreath: 0.01    // 静かな呼吸：毎ターン MP 最大値の 1%/回
    },
    // スキル（押して使う技能）。左上に maxActive 枠まで（武器のスキル weaponSlots 枠・ほかのスキル otherSlots 枠）。強いものほど cooldown（主人公のターン数）が長い
    //   power：攻撃のスキルの威力（攻撃力 power。敵の HP は enemy.hpBase ×階の増え幅）
    maxActive: 5,
    // スキルレベル（武器以外のスキル）。もう一度選ぶと 1 上がる（max まで）。
    //   1 レベルごとに grow の値を足し（ターン・マスは切り捨て）、クールダウンを cdCut ずつ縮める
    levels: {
      max: 3,
      cdCut: 0.15,
      grow: {
        magic: { pow: 0.3 },                     // 魔法の矢：威力 +30%
        shockwave: { rate: 0.05, stun: 0.5 },
        heal: { mpRate: 0.1 },
        coolSplash: { densityMul: -0.12 },
        cleanse: { gaugeDrop: 1 },
        drainBack: { rate: 0.1, mpRate: 0.05 },
        mikiri: { turns: 1, evade: 0.08 },
        focus: { damageMul: 0.2, turns: 0.5 },
        flash: { range: 1, stun: 0.5 },
        seal: { turns: 1, range: 1 },
        stealth: { turns: 2 },
        thornAura: { rate: 0.12, turns: 1 },
        blink: {},                               // クールダウンだけ縮む
        steadfast: { turns: 1 },
        barrier: { drainMul: -0.1, turns: 1 },
        thunder: { rate: 0.15 }
      }
    },
    weaponSlots: 2,
    otherSlots: 3,
    active: {
      magic: { cooldown: 10 },                                   // 値は values.magic*
      shockwave: { cooldown: 8, push: 2, stun: 1, rate: 0.08 },  // 隣の敵を押し返す
      heal: { cooldown: 12, mpRate: 0.25 },                      // MP 回復
      coolSplash: { cooldown: 12, densityMul: 0.6 },             // 濃さを下げる
      cleanse: { cooldown: 14, gaugeDrop: 3 },                   // 状態異常を消す・蓄積を下げる
      drainBack: { cooldown: 14, rate: 0.2, mpRate: 0.15 },      // 隣の敵から吸い返す
      whirl: { cooldown: 15, mul: 0.9 },                         // 剣：まわり 8 マスを斬る（攻撃力 ×mul）
      focus: { cooldown: 16, turns: 3, damageMul: 1.6 },         // 攻撃が強くなる
      mikiri: { cooldown: 16, turns: 4, evade: 0.25 },           // 敵の技を避けやすい
      seal: { cooldown: 18, range: 5, turns: 3 },                // 1 体の技・拘束を封じる
      flash: { cooldown: 18, range: 4, stun: 2 },                // 近くの敵をひるませる
      stealth: { cooldown: 20, turns: 6 },                       // 気づかれにくい
      thornAura: { cooldown: 20, turns: 5, rate: 0.3 },          // 技を当ててきた子に返す
      blink: { cooldown: 22, minDist: 10, safeRange: 4 },        // 遠くへ跳ぶ
      steadfast: { cooldown: 22, turns: 4 },                     // 状態異常にかからない
      barrier: { cooldown: 24, turns: 5, drainMul: 0.4 },        // 吸われにくい
      thunder: { cooldown: 30, rate: 0.35 },                     // 見えている敵すべて
      // ---- 武器のスキル（data/weapons.js）----
      lunge: { cooldown: 8, steps: 2, mul: 1.5 },                // 剣：踏み込み斬り
      parry: { cooldown: 18, turns: 6 },                          // 剣：受け流し（次の拘束を 1 回はじく）
      comboStance: { cooldown: 16, turns: 3, comboAdd: 0.4 },     // 剣：連撃の構え
      seiken: { cooldown: 8, mul: 2.5 },                          // 拳：正拳（触れない）
      hakkei: { cooldown: 12, push: 3, stun: 2, mul: 0.8 },       // 拳：発勁
      barrage: { cooldown: 14, hits: 4, mul: 0.5 },               // 拳：乱打
      kiai: { cooldown: 16, turns: 3, damageMul: 1.3 },           // 拳：気合
      sweep: { cooldown: 10, mul: 1.0 },                          // 槍：薙ぎ払い（前 3 マス ＋ 2 マス先の 3 マス）
      thrust: { cooldown: 12, len: 4, mul: 1.4 },                 // 槍：突進突き（直線を貫く）
      hedge: { cooldown: 18, turns: 3, mul: 0.6 },                // 槍：槍衾（敵のターンのあと、隣の子を突く）
      vault: { cooldown: 10, dist: 2 },                           // 槍：跳躍
      pierceShot: { cooldown: 10, range: 8, mul: 1.2 },           // 弓：貫通矢
      spreadShot: { cooldown: 12, mul: 0.8 },                     // 弓：拡散矢（向きと、その両隣の 3 方向）
      pinShot: { cooldown: 14, stun: 3, mul: 0.6 },               // 弓：影縫い
      backstep: { cooldown: 8, dist: 2 },                         // 弓：飛び退き
      flamePillar: { cooldown: 10, range: 5, mul: 1.3 },          // 杖：炎の柱（十字）
      holyChain: { cooldown: 14, range: 5, stun: 3 },             // 杖：聖なる鎖
      meditate: { cooldown: 14, mpRate: 0.3 },                    // 杖：瞑想
      purgeLight: { cooldown: 20, mul: 0.5 }                      // 杖：浄化の光（見えている子すべて ＋ 状態異常を消す）
    }
  },
  // 堕ち度を操作するアイテム（堕落の蜜・清めの聖水）
  fallItems: { nectarPts: 1, nectarMp: 0.3, purityPts: 1 },   // 堕落の蜜・清めの聖水：堕ち度を 1 段上げる・下げる
  // 敗北の搾取（ゲームオーバー時）
  defeatHarvest: {
    range: 7,               // 見えていなくても、この距離の敵は集まってくる
    maxEnemies: 6,
    expRate: 8.0,           // 経験値の基礎値 × この値を、全員で吸い尽くす
    perEnemy: 0.5,          // まわりの敵1体ごとの上乗せ
    waves: 8,               // 何度にも分けて、じっくり吸い尽くす
    firstWaveSec: 1.2,
    waveGapSec: 1.0,
    shareMul: 2.5,          // 敵が得る経験値の倍率
    bystanderLoseChance: 1.0,   // 一緒にいた別種族の負け癖も必ず進む
    causeLoseExtra: 1,      // 負かした敵の負け癖が、さらに進む段数
    resistDrop: 6,
    maxResistAttrs: 5,
    condFill: 3,            // まわりの敵の蓄積デバフが、それぞれこれだけ溜まる
    tailSec: 2.6,
    // 拘束されたまま、絶頂が終わるまで吸われ続ける（拘束していた子がいるとき）
    bindShow: {
      startDelaySec: 1.4,   // 「敗北……」のあと、抱きすくめられるまで
      drainMul: 5.0,        // 吸われる量の倍率（ふだんの拘束・絶頂より大幅に多い）
      durationMul: 1.5,     // 絶頂の長さ（ふだんの絶頂の秒数に掛ける）
      condMul: 3.0          // 蓄積デバフの溜まり方
    }
  },
  erosion: {
    limit: 100,
    base: { beatenDown: 10, climaxDefeat: 20, charmDefeat: 20, beggingDefeat: 20, betrayalDefeat: 25 },
    surrenderBonusRate: 0.5,
    climaxBonusPerCount: 3,
    climaxBonusMax: 9,
    allyCaptured: 5,
    gainMin: 10,
    gainMax: 45
  },
  ally: {
    hp: 120,
    mp: 150,
    charmRate: { mage: 1.3, priest: 1.7 },
    startResist: -20,
    runThreshold: { mage: 60, priest: 50 },
    recoverBelow: 40,
    stunTurns: 2,
    callCooldownTurns: 8,
    callCharmDown: 40,
    captureHpRatePerSec: 0.04,
    rescueMp: [40, 30, 20, 10, 5],
    rescueInvincibleSec: [4, 3, 2, 1, 0.5],
    charmOnHit: 3,
    charmOnDrain: 5,
    witnessRange: 6,
    charmDecay: 2,
    healRate: 0.3,
    healCostMp: 20,
    healCooldownTurns: 6,
    healRange: 4,
    mpRegenPerTurn: 2
  },

  // ---- 成長・癖 ----
  abilities: { maxLevel: 10, totalCapPerRace: 60, ptPerLevel: 3 },
  // ---- 柔らかさ（v6.7）----
  softness: {
    default: 50,
    tiers: { normal: 25, soft: 50, melting: 75 },
    // ⑧ 柔らかさで、拘束の吸うリズムが変わる（1秒あたりの量はほぼ同じ）
    //   柔らかさ 0 で間隔 ×firmEvery（小刻み）、50 で ×1、100 で ×meltEvery（ゆっくり長く吸う）。1回の量も同じ倍率
    //   柔らかい子（soft 以上）で間隔が trickleMinSec 以上なら、吸ったあと trickleAt 後に小さな追加の吸収（1回ぶんの trickleShare）
    // パルスの間隔は柔らかさで変えない（間隔の短い子がいるため）。柔らかさは 1 回の吸い上げの波形で見せる（boundCharmMath.suckWave）
    rhythm: { firmEvery: 1.0, meltEvery: 1.0, trickleMinSec: 1.6, trickleAt: 0.45, trickleShare: 0.3 },
    // ③ 柔らかい子に吸われるたびに、画面の縁がとろけるように染まる（離れてもしばらく残る）
    edge: { minSoft: 50, gainPerPulse: 0.14, decayBoundSec: 14, decayFreeSec: 5, maxAlpha: 0.32 },
    drainBonus: 0.5,          // 柔らかさ 100 で、吸われる量 +50%
    critChance: 0.2,          // 柔らかさ 100 で、どの技でも 20% でクリティカル（フラッシュバック）。ほかの場面の確率も ×(1+柔らかさ)
    critPower: 0.4,           // 柔らかさ 100 で、クリティカルの威力 +40%
    escapeBonus: 0.20,
    touchBonus: 0.15
  },
  // 経験値の濃さの見た目（ui/densityAura.js）：段階ごとに、主人公のまわりのもや・泡・鼓動が強くなる
  //   dangerTier から：画面の縁が脈打ち、警告が出て、心音が鳴り、主人公がつぶやき、近くの子が匂いに気づく。捕まると、その場で宣言される
  densityAura: {
    tiers: [
      { at: 40, label: 'ほんのり甘い', sub: '', color: '#ffb347' },
      { at: 120, label: 'とろり', sub: '', color: '#ff9a5c' },
      { at: 300, label: 'とろとろ', sub: '甘い匂いが、ただよいはじめた', color: '#ff6f91' },
      { at: 700, label: '熟れごろ♡', sub: 'みんな、あなたの匂いに気づいてる', color: '#ff3f8e' },
      { at: 1500, label: '食べごろ♡', sub: '捕まったら……ぜんぶ、吸われちゃう', color: '#e0207a' }
    ],
    beatBase: 60,
    beatPerTier: 14,
    dropsPerTier: 4,
    dangerTier: 4,
    murmurEverySec: 9,      // 主人公のつぶやき
    sniffEverySec: 6,       // 近くの子が匂いに気づく
    sniffRange: 5
  },
  // あきらめる（メニュー。battle/combatGiveUp.js）：HP 1 になって拘束され、思いっきり濃くされてから搾り取られて倒れる
  giveUp: {
    mpKeep: 0.08,          // MP はここまで下がる（すぐに焦らしへ）
    maxBinders: 4,         // 寄ってくる子の数
    drainMul: 1.8,         // 吸われる量
    densityWaves: 4,       // 濃くされる回数
    firstWaveSec: 0.8,
    waveGapSec: 0.9,
    densityFlat: 60,       // 1回で濃くなる量：決まった量 ＋ いまの濃さの割合
    densityPct: 0.4,
    edgeDensityMul: 3      // 焦らしの間も、濃くなるのが速い
  },
  // 焦らしの腕前（battle/edgeMastery.js）：敵の種族ごと・永続。焦らすほど上手くなる
  //   経験：焦らし役 1秒 xpPerSec／見ている子 その watchShare 倍（上手な子のを見ると seniorMul 倍）／合図 cueXp／焦らしたあとの絶頂 climaxXp
  //   レベル L から上がるのに needBase + needPer × L。まわりの子より下手なら、1 Lv 差ごとに +catchUpPer（最大 catchUpMax 倍）
  //   L ごとに：焦らす時間 +secPer／焦らしの間に濃くなる速さ +densityPer／技で濃くする量 +hitDensityPer／凝縮の速さ +condensePer（それぞれ上限つき）
  edgeMastery: {
    max: 99,
    needBase: 6,
    needPer: 1.5,
    xpPerSec: 1,
    watchShare: 0.4,
    seniorMul: 2,
    cueXp: 2,
    climaxXp: 3,
    catchUpPer: 0.2,
    catchUpMax: 3,
    secPer: 0.03, secMax: 3,
    densityPer: 0.05, densityMax: 5,
    hitDensityPer: 0.03, hitDensityMax: 3,
    condensePer: 0.02, condenseMax: 2.5,
    announceFrom: 5,
    titles: [[0, '焦らし見習い'], [5, '焦らし上手'], [15, '寸止め名人'], [30, '焦らしの達人'], [60, '寸止めの女王']]
  },
  habit: {
    // 焦らさせ癖：経験値が濃くなるほど溜まる（濃さ edgeNeedBase + edgeNeedPer × 段 で1段）。
    //   段ごとに、焦らしが長く（edgeSecPer）、早く始まり（edgeAtPer）、焦らしの間に濃くなりやすい（edgeDensityPer）
    edgeMax: 5,
    // 見とれ癖：擦り付け合いに見とれた秒数で溜まる（rubGazeNeedBase + rubGazeNeedPer × 段 で1段）。
    //   段ごとに、見とれている間 濃くなりやすく（rubGazeDensityPer）、MP が抜けやすく（rubGazeMpPer）、ほかの子が寄ってくるのが速い（rubGazeLurePer）
    rubGazeMax: 5,
    rubGazeNeedBase: 8,
    rubGazeNeedPer: 6,
    rubGazeDensityPer: 0.3,
    rubGazeMpPer: 0.12,
    rubGazeLurePer: 0.2,
    edgeNeedBase: 60,
    edgeNeedPer: 40,
    edgeSecPer: 0.15,
    edgeAtPer: 0.01,
    edgeDensityPer: 0.2,
    loseMax: 10,
    // 負け癖は、自分から選んだときだけ上がる（無理やり捕まって負けたときは上がらない。あきらめたときは上がる）
    //   accept：誘いを受け入れて技を受けた / lure：印に乗って、わざと食らった / deliberate：見とれて、わざと当たった（確率）
    //   gazeSec：擦り付け合いに、これだけ見とれ続けると、その二人に 1 段（組ごとに 1 回）
    loseOn: { accept: 0.35, lure: 0.6, deliberate: 0.5, gazeSec: 8 },
    loseAbsorbPerStage: 0.12,
    loseMpPerStage: 0.10,
    loseAttackPerStage: 0.04,
    loseAttackCap: 0.30,
    fallMax: 5,
    touchMax: 5,
    touchPerStage: 3,
    beggingMax: 5,
    allyTargetMax: 5,
    // レベル漏れ癖：経験値を吸われてレベルが下がるたびに溜まる。levelLeakPerStage 回ごとに1段（最大5段）
    //   1段ごとに、吸われる経験値が levelLeakExpPerStage ずつ増える
    levelLeakMax: 5,
    levelLeakPerStage: 60,   // 夢の中の勇者はレベルが多い（1 段 = 経験値 30）ので、多めに
    levelLeakExpPerStage: 0.06
  },

  // ---- 敵の学習（v6.6）----
  learning: {
    markMax: 100,
    tiers: { familiar: 30, knowing: 65 },
    gain: {
      beatenDown: 8,
      climaxDefeat: 12,
      charmDefeat: 12,
      beggingDefeat: 12,
      betrayalDefeat: 14,
      charmSuccess: 5,
      beggingSuccess: 6,
      climax: 3
    },
    loss: { kill: 2, resistCharm: 1 },
    bystanderRate: 0.5,         // 同じ戦闘にいた他の種族への加算率
    clearDungeonLoss: 5,        // ダンジョンクリアで全種族から引く量
    weight: { attackCut: 0.6, bindGain: 1.0, tacticGain: 0.6, specialGain: 0.6 },
    teasingPerLevel: 0.06,
    rememberBoost: 0.6,         // 最後に負けた技の重みの上乗せ
    rememberTierBonus: { stranger: 0, familiar: 0.2, knowing: 0.4 },
    rememberPositionBias: 0.3,  // 記憶した拘束技の位置取りを優先する度合い
    codexBase: { attack: 3, bind: 2, special: 1, tactic: 1 }   // 図鑑の「傾向」の基準
  },

  // ---- 音 ----
  audio: {
    maxVoices: 16,
    muffleMinHz: 650,         // 両耳をふさがれたときに、周りの音がここまでこもる
    pitchJitter: 0.06,
    allyGain: 0.7,
    fileExts: ['ogg', 'mp3', 'wav'],
    kissBindGain: 2.6,      // 拘束中のキスの録音（大きめ）
    kissSeMul: 1.8,         // キスの効果音（合成音・録音）全般の音量倍率
    muffleEnabled: false,    // 両耳ふさぎなどで周りの音をこもらせるか（こもらせない）       // 拘束中の左右のキスの録音の音量
    vacuumFadeSec: 1.4,      // バキュームの録音を、技の終わりにフェードで止める秒数
    squishIntervalSec: 0.12  // 「ぐにっ」が重なりすぎない間隔
  },
  spatial: {
    panStrength: 0.9,
    fadeTiles: 8,
    minGain: 0.35,
    behindDot: -0.4,
    behindLowpassHz: 2200,
    verticalPitch: 0.04
  },
  // ---- 探索（ステップ1）----
  // ステージ（data/stages.js）。dungeon は balance.dungeon に重ねる（地形・視界・敵の数など）
  stages: {
    meadow: {
      enemyLevelAdd: 4,          // 敵のレベル（ダンジョンより強い）
      dungeon: {
        layout: 'meadow',
        width: 74,
        height: 50,
        fovRadius: 10,           // 外は明るく、遠くまで見える（その代わり、部屋ごとに明るくはならない）
        roomLit: false,
        // 野原（楕円の空き地）。森（壁）に囲まれ、曲がりくねった土の小道でつながる
        clearings: { min: 7, max: 10, rMin: 4, rMax: 8, attempts: 260, margin: 3 },
        pathWidth: { min: 2, max: 3 },
        pathWander: 0.3,         // 小道の曲がりやすさ
        extraCorridorRate: 0.45,
        treeScatter: 0.03,       // 野原の中に、ぽつんと立つ木
        enemiesPerFloor: { min: 4, max: 6, perFloor: 0.5 },
        packSize: { min: 1, max: 3 },
        reinforce: { everyTurns: 26, maxEnemies: 8, minPathDist: 10 },
        aggroRange: 14           // 見通しがいいので、遠くからでも気づかれる
      },
      // 草むら：奥は seeRange マス以内に来ないと見えない（隠れている敵も）。主人公が入っていると、敵が気づく距離が hideAggro まで縮む
      //   待ち伏せ：草むらに踏み込むと ambushChance で、まわり（ambushRange マス以内の、見えない草むら）から ambush 体が飛び出してくる。
      //   一度飛び出したら ambushCooldown ターンは起きない。その階の敵が ambushMaxEnemies 以上なら起きない
      tallGrass: { patches: { min: 7, max: 10 }, rMin: 2, rMax: 4, seeRange: 1, hideAggro: 3,
        ambushChance: 0.3, ambush: { min: 1, max: 3 }, ambushRange: 4, ambushCooldown: 8, ambushMaxEnemies: 11 },
      // 花畑：踏むと MP が mpHeal 回復する代わりに、経験値が density 濃くなる。lureRange 以内の子が、lureChance で香りに気づく
      flowers: { patches: { min: 3, max: 5 }, rMin: 1, rMax: 3, mpHeal: 0.03, density: 10, lureRange: 7, lureChance: 0.35 }
    },
    // ステージ3：淫魔の繁華街。碁盤の目の大通りと路地、建物（夜の店）。3 階
    district: {
      enemyLevelAdd: 20,
      // よく出る子：ギャル・バニー・サキュバス（重み ×mul）。デバッグで、ステージごとに変えられる
      spawnBias: {
        mul: 2,   // よく出る子（前は ×4。ほかの子がほとんど出なくなるので弱めた）
        species: ['blueHairGal', 'tia', 'latexGal'],
        groups: ['bunny', 'succubus'],
        groupMembers: {
          bunny: ['pleadingBunny', 'blondeBunny', 'powerBunny', 'velvetBunny', 'sweetBunny', 'silverBunny'],
          succubus: ['pinkSuccubus', 'expressionlessSuccubus', 'demonicLady', 'corruptionLady', 'majo', 'whipDemoness', 'succubusNun', 'heartEyeDevil', 'bedroomDevil']
        }
      },
      dungeon: {
        layout: 'district',
        width: 68,
        height: 44,
        floorsPerDungeon: 3,
        hpPerFloor: 0.4,         // 3 階しかないので、1 階ごとの増え幅を大きく
        fovRadius: 8,
        roomLit: true,
        // 碁盤の目：大通り（幅 roadWidth）を blockW × blockH ごとに。区画ごとに shopChance で夜の店（建物）。alleyChance で路地
        blockW: 15, blockH: 12, roadWidth: 3, shopChance: 0.8, alleyChance: 0.35,
        enemiesPerFloor: { min: 9, max: 11, perFloor: 0.5 },
        packSize: { min: 2, max: 3 },
        reinforce: { everyTurns: 12, maxEnemies: 14, minPathDist: 9 },
        aggroRange: 12
      },
      // 夜：階に入って turns ターンで夜になり、出口（階段）が現れる。夜は敵のレベル +levelAdd・援軍が早い
      night: { turns: 75, levelAdd: 6, reinforceEvery: 6 },
      // 客引き：店の前に立っている子。近づくと誘ってくる（1 階に min〜max 人・1 人 1 回だけ）
      //   断る：MP が最大値の refuseMp 減る（後ろ髪を引かれる）。その子は追ってくる
      //   ついていく：店の中へ。中の子に囲まれる代わりに、店の奥のお金（bonusGold × 階）。濃さ +density。loseChance で負け癖
      touts: { min: 1, max: 2, refuseMp: 0.06, bonusGold: 30, density: 40, loseChance: 0.35 },
      // ネオン看板：踏むと、看板の子の部位に見とれる（その部位の耐性 -resistDrop が turns ターン）。代わりに、看板の下のお金（gold × 階）
      neon: { min: 4, max: 6, resistDrop: 10, turns: 10, gold: 10 },
      // 夜の店（建物の中）：お金の山が 1 店に shopGold 個。装備が落ちている確率も上がる
      shopGold: { min: 1, max: 2 },
      equipChance: 0.5
    },
    // ステージ4：大娼館 桃源楼。7 階建て。1 階はロビー、2〜7 階は 10 種類の階から（data/brothelFloors.js）
    brothel: {
      enemyLevelAdd: 15,
      // よく出る子：結界を張る強敵・メイド・バニー・サキュバス（重み ×mul）
      spawnBias: {
        mul: 2,   // よく出る子（前は ×3）
        species: ['lilacNeko', 'cautionHood', 'crimsonTwintail', 'heartHandBunny', 'smirkSuccubus', 'whisperTwins', 'crimsonDemonMaid', 'ribbonMaid', 'tongueBunny',
          'roseMaid', 'blondeBunny', 'velvetBunny', 'pinkSuccubus', 'heartEyeDevil', 'demonicLady']
      },
      // 強敵：1 階から、1 階に 2 体まで。結界を張る子が、どの階にも必ず 1 体はいる
      // guaranteeChance：結界を張る子が必ず出る階の割合（毎階だと、この 6 人ばかりになるので半分に。満遍なく）
      strong: { minFloor: 1, maxPerFloor: 2, guarantee: ['lilacNeko', 'cautionHood', 'crimsonTwintail', 'heartHandBunny', 'smirkSuccubus', 'whisperTwins'], guaranteeChance: 0.5 },
      dungeon: {
        layout: 'brothel',
        width: 62,
        height: 44,
        floorsPerDungeon: 7,
        hpPerFloor: 0.18,
        fovRadius: 7,
        corridorWidth: { min: 2, max: 3 },
        extraCorridorRate: 0.35,
        enemiesPerFloor: { min: 4, max: 6, perFloor: 0.3 },
        packSize: { min: 1, max: 2 },
        reinforce: { everyTurns: 24, maxEnemies: 10, minPathDist: 10 },
        aggroRange: 10
      },
      climaxFee: 0.25,           // お代：果てるたびに、持っているお金のこれだけ
      nominateDensity: 30,       // 「指名待ち」の扉を開けた：経験値の濃さ +（そのうえ、見とれて 1 ターン動けない）
      mirrorHits: 2,             // 鏡張りの壁は、体当たり 2 回で割れて曇る
      mirrorFee: 15,             // 弁償代（× 階）。足りない分は、体で払う（MP ×2）
      grandMirrorFee: 100,       // 大きな姿見の弁償代（× 階）。割ると、その階の鏡がぜんぶ曇る
      barrierMirrorRange: 3,     // 主人公から鏡まで、このマス以内で張られた結界は、鏡に映ってもう 1 組できる
      // 呼び鈴：鳴らすと近くの子が来る（noise マス）。代わりに、ボーイさんがお世話してくれる：MP 回復・チップ（tip × 階）・階段の場所
      bell: { noise: 10, mpHeal: 0.15, tip: 20 }
    },
    // ステージ5：夢魔の寝室（夢のいちばん深いところ）。4 階
    boudoir: {
      enemyLevelAdd: 10,
      memoryBias: 0.5,           // 負け癖 1 段ごとに、その子の出やすさ +50%（甘い思い出）
      dungeon: {
        layout: 'boudoir',
        width: 64,
        height: 46,
        floorsPerDungeon: 4,
        hpPerFloor: 0.27,        // （仮）夢魔の寝室は、あとで個別に決める
        fovRadius: 6,
        corridorWidth: { min: 2, max: 2 },
        extraCorridorRate: 0.3,
        enemiesPerFloor: { min: 3, max: 5, perFloor: 0.5 },
        packSize: { min: 1, max: 2 },
        reinforce: { everyTurns: 28, maxEnemies: 8, minPathDist: 10 },
        aggroRange: 9
      },
      // 移ろう通路：通路は 2 組。両方開いている shiftEvery ターン → 片方の組が消える closeTurns ターン → … をくり返す（部屋はそのまま）
      shiftEvery: 12,
      closeTurns: 8,
      // 目覚めのしるし：need 個踏むと出口が現れる。それより多く踏むと、出口が近くへ移る
      wake: { need: 2, tiles: { min: 3, max: 4 } },
      // 夢の深さ：経験値の濃さ depthDensity で最も深い。深いほど、出口は遠くに現れる（minDist〜maxDist マス）
      depth: { depthDensity: 900, minDist: 6, maxDist: 34 },
      // 偽の出口：踏むと「起きた……と思った？♡」。遠くの部屋へ戻され、ambush 体に囲まれる。濃さ +density
      fakeExit: { min: 2, max: 2, ambush: 2, density: 60, minPathDist: 12 }
    }
  },
  dungeon: {
    width: 66,
    height: 46,
    floorsPerDungeon: 5,
    hpPerFloor: 0.2,                  // 1 階深くなるごとに、敵の HP +20%（階の少ないステージほど大きい）
    // 複数の敵に囲まれやすいよう、広めの部屋と大広間、幅の広い通路にする
    rooms: { min: 6, max: 9, attempts: 120, minSize: 6, maxSize: 11 },
    halls: { min: 1, max: 2, minW: 13, maxW: 17, minH: 9, maxH: 12 },   // 大広間
    corridorWidth: { min: 2, max: 3 },
    extraCorridorRate: 0.5,
    fovRadius: 7,
    roomLit: true,
    enemySpecies: ENEMIES.filter((enemy) => !enemy.npcOnly).map((enemy) => enemy.id),   // 堕ちた冒険者（npcOnly）は、ふだんは出ない
    defaultSpawnWeight: 1,            // 出現率の標準（デバッグ設定の「敵ごとの出現頻度」で上書き）。階・格・群れ・前に出た種族などは見ない
    // 個体ごとの重み。デバッグ画面で指定した敵は、その値で上書きできる。
    enemiesPerFloor: { min: 3, max: 4, perFloor: 0.5 },   // 階が深いほど perFloor ずつ増える
    packSize: { min: 1, max: 2 },     // 敵は1〜2体ずつ（固まりすぎない）
    packSpread: 9,                    // 群れどうしは、このマス数以上離す
    repeatPenalty: 0.2,               // 同じ階で同じ種族が続かないよう、出た種族の重みにこの倍率（援軍にも効く）
    // 満遍なく出す：これまでに出会った回数（persistent.spawnSeen）が、同じ格（ふつうの子／強敵）の平均より少ない子ほど出やすい
    //   倍率 = ((平均 + k) / (回数 + k)) ^ power を min〜max に。特別な階・ステージのよく出る子で偏っても、遊ぶうちに均される
    spawnBalance: { enabled: true, k: 4, power: 1, min: 0.25, max: 4 },
    runRepeatPenalty: 0.5,            // 同じ冒険の前の階に出た種族も、少し出にくい
    samePackChance: 0.35,             // 2体の群れが、同じ種族どうしになる確率（こすり合わせが起きやすい）
    relatedPackChance: 0.4,           // 群れの仲間が、頭と関連のある敵（enemyGroups.js）になる確率
    packRadius: 2,
    // 時間がたつと、見えない所から敵が増える（maxEnemies まで）
    reinforce: { everyTurns: 30, maxEnemies: 7, minPathDist: 10 },
    // 拘束されると、声を聞きつけた敵が見えない所から来る。bindAggroRange 以内の敵も気づいて寄ってくる
    bindCall: { chance: 0.25, min: 1, max: 1, cooldownTurns: 40, minPathDist: 5, maxPathDist: 12 },   // 拘束の声を聞きつけて来る子（chance で 1 人。来たら cooldownTurns は来ない）
    bindAggroRange: 18,
    // 大広間の待ち伏せ：入ると MP が mpRestore だけ戻り、縁に min〜max 体の敵が現れる
    ambush: { min: 3, max: 5, minDistance: 4, mpRestore: 0.25 },
    enemyMinDistance: 7,
    aggroRange: 9,
    wanderChance: 0.5,
    allies: []   // 僧侶ちゃんは、いったん出さない（戻すときは ['priest']）
  },
  // 接敵したら、自分のターンと敵のターンをはっきり分ける（連打の誤動作を防ぐ）
  turn: {
    stunShowSec: 0.9,         // 行動不能で流れるターンは、これだけ長く「動けない」を見せてから流す
    engageRange: 2,         // 見えている敵がこのマス以内にいたら「接敵」
    bannerSec: 0.9,         // 「自分のターン」の表示
    inputLockSec: 0.4,      // 自分のターンになってから、この秒数の入力は受け付けない（連打の残りを捨てる）
    comboMax: 3             // 連撃が続けて起こる上限
  },
  explore: {
    moveSec: 0.12,
    tapWindowSec: 0.2,
    diagonalGraceSec: 0.05,
    mergeSec: 0.06,
    cameraFollow: 14,
    bannerSec: 2.5,
    minimapScale: 3,
    revealStairsTurns: 100,   // 同じ階でこのターン数を過ぎると、ミニマップに次の階段が出る（floorPressure.warnTurn の警告と同じとき）
    bumpIntervalSec: 0.5,
    combatSec: 0.22
  },

  // ---- 画面表示 ----
  floatLog: {
    maxLines: 7,
    minorLifeSec: 5,
    majorLifeSec: 9,
    fadeInSec: 0.2,
    fadeOutSec: 1.2,
    rankFade: 0.14,
    slideSpeed: 12,
    maxPerSec: 3,
    mergeWindowSec: 3,
    queueMax: 20,
    historyMax: 100,
    fontPx: 16,
    majorFontPx: 19,
    lineGapPx: 6,
    leftMarginPx: 20,
    bottomMarginPx: 24,
    outlinePx: 3
  },
  kissMark: {
    max: 10,
    popSec: 0.12,
    fadeOutSec: 16,
    minDistance: 90,
    sideBias: 0.3,
    sizePx: 240,
    fadeHoldSec: 4
  },
  cursor: { heartColor: '#ff4fa3', size: 32 },
  // 吸われた経験値のポップアップの大きさ：主人公が次のレベルに上がるのに必要な経験値に対する割合で決める
  //   smallRatio 以下で最小、bigRatio で最大（そのあいだは対数で伸びる）
  // normalMaxT：経験値ドレインが主体の技・絶頂のほかは、ポップアップの大きさをここまで（いちばん大きな文字は出さない）
  expPopup: { mergeSec: 0.25, smallRatio: 0.005, bigRatio: 0.5, normalMaxT: 0.68 },
  // 拘束中、拘束役がときどき特殊技（射程 1 の技だけ。遠距離の技は使わない）を使い、追加で吸う
  boundSpecial: {
    // 遠距離の技も使う。そのときは「ゼロ距離」で放つ（ゼロ距離投げキッスなど）。zeroRangeMul はそのときの吸う量
    zeroRangeMul: 1.3,
    chancePerSec: 0.09,      // 拘束役ひとりあたり、1秒ごとの確率
    cooldownSec: 9,          // 同じ子が次に使えるまで
    gapSec: 3.5,             // 拘束全体で、続けて使われない間
    // 拘束中に、拘束技も使ってくる（使う技のうち、この割合）。使うと、しばらくその子の吸うリズムが速く・深くなり、技ごとの効果がある
    bindShare: 0.4,
    bindSurgeSec: 7,         // 速く・深くなる時間
    bindSurgePulseMul: 1.7,  // 吸うリズムの速さ
    bindSurgeDrainMul: 1.6,  // 1回に吸う量
    // 部位ごとの効果
    bindEffects: {
      mouth: { expRate: 0.25, cond: 1.5 },     // 深いキス：経験値をひと息に吸う・その子の蓄積デバフ
      bust: { surrender: 0.2 },                // 沈み込み：身を任せる度合い
      hand: { pushback: 0.3 },                 // 指絡め：脱出の進みが戻る
      hip: { mpRate: 0.14 },                   // 重圧：MP をまとめて搾る
      foot: { escalateSec: 10 }                // 踏みしだき：吸う量のエスカレートが一気に進む
    },
    mpMul: 2.2,              // その技の MP の割合に掛ける（基礎値 battle.mpDrainBase）
    expMul: 2.2,             // その技の経験値の割合に掛ける（技に経験値が無ければ、MP の割合の半分）
    condMul: 0.5             // その技の蓄積デバフ
  },
  // 誘惑に続けて乗る（選択肢で受け入れる・見せつけの誘いで触れる）。断ると数え直し
  temptStreak: {
    count: 3,                // この回数続けて乗ると、その子に即座に拘束され、吸われる
    captureDelaySec: 0.7,
    drainMul: 1.6            // そのときの拘束で吸われる量
  },
  // 誘惑に乗って拘束に入ったときの代償（選択肢で受け入れた拘束・3回続けて乗った拘束）。streak は3回続けて乗ったときの強さの倍率
  temptBind: {
    escapeMul: 1.35,         // 脱出に必要なもがき
    surrender: 0.2,          // はじめから身を任せている度合い
    escalateStartSec: 8,     // 吸う量のエスカレートが、この秒数ぶん進んだところから始まる
    noEscapeMp: true,        // 抜け出しても MP が戻らない
    loseHabitChance: 0.35,   // その子への負け癖（3回続けたときは必ず）
    streakMul: 1.6
  },
  // 拘束中に、拘束役のチャームポイントへ自分から触れる（背後から抱きついている子には届かない）。デメリットしかない
  boundTouch: {
    mashGuardSec: 0.6,       // もがいた直後（連打中）のクリックは、触れずにもがきとして数える
    cooldownSec: 0.9,        // 続けて触れられるまでの間
    mpRate: 0.05,            // 吸われる MP（× battle.mpDrainBase）
    expRate: 0.18,           // 吸われる経験値（× battle.expDrainBase）
    chainPer: 0.15,          // 同じ拘束で触れるたびに +15%（最大 chainMax 回ぶん）
    chainMax: 6,
    stackPer: 0.06,          // 触れた回数だけ、この拘束で吸われる量がずっと増える
    stackMax: 0.6,
    pushback: 0.12,          // 脱出の進みが、必要回数のこの割合だけ戻る
    surrender: 0.05,         // 身を任せる度合い
    condGain: 0.8,           // その子の蓄積デバフ
    resistDrop: 1,           // その部位の耐性（永続）
    loseChance: 0.08,        // その子への負け癖
    critChance: 0.2,         // フラッシュバック（クリティカル）。柔らかさで上がる
    perkGrowChance: 0.2,     // 触れさせた子の永続能力が上がる
    blissSec: 3,             // 触れたあと、甘い演出が強まる時間
    lowMpWhisperRatio: 0.25  // MPがこの割合を下回ると、拘束役が囁く
  },
  // 前に負けた敵と再会したときの煽り。負けた回数がこの数以上で、段階が上がる
  encounterTaunt: { tiers: [1, 3, 6] },
  // 堕ち度の表示（ハートの刻印）。mood が最大のとき、画面の縁がこの濃さで桃色に染まる
  corruptionUi: { x: 16, y: 160, edgeAlpha: 0.14 },
  // 強くなった敵の頭上のハート（上位技 2、進化した技 1つにつき 1、敵の成長 levelsPerHeart ごとに 1）
  enemyPower: { advanced: 2, evolvedSkill: 1, levelsPerHeart: 3, max: 5 },
  // 敵の戦い方（data/enemyStyles.js）。weights：行動の重みの倍率（attack・bind・special・idle・move）／tough：受けるダメージの倍率
  //   強み（battle/skillTypes.js）：bindEscapeMul・bindDrainMul 拘束の脱出に必要な数・吸う量／condMul 技で溜まる蓄積デバフ／rangeAdd 離れて使う技の射程
  enemyStyle: {
    rush: { weights: { attack: 1.4, bind: 1.3, special: 0.8, idle: 0.3 }, tough: 1.2, extraStepFrom: 3, primedBindMul: 3 },   // 突進が当たった次の一手は、捕まえにくる
    keep: { weights: { special: 1.8, bind: 0.6, attack: 0.7 }, retreat: 2.2, holdMoveMul: 0.3, rangeAdd: 1, bindDrainMul: 0.8 },   // 隣：下がる重み retreat／2 マス先：近づく重み ×holdMoveMul
    ambush: { triggerDist: 3, pounceBindMul: 4, pounceSteps: 1, weights: { bind: 1.3 }, pounceEscapeMul: 1.5 },   // 主人公が triggerDist 以内に来るまで動かない。飛びつきで始まった拘束は抜けにくい
    cling: { weights: { bind: 2.0, idle: 0.4 }, aggroAdd: 6, recatchTurns: 6, recatchEscapeMul: 1.6 },   // 抜け出されて recatchTurns 以内に捕まえ直すと、追いすがりの拘束
    tease: { weights: { idle: 2.2, special: 1.3, attack: 0.7 }, showOffMul: 1.8, driftChance: 0.3, burnSkillMul: 1.3 },   // 焼き付いている間は、その子の技 ×burnSkillMul
    tank: { weights: { attack: 1.5, idle: 0.5 }, tough: 0.65, restEvery: 3, bindEscapeMul: 1.4, bindDrainMul: 1.25 },   // restEvery 回に 1 回、歩くのを休む
    caster: { weights: { special: 2.2, bind: 0.5, attack: 0.7 }, tough: 0.9, condMul: 1.3 },
    pack: { gatherRange: 3, gatherChance: 0.6, allyTough: 0.7, joinMarginAdd: 1 },                         // 仲間が隣にいると、受けるダメージ ×allyTough。拘束に加わりに来る距離 +joinMarginAdd
    stalker: { backRange: 3, weights: { bind: 1.2 } },
    shy: { fleeHp: 0.45, retreat: 4, moveMul: 0.2, weights: { special: 1.4 }, tough: 1.1, farFrom: 3, farMul: 1.3 },   // farFrom マス以上離れて使う技 ×farMul
    tempter: { temptMul: 2.5, showOffMul: 1.6, weights: { special: 1.2 } }
  },
  // 新しい行動予告（battle/combatIntents.js）
  //   chargeLine：突進の通り道から外れると空振り、whiffStun ターン動けない
  //   pincer：挟み撃ち（styles の子が、近くの仲間と）／cover：かばう（仲間の HP が allyHp を切ったら）
  //   chargeUp：溜めの大技（turns ターン溜めて、威力 ×powerMul・蓄積デバフ ×condMul。回避できない。溜めの間に最大 HP の breakRate を削ると崩れる）
  //   callAllies：仲間を呼ぶ（range マス以内の子を maxCall 人まで呼び寄せ、足りなければ spawn 人の援軍）／primp：おめかし（技 ×mul、上限 cap、max 回まで）
  //   snatch：ポーチを狙う（itemSnatch.chance × chanceMul、styles の子は ×styleMul）／flee：逃げる（恥ずかしがりは shyHp、ほかは anyHp を切ると anyChance で。escapeDist 離れたら逃げきって HP を healRate まで回復）
  intentPlus: {
    chargeLine: { whiffStun: 1 },
    pincer: { chance: 0.5, styles: ['pack', 'cling'] },
    cover: { chance: 0.7, allyHp: 0.5, heroDist: 3, styles: ['pack'] },
    // 溜めた大技は避けられない（離れるか、崩すしかない）。届く範囲は rangeAdd だけ広がる。頭上に技の名前と届くマス数、床に届く範囲が出る
    chargeUp: { chance: 0.22, styles: ['tank', 'caster'], turns: 2, breakRate: 0.4, powerMul: 5, condMul: 3, rangeAdd: 1, statusTurns: 2 },
    callAllies: { chance: 0.15, styles: ['pack'], range: 10, maxCall: 2, spawn: [1, 1], cooldownTurns: 8 },
    primp: { chance: 0.08, styles: ['tease', 'tempter'], mul: 1.25, cap: 2, max: 2 },
    snatch: { chanceMul: 1, styles: ['stalker'], styleMul: 3 },
    flee: { shyHp: 0.45, anyHp: 0.25, anyChance: 0.25, steps: 2, escapeDist: 5, healRate: 1 }
  },
  // 技の型（data/skillRevamp.js・battle/skillTypes.js）
  //   back：背後技（背後から ×backMul・正面から ×frontMul）／deepen：その気が深まるときの、残りターンの上限
  skillTypes: {
    back: { backMul: 2, frontMul: 0.6 },
    deepen: { maxTurns: 8 },
    fog: { radius: 2.2 }     // 夢の霧：見えている半径（マス）
  },
  climaxSe: { delays: [0, 0.5] },   // 絶頂の音（climaxBurst）を鳴らすタイミング（秒）。重ねて鳴らす
  bgm: { fadeSec: 1.2, synthWhileLoading: false, layerGain: 0.9, layerBpm: 76 },   // BGM の切り替えのフェード（曲は public/assets/bgm/<explore|bound>.ogg など）。layer*：状況で重ねる音
  footsteps: { enemyRange: 6, enemyIntervalSec: 0.08 },   // 敵の足音が聞こえる距離（マス）と、鳴らす最短間隔
  // レベル表示（画面座標）。吸われた分の残像と、吸い出されるハートの量
  levelHud: {
    x: 326, y: 62, radius: 34,
    ghostHoldSec: 0.35, ghostShrinkPerSec: 0.6,
    bigDrainRatio: 0.3,       // 必要EXPのこの割合を一度に吸われると、演出が最大
    particleMin: 4, particleMax: 18,
    downSec: 1.8,
    drainSeIntervalSec: 0.35  // 吸われる音を鳴らす最短の間隔
  },   // 敵の経験値ポップアップを、この秒数のあいだ合算して1つにする
  fx: {
    kissMarkQuality: 2,
    shake: { px: 4, sec: 0.2 },
    tintAlpha: 0.22,
    tintSec: 0.7,
    tintMinSec: 1.5,
    heart: {
      max: 120,
      basePx: 88,
      color: '#ff4fa3',
      lifeMin: 2.4,
      lifeMax: 3.8,
      riseMin: 42,
      riseMax: 88,
      swayPx: 18,
      popSec: 0.22
    },
    bound: { strapAlpha: 0.28, pulseAlpha: 0.2 }
  },
  flashbackFx: {
    minGapSec: 2.2,
    erectTurns: 3,
    inputLockSec: 0.35,
    riseSec: 0.3,
    holdSec: 0.5,
    durationSec: { touch: 1.3, strong: 1.7, rematch: 1.5, bind: 1.5 },
    kindScale: { touch: 0.85, strong: 1, rematch: 0.95, bind: 1 },
    reducedScale: 0.6,
    warp: { enabled: true },
    art: {
      sizePx: 620,
      alpha: 1.0,
      echoAlpha: 0.4,
      echoCount: 2,
      echoLagSec: 0.14,
      pushIn: 0.12,
      pulseHz: 1.1,
      pulseAmp: 0.02,
      driftPx: 14,
      glowAlpha: 0.28,
      outputPx: 512
    },
    hearts: {
      beats: 2,
      beatGapSec: 0.2,
      popAmp: 0.22,
      popAttackSec: 0.05,
      popDecaySec: 0.3,
      sizePx: 280,
      fillAlpha: 0.16,
      lineAlpha: 0.55,
      lineWidthPx: 5,
      ringAlpha: 0.4,
      ringMaxPx: 560,
      ringLifeSec: 0.7,
      smallCount: 14,
      smallSizePx: [14, 30],
      smallReachPx: [180, 340],
      smallLifeSec: 1.0,
      smallAlpha: 0.75
    },
    full: {
      blurPx: 4,
      invert: 0.15,
      desaturate: 0.4,
      dim: 0.3,
      warpScale: 12
    },
    reduced: { artAlpha: 0.35 }
  },
  stage: {
    maxDt: 0.25,
    bannerCategories: ['special', 'bind', 'attack'],   // 普通の攻撃も技名を出す
    defaults: {
      attack: { flashSec: 0, durationSec: 0.35, hitAt: 0.05 },
      special: { flashSec: 0.25, durationSec: 0.8, hitAt: 0.1 }
    },
    banner: { y: 96, minWidthPx: 360, fontPx: 34, subPx: 18, holdMinSec: 1, fadeInSec: 0.12, fadeOutSec: 0.3, slidePx: 40 },
    flash: { localAlpha: 0.35, veilAlpha: 0.08, radiusPx: 150 }
  },
  temptation: {
    // 選択肢（受け入れる／拒否する）を出す技。戦闘のテンポのため、わざと受けても不自然でない技だけ（見る・聴く・受け止める）。
    //   ほかの子の誘いの技は、選択肢を出さずに、ふつうの技として当たる（技の刷新で差し替える。docs/skill-revamp-plan.md）
    choiceSkills: [
      'mikuBlowKiss',        // ミクちゃん：投げキッス（受け止める）
      'lookAtMe',            // 控えめアイドル：わたしを見てください（見つめる）
      'peachBreath',         // 黒髪リボンちゃん：桃色の吐息（吸い込む）
      'lullaby',             // 夢見のお姉さん：ねんねの子守唄（聴く）
      'sweetBlessing',       // 天使ちゃん：あまあま祝福（受け取る）
      'privateDanceOffer',   // ベールの踊り子：踊りを見ていく
      'sakuraStorm',         // 見返りの妖女：振り向いた後ろ姿を見る
      'stillWatching',       // むちむち小悪魔：見とれ続ける
      'lookAwayQ',           // 強引な桃髪メイド：目を逸らすか
      'frontRowOffer'        // 堕ちた駆け出しアイドル：最前列で見る
    ],
    warningSec: 3,
    timeoutSec: 6,
    preludeSec: 1.8,          // 技名 → 敵の誘惑を見せてから、選択肢の画面を出すまで
    replySec: 1.1,            // 選んだあと、返事の台詞を見せる時間
    beatSec: 0.95,            // 選択肢の画面の鼓動の間隔
    beatWarnSec: 0.6,         // 3秒経過後の鼓動の間隔（速くなる）
    portraitAlpha: 0.76,
    edgeWidthPx: 72,
    acceptDrainMul: 1.25,
    timeoutDrainMul: 1.8,
    acceptCondMul: 2.0,       // 受け入れたときの、蓄積デバフの増え方
    timeoutCondMul: 2.3,      // 時間切れ（自動受容）。受け入れより少しだけ多い
    resistEvadeBonus: 0.55,   // 「避ける」を選んだときの回避率の上乗せ（必ず避けられるわけではない）
    cooldownTurns: 4,         // 同じ敵が選択肢を出せるようになるまでのターン数
    // 迷ったら負け：誘いの前置き（preludeSec）の間に攻撃・移動などをすれば、その場で振り払える。手が止まったら、選択肢の画面が開く
    // 体が覚える（この冒険のあいだ、種族ごと）：
    //   受け入れた（時間切れ・わざとを含む）子ほど、誘いが早く（cooldown ×acceptCooldownMul）、しつこく（誘いの技の重み +weightPerAccept/回、maxStack 回まで）なり、
    //   誘い文句も、勇者の迷いを見透かす台詞に変わる。
    //   一度も受け入れずに sulkAfter 回振り払われた子は、すねて、この冒険ではもう誘ってこない（普通に技を使ってくる）
    memory: { acceptCooldownMul: 0.5, weightPerAccept: 0.5, maxStack: 3, sulkAfter: 3 },
    shrugGraceSec: 0.35,      // 前置きが出た直後のこの秒数は、振り払いに数えない（自分のターンの連打の残り）
    evolveManualAccept: 3,    // 自発的受容の累計で技が進化する回数
    evolveTimeoutAccept: 4,   // 時間切れ受容の累計で技が進化する回数
    // 離れた所からの誘惑を受け入れたとき：技が強く効き、自分から歩み寄ってそのまま拘束される
    rangedAccept: { drainMul: 1.7, condMul: 1.6, bindDrainMul: 1.5, surrender: 0.35, stepSec: 0.22, maxSteps: 10 },
    // わざと当たる（投げキッス・セクシーポーズのような、見とれて受けてしまう技）。その子は続けて使ってきて、3回続けると魅了されて拘束される
    deliberate: { drainMul: 1.6, condMul: 2.4, chainSec: 1.3, captureAt: 3 }
  },
  buffs: {
    durationTurns: 20
  },
  // 冒険者（味方の NPC。data/adventurers.js / battle/combatAdventurer.js）
  adventurer: {
    hitShare: 0.1,            // 冒険者の攻撃が当たると、女の子の最大 HP のこれだけを削る（倒せはしない。拘束されたら無力なのは変わらない）
    spawnChance: 0.8,         // 階に、冒険者が居合わせる確率
    countWeights: [0.5, 0.35, 0.15],   // 1 人・2 人・3 人の重み（最大 3 人）
    maxAlive: 4,              // 階にいる冒険者は、これまで（敵がまとめて湧くときに、いっしょに来る分も含めて）
    crowdChance: 0.6,         // 敵が 2 体以上まとめて湧いたとき（大広間の待ち伏せ・拘束の声など）、冒険者もいっしょに来る確率
    crowdCount: [1, 2],       // そのときに来る人数
    girlChance: 0.35,         // 女の子の冒険者である確率
    minHeroDist: 8,           // 階の始まりから、これだけ離れた所に居る（敵が複数いる所のそば）
    level: [100, 999],        // 冒険者のレベル（吸われるほど下がる）
    threatRange: 4,           // これ以内に女の子がいると、逃げる（勇気があれば向かっていく）
    followRange: 3,           // 主人公と出会ったあと、これより離れたら付いてくる
    // 助けた：女の子に迫られた（捕まった）あと、主人公のそば（rescueRange マス以内）で、冒険者のまわり clearRange マスに女の子がいないまま safeTurns ターン過ごすと、お礼をして帰っていく
    //   冒険者の足元に「助けて！」「そばに来て」「安心まで あと N ターン」が出る（ui/adventurerLabels.js）
    rescue: { rescueRange: 3, clearRange: 3, safeTurns: 2, gold: [40, 90], mpRate: 0.3, items: 1 },
    huntRange: 6,             // 敵が冒険者を狙うのは、これ以内の見えている冒険者
    huntCloserChance: 0.85,   // 冒険者のほうが主人公より近いとき、冒険者を狙う確率
    huntAnyChance: 0.25,      // 主人公のほうが近くても、冒険者を狙う確率
    maxBinders: 3,            // ひとりの冒険者を、同時に吸える子の数（群がる）
    swarmStepSec: 0.6,        // 冒険者が捕まっている間、その冒険者を狙っている子は、ターンを待たずにこの間隔で 1 歩ずつ群がってくる
    // 捕まると、こすり合わせのようにリアルタイムで吸われる。離れても・主人公が拘束されても続く
    drainSec: [40, 60],       // 吸い尽くされるまでの秒数（冒険者の vigor を掛ける）
    pulseSec: 1.5,            // 吸い上げの演出・吸った子の成長の間隔（はじめ）
    pulseQuicken: 0.5,        // 吸い尽くす直前には、間隔がこれだけ短くなる（1.5 秒 → 0.75 秒）
    escalatePow: 2.2,         // だんだん激しくなる：吸われた割合 = (経った時間 / drainSec)^これ。はじめは少しずつ、終わりほど一気に
    joinMul: 0.6,             // 二人目が加わると、これだけ速くなる
    fallenMul: 1.5,           // 堕ちた子（元・冒険者）は、冒険者の弱いところを知っていて速く吸う
    growPerLevel: 0.6,        // 吸った子が得る経験値（冒険者から吸ったレベル 1 につき。上位技を覚えるまでの分など）
    levelPerNpcLevel: 0.1,    // 吸った子のレベル：冒険者から吸ったレベル 1 につき、これだけ上がる（Lv500 の冒険者を吸い尽くすと +50）
    // 経験値のポップアップ：主人公の経験値の単位で見せる。いちばん激しいときの 1 回が、主人公のレベル popupLevels 段分
    popupLevels: 3,
    // 吸っている間、秒数ごとに吸っている子が強くなる（こすり合わせの段階と同じ形。見入られていると早く進む）
    stageEverySec: 10,
    stageBoosts: [
      { kind: 'level', gain: 4 },                // レベルが上がる
      { kind: 'power', mul: 1.2 },               // 吸う力が強くなる（bondPower）
      { kind: 'guard', mul: 0.85 },              // 体が丈夫になる（HP ×1/0.85。重なる）
      { kind: 'skill', mul: 1.3 },               // 吸った部位の技が強化（bondSkillMul）
      { kind: 'level', gain: 6 }                 // さらにレベルが上がる（これ以降はくり返し）
    ],
    releaseOnHit: true,       // 吸っている子に攻撃を当てると、冒険者を放す
    stunAfterRelease: 1,      // 放された冒険者は、このターン数ふらついて動けない
    downTurns: 2,             // 吸い尽くされてから、消える（女の子は堕ちる）までのターン数
    fallLevelAdd: 2,          // 堕ちた子のレベル：吸った子のレベル＋これ
    lineEverySec: [7, 11],    // 吸っている子が、主人公に見せつける一言（見えているとき）
    // 見入る：吸われている冒険者にカーソルを合わせ続けると、見入ってしまう（pairBond の見とれと同じ形）
    watch: {
      graceSec: 0.8,          // カーソルを合わせてから、見入るまで
      mpPerSec: 0.012,        // 最大MPのこれだけが毎秒抜けて、吸っている子へ
      densityPerSec: 0.8,     // 経験値が濃くなる（毎秒）
      condPerSec: 0.6,        // 吸っている子の蓄積デバフ（毎秒）
      speedMul: 2.5,          // 見入っているあいだは、吸われる速さがこの倍に（見入るほど、早く堕ちる）
      lineEverySec: 5         // 吸っている子が、見入っている主人公に一言（この秒数ごと）
    }
  },
  // 堕ちた冒険者の特別な能力（enemies.js の fallenAbility。battle/combatAdventurer.js / dungeon/exploration.js）
  // どの子も「元・冒険者」：冒険者をまっさきに狙い（狙う範囲 +2）、速く吸う（adventurer.fallenMul）
  // エリート個体：ときどき現れる、オーラをまとった子（battle/combatElite.js）。種族ではなく、その個体だけ
  elite: {
    floorChance: 0.3,         // 階の始まり：出た子のうち 1 人がエリートになる確率
    perFloor: 0.12,           // 深い階ほど、この分ずつ出やすい
    secondMul: 0.35,          // 2 人目のエリート（1 人目が出たときだけ）は、確率がこの倍
    maxPerFloor: 2,           // 1 つの階に、同時にいるエリートの上限
    reinforceChance: 0.08,    // 援軍・声を聞きつけて来た子が、エリートである確率
    toughMul: 0.6,            // みなタフ：HP ×1/0.6（約 1.7 倍。受けるダメージは減らない）
    minDamageMul: 0.35,       // 硬さの下限：エリート・鉄壁・守護・しぶとさ・戦い方がどれだけ重なっても、受けるダメージはこれより減らない（どの子にも）
    traitCount: { second: 0.35, third: 0.15, perFloor: 0.05 },   // 能力の数：2 つ目・3 つ目がつく確率（深い階ほど +perFloor）
    traits: {
      swift: { name: '俊足', desc: '主人公が離れていると、1 ターンに 2 歩迫ってくる', extraStepFrom: 2 },
      allure: { name: '魅惑の香', desc: '近く（2 マス）にいるだけで、毎ターン MP が漏れ、その子の蓄積デバフが溜まる', range: 2, mpRate: 0.03, cond: 4 },
      caller: { name: '呼び声', desc: '主人公を見つけると、仲間を呼び寄せる（1 回だけ）', sightRange: 7, count: [1, 2] },
      guardian: { name: '守護', desc: 'まわり（2 マス）の女の子の HP が増える（×1.4）', range: 2, damageMul: 0.7 },
      leech: { name: '吸精', desc: '拘束・技で吸う量が 1.5 倍', mul: 1.5 },
      elusive: { name: '幻惑の身のこなし', desc: '主人公の通常攻撃を 30% でかわす', dodge: 0.3 },
      regen: { name: '再生', desc: '5 ターンごとに、最大 HP の 8% 回復する', everyTurns: 5, rate: 0.08 },
      thorns: { name: '甘い棘', desc: '通常攻撃を当てると、MP を吸い返され、その子の蓄積デバフが溜まる', mpRate: 0.04, cond: 2 },
      gaze: { name: '魅了の眼', desc: '3 マス以内で目が合うと、ときどき魅了される（1 ターン動けない）', range: 3, chance: 0.18, cooldown: 5 },
      lastWish: { name: '置き土産', desc: '倒すと甘い香りが弾け、MP が漏れて経験値が濃くなる', mpRate: 0.1, density: 60 },
      meromero: { name: 'メロメロボディ', desc: '通常攻撃を当てると、30% でメロメロになる（魅了：1 ターン動けない）', chance: 0.3, turns: 1 },
      veil: { name: '甘いヴェール', desc: '最初に受けた通常攻撃を 1 回だけ、ふわりと受け流す' },
      frenzy: { name: '昂り', desc: 'HP が半分を切ると、吸う量 ×1.6', below: 0.5, mul: 1.6 },
      gourmet: { name: '美食家', desc: '経験値が濃いほど、吸う量が増える（濃さ 100 ごとに +25%、最大 ×2）', per: 0.25, step: 100, max: 2 },
      packLeader: { name: '群れの長', desc: 'まわり（2 マス）の女の子が吸う量 ×1.3', range: 2, mul: 1.3 },
      beckon: { name: '手招き', desc: '3 マス以内にいると、ときどき 1 歩引き寄せられる', range: 3, chance: 0.25, cooldown: 3 },
      blowKiss: { name: '投げキッスの雨', desc: '見えていれば、離れていても 4 ターンごとに MP を 5% 吸う', everyTurns: 4, range: 6, mpRate: 0.05 },
      whisper: { name: '耳もとの囁き', desc: '3 マス以内にいると、毎ターン経験値の濃さ +3', range: 3, density: 3 },
      warp: { name: '神出鬼没', desc: '主人公が 4 マス以上離れていると、6 ターンごとにすぐそばへ現れる', minDist: 4, everyTurns: 6 },
      blindfold: { name: '目隠しの手', desc: '背後に回られると、ときどき目隠しされ、3 ターンの間、視界がまわり 1 マスだけになる', chance: 0.35, turns: 3, radius: 1, cooldown: 8 },
      shadowStep: { name: '影縫い', desc: '隣まで来ると、主人公の背後へ回り込もうとする', chance: 0.5 },
      stairGuard: { name: '階段番', desc: '階段の近くから離れない。降りようとすると、一度だけ引き止めて技を使ってくる', guardRange: 5, stayDist: 2 },
      hide: { name: '隠れんぼ', desc: '3 マスより離れていると見えない（マップにも映らない）', range: 3 },
      queenBee: { name: '女王蜂', desc: 'この子がいる間、階のほかの女の子が 2 ターンごとに最大 HP の 4% 回復する（先に倒すべき子）', everyTurns: 2, rate: 0.04 },
      soulScent: { name: '魂の残り香', desc: '倒すと、まわりに甘い香りが 30 ターン残る。踏むとその子の蓄積デバフが溜まり、MP が漏れる', turns: 30, radius: 1, cond: 3, mpRate: 0.03 }
    },
    expMul: 2,                // 倒したときの経験値 ×expMul
    goldMul: 2                // 倒したときのお金 ×goldMul
  },
  fallenAbility: {
    blessing: { range: 3, healPct: 0.08, everyTurns: 4 },   // 堕天の祝福：everyTurns ターンごとに、まわりの女の子（自分以外）の HP を癒やす
    fanService: { lureRange: 6, gazeStartMul: 0.4 }, // ファンサービス：男の冒険者は見とれて寄っていく。見つめると、すぐ目が離せなくなる
    hunter: { extraStepFrom: 2 },                    // 狩猟本能：獲物（主人公・冒険者）がこれ以上離れていると、1 ターンに 2 歩動く
    // ここから下は、冒険者を吸い尽くしたときに得る能力（data/adventurers.js の absorb）
    vigorous: { damageMul: 0.65 },                   // 戦士の体力：HP ×1/0.65
    evasive: { dodge: 0.3 },                         // 盗賊の身のこなし：主人公の攻撃をかわす確率
    noble: { levelMul: 1.25 },                       // 高貴な血：レベル ×1.25
    ironWall: { damageMul: 0.5 },                    // 鉄壁：HP ×2
    longReach: { rangeAdd: 2 },                      // 遠間の狙い：射程 2 以上の技の射程 +2
    scholar: { levelGain: 8 }                        // 叡智：上位技を覚え、レベル +8
  },
  priest: {
    expPerLevel: 120,
    maxHp: 120,
    actEveryTurns: 10,
    healRate: 0.05,
    defaultTargetRate: 0.3,
    maxBinders: 2,
    pulseSec: 3,
    pulseMp: 8,
    pulseExp: 6,
    hitMp: 12,
    hitExp: 9,
    mp0HpLossRate: 0.6,
    rescueHits: 6,
    charmMax: 100
  },
  // 強敵（第5弾・enemies.js の strong）：拘束は無い代わりに、仕掛けを使う。打たれ強く、1 階に 1 体まで
  strongEnemy: {
    minFloor: 2,          // この階から出る（1 階には出ない）
    maxPerFloor: 1,       // 1 階に出る数（双子は 2 人で 1 組）
    hpMul: 1.7,           // HP の倍率
    twinHpMul: 1.1        // 双子は 2 人いるので、ひとりずつは少しだけ
  },
  // 強敵の仕掛け（battle/combatGimmick.js）
  gimmick: {
    decoyPower: 0.35,     // 分身の技の強さ（本体の何倍）
    decoyBindChance: 0.8, // 分身は、隣にいると、この確率で抱きついて拘束してくる（ほかの子の拘束にも加わる）
    decoyBindDrain: 0.6,  // 分身に拘束されているときの、吸われる量（本体の何倍）
    stereoMul: 2.2,       // 双子が左右から挟んで囁くと
    heartCageAttackMul: 2,   // ラブハート結界の中では、主人公の攻撃が強い（押し切れる）
    reviveTurns: 5,       // 双子：片方が倒れてから、起こしにくるまで
    reviveHpRate: 0.5,
    missile: { speed: 1, max: 6 },
    zone: {
      sun: { mpRate: 0.03 },                       // 陽だまり：毎ターン MP が溶けて、鈍る
      wet: { drainMul: 1.3 },                      // 濡れた床：受ける吸い上げ ×
      mist: { mpRate: 0.02, density: 6 },          // 桃色の霧：経験値が濃くなる
      domain: { mpRate: 0.025, kneelChance: 0.3 }, // 女帝の領域：ときどき跪かされる（1 ターン動けない）
      heavy: { mpRate: 0.06, statusChance: 0.35 }  // むちむちの圧：隣にいると胸で押される
    }
  },
  // 敵どうしの相乗効果（data/enemySynergies.js・battle/combatSynergy.js）
  synergy: {
    range: 5,            // 二人がこのマス以内にいると効く
    inviteChance: 0.5,   // 階の始め：組み合わせの相方が一緒に出てくる確率（1 つの階で 1 回）
    maxInvites: 1,       // 1 つの階で、一緒に出てくる相方の数
    powerMul: 1.25,      // 昂ぶり
    guardMul: 0.75,      // かばいあい：HP ×1/0.75（約 1.33 倍）
    mendRate: 0.04,      // 癒やしあい：毎ターン、最大HPの
    soakGain: 0.8,       // 癖の上塗り：相方の蓄積デバフ
    gazeRange: 4,        // 目移り
    breathRange: 2,      // 二人の吐息
    breathMp: 0.03,
    avengeMul: 1.6,      // 仇討ち：技の倍率（ずっと）
    avengeHeal: 0.3,
    tasteDensity: 4,     // 味比べ：経験値が濃くなる量
    softTouch: 0.04,      // 柔らかさ自慢：拳で触れてしまう確率 +
    reviveTurns: 2,      // 支えあい
    reviveHp: 0.35,
    pincerMul: 1.6       // 挟み撃ち
  },
  // 強敵・第6弾（battle/combatWave10.js）
  wave10: {
    pairHpMul: 1.15,          // 双子（二人一組）のひとりずつの HP 倍率（体力を分け合う双子は 1.7 のまま）
    companionChance: 0.45,    // 組み合わせ技の相方（既存の子）が、一緒に出てくる確率
    // お尻のずっしり（尻の重み）：お尻がチャームポイントの子（妖精姫は除く）の技でたまる
    hip: { max: 5, drainPer: 0.07, stuckPer: 0.07, decayTurns: 4, nearRange: 3 },
    chain: { mpRate: 0.05 },                       // 手錠の鎖にぶつかると、しめつけられる
    leash: { mpRate: 0.07 },                       // リードの外へ行こうとすると、引き戻される
    share: { regenRate: 0.03, apart: 3 },          // 写し身：離れていると回復
    taste: { max: 5, perMark: 0.45, frenzyAdd: 2 },// 味見の印：1 つにつき、おかわりの威力 +
    stream: { range: 7, perTurn: 6, perAttack: 6, perDrain: 15, buzzAt: 100, buzzMul: 1.3, buzzTurns: 8 },
    kawarimi: { perFloor: 1 },
    smoke: { blind: 3 },
    wager: { turns: 5, goldBase: 60, goldPerFloor: 15, loseMpRate: 0.28, loseHip: 2 },
    steal: { pressChance: 0.75, pressMpRate: 0.12, bareMul: 0.6, fleeRange: 4 },   // 気まぐれ猫：取り返そうとすると、胸を押しつけてくる
    overtime: { range: 7, mul: 1.2 },
    beat: { range: 8, dropRange: 2, dropMpRate: 0.04, unmaskMul: 1.3, unmaskAt: 0.5 },
    seal: { order: ['attack', 'move', 'item'] },
    fox: { charmTurns: 1 },
    cling: { weaponMul: 0.5 },
    gazeTrap: { range: 3, mpRate: 0.05, lockChance: 0.35 },
    evasive: { dodge: 0.5 },
    quiz: { cageTurns: 4, wrongMpRate: 0.12, rightStun: 2 },
    sins: { per: 0.08, cap: 2.5 },
    kneel: { mpRate: 0.18 },
    tab: { perTurn: 8, range: 7, mpPerGold: 0.004 },
    drowsy: { max: 100, aura: 8, auraRange: 3, bed: 35, sleepTurns: 2 },
    command: { rushRange: 99 },
    zone: { spot: { mpRate: 0.04 } }
  },
  debug: {
    heroLevelMax: 9999,
    spatialLog: false,
    bindLog: false
  }
});

export default B;
