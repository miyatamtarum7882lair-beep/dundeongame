// File: src/data/balance/girls.js
// balance.js の一部（2026-12-04 に分けた）：女の子ごとのしくみ（girls）。すべての暫定値は B に集まる（data/balance.js が組み立てて凍らせる）
import { STAGE1B_GIRL_CFG } from '../stage1Girls.js';
import { STAGE2_GIRL_CFG } from '../stage2Girls.js';
import { STAGE3_GIRL_CFG } from '../stage3Girls.js';
import { STAGE4_GIRL_CFG } from '../stage4Girls.js';
import { STAGE5_GIRL_CFG } from '../stage5Girls.js';

export const GIRLS = {
  // 敵ごとのスキルツリー（battle/skillTree.js・data/skillTrees.js）。ゲームをまたいで残る
  // 女の子ごとのしくみ（battle/girls/<子のID>.js）。キャラ設計書は docs/girls/<子のID>.md
  girls: {
    ...STAGE1B_GIRL_CFG,   // ステージ 1 の後半の 5 人（data/stage1Girls.js）
    ...STAGE2_GIRL_CFG,    // ステージ 2 の 10 人（data/stage2Girls.js）
    ...STAGE3_GIRL_CFG,    // ステージ 3 の 15 人（data/stage3Girls.js）
    ...STAGE4_GIRL_CFG,    // ステージ 4 の 16 人（data/stage4Girls.js）
    ...STAGE5_GIRL_CFG,    // 最後のステージの 23 人（data/stage5Girls.js）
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
  }
};
