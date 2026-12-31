// File: src/data/balance/battle.js
// balance.js の一部（2026-12-04 に分けた）：戦闘（拘束・絶頂・技・連携など）。すべての暫定値は B に集まる（data/balance.js が組み立てて凍らせる）
import { STAGE1B_SKILL_NUMS } from '../stage1Girls.js';
import { STAGE2_SKILL_NUMS } from '../stage2Girls.js';
import { STAGE3_SKILL_NUMS } from '../stage3Girls.js';
import { STAGE4_SKILL_NUMS } from '../stage4Girls.js';
import { STAGE5_SKILL_NUMS } from '../stage5Girls.js';

export const HERO_LEVEL_MAX = 9999;

export const BATTLE = {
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
    levelUp: { mp: 1 },
    nonBindPowerMul: 1.5,   // 拘束技以外（通常・特殊）の技の威力
    mpZeroCapture: true,    // 拘束技以外で MP が 0 になると、その子に拘束されて絶頂する
    heroLevelMax: HERO_LEVEL_MAX,     // 主人公のレベルの上限
    // 2026-12-11：吸われたまま持ち帰ったレベル（p.heroReturnLevel）。拠点ではそのまま。ダンジョンに入るときだけ minEnterLevel より下げない（入ってすぐ果てないように。仮の数値）
    heroReturn: { minEnterLevel: 100 },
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
    strikeRate: 0.3,     // 打撃の強さを我慢へ換算する係数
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
    bossHealMul: 0.33,       // ボスの回復（絶頂・育ち・再生など、ぜんぶ）は、これだけ（2026-12-28：HP がふつうの子の 3 倍なので、回復まで 3 倍になり、倒しきれなかった）
    climaxHealRate: 0.5,      // 主人公が絶頂したとき、絶頂させた子が最大 HP のこれだけ回復
    specialUnlockDrain: 50
  },
  // 技の数値
  skills: {
    normalAttack: { hpRate: 0.11, range: 1 },
    girlDomain: { range: 6 },   // その子の蜜室（使う距離は systems.js の girlDomain.openRange）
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
    ...STAGE5_SKILL_NUMS,    // 最後のステージの 23 人（data/stage5Girls.js）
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
  // 2026-12-13：援軍の間隔をさらに 1.5 倍にしたので surgeMul 0.2 → 0.133（長居したあとの速さは、前と同じ）
  floorPressure: { warnTurn: 160, surgeTurn: 180, calmMul: 3, surgeMul: 0.133, surgeMaxAdd: 6, bigTurn: 220, bigLevelAdd: 10 },
  // ボスの階（2026-12-28。dungeon/explore/bossGate.js）：倒すまで出られないので、ボスとの勝負になる人数に。ステージごとに balance.stages[id].boss で上書き
  //   guards：はじめから居る、ボスのほかの子（段階的に出す分は無し）／maxEnemies：援軍が来るのは、ボスと合わせてこの人数まで／reinforceMul：援軍の間隔の倍率／elites：エリートの数
  //   wakeRange：ボスは自分の場所で待っていて、主人公がこのマス数まで近づくと、戦いはじめる
  //   rest：来たときに、我慢が満タンに戻る（限界も解ける）。前の階で追いこまれたままだと、一度も手が出せずに終わるので
  //   匂いを追ってくる子（下の pursuer）と、挟み撃ちの通路は、ボスの階では出ない
  //   perchMax：屋敷の回廊の上に足す、上から撃つ子は、この人数まで（2026-12-29。前は 3 人足されることがあった）。高台の子は、足さない
  bossFloor: { wakeRange: 9, guards: 3, perchMax: 2, maxEnemies: 5, reinforceMul: 2, elites: 0, rest: true },
  // 敵を段階的に出す（2026-12-04。dungeon/floorWaves.js）：階の始めは、ふつうの子の holdRate（主人公から遠い子から）と強敵を待たせる（minStart 人は最初からいる）。
  //   every ターンごとに perWave 人ずつ、見えない所から入ってくる（minPathDist 歩より遠く）。強敵は strongAfter ターンから、1 回に 1 人。
  //   拘束・絶頂・余韻のあいだは来ない。待っている子がいるあいだは、援軍（reinforce）は来ない。ステージごとに balance.stages[id].floorWaves で上書き
  // 2026-12-04：湧くまでを長く（前は every 14・strongAfter 45）
  // 2026-12-13：敵が増えるまでを、さらに 1.5 倍（every 22 → 33・strongAfter 70 → 100。援軍 reinforce.everyTurns も各ステージ 1.5 倍）
  floorWaves: { enabled: true, holdRate: 0.4, minStart: 3, every: 33, perWave: 2, strongAfter: 100, holdStrong: true, minPathDist: 9 },
  // その階でいちばん経験値を吸った子は、階段を降りても匂いを追ってくる（delayTurns ターン後、来た階段から。レベル +levelAdd）。
  //   minDrain：これ以上吸っていないと追ってこない（呪い「見張られの首輪」なら必ず・早く）
  pursuer: { minDrain: 1, delayTurns: 14, collarDelay: 5, levelAdd: 4 },
  // 祭壇：ときどき部屋に置いてある。調べる（上に乗る）と、その階の全域が見える（代償は無し）
  altar: { chance: 0.4 },
  // 召喚の子 7 人（2026-12-12。docs/summon-girls/design.md・battle/combatSummon.js）。数値は仮
  //   runChance：召喚の子が出る冒険の割合（2026-12-28。冒険のはじめのくじ。外れた冒険では、器も見えず、詠唱も始まらない。罠と大釜は、いつもの子を呼ぶ）
  //   maxPerRun：1 回の冒険で出る数（1 つの階には 1 人まで）・levelAdd：その階のふつうの子のレベルへの上乗せ（ボスと同じ）・hpMul：HP（ボスと同じ ×3）・traits：エリートの能力
  //   vesselRate：召喚の器の大きさ（冒険に入ったときの経験値の合計の、この割合を吸われると満ちる。前は「レベル 25 個ぶん」で、最初の絶頂で満ちていた）・
  //   vesselMinLevel：経験値の少ないうちは、このレベルの合計で数える・circleMin〜Max：魔法陣の開く距離・circleTurns：予告
  //   chantChance：詠唱する子が召喚の詠唱を始める確率（1 ターン）・chantTurns・chantRange ／ deepChance：後半の階にはじめからいる確率 ／ goldReward：倒したときのお金（レアスキルが無いとき）
  summon: { runChance: 0.36, maxPerRun: 2, levelAdd: 8, hpMul: 3, traits: 3, vesselRate: 0.6, vesselMinLevel: 15, circleMin: 6, circleMax: 10, circleTurns: 3, chantChance: 0.03, chantTurns: 3, chantRange: 8, deepChance: 0.08, goldReward: { base: 300, perFloor: 60 } },
  // ボス戦の前のセーフティルーム（2026-12-30。dungeon/explore/haven.js・docs/safe-room.md）：voiceRange：門からこのマス数に近づくと、ボスの声
  haven: { enabled: true, voiceRange: 3 },
  // 同行する仲間（2026-12-03。battle/combatCompanion.js・data/companions.js）：僧侶ちゃん・魔法使いちゃん
  //   drainSec：捕まってから吸い尽くされる（さらわれる）までの秒・rescueDrainSec：救出の階で、吸い尽くされるまでの秒
  //   rescueMinDist〜rescueMaxDist：救出の階で、さらった子がいる所（主人公から何歩）・shockMp：さらわれた瞬間に削られる我慢（最大の割合）
  //   warnEvery：女の子が近いと知らせる間隔（ターン）・dodgeStep：となりの女の子から、主人公の反対側へよける確率
  //   priest：every ターンごとに、range マス以内なら守りの加護（buffTurns ターン、防御力 +def・吸われる経験値 ×drainMul）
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
    climaxTurns: 30,   // 2026-12-06：50 → 30（捕まっても、なかなか果てず、レベルが減らないように見えていた）
    // heldSecPerTurn（2026-12-11）：仲間のドレインはリアルタイム。この秒で 1 ターンぶん進む（climaxTurns 30 × 1.2 秒 ＝ 36 秒で果てる。魔女・✿の子・穢れで速まる）
    heldSecPerTurn: 1.2,
    // 2026-12-06：主人公が自分から負けに向かうのを見た（combatCompanion.companionSawSelfLoss）：seeRange マス以内の仲間が声をあげる。
    //   bothAt 点以上（こすり合わせの間・身を任せる）は、ふたりとも。againFrom 回目からは againChance で、あきれた声。仲間の穢れ +kegare・主人公の我慢 -mp（1 人ごと）
    selfLoss: { seeRange: 11, bothAt: 2, againFrom: 3, againChance: 0.45, kegare: 1, mp: 0.02 },
    // turnLevel（2026-12-06）：捕まっているあいだ、毎ターン吸われるレベル（捧げの儀式の最中は ×riteMul）
    climax: { levelLoss: 1000, turnLevel: 25, showSec: 1.0, riteMul: 2, spill: 6, kegare: 10, webPts: { charm: 2, cruel: 2, tease: 2 }, heroMp: 0.03 },
    drainSec: 35, rescueDrainSec: 80, rescueMinDist: 10, rescueMaxDist: 24, shockMp: 0.1, warnEvery: 10, dodgeStep: 0.5,
    priest: { every: 12, range: 3, buffTurns: 6, drainMul: 0.8, def: 30 },
    mage: { every: 11, range: 3, buffTurns: 5, damageMul: 1.25 },
    // 武闘家ちゃん（2026-12-04）：気合い（振りほどきに要る回数 ×escapeMul）。スキンシップ：skinEvery ターンごとに skinChance で、となりの主人公にくっつく（我慢 +skinMp・最大の割合）。
    //   jealousRange マス以内の女の子に見られると、jealousTurns ターン、武闘家ちゃんが狙われやすい（×jealousHuntMul）
    monk: { every: 10, range: 3, buffTurns: 6, escapeMul: 0.7, skinEvery: 9, skinChance: 0.35, skinMp: 0.03, jealousRange: 6, jealousTurns: 8, jealousHuntMul: 1.8 },
    // 止まっているときのしぐさ（2026-12-04）：every ターンごとに chance。穢れ lewdAt 以上で、女の子（gazeRange マス以内）や主人公を見つめる。lineChance でひとこと
    gesture: { every: 6, chance: 0.3, lewdAt: 40, gazeRange: 6, lineChance: 0.4 },
    // 堕ちた仲間（2026-12-04）：さらわれて戻らなかった子が、あとの冒険の minFloor 階から floorChance で出る（1 回の冒険で perRun 回まで。主人公から minDist〜maxDist 歩）。HP ×hpMul・レベルはその階の子のいちばん上 ×levelMul・
    //   meetRange マスで見つける（我慢 -meetMp）・rememberSec 秒ごとに昔を思い出して責める（rememberRange マス以内か、拘束中）・lureRange マスの仲間を誘う（穢れ +lureKegare）・仲間を狙う ×huntMul
    //   献上（2026-12-05。battle/combatFallenTribute.js・data/fallenWebs.js）：主人公から吸った経験値を、サキュバスに捧げに行く
    //     拘束が終わったとき、または吸った量が tributeLv レベルぶん（その時の主人公の必要経験値 ×）を超えたら、献上しに行く（叩いて倒せば、献上されずに散る）
    //     捧げる先：その仲間と相性のいい「ご主人さま」（mistressOf。どのステージにも 1 人以上。2026-12-05）
    //       その階にいる候補 → いなければ、その階の子と同じステージの候補を呼ぶ（mistressDist マス先・1 つの階で summonMax 回まで）
    //       僧侶ちゃん（祈り・胸）：反転した加護を分け与える／魔法使いちゃん（魔法・太もも）：術式を覚えさせる／武闘家ちゃん（稽古・くっつき）：稽古をつけて、進級させる
    //       pairBoost：ご主人さまへの献上の上乗せ
    //     受けた子：吸う量 ×(1+offerBoost)・HP offerHeal 回復・ウェブ mistressWeb。堕ちた子：ウェブ +webPts（献上の枝と、遅れている枝）。段は webNeed ずつ
    //     ノード：kissBoost・callBoost・powerBoost・prayer*・curse*・dash*・callMp・nearDist・coreMul・selfBoost（完全な堕落：献上ぶん、自分が強くなる）
    fallen: { minFloor: 2, floorChance: 0.3, perRun: 1, minDist: 8, maxDist: 20, hpMul: 1.3, levelMul: 1.15, meetRange: 7, meetMp: 0.05, rememberFirstSec: 4, rememberSec: 9, rememberRange: 4, lureRange: 3, lureKegare: 2, huntMul: 1.6,
      tributeLv: 0.25, mistressOf: {
        priest: ['fallenSister', 'bustOnee', 'pamperOnee', 'maskedNun', 'secretarySucc'],   // 堕ちたシスター・おっぱいお姉さん・ひとりじめのお姉さん・マスクのシスター・爆乳サキュバス
        mage: ['pinkBreathImp', 'thighBunny', 'witchSuccubus', 'shrinkWitch', 'brattyMaid'],   // 桃色吐息小悪魔・むちももバニー・ウィッチサキュバス・小さくする魔女・生意気なネコメイド
        monk: ['fallenDancer', 'traineeSuccubus', 'clingBunny', 'tamer', 'veilDancer']   // 堕ちた踊り子・見習いサキュバス・くっつきバニー・なつかせ上手のトレーナー・ヴェールの踊り子（2026-12-10：トレーナーが草原へ移ったので、屋敷にも 1 人）
      }, mistressDist: [6, 14], summonMax: 2, pairBoost: 0.1,
      offerBoost: 0.1, offerHeal: 0.5, mistressWeb: { charm: 2, cruel: 3, tease: 2 }, webPts: 2, webNeed: [2, 3, 4, 5],
      kissBoost: 1.15, callBoost: 1.2, powerBoost: 1.15, prayerRange: 4, prayerMp: 0.02, curseEvery: 4, curseRange: 5, curseMp: 0.03, dashRange: 4, dashSteps: 2,
      callMp: 0.02, nearDist: [3, 6], coreMul: 1.3, selfBoost: 0.1 },
    // 仲間の技の段（2026-12-05。battle/combatCompanion.companionCast）：穢れ sweetAt から「甘い」・lewdAt から「堕ちかけ」の技になる
    //   効果は強くなるが、主人公にふれてかける（mp：主人公の我慢。+ は戻る・- は削れる。最大の割合）・その子の穢れ +kegare・lureRange マスの女の子が見ていて寄ってくる
    //   whisper 堕ちかけの囁き：穢れ at 以上の仲間は、主人公が捕まっているあいだ every ターンごと、range マス以内で、主人公の気持ちを代わりに囁く
    //     我慢 -mp・吸っている子の吸う量 ×boost（1 つの拘束で maxPerBind 回まで）・その子の穢れ +kegare
    castTiers: {
      sweetAt: 40, lewdAt: 80, lureRange: 6,
      priest: { sweet: { drainMul: 0.72, def: 45, mp: 0.03, kegare: 1 }, lewd: { drainMul: 0.65, def: 65, mp: -0.04, kegare: 2 } },
      mage: { sweet: { damageMul: 1.35, mp: -0.02, kegare: 1 }, lewd: { damageMul: 1.5, mp: -0.05, kegare: 2 } },
      monk: { sweet: { escapeMul: 0.6, mp: 0.02, kegare: 1 }, lewd: { escapeMul: 0.5, mp: -0.04, kegare: 2 } },
      whisper: { at: 60, every: 4, range: 3, mp: 0.03, boost: 1.05, maxPerBind: 3, kegare: 1 }
    },
    // 仲間のイベント（2026-12-05。battle/combatCompanionEvents.js・ui/companionView.js）
    //   camp 野営の夜：minFloor 階から chance で、焚き火が 1 つ（perRun 回まで。主人公から dist マス）。enemyRange マス以内に女の子が見えていると休めない
    //     休む：我慢 +mp（最大の割合）。穢れ touchAt 以上の子は、眠った主人公にふれてくる（その子の穢れ +touchKegare・戻る我慢 ×touchMpMul）
    //     夜の訪問者：raidBase + 穢れの平均 × raidPerKegare で、女の子が眠った仲間を吸いに来る（主人公は sleepTurns ターン起きられない）
    //   cling 再会の罠：救出した子の穢れが at 以上なら、chance（＋穢れ × perKegare）で、からだが勝手に主人公を抱きとめる（pinTurns・我慢 -mp・穢れ +kegare・近くの子 callRange が寄る）
    //   rite 献上を見せつけられる：堕ちた子が出る階で chance、主のサキュバスのそばで儀式（range マスで見えると始まる）
    //     目が離せない：watchTurns 回、見ているだけで経験値 expPct（その時の必要経験値の割合）と我慢 mp が吸われ、そのまま献上される。仲間の穢れ +kegare
    //     止めに入る：ふたりがかりで捕まりに来る（主 ×interruptBoost）
    //   chat 仲間どうしの会話（拠点）：2 人以上いると chance。穢れの差の spread（最低 min）が、うつる
    //   confess 告解（拠点。僧侶ちゃん）：いちばん強い弱さを cut だけ減らす。僧侶ちゃんの穢れ +kegare（＋果てた回数 × perClimax）。くわしく話すと、さらに +detailKegare・その子の部位の弱さ +detailWeak
    events: {
      camp: { minFloor: 2, chance: 0.35, perRun: 1, dist: [5, 14], enemyRange: 6, mp: 0.4, touchAt: 50, touchKegare: 3, touchMpMul: 0.6, raidBase: 0.3, raidPerKegare: 0.004, sleepTurns: 2 },
      cling: { at: 40, chance: 0.3, perKegare: 0.008, pinTurns: 2, mp: 0.08, kegare: 4, callRange: 8 },
      rite: { chance: 0.5, range: 6, watchTurns: 3, expPct: 0.12, mp: 0.04, kegare: 4, interruptBoost: 1.2 },
      chat: { chance: 0.6, spread: 0.3, min: 2 },
      confess: { cut: 0.5, kegare: 6, perClimax: 0.5, detailAt: 50, detailKegare: 5, detailWeak: 2 }
    },
    // 穢れ（0〜100）：perBind 捕まって吸い尽くされる寸前まで吸われたぶん（吸われた割合を掛ける）・abduct さらわれた・watchClimax 主人公が果てるのを見た・
    //   restFade 拠点に戻るたびに薄れる・cleanse 僧侶ちゃんが清める量。濃さ k（0〜1）で：drainCut 吸い尽くされるまでが短く（×(1-drainCut·k)）・
    //   everyAdd 加護・魔法の間が延びる（+everyAdd·k ターン）・dazeAt 以上で、近くの女の子に dazeChance で見とれて立ち止まる
    kegare: { perBind: 14, abduct: 20, watchClimax: 3, offer: 12, ring: 6, restFade: 4, cleanse: 40, drainCut: 0.45, everyAdd: 4, dazeAt: 0.8, dazeChance: 0.3 },
    // 喘ぎ（捕まって吸われているあいだ）：slowSec〜fastSec 秒ごと（吸われるほど速く）・gain 声と息の大きさ
    moan: { slowSec: 2.2, fastSec: 0.7, gain: 0.85, attrChance: 0.45, narrEvery: 3, logChance: 0.45, farChance: 0.22 },   // 2026-12-11：多め・詳しく（3.0〜1.0 秒 → 2.2〜0.7 秒。部位の喘ぎ・ト書き・遠くの声。data/dialogue/companionMoans.js）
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
  // 2026-12-08 強化：責め 6 回・捧げる量・刻まれる弱さ・加護を上げ、運ばれやすく。儀式のあとは「祭壇の虜」（吸われる量が増える）。
  //   aura：捧げものの入った祭壇のそばにいると、我慢が削れる（祭壇の呼び声。捧げものが多いほど強い）
  partAltar: { chance: 0.75, max: 2, carryChance: 0.4, ownPrefer: 0.7, beats: 6, gapSec: 0.9, pourDrops: 3, finalDrops: 7, weakPct: 14, boost: 1.3, offerPts: { charm: 3, cruel: 3, tease: 3 }, nearCarry: { range: 6, chance: 0.85 },
    thrallTurns: 8, thrallDrainMul: 1.3, aura: { range: 2, mp: 0.012, perOffer: 0.1, maxMul: 3, calloutEvery: 5 } },
  // スキルウェブの中央「魔性の力」（2026-12-01。battle/combatWebCore.js・data/webCores.js）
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
  warp: { keepRange: 4, maxDist: 5, fxSec: 0.9, heroFxSec: 2.2 },   // heroFxSec（2026-12-13）：主人公が飛ばされる見た目の長さ（消える → 光の玉が飛ぶ → 現れる）   // fxSec（2026-12-04）：ワープの見た目の長さ（光に溶けて消える → 現れる。combatDomain.warpVisual）
  // 狩り場の起伏（2026-12-02。dungeon/terrainRelief.js）：屋敷のほかの階の、高台・窪地・挟み撃ちの通路
  //   stages：足すステージ／daisMaxW・daisMaxH：高台の大きさ／structures：大きな立体構造（2026-12-03）／ambush*：挟み撃ちの通路（minLen マス以上のまっすぐな通路）
  //   sniper：高台の狙撃（台の手前のふちに、上から撃つ子 min〜max 人。chance：その高台に置く確率。powerMul・rangeAdd：上から撃つと強い・遠くまで届く）
  //   ambush：まん中まで来ると、両端に 1 人ずつ現れる（tell：この距離まで近づくと、奥で影がちらつく）
  relief: {
    stages: ['dungeon', 'meadow', 'district', 'brothel', 'east', 'academy'],   // 2026-12-28：東洋の町・学園にも（登れる所が 1 つも無かった）   // 水の都（lagoon）は入れない：地面そのものが、段々に上がっていく（2026-12-30。dungeon/lagoonTerrains.js の info.land）
    flat: ['pavilion', 'councilRoom', 'arcade', 'festival'],   // ボスのいる階は、平らなまま。アーケード通り（2026-12-31）も：ガラス屋根の下の、まっすぐな通り
    noAmbush: ['east', 'academy'],       // 構造物だけを足す（挟み撃ちの通路は、これまでどおり無し）
    daisMaxW: 7, daisMaxH: 4,
    // 2026-12-03：大きな立体構造（dungeon/terrainRelief.js）。chance：階に置く確率・min〜max：数・weights：種類ごとの出やすさ（ステージごと）
    //   2026-12-03：高低差をかなり大きく（1 階ぶん＝ 4 段）。imperial 大階段（踊り場と回廊）・loft 梯子のロフトを足し、数も増やした。mansion：屋敷（部屋の置き物より先に置く）
    structures: {
      // 2026-12-04：ステージごとの名所（その階に 1 つ。terrainRelief.js の BUILD・ui/landmarks3d.js の飾り）
      landmark: { dungeon: 'tower', meadow: 'cliff', district: 'neonDeck', brothel: 'showStage', mansion: 'canopy' },
      // 2026-12-09：毎階かならず出ると、同じ景色に見える（屋敷の高座・娼館の舞台など）。ステージごとの出る確率（淫魔城はマップごとに決めているので、いつも出る）
      landmarkChance: { dungeon: 0.55, meadow: 0.55, district: 0.55, brothel: 0.55, mansion: 0.5 },
      maxPerKind: { loft: 1, chasm: 1, skyBridge: 1, yagura: 1, default: 2 },   // 1 つの階に、同じ種類はここまで（梯子のロフトは小さくてどこにでも入るので、増えすぎていた）
      maxPerKindBy: { lakeside: { yagura: 2 }, poolBeach: { yagura: 2 }, slum: { yagura: 2 }, forest: { yagura: 2 } },   // マップごとの上限（2026-12-28）
      // 2026-12-10：マップ（地形）ごとの出やすさの倍率。その地形らしい構造が出やすい（数値は仮）
      //   石の回廊＝奈落の石橋／牢獄＝看守の渡り廊下（鉄の橋）・地下牢の穴／浴場＝湯の裂け目と太鼓橋／書庫＝書架の中二階・梯子のロフト
      terrainMul: {
        stone: { chasm: 1.6, bridge: 1.2, skyBridge: 3 },   // 2026-12-18：空中回廊（高さ 6 の塔 2 つを、高い橋で結ぶ）
        // yagura（2026-12-28）：骨組みの台。牢獄＝看守の見張り台・草原＝物見やぐら・繁華街＝足場と売り子の台・東洋の町＝火の見櫓・学園＝監視台
        prison: { bridge: 3, chasm: 1.3, arena: 0.6, skyBridge: 2.4, yagura: 1.6 },   // 2026-12-18：監視塔の鉄の渡り橋（高さ 6 の塔 2 つ）
        bath: { chasm: 2.4, terrace: 1.4, ziggurat: 0.5 },                 // 浴場は平らな湯殿（高い構造は出さない）
        aqueduct: { terrace: 1.3, chasm: 0, dais: 1.2 },   // 2026-12-31：水路が割れ目の代わり
        fungus: { chasm: 0.6, bridge: 0, mezzanine: 0, loft: 0.4, dais: 1.6, terrace: 1.4 },   // 自然の洞：人の作った渡り廊下は、似合わない
        library: { mezzanine: 2.6, loft: 1.8, chasm: 1.2, arena: 0.5, skyBridge: 7 },   // 2026-12-18：書架の塔と、木の渡り橋
        // ステージ 2：森＝木の上の吊り橋（渡り廊下）・物見の台／川辺＝段々の土手／お花畑＝花の高台・小山／草原＝小山
        forest: { bridge: 3, loft: 1, arena: 0.6, yagura: 2.4 },
        riverside: { terrace: 1.8, dais: 1.3, loft: 0.6, yagura: 1.1 },
        flowerField: { dais: 1.6, ziggurat: 1.5, terrace: 1.2, loft: 0.4, yagura: 0.8 },
        meadow: { ziggurat: 1.4, bridge: 1.3, loft: 0.6, yagura: 1.1 },
        // ステージ 3：広場＝時計塔の空中回廊（skyBridge）・渡り廊下／酒場＝中二階・梯子のロフト（2 階席）
        plaza: { skyBridge: 2.5, bridge: 1.4, ziggurat: 0.5, loft: 0.4, yagura: 1 },
        rain: { yagura: 1.6, loft: 0.8, dais: 0.8, ziggurat: 0, arena: 0, imperial: 0 },
        slum: { yagura: 2.4, loft: 0.8, terrace: 0.9, arena: 0.4, imperial: 0, ziggurat: 0.4 },
        rooftop: { dais: 2.4, loft: 1.8, mezzanine: 1, terrace: 0.6, yagura: 1.2, arena: 0, ziggurat: 0, imperial: 0, bridge: 0, chasm: 0, skyBridge: 0 },   // 屋上のネオン（2026-12-31）：塔屋の台と、鉄の階段・はしご
        club: { dais: 1.8, mezzanine: 1.4, bridge: 1.3, loft: 0.8, arena: 1.2, ziggurat: 0, imperial: 0.4, terrace: 0.6 },
        tavern: { mezzanine: 2.2, loft: 1.6 },
        // ステージ 4（2026-12-18）：部屋の種類の階ごと。書庫＝書架の塔と木の渡り橋／時計塔＝歯車の塔の鉄の渡り橋／礼拝堂＝聖歌隊席（中二階）／
        //   舞踏室＝見物の回廊（中二階・大階段）／肖像画の回廊＝渡り廊下と空中回廊／大浴場・庭・温室は低いまま
        mansion: {
          library: { mezzanine: 2, loft: 1.6, skyBridge: 6 },
          clock: { bridge: 2.4, loft: 1.8, skyBridge: 2 },   // 時計塔の部屋は丸・八角が多く、空中回廊は入りにくい（渡り廊下が多め）
          chapel: { mezzanine: 2.4, skyBridge: 1.5 },
          ballroom: { mezzanine: 2, imperial: 1.4 },
          portrait: { bridge: 2.2, skyBridge: 2.5 },
          lab: { loft: 1.8, mezzanine: 1.4 },
          bath: { ziggurat: 0.3, imperial: 0.5 },
          garden: { imperial: 0.4, mezzanine: 0.5 },
          greenhouse: { imperial: 0.4, mezzanine: 0.6, loft: 1.5 }
        },
        // ステージ 5（2026-12-18）：城門前＝城壁の塔と、塔の上の渡り橋（空中回廊）。2 枚の階層のマップは、上の階と重なるので高い塔は出さない
        brothel: { gate: { skyBridge: 6, terrace: 0.7, yagura: 1.4 } },
        // 東洋の町（2026-12-28）：温泉街＝石段と火の見櫓・太鼓橋／宿＝床の間の高座・中二階／薬屋の通り＝櫓／桜の庭＝石垣の段と、花見の桟敷／湖畔＝見張り台
        onsen: { terrace: 1.6, bridge: 1.4, yagura: 2, mezzanine: 1, dais: 1, ziggurat: 0.4 },
        inn: { dais: 2, mezzanine: 1.4, loft: 0.8 },
        apothecary: { yagura: 2, dais: 1.4, loft: 0.6, mezzanine: 0.6 },
        sakura: { terrace: 2, dais: 1.2, yagura: 1.6, ziggurat: 1, bridge: 1.2 },
        lakeside: { yagura: 2.6, dais: 1.4, terrace: 1, bridge: 0.6 },
        bamboo: { terrace: 1.6, dais: 1.4, yagura: 0.8, mezzanine: 0, loft: 0, arena: 0, ziggurat: 0, imperial: 0, bridge: 0, chasm: 0, skyBridge: 0 },   // 竹林の小道（2026-12-31）：苔むした石垣の段と、月見の台
        // サキュバス学園（2026-12-28）：運動場＝観客席と指令台・体育館の舞台／プール＝監視台と日光浴の台／食堂＝中二階のカフェ／図書室＝書架の中二階と渡り廊下／寮の裏庭＝石段と鐘つき堂
        classWing: { dais: 2, loft: 0.8 },
        clinicLab: { dais: 1.6, mezzanine: 1.2, loft: 0.8 },
        gymField: { terrace: 2.6, yagura: 2, dais: 1.4, bridge: 0.5 },
        poolBeach: { yagura: 3, dais: 1.6, terrace: 1 },
        canteen: { mezzanine: 2.6, dais: 1.2, imperial: 0.6, loft: 0.4 },
        bookMusic: { mezzanine: 2.6, loft: 1.4, bridge: 1.8, dais: 0.8, skyBridge: 2, imperial: 0.8 },
        dormShrine: { terrace: 2.2, dais: 1, yagura: 1.6, ziggurat: 1, bridge: 0.8 }
      },
      // 2026-12-18 ステージ 2：木の上の吊り橋（2 つの空き地のふちの岩の塔を、森の上で結ぶ。dungeon/terrainRelief.js の canopyBridge）。地形ごとの出る確率。
      //   お花畑・ボスの庭は平らなまま（高い構造は出さない）
      canopyBridge: { forest: 0.75, meadow: 0.45, riverside: 0.4, plaza: 0.6, rain: 0.75, apothecary: 0.7, onsen: 0.4, classWing: 0.5, slum: 0.4 },   // 2026-12-28：東洋の町・学園の、屋根から屋根への渡り橋も   // 2026-12-18 ステージ 3：屋上の渡り橋（広場・裏通り。建物の屋根の上を、塔から塔へ）
      chance: { dungeon: 1, meadow: 1, district: 0.95, brothel: 0.95, mansion: 1, east: 1, academy: 1 },
      min: { dungeon: 3, meadow: 3, district: 2, brothel: 3, mansion: 4, east: 2, academy: 2 },
      max: { dungeon: 5, meadow: 5, district: 4, brothel: 4, mansion: 7, east: 4, academy: 4 },
      weights: {
        dungeon: { dais: 1, terrace: 1.2, arena: 1, ziggurat: 1, mezzanine: 1.2, bridge: 1.3, imperial: 1, loft: 1, chasm: 1.4 },   // chasm：奈落の裂け目と石橋（2026-12-10）
        meadow: { dais: 0.8, terrace: 1.5, arena: 1, ziggurat: 1.6, mezzanine: 0.4, bridge: 0.8, imperial: 0.3, loft: 0.8 },
        district: { dais: 1, terrace: 1.2, arena: 0.8, ziggurat: 0.6, mezzanine: 1.4, bridge: 1.3, imperial: 0.8, loft: 1.2 },
        brothel: { dais: 1.2, terrace: 1, arena: 1.2, ziggurat: 0.6, mezzanine: 1.5, bridge: 1, imperial: 1.2, loft: 1 },
        mansion: { dais: 0.8, terrace: 0.9, arena: 0.5, ziggurat: 0.6, mezzanine: 1.6, bridge: 1.3, imperial: 2.2, loft: 0.8 },
        east: {}, academy: {}   // 街区ごとの出やすさだけ（terrainMul）
      }
    },
    // 2026-12-02：天井の高い広間（まわりの壁が高い・シャンデリア）。ステージごとの出やすさ（丘は、2026-12-03 から structures の ziggurat に）
    tall: { dungeon: 0.6, meadow: 0, district: 0.3, brothel: 0.6, minW: 7, minH: 6, wallMul: 1.4 },   // 2026-12-03：ふつうの壁が高くなったので 1.9 → 1.4（カメラの高さを越えない）
    // 地下室（2026-12-02）：同じ階の中の、2 段低い部屋（出入りは入口の段から）。捧げの泉は、地下室があれば必ずそこに
    //   2026-12-02 作り直し：部屋のふちから 1 マス幅の下り階段（stairLen マス）→ depth 段低い地下室。奥に牢（はじめは空）
    basement: { dungeon: 0.55, meadow: 0, district: 0.4, brothel: 0.5, mansion: 0.35, depth: 6, stairLen: 3 },   // mansion：屋敷にも（パンストのお姉さんがいる階は、必ず掘ってみる）
    // 2026-12-18：マップ（地形）ごとの地下。none・small・medium・large：出る割合（none は地下なし）。kinds：大きさごとの地下の種類（dungeon/terrainRelief.js）
    //   種類は dungeon/terrainRelief.js の UG_KINDS（大はどれも入口 2 つ）。決めていない地形は basement のとおり
    underground: {
      stone: { none: 0.15, small: 0.3, medium: 0.25, large: 0.3, kinds: { small: 'cellar', medium: 'cistern', large: 'waterway' } },
      // 牢獄の区画：地下牢（小）／地下の独房（中。通路の両がわに牢）／地下の排水路（大。細い水路と鉄の格子橋）
      prison: { none: 0.2, small: 0.35, medium: 0.25, large: 0.2, kinds: { small: 'cellar', medium: 'cellblock', large: 'sewer' } },
      // 霧の浴場：地下の湯だまり（小）／源泉の洞窟（中）／地下の湯の川（大。朱塗りの橋）
      bath: { none: 0.2, small: 0.3, medium: 0.3, large: 0.2, kinds: { small: 'grotto', medium: 'spring', large: 'hotRiver' } },
      // 崩れた書庫：地下書庫（小）／封印書庫（中）／地下の書架の回廊（大）。水は無い
      library: { none: 0.3, small: 0.3, medium: 0.25, large: 0.15, kinds: { small: 'archive', medium: 'sealed', large: 'stacks' } },
      // 地下水路（2026-12-31）：石の回廊と同じ 3 つ（貯水槽・水路）。光るきのこの洞：ほら穴と、湧き水の洞窟
      aqueduct: { none: 0.25, small: 0.3, medium: 0.25, large: 0.2, kinds: { small: 'cellar', medium: 'cistern', large: 'waterway' } },
      fungus: { none: 0.3, small: 0.4, medium: 0.3, kinds: { small: 'glowPit', medium: 'glowSpring' } },
      // ステージ 2（甘い香りの草原。2026-12-18）：木の根の下の、土と岩のほら穴。ボスの庭には無し
      //   草原：土のほら穴（小）／洞窟の泉（中）／地下の小川（大。木の橋）
      meadow: { none: 0.3, small: 0.3, medium: 0.25, large: 0.15, kinds: { small: 'burrow', medium: 'caveSpring', large: 'creek' } },
      //   森：根のうろ（小）／根の洞窟と湧き水（中）／根のトンネル（大。太い根の柱で 2 本の道に）
      forest: { none: 0.2, small: 0.3, medium: 0.25, large: 0.25, kinds: { small: 'rootHollow', medium: 'rootCave', large: 'rootTunnel' } },
      //   川辺：川辺のほら穴（小）／湧き水の洞窟（中）／地下の川（大。広い流れと木の橋）
      riverside: { none: 0.2, small: 0.25, medium: 0.25, large: 0.3, kinds: { small: 'riverCave', medium: 'springCave', large: 'undercurrent' } },
      //   お花畑：たいていは地下なし。ときどき球根の地下室（小）だけ
      flowerField: { none: 0.6, small: 0.4, kinds: { small: 'bulbCellar' } },
      //   風車の丘・苔むした遺跡（2026-12-31）：開けた土地で、掘れる岩が無い（地下は無し）
      windmill: { none: 1, kinds: {} },
      ruins: { none: 1, kinds: {} },
      // ステージ 3（淫魔の繁華街。2026-12-18）：街の下の地下。カジノの館（最後の階）には無し
      //   噴水の広場：噴水の水槽室（小）／地下のポンプ室（中）／地下の水道（大。石橋）
      plaza: { none: 0.25, small: 0.3, medium: 0.25, large: 0.2, kinds: { small: 'fountainVault', medium: 'pumpHall', large: 'aqueduct' }, street: true },
      //   地下のクラブ：VIP の隠し部屋（小）／檻の舞台（中。牢番も使える）／地下の抜け道（大。柱の列）
      club: { none: 0.3, small: 0.3, medium: 0.25, large: 0.15, kinds: { small: 'vipRoom', medium: 'cageStage', large: 'backTunnel' }, street: true },
      //   雨の裏通り：雨水ます（小）／雨水の貯留槽（中）／雨水の地下水路（大。鉄の格子橋）
      rain: { none: 0.15, small: 0.3, medium: 0.3, large: 0.25, kinds: { small: 'drainPit', medium: 'stormTank', large: 'stormDrain' }, street: true },
      //   酒場：酒蔵（小）／樽の貯蔵庫（中）。大は無し
      tavern: { none: 0.3, small: 0.4, medium: 0.3, kinds: { small: 'wineCellar', medium: 'aleVault' }, street: true },
      //   スラム街：小屋とがれきばかりで、掘れる岩が無い（地下は無し）
      slum: { none: 1, kinds: {} },
      rooftop: { none: 1, kinds: {} },   // 屋上のネオン（2026-12-31）：ビルの上なので、地下は無し
      // ステージ 4（夢見の屋敷。2026-12-18）：部屋の種類の階ごと（大浴場・書庫は、ステージ 1 と名前が同じなので、別の表）。1 階（玄関）は basement のとおり。主の間には無し
      mansion: {
        bath: { none: 0.2, small: 0.3, medium: 0.3, large: 0.2, kinds: { small: 'boilerRoom', medium: 'sourceSpring', large: 'hotConduit' }, street: true, forceCellar: 0.4 },   // 湯沸かしの釜場／源泉の湯殿／地下の湯の樋
        shrine: { none: 0.3, small: 0.3, medium: 0.25, large: 0.15, kinds: { small: 'foxDen', medium: 'underShrine', large: 'foxPassage' }, street: true, forceCellar: 0.4 },  // 狐の巣穴／地下の祠／稲荷の地下参道
        lab: { none: 0.25, small: 0.4, medium: 0.35, kinds: { small: 'potionStore', medium: 'alchemyVault' }, street: true, forceCellar: 0.4 },                                 // 薬の貯蔵庫／地下の錬金室（大は無し）
        library: { none: 0.25, small: 0.3, medium: 0.25, large: 0.2, kinds: { small: 'archive', medium: 'sealed', large: 'stacks' }, street: true, forceCellar: 0.4 },          // 地下書庫／封印書庫／地下の書架の回廊
        garden: { none: 0.3, small: 0.3, medium: 0.2, large: 0.2, kinds: { small: 'grottoFolly', medium: 'gardenCistern', large: 'gardenCanal' }, street: true, forceCellar: 0.4 },   // 庭のグロット／地下の貯水槽／地下の用水路
        greenhouse: { none: 0.55, small: 0.45, kinds: { small: 'bulbCellar' }, street: true, forceCellar: 0.4 },                                                                // 球根の地下室（小だけ）
        ballroom: { none: 0.4, small: 0.6, kinds: { small: 'wineCellar' }, street: true, forceCellar: 0.4 },                                                                    // 夜会の酒蔵（小だけ）
        music: { none: 1, kinds: {}, street: true, forceCellar: 0.4 },                                                                                                          // 音楽室：地下は無し
        chapel: { none: 0.2, small: 0.3, medium: 0.3, large: 0.2, kinds: { small: 'crypt', medium: 'ossuary', large: 'catacomb' }, street: true, forceCellar: 0.4 },           // 納骨堂／地下墓所／カタコンベ
        punish: { none: 0.15, small: 0.35, medium: 0.3, large: 0.2, kinds: { small: 'cellar', medium: 'cellblock', large: 'sewer' }, street: true },          // 地下牢／地下の独房／地下の排水路
        kitchen: { none: 0.2, small: 0.35, medium: 0.3, large: 0.15, kinds: { small: 'pantry', medium: 'wineCellar', large: 'wellStream' }, street: true, forceCellar: 0.4 },  // 食料庫／酒蔵／井戸の地下水路
        laundry: { none: 0.25, small: 0.3, medium: 0.25, large: 0.2, kinds: { small: 'washPit', medium: 'soakTank', large: 'laundryDrain' }, street: true, forceCellar: 0.4 }, // 地下の洗い場／浸け置きの水槽／排水路
        portrait: { none: 0.55, large: 0.45, kinds: { large: 'secretPassage' }, street: true, forceCellar: 0.4 },                                                               // 隠し通路（大だけ）
        clock: { none: 0.55, small: 0.45, kinds: { small: 'gearPit' }, street: true, forceCellar: 0.4 },                                                                        // 歯車の地下（小だけ）
        dining: { none: 0.3, small: 0.4, medium: 0.3, kinds: { small: 'wineCellar', medium: 'aleVault' }, street: true, forceCellar: 0.4 },                                    // 酒蔵／樽の貯蔵庫
        throne: { none: 1, kinds: {} }                                                                                                          // 主の間（最後の階）
      },
      // ステージ 5（淫魔城。2026-12-18）：地面の上のマップだけ（data/brothelFloors.js の id）。第 2 階層の上から上は、城の上の階なので地下は無い
      brothel: {
        gate: { none: 0.25, small: 0.3, medium: 0.25, large: 0.2, kinds: { small: 'moatGate', medium: 'outerCells', large: 'moatTunnel' }, street: true },   // 堀の水門室／城外の地下牢／城の下の地下水路
        servants: { none: 0.25, small: 0.3, medium: 0.3, large: 0.15, kinds: { small: 'servantsStore', medium: 'castleWash', large: 'sewer' }, street: true }   // 使用人の食料庫／地下の洗い場／城の下水道
      }
    },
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
  // 捧げの儀式（2026-12-04。battle/combatNpcRite.js・ui/npcRiteMarks.js）：捕まった NPC が、祭壇・泉へ連れていかれて捧げられる
  //   chance：冒険者を捕まえた子が、連れていくと決める確率（仲間は companions.ai の捧げ先）／destRange：行き先までの道のりの上限
  //   dragChance：敵の番ごとに 1 歩引きずる確率／turns：着いてからの儀式のターン（2026-12-04：6 → 50）／drainMul：儀式のあいだの吸われる速さ
  //   holdProg：儀式のあいだ、冒険者はこの割合で止められる（吸い尽くされず、儀式の終わりを待つ）／callEvery：鐘と残りの文字を出す間（最後の 5 ターンは毎ターン）
  //   捧げられた：web（階の子みんなのウェブ）・heroWeak（主人公の、その部位の弱さ %）・heroMp（我慢の削れ。最大の割合）
  //   飢えた祭壇：hungerTurns ターン。lateRange（儀式が終わった瞬間に、このマス以内にいた）・snareRange（あとから近づいた）で、主人公が捧げられる
  //     snareGirlRange：捧げる子を探す範囲（主人公から）
  // 2026-12-06：仲間の儀式は companionTurns ターン。終わると捧げの絶頂（Lv −companionLoss。Lv1 になったら、さらわれる）
  npcRite: { companionTurns: 12, companionLoss: 1500, chance: 0.55, destRange: 18, dragChance: 0.85, turns: 50, drainMul: 1.3, holdProg: 0.95, callEvery: 5, web: { charm: 6, cruel: 6, tease: 6 }, heroWeak: 6, heroMp: 0.12, hungerTurns: 12, lateRange: 2, snareRange: 1, snareGirlRange: 8 },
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
    absorbSec: 14, tickSec: 1.4, breakHits: 3, rescueVigor: 0.2, stunAfterStop: 1, stunGirl: 1,   // 2026-12-13：吸収はリアルタイム（absorbSec 秒。tickSec 秒ごとに 1 回、育つ・こぼれる。前は 10 ターン）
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
  // 遠隔スライム操作魔法（2026-12-20。battle/girls/slimeSleeve.js・data/slimeCasters.js。リアルタイム。仮）
  //   range：届くマス／aimSec：詠唱（予告）の秒／recastSec：かけ直しまでの秒／tickSec：何秒ごとに効くか
  //   mpRate：1 回の我慢の削れ（× (1 + stageMul × 段) × (1 + とろみ / meltSoft)）／densityPer：1 回の濃さ（× (1 + densityStage × 段)）
  //   stageEvery：何秒で 1 段速くなるか・stageMax：段の上限／meltPer：1 回のとろみ（100 で、我慢が尽きると、筒だけで果てる）
  //   lostSec：彼女から見えない・range + lostRange より遠い所に、この秒数いると、筒が抜ける／decay：包まれていないとき、ターンごとに戻るとろみ／climaxCool：果てたあと下がるとろみ
  //   len：筒の長さ（管の長さの何倍か。ui/slimeSleeveFx.js）
  slimeSleeve: {
    range: 6, aimSec: 1.2, recastSec: 3, tickSec: 0.5,
    mpRate: 0.012, stageMul: 0.35, meltSoft: 60, densityPer: 0.8, densityStage: 0.25,
    stageEvery: 4, stageMax: 4, meltPer: 2.5,
    lostSec: 2.5, lostRange: 2, decay: 4, climaxCool: 60, len: 0.7
  },
  drainSlime: {
    // casters の glassSaint：ドレインスライムの魔女（2026-12-01。casterChance でよく唱える）
    casters: ['witchSuccubus', 'glassSaint'], casterChance: { glassSaint: 0.5 }, chance: 0.25, range: 4, cdTurns: 12, turns: 100, expPerTurn: 0.4, everyStat: 10,
    stat: { mana: { rate: 0.08, min: 1 }, resist: { flat: 6 } },
    chargeSec: 2.4,   // ため（2026-12-01）：噴き出す前のひと呼吸（秒。そのあいだ動けない。あと 2・1 ターンで予告）
    burstDrops: 14, burstSpill: 8, burstPinned: 3, burstBoost: 1.2, burstDensity: 400, burstWeak: 30,
    // 育つのが早まる（2026-12-01）：技で吸われる hit・果てる climax・誘いに乗る／おねだり accept で、残りのターンが減る。魔女の near マス以内なら毎ターン nearCaster
    feed: { hit: 1, climax: 15, accept: 5, nearCaster: 1, near: 3 },
    // 2026-12-02：スライムで果てる。限界のあいだ、お腹のスライムが毎ターンうごめいて、限界ゲージを limitRate（最大の割合）進める。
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
    statue: { stayFrom: 2, stayK: 0.5,   // 2026-12-06：続けて stayFrom 回よけずに当たると、そのたび堕ち度の点（selfPts × stayK）
      chance: 0.5, max: 2, range: 6, every: 2.4, aimSec: 0.6, speed: 5, hp: 5, powerMul: 1.35, buffRange: 6, lure: 2, ownerRange: 10,
      markMax: 6, markMul: 0.3, powerPerMark: 0.05, weakPct: 1, weakFloorMax: 4, call: 1, retortMpRate: 0.05, fullSpill: 1, breakClear: 2 }
  },
  // 肖像画のキス（2026-12-14。battle/combatPortraitKiss.js）：屋敷の肖像画の投げキッスを、わざと（自分から当たった判定：棒立ち・当たる所へ歩いた）
  //   need 回、windowTurns ターン以内に受けると、絵の正面へ吸い寄せられ、絵に直接キスされる（pullSec 秒かけて、すべるように）
  //   キスのあいだ（kissSec 秒・リアルタイム）：tickSec ごとに我慢が mpRate 削れる。絵の正面から 1 歩でも離れれば、振りほどける（離れぎわに我慢 leaveMpRate）
  //     離れずに kissSec 秒たつと「夢中」：うしろから本人（その絵の子）が来て（behindSec 秒）、そのまま果てさせられる（限界の決まりの外）
  //   fallPull・fallBehind：吸い寄せられた・夢中になった ときの、自分から負けた分（fallSting）／hitFall：わざと受けるたびの分
  //   maxSec：何があっても、これだけたてば終わる（固まらないための見張り）
  portraitKiss: { need: 3, windowTurns: 12, pullSec: 0.9, kissSec: 4.5, tickSec: 0.6, mpRate: 0.035, leaveMpRate: 0.05,
    behindSec: 1.1, fallPull: 0.5, fallBehind: 0.7, hitFall: 0.15, maxSec: 12, spawnMin: 4, spawnMax: 9 },
  // 捧げの泉（2026-12-01。battle/combatFountain.js）：女の子に捧げるための泉。主人公には損しかない
  //   chance：その階にある確率（ボスの階・模擬戦には無い）／pull：雫が這い寄ってくる範囲（マス）
  //   nearDrip・onDrip：となり・泉の中に立つと、毎ターン泉へしたたる つぶん／onMpRate：泉の中で削られる我慢（最大の割合）
  //   offerPts：捧げられた重さ 1 あたり、その階の女の子みんなのウェブに入る点（経験値の雫は大きさ、能力は statMul、スキル・ノードは pieceMul）。2026-12-31：1 → 0.4（草原では、点の半分が泉からだった）
  //   carriers：泉へ運べる子（girlTactics.carry.species に足す）／carryChance・stepSec・maxSec（距離の上限は無し。2026-12-01）・cdTurns
  //   squeeze：泉の絞り。pulses 拍・gap 秒おき。拍ごとに drops つぶん・我慢 mpRate。最後の拍で能力（stat の量）
  fountain: {
    // 2026-12-02：となりにいても、自動では捧げない（nearDrip は使わない）。
    // 2026-12-20：泉は、壊せない（hp・lure は無くした）。主人公は、歩いて泉に入れる：入ると、泉の中で搾られる（毎ターン onDrip つぶん・我慢 onMpRate。入ったターンに enterDrip つぶん）。運ばれる先も、泉の中
    //   nearCarry：泉の近く（range マス以内）では、運ばれやすい（近いほど chance に近づく）。anyGirl マス以内なら、どの子でも運ぶ
    chance: 0.5, pull: 3, nearDrip: 0, onDrip: 2, onMpRate: 0.03, enterDrip: 2,
    nearCarry: { range: 6, chance: 0.85, anyGirl: 3 },
    offerPts: { charm: 0.4, cruel: 0.4, tease: 0.4 }, statMul: 4, pieceMul: 6,
    carriers: ['milkMama', 'bustFox', 'peonyFox', 'oldFox', 'headMaid', 'hoseOnee', 'tamer'], carryChance: 0.3, stepSec: 0.28, maxSec: 4, cdTurns: 8,   // 2026-12-01：距離の上限は無し
    // 2026-12-01：大きく（前は 4 拍・2 つぶん・最後だけ能力）。statPulses：能力も絞る拍・piece：最後に技能かノードも・boost：泉が満ちると、その階の子が強くなる・density・soakTurns（ずぶ濡れ）
    //   2026-12-04：大きく（前は pulses 6・drops 3・boost 1.1）。markDrip：刻印「泉の捧げ癖」があると、泉の markRange マス以内で毎ターンしたたる つぶん
    markDrip: 1, markRange: 2,
    squeeze: { pulses: 8, gap: 0.55, drops: 4, mpRate: 0.08, statPulses: [2, 5, 7], piece: true, boost: 1.15, density: 150, soakTurns: 4, stat: { mana: { rate: 0.15, min: 1 }, resist: { flat: 10 } } }
  },
  // レリック（data/relics.js・battle/relicSystem.js。2026-11-24）：宝箱（chestChance で 1 階に 1 つ）を開けると、offer 個から 1 つ選ぶ
  //   cursedChance：候補に呪い（代償つき）が 1 つ混ざる確率。trinketMax・cursedMax：同じ物を重ねられる数（技能のものは、その max）
  //   rpEach・rpCursed：拠点に戻ったとき、1 つが何ポイントになるか。chestLuckPer：拠点の強化「宝探しの勘」1 段ごとの chestChance +
  relics: { chestChance: 0.6, offer: 3, cursedChance: 0.3, trinketMax: 2, cursedMax: 1, rpEach: 20, rpCursed: 30, chestLuckPer: 0.1 },
  // 床に落ちている物：お金（拾うと所持金）と、ときどき装備（調べると、すぐ装備するか選べる）
  pickups: {
    gold: { min: 3, max: 5, base: 8, perFloor: 4, spread: 0.5 },   // 1 つの山 = (base + perFloor×階) × (1 ± spread)
    equipChance: 0.4,          // 1 階に装備が 1 つ落ちている確率
    shares: { whetstone: 0.25, weapon: 0.35, armor: 0.4 },   // そのうち砥石（いまの武器 +1〜+2）・武器・防具の割合
    plusChance: [0.6, 0.3, 0.1], // 武器の +0 / +1 / +2
    goldPerRp: 5               // 冒険が終わったら、余ったお金 goldPerRp G ごとに雪辱ポイント 1
  },
  damage: { minRate: 0.08, maxRate: 0.34 },
  resist: { floor: -100, cap: 100, escapeFloor: -80 },    // 耐性は -100〜100（2026-12-12）。floor：下限・cap：上限。escapeFloor：脱出のクリック数に効くのはここまで。floorMin は記憶の祭壇での緩和後
  // 2026-12-13：女の子に耐性・攻撃力を搾られるときの、大・中・小（くじ）。w：重み・mul：搾る量の倍率・pulses：搾る回数（演出）
  squeezeTiers: { small: { w: 45, mul: 0.6, pulses: 2 }, mid: { w: 40, mul: 1, pulses: 3 }, big: { w: 15, mul: 1.8, pulses: 5 } },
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
    releaseGuard: { sec: 0.6, idleSec: 0.35, maxSec: 1.4 },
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
    startDrainDelaySec: 0.9,   // 2026-12-07：弾けた瞬間の大きな吸い上げは、白い光・絶頂のしかたを見せてから（技と絶頂の演出が重ならないように）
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
  // 誘惑して狩る（2026-12-07。data/huntTricks.js・battle/combatHunt.js）。数値は仮
  //   surrender（降参のふり）：HP が hpAt 以下で、逃げ場のない子（狩人が狩られる夜の、逃げている子は HP に関係なく）が chance で降参する（1 人 1 回・1 つの階で perFloor 回）。
  //     見逃すと、抱きつかれる（吸われる量 ×drainMul）。堕ち度 fall
  //   nurse（介抱の罠）：果て終わったとき chance で、range マス以内の子が看病に来る（1 つの階で 1 回）。休むたびに 我慢 +mpHeal・堕ち度 fall。maxTurns 休むと、お礼に捕まる
  //   hungry（お腹を空かせた子）：階の始めに chance で 1 人。HP ×hpMul・攻撃しない。隣で askEvery ターンごとにねだる（asks 回まで）。
  //     分けると 経験値（その階の必要経験値の expPct）を渡し、その子は Lv +awakeLevels・強さ ×awakeBoost の狩人になる。堕ち度 fall
  //   promise（約束のお守り）：仲間がいれば、冒険の最初の階でくれる（1 回の冒険で 1 回）。断るたびに 我慢 +resistMp。乗ると砕けて、仲間の穢れ +kegare・堕ち度 fall
  // 身を委ねる（2026-12-08。battle/combatYield.js）：隣の子に E。hesitateSec 秒（実時間）迷って、動かなければ委ねる（拘束・誘惑に乗ったのと同じ代償）。
  //   2 回目からの迷いは againMul 倍の短さ。委ねると 堕ち度 +（fallExtra ＋ perBack × このランで引き返した回数（backCap まで））× fall.selfPts。
  //   引き返すと 我慢 -最大の backMp
  yieldTo: { enabled: true, hesitateSec: 2.4, againMul: 0.8, fallExtra: 0.5, perBack: 0.5, backCap: 4, backMp: 0.03 },
  // ママのミルク（2026-12-08。battle/combatMilk.js）：我慢が最大の mpAt 以下で、range マス以内のママ（data/milkBait.js の MILK_GIVERS）が chance で差し出す
  //   （1 人 cooldown ターンに 1 回・1 つの階で perFloor 回まで）。のむと 我慢 +最大の heal・「ママのにおい」+1（maxScent まで）・堕ち度 fall
  //   においがあって、missRange マス以内にママがいないと、毎ターン 我慢 −最大の missMp × におい。満ちると、ママの隣で収穫（拘束・吸われる量 ×harvestDrainMul）
  //   においは階を移るたびに decayPerFloor 薄れる
  aim: { holdMs: 280, lateClickMs: 160, holdSlopPx: 10, flickPx: 26, padPx: 42, padShowMs: 90, dimAlpha: 0.15, holdCueDelayMs: 70, holdCueR: 18, holdSpeedMul: { short: 0.75, normal: 1, long: 1.6 } },   // 攻撃準備・フリック（2026-12-08。ui/aimMode.js）：長押しの秒・長押しとみなす揺れの幅・なぞったとみなす長さ・攻撃準備で演出を薄くする濃さ・長押しの輪を出し始めるまで（ふつうのクリックでは出ない）・輪の半径・設定「長押しの長さ」の倍率（敵を調べる長押しにも掛かる）
  inspectHold: { holdMs: 420, slopPx: 12, cueDelayMs: 120 },   // 敵の上で右ボタンを長押し：調べる（2026-12-09。app/aiming.js の inspectHoldFrame）：長押しの秒・揺れの幅・輪を出し始めるまで（ふつうの右クリックでは出ない）
  // ヒットストップ（2026-12-13。core/timer.js の hitStop）：主人公の攻撃が当たった瞬間、ゲーム内の時間を止める秒（実時間）
  hitStop: { enabled: true, normal: 0.08, crit: 0.14, kill: 0.16, splash: 0.04, skill: 0.1, skillKill: 0.17, finisher: 0.26, seqGap: 0.12, seqMax: 0.9,   // 2026-12-21：長く（前は normal 0.055・crit 0.11・kill 0.12・skill 0.075）。seqGap：スキルが何人にも当たるとき、1 人ごとの間（秒。seqMax まで）
    byDmg: { min: 0.75, max: 1.5, full: 0.4 } },   // 2026-12-23：相手の最大 HP の何割を削ったかで、長さを ×min〜×max に（full 割で、いちばん長い）。順番に当たる 2 人目からは ×1 まで
  // 歩きの足の出し方（2026-12-26。ui/spriteActor.js の gaitStep）：進んだ距離で足を出す。1 歩は、tiles マス進み、sec 秒たったら終わり（速いときは、1 歩で 2 マス近く進む）。
  //   out：1 歩のうち、足を出した絵を見せる割合（残りは立ち姿）／restSec：止まってから、立ち姿に戻るまでの秒（マスとマスのあいだで、足がそろってしまわないように）／jump：1 コマでこれより遠くへ動いたら、歩きではない（ワープ・階の移動）
  gait: { tiles: 1, sec: 0.2, quick: 0.09 /* 走っている・突進（2026-12-29） */, out: 0.7, restSec: 0.07, jump: 1.6 },
  // 主人公の攻撃の間（2026-12-31。battle/heroBlade.js の swingTimes）：wind 構えてから、腕が出て、刃が走りはじめる秒・hit 当たる秒（のけぞり・数字・当たりの音・ヒットストップ）・shot 矢と光が届く秒・dash 踏み込んでから振るとき、着くころまで遅らせる秒（移動は explore.combatSec）・recoil 叩かれた子が、のけぞりを見せてから、攻撃の姿に替わるまでの秒（ui/recoil.js）
  //   more：間の絵（attack_side_more）があるときの 6 コマ（ui/swingFrames.js）：step 腕が出る何秒前に踏み込むか・follow 当たってから振り抜くまで・back 当たってから腕を戻しはじめるまで
  heroSwing: { wind: 0.07, hit: 0.12, shot: 0.29, dash: 0.09, recoil: 0.12, more: { step: 0.035, follow: 0.1, back: 0.21 } },
  // 当たったときの弾み（2026-12-23。ui/spriteActor.js の hitSquash）：つぶれる割合（×上の倍率）・とどめと会心の足し・戻る速さ・揺れの速さ。横向きは、つぶれず、つぶれる割合 × pushPx だけ、うしろへ押される（2026-12-31）
  hitSquash: { amount: 0.13, pushPx: 30, big: 0.05, splash: 0.6, held: 0.06 /* 捕まっている・果てているあいだに吸われた・叩かれた（2026-12-26） */, heldGap: 1.5 /* そのあいだ、のけぞる絵は、この秒に 1 回まで（ほかは、体が弾むだけ） */, max: 0.24, decay: 9, freq: 24, sec: 0.5,
    popAt: 0.1, popSec: 0.22 },   // 2026-12-22：倒した子は、当たってから popAt 秒あとに、popSec 秒かけて、弾けて消える（ui/dungeonView.js の addFallen）
  // 命中時だけ溜めの呼吸が乗る。スキルは同じ相手を 1 回だけ数え、上限を適用してから補正。
  heroFinisher: { enabled: true, max: 100, gain: { weapon: 6, skill: 4, skillMax: 12, climax: 20 }, range: 3, mul: 4.5, tempt: { range: 5, chance: 0.45, perImprint: 0.1, resistCd: 30, resistBonus: 0.25, startMp: 0.03, maxImprint: 5, fall: 0.5, leakMp: 0.08 } },   // 主人公の必殺（溜め）と、溜めの最中の誘い・刷り込み（2026-12-08。combatHeroFinisher.js）
  heelCond: { enabled: true, maxMarks: 3, mpPerMark: 0.008, calloutEvery: 4, decayFloors: 2 },   // ヒールの足で果てさせられた子の足音（2026-12-08）
  milkGift: { enabled: true, mpAt: 0.4, range: 2, chance: 0.6, cooldown: 8, perFloor: 2, heal: 0.35, fall: 0.5, maxScent: 4, missRange: 6, missMp: 0.006, teaseChance: 0.06, harvestDrainMul: 1.5, decayPerFloor: 1 },
  // 弱そうな子（2026-12-08。battle/combatBait.js）：階の始めに chance で、小さな子（BAIT_GIRLS）が囮になる。名札のレベルは fakeLevel のうそ、HP ×hpMul。
  //   巣（勇者から歩いて nestMin〜nestMax）のまわりに crew 人が隠れる。spotRange で見つかると逃げる。勇者が巣から springRange 以内に来ると正体：
  //   仲間が lungeSteps 歩飛び出し、レベル drainLevels 段ぶんのレベルドレイン。ttl ターン見つからなければ諦める
  bait: { enabled: true, chance: 0.3, fakeLevel: [2, 5], hpMul: 0.45, crew: 2, nestMin: 9, nestMax: 22, spotRange: 7, waitRange: 9, springRange: 3, lungeSteps: 3, drainLevels: 2, ttl: 45 },
  // もみほぐし（2026-12-15。battle/combatKnead.js・data/kneadLines.js）：となりの、手つきのやさしい子が chance で、襲うかわりにもみほぐす（1 人 cooldown ターンに 1 回）。
  //   turns ターンのあいだ、濃くなる量 ×(1 + densityPerStack × 重ね)・我慢に余裕があっても highMpMul まで濃くなる・毎ターン perTurn × 重ね。
  //   はじめに density × 重ね。重ねは maxStacks まで（重ねると、ターンは数え直し）
  //   2026-12-16 強化：2 つの手つき。squeeze（両側からぎゅーっ）は、かかった瞬間に濃さ ×squeezeBurst・毎ターンは ×squeezeTurn。rub（もみもみ）は、毎ターン ×rubTurn
  knead: { chance: 0.28, cooldown: 6, turns: 6, maxStacks: 4, densityPerStack: 0.45, highMpMul: 0.5, density: 14, perTurn: 5, squeezeBurst: 1.7, squeezeTurn: 0.8, rubTurn: 1.35 },
  // 金的（2026-12-15。battle/combatKick.js・data/kickLines.js・ui/kickFx.js）：となりの足技の子が chance で、襲うかわりに構える（1 人 cooldown ターンに 1 回・構えるのは同時に 1 人）。
  //   次のその子の番に、まだとなりなら蹴り上げる：経験値が levels つぶん（踏みこぼしと同じ 1 つぶん）・ウェブのノードが nodes 個、床にこぼれる。
  //   印を見ても同じマスにとどまったら、堕ち度（fallSting の k = stayFall）。構えてから staleTurns ターンたっても蹴れなければ、やめる
  //   2026-12-16：金的は 4 種類（types。data/kickLines.js の KICK_STYLES で子ごとに選ぶ）。levels・nodes・density は 1 回あたり、hits 回（つま先は 3 回ちょんちょん）
  // 必殺ゲージに吸いつく（2026-12-16。battle/combatFinSuck.js）：口の子が、となりにいて必殺ゲージが minGauge 以上なら chance で吸いつく（1 人 cooldown ターンに 1 回・同時にひとり）。
  //   その子の番ごとに 1 回、いまのゲージの rate（最低 minDrain）を吸う。turns 回で離れる。吸った 10 ごとに、その子の girlBoost ×(1 + boostPer)・濃さ +densityPer × 吸った量。
  //   吸われているのに同じマスにとどまったら、堕ち度（stayFall）
  finSuck: { chance: 0.22, cooldown: 9, minGauge: 13, turns: 3, rate: 0.25, minDrain: 7, boostPer: 0.03, densityPer: 0.25, stayFall: 0.15 },
  // 触手（2026-12-17。battle/combatTentacle.js）：reach マス以内から chance で構え（1 人 cooldown ターンに 1 回）、次の番に吸いつく。turns 回吸う。
  //   宝石：1 回 levels 段・ウェブ：次の絶頂で溶けこむノード +1（1 回の吸いつきで webMax・合わせて webCap まで）。どちらも濃さ +density。とどまると堕ち度 stayFall
  tentacle: { chance: 0.24, cooldown: 8, reach: 3, turns: 3, levels: 1, webChance: 0.4, webMax: 2, webCap: 4, density: 8, stayFall: 0.3 },
  //   2026-12-18 強化：こぼれる量・濃さ・確率を上げた。当たったあと ache.steps 歩のあいだ、蹴られた所がじんじんして、歩くたびに濃くなる（ache.density。我慢に余裕があっても）
  kick: { chance: 0.34, cooldown: 6, levels: 6, nodes: 2, stayFall: 0.5, staleTurns: 2, ache: { steps: 6, density: 4, kneeMul: 1.5 },
    types: {
      up: { levels: 6, nodes: 2, density: 20, hits: 1 },     // 蹴り上げ：横から振りこんで、甲で
      knee: { levels: 7, nodes: 2, density: 34, hits: 1 },   // 膝ぐりぐり：膝を押し当てて、ぐりぐり（濃さがたくさん上がる・じんじんも長い）
      toe: { levels: 3, nodes: 0, density: 12, hits: 3, lastNodes: 2 },   // つま先ちょんちょん：3 回（最後に、ノードがふたつ）
      heel: { levels: 5, nodes: 3, density: 26, hits: 1 }    // かかとでぎゅむっ：上から踏みつけて押しつぶす（ウェブがよくこぼれる）
    } },
  // おたま肥大魔法（2026-12-15。battle/combatOtama.js・data/otamaLines.js・ui/otamaFx.js）：魔法を使う子が range マス以内から chance で唱える（1 人 cooldown ターンに 1 回）。
  //   turns ターン、レベルとウェブの玉の半径 ×(1 + swellPerStack × 重ね)。重ねは maxStacks まで（重ねると数え直し）。
  //   金的でこぼれる経験値 +kickLevels × 重ね・重ねが kickNodeAt 以上でノード +1／もみほぐし ×(1 + kneadPerStack × 重ね)／
  //   歩くたびに rubDensity × 重ね だけ濃くなる（我慢に余裕があっても）。talkEvery 歩ごとに、近くの子がひとこと
  otama: { chance: 0.16, cooldown: 12, range: 4, turns: 12, maxStacks: 3, swellPerStack: 0.13, kickLevels: 1, kickNodeAt: 2, kneadPerStack: 0.3, rubDensity: 2.5, talkEvery: 6 },
  // 新しい参考資料のしかけ（2026-12-12。battle/combatRefTricks.js・data/refTricks.js・docs/girls/ref-tricks.md）
  refTricks: {
    // A いやな予感の誘い と 誓いの契約：エリート・召喚の子が HP hpAt を切って、となりにいる（1 人 1 回）
    pact: { hpAt: 0.3, chance: 0.7, finishPct: 0.6, fall: 1.0, orderFall: 0.4, slaveAt: 3, breachWeak: 2, goldPct: 0.15, goldMin: 100, mpPct: 0.35, resistAmt: 6, kneelTurns: 3, envoyTurns: 25 },
    // D おあずけ：鍵をかける子。鍵は maxTurns で切れる。拘束の中で我慢が底についたまま releaseSec 秒で、その子が開ける
    lock: { girls: ['queenSucc', 'prefect', 'collarImp', 'goldEmpress'], chance: 0.25, perFloor: 1, maxTurns: 10, askEvery: 3, releaseSec: 6, densityPerSec: 2,
      openDensity: 30, acceptDensity: 40, acceptDrainMul: 1.5, withdrawPct: 0.08, fall: 0.8, tributeGoldPct: 0.2, tributeGoldMin: 150, tributeLevels: 2, kneelTurns: 3, tributeFall: 0.6 },
    cheer: { everySec: 3 },   // C 二人のささやき（台詞だけ）
    veteran: { at: 5, escapeMul: 1.15, lineChance: 0.25 },   // F 慣れきった子：その種族で at 回果てると
    milkTime: { girls: ['milkMama'], every: 8, turns: 3, mul: 1.5, range: 8 },   // F 搾りの時間
    switch: { at: 6, mpPct: 0.05 },   // F スイッチ：同じ部位で at 回果てると、ずっと
    prey: { kissChance: 0.12, sealTurns: 2, tailChance: 0.15 }   // F キスで技の封印・しっぽでレベル
  },
  huntTricks: {
    surrender: { hpAt: 0.35, chance: 0.4, perFloor: 2, drainMul: 1.4, fall: 0.8 },
    nurse: { chance: 0.35, range: 6, mpHeal: 0.06, fall: 0.25, maxTurns: 5, drainMul: 1.3 },
    hungry: { chance: 0.3, hpMul: 0.5, askEvery: 4, asks: 3, expPct: 0.12, awakeLevels: 8, awakeBoost: 1.35, fall: 0.7 },
    promise: { resistMp: 0.04, kegare: 25, fall: 1.2 }
  },
  // 特別な階（data/floorThemes.js・battle/combatFloor.js）。chanceByFloor：何階目に、どれくらいの確率でなるか。weights：種類の出やすさ
  //   minKinds：「◯◯だけ」の階は、そのステージに、その子が何種類からいれば作るか
  floorThemes: {
    enabled: true,
    chanceByFloor: [0.25, 0.45, 0.5], minKinds: 3,
    weights: { kissRain: 1.2, maidManor: 1, bunnyCasino: 1, comboTrial: 1, edgeCorridor: 1, darkness: 1, attrFloor: 1, bigHall: 1, lureFloor: 1, backCorridor: 1, dojo: 1, teaParty: 1.5, harvestFest: 1.5, duskRoses: 1.5, huntedNight: 1.2 },
    themes: {
      maidManor: { comboMul: 2.5, chiefLevel: 6, chiefHpMul: 1.8, dungeon: { enemiesPerFloor: { min: 5, max: 7, perFloor: 1 }, packSize: { min: 2, max: 3 } } },
      kissRain: { shotEveryMul: 0.85 },   // 投げキッスの雨（2026-11-29）：遠距離攻撃の間隔 ×shotEveryMul
      bunnyCasino: {
        specialTiles: { kind: 'roulette', count: 9 }, rpJackpot: 25, rpSmall: 8, densityMin: 40, densityPct: 0.5, healMp: 0.3,
        outcomes: [{ id: 'jackpot', w: 0.12 }, { id: 'small', w: 0.25 }, { id: 'density', w: 0.2 }, { id: 'heal', w: 0.15 }, { id: 'rush', w: 0.16 }, { id: 'charm', w: 0.12 }]
      },
      comboTrial: { comboMul: 3, codexRp: 15, dungeon: { packSize: { min: 2, max: 2 }, enemiesPerFloor: { min: 4, max: 6, perFloor: 2 } } },
      edgeCorridor: { edgeSecMul: 2, exitEdgeHabit: 1 },
      darkness: { fovRadius: 4, smellBase: 3, smellPerDensity: 0.012, smellMax: 14 },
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
      duskRoses: { turns: 60, minFov: 3, smellBase: 2, smellPerDensity: 0.01, smellMax: 12, roseMul: 2 },
      // 狩人が狩られる夜（2026-12-07。battle/combatHunt.js）：抑制の香 incenseTurns ターン（吸われる量 ×incenseDrain）。逃げる子は fleeRange マス以内なら逃げ、主人公が lureRange マス以内に追ってくると罠のほうへ誘う。
      //   罠（通りすがりの罠）snares 個：踏むと snareTurns ターン動けず、callRange マス以内の子が仕返しに来る。香が切れると、みんな振り返って強くなる（×expireBoost）
      huntedNight: { incenseTurns: 30, incenseDrain: 0.7, fleeRange: 6, lureRange: 4, snares: 6, snareTurns: 4, callRange: 10, expireBoost: 1.2, revealRange: 1 }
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
    // ふたりはさみ（2026-12-20。学園の組。効果 pinch）：はさんでいるターン・1 ターンの濃さ・最後のターンの倍率・はさんでいられる距離（マス）。仮
    pinch: { turns: 4, density: 6, finalMul: 1.5, range: 2 },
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
    webPts: { finish: 3, event: 10 }, webPer: 0.05,
    // 企み（2026-12-07。battle/combatPlot.js・data/comboSchemes.js）。数値は仮
    //   呼び寄せ：主人公を見つけた子が、遠く（callFar マスより先）にいる相方・この階にいない相方を callChance で呼ぶ。callTurns 番呼び続け、そのあいだに叩かれると途切れる。
    //     この階にいない相方は、callSpawnChance で、同じステージの子なら駆けつける（spawnMax 人まで）
    //   相談：組の子が planRange マス以内にそろい、主人公が heroRange マス以内に見えていると、planChance で企みを立てる。planTurns ターンの予告のあと動きだす。
    //     予告のあいだに組の子を breakHits 回叩くと崩れる。企みのあと cooldownTurns は、次の企みを立てない（同じ組は、その階で 1 回だけ）
    //   見せ方：足の子の組は tripChance で転ばせ・屋敷と城の子は stageChance で、お部屋に閉じこめ／踊り場へ追いこみ（data/comboSchemes.js の STAGE_SCHEME）
    //   runTurns：動きだしてから、この番数のうちに決まらなければ、あきらめる。動きだしたら、組の子は 1 番に rushSteps 歩、駆け寄る
    //   2026-12-10：rushSteps 2 → 1。1 番の歩く見た目（0.12 秒）のうちに 2 マス進んで、速すぎて不自然だった
    scheme: {
      callChance: 0.35, callTurns: 2, callFar: 6, callSpawnChance: 0.6, spawnMax: 2,
      planChance: 0.5, planRange: 3, heroRange: 8, planTurns: 3, breakHits: 2, cooldownTurns: 10, runTurns: 6, rushSteps: 1,
      showChance: 0.6, herdChance: 0.6, tripChance: 0.6, stageChance: 0.6,
      deadEnd: { boost: 1.5, freeMax: 1 },                        // 行き止まり：主人公のまわりの空いた床が freeMax 以下で、組の子が隣にいれば。組み合わせ技 ×boost
      trip: { downTurns: 3, drainMul: 1.5, sitterSteps: 2 },       // 転ばせて座る：倒れて downTurns 番動けない。座りに来る子は 1 番に sitterSteps 歩
      cage: { r: 2, hp: 99, turns: 12, drain: 0.05 },              // 3 人のハートの檻：半径 r の輪。誰か 1 人が倒れるまで消えない（turns で消える）。中にいると毎ターン drain
      show: { drainMul: 1.8, leakSec: 2.5, leakRate: 0.04, range: 5 },   // 見せつけ：組の子から range マス以内の冒険者・仲間を狙う。捕まった仲間・冒険者は ×drainMul で吸われる。主人公が捕まっているあいだ、leakSec ごとに主人公の経験値（leakRate）が、仲間を責める子へ流れる
      bell: { turns: 4, drain: 0.04, kegare: 6 },                  // 催眠の鐘：仲間が turns 番、敵に回る（隣で我慢を吸う）。終わると穢れ +kegare
      npcPair: { mul: 1.8 }                                        // 組の二人で同じ冒険者・仲間を吸うと ×mul
    }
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
  }
};
