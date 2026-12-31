// File: src/data/strikeFx.js
// 技ごとの「チャームポイントで直接」の演出（2026-11-28）。前は子ごと（balance.charmStrike.byGirl）だったのを、技ごとに。
//   motion：絵の動き（ui/charmStrikeView.js）。どれも、ぶつける衝撃ではなく、ハート・魅了・やわらかさで見せる
//     pop      ぽんと当てる（いつもの）
//     press    ゆっくり押し当てる（沈み込んで、じわっと）
//     smother  圧迫感のある押し付け：絵がだんだん大きく迫り、まわりが桃色に閉じていく。拍は「とくん」と鼓動
//     grind    ぐりぐり：押し当てたまま、小さく円を描いて擦りつける（拍のあいだも、じわじわ）
//     sway     ゆさゆさ：左右にやわらかく揺れて、揺れの端で弾む（胸・お尻が揺れる）
//     hypno    催眠：振り子のように揺れ、桃色の輪がゆっくり広がり続ける。見つめるほど沈む
//     kiss     口づけ：ふわっと寄って、ハートの唇がこちらへ飛んでくる
//     whisper  ささやき：耳元へ寄り、吐息の波紋がふわふわ広がる
//     caress   なでる・しごく：上下にゆっくり撫で下ろし、指の跡に光の粒
//     slam     上からゆっくり下ろして、ふわっと「むわっ」（衝撃は小さく）
//     charge   溜めを長くして、むわっ
//     sandwich 挟み込み（2026-12-02）：左右から 2 枚が迫り、拍ごとに閉じて、真ん中で押しつぶす（胸の谷間・太もも・お尻）
//     suck     吸い付き（2026-12-02）：画面に張り付き、拍ごとに中心へ吸い寄せられて、最後に「ちゅぽっ」と離れる（吸う口・吸い付く体）
//   2026-12-15：同じ型の技が多かった（押し当て 276・圧迫 185・口づけ 120・なでる 98）ので、新しい型を足して、指定の無い技を散らす
//     squish   むにゅっ：ゆっくり押しつけて、平たく潰れ、横へあふれる。離れると「ぷるん」。ガラスに肌の跡（胸・お尻）
//     sit      ずっしり座る：上からゆっくり下りてきて、下が平たく潰れ、重く揺れる。上から影がかぶさる（お尻・太もも）
//     tread    ふみふみ：かかとからつま先へ体重が転がり、足裏の跡がガラスに残る（足）
//     milk     搾る：くびれが上から下へ流れて、拍でしずくが搾り出される（手）
//     bounce   ぽよんぽよん：上から弾んで、拍ごとにガラスで潰れて跳ね返る（胸）
//     lick     れろぉ：下から上へなぞり上げ、ぬれた筋がガラスに残って垂れる（口・舌）
//   どの型でも、絵はやわらかく描く（ui/softBody.js：潰れる・ぷるん・動きに遅れてついてくる・吸ったものを飲みこむ）
//   どの型でも、拍のたびに、画面のガラスに押し当てられて潰れる（ui/charmStrikeView.js の contact。押し当ての型ほど強い）
//   pulse：ドレインパルスのリズム（balance.charmStrike.patterns）。拍の数 = 吸う回数（1 回の量は回数で割る）
//     steady 同じ間隔／heavy 1 回、たっぷり溜めて／heavy2 当てて、溜めて／double 二連打 ×2／build だんだん速く
//     trickle   継続して、少しずつ（細かい拍がずっと続く）
//     longCharge 長く溜めて、1 回
//     heartbeat 「とくん、とくん」の二拍を、ゆっくり
//     wave      ゆっくり → 速く → ゆっくり（揺れに合わせる）
//     linger    だんだん間があく（じわじわ、離してくれない）
//     sink      ゆっくり 3 回、間を長く（沈み込むたびに）
//   status：押し当て終わりに付く一時状態（press・smother・grind のとき。前の byGirl の status と同じ）

