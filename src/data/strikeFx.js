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
  twaBig: { motion: 'whisper', pulse: 'linger' }, twdBig: { motion: 'whisper', pulse: 'trickle' }, twdLick: { motion: 'kiss', pulse: 'trickle' },
  gooLick: { motion: 'kiss', pulse: 'trickle' }, gooBig: { motion: 'suck', pulse: 'longCharge' },
  pldSuck: { motion: 'suck', pulse: 'trickle' }, pldBig: { motion: 'kiss', pulse: 'linger' },
  // ---- 最後のステージ（2026-12-05。data/stage5Girls.js）：その子の看板に合わせて ----
  qsOrder: { motion: 'whisper', pulse: 'heartbeat' }, qsWhip: { motion: 'charge', pulse: 'double' }, qsLook: { motion: 'sway', pulse: 'linger' }, qsBig: { motion: 'slam', pulse: 'sink', status: { id: 'footTamed', turns: 2 } },
  hcLick: { motion: 'kiss', pulse: 'trickle' }, hcMimic: { motion: 'whisper', pulse: 'double' }, hcBig: { motion: 'suck', pulse: 'linger' },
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

const RULES = [
  [/催眠|ペンダント|暗示|まどろみ|魔法陣/, 'hypno'],
  [/吸い付|吸いつ|バキューム|吸引|吸い上げ|吸い出|吸精|ちゅうう|啜/, 'suck'],   // 2026-12-02：吸い付き
  [/挟|サンド|谷間|太もも|ふともも|ぱふぱふ|閉じ込|はさ/, 'sandwich'],   // 2026-12-02：挟み込み
  [/ぐりぐり|すりすり|すりっ|按摩|にゅっこ|ふみふみ|搾り|しぼり|腰振り|擦/, 'grind'],
  [/なでなで|よしよし|にぎにぎ|しごき|握手|手招き|指|つなぎ|くすぐり|つんつん|シャッフル|いたずら|つまみ/, 'caress'],
  [/囁|ささや|耳|吐息|ふー|子守唄|声|命令|ほめ|ないしょ|宣告|祈り|お祈り|鐘/, 'whisper'],
  [/キス|口づけ|ちゅ|唇|舌|舐め|吸/, 'kiss'],
  [/揺れ|ふりふり|ゆら|波|腰|舞|ターン|自慢|ちらり|見せ|流し目|振り返|ポーズ|ウインク|上目/, 'sway'],
  [/挟|ぱふ|谷間|抱擁|抱き|包囲|ホールド|ゆりかご|枕|沈め|飲みこ|檻|玉座|の下|サンド|プレス|尻圧|座り|座布団|椅子|ぎゅ|むぎゅ|くっつ|包容|特等席/, 'smother'],
  [/振り下ろし|ダイブ|踏み|審判|スタンプ|ひざまず/, 'slam'],
  [/ビーム|照準/, 'charge']
];
const ATTR_MOTION = { bust: 'press', hip: 'smother', foot: 'press', hand: 'caress', mouth: 'kiss', thigh: 'sandwich' };
const MOTION_PULSE = { hypno: 'wave', grind: 'trickle', caress: 'trickle', whisper: 'linger', sway: 'wave', smother: 'linger', press: 'heartbeat', slam: 'steady', charge: 'longCharge', kiss: 'double', pop: null, sandwich: 'heartbeat', suck: 'trickle' };

/**
 * その技の演出の型とパルスの型。name：技の名前。def・nums：技の定義・数値
 * @returns {{ motion: string, pulse: string|null, status?: object }}
 */
export function strikeFxOf(skillId, { name = '', def = {}, nums = {} } = {}) {
  const own = SKILL_FX[skillId];
  if (own) return { pulse: null, ...own };
  const motion = RULES.find(([re]) => re.test(name))?.[1] ?? ATTR_MOTION[def.attr] ?? 'pop';
  let pulse = MOTION_PULSE[motion] ?? null;
  // 強さで少し変える：中央・最上位の技は、溜めが長い／経験値を吸う大技は、溜めて吸う
  if (def.ultimate) pulse = motion === 'kiss' || motion === 'caress' || motion === 'grind' || motion === 'suck' ? 'build' : 'longCharge';
  else if (nums.expRate) pulse = motion === 'grind' || motion === 'caress' || motion === 'kiss' || motion === 'suck' ? 'trickle' : 'sink';
  // 遠くからの技は、ゆっくり吸うと間延びする：揺れ・ささやきは wave、ほかは heartbeat
  else if ((nums.range ?? 1) >= 3 && (pulse === 'linger' || pulse === 'longCharge')) pulse = motion === 'whisper' ? 'wave' : 'heartbeat';
  return { motion, pulse };
}

/** 演出の型の一覧（テスト・デバッグ用） */
export const STRIKE_MOTIONS = ['pop', 'press', 'smother', 'grind', 'sway', 'hypno', 'kiss', 'whisper', 'caress', 'slam', 'charge', 'sandwich', 'suck'];

/**
 * 拘束の重いリズムで迫る型（2026-12-02。前は、いつも pop）：その拘束技の名前・部位から。揺れ・催眠などは、押し当ての型に寄せる
 */
export function bindStrikeMotion(skillId, { name = '', def = {} } = {}) {
  const m = SKILL_FX[skillId]?.motion ?? RULES.find(([re]) => re.test(name))?.[1] ?? ATTR_MOTION[def.attr] ?? 'press';
  return { sway: 'press', hypno: 'smother', whisper: 'press', charge: 'press', slam: 'smother', pop: 'press', caress: 'grind' }[m] ?? m;
}
