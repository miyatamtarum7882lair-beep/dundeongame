// File: src/data/stage2Girls.js
// ステージ 2（甘い香りの草原）の 10 人（2026-11-21。docs/stage2/design.md）の、技の定義・技の数値・しくみの数値。
//   skills.js（STAGE2_SKILL_DEFS）と balance.js（STAGE2_SKILL_NUMS → B.skills、STAGE2_GIRL_CFG → B.girls）に足す
//   しくみは battle/girls/<子のID>.js。おひめさまの分身（princessClone）は、おひめさまの kit を使う

const V = { category: 'special' };
const big = (attr, se = 'deepDrainKiss') => ({ ...V, attr, fx: 'embrace', se, motion: 'skill_signature', windupSe: 'warning' });
const ult = (attr, se = 'deepDrainKiss') => ({ ...big(attr, se), ultimate: true });
const pose = (attr, motion = 'charm') => ({ ...V, attr, fx: 'pose', se: 'warning', motion });
const ask = (attr) => ({ ...V, attr, fx: 'pose', se: 'temptAccept', motion: 'charm', resist: 'dodge' });
const sig = (attr, label, extra = {}) => ({ ...pose(attr, 'skill_signature'), windupSe: 'warning',
  setup: { kind: 'strike', pattern: 'charm', charm: attr, delay: 2, mpRate: P(0.12), attr, label, awake: { mpRate: P(0.2) }, ...extra } });

// ステージ 2 の子の攻めの強さ（吸う量の倍率。技の mpRate・expRate と、看板の攻めの mpRate に掛ける）。
//   ステージ 1 より先のステージなので、攻めだけを強くする（守り・HP は変えない）。自動プレイ（Lv5000）で合わせる
export const STAGE2_POWER = 1.5;
// 拘束を選ぶ重みの倍率（いまは 1。上げると、ボットは抜け出すあいだ技を受けないので、かえって果てにくくなった）
export const STAGE2_BIND_WEIGHT = 1;
// 連携：ほかの子を助けるしくみ（眠らせた・手をつないだ・壁ぎわに追いこんだ）のあいだ、ほかの子が技（special）を選ぶ重みの倍率
export const STAGE2_ALLY_SKILL = 2;
const P = (x) => Math.round(x * STAGE2_POWER * 1000) / 1000;

