// File: src/data/seTable.js
// synth は audio.js の合成音の名前。assets/se/<ID>.ogg などを置くと、そちらが優先される。
export const SE_TABLE = {
  // 夢見の屋敷・繁華街・東洋の町にいる 4 人の技（core/allySynth.js・data/fourGirls.js）：自撮り・お茶・じゃんけん・足払い・気の流れ・ハート目
  selfieShutter: { synth: 'selfieShutter', gain: 0.9, spatial: true },
  teaPour: { synth: 'teaPour', gain: 0.8, spatial: true },
  dareJanken: { synth: 'dareJanken', gain: 0.8, spatial: true },
  sweepTrip: { synth: 'sweepTrip', gain: 0.9, spatial: true },
  qiFlow: { synth: 'qiFlow', gain: 0.85, spatial: true },
  heartEyeSpell: { synth: 'heartEyeSpell', gain: 0.85, spatial: true },
  // 画面の音（2026-12-11。core/uiSynth.js）：閉じる・タブ・できない・行が出る・数が増える・選んだ・階に着いた・階段・確かめる・開いた
  uiClose: { synth: 'uiClose', gain: 0.7, spatial: false, clear: true },
  uiTab: { synth: 'uiTab', gain: 0.7, spatial: false, clear: true },
  uiHover: { synth: 'uiHover', gain: 0.5, spatial: false, clear: true, maxSame: 2 },   // カードに合わせた（2026-12-27）
  uiDeny: { synth: 'uiDeny', gain: 0.8, spatial: false, clear: true },
  uiRow: { synth: 'uiRow', gain: 0.8, spatial: false, clear: true, maxSame: 3 },
  growTick: { synth: 'growTick', gain: 0.7, spatial: false, clear: true, maxSame: 3 },
  uiGain: { synth: 'uiGain', gain: 0.9, spatial: false, clear: true },
  floorArrive: { synth: 'floorArrive', gain: 0.8, spatial: false },
  stairsFound: { synth: 'stairsFound', gain: 0.8, spatial: false },
  uiArm: { synth: 'uiArm', gain: 0.85, spatial: false, clear: true },
  uiUnlock: { synth: 'uiUnlock', gain: 0.9, spatial: false, clear: true },
  floorTheme: { synth: 'floorTheme', gain: 0.9, spatial: false },
  doorCreak: { synth: 'doorCreak', gain: 0.9, spatial: true },
  watchedShame: { synth: 'watchedShame', gain: 0.9, spatial: false },
  // 主人公のスキル（2026-12-09。core/heroSkillSynth.js。battle/combatSkills.js の heroSkill が hs_<スキルの ID> を鳴らす）
  hs_vault: { synth: 'hs_vault', gain: 0.9, spatial: false },
  hs_backstep: { synth: 'hs_backstep', gain: 0.9, spatial: false },
  hs_sprint: { synth: 'hs_sprint', gain: 0.9, spatial: false },
  hs_swap: { synth: 'hs_swap', gain: 0.9, spatial: false },
  hs_stealth: { synth: 'hs_stealth', gain: 0.9, spatial: false },
  hs_blink: { synth: 'hs_blink', gain: 0.9, spatial: false },
  hs_heal: { synth: 'hs_heal', gain: 0.9, spatial: false },
  hs_coolSplash: { synth: 'hs_coolSplash', gain: 0.9, spatial: false },
  hs_mikiri: { synth: 'hs_mikiri', gain: 0.9, spatial: false },
  hs_steadfast: { synth: 'hs_steadfast', gain: 0.9, spatial: false },
  hs_barrier: { synth: 'hs_barrier', gain: 0.9, spatial: false },
  hs_flash: { synth: 'hs_flash', gain: 0.9, spatial: false },
  hs_seal: { synth: 'hs_seal', gain: 0.9, spatial: false },
  hs_thunder: { synth: 'hs_thunder', gain: 0.9, spatial: false },
  hs_seiken: { synth: 'hs_seiken', gain: 0.9, spatial: false },
  hs_hakkei: { synth: 'hs_hakkei', gain: 0.9, spatial: false },
  hs_levelUp: { synth: 'hs_levelUp', gain: 0.9, spatial: false },   // 武器技のレベルが上がった
  // 深呼吸（battle/combatBreath.js）：ふつう・限界（整わない）・香りの中・拘束中
  breathCalm: { synth: 'breathCalm', gain: 1.0, spatial: false },
  breathFail: { synth: 'breathFail', gain: 1.0, spatial: false },
  breathScent: { synth: 'breathScent', gain: 1.0, spatial: false },
  breathBound: { synth: 'breathBound', gain: 1.0, spatial: false },
  // イベント（battle/combatEvents.js）
  awakenUnlock: { synth: 'awakenUnlock', gain: 1.1, spatial: false },
  webNode: { synth: 'webNode', gain: 1.0, spatial: false },               // スキルウェブ：ノードが開いた（戦闘・拠点の祭壇）
  webBridge: { synth: 'webBridge', gain: 1.0, spatial: false },           // スキルウェブ：ブリッジが開いた
  webCore: { synth: 'webCore', gain: 1.1, spatial: false },               // スキルウェブ：中央が開いた（魔性）
  webStep: { synth: 'webStep', gain: 0.9, spatial: false },               // スキルウェブ：1 つ進んだ（小さな知らせ・冒険の終わり。params.step で一段ずつ上がる）
  webRecap: { synth: 'webRecap', gain: 1.0, spatial: false },             // 冒険の終わりの全体図：進んだ分を数え終えた
  enemyLvMilestone: { synth: 'enemyLvMilestone', gain: 0.9, spatial: true },
  npcSuck: { synth: 'npcSuck', gain: 0.9, spatial: true },     // 冒険者が吸われている（リアルタイムに、ちゅう……）
  npcGulp: { synth: 'npcGulp', gain: 1.1, spatial: true },     // 冒険者から、まとめて吸い込まれた（ごくっ）
  strikeCharge: { synth: 'strikeCharge', gain: 0.9, spatial: false },   // チャームポイントで直接：溜め
  muwa: { synth: 'muwa', gain: 1.0, spatial: false },
  stageClear: { synth: 'stageClear', gain: 1.0, spatial: false },
  countHeart: { synth: 'countHeart', gain: 1.0, spatial: false },   // 数える（どくん、どくん）
  powerShift: { synth: 'powerShift', gain: 1.0, spatial: false },   // 主人公の力が、女の子に移る
  powerUse: { synth: 'powerUse', gain: 0.9, spatial: true },        // 移った力を使った
  spillDrop: { synth: 'spillDrop', gain: 1.0, spatial: false },     // 踏みこぼし：経験値が床に落ちる
  spillPick: { synth: 'spillPick', gain: 0.9, spatial: true },      // こぼれを拾われた
  spillGulp: { synth: 'spillGulp', gain: 1.0, spatial: false },     // 拾ったこぼれを、女の子が飲み込む：ゴクッ（大きさで大きく。主人公に聞かせる）
  spillSkill: { synth: 'spillSkill', gain: 1.1, spatial: false },   // こぼれたスキル（強調）
  spillNode: { synth: 'spillNode', gain: 1.1, spatial: false },     // こぼれたノード（もっと重く）
  spillRegain: { synth: 'spillRegain', gain: 1.0, spatial: false }, // 主人公が拾い戻した            // ステージクリア（ui/stageClearView.js）
  expLeak: { synth: 'expLeak', gain: 0.9, spatial: false },                // 経験値が漏れ出る：くちゅくちゅ、ぴゅっぴゅ（敵の技で経験値を吸われるたび）
  masteredSkill: { synth: 'masteredSkill', gain: 1.0, spatial: false },     // 実習で、ものにした技の始まり
  beamCharge: { synth: 'beamCharge', gain: 0.9 },                           // セクシービーム：胸元に光が集まる
  sexyBeam: { synth: 'sexyBeam', gain: 1.0 },                               // セクシービーム：撃つ（params.near で太く）
  zeroBeamCharge: { synth: 'zeroBeamCharge', gain: 1.0, spatial: false },   // ゼロ距離：ためる
  zeroBeam: { synth: 'zeroBeam', gain: 1.1, spatial: false },               // ゼロ距離：弾ける                    // チャームポイントで直接：むわっ   // 女の子のレベルが 100 の区切りを越えた
  eventProgress: { synth: 'eventProgress', gain: 0.8, spatial: false },
  // 看板の攻め（battle/combatSignature.js）
  sigMark: { synth: 'sigMark', gain: 0.8, spatial: true },
  sigStrike: { synth: 'sigStrike', gain: 0.9, spatial: true },
  sigSlide: { synth: 'sigSlide', gain: 0.75, spatial: true },
  sigDark: { synth: 'sigDark', gain: 0.9, spatial: false },
  sigDeclare: { synth: 'sigDeclare', gain: 1.0, spatial: false },
  sigTick: { synth: 'sigTick', gain: 0.8, spatial: false },
  edgeAgain: { synth: 'edgeAgain', gain: 0.95, spatial: false },   // もう一度、寸止め（2026-12-22。battle/combatScent.js の edgeAgain）
  sigDeclareFire: { synth: 'sigDeclareFire', gain: 1.1, spatial: false },
  sigAwake: { synth: 'sigAwake', gain: 0.8, spatial: false },
  // 演出の強化（enemySynth.js）。大量に吸われる・重い衝撃・吸い上げのうねり
  megaDrain: { synth: 'megaDrain', gain: 1.1, spatial: false },
  drainGulp: { synth: 'drainGulp', gain: 0.95, spatial: false },
  // 絶頂のドレイン 1 回ごと（2026-12-04。battle/combatClimaxDrain.js）：部位ごとの当たり → 吸い出される流れ → 飲みこむ
  climaxDrainSuck: { synth: 'climaxDrainSuck', gain: 1.8, spatial: true },
  climaxDrainSmother: { synth: 'climaxDrainSmother', gain: 1.6, spatial: true },
  climaxDrainPound: { synth: 'climaxDrainPound', gain: 0.65, spatial: true },
  climaxDrainGrind: { synth: 'climaxDrainGrind', gain: 1.9, spatial: true },
  climaxDrainMilk: { synth: 'climaxDrainMilk', gain: 2.4, spatial: true },
  impactBoom: { synth: 'impactBoom', gain: 0.85, spatial: true },
  suctionSwell: { synth: 'suctionSwell', gain: 1.19, spatial: true },
  sparkleFall: { synth: 'sparkleFall', gain: 0.7, spatial: false },
  heartBurst: { synth: 'heartBurst', gain: 0.7, spatial: true },
  descendSweep: { synth: 'descendSweep', gain: 1.12, spatial: false },
  kissDrain: { synth: 'kiss', gain: 0.9, spatial: true },
  kissAir: { synth: 'kiss', gain: 0.85, spatial: true },
  bustRub: { synth: 'rub', gain: 0.9, spatial: true },
  hipStroke: { synth: 'stroke', gain: 1.98, spatial: true },
  footPress: { synth: 'press', gain: 0.9, spatial: true },
  breath: { synth: 'breath', gain: 1, spatial: true },
  companionMoan: { synth: 'companionMoan', gain: 0.95, spatial: true },   // 仲間が捕まって吸われている：息と小さな声（2026-12-03。visceralSynth）
  npcTurnTick: { synth: 'npcTurnTick', gain: 0.8, spatial: false },   // NPC が捕まっているあいだの鼓動（2026-12-04。ui/npcTurnBanner.js）
  npcYourTurn: { synth: 'npcYourTurn', gain: 0.8, spatial: false },   // あなたの番が戻ってきた（NPC が捕まっているあいだ）
  npcRiteBell: { synth: 'npcRiteBell', gain: 0.9, spatial: true },    // 捧げの儀式の鐘（battle/combatNpcRite.js）
  npcRiteOffer: { synth: 'npcRiteOffer', gain: 1.0, spatial: true },  // 捧げられた
  debuffDown: { synth: 'down', gain: 0.9, spatial: false },
  enemyGrow: { synth: 'grow', gain: 0.8, spatial: false },
  learn: { synth: 'learn', gain: 0.8, spatial: false },
  flashback: { synth: 'flashbackHit', gain: 0.52, spatial: false },   // 2026-12-31：0.9 → 0.52。ふつうの吸い取りより 8 dB も大きく、いちばん目立っていた
  tick: { synth: 'tick', gain: 0.6, spatial: false },
  slash: { synth: 'slash', gain: 0.8, spatial: true },
  bowShot: { synth: 'bowShot', gain: 0.8, spatial: true },     // 弓：弦が鳴って、矢が風を切る
  staffShot: { synth: 'staffShot', gain: 0.8, spatial: true }, // 杖：きらめく魔力の弾が弾ける
  cursed: { synth: 'cursed', gain: 0.9 },                       // 呪われていた：甘く沈む和音
  floorWarn: { synth: 'floorWarn', gain: 0.9 },                 // 長居の警告：遠くで鳴る、甘い鐘
  thud: { synth: 'thud', gain: 0.9, spatial: true },
  // 主人公の攻撃（2026-12-08）：振る音（空振りでも）・当たった手応え・会心・かわされた・胸で止められた
  swingSword: { synth: 'swingSword', gain: 0.8, spatial: true, maxSame: 2 },
  swingSpear: { synth: 'swingSpear', gain: 0.8, spatial: true, maxSame: 2 },
  swingFist: { synth: 'swingFist', gain: 0.8, spatial: true, maxSame: 2 },
  bowLoose: { synth: 'bowLoose', gain: 0.8, spatial: true, maxSame: 2 },
  staffFizzle: { synth: 'staffFizzle', gain: 0.8, spatial: true, maxSame: 2 },
  hitCut: { synth: 'hitCut', gain: 0.8, spatial: true, maxSame: 3 },
  critHit: { synth: 'critHit', gain: 0.9, spatial: true, maxSame: 2 },
  dodgeFlit: { synth: 'dodgeFlit', gain: 0.85, spatial: true, maxSame: 2 },
  pressBounce: { synth: 'pressBounce', gain: 0.85, spatial: true, maxSame: 2 },
  // 2026-12-21：手応え・封印・攻撃の向きのます目・画面の切り替わり（core/heroAttackSynth.js）
  hitBody: { synth: 'hitBody', gain: 0.8, spatial: true, maxSame: 3 },
  killBlow: { synth: 'killBlow', gain: 0.9, spatial: true, maxSame: 2 },
  hitChain: { synth: 'hitChain', gain: 0.8, spatial: true, maxSame: 4 },
  sealSlam: { synth: 'sealSlam', gain: 1.0, spatial: false },
  sealDeny: { synth: 'sealDeny', gain: 0.9, spatial: false },
  sealBreak: { synth: 'sealBreak', gain: 0.9, spatial: false },
  padTick: { synth: 'padTick', gain: 0.6, spatial: false, maxSame: 2 },
  padCancel: { synth: 'padCancel', gain: 0.7, spatial: false },
  irisOpen: { synth: 'irisOpen', gain: 0.8, spatial: false },
  warning: { synth: 'warning', gain: 0.65, spatial: true },
  skillFlash: { synth: 'skillFlash', gain: 0.6, spatial: true },
  bind: { synth: 'bind', gain: 0.8, spatial: true },
  bindLock: { synth: 'bindLock', gain: 0.95, spatial: true },   // 拘束が始まった：ガチャ（2026-12-13。core/uiSynth.js）
  unite: { synth: 'unite', gain: 0.8, spatial: true },
  vacuumKiss: { synth: 'vacuumKiss', gain: 0.9, spatial: true },
  levelDrainKiss: { synth: 'levelDrainKiss', gain: 0.9, spatial: true },
  deepDrainKiss: { synth: 'deepDrainKiss', gain: 0.9, spatial: true },
  pafuDrain: { synth: 'pafuDrain', gain: 0.9, spatial: true },
  drainPulse: { synth: 'drainPulse', gain: 0.8, spatial: true },
  lowMpHeartbeat: { synth: 'lowMpHeartbeat', gain: 0.8, spatial: false },
  noticeSting: { synth: 'noticeSting', gain: 0.85, spatial: true },
  heroFlinch: { synth: 'heroFlinch', gain: 0.8, spatial: false },
  carryLift: { synth: 'carryLift', gain: 0.8, spatial: false },     // 抱え上げられる（2026-11-30）
  bellAttach: { synth: 'bellAttach', gain: 0.8, spatial: false },   // 鈴をつけられた
  heroBell: { synth: 'heroBell', gain: 0.7, spatial: false },       // 歩くたびの鈴
  mimicCall: { synth: 'mimicCall', gain: 1.53, spatial: false },     // 声真似
  surroundSting: { synth: 'surroundSting', gain: 0.85, spatial: false },   // 包囲された
  chargeRise: { synth: 'chargeRise', gain: 0.9, spatial: true },   // 溜め（2026-11-30）：上がっていく音
  limitEnter: { synth: 'limitEnter', gain: 1.0, spatial: false },   // 限界に入った（2026-12-01）
  begPlead: { synth: 'begPlead', gain: 0.9, spatial: false },
  sealLock: { synth: 'sealLock', gain: 1.0, spatial: false },   // 封印（2026-12-01）：鎖が巻きつき、錠が下りる
  barrierRise: { synth: 'barrierRise', gain: 1.52 },   // 結界（2026-12-01）：光の壁が立ちのぼる   // おねだり（2026-12-01）   // 溜め（2026-11-30）：上がっていく音
  senseLink: { synth: 'senseLink', gain: 0.85, spatial: false },   // 感覚共有：つながった（2026-11-30）
  senseBreak: { synth: 'senseBreak', gain: 0.7, spatial: false },   // 感覚共有：ほどけた
  inspectScan: { synth: 'inspectScan', gain: 0.8, spatial: false },   // 身体検査（2026-11-30）
  afterglowCalm: { synth: 'afterglowCalm', gain: 0.8, spatial: false, reverb: 0.3 },   // 余韻に入った（2026-11-30）   // まき散らされて、びくっ（2026-11-29）
  spillSplat: { synth: 'spillSplat', gain: 0.9, spatial: true },    // 雫が床に落ちた（落ちたマスから）
  spillChain: { synth: 'spillChain', gain: 0.85, spatial: false },  // こぼれ連鎖が伸びた
  collectStir: { synth: 'collectStir', gain: 0.8, spatial: false }, // みんなが、こぼれへ寄っていく   // 見つかった（2026-11-29。combatThreat.noticeCheck）
  bindRelease: { synth: 'bindRelease', gain: 0.8, spatial: false },
  climaxStart: { synth: 'climaxStart', gain: 1.0, spatial: true },
  climaxPulse: { synth: 'climaxPulse', gain: 0.9, spatial: true },
  climaxExtend: { synth: 'climaxExtend', gain: 1.0, spatial: false },
  priestCast: { synth: 'priestCast', gain: 0.8, spatial: true },
  buffGain: { synth: 'buffGain', gain: 0.7, spatial: false },
  skillBuff: { synth: 'skillBuff', gain: 0.9, spatial: false },   // スキルを得る・選ぶ（バフがかかったような音）
  autoGuard: { synth: 'autoGuard', gain: 0.9, spatial: true },
  // ---- 敵の固有技・状態異常・選択肢（enemySynth.js）----
  heartPop: { synth: 'heartPop', gain: 1.12, spatial: true },
  missWhoosh: { synth: 'missWhoosh', gain: 0.8, spatial: true },
  kissDrift: { synth: 'kissDrift', gain: 0.9, spatial: true },   // 投げキッスが近づいてくる合図（2026-12-25。battle/blownKiss.js）
  skillEvolve: { synth: 'skillEvolve', gain: 0.9, spatial: false },
  ultimateCharge: { synth: 'ultimateCharge', gain: 1.0, spatial: true },
  ultimateBoom: { synth: 'ultimateBoom', gain: 1.0, spatial: false },
  choiceAppear: { synth: 'choiceAppear', gain: 0.8, spatial: false },
  choiceWarning: { synth: 'choiceWarning', gain: 0.8, spatial: false },
  temptAccept: { synth: 'temptAccept', gain: 0.8, spatial: false },
  conditionWarn: { synth: 'conditionWarn', gain: 0.8, spatial: false },
  conditionOnset: { synth: 'conditionOnset', gain: 0.9, spatial: false },
  conditionDanger: { synth: 'conditionDanger', gain: 0.9, spatial: false },
  conditionPermanent: { synth: 'conditionPermanent', gain: 1, spatial: false },
  conditionRecover: { synth: 'conditionRecover', gain: 0.8, spatial: false },
  // ---- 前半9体 ----
  thiefSwipe: { synth: 'thiefSwipe', gain: 0.9, spatial: true },
  heartSteal: { synth: 'heartSteal', gain: 0.9, spatial: true },
  peekWink: { synth: 'peekWink', gain: 0.9, spatial: true },
  mikuPlease: { synth: 'mikuPlease', gain: 0.9, spatial: true },
  shyPlea: { synth: 'shyPlea', gain: 1.44, spatial: true },
  tasteLick: { synth: 'tasteLick', gain: 0.9, spatial: true },
  holyChime: { synth: 'holyChime', gain: 0.9, spatial: true },
  harpLullaby: { synth: 'harpLullaby', gain: 0.9, spatial: true },
  angelGaze: { synth: 'angelGaze', gain: 0.9, spatial: true },
  featherHug: { synth: 'featherHug', gain: 0.9, spatial: true },
  pafuBounce: { synth: 'pafuBounce', gain: 1.53, spatial: true },
  squeezeHug: { synth: 'squeezeHug', gain: 0.9, spatial: true },
  gazeLock: { synth: 'gazeLock', gain: 1.53, spatial: true },
  muchiPress: { synth: 'muchiPress', gain: 0.9, spatial: true },
  demonSteal: { synth: 'demonSteal', gain: 1.0 },     // 必殺技で、何かを吸い取られる
  demonAbsorb: { synth: 'demonAbsorb', gain: 0.9 },   // 吸い取った力を、自分のものにする
  thighSquish: { synth: 'thighSquish', gain: 0.9, spatial: true },
  pamperPat: { synth: 'pamperPat', gain: 2.52, spatial: true },
  countBell: { synth: 'countBell', gain: 0.9, spatial: true },
  repentToll: { synth: 'repentToll', gain: 0.9, spatial: true },
  featherConfess: { synth: 'featherConfess', gain: 1.44, spatial: true },
  musicBox: { synth: 'musicBox', gain: 0.9, spatial: true },
  dreamFloat: { synth: 'dreamFloat', gain: 1.35, spatial: true },
  markLock: { synth: 'markLock', gain: 0.9, spatial: true },
  hunterKiss: { synth: 'hunterKiss', gain: 1.71, spatial: true },
  homingHeart: { synth: 'homingHeart', gain: 1.89, spatial: true },
  // ---- 後半9体 ----
  ladyCurtsy: { synth: 'ladyCurtsy', gain: 0.9, spatial: true },
  ladyStepSe: { synth: 'ladyStepSe', gain: 0.9, spatial: true },
  legWrap: { synth: 'legWrap', gain: 0.9, spatial: true },
  pamperHum: { synth: 'pamperHum', gain: 0.9, spatial: true },
  rocketCharge: { synth: 'rocketCharge', gain: 0.9, spatial: true },
  rocketImpact: { synth: 'rocketImpact', gain: 0.9, spatial: true },
  dokkan: { synth: 'dokkan', gain: 0.9, spatial: true },
  maidBell: { synth: 'maidBell', gain: 0.9, spatial: true },
  manaDrip: { synth: 'manaDrip', gain: 0.9, spatial: true },
  collectStomp: { synth: 'collectStomp', gain: 0.9, spatial: true },
  wallPress: { synth: 'wallPress', gain: 0.9, spatial: true },
  heartStampSe: { synth: 'heartStampSe', gain: 0.9, spatial: true },
  whisperPosho: { synth: 'whisperPosho', gain: 0.9, spatial: true },
  insultGiggle: { synth: 'insultGiggle', gain: 0.9, spatial: true },
  handDrain: { synth: 'handDrain', gain: 1.22, spatial: true },
  chinaGong: { synth: 'chinaGong', gain: 0.9, spatial: true },
  punishSlap: { synth: 'punishSlap', gain: 0.9, spatial: true },
  kickWindup: { synth: 'kickWindup', gain: 0.9, spatial: false },   // 金的の構え（2026-12-15）
  kickUp: { synth: 'kickUp', gain: 0.95, spatial: false },   // 金的
  otamaCast: { synth: 'otamaCast', gain: 0.9, spatial: false },   // おたま肥大の魔法（2026-12-15）
  otamaSwell: { synth: 'otamaSwell', gain: 0.9, spatial: false },
  otamaRub: { synth: 'otamaRub', gain: 0.8, spatial: false },
  // 東洋の町の子（2026-12-15）：札が破れる・注射・押し子・ネイルのカリカリ・指わっか
  tentacleGupo: { synth: 'tentacleGupo', gain: 1.0, spatial: false, maxSame: 2 },   // 触手で吸う：ぐぽっ（2026-12-17）
  tentacleOut: { synth: 'tentacleOut', gain: 0.9, spatial: false, maxSame: 1 },     // 触手が、魔法陣から出てくる
  girlAppear: { synth: 'girlAppear', gain: 1.0, spatial: true, maxSame: 2 },   // 女の子が、いきなり現れた（分身・召喚。2026-12-17）
  cloneSplit: { synth: 'cloneSplit', gain: 0.95, spatial: true, maxSame: 2 },   // 分身の術：姿がぶれて、分かれていく（2026-12-17）
  // 直接は攻めない技（2026-12-29。core/synth/indirect.js・battle/combatIndirect.js）：分身がそろう・入れ替わる・蜜室の前ぶれ・蜜室が開く・仕掛けを作る・床に落ちる・構える・祝福
  cloneChorus: { synth: 'cloneChorus', gain: 0.9, spatial: true, maxSame: 2 },
  swapSpin: { synth: 'swapSpin', gain: 0.95, spatial: true, maxSame: 2 },
  domainSwell: { synth: 'domainSwell', gain: 1, spatial: true, maxSame: 1 },
  domainBloom: { synth: 'domainBloom', gain: 1, spatial: true, maxSame: 2 },
  domainShift: { synth: 'domainShift', gain: 1, spatial: true, maxSame: 2 },   // 女の子の蜜室（9×9。2026-12-30。core/synth/domain.js）：床と壁が入れかわる・もとに戻る。params.mat：材質（data/domainStages.js）。奪い合いでは、二人ぶん重なる
  domainFold: { synth: 'domainFold', gain: 1, spatial: true, maxSame: 1 },
  diceSet: { synth: 'diceSet', gain: 1, spatial: true, maxSame: 1 },   // 賽の目が決まる（賭場の蜜室）
  placeGather: { synth: 'placeGather', gain: 0.9, spatial: true, maxSame: 2 },
  placeDrop: { synth: 'placeDrop', gain: 0.9, spatial: true, maxSame: 3 },
  stanceHush: { synth: 'stanceHush', gain: 0.9, spatial: true, maxSame: 2 },
  blessFall: { synth: 'blessFall', gain: 0.9, spatial: true, maxSame: 2 },
  chainTug: { synth: 'chainTug', gain: 0.9, spatial: true, maxSame: 2 },       // 鎖・リードを、くいっと引く（2026-12-17）
  whipLash: { synth: 'whipLash', gain: 0.9, spatial: true, maxSame: 2 },       // 鞭が、床で、ぴしっ（2026-12-17）
  sealTear: { synth: 'sealTear', gain: 0.9, spatial: false },
  needlePrick: { synth: 'needlePrick', gain: 0.9, spatial: false },
  plungerPush: { synth: 'plungerPush', gain: 0.85, spatial: false },
  nailScratch: { synth: 'nailScratch', gain: 0.9, spatial: false },
  ringStroke: { synth: 'ringStroke', gain: 0.85, spatial: false },
  // 耐性・攻撃力・必殺ゲージを、口・しっぽでちゅうちゅう吸う（2026-12-16。バキューム感を強く）
  statVacuum: { synth: 'statVacuum', gain: 1.0, spatial: false },
  statVacuumGulp: { synth: 'statVacuumGulp', gain: 1.0, spatial: false },
  webMelt: { synth: 'webMelt', gain: 0.9, spatial: false },   // ウェブのノードが、濃さにとろける（2026-12-16）
  sakuraWind: { synth: 'sakuraWind', gain: 0.9, spatial: true },
  petalStorm: { synth: 'petalStorm', gain: 0.9, spatial: true },
  trapSet: { synth: 'trapSet', gain: 0.9, spatial: true },
  trapSpring: { synth: 'trapSpring', gain: 0.9, spatial: true },
  fakeSob: { synth: 'fakeSob', gain: 0.9, spatial: true },
  temptPrelude: { synth: 'temptPrelude', gain: 0.9, spatial: true },
  debuffDeepen: { synth: 'debuffDeepen', gain: 1.0, spatial: false },
  bindJoin: { synth: 'bindJoin', gain: 0.95, spatial: true },
  formationOn: { synth: 'formationOn', gain: 0.9, spatial: false },
  pairStart: { synth: 'pairStart', gain: 0.9, spatial: true },
  pairRub: { synth: 'pairRub', gain: 0.8, spatial: true },
  pairStage: { synth: 'pairStage', gain: 0.9, spatial: true },
  pairComplete: { synth: 'pairComplete', gain: 1.0, spatial: false },
  uniteStrike: { synth: 'uniteStrike', gain: 1.0, spatial: true },
  coinTribute: { synth: 'coinTribute', gain: 0.9, spatial: true },
  maidChorus: { synth: 'maidChorus', gain: 0.9, spatial: true },
  yandereWhisper: { synth: 'yandereWhisper', gain: 1.0, spatial: true },
  lockClick: { synth: 'lockClick', gain: 0.9, spatial: true },
  teacupClink: { synth: 'teacupClink', gain: 0.8, spatial: true },
  jiangshiHop: { synth: 'jiangshiHop', gain: 0.9, spatial: true },
  talismanSlap: { synth: 'talismanSlap', gain: 0.9, spatial: true },
  sulkySigh: { synth: 'sulkySigh', gain: 0.9, spatial: true },
  coldTick: { synth: 'coldTick', gain: 0.9, spatial: true },
  zeroDrop: { synth: 'zeroDrop', gain: 1.0, spatial: false },
  catPurr: { synth: 'catPurr', gain: 1.0, spatial: true },
  catBreath: { synth: 'catBreath', gain: 1.26, spatial: true },
  royalBell: { synth: 'royalBell', gain: 0.9, spatial: true },
  idolSparkle: { synth: 'idolSparkle', gain: 0.9, spatial: true },
  heartBeam: { synth: 'heartBeam', gain: 1.0, spatial: true },
  succubusSuck: { synth: 'succubusSuck', gain: 1.0, spatial: true },
  gearMelt: { synth: 'gearMelt', gain: 0.9, spatial: true },
  itemUse: { synth: 'itemUse', gain: 0.9, spatial: false },
  expSquish: { synth: 'expSquish', gain: 0.9, spatial: false },
  // 録音したキスの音（assets/se/kissSample.mp3・vacuumSample.mp3）。無いときは合成音
  kissSample: { synth: 'kiss', gain: 2.2, spatial: true, clear: true },
  vacuumSample: { synth: 'vacuumKiss', gain: 2.0, spatial: true, clear: true },
  // 重ねて鳴らすキスの素材（2026-11-28。assets/se/kissLayer01〜13.wav・lipSmack.wav。出典は assets/CREDITS.md）。
  //   kissLayer：これらを少しずつずらして重ねる（ui/gameAudio.js の playKissLayer。耳拘束のキス・一部の口の技）
  kissLayer01: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer02: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer03: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer04: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer05: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer06: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer07: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer08: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer09: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer10: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer11: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer12: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  kissLayer13: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  lipSmack: { synth: 'kiss', gain: 0.9, spatial: true, clear: true },
  kissLayer: { synth: 'kiss', gain: 1.0, spatial: true, clear: true },
  bindSuck: { synth: 'bindSuck', gain: 1.62, spatial: true, clear: true },
  bindBuzz: { synth: 'bindBuzz', gain: 1.13, spatial: true },
  bindHeavy: { synth: 'bindHeavy', gain: 1.0, spatial: true },
  fallSting: { synth: 'fallSting', gain: 1.0, spatial: false },
  backAttack: { synth: 'backAttack', gain: 1.0, spatial: true },
  pouchRummage: { synth: 'pouchRummage', gain: 0.9, spatial: true },
  snatchUse: { synth: 'snatchUse', gain: 0.9, spatial: true },
  shopBell: { synth: 'shopBell', gain: 0.9, spatial: false },
  footstep: { synth: 'footstep', gain: 0.5, spatial: false },
  heelStep: { synth: 'heelStep', gain: 0.6, spatial: true },
  // 絶頂の音。public/assets/se/climaxBurst.wav（M_dangeon 直下の wav をコピー）を使う。無ければ合成音
  climaxBurst: { synth: 'climaxStart', gain: 1.0, spatial: false },
  // 絶頂中にレベルが下がったとき（射精音）。climaxBurst と同じ wav（射精音1.wav）を使う
  climaxLevelDown: { file: 'climaxBurst', synth: 'climaxStart', gain: 1.0, spatial: false },
  expDrained: { synth: 'expDrained', gain: 0.83, spatial: false },   // 2026-12-15：作り直して厚くなった分、0.8 → 0.55
  levelDown: { synth: 'levelDown', gain: 1.0, spatial: false, maxSame: 2 },
  glyphHum: { synth: 'glyphHum', gain: 0.7, spatial: true },
  kittenTouch: { synth: 'kittenTouch', gain: 0.85, spatial: true },
  kittenTease: { synth: 'kittenTease', gain: 0.85, spatial: true },
  kittenBlowKiss: { synth: 'kittenBlowKiss', gain: 0.9, spatial: true },
  kittenDare: { synth: 'kittenDare', gain: 0.9, spatial: true },
  kittenKissHold: { synth: 'kittenKissHold', gain: 0.9, spatial: true },
  temptSuck: { synth: 'temptSuck', gain: 0.8, spatial: true },
  ribbonTouch: { synth: 'ribbonTouch', gain: 0.85, spatial: true },
  peachBreath: { synth: 'peachBreath', gain: 0.9, spatial: true },
  sweetWhisper: { synth: 'sweetWhisper', gain: 1.53, spatial: true },
  closeBreath: { synth: 'closeBreath', gain: 0.9, spatial: true },
  peachBreathHold: { synth: 'peachBreathHold', gain: 0.9, spatial: true },
  supremePeachBreath: { synth: 'supremePeachBreath', gain: 0.95, spatial: true },
  bubblePop: { synth: 'bubblePop', gain: 0.6, spatial: true },
  foxStep: { synth: 'foxStep', gain: 0.85, spatial: true },
  foxHipAttack: { synth: 'foxHipAttack', gain: 0.95, spatial: true },
  foxPushStrain: { synth: 'foxPushStrain', gain: 0.9, spatial: true },
  contestWin: { synth: 'contestWin', gain: 0.85, spatial: false },
  contestLose: { synth: 'contestLose', gain: 0.85, spatial: false },
  tailFeint: { synth: 'tailFeint', gain: 0.85, spatial: true },
  foxBackRub: { synth: 'foxBackRub', gain: 0.9, spatial: true },
  hipBounce: { synth: 'hipBounce', gain: 0.85, spatial: true },
  charmPose: { synth: 'charmPose', gain: 1.89, spatial: true },   // 見せる技（ポーズ・魅了）：部位ごとの音（params.attr）（2026-12-01）
  rub: { synth: 'rub', gain: 0.85, spatial: true },   // こする（拘束の拍）（2026-12-01）
  stroke: { synth: 'stroke', gain: 1.52, spatial: true },   // なでる（拘束の拍）（2026-12-01）
  chupo: { synth: 'chupoSuck', gain: 0.85, spatial: true },   // ちゅぽっ（お茶うけ）（2026-12-01）
  flashbackHit: { synth: 'flashbackHit', gain: 0.9, spatial: false },   // 自分から触れてしまった（2026-12-01）
  bodyGrow: { synth: 'bodyGrow', gain: 0.85, spatial: true },   // 胸・お尻が育った（2026-12-01）
  bodyStrain: { synth: 'bodyStrain', gain: 0.9, spatial: true },   // はち切れそう（予告）（2026-12-01）
  buttonPop: { synth: 'buttonPop', gain: 1, spatial: true },   // はち切れた（2026-12-01）
  bodyUnder: { synth: 'bodyUnder', gain: 1, spatial: false },   // 下敷き（2026-12-01）
  bodyStruggle: { synth: 'bodyStruggle', gain: 0.7, spatial: false },   // 下敷きで、もがく（2026-12-01）
  bodyEscape: { synth: 'bodyEscape', gain: 0.85, spatial: false },   // 下敷きから抜けた（2026-12-01）
  jiggleSway: { synth: 'jiggleSway', gain: 0.6, spatial: true },   // 揺れの波紋（2026-12-01）
  cleaveStash: { synth: 'cleaveStash', gain: 0.8, spatial: true },   // 谷間にしまう（2026-12-01）
  domainSway: { synth: 'domainSway', gain: 1.05, spatial: false },   // 蜜室の足どめ（2026-12-01）
  heroWarp: { synth: 'heroWarp', gain: 1.44, spatial: false },   // 飛ばされた（2026-12-01）
  gearClasp: { synth: 'gearClasp', gain: 0.95, spatial: false },   // デメリット装備を付けられた（2026-12-01）
  gearOff: { synth: 'gearOff', gain: 0.85, spatial: false },   // デメリット装備が外れた（2026-12-01）
  leashTug: { synth: 'leashTug', gain: 0.85, spatial: false },   // リードが張る（2026-12-01）
  garterTrip: { synth: 'garterTrip', gain: 0.8, spatial: false },   // ガーターで、もつれる（2026-12-01）
  weaponSnatch: { synth: 'weaponSnatch', gain: 1, spatial: true },   // 武器を奪われた（2026-12-01）
  weaponDrop: { synth: 'weaponDrop', gain: 0.9, spatial: true },   // 武器が落ちた（2026-12-01）
  wetSplash: { synth: 'wetSplash', gain: 0.7, spatial: true },   // 濡れた床になった（2026-12-01）
  wetPuddle: { synth: 'wetPuddle', gain: 0.9, spatial: true },   // 水たまり（2026-12-01）
  wringOut: { synth: 'wringOut', gain: 0.95, spatial: true },   // 絞られた（2026-12-01）
  skirtLift: { synth: 'skirtLift', gain: 0.85, spatial: true },   // たくし上げ（2026-12-01）
  foxPoof: { synth: 'foxPoof', gain: 0.85, spatial: true },   // 狐の分身（2026-12-01）
  foxTrick: { synth: 'foxTrick', gain: 0.85, spatial: false },   // 化かされた（狐の宝箱）（2026-12-01）
  foxSwap: { synth: 'foxSwap', gain: 0.85, spatial: false },   // 入れ替えられた（2026-12-01）
  obeyCommand: { synth: 'obeyCommand', gain: 0.9, spatial: false },   // しつけ（2026-12-01）
  treatPick: { synth: 'treatPick', gain: 0.8, spatial: false },   // ごほうびを拾った（2026-12-01）
  loveLetter: { synth: 'loveLetter', gain: 0.85, spatial: false },   // ラブレター（名刺）（2026-12-01）
  shrinkDown: { synth: 'shrinkDown', gain: 0.9, spatial: false },   // ちいさくされた（2026-12-01）
  lullaby: { synth: 'lullaby', gain: 0.85, spatial: false },   // ねんね（2026-12-01）
  soleStep: { synth: 'soleStep', gain: 0.6, spatial: false },   // 足置き：一歩ごとに（2026-12-01）
  latexSqueak: { synth: 'latexSqueak', gain: 0.85, spatial: true },   // ラバーが吸いつく（2026-12-01）
  smugBuzz: { synth: 'smugBuzz', gain: 0.8, spatial: true },   // 天使の減点（2026-12-01）
  menuBell: { synth: 'menuBell', gain: 0.8, spatial: true },   // 献立が進む（2026-12-01）
  scoldSnap: { synth: 'scoldSnap', gain: 0.9, spatial: true },   // おしかり（2026-12-01）
  fountainOffer: { synth: 'fountainOffer', gain: 0.9, spatial: true },   // 泉に捧げられた（2026-12-01）
  fountainDrip: { synth: 'fountainDrip', gain: 0.8, spatial: false },   // 泉のそばで、したたる（2026-12-01）
  fountainPlunge: { synth: 'fountainPlunge', gain: 1.0, spatial: false },   // 泉に浸けられた（2026-12-01）
  fountainSqueeze: { synth: 'fountainSqueeze', gain: 0.95, spatial: false },   // 泉の絞り（2026-12-01）
  riteToll: { synth: 'riteToll', gain: 1.0, spatial: false },   // 運ばれた先の儀式のはじまり（2026-12-04）
  cauldronBoil: { synth: 'cauldronBoil', gain: 0.9, spatial: false },   // 大釜が煮える（2026-12-04）
  riteBrand: { synth: 'riteBrand', gain: 1.0, spatial: false },
  altarLay: { synth: 'altarLay', gain: 1.0, spatial: false },     // 祭壇に寝かされた（2026-12-08）
  altarOffer: { synth: 'altarOffer', gain: 1.0, spatial: false },   // 経験値が祭壇に捧げられた
  altarBless: { synth: 'altarBless', gain: 0.9, spatial: false },   // 祭壇の加護が広がる
  altarCall: { synth: 'altarCall', gain: 0.8, spatial: true },      // 祭壇の呼び声（そばにいる）   // 運ばれた先の刻印（2026-12-04）
  slimeCrawl: { synth: 'slimeCrawl', gain: 0.7, spatial: true },   // 雫が泉へ這う（2026-12-01）
  slimePlant: { synth: 'slimePlant', gain: 1.0, spatial: false },   // ドレインスライムを植えつけられた（2026-12-01）
  slimeBurst: { synth: 'slimeBurst', gain: 1.1, spatial: false },   // ドレインスライムの大噴出（2026-12-01）
  trapSnap: { synth: 'trapSnap', gain: 1.0, spatial: false },   // 罠にかかった（2026-12-01）
  cageLock: { synth: 'cageLock', gain: 1.0, spatial: false },   // ハートの檻が降りる（2026-12-01）
  cageOpen: { synth: 'cageOpen', gain: 0.9, spatial: false },   // 檻がほどける（2026-12-01）
  statueKiss: { synth: 'statueKiss', gain: 0.9, spatial: true },   // 口づけの像の投げキッス（2026-12-01）
  statueCrack: { synth: 'statueCrack', gain: 0.9, spatial: true },   // 像にひび（2026-12-01）
  boobDive: { synth: 'boobDive', gain: 1.0, spatial: false },   // おっぱいダイブ（2026-12-01）
  // 淫魔城（2026-12-05）：生々しい部屋・足音（data/castleMaps.js）
  fleshPulse: { synth: 'fleshPulse', gain: 0.85, spatial: false },
  wombThrob: { synth: 'wombThrob', gain: 0.9, spatial: false },
  pumpSuck: { synth: 'pumpSuck', gain: 0.9, spatial: false },
  moanRoom: { synth: 'moanRoom', gain: 0.8, spatial: false },
  stepCarpet: { synth: 'stepCarpet', gain: 0.75, spatial: false },
  stepMarble: { synth: 'stepMarble', gain: 0.75, spatial: false },
  stepWet: { synth: 'stepWet', gain: 0.75, spatial: false },
  stepCoin: { synth: 'stepCoin', gain: 0.75, spatial: false },
  stepStone: { synth: 'stepStone', gain: 0.75, spatial: false },
  stepWood: { synth: 'stepWood', gain: 0.75, spatial: false },
  stepFlesh: { synth: 'stepFlesh', gain: 0.75, spatial: false },
  stepGrate: { synth: 'stepGrate', gain: 0.75, spatial: false },
  // 2026-12-07：耳に刻まれる合図・仲間の危機・誘惑して狩る（core/girlMotifSynth.js）
  grow: { synth: 'grow', gain: 0.9, spatial: true },                           // 敵が強くなった（仲間の力を奪った など。前は表に無く、鳴っていなかった）
  girlClaim: { synth: 'girlClaim', gain: 1.0, spatial: true, maxSame: 1 },     // 「捕まえた♡」の合図（いつも同じ形）
  girlMock: { synth: 'girlMock', gain: 0.95, spatial: true, maxSame: 2 },      // くすくす（自分から負けた・しくじった）
  incenseHuff: { synth: 'incenseHuff', gain: 0.9, spatial: false },            // 抑制の香
  snareSnap: { synth: 'snareSnap', gain: 1.0, spatial: false },                // 通りすがりの罠
  huntTurnback: { synth: 'huntTurnback', gain: 1.0, spatial: false },          // 香が切れた
  girlLie: { synth: 'girlLie', gain: 1.0, spatial: true },                     // 降参のふり：抱きついて、あはっ
  nurseCoo: { synth: 'nurseCoo', gain: 0.9, spatial: true },                   // 看病
  hungryAwake: { synth: 'hungryAwake', gain: 1.0, spatial: true },             // お腹を空かせた子が目覚める
  promiseGive: { synth: 'promiseGive', gain: 0.85, spatial: false },           // 約束のお守り
  promiseShatter: { synth: 'promiseShatter', gain: 1.0, spatial: false },      // 約束が砕ける
  companionPeril: { synth: 'companionPeril', gain: 1.0, spatial: true, maxSame: 2, clear: true },   // 仲間の危機（こもらせない）
  companionSlurp: { synth: 'companionSlurp', gain: 0.9, spatial: true, maxSame: 2 },                // 仲間を吸う子の、ちゅるっ
  // 2026-12-11：主人公が失うときの音（core/lossSynth.js。鳴らす所は ui/lossAudio.js・lossPopup・ui/webMini.js）
  patienceThread: { synth: 'patienceThread', gain: 1.0, spatial: false, maxSame: 1, clear: true },   // 我慢が段（75・50・25・10%）を下へ越えた
  patienceMelt: { synth: 'patienceMelt', gain: 0.98, spatial: false, maxSame: 2 },                  // 我慢が削れた（まとめて）
  densityThicken: { synth: 'densityThicken', gain: 0.8, spatial: false, maxSame: 2 },               // 経験値が濃くなった（まとめて）
  densityTier: { synth: 'densityTier', gain: 1.0, spatial: false, maxSame: 1, clear: true },        // 濃さが倍率の段を越えた
  hpCrack: { synth: 'hpCrack', gain: 1.0, spatial: false, maxSame: 1, clear: true },                // HP が減った（絶頂のときだけ）
  statStolen: { synth: 'statStolen', gain: 1.0, spatial: false, maxSame: 2, clear: true },          // 能力を奪われた（戻らない）
  webShatter: { synth: 'webShatter', gain: 1.0, spatial: false, maxSame: 2 },                       // 自分のウェブのノードが砕けた
  webAbsorbed: { synth: 'webAbsorbed', gain: 1.0, spatial: false, maxSame: 2 },                     // 自分のウェブのノードを吸い取られた
  // 2026-12-31：勇者のウェブを吸われる見せ場（core/webDrainSynth.js。鳴らす所は battle/combatWebDrain.js）
  // 吸われる音の 3 つの役（2026-12-31。core/drainSynth.js・ui/drainAudio.js・docs/se-master.md「ドレイン：3 つの役」）
  drainPull: { synth: 'drainPull', gain: 1.0, spatial: true, clear: true, maxSame: 2, reverb: 0.06 },   // ① 吸い上げ
  drainTake: { synth: 'drainTake', gain: 1.0, spatial: true, clear: true, maxSame: 2, reverb: 0.1 },    // ② その子に届く
  drainLose: { synth: 'drainLose', gain: 1.0, spatial: false, clear: true, maxSame: 1, reverb: 0 },     // ③ 主人公が失う（乾いて、響かない）
  drainLast: { synth: 'drainLast', gain: 1.25, spatial: false, clear: true, maxSame: 1, variants: 1 },   // 敗北：最後の一滴まで
  manaPull: { synth: 'manaPull', gain: 1.0, spatial: true, maxSame: 1, variants: 2 },                    // 魔力を吸われる
  // 素質が働いた（2026-12-31。core/synth/talents.js・data/girlTalents.js の se）。蜜室の、同じ名前の効き目も同じ音
  talSwift: { synth: 'talSwift', gain: 0.8, spatial: true, maxSame: 1, variants: 2 },   // 速く動く
  talReach: { synth: 'talReach', gain: 0.65, spatial: true, maxSame: 1, variants: 2 },   // 離れても触れてくる
  talHold: { synth: 'talHold', gain: 0.95, spatial: true, maxSame: 1, variants: 2 },   // ほどきにくい
  talMend: { synth: 'talMend', gain: 0.9, spatial: true, maxSame: 1, variants: 2 },   // 傷がふさがる
  talGuard: { synth: 'talGuard', gain: 0.8, spatial: true, maxSame: 1, variants: 2 },   // 攻撃が通りにくい
  talSure: { synth: 'talSure', gain: 0.8, spatial: true, maxSame: 1, variants: 2 },   // よけられない
  talGather: { synth: 'talGather', gain: 0.95, spatial: true, maxSame: 1, variants: 2 },   // こぼれを集める
  talHeat: { synth: 'talHeat', gain: 0.6, spatial: true, maxSame: 1, variants: 2 },   // 濃くなっていく
  talAgain: { synth: 'talAgain', gain: 0.95, spatial: true, maxSame: 1, variants: 2 },   // つづけざま
  talRise: { synth: 'talRise', gain: 0.52, spatial: true, maxSame: 1, variants: 2 },   // 立ちなおる
  talShare: { synth: 'talShare', gain: 0.55, spatial: true, maxSame: 1, variants: 2 },   // おすそわけ
  talPluck: { synth: 'talPluck', gain: 1, spatial: true, maxSame: 1, variants: 2 },   // もうひと粒
  // 場面の区切り（2026-12-31。core/synth/scenes.js）
  manaEmpty: { synth: 'manaEmpty', gain: 0.8, spatial: false, clear: true, maxSame: 1, variants: 2 },   // 魔力が足りない
  manaBack: { synth: 'manaBack', gain: 0.8, spatial: false, maxSame: 1, variants: 2 },   // 魔力がもどる
  petalLay: { synth: 'petalLay', gain: 1.3, spatial: true, maxSame: 1, variants: 1 },   // 水の都：花びらの道が開く（n：花の数）
  petalSink: { synth: 'petalSink', gain: 0.8, spatial: true, maxSame: 1, variants: 1 },   // 水の都：道が沈む
  bossPresence: { synth: 'bossPresence', gain: 0.6, spatial: false, maxSame: 1, variants: 1 },   // ボスのそばへ来た（前は、主人公の必殺技の溜めの音）
  stairsRise: { synth: 'stairsRise', gain: 1.0, spatial: false, maxSame: 1, variants: 1 },   // ボスを倒して、出口の階段が現れた（前は、祈りの鐘）
  nightFall: { synth: 'nightFall', gain: 0.75, spatial: false, maxSame: 1, variants: 1 },   // 夜になった（前は、主人公の必殺技の溜めの音）
  castleGate: { synth: 'castleGate', gain: 1.0, spatial: false, clear: true, maxSame: 1, variants: 1 },   // 淫魔城の門が開いた
  dreamSink: { synth: 'dreamSink', gain: 1.0, spatial: false, clear: true, maxSame: 1, variants: 1 },   // 城を抜けても、夢は続く
  webFeast: { synth: 'webFeast', gain: 1.0, spatial: true, maxSame: 2, clear: true },               // 奪う子：吸いこみ → ごくっ → 和音が開く → 「ん……♡」
  webWither: { synth: 'webWither', gain: 0.8, spatial: false, maxSame: 1 },                         // 主人公：糸が切れる → 鼓動が途切れる → 沈む鐘（続けて吸われるあいだは、つぎの音が前を止めるので、鐘は最後に 1 回だけ）
  webRewrite: { synth: 'webRewrite', gain: 1.0, spatial: false, maxSame: 2 },                       // 自分のウェブのノードを塗り替えられた
  enemyWebStep: { synth: 'enemyWebStep', gain: 0.9, spatial: false, maxSame: 2 },                   // 拘束中に、その子のウェブが一つ進んだ
  statusLift: { synth: 'statusLift', gain: 0.9, spatial: false, maxSame: 1 },   // 状態異常が、ひとつ抜けた（2026-12-29）
  statusAfflict: { synth: 'statusAfflict', gain: 0.85, spatial: false, maxSame: 1 },                // 状態異常が付いた
  itemStolen: { synth: 'itemStolen', gain: 0.9, spatial: true, maxSame: 1 },                         // 持ち物・お金をくすねられた
  expSoak: { synth: 'expSoak', gain: 0.8, spatial: false, maxSame: 1 },                              // こぼれた経験値が、床にしみこんで消えた
  girlGrowTick: { synth: 'girlGrowTick', gain: 0.9, spatial: true, maxSame: 2 },                    // 女の子が育った（頭の上の「▲」札・能力を吸収した）
  girlEmpower: { synth: 'girlEmpower', gain: 1.0, spatial: false, maxSame: 1 },                     // 「女の子が、強くなった」カード
  enemyWebBloom: { synth: 'enemyWebBloom', gain: 0.95, spatial: false, maxSame: 1 },                // 拘束中に、その子のウェブが大きく育った
  // サキュバス学園の子（2026-12-18。docs/academy/design.md）
  hipSway: { synth: 'hipSway', gain: 0.9, spatial: false, maxSame: 2 },   // 腰振り：ふぁさっ（腰振りの舞姫）
  bangleJingle: { synth: 'bangleJingle', gain: 0.8, spatial: false, maxSame: 2 },   // 腰の飾り：しゃらん
  brushStroke: { synth: 'brushStroke', gain: 0.9, spatial: false, maxSame: 2 },   // 筆が、管の上をすべる（淫紋の書道教師）
  crestPulse: { synth: 'crestPulse', gain: 0.95, spatial: false, maxSame: 2 },   // 淫紋が脈打つ
  inkWash: { synth: 'inkWash', gain: 0.85, spatial: false, maxSame: 2 },   // 墨が流れて消える
  cleavageSink: { synth: 'cleavageSink', gain: 0.95, spatial: false, maxSame: 2 },   // 谷間に、とぷん（谷間の魔女）
  cleavagePop: { synth: 'cleavagePop', gain: 0.9, spatial: false, maxSame: 2 },   // 谷間から、ぷはっ
  bustSqueeze: { synth: 'bustSqueeze', gain: 0.9, spatial: false, maxSame: 2 },   // 谷間で、むにゅっ
  kissSuck: { synth: 'kissSuck', gain: 0.85, spatial: false, maxSame: 2 },   // キスマークが、ちゅっ、ちゅっ（キスマークの応援団長）
  toePinch: { synth: 'toePinch', gain: 0.9, spatial: false, maxSame: 2 },   // 足の指で、きゅっ（足指の新体操部）
  toePull: { synth: 'toePull', gain: 0.85, spatial: false, maxSame: 2 },   // とろー……（糸を引く）
  toePluck: { synth: 'toePluck', gain: 0.95, spatial: false, maxSame: 2 },   // ぷちゅっ（抜けた）
  padlockClick: { synth: 'padlockClick', gain: 0.95, spatial: false, maxSame: 2 },   // 南京錠：かちゃん（南京錠の地雷メイド）
  keyTurn: { synth: 'keyTurn', gain: 0.9, spatial: false, maxSame: 2 },   // 鍵を少し回す：かちり……ちょろ
  padlockOpen: { synth: 'padlockOpen', gain: 1, spatial: false, maxSame: 2 },   // 錠があく
  keyDrop: { synth: 'keyDrop', gain: 0.9, spatial: false, maxSame: 2 },   // 鍵が落ちる
  // 2 回目の 6 人（2026-12-19）
  handsCup: { synth: 'handsCup', gain: 0.9, spatial: false, maxSame: 2 },   // ハートのお手々：手を合わせる
  fingerPoke: { synth: 'fingerPoke', gain: 0.85, spatial: false, maxSame: 3 },   // ちょん
  handsCatch: { synth: 'handsCatch', gain: 1, spatial: false, maxSame: 1 },   // 手のひらで受け止める
  handsGulp: { synth: 'handsGulp', gain: 0.95, spatial: false, maxSame: 1 },   // こく、こく
  hipDrop: { synth: 'hipDrop', gain: 1, spatial: false, maxSame: 2 },   // ヒップドロップ：どすん
  orbSquish: { synth: 'orbSquish', gain: 0.9, spatial: false, maxSame: 2 },   // むぎゅっ
  dropSplash: { synth: 'dropSplash', gain: 0.85, spatial: false, maxSame: 2 },   // ぱしゃっ
  candyIn: { synth: 'candyIn', gain: 0.95, spatial: false, maxSame: 2 },   // 飴玉：はむっ
  candyRoll: { synth: 'candyRoll', gain: 0.85, spatial: false, maxSame: 2 },   // ころん
  candyPop: { synth: 'candyPop', gain: 0.95, spatial: false, maxSame: 2 },   // ちゅぽっ
  stockingSlip: { synth: 'stockingSlip', gain: 0.85, spatial: false, maxSame: 2 },   // ストッキング：するする
  stockingWring: { synth: 'stockingWring', gain: 0.9, spatial: false, maxSame: 2 },   // ぎゅう
  nodeOoze: { synth: 'nodeOoze', gain: 0.9, spatial: false, maxSame: 2 },   // にゅるっ
  flickDraw: { synth: 'flickDraw', gain: 0.8, spatial: false, maxSame: 2 },   // でこぴん：ぎりっ
  flickSnap: { synth: 'flickSnap', gain: 0.95, spatial: false, maxSame: 3 },   // ぴんっ
  orbWobble: { synth: 'orbWobble', gain: 0.85, spatial: false, maxSame: 3 },   // ぷるん
  // 3 回目の 6 人（2026-12-19）
  heartFloat: { synth: 'heartFloat', gain: 0.85, spatial: false, maxSame: 2 },   // ハートが、ふわっ
  bustLand: { synth: 'bustLand', gain: 1, spatial: false, maxSame: 2 },   // 乳圧：ずしっ（ラテックスのきしみは、前からある latexSqueak）
  pafu: { synth: 'pafu', gain: 0.95, spatial: false, maxSame: 3 },   // ぱふっ
  softSink: { synth: 'softSink', gain: 1.61, spatial: false, maxSame: 3 },   // むにゅ
  pipeFlow: { synth: 'pipeFlow', gain: 0.85, spatial: false, maxSame: 2 },   // 枝管を流れる
  thighClamp: { synth: 'thighClamp', gain: 0.95, spatial: false, maxSame: 2 },   // 太もも：むにっ
  thighSqueeze: { synth: 'thighSqueeze', gain: 0.95, spatial: false, maxSame: 2 },   // きゅっ
  tightsRub: { synth: 'tightsRub', gain: 0.8, spatial: false, maxSame: 2 },   // タイツが、しゅり
  heartThump: { synth: 'heartThump', gain: 1, spatial: false, maxSame: 2 },   // 心音：とくん
  pulseFlow: { synth: 'pulseFlow', gain: 0.85, spatial: false, maxSame: 2 },   // 脈が流れる
  knitRub: { synth: 'knitRub', gain: 0.8, spatial: false, maxSame: 2 },   // ニットが、こすれる
  cowbell: { synth: 'cowbell', gain: 0.85, spatial: false, maxSame: 2 },   // カウベル：からん
  // 4 回目の 5 人（2026-12-19）
  scaleSet: { synth: 'scaleSet', gain: 0.9, spatial: false, maxSame: 2 },   // 胸の天秤：ことん
  bustSeize: { synth: 'bustSeize', gain: 1, spatial: false, maxSame: 2 },   // 没収：むぎゅう
  seizeSnap: { synth: 'seizeSnap', gain: 0.9, spatial: false, maxSame: 2 },   // ぱちん
  loosenHeart: { synth: 'loosenHeart', gain: 0.85, spatial: false, maxSame: 3 },   // ほぐれのハート：ぽわっ
  heartBurstPop: { synth: 'heartBurstPop', gain: 0.95, spatial: false, maxSame: 2 },   // ハートが、はじける
  omamoriBell: { synth: 'omamoriBell', gain: 0.8, spatial: false, maxSame: 2 },   // 神楽鈴：ちりん
  sockRub: { synth: 'sockRub', gain: 0.8, spatial: false, maxSame: 2 },   // ニーハイが、しゅりっ
  tubeSurge: { synth: 'tubeSurge', gain: 0.85, spatial: false, maxSame: 2 },   // 液面が、ぐぐっ
  liftPon: { synth: 'liftPon', gain: 0.9, spatial: false, maxSame: 3 },   // リフティング：ぽーん
  liftPoyon: { synth: 'liftPoyon', gain: 0.95, spatial: false, maxSame: 2 },   // 胸でトラップ：ぽよん
  // 2026-12-28：足りなかった場面の音（core/synth/moments.js）
  rungWood: { synth: 'rungWood', gain: 1.55, spatial: true, maxSame: 2 },   // 梯子の段（木）
  rungMetal: { synth: 'rungMetal', gain: 0.95, spatial: true, maxSame: 2 },   // 梯子の段（鉄）
  rungRope: { synth: 'rungRope', gain: 2.85, spatial: true, maxSame: 2 },   // 綱・蔓を握る
  dropWhoosh: { synth: 'dropWhoosh', gain: 1.35, spatial: true },   // 飛び降りた
  landHeavy: { synth: 'landHeavy', gain: 0.93, spatial: false },   // 着地（主人公）
  landLight: { synth: 'landLight', gain: 1.19, spatial: true },   // 着地（女の子）
  tumble: { synth: 'tumble', gain: 1.41, spatial: false },   // 転げ落ちた
  overheadCreak: { synth: 'overheadCreak', gain: 4.21, spatial: true },   // 頭の上で、みしっ（飛び降りてくる前ぶれ）
  callGirl: { synth: 'callGirl', gain: 2.16, spatial: true },   // 別の子を呼ぶ「ねーえ♡」
  callReply: { synth: 'callReply', gain: 2.66, spatial: true },   // 遠くから「はぁい♡」
  gatherSteps: { synth: 'gatherSteps', gain: 2.54, spatial: true },   // 駆けてくる足音
  rustleOut: { synth: 'rustleOut', gain: 2.42, spatial: true },   // 草むらから
  shadowStep: { synth: 'shadowStep', gain: 2.74, spatial: true },   // 物陰から
  waterRise: { synth: 'waterRise', gain: 2.04, spatial: true },   // 湯・水から
  curtainOut: { synth: 'curtainOut', gain: 1.84, spatial: true },   // 幕・カーテンのかげから
  mirrorOut: { synth: 'mirrorOut', gain: 1.12, spatial: true },   // 鏡から
  lockerOut: { synth: 'lockerOut', gain: 1.92, spatial: true },   // ロッカー・隠し戸から
  bloomOut: { synth: 'bloomOut', gain: 1.21, spatial: true },   // 花から
  mistForm: { synth: 'mistForm', gain: 1.71, spatial: true },   // 霧・香りから
  clonePuff: { synth: 'clonePuff', gain: 1.62, spatial: true },   // 分身が消えた
  legTangle: { synth: 'legTangle', gain: 0.96, spatial: false },   // 足がもつれる
  faintNo: { synth: 'faintNo', gain: 0.8, spatial: false },   // 力が入らない
  vineCoil: { synth: 'vineCoil', gain: 2.63, spatial: false },   // 巻きつかれた
  critCharm: { synth: 'critCharm', gain: 0.77, spatial: false },   // 弱いところに、深く入った
  meterTick: { synth: 'meterTick', gain: 1.33, spatial: false, maxSame: 2 },   // 印が増えた
  thoughtDrift: { synth: 'thoughtDrift', gain: 1.08, spatial: false },   // 甘い考えがよぎる
  shakeOff: { synth: 'shakeOff', gain: 1.68, spatial: false },   // ふりほどいた
  slipOut: { synth: 'slipOut', gain: 1.84, spatial: true },   // ぬるん、と抜けた
  // 2026-12-28：技に重ねる音（魅了・ドレイン。設計は data/skillSounds.js、音は core/synth/charm.js、鳴らす所は battle/skillVoice.js）
  skillTell: { synth: 'skillTell', gain: 1.1, variants: 2, maxSame: 2 },   // 予告：息を吸う・衣ずれ・吸い上げの気配
  skillAura: { synth: 'skillAura', gain: 1.15, variants: 2, maxSame: 2 },   // 技が来た：息・吸い上げ・鼓動（気分ごと）
  skillCut: { synth: 'skillCut', gain: 1.7, variants: 1, maxSame: 1 },   // しのいだ：吸いかけた息が、途中で抜ける
  charmSink: { synth: 'charmSink', gain: 0.95, maxSame: 1, spatial: false },   // 我慢が減った：はっ、と息をのみ、もれる
  drainFill: { synth: 'drainFill', gain: 1.05, maxSame: 2 },   // 吸った子が、飲みこんで満ちる
  heroSweet: { synth: 'heroSweet', gain: 0.98, variants: 1, maxSame: 1, spatial: false },   // 主人公のスキルに混じる、甘さ（堕ちているほど）
  barefootPat: { synth: 'barefootPat', gain: 0.8, spatial: false, maxSame: 3 }   // 素足：ぺた
};
