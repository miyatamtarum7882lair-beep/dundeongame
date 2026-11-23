// File: src/data/stage1Girls.js
// ステージ 1 の後半の 5 人（2026-11-19。docs/girls/<子のID>.md）の、技の定義・技の数値・しくみの数値。
//   skills.js（STAGE1B_SKILL_DEFS）と balance.js（STAGE1B_SKILL_NUMS → B.skills、STAGE1B_GIRL_CFG → B.girls）に足す
//   しくみは battle/girls/<子のID>.js。ユニークのしくみは balance.js の unique（docs/girls/unique.md）

// ---- 技の定義（構造。書式は data/skills.js の先頭） ----
export const STAGE1B_SKILL_DEFS = {
  // 堕ちたシスター（足）
  sisterStep: { category: 'attack', attr: 'foot', fx: 'stomp', se: 'footPress' },
  sisterLegs: { category: 'bind', attr: 'foot', fx: 'embrace', se: 'footPress' },
  sisterDecree: { category: 'special', attr: 'foot', fx: 'pose', se: 'warning', motion: 'charm' },
  sisterKneel: { category: 'special', attr: 'foot', fx: 'stomp', se: 'footPress', motion: 'attack_down' },
  sisterJudge: { category: 'special', attr: 'foot', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning' },
  sisterPray: { category: 'special', attr: 'foot', fx: 'pose', se: 'temptAccept', motion: 'charm', resist: 'dodge' },
  sisterSig: { category: 'special', attr: 'foot', fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'charm', charm: 'foot', delay: 3, mpRate: 0.12, attr: 'foot', label: '終課の鐘', awake: { mpRate: 0.2 } } },
  sisterSlit: { category: 'special', attr: 'foot', fx: 'pose', se: 'warning', motion: 'charm' },
  sisterUltSaint: { category: 'special', attr: 'foot', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning', ultimate: true },
  sisterUltDoom: { category: 'special', attr: 'foot', fx: 'stomp', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning', ultimate: true },

  // 堕ちた踊り子（お尻）
  dancerHip: { category: 'attack', attr: 'hip', fx: 'hit', se: 'hipStroke' },
  dancerSeat: { category: 'bind', attr: 'hip', fx: 'embrace', se: 'hipStroke' },
  dancerTurn: { category: 'special', attr: 'hip', fx: 'pose', se: 'warning', motion: 'charm' },
  dancerBell: { category: 'special', attr: 'hip', fx: 'pose', se: 'warning', motion: 'charm',
    setup: { kind: 'strike', pattern: 'area', area: { shape: 'ring', r: 2 }, delay: 1, mpRate: 0.06, attr: 'hip', label: 'コインの鈴音' } },
  dancerShow: { category: 'special', attr: 'hip', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning' },
  dancerAsk: { category: 'special', attr: 'hip', fx: 'pose', se: 'temptAccept', motion: 'charm', resist: 'dodge' },
  dancerSig: { category: 'special', attr: 'hip', fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'terrain', terrain: 'stage', r: 2, label: '熱砂の舞台', attr: 'hip' } },
  dancerBack: { category: 'special', attr: 'hip', fx: 'pose', se: 'warning', motion: 'attack_down' },
  dancerUltNight: { category: 'special', attr: 'hip', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning', ultimate: true },
  dancerUltFinale: { category: 'special', attr: 'hip', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning', ultimate: true },

  // 桃色吐息小悪魔（口）。範囲の技は床の予告で、弾けたマスに桃色のもやが残る
  impPuff: { category: 'attack', attr: 'mouth', fx: 'breath', se: 'breath' },
  impKiss: { category: 'bind', attr: 'mouth', fx: 'kiss', se: 'vacuumKiss' },
  impRain: { category: 'special', attr: 'mouth', fx: 'breath', se: 'breath', motion: 'attack_down',
    setup: { kind: 'strike', pattern: 'area', area: { shape: 'scatter', r: 1, n: 9 }, delay: 1, mpRate: 0.08, attr: 'mouth', label: '桃色の霧雨' } },
  impRing: { category: 'special', attr: 'mouth', fx: 'breath', se: 'breath', motion: 'skill_signature',
    setup: { kind: 'strike', pattern: 'area', area: { shape: 'ring', r: 2 }, delay: 1, mpRate: 0.08, attr: 'mouth', label: '吐息のリング' } },
  impOcean: { category: 'special', attr: 'mouth', fx: 'breath', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning' },
  impAsk: { category: 'special', attr: 'mouth', fx: 'kiss', se: 'temptAccept', motion: 'charm', resist: 'dodge' },
  impSig: { category: 'special', attr: 'mouth', fx: 'breath', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'ripple', waves: 3, mpRate: 0.12, attr: 'mouth', label: '桃色吐息の嵐', awake: { mpRate: 0.2 } } },
  impUltStorm: { category: 'special', attr: 'mouth', fx: 'breath', se: 'warning', motion: 'skill_signature', windupSe: 'warning', ultimate: true,
    setup: { kind: 'strike', pattern: 'rhythm', r: 4, waves: 4, mpRate: 0.18, attr: 'mouth', label: '桃色吐息の大嵐', awake: { mpRate: 0.28 } } },
  impUltWorld: { category: 'special', attr: 'mouth', fx: 'breath', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning', ultimate: true },

  // おっぱいサキュバス（胸。ユニーク）
  succPafu: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'bustRub' },
  succSqueeze: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain' },
  succShow: { category: 'special', attr: 'bust', fx: 'pose', se: 'warning', motion: 'charm',
    setup: { kind: 'present', turns: 3, label: 'おっぱい自慢', attr: 'bust' } },
  succPull: { category: 'special', attr: 'bust', fx: 'pose', se: 'warning', motion: 'charm',
    setup: { kind: 'push', pull: true, n: 2, label: '谷間の誘惑', attr: 'bust' } },
  succWakarase: { category: 'special', attr: 'bust', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning' },
  succAsk: { category: 'special', attr: 'bust', fx: 'pose', se: 'temptAccept', motion: 'charm', resist: 'dodge' },
  succSig: { category: 'special', attr: 'bust', fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'charm', charm: 'bust', delay: 2, mpRate: 0.14, attr: 'bust', label: 'おっぱいでわからせ', awake: { mpRate: 0.22 } } },
  succUltFlood: { category: 'special', attr: 'bust', fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning', ultimate: true,
    setup: { kind: 'strike', pattern: 'safe', mpRate: 0.22, attr: 'bust', label: 'おっぱい大洪水', awake: { mpRate: 0.32 } } },
  succUltQueen: { category: 'special', attr: 'bust', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning', ultimate: true },

  // むちむちギャル（胸・足。ユニーク）
  plumpHug: { category: 'attack', attr: 'bust', fx: 'embrace', se: 'bustRub' },
  plumpHold: { category: 'bind', attr: 'bust', fx: 'embrace', se: 'pafuDrain' },
  plumpThigh: { category: 'special', attr: 'foot', fx: 'embrace', se: 'footPress', motion: 'attack_down' },
  plumpCome: { category: 'special', attr: 'foot', fx: 'pose', se: 'warning', motion: 'charm' },
  plumpWatch: { category: 'special', attr: 'bust', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning' },
  plumpAsk: { category: 'special', attr: 'bust', fx: 'pose', se: 'temptAccept', motion: 'charm', resist: 'dodge' },
  plumpSig: { category: 'special', attr: 'bust', fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'landing', r: 1, mpRate: 0.12, attr: 'bust', label: 'むちむちプレス', awake: { mpRate: 0.2 } } },
  plumpUltWrap: { category: 'special', attr: 'bust', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning', ultimate: true },
  plumpUltSeat: { category: 'special', attr: 'foot', fx: 'embrace', se: 'deepDrainKiss', motion: 'skill_signature', windupSe: 'warning', ultimate: true }
};

// ---- 技の数値（balance.js の skills に足す） ----
const atk = (mp = 0.04) => ({ hpRate: 0.03, mpRate: mp, range: 1 });
const bind = (mp = 0.1) => ({ mpRate: mp, range: 1 });
const ranged = (mp, range, charm = 12, evade = 0.2) => ({ mpRate: mp, range, evade, allyCharm: charm });
const big = (mp = 0.4, range = 1) => ({ mpRate: mp, expRate: 0.05, range });
const ask = () => ({ mpRate: 0.06, range: 3, evade: 0.1, allyCharm: 18 });
const ult = (mp = 0.32, range = 1) => ({ mpRate: mp, expRate: 0.05, range, windup: true, evade: 0.1, allyCharm: 30 });
const center = (mp = 0.62, range = 1) => ({ mpRate: mp, expRate: 0.07, range });

export const STAGE1B_SKILL_NUMS = {
  sisterStep: atk(), sisterLegs: bind(0.11), sisterDecree: ranged(0.04, 4, 8), sisterKneel: { mpRate: 0.06, range: 1 },
  sisterJudge: big(0.48), sisterPray: ask(), sisterSig: { range: 5 }, sisterSlit: ranged(0.07, 3, 16),
  sisterUltSaint: ult(0.36), sisterUltDoom: center(),

  dancerHip: atk(), dancerSeat: bind(0.1), dancerTurn: ranged(0.06, 3, 14), dancerBell: { range: 2 },
  dancerShow: big(0.44), dancerAsk: ask(), dancerSig: { range: 4 }, dancerBack: ranged(0.08, 3, 18),
  dancerUltNight: ult(0.34), dancerUltFinale: center(),

  impPuff: { hpRate: 0.02, mpRate: 0.04, range: 2 }, impKiss: bind(0.1), impRain: { range: 4 }, impRing: { range: 2 },
  impOcean: big(0.42, 5), impAsk: ask(), impSig: { range: 4 }, impUltStorm: { range: 5 }, impUltWorld: center(0.6, 5),

  succPafu: atk(0.045), succSqueeze: bind(0.11), succShow: { range: 3 }, succPull: { range: 3 },
  succWakarase: big(0.46), succAsk: ask(), succSig: { range: 4 }, succUltFlood: { range: 5 }, succUltQueen: center(),

  plumpHug: atk(0.04), plumpHold: bind(0.1), plumpThigh: { mpRate: 0.06, range: 1 }, plumpCome: ranged(0.05, 3, 14),
  plumpWatch: big(0.46), plumpAsk: ask(), plumpSig: { range: 4 }, plumpUltWrap: ult(0.36), plumpUltSeat: center()
};

// ---- しくみの数値（balance.js の girls に足す） ----
export const STAGE1B_GIRL_CFG = {
  fallenSister: {
    // 審判のカウント（主人公につく。5 → 0）
    count: {
      start: 5, startEarly: 4, hit: 1, decree: 2, decreeUp: 3, idleEvery: 3, nearDist: 2, freezeDist: 5, freezeDistFar: 8,
      kneelStunAt: 2, afterJudge: 5, afterJudgeClimax: 3, afterJudgeDouble: 3, prayAccept: 2
    },
    judgeDrainUp: 1.3,            // 脚線の主
    bellWeak: 3,                  // 赦しなき鐘：審判のたびに「足に弱い」+3%
    ai: { keepDist: 3, closeAt: 2 }
  },
  fallenDancer: {
    // 熱狂（主人公につく。0〜100）
    fever: {
      max: 100, seeDist: 4, perTurn: 6, turn: 15, bell: 10, accept: 20, resistDown: 5, hitDown: 15, awayDown: 8, stage: 10,
      dazzleAt: 40, dazzleChance: 0.25, showAt: 70, showAtEarly: 55, captureAt: 100, captureAtEarly: 85, encoreKeep: 50,
      fastMul: 1.5, drainMax: 0.4
    },
    ai: { orbit: 3 }
  },
  pinkBreathImp: {
    // 桃色のもや（床に残る）
    mist: { turns: 4, turnsLong: 6, drainMul: 1.3, drainMulThick: 1.5, gazeAfter: 3, breathRate: 0.04, weakPct: 1, weakPerFloor: 5,
      link: { at: 3, per: 0.05, max: 1.5 } },   // もやのつながり（2026-11-23）：主人公の立つもやに at マス以上つながると、吸う量 ×(1 + per × (数 - at + 1))
    ai: { keepDist: 3 }
  },
  bustSuccubus: {
    // おっぱい中毒（主人公につく。その冒険のあいだ。0〜100）
    addict: {
      max: 100, hit: 10, present: 8, accept: 25, sig: 15, hitDown: 10, awayDown: 5, awayDist: 6,
      touchAt: 30, touchChance: 0.25, askAt: 60, wakaraseAt: 80, loseAt: 100, loseAtEarly: 85, fastMul: 1.5
    },
    climaxWeak: 3,                // 彼女で果てると「胸に弱い」+3%（ふつうの +7% に加えて）
    brandPct: 5,                  // おっぱいの刻印（ウェブ）：彼女で果てる・わからせぱふぱふのたびに「おっぱいに逆らえない」+5%
    bustAll: 0.5,                 // おっぱい中毒 100 で、だれの胸の攻めでも吸われる量 +50%（彼女がいない階でも、その冒険のあいだ）
    hitWeakEvery: 5, hitWeakEveryCarve: 3, hitWeakPerFloor: 3,
    acceptWeak: 3, wakaraseWeak: 3
  },
  plumpGal: {
    // ときめき（彼女につく。0〜100）
    thrill: { max: 100, watch: 25, holdEvery: 2, hold: 5, hitDown: 10, boredTurns: 10, bored: 10, leechAt: 40, watchAt: 70, bestAt: 100, fastMul: 1.5 },
    watchDist: 4, watchDistFar: 6, watchStand: 2,
    leech: 0.1, leechUp: 0.2,     // おこぼれ：果てるところを見たとき、彼女も吸う（MP の割合）
    bestBindMul: 1.3,
    seenWeak: 2,                  // 見られ癖：見られて果てるたびに「見とれ癖」+2%
    ai: { lowMp: 0.3 },
    // 時間稼ぎ（2026-11-21 のリワーク。docs/girls/plumpGal.md 10 章）：階のこすり合わせ・吸われている冒険者（相手）のために、わざと攻めを長くする
    //   perTarget：チャームポイントで直接の拍が、相手 1 つにつき増える（maxExtra まで。吸う量は同じ。長くなるだけ）。長いハグ（ウェブ）で +1
    //   speed：彼女に責められているあいだ（直接の演出・全身ホールド bindSpeed）、相手の進みが速い。盛り上げ上手（ウェブ）で hypeSpeed
    //   paidThrill：相手が完遂した・吸い尽くした（時間稼ぎが実った）ときの、ときめき
    //   event：専用イベント「このままでいいの？」（skills の技）。beats + 相手ごとに perTarget（maxBeats まで）・間隔 gapSec。そのあいだ、こすり合わせは時間の制限なし・相手の進み ×speed
    stall: {
      perTarget: 2, maxExtra: 6, speed: 1.5, hypeSpeed: 1.8, bindSpeed: 1.3, paidThrill: 10, huntMul: 1.3, bindMul: 0.25,
      event: { skills: ['plumpWatch', 'plumpUltWrap', 'plumpUltSeat'], beats: 6, perTarget: 2, maxBeats: 14, gapSec: 0.55, speed: 2.0, hypeSpeed: 2.4, lineEvery: 2, drainMul: 0.35 },   // drainMul：吸う量（時間を稼ぐ技なので、吸うのは控えめ）
      // リアルタイム（2026-11-21）：相手が出てきたら、ターンを待たずに詰めて「このままでいいの？」。dist マス以内・見えている・cooldownSec 秒に 1 回（checkSec ごとに見る）
      //   おかわりを断って、絶頂のあとのこすり合わせが始まったら、必ず（afterRubDelay 秒あと。forceDist マス以内なら、飛んでくる）
      realtime: { checkSec: 0.5, dist: 5, cooldownSec: 40, firstSec: 8, afterRubDelay: 1.2, forceDist: 8 }
    }
  }
};