// ---- 技の定義（構造。書式は data/skills.js の先頭） ----
export const STAGE2_SKILL_DEFS = {
  // ねこみみメイド（手・口・胸）：盗む
  nekoPunch: { category: 'attack', attr: 'hand', fx: 'hit', se: 'pamperPat' },
  nekoRub: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'bustRub' },
  nekoSnatch: { ...V, attr: 'hand', fx: 'hit', se: 'pamperPat', motion: 'skill_signature' },
  nekoLick: { ...V, attr: 'mouth', fx: 'kiss', se: 'kissAir', motion: 'attack_down' },
  nekoAll: big('hand'),
  nekoAsk: ask('hand'),
  nekoSig: sig('hand', 'ねこの手のいたずら'),
  nekoPounce: { ...V, attr: 'hand', fx: 'hit', se: 'pamperPat', motion: 'attack_side' },
  nekoUltFeast: ult('mouth'),
  nekoUltCenter: ult('hand'),

  // あしうら小悪魔（足）：転ばせて、にゅっこにゅっこ
  soleTap: { category: 'attack', attr: 'foot', fx: 'stomp', se: 'heelStep' },
  soleClamp: { category: 'bind', attr: 'foot', fx: 'embrace', se: 'footPress' },
  soleSpillBind: { category: 'bind', attr: 'foot', fx: 'embrace', se: 'footPress' },   // こぼれ拘束（2026-11-29）
  soleTrip: { ...V, attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'attack_side', status: { id: 'pinned', turns: 1, chance: 1 } },
  soleShow: pose('foot'),
  soleNyukko: big('foot', 'footPress'),
  soleAsk: ask('foot'),
  soleSig: sig('foot', 'あしうらスタンプ'),
  soleTickle: { ...V, attr: 'foot', fx: 'stomp', se: 'heelStep', motion: 'attack_down' },
  soleUltMassage: ult('foot', 'footPress'),
  soleUltCenter: ult('foot', 'footPress'),
  // イベント「お花畑のあしうら按摩屋さん」：誘い（選択肢だけ）と、3 つのコース
  soleSalon: { ...ask('foot'), eventOnly: true },
  releaseAsk: { ...ask('all'), eventOnly: true },
  companionLure: { ...ask('all'), eventOnly: true },
  fallenRite: { ...ask('all'), eventOnly: true },
  keptAsk: { ...ask('all'), eventOnly: true },    // 勝っていたのに、負けにいく（選択肢だけ。2026-12-05）
  sellAsk: { ...ask('all'), eventOnly: true },    // 仲間の居場所を売る（選択肢だけ。2026-12-05）
  pledgeAsk: { ...ask('all'), eventOnly: true },   // 二度と倒せなくなる約束（選択肢だけ。2026-12-05。combatTease.js）
  surrenderAsk: { ...ask('all'), eventOnly: true },   // 降参のふり（選択肢だけ。2026-12-07。combatHunt.js）
  hungryAsk: { ...ask('all'), eventOnly: true },
  pactAsk: { ...ask('mouth'), eventOnly: true }, pactOrder: { ...ask('all'), eventOnly: true },   // 誓いの契約（選択肢だけ。2026-12-12。combatRefTricks.js）
  lockAsk: { ...ask('all'), eventOnly: true }, lockTribute: { ...ask('all'), eventOnly: true },   // おあずけの鍵・貢ぎ物（選択肢だけ。2026-12-12）      // お腹を空かせた子（選択肢だけ。2026-12-07）
  milkAsk: { ...ask('bust'), eventOnly: true },
  allyCareAsk: { ...ask('all'), eventOnly: true },     // エロ味方の誘い（選択肢だけ。2026-12-10。combatLewdAlly.js）
  allyBustAsk: { ...ask('bust'), eventOnly: true },
  allyMassageAsk: { ...ask('hand'), eventOnly: true },
  allyHomeAsk: { ...ask('all'), eventOnly: true },
  allyLoungeAsk: { ...ask('all'), eventOnly: true },   // セーフティルームのエロ味方（2026-12-14。combatSafeLounge.js）
  allyTeaAsk: { ...ask('hand'), eventOnly: true },     // エロ味方の技の誘い（選択肢だけ。2026-12-11。combatLewdAllyTech.js）
  allyDareAsk: { ...ask('bust'), eventOnly: true },
  allySparAsk: { ...ask('hand'), eventOnly: true },
  allyReleaseAsk: { ...ask('hand'), eventOnly: true },   // こっそり出しちゃお（2026-12-11）
  allyLoveAsk: { ...ask('hand'), eventOnly: true },      // 恋人ねこちゃん（2026-12-12）：恋人ごっこ・デート
  allyDateAsk: { ...ask('hand'), eventOnly: true },
  chargeAsk: { ...ask('mouth'), eventOnly: true },   // 必殺の溜めの最中の誘い（選択肢だけ。2026-12-08。combatHeroFinisher.js）       // ママのミルク（選択肢だけ。2026-12-08。combatMilk.js）
  dealAsk: { ...ask('all'), eventOnly: true },     // 寸止め中の、無茶なおねだり（選択肢だけ。2026-12-05）   // 献上を見せつけられる（選択肢だけ。2026-12-05。combatCompanionEvents.js）   // 仲間が捕まった瞬間の誘い（選択肢だけ。どの子も。2026-12-03。combatCompanion.js）   // 暴発のあと：出しきりの誘い（選択肢だけ。どの子も。combatRelease.js）
  soleCourse1: { ...big('foot', 'heelStep'), eventOnly: true },
  soleCourse2: { ...big('foot', 'footPress'), eventOnly: true },
  soleCourse3: { ...big('foot', 'footPress'), eventOnly: true, noEdge: true },

  // セクシーバニー（胸。ユニーク）：直線のビーム。近いほど痛い
  bunnyBow: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'bustRub' },
  bunnyEscort: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain' },
  bunnyBeam: { ...pose('bust', 'attack_down'), windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'area', area: { shape: 'line', len: 7 }, delay: 1, mpRate: P(0.07), attr: 'bust', label: 'セクシービーム' } },
  bunnyPull: { ...pose('bust'), setup: { kind: 'push', pull: true, n: 2, label: 'もう少し、お近くへ', attr: 'bust' } },
  bunnyZero: big('bust', 'pafuDrain'),
  bunnyAsk: ask('bust'),
  bunnySig: sig('bust', '胸元の照準'),
  bunnyWide: { ...pose('bust', 'skill_signature'), windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'area', area: { shape: 'cone', len: 5 }, delay: 1, mpRate: P(0.08), attr: 'bust', label: '拡散セクシービーム' } },
  bunnyUltFull: ult('bust', 'pafuDrain'),
  // イベント「ショータイム」：ご案内（選択肢だけ）と、3 つの幕
  bunnyShow: { ...ask('bust'), eventOnly: true },
  bunnyAct1: { ...big('bust', 'pafuDrain'), eventOnly: true },
  bunnyAct2: { ...big('bust', 'pafuDrain'), eventOnly: true },
  bunnyAct3: { ...big('bust', 'pafuDrain'), eventOnly: true, noEdge: true },
  bunnyUltCenter: ult('bust', 'pafuDrain'),

  // 見習いサキュバス（手・胸）：自信で大胆に。近くの子の技をまねる
  trnTouch: { category: 'attack', attr: 'hand', fx: 'hit', se: 'pamperPat' },
  trnHold: { category: 'bind', attr: 'hand', fx: 'embrace', se: 'pafuDrain' },
  trnStudy: { ...pose('hand'), status: { id: 'weakExposed', turns: 2, chance: 1 } },
  trnShow: pose('bust'),
  trnFirst: big('bust', 'pafuDrain'),
  trnAsk: ask('hand'),
  trnSig: sig('hand', 'お勉強の成果'),
  trnBold: { ...V, attr: 'bust', fx: 'embrace', se: 'bustRub', motion: 'attack_down' },
  trnUltGrad: ult('bust', 'pafuDrain'),
  // イベント「実習のお願い」：お願い（選択肢だけ）。練習は、彼女がもともと持っている技で
  trnLesson: { ...ask('hand'), eventOnly: true },
  trnUltCenter: ult('hand'),

  // おっぱいお姉さん（胸）：眠らせる・甘えさせる
  boPat: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'bustRub' },
  boPillow: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain' },
  boLullaby: { ...pose('bust'), status: { id: 'inattentive', turns: 2, chance: 1 } },   // うとうと（拘束の抜けにくさは変えない）
  boHug: { ...pose('bust'), setup: { kind: 'push', pull: true, n: 1, label: 'おいで？', attr: 'bust' } },
  boPafu: big('bust', 'pafuDrain'),
  boAsk: ask('bust'),
  boSig: { ...pose('bust', 'skill_signature'), windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'rhythm', mpRate: P(0.12), attr: 'bust', label: 'ねんねの子守唄', awake: { mpRate: P(0.2) } } },
  boDeep: { ...pose('bust'), status: { id: 'pinned', turns: 2, chance: 1 } },   // 眠り：動けない（拘束の抜けにくさは変えない）
  boUltCradle: ult('bust', 'pafuDrain'),
  boUltCenter: ult('bust', 'pafuDrain'),

  // お尻お姉さん（尻。ユニーク）：構えて、返す
  hoBump: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipStroke' },
  hoSit: { category: 'bind', attr: 'hip', fx: 'embrace', se: 'hipStroke' },
  hoStance: { ...pose('hip', 'skill_signature'), status: { id: 'gazeLocked', turns: 1 } },   // 2026-12-01：突き出されたお尻に見とれる
  hoShow: pose('hip'),
  hoCounter: { ...V, attr: 'hip', fx: 'hit', se: 'hipBounce', motion: 'attack_down' },
  hoPunish: big('hip', 'hipStroke'),
  hoAsk: ask('hip'),
  hoSig: sig('hip', 'お尻のお仕置き'),
  hoTease: pose('hip'),
  // おしりでふういん♡（2026-11-23）：大きなお尻で覆いかぶさって、主人公のスキルを封印する（強い技なので予告あり）
  hoSeal: { ...V, attr: 'hip', fx: 'embrace', se: 'hipBounce', motion: 'skill_signature', windupSe: 'warning' },
  hoUltCrush: ult('hip', 'hipStroke'),
  hoUltCenter: ult('hip', 'hipStroke'),

  // お尻シーフ（尻）：行き止まりと入れ替え
  hthPush: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipStroke' },
  hthBlock: { category: 'bind', attr: 'hip', fx: 'embrace', se: 'hipStroke' },
  hthLure: pose('hip'),
  hthSwap: pose('hip', 'attack_side'),
  hthWall: big('hip', 'hipStroke'),
  hthAsk: ask('hip'),
  hthSig: sig('hip', 'お尻で通せんぼ'),
  hthTrap: { ...pose('hip'), status: { id: 'footTamed', turns: 1 } },   // 2026-12-01：仕掛けに気を取られて、足もとがおぼつかない
  hthUltPress: ult('hip', 'hipStroke'),
  hthUltCenter: ult('hip', 'hipStroke'),
  // イベント限定技（お尻シーフのイベント「お尻を追いかけて」）：誘い「許して～♡」を断らない・黙っていると、入れ替えて、お尻で搾り取る
  hthHame: { ...big('hip', 'hipStroke'), resist: 'dodge', eventOnly: true, noEdge: true, densityBurst: { flat: 400, pct: 0.3 } },   // 濃さ：1 回ごとに +400 と、いまの濃さの 30%（MP に関係なく。拍に分けて）

  // にぎにぎアイドル（手）：手をつないで離さない・顔を観察
  idolShake: { category: 'attack', attr: 'hand', fx: 'hit', se: 'pamperPat' },
  idolNigi: { category: 'bind', attr: 'hand', fx: 'embrace', se: 'pamperPat' },
  idolHold: { ...pose('hand'), se: 'heartPop' },
  idolWhisper: { ...V, attr: 'hand', fx: 'blowKiss', se: 'kissAir', motion: 'charm' },
  idolFansa: big('hand', 'pamperPat'),
  idolAsk: ask('hand'),
  idolSig: sig('hand', 'ファンサの握手'),
  idolWink: pose('hand'),
  idolUltLive: ult('hand', 'pamperPat'),
  idolUltCenter: ult('hand', 'pamperPat'),

  // むちももバニー（足）：やさしく刻む（永続デバフ）
  tbTouch: { category: 'attack', attr: 'foot', fx: 'embrace', se: 'footPress' },
  tbPillow: { category: 'bind', attr: 'foot', fx: 'embrace', se: 'footPress' },
  tbSqueeze: { ...V, attr: 'foot', fx: 'embrace', se: 'footPress', motion: 'attack_down' },
  tbShow: pose('foot'),
  tbCarve: big('foot', 'footPress'),
  tbAsk: ask('foot'),
  tbSig: sig('foot', 'むちもものおひざ'),
  tbSoothe: pose('foot'),
  tbUltForget: ult('foot', 'footPress'),
  tbUltCenter: ult('foot', 'footPress'),

  // おひめさま（口。ボス）：分身・バキュームキス。拘束も口（2026-11-23。前は胸の抱擁）
  himeKiss: { category: 'attack', attr: 'mouth', fx: 'kiss', se: 'kissAir' },
  himeEmbrace: { category: 'bind', attr: 'mouth', fx: 'kiss', se: 'vacuumKiss' },
  himeSplit: pose('mouth', 'skill_signature'),
  himeSwap: pose('mouth'),
  himeVacuum: big('mouth', 'vacuumKiss'),
  himeAsk: ask('mouth'),
  himeFeast: ult('mouth', 'vacuumKiss'),
  himeSig: sig('mouth', '姫の口づけ'),
  himeGrace: pose('mouth'),
  himeUltCenter: ult('mouth', 'vacuumKiss')
};