/** 技ごとの指定（ここに無い技は、名前・部位・強さから決める：strikeFxOf） */
export const SKILL_FX = {
  // ---- 胸 ----
  succWakarase: { motion: 'smother', pulse: 'sink', status: { id: 'limp', turns: 2 } },
  succShow: { motion: 'sway', pulse: 'wave' }, succPull: { motion: 'sway', pulse: 'heartbeat' }, succSig: { motion: 'smother', pulse: 'linger' },
  succUltFlood: { motion: 'sway', pulse: 'trickle' }, succUltQueen: { motion: 'smother', pulse: 'longCharge', status: { id: 'limp', turns: 2 } },
  boLullaby: { motion: 'sway', pulse: 'wave' }, boHug: { motion: 'press', pulse: 'heartbeat' }, boPafu: { motion: 'sandwich', pulse: 'sink', status: { id: 'limp', turns: 2 } },
  boSig: { motion: 'sway', pulse: 'linger' }, boDeep: { motion: 'smother', pulse: 'linger' }, boUltCradle: { motion: 'sway', pulse: 'wave' }, boUltCenter: { motion: 'smother', pulse: 'longCharge' },
  plumpWatch: { motion: 'sway', pulse: 'heartbeat' }, plumpSig: { motion: 'smother', pulse: 'sink', status: { id: 'limp', turns: 2 } }, plumpUltWrap: { motion: 'smother', pulse: 'linger', status: { id: 'limp', turns: 2 } },
  thiefPeek: { motion: 'sway', pulse: 'double' }, thiefSig: { motion: 'smother', pulse: 'heartbeat' },
  bunnyBeam: { motion: 'charge', pulse: 'double' }, bunnyWide: { motion: 'charge', pulse: 'trickle' }, bunnyZero: { motion: 'smother', pulse: 'longCharge' }, bunnyPull: { motion: 'sway', pulse: 'heartbeat' },
  bunnySig: { motion: 'charge', pulse: 'longCharge' }, bunnyUltFull: { motion: 'charge', pulse: 'build' },
  trnShow: { motion: 'sway', pulse: 'heartbeat' }, trnFirst: { motion: 'press', pulse: 'heavy2' }, trnBold: { motion: 'grind', pulse: 'trickle' },
  wchBig: { motion: 'smother', pulse: 'sink' }, wchSig: { motion: 'hypno', pulse: 'wave' }, wchSpill: { motion: 'grind', pulse: 'trickle' }, wchUlt: { motion: 'smother', pulse: 'longCharge' },
  hypSway: { motion: 'hypno', pulse: 'wave' }, hypWhisper: { motion: 'whisper', pulse: 'linger' }, hypSleep: { motion: 'hypno', pulse: 'linger' }, hypSig: { motion: 'hypno', pulse: 'wave' }, hypBustHypno: { motion: 'hypno', pulse: 'wave' },
  hypBig: { motion: 'smother', pulse: 'linger', status: { id: 'handLed', turns: 2 } }, hypUlt: { motion: 'hypno', pulse: 'longCharge' }, hypCenter: { motion: 'smother', pulse: 'sink' },
  lvGaze: { motion: 'sway', pulse: 'heartbeat' }, lvHeart: { motion: 'sway', pulse: 'heartbeat' }, lvSig: { motion: 'sway', pulse: 'heartbeat' }, lvBlush: { motion: 'sway', pulse: 'double' },
  lvBig: { motion: 'smother', pulse: 'heartbeat' }, lvUlt: { motion: 'press', pulse: 'linger' },
  pmpHeal: { motion: 'smother', pulse: 'linger' }, pmpSig: { motion: 'press', pulse: 'heartbeat' }, pmpCoo: { motion: 'whisper', pulse: 'wave' }, pmpUlt: { motion: 'smother', pulse: 'sink', status: { id: 'limp', turns: 2 } },
  gooCage: { motion: 'smother', pulse: 'trickle' }, gooSig: { motion: 'smother', pulse: 'trickle' }, gooDrip: { motion: 'grind', pulse: 'trickle' }, gooUlt: { motion: 'smother', pulse: 'sink' },
  clArm: { motion: 'smother', pulse: 'linger' }, clRub: { motion: 'grind', pulse: 'trickle' },
  casRaise: { motion: 'sway', pulse: 'linger' }, casBig: { motion: 'smother', pulse: 'longCharge' },
  bkSlip: { motion: 'sway', pulse: 'double' }, bkSig: { motion: 'press', pulse: 'linger' }, bkUlt: { motion: 'smother', pulse: 'sink' },
  // ---- お尻 ----
  peachSwing: { motion: 'sway', pulse: 'wave' }, peachHurricane: { motion: 'sway', pulse: 'trickle' }, peachDive: { motion: 'slam', pulse: 'heavy' },
  dancerTurn: { motion: 'sway', pulse: 'double' }, dancerShow: { motion: 'grind', pulse: 'wave' }, dancerSig: { motion: 'sway', pulse: 'wave' }, dancerUltNight: { motion: 'grind', pulse: 'trickle' },
  hoShow: { motion: 'sway', pulse: 'wave' }, hoPunish: { motion: 'smother', pulse: 'sink' }, hoUltCrush: { motion: 'smother', pulse: 'longCharge' }, hoUltCenter: { motion: 'slam', pulse: 'linger' },
  hthWall: { motion: 'smother', pulse: 'linger' }, hthUltPress: { motion: 'smother', pulse: 'sink' }, hthHame: { motion: 'grind', pulse: 'build' },
  mltHeat: { motion: 'smother', pulse: 'trickle' }, mltSway: { motion: 'sway', pulse: 'wave' }, mltBig: { motion: 'grind', pulse: 'linger' }, mltSig: { motion: 'smother', pulse: 'trickle' },
  bhDrop: { motion: 'slam', pulse: 'heavy' }, bhShake: { motion: 'sway', pulse: 'wave' }, bhWiggle: { motion: 'sway', pulse: 'wave' }, bhBig: { motion: 'smother', pulse: 'sink' }, bhSig: { motion: 'smother', pulse: 'longCharge' },
  shrSit: { motion: 'slam', pulse: 'heavy' }, shrBig: { motion: 'smother', pulse: 'linger' }, shrSig: { motion: 'smother', pulse: 'longCharge' },
  // ---- 足 ----
  sisterKneel: { motion: 'press', pulse: 'linger' }, sisterJudge: { motion: 'slam', pulse: 'heavy2' }, sisterSig: { motion: 'charge', pulse: 'longCharge' },
  maidZone: { motion: 'sway', pulse: 'double' }, maidUltLeg: { motion: 'sway', pulse: 'wave' },
  plumpThigh: { motion: 'sandwich', pulse: 'sink', status: { id: 'limp', turns: 1 } },
  soleNyukko: { motion: 'grind', pulse: 'trickle' }, soleTickle: { motion: 'caress', pulse: 'trickle' }, soleUltMassage: { motion: 'grind', pulse: 'wave' }, soleShow: { motion: 'sway', pulse: 'double' },
  soleCourse1: { motion: 'caress', pulse: 'trickle' }, soleCourse2: { motion: 'press', pulse: 'heartbeat' }, soleCourse3: { motion: 'grind', pulse: 'build' },
  tbSqueeze: { motion: 'sandwich', pulse: 'linger' }, tbCarve: { motion: 'grind', pulse: 'trickle' }, tbSig: { motion: 'smother', pulse: 'sink' }, tbSoothe: { motion: 'caress', pulse: 'trickle' },
  pmpThigh: { motion: 'sandwich', pulse: 'linger' }, pmpBig: { motion: 'smother', pulse: 'sink', status: { id: 'limp', turns: 2 } },
  // ---- 手 ----
  sweetDrain: { motion: 'caress', pulse: 'trickle', status: { id: 'limp', turns: 1 } }, sweetSig: { motion: 'caress', pulse: 'wave' }, sweetUltHug: { motion: 'smother', pulse: 'linger', status: { id: 'limp', turns: 1 } },
  nekoAll: { motion: 'caress', pulse: 'build' }, idolFansa: { motion: 'caress', pulse: 'trickle' },
  bkStroke: { motion: 'caress', pulse: 'trickle' }, bkBig: { motion: 'caress', pulse: 'build' },
  clFingers: { motion: 'caress', pulse: 'trickle' }, clBig: { motion: 'press', pulse: 'linger' },
  casShuffle: { motion: 'hypno', pulse: 'wave' },
  // ---- 口 ----
  kissVacuum: { motion: 'suck', pulse: 'trickle' }, kissSoul: { motion: 'suck', pulse: 'longCharge' }, himeVacuum: { motion: 'suck', pulse: 'trickle', status: { id: 'gazeLocked', turns: 2 } },
  kbBig: { motion: 'kiss', pulse: 'linger' }, kbRain: { motion: 'kiss', pulse: 'trickle' }, kbWink: { motion: 'kiss', pulse: 'double' },
  impRain: { motion: 'whisper', pulse: 'trickle' }, impOcean: { motion: 'whisper', pulse: 'wave', status: { id: 'dreamFog', turns: 2 } }, impRing: { motion: 'whisper', pulse: 'heartbeat' },
  twaBig: { motion: 'whisper', pulse: 'linger' }, twdBig: { motion: 'whisper', pulse: 'trickle' }, twdLick: { motion: 'lick', pulse: 'trickle' },
  gooLick: { motion: 'lick', pulse: 'trickle' }, gooBig: { motion: 'suck', pulse: 'longCharge' },
  pldSuck: { motion: 'suck', pulse: 'trickle' }, pldBig: { motion: 'kiss', pulse: 'linger' },
  // ---- 最後のステージ（2026-12-05。data/stage5Girls.js）：その子の看板に合わせて ----
  qsOrder: { motion: 'whisper', pulse: 'heartbeat' }, qsWhip: { motion: 'charge', pulse: 'double' }, qsLook: { motion: 'sway', pulse: 'linger' }, qsBig: { motion: 'slam', pulse: 'sink', status: { id: 'footTamed', turns: 2 } },
  hcLick: { motion: 'lick', pulse: 'trickle' }, hcMimic: { motion: 'whisper', pulse: 'double' }, hcBig: { motion: 'suck', pulse: 'linger' },
  dmBreath: { motion: 'charge', pulse: 'wave' }, dmCarry: { motion: 'smother', pulse: 'sink' }, dmBig: { motion: 'smother', pulse: 'longCharge', status: { id: 'limp', turns: 2 } },
  loEar: { motion: 'whisper', pulse: 'linger' }, loCount: { motion: 'kiss', pulse: 'steady' }, loShow: { motion: 'hypno', pulse: 'wave' }, loBig: { motion: 'suck', pulse: 'longCharge' },
  dpFail: { motion: 'charge', pulse: 'double' }, dpSeal: { motion: 'hypno', pulse: 'heartbeat' }, dpBig: { motion: 'charge', pulse: 'build' },
  cgTrace: { motion: 'caress', pulse: 'trickle' }, cgGlow: { motion: 'hypno', pulse: 'heartbeat' }, cgBig: { motion: 'charge', pulse: 'longCharge' },
  faBless: { motion: 'sway', pulse: 'wave' }, faTally: { motion: 'press', pulse: 'linger' }, faBig: { motion: 'smother', pulse: 'sink', status: { id: 'limp', turns: 2 } },
  sbMelt: { motion: 'smother', pulse: 'trickle' }, sbTrail: { motion: 'whisper', pulse: 'wave' }, sbArms: { motion: 'sway', pulse: 'heartbeat' }, sbBig: { motion: 'smother', pulse: 'linger', status: { id: 'dreamFog', turns: 2 } },
  sqWeight: { motion: 'smother', pulse: 'sink' }, sqNext: { motion: 'sway', pulse: 'double' }, sqBig: { motion: 'slam', pulse: 'build' },
  wsLamb: { motion: 'sway', pulse: 'wave' }, wsPure: { motion: 'press', pulse: 'linger' }, wsBig: { motion: 'smother', pulse: 'longCharge' },
  bgBell: { motion: 'pop', pulse: 'double' }, bgBeat: { motion: 'sway', pulse: 'steady' }, bgBig: { motion: 'sway', pulse: 'build' },
  coCrowd: { motion: 'sandwich', pulse: 'linger' }, coHerd: { motion: 'press', pulse: 'double' }, coBig: { motion: 'smother', pulse: 'sink' },
  ciCopy: { motion: 'whisper', pulse: 'double' }, ciWeak: { motion: 'whisper', pulse: 'trickle' }, ciMirror: { motion: 'sway', pulse: 'wave' }, ciBig: { motion: 'smother', pulse: 'sink', status: { id: 'gazeLocked', turns: 2 } }, ciAsk: { motion: 'whisper', pulse: 'heartbeat' },
  prCheck: { motion: 'press', pulse: 'trickle' }, prEscort: { motion: 'press', pulse: 'heavy2' }, prNote: { motion: 'whisper', pulse: 'heartbeat' }, prBig: { motion: 'smother', pulse: 'longCharge' },
  cfClaw: { motion: 'charge', pulse: 'heavy2' }, cfSole: { motion: 'grind', pulse: 'linger' }, cfBig: { motion: 'smother', pulse: 'sink', status: { id: 'limp', turns: 2 } },
  ckPaw: { motion: 'kiss', pulse: 'trickle' }, ckWalk: { motion: 'press', pulse: 'double' }, ckBig: { motion: 'suck', pulse: 'build' },
  roRain: { motion: 'pop', pulse: 'trickle' }, roWet: { motion: 'press', pulse: 'linger' }, roBig: { motion: 'smother', pulse: 'linger', status: { id: 'limp', turns: 2 } },
  piLoot: { motion: 'caress', pulse: 'double' }, piPocket: { motion: 'grind', pulse: 'trickle' }, piShow: { motion: 'sway', pulse: 'heartbeat' }, piBig: { motion: 'charge', pulse: 'build' }, piAsk: { motion: 'whisper', pulse: 'heartbeat' },
  swLecture: { motion: 'whisper', pulse: 'wave' }, swRemedial: { motion: 'hypno', pulse: 'heartbeat' }, swBig: { motion: 'smother', pulse: 'sink' },
  byKick: { motion: 'pop', pulse: 'double' }, byNick: { motion: 'whisper', pulse: 'heartbeat' }, byBig: { motion: 'sandwich', pulse: 'linger', status: { id: 'weakExposed', turns: 2 } },
  phBed: { motion: 'sway', pulse: 'wave' }, phCarry: { motion: 'smother', pulse: 'sink' }, phBig: { motion: 'sandwich', pulse: 'linger', status: { id: 'limp', turns: 2 } },
  vhFinger: { motion: 'caress', pulse: 'trickle' }, vhPress: { motion: 'smother', pulse: 'sink' }, vhBig: { motion: 'suck', pulse: 'longCharge' },
  psBless: { motion: 'sway', pulse: 'wave' }, psPray: { motion: 'whisper', pulse: 'linger' }, psConfess: { motion: 'hypno', pulse: 'heartbeat' }, psBig: { motion: 'smother', pulse: 'build', status: { id: 'gazeLocked', turns: 2 } }
};

