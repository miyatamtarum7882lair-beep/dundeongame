// File: src/data/balance/display.js
// balance.js の一部（2026-12-04 に分けた）：画面表示・演出・敵の強さ・デバッグ。すべての暫定値は B に集まる（data/balance.js が組み立てて凍らせる）

export const DISPLAY = {
  // ---- 画面表示 ----
  // 我慢と限界の管。ふつうと大の間を行き来し、濃さは中身だけで見せる。
  tubeGauge: {
    width: 26, height: 150, largeAt: 0.3, largeW: 1.72, largeH: 1.26,
    resizeSec: 0.4, approachSec: 0.32, returnSec: 0.45, reboundSec: 0.5,
    rim: 5, stroke: 4, gap: 1.5, corner: 10, orbR: 42, ring: 8,
    trailHold: 0.35, trailSec: 0.55, popMerge: 0.5, popLife: 1.25
  },
  floatLog: {
    maxLines: 5,   // 2026-12-09：7 → 5（7 行だと、主人公の足もとまで届いていた。前の行は ☰ の「ログ」で読める）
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
    contact: { press: 1, smother: 1, grind: 1, sandwich: 1.2, suck: 1.2, slam: 1, pop: 0.7, kiss: 0.8, caress: 0.6, sway: 0.5, charge: 0.6, whisper: 0.25, hypno: 0.25,
      squish: 1.1, sit: 1.1, tread: 1, milk: 0.8, lick: 0.9, bounce: 0.9, yusa: 0.8 },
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
  corruptionUi: { x: 16, y: 140, edgeAlpha: 0.14 },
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
  //   callAllies：仲間を呼ぶ（range マス以内の子を maxCall 人まで呼び寄せ、足りなければ spawn 人の援軍）／primp：身じたく（技 ×mul、上限 cap、max 回まで）
  //   flee：逃げる（恥ずかしがりは shyHp、ほかは anyHp を切ると anyChance で。escapeDist 離れたら逃げきって HP を healRate まで回復）
  intentPlus: {
    chargeLine: { whiffStun: 1 },
    pincer: { chance: 0.5, styles: ['pack', 'cling'], pairChance: 0.8, pairDrainMul: 1.35 },   // pairChance・pairDrainMul：挟み撃ちの相方（組・連携の二人）
    cover: { chance: 0.7, allyHp: 0.5, heroDist: 3, styles: ['pack'] },
    // styles が空：いまは、くじでは出ない（2026-12-30。どっしり・術師は水の都の子だけで、待たせる技が決まりに合わないため）。必殺の溜めなどは、いままでどおり
    // 溜めた大技は避けられない（離れるか、崩すしかない）。届く範囲は rangeAdd だけ広がる。頭上に技の名前と届くマス数、床に届く範囲が出る
    chargeUp: { chance: 0.22, styles: [], turns: 2, breakRate: 0.4, powerMul: 5, condMul: 3, rangeAdd: 1, statusTurns: 2 },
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
    fadeSec: 1.2, synthWhileLoading: true, layerGain: 0.9, layerBpm: 76,   // BGM の切り替えのフェード（曲は public/assets/bgm/<explore|bound>.ogg など）。layer*：状況で重ねる音
    aheadSec: 1.1, layerAheadSec: 0.8,   // 2026-12-25：この秒数だけ先まで、音を予約しておく（画面の処理が止まっても、曲が途切れない）
    // 2026-12-28：音の作り置き（core/bgm/noteBank.js）。batchSec：1 回に書き出す秒・keepSec：覚えておく合計の秒・waitSec：はじめの音がそろうのを待つ、いちばん長い秒
    //   resumeSec：この秒数より前に、同じマップの曲が鳴っていたら、その続きから（拘束されるたびに頭から鳴り直さない）・glue：全部の曲をまとめるコンプ
    bank: true, batchSec: 12, keepSec: 560, waitSec: 1.2, resumeSec: 90, glue: { threshold: -22, ratio: 2.2 } },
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
  // 拘束中・絶頂中は、あの子の顔を見せる（2026-12-08）：拘束している子（絶頂中はみんな）の名札を消す。
  //   小さな数字のポップアップ（dropStyles。big のものは残す）も出さない。数はログ・HUD・回想で分かる
  bindQuiet: { enabled: true, hideBinderLabels: true, hideAllInClimax: true, dropStyles: ['exp', 'weakGain', 'mp'] },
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
      attack: { flashSec: 0, durationSec: 0.42, hitAt: 0.125 },   // 当たるのは、攻撃の絵の 2 コマ目（腕が出た所。1 秒 8 コマ）と同時（2026-12-29。前は 0.05 で、構えの絵のうちに当たっていた）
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
      'companionLure',
      'keptAsk',             // 勝っていたのに、負けにいく（2026-12-05。combatTease.js）
      'sellAsk',             // 仲間の居場所を売る（2026-12-05）
      'pledgeAsk',           // 二度と倒せなくなる約束（2026-12-05。combatTease.js）
      'dealAsk',             // 寸止め中の、無茶なおねだり（2026-12-05）
      'surrenderAsk',        // 降参のふり（2026-12-07。combatHunt.js）
      'hungryAsk',           // お腹を空かせた子（2026-12-07）
      'pactAsk', 'pactOrder', 'lockAsk', 'lockTribute',   // 誓いの契約・おあずけの鍵（2026-12-12。combatRefTricks.js）
      'milkAsk',
      'allyCareAsk', 'allyBustAsk', 'allyMassageAsk', 'allyHomeAsk', 'allyTeaAsk', 'allyDareAsk', 'allySparAsk', 'allyReleaseAsk', 'allyLoveAsk', 'allyDateAsk', 'allyLoungeAsk',   // エロ味方の誘い（allyLoungeAsk：セーフティルーム。2026-12-14）（2026-12-10。combatLewdAlly.js）
      'chargeAsk',           // 必殺の溜めの最中の誘い（2026-12-08。combatHeroFinisher.js）             // ママのミルク（2026-12-08。combatMilk.js）
      'fallenRite',          // 献上を見せつけられる（2026-12-05。combatCompanionEvents.js。主のサキュバスが）       // 仲間が捕まった瞬間の誘い（2026-12-03。combatCompanion.js。どの子も）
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
    // 振り払うには、ボタン（1）を押し続ける（2026-12-11）。受け入れたことがある子・負け癖のある子ほど長い。3 秒を過ぎると ×warnMul
    //   途中で離すと、溜めた分が decayPerSec の速さで戻っていく
    resistHold: { baseSec: 0.45, perAccept: 0.12, perWeak: 0.08, maxSec: 1.3, warnMul: 1.35, decayPerSec: 1.2 },
    // 受け入れる側へマウスを乗せているあいだ、制限時間が速く減る（見とれている）
    hoverTimeMul: 1.5,
    memory: { acceptCooldownMul: 0.5, weightPerAccept: 0.5, maxStack: 3, sulkAfter: 3 },
    shrugGraceSec: 0.35,      // 前置きが出た直後のこの秒数は、振り払いに数えない（自分のターンの連打の残り）
    evolveManualAccept: 3,    // 自発的受容の累計で技が進化する回数
    evolveTimeoutAccept: 4,   // 時間切れ受容の累計で技が進化する回数
    // 離れた所からの誘惑を受け入れたとき：技が強く効き、自分から歩み寄ってそのまま拘束される
    rangedAccept: { drainMul: 1.7, condMul: 1.6, bindDrainMul: 1.5, surrender: 0.35, stepSec: 0.22, maxSteps: 10 },
    // 見とれて当たる（投げキッス・セクシーポーズのような、見とれて受けてしまう技で、答えられずに時間が切れた）。その子は続けて使ってきて、3回続けると魅了されて拘束される
    //   2026-12-11：前は「わざと当たる」のボタンだった（不自然なので外した）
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
    //   2026-12-04：見えていないときも鳴らす（farGain 倍の大きさ・farSlow 倍の間）
    stream: { fromSec: 0.55, toSec: 0.2, gain: [0.22, 0.6], farGain: 0.45, farSlow: 1.6 },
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
    goldDefault: 1000,   // デバッグの「所持金を増やす」の、はじめの値
    rpDefault: 100,      // デバッグの「雪辱ポイントを増やす」の、はじめの値
    spatialLog: false,
    bindLog: false
  }
};