// ---- 技の数値（balance.js の skills に足す） ----
const atk = (mp = 0.04) => ({ hpRate: 0.03, mpRate: mp, range: 1 });
const bind = (mp = 0.1) => ({ mpRate: mp, range: 1 });
const ranged = (mp, range, charm = 12, evade = 0.2) => ({ mpRate: mp, range, evade, allyCharm: charm });
const bigN = (mp = 0.44, range = 1) => ({ mpRate: mp, expRate: 0.05, range });
const askN = () => ({ mpRate: 0.06, range: 3, evade: 0.1, allyCharm: 18 });
const ultN = (mp = 0.34, range = 1) => ({ mpRate: mp, expRate: 0.05, range, windup: true, evade: 0.1, allyCharm: 30 });
const center = (mp = 0.62, range = 1) => ({ mpRate: mp, expRate: 0.07, range });

const RAW_NUMS = {
  nekoPunch: atk(), nekoRub: bind(), nekoSnatch: { mpRate: 0.05, range: 1 }, nekoLick: { mpRate: 0.07, range: 1 },
  nekoAll: bigN(), nekoAsk: askN(), nekoSig: { range: 4 }, nekoPounce: ranged(0.06, 3, 10), nekoUltFeast: ultN(), nekoUltCenter: center(),

  soleTap: atk(), soleClamp: bind(), soleSpillBind: bind(), soleTrip: { mpRate: 0.03, range: 2, evade: 0.25 }, soleShow: ranged(0.05, 3, 14),
  soleNyukko: bigN(0.46), soleAsk: askN(), soleSig: { range: 4 }, soleTickle: { mpRate: 0.08, range: 1 },
  soleUltMassage: ultN(0.36), soleUltCenter: center(),
  soleSalon: askN(), releaseAsk: askN(), companionLure: askN(), fallenRite: askN(), keptAsk: askN(), sellAsk: askN(), pledgeAsk: askN(), dealAsk: askN(), surrenderAsk: askN(), hungryAsk: askN(), pactAsk: askN(), pactOrder: askN(), lockAsk: askN(), lockTribute: askN(), milkAsk: askN(), allyCareAsk: askN(), allyTeaAsk: askN(), allyDareAsk: askN(), allySparAsk: askN(), allyReleaseAsk: askN(), allyLoveAsk: askN(), allyDateAsk: askN(), allyBustAsk: askN(), allyMassageAsk: askN(), allyHomeAsk: askN(), allyLoungeAsk: askN(), chargeAsk: askN(), soleCourse1: { mpRate: 0.2, expRate: 0.06, range: 1 }, soleCourse2: { mpRate: 0.3, expRate: 0.08, range: 1 }, soleCourse3: { mpRate: 0.6, expRate: 0.14, range: 1 },

  bunnyBow: atk(0.045), bunnyEscort: bind(0.11), bunnyBeam: { range: 7 }, bunnyPull: { range: 3 },
  bunnyZero: bigN(0.48), bunnyAsk: askN(), bunnySig: { range: 4 }, bunnyWide: { range: 5 }, bunnyUltFull: ultN(0.36), bunnyUltCenter: center(),
  bunnyShow: { ...askN(), range: 8 }, bunnyAct1: { mpRate: 0.22, expRate: 0.06, range: 8 }, bunnyAct2: { mpRate: 0.32, expRate: 0.08, range: 8 }, bunnyAct3: { mpRate: 0.6, expRate: 0.14, range: 8 },

  trnTouch: atk(), trnHold: bind(), trnStudy: ranged(0.03, 3, 6), trnShow: ranged(0.05, 3, 14),
  trnFirst: bigN(0.46), trnAsk: askN(), trnLesson: askN(), trnSig: { range: 4 }, trnBold: { mpRate: 0.08, range: 1 }, trnUltGrad: ultN(), trnUltCenter: center(),

  boPat: atk(), boPillow: bind(0.09), boLullaby: ranged(0.03, 3, 8), boHug: { range: 3 },
  boPafu: bigN(0.46), boAsk: askN(), boSig: { range: 4 }, boDeep: ranged(0.03, 3, 8), boUltCradle: ultN(), boUltCenter: center(),

  hoBump: atk(0.045), hoSit: bind(0.11), hoStance: { mpRate: 0.02, range: 3 }, hoShow: ranged(0.06, 3, 16), hoCounter: { mpRate: 0.09, range: 1 },
  hoPunish: bigN(0.5), hoAsk: askN(), hoSig: { range: 4 }, hoTease: ranged(0.07, 3, 18), hoSeal: { mpRate: 0.08, range: 2 }, hoUltCrush: ultN(0.36), hoUltCenter: center(),

  hthPush: atk(), hthBlock: bind(), hthLure: ranged(0.05, 4, 14), hthSwap: { mpRate: 0.03, range: 1 },
  hthWall: bigN(0.46), hthAsk: askN(), hthSig: { range: 4 }, hthTrap: { mpRate: 0.02, range: 3 }, hthUltPress: ultN(), hthUltCenter: center(), hthHame: { mpRate: 0.6, expRate: 0.3, range: 1 },

  idolShake: atk(), idolNigi: bind(), idolHold: { mpRate: 0.03, range: 1, evade: 0.2 }, idolWhisper: { mpRate: 0.05, range: 1 },
  idolFansa: bigN(0.46), idolAsk: askN(), idolSig: { range: 4 }, idolWink: ranged(0.05, 3, 14), idolUltLive: ultN(), idolUltCenter: center(),

  tbTouch: atk(0.035), tbPillow: bind(0.08), tbSqueeze: { mpRate: 0.06, range: 1 }, tbShow: ranged(0.04, 3, 12),
  tbCarve: bigN(0.4), tbAsk: askN(), tbSig: { range: 4 }, tbSoothe: ranged(0.03, 2, 8), tbUltForget: ultN(0.32), tbUltCenter: center(0.56),

  himeKiss: atk(0.05), himeEmbrace: bind(0.12), himeSplit: { range: 6 }, himeSwap: { range: 6 },
  himeVacuum: bigN(0.5), himeAsk: askN(), himeFeast: ultN(0.4), himeSig: { range: 4 }, himeGrace: ranged(0.06, 3, 16), himeUltCenter: center(0.66)
};