// 2026-12-17：技の名前と型が合っていなかったものを、名前に合わせて直す（触診が「搾る」・香りが「座る」・鈴が「むにゅっ」など）
Object.assign(SKILL_FX, {
  // 手：にぎにぎ・搾るのは、名前がそうなっている技だけ。手をつなぐ・誘う・教わるは、なでる
  nekoPounce: { motion: 'pop', pulse: 'double' }, nekoUltCenter: { motion: 'caress', pulse: 'build' },
  trnStudy: { motion: 'caress', pulse: 'trickle' }, trnAsk: { motion: 'caress', pulse: 'heartbeat' }, trnSig: { motion: 'caress', pulse: 'wave' },
  idolAsk: { motion: 'caress', pulse: 'heartbeat' }, idolSig: { motion: 'caress', pulse: 'double' }, idolUltLive: { motion: 'caress', pulse: 'build' },
  casWager: { motion: 'caress', pulse: 'double' }, pldStay: { motion: 'caress', pulse: 'linger' }, pldAsk: { motion: 'caress', pulse: 'heartbeat' }, pldSig: { motion: 'caress', pulse: 'heartbeat' },
  hmCall: { motion: 'pop', pulse: 'double' }, gsSpread: { motion: 'pop', pulse: 'trickle' }, vhAsk: { motion: 'caress', pulse: 'heartbeat' },
  thSig: { motion: 'caress', pulse: 'trickle' }, mwFur: { motion: 'caress', pulse: 'trickle' }, gsAsk: { motion: 'caress', pulse: 'trickle' },
  // 香り・匂い：ささやき（吐息のもや）。誘う・構える・追いかけてきて：揺れ
  peachMist: { motion: 'whisper', pulse: 'wave' }, peachTempest: { motion: 'sway', pulse: 'trickle' }, peachBeg: { motion: 'sway', pulse: 'heartbeat' },
  sbAsk: { motion: 'whisper', pulse: 'linger' }, hoStance: { motion: 'sway', pulse: 'double' }, hthLure: { motion: 'sway', pulse: 'heartbeat' }, hthAsk: { motion: 'sway', pulse: 'double' },
  yfAlt: { motion: 'sway', pulse: 'wave' }, yfLook: { motion: 'sway', pulse: 'heartbeat' },
  // 鈴・羽・花びら・ヴェール：揺れ
  dancerBell: { motion: 'sway', pulse: 'double' }, bgCall: { motion: 'sway', pulse: 'double' }, bgSig: { motion: 'sway', pulse: 'double' }, bgAlt: { motion: 'sway', pulse: 'wave' },
  faAlt: { motion: 'sway', pulse: 'wave' }, rbPetal: { motion: 'sway', pulse: 'wave' }, pfPetal: { motion: 'sway', pulse: 'wave' }, pfGarden: { motion: 'sway', pulse: 'wave' }, vdVeil: { motion: 'sway', pulse: 'double' },
  gePose: { motion: 'sway', pulse: 'heartbeat' }, tbAsk: { motion: 'sway', pulse: 'heartbeat' }, smAsk: { motion: 'sway', pulse: 'heartbeat' }, smSig: { motion: 'sway', pulse: 'wave' },
  // 光・魔法・失敗魔法・狐火：溜めて、むわっ
  ofSig: { motion: 'charge', pulse: 'double' }, wsPure: { motion: 'charge', pulse: 'linger' }, faHalo: { motion: 'charge', pulse: 'heartbeat' }, dpSig: { motion: 'charge', pulse: 'double' },
  dpUlt: { motion: 'charge', pulse: 'build' }, dpCenter: { motion: 'charge', pulse: 'longCharge' }, lxReboot: { motion: 'charge', pulse: 'double' }, dpOops: { motion: 'pop', pulse: 'double' },
  ofTrick: { motion: 'pop', pulse: 'double' }, geSig: { motion: 'pop', pulse: 'trickle' },
  // ことば（読み上げ・宣言・言いつけ・反省文・採点・授業）：ささやき
  maidReport: { motion: 'whisper', pulse: 'heartbeat' }, maidDeclare: { motion: 'whisper', pulse: 'heartbeat' }, hmOrder: { motion: 'whisper', pulse: 'heartbeat' }, hmAsk: { motion: 'whisper', pulse: 'linger' },
  saScore: { motion: 'whisper', pulse: 'double' }, prAlt: { motion: 'whisper', pulse: 'linger' }, prAsk: { motion: 'whisper', pulse: 'heartbeat' }, prSig: { motion: 'whisper', pulse: 'double' }, swClass: { motion: 'whisper', pulse: 'wave' },
  // そのほか
  thiefShadow: { motion: 'press', pulse: 'heavy2' }, byBlock: { motion: 'press', pulse: 'double' }, roUmbrella: { motion: 'press', pulse: 'heartbeat' }, psSig: { motion: 'press', pulse: 'linger' },
  gbSnap: { motion: 'bounce', pulse: 'double' }, lxUlt: { motion: 'smother', pulse: 'linger' }, pmAsk: { motion: 'kiss', pulse: 'trickle' },
  wmSplash: { motion: 'kiss', pulse: 'trickle' }, wmSig: { motion: 'kiss', pulse: 'trickle' }, tfAlt: { motion: 'lick', pulse: 'trickle' }
});

