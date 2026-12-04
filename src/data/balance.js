// File: src/data/balance.js
// すべての暫定値はここに集約する。コードへ直書きしない。値は読み取り専用。
import { ENEMIES } from './enemies.js';
import { STAGE1B_SKILL_NUMS, STAGE1B_GIRL_CFG } from './stage1Girls.js';
import { STAGE2_SKILL_NUMS, STAGE2_GIRL_CFG } from './stage2Girls.js';
import { STAGE3_SKILL_NUMS, STAGE3_GIRL_CFG } from './stage3Girls.js';
import { STAGE4_SKILL_NUMS, STAGE4_GIRL_CFG } from './stage4Girls.js';
import { STAGE1_REWORK_CFG } from './stage1Rework.js';
/** ステージ 1 の作り直し（data/stage1Rework.js）を、girls.<子> に重ねる（凍らせる前に） */
function withStage1Rework(b) {
  for (const [id, cfg] of Object.entries(STAGE1_REWORK_CFG)) b.girls[id] = { ...(b.girls[id] ?? {}), ...cfg };
  return b;
}
function deepFreeze(obj) {
  for (const value of Object.values(obj)) {
    if (value && typeof value === 'object') deepFreeze(value);
  }
  return Object.freeze(obj);
}

export const B = deepFreeze(withStage1Rework({
  // ---- 描画 ----
  render: { logicalWidth: 1280, logicalHeight: 720, tilt: 0.78,
    // 遠近の見下ろし（2026-12-02。ui/perspective.js）：カメラは主人公の南（手前）の上。height 高さ・dist 後ろへの距離・focal 寄り・targetY 主人公が来る画面の高さ（割合）
    //   ahead / behind：描く奥行き（マス）・wallH：壁の高さ（ワールドの量）。いまはステージ 1・拠点だけ（ほかは tilt）
    persp: { on: true, webgl: true, height: 300, dist: 400, focal: 760, targetY: 0.68, ahead: 11, behind: 3, wallH: 176, mansionWallH: 184, brothelWallH: 184 } },   // 2026-12-03：壁・障害物を高く（奥が見えにくい）   // tilt：半 3D の傾き（ワールドの縦の縮み。1 で真上から。ui/viewZoom.js。2026-12-02）
  hires: { maxDpr: 2 },                    // 高解像度層の倍率の上限
  tile: { size: 64, spriteW: 64, spriteH: 96, anchorX: 32, anchorY: 96},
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
      threatAlpha: 0.16,   // 危険度（2026-11-29）：ふちの濃さの上乗せ（ふちの上限 capAlpha は同じ）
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
    // 2026-12-03：我慢の削り方を、なだらかに（経験値のドレインは上のまま）。mpLevelCurve：敵のレベルの伸び（drainLevel.enemyLevelMpMul）・
    //   mpWebSoft：スキルウェブの伸び（×m → 1 + ln(m)·mpWebSoft。drainLevel.softWebMul）
    mpLevelCurve: { max: 3.0, scale: 260 },
    mpWebSoft: 1.0,
    // 2026-11-27：MP は「我慢」になった（画面の言葉だけ。コードとセーブの名前は mp のまま）。我慢は削られるだけで、敵には渡らない
    //   （敵が育つのは、吸った経験値の分だけ）。経験値を吸う技（expRate）は、経験値を直接吸う
    mpDrainBase: 140,       // MP の吸収の基礎値（300 → 180 → 140：拘束の外でも、技で MP が尽きると果てるので、さらに緩やかに）。吸われる MP は「この値 × 各技の割合」（主人公の最大MP・レベルには比例しない）
    drainPulseMaxLevels: 2,    // 1 回の吸い上げ（パルス）で失うのは、レベル 2 段ぶんの経験値まで（絶頂の外。combatClimax.drainHeroExp）
    expDrainOutsideMul: 0.4,   // 絶頂の外で吸われる経験値の倍率（絶頂の外は抑えめ。絶頂でまとめて吸われる）
    // 間隔のあるパルス（拘束のリズム・技で果てるシーン）は、間隔に応じて上限が変わる：4 段 × 間隔 ÷ drainPulseRefSec
    drainPulseRefSec: 1.8,
    drainPulseLevelsRange: [1, 12],   // 間隔に応じた上限の、いちばん少ない・多い段数
    drainPulseFocusMul: 3,            // 経験値ドレインが主体の技（経験値を吸う割合が MP より多い）は、絶頂の外でも上限 ×3
    drainPulseClimaxMul: 30,          // 絶頂の最中は、上限を 30 倍に（たくさん吸われる。絶頂の外の上限を下げた分）
    drainPulseClimaxMax: 150,         // 絶頂の最中の上限（1 回で 150 段まで）
    // ドレインの上限は、冒険を始めたレベルに比例（2026-11-20）：上の段数は、始めたレベルが refLevel のときの値。
    //   始めたレベル ÷ refLevel 倍（minMul〜maxMul）。Lv1000 なら 0.2 倍（絶頂の最中 30 段まで）、Lv9999 なら 約 2 倍（約 300 段まで）。どれだけ少なくても 1 段
    drainCapByStartLevel: { refLevel: 5000, minMul: 0.01, maxMul: 2 },
    expDrainBase: 100,      // 経験値の吸収の基礎値。吸われる量は「この値 × 各技の割合 × 重なる堕落の倍率」（レベルによる換算はしない）
    regenRate: 0.01,
    hpToMpRate: 0.6,
    climaxHpMul: 0.3,     // 絶頂中の打撃で減る HP の倍率（緩やかに）        // 絶頂以外の打撃は HP を減らさず、最大HP比 × この率 の MP を奪う
    touch: { mpRate: 0.08, expRate: 0.05 }
  },
  enemy: {
    // 敵の HP：hpBase ×（1 + 階ごとの増え幅 ×（階 − 1））。増え幅はステージごと（dungeon.hpPerFloor。階の少ないステージほど大きい）。
    //   レベルでは増えない（主人公の攻撃力は weapons.*.attack。攻撃力 55 なら、HP 120 の子は 3 回で倒れる）
    hpBase: 100,
    levelUpHeal: 0.03,        // 吸って育ったとき、1 レベルごとに最大 HP のこれだけ回復（最大 HP は増えない）。2026-11-21：0.05 → 0.03
    levelUpHealCap: 0.12,
    levelPopupStep: 100,      // 女の子のレベルが上がったポップアップ・音は、この区切り（Lv100・200・……）を越えたときだけ     // 1 回の育ちで回復するのは、最大 HP のこれだけまで（一気に何十レベルも上がっても、全快しない）
    expBase: 30,
    expPerLevel: 12,
    absorbExpMultiplier: 2,
    climaxHealRate: 0.5,      // 主人公が絶頂したとき、絶頂させた子が最大 HP のこれだけ回復
    specialUnlockDrain: 50
  },
  // 技の数値
  skills: {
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
    // ---- シーフちゃん（docs/girls/thiefChan.md）----
    thiefPick: { hpRate: 0.08, mpRate: 0.06, range: 1 },                     // スリ
    thiefBackHold: { mpRate: 0.12, range: 1 },                               // 背面ホールド
    thiefSpillHold: { mpRate: 0.1, range: 1 },                               // 背後から抜き取る（こぼれ拘束）
    thiefKiss: { mpRate: 0.09, range: 3, evade: 0.25, allyCharm: 10 },       // 心盗みの投げキッス
    thiefPeek: { mpRate: 0.07, range: 3, evade: 0.2, allyCharm: 14 },        // 谷間のお宝ちらり見せ
    thiefShadow: { mpRate: 0.08, range: 4, evade: 0.1, backBonus: 1.3 },     // 忍び足の背後取り（ツリー）
    thiefSig: { mpRate: 0.16, range: 1, evade: 0.15, allyCharm: 12 },        // 胸の目隠しスリ（看板の技）
    thiefUltHold: { mpRate: 0.3, range: 1 },                                 // 全搾りの背面ホールド（最上位技）
    thiefUltHeart: { mpRate: 0.34, expRate: 0.04, range: 5, windup: true, evade: 0.1, allyCharm: 30 },   // 大怪盗のハート泥棒（最上位技）
    // ---- キス小悪魔（docs/girls/kissDevil.md）----
    kissPeck: { hpRate: 0.06, mpRate: 0.06, range: 1 },                                  // ちゅっ
    kissHug: { mpRate: 0.12, range: 1 },                                                  // 抱きしめキス
    kissTriple: { mpRate: 0.1, range: 4, evade: 0.35, allyCharm: 8 },                     // 投げキッス三連射（横によければ避けられる）
    kissHoming: { mpRate: 0.08, range: 6, evade: 0.1, allyCharm: 8 },                     // どこまでも追いかけキス（ツリー）
    kissVacuum: { mpRate: 0.26, expRate: 0.03, range: 1 },                                // 深吸いバキュームキス（動けない主人公にだけ）
    kissRain: { range: 5 },                                                               // 降りそそぐキスの雨（看板の攻め）
    kissAsk: { mpRate: 0.1, range: 3, evade: 0.2, allyCharm: 16 },                        // 「キスしてほしい？」（ツリー・誘い）
    kissPrison: { mpRate: 0.18, range: 4, windup: true, evade: 0.1, allyCharm: 24 },      // 閉じこめる、くちびるの檻（最上位技）
    kissSoul: { mpRate: 0.5, expRate: 0.06, range: 1 },                                  // 魂まで吸うバキュームキス（最上位技）
    kissStorm: { range: 5 },                                                              // キスの大嵐（最上位技）
    // ---- ももちゃん（docs/girls/peachGal.md）----
    peachRub: { hpRate: 0.05, mpRate: 0.07, range: 1 },                                   // すりすり
    peachCushion: { mpRate: 0.12, range: 1 },                                             // ももクッション
    peachSwing: { mpRate: 0.08, range: 3, evade: 0.25, allyCharm: 14 },                   // ももふりふりアピール
    peachMist: { range: 3 },                                                              // 甘い残り香ばらまき（ツリー）
    peachBeg: { mpRate: 0.1, range: 3, evade: 0.1, allyCharm: 18 },                       // 負けちゃお♡のおねだり（誘い）
    peachHurricane: { range: 4 },                                                         // ももの香りの大旋風（看板の攻め）
    peachDive: { mpRate: 0.36, expRate: 0.04, range: 3, windup: true, evade: 0.1, allyCharm: 24 },   // だいすき全力ダイブ（最上位技）
    peachTempest: { range: 5 },                                                           // ももの香りの大嵐（最上位技）
    peachTogether: { mpRate: 0.5, expRate: 0.06, range: 3, windup: true, evade: 0.05, allyCharm: 30 }, // ふたりで負けよ♡のおねだり（最上位技）
    // ---- メイドさん（docs/girls/jitoMaid.md）----
    maidStepOn: { hpRate: 0.07, mpRate: 0.06, range: 1 },                                  // お足元の確認
    maidKnee: { mpRate: 0.12, range: 1 },                                                   // 膝ぐりぐり
    maidReport: { mpRate: 0.06, range: 4, evade: 0.2 },                                     // 弱点の観察記録、読み上げ
    maidZone: { mpRate: 0.08, range: 3, evade: 0.25, allyCharm: 14 },                       // ちらり絶対領域
    maidTrip: { mpRate: 0.07, hpRate: 0.04, range: 3, evade: 0.15 },                        // 先回りの足払い（ツリー）
    maidSig: { range: 5 },                                                                  // 本日の弱点（看板の攻め）
    maidDeclare: { range: 4 },                                                              // 「あと 3 回で、果てます」（観察 4 から）
    maidUltLeg: { mpRate: 0.34, expRate: 0.04, range: 4, windup: true, evade: 0.1, allyCharm: 30 },   // 脚組みかえの見せつけ（最上位技）
    maidUltKnee: { mpRate: 0.3, range: 1 },                                                 // 全力の膝ぐりぐりご奉仕（最上位技・拘束）
    maidUltReport: { range: 5 },                                                            // 二重予告の本日の弱点（最上位技）
    // ---- 甘やかしお姉さん（docs/girls/sweetOnee.md）----
    sweetPat: { hpRate: 0.03, mpRate: 0.03, range: 1 },                                     // なでなで（吸う量はとても少ない）
    sweetHold: { mpRate: 0.1, range: 1 },                                                   // 恋人つなぎ
    sweetBeckon: { mpRate: 0.04, range: 3, evade: 0.2, allyCharm: 10 },                     // おいでおいでの手招き
    sweetHeart: { mpRate: 0.06, range: 4, evade: 0.25, allyCharm: 14 },                     // 指先ハートの贈りもの
    sweetDrain: { mpRate: 0.4, expRate: 0.05, range: 1 },                                   // とろとろ甘やかしドレイン（安心 80 から）
    sweetRest: { mpRate: 0.06, range: 3, evade: 0.1, allyCharm: 18 },                       // 「もう、休みましょう？」（誘い）
    sweetSig: { range: 4 },                                                                 // よしよしの子守唄（看板の攻め）
    sweetSpot: { range: 3 },                                                                // 偽の休憩所（ツリー）
    sweetUltPat: { mpRate: 0.3, range: 3, windup: true, evade: 0.1, allyCharm: 30 },        // 極上の手のなでなで（最上位技）
    sweetUltHug: { mpRate: 0.62, expRate: 0.07, range: 1 },                                 // ぜんぶ受けとめる抱擁（最上位技）
    sweetUltLull: { range: 5 },                                                             // 二重のよしよし子守唄（最上位技）
    // 子ごとの技の数値は、作り直し（docs/rework-plan.md）で外した。新しい子の技は、ここに足す
    // evade: 基本の回避率 / backBonus: 背後からだと吸収が増える / bonusWhen: 主人公がその状態だと吸収が増える
    ...STAGE1B_SKILL_NUMS,   // ステージ 1 の後半の 5 人（data/stage1Girls.js）
    ...STAGE2_SKILL_NUMS,    // ステージ 2 の 10 人（data/stage2Girls.js）
    ...STAGE3_SKILL_NUMS,    // ステージ 3 の 15 人（data/stage3Girls.js）
    ...STAGE4_SKILL_NUMS,    // ステージ 4 の 16 人（data/stage4Girls.js）
  },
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
    gazeMax: 3,                 // むちむち小悪魔：視線ロックがこの値で動けなくなる（その隙にヒップアタック。rework.curvy）
    sweetDeal: { mp: 0.35, hp: 0.2, resistDrop: 1, grow: 80 },
  },
  // 追加18体の、敵ごとの記憶（enemyMemory.js）と専用の仕組み
  memory: {
    max: 5,
    kamoDrainMul: 1.25,
    acceptGrowExp: 60,          // 自分から受け入れたとき、その子が得る経験値（ご褒美の罠・過保護の罠など）
    maidChorusMul: 1.35,        // メイドが2人以上で拘束すると、声をそろえて吸い上げる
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
    gap: 4,
    maxRows: Infinity,    // 出す数の上限は無し（入りきらないときは縮めて全部出す）
  },
  weapons: {
    // ステージに入る前に 1 本選ぶ（冒険の中では持ち替えない）。剣のほかは、雪辱ポイントで開放する（data/weapons.js）
    //   attack：1 回の攻撃力（rollMin〜100% で入る）。敵の HP は enemy.hpBase（100）×階の増え幅
    //   comboRate：攻撃が当たったとき、もう一度自分のターンになる確率（チャームポイントに触れてしまったら止まる。拳は止まらない）
    sword: { name: '剣', attack: 35, comboRate: 0.10, chainMul: 0.15 },                  // 正面と斜め前の 3 マス。連撃が続くほど、一撃ごとに +chainMul
    fist: { name: '拳', attack: 55, comboRate: 0.50 },                // 正面の 1 マス。触れてしまうとダメージは無いが、連撃は止まらない（さわり率は touch・data/touchTiers.js）
    spear: { name: '槍', attack: 33, comboRate: 0.08, farMul: 1.2, pushChance: 0.5 },    // 前 3 マス ＋ 正面 2 マス先。2 マス先は ×farMul、pushChance で 1 マス押し返す
    bow: { name: '弓', attack: 30, comboRate: 0.12, range: 6, nearMul: 0.6, farFrom: 3, farMul: 1.2 },   // 向いている方向の直線、いちばん手前の 1 体。隣は ×nearMul、farFrom マス以上は ×farMul
    staff: { name: '杖', attack: 30, comboRate: 0.05, range: 4, splashMul: 0.5 },        // 向いている方向の直線、最初の 1 体で弾け、まわりにも ×splashMul。1 発ごとに最大MPの mpCost を使う。触れない
    plusAttack: 4,       // 武器の +1 ごとに、攻撃力 +plusAttack（砥石で上がる）
    rollMin: 0.85        // 1 回のダメージは、攻撃力のこの割合〜100%
  },
  // 階に長くいると：warnTurn で「これ以上いると危ない」と知らせ、階段の場所が分かる（explore.revealStairsTurns）。
  //   それまで援軍は calmMul 倍の間隔（かなり抑える）。surgeTurn からは surgeMul 倍の間隔で、maxEnemies も +surgeMaxAdd
  //   bigTurn で、階段からエリートの大物が追ってくる（主人公の居場所を知っている）
  // 2026-12-04：援軍の間隔を 1.5 倍にしたので、長居したあとの surgeMul は 0.3 → 0.2（長居の速さは、前と同じ）
  floorPressure: { warnTurn: 160, surgeTurn: 180, calmMul: 3, surgeMul: 0.2, surgeMaxAdd: 6, bigTurn: 220, bigLevelAdd: 10 },
  // 敵を段階的に出す（2026-12-04。dungeon/floorWaves.js）：階の始めは、ふつうの子の holdRate（主人公から遠い子から）と強敵を待たせる（minStart 人は最初からいる）。
  //   every ターンごとに perWave 人ずつ、見えない所から入ってくる（minPathDist 歩より遠く）。強敵は strongAfter ターンから、1 回に 1 人。
  //   拘束・絶頂・余韻のあいだは来ない。待っている子がいるあいだは、援軍（reinforce）は来ない。ステージごとに balance.stages[id].floorWaves で上書き
  // 2026-12-04：湧くまでを長く（前は every 14・strongAfter 45）
  floorWaves: { enabled: true, holdRate: 0.4, minStart: 3, every: 22, perWave: 2, strongAfter: 70, holdStrong: true, minPathDist: 9 },
  // その階でいちばん経験値を吸った子は、階段を降りても匂いを追ってくる（delayTurns ターン後、来た階段から。レベル +levelAdd）。
  //   minDrain：これ以上吸っていないと追ってこない（呪い「見張られの首輪」なら必ず・早く）
  pursuer: { minDrain: 1, delayTurns: 14, collarDelay: 5, levelAdd: 4 },
  // 祭壇：ときどき部屋に置いてある。調べる（上に乗る）と、その階の全域が見える（代償は無し）
  altar: { chance: 0.4 },
  // 同行する仲間（2026-12-03。battle/combatCompanion.js・data/companions.js）：僧侶ちゃん・魔法使いちゃん
  //   drainSec：捕まってから吸い尽くされる（さらわれる）までの秒・rescueDrainSec：救出の階で、吸い尽くされるまでの秒
  //   rescueMinDist〜rescueMaxDist：救出の階で、さらった子がいる所（主人公から何歩）・shockMp：さらわれた瞬間に削られる我慢（最大の割合）
  //   warnEvery：女の子が近いと知らせる間隔（ターン）・dodgeStep：となりの女の子から、主人公の反対側へよける確率
  //   priest：every ターンごとに、range マス以内なら守りの加護（buffTurns ターン、吸われる量 ×drainMul）
  //   mage：every ターンごとに、力の魔法（buffTurns ターン、与えるダメージ ×damageMul）
  companions: {
    // 2026-12-03：仲間のレベル（startLevel から。果てるたびに climax.levelLoss 下がり、1 でさらわれる。救出したら rescueLevel まで持ち直す）
    //   climax：spill まき散らす雫・kegare 穢れ・webPts 果てさせた子のウェブ・heroMp 見ていた主人公の我慢（最大の割合）
    startLevel: 3000, rescueLevel: 1000,
    // 救出の階（2026-12-03）：ritualTurns ターンごとに果てさせられる・guards 見張りの数（guardWake マスまで近づくと動く）・clueEvery ターンごとに声の手がかり・
    //   取り戻したあと weakTurns ターンとろけている（1 番おきにしか歩けない・加護も魔法もなし・狙われやすさ ×weakHuntMul）・heroMp 我慢が戻る・kegareRelief 穢れが薄れる
    rescue: { ritualTurns: 50, guards: 2, guardWake: 4, clueEvery: 3, weakTurns: 6, weakHuntMul: 2, heroMp: 0.1, kegareRelief: 5 },
    // 魔女と魔法使いちゃん（2026-12-03）：species 魔女の子。魔女の側に大きな得
    //   共鳴（resRange マス以内・捕まえている）：魔法を唱える確率 ×resMagicMul・射程 +resRange2・間をとばす resCdSkip・技の威力 ×resPower
    //   横取り：力の魔法を、hijackRange マス以内の魔女に hijackChance（＋穢れ）で奪われる（魔女 ×hijackBoost、hijackMax 回まで）
    //   捕まえて：狙う ×huntMul・吸う ×drainMul・毎ターン傷が siphonHeal 癒え、技が +siphonPer ずつ強くなる（siphonMax まで）
    //   合わせ魔法：jointEvery ターンごと（予告のあと。jointRange マス）・我慢 jointRate・見とれ jointCharm ターン・小さくされる jointShrink ターン
    //   術式を覚えた（魔法使いちゃんを果てさせた）：×learnBoost・HP ×learnTough・どの魔法も使え、唱える確率 ×learnMagicMul・間をとばす learnCdSkip
    witch: { species: ['witchSuccubus', 'shrinkWitch', 'glassSaint'], resRange: 5, resMagicMul: 2, resRange2: 2, resCdSkip: 0.35, resPower: 1.3,
      hijackChance: 0.6, hijackRange: 5, hijackBoost: 1.3, hijackMax: 3, hijackKegare: 3,
      huntMul: 2.5, drainMul: 1.8, siphonHeal: 0.05, siphonPer: 0.05, siphonMax: 1.6,
      jointEvery: 3, jointRange: 8, jointRate: 0.2, jointCharm: 2, jointShrink: 3, jointKegare: 3,
      learnBoost: 1.4, learnTough: 1.3, learnMagicMul: 1.6, learnCdSkip: 0.6 },
    // climaxTurns（2026-12-03）：捕まっているあいだ、このターン数ごとに果てさせられる（時間ではなくターン。魔女・✿の子・穢れで速まる）
    climaxTurns: 50,
    climax: { levelLoss: 1000, spill: 6, kegare: 10, webPts: { charm: 2, cruel: 2, tease: 2 }, heroMp: 0.03 },
    drainSec: 35, rescueDrainSec: 80, rescueMinDist: 10, rescueMaxDist: 24, shockMp: 0.1, warnEvery: 10, dodgeStep: 0.5,
    priest: { every: 12, range: 3, buffTurns: 6, drainMul: 0.8 },
    mage: { every: 11, range: 3, buffTurns: 5, damageMul: 1.25 },
    // 穢れ（0〜100）：perBind 捕まって吸い尽くされる寸前まで吸われたぶん（吸われた割合を掛ける）・abduct さらわれた・watchClimax 主人公が果てるのを見た・
    //   restFade 拠点に戻るたびに薄れる・cleanse 僧侶ちゃんが清める量。濃さ k（0〜1）で：drainCut 吸い尽くされるまでが短く（×(1-drainCut·k)）・
    //   everyAdd 加護・魔法の間が延びる（+everyAdd·k ターン）・dazeAt 以上で、近くの女の子に dazeChance で見とれて立ち止まる
    kegare: { perBind: 14, abduct: 20, watchClimax: 3, offer: 12, ring: 6, restFade: 4, cleanse: 40, drainCut: 0.45, everyAdd: 4, dazeAt: 0.8, dazeChance: 0.3 },
    // 喘ぎ（捕まって吸われているあいだ）：slowSec〜fastSec 秒ごと（吸われるほど速く）・gain 声と息の大きさ
    moan: { slowSec: 3.0, fastSec: 1.0, gain: 0.8 },
    // 女の子の AI：base 仲間を狙う確率・heroBoundMul 主人公が捕まっている・strayMul はぐれている（2 マス以上）・kegareMul 穢れ・roleMul 拾い屋/くせ者/焦らし役・
    //   sharedMul もう狙っている子がいる／dragChance・dragMax 引き離し（敵の番ごと・最大マス）／blockers・blockRange 通せんぼ（人数・主人公から何マス以内の子）
    //   destRange・destChance・destMax：捧げ先（泉・大釜・その子の部位の祭壇）が destRange マス以内なら、そちらへ連れていく（最大 destMax マス）。
    //   着くと offerDrainMul（吸い尽くされるまで ×）・offerCauldron（大釜が満ちる割合）
    // 背徳感（2026-12-03）：seeRange マス以内の仲間に誘いを受けるのを見られると、穢れ sawTemptKegare・我慢 -sawTemptMp（最大の割合・見ていた人数ぶん）。
    //   showOffChance 拘束中、仲間に見せつける（見せつけられた仲間の穢れ watchedKegare）・callFirstSec / callEverySec 拘束中、仲間が遠くから呼ぶ間・
    //   bothBoundMul 主人公と同時に吸われている仲間の速さ・wardKegare / wardPenaltyTurns 加護のなかで果てた（僧侶ちゃんの穢れ・加護をかけられないターン）
    guilt: { seeRange: 7, sawTemptKegare: 2, sawTemptMp: 0.04, showOffChance: 0.75, watchedKegare: 2, callFirstSec: 2.5, callEverySec: 7, bothBoundMul: 1.15, wardKegare: 6, wardPenaltyTurns: 6 },
    // 仲間が捕まった瞬間、主人公の range マス以内の子が chance で誘う。受けると acceptTurns（答えないと timeoutTurns）動けず、仲間は drainMul・穢れ kegare
    lure: { chance: 0.6, range: 2, acceptTurns: 2, timeoutTurns: 1, drainMul: 0.75, kegare: 3 },
    // 女の子の弱いところを知っている子（✿）：仲間がいる階に floorChance で 1 人。仲間を狙う ×huntMul・吸う速さ ×drainMul・放したあとの穢れ ×kegareMul・力を早く奪う
    lover: { floorChance: 0.6, huntMul: 2.5, drainMul: 1.6, kegareMul: 1.5 },
    ai: { base: 0.3, heroBoundMul: 2.2, strayMul: 1.6, kegareMul: 1, roleMul: 1.4, sharedMul: 0.5, dragChance: 0.55, dragMax: 5, blockers: 2, blockRange: 6,
      destRange: 12, destChance: 0.8, destMax: 12, offerDrainMul: 0.6, offerCauldron: 0.25 }
  },
  // 負けのきっかけ（2026-12-03。battle/combatLossEvents.js）
  //   dive 高台から飛び降りる：reach（狙撃台の子は perchReach）+ 段の高さ マス以内・chance（狙撃台の子 ×perchMul・限界 ×limitMul）・mpRate（1 段ごと +risePer）・pinTurns・spill・cdTurns
  //   ring ハーレムの輪：callAt 人がとなりにいて、すきまが maxGaps 以下なら、callRange マス以内の子が埋めに来る。minGirls 人以上で閉じる（壁・段差が tightWalls 以上の狭い所は minTight 人）。
  //        turns ターンで囲まれ絶頂。輪の中は毎ターン tickRate（tickGirls 人まで）・限界の外の絶頂は finaleRate（1 人ずつ）＋ 我慢の最大の finaleMelt と spill（2 回で限界へ）
  //   sos 偽の SOS：階ごとに floorChance で仕掛ける（その階に来てから minTurn〜minTurn+spread 番のどこかで。1 階に 1 回まで）。印は minDist〜maxDist 歩先（見えない所）・仲間 crew 人・ttl 番で消える。
  //        springDist マスまで来ると飛び出す（lungeSteps 歩迫る・pinTurns・mpRate）
  lossEvents: {
    dive: { reach: 1, perchReach: 3, chance: 0.4, perchMul: 1.6, limitMul: 1.4, mpRate: 0.12, risePer: 0.35, pinTurns: 1, spill: 1, cdTurns: 6 },
    ring: { callAt: 1, maxGaps: 5, callRange: 7, minGirls: 3, tightWalls: 6, minTight: 2, turns: 2, tickRate: 0.02, tickGirls: 4, finaleRate: 0.18, finaleMelt: 0.5, spill: 2 },
    sos: { rescueChance: 0.8, rescueMinTurn: 3, floorChance: 0.45, minTurn: 6, spread: 20, minDist: 7, maxDist: 16, crew: 2, ttl: 24, callEvery: 3, springDist: 3, lungeSteps: 3, pinTurns: 1, mpRate: 0.06 }
  },
  // 部位の祭壇（2026-12-03。battle/combatPartAltar.js・exploration.placePartAltars）：おっぱい・足・お尻・唇・おてて。運ばれる先
  //   chance：階に置く確率・max：数（その階の子の部位から選ぶ）／carryChance：運ぶ予告の確率・ownPrefer：自分の部位の祭壇を選ぶ割合
  //   beats・gapSec：責められる回数と間・pourDrops：1 回ごとに祭壇へ捧げる経験値（こぼれ何つぶん）・finalDrops：最後に捧げる分
  //   weakPct：刻まれる「◯◯に弱い」の %・boost：その部位の子が強くなる倍率（1 人 1 回）・offerPts：捧げるたびに、その部位の子のウェブ
  //   2026-12-04：大きく（前は beats 3・finalDrops 3・weakPct 6・boost 1.15）。nearCarry：祭壇の近く（range マス以内）では運ばれやすい
  partAltar: { chance: 0.75, max: 2, carryChance: 0.3, ownPrefer: 0.7, beats: 5, gapSec: 0.9, pourDrops: 2, finalDrops: 5, weakPct: 10, boost: 1.2, offerPts: { charm: 2, cruel: 2, tease: 2 }, nearCarry: { range: 5, chance: 0.7 } },
  // スキルウェブの中央「完全体の力」（2026-12-01。battle/combatWebCore.js・data/webCores.js）
  //   trophy：果てた回数を数えるだけ（吸う量は burst.habit の負けぐせ）／nickname：当たると chance で呼び名・同じ系統の子の吸う量 ×mul（その階のあいだ）
  //   audience：range マス以内の子が steps 歩寄って見物・1 人ごとに吸う量 +per（max まで）・見ていた子のウェブ +web
  //   harvest：吸われると chance で、もう spill つぶんこぼれ、allyRange マス以内の子が拾う／charmMark：チャームポイントの技で chance、その部位に弱く +pct
  //   tribute：捕まっているあいだ、毎秒お金の perSec・果てると climax／afterglow：果てたまわり range マスのこぼれを拾う・濃さ +density
  webCore: {
    nickname: { chance: 0.35, mul: 1.15 }, audience: { range: 8, steps: 2, per: 0.08, max: 0.4, web: 3 },
    harvest: { chance: 0.5, spill: 1, allyRange: 3 }, charmMark: { chance: 0.5, pct: 1.5 }, tribute: { perSec: 0.02, climax: 0.2 }, afterglow: { range: 4, density: 60 }
  },
  // 屋敷の高さ（2026-12-01。dungeon/mansionRooms.js の addElevation・battle/combatMansion.js の突き落とし）
  //   highSee：回廊・高台から見渡せる +マス／lowSee：湯船の中で見えるマス／perchChance：回廊にいる子が上から撃つ子になる確率・perchSpawn：回廊の場所に、上から撃つ子が増える確率
  //   push：突き落とし（高い所の縁にいると、となりの子が chance で予告。次の番、低い所へ dist マス突き落とす。pinTurns 動けない・spill つぶんこぼれる・cdTurns 休む）
  // ワープ（2026-12-02。battle/combatDomain.js）：遠くから飛ばされるのは理不尽なので
  //   keepRange：飛ばす番に、その子が主人公から keepRange マスより離れていたら届かない（予告のあいだに離れれば、逃げられる）
  //   maxDist：飛ばされるのは、主人公から maxDist マスまで（それより遠い印は、その方向へ maxDist マスまで）
  warp: { keepRange: 4, maxDist: 5, fxSec: 0.9 },   // fxSec（2026-12-04）：ワープの見た目の長さ（光に溶けて消える → 現れる。combatDomain.warpVisual）
  // 狩り場の起伏（2026-12-02。dungeon/terrainRelief.js）：屋敷のほかの階の、高台・窪地・挟み撃ちの通路
  //   stages：足すステージ／daisMaxW・daisMaxH：高台の大きさ／structures：大きな立体構造（2026-12-03）／ambush*：挟み撃ちの通路（minLen マス以上のまっすぐな通路）
  //   sniper：高台の狙撃（台の手前のふちに、上から撃つ子 min〜max 人。chance：その高台に置く確率。powerMul・rangeAdd：上から撃つと強い・遠くまで届く）
  //   ambush：まん中まで来ると、両端に 1 人ずつ現れる（tell：この距離まで近づくと、奥で影がちらつく）
  relief: {
    stages: ['dungeon', 'meadow', 'district', 'brothel'],
    daisMaxW: 7, daisMaxH: 4,
    // 2026-12-03：大きな立体構造（dungeon/terrainRelief.js）。chance：階に置く確率・min〜max：数・weights：種類ごとの出やすさ（ステージごと）
    //   2026-12-03：高低差をかなり大きく（1 階ぶん＝ 4 段）。imperial 大階段（踊り場と回廊）・loft 梯子のロフトを足し、数も増やした。mansion：屋敷（部屋の置き物より先に置く）
    structures: {
      // 2026-12-04：ステージごとの名所（その階に 1 つ。terrainRelief.js の BUILD・ui/landmarks3d.js の飾り）
      landmark: { dungeon: 'tower', meadow: 'cliff', district: 'neonDeck', brothel: 'showStage', mansion: 'canopy' },
      landmarkChance: 1,
      chance: { dungeon: 1, meadow: 1, district: 0.95, brothel: 0.95, mansion: 1 },
      min: { dungeon: 3, meadow: 3, district: 2, brothel: 3, mansion: 4 },
      max: { dungeon: 5, meadow: 5, district: 4, brothel: 4, mansion: 7 },
      weights: {
        dungeon: { dais: 1, terrace: 1.2, arena: 1.2, ziggurat: 1, mezzanine: 1.2, bridge: 1, imperial: 1, loft: 1 },
        meadow: { dais: 0.8, terrace: 1.5, arena: 1, ziggurat: 1.6, mezzanine: 0.4, bridge: 0.8, imperial: 0.3, loft: 0.8 },
        district: { dais: 1, terrace: 1.2, arena: 0.8, ziggurat: 0.6, mezzanine: 1.4, bridge: 1.3, imperial: 0.8, loft: 1.2 },
        brothel: { dais: 1.2, terrace: 1, arena: 1.2, ziggurat: 0.6, mezzanine: 1.5, bridge: 1, imperial: 1.2, loft: 1 },
        mansion: { dais: 0.8, terrace: 0.9, arena: 0.5, ziggurat: 0.3, mezzanine: 1.6, bridge: 1.3, imperial: 2.2, loft: 1.4 }
      }
    },
    // 2026-12-02：天井の高い広間（まわりの壁が高い・シャンデリア）。ステージごとの出やすさ（丘は、2026-12-03 から structures の ziggurat に）
    tall: { dungeon: 0.6, meadow: 0, district: 0.3, brothel: 0.6, minW: 7, minH: 6, wallMul: 1.4 },   // 2026-12-03：ふつうの壁が高くなったので 1.9 → 1.4（カメラの高さを越えない）
    // 地下室（2026-12-02）：同じ階の中の、2 段低い部屋（出入りは入口の段から）。捧げの泉は、地下室があれば必ずそこに
    //   2026-12-02 作り直し：部屋のふちから 1 マス幅の下り階段（stairLen マス）→ depth 段低い地下室。奥に牢（はじめは空）。viewAt：この高さより下で、上の階が透ける
    basement: { dungeon: 0.55, meadow: 0, district: 0.4, brothel: 0.5, mansion: 0.35, depth: 6, stairLen: 3, viewAt: -2,
      view: { height: 215, dist: 290, focal: 830, ahead: 7, targetY: 0.64 } },   // 2026-12-03：地下室のカメラ（近く・低く。閉じこめられた感じ）   // mansion：屋敷にも（パンストのお姉さんがいる階は、必ず掘ってみる）
    ambushChance: 0.6, ambushMax: 2, ambushMinLen: 7,
    sniper: { chance: 0.75, min: 1, max: 2, powerMul: 1.25, rangeAdd: 2 },
    ambush: { tell: 7, lines: ['はい、通せんぼ♡', 'うしろも、ふさいだよ？', 'ふたりで、はさんであげる♡', 'どっちに逃げる？ ……どっちもだめ♡'] }
  },
  // 地下室の牢（2026-12-02。battle/combatCellar.js）：lockTurns ターンで扉がひらく・barHits 回の体当たりで格子が壊れる
  //   rubMpRate・rubSpill：格子ごしの足の裏（パンストのお姉さん）／watchMpRate・watchers：見物する子／homeMul：地下室にいる番人の技の強さ
  // 女の子の魔法（2026-12-02。battle/combatMagic.js）：species（使う子）・chance・range・cdTurns
  //   doll（身代わり人形）：hp（体当たりで壊れるまで）・maxTurns・mpRate（撫でられるたび）・spillChance
  //   shrink（ちいさくなあれ）：speed（弾の速さ）・shrinkTurns／ritual（堕落の儀式）：chantTurns・weakPct（その子の部位の弱さ）・allPct（囲まれると弱い）
  magic: {
    doll: { species: ['maskedNun', 'witchSuccubus', 'glassSaint'], chance: 0.2, range: 5, cdTurns: 14, hp: 2, maxTurns: 20, mpRate: 0.03, spillChance: 0.2 },
    shrink: { species: ['smugAngel', 'witchSuccubus', 'milkMama'], chance: 0.25, range: 6, cdTurns: 10, speed: 4, shrinkTurns: 5 },
    ritual: { species: ['oldFox', 'glassSaint', 'maskedNun'], chance: 0.15, range: 7, cdTurns: 30, chantTurns: 5, weakPct: 5, allPct: 2 }
  },
  // 女の子の AI（2026-12-02。battle/combatBrain.js・data/girlBrains.js）：収穫を最大にする立ち回り。行動の重みに掛ける
  //   限界の前：lowMp より我慢が少ないと拘束 ×lowMpBind（くせ pounce は ×pounce）・early は我慢が多いうちから ×early・こぼれ技 ×spill
  //     ripe：濃さが熟したら拘束・大技 ×ripeMul／熟すまで拘束 ×unripeBind。tease：teaseUntil まで誘い ×teaseTempt・拘束 ×teaseBind
  //   limit（収穫の時間）：熟すまで拘束 ×bindEarly・熟したら ×bindRipe（熟す濃さは子ごと limitBindAt）・こぼれ技 ×spill（feeder はさらに ×feeder）・
  //     遠距離 ×ranged・多段 ×multi・通常攻撃 ×attack・様子見 ×idle・誘い ×tempt・雫を拾いに行く ×seek
  //   まわり：ほかの子が拘束を予告していれば、拘束役でない子の拘束 ×otherBinding（2 人以上なら、みんな ×manyBinding）・crowd は張り付きに加わる ×crowd
  //   denySeek：主人公が拾い戻せる所に雫があると、拾いに行きやすさ ×／minMul：これより小さくはしない（ほかのしくみの決まりを壊さない）
  brain: {
    enabled: true, lowMp: 0.3, lowMpBind: 1.35, pounce: 2.5, early: 1.5, spill: 1.15, ripeAt: 1200, ripeMul: 1.8, unripeBind: 0.6,
    teaseUntil: 800, teaseTempt: 1.6, teaseBind: 0.65, otherBinding: 0.6, manyBinding: 0.5, crowd: 1.5, denySeek: 1.4, minMul: 0.05,
    limit: { bindEarly: 0.3, bindRipe: 2.6, spill: 2.2, feeder: 1.5, ranged: 1.4, multi: 1.4, attack: 1.3, idle: 0.3, tempt: 0.8, seek: 1.8 }
  },
  // NPC を守る（2026-12-02。battle/combatNpcAbsorb.js）
  //   phases：拘束の段階（吸われた割合）。越えるたび演出が激しくなり、吸っている子のウェブに phaseWeb
  //   pulseWeb：吸い上げのたび、吸っている子のウェブに（二人目からは joinMul 倍）
  //   吸収：絞り切ったあと turns ターン。その子を breakHits 回叩くと止まり、冒険者は rescueVigor まで持ち直す（stunAfterStop ターンふらつく。その子は stunGirl ターン）
  //     1 ターンごと：その子のレベル + 冒険者のレベル × levelPerTurn・ウェブ turnWeb・こぼれ spillPerTurn
  //   perfect（完全体）：levelMul・hpMul・powerMul（吸う力）・skillMul（部位の技）・web（ウェブにまとめて）・webMul（そのあとの伸び）・againMul（2 回目からの web）
  //   link（感覚共有でつながった冒険者の吸収）：毎ターン mpRate・weakPct（その部位）・heroSpill／吸収しきられると finalMpRate・finalWeak・finalEar・finalSpill
  npcAbsorb: {
    phases: [0.25, 0.5, 0.75, 0.92],
    phaseWeb: { charm: 2, cruel: 3, tease: 2 },
    pulseWeb: { charm: 0.3, cruel: 0.5, tease: 0.3 },
    turns: 10, breakHits: 3, rescueVigor: 0.2, stunAfterStop: 1, stunGirl: 1,
    levelPerTurn: 0.02, turnWeb: { charm: 2, cruel: 2, tease: 2 }, spillPerTurn: 2,
    perfect: { levelMul: 1.5, hpMul: 1.6, powerMul: 1.4, skillMul: 1.5, web: { charm: 30, cruel: 30, tease: 30 }, webMul: 2.5, againMul: 0.5 },
    link: { mpRate: 0.025, weakPct: 1, heroSpill: 1, finalMpRate: 0.15, finalWeak: 6, finalEar: 3, finalSpill: 3 }
  },
  cellar: { lockTurns: 8, barHits: 3, rubMpRate: 0.04, rubSpill: 0.35, watchMpRate: 0.015, watchers: 3, homeMul: 1.4 },
  mansionHeight: { highSee: 3, lowSee: 2, perchChance: 0.6, perchSpawn: 0.25, perchMax: 3, push: { chance: 0.35, dist: 2, pinTurns: 1, spill: 1, cdTurns: 6 } },
  // 運ばれる先（2026-12-01。battle/combatCarryDest.js）：運べる子は、その階にある先へ運ぶ。prefer：子ごとの好きな行き先（無ければ、近い先）
  //   chance：大釜の予告の確率（泉は fountain.carryChance）／stepSec・maxSec：運ぶ速さ（距離の上限は無し。長い道のりは maxSec 秒に収まるよう速く。2026-12-01）
  //   cauldron：魔女の大釜（shrinkTurns・rolls くじの回数・spill）
  carryDest: {
    // 2026-12-04：運ばれた先の刻印（data/weaknesses.js の fountainMark・cauldronMark・altarMark。一度だけ・永続）と、2 回目からの深まり
    //   markCarry：刻印があると、その先へ運ばれる確率の倍率／again：その冒険で同じ先へ運ばれた回数 1 回ごとの、捧げる量の上乗せ（0.35 なら +35%）
    //   againMax：上乗せの上限（倍率）
    markCarry: 1.5, again: 0.35, againMax: 3,
    chance: 0.3, stepSec: 0.28, maxSec: 4,   // 2026-12-01：距離の上限（seek・steps）は無し。長い道のりは、全体が maxSec 秒に収まるよう速く歩く
    prefer: { milkMama: 'cauldron', oldFox: 'cauldron', bustFox: 'fountain', peonyFox: 'fountain' },
    // 2026-12-02：pourDrops：材料のたびに大釜へ溶かす経験値（こぼれ何つぶん）・finalDrops：できあがりで溶かす分（床にはこぼさない）
    //   summonDrops：大釜に溜まった経験値がこれだけ（こぼれ何つぶん）になると、研究室の真ん中の魔法陣から召喚（species から。levelAdd・boost・エリートの能力 traits）
    //   2026-12-04：大きく（前は rolls 3・finalDrops 4・summonDrops 16）
    cauldron: { shrinkTurns: 6, rolls: 4, pourDrops: 2, finalDrops: 6, summonDrops: 12, summon: { species: ['glassSaint', 'headMaid', 'oldFox', 'milkMama', 'smugAngel'], levelAdd: 8, boost: 1.3, traits: 2 } }
  },
  // ドレインスライムの呪文（2026-12-01。battle/combatDrainSlime.js）：魔女（casters）が、主人公の体内にスライムを植えつける
  //   chance・range・cdTurns：唱える／turns：大噴出までのターン／expPerTurn：毎ターン吸う経験値（こぼれ 1 つぶんの割合）／everyStat・stat：能力を吸う間と量
  //   大噴出：burstDrops（特大のスライムの数）・burstSpill（さらにまき散らす つぶん。技能・ノードも）・burstPinned・burstBoost（女の子が強くなる）・burstDensity・burstWeak（こぼし癖）
  drainSlime: {
    // casters の glassSaint：ドレインスライムの魔女（2026-12-01。casterChance でよく唱える）
    casters: ['witchSuccubus', 'glassSaint'], casterChance: { glassSaint: 0.5 }, chance: 0.25, range: 4, cdTurns: 12, turns: 100, expPerTurn: 0.4, everyStat: 10,
    stat: { rp: { rate: 0.08, min: 10 }, mpMax: { rate: 0.08, min: 1 }, guard: { rate: 0.12, min: 1 }, resist: { flat: 6 } },
    chargeSec: 2.4,   // ため（2026-12-01）：噴き出す前のひと呼吸（秒。そのあいだ動けない。あと 2・1 ターンで予告）
    burstDrops: 14, burstSpill: 8, burstPinned: 3, burstBoost: 1.2, burstDensity: 400, burstWeak: 30,
    // 育つのが早まる（2026-12-01）：技で吸われる hit・果てる climax・誘いに乗る／おねだり accept で、残りのターンが減る。魔女の near マス以内なら毎ターン nearCaster
    feed: { hit: 1, climax: 15, accept: 5, nearCaster: 1, near: 3 },
    // 2026-12-02：スライムで果てる。限界のあいだ、お腹のスライムが毎ターンうごめいて、絶頂ゲージを limitRate（最大の割合）削る。
    //   拘束の外の底（limitFloor）まで来たら、スライムだけで果てる（cdTurns ターンに 1 回まで。植えつけた魔女がいれば、その子のシーン）
    climax: { limitRate: 0.07, cdTurns: 15 }
  },
  // 罠の作り直し（2026-12-01。battle/combatTrapHarvest.js）：かかったら、そのまま収穫される
  //   cageSec：ハートの檻（リアルタイムの秒）／cageShotEvery・cageAimSec・cageShotDist・cageShotSpeed：檻の弾
  //   pitTurns・pitSpill：蜜壺の穴／chainSeek・chainTurns：引き寄せの鎖／alarmSummon・summonN：呼ばれる人数／slickTurns：ぬるぬるの道
  //   diveDrainMul：おっぱいダイブの拘束の吸う量
  //   statue（口づけの像）：chance・max（階ごと）・range（まっすぐ何マス）・every・aimSec・speed・hp（叩いて壊れるまで）・powerMul・buffRange・lure・ownerRange
  trapHarvest: {
    cageSec: 10, cageShotEvery: 0.9, cageAimSec: 0.45, cageShotDist: 3.5, cageShotSpeed: 9,
    pitTurns: 3, pitSpill: 1, chainSeek: 12, chainTurns: 6, alarmSummon: 2, summonN: 2, slickTurns: 10, diveDrainMul: 1.3,
    // 2026-12-02 強化（chance・every・aimSec は前のまま）：range 4→6・hp 3→5・powerMul 1.2→1.35・buffRange 5→6
    //   口づけの痕（その階だけ）：当たるたび +1（markMax まで）。痕 1 つで、像の投げキッス +markMul・まわりの子の技 +powerPerMark
    //   weakPct：当たるたび「唇に弱い」+%（1 つの階で weakFloorMax 回まで）／call：当たると、近くの子 call 人が寄ってくる
    //   retortMpRate：叩くと、ひびのたびに口づけを返される（痕も +1）／fullSpill：痕がいっぱいで、限界のあいだに当たるとこぼれる
    //   breakClear：壊すと、痕がこれだけ薄れる
    statue: { chance: 0.5, max: 2, range: 6, every: 2.4, aimSec: 0.6, speed: 5, hp: 5, powerMul: 1.35, buffRange: 6, lure: 2, ownerRange: 10,
      markMax: 6, markMul: 0.3, powerPerMark: 0.05, weakPct: 1, weakFloorMax: 4, call: 1, retortMpRate: 0.05, fullSpill: 1, breakClear: 2 }
  },
  // 捧げの泉（2026-12-01。battle/combatFountain.js）：女の子に捧げるための泉。主人公には損しかない
  //   chance：その階にある確率（ボスの階・模擬戦には無い）／pull：雫が這い寄ってくる範囲（マス）
  //   nearDrip・onDrip：となり・泉の中に立つと、毎ターン泉へしたたる つぶん／onMpRate：泉の中で削られる我慢（最大の割合）
  //   offerPts：捧げられた重さ 1 あたり、その階の女の子みんなのウェブに入る点（経験値の雫は大きさ、能力は statMul、スキル・ノードは pieceMul）
  //   carriers：泉へ運べる子（girlTactics.carry.species に足す）／carryChance・stepSec・maxSec（距離の上限は無し。2026-12-01）・cdTurns
  //   squeeze：泉の絞り。pulses 拍・gap 秒おき。拍ごとに drops つぶん・我慢 mpRate。最後の拍で能力（stat の量）
  fountain: {
    // 2026-12-02：となりにいても、自動では捧げない（nearDrip は使わない）。主人公は泉に入れない（ぶつかると叩く。hp 回で壊れる）
    //   nearCarry：泉の近く（range マス以内）では、運ばれやすい（近いほど chance に近づく）。anyGirl マス以内なら、どの子でも運ぶ
    chance: 0.5, pull: 3, nearDrip: 0, onDrip: 2, onMpRate: 0.03, hp: 4, lure: 3,
    nearCarry: { range: 6, chance: 0.85, anyGirl: 3 },
    offerPts: { charm: 1, cruel: 1, tease: 1 }, statMul: 4, pieceMul: 6,
    carriers: ['milkMama', 'bustFox', 'peonyFox', 'oldFox', 'headMaid', 'hoseOnee', 'tamer'], carryChance: 0.3, stepSec: 0.28, maxSec: 4, cdTurns: 8,   // 2026-12-01：距離の上限は無し
    // 2026-12-01：大きく（前は 4 拍・2 つぶん・最後だけ能力）。statPulses：能力も絞る拍・piece：最後に技能かノードも・boost：泉が満ちると、その階の子が強くなる・density・soakTurns（ずぶ濡れ）
    //   2026-12-04：大きく（前は pulses 6・drops 3・boost 1.1）。markDrip：刻印「泉の捧げ癖」があると、泉の markRange マス以内で毎ターンしたたる つぶん
    markDrip: 1, markRange: 2,
    squeeze: { pulses: 8, gap: 0.55, drops: 4, mpRate: 0.08, statPulses: [2, 5, 7], piece: true, boost: 1.15, density: 150, soakTurns: 4, stat: { rp: { rate: 0.12, min: 20 }, mpMax: { rate: 0.15, min: 1 }, guard: { rate: 0.2, min: 1 }, resist: { flat: 10 } } }
  },
  // レリック（data/relics.js・battle/relicSystem.js。2026-11-24）：宝箱（chestChance で 1 階に 1 つ）を開けると、offer 個から 1 つ選ぶ
  //   cursedChance：候補に呪い（代償つき）が 1 つ混ざる確率。trinketMax・cursedMax：同じ物を重ねられる数（技能のものは、その max）
  //   rpEach・rpCursed：拠点に戻ったとき、1 つが何ポイントになるか。chestLuckPer：拠点の強化「宝探しの勘」1 段ごとの chestChance +
  relics: { chestChance: 0.6, offer: 3, cursedChance: 0.3, trinketMax: 2, cursedMax: 1, rpEach: 20, rpCursed: 30, chestLuckPer: 0.1 },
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
  resist: { floor: -999, escapeFloor: -80 },    // floor：耐性の下限。escapeFloor：脱出のクリック数に効くのはここまで。floorMin は記憶の祭壇での緩和後
  escape: {
    maxMul: 1.5,   // 2026-11-24：状態異常・デバフで増える、抜け出すのに要る回数は、+50% まで
    baseClicks: 6,            // 拘束からの脱出に必要なクリック数（少なめ）
    debuffDamp: 0.35,         // デバフ・記憶などで増える分を、この割合に弱める（1 で元どおり）
    uniteCoef: [1.0, 1.6, 2.2, 2.8, 3.4],
    backCoef: 1.25,
    minClicks: 4,
    maxClicks: 14,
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
    drainSec: 5,
    chargeSec: 3,           // 絶頂の溜め（2026-11-20）：「やばい、くる……」の 3 秒（鼓動・画面の縁・震え・吸い寄せられるハート → 白い光）
    drainMul: 1.5,
    maxSec: 15,
    extendPerClimaxSec: 2,
    afterglowTurns: 10,
    afterglowMinTurns: 3,
    afterglowReducePerClimax: 1,
    afterglowDrainRate: 0.1,     // 余韻中に吸われる MP の倍率（技も、見とれ・匂い・漏れなども。combat.afterglowCut）
    afterglowShield: true,       // 2026-12-04：余韻の守り。余韻のあいだは拘束されず、我慢・経験値を吸われず、こぼれない（実質無敵。combat.afterglowShield）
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
    view: { scale: 1.9, artAlpha: 0.72, zoomStartSec: 4.0, zoomFullSec: 5.2, zoomMax: 2.8, gazeStartSec: 5.0 },   // 2026-11-29：通りがかりにカーソルが乗っても、移動・攻撃のじゃまにならないよう、拡大は 4 秒・見とれは 5 秒から   // 表示の大きさ・絵の透け具合・見とれるまで
    // 組み合わせの二人（data/girlCombos.js）のこすり合わせ（2026-11-29）：始めやすさ・速さ・部位の効果・完遂の強さの倍率
    comboRub: { startMul: 3, speedMul: 1.5, mpMul: 1.6, expMul: 1.6, condMul: 1.5, levelMul: 2, uniteMul: 1.4, weakChanceMul: 1.5, watchMul: 1.5, powerMul: 1.3 },
    // 二人の間（2026-11-29。battle/combatSandwich.js）：主人公から markRange マス以内で、二人の両方の隣に「間に入る♡」の印。踏むとイベント（果てない）
    //   beats 拍（beatSec 秒ごと）挟まれる：我慢 -mpPerBeat（最大値の mpKeep より下がらない）・濃さ +densityPerBeat・こすり合わせ +rubSecPerBeat 秒
    //   終わり：完遂。二人は Lv+levelGain・強さ ×powerMul（組み合わせの二人は ×comboMul）・部位の一時状態 statusTurns ターン・「◯◯に弱い」+weakPct・「誘惑に弱い」+temptPct
    sandwich: { markRange: 6, beats: 6, beatSec: 0.75, mpPerBeat: 0.03, mpKeep: 0.15, densityPerBeat: 10, rubSecPerBeat: 3, levelGain: 12, powerMul: 1.4, comboMul: 1.6, statusTurns: 2, weakPct: 8, temptPct: 6 },
    durationSec: 20,          // 絆が結ばれるまで（上限 20 秒）
    stages: [7, 14],         // 能力上昇 → 負け癖の共有・部位の技の強化
    startChance: 0.3,         // 主人公の1ターンごと、隣り合った二人が始める確率（見えている二人だけ）
    bindStartChance: 0.16,    // 拘束中（1秒あたり）
    sameSpeciesMul: 3.0,      // 同じ子どうし（同じ種族）は、とても始めやすい
    relatedMul: 1.3,          // 関連のある二人（enemyGroups.js）は少し始めやすい
    sameAttrMul: 1.15,        // 違う子でも、同じ部位どうしなら少し始めやすい
    otherMul: 0.6,            // それ以外の組み合わせは、少し起こりにくい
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
      bust: { mp: 1.7, watch: 2.0, label: '胸：見ているだけで我慢を削られる・目が離せなくなる', short: '胸：我慢を削る・目が離せない' },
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
    weights: { kissRain: 1.2, maidManor: 1, bunnyCasino: 1, comboTrial: 1, edgeCorridor: 1, darkness: 1, attrFloor: 1, bigHall: 1, lureFloor: 1, backCorridor: 1, dojo: 1, teaParty: 1.5, harvestFest: 1.5, duskRoses: 1.5 },
    themes: {
      maidManor: { comboMul: 2.5, chiefLevel: 6, chiefHpMul: 1.8, dungeon: { enemiesPerFloor: { min: 5, max: 7, perFloor: 1 }, packSize: { min: 2, max: 3 } } },
      kissRain: { shotEveryMul: 0.85 },   // 投げキッスの雨（2026-11-29）：遠距離攻撃の間隔 ×shotEveryMul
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
      dojo: { seniorLevel: 6, teachEveryTurns: 3, teachLevel: 1, teachRange: 2, dungeon: { packSize: { min: 2, max: 2 } } },
      // ---- ステージ 2 だけ（battle/combatMeadowFloors.js）----
      // 姫のお茶会：favor：出やすさの倍率／階段から stairsDist マスに席。seats 人（1 人目は主：姫の分身。Lv +hostLevel・硬さ hostHpMul）。
      //   席の子は、主人公が席から wakeR マス以内に来るまで座っている。席から teaR マス以内にいると、毎ターン、席のそば（3 マス）の子みんなに
      //   レベル × teaLevelRate 段ぶんずつ吸われる（お茶うけ）。teaPoints：吸った子のウェブに入る点
      teaParty: { favor: { princess: 4, nekoMaid: 2 }, stairsDist: [3, 7], seats: 3, hostLevel: 6, hostHpMul: 1.6, wakeR: 2, teaR: 2, teaLevelRate: 0.004,
        teaPoints: { charm: 0.2, tease: 0.2 } },
      // 収穫祭：いちばん搾った子が女王（吸う量 ×crownMul）。bellEvery ターンごとに鐘（bellR マス以内の子が集まる）。
      //   階を出るとき、女王のウェブに winPoints。女王は次の階まで追ってくる
      harvestFest: { crownMul: 1.25, bellEvery: 12, bellR: 14, taunt: 0.6, winPoints: { charm: 3, cruel: 3, tease: 3 } },
      // 夕暮れの野ばら：turns ターンで日が沈む（視界がふだん → minFov）。匂い：smellBase + 濃さ × smellPerDensity マス（最大 smellMax。日が沈むほど遠く）。
      //   花を踏んだときの濃さ ×(1 + roseMul × 日の傾き)
      duskRoses: { turns: 60, minFov: 3, smellBase: 2, smellPerDensity: 0.01, smellMax: 12, roseMul: 2 }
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
  // 女の子の組み合わせ（2026-11-28。data/girlCombos.js・battle/combatGirlCombo.js）
  //   power：女の子の組の技の強さ（汎用の組み合わせ技より強い）／trioMul：3 人組はさらに／trioChance：3 人とも近いとき、3 人組を選ぶ確率
  //   weakMul：組の技でつく「◯◯に弱い」の倍率／comboWeakPct：専用イベントで果てるたびの「組み合わせ技に弱い」
  //   markPer・markMax：その組の癖（段ごとに、その組の技 +markPer）／shrinkSpillMul：小さいあいだ、まき散らしが ×
  //   jealous：嫉妬（叩かれるたびに相方が ×jealousMul。jealousMax 回まで）
  //   ai：組の動き方。range マス以内で、相方が mateRange マス以内にいるとき chance で。keepAway：下がって待つ距離／ambushRange：待ち伏せが飛び出す距離
  //   invite：組の相方を連れてくる（片方が湧いたとき。ステージは問わない）。maxPerFloor：1 つの階で連れてくる数
  girlCombo: {
    power: 1.25, trioMul: 1.2, trioChance: 0.6,
    weakMul: 1, comboWeakPct: 10, markPer: 0.2, markMax: 5,
    shrinkSpillMul: 2, shrinkStrikeChanceMul: 2, shrinkPieceChance: 0.3,
    jealousMul: 1.15, jealousMax: 3,
    ai: { chance: 0.75, range: 9, mateRange: 10, keepAway: 3, ambushRange: 3 },
    invite: { maxPerFloor: 2, sisterChance: 0.9, pairChance: 0.65, trioChance: 0.55 },   // 2026-11-30：pairChance・trioChance（組の相方・3 人組の残りの二人を連れてくる確率。前は 0.35・0.2 で、相方がいないことが多かった）   // sisterChance：姉妹（data/lineages.js の SISTERS）は、片方が湧くと、もう片方もこの確率で一緒に（組の数には入らない）
    // 狭い場所（2026-11-29）：主人公のまわり 8 マスのうち、歩ける床が openMax 以下なら「狭い」。
    //   相方は partnerRange マス以内なら組める（列の後ろからでも）・予告 ×intentMul・始まると相方が主人公のそばへすべりこむ・待つ型の動き方をやめて詰める
    narrow: { openMax: 3, partnerRange: 5, intentMul: 2.5 },
    // 組の絆（2026-11-28）：その組の組み合わせ技を受けるほど深まる（拠点に戻っても残る。敵のデータを消すと消える）。
    //   need：段 1〜5 に要る点／gain：決まった（finish）・専用イベントで果てた（event）ときの点
    //   段の効果：1 技 ×power1／2 相方を連れてくる +inviteAdd／3 構えやすい ×intentMul／4 効果が強い ×fxMul（ターン・結界の硬さ +fxAdd）／5 絆の極み：果てない組も果てる・交代搾りは 2 回・技 ×power5
    bond: { need: [6, 16, 32, 60, 100], gain: { finish: 2, event: 8 }, power1: 1.1, inviteAdd: 0.15, intentMul: 1.5, fxMul: 1.5, fxAdd: 2, power5: 1.25 },
    // 子のスキルウェブとのつながり：組み合わせ技が決まると、組の子のウェブが webPts.finish、専用イベントで果てると webPts.event 進む。
    //   組の子のウェブが育っているほど（中央が開いている・周回を回り終えた数ごとに）、組の技 +webPer
    webPts: { finish: 3, event: 10 }, webPer: 0.05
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
      secretLevelDrain: { gold: 0.1 },
      thiefPick: { gold: 0.06, item: 0.25 },       // シーフちゃん：スリ
      thiefShadow: { gold: 0.1, item: 0.35 },      // シーフちゃん：忍び足の背後取り
      thiefSig: { gold: 0.15, item: 0.6 },         // シーフちゃん：胸の目隠しスリ
      thiefTribute: { gold: 0.08, item: 0.5 }      // シーフちゃん：手ずから貢がせ（拘束中、自分の手で差し出させる）
    },
    gearWearPerPulse: 1,         // 拘束の吸収1回ごとに、その部位の装備が溶かされる量
    manaVialRate: 0.4,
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
    loseWeight: 10,         // 先輩度：負け癖1段 × これ
    minGap: 5,              // 先輩度がこれだけ違うと、教える／追いつく
    gapKPer: 20,            // 教える効き目：差 20 ごとに +1 倍（最大 gapKMax）
    gapKMax: 3,
    // 拘束中
    bindFirstSec: 2.5,      // 拘束されてから、最初に教えるまで
    bindEverySec: 5,
    bindMaxPer: 3,          // 1回の拘束で教える回数
    bindDrainUp: 0.2,       // 後輩の吸う量 +20%（1回ごと。差が大きいほど多い）
    bindDrainCap: 2.0,
    bindLoseChance: 0,      // （使わない：教え合いで負け癖は上がらない。先輩扱いはそのまま）
    // こすり合わせ中（4 秒ごとに深まるたび）
    rubChance: 0.6,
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
    minShare: 20            // 吸った分が少なくても、これだけはあることにする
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
      resist: 10,           // 耐性：その子の部位の耐性がこれだけ下がる（永続）。吸った子の永続能力が1段上がる
      levels: 50,           // レベル：これだけ下がる。吸った子は、その経験値を自分のものにする
      weights: { rp: 1, upgrade: 1, resist: 1.2, levels: 1.2 }
    },
    backMul: 2.5,           // お願いされて自分から背中を向けたときの、その技の威力（背後からの強さに上乗せ）
    backCondGain: 1.5       // その子の蓄積デバフ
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
    eventKeepRate: 0.1,    // イベントの責め（どんどん増える）でも、冒険を始めたレベルのこの割合より下までは吸わない（2026-11-22）
    finalLevelRate: 0.0167,   // 最後のドレイン（2026-11-22）：冒険を始めたレベルのこの割合の段数を、まとめて搾り取る。2026-11-30：0.05 → 3 分の 1（かわりに、ほかの能力も吸う：balance.harvest.final）
    // 2026-11-23：濃さが自然に減るのは、歩いたとき・攻撃したときだけ（前は、時間・階段でも減っていた）
    //   1 回ごとに、濃さの actionRate.<move|attack> の割合が抜ける。×decayAboveMul を超えた分は、さらに aboveRate.<move|attack> の割合が抜ける
    decayAboveMul: 20,      // この倍率（濃さ 1900 = ×20）を超えた分は、よけいに抜ける
    actionRate: { move: 0.01, attack: 0.02 },
    aboveRate: { move: 0.08, attack: 0.12 },
    softCapMul: 40,         // 倍率がこれを超えたところは、濃くなりにくい（濃さ 3900 = ×40）
    softCapGainMul: 0.25,   // 超えたところで濃くなる量の倍率
    finalCumGapSec: 0.55,   // 最後のドレインの、2 回の射精音の間
    climaxPulseUse: 0.05,   // 絶頂中、吸われるたびに減る濃さ（絶頂した瞬間の濃さに対する割合）
    finalLeadSec: 1,        // 最後のドレイン：絶頂の残りがこの秒数になったら始める（絶頂の時間は止めて待つ）
    finalChargeSec: 2.6,    // 溜めの長さ（その子の台詞・鼓動・チャームポイントへ集まる光）
    finalSqueezes: 4,       // そのあと、チャームポイントで絞る回数（最後の 1 回で、残りの濃さを特大で吸う）
    finalSqueezeGapSec: 0.6,
    finalAfterSec: 1.2,     // 出し切ったあと、絶頂を終えるまで
    finalReserve: 0.4,      // 絶頂中の吸い上げでは、絶頂した瞬間の濃さのこれだけは使わずに残す（最後のドレインの分）
    finalMinDensity: 40,    // 最後のドレインは、濃さがこれより薄くても、これだけの濃さとして吸う（濃さ 0 でも起きる）   // 最後のドレイン：残っていた濃さ 1 あたり、経験値の基礎値のこれだけ（さらに、絶頂した瞬間の倍率が掛かる）
    floorKeep: 1,           // 階段を降りても、濃さは減らない（2026-11-23。前は 0.4：歩く・攻撃するときだけ減る）
    layer: 100,             // ゲージ1本ぶん（それを超えると、色が深くなって2本目に入る）
    popupMin: 3,            // これ以上濃くなったときだけ、主人公の上に出す
    // 濃くする専門の子：MP がいくつでも技で濃くする（mpAt）。技で濃くする量 ×hitMul・焦らしの間に濃くする速さ ×edgeMul
    //   例: <子のID>: { mpAt: 1, hitMul: 2.5, edgeMul: 2.5 } / 焦らしの名人: { edgeMul: 2.2, edgeSecMul: 1.8 }（焦らす時間 ×edgeSecMul）
    specialists: {},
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
    //   climaxHp：絶頂で減る HP（最大HP比。堕ち度 0〜5）。HP が 0 になったら敗北
    drainPerLevel: 0.3,
    mpPerLevel: 0.15,
    capPerLevel: 0.4,
    climaxHp: [0.08, 0.11, 0.14, 0.17, 0.2, 0.23],   // 8% から 3% ずつ増える（堕ち度 5 は 23%）
    rpPerLevel: 0.15,       // 雪辱ポイント：段階ごとに +15%（堕落で +75%）
    breathMpRate: 0.05,     // 甘い呼吸：誘いに乗ると、最大MPのこれだけ戻る
    meltHpMul: 0.85,        // とろけ肌：絶頂で減る HP
    joyGoldPerExp: 0.08,    // 溺れる悦び：吸われた経験値 1 あたりの所持金
    joyMaxPerHit: 3,        // 2026-11-27：1 回の吸われで戻る所持金の上限（高いレベルでは、1 回で数万 G になっていた）
    joyMaxPerFloor: 40,     // 1 階で戻る所持金の上限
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
    mockRubSec: 1.4
  },
  // 見せつけ返し（battle/combatCounter.js）：主人公の番の始めに、近く（maxDist 以内）の子が構える（chance × 戦い方の styleMul）。同時に maxReady 人まで
  //   構えている子を reach マス以内から攻撃すると（背後からは来ない）、威力が damageMul 倍になり、チャームポイントが目に焼き付く（burnTurns ターン）
  //   焼き付いている間：その子の種族への攻撃 ×burnDamageMul・その子が構えやすい ×burnedMul
  counter: {
    enabled: false,   // 2026-12-02：見せつけ返しは削除（combatCounter.js は、時限の印・貸し付けの残りの更新だけ）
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
  // 敗北後の夢（dream.js）
  dream: {
    sweetMpMul: 1.3,        // 甘える：次の冒険の最大MP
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
  },
  // 吸われた経験値の行き先（種族ごとの累計）
  drainedBy: {
    tiers: [300, 1500, 6000],                       // この量を超えるごとに、その子のオーラが濃くなる
    tierNames: ['ほんのり', 'たっぷり', 'あなたで育った子']
  },
  // 雪辱ポイントで得た拠点の強化（永続能力）を、吸われてしまう
  // カジノのゲーム（2026-11-28。battle/casino.js・ui/casinoView.js）。繁華街の最後の階「カジノの館」の台
  //   chipGold：チップ 1 枚のお金／expChips：1 レベルで、もらえるチップ（経験値で買うほうが割が良い）／cashRate：帰るとき、チップをお金に替える割合
  //   debtMax：ツケで遊べる枚数／debtMpPerChip：ツケを残して離れたときの取り立て（我慢の最大値 × 枚数）
  //   loseMpPerChip：負けたとき、責められて削れる我慢（我慢の最大値 × 賭けた枚数）／comeChance：負けたとき、その子がすぐそばへ来る確率
  //   slot.strip：リールの帯（ハートは 1 つだけ）／jackpotMul・tripleMul・pairMul：払い戻しの倍率／spinPerSec：リールの速さ（絵柄/秒）
  //   roulette.maxSectors：色の数（その階にいる子から）／payRate：当たったときの倍率（× 色の数）
  casino: {
    chipGold: 5, expChips: 6, cashRate: 0.8, debtMax: 30, debtMpPerChip: 0.01, loseMpPerChip: 0.02, comeChance: 0.5,
    bets: [1, 3, 5],
    slot: { strip: ['bust', 'hip', 'foot', 'hand', 'mouth', 'bust', 'hip', 'heart', 'foot', 'hand', 'mouth', 'bust'], jackpotMul: 30, tripleMul: 8, pairMul: 1.5, spinPerSec: 9 },
    roulette: { maxSectors: 6, payRate: 0.9, spinSec: 4 },
    highLow: { maxRounds: 8 }
  },
  // 負けの証（2026-11-27。data/defeatMarks.js）：織り直しの祭壇で 1 つ消す値段（雪辱ポイント）
  defeatMarks: { eraseCost: 150 },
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
    loseChance: 0.35       // その子への負け癖が進む確率
  },
  // 敵にアイテムを奪われ、その場で使われてしまう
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

  // 女の子それぞれの攻め方の、共通のしくみ（battle/combatSignature.js・ui/signatureView.js）
  //   技の setup に kind: 'strike' / 'terrain' / 'push' / 'dark' / 'declare' を書くと使える。種族ごとの常時の性質は data/signatures.js
  //   その子の力が目覚めていると（スキルツリーの完全体）、演出が豪華になり、setup.awake の数値に置き換わる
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
      maxPerOwner: 1,        // ひとりが同時に刻める予告の組の数
      lookDownMul: 1.25      // 2026-12-03：その子より 2 段以上低い所で当たると、見下ろされて強い（吸う量 ×）
    },
    // B 地形を変える
    terrain: {
      slick: { turns: 8, n: 7, r: 2, maxSlide: 3, bumpMpRate: 0.1, slideSec: 0.09 },          // ぬるぬる床：踏むと、その向きへ滑る（最大 maxSlide マス）。滑った先に女の子がいたら、胸に飛びこむ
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
  // 行商ちゃん
  merchant: {
    floorChance: 0.7,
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
  // 絶頂のしかた（battle/climaxKind.js・data/climaxKinds.js）。絶頂した瞬間に、どの種類かを決める
  //   drainMul：絶頂の瞬間の吸い上げの倍率 / points：絶頂させた子のスキルツリーに入る点（charm 魅力・cruel 凶悪・tease 意地悪）
  climaxKinds: {
    bind:       { drainMul: 1.0, points: { cruel: 2 } },                     // 拘束で果てる
    skill:      { drainMul: 1.0, points: { charm: 1, cruel: 1 } },           // 技で果てる
    combo:      { drainMul: 1.0, points: { charm: 1, cruel: 1 } },           // 組み合わせ技
    ultimate:   { drainMul: 1.0, points: { charm: 1, cruel: 1, tease: 1 } }, // 最上位技
    gaze:       { drainMul: 1.0, points: { charm: 2 } },                     // 見とれ
    burst:      { drainMul: 1.0, points: { tease: 2 } },                     // 暴発
    declared:   { drainMul: 1.2, points: { tease: 2 }, withinTurns: 1 },     // 宣言どおり（宣言が決まってから withinTurns ターン以内）
    edgeBreak:  { drainMul: 1.4, points: { tease: 3 }, condenseAt: 1.2 },    // 寸止めの決壊（焦らしの凝縮がこれ以上。上限は scent.condenseMax）
    showTouch:  { drainMul: 1.2, points: { charm: 2 }, withinTurns: 3 },     // 見せつけに触れて（触れてから withinTurns ターン以内）
    selfAccept: { drainMul: 1.6, points: { charm: 3 } },                     // 自分から（誘惑を受け入れて捕まった・あきらめた）
    crowd:      { drainMul: 1.3, points: { charm: 1, cruel: 2 }, binders: 3 }, // 何人かに同時に（binders 人以上に拘束されて）
    afterglow:  { drainMul: 1.6, points: { cruel: 2 } },                     // 追い絶頂（余韻のうちに・解放されて climax.chainTurns ターン以内に、また果てた）
    // 数えられて果てる（2026-11-20）：堕ちたシスターが dist マス以内で数えていて、カウント countAt 以下で彼女に拘束されている・審判と同じターン（judgeWithin）。
    //   溜めの 3 秒に「さん・に・いち」が重なり、弾けた瞬間に「ゼロ」。カウントは数え直し。弱さ「数えられると弱い」（カウント weakAt 以下で吸われる量）
    counted:    { drainMul: 1.2, points: { tease: 3 }, dist: 5, countAt: 0, judgeWithin: 0, weakAt: 2 },
    // 罠にかかって果てる（2026-11-20）：悪い効果・イベントの罠を踏んでから withinTurns ターン以内。
    //   果てたあと、女の子たちがまわりに罠を replant 個 仕掛け直す。弱さ「罠に弱い」（罠を踏んでから withinTurns ターンのあいだ吸われる量）
    trapped:    { drainMul: 1.2, points: { cruel: 1, tease: 2 }, withinTurns: 12, replant: 2 },
    // ステージ 2 の子の果て方（2026-11-21。docs/stage2/design.md 4 章）：その子の技のすぐあと（withinTurns ターン以内）に果てた。
    //   目印は save.currentRun.girlClimaxTag（battle/girls/<子のID>.js が付ける）
    beamed:     { drainMul: 1.2, points: { charm: 2, tease: 1 }, withinTurns: 1 },   // 撃ち抜かれて果てる（セクシーバニーのビーム・ゼロ距離）
    countered:  { drainMul: 1.25, points: { cruel: 2, tease: 1 }, withinTurns: 1 },  // 返されて果てる（お尻お姉さんのカウンター・お仕置き）
    cornered:   { drainMul: 1.2, points: { cruel: 1, tease: 2 }, withinTurns: 1 },   // 追いつめられて果てる（お尻シーフ：壁ぎわ・行き止まり）
    cloned:     { drainMul: 1.15, points: { tease: 3 }, withinTurns: 1 }             // 分身に果てる（おひめさまの分身。寵愛のもと）
  },
  // チャームポイントの一瞬（2026-11-20）：一枚絵のチャームポイントのアップ（フラッシュバックの絵だけ。クリティカルや勃起は付かない）
  //   絶頂の瞬間（その子のシーン以外）・焦らしが始まったとき（edgeChance）・悪い罠を踏んだとき（trapDist マス以内に見える子がいれば）
  //   gapTurns：絶頂の瞬間のほかは、これだけターンをあける
  // チャームポイントで直接責められる演出（2026-11-21。ui/charmStrikeView.js）：見た目だけ
  //   拘束のリズムの間隔が bindMinSec 秒以上（押しつぶし・お尻の重み・踏みしめ）なら、吸われる 1 回ごとに 1 拍
  //   必殺技が当たったら skillBeats 拍（bySkill で技ごとに）。フラッシュバックが出たときは critDelay 秒あとに
  //   必殺技は、この演出がそのまま攻撃になる（2026-11-21）：拍の数 = 攻撃回数、拍ごとに音と経験値のポップアップ。もとの演出の時間は使わない
  //     lead：始まってから 1 拍目まで／beatLag：当たってから押し付けるまで（ポップアップと音が、押し付けた瞬間に出る）／tailSec：最後の拍のあと
  //   se：拍ごとの音（部位ごと）
  charmStrike: {
    bindMinSec: 2.4, skillBeats: 3, gapSec: 0.36, critDelay: 1.0, bindSize: 360, skillSize: 440,
    lead: 0.25, beatLag: 0.22, tailSec: 0.75,
    bySkill: { succWakarase: { beats: 4, gapSec: 0.48, size: 480, pattern: 'steady' } },
    // 子ごとの責め方（2026-11-27）：回数はそのままで、演出の型を変える（combatEnemy.styleStrike）。イベントの責めには使わない
    //   press：ゆっくり押し当てる。1 拍ずつ sinkSec かけて沈み込み、じわっと吸う（拍の間は gapMin 秒以上）。押し当て終わりに一時状態 status
    //   charge：溜めを長く。1 拍目の前に chargeSec 秒たっぷり溜めて、むわっ
    //   slam：振り下ろす。拍ごとに絵が上へ持ち上がり、raiseSec 秒かけてゆっくり振り下ろして、落ちた瞬間に「むわっ」（拍の間は gapMin 秒以上）
    //   2026-11-28：型は技ごと（data/strikeFx.js の motion）。byGirl は、押し当て終わりの一時状態（status）だけに使う。smother：圧迫感のある押し付け（沈み込みが長い）
    styles: {
      press: { gapMin: 0.95, sinkSec: 0.5 },
      smother: { sinkSec: 0.8 },
      charge: { chargeSec: 1.1 },
      slam: { gapMin: 1.2, raiseSec: 0.75 }
    },
    byGirl: {
      bustSuccubus: { style: 'press', status: { id: 'limp', turns: 2 } },   // 胸に沈められて、骨抜き
      bustOnee: { style: 'press', status: { id: 'limp', turns: 2 } },
      plumpGal: { style: 'press', status: { id: 'limp', turns: 2 } },
      sweetOnee: { style: 'press', status: { id: 'limp', turns: 1 } },      // 甘やかしの手で、とろかされる
      princess: { style: 'press', status: { id: 'gazeLocked', turns: 2 } }, // 吸い付いて、離れない
      pinkBreathImp: { style: 'press', status: { id: 'dreamFog', turns: 2 } },   // ゆっくり吹きかける吐息
      peachGal: { style: 'slam' }, fallenDancer: { style: 'slam' }, hipOnee: { style: 'slam' }, hipThief: { style: 'slam' },   // お尻：上から、ゆっくり振り下ろして、ずしっ（むわっ）
      fallenSister: { style: 'charge' }, jitoMaid: { style: 'charge' },   // 足：溜めて、踏みしめる
      // ステージ 3（docs/stage3/design.md 5 章）
      witchSuccubus: { style: 'press' }, hypnoSister: { style: 'press' }, twinAngel: { style: 'press' }, pleadBunny: { style: 'press' },
      backBunny: { style: 'press' }, loveBunny: { style: 'press' }, pamperOnee: { style: 'press' }, gooGirl: { style: 'press' }, clingBunny: { style: 'press' },
      kissBunny: { style: 'charge' }, twinDevil: { style: 'charge' }, casinoBunny: { style: 'charge' },
      meltBunny: { style: 'slam' }, bigHipBunny: { style: 'slam' }, shrinkWitch: { style: 'slam' }
    },
    // リズムの型（2026-11-21）：at（1 拍目からの秒数）・bloom（溜めて「むわっ」と広がる拍）。回数の少ない型ほど、溜めが長い
    //   steady：同じ間隔（beats・gapSec）／heavy：1 回。たっぷり溜めて、むわっ／heavy2：1 回当てて、溜めて、むわっ
    //   double：二連打を 2 回／build：だんだん速くなって、最後にむわっ
    patterns: {
      heavy: { at: [0.95], bloom: [0], charge: 0.95 },
      heavy2: { at: [0, 1.15], bloom: [1], charge: 0.9 },
      double: { at: [0, 0.17, 0.72, 0.89] },
      build: { at: [0, 0.5, 0.9, 1.22, 1.46, 1.66, 2.36], bloom: [6], charge: 0.6 },
      // 2026-11-28：ドレインパルスの型を増やした（data/strikeFx.js）
      trickle: { at: [0, 0.26, 0.52, 0.78, 1.04, 1.3, 1.56, 1.82, 2.08] },              // 継続して、少しずつ
      longCharge: { at: [1.7], bloom: [0], charge: 1.7 },                                 // 長く溜めて、1 回
      heartbeat: { at: [0, 0.24, 1.0, 1.24, 2.0, 2.24] },                                 // とくん、とくん
      wave: { at: [0, 0.6, 1.0, 1.25, 1.45, 1.75, 2.25, 2.95] },                          // ゆっくり → 速く → ゆっくり
      linger: { at: [0, 0.3, 0.7, 1.25, 2.0, 2.95] },                                     // だんだん間があく
      sink: { at: [0, 1.0, 2.1], bloom: [2], charge: 0.7 }                                // ゆっくり 3 回、最後は溜めて
    },
    // 技ごとの型：最上位技 build／経験値を多く吸う大技 heavy2／遠くからの技 double／ほかは技ごとに決まった型（hashPatterns から）
    hashPatterns: ['steady', 'heavy', 'double', 'steady', 'heavy2'],
    skillSeGain: 0.75,   // 拍ごとの音に重ねる、その技の音（1 拍目と最後の拍）
    // 技の強さの段（2026-11-21）：強い技ほど、チャームポイントの絵を大きく・演出を派手に（combatEnemy.strikePower・ui/charmStrikeView.js）
    //   0 通常攻撃・軽い技 / 1 ふつうの技 / 2 大技（経験値を吸う） / 3 最上位技 / 4 中央の技（ウェブの中央で覚える。吸う量 centerMp 以上）
    powerSize: [0.8, 1.0, 1.25, 1.45, 1.65], lightMp: 0.06, centerMp: 0.55,
    se: { bust: 'pafuBounce', hip: 'hipBounce', foot: 'heelStep', hand: 'pamperPat', mouth: 'kissAir' }
  },
  charmGlimpse: {
    edgeChance: 0.5, trapDist: 8, gapTurns: 3,
    // 子ごとのチャームポイントのイベント（2026-11-20。docs/girls/charm-events.md）。gap：その子のイベントどうしの間（ターン）
    thief: { gap: 2, gazeAt: 3, gazeTurns: 1, maxLoot: 6 },   // 谷間の盗品：盗むたびに胸のアップ。盗品 gazeAt 個から、目が離せなくなる（gazeTurns）
    kiss: { gap: 1 },                                          // 近づく唇：印が増えるたびに、唇が一段ずつ迫る
    peach: { gap: 0 },                                         // 匂いの一枚絵：とろけ 30・60・90 でお尻が浮かぶ。断ると「ぷいっ」
    maid: { gap: 0 },                                          // 記録の頁：弱点を知られた・記録完了で、脚のアップに判が押される
    sweet: { gap: 3 },                                         // なでる手：付け込みの合図・骨抜き・魔力漏出で、手のアップ
    sister: { gap: 0 },                                        // 振り上げた脚：カウント 1 の鐘で掲げ、審判の踏みしめで踏み下ろす
    dancer: { gap: 3 },                                        // 舞台の幕：熱狂 40・100、踊りに目を奪われたとき
    imp: { gap: 2, washSec: 2.6, washAlpha: 0.38 },            // 吹きかけ：もやの上で見とれたとき、唇のアップと、桃色の視界
    succ: { gap: 0 },                                          // 育つ焼き付き：中毒 30・60・80・100 で胸が大きく。100 で画面の右下に焼き付く
    plump: { gap: 0, seenDelay: 1.8 }                          // 特等席：見物を始めると画面の右上に小さく。見られて果てると「見ーちゃった♡」
  },
  // 深い絶頂：経験値の濃さが densityAt 以上なら、どの絶頂でも深くなる（吸い上げ ×drainMul・ツリーの点 ×pointMul）
  deepClimax: { densityAt: 1200, drainMul: 1.5, pointMul: 1.5 },   // 自動プレイ（続けて遊ぶ）で、絶頂の瞬間の濃さの上位 1 割ほど
  // 敵ごとのスキルツリー（battle/skillTree.js・data/skillTrees.js）。ゲームをまたいで残る
  // 女の子ごとのしくみ（battle/girls/<子のID>.js）。キャラ設計書は docs/girls/<子のID>.md
  girls: {
    ...STAGE1B_GIRL_CFG,   // ステージ 1 の後半の 5 人（data/stage1Girls.js）
    ...STAGE2_GIRL_CFG,    // ステージ 2 の 10 人（data/stage2Girls.js）
    ...STAGE3_GIRL_CFG,    // ステージ 3 の 15 人（data/stage3Girls.js）
    ...STAGE4_GIRL_CFG,    // ステージ 4 の 16 人（data/stage4Girls.js）
    thiefChan: {
      // カモ度（0〜100。その冒険のあいだ）。100 になったら、もう下がらない
      kamo: {
        max: 100,
        gain: { gaze: 4, accept: 15, idle: 5, repeat: 3, hit: 1, pressPerSec: 1.5 },
        lose: { face: 5, escape: 8, resist: 5, kill: 20 },
        faceEvery: 2,          // 振り向いて下がるのは、このターンごとに 1 回まで
        idleSec: 3,            // 拘束中、これだけ連打しないと「連打をやめた」
        drainMax: 0.3,         // カモ度 100 で、彼女が吸う量 +30%
        surrenderMax: 0.5,     // カモ度 100 で、背後からの拘束の「はじめから身を任せている分」+50%（backAttack.bindSurrender に対して）
        callAt: 50,            // これ以上で「カモくん」
        fastMul: 1.5,          // カモの目利き（ウェブ）：上がり方
        stickyMul: 0.5,        // カモは逃がさない（ウェブ）：下がり方
        earlyLockAt: 80,       // いいカモ発見（ウェブ）：このカモ度で「カモ確定」
        squeezeMax: 0.3        // カモの搾り方（ウェブ）：カモ度 100 で、技で吸う量 +30%
      },
      // 背面ホールドの 3 段（脱力 = bound.surrenderRate で進む）
      hold: {
        phase2: 0.35, phase3: 0.7,
        mul: [1, 1.3, 1.75],   // ぎゅっ・だせだせ♡・出させる
        rhythmMul: 1.25,       // だせだせ♡：合いの手の拍（2 回に 1 回）は、さらに強い
        dasedaseUp: 1.6,       // だせだせ♡強化（ツリー）：2 段目・3 段目に、さらに
        pressSurrenderPerSec: 0.06,   // 身を任せる：脱力の溜まりが速くなる
        tributeEverySec: 4,    // 手ずから貢がせ（ツリー）：拘束中、このくらいの間隔で、自分の手で差し出させる
        ultMul: 2.2            // 全搾りの背面ホールド：はじめから 3 段目、さらに吸う量 ×ultMul
      },
      flee: { turns: 2, weight: 6 },          // 目覚め 0〜1：盗んだら離れる
      lurk: { awaken: 2 },                    // 目覚め 2：物陰で待つ（見えていても、隣に来るまで近づかない）
      behind: { awaken: 4, chance: 0.5 },     // 目覚め 4：いつも背後をねらう（向きを合わされたら回り込む）
      cling: { turns: 2, bindMul: 4 },        // ずっとおんぶ（ツリー）：拘束のあと、張りついて離れない
      watchMe: { dodge: 0.35 },               // 私だけ見て（ツリー）：ほかの子への攻撃が、空振りしやすい
      peekStrong: 1.6,                        // ちらり上手（ツリー）：ちらり見せの威力
      kissSteal: { turns: 3 },                // 意地泥棒（ツリー）：投げキッスが当たると、誘惑に弱くなる（注意散漫）
      likeSteal: { charmChance: 0.4 },        // 好意泥棒（ツリー）：投げキッスで魅了される確率
      // ないしょの透明化（ウェブのブリッジ）：主人公から hideDist マス以上離れると消える（姿もオーラも）。revealDist マスまで近づくと現れる。
      //   背後から現れて抱きつくと、深く身を任せてしまう（ambushSurrender）
      cloak: { hideDist: 4, revealDist: 1, ambushSurrender: 0.45 },
      // 隙うかがい（ウェブのブリッジ）：主人公の正面にいたら一歩引く確率・背後からの拘束の選ばれやすさ
      ai: { stepBackChance: 0.6, backBindMul: 2.5, blinkEvery: 4 }   // blinkEvery：背後へ回るのは、このターンごとに 1 回まで
    },
    kissDevil: {
      ai: { closeAt: 3, keepDist: 3 },        // 取り囲みキス（ウェブのブリッジ）：印 closeAt から詰める。それまでは keepDist マス離れる
      // キスの印（0〜5。完全体は 6）：主人公につく。増えるほど魅了され、最後は動けない
      mark: {
        max: 5, maxComplete: 6,
        decayTurns: 2, decayTurnsSlow: 3,   // キスされないまま、これだけたつと 1 つ減る（キスの道 2 段で slow）
        hitDown: 1,                         // 彼女に攻撃を当てると、これだけ減る
        afterPin: 1,                        // 動けない状態が終わると、ここまで戻る
        acceptGain: 2,                      // キスを受け入れた（誘い）
        drainPer: 0.08,                     // 印 1 つにつき、彼女が吸う量 +8%
        gazeAt: 3, faceAt: 3, walkAt: 4, pinAt: 5,
        pinTurns: 2, pinTurnsLong: 3        // 動けない（吸い上げの道 2 段で long）
      },
      vacuum: { pinnedWeight: 12, waveUp: 1.35, drainUp: 1.6 },   // 深吸いバキュームキス：動けないと、まず使う／吸い込みの波 4 回／+60%
      hugMarkEvery: 3,                      // 抱きしめキスで印 +1 になる間隔（秒。吸い上げの道 4 段）
      prisonMarks: 3,                       // くちびるの檻：一度に付く印
      ear: { style: 'vacuum', mpRate: 0.02, shake: 3, everyMul: 1, vacuum: { every: 1.0, ramp: 0.12, max: 2, shakeAdd: 1 } }   // 耳拘束（balance.earLock）：吸い付いたまま、吸い続ける（2026-11-28）
    },
    peachGal: {
      // いつもの匂い（まわりのもや）と、とろけ（0〜100。主人公につく）
      aura: { r: 2, rWide: 3, gain: 5, gainWideMul: 1.5, outside: 8, completeGain: 2 },
      melt: { max: 100, rub: 6, rubUp: 12, swing: 12, cushionPerSec: 3, temptAt: 30, swayAt: 60, giveUpAt: 90, temptMul: 1.5, drainMax: 0.25 },
      // 仲良し度（0〜100。その冒険のあいだ）
      friend: {
        max: 100,
        gain: { accept: 15, noStruggle: 5, auraPerTurn: 1, approach: 5 },
        lose: { resist: 5, hit: 5, kill: 20 },
        friendUp: 1.5,                      // 甘えんぼの道 3 段：仲良し度の上がり方
        drainMax: 0.3, callAt: 50
      },
      sulk: { mpRate: 0.06 },               // おねだりを断ると、すねて少し吸う（おねだりの道 1 段）
      cushionUp: 1.4,                       // ももクッション +40%（むんむんの道 3 段）
      hugUp: 1.3                            // 甘えんぼの道 4 段：拘束で吸う量
    },
    jitoMaid: {
      ai: { sidestepChance: 0.6, readRange: 6 },   // 先読み（ウェブのブリッジ）：正面から外れる確率・先回りする距離
      // 観察（0〜5。その冒険のあいだ）：彼女が主人公を見ているあいだに進む
      watch: {
        max: 5, everyTurns: 3, sight: 6, fastMul: 1.5,
        habitGain: 1, climaxGain: 2, hitDown: 1, awayTurns: 3, perfectStart: 2,
        weakAt: 1, aimAt: 2, readAt: 3, edgeAt: 4, doneAt: 5
      },
      weakMul: 1.15,          // 弱点の部位（足・胸）で突く（観察 2 から）
      overwriteMul: 1.1,      // 弱点が口・手・お尻：足で「上書き」する
      readMul: 1.2,           // 観察 3：避ける先を読む（遠距離の技）
      doneMul: 1.2,           // 観察 5：記録、完了
      weakUpMul: 1.3,         // 観察の道 3 段：弱点を突く技
      knee: { softSec: 3, grindSec: 7, mul: [0.6, 1.0, 1.45], grindUp: 1.3, pressUp: 1.6 },   // 膝ぐりぐりの 3 段（そっと・ぐりぐり・ぐりぃっ）
      edgeMul: 1.6,           // 膝の道 4 段・観察 4：焦らしが長い（寸止めの決壊を狙う）
      cling: { turns: 1, bindMul: 4 },
      reportTurns: 3          // 読み上げ：弱点看破（吸われる経験値が増える）のターン
    },
    sweetOnee: {
      ai: { watchDist: 3 },                   // 見守り（ウェブのブリッジ）：付け込めるまで、この距離を保つ
      // 安心（0〜100。主人公につく）。溜まるほど損になる
      relief: {
        max: 100, pat: 10, patUp: 15, heart: 15, accept: 25, comfort: 10, comfortUp: 20, idlePerTurn: 3,
        hitDown: 15, resistDown: 10, awayDown: 5, awayDist: 4, nearDist: 2,
        noticeAt: 30, temptAt: 60, exploitAt: 80, exploitAtEarly: 70, meltAt: 100,
        drainMax: 0.6,        // 安心 100 で、とろとろ甘やかしドレイン +60%（ほかの技は drainOther）
        drainOther: 0.25,
        surrender: 0.4,       // 安心 100：捕まると、はじめから身を任せている
        completeStart: 30
      },
      holdUp: 1.3, drainUp: 1.4, cling: { turns: 1, bindMul: 4 },
      holdReliefEvery: 3      // 恋人つなぎで、安心が上がる間隔（秒）
    }
  },
  // スキルウェブ（docs/skill-web.md）：中央が開いたとき、同じ系統の子・同じステージの子のゾーンに入る点（ゾーンごと）
  // deeds（2026-11-21）：絶頂のほかにも、ウェブが進む（battle/combatTree.js の webDeed）。自分から誘惑に乗ったときほど、多い
  //   accept 誘いを受け入れた／deliberate わざと当たった／timeout 黙っていた（断らなかった）／lured 自分から食らいに行った
  //   showTouch 見せつけに触れた（invited：誘いに乗って触れた）／bindIdle 拘束中、もがかない（bindIdleAfter 秒から、毎秒）
  //   crit 女の子の攻めが、クリティカルに当たった
  //   climaxMul：絶頂のしかたで入る点の倍率／climaxBonus：絶頂させた子に、さらに（3 本とも）
  web: { spreadLineage: 6, spreadStage: 2,
    deeds: {
      accept: { charm: 4, tease: 2 },
      deliberate: { charm: 5, cruel: 2 },
      timeout: { charm: 2, tease: 2 },
      lured: { charm: 3, cruel: 2 },
      showTouch: { charm: 3 },
      showTouchInvited: { charm: 5, tease: 2 },
      bindIdle: { cruel: 0.6, tease: 0.6 },
      crit: { cruel: 3, charm: 1 }
    },
    bindIdleAfter: 2,
    climaxMul: 2.5,
    climaxBonus: { charm: 2, cruel: 2, tease: 2 } },
  // 拠点の「織り直しの祭壇」（battle/webTrade.js）：雪辱ポイントの出し入れ
  //   weakStepCost：永続デバフを 7% 消す値段／eraseBase + erasePerStep × 段：敵のウェブのノードを 1 つ消す値段（後ろほど高い）
  //   sellGain：敵のウェブのノードを 1 つ開いたときにもらえる雪辱ポイント（少なめ。消す値段より必ず安い）
  // 拠点の「補充の箱」：持っている数が、この数より少なければ、この数にする（補充の心得の段 0〜3）
  refill: [
    { manaVial: 1 },
    { manaVial: 2, purifyingDrop: 1 },
    { manaVial: 2, purifyingDrop: 2, trapSight: 1 },
    { manaVial: 3, purifyingDrop: 2, trapSight: 2 }
  ],
  spillBindWeightMul: 1.8,   // こぼれ拘束を持つ子は、拘束を選ぶとき、こぼれ拘束をこの倍選びやすい（2026-11-29）
  // リアルタイムの遠距離攻撃（2026-11-29。battle/combatShots.js・data/girlShots.js）
  //   collectEvery：1 ターンにこの回数受けるたびに、すべての子がこぼれた雫へ 1 歩（collectRange マス以内の雫）
  //   向き：正面 キスマーク ×frontMarkScale の大きさ／背後 まき散らし backSpill つぶん／左右「耳に弱い」+sideEarPct%・音がその耳に残る
  //   sideEarLockChance：左右から当たった投げキッス（耳拘束を持つ子）が、そのまま耳に吸い付く確率
  // 攻撃の向き（2026-11-29。battle/combatDirection.js・data/girlDirs.js）：技が当たると chance で、部位 × 向きの効果（mpRate・weakPct・spill・bindMul）。
  //   得意な向きなら必ず・×favPow。その子の吸う量 ×(favMul ＋ 周 × favLapK ＋ 開いたノードの割合 × favOpenK。ウェブのぶんは favWebMax まで)
  dirSkill: { chance: 0.4, favPow: 1.5, favMul: 1.2, favLapK: 0.05, favOpenK: 0.2, favWebMax: 0.5, mpRate: 0.015, weakPct: 2, spill: 1, bindMul: 1.6 },
  //   2026-11-29 直し：hitSpillChance・hitSpill：正面・横から当たっても、この確率で hitSpill つぶん、こぼれる（背後だけでは、ほとんど起きなかった）。
  //     multi：撃つ子が 2 人以上いると、ひとりの間隔 ×(1 + everyPer × (人数 - 1))（everyMax まで）・だれかが構えてから gapSec 秒は、ほかの子は構えない。
  //     遠距離攻撃から、耳拘束には移らない（sideEarLockChance・cross.earLockChance は、なくした）。キスマークは、frontMarkScale 1.8 → 1.2
  // 2026-12-01：speedMul（弾の速さ。全体に遅く）・streak（連続ヒット：つづけて当たるほど、溜め ×(1 + aimPer×k)・大きさ ×(1 + sizePer×k)・速さ ÷(1 + slowPer×k)。k は maxK まで。
  //   need：その子に streak.need が無いときの回数。行動は data/girlShots.js の streak）。collectEvery・collectRange は使っていない（前の「5 回でみんなが動く」）
  // 多段の技（2026-12-01。combatSkillKind.multiHitDebuff）：minHits 回以上当たる技は、perHits 回ごとの節目（最後を除く）で chance の確率で一時状態（turns ターン）。1 回の技で maxPerSkill まで
  multiHit: { minHits: 4, perHits: 3, maxPerSkill: 2, chance: 0.45, turns: 1 },
  // 大きな胸・お尻（2026-12-01。combatBigBody.js・docs/stage4/design.md 3-6）。どの子が持つかは girls[子].body
  //   growNeed：大きさが 1 つ上がる育ちの点（吸う drainPts・拾う pickPts）／max：大きさの上限（ここで、はち切れ）
  //   drainPer：大きさ 1 つごとの吸う量 ＋／burstTurns・burstDrainMul：はち切れたあと／afterBurst：はち切れたあとの大きさ
  //   bounceMul：弾力の側から叩いたときのダメージ ×／bounceSpill・bounceSpillPer：弾かれてこぼれる確率（＋大きさ 1 つごと）
  //   pressPer：胸・お尻の技 1 回でたまる圧（× 大きさ）／pressDecay：まわりに大きい子がいないターンに抜ける圧／pressSpillDiv：圧のこぼれの量
  // 付けられ物（デメリット装備。2026-12-01。combatGear.js・data/forcedGear.js）
  //   skillChance：付ける技が当たったとき／perGearMax：同じ物の上限／totalMax：全部の上限／floorsToLoosen：何階抜けるとゆるむか
  forcedGear: { skillChance: 0.35, perGearMax: 2, totalMax: 5, floorsToLoosen: 2 },
  bigBody: { growNeed: 5, drainPts: 1, pickPts: 2, max: 5, drainPer: 0.06, burstTurns: 3, burstDrainMul: 1.3, afterBurst: 3, burstShots: 4, buttonSpeed: 4,
    bounceMul: 0.5, bounceSpill: 0.25, bounceSpillPer: 0.08, pressPer: 7, pressDecay: 12, pressSpillDiv: 3,
    underTurns: 2, rippleAt: 3, ripplePer: 0.12, cleaveAt: 2 },   // 下敷きのターン（＋大きさ/2）・揺れの波紋・谷間にしまう大きさ
  // love（2026-12-01）：連続で当たるほど重い（streakMpPer × 連続。streakMax 倍まで）・恋わずらい（drainPer × 回数。max まで）・連続のこぼれ（spillPer × (連続-1)。spillMax まで）
  //   gazeAt 見とれ・weakAt その部位に弱く weakPct・captureAt とりこ（引き寄せられて捕まる。吸う量 ×captureDrainMul）
  shots: { love: { streakMpPer: 0.35, streakMax: 3, drainPer: 0.06, max: 0.9, spillPer: 0.2, spillMax: 0.8, gazeAt: 3, weakAt: 6, weakPct: 2, captureAt: 10, captureDrainMul: 1.3 }, speedMul: 0.7, streak: { need: 4, aimPer: 0.45, sizePer: 0.35, slowPer: 0.3, maxK: 4 }, frontMarkScale: 1.2, backSpill: 2, sideEarPct: 2, hitSpillChance: 0.45, hitSpill: 1,
    multi: { gapSec: 0.9, everyPer: 0.25, everyMax: 1.75 },
    // 移動を控えめに（2026-11-29。combatShots.shooterRest）：射程の内側では inRangeHold、外では outRangeHold の確率で、その番は歩かない
    move: { inRangeHold: 0.75, outRangeHold: 0.45 },
    // 挟み撃ち（2026-11-29。combatShots.shotCross）：反対側どうし（左と右・前と後ろ）の 2 人の弾が windowSec 秒のうちにそろって当たると、挟み撃ち。
    //   左右：「両耳キス」（耳に弱い +sideEarPct × earMul・両耳に音が残る）／前後：大きなキスマーク（markScale）と、まき散らし spill つぶん
    //   どちらも、我慢を drainMul 倍吸う。syncChance：撃つ子がいると、反対側の子が合わせて構える（予告「挟み撃ち」が出る）
    cross: { windowSec: 1.2, syncChance: 0.45, earMul: 4, drainMul: 2, markScale: 1.4, spill: 3 } },
  // 結界を張る子のウェブ（2026-11-29。combatGimmick.placeBarrier）：k = 開いたノードの割合 × openK ＋ 回り終えた周 × lapK（max まで）
  //   結界の硬さ ×(1 + k)・続くターン +3k・radiusAtLaps 周から囲いの輪 +1・squeezeFrom から、囲いの中にいると毎ターン我慢 -squeezePer × k（果てない）
  barrierWeb: { openK: 1, lapK: 0.4, max: 4, radiusAtLaps: 3, squeezeFrom: 0.6, squeezePer: 0.008 },
  // 敵の意地悪な作戦（2026-11-29。battle/combatScheme.js）
  //   finishAt：我慢がこの割合以下で、こぼれのとどめ（こぼれ技 ×finishMul・ほかの技と拘束 ×finishOtherMul）
  //   keepBelow：この割合以下（finishAt より上）で、こぼし続ける（こぼれ技 ×keepMul・果てさせる技 ×keepOtherMul）
  //   growUntil：濃さがこれに届くまで、果てさせる技 ×growFinishMul・焦らしの技 ×growEdgeMul。届いたら、果てさせる技 ×ripeFinishMul
  scheme: { finishAt: 0.012, finishMul: 10, finishOtherMul: 0.3, keepBelow: 0.3, keepMul: 3, keepOtherMul: 0.3, growUntil: 400, growFinishMul: 0.15, growEdgeMul: 1.6, ripeFinishMul: 2.2 },
  webTrade: { weakStepCost: 30, eraseBase: 25, erasePerStep: 6, sellGain: 4, lapEraseMul: 0.8, socketCost: 80 },   // socketCost：奪われた力を取り返す値段（段ごと。battle/girlSockets.js）   // lapEraseMul：一周分まとめて消すと、1 つずつ消す合計の、この倍（2026-11-29）
  // レアスキル（data/rareSkills.js・battle/rareSkill.js）。勇者のウェブのブリッジの先。冒険に持っていけるのは 1 つだけ
  //   cost：開く値段（雪辱ポイント）。bladeMul 剣気のダメージ・reasonMul 理性の吸われる量・sealMul 封印で残る弱さの割合・vowRpMul 誓いの雪辱ポイント
  // 女の子ごとの立ち回り（2026-11-19。docs/girls/tactics.md）：似たり寄ったりにならないよう、ひとりずつ違う役割
  //   thiefSteal：拘束されている主人公から、隣でスリを働く（every ターンに 1 回）
  //   kissSignal：キスの印が at になると、階の子みんなに居場所を知らせる（1 階に 1 回）
  //   peachShove：お尻で、ほかの子のいるほうへ押しやる（scan マス先に子がいるとき、chance）
  //   maidCoach：観察 at から、ほかの子に主人公の弱点を教える（その部位の技を mul 倍選びやすい）
  //   sweetNap：安心 at 以上で、彼女のそばで何もしないと「魔力漏出」（turns。力が抜けていく）
  //   sisterChorus：dist マス以内で、ほかの子の技が当たっても、審判のカウントが減る（1 ターンに 1 回）
  //   impSupport：ほかの子が拘束していると、離れたまま範囲の吐息で援護（範囲の技を mul 倍選びやすい）
  //   dancerCheer：まわり range マスの子に声援の舞（turns ターン、吸う量 ×mul。every ターンに 1 回）
  tactics: {
    thiefSteal: { every: 3 },
    kissSignal: { at: 3 },
    peachShove: { chance: 0.4, scan: 3 },
    maidCoach: { at: 2, mul: 1.6 },
    sweetNap: { at: 60, turns: 3, dist: 1 },
    sisterChorus: { dist: 3 },
    impSupport: { mul: 3 },
    dancerCheer: { range: 3, turns: 3, mul: 1.25, every: 5 }
  },
  // 床のトラップ（docs/traps.md・data/floorTraps.js・battle/combatFloorTraps.js）。踏むまで分からない（罠見の水晶で見える）
  //   perFloor：1 階あたりの数（perFloorAdd × (階 - 1) を足す）／onPath・onChoke：踏まれやすい所に置く／goodRate：良い効果の割合／minStartDist：来た階段からこのマス数より近くには置かない
  //   heal：癒やしの泉の MP（最大の割合）／buffTurns：加護・力・苔のターン／rpBase：雪辱の欠片（+ 階）
  //   fogTurns・leakTurns・pitTurns・exposeTurns：一時状態のターン／shackleSteps：近くの子が寄ってくる歩数
  //   memoryDensity：甘い記憶の床で濃くなる量（技 5 回ぶん）／slickN・slickTurns：ぬるぬるの床
  floorTraps: {
    perFloor: { min: 6, max: 8 }, perFloorAdd: 0.5, goodRate: 0.25, minStartDist: 4,   // 2026-12-01：少し多く・道の上に多く（前は 5〜7・goodRate 0.3・onPath 0.4）
    onPath: 0.55, onChoke: 4, mistMpRate: 0.12,   // 踏まれやすく：onPath の割合は階段までの道の上、残りは通路・出入り口が onChoke 倍選ばれやすい
    heal: 0.35, buffTurns: 8, rpBase: 3,
    fogTurns: 5, leakTurns: 3, pitTurns: 2, exposeTurns: 4, shackleSteps: 2,
    memoryDensity: 90, slickN: 6, slickTurns: 8
  },
  // ユニーク（docs/girls/unique.md）：ほかの子より少し出にくい（spawnMul）。HP・吸う量 ×1.3。倒すと雪辱ポイント +rp。中央が開いたときの系統への伝わり ×spreadMul
  unique: { spawnMul: 0.7, hpMul: 1.3, drainMul: 1.3, rp: 30, spreadMul: 2 },
  //   2026-11-24：金の宝箱（各ステージの中ほどの階に 1 つ・ほかの階に goldChance）から。offer 個から選ぶ。rpOnReturn：拠点に戻ったときのポイント。guideChest：導きの星の宝箱 +
  // 2026-11-29：外周のレアスキル（firstMul 先手の極意・breakTurns 解き放ち（抜け出したあと捕まらないターン）・comboMul 組み破り・spillMul こぼれぬ器・goldMul 黄金の夢）
  rareSkills: { cost: 500, bladeMul: 1.4, reasonMul: 0.85, sealMul: 0.5, vowRpMul: 1.5, goldChance: 0.08, offer: 2, rpOnReturn: 60, guideChest: 0.2,
    firstMul: 1.8, breakTurns: 3, comboMul: 0.6, spillMul: 0.5, goldMul: 2 },
  // 連携（battle/combatLink.js）：主人公のまわり 8 マスの同じ系統の子。ウェブで開いたノードが openNeed 以上の子だけ加われる
  //   perMember：2 人目から 1 人ごとに吸う量 +・formMul：系統の人数がそろった陣形（三角・菱形・環）の吸う量
  // 耳拘束（2026-11-28。battle/combatEarLock.js）：口の技が真横から当たると、その耳に吸い付いて離れない（拘束ではない。主人公は動ける）
  //   every：キスし直しの間隔（秒。リアルタイム。この範囲でくじ）／mpRate：1 回のキスで削れる我慢（最大値の割合。我慢だけ）
  //   shake：振りほどくのに要る、彼女の方へ振り向く回数／decaySec：振り向かないと、この秒ごとに 1 回ぶん戻る
  //   cooldownSec：振りほどかれてから、また吸い付けるまで／knock：はじき飛ばすマス数
  //   weakAfterSec：吸い付かれたまま、この秒数をこえると、キスのたびに「耳が弱い」+weakPct%
  //   vacuum（吸い付いたまま吸い続ける子。キス小悪魔）：every 秒ごと、1 回ごとに +ramp（max 倍まで）。振りほどきは +shakeAdd 回
  //   girls[子の ID].ear に書いた値で、子ごとに上書きする（スキルウェブの cfg でも変わる）
  earLock: {
    every: [1.3, 2.6], everyMul: 1, mpRate: 0.025, shake: 3, decaySec: 1.5, cooldownSec: 3.5, knock: 2,
    weakAfterSec: 6, weakPct: 0.5,
    //   我慢が尽きても、すぐには果てない。吸い付かれたまま、主人公の番に何もせず climaxIdleSec 秒たつと、耳キスで果てる
    //   （主人公の番のときだけ数える。女の子の技の最中・敵の番は数えない。動く・向きを変えると 0 に戻る）。果てると「耳が弱い」+climaxWeakPct%
    climaxIdleSec: 20, climaxWeakPct: 2,
    limitIdleSec: 40,   // 2026-12-02：限界のあいだは、耳キスで果てるまで長く（前は climaxIdleSec と同じ 20 秒で、耳で果てることが多すぎた）
    vacuum: { every: 1.0, ramp: 0.12, max: 2, shakeAdd: 1 },
    bothEdgeSec: 1.6
  },
  link: { openNeed: 8, perMember: 0.12, formMul: 1.5 },   // 前後挟み撃ちは、行動予告の挟み撃ち（intentPlus.pincer）にまとめた
  skillTree: {
    stageNeed: [3, 6, 10, 15, 20, 12, 16],   // 各段に上がるのに要る点（1 段目から）。1〜4 段：ゾーン・5 段：ブリッジ・6〜7 段：外周（2026-11-29）。合計 82 点で 1 周
    completeAt: 5,                    // 3 本とも、この段に届くと完全体
    // 周回（2026-11-28）：完全体のあとも、同じウェブを 2 周目・3 周目と育てる。周の点は 1 周目の needMul 倍。
    //   周で開いたノードは、1 周目の効果をもう一段（boost 倍ぶん）強くする。周の中央は、その周のごほうび（data/skillTrees.js の lapReward）
    //   2026-11-29：10 周まで。周で開いたノードの上乗せは、2〜3 周目 boost・4 周目から boostLate（少し低め）
    laps: { max: 10, needMul: [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5], boost: 0.5, boostLate: 0.3, lateFrom: 4 },
    favoriteMul: 2,                   // その子の得意な絶頂は、点がこの倍
    defeat: { giveUp: { charm: 3 }, exhausted: { cruel: 5 } },   // 負け方：あきらめた・経験値を吸い尽くされた
    // 育ちたがる：伸ばしたい枝（次の段にいちばん近い枝）のための攻めを選びやすい（battle/combatTree.js）
    //   行動の重み（attack 通常・bind 拘束・special 必殺技・tactic 手口・idle 様子見）・見せつけの出やすさ（showOff）・焦らす長さ（edgeSec）
    want: {
      charm: { special: 1.3, tactic: 1.2, showOff: 1.6 },
      cruel: { bind: 1.4, attack: 1.15 },
      tease: { special: 1.2, idle: 1.4, edgeSec: 1.4 },
      sayChance: 0.3            // 見えているとき、伸ばしたいことを口にする確率（1 つの階で 1 人 1 回）
    }
  },
  // 女の子どうしの相乗効果（battle/debuffSynergy.js）：chainGain＝連鎖発症で、ほかの子の蓄積ゲージが溜まる量
  debuffSynergy: { chainGain: 2 },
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
  // 暴発（2026-11-20。docs/burst.md）：経験値の濃さが ×minMul 以上で、ふつうの攻撃を受けると chance で暴発する。
  //   吸い上げは 1 回だけ（kindMul.burst 倍）。MP は burstKeep.mp まで戻り、余韻は afterglowTurns ターン
  //   暴発のあと mockTurns ターン「なめられ」：まわりの子が見下して焦らしを増やす（焦らしの長さ ×mockEdgeMul、MP が mockEdgeMpAt 以下で焦らし始める）。
  //   なめられているあいだ、拘束の焦らしの最中は、もがいても抜けられない
  burst: { minMul: 10, chance: 0.25, afterglowTurns: 2, mockTurns: 15, mockEdgeMul: 1.6, mockEdgeMpAt: 0.35,
    // 負けぐせ（2026-11-22。combatRelease.js）：その子に暴発させられるたびに +1（max まで・永続）。
    //   その子の前では、暴発に要る濃さ ÷(1 + minPer × 数)（floorMul まで）・確率 +chancePer × 数（chanceMax まで）・その子の技で吸われる量 ×(1 + drainPer × 数)
    habit: { max: 5, minPer: 0.2, floorMul: 2, chancePer: 0.08, chanceMax: 0.9, drainPer: 0.06 },
    // 出しきりの誘い（専用イベント）：暴発のあと inviteTurns ターンのうちに、濃さが minDensity 以上残っていれば、hostDist マス以内の子が寄ってきて誘う。
    //   断らなければ、3 回焦らし直す（技 dens 回分 ＋ いまの濃さの pct。回ごとに）。最後のドレインは finalMul 倍
    release: { inviteTurns: 8, minDensity: 60, hostDist: 8, dens: [1, 2, 3], pct: [0.15, 0.25, 0.35], finalMul: 3 } },
  // flow（流れの型。data/climaxFlows.js）：絶頂の長さ ×climaxMul（吸う量は同じ。1 秒あたりを濃く。短くても minSec 秒）・最後の溜め ×finalChargeMul・段で濃くなる量 ×densMul
  //   assist（加勢。まれ）：仲のいい子が dist マス以内にいると chance で、最後の段の前に加わる（sec 秒・技 dens 回分 ＋ いまの濃さの pct）
  // 絶頂のあと「主人公の力が、女の子に移る」（2026-11-23。battle/combatAftermath.js）
  //   shiftDelay：絶頂が終わってから「移る」まで／useDelay：拘束が解けて（シーンが閉じて）から使い道まで／auraTurns：勇者の力の印が残るターン
  //   強さ k = その子が上がったレベル ÷ refLevels（kMin〜1）。子ごとの使い道と確率は B.girls.<子>.after
  aftermath: { shiftDelay: 0.3, useDelay: 0.8, auraTurns: 6, refLevels: 30, kMin: 0.3 },
  // イベントの加勢（2026-11-22。girls/girlEvent.js の EVENT_FRIENDS）：イベントの 2 回目の始まりに、仲のいい子が dist マス以内にいれば chance で加勢。
  //   加勢のあいだ、吸う量のエスカレート ×mul・濃くなる量 ×densMul（その子は押さえ役。技は使わない）
  eventAssist: { chance: 0.35, dist: 8, mul: 1.3, densMul: 1.3 },
  solo: { flow: { climaxMul: 0.55, minSec: 5, finalChargeMul: 0.6, densMul: 1, assist: { chance: 0.12, dist: 6, sec: 3.4, dens: 2.5, pct: 0.06 } }, startMul: 1.5, expPerSec: 3.0, capPulseSec: 3.0, pulsesPerSec: 2, shareMul: 1.8, kindMul: { skill: 1, combo: 1, ultimate: 1.6, gaze: 1, burst: 2.0, release: 1.4 }, burstTurns: 6,
    burstKeep: { mp: 0.5 }, burstSecMul: 0.4,
    growMul: 2,
    drainLineSec: 3,        // 絶頂の最中の言葉責めが入れ替わる間隔（秒。拘束の絶頂も同じ）
    finish: { below: 0.3, ultimate: 0.5 },
    sceneSec: { see: 2.6, tease: 2.2, after: 3.0, afterBurst: 1.2 },
    // チャームポイントで吸う（ui/soloSceneView.js）：責め 1 段ごとの寄り tease・余韻の寄り after・いちばん寄ったときの拡大 zoom・部位を置く高さ centerY（画面の割合）
    charmFocus: { tease: 0.18, after: 0.4, zoom: 1.7, centerY: 0.42 } },
  // 演出の早送り：Ctrl を押している間、ゲームの時間が speed 倍で進む（拘束・選択肢の最中は等速）
  fastForward: { speed: 3 },
  defeatSkipSpeed: 8,     // 敗北の「目を閉じる」：真っ暗なまま、この倍の速さで演出を進める（吸われる量は同じ）
  // 拠点（雪辱ポイント）
  baseCamp: {
    rpOnDefeat: { base: 10, perFloor: 5, perClimax: 2 },
    rpOnClear: 60
  },
  // 拠点の強化（data/shopCatalog.js の BASE_UPGRADES）の 1 段あたり
  // 新しい手（2026-11-30。battle/combatTactics.js）
  //   carry：抱えて運ぶ（species の子・となりで chance・1 ターン予告・seek マス以内の仲間の子のそばまで、最大 steps マス・1 マス stepSec 秒・使ったら cdTurns 休む）
  //   bell：鈴をつける（range マスまで・turns ターン・歩くたびに hearRange マス以内の子が気づく）
  //   mimic：声真似（2〜range マスで chance・予告は「様子見」のふり・turns ターンのうちに、声のほうを向くと、背中を取られて次の番に拘束）
  //   surround：包囲（まわり 8 マスのうち at 人以上。吸われる量 ×(1 + drainAdd)・まき散らし +spillAdd つぶん）
  girlTactics: {   // 2026-11-30（既存の tactics とは別）
    carry: { species: ['bustSuccubus', 'plumpGal', 'bigHipBunny', 'bustOnee', 'hipOnee', 'pamperOnee', 'thighBunny'], chance: 0.22, stepSec: 0.32, maxSec: 4, cdTurns: 6 },   // 2026-12-01：距離の上限（seek・steps）は無し
    bell: { species: ['nigiIdol', 'loveBunny', 'pleadBunny', 'sexyBunny', 'casinoBunny', 'kissBunny'], chance: 0.22, range: 3, turns: 8, hearRange: 14, cdTurns: 10 },
    mimic: { species: ['kissDevil', 'pinkBreathImp', 'soleImp', 'twinAngel', 'twinDevil', 'jitoMaid', 'nekoMaid'], chance: 0.18, range: 6, turns: 1, cdTurns: 8,
      lines: ['「……たすけて……！」', '「こっち……来て……！」', '「お願い、見捨てないで……」', '「勇者さま……どこ……？」'] },
    surround: { at: 4, drainAdd: 0.3, spillAdd: 1 }
  },
  // 我慢の二重底「限界」（2026-12-01。battle/combatLimit.js・docs/limit.md）
  //   我慢が尽きると「限界」：我慢のゲージは絶頂ゲージ（満タンから）。0 で果てる
  //   floorRate：拘束の外では、絶頂ゲージはこれより下がらない（女の子はとどめを刺せない）／skillCap：女の子の技 1 回で削られる上限（最大の割合）
  //   bindRatePerSec：拘束の中で、1 秒に削ってよい量（焦らしながら、ゆっくり）。持ち分は bindBudgetMax まで貯まる
  //   density・spill：どんな技でも、濃くなり、こぼれる／bindSpillSec・bindDensity：拘束の中でも、この秒ごとに
  //   holdLineSec・holdLineChance：なかなか果てさせてくれない一言／zoom：画面の寄り
  //   beg：おねだり（rateMul：おねだりした拘束の削る速さ・drainPerSec：その子が自分から削る量（1 秒に最大の割合）・weakPct：その部位の弱さ・density：濃さ）
  limit: {
    enabled: true, floorRate: 0.3, skillCap: 0.05, bindRatePerSec: 0.03, bindBudgetMax: 0.08,
    density: 6, spill: 1, bindSpillSec: 3, bindDensity: 4, holdLineSec: 9, holdLineChance: 0.25, zoom: 1.06,
    stallSec: 8, stallDrainPerSec: 0.02,   // 拘束されたまま絶頂ゲージが stallSec 秒減らなければ、女の子が自分から削る（もがけないので、止まらないように）
    beg: { rateMul: 4, drainPerSec: 0.06, weakPct: 2, density: 20, charmWeakMul: 2, spamTurns: 3, refuseSpill: 2 }   // 2026-12-01：charmWeakMul（チャームポイントで、を選ぶと、その部位に ×倍 弱く）・spamTurns（聞いてもらえないと、こぼれ技の連発）・refuseSpill（こぼれ技が無い子）
  },
  // ハメの追加と、いちばん嫌な行動（2026-11-30。battle/combatSpite.js・docs/hame-ideas.md）
  //   kick：蹴り飛ばし（主人公が heroNear マス以内に近づいた雫のそばの子が chance で予告。dist マス先へ蹴る。蹴った瞬間、主人公から spill つぶん。重なった雫は splitMax まで飛び散る）
  //   herd：追い込み漁（range マス以内に気づいた子が minGirls 人以上。まわり trapR マスで、逃げ場の無さ（壁・行き止まり・粘液）が minScore 以上の所へ追い込む。
  //         主人公が階段から stairsWatch マス以内に来ると、ひとりが階段の前をふさぐ）
  //   last：最後のひとつ（callRange マスの子が気づく。技が当たるたびに take の量を取る）／empty：空っぽ（技が当たるたびに「◯◯に弱い」+weakPct%）
  //   weights：いちばん嫌な行動の重み（弱い部位 ×(1 + 弱さ%/weakDiv)・上限 weakCap／我慢 lowMp 以下で拘束 ×lowMpBind／背中から ×behindMul／拾い戻しの最中のこぼれ技 ×collectSpillMul／レベルが低いとき、こぼれ技 ×lowSpillMul）
  //   denyRange・denyChance：主人公から denyRange マス以内の雫は、横取りしに行く確率が少なくとも denyChance
  spite: {
    herd: { range: 9, minGirls: 2, trapR: 5, minScore: 9, stairsWatch: 7 },
    last: { callRange: 12, take: { rp: { rate: 0.2, min: 1 }, mpMax: { rate: 0.2, min: 1 }, guard: { rate: 0.25, min: 1 }, resist: { flat: 2 } } },
    empty: { weakPct: 1 },
    // 保証人（2026-12-01 作り直し）：吸われる速さ ×slowMul（じっくり）。主人公が near マスより 1 マス遠いごとに k +1：
    //   こぼれ spillPer × k の確率で 1 + floor(k/2) つ（spillMax まで）・その子の部位の弱さ weakPer × k %（weakMax まで）・我慢 mpPer × k
    guarantor: { slowMul: 0.5, near: 2, spillPer: 0.15, spillMax: 3, weakPer: 0.3, weakMax: 3, mpPer: 0.004 },
    weights: { weakDiv: 40, weakCap: 2.5, lowMp: 0.3, lowMpBind: 1.6, behindMul: 1.4, collectSpillMul: 1.4, lowSpillMul: 1.4 },
    denyRange: 2, denyChance: 0.8
  },
  // ステージの特別な区画（2026-11-30。battle/combatAreas.js・docs/areas.md）
  //   club：地下のクラブの大ステージ。show＝ショータイム（every ターンごと・range マス以内・見とれ gazeTurns・我慢 mpRate×踊る人数・濃さ density×人数・notice マスの子が気づく・ステージの上の子の技 ×powerMul）
  //         onStage＝舞台に上げられる（notice マスの子が気づく・こぼれ +spillAdd・受ける技 ×takenMul）
  //   rain：雨の裏通りの粘液の溜まり場（上にいると我慢 mpRate・spillChance でこぼれる・こぼれ +spillAdd・上の子の技 ×powerMul・spawnRange マスに近づくと spawn が這い出る）
  areas: {
    club: { show: { every: 4, range: 7, gazeTurns: 1, mpRate: 0.03, density: 8, notice: 12, powerMul: 1.3 }, onStage: { notice: 20, spillAdd: 1, takenMul: 1.2 } },
    rain: { slime: { mpRate: 0.03, spillChance: 0.35, spillAdd: 1, powerMul: 1.25, spawnRange: 3, spawn: 'gooGirl' } }
  },
  // 子ごとの技のテコ入れ（2026-11-30。battle/combatEscalation.js・表は data/girlEscalation.js・docs/escalation.md）
  //   段：tier2Open・tier3Open（開いたノードの割合）・tier4Laps（回り終えた周）。段 3 は 1 周でも
  //   t2Chance：段 2 の副次効果のくじ／t3Chance：段 3 で、技が「育った技」（溜め＋新しいしくみ）になるくじ
  //   charge：溜め（秒・威力）。big＝大技（奥義・〜Big・溜めのある技）／t3＝育った技／hissatsu＝段 4 の大技（必殺化）
  //   reworkMpMul：我慢だけだった技の、我慢の量の倍率（'exp' に作り替えた技は reworkExpMpMul・expRate は reworkExpRate）
  escalation: {
    tier2Open: 0.3, tier3Open: 0.6, tier4Laps: 2, t2Chance: 0.45, t3Chance: 0.35,
    charge: { bigSec: 1.6, bigMul: 1.15, t3Sec: 1.0, t3Mul: 1.2, hissatsuSec: 2.6, hissatsuMul: 1.6 },
    reworkMpMul: 0.6, reworkExpMpMul: 0.6, reworkExpRate: 0.02,
    buffCap: 2.2, pamperCut: 0.02, nodeFallbackLevels: 2, sigilLevels: 3, jarLevels: 4,
    stat: { rp: { rate: 0.05, min: 1 }, mpMax: { rate: 0.04, min: 1 }, guard: { rate: 0.05, min: 1 }, resist: { flat: 2 } },
    call: { range: 9, stepSec: 0.3 },
    copy: { turns: 4, levels: 2 },
    promise: { brokeMpRate: 0.15, brokeLevels: 3, keptMul: 1.5 },
    reserve: { mpRate: 0.12, levels: 3 },
    mark: { turns: 6, mul: 1.25, grow: 1.08 },
    shoo: { turns: 3, mul: 1.5 },
    share: { levels: 1 }
  },
  // NPC（吸われている冒険者）との感覚共有（2026-11-30。battle/combatSenseShare.js・docs/sense-share.md）
  //   つながる：見入る watchSec 秒・nearRange マス以内に nearTurns ターン・吸っている部位の弱さが weakAt% 以上・前に助けた冒険者・誘いの印に乗る
  //   ほどける：breakRange マスより離れる・背を向けたまま backTurns ターン・冒険者が放される／倒れる
  //   ear：耳の共有（吸い上げの区切りごと。我慢 最大値×mpRate・耳が弱い +weakPct%・lineEvery 回ごとに一言）
  //   npcSpill：冒険者のまき散らし（区切りごとに chance。lateAt から 2 つ。1 つ = 冒険者のレベル×levelRate。
  //             女の子が拾う：growMul で育つ／主人公が拾う：冒険者の吸われ具合を drainSec×returnRate 戻す）。heroSpill：つながっていると主人公からも
  //   invite：誘いの印（区切りごとに chance。冒険者ひとりに 1 回まで。turns ターンで消える）
  senseShare: {
    watchSec: 3, nearRange: 2, nearTurns: 2, weakAt: 20, breakRange: 6, backTurns: 2, coolTurns: 3,   // coolTurns：自分でほどいたあと、そばにいる・同じ弱さでつながらないターン数
    ear: { mpRate: 0.006, weakPct: 0.25, gain: 0.6, lineEvery: 4 },
    npcSpill: { chance: 0.85, lateAt: 0.45, floodAt: 0.8, levelRate: 0.06, growMul: 2, returnRate: 0.06 },   // 2026-12-02：まき散らしを大きく（floodAt から 3 つぶん）
    heroSpill: 1,
    invite: { chance: 0.2, turns: 5 }
  },
  // 最後まで搾り取る（2026-11-30。battle/combatHarvest.js）
  //   lowRate：レベルが、冒険を始めたレベルのこの割合以下で「低い」（身体検査・搾り出し）
  //   taste：系統ごとに、最後のドレインでいっしょに吸う能力（rp 雪辱ポイント・mpMax 我慢の最大値（鍛えた段）・guard その子の部位への抵抗（段）・resist その子の部位の耐性）
  //   final：最後のドレインで吸う量（いまの量 × rate。最低 min。耐性は flat）／norm：身体検査で「多い」を比べる、ふつうの量
  //   inspect：身体検査（everyTurns ターンごと・range マス以内のこぼせる子）
  //   squeeze：搾り出し（chance で構える・range マスまで届く・使ったら cdTurns 休む・能力を drops 種類 × amount、スキル・ノードを pieces こ。何も無ければ emptyTurns の骨抜きと弱点むき出し・こぼれ癖 +emptyHabit）
  // 絶頂のドレイン 1 回ごと（2026-12-04。battle/combatClimaxDrain.js）：直接吸われる演出と、デバフ・能力のドレイン（数値は仮）
  //   weakPct：吸われるたびに、その部位の「◯◯に弱い」が +weakPct%／statPerPulse：能力のドレインが貯まる量（1 を越えた回に吸う）・stat：1 回に吸う量（harvest.final と同じ形）
  //   kissMarkEvery：口で吸われると、この回数ごとに画面にキスマーク
  //   popupMergeSec：この秒数のうちに吸われた弱さは、部位ごとに 1 行へまとめて出す（何人にも吸われたとき）
  climaxDrain: { weakPct: 0.3, statPerPulse: 0.34, stat: { rp: { rate: 0.02, min: 3 }, mpMax: { rate: 0, min: 1 }, guard: { rate: 0, min: 1 }, resist: { flat: 2 } }, kissMarkEvery: 3, popupMergeSec: 0.2 },
  harvest: {
    lowRate: 0.05,
    taste: { thief: 'rp', idol: 'rp', succubus: 'mpMax', onee: 'mpMax', imp: 'guard', gal: 'guard', bunny: 'guard', maid: 'resist', fallen: 'resist' },
    final: { rp: { rate: 0.06, min: 10 }, mpMax: { rate: 0.08, min: 1 }, guard: { rate: 0.1, min: 1 }, resist: { flat: 8 } },
    norm: { rp: 500, mpMax: 20, guard: 20, resist: 20, skill: 3, node: 8 },
    inspect: { everyTurns: 6, range: 8 },
    squeeze: { chance: 0.6, range: 2, cdTurns: 3, drops: 3, pieces: 2, emptyTurns: 3, emptyHabit: 30,
      amount: { rp: { rate: 0.12, min: 20 }, mpMax: { rate: 0.15, min: 1 }, guard: { rate: 0.2, min: 1 }, resist: { flat: 10 } } }
  },
  // 鍛錬の柱（2026-11-29。battle/heroTrain.js・ui/heroTrainView.js）：雪辱ポイントで、我慢の最大値と部位への抵抗を上げる。
  //   per：1 段の上げ幅（我慢の最大値は量・抵抗は %）／max：段の上限（かなり高め）／費用：cost × (1 + costGrow × いまの段)
  //   部位への抵抗：その部位で吸われる量 ×100 / (100 + %)（250 段で 500% → 約 1/6）。抜け出すのに要るクリック数は変えない
  heroTrain: {
    maxMp: { per: 30, max: 300, cost: 12, costGrow: 0.06 },
    guard: { per: 2, max: 250, cost: 10, costGrow: 0.06 }
  },
  baseUpgradeValues: {
    maxMp: 50, maxHp: 10, expBonus: 0.08,
    entryPick: 1,          // 夢の選び手：入るときのスキルの候補 +1/段（0 段はランダムに 1 つ）
    battleSense: 1,        // 戦いの勘：技能を選べるまでの撃破数 -1/段
    merchantLuck: 0.1,     // 行商ちゃんとの縁：行商ちゃんがいる確率 +10%/段
    pickupLuck: 0.12,      // 落とし物の勘：装備が落ちている確率 +12%/段
    restoreUp: 0.1,        // 呼び戻しの心得：「力を呼び戻す」で戻るレベルの割合 +10%/段
    detourPlus: 1,         // 道しるべ：寄り道の選択肢 +1/段
    // 勇者のウェブの外周（2026-11-29。battle/heroUps.js）：1 段ごと
    attackUp: 0.06, bindGuard: 0.05, climaxGuard: 0.08, heartWard: 0.08, densityCool: 0.06, spillGuard: 0.12, goldSense: 0.12, rpBonus: 0.08
  },
  // 勇者のウェブの周回（2026-11-29。battle/heroWeb.js）：ぜんぶ開くと 2 周目、その次が 3 周目（max で打ち止め）。
  //   周のノード：そのノードが上げる段を、1 周目の上げ幅の boost 倍ずつ上乗せ（段の上限は越える）。段で伸びない強化（武器の開放・索敵 など）は、ゾーンの alt。ブリッジは alt ×2
  //   値段：1 周目の値段 × costMul[周 - 1]。rewards[k]：k 周目を回り終えたごほうび（入るときのレベル・攻撃・吸われる我慢）
  heroWebLaps: {
    max: 3, costMul: [1, 1.5, 2], boost: 0.5, minCost: 60,
    alt: { charm: { attackUp: 1 }, cruel: { maxHp: 1, maxMp: 1 }, tease: { expBonus: 1, goldSense: 1 } },
    rewards: {
      2: { name: '勇者の力・改', desc: 'ダンジョンに入るときのレベル +300・攻撃のダメージ ×1.1', startLevel: 300, attackMul: 1.1, drainMul: 1 },
      3: { name: '勇者の極み', desc: 'ダンジョンに入るときのレベル +600・攻撃のダメージ ×1.25・吸われる我慢 ×0.9（2 周目のぶんと重ならない）', startLevel: 600, attackMul: 1.25, drainMul: 0.9 }
    }
  },
  // その冒険だけの技能（data/runSkills.js）。敵を everyKills 体倒すごとに、offer 個から 1 つ選べる
  runSkills: {
    everyKills: 15,   // 2026-11-24：武器技のレベル上げが入って、選ぶ機会が増えたので 10 → 15
    offer: 3,
    values: {
      swordCombo: 0.2, fistCombo: 0.15, attackCap: 0.15,
      // 武器の能力（data/weapons.js）
      swordChain: 1, swordEdge: 0.15, fistPower: 0.15, spearReach: 0.2, spearPush: 0.25, spearEdge: 0.15,
      bowRange: 2, bowRapid: 0.15, bowPower: 0.15, staffThrift: 0.3, staffPower: 0.15, staffSplash: 0.25,
      mpUp: 60, drainGuard: 0.12, coolHead: 0.2, killHeal: 0.05, steadyHand: 0.15, heartGuard: 10,
      quickMind: 0.1,     // 早い立ち直り：スキルのクールダウン -10%/回
      keenEye: 0.05,      // 見切りの目：敵の技を避ける確率 +5%/回
      calmBreath: 0.01    // 静かな呼吸：毎ターン MP 最大値の 1%/回
    },
    // スキル（押して使う技能）。左上に maxActive 枠まで（武器のスキル weaponSlots 枠・ほかのスキル otherSlots 枠）。強いものほど cooldown（主人公のターン数）が長い
    //   power：攻撃のスキルの威力（攻撃力 power。敵の HP は enemy.hpBase ×階の増え幅）
    maxActive: 4,   // 武器技 2 ＋ 汎用スキル 2（2026-11-24）
    focusBuffMul: 1.6,   // イベントでかかる「集中」の、与えるダメージの倍率
    // スキルレベル（武器以外のスキル）。もう一度選ぶと 1 上がる（max まで）。
    //   1 レベルごとに grow の値を足し（ターン・マスは切り捨て）、クールダウンを cdCut ずつ縮める
    levels: {
      max: 3,            // 汎用スキル
      cdCut: 0.15,
      weaponMax: 5,      // 武器技
      // 2026-11-27：武器技は、使うほどレベルが上がる。使った回数（その冒険の合計）が useNeed に届くたびに +1（技能の「Lv+1」とは別に）
      useNeed: [6, 14, 26, 42],
      weaponCdCut: 0.08,
      // 整数の値（ターン・マス）は切り捨てるので、+0.5 は Lv3・Lv5 で 1 ずつ、+0.25 は Lv5 で 1 増える
      grow: {
        // 武器技
        lunge: { mul: 0.2, steps: 0.5, stun: 0.25 },
        whirl: { mul: 0.15, push: 0.5 },
        seiken: { mul: 0.4, stun: 0.5 },
        hakkei: { mul: 0.2, push: 0.5, stun: 0.25 },
        thrust: { mul: 0.2, len: 1, stun: 0.25 },
        sweep: { mul: 0.15, push: 0.5 },
        pierceShot: { mul: 0.2, range: 1, stun: 0.25 },
        spreadShot: { mul: 0.15, side: 0.5 },
        flamePillar: { mul: 0.2, range: 0.5, wide: 0.25 },
        purgeLight: { mul: 0.15, stun: 0.25 },
        // 汎用スキル
        backstep: { dist: 0.5 },
        sprint: { dist: 1 },
        vault: { dist: 0.5 },
        swap: { range: 1, stun: 0.5 },
        stealth: { turns: 2 },
        blink: {},                               // クールダウンだけ縮む
        heal: { mpRate: 0.1 },
        coolSplash: { densityMul: -0.12 },
        mikiri: { turns: 1, evade: 0.08 },
        steadfast: { turns: 1, gaugeDrop: 1 },
        barrier: { drainMul: -0.1, turns: 1 },
        flash: { range: 1, stun: 0.5 },
        seal: { turns: 1, range: 1 },
        thunder: { rate: 0.15 }
      }
    },
    weaponSlots: 2,
    otherSlots: 2,
    active: {
      // ---- 汎用スキル ----
      pressSelf: { cooldown: 1, expRate: 0.1, boost: 0.05 },      // 押し付け自慰（負けの証）：経験値を自分から出す・彼女の強さ +boost
      backstep: { cooldown: 8, dist: 3 },                        // 飛び退き
      sprint: { cooldown: 10, dist: 6 },                         // 駆け抜け
      vault: { cooldown: 12, dist: 3 },                          // 跳躍（敵を越える）
      swap: { cooldown: 14, range: 4, stun: 1 },                 // 入れ替わり
      heal: { cooldown: 12, mpRate: 0.25 },                      // MP 回復
      coolSplash: { cooldown: 12, densityMul: 0.6 },             // 濃さを下げる
      mikiri: { cooldown: 16, turns: 4, evade: 0.25 },           // 敵の技を避けやすい
      seal: { cooldown: 18, range: 5, turns: 3 },                // 1 体の技・拘束を封じる
      flash: { cooldown: 18, range: 4, stun: 2 },                // 近くの敵をひるませる
      stealth: { cooldown: 20, turns: 6 },                       // 気づかれにくい
      blink: { cooldown: 22, minDist: 10, safeRange: 4 },        // 遠くへ跳ぶ
      steadfast: { cooldown: 22, turns: 4, gaugeDrop: 3 },       // 状態異常を消す・かからない（清めの息をまとめた）
      barrier: { cooldown: 24, turns: 5, drainMul: 0.4 },        // 吸われにくい
      thunder: { cooldown: 30, rate: 0.35 },                     // 見えている敵すべて
      // ---- 武器技（data/weapons.js）。[固有技, 範囲技] ----
      lunge: { cooldown: 8, steps: 2, mul: 1.5, stun: 0 },        // 剣：踏み込み斬り
      whirl: { cooldown: 14, mul: 0.9, push: 0 },                 // 剣：旋風斬り（まわり 8 マス）
      seiken: { cooldown: 8, mul: 2.5, stun: 0 },                 // 拳：正拳（触れない）
      hakkei: { cooldown: 12, push: 3, stun: 2, mul: 0.8 },       // 拳：発勁
      thrust: { cooldown: 10, len: 4, mul: 1.4, stun: 0 },        // 槍：突進突き（直線を貫く）
      sweep: { cooldown: 12, mul: 1.0, push: 0 },                 // 槍：薙ぎ払い（前 3 マス ＋ 2 マス先の 3 マス）
      pierceShot: { cooldown: 10, range: 8, mul: 1.2, stun: 0 },  // 弓：貫通矢
      spreadShot: { cooldown: 12, mul: 0.8, side: 1 },            // 弓：拡散矢（向きと、左右 side 本ずつ）
      flamePillar: { cooldown: 10, range: 5, mul: 1.3, wide: 0 }, // 杖：炎の柱（十字）
      purgeLight: { cooldown: 18, mul: 0.5, stun: 0 }             // 杖：浄化の光（見えている子すべて ＋ 状態異常を消す）
    }
  },
  // 堕ち度を操作するアイテム（堕落の蜜・清めの聖水）
  fallItems: { purityPts: 1 },   // 堕落の蜜・清めの聖水：堕ち度を 1 段上げる・下げる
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
    resistDrop: 6,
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
    allyCaptured: 5,
  },
  ally: {
    hp: 120,
    mp: 150,
    charmRate: { mage: 1.3, priest: 1.7 },
    stunTurns: 2,
    charmOnHit: 3,
    charmOnDrain: 5,
    witnessRange: 6,
    charmDecay: 2,
    healRate: 0.3,
    healRange: 4,
    mpRegenPerTurn: 2
  },

  // ---- 成長・癖 ----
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
  // 永続デバフの台帳（battle/permanentDebuffs.js）。resistStep：部位の耐性が 0 より下がった分を、この量ごとに 1 段と数える（消すときも 1 段ずつ戻る）
  // 永続デバフ「◯◯に弱い」（data/weaknesses.js・battle/weakness.js）。すべての女の子で共通
  //   step：果てる・負けるたびに増える弱さ（%。上限なし）／globalPer：弱さが step 増えるごとに、すべてのドレイン +この %
  weakness: { step: 7, globalPer: 1 },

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
    rememberBoost: 0.6,         // 最後に負けた技の重みの上乗せ
    rememberTierBonus: { stranger: 0, familiar: 0.2, knowing: 0.4 },
    codexBase: { attack: 3, bind: 2, special: 1, tactic: 1 }   // 図鑑の「傾向」の基準
  },

  // ---- 音 ----
  audio: {
    maxVoices: 28,   // 2026-11-29：16 → 28（重なる SE が多く、古い音が途中で切れていた）
    // 2026-11-29（まき散らしなどで、音がぶつぶつになる）：
    //   sameMax：同じ音が同時に鳴る数の上限（SE_TABLE の maxSame で個別に）／sameSkipSec：同じ音が 2 つ以上鳴っていて、この秒数のうちにまた来たら、鳴らさない
    //   duckFrom：鳴っている数がこれをこえると、新しい音を √(duckFrom / 数) 倍に／maxSources：鳴っている音の部品（発振器・ノイズ）の合計の上限
    //   上限をこえたときに止めるのは、いちばん早く鳴り終わる音（古い順ではない）
    sameMax: 3, sameSkipSec: 0.06, duckFrom: 10, maxSources: 600,   // 2026-12-02：400 → 600（本物の録音の粒を使う音は、部品が多い）
    // 余韻の静けさ（2026-11-30。audio.setCalm）：BGM を gain 倍まで小さく・hz より高い音を落とす。sec 秒かけて
    calm: { gain: 0.45, hz: 1400, sec: 1.2 },
    // 効果音の仕上げ（2026-11-29。core/seMaster.js）：すべての SE を、ひとつの段でまとめる。enabled: false で、前の鳴り方に戻る
    //   reverbSend：ふつうの音の響きへの送り／reverbClear：耳元の音（乾いて近く）／behindReverbMul：背後の音（遠く）
    //   exciter：低音の倍音（小さなスピーカー向け）／drive：ゆるい飽和／shelfHighDb・mudCutDb：つや・濁り／comp・limiter：まとめる・割れない
    //   gainJitter：毎回の大きさの揺らぎ／dupWindowSec・dupGainMul：同じ音が同時に重なったら、あとの音を小さく／noiseCorr：ノイズの左右の似かた
    fx: { enabled: true, reverbSend: 0.14, reverbClear: 0.05, behindReverbMul: 1.8, reverbSec: 1.6, reverbDamp: 0.55, reverbReturn: 0.9,
      exciter: 0.3, drive: 1.4, shelfHighDb: 1.5, mudCutDb: -1.5, lowCutHz: 35, makeup: 1.1,
      comp: { threshold: -18, knee: 12, ratio: 3, attack: 0.004, release: 0.24 }, limiter: { threshold: -3, ratio: 20, attack: 0.001, release: 0.15 },   // 2026-11-29：release を長く（重なったとき、ざらつかない）
      gainJitter: 0.06, dupWindowSec: 0.035, dupGainMul: 0.55, noiseCorr: 0.7 },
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
    behindDot: -0.4,
    behindLowpassHz: 2200,
    verticalPitch: 0.04,
    // 2026-12-02：立体定位（core/spatial3d.js・spatialPan.spatialFor）。enabled: false で、前の左右の音量差だけに戻る
    //   itdSec：両耳の時間差の最大／shadowHz：真横の音の、遠い耳に届く高さの上限（頭の影）／farGain：真横の音の、遠い耳の大きさ／nearEarGain：近い耳を少し大きく
    //   behindHz：真後ろの音のこもり／notchDb：背後の耳の形のくぼみ（8 kHz）／distK・distMin：距離での小ささ／airHzFar・airTiles：遠いほど高い音が消える
    //   reverbPerTile：遠いほど響く／width：真ん中の音に残す広がり
    //   near（耳元）：farCut（反対の耳をどれだけ消すか）・farHz（反対の耳に届く高さ）・nearBoost（近い耳を大きく）・lowDb/lowHz（近接効果の低音）・highDb/highHz（息の細部）・dry（響きを消す）
    //   nearBy：耳元の度合い（斜めの隣・前後の隣・2 マス横）
    ear3d: {
      enabled: true, itdSec: 0.00066, shadowHz: 1700, farGain: 0.5, nearEarGain: 0.18, behindHz: 3400, notchDb: -7,
      distK: 0.11, distMin: 0.42, airHzFar: 5200, airTiles: 12, reverbPerTile: 0.1, width: 0.32,
      near: { farCut: 0.9, farHz: 650, nearBoost: 0.35, lowDb: 5, lowHz: 230, highDb: 4.5, highHz: 5200, dry: 0.92 },
      nearBy: { nearDiag: 0.55, nearFront: 0.3, nearTwo: 0.22 }
    }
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
        reinforce: { everyTurns: 39, maxEnemies: 8, minPathDist: 10 },
        aggroRange: 14           // 見通しがいいので、遠くからでも気づかれる
      },
      // 草むら：奥は seeRange マス以内に来ないと見えない（隠れている敵も）。主人公が入っていると、敵が気づく距離が hideAggro まで縮む
      //   待ち伏せ：草むらに踏み込むと ambushChance で、まわり（ambushRange マス以内の、見えない草むら）から ambush 体が飛び出してくる。
      //   一度飛び出したら ambushCooldown ターンは起きない。その階の敵が ambushMaxEnemies 以上なら起きない
      tallGrass: { patches: { min: 7, max: 10 }, rMin: 2, rMax: 4, seeRange: 1, hideAggro: 3,
        ambushChance: 0.3, ambush: { min: 1, max: 3 }, ambushRange: 4, ambushCooldown: 8, ambushMaxEnemies: 11 },
      // 花畑：踏むと MP が mpHeal 回復する代わりに、経験値が density 濃くなる。lureRange 以内の子が、lureChance で香りに気づく
      flowers: { patches: { min: 3, max: 5 }, rMin: 1, rMax: 3, mpHeal: 0.03, density: 10, lureRange: 7, lureChance: 0.35 },
      // 地形（2026-11-21。dungeon/meadowTerrains.js・docs/stage2/design.md 10 章）：階ごとに、重み weight のくじで選ぶ
      //   grass：草むらの数（null なら無し）／flowers：花畑の数／deadEnds：行き止まりの数と長さ／dungeon：その地形だけの地形・視界の上書き
      terrainChoices: 2,   // 階段を降りるとき、地形の候補をいくつ見せるか（4 つから、くじで。どちらかを選ぶ）
      terrains: {
        //   icon / color：階段を降りるときの、地形を選ぶ札
        meadow: { weight: 1, label: '草原', icon: '☘', color: '#8fd06a', desc: '見通しのいい野原と小道。ところどころに行き止まり',
          grass: { min: 1, max: 2, rMin: 1, rMax: 2 }, flowers: { min: 3, max: 5 }, deadEnds: { min: 4, max: 6, len: [3, 6] } },
        // 森（2026-11-23）：幅 2〜3（trailWidth）の曲がりくねった獣道（wobble：それやすさ）で空き地をつなぐ（loopRate：輪の多さ）。
        //   木（trees：広い所に 1 本ずつ立つ割合。通れないが、まわりは歩ける）・わき道（spurs）・森の奥への小さなくぼみ（hollows：行き止まり）
        forest: { weight: 1, label: '森', icon: '♣', color: '#5fa646', desc: '曲がりくねった獣道。木立で見通しが悪く、わき道や小さなくぼみが多い',
          grass: null, flowers: { min: 1, max: 2 }, clearings: { min: 9, max: 12, rMin: 2, rMax: 3 },
          trailWidth: [2, 3], wobble: 0.35, loopRate: 0.35, trees: 0.06, spurs: { min: 4, max: 7, len: [5, 10] }, hollows: { min: 8, max: 11, len: [2, 4] },
          pressureMul: 1.5,   // 長居のターン（警告・援軍・大物）と、階段が見えるまでのターンの倍率（道が入り組んで、時間がかかるので緩く）
          dungeon: { fovRadius: 6, aggroRange: 8, width: 61, height: 43, enemiesPerFloor: { min: 4, max: 6, perFloor: 0.5 }, packSize: { min: 1, max: 2 } } },
        riverside: { weight: 1, label: '川辺', icon: '≈', color: '#9fd6ff', desc: '野原を川が横切る。橋は数本だけ。川の向こうは見える',
          grass: null, flowers: { min: 2, max: 3 }, river: { width: [3, 4], bridges: [2, 3], wander: 0.35 } },
        // お花畑（2026-11-23）：広い野原が一面の花（flowers）。花の生け垣（hedges：野原ごとに perRoom 本、長さ len。壁だが見通しは通す）。
        //   flowerStep：この地形の花を踏んだとき（どこも花なので、1 歩ずつは弱く。そのかわり、歩くほど濃くなる）
        flowerField: { weight: 1, label: 'お花畑', icon: '✿', color: '#ffb3d9',
          desc: '一面の花畑。花の生け垣で道は曲がるが、見通しはいい。どこを歩いても甘い香りで、少しずつ濃くなる',
          grass: null, flowers: { min: 32, max: 38, rMin: 2, rMax: 4 }, hedges: { perRoom: [1, 2], len: [3, 6] },
          flowerStep: { mpHeal: 0.008, density: 3, lureChance: 0.08 },
          dungeon: { clearings: { min: 6, max: 8, rMin: 6, rMax: 9, attempts: 260, margin: 3 }, treeScatter: 0, aggroRange: 13 } }
      },
      // 最後の階：決まった形のボスの庭園（meadowTerrains.js の BOSS_GARDEN）。ふつうの子・援軍・冒険者・行商・罠は出ない
      bossMap: { label: '姫の庭園', desc: 'おひめさまの玉座へ続く、花の庭園',
        dungeon: { width: 46, height: 32, fovRadius: 9, reinforce: { everyTurns: 99999, maxEnemies: 0, minPathDist: 10 } } }
    },
    // ステージ 1：桃色の地下迷宮（2026-11-23。dungeon/dungeonTerrains.js・docs/stage1/design.md 1 章）。地形のくじ（階段で 4 つから 2 つ選ぶ）
    dungeon: {
      terrainChoices: 2,
      terrains: {
        stone: { weight: 1, label: '石の回廊', icon: '▦', color: '#ff9dcc', desc: 'いつもの部屋と通路。大広間には、甘い霧' },
        // 牢獄：部屋の上に牢（roomChance・openChance：扉の開いた牢。中にお金）。閉じた牢に prisoners 人。
        //   格子の手：閉じた牢の格子の隣を通ると、grabMpRate の MP を吸われ、grabStop の確率で足が止まる（1 ターン）
        prison: { weight: 1, label: '牢獄の区画', icon: '▥', color: '#c9a2ff', desc: '牢屋の並ぶ区画。格子の中から、女の子が手を伸ばしてくる。開いた牢には、お金',
          prison: { roomChance: 0.75, openChance: 0.35, minW: 7, minH: 6 }, prisoners: { min: 2, max: 4 }, grabMpRate: 0.04, grabStop: 0.25,
          dungeon: { rooms: { min: 9, max: 12, attempts: 160, minSize: 7, maxSize: 10 } } },
        // 浴場：広い部屋に湯船。湯気の中は steamR マスまでしか見えない。leak：通路に漏れる湯気
        bath: { weight: 1, label: '霧の浴場', icon: '♨', color: '#9fe3ff', desc: '湯気のたちこめる浴場。湯気の中は 2 マス先までしか見えず、近づかれるまで気づけない',
          bath: { minW: 9, minH: 7, steamR: 2, leak: 0.5 } },
        // 書庫：部屋に本棚の列。fallenChance：倒れた本棚で、端の通路がふさがる
        library: { weight: 1, label: '崩れた書庫', icon: '▤', color: '#e8c48a', desc: '本棚の列で見通しが悪い。棚の端を曲がると、目の前に女の子',
          library: { minW: 6, minH: 6, fallenChance: 0.5, books: 0.12 }, dungeon: { rooms: { min: 8, max: 11, attempts: 160, minSize: 6, maxSize: 9 } } }
      },
      // 最後の階：吹き抜けの大広間（dungeonTerrains.js の buildAtrium。docs/stage1/design.md 2 章）。ボスはいない。援軍・冒険者・行商・罠も無し
      //   perch：2 階の回廊に置く、遠くの技を持つ子の数（上から撃つだけで、降りてこない。主人公が上がってくると、ふつうに戦う）／ground：1 階の子の数
      bossMap: { kind: 'atrium', label: '吹き抜けの大広間', desc: '2 階の回廊から、女の子たちが見下ろしている。上がる階段は 2 つだけ。出口は 2 階の奥',
        perch: { min: 5, max: 7 }, ground: { min: 3, max: 4 },
        dungeon: { width: 48, height: 34, fovRadius: 14, roomLit: true, reinforce: { everyTurns: 99999, maxEnemies: 0, minPathDist: 10 } } }
    },
    // ステージ3：淫魔の繁華街（2026-11-28 作り直し。docs/stage3/district.md）。5 階：ランダムな街区の 4 階 ＋ 最後の階はカジノの館
    district: {
      enemyLevelAdd: 20,
      // よく出る子：ギャル・バニー・サキュバス（重み ×mul）。デバッグで、ステージごとに変えられる
      spawnBias: {
        mul: 2,   // よく出る子（前は ×4。ほかの子がほとんど出なくなるので弱めた）
        species: [],
        groups: [],
        groupMembers: {}
      },
      dungeon: {
        layout: 'district',
        width: 64,
        height: 42,
        floorsPerDungeon: 5,
        hpPerFloor: 0.22,        // 5 階：最後の階で ×1.88（前の 3 階建ての 3 階 ×1.8 と同じくらい）
        fovRadius: 8,
        roomLit: true,
        enemiesPerFloor: { min: 6, max: 8, perFloor: 0.25 },
        packSize: { min: 2, max: 3 },
        reinforce: { everyTurns: 18, maxEnemies: 12, minPathDist: 9 },
        aggroRange: 12
      },
      // 街区（districtTerrains.js）：階段で 2 枚の札から選ぶ（1 階はくじ）。dungeon：その街区だけの地形・視界の上書き
      //   refArea：敵の数は、歩ける床がこのマス数のときに enemiesPerFloor のまま。狭い街区ほど少なく（×0.55 まで）
      terrainChoices: 2,
      refArea: 1500,
      terrains: {
        // 噴水の広場：噴水のふち（rim）に立っていると、我慢が毎ターン restMp 戻る。代わりに、callRange マス以内の子が気づいて集まってくる
        plaza: { weight: 1, label: '噴水の広場', icon: '⛲', color: '#8fdcff',
          desc: '大きな丸い広場と屋台。見通しがよく、囲まれやすい。噴水のふちで休むと我慢が戻るが、広場じゅうの子に見つかる',
          plaza: { rx: [13, 16], ry: [9, 11], subs: [6, 8], subRx: [4, 7], subRy: [3, 5], loop: 0.7, fountainR: 2, stalls: [8, 12] },
          fountain: { restMp: 0.03, callRange: 14 },
          dungeon: { aggroRange: 13 } },
        // 地下のクラブ：暗い（fovRadius）。ダンスフロアをスポットライトが回る。光の輪（r マス）に入ると、callRange マス以内の子に見つかる（cooldownSec 秒に 1 回）
        //   shooterMul（2026-11-29）：リアルタイムの遠距離攻撃をする子（data/girlShots.js）が、この倍出やすい
        club: { weight: 1, label: '地下のクラブ', icon: '♪', color: '#c88bff', shooterMul: 3,
          desc: '暗いダンスフロアを、スポットライトがゆっくり回る。光の中に入ると、フロアじゅうの子に見つかる。歩けばよけられる',
          club: { hallW: [28, 34], hallH: [13, 16], lights: [2, 3], lightSpeed: 0.22, lightR: 2.2, stageW: 14, stageH: 4 },   // stageW・stageH：大ステージ（2026-11-30）
          spot: { callRange: 18, cooldownSec: 5, density: 6 },
          // ステージ（2026-11-29）：スポットライトに照らされると、遠距離攻撃の子が n 人、ステージに現れる（1 つの階で max 回まで）
          stageCall: { max: 3, n: [2, 3] },
          dungeon: { fovRadius: 5, roomLit: false, width: 70, height: 44 } },
        // 雨の裏通り：雨で見通しは rainR マス。軒下（EAVES）に立つと、ふつうの見通し。水たまりを踏むと、noise マス以内の子が気づく
        rain: { weight: 1, label: '雨の裏通り', icon: '☂', color: '#7fa8ff',
          desc: '細い道が入り組んだ、雨の街。見通しは 3 マス。軒下からは遠くまで見える。水たまりを踏むと、音で気づかれる',
          rain: { blockW: [6, 9], blockH: [5, 8], narrow: 0.3, dropRate: 0.22, yardChance: 0.3, eaves: 0.55, puddles: 0.08, rainR: 3, pools: [2, 3], poolR: 1.7 },   // pools・poolR：粘液の溜まり場（2026-11-30）
          puddle: { noise: 8 },
          dungeon: { roomLit: false, width: 68, height: 44 } },
        // 酒場：席（テーブルのそば）に、seated 人が座っている。隣を通るまで動かない。隣を通ると立ち上がって、誘ってくる（見せつけ）
        tavern: { weight: 1, label: '酒場', icon: '🍷', color: '#ffb36b',
          desc: 'テーブルの並ぶ広間。席に座っている子は、隣を通るまで動かない。隣を通ると、立ち上がって誘ってくる',
          tavern: { halls: [4, 6], hallW: [14, 20], hallH: [10, 13] },
          seated: { share: 0.5 },
          dungeon: { width: 70, height: 44 } },
        // スラム街：がれきの壁は hits 回叩くと壊れて、近道になる。壊す音で、noise マス以内の子が気づく
        slum: { weight: 1, label: 'スラム街', icon: '⌂', color: '#c8a27a',
          desc: '崩れかけた小屋と、がれきの入り組んだ路地。がれきの壁は 2 回叩くと壊れて近道になるが、音で気づかれる',
          slum: { plotW: 7, plotH: 6, emptyPlot: 0.08, junk: [18, 26], rubble: [12, 18] },
          rubble: { hits: 2, noise: 9 },
          dungeon: { fovRadius: 7 } }
      },
      // 出口の条件（階ごとのくじ。札に書く）。どれでも nightTurns ターン（無ければ night.turns）で夜になる（敵のレベル +levelAdd・援軍が早い）
      //   night：夜になるまで出口が無い／key：鍵を持つ子を倒すと出口が開く（夜になると、その子が自分から来る）／lamp：出口は、はじめから見えている（遠い）
      exits: {
        night: { weight: 1, label: '夜を待つ', icon: '☾', desc: '出口は、夜になるまで開かない' },
        key: { weight: 1, nightTurns: 100, label: '鍵を持つ子', icon: '🔑', desc: 'どこかの子が、出口の鍵を持っている。その子を倒すと、出口が開く' },
        lamp: { weight: 1, nightTurns: 80, label: '遠くの灯り', icon: '✦', desc: '出口は、はじめから見えている。ただし、いちばん遠く' }
      },
      night: { turns: 50, levelAdd: 6, reinforceEvery: 12 },
      // 賭けのイベント（マップ上。1 つの階に perFloor 個、種類は重ならない）。近づくと、得るものと危険が出る
      gambles: {
        perFloor: [1, 2], minDist: 10, apart: 10, noticeRange: 3,
        kinds: {
          // うたた寝の子：隣に立っているターンの終わりごとに、起きる確率 wake[0], wake[1], …。2 ターン目まで起きなければ、レリック。
          //   起きると、すぐ拘束技。その階のあいだ、レベル +levelAdd・エリート
          doze: { weight: 1, label: 'うたた寝の子', wake: [0.15, 0.3, 0.5], levelAdd: 8,
            reward: 'レリックを抱いて眠っている。隣で 1 ターン待つと、そっと取れる', risk: '隣にいるほど起きやすい。起きると、すぐに拘束される。その子は強くなる' },
          // 囮の金貨：ふつうのお金の goldMul 倍。拾うと、見えない所（range マス以内）から ambush 人
          bait: { weight: 1, label: '囮の金貨', goldMul: 5, ambush: [2, 3], range: 6,
            reward: 'お金の山（ふつうの 5 倍）', risk: '拾うと、まわりの物陰から女の子が飛び出してくる' },
          // 見せつけの舞台：見物のマスに turns ターン立っていると、レアスキル。そのあいだ毎ターン 我慢 mpRate・濃さ +density。離れると、何ももらえない
          show: { weight: 1, label: '見せつけの舞台', turns: 4, mpRate: 0.05, density: 12,
            reward: '最後まで見届けると、レアスキルを 1 つ選べる', risk: '見ているあいだ（その場から動かない）、我慢が削れて、経験値が濃くなる。途中で離れると、何ももらえない' },
          // 封じられた宝箱：結界（hp）に囲まれている。宝箱のマスに turns ターン立つと開く（レリックか、雪辱ポイント rp）。立ったとたん、callRange マス以内の子が集まる
          seal: { weight: 1, label: '封じられた宝箱', turns: 5, barrierHp: 2, callRange: 16, rp: 40, rpChance: 0.4,
            reward: '開けると、レリックか雪辱ポイント', risk: '開けるまで 5 ターン、その場を動けない。そのあいだに、封印の音で女の子が集まってくる' }
        }
      },
      // カジノの館（最後の階）：テーブルの並び（districtTerrains.js の CASINO_LAYOUTS）はくじ。台は tables 台（3 種類から）。出口は、はじめから見えている
      casino: {
        tables: 2,
        dungeon: { width: 60, height: 40, fovRadius: 9, enemiesPerFloor: { min: 5, max: 7, perFloor: 0 } }
      },
      equipChance: 0.4
    },
    // ステージ4：大娼館 桃源楼。7 階建て。1 階はロビー、2〜7 階は 10 種類の階から（data/brothelFloors.js）
    // ステージ 4：夢見の屋敷（2026-12-01。docs/new-stage4/plan.md）。6 階。部屋ごとに種類があり、棟（階のくじ）で出やすい部屋が変わる
    //   女の子はステージ 4 の 16 人（メイド長がボス）。屋敷ぜんたいのしくみ（おもてなし・決まり・巡回・鍵）は、あとで
    mansion: {
      enemyLevelAdd: 12,
      // 2026-12-04：屋敷は広いので、階段の場所が早く分かる（revealStairsTurns。ほかのステージは explore.revealStairsTurns）・長居の締めつけ（警告・敵がよく湧く・大物）が遅い（pressureMul 倍のターン）
      //   段階的に出す（floorWaves）：強敵が入ってくるのも遅い
      revealStairsTurns: 50, pressureMul: 1.6,
      floorWaves: { every: 24, strongAfter: 150 },   // 2026-12-04：前は every 16・strongAfter 110
      // 部屋のしくみ（battle/combatMansion.js）
      //   noboseMax：のぼせの満タン（大浴場の湯気の 1 歩で +1。湯気の外で 1 ターン noboseCool 下がる）・noboseTurns：湯あたりで動けない・noboseLure：気づく子
      //   runeCool：魔法陣が効くまでの間・runeShrink：小さくなるターン・runeDensity：経験値の濃さ／toriiFoxChance：鳥居で狐のそばへ化かされる
      //   bedHeal・bedCool・bedLure：客室のベッド
      rooms: { noboseMax: 6, noboseCool: 1, noboseTurns: 2, noboseLure: 2, runeCool: 3, runeShrink: 4, runeDensity: 60, toriiFoxChance: 0.4, bedHeal: 0.08, bedCool: 6, bedLure: 1,
        // 2 回目：chair（大食堂の椅子）・sheet（洗濯場）・danceChance・drowse（音楽室の眠気）・clockEvery（時計塔の鐘）・confess（告解室）・vine（温室）
        chairHeal: 0.06, chairCool: 5, chairRange: 6, chairMpRate: 0.08, sheetChance: 0.25, sheetRange: 7, sheetPull: 3, danceChance: 0.35,
        drowseMax: 6, drowseTurns: 2, clockEvery: 24, confessTurns: 3, confessCool: 12, vineChance: 0.35, vineDensity: 15 },
      // ゲストと組み合わせ（2026-12-03。data/mansionRooms.js の MANSION_GUESTS・MANSION_COMBOS。dungeon/generate.js）
      //   guestChance：部屋にいる子が、その部屋に合うほかのステージの子に入れ替わる割合
      //   comboChance：組み合わせのある部屋の群れが、その組になる確率・comboMax：1 つの階の組の数まで
      mix: { guestChance: 0.18, comboChance: 0.6, comboMax: 3 },   // 2026-12-04：ゲストとの組を足したので、1 つの階の組を 3 まで
      // 部屋の地の利（2026-12-04。data/mansionRooms.js の MANSION_ROOM_COMBO）：組の部屋で放った組み合わせ技の強さ
      comboRoom: { mul: 1.25 },
      // お仕置き部屋（2026-12-03。battle/combatMansion.js の mansionCell・mansionTag）
      //   独房の扉：子のいる独房に入ると、入口に結界（doorHp 回叩くと壊れる・doorTurns ターンで開く・その子を倒しても開く）。1 つの独房は doorCool ターンに 1 回
      //   お仕置きの札：廊下に tags 枚隠れている。踏むと「決まり違反」で、子のいる独房へ運ばれて、扉が閉まる
      cell: { doorHp: 3, doorTurns: 9, doorCool: 30, maxArea: 110, tags: { min: 3, max: 5 }, tagLure: 1 },   // maxArea：これより広い部屋（大階段の広間）は独房にしない
      // 庭園の花壇（草原の花畑と同じ。combatFloor.flowerStep）
      flowers: { mpHeal: 0.03, density: 10, lureRange: 7, lureChance: 0.35 },
      // 階を選ぶ（2026-12-01）：ほかのステージと同じく、階段で 2 枚の札から次の階を選ぶ。選んだ階は、その部屋をまるごと広げた階
      //   （始まりの部屋だけは客室。部屋は大きめ：dungeon）。1 階（玄関）と最後の階（主の間）は、いままでどおり棟のくじ
      terrainChoices: 2,
      //   2026-12-03：階ごとに作りを変える（dungeon の上書き）。rooms.minW/maxW/minH/maxH（細長い部屋）・rooms.gap（部屋のあいだ）・
      //   roomShapes（部屋の形のくじ：round 楕円・octagon 八角・cross 十字・L）・corridorWidth（通路の幅）・corridorStyle（L ふつう・zigzag くねる・hub 中心へ集まる）
      terrains: {
        bath: { weight: 1, label: '大浴場', icon: '♨', color: '#9fd6ff', desc: 'どの部屋も湯船と湯気。湯気を歩くと、のぼせがたまる。真ん中の源泉は捧げの泉', dungeon: { rooms: { min: 6, max: 8, attempts: 260, minSize: 12, maxSize: 17, gap: 3 }, corridorWidth: { min: 3, max: 3 }, corridorStyle: 'hub', extraCorridorRate: 0.2 } },
        shrine: { weight: 1, label: '狐の社', icon: '⛩', color: '#ff6a4a', desc: '鳥居が並ぶ社の階。鳥居を踏むと、別の鳥居へ化かされて飛ぶ。狐が多い', dungeon: { rooms: { min: 9, max: 12, attempts: 220, minSize: 9, maxSize: 14 }, corridorWidth: { min: 3, max: 3 }, corridorStyle: 'zigzag' } },
        lab: { weight: 1, label: '魔女の研究室', icon: '⚗', color: '#9b6bff', desc: 'どの部屋にも魔法陣と大釜。魔法陣を踏むと体が変わり、大釜へ運ばれると煮られる', dungeon: { rooms: { min: 10, max: 14, attempts: 240, minSize: 8, maxSize: 12 }, roomShapes: ['L', 'L', 'octagon', 'rect'], corridorWidth: { min: 1, max: 1 }, corridorStyle: 'zigzag', extraCorridorRate: 0.3 } },
        library: { weight: 1, label: '書庫', icon: '▤', color: '#c9a07a', desc: '高い本棚の列で、見通しが悪い。棚の陰から、女の子', dungeon: { rooms: { min: 10, max: 14, attempts: 260, minW: 7, maxW: 11, minH: 11, maxH: 17 }, corridorWidth: { min: 1, max: 1 }, extraCorridorRate: 0.55 } },
        garden: { weight: 1, label: '庭園', icon: '✿', color: '#8fd06a', desc: '生け垣と花壇の庭。花を踏むと甘い香りで濃くなる。噴水は捧げの泉', dungeon: { rooms: { min: 8, max: 11, attempts: 240, minSize: 10, maxSize: 15, gap: 3 }, roomShapes: ['round', 'round', 'octagon'], corridorWidth: { min: 3, max: 3 }, corridorStyle: 'zigzag', extraCorridorRate: 0.5 } },
        greenhouse: { weight: 1, label: '温室', icon: '❀', color: '#6fc070', desc: '蔓の床が足に巻きつく。花の香りが満ちている', dungeon: { rooms: { min: 9, max: 12, attempts: 220, minSize: 9, maxSize: 14 }, roomShapes: ['round', 'octagon'], corridorWidth: { min: 3, max: 3 }, corridorStyle: 'zigzag', extraCorridorRate: 0.4 } },
        ballroom: { weight: 1, label: '舞踏室', icon: '♪', color: '#ffd36b', desc: '広いダンスフロア。となりの子に手を取られると、くるりと回されて見とれる', dungeon: { rooms: { min: 6, max: 8, attempts: 260, minSize: 12, maxSize: 17, gap: 3 }, roomShapes: ['octagon', 'rect', 'rect'], corridorWidth: { min: 3, max: 3 }, corridorStyle: 'hub', extraCorridorRate: 0.2 } },
        music: { weight: 1, label: '音楽室', icon: '♫', color: '#d8b8ff', desc: '子守歌が流れる。歩かないと眠くなり、たまると寝落ち', dungeon: { rooms: { min: 9, max: 13, attempts: 220, minSize: 8, maxSize: 12 }, roomShapes: ['octagon', 'round'], corridorWidth: { min: 2, max: 2 }, corridorStyle: 'zigzag', extraCorridorRate: 0.3 } },
        chapel: { weight: 1, label: '礼拝堂', icon: '✝', color: '#ffe6a0', desc: '告解室に入ると、懺悔が終わるまで出られない', dungeon: { rooms: { min: 8, max: 11, attempts: 240, minSize: 9, maxSize: 15 }, roomShapes: ['cross', 'rect'], corridorWidth: { min: 2, max: 2 }, extraCorridorRate: 0.25 } },
        punish: { weight: 1, label: 'お仕置き部屋', icon: '⛓', color: '#ff4fa3', desc: 'ハートの檻と引き寄せの鎖の罠が、床に隠れている', dungeon: { rooms: { min: 14, max: 18, attempts: 300, minSize: 6, maxSize: 9 }, corridorWidth: { min: 1, max: 1 }, corridorStyle: 'zigzag', extraCorridorRate: 0.25 } },
        kitchen: { weight: 1, label: '厨房', icon: '☕', color: '#f0e0c8', desc: 'クリームのぬるぬる床。滑ると、おっぱいに飛びこんでしまう', dungeon: { rooms: { min: 11, max: 15, attempts: 260, minW: 8, maxW: 13, minH: 7, maxH: 10 }, corridorWidth: { min: 1, max: 1 }, extraCorridorRate: 0.6 } },
        laundry: { weight: 1, label: '洗濯場', icon: '≋', color: '#c9d6e0', desc: 'シーツの陰から抱きつかれて、くるまれる', dungeon: { rooms: { min: 9, max: 12, attempts: 240, minW: 11, maxW: 16, minH: 8, maxH: 11 }, corridorWidth: { min: 2, max: 2 }, extraCorridorRate: 0.35 } },
        portrait: { weight: 1, label: '肖像画の回廊', icon: '▣', color: '#c9a24a', desc: '肖像画が並ぶ回廊。まっすぐ並ぶと、肖像画がウインクを撃ってくる', dungeon: { rooms: { min: 8, max: 11, attempts: 260, minW: 14, maxW: 20, minH: 8, maxH: 10 }, corridorWidth: { min: 2, max: 2 }, extraCorridorRate: 0.3 } },
        clock: { weight: 1, label: '時計塔', icon: '◷', color: '#c9a24a', desc: '振り子の床では時間がゆっくり。鐘が鳴ると、階じゅうに知られる', dungeon: { rooms: { min: 9, max: 12, attempts: 220, minSize: 9, maxSize: 13 }, roomShapes: ['octagon', 'round', 'cross'], corridorWidth: { min: 1, max: 1 }, corridorStyle: 'zigzag', extraCorridorRate: 0.3 } },
        dining: { weight: 1, label: '大食堂', icon: '☗', color: '#d8cfd8', desc: '椅子に座ると我慢が戻るが、「あーん」で口から吸われる', dungeon: { rooms: { min: 7, max: 10, attempts: 260, minW: 13, maxW: 18, minH: 9, maxH: 12 }, corridorWidth: { min: 2, max: 2 }, corridorStyle: 'hub', extraCorridorRate: 0.25 } }
      },
      // 強敵：大娼館と同じく、1 階から、1 階に 2 体まで
      strong: { minFloor: 1, maxPerFloor: 2, guarantee: [], guaranteeChance: 0.5 },
      dungeon: {
        layout: 'mansion',   // （階段の気配・長居・段階的に出す：stages.mansion の revealStairsTurns・pressureMul・floorWaves）
        width: 84,    // 2026-12-03：大階段・中二階を置けるよう、広く（前は 64 × 46）
        height: 60,
        floorsPerDungeon: 6,
        hpPerFloor: 0.2,
        fovRadius: 7,
        rooms: { min: 11, max: 15, attempts: 220, minSize: 7, maxSize: 12 },
        halls: { min: 1, max: 2, minW: 14, maxW: 18, minH: 11, maxH: 13 },   // 2026-12-03：大階段の広間
        corridorWidth: { min: 2, max: 2 },
        extraCorridorRate: 0.35,
        enemiesPerFloor: { min: 7, max: 9, perFloor: 0.4 },   // 部屋が多いので、大娼館より少し多め（2026-12-03：広くなったぶん +2）
        packSize: { min: 1, max: 2 },
        reinforce: { everyTurns: 39, maxEnemies: 10, minPathDist: 10 },
        aggroRange: 9
      }
    },
    brothel: {
      enemyLevelAdd: 15,
      // よく出る子：結界を張る強敵・メイド・バニー・サキュバス（重み ×mul）
      spawnBias: {
        mul: 2,   // よく出る子（前は ×3）
        species: []
      },
      // 強敵：1 階から、1 階に 2 体まで。結界を張る子が、どの階にも必ず 1 体はいる
      // guaranteeChance：結界を張る子が必ず出る階の割合（毎階だと、この 6 人ばかりになるので半分に。満遍なく）
      strong: { minFloor: 1, maxPerFloor: 2, guarantee: [], guaranteeChance: 0.5 },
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
        reinforce: { everyTurns: 36, maxEnemies: 10, minPathDist: 10 },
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
    guestShare: 0.1,                  // ほかのエリア（ステージ 1・2）の子が、まざって出る割合（data/stages.js の stageGuests。ボスは来ない）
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
    relatedPackChance: 0.4,           // 群れの仲間が、頭と関連のある敵（enemyGroups.js）になる確率
    packRadius: 2,
    // 時間がたつと、見えない所から敵が増える（maxEnemies まで）
    reinforce: { everyTurns: 45, maxEnemies: 7, minPathDist: 10 },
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
    revealStairsTurns: 160,
    stairSensePer: 40,        // 勇者のスキルウェブ「階段の気配」1 段ごとに、階段が分かるまでのターン -これだけ
    searchRadius: [0, 8, 16, Infinity],   // ミニマップに映る敵の範囲（索敵の段 0〜3。0 は見えている敵だけ）   // 同じ階でこのターン数を過ぎると、ミニマップに次の階段が出る（floorPressure.warnTurn の警告と同じとき）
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
  // 2026-11-29：少し透ける（alpha）・早く消える（fadeOutSec 16 → 10・fadeHoldSec 4 → 2.5）・大きくなりすぎない（scale は maxScale まで）
  // 痕（2026-12-02。ui/bodyMarks.js・combatClimax.charmStrike）：チャームポイントで直接責められると、画面に部位の痕が残る。
  //   byPower：技の強さの段（0〜4）ごとの、痕の数（押し当ての度合い contact を掛ける。端数は確率）
  //   contact：型ごとの押し当ての度合い（押し当て・挟み・吸い付きは 1、揺れ・ささやきは少なめ）
  //   sizePx・lifeSec（+ lifePerPower）・alpha・max：大きさ・残る秒数・濃さ・同時に残る数／avoid：画面の真ん中（主人公のまわり）の、置かない楕円（幅・高さの割合）
  bodyMark: {
    byPower: [0, 0.8, 1.6, 2.6, 4],
    contact: { press: 1, smother: 1, grind: 1, sandwich: 1.2, suck: 1.2, slam: 1, pop: 0.7, kiss: 0.8, caress: 0.6, sway: 0.5, charge: 0.6, whisper: 0.25, hypno: 0.25 },
    sizePx: 220, lifeSec: 9, lifePerPower: 3, alpha: 0.78, max: 14, avoid: { w: 0.2, h: 0.24 },
    skipAttrs: ['bust', 'hip']   // 2026-12-03：胸・尻で責められた痕は、残さない
  },
  kissMark: {
    max: 10,
    popSec: 0.12,
    fadeOutSec: 10,
    minDistance: 90,
    sizePx: 240,
    fadeHoldSec: 2.5,
    alpha: 0.72,
    maxScale: 1.2
  },
  cursor: { size: 32 },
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
    blissSec: 3,             // 触れたあと、甘い演出が強まる時間
    lowMpWhisperRatio: 0.25  // MPがこの割合を下回ると、拘束役が囁く
  },
  // 前に負けた敵と再会したときの煽り。負けた回数がこの数以上で、段階が上がる
  encounterTaunt: { tiers: [1, 3, 6] },
  // 堕ち度の表示（ハートの刻印）。mood が最大のとき、画面の縁がこの濃さで桃色に染まる
  corruptionUi: { x: 16, y: 160, edgeAlpha: 0.14 },
  // 強くなった敵の頭上のハート（上位技 2、進化した技 1つにつき 1、敵の成長 levelsPerHeart ごとに 1）
  enemyPower: { evolvedSkill: 1, levelsPerHeart: 3, max: 5 },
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
  //   flee：逃げる（恥ずかしがりは shyHp、ほかは anyHp を切ると anyChance で。escapeDist 離れたら逃げきって HP を healRate まで回復）
  intentPlus: {
    chargeLine: { whiffStun: 1 },
    pincer: { chance: 0.5, styles: ['pack', 'cling'], pairChance: 0.8, pairDrainMul: 1.35 },   // pairChance・pairDrainMul：挟み撃ちの相方（組・連携の二人）
    cover: { chance: 0.7, allyHp: 0.5, heroDist: 3, styles: ['pack'] },
    // 溜めた大技は避けられない（離れるか、崩すしかない）。届く範囲は rangeAdd だけ広がる。頭上に技の名前と届くマス数、床に届く範囲が出る
    chargeUp: { chance: 0.22, styles: ['tank', 'caster'], turns: 2, breakRate: 0.4, powerMul: 5, condMul: 3, rangeAdd: 1, statusTurns: 2 },
    callAllies: { chance: 0.15, styles: ['pack'], range: 10, maxCall: 2, spawn: [1, 1], cooldownTurns: 8 },
    primp: { chance: 0.08, styles: ['tease', 'tempter'], mul: 1.25, cap: 2, max: 2 },
    flee: { shyHp: 0.45, anyHp: 0.25, anyChance: 0.25, steps: 2, escapeDist: 5, healRate: 1 }
  },
  // 技の型（battle/skillTypes.js）
  //   back：背後技（背後から ×backMul・正面から ×frontMul）／deepen：その気が深まるときの、残りターンの上限
  skillTypes: {
    back: { backMul: 2, frontMul: 0.6 },
    deepen: { maxTurns: 8 },
    fog: { radius: 2.2 }     // 夢の霧：見えている半径（マス）
  },
  climaxSe: { delays: [0, 0.5] },   // 絶頂の音（climaxBurst）を鳴らすタイミング（秒）。重ねて鳴らす
  bgm: {
    threatFrom: 0.3,   // 危険度がこれ以上で、緊張の層（core/bgm.js。2026-11-29）
    fadeSec: 1.2, synthWhileLoading: true, layerGain: 0.9, layerBpm: 76 },   // BGM の切り替えのフェード（曲は public/assets/bgm/<explore|bound>.ogg など）。layer*：状況で重ねる音
  footsteps: { enemyRange: 6, enemyIntervalSec: 0.08 },
  // 緊迫感（2026-11-29。battle/combatThreat.js・ui/offscreenCues.js）
  //   危険度 = 気づいて迫ってくる子 awareW × (近いほど 1。range マスで 0) ＋ 遠距離攻撃を構えている子 aimW ＋ 我慢が mpFrom を切ったぶん mpW（0〜1）
  //   smoothSec：なめらかにする速さ／heartFrom：この危険度から鼓動（我慢の鼓動と同じ音。速いほうで鳴る）
  //   ふちの濃さは drainFx.edge.threatAlpha、BGM の緊張の層は bgm.threatFrom から
  //   notice：見つかった瞬間（minDist マス以内では止まらない・lineChance でひとこと・forgetTurns ターン気づかないと、また「見つかる」）
  //   cue：画面の外の気配（range マスまで。矢印は主人公のまわり orbit px の輪の上・画面のふちの、その方向に edgeGlow px の光。脈の速さ hzMin〜hzMax、構えていると aimHz）。足音は stepGain（遠いほど小さい）
  threat: { limitW: 0.4, chargeW: 0.35, range: 10, awareW: 0.22, aimW: 0.3, mpFrom: 0.4, mpW: 0.35, smoothSec: 0.6, heartFrom: 0.3,
    notice: { pause: true, minDist: 2, lineChance: 0.45, forgetTurns: 4 },
    cue: { range: 14, margin: 8, inset: 20, size: 22, orbit: 96, edgeGlow: 110, hzMin: 0.8, hzMax: 2.6, aimHz: 3.6, stepRange: 10, stepGain: 0.7 } },   // 敵の足音が聞こえる距離（マス）と、鳴らす最短間隔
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
    shake: { px: 4, sec: 0.2, maxPower: 1.2 },   // 2026-12-01：揺れは power 1.2（4.8px）まで
    flashMaxAlpha: 0.3,   // 2026-12-01：画面のフラッシュの濃さの上限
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
    durationSec: { touch: 1.3, strong: 1.7, rematch: 1.5, bind: 1.5, glimpse: 1.1, climax: 1.6 },
    kindScale: { touch: 0.85, strong: 1, rematch: 0.95, bind: 1, glimpse: 0.8, climax: 1.05 },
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
    //   子ごとの誘いの技は、作り直し（docs/rework-plan.md）で外した。新しい子の分をここに足す
    choiceSkills: [
      'releaseAsk',          // 暴発のあと：出しきりの誘い（combatRelease.js。どの子も）
      'companionLure',       // 仲間が捕まった瞬間の誘い（2026-12-03。combatCompanion.js。どの子も）
      'hthHame',             // お尻シーフ：イベント「お尻を追いかけて」の「許して～♡」
      'soleSalon',           // あしうら小悪魔：イベント「お花畑のあしうら按摩屋さん」の「寝ころんで？」
      'bunnyShow',           // セクシーバニー：イベント「ショータイム」の「お席へどうぞ」
      'trnLesson',           // 見習いサキュバス：イベント「実習のお願い」
      'thiefPeek',           // シーフちゃん：谷間のお宝ちらり見せ（近づいて見る）
      'kissAsk',             // キス小悪魔：「キスしてほしい？」（ツリー）
      'peachBeg',            // ももちゃん：負けちゃお♡のおねだり
      'maidZone',            // メイドさん：ちらり絶対領域（見る）
      'sweetRest',           // 甘やかしお姉さん：「もう、休みましょう？」
      'sisterPray',          // 堕ちたシスター：「お祈りの時間です」
      'dancerAsk',           // 堕ちた踊り子：「いっしょに踊りましょ？」
      'impAsk',              // 桃色吐息小悪魔：「いっしょに吸お？」
      'succAsk',             // おっぱいサキュバス：「さわりたいんでしょ？」
      'plumpAsk',            // むちむちギャル：「ぎゅーってされたいっしょ？」
      // ステージ 3（2026-11-27。docs/stage3/design.md）：答えがしくみの中心になるものだけ（ほかの子の誘いは、ふつうの技として当たる）
      'pldAsk',              // おねだりバニー：お願い（受けるたびに大きくなる）
      'lvConfess',           // 両想いのバニー：告白（イベント）
      'casWager'             // カジノのバニー：ひと勝負（20 ターンに 1 回）
    ],
    warningSec: 3,
    timeoutSec: 6,
    preludeSec: 1.8,          // 技名 → 敵の誘惑を見せてから、選択肢の画面を出すまで
    replySec: 1.1,            // 選んだあと、返事の台詞を見せる時間
    beatSec: 0.95,            // 選択肢の画面の鼓動の間隔
    beatWarnSec: 0.6,         // 3秒経過後の鼓動の間隔（速くなる）
    portraitAlpha: 0.76,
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
    hitShare: 0.13,           // 冒険者の攻撃が当たると、女の子の最大 HP のこれだけを削る（×格の hitMul。倒せはしない）
    // 格（data/adventurers.js の rank）。出やすさ（weight）で強さを分ける：まれな冒険者ほど強いが、吸い尽くされると女の子もぐんと育つ
    //   hitMul 殴る力 / dodge 捕まえに来た手を、ひらりとかわす確率（群がりに加わる手は半分） / level 冒険者のレベル
    //   drainMul 吸い尽くされるまでの長さ / growMul 吸った子が育つ量 / levelMul 吸った子のレベルの上がり方
    ranks: {
      common: { weight: 5, hitMul: 1, dodge: 0.25, level: [100, 500], drainMul: 1, growMul: 0.7, levelMul: 0.7 },
      skilled: { weight: 3, hitMul: 1.4, dodge: 0.4, level: [300, 800], drainMul: 1.3, growMul: 1, levelMul: 1 },
      rare: { weight: 1, hitMul: 1.8, dodge: 0.55, level: [600, 999], drainMul: 1.7, growMul: 1.6, levelMul: 1.6 },
      companion: { weight: 0, hitMul: 0, dodge: 0.12, level: [1, 1], drainMul: 1, growMul: 1.3, levelMul: 1.2 }   // 仲間（僧侶ちゃん・魔法使いちゃん。サキュバスに弱い）
    },
    dodgeStunTurns: 1,        // かわされた子は、このターン数ふらつく
    spawnChance: 0.8,         // 階に、冒険者が居合わせる確率
    countWeights: [0.5, 0.35, 0.15],   // 1 人・2 人・3 人の重み（最大 3 人）
    maxAlive: 4,              // 階にいる冒険者は、これまで（敵がまとめて湧くときに、いっしょに来る分も含めて）
    crowdChance: 0.6,         // 敵が 2 体以上まとめて湧いたとき（大広間の待ち伏せ・拘束の声など）、冒険者もいっしょに来る確率
    crowdCount: [1, 2],       // そのときに来る人数
    girlChance: 0,         // 女の子の冒険者である確率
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
    // 吸われている音（2026-11-21）：見えているあいだ、fromSec → toSec 秒ごとに「ちゅう……」（終わりほど速く大きく。部位ごとに音が違う）。区切りごとに「ごくっ」
    stream: { fromSec: 0.55, toSec: 0.2, gain: [0.22, 0.6] },
    escalatePow: 2.2,         // だんだん激しくなる：吸われた割合 = (経った時間 / drainSec)^これ。はじめは少しずつ、終わりほど一気に
    joinMul: 0.6,             // 二人目が加わると、これだけ速くなる
    fallenMul: 1.5,           // 堕ちた子（元・冒険者）は、冒険者の弱いところを知っていて速く吸う
    growPerLevel: 1.5,        // 吸った子が得る経験値（冒険者から吸ったレベル 1 につき。上位技を覚えるまでの分など）
    levelPerNpcLevel: 0.25,    // 吸った子のレベル：冒険者から吸ったレベル 1 につき、これだけ上がる（Lv500 の冒険者を吸い尽くすと +50）
    // 経験値のポップアップ：主人公の経験値の単位で見せる。いちばん激しいときの 1 回が、主人公のレベル popupLevels 段分
    popupLevels: 3,
    // 吸っている間、秒数ごとに吸っている子が強くなる（こすり合わせの段階と同じ形。見入られていると早く進む）
    stageEverySec: 7,   // 2026-12-02：10 → 7（女の子のうまみを大きく）
    stageBoosts: [
      { kind: 'level', gain: 8 },                // レベルが上がる
      { kind: 'power', mul: 1.3 },               // 吸う力が強くなる（bondPower）
      { kind: 'guard', mul: 0.8 },               // 体が丈夫になる（HP ×1/0.8。重なる）
      { kind: 'skill', mul: 1.5 },               // 吸った部位の技が強化（bondSkillMul）
      { kind: 'level', gain: 12 }                // さらにレベルが上がる（これ以降はくり返し）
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
      allure: { name: '魅惑の香', desc: '近く（2 マス）にいるだけで、毎ターン我慢がゆるみ、その子の蓄積デバフが溜まる', range: 2, mpRate: 0.03, cond: 4 },
      caller: { name: '呼び声', desc: '主人公を見つけると、仲間を呼び寄せる（1 回だけ）', sightRange: 7, count: [1, 2] },
      guardian: { name: '守護', desc: 'まわり（2 マス）の女の子の HP が増える（×1.4）', range: 2, damageMul: 0.7 },
      leech: { name: '吸精', desc: '拘束・技で吸う量が 1.5 倍', mul: 1.5 },
      elusive: { name: '幻惑の身のこなし', desc: '主人公の通常攻撃を 30% でかわす', dodge: 0.3 },
      regen: { name: '再生', desc: '5 ターンごとに、最大 HP の 8% 回復する', everyTurns: 5, rate: 0.08 },
      thorns: { name: '甘い棘', desc: '通常攻撃を当てると、我慢を削り返され、その子の蓄積デバフが溜まる', mpRate: 0.04, cond: 2 },
      gaze: { name: '魅了の眼', desc: '3 マス以内で目が合うと、ときどき魅了される（1 ターン動けない）', range: 3, chance: 0.18, cooldown: 5 },
      lastWish: { name: '置き土産', desc: '倒すと甘い香りが弾け、我慢がゆるんで経験値が濃くなる', mpRate: 0.1, density: 60 },
      meromero: { name: 'メロメロボディ', desc: '通常攻撃を当てると、30% でメロメロになる（魅了：1 ターン動けない）', chance: 0.3, turns: 1 },
      veil: { name: '甘いヴェール', desc: '最初に受けた通常攻撃を 1 回だけ、ふわりと受け流す' },
      frenzy: { name: '昂り', desc: 'HP が半分を切ると、吸う量 ×1.6', below: 0.5, mul: 1.6 },
      gourmet: { name: '美食家', desc: '経験値が濃いほど、吸う量が増える（濃さ 100 ごとに +25%、最大 ×2）', per: 0.25, step: 100, max: 2 },
      packLeader: { name: '群れの長', desc: 'まわり（2 マス）の女の子が吸う量 ×1.3', range: 2, mul: 1.3 },
      beckon: { name: '手招き', desc: '3 マス以内にいると、ときどき 1 歩引き寄せられる', range: 3, chance: 0.25, cooldown: 3 },
      blowKiss: { name: '投げキッスの雨', desc: '見えていれば、離れていても 4 ターンごとに我慢を 5% 削る', everyTurns: 4, range: 6, mpRate: 0.05 },
      whisper: { name: '耳もとの囁き', desc: '3 マス以内にいると、毎ターン経験値の濃さ +3', range: 3, density: 3 },
      warp: { name: '神出鬼没', desc: '主人公が 4 マス以上離れていると、6 ターンごとにすぐそばへ現れる', minDist: 4, everyTurns: 6 },
      blindfold: { name: '目隠しの手', desc: '背後に回られると、ときどき目隠しされ、3 ターンの間、視界がまわり 1 マスだけになる', chance: 0.35, turns: 3, radius: 1, cooldown: 8 },
      shadowStep: { name: '影縫い', desc: '隣まで来ると、主人公の背後へ回り込もうとする', chance: 0.5 },
      stairGuard: { name: '階段番', desc: '階段の近くから離れない。降りようとすると、一度だけ引き止めて技を使ってくる', guardRange: 5, stayDist: 2 },
      hide: { name: '隠れんぼ', desc: '3 マスより離れていると見えない（マップにも映らない）', range: 3 },
      queenBee: { name: '女王蜂', desc: 'この子がいる間、階のほかの女の子が 2 ターンごとに最大 HP の 4% 回復する（先に倒すべき子）', everyTurns: 2, rate: 0.04 },
      soulScent: { name: '魂の残り香', desc: '倒すと、まわりに甘い香りが 30 ターン残る。踏むとその子の蓄積デバフが溜まり、我慢がゆるむ', turns: 30, radius: 1, cond: 3, mpRate: 0.03 }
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
    maxBinders: 2,
    pulseSec: 3,
  },
  // 強敵（第5弾・enemies.js の strong）：拘束は無い代わりに、仕掛けを使う。打たれ強く、1 階に 1 体まで
  strongEnemy: {
    minFloor: 2,          // この階から出る（1 階には出ない）
    maxPerFloor: 1,       // 1 階に出る数（双子は 2 人で 1 組）
    hpMul: 1.7,           // HP の倍率
  },
  // 強敵の仕掛け（battle/combatGimmick.js）
  gimmick: {
    cageRadiusAdd: 1,   // 2026-11-29：囲む結界（cage）・ハートの檻を、ひとまわり大きく（輪の半径 +1）
    decoyBindDrain: 0.6,  // 分身に拘束されているときの、吸われる量（本体の何倍）
    heartCageAttackMul: 2,   // ラブハート結界の中では、主人公の攻撃が強い（押し切れる）
    reviveTurns: 5,       // 双子：片方が倒れてから、起こしにくるまで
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
    reviveHp: 0.35
  },

  debug: {
    heroLevelMax: 9999,
    spatialLog: false,
    bindLog: false
  }
}));

export default B;