// 攻めの強さ（STAGE2_POWER）を掛けたもの
export const STAGE2_SKILL_NUMS = Object.fromEntries(Object.entries(RAW_NUMS).map(([id, n]) => [id, {
  ...n, ...(n.mpRate != null ? { mpRate: P(n.mpRate) } : {}), ...(n.expRate != null ? { expRate: P(n.expRate) } : {})
}]));

// ---- しくみの数値（balance.js の girls に足す） ----
export const STAGE2_GIRL_CFG = {
  nekoMaid: {
    // 絶頂のあと、主人公から移った力の使い道（2026-11-23。battle/girls/aftermath.js）
    after: { chance: 0.8, range: 7, max: 3, share: 0.3, keepBoost: 0.3 },   // 配る：range マス以内の max 人へ、吸った量の share ずつ。いなければ自分が強く
    flow: 'whim',   // 技で果てる流れ：気まぐれ（data/climaxFlows.js）
    burstAim: { skills: ['nekoLick'], minMul: 4, chance: 0.5, weightMul: 4 },   // 暴発させる子：ぺろっ
    // つまみ食い（主人公につく。0〜100）：盗むたびに上がる。80 で「ぜんぶもらうにゃ」
    snack: { max: 100, steal: 15, lick: 5, hitDown: 8, allAt: 80, fastMul: 1.5 },
    // つまみ食い（2026-11-27。前は MP を盗んで、倒すと返った）：経験値を expRate（技の expRate と同じ物差し）だけ、直接つまみ食いする。
    //   punchChance：ねこパンチでつまみ食いする確率。shareDist：シーフ系統へ分け前を渡す距離・渡すと吸う量 +shareMul
    steal: { expRate: 0.02, punchChance: 0.25, punchChanceUp: 0.4, shareDist: 3, shareMul: 0.12, maxShare: 5, fleeSteps: 2, allBeatsPer: 1, allBeatsMax: 6 }
  },
  soleImp: {
    // 絶頂のあと、主人公から移った力の使い道（2026-11-23。battle/girls/aftermath.js）
    after: { chance: 0.75, marks: 2, delay: 2, mpRate: 0.2 },   // 刻む：光る足あとを marks 組（delay ターン後から）。吸う量 mpRate ×(1 + k)
    flow: 'stomp',   // 技で果てる流れ：踏みつけ拍子（data/climaxFlows.js）
    // 踏みこぼし（2026-11-23。battle/combatSpill.js）：足の技でほぐされると、主人公の経験値がこぼれて床に落ちる（1 粒 = いまのレベルの unitRate の段数）。
    //   perHit：技ごとの粒の数（chance：そのうち、こぼれる確率）／course：按摩屋さんのコースごと／looseBonus：ほぐれがこの値以上で +1 ずつ（ウェブ「こぼれやすい体」で leakyAt も）
    //   spread：主人公から何マスに落ちるか（2026-11-29：床に置ける粒の上限 maxOnMap は、なくした）／web：加護（拠点の強化の段）もこぼれる確率（最後のコース・奥義・にゅっこにゅっこ（ウェブ））・その階で perFloor まで
    //   pick：拾ったときに進むウェブの点（selfMul：あしうら小悪魔が拾うと、この倍）／seek：拾いに行くマス数と確率（あしうら小悪魔・ほかの子・ウェブ「みんなで拾おっ」）
    //   lifeTurns：こぼれ経験値は、このターン数で床にしみこんで消える（スキル・ノードは消えない）
    //   gapSec：拍が足りない技（1 拍の技など）で、2 つ目からこぼれる間隔（等間隔）
    //   2026-11-28：1 つぶん（unitRate）を split 粒に分けて、広く（spread）まき散らす（総量は同じ）。
    //     同じマスに落ちた粒は、ひとつにまとまって大きくなる（小→中→大。mergeChance：もうある雫のマスへ落ちる確率）
    //   by（2026-11-28）：あしうら小悪魔のほかに、まき散らさせる子（脚・お尻で押しつぶす子）。技 → [何つぶん, 確率, 言葉]。最後の拍で
    //   2026-11-29：4 段目「特大」（同じマスに hugeAt 粒から）。特大を飲み込んだ子は ×hugeMul で育つ
    spill: { unitRate: 0.005, spread: [2, 6], spreadMore: 3, split: 4, mergeChance: 0.25, hugeAt: 4, hugeMul: 1.25,
      // 2026-11-29：まき散らしの技を受けて climaxPrimeTurns ターンのうちに果てると、絶頂のドレインのたびに climaxSpill.n つぶん（chance・能力は pieceChance）
      //   倒れたら、まわり range マスの子が、床の雫を回収していく（tickSec ごとに perTick 粒。ゴクッは gulpEvery 粒に 1 回）
      climaxPrimeTurns: 8, climaxSpill: { n: 1, chance: 0.85, pieceChance: 0.05 },
      // こぼれ技（2026-11-29。data/spillSkills.js）：我慢は最大値の mpCap まで。経験値は直接吸わず、必ずこぼれる（base つぶん。能力は pieceChance）
      //   こぼれ技で果てると、絶頂のドレインのたびに climaxN つぶん（必ず・能力は climaxPiece）。連鎖のぶん +climaxPerChain
      //   連鎖：chainTurns ターン以内に、またこぼれ技が決まると +1（maxChain まで）。連鎖ごとに：こぼれ +1・能力 +piecePer・その子の吸う量 ×boostPer・
      //     こぼれ技を選びやすい（×1 + weightPer × 連鎖）・その技の部位に「◯◯に弱い」+weakPer%。exposeAt 連鎖で「吸われやすい」、habitAt 連鎖で専用デバフ「こぼれ癖」
      // 2026-12-06：こぼれ技以外のこぼれ（ほかの子の技・組み合わせ技・絶頂のまき散らし・粘液・技の作り替え・限界）は、確率を other 倍に（こぼれは、こぼれ技の見せ場に）
      //   2026-12-06（2 回目）：まだ多かったので、さらに下げた。ranged：遠くからの弾（恋わずらいの連続・背後・挟み撃ち・飛びつき・唇の雨）・dir：攻撃の向きの効果
      //   rangedSkill：離れたところから決まったこぼれ技は、この確率でしかこぼれない（となりからなら、いつも）
      other: { strike: 0.22, combo: 0.2, climax: 0.25, area: 0.3, skillFx: 0.3, girlCombo: 0.35, limit: 0.35, ranged: 0.15, dir: 0.3, rangedSkill: 0.45 },
      spillSkill: { mpCap: 0.03, base: 1, pieceChance: 0.15, climaxN: 3, climaxPiece: 0.15, climaxPerChain: 2,
        chainTurns: 7, maxChain: 6,   // 2026-11-29：4 → 7（4 ターンでは、次のこぼれ技に間に合わないことがほとんどだった）。こぼれるたびに、猶予は戻る
        piecePer: 0.15, boostPer: 1.08, weightPer: 0.8, weakPer: 4, exposeAt: 3, exposeTurns: 3, habitAt: 5,
        // 2026-12-06：こぼれ技が決まると、その子は次の番も同じ技を続けて使う（連鎖 n のときの確率 repeat[n-1]。最後の値より先は、その値）。
        //   連鎖のボーナス：こぼれる量 +perChain × (連鎖-1)・その子のウェブ +webPts × (連鎖-1)（3 つのゾーンに）
        repeat: [1, 0.85, 0.7, 0.55, 0.4], perChain: 2, webPts: 2 },
      // こぼれ拘束（2026-11-29。data/spillSkills.js の SPILL_BINDS）：果てない拘束（我慢は ×mpMul しか削れず、最大値の mpKeep より下がらない。経験値は吸わない）。
      //   everySec 秒ごとに、こぼれる（1 + 経過 growSec 秒ごとに +1。nMax まで）。能力は pieceChance（1 回ごと +piecePerTick）
      //   web（黒い粘液の子）：webChance でノードも（1 回の拘束で webMax まで）。maxSec 秒で、満足して離す。拘束に加わっていない子は、seekRange マスの雫を拾いに来る
      // 2026-11-29：拾いに来る子は、ゆっくり（stepEvery 回の番に 1 歩。拘束中の番は 0.5 秒ごと・glideSec 秒かけて歩く）。
      //   talkEverySec 秒ごとに、だれかがしゃべる（binderEvery 回に 1 回は、拘束している子）
      spillBind: { mpMul: 0.2, mpKeep: 0.15, everySec: 2, growSec: 4, nMax: 3, pieceChance: 0.06, piecePerTick: 0.02, webChance: 0.45, webMax: 4, maxSec: 16, seekRange: 10,
        stepEvery: 2, glideSec: 0.9, talkEverySec: 2, binderEvery: 3,
        // こぼれ拘束を持つ子のスキルウェブ（2026-11-29。combatSpill.spillBindBoost）：k = 開いたノードの割合 × openK ＋ 回り終えた周 × lapK（max まで）
        //   こぼれる量 +floor(k × nPer)・長く +k × secPer 秒・能力 +k × piecePer・呼ぶ +k × callPer マス・k ≥ fastAt で間隔 -1 秒・k ≥ nodeAt でノードまで（webChance・webMax）
        webBoost: { openK: 1, lapK: 0.35, max: 3, nPer: 1, secPer: 3, piecePer: 0.05, callPer: 2, fastAt: 1.5, nodeAt: 1, webChance: 0.25, webMax: 2 },
        // 壁ぎわで捕まった（2026-11-29。combatGirls.heroAtWall）：こぼれる量 +nAdd・長く +secAdd 秒・能力 +pieceAdd・間隔 -everyCut 秒・呼ぶ +callAdd マス
        wall: { nAdd: 1, secAdd: 4, pieceAdd: 0.08, everyCut: 1, callAdd: 3 },
        // 小さくされているあいだのこぼれ拘束（2026-11-29。だれの拘束でも）：こぼれる量 +nAdd（さらに、まき散らし ×shrinkSpillMul）・長く +secAdd・能力 +pieceAdd・
        //   ノードも webChance（webMax まで）。小さくする魔女自身の拘束なら、さらに witch のぶん（間隔 everySec 秒・まわりを呼ぶ +callRange）
        small: { nAdd: 1, secAdd: 4, pieceAdd: 0.12, webChance: 0.3, webMax: 2, witch: { nAdd: 1, everySec: 1, secAdd: 2, callRange: 4 } } },
      // こぼれ連鎖の大技（2026-11-29）：連鎖 habitAt で「ぜんぶ搾り出す」を構える（次のターン）。隣にいれば n つぶん＋能力 pieces こ。離れるか、叩けば止まる
      finale: { n: 4, pieces: 3 },
      // 組み合わせ技のまき散らし（2026-11-29。combatSpill.spillComboHit・spillComboFinish）：前は、データに「こぼす」効果がある組しか、こぼれなかった。
      //   一撃ごと：hitChance（データにこぼす効果がある組は 0）＋ こぼせる子 1 人ごとに spillerHit で 1 つぶん
      //   決め：finishN（同じく）＋ こぼせる子 1 人ごとに spillerFinish つぶん。こぼせる子がいれば、こぼれ連鎖に数え（chain）、pieceChance で能力も
      combo: { hitChance: 0.25, spillerHit: 0.2, finishN: 1, spillerFinish: 1, chain: true, pieceChance: 0.2 },
      // 口移し（2026-11-29）：雫を拾った子が、chance で隣の子へ口移しで渡す。渡された子は ×mul で育つ
      mouthPass: { chance: 0.3, mul: 2 }, harvest: { range: 12, tickSec: 0.18, perTick: 2, gulpEvery: 3 }, lifeTurns: 30, gapSec: 0.32,
      by: {
        tbSqueeze: [1, 0.6, 'むちももに搾られて、経験値が飛び散った'], tbSig: [2, 1, 'むちもものおひざで、経験値がまき散らされた'],
        sisterKneel: [1, 0.6, '踏みしだかれて、経験値が飛び散った'], sisterJudge: [2, 1, '踏みしめの審判で、経験値がまき散らされた'],
        plumpThigh: [1, 0.6, 'むちむちの太ももに搾られて、経験値が飛び散った'],
        bhDrop: [1, 0.7, 'お尻が落ちてきて、経験値が押し出された'], bhBig: [2, 1, '大きなお尻の下で、経験値がまき散らされた'],
        hoPunish: [2, 1, 'お尻のおしおきで、経験値がまき散らされた'],
        pmpThigh: [1, 0.5, '太ももに挟まれて、経験値がとろとろこぼれた'], pmpBig: [2, 1, '膝枕のまま、経験値がまき散らされた'],
        // 2026-11-29：こぼれ技の子を増やした
        peachSwing: [1, 0.6, 'お尻を振り回されて、経験値が飛び散った'], peachHurricane: [2, 1, 'お尻の嵐で、経験値がまき散らされた'],
        dancerTurn: [1, 0.6, '腰の回転で、経験値が振りまかれた'],
        boPafu: [1, 0.6, 'ぱふぱふで、経験値が搾り出された'],
        hthWall: [1, 0.6, '壁とお尻にはさまれて、経験値が押し出された'],
        mltBig: [2, 1, 'とろけ座りで、経験値がとろとろ押し出された'], mltSway: [1, 0.6, '腰の揺れに合わせて、経験値がこぼれた'], mltHeat: [1, 0.5, 'お尻の熱でとろけて、経験値がこぼれた'],
        shrSquash: [1, 0.4, '小さな体がつぶされて、経験値が飛び散った'], shrBig: [2, 1, 'お尻の下の世界で、経験値がまき散らされた'],
        gooDrip: [1, 0.7, '粘液といっしょに、経験値が垂れ落ちた'],
        casRaise: [1, 0.6, '賭け金の上乗せで、経験値がこぼれた'], casBig: [2, 1, '総取り……経験値がテーブルにばらまかれた'],
        bkStroke: [1, 0.6, 'うしろからしごかれて、経験値がこぼれた'], bkBig: [2, 1, '背中ごしに、経験値がまき散らされた'],
        // 背後からの攻撃が得意な子（2026-11-29）：シーフちゃんの忍び足の背後取り・すれ違いのスリ
        thiefShadow: [1, 0.8, '背後から抜き取られて、経験値がこぼれた'], thiefPick: [1, 0.3, 'すれ違いざまに、経験値がこぼれた']
      },
      perHit: { soleTap: 1, soleTickle: 1, soleNyukko: 1, soleUltMassage: 3, soleUltCenter: 2 }, chance: { soleTap: 0.35, soleTickle: 0.6 },
      course: [2, 3, 4], looseBonus: [80], leakyAt: [50, 80],
      //   web：スキルかノード（主人公のスキルウェブ）も、ひとつこぼれる確率・その階で perFloor まで。skillShare：両方あるとき、スキルになる割合
      web: { course: 1, ult: 0.5, nyukko: 0.15, perFloor: 1, skillShare: 0.5, rareShare: 0.2 },
      // 能力のこぼれ（2026-11-29。combatSpill.spillStatTry）：経験値がこぼれた回の chance（とどめのドレインのまき散らしは quietChance）で、
      //   いまの量の rate（最低 min）が床に落ちる。1 つの階で perFloor 回まで（種類ごと）。
      //   rp：雪辱ポイント／mpMax：鍛えた我慢の最大値（段）／guard：鍛えた部位への抵抗（段。持っている部位から 1 つ）
      //   女の子が拾うと、経験値 rpDrain.expPerLevel × (量 / expPer。expMax まで)・ウェブの点 pick.points × webMul で育つ
      stat: {
        rp: { chance: 0.25, quietChance: 0.1, rate: 0.03, min: 5, perFloor: 4, expPer: 20, expMax: 4, webMul: 3 },
        mpMax: { chance: 0.2, quietChance: 0.08, rate: 0.04, min: 1, perFloor: 3, expPer: 3, expMax: 4, webMul: 3 },
        guard: { chance: 0.2, quietChance: 0.08, rate: 0.05, min: 1, perFloor: 3, expPer: 3, expMax: 4, webMul: 3 }
      },   // rareShare：開いたレアスキルがあれば、こぼれるもののうち、この割合でレアスキル（2026-11-29）
      //   pick：拾ったときに進むウェブの点（selfMul：あしうら小悪魔・thiefMul：シーフ系統が拾うと、この倍）
      //   2026-11-23：拾った子のウェブの進みを、かなり大きく（経験値 0.3 → 1.5、スキル・ノード 3 → 12）
      pick: { points: { charm: 1.5, cruel: 1.5, tease: 1.5 }, webPoints: { charm: 12, cruel: 12, tease: 12 }, selfMul: 1.5, thiefMul: 1.5 },
      //   seek：拾いに行くマス数と確率。シーフ系統（thief）は、主人公の隣にいても、何より先に
      seek: { self: 6, selfChance: 0.6, others: 3, othersUp: 6, chance: 0.4, chanceUp: 0.75, thief: 10, thiefChance: 0.95 } },
    // ほぐれ（主人公につく。0〜100）：足の技で上がる。花畑の上で ×flowerMul。高いほど、にゅっこにゅっこの拍が増える
    loose: { max: 100, hit: 6, show: 10, trip: 8, hitDown: 6, flowerMul: 1.5, beatsPer: 20, drainMax: 0.35 },
    nyukko: { pinnedWithin: 1 },    // 転んでから、このターン数のうちだけ（転んでいる＝pinned でも）
    // ちょこまか（2026-11-22。むちももバニーと差をつける）：足で当てるたびに、主人公のまわりの別のマスへぴょんと回りこむ（背中側を好む。delay 秒後）。
    //   背中から足払いを当てると、転ぶのが +behindPin ターン。slideDist マスからスライディングの足払い（当たると、隣へすべりこむ。tripCooldown ターンに 1 回）。
    //   転んでいる主人公には、pounce マス（足もとねらいのウェブで pounceUp）から飛びついて、にゅっこにゅっこ
    dart: { delay: 0.45, behindPin: 1, behindLoose: 10 },
    chase: { slideDist: 2, tripCooldown: 3, pounce: 3, pounceUp: 5 },
    // イベントの責めのあいだ（3 人とも）：boost 経験値を吸う量・1 回の上限・拍の量の倍率／density 1 回ごとに濃くなる量（おしりでハメハメと同じ）
    // イベント「お花畑のあしうら按摩屋さん」（docs/stage2/design.md 14 章。1 階に 1 回）：見つかると、近くの花畑（shopDist 歩以内）にお店を開く。
    //   お店のマス（光る床）に入るか、隣に来ると「寝ころんで？」。断らない・黙っていると、3 つのコース（1・2 は焦らし、3 で果てる）。
    //   コースごとにほぐれ +looseGain（最後は最大）。終わると「足に弱い」+weakPct%・ウェブ treePoints。断ると、閉店（ふつうに戻る）
    //   boredTurns：お店から boredDist マスより遠いまま、このターン数がたつと閉店
    event: { chance: 0.6, seeDist: 8, shopDist: 14, zoneR: 1, rounds: 3, roundBeats: [10, 14, 20], roundGap: [0.34, 0.29, 0.24], chainDelay: 0.9,   // 2026-11-27：間をあけた（前は 0.24・0.19・0.14）
      boost: { drainMul: 4, capMul: 6, beatMul: 120 }, density: { flat: 400, pct: 0.3 },
      // escalate：責めが進むほど吸う量が増える（回ごと round 倍 × 吸われるたび +beat（beatMax まで）。濃さは回ごと density 倍）
      escalate: { round: [1, 2, 3.5], beat: 0.04, beatMax: 2, density: [1, 1.6, 2.5] },
      looseGain: [30, 30, 100], weakPct: 4, treePoints: { charm: 4, cruel: 3, tease: 6 }, boredTurns: 12, boredDist: 12 }
  },
  sexyBunny: {
    // 絶頂のあと、主人公から移った力の使い道（2026-11-23。battle/girls/aftermath.js）
    after: { chance: 0.8, mul: 1.5, uses: 2, prefer: 4, turns: 8 },   // 溜める：次の光線 uses 回が ×(1 + mul × k)。turns ターンのあいだ、光線を prefer 倍選びやすい
    flow: 'show',   // 技で果てる流れ：見せつけ（data/climaxFlows.js）
    // ビームの距離の倍率：隣 zeroMul・near マス以内 nearMul・それより遠いと ×1（技の mpRate は遠いときの値）
    beam: { zeroMul: 3, nearMul: 1.6, near: 3, zeroWeak: 1 },
    zeroAdjacentOnly: true,
    // イベント「ショータイム」（1 階に 1 回）：見つかると、その場に舞台と客席（zoneR マス四方の光る床）を出す。客席に入ると「お席へどうぞ」。
    //   断らない・黙っていると、席に着かされて（動けない）3 つの幕（1・2 は焦らし、フィナーレのゼロ距離で果てる）。
    //   終わると「胸に弱い」+weakPct%・ウェブ treePoints。断ると、ご退場（ふつうに戻る）。boredTurns：客席から遠いまま、このターン数で終演
    event: { chance: 0.6, seeDist: 8, zoneR: 2, rounds: 3, roundBeats: [8, 12, 16], roundGap: [0.5, 0.42, 0.34], chainDelay: 1.0,   // 2026-11-27：光線が見えるように、間をたっぷり（前は 0.3・0.24・0.18）
      boost: { drainMul: 4, capMul: 6, beatMul: 120 }, density: { flat: 400, pct: 0.3 },
      // escalate：責めが進むほど吸う量が増える（回ごと round 倍 × 吸われるたび +beat（beatMax まで）。濃さは回ごと density 倍）
      escalate: { round: [1, 2, 3.5], beat: 0.04, beatMax: 2, density: [1, 1.6, 2.5] },
      weakPct: 4, treePoints: { charm: 6, cruel: 4, tease: 3 }, boredTurns: 10, boredDist: 10 }
  },
  traineeSuccubus: {
    // 絶頂のあと、主人公から移った力の使い道（2026-11-23。battle/girls/aftermath.js）
    after: { chance: 1, boost: 0.25 },   // 化ける：一人前に進級（その階のあいだ、吸う量 ×(1 + boost × (0.5 + k))）
    flow: 'edgeLoop',   // 技で果てる流れ：寸止め往復
    burstAim: { skills: ['trnTouch'], minMul: 4.5, chance: 0.5, weightMul: 3 },   // 暴発させる子：指一本（ふつうの攻撃）
    // 自信（彼女につく。この冒険のあいだ）：吸う・果てさせると上がる。shyAt 未満は控えめ、boldAt から大胆
    conf: { max: 100, hit: 4, bind: 2, climax: 25, accept: 30, hitDown: 3, shyAt: 40, boldAt: 80, shyMul: 0.8, boldMul: 1.3, fastMul: 1.5 },
    // 見よう見まね：dist マス以内でほかの子の技が当たると覚える。withinTurns ターンのうちに、chance でまねる（mul 倍。サキュバス系統の技は lineageMul）
    mimic: { dist: 5, withinTurns: 6, chance: 0.35, mul: 0.6, lineageMul: 1 },
    // イベント「実習のお願い」（1 階に 1 回）：見つかると、隣まで来て「練習させてください」。断らない・黙っていると、
    //   もともと持っている技（practice のうち、いちばん練習していないもの）で 3 回練習（1・2 は焦らし、3 回目で果てる）。
    //   終わると、その技が永続で強くなる（吸う量 +masteryMul × 練習を終えた回数。上限 masteryMax 回）。自信 +confGain・ウェブ treePoints
    event: { chance: 0.6, seeDist: 7, rounds: 3, roundBeats: [6, 10, 14], roundGap: [0.42, 0.35, 0.28], chainDelay: 0.9,   // 2026-11-27：間をあけた（前は 0.36・0.28・0.2）
      boost: { drainMul: 4, capMul: 6, beatMul: 120 }, density: { flat: 400, pct: 0.3 },
      // escalate（見習いサキュバスは、いちばん急）：回ごと round 倍 × 吸われるたび +beat（beatMax まで）× 実習を終えた数ごと +lesson（lessonMax まで）
      escalate: { round: [1, 3, 8], beat: 0.1, beatMax: 3, density: [1, 2.5, 5], lesson: 0.3, lessonMax: 2 },
      // ものにした技は、使うたびに育つ（永続）：吸う量 +masterGrow（masterGrowMax 倍まで）
      masterGrow: 0.1, masterGrowMax: 5,
      practice: ['trnFirst', 'trnShow', 'trnStudy'], masteryMul: 1.2, masteryMax: 3,
      // ものにした技（1 回ごと）：拍 +masterBeats・間 ×(1 - masterGap)・絵 ×(1 + masterSize)・強さの段 +1（演出が派手に）・濃さ +masterDensity
      masterBeats: 2, masterGap: 0.07, masterSize: 0.15, masterDensity: { flat: 60, pct: 0.05 }, confGain: 40, treePoints: { charm: 4, cruel: 4, tease: 4 }, boredTurns: 8, boredDist: 10 }
  },
  bustOnee: {
    // 絶頂のあと、主人公から移った力の使い道（2026-11-23。battle/girls/aftermath.js）
    after: { chance: 0.75, range: 5, share: 0.2 },   // 包む：range マス以内の子を抱き寄せて、HP がもどり、吸った量の share ずつ分ける
    flow: 'lull',   // 技で果てる流れ：あやし（data/climaxFlows.js）
    // 甘え（主人公につく。0〜100）：甘えが高いと、叩こうとしても抱きついてしまう（hugAt から hugChance）
    amae: { max: 100, hit: 5, lullaby: 8, accept: 20, hitDown: 6, awayDown: 3, hugAt: 50, hugChance: 0.3, deepAt: 30, fastMul: 1.5 },
    // 眠っている（深いねんね）・うとうと（子守唄）のあいだ、まわりのこすり合わせ・吸われている冒険者が速く進む
    sleepStall: 1.4, sleepStallUp: 1.7, sleepTurns: 2, drowsyTurns: 2
  },
  hipOnee: {
    // 絶頂のあと、主人公から移った力の使い道（2026-11-23。battle/girls/aftermath.js）
    after: { chance: 0.85, range: 6, aloneBoost: 0.2 },   // 分け合う：弟子（お尻シーフ）か近くの子とこすり合わせる。いなければ自分が強く
    flow: 'press',   // 技で果てる流れ：押しつぶし（data/climaxFlows.js）
    // 構え（stanceTurns ターン）：叩くとお尻カウンター。返されるたびに ×grow（maxMul まで）。punishAt 回たまると「お仕置き尻圧」
    //   2026-11-23：構えが長すぎた（2 と書いて 3 ターン続いていた）。turns ターンちょうどに。構え直しまで cooldown ターン
    stance: { turns: 2, turnsLong: 3, grow: 1.3, growUp: 1.45, maxMul: 3, punishAt: 3, counterDelay: 0.45, cooldown: 5 },
    // おしりでふういん♡（2026-11-23）：主人公のスキルを turns ターン封印（ウェブ「長い封印」で +turnsUp。「道具も封印」でアイテムも）。
    //   使い直すまで cooldown ターン。「鍵をかけたお尻」：封印のあいだ、彼女に吸われる量 ×keyMul
    //   weightMul：選びやすさ（noSkillMul：スキルを持っていないとき・freshMul：その階で、まだ使っていないとき）
    seal: { turns: 3, turnsUp: 2, cooldown: 9, keyMul: 1.3, weightMul: 8, noSkillMul: 0.5, freshMul: 2 }
  },
  hipThief: {
    // 絶頂のあと、主人公から移った力の使い道（2026-11-23。battle/girls/aftermath.js）
    after: { chance: 0.6, steps: 4, minLevels: 3, carryBoost: 0.25 },   // 持ち逃げ：steps ターン逃げて消える。次の階で、持ち逃げしたレベル ＋ 吸う量 +carryBoost
    flow: 'sudden',   // 技で果てる流れ：不意打ち（data/climaxFlows.js）
    // 壁ぎわ：主人公のまわり 8 マスの、通れるマスが wallAt 以下。deadAt 以下は行き止まり。壁ぎわで吸う量 ×wallMul
    wall: { wallAt: 5, deadAt: 2, wallMul: 1.5, wallMulUp: 1.8, lureSteps: 2, lureStepsUp: 3 },
    swapCooldown: 3,
    // 誘いこみ（2026-11-22）：主人公が dist マス以内（追い込み漁のウェブで distUp）なら、歩いて maxSteps 歩以内の行き止まりの奥へ下がって追わせる。
    //   隣に来て、自分のほうが奥なら入れ替える（主人公を奥に閉じこめる）。showChance：下がりながら、お尻を見せる確率
    lure: { dist: 6, distUp: 9, maxSteps: 12, showChance: 0.35 },
    // イベント「お尻を追いかけて」（docs/stage2/design.md 11 章）：見つかると、お尻を見せて行き止まりへ逃げる（1 ターン fleeSteps 歩）。
    //   追いつめて隣に立つと「許して～♡」。断らない・黙っていると「おしりでハメハメ」：専用の永続デバフ「お尻にハメられ癖」+weakPct%、
    //   ウェブに treePoints 点。どちらでも、イベントのあと彼女は消える。chance：その階のお尻シーフが、イベントを起こす確率（1 階に 1 回）
    //   boredTurns：追いかけてこない（boredDist マスより遠い）まま、このターン数がたつと、飽きてイベントをやめる（その階は、もう起きない。ふつうに戻る）
    //   逃げる速さ：1 ターン fleeSteps 歩、fastEvery ターンごとに 1 歩多く（主人公より少し速いくらい。居場所は、ミニマップと画面のふちの矢印で分かる）
    //   おしりでハメハメは rounds 回つづけて果てさせる（1 回ごとに weakPct%・treePoints 点。拍は roundBeats・間は roundGap。果てたあと chainDelay 秒で次）
    //     流れ：ハメハメ（吸う）→ 絶頂 → ハメハメ → 絶頂 → ハメハメ → 絶頂 → 最後のドレイン（最後のドレインと「ごちそうさま」は、3 回目だけ）
    //     あいだの余韻は無し（余韻の守りで、次の絶頂が止まらないように）
    //     drainMul・capMul：ハメハメのあいだ（拍も、絶頂の吸い上げも）、経験値を吸う量と、1 回で吸える上限の倍率（大きなポップアップ）
    //     beatMul：ハメハメの拍 1 回の吸う量の、さらに倍率（絶頂の外の拍でも、絶頂の吸い上げに近い量）
    event: { drainMul: 4, capMul: 6, beatMul: 120, escalate: { round: [1, 2, 3.5], beat: 0.04, beatMax: 2 }, chance: 0.35, seeDist: 8, fleeSteps: 1, fastEvery: 2, weakPct: 2, treePoints: { charm: 3, cruel: 3, tease: 3 }, vanishSec: 1.4, boredTurns: 6, boredDist: 10,
      rounds: 3, roundBeats: [8, 11, 15], roundGap: [0.4, 0.34, 0.28], chainDelay: 0.9 }   // 2026-11-27：間をあけた（前は 0.34・0.27・0.2）
  },
  nigiIdol: {
    // 絶頂のあと、主人公から移った力の使い道（2026-11-23。battle/girls/aftermath.js）
    after: { chance: 0.75, range: 6, turns: 3, turnsUp: 2 },   // 配る：ミニライブ。まわりの子が turns(+turnsUp × k) ターン、声援で強くなる
    flow: 'count',   // 技で果てる流れ：数える（握手会の 10 秒）
    // 暴発させる子（combatRelease.js）：経験値が ×minMul 以上で、握手（idolHold）が当たると chance で暴発（ふつうは ×10・25%）。濃いと握手を weightMul 倍狙う
    burstAim: { skills: ['idolHold'], minMul: 4, chance: 0.55, weightMul: 4 },
    // 観察（主人公につく。0〜100）：主人公の MP が少ないほど上がる。80 で「ファンサの握手会」
    watch: { max: 100, perTurn: 6, whisper: 10, hitDown: 6, seeDist: 4, fansaAt: 80, drainMax: 0.4, fastMul: 1.5 },
    // 手つなぎ：turns ターン、彼女は主人公について歩く。囁くと、次の手の技 +whisperBeats 拍
    hold: { turns: 3, turnsLong: 5, whisperBeats: 2 }
  },
  thighBunny: {
    // 絶頂のあと、主人公から移った力の使い道（2026-11-23。battle/girls/aftermath.js）
    after: { chance: 0.8, uses: 2, mul: 1.0 },   // 溜める：次に離れようとしたら、必ずつかまえる（uses 回）。吸う量 ×(1 + mul × k)
    flow: 'squeeze',   // 技で果てる流れ：締めつけ（data/climaxFlows.js）
    // 離さない（2026-11-22。あしうら小悪魔と差をつける）：隣にいる主人公が離れようとすると、太ももでつかまえる（その場で 1 ターン、刻み +1・少し吸う）。
    //   確率 chance + 刻み 1 つごとに perMark（max まで）。続けてつかまえるたびに ×streakMul（ずっとは閉じこめない）
    hold: { chance: 0.45, perMark: 0.08, max: 0.85, streakMul: 0.5, mpRate: 0.03 },
    drainSound: 'thigh',   // 吸われる音：ぎゅうっと締めつける（足の子の ドチュッ の代わりに）
    // 刻み：太ももの技が当たるたびに +1（tbSqueeze は +2）。need 個で「足に弱い」+1%（1 階で perFloor 回まで）
    carve: { need: 5, perFloor: 3, carveAt: 4, climaxWeak: 3, carveWeak: 2, pillowEvery: 3 },
    drainMul: 0.85
  },
  princess: {
    // 絶頂のあと、主人公から移った力の使い道（2026-11-23。battle/girls/aftermath.js）
    after: { chance: 1, twoAt: 0.6, boost: 0.4, cap: 5 },   // 生み出す：分身を生む（強さ k が twoAt 以上で 2 体・同時に cap 体まで）。分身の吸う量 +boost × k
    flow: 'permit',   // 技で果てる流れ：許可待ち（data/climaxFlows.js）
    // 寵愛（ステージ 2 の冒険のあいだ）：分身に果てさせられるたびに +1（max まで）。本体の HP・吸う量 +perFavor
    favor: { max: 5, perFavor: 0.1 },
    // 分身：倒すと本体の HP −killCut（maxCut まで）。本体は分身を maxClones 体まで出す（HP の splitAt で 1 体ずつ）
    clone: { hpMul: 0.25, killCut: 0.03, maxCut: 0.15, maxClones: 2, splitAt: [0.7, 0.4], spawnWeight: 0.6, vacuumBeatsPer: 2,
      // ふつうの階の分身（2026-11-22）：HP ×hpMul（本体の舞踏会の分身より強い）・吸う量 ×power。
      //   まわり aloneDist マスにほかの子がいなければ、分身も分身を出す（splitEvery ターンに 1 度・同時に maxTotal 体まで（ウェブ「分身の数」で +1）・その階で perFloor 回まで）
      field: { hpMul: 0.5, power: 1.4, aloneDist: 6, splitEvery: 4, maxTotal: 3, perFloor: 3, splitWeight: 2.5 } },
    boss: { hpMul: 3 },   // 本体（最後の階）：ふつうの子の HP の何倍か
    // ボス戦「姫の舞踏会」（docs/stage2/design.md 11 章）：3 段階
    //   第一幕（玉座）：summonEvery ターンごとに分身を呼ぶ（max1 体まで）。主人公が descendDist マス以内に来るまで、玉座から動かない。来たら、降りて戦う
    //   第二幕（仮面舞踏会）：HP maskAt 以下。分身を max2 体までそろえ、みな同じ姿にまぎれる。hintEvery ターンごとに、本物の王冠がきらめく。
    //     swapEvery ターンごとに、分身と入れ替わる。分身を叩くと「はずれ♡」で、その分身にキスされる
    //   終幕（最後の口づけ）：HP rushAt 以下。1 ターン rushSteps 歩で突進し、隣ならバキュームキス（拍 +rushBeats）
    ball: { summonEvery: 3, max1: 2, descendDist: 6, maskAt: 0.5, max2: 3, hintEvery: 3, swapEvery: 4, rushAt: 0.2, rushSteps: 2, rushBeats: 6, vacuumEvery: 2 }
  }
};