/**
 * 技そのものの演出（2026-12-17）：チャームポイントの絵を出さず、その技の道具・魔法で見せる技。
 *   前は「チャームポイントの演出 → 終わってから注射・分身」だった。いまは、当たった瞬間から、その演出が技そのもの。
 *   拍（吸う回数）も、その演出の山（押し子・ひっかき・分身の着地・鎖を引く）に合わせる（battle/combatSkillOwn.js）
 *     inject     注射：ウェブの玉に、注射器がぷすっと刺さって、押し子で薬を送りこむ
 *     injectFall 堕ちるおくすり：堕ち度のハートに注射
 *     seal       札：「禁」の札が飛んできて、管の先に、ぺたっ
 *     peel       札はがし：札が、びりっと破れる
 *     shrink     小さくする魔法：杖の先から星の流れ → 足もとに魔法陣 → しゅるる
 *     scratch    先っぽカリカリ：ネイルで、管の先を 3 回
 *     ring       指わっか：指の輪が、管をゆっくり上下する
 *     tether     首輪・リード・鎖・操り糸：その子の手から主人公へ、桃色の鎖がのびて、拍ごとにくいっと引く
 *     whip       鞭：しなる鞭が、主人公のそばの床を打つ（当てない）
 *     camera     写真：カメラを構えて、ぱしゃっ（画面は光らせない。白いふちと、写真の札）
 *     hud        HUD の演出（2026-12-18。サキュバス学園の子の看板）：左下の管・オーブに、その子のチャームポイントで直接（ui/academyFx.js）
 */
import { ACADEMY_SKILL_OWN } from './academyGirls.js';
import { LAGOON_SKILL_FX } from './lagoonGirls.js';
import { FOUR_SKILL_FX } from './fourGirls.js';
Object.assign(SKILL_FX, LAGOON_SKILL_FX, FOUR_SKILL_FX);   // 花ひらく水の都の 15 人（2026-12-30）・もとは仲間だった 4 人（2026-12-31）
// サキュバス学園（2026-12-31。看板を外した 4 人の、代わりの技）：目で追うライト・鈴の輪・紙袋で前が見えない
Object.assign(SKILL_FX, { fiLight: { motion: 'hypno', pulse: 'wave' }, bmkSuzu: { motion: 'hypno', pulse: 'heartbeat' }, lcBag: { motion: 'smother', pulse: 'linger' }, ssWhisper: { motion: 'whisper', pulse: 'linger' } });
export const SKILL_OWN = {
  niShot: 'inject', niBig: 'inject', niFall: 'injectFall',
  snSeal: 'seal', snBell: 'seal', snPeel: 'peel',
  pmShrink: 'shrink', mmShrink: 'shrink', shrShrink: 'shrink',
  gbScratch: 'scratch',
  fpSig: 'ring', fpAlt: 'ring', fpBig: 'ring',
  geChain: 'tether', lxString: 'tether', ckSig: 'tether', mwAlt: 'tether', geAlt: 'tether', ckAsk: 'tether',
  qsWhip: 'whip',
  mwFlash: 'camera',
  ...ACADEMY_SKILL_OWN   // サキュバス学園の子の看板の技（2026-12-18。HUD に直接：型は 'hud'。ui/academyFx.js）
};
/**
 * 技そのものの演出の、拍の時刻。lead：始まってから 1 拍目まで（秒）・at：1 拍目からの拍・cast：1 拍目の何秒前に、その技のしくみを起こすか
 *   （注射の針が刺さるのは、起こしてから 0.6 秒・カリカリの 1 回目は 0.15 秒 など、それぞれの演出の山に合わせる）
 */
export const OWN_TIMING = {
  inject: { lead: 0.75, at: [0, 0.45, 0.9], cast: 0.6, tailSec: 0.9 },
  injectFall: { lead: 0.75, at: [0, 0.5], cast: 0.6, tailSec: 0.9 },
  seal: { lead: 0.7, at: [0, 0.45], cast: 0.05, tailSec: 0.6 },
  peel: { lead: 0.5, at: [0, 0.3], cast: 0.05, tailSec: 0.6 },
  shrink: { lead: 0.9, at: [0, 0.45, 0.9], cast: 0.1, tailSec: 0.7 },
  scratch: { lead: 0.35, at: [0, 0.42, 0.84], cast: 0.15, tailSec: 0.6 },
  ring: { lead: 0.5, at: [0, 0.5, 1.0], cast: 0.1, tailSec: 0.6 },
  tether: { lead: 0.6, at: [0, 0.5, 1.0], cast: 0, tailSec: 0.6 },
  whip: { lead: 0.55, at: [0, 0.55], cast: 0, tailSec: 0.6 },
  camera: { lead: 0.6, at: [0], cast: 0, tailSec: 0.8 },
  hud: { lead: 0.55, at: [0, 0.45], cast: 0.1, tailSec: 0.7 }   // HUD の演出（サキュバス学園の子）：しくみは 1 拍目の少し前に起こす
};
/** その技が、技そのものの演出を持っていれば、その型 */
export function ownFxOf(skillId) {
  return SKILL_OWN[skillId] ?? null;
}

// [名前の正規表現, 型, その型にする部位（無ければ、どの部位でも）]
const RULES = [
  [/催眠|ペンダント|暗示|まどろみ|魔法陣/, 'hypno'],
  [/吸い付|吸いつ|バキューム|吸引|吸い上げ|吸い出|吸精|ちゅうう|啜/, 'suck'],   // 2026-12-02：吸い付き
  [/舐め|舌|ぺろ|れろ|ねっとり/, 'lick'],   // 2026-12-15：れろぉ
  [/挟|サンド|谷間|太もも|ふともも|ぱふぱふ|閉じ込|はさ/, 'sandwich'],   // 2026-12-02：挟み込み
  [/香り|匂い|嗅/, 'whisper'],   // 2026-12-17：香りは、吐息のもやで（座る・揺れより先に）
  [/搾|しぼり|絞り|しごき|にぎにぎ/, 'milk'],   // 2026-12-15：搾る（2026-12-17：握手・恋人つなぎは搾らない。「握」を外した）
  [/握手|つなぎ|つなぐ|つない/, 'caress'],
  [/座り|敷き|お尻の下|座布団|椅子|特等席|おすわり|ひざの上|満席|お席|玉座|のしかか|尻圧|重み/, 'sit', ['hip', 'thigh', 'all', 'bust']],   // 2026-12-15：ずっしり座る
  [/ふみふみ|踏み|足裏|足置き|かかと|つま先|足払い/, 'tread', ['foot', 'thigh']],   // 2026-12-15：ふみふみ
  [/むにゅ|むぎゅ|ぽふ|ぷりっ|押しつけ|押し付け|埋め|むちむち/, 'squish'],
  [/ゆさゆさ|ぶるん|横揺れ|揺さぶ|揺らし|ゆっさ|たゆん/, 'yusa', ['bust', 'all']],   // 2026-12-17：胸を、左右にゆさゆさ
  [/ぽよん|ぷるん|たぷたぷ|弾力|跳ね|どーん|ビンタ/, 'bounce'],   // 2026-12-15：ぽよんぽよん   // 2026-12-15：むにゅっ
  [/ぐりぐり|すりすり|すりっ|按摩|にゅっこ|腰振り|擦/, 'grind'],
  [/なでなで|よしよし|手招き|指|つなぎ|くすぐり|つんつん|シャッフル|いたずら|つまみ/, 'caress'],
  [/囁|ささや|耳|吐息|ふー|子守唄|声|命令|ほめ|ないしょ|宣告|祈り|お祈り|鐘/, 'whisper'],
  [/キス|キッス|口づけ|ちゅ|唇|舌|舐め|吸/, 'kiss'],
  [/揺れ|ふりふり|ゆら|波|腰|舞|ターン|自慢|ちらり|見せ|流し目|振り返|ポーズ|ウインク|上目/, 'sway'],
  [/挟|ぱふ|谷間|抱擁|抱き|包囲|ホールド|ゆりかご|枕|沈め|飲みこ|檻|玉座|の下|サンド|プレス|尻圧|座り|座布団|椅子|ぎゅ|むぎゅ|くっつ|包容|特等席/, 'smother'],
  [/振り下ろし|ダイブ|踏み|審判|スタンプ|ひざまず/, 'slam'],
  [/ビーム|照準/, 'charge']
];
// 名前で決まらない技：部位ごとの候補から、技の id で決める（同じ子の技が、同じ型ばかりにならないように。2026-12-15）
const ATTR_POOL = {
  bust: ['squish', 'bounce', 'yusa', 'press', 'squish', 'bounce', 'yusa'],   // 2026-12-17：左右のゆさゆさ（yusa）も
  hip: ['sit', 'squish', 'smother'],
  foot: ['tread', 'press'],
  hand: ['caress'],   // 2026-12-17：名前で決まらない手の技は、なでる（搾るのは、名前が「搾る・しごく」の技だけ）
  mouth: ['kiss', 'lick', 'kiss'],
  thigh: ['sandwich']
};
const MOTION_PULSE = { hypno: 'wave', grind: 'trickle', caress: 'trickle', whisper: 'linger', sway: 'wave', smother: 'linger', press: 'heartbeat', slam: 'steady', charge: 'longCharge', kiss: 'double', pop: null, sandwich: 'heartbeat', suck: 'trickle',
  squish: 'heartbeat', sit: 'sink', tread: 'steady', milk: 'build', lick: 'trickle', bounce: 'double', yusa: 'wave' };

/** 文字列の小さなハッシュ（技の id → 候補の番号） */
function hashOf(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** 名前・部位から決まる型（指定の無い技） */
function ruleMotion(skillId, name, attr) {
  const hit = RULES.find(([re, , attrs]) => re.test(name) && (!attrs || attrs.includes(attr)));
  if (hit) return hit[1];
  const pool = ATTR_POOL[attr];
  return pool ? pool[hashOf(String(skillId)) % pool.length] : null;
}

/**
 * その技の演出の型とパルスの型。name：技の名前。def・nums：技の定義・数値
 * @returns {{ motion: string, pulse: string|null, status?: object }}
 */
export function strikeFxOf(skillId, { name = '', def = {}, nums = {} } = {}) {
  const ownFx = ownFxOf(skillId);
  if (ownFx) return { motion: ownFx, pulse: null, own: ownFx };   // 技そのものの演出（チャームポイントの絵は出さない）
  const own = SKILL_FX[skillId];
  if (own) return { pulse: null, ...own };
  const motion = ruleMotion(skillId, name, def.attr) ?? 'pop';
  let pulse = MOTION_PULSE[motion] ?? null;
  // 強さで少し変える：中央・最上位の技は、溜めが長い／経験値を吸う大技は、溜めて吸う
  const fine = motion === 'kiss' || motion === 'caress' || motion === 'grind' || motion === 'suck' || motion === 'lick' || motion === 'milk';   // 細かく吸う型
  if (def.ultimate) pulse = fine ? 'build' : 'longCharge';
  else if (nums.expRate) pulse = fine ? 'trickle' : 'sink';
  // 遠くからの技は、ゆっくり吸うと間延びする：揺れ・ささやきは wave、ほかは heartbeat
  else if ((nums.range ?? 1) >= 3 && (pulse === 'linger' || pulse === 'longCharge')) pulse = motion === 'whisper' ? 'wave' : 'heartbeat';
  return { motion, pulse };
}

/** 演出の型の一覧（テスト・デバッグ用） */
export const STRIKE_MOTIONS = ['pop', 'press', 'smother', 'grind', 'sway', 'hypno', 'kiss', 'whisper', 'caress', 'slam', 'charge', 'sandwich', 'suck', 'squish', 'sit', 'tread', 'milk', 'lick', 'bounce', 'yusa'];

/**
 * 拘束の重いリズムで迫る型（2026-12-02。前は、いつも pop）：その拘束技の名前・部位から。揺れ・催眠などは、押し当ての型に寄せる
 */
export function bindStrikeMotion(skillId, { name = '', def = {} } = {}) {
  const m = SKILL_FX[skillId]?.motion ?? ruleMotion(skillId, name, def.attr) ?? 'press';
  return { sway: 'squish', hypno: 'smother', whisper: 'press', charge: 'press', slam: 'sit', pop: 'press', caress: 'milk' }[m] ?? m;
}
